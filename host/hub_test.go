package main

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"
)

type tc struct {
	*Session
	h *Hub
}

func (c tc) send(s string) { c.h.handle(c.Session, []byte(s)) }

// last trả về tin mới nhất có loại t đang nằm trong hàng đợi.
func (c tc) last(t string) map[string]any {
	var out map[string]any
	for {
		select {
		case b := <-c.out:
			var m map[string]any
			_ = json.Unmarshal(b, &m)
			if m["t"] == t {
				out = m
			}
		default:
			return out
		}
	}
}

func join(h *Hub, role, room, token string) (tc, map[string]any) {
	c := tc{newSession(), h}
	c.send(fmt.Sprintf(`{"t":"hello","role":%q,"room":%q,"token":%q,"name":"x"}`, role, room, token))
	var w map[string]any
	select {
	case b := <-c.out:
		_ = json.Unmarshal(b, &w)
	default:
	}
	return c, w
}

func TestLimitsAndRelay(t *testing.T) {
	h := newHub()
	host, w := join(h, "screen", "", "")
	code := w["room"].(string)
	var players []tc
	for i := 0; i < maxPlayers; i++ {
		p, pw := join(h, "player", code, "")
		if pw["t"] != "welcome" || int(pw["slot"].(float64)) != i {
			t.Fatalf("player %d: %v", i, pw)
		}
		players = append(players, p)
	}
	if _, e := join(h, "player", code, ""); e["code"] != "full_player" {
		t.Fatalf("người thứ 9 phải bị từ chối: %v", e)
	}
	second, _ := join(h, "screen", code, "")
	if _, e := join(h, "screen", code, ""); e["code"] != "full_screen" {
		t.Fatalf("màn hình thứ 3 phải bị từ chối: %v", e)
	}
	if _, e := join(h, "player", "ZZZZ", ""); e["code"] != "no_room" {
		t.Fatalf("phòng không tồn tại: %v", e)
	}
	host.last("")
	players[0].last("")
	players[1].last("")
	players[0].send(`{"t":"to","to":"host","d":{"a":1}}`)
	if m := host.last("msg"); m == nil || m["d"].(map[string]any)["a"] != 1.0 {
		t.Fatal("host không nhận được input")
	}
	players[0].send(`{"t":"to","to":"players","d":1}`)
	if players[1].last("msg") != nil {
		t.Fatal("người chơi không được phát cho người chơi khác")
	}
	host.send(`{"t":"to","to":"all","d":2}`)
	if players[1].last("msg") == nil || second.last("msg") == nil {
		t.Fatal("host phát all phải tới mọi máy")
	}
}

func TestReconnectKeepsSlotAndState(t *testing.T) {
	h := newHub()
	host, w := join(h, "screen", "", "")
	code := w["room"].(string)
	_, _ = join(h, "player", code, "")
	p, pw := join(h, "player", code, "")
	host.send(`{"t":"state","d":{"phase":"playing"}}`)
	h.drop(p.Session)
	p2, pw2 := join(h, "player", code, pw["token"].(string))
	if pw2["id"] != pw["id"] || pw2["slot"] != pw["slot"] {
		t.Fatalf("phải giữ chỗ cũ: %v vs %v", pw2, pw)
	}
	if s := p2.last("state"); s == nil {
		t.Fatal("vào lại phải nhận được trạng thái phòng")
	}
}

func TestHostPromotionAndRestart(t *testing.T) {
	h := newHub()
	now := time.Now()
	h.now = func() time.Time { return now }
	host, w := join(h, "screen", "", "")
	code := w["room"].(string)
	second, w2 := join(h, "screen", code, "")
	h.drop(host.Session)
	h.sweep()
	if h.rooms[code].hostID != w["id"] {
		t.Fatal("phải đợi màn hình chính trong thời gian ân hạn")
	}
	now = now.Add(hostGrace + time.Second)
	h.sweep()
	if h.rooms[code].hostID != w2["id"] {
		t.Fatal("màn hình phụ phải lên thay")
	}
	h.drop(second.Session)
	now = now.Add(roomTTL + time.Second)
	h.sweep()
	if len(h.rooms) != 0 {
		t.Fatal("phòng trống phải được dọn")
	}
	_, w3 := join(h, "screen", code, w["token"].(string))
	if w3["room"] != code {
		t.Fatal("màn hình cũ phải mở lại đúng mã phòng")
	}
}

func TestSlowClientDropsVolatileOnly(t *testing.T) {
	s := newSession()
	for i := 0; i < 100; i++ {
		s.push([]byte("x"), true)
	}
	s.push([]byte("mới"), true)
	if b := <-s.vol; string(b) != "mới" || len(s.vol) != 0 || len(s.out) != 0 {
		t.Fatalf("phải chỉ còn gói mới nhất, được %q", b)
	}
	for i := 0; i <= outQueue; i++ {
		s.push([]byte("x"), false)
	}
	select {
	case <-s.done:
	default:
		t.Fatal("máy quá chậm phải bị ngắt")
	}
}

func TestSecondScreenWaitsForMainAfterRestart(t *testing.T) {
	h := newHub()
	c := tc{newSession(), h}
	c.send(`{"t":"hello","role":"screen","room":"ABCD","token":"old2","wait":true}`)
	if e := c.last("error"); e == nil || e["code"] != "no_room" {
		t.Fatalf("màn hình phụ không được giành phòng: %v", e)
	}
	_, w := join(h, "screen", "ABCD", "old1")
	c.send(`{"t":"hello","role":"screen","room":"ABCD","token":"old2","wait":true}`)
	if w2 := c.last("welcome"); w2 == nil {
		t.Fatal("màn hình phụ phải vào được khi phòng đã mở lại")
	}
	if r := h.rooms["ABCD"]; r == nil || r.hostID != w["id"] {
		t.Fatal("màn hình chính phải giữ quyền")
	}
}

func TestWakeDisplay(t *testing.T) {
	h := newHub()
	screen, room := join(h, "screen", "", "")
	player, _ := join(h, "player", room["room"].(string), "")
	n := 0
	screen.wakeDisplay = func() { n++ }
	player.wakeDisplay = screen.wakeDisplay
	screen.send(`{"t":"ping","visible":true}`)
	screen.send(`{"t":"ping","visible":false}`)
	player.send(`{"t":"ping","visible":true}`)
	if n != 1 {
		t.Fatalf("got %d display pulses", n)
	}
}
