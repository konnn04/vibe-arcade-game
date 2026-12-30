package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Chỉ đưa trạng thái bật/tắt và đường dẫn ủng hộ vào /api/info.
type FeedbackConfig struct {
	Webhook string `json:"discordWebhookUrl"`
	Donate  string `json:"donateUrl"`
}

// Webhook gắn sẵn lúc đóng gói (ldflags), để bản tải về gửi được đánh giá mà không phải cấu hình gì.
var builtHook string

var hookHost = map[string]bool{"discord.com": true, "discordapp.com": true, "ptb.discord.com": true, "canary.discord.com": true}

var hookPath = regexp.MustCompile(`^/api(/v[0-9]+)?/webhooks/[0-9]+/[A-Za-z0-9_-]+$`)

// Người bấm đúp để mở host không cần đặt biến môi trường: để tệp arcade.json cạnh host hoặc trong thư mục dữ liệu là được.
func localConfig(dirs ...string) string {
	for _, d := range dirs {
		p := filepath.Join(d, "arcade.json")
		if s, err := os.Stat(p); err == nil && !s.IsDir() {
			return p
		}
	}
	return ""
}

// Notepad hay chèn BOM ở đầu tệp, JSON của Go không nhận.
func readConfig(path string) ([]byte, error) {
	b, err := os.ReadFile(path)
	return bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")), err
}

func feedbackConfig(path string) (FeedbackConfig, error) {
	c := FeedbackConfig{Donate: about().Donate, Webhook: builtHook}
	if path != "" {
		b, err := readConfig(path)
		if err != nil || json.Unmarshal(b, &c) != nil {
			return FeedbackConfig{}, errors.New("invalid feedback config")
		}
	}
	if v, ok := os.LookupEnv("DISCORD_WEBHOOK_URL"); ok {
		c.Webhook = strings.TrimSpace(v)
	}
	if v, ok := os.LookupEnv("DONATE_URL"); ok {
		c.Donate = strings.TrimSpace(v)
	}
	if c.Webhook = strings.Trim(strings.TrimSpace(c.Webhook), `"'`); c.Webhook != "" {
		u, err := url.Parse(c.Webhook)
		if err != nil || u.Scheme != "https" || !hookHost[u.Host] || u.User != nil || !hookPath.MatchString(u.EscapedPath()) {
			return FeedbackConfig{}, errors.New("invalid DISCORD_WEBHOOK_URL")
		}
		c.Webhook = "https://discord.com" + u.Path + "?wait=true"
	}
	if c.Donate != "" {
		u, err := url.Parse(c.Donate)
		if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil {
			return FeedbackConfig{}, errors.New("invalid DONATE_URL")
		}
	}
	return c, nil
}

type feedbackForm struct {
	Room, Token, Game, Note string
	Round, Stars            int
	Bug                     bool
}

// Chỉ nhận một lần mỗi ván từ người đang tham gia. Không gửi danh tính hoặc mã phòng lên Discord.
func (h *Hub) reserveFeedback(f feedbackForm) *Member {
	h.mu.Lock()
	defer h.mu.Unlock()
	room := h.rooms[f.Room]
	if room == nil || f.Token == "" {
		return nil
	}
	var state struct {
		Game, Phase string
		Round       int
		Players     []struct{ ID string }
	}
	if json.Unmarshal(room.state, &state) != nil || state.Game != f.Game || state.Round != f.Round || (state.Phase != "playing" && state.Phase != "paused" && state.Phase != "results") {
		return nil
	}
	for _, p := range state.Players {
		m := room.members[p.ID]
		if m != nil && m.Role == "player" && m.sess != nil && m.Token == f.Token && m.feedbackRound != f.Round && h.now().Sub(m.lastFeedback) > 3*time.Second {
			m.feedbackRound = f.Round
			m.lastFeedback = h.now()
			return m
		}
	}
	return nil
}

var feedbackClient = &http.Client{Timeout: 7 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func (sv *Server) submitFeedback(w http.ResponseWriter, r *http.Request) {
	if sv.feedback.Webhook == "" || !sameOrigin(r) {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	var f feedbackForm
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&f) != nil || f.Round <= 0 || f.Stars < 1 || f.Stars > 5 || len(f.Game) > 48 || len([]rune(f.Note)) > 700 {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	m := sv.hub.reserveFeedback(f)
	if m == nil {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	kind := "Trải nghiệm"
	if f.Bug {
		kind = "Báo lỗi"
	}
	b, _ := json.Marshal(map[string]any{"content": kind + " · " + f.Game + " · " + version + " · " + strings.Repeat("★", f.Stars) + strings.Repeat("☆", 5-f.Stars) + "\n" + strings.TrimSpace(f.Note), "allowed_mentions": map[string][]string{"parse": {}}})
	req, err := http.NewRequestWithContext(r.Context(), "POST", sv.feedback.Webhook, bytes.NewReader(b))
	if err == nil {
		req.Header.Set("Content-Type", "application/json")
		res, err := feedbackClient.Do(req)
		if err == nil {
			defer res.Body.Close()
			if res.StatusCode/100 == 2 {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
	}
	sv.hub.mu.Lock()
	if m.feedbackRound == f.Round {
		m.feedbackRound = 0
		m.lastFeedback = time.Time{}
	}
	sv.hub.mu.Unlock()
	w.WriteHeader(http.StatusBadGateway)
}
