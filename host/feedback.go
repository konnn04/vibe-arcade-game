package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"time"
	"unicode"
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
	// Máy của người đánh giá, ô đánh giá có ghi rõ là gửi kèm
	Browser, Device, Screen string
}

// Chuỗi do trình duyệt gửi lên: bỏ ký tự điều khiển và dấu định dạng của Discord, cắt ngắn.
func plain(s string, n int) string {
	r := []rune(strings.TrimSpace(strings.Map(func(c rune) rune {
		if !unicode.IsPrint(c) || strings.ContainsRune("*_~|`<>[]()\\#", c) {
			return -1
		}
		return c
	}, s)))
	if len(r) > n {
		r = r[:n]
	}
	return string(r)
}

// Chỉ nhận một lần mỗi ván từ người đang tham gia. Không gửi mã phòng hay token lên Discord.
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

// Android không có /etc/resolv.conf nên Go không biết hỏi tên miền ở đâu, phải chỉ thẳng máy chủ DNS.
var feedbackDialer = func() *net.Dialer {
	d := &net.Dialer{Timeout: 5 * time.Second}
	if runtime.GOOS == "android" {
		d.Resolver = &net.Resolver{PreferGo: true, Dial: publicDNS}
	}
	return d
}()

func publicDNS(ctx context.Context, network, _ string) (net.Conn, error) {
	var d net.Dialer
	c, err := d.DialContext(ctx, network, "1.1.1.1:53")
	if err != nil {
		c, err = d.DialContext(ctx, network, "8.8.8.8:53")
	}
	return c, err
}

var feedbackClient = &http.Client{Timeout: 9 * time.Second, Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, DialContext: feedbackDialer.DialContext, ForceAttemptHTTP2: true, TLSHandshakeTimeout: 6 * time.Second}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

// Gửi một tin lên Discord. why: "net" là không ra được internet, "limit" là gửi quá nhanh, "hook" là Discord từ chối link.
// Không bao giờ in link ra log.
func (sv *Server) postFeedback(ctx context.Context, body map[string]any) (code int, why string) {
	b, _ := json.Marshal(body)
	req, err := http.NewRequestWithContext(ctx, "POST", sv.feedback.Webhook, bytes.NewReader(b))
	if err != nil {
		return 0, "hook"
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "DiscordBot (arcade-lan, "+version+")")
	res, err := feedbackClient.Do(req)
	if err != nil {
		var u *url.Error
		if errors.As(err, &u) {
			err = u.Err
		}
		log.Printf("Đánh giá: không nối được tới Discord / Rating: cannot reach Discord: %v", err)
		return 0, "net"
	}
	defer res.Body.Close()
	if res.StatusCode/100 == 2 {
		return res.StatusCode, ""
	}
	log.Printf("Đánh giá: Discord trả lỗi %d / Rating: Discord answered %d", res.StatusCode, res.StatusCode)
	if res.StatusCode == http.StatusTooManyRequests {
		return res.StatusCode, "limit"
	}
	if res.StatusCode >= 500 {
		return res.StatusCode, "net"
	}
	return res.StatusCode, "hook"
}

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
		http.Error(w, "round", http.StatusForbidden)
		return
	}
	kind := "Trải nghiệm"
	if f.Bug {
		kind = "Báo lỗi"
	}
	sv.hub.mu.Lock()
	who := []string{plain(m.Name, 32)}
	sv.hub.mu.Unlock()
	for _, s := range []string{f.Device, f.Browser, f.Screen} {
		who = append(who, plain(s, 48))
	}
	who = slices.DeleteFunc(who, func(s string) bool { return s == "" })
	body := map[string]any{"content": kind + " · " + f.Game + " · " + version + " · " + strings.Repeat("★", f.Stars) + strings.Repeat("☆", 5-f.Stars) + "\n" + strings.Join(who, " · ") + "\n" + strings.TrimSpace(f.Note), "allowed_mentions": map[string][]string{"parse": {}}}
	code, why := sv.postFeedback(r.Context(), body)
	if code == http.StatusBadRequest {
		// Kênh dạng diễn đàn bắt mỗi tin phải có tên bài.
		body["thread_name"] = kind + " · " + f.Game + " · " + version
		_, why = sv.postFeedback(r.Context(), body)
	}
	if why == "" {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	sv.hub.mu.Lock()
	if m.feedbackRound == f.Round {
		m.feedbackRound = 0
		m.lastFeedback = time.Time{}
	}
	sv.hub.mu.Unlock()
	http.Error(w, why, http.StatusBadGateway)
}
