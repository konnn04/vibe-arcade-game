// Riikon Arcade Games: một file chạy duy nhất, biến máy này thành "đầu máy game" cho mạng nội bộ.
package main

import (
	"crypto/tls"
	"embed"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

//go:embed all:webdist
var webdist embed.FS

var version = "dev"

func listen(port int) (net.Listener, int, error) {
	var err error
	for p := port; p < port+20; p++ {
		var l net.Listener
		if l, err = net.Listen("tcp4", fmt.Sprintf(":%d", p)); err == nil {
			return l, p, nil
		}
	}
	return nil, 0, err
}

func openBrowser(url string) {
	switch runtime.GOOS {
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "linux":
		_ = exec.Command("xdg-open", url).Start()
	}
}

func main() {
	cfg, err := os.UserConfigDir()
	if err != nil {
		cfg = "."
	}
	config := flag.String("config", "", "tệp JSON tùy chỉnh giao diện và góp ý / branding and feedback JSON file")
	port := flag.Int("port", 8080, "cổng HTTP / HTTP port")
	sport := flag.Int("https-port", 8443, "cổng HTTPS, cần cho cảm biến nghiêng / HTTPS port, needed for tilt")
	data := flag.String("data", filepath.Join(cfg, "arcade-lan"), "thư mục lưu chứng chỉ / certificate folder")
	ip := flag.String("ip", "", "ép địa chỉ LAN trên mã QR / force the LAN address in the QR code")
	noOpen := flag.Bool("no-open", false, "không tự mở trình duyệt / do not open a browser")
	noUpdate := flag.Bool("no-update-check", false, "không hỏi GitHub xem có bản mới / do not ask GitHub for a newer version")
	showVer := flag.Bool("version", false, "in phiên bản / print version")
	flag.Parse()
	if *showVer {
		fmt.Println(version)
		return
	}

	app, err := loadAbout(*config)
	if err != nil {
		log.Fatalf("Không đọc được cấu hình / Invalid config %q: %v", *config, err)
	}

	static, _ := fs.Sub(webdist, "webdist")
	feedback, err := feedbackConfig(*config)
	if err != nil {
		log.Fatal(err)
	}
	app.Donate = feedback.Donate
	sv := &Server{feedback: feedback, branding: app.Branding, hub: newHub(), static: static, ip: *ip, songs: filepath.Join(*data, "songs"), sse: map[string]*sseSession{}}
	l, hp, err := listen(*port)
	if err != nil {
		log.Fatalf("Không mở được cổng / Cannot open port %d: %v", *port, err)
	}
	sv.httpPort = hp
	h := sv.routes()
	quiet := log.New(io.Discard, "", 0)

	if sl, sp, err := listen(*sport); err != nil {
		log.Printf("Không mở được HTTPS, cảm biến nghiêng sẽ tắt / HTTPS unavailable, tilt disabled: %v", err)
	} else {
		sv.httpsPort = sp
		cfg := &tls.Config{MinVersion: tls.VersionTLS12, GetCertificate: certSource(*data, *ip)}
		srv := &http.Server{Handler: h, TLSConfig: cfg, ErrorLog: quiet, ReadHeaderTimeout: 10 * time.Second}
		go func() { log.Println("HTTPS dừng:", srv.ServeTLS(sl, "", "")) }()
	}
	go sv.janitor()

	banner(os.Stdout, version, app, hp, lanIPs(*ip))
	if !*noUpdate && semver.MatchString(version) {
		src := about().Source
		go watchUpdates(os.Stdout, version, releaseAPI(src), src, &sv.update)
	}
	if !*noOpen {
		openBrowser(fmt.Sprintf("http://localhost:%d", hp))
	}
	srv := &http.Server{Handler: h, ErrorLog: quiet, ReadHeaderTimeout: 10 * time.Second}
	log.Fatal(srv.Serve(l))
}

// certSource cấp lại chứng chỉ khi máy đổi địa chỉ IP (đổi Wi-Fi chẳng hạn).
func certSource(dir, ip string) func(*tls.ClientHelloInfo) (*tls.Certificate, error) {
	type cached struct {
		c  *tls.Certificate
		at time.Time
	}
	sem := make(chan cached, 1)
	sem <- cached{}
	return func(*tls.ClientHelloInfo) (*tls.Certificate, error) {
		v := <-sem
		defer func() { sem <- v }()
		if v.c == nil || time.Since(v.at) > 30*time.Second {
			c, err := loadCert(dir, lanIPs(ip))
			if err != nil {
				return nil, err
			}
			v = cached{&c, time.Now()}
		}
		return v.c, nil
	}
}
