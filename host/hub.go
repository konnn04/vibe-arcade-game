package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"math/big"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	maxPlayers = 8
	// Trên internet mỗi người xem mở một màn hình riêng
	publicScreens = 20
	maxRooms      = 50
	outQueue      = 256

	hostGrace    = 15 * time.Second
	playerGrace  = 3 * time.Minute
	evictOffline = 10 * time.Second
	roomTTL      = 10 * time.Minute
)

// Session là một kết nối đang sống (WebSocket hoặc SSE).
type Session struct {
	out         chan []byte
	vol         chan []byte // chỉ giữ gói hình mới nhất
	ip          string
	wakeDisplay func()
	done        chan struct{}
	once        sync.Once
	member      *Member
	room        *Room
}

func newSession() *Session {
	return &Session{out: make(chan []byte, outQueue), vol: make(chan []byte, 1), done: make(chan struct{})}
}

func (s *Session) Close() { s.once.Do(func() { close(s.done) }) }

// push không bao giờ chặn: máy chậm không được làm nghẽn cả phòng.
func (s *Session) push(b []byte, volatile bool) {
	if volatile {
		// Máy nhận không kịp thì thay gói cũ bằng gói mới, không xếp hàng.
		select {
		case <-s.vol:
		default:
		}
		select {
		case s.vol <- b:
		default:
		}
		return
	}
	select {
	case s.out <- b:
	default:
		s.Close()
	}
}

// Member là một thành viên phòng; vẫn tồn tại khi rớt mạng để vào lại đúng chỗ.
type Member struct {
	lastFeedback  time.Time
	feedbackRound int
	ID            string
	Token         string
	Role          string
	Slot          int
	Name          string
	Caps          json.RawMessage
	sess          *Session
	lastSeen      time.Time
	joined        time.Time
}

type Room struct {
	Code    string
	members map[string]*Member
	hostID  string
	state   json.RawMessage
	active  time.Time
}

type Hub struct {
	mu    sync.Mutex
	rooms map[string]*Room
	// screens: số màn hình tối đa mỗi phòng
	screens int
	now     func() time.Time
}

func newHub() *Hub { return &Hub{rooms: map[string]*Room{}, now: time.Now, screens: 2} }

type inMsg struct {
	T       string          `json:"t"`
	Role    string          `json:"role"`
	Room    string          `json:"room"`
	Token   string          `json:"token"`
	Name    string          `json:"name"`
	Caps    json.RawMessage `json:"caps"`
	To      string          `json:"to"`
	V       int             `json:"v"`
	ID      string          `json:"id"`
	Visible bool            `json:"visible"`
	TS      float64         `json:"ts"`
	Wait    bool            `json:"wait"` // màn hình phụ: chờ màn hình chính mở lại phòng
	D       json.RawMessage `json:"d"`
}

type memberView struct {
	ID     string          `json:"id"`
	Role   string          `json:"role"`
	Slot   int             `json:"slot"`
	Name   string          `json:"name"`
	Caps   json.RawMessage `json:"caps,omitempty"`
	Online bool            `json:"online"`
	Host   bool            `json:"host"`
	IP     string          `json:"ip,omitempty"` // để hai máy nối thẳng với nhau
}

type roomInfo struct {
	Code    string `json:"code"`
	Players int    `json:"players"`
	Screens int    `json:"screens"`
}

func mustJSON(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		return []byte(`{"t":"error","code":"internal"}`)
	}
	return b
}

func randHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

const codeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ"

func validCode(c string) bool {
	if len(c) != 4 {
		return false
	}
	for _, r := range c {
		if !strings.ContainsRune(codeAlphabet, r) {
			return false
		}
	}
	return true
}

func (h *Hub) newCode() string {
	for {
		b := make([]byte, 4)
		for i := range b {
			n, _ := rand.Int(rand.Reader, big.NewInt(int64(len(codeAlphabet))))
			b[i] = codeAlphabet[n.Int64()]
		}
		if _, ok := h.rooms[string(b)]; !ok {
			return string(b)
		}
	}
}

func cleanName(s string) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) > 14 {
		r = r[:14]
	}
	return string(r)
}

