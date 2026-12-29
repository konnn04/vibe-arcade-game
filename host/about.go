package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"
)

// Thông tin dùng chung cho cửa sổ lệnh và app Android (build.gradle đọc cùng file này).
// Để "donate" trống thì mọi nơi đều ẩn dòng ủng hộ.
//
//go:embed about.json
var aboutJSON []byte

// Chỉ các trường hiển thị này được phép thay đổi từ tệp -config.
type Branding struct {
	Name       string `json:"name"`
	IntroText  string `json:"introText"`
	IntroMS    int    `json:"introMs"`
	Mascot     string `json:"mascot"`
	ShowAuthor bool   `json:"showAuthor"`
	Author     string `json:"author"`
}

type About struct {
	Branding
	Source string `json:"source"`
	Donate string `json:"donate"`
}

func about() (a About) {
	_ = json.Unmarshal(aboutJSON, &a)
	return
}

func loadAbout(path string) (About, error) {
	a := about()
	if path != "" {
		data, err := os.ReadFile(path)
		if err != nil {
			return a, err
		}
		if err := json.Unmarshal(data, &a.Branding); err != nil {
			return a, err
		}
	}
	a.Name = strings.TrimSpace(a.Name)
	if a.Name == "" || a.IntroMS < 0 {
		return a, fmt.Errorf("name không được trống, introMs không được âm")
	}
	return a, nil
}

func banner(w io.Writer, ver string, a About, port int, ips []string) {
	line := "  " + strings.Repeat("─", 62)
	row := func(k, v string) { fmt.Fprintf(w, "  %-30s %s\n", k, v) }
	fmt.Fprintf(w, "\n%s\n  %s  v%s\n%s\n\n", line, a.Name, strings.TrimPrefix(ver, "v"), line)
	row("Máy này / This device", fmt.Sprintf("http://localhost:%d", port))
	for _, ip := range ips {
		row("Máy khác / Other devices", fmt.Sprintf("http://%s:%d", ip, port))
	}
	if len(ips) == 0 {
		fmt.Fprint(w, "  Chưa có mạng LAN, hãy nối Wi-Fi hoặc cắm dây mạng.\n  No local network, connect to Wi-Fi or plug in a cable.\n")
	}
	fmt.Fprintf(w, "\n%s\n", line)
	row("Tác giả / Made by", a.Author)
	row("Mã nguồn / Source", a.Source)
	row("Âm thanh / Sounds", "CC0, OpenGameArt, Kenney, Freesound")
	if a.Donate != "" {
		row("Ủng hộ / Donate", a.Donate)
	}
	fmt.Fprintf(w, "%s\n\n  Giữ cửa sổ này mở trong lúc chơi. Nhấn Ctrl+C để tắt.\n  Keep this window open while playing. Press Ctrl+C to stop.\n\n", line)
}
