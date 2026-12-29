package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func gated(t *testing.T) (*Gate, *httptest.Server) {
	t.Helper()
	g, err := newGate("chuoi-hot-vit", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	sv := &Server{hub: newHub(), public: true, httpPort: 8080, sse: map[string]*sseSession{}, songs: t.TempDir(), static: fstest.MapFS{"index.html": {Data: []byte("TRANG PHONG")}, "assets/a.js": {Data: []byte("ma")}}}
	s := httptest.NewServer(g.wrap(sv.routes()))
	t.Cleanup(s.Close)
	return g, s
}

func ask(t *testing.T, method, u, body string, set ...string) (*http.Response, string) {
	t.Helper()
	r, _ := http.NewRequest(method, u, strings.NewReader(body))
	for i := 0; i+1 < len(set); i += 2 {
		r.Header.Set(set[i], set[i+1])
	}
	c := http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := c.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return res, string(b)
}

func TestGateHidesEverything(t *testing.T) {
	_, s := gated(t)
	for _, p := range []string{"/", "/?room=ABCD", "/api/info", "/api/rooms", "/ws", "/api/songs", "/assets/a.js", "/api/sse/stream?sid=x"} {
		res, body := ask(t, "GET", s.URL+p, "", "Accept", "text/html,*/*")
		if res.StatusCode != 401 || strings.Contains(body, "TRANG PHONG") || strings.Contains(body, "ips") {
			t.Fatalf("%s lộ ra ngoài: %d %q", p, res.StatusCode, body)
		}
	}
	if res, _ := ask(t, "POST", s.URL+"/api/sse/open", ""); res.StatusCode != 401 {
		t.Fatal("mở được SSE khi chưa qua cổng")
	}
	if res, b := ask(t, "GET", s.URL+"/healthz", ""); res.StatusCode != 200 || b != "ok" {
		t.Fatal("healthz")
	}
}

func TestGateLogin(t *testing.T) {
	g, s := gated(t)
	form := func(pw, next string) string { return url.Values{"password": {pw}, "next": {next}}.Encode() }
	H := []string{"Content-Type", "application/x-www-form-urlencoded", "Origin", s.URL}
	if res, _ := ask(t, "POST", s.URL+"/gate", form("sai-be-bet", "/"), H...); res.StatusCode != 401 || len(res.Cookies()) > 0 {
		t.Fatal("sai mật khẩu vẫn vào được")
	}
	if res, _ := ask(t, "POST", s.URL+"/gate", form("chuoi-hot-vit", "/"), "Content-Type", H[1], "Origin", "https://xau.example"); res.StatusCode != 400 {
		t.Fatal("nhận biểu mẫu từ trang khác")
	}
	res, _ := ask(t, "POST", s.URL+"/gate", form("chuoi-hot-vit", "/?room=ABCD"), append(H, "X-Forwarded-Proto", "https")...)
	if res.StatusCode != 303 || res.Header.Get("Location") != "/?room=ABCD" {
		t.Fatalf("đăng nhập: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	c := res.Cookies()[0]
	if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode {
		t.Fatalf("cookie lỏng lẻo: %+v", c)
	}
	in := func(v string) int {
		res, _ := ask(t, "GET", s.URL+"/api/info", "", "Cookie", gateCookie+"="+v)
		return res.StatusCode
	}
	if in(c.Value) != 200 {
		t.Fatal("có vé mà không vào được")
	}
	if _, b := ask(t, "GET", s.URL+"/api/info", "", "Cookie", gateCookie+"="+c.Value); !strings.Contains(b, `"ips":[]`) || !strings.Contains(b, `"public":true`) {
		t.Fatal("lộ địa chỉ mạng trong: " + b)
	}
	if in("9"+c.Value) == 200 || in("9999999999.abcd") == 200 || in("") == 200 {
		t.Fatal("vé giả vào được")
	}
	g.now = func() time.Time { return time.Now().Add((gateDays + 1) * 24 * time.Hour) }
	if in(c.Value) == 200 {
		t.Fatal("vé hết hạn vẫn dùng được")
	}
}

func TestGateSlowsGuessing(t *testing.T) {
	_, s := gated(t)
	try := func(ip, pw string) int {
		res, _ := ask(t, "POST", s.URL+"/gate", url.Values{"password": {pw}}.Encode(), "Content-Type", "application/x-www-form-urlencoded", "Origin", s.URL, "X-Forwarded-For", "1.1.1.1, "+ip)
		return res.StatusCode
	}
	for i := 0; i < gateTries; i++ {
		if c := try("203.0.113.5", "doan"); c != 401 {
			t.Fatal(i, c)
		}
	}
	if try("203.0.113.5", "chuoi-hot-vit") != 429 {
		t.Fatal("đoán mãi không bị chặn")
	}
	if try("203.0.113.6", "chuoi-hot-vit") != 303 {
		t.Fatal("chặn nhầm người khác")
	}
}

func TestGateRules(t *testing.T) {
	if _, err := newGate("ngan", t.TempDir()); err == nil {
		t.Fatal("nhận mật khẩu quá ngắn")
	}
	d := t.TempDir()
	a, _ := newGate("mat-khau-mot", d)
	b, _ := newGate("mat-khau-mot", d)
	c, _ := newGate("mat-khau-hai", d)
	if a.sign("1") != b.sign("1") || a.sign("1") == c.sign("1") {
		t.Fatal("khoá phải giữ qua lần khởi động và đổi theo mật khẩu")
	}
	for in, out := range map[string]string{"/?room=A": "/?room=A", "//xau.example": "/", "https://xau.example": "/", `/\xau.example`: "/", "": "/"} {
		if inside(in) != out {
			t.Fatalf("%q -> %q", in, inside(in))
		}
	}
}
