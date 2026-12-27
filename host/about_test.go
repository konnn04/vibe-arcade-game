package main

import (
	"bytes"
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
	for _, w := range []string{"v1.2.3", "http://localhost:8081", "http://192.168.1.5:8081", a.Author, a.Source} {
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
