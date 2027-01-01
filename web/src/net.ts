import type { Look } from './colors'
import { canRtc, Caster, Viewer } from './rtc'
import type { Caps, Gfx, GamePlayer, GameResult, Options, Save, Text } from '@arcade/sdk'

export interface Member { id: string; role: 'screen' | 'player'; slot: number; name: string; caps?: Caps; online: boolean; host: boolean; ip?: string }
/** lobby: danh sách game. opening: đang nạp game. menu: thiết lập trong game. */
export type Phase = 'lobby' | 'opening' | 'menu' | 'loading' | 'playing' | 'paused' | 'results'
export interface RoomState {
  phase: Phase
  countdown?: number
  catalog?: number
  game: string | null
  options: Options
  controls?: Record<string, string>
  save: Save
  bots: number
  leader: string | null
  ready: string[]
  players: GamePlayer[]
  result: GameResult | null
  round: number
  note: Text
  /** Ai ở đội nào, và ai đang xin đổi chỗ với ai (người được hỏi: người hỏi). */
  sides?: Record<string, number>
  asks?: Record<string, string>
  /** Con thú và màu của từng người trong phòng. */
  looks: Record<string, Look>
  /** Cài đặt đồ hoạ của màn hình chính, để trưởng phòng chỉnh từ điện thoại. */
  gfx?: Gfx
  /** Game trưởng phòng đang xem giới thiệu, để TV chiếu theo. */ peek?: string
  /** Game đang nằm giữa màn hình điện thoại trưởng phòng lúc cuộn. */ aim?: string
  /** Game chơi gần đây và chơi nhiều nhất trên máy này. */ plays?: { recent: string[]; most: string[] }
  /** Người trong phòng xin chơi game nào (người xin: game). */ wants?: Record<string, string>
  /** Ai đã bấm Sẵn sàng ở menu game, và trưởng phòng đã bấm Bắt đầu hay chưa. */ rsvp?: string[]; go?: boolean
  /** Mấy món vừa ném hoặc tặng nhau: n tăng dần, a ném tới b. */ toss?: { n: number; a: string; b: string; k: string }[]
  /** Đã báo thiết lập lệch nhiều, bấm Bắt đầu lần nữa là chơi. */ sure?: boolean
}
export type NetStatus = 'connecting' | 'online' | 'reconnecting' | 'failed'
export interface NetSnap {
  status: NetStatus
  error: string | null
  me: { id: string; slot: number } | null
  room: string
  members: Member[]
  state: RoomState | null
  ping: number
}
export interface Hello { role: 'screen' | 'player'; room: string; name?: string; caps?: Caps }

export { COLORS } from './colors'

interface Wire { send(s: string): void; close(): void; buffered(): number }

function openWs(onMsg: (s: string) => void, onOpen: () => void, onClose: () => void): Wire {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  ws.onopen = onOpen
  ws.onmessage = (e) => onMsg(e.data)
  ws.onclose = onClose
  return { send: (s) => ws.readyState === 1 && ws.send(s), close: () => { ws.onclose = null; ws.close() }, buffered: () => ws.bufferedAmount }
}
/** Dự phòng khi wss:// bị trình duyệt chặn vì chứng chỉ tự ký. */
function openSse(onMsg: (s: string) => void, onOpen: () => void, onClose: () => void): Wire {
  let es: EventSource | null = null
  let sid = ''
  let dead = false
  let pending = 0
  let chain: Promise<unknown> = Promise.resolve()
  const die = () => { if (!dead) { dead = true; es?.close(); onClose() } }
  fetch('/api/sse/open', { method: 'POST' }).then((r) => r.json()).then((j) => {
    if (dead) return
    sid = j.sid
    es = new EventSource('/api/sse/stream?sid=' + sid)
    es.onopen = onOpen
    es.onmessage = (e) => onMsg(e.data)
    es.onerror = die
  }).catch(die)
  return {
    send(s) {
      pending += s.length
      chain = chain.then(() => fetch('/api/sse/send?sid=' + sid, { method: 'POST', body: s })).then((r) => { if (!r.ok) die() }, die).finally(() => { pending -= s.length })
    },
    close() { dead = true; es?.close() },
    buffered: () => pending,
  }
}

const FATAL = new Set(['replaced', 'kicked', 'left', 'full_player', 'full_screen', 'too_many_rooms', 'bad_role'])

export class Net {
  snap: NetSnap = { status: 'connecting', error: null, me: null, room: '', members: [], state: null, ping: 0 }
  onMsg: (from: string, d: any) => void = () => {}
  private direct: Viewer | null = null
  private caster: Caster | null = null
  private subs = new Set<() => void>()
  private wire: Wire | null = null
  private tries = 0
  /** Số lần máy chủ báo chưa có phòng. Màn hình phụ nhường màn hình chính mở lại phòng trước, quá vài lần thì tự mở. */
  private refused = 0
  private wsFails = 0
  private everOpen = false
  private viewer = false
  private stopped = false
  private timer = 0
  private pinger = 0
  private lastRx = 0
  token = ''

