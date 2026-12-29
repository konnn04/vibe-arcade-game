package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"html/template"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Chế độ internet: người lạ chỉ thấy trang hỏi mật khẩu. Chưa qua cổng thì không
// tải được web, không thấy danh sách phòng, không mở được kết nối nào.

const (
	gateCookie   = "arcade_gate"
	gateDays     = 30
	gateTries    = 8 // số lần sai cho mỗi địa chỉ trong một cửa sổ
	gateAllTries = 300
	gateWindow   = 10 * time.Minute
	minPassword  = 8
)

type Gate struct {
	pass [32]byte // băm của mật khẩu, để so sánh luôn cùng độ dài
	key  []byte
	now  func() time.Time

	mu    sync.Mutex
	since time.Time
	fails map[string]int
	all   int
}

func truthy(s string) bool {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "1", "true", "yes", "on":
		return true
	}
	return false
}

// newGate giữ khoá ký trong thư mục dữ liệu để khởi động lại không bắt mọi người
// nhập lại. Mật khẩu cũng góp vào khoá: đổi mật khẩu là vé cũ hết hiệu lực.
func newGate(password, dir string) (*Gate, error) {
	if len([]rune(password)) < minPassword {
		return nil, fmt.Errorf("chế độ internet cần biến môi trường PASSWORD dài ít nhất %d ký tự / internet mode needs a PASSWORD environment variable of at least %d characters", minPassword, minPassword)
	}
	file := filepath.Join(dir, "gate.key")
	seed, err := os.ReadFile(file)
	if err != nil || len(seed) != 32 {
		seed = make([]byte, 32)
		if _, err := rand.Read(seed); err != nil {
			return nil, err
		}
		if err := os.MkdirAll(dir, 0o700); err == nil {
			_ = os.WriteFile(file, seed, 0o600)
		}
	}
	m := hmac.New(sha256.New, seed)
	m.Write([]byte(password))
	return &Gate{pass: sha256.Sum256([]byte(password)), key: m.Sum(nil), now: time.Now, fails: map[string]int{}}, nil
}

func (g *Gate) sign(until string) string {
	m := hmac.New(sha256.New, g.key)
	m.Write([]byte(until))
	return hex.EncodeToString(m.Sum(nil))
}

func (g *Gate) ticket() string {
	until := strconv.FormatInt(g.now().Add(gateDays*24*time.Hour).Unix(), 10)
	return until + "." + g.sign(until)
}

func (g *Gate) valid(r *http.Request) bool {
	c, err := r.Cookie(gateCookie)
	if err != nil {
		return false
	}
	until, mac, ok := strings.Cut(c.Value, ".")
	if !ok || !hmac.Equal([]byte(mac), []byte(g.sign(until))) {
		return false
	}
	t, err := strconv.ParseInt(until, 10, 64)
	return err == nil && g.now().Unix() < t
}

// take xin một lượt thử; false là đã sai quá nhiều.
func (g *Gate) take(ip string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if now := g.now(); now.Sub(g.since) > gateWindow {
		g.since, g.fails, g.all = now, map[string]int{}, 0
	}
	if g.fails[ip] >= gateTries || g.all >= gateAllTries {
		return false
	}
	g.fails[ip]++
	g.all++
	return true
}

func (g *Gate) forgive(ip string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.all -= g.fails[ip]
	delete(g.fails, ip)
}

// clientIP: đứng sau proxy trong mạng riêng thì tin địa chỉ mà proxy đó ghi thêm vào cuối.
func clientIP(r *http.Request) string {
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	if ip := net.ParseIP(h); ip != nil && (ip.IsLoopback() || ip.IsPrivate()) {
		l := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
		if f := net.ParseIP(strings.TrimSpace(l[len(l)-1])); f != nil {
			h = f.String()
		}
	}
	// Một nhà mạng cấp cả dải /64 cho một người dùng IPv6
	if ip := net.ParseIP(h); ip != nil && ip.To4() == nil {
		return ip.Mask(net.CIDRMask(64, 128)).String()
	}
	return h
}

