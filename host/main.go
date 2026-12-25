// Arcade LAN: một file chạy duy nhất, biến máy này thành "đầu máy game" cho mạng nội bộ.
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
	port := flag.Int("port", 8080, "cổng HTTP / HTTP port")
	sport := flag.Int("https-port", 8443, "cổng HTTPS, cần cho cảm biến nghiêng / HTTPS port, needed for tilt")
	data := flag.String("data", filepath.Join(cfg, "arcade-lan"), "thư mục lưu chứng chỉ / certificate folder")
	ip := flag.String("ip", "", "ép địa chỉ LAN trên mã QR / force the LAN address in the QR code")
	noOpen := flag.Bool("no-open", false, "không tự mở trình duyệt / do not open a browser")
	showVer := flag.Bool("version", false, "in phiên bản / print version")
	flag.Parse()
	if *showVer {
		fmt.Println(version)
		return
	}

	static, _ := fs.Sub(webdist, "webdist")
	sv := &Server{hub: newHub(), static: static, ip: *ip, sse: map[string]*sseSession{}}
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

	fmt.Printf("\n  ARCADE LAN %s\n\n  Màn hình / Screen (máy này / this device):  http://localhost:%d\n", version, hp)
	for _, a := range lanIPs(*ip) {
		fmt.Printf("  Máy khác / Other devices (LAN):             http://%s:%d\n", a, hp)
	}
	fmt.Print("\n  Giữ cửa sổ này mở trong lúc chơi. Nhấn Ctrl+C để tắt.\n  Keep this window open while playing. Press Ctrl+C to stop.\n\n")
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
