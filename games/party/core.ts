/** Phần lõi: người chơi, nút bấm, sân chung và khuôn của một trò. Không đụng DOM hay three. */
import { clamp, msg, type EventLog, type Rng, type Text } from '@arcade/sdk'

/** Nút bấm gửi từ điện thoại. Mọi nút một lần là bộ đếm tăng dần. */
export interface Inp { x: number; y: number; a: number; b: number; h: boolean; s: [number, number]; p: [number, number]; d: [number, number, number]; k: number }
export const blank = (): Inp => ({ x: 0, y: 0, a: 0, b: 0, h: false, s: [0, 0], p: [0, -1], d: [0.5, 0.5, 0], k: 0 })
const num = (v: any, lo: number, hi: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d)
const pair = (v: any, lo: number, hi: number, d: [number, number]): [number, number] => (Array.isArray(v) ? [num(v[0], 0, 1e9), num(v[1], lo, hi, d[1]) | 0] : d)
/** Dữ liệu rác cũng ra một bộ nút hợp lệ. */
export const clean = (d: any): Inp => {
  const o = d && typeof d === 'object' ? d : {}
  return { x: num(o.x, -1, 1), y: num(o.y, -1, 1), a: num(o.a, 0, 1e9) | 0, b: num(o.b, 0, 1e9) | 0, h: !!o.h, s: pair(o.s, 0, 3, [0, 0]), p: pair(o.p, -1, 40, [0, -1]), d: Array.isArray(o.d) ? [num(o.d[0], 0, 1, 0.5), num(o.d[1], 0, 1, 0.5), o.d[2] ? 1 : 0] : [0.5, 0.5, 0], k: num(o.k, 0, 1e9) | 0 }
}

export type PoseName = 'idle' | 'run' | 'cheer' | 'sad' | 'jab' | 'jump' | 'sit' | 'dizzy' | 'crouch' | 'smash' | 'throwIt' | 'flail' | 'hang' | 'limp' | 'dive' | 'aim'
export interface AI { t: number; tx: number; ty: number; n: number; m: number }
export interface Pl {
  id: string; name: string; color: string; slot: number; bot: boolean; /** Dân làng vào cho đủ người. */ npc: boolean; off: boolean
  x: number; y: number; z: number; ry: number; pose: PoseName; vx: number; vz: number
  score: number; /** Giây lúc bị loại, 0 là còn chơi. */ out: number; tm: number; txt: Text; st: number; hat: number; /** Tay đang cầm gì. */ car: string
  in: Inp; seen: Inp; da: number; db: number; sw: number; pk: number; dk: number; ai: AI
  /** Dữ liệu riêng của trò đang chơi. */ v: Record<string, any>
}
export const newPlayer = (id: string, name: string, color: string, slot: number, bot: boolean, npc = false): Pl => ({
  id, name, color, slot, bot, npc, off: false, x: 0, y: 0, z: 0, ry: 0, pose: 'idle', vx: 0, vz: 0, score: 0, out: 0, tm: -1, txt: '', st: 0, hat: 0, car: '', in: blank(), seen: blank(), da: 0, db: 0, sw: -1, pk: -1, dk: 0, ai: { t: 0, tx: 0, ty: 0, n: -1, m: 0 }, v: {},
})

/** Vật trong sân. k là kiểu dáng, c màu, s cỡ, r góc quay, t chữ treo trên đầu. */
export interface Obj { id: number; k: string; x: number; y: number; z: number; r: number; s: number; c: string; t?: Text; v?: number; /** Vệt sáng hoặc trạng thái từng ô sàn. */ pts?: number[] }