func overTLS(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

// inside chỉ cho quay về một đường dẫn trên chính trang này.
func inside(next string) string {
	u, err := url.Parse(next)
	if err != nil || u.IsAbs() || u.Host != "" || !strings.HasPrefix(next, "/") || strings.HasPrefix(next, "//") || strings.ContainsAny(next, "\\\r\n") {
		return "/"
	}
	return next
}

func (g *Gate) wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Robots-Tag", "noindex, nofollow")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		switch {
		case r.URL.Path == "/healthz":
			_, _ = w.Write([]byte("ok"))
		case r.URL.Path == "/gate" && r.Method == http.MethodPost:
			g.login(w, r)
		case g.valid(r):
			next.ServeHTTP(w, r)
		case r.Method == http.MethodGet && strings.Contains(r.Header.Get("Accept"), "text/html"):
			g.page(w, r, http.StatusUnauthorized, inside(r.URL.RequestURI()), "")
		default:
			h.Set("Cache-Control", "no-store")
			http.Error(w, "locked", http.StatusUnauthorized)
		}
	})
}

func (g *Gate) login(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if !sameOrigin(r) || r.ParseForm() != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	next, ip := inside(r.PostForm.Get("next")), clientIP(r)
	if !g.take(ip) {
		w.Header().Set("Retry-After", strconv.Itoa(int(gateWindow.Seconds())))
		g.page(w, r, http.StatusTooManyRequests, next, "slow")
		return
	}
	sum := sha256.Sum256([]byte(r.PostForm.Get("password")))
	if subtle.ConstantTimeCompare(sum[:], g.pass[:]) != 1 {
		g.page(w, r, http.StatusUnauthorized, next, "wrong")
		return
	}
	g.forgive(ip)
	http.SetCookie(w, &http.Cookie{Name: gateCookie, Value: g.ticket(), Path: "/", MaxAge: gateDays * 24 * 3600, HttpOnly: true, Secure: overTLS(r), SameSite: http.SameSiteLaxMode})
	http.Redirect(w, r, next, http.StatusSeeOther)
}

func (g *Gate) page(w http.ResponseWriter, r *http.Request, code int, next, why string) {
	t := map[string]string{"lang": "vi", "title": "Nhập mật khẩu", "label": "Mật khẩu", "go": "Vào chơi", "hint": "Hỏi người mở máy chủ để lấy mật khẩu.", "wrong": "Mật khẩu chưa đúng.", "slow": "Sai nhiều lần quá. Đợi 10 phút rồi thử lại."}
	if l := strings.ToLower(r.Header.Get("Accept-Language")); l != "" && !strings.Contains(l, "vi") {
		t = map[string]string{"lang": "en", "title": "Enter the password", "label": "Password", "go": "Play", "hint": "Ask whoever runs this server for the password.", "wrong": "That password is not right.", "slow": "Too many wrong tries. Wait 10 minutes and try again."}
	}
	h := w.Header()
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
	w.WriteHeader(code)
	_ = gatePage.Execute(w, map[string]any{"T": t, "Next": next, "Error": t[why]})
}

var gatePage = template.Must(template.New("gate").Parse(`<!doctype html>
<html lang="{{.T.lang}}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>{{.T.title}}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:20px;background:#1b1530;color:#fff4dc;font:600 17px/1.45 system-ui,sans-serif}
form{width:min(360px,100%);display:grid;gap:14px}h1{margin:0;font-size:27px;line-height:1.15}p{margin:0;color:#c9bfdc;font-weight:500;font-size:15px}
label{display:grid;gap:6px}input{width:100%;padding:13px 14px;border:2px solid #6a5a94;border-radius:10px;background:#2a2147;color:#fff;font:inherit}input:focus{outline:3px solid #ffc451;outline-offset:1px;border-color:transparent}
button{padding:14px;border:0;border-radius:10px;background:#ffc451;color:#1b1530;font:inherit;font-weight:800;cursor:pointer}button:active{transform:translateY(1px)}.bad{color:#ff9d8a;font-weight:700}
</style></head><body><form method="post" action="/gate"><h1>{{.T.title}}</h1>
<input type="hidden" name="next" value="{{.Next}}"><label>{{.T.label}}<input type="password" name="password" autocomplete="current-password" required autofocus></label>
{{if .Error}}<p class="bad" role="alert">{{.Error}}</p>{{end}}<button>{{.T.go}}</button><p>{{.T.hint}}</p></form></body></html>`))
