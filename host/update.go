package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

// Nhắc có bản mới, hỏi GitHub Releases. Không có mạng thì im lặng, game vẫn chạy bình thường.
// Trên Android thì app tự hỏi (UpdateCheck.java), vì Go không đọc được DNS của máy.

type Update struct {
	Version string `json:"version"`
	URL     string `json:"url"`
}

var semver = regexp.MustCompile(`^v?(\d+)\.(\d+)\.(\d+)`)

// newer chỉ so ba số đầu: bản phụ 0.6.1-build.5 ra sau 0.6.1 nên không bị nhắc lùi. Bản "dev" không bao giờ nhắc.
func newer(latest, current string) bool {
	a, b := semver.FindStringSubmatch(latest), semver.FindStringSubmatch(current)
	if a == nil || b == nil {
		return false
	}
	for i := 1; i <= 3; i++ {
		x, _ := strconv.Atoi(a[i])
		y, _ := strconv.Atoi(b[i])
		if x != y {
			return x > y
		}
	}
	return false
}

func releaseAPI(source string) string {
	return strings.Replace(source, "https://github.com/", "https://api.github.com/repos/", 1) + "/releases/latest"
}

func fetchLatest(ctx context.Context, api, source string) (u Update, err error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "GET", api, nil)
	if err != nil {
		return
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "arcade-lan")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return u, fmt.Errorf("GitHub: %s", res.Status)
	}
	var v struct {
		Tag string `json:"tag_name"`
	}
	if err = json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&v); err != nil {
		return
	}
	m := semver.FindString(v.Tag)
	if m == "" {
		return u, fmt.Errorf("số phiên bản lạ: %q", v.Tag)
	}
	return Update{strings.TrimPrefix(m, "v"), source + "/releases/latest"}, nil
}

// watchUpdates hỏi lúc mở rồi mỗi 12 giờ; lỗi mạng thì 30 phút sau thử lại. Mỗi bản mới chỉ báo ra cửa sổ lệnh một lần.
func watchUpdates(w io.Writer, current, api, source string, out *atomic.Pointer[Update]) {
	for {
		wait := 12 * time.Hour
		if u, err := fetchLatest(context.Background(), api, source); err != nil {
			wait = 30 * time.Minute
		} else if newer(u.Version, current) {
			if old := out.Swap(&u); old == nil || old.Version != u.Version {
				fmt.Fprintf(w, "  ★ Có bản mới / New version: v%s\n    Tải về / Download: %s\n\n", u.Version, u.URL)
			}
		}
		time.Sleep(wait)
	}
}
