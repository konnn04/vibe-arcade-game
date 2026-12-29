package main

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBanner(t *testing.T) {
	a := about()
	if a.Author == "" || !strings.HasPrefix(a.Source, "https://") || (a.Donate != "" && !strings.HasPrefix(a.Donate, "https://")) {
		t.Fatalf("about.json: %+v", a)
	}
	show := func(a About) string {
		var b bytes.Buffer
		banner(&b, "1.2.3", a, 8081, []string{"192.168.1.5"})
		return b.String()
	}
	a.Donate = ""
	s := show(a)
	for _, w := range []string{a.Name, "v1.2.3", "http://localhost:8081", "http://192.168.1.5:8081", a.Author, a.Source} {
		if !strings.Contains(s, w) {
			t.Errorf("thiếu %q trong:\n%s", w, s)
		}
	}
	if strings.Contains(s, "Donate") {
		t.Error("chưa có link mà vẫn hiện dòng ủng hộ")
	}
	a.Donate = "https://example.com/me"
	if !strings.Contains(show(a), a.Donate) {
		t.Error("có link mà không hiện")
	}
}

func TestBrandingConfig(t *testing.T) {
	path := filepath.Join(t.TempDir(), "config.json")
	save := func(json string) {
		if err := os.WriteFile(path, []byte(json), 0600); err != nil {
			t.Fatal(err)
		}
	}
	save(`{"name":"  Nhà & Bạn  ", "introMs":0,"introText":"Chào bạn!","source":"ignored","mascot":"Cáo"}`)
	a, err := loadAbout(path)
	if err != nil || a.Name != "Nhà & Bạn" || a.Mascot != "Cáo" || a.IntroText != "Chào bạn!" || a.IntroMS != 0 || a.Source != about().Source || a.Author != about().Author {
		t.Fatalf("config: %+v %v", a, err)
	}
	sv := Server{branding: a.Branding}
	w := httptest.NewRecorder()
	sv.routes().ServeHTTP(w, httptest.NewRequest("GET", "/api/info", nil))
	var info struct{ Branding Branding }
	if err := json.Unmarshal(w.Body.Bytes(), &info); err != nil || info.Branding != a.Branding {
		t.Fatal(w.Body.String())
	}
	for _, bad := range []string{`{"name":" "}`, `{"introMs":-5}`, `{"introMs":"10"}`, `{`} {
		save(bad)
		if _, err := loadAbout(path); err == nil {
			t.Errorf("should reject %s", bad)
		}
	}
}
