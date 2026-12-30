package main

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLocalConfig(t *testing.T) {
	a, b := t.TempDir(), t.TempDir()
	if localConfig(a, b) != "" {
		t.Fatal("found a missing file")
	}
	p := filepath.Join(b, "arcade.json")
	if err := os.WriteFile(p, []byte("\xef\xbb\xbf{\"discordWebhookUrl\":\"https://discordapp.com/api/webhooks/1/test-only\"}"), 0600); err != nil {
		t.Fatal(err)
	}
	if c, err := feedbackConfig(localConfig(a, b)); err != nil || c.Webhook != "https://discord.com/api/webhooks/1/test-only?wait=true" {
		t.Fatal("arcade.json was not read", err)
	}
}

func TestFeedbackConfig(t *testing.T) {
	path := filepath.Join(t.TempDir(), "config.json")
	if err := os.WriteFile(path, []byte(`{"donateUrl":"https://example.org/file"}`), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("DISCORD_WEBHOOK_URL", "https://discord.com/api/webhooks/1/test-only")
	t.Setenv("DONATE_URL", "https://example.org/env")
	c, err := feedbackConfig(path)
	if err != nil || c.Donate != "https://example.org/env" || !strings.HasSuffix(c.Webhook, "?wait=true") {
		t.Fatal("expected environment override")
	}
	sv := Server{feedback: c, hub: newHub()}
	w := httptest.NewRecorder()
	sv.routes().ServeHTTP(w, httptest.NewRequest("GET", "/api/info", nil))
	if !strings.Contains(w.Body.String(), `"feedback":true`) || strings.Contains(w.Body.String(), "test-only") {
		t.Fatal("invalid public info")
	}
	t.Setenv("DISCORD_WEBHOOK_URL", "https://example.org/api/webhooks/1/test-only")
	if _, err := feedbackConfig(path); err == nil {
		t.Fatal("unexpected webhook accepted")
	}
	t.Setenv("DISCORD_WEBHOOK_URL", "")
	t.Setenv("DONATE_URL", "")
	if cfg, err := feedbackConfig(path); err != nil || cfg != (FeedbackConfig{}) {
		t.Fatal("empty environment override")
	}
}

func TestFeedbackSubmit(t *testing.T) {
	h := newHub()
	host, w := join(h, "screen", "", "")
	room := w["room"].(string)
	p, _ := join(h, "player", room, "")
	host.send(fmt.Sprintf(`{"t":"state","d":{"game":"golf","phase":"results","round":1,"players":[{"id":%q}]}}`, p.member.ID))
	payloads := make(chan string, 4)
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		payloads <- string(b)
		if len(payloads) == 1 {
			w.WriteHeader(503)
			return
		}
		w.WriteHeader(204)
	}))
	defer mock.Close()
	sv := Server{hub: h, feedback: FeedbackConfig{Webhook: mock.URL}}
	f := feedbackForm{Room: room, Token: p.member.Token, Game: "golf", Round: 1, Stars: 0, Note: "@everyone", Bug: true, Browser: "Chrome 131", Device: "điện thoại **Android** 14\n", Screen: strings.Repeat("9", 90)}
	check := func(code int) {
		t.Helper()
		w := httptest.NewRecorder()
		sv.submitFeedback(w, httptest.NewRequest("POST", "/api/feedback", bytes.NewReader(mustJSON(f))))
		if w.Code != code {
			t.Fatalf("want %d got %d", code, w.Code)
		}
	}
	check(400)
	f.Stars = 4
	f.Token = "invalid"
	check(403)
	f.Token = p.member.Token
	check(502)
	check(204)
	check(403)
	if len(payloads) != 2 {
		t.Fatal("invalid number of requests")
	}
	body := <-payloads
	if !strings.Contains(body, "★★★★☆") || !strings.Contains(body, `"parse":[]`) || !strings.Contains(body, " · điện thoại Android 14 · Chrome 131 · "+strings.Repeat("9", 48)+`\n`) || strings.Contains(body, f.Token) || strings.Contains(body, `"room"`) {
		t.Fatal("invalid feedback body")
	}
}

func TestBuiltHook(t *testing.T) {
	builtHook = "https://discord.com/api/webhooks/2/built"
	defer func() { builtHook = "" }()
	if c, err := feedbackConfig(""); err != nil || c.Webhook != "https://discord.com/api/webhooks/2/built?wait=true" {
		t.Fatal("bản đóng gói phải dùng webhook gắn sẵn", err)
	}
	t.Setenv("DISCORD_WEBHOOK_URL", "")
	if c, err := feedbackConfig(""); err != nil || c.Webhook != "" {
		t.Fatal("biến rỗng phải tắt được webhook gắn sẵn", err)
	}
}