func (h *Hub) handle(s *Session, raw []byte) {
	var m inMsg
	if json.Unmarshal(raw, &m) != nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if m.T == "ping" {
		if m.Visible && s.wakeDisplay != nil && s.member != nil && s.member.sess == s && s.member.Role == "screen" {
			s.wakeDisplay()
		}
		s.push(mustJSON(map[string]any{"t": "pong", "ts": m.TS}), false)
		return
	}
	if m.T == "hello" {
		if s.member == nil {
			h.hello(s, &m)
		}
		return
	}
	me, room := s.member, s.room
	if me == nil || me.sess != s {
		return
	}
	switch m.T {
	case "to":
		h.relay(room, me, &m)
	case "state":
		if room.hostID == me.ID {
			room.state = m.D
			b := mustJSON(map[string]any{"t": "state", "d": m.D})
			room.each(func(o *Member) {
				if o != me {
					o.sess.push(b, false)
				}
			})
		}
	case "profile":
		if n := cleanName(m.Name); n != "" {
			me.Name = n
		}
		if len(m.Caps) > 0 && len(m.Caps) < 2048 {
			me.Caps = m.Caps
		}
		room.broadcast()
	case "kick":
		if t := room.members[m.ID]; room.hostID == me.ID && t != nil && t.Role == "player" {
			h.remove(room, t, "kicked")
		}
	case "leave":
		h.remove(room, me, "left")
	}
}

func fail(s *Session, code string) {
	s.push(mustJSON(map[string]any{"t": "error", "code": code}), false)
}

func (h *Hub) hello(s *Session, m *inMsg) {
	code := strings.ToUpper(strings.TrimSpace(m.Room))
	if m.Role != "screen" && m.Role != "player" {
		fail(s, "bad_role")
		return
	}
	room := h.rooms[code]
	if room == nil {
		// Màn hình được tạo phòng. Giữ mã cũ nếu server vừa khởi động lại
		// để điện thoại tự vào lại được.
		if m.Role == "player" {
			fail(s, "no_room")
			return
		}
		if code != "" && (m.Token == "" || m.Wait) {
			fail(s, "no_room")
			return
		}
		if len(h.rooms) >= maxRooms {
			fail(s, "too_many_rooms")
			return
		}
		if !validCode(code) {
			code = h.newCode()
		}
		room = &Room{Code: code, members: map[string]*Member{}}
		h.rooms[code] = room
	}
	now := h.now()
	room.active = now

	var me *Member
	if m.Token != "" {
		for _, o := range room.members {
			if o.Token == m.Token && o.Role == m.Role {
				me = o
			}
		}
	}
	if me == nil {
		slot := room.freeSlot(m.Role, h.screens, now)
		if slot < 0 {
			fail(s, "full_"+m.Role)
			return
		}
		me = &Member{ID: randHex(4), Token: randHex(16), Role: m.Role, Slot: slot, joined: now}
		room.members[me.ID] = me
	} else if me.sess != nil {
		old := me.sess
		fail(old, "replaced")
		old.member = nil
		time.AfterFunc(300*time.Millisecond, old.Close)
	}
	me.sess, me.lastSeen = s, now
	if n := cleanName(m.Name); n != "" {
		me.Name = n
	}
	if len(m.Caps) > 0 && len(m.Caps) < 2048 {
		me.Caps = m.Caps
	}
	s.member, s.room = me, room
	if me.Role == "screen" && room.members[room.hostID] == nil {
		room.hostID = me.ID
		room.state = nil
	}
	s.push(mustJSON(map[string]any{
		"t": "welcome", "id": me.ID, "token": me.Token, "room": room.Code,
		"role": me.Role, "slot": me.Slot, "version": version,
	}), false)
	room.broadcast()
	if len(room.state) > 0 {
		s.push(mustJSON(map[string]any{"t": "state", "d": room.state}), false)
	}
}

func (r *Room) freeSlot(role string, screens int, now time.Time) int {
	limit := maxPlayers
	if role == "screen" {
		limit = screens
	}
	used := map[int]*Member{}
	for _, m := range r.members {
		if m.Role == role {
			used[m.Slot] = m
		}
	}
	for i := 0; i < limit; i++ {
		if used[i] == nil {
			return i
		}
	}
	// Hết chỗ: nhường chỗ của người đã rớt mạng đủ lâu.
	for i := 0; i < limit; i++ {
		m := used[i]
		if m.sess == nil && m.ID != r.hostID && now.Sub(m.lastSeen) > evictOffline {
			delete(r.members, m.ID)
			return i
		}
	}
	return -1
}