/** Giao diện tay cầm, sim mô tả còn điện thoại chỉ việc vẽ. */
export type PadKind = 'stick' | 'tap' | 'two' | 'swipe' | 'pick' | 'drag' | 'tilt' | 'shake' | 'wait'
export interface Btn { t: Text; c?: string; off?: boolean; on?: boolean; big?: string; /** Dòng giải thích nhỏ. */ sub?: Text }
export interface Dot { x: number; y: number; k: 'dot' | 'ring' | 'line' | 'text' | 'box'; c?: string; t?: Text; s?: number; x2?: number; y2?: number }
/** Bảng trên điện thoại khi chơi hội choảng. */
export interface BoardPad { k: 'open' | 'menu' | 'ask' | 'wait' | 'stick'; hp: number; coins: number; cups: number; round: number; rounds: number; near: number; cost: number; cur: { n: string; c: string } | null; now: Text; ord: { n: string; c: string; s: 0 | 1 | 2 }[]; /** Dùng đồ được không. */ use: boolean }
export interface Pad { ui: PadKind; board?: BoardPad; /** Đồ đang có, chỉ để xem. */ bag?: Btn[]; /** Chữ dưới cần gạt. */ st?: Text; hint?: Text; big?: Text; a?: Text; b?: Text; items?: Btn[]; cols?: number; draw?: Dot[]; meter?: number; zone?: [number, number] }

export type Icon = 'stick' | 'tap' | 'two' | 'swipe' | 'pick' | 'drag' | 'trace' | 'tilt' | 'shake' | 'hold' | 'circle' | 'eye'
export type Kind = 'ffa' | 'one' | 'team' | 'coop' | 'duel'
export const KIND_NAME: Record<Kind, string> = { ffa: 'Ai nấy lo', one: 'Một chọi cả làng', team: 'Hai đội', coop: 'Cả làng góp sức', duel: 'Đấu tay đôi' }
export type Theme = 'yard' | 'field' | 'river' | 'night' | 'hill' | 'dark' | 'cave' | 'slope'
export interface Mini {
  id: string; name: string; rule: string; icon: Icon; kind: Kind; time: number; look: Theme
  /** Ống kính: độ cao, khoảng lùi, điểm nhìn z. */ cam?: [number, number, number]
  /** Điểm một người cần để được huy chương đồng, bạc, vàng. */ medals: [number, number, number]
  setup(G: Arena): void
  step(G: Arena, dt: number): void
  pad(G: Arena, p: Pl): Pad
  /** Máy chơi: ghi vào p.in y như người bấm. */
  bot(G: Arena, p: Pl, dt: number): void
}

