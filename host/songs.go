package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// Nhạc người chơi tự thêm cho game nhảy. Mỗi bài là hai tệp trong <data>/songs:
// <id>.snd là tệp nhạc gốc, <id>.json là chỗ nhấn do trình duyệt phân tích.
const (
	maxSong  = 24 << 20
	maxChart = 256 << 10
	maxSongs = 60
)

var songName = regexp.MustCompile(`^u-[a-z0-9]{4,24}\.(snd|json)$`)

// Trang web lạ mở trong cùng trình duyệt không được ghi vào máy chủ.
func sameOrigin(r *http.Request) bool {
	o := r.Header.Get("Origin")
	if o == "" {
		return true
	}
	u, err := url.Parse(o)
	return err == nil && u.Host == r.Host
}

func (sv *Server) songList(w http.ResponseWriter, _ *http.Request) {
	out := []json.RawMessage{}
	files, _ := filepath.Glob(filepath.Join(sv.songs, "u-*.json"))
	sort.Strings(files)
	for _, f := range files {
		if _, err := os.Stat(strings.TrimSuffix(f, ".json") + ".snd"); err != nil {
			continue
		}
		if b, err := os.ReadFile(f); err == nil && json.Valid(b) {
			out = append(out, b)
		}
	}
	writeJSON(w, out)
}

func (sv *Server) songGet(w http.ResponseWriter, r *http.Request) {
	n := r.PathValue("name")
	if !songName.MatchString(n) || !strings.HasSuffix(n, ".snd") {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, max-age=86400")
	http.ServeFile(w, r, filepath.Join(sv.songs, n))
}

func (sv *Server) songPut(w http.ResponseWriter, r *http.Request) {
	n := r.PathValue("name")
	if !songName.MatchString(n) || !sameOrigin(r) || sv.songs == "" {
		http.Error(w, "bad", http.StatusBadRequest)
		return
	}
	chart, limit := strings.HasSuffix(n, ".json"), int64(maxSong)
	if chart {
		limit = maxChart
	}
	if l, _ := filepath.Glob(filepath.Join(sv.songs, "u-*.json")); len(l) >= maxSongs {
		http.Error(w, "full", http.StatusInsufficientStorage)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	if err != nil {
		http.Error(w, "big", http.StatusRequestEntityTooLarge)
		return
	}
	if chart && !json.Valid(b) {
		http.Error(w, "bad", http.StatusBadRequest)
		return
	}
	p := filepath.Join(sv.songs, n)
	if err := os.MkdirAll(sv.songs, 0o755); err == nil {
		if err = os.WriteFile(p+".tmp", b, 0o644); err == nil {
			err = os.Rename(p+".tmp", p)
		}
		if err == nil {
			w.WriteHeader(http.StatusNoContent)
			return
		}
	}
	http.Error(w, "disk", http.StatusInsufficientStorage)
}

func (sv *Server) songDelete(w http.ResponseWriter, r *http.Request) {
	n := r.PathValue("name")
	if !songName.MatchString(n) || !sameOrigin(r) || !strings.HasSuffix(n, ".json") {
		http.Error(w, "bad", http.StatusBadRequest)
		return
	}
	p := filepath.Join(sv.songs, strings.TrimSuffix(n, ".json"))
	for _, ext := range []string{".snd", ".json"} {
		if err := os.Remove(p + ext); err != nil && !os.IsNotExist(err) {
			http.Error(w, "delete", http.StatusInternalServerError)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}