// each chỉ gọi fn với thành viên đang online.
func (r *Room) each(fn func(*Member)) {
	for _, m := range r.members {
		if m.sess != nil {
			fn(m)
		}
	}
}

func (r *Room) broadcast() {
	list := make([]memberView, 0, len(r.members))
	for _, m := range r.members {
		ip := ""
		if m.sess != nil {
			ip = m.sess.ip
		}
		list = append(list, memberView{m.ID, m.Role, m.Slot, m.Name, m.Caps, m.sess != nil, m.ID == r.hostID, ip})
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Role != list[j].Role {
			return list[i].Role < list[j].Role
		}
		return list[i].Slot < list[j].Slot
	})
	b := mustJSON(map[string]any{"t": "room", "code": r.Code, "members": list})
	r.each(func(m *Member) { m.sess.push(b, false) })
}

func (h *Hub) relay(r *Room, from *Member, m *inMsg) {
	isHost := from.ID == r.hostID
	b := mustJSON(map[string]any{"t": "msg", "from": from.ID, "d": m.D})
	vol := m.V == 1
	// Chỉ màn hình chính được phát cho cả phòng; máy khác chỉ nói với nó.
	if !isHost {
		if host := r.members[r.hostID]; m.To == "host" && host != nil && host.sess != nil {
			host.sess.push(b, vol)
		}
		return
	}
	r.each(func(o *Member) {
		if o == from {
			return
		}
		if m.To == "all" || m.To == o.ID || (m.To == "players" && o.Role == "player") || (m.To == "screens" && o.Role == "screen") {
			o.sess.push(b, vol)
		}
	})
}

func (h *Hub) remove(r *Room, m *Member, code string) {
	delete(r.members, m.ID)
	if s := m.sess; s != nil {
		fail(s, code)
		s.member = nil
		time.AfterFunc(300*time.Millisecond, s.Close)
		m.sess = nil
	}
	if r.hostID == m.ID {
		h.promote(r)
	}
	r.broadcast()
}

func (h *Hub) promote(r *Room) {
	r.hostID, r.state = "", nil
	r.each(func(m *Member) {
		if m.Role == "screen" && r.hostID == "" {
			r.hostID = m.ID
		}
	})
}

// drop được gọi khi kết nối đứt.
func (h *Hub) drop(s *Session) {
	s.Close()
	h.mu.Lock()
	defer h.mu.Unlock()
	if m := s.member; m != nil && m.sess == s {
		m.sess, m.lastSeen = nil, h.now()
		s.room.broadcast()
	}
}

func (h *Hub) sweep() {
	h.mu.Lock()
	defer h.mu.Unlock()
	now := h.now()
	for code, r := range h.rooms {
		online, changed := 0, false
		for id, m := range r.members {
			if m.sess != nil {
				online++
			} else if m.Role == "player" && now.Sub(m.lastSeen) > playerGrace {
				delete(r.members, id)
				changed = true
			}
		}
		if online > 0 {
			r.active = now
		} else if now.Sub(r.active) > roomTTL {
			delete(h.rooms, code)
			continue
		}
		if host := r.members[r.hostID]; host != nil && host.sess == nil && now.Sub(host.lastSeen) > hostGrace {
			spare := false
			r.each(func(m *Member) { spare = spare || m.Role == "screen" })
			if spare {
				delete(r.members, host.ID)
				h.promote(r)
				changed = true
			}
		}
		if changed {
			r.broadcast()
		}
	}
}

func (h *Hub) list() []roomInfo {
	h.mu.Lock()
	defer h.mu.Unlock()
	out := []roomInfo{}
	for _, r := range h.rooms {
		ri := roomInfo{Code: r.Code}
		r.each(func(m *Member) {
			if m.Role == "player" {
				ri.Players++
			} else {
				ri.Screens++
			}
		})
		if ri.Screens > 0 {
			out = append(out, ri)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Code < out[j].Code })
	return out
}
