package main

import (
	"context"
	"encoding/json"
	"io"
	"io/fs"
	"net"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
)

const maxMessage = 1 << 20

type Server struct {
	feedback  FeedbackConfig
	branding  Branding
	update    atomic.Pointer[Update] // bản mới hơn, nil khi chưa thấy
	hub       *Hub
	static    fs.FS
	songs     string // thư mục nhạc người chơi tự thêm
	ip        string
	public    bool // chế độ internet: không lộ địa chỉ mạng trong
	httpPort  int
	httpsPort int

	sseMu sync.Mutex
	sse   map[string]*sseSession
}

type sseSession struct {
	*Session
	seen time.Time
}

func (sv *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/info", func(w http.ResponseWriter, r *http.Request) {
		ips := []string{}
		if !sv.public {
			ips = append(ips, lanIPs(sv.ip)...)
		}
		writeJSON(w, map[string]any{
			"public":  sv.public,
			"version": version, "ips": ips, "httpPort": sv.httpPort, "httpsPort": sv.httpsPort,
			"feedback": sv.feedback.Webhook != "", "donate": sv.feedback.Donate,
			"update": sv.update.Load(), "branding": sv.branding,
		})
	})
	mux.HandleFunc("POST /api/feedback", sv.submitFeedback)
	mux.HandleFunc("GET /api/rooms", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, sv.hub.list()) })
	mux.HandleFunc("GET /ws", sv.ws)
	mux.HandleFunc("POST /api/sse/open", sv.sseOpen)
	mux.HandleFunc("GET /api/sse/stream", sv.sseStream)
	mux.HandleFunc("POST /api/sse/send", sv.sseSend)
	mux.HandleFunc("GET /api/songs", sv.songList)
	mux.HandleFunc("GET /api/songs/{name}", sv.songGet)
	mux.HandleFunc("PUT /api/songs/{name}", sv.songPut)
	mux.HandleFunc("DELETE /api/songs/{name}", sv.songDelete)
	mux.HandleFunc("/", sv.files)
	return mux
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(v)
}

func (sv *Server) files(w http.ResponseWriter, r *http.Request) {
	p := strings.TrimPrefix(r.URL.Path, "/")
	if p == "" {
		p = "index.html"
	}
	if st, err := fs.Stat(sv.static, p); err != nil || st.IsDir() {
		if strings.HasPrefix(p, "assets/") || strings.HasPrefix(p, "api/") {
			http.NotFound(w, r)
			return
		}
		p = "index.html"
	}
	if strings.HasPrefix(p, "assets/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFileFS(w, r, sv.static, p)
}

func (sv *Server) ws(w http.ResponseWriter, r *http.Request) {
	c, err := websocket.Accept(w, r, nil) // mặc định chỉ nhận cùng origin
	if err != nil {
		return
	}
	c.SetReadLimit(maxMessage)
	s := newSession()
	s.ip = sv.peerIP(r)
	if !sv.public && localDisplay(r) {
		s.wakeDisplay = wakeDisplay
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	defer sv.hub.drop(s)

	go func() {
		defer c.CloseNow()
		tick := time.NewTicker(4 * time.Second)
		defer tick.Stop()
		write := func(b []byte) error {
			wctx, stop := context.WithTimeout(ctx, 8*time.Second)
			defer stop()
			return c.Write(wctx, websocket.MessageText, b)
		}
		for {
			select {
			case <-ctx.Done():
				return
			case <-s.done:
				return
			case b := <-s.out:
				if write(b) != nil {
					return
				}
			case b := <-s.vol:
				if write(b) != nil {
					return
				}
			case <-tick.C:
				// Chạy riêng để đợi pong mà không chặn việc gửi dữ liệu game.
				go func() {
					pctx, stop := context.WithTimeout(ctx, 8*time.Second)
					defer stop()
					if c.Ping(pctx) != nil {
						s.Close()
					}
				}()
			}
		}
	}()
	for {
		_, b, err := c.Read(ctx)
		if err != nil {
			return
		}
		sv.hub.handle(s, b)
	}
}

// peerIP là địa chỉ LAN của máy đang nối; mở ngay trên máy chủ thì lấy địa chỉ của máy chủ.
func (sv *Server) peerIP(r *http.Request) string {
	if sv.public {
		return ""
	}
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	if ip := net.ParseIP(h); ip == nil || ip.IsLoopback() {
		if l := lanIPs(sv.ip); len(l) > 0 {
			return l[0]
		}
	}
	return h
}

// SSE + POST là đường dự phòng: một số iPhone từ chối wss:// với chứng chỉ tự ký.

func (sv *Server) sseOpen(w http.ResponseWriter, r *http.Request) {
	id := randHex(16)
	sv.sseMu.Lock()
	s := newSession()
	s.ip = sv.peerIP(r)
	if !sv.public && localDisplay(r) {
		s.wakeDisplay = wakeDisplay
	}
	sv.sse[id] = &sseSession{Session: s, seen: time.Now()}
	sv.sseMu.Unlock()
	writeJSON(w, map[string]string{"sid": id})
}

func (sv *Server) sseGet(r *http.Request) *sseSession {
	sv.sseMu.Lock()
	defer sv.sseMu.Unlock()
	s := sv.sse[r.URL.Query().Get("sid")]
	if s != nil {
		s.seen = time.Now()
	}
	return s
}

func (sv *Server) sseStream(w http.ResponseWriter, r *http.Request) {
	s := sv.sseGet(r)
	fl, ok := w.(http.Flusher)
	if s == nil || !ok {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	fl.Flush()
	defer sv.hub.drop(s.Session)
	for {
		select {
		case <-r.Context().Done():
			return
		case <-s.done:
			return
		case b := <-s.out:
			if _, err := io.WriteString(w, "data: "+string(b)+"\n\n"); err != nil {
				return
			}
			fl.Flush()
		case b := <-s.vol:
			if _, err := io.WriteString(w, "data: "+string(b)+"\n\n"); err != nil {
				return
			}
			fl.Flush()
		}
	}
}

func (sv *Server) sseSend(w http.ResponseWriter, r *http.Request) {
	s := sv.sseGet(r)
	if s == nil {
		http.NotFound(w, r)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxMessage))
	if err != nil {
		return
	}
	sv.hub.handle(s.Session, b)
	w.WriteHeader(http.StatusNoContent)
}

func (sv *Server) janitor() {
	for range time.Tick(2 * time.Second) {
		sv.hub.sweep()
		sv.sseMu.Lock()
		for id, s := range sv.sse {
			if time.Since(s.seen) > 12*time.Second {
				delete(sv.sse, id)
				go sv.hub.drop(s.Session)
			}
		}
		sv.sseMu.Unlock()
	}
}

var wakeDisplay func()

// Chỉ trình duyệt mở ngay trên máy chủ mới được giữ sáng máy này.
func localDisplay(r *http.Request) bool {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	addr, _ := r.Context().Value(http.LocalAddrContextKey).(*net.TCPAddr)
	return ip != nil && (ip.IsLoopback() || (addr != nil && ip.Equal(addr.IP)))
}