  constructor(public hello: Hello, token = '') {
    this.token = token
    this.snap.room = hello.room
    let checked = performance.now(), probing = false
    this.pinger = window.setInterval(() => {
      const now = performance.now(), stalled = now - checked > 4000
      checked = now
      if (this.snap.status !== 'online') return
      // Sau khi dựng cảnh nặng, trình duyệt có thể còn tin chưa xử lý.
      // Gửi thêm một ping trước khi kết luận mất kết nối.
      const stale = now - this.lastRx > 9000 && !document.hidden
      if (stale && (!stalled || probing)) { probing = false; return this.lost() }
      probing = stale
      this.raw({ t: 'ping', ts: now, visible: this.hello.role === 'screen' && !document.hidden })
    }, 2000)
    window.addEventListener('online', this.kick)
    document.addEventListener('visibilitychange', this.kick)
    this.open()
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.snap
  private set(p: Partial<NetSnap>) { this.snap = { ...this.snap, ...p }; this.subs.forEach((f) => f()) }
  private kick = () => { if (!this.stopped && !document.hidden && this.snap.status === 'reconnecting') { clearTimeout(this.timer); this.open() } }

  private open() {
    this.wire?.close()
    let opened = false
    const useSse = location.protocol === 'https:' && this.wsFails >= 2
    this.wire = (useSse ? openSse : openWs)(
      (s) => this.recv(JSON.parse(s)),
      () => {
        opened = true
        this.everOpen = true
        this.lastRx = performance.now()
        this.raw({ t: 'hello', ...this.hello, room: this.snap.room, token: this.token, wait: this.viewer && this.refused < 6 })
      },
      () => { if (!opened) this.wsFails++; this.lost() },
    )
  }
  private lost() {
    this.wire?.close()
    if (this.stopped) return
    this.set({ status: this.everOpen ? 'reconnecting' : 'connecting' })
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.open(), Math.min(400 * 1.5 ** this.tries++, 3000))
  }
  private recv(m: any) {
    this.lastRx = performance.now()
    switch (m.t) {
      case 'welcome':
        this.tries = this.refused = 0
        this.token = m.token
        this.set({ status: 'online', error: null, me: { id: m.id, slot: m.slot }, room: m.room })
        break
      case 'room': this.viewer = this.hello.role === 'screen' && !m.members.find((q: Member) => q.id === this.snap.me?.id)?.host; this.set({ members: m.members }); break
      case 'state': this.set({ state: m.d }); break
      case 'msg': if (m.d?.k === 'rtc') this.rtc(m.from, m.d.sdp); else this.onMsg(m.from, m.d); break
      case 'pong': this.set({ ping: Math.round(performance.now() - m.ts) }); break
      case 'error':
        // Đang chơi mà mất phòng: server vừa khởi động lại, đợi màn hình mở lại phòng.
        if (m.code === 'no_room' && this.snap.me) { this.refused++; this.lost(); break }
        if (FATAL.has(m.code) || m.code === 'no_room') { this.set({ status: 'failed', error: m.code }); this.stop() }
    }
  }
  private raw(m: unknown) { this.wire?.send(JSON.stringify(m)) }
  send(to: string, d: unknown, volatile = false) {
    if (this.snap.status !== 'online') return
    if (volatile && (this.wire?.buffered() ?? 0) > 24_000) return
    this.raw({ t: 'to', to, d, v: volatile ? 1 : 0 })
  }
  private ipOf = (id: string) => this.snap.members.find((m) => m.id === id)?.ip
  private rtc(from: string, sdp: string) {
    if (this.direct) void this.direct.answer(sdp, this.ipOf(from))
    else if (canRtc()) void (this.caster ??= new Caster((to, s) => this.send(to, { k: 'rtc', sdp: s }))).offer(from, sdp, this.ipOf(from))
  }
  /** Máy xem mở đường thẳng tới màn hình chính để nhận hình; trả về hàm đóng. */
  watch() {
    if (!canRtc()) return () => {}
    const d = (this.direct = new Viewer((sdp) => this.send('host', { k: 'rtc', sdp }), (m) => this.onMsg('host', m)))
    return () => { d.stop(); if (this.direct === d) this.direct = null }
  }
  get straight() { return !!this.direct?.live }
  /** Gửi hình: ai có đường thẳng thì đi đường thẳng, còn lại qua máy chủ. */
  cast(d: unknown, phones: boolean) {
    const to = this.snap.members.filter((m) => m.online && !m.host && (m.role === 'screen' || phones))
    if (!to.length) return
    this.caster?.keep(new Set(to.map((m) => m.id)))
    const json = JSON.stringify(d), rest = this.caster ? to.filter((m) => !this.caster!.send(m.id, json)) : to
    if (rest.length === to.length) this.send(phones ? 'all' : 'screens', d, true)
    else for (const m of rest) this.send(m.id, d, true)
  }
  pushState(d: RoomState) { this.set({ state: d }); this.raw({ t: 'state', d }) }
  kickPlayer(id: string) { this.raw({ t: 'kick', id }) }
  leave() { this.raw({ t: 'leave' }); this.stop() }
  stop() {
    this.stopped = true
    this.direct?.stop()
    this.caster?.stop()
    clearTimeout(this.timer)
    clearInterval(this.pinger)
    window.removeEventListener('online', this.kick)
    document.removeEventListener('visibilitychange', this.kick)
    const w = this.wire
    setTimeout(() => w?.close(), 200)
  }
}

export interface Branding { name: string; mascot: string; introText: string; introMs: number; showAuthor: boolean; author: string }
export interface Info { /** Máy chủ mở ra internet sau cổng mật khẩu. */ public?: boolean; feedback?: boolean; donate?: string; branding?: Branding; version: string; ips: string[]; httpPort: number; httpsPort: number; update?: { version: string; url: string } | null }
export const getInfo = (signal?: AbortSignal): Promise<Info> => fetch('/api/info', { signal }).then((r) => r.json())
export const getRooms = (): Promise<{ code: string; players: number; screens: number }[]> => fetch('/api/rooms').then((r) => r.json())
