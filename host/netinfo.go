package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// lanIPs trả về các địa chỉ IPv4 nội bộ, địa chỉ dễ dùng nhất đứng đầu.
func lanIPs(forced string) []string {
	score := map[string]int{}
	if forced != "" {
		score[forced] = 100
	}
	// "Dial" UDP không gửi gói tin nào, chỉ hỏi hệ điều hành sẽ dùng card mạng nào.
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil {
		if a, ok := c.LocalAddr().(*net.UDPAddr); ok && a.IP.IsPrivate() {
			score[a.IP.String()] += 50
		}
		c.Close()
	}
	ifs, _ := net.Interfaces() // Android chặn lệnh này, khi đó dùng --ip
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		n := strings.ToLower(i.Name)
		virtual := false
		for _, k := range []string{"vethernet", "virtual", "vmware", "vbox", "docker", "wsl", "tailscale", "zerotier", "hamachi", "tun", "tap", "br-", "veth"} {
			virtual = virtual || strings.Contains(n, k)
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok || ipn.IP.To4() == nil || !ipn.IP.IsPrivate() {
				continue
			}
			s := 10
			if virtual {
				s = -60
			} else if strings.HasPrefix(ipn.IP.String(), "192.168.") {
				s = 15
			}
			score[ipn.IP.String()] += s
		}
	}
	out := make([]string, 0, len(score))
	for ip := range score {
		out = append(out, ip)
	}
	sort.Slice(out, func(a, b int) bool {
		if score[out[a]] != score[out[b]] {
			return score[out[a]] > score[out[b]]
		}
		return out[a] < out[b]
	})
	return out
}

// loadCert tạo chứng chỉ tự ký. Trình duyệt chỉ mở cảm biến nghiêng trên HTTPS.
func loadCert(dir string, ips []string) (tls.Certificate, error) {
	certFile, keyFile := filepath.Join(dir, "cert.pem"), filepath.Join(dir, "key.pem")
	if c, err := tls.LoadX509KeyPair(certFile, keyFile); err == nil {
		if leaf, err := x509.ParseCertificate(c.Certificate[0]); err == nil && time.Until(leaf.NotAfter) > 7*24*time.Hour {
			ok := true
			for _, ip := range ips {
				ok = ok && leaf.VerifyHostname(ip) == nil
			}
			if ok {
				return c, nil
			}
		}
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return tls.Certificate{}, err
	}
	serial, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 120))
	tpl := &x509.Certificate{
		SerialNumber: serial,
		Subject:      pkix.Name{CommonName: "Riikon Arcade Games"},
		NotBefore:    time.Now().Add(-24 * time.Hour),
		NotAfter:     time.Now().Add(390 * 24 * time.Hour),
		KeyUsage:     x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		DNSNames:     []string{"localhost"},
		IPAddresses:  []net.IP{net.IPv4(127, 0, 0, 1)},
	}
	for _, ip := range ips {
		tpl.IPAddresses = append(tpl.IPAddresses, net.ParseIP(ip))
	}
	der, err := x509.CreateCertificate(rand.Reader, tpl, tpl, &key.PublicKey, key)
	if err != nil {
		return tls.Certificate{}, err
	}
	kb, err := x509.MarshalECPrivateKey(key)
	if err != nil {
		return tls.Certificate{}, err
	}
	cp := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})
	kp := pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: kb})
	// Không ghi được đĩa thì vẫn chạy, chỉ là lần sau phải tạo lại.
	if os.MkdirAll(dir, 0o700) == nil {
		_ = os.WriteFile(certFile, cp, 0o600)
		_ = os.WriteFile(keyFile, kp, 0o600)
	}
	return tls.X509KeyPair(cp, kp)
}