const { hypot, min, max, atan2, floor } = Math
/** Sân của một trò đang chơi: người, vật và những thứ dùng chung. */
export class Arena {
  o: Obj[] = []
  t = 0
  over = false
  practice = false
  note: Text = ''
  /** Số to ở giữa màn hình (đếm, mật hiệu...). */
  big: Text = ''
  d: any = {}
  private n = 0
  constructor(public p: Pl[], public r: Rng, public lvl: number, public time: number, public ev: EventLog, private buzzer: (id: string, v: number | number[]) => void) {}
  get left() { return max(0, this.time - this.t) }
  add(k: string, x: number, z: number, e: Partial<Obj> = {}) { const o: Obj = { id: ++this.n, k, x, y: 0, z, r: 0, s: 1, c: '', ...e }; this.o.push(o); return o }
  del(o: Obj) { const i = this.o.indexOf(o); if (i >= 0) this.o.splice(i, 1) }
  isBot(p: Pl) { return p.bot || p.off }
  buzz(p: Pl, v: number | number[] = 40) { if (!this.isBot(p)) this.buzzer(p.id, v) }
  sfx(k: string, p?: { x: number; y: number; z: number }) { this.ev.push('s', { a: k, x: p?.x, y: p?.y, z: p?.z }) }
  pop(p: { x: number; y: number; z: number }, t: Text, c = '#ffd23f') { this.ev.push('pop', { a: t, b: c, x: p.x, y: p.y, z: p.z }) }
  gain(p: Pl, n: number) { p.score += n; if (n) this.pop(p, (n > 0 ? '+' : '') + Math.round(n * 10) / 10, n > 0 ? '#ffd23f' : '#ff6a5a') }
  /** Người còn đang chơi. */
  live() { return this.p.filter((p) => !p.out) }
  kill(p: Pl) { if (p.out) return; p.out = max(0.01, this.t); p.pose = 'sad'; this.buzz(p, [120, 60, 120]) }
  int(a: number, b: number) { return a + floor(this.r() * (b - a + 1)) }
  range(a: number, b: number) { return a + this.r() * (b - a) }
  pickOf<T>(l: readonly T[]) { return l[floor(this.r() * l.length)] }
  shuffle<T>(l: T[]) { for (let i = l.length - 1; i > 0; i--) { const j = floor(this.r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
  /** Máy chỉ nghĩ lại sau một khoảng, cấp Dễ chậm hơn. */
  think(p: Pl, dt: number, base = [0.55, 0.32, 0.18]) { p.ai.t -= dt; if (p.ai.t > 0) return false; p.ai.t = base[this.lvl] * (0.7 + this.r() * 0.6); return true }
  /** Sai số của máy theo cấp. */
  err(k = 1) { return (this.r() - 0.5) * [2, 1, 0.35][this.lvl] * k }
  /** Xác suất theo cấp Dễ, Vừa, Khó. */
  odds(a: number, b: number, c: number) { return this.r() < [a, b, c][this.lvl] }
  /** Đi theo cần gạt trong khung chữ nhật. */
  walk(p: Pl, dt: number, sp = 5, hx = 9, hz = 6) {
    const m = hypot(p.in.x, p.in.y), k = m > 1 ? 1 / m : 1, stun = p.st > 0 || p.out > 0
    const vx = stun ? 0 : p.in.x * k * sp, vz = stun ? 0 : p.in.y * k * sp, e = min(1, dt * (p.st > 0 ? 3 : 14))
    p.vx += (vx - p.vx) * e; p.vz += (vz - p.vz) * e
    p.x = clamp(p.x + p.vx * dt, -hx, hx); p.z = clamp(p.z + p.vz * dt, -hz, hz)
    const s = hypot(p.vx, p.vz)
    if (s > 0.6 && p.st <= 0) p.ry = atan2(p.vx, p.vz)
    p.pose = p.out ? 'sad' : p.st > 0 ? 'dizzy' : s > 0.8 ? 'run' : 'idle'
  }
  /** Đẩy nhau ra cho khỏi chồng lên. */
  apart(R = 0.9) { const L = this.live(); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 0.01; if (d >= R) continue; const k = (R - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k } }
  /** Xếp mọi người thành một hàng ở độ sâu z. */
  line(z: number, gap = 2.4, ry = 0, who = this.p) { const n = who.length; who.forEach((p, i) => { p.x = (i - (n - 1) / 2) * min(gap, 17 / max(1, n)); p.z = z; p.ry = ry; p.y = 0; p.pose = 'idle' }) }
  ring(R: number, rz = R) { const n = this.p.length; this.p.forEach((p, i) => { const a = (i / n) * Math.PI * 2 + 0.4; p.x = Math.cos(a) * R; p.z = Math.sin(a) * rz; p.ry = atan2(-p.x, -p.z) }) }
  /** Máy đi tới đích (tx, ty là toạ độ x, z). */
  steer(p: Pl, x = p.ai.tx, z = p.ai.ty, near = 0.3) { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz); if (d < near) p.in.x = p.in.y = 0; else { p.in.x = (dx / d) * min(1, d); p.in.y = (dz / d) * min(1, d) } }
  tapA(p: Pl) { p.in.a++ }
  tapB(p: Pl) { p.in.b++ }
  swipe(p: Pl, dir: number) { p.in.s = [p.in.s[0] + 1, dir] }
  choose(p: Pl, i: number) { p.in.p = [p.in.p[0] + 1, i] }
}
/** Đọc phần thay đổi của nút từ lần trước. Bộ đếm tụt lại (tải lại trang) thì chỉ nhận mốc mới. */
export function edges(p: Pl) {
  const i = p.in, s = p.seen, up = (a: number, b: number) => (a > b ? min(3, a - b) : 0)
  p.da = up(i.a, s.a); p.db = up(i.b, s.b); p.dk = up(i.k, s.k)
  p.sw = i.s[0] > s.s[0] ? i.s[1] : -1; p.pk = i.p[0] > s.p[0] ? i.p[1] : -1
  p.seen = { ...i }
}
/** Chia hai đội xen kẽ sau khi xáo. */
export function teams(G: Arena) { G.shuffle([...G.p]).forEach((p, i) => (p.tm = i % 2)) }
export const teamOf = (G: Arena, t: number) => G.p.filter((p) => p.tm === t)
export const TEAM = ['Đội Đỏ', 'Đội Xanh']
export const TEAM_C = ['#ff5a4a', '#3aa0ff']
export const secs = (t: number) => msg('{0} giây', Math.ceil(t))
