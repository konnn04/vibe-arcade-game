package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestNewer(t *testing.T) {
	for _, c := range []struct {
		latest, current string
		want            bool
	}{
		{"0.6.2", "0.6.1", true}, {"v0.10.0", "0.9.9", true}, {"1.0.0", "0.99.99", true},
		{"0.6.1", "0.6.1", false}, {"0.6.1", "0.6.1-build.7", false}, {"0.6.0", "0.6.1", false}, {"0.9.9", "0.10.0", false},
		{"9.9.9", "dev", false}, {"hỏng", "0.6.1", false},
	} {
		if newer(c.latest, c.current) != c.want {
			t.Errorf("newer(%q, %q) != %v", c.latest, c.current, c.want)
		}
	}
}

func TestFetchLatest(t *testing.T) {
	const src = "https://github.com/a/b"
	if g := releaseAPI(src); g != "https://api.github.com/repos/a/b/releases/latest" {
		t.Fatal(g)
	}
	for body, want := range map[string]string{`{"tag_name":"v1.2.3"}`: "1.2.3", `{"tag_name":"x"}`: "", `<html>`: ""} {
		s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte(body)) }))
		u, err := fetchLatest(context.Background(), s.URL, src)
		s.Close()
		if u.Version != want || (err == nil) != (want != "") || (want != "" && u.URL != src+"/releases/latest") {
			t.Errorf("%s: %+v %v", body, u, err)
		}
	}
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(403) }))
	defer s.Close()
	if _, err := fetchLatest(context.Background(), s.URL, src); err == nil {
		t.Error("bị GitHub từ chối mà không báo lỗi")
	}
}
