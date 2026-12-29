package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestSongs(t *testing.T) {
	sv := &Server{hub: newHub(), static: fstest.MapFS{"index.html": {Data: []byte("x")}}, songs: t.TempDir(), sse: map[string]*sseSession{}}
	h := sv.routes()
	do := func(m, p, body, origin string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(m, p, strings.NewReader(body))
		if origin != "" {
			r.Header.Set("Origin", origin)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	if c := do("PUT", "/api/songs/u-abcd1.snd", "nhac", "http://example.com").Code; c != http.StatusNoContent {
		t.Fatal("ghi nhạc", c)
	}
	if c := do("PUT", "/api/songs/u-abcd1.json", `{"id":"u-abcd1"}`, "").Code; c != http.StatusNoContent {
		t.Fatal("ghi bản nhảy", c)
	}
	if b := do("GET", "/api/songs", "", "").Body.String(); !strings.Contains(b, "u-abcd1") {
		t.Fatal("danh sách", b)
	}
	if b := do("GET", "/api/songs/u-abcd1.snd", "", "").Body.String(); b != "nhac" {
		t.Fatal("đọc nhạc", b)
	}
	for _, x := range [][3]string{{"/api/songs/u-abcd2.json", "hỏng", ""}, {"/api/songs/u-abcd2.exe", "x", ""}, {"/api/songs/..%2Fa.json", "{}", ""}, {"/api/songs/u-abcd2.json", "{}", "http://xau.test"}} {
		if c := do("PUT", x[0], x[1], x[2]).Code; c < 400 {
			t.Fatal("phải từ chối", x, c)
		}
	}
	do("DELETE", "/api/songs/u-abcd1.json", "", "")
	if b := do("GET", "/api/songs", "", "").Body.String(); strings.Contains(b, "u-abcd1") {
		t.Fatal("chưa xoá", b)
	}
}
