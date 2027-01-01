import { CamWait, clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng } from '@arcade/sdk'
import { ASP, COMMON, comboPts, FRUIT, type Kind } from './data'

export interface Cutter { id: string; team: number; x: number; y: number; /** Lưỡi dao đang chạm. */ d: boolean; pts: number; cut: number; best: number; cn: number; /** Còn bao lâu dao bị mẻ. */ stun: number; x2: number; /** Chơi bằng cam: tay đang rê, chưa chém. */ o: boolean }
export interface Fruit { id: number; k: Kind; x: number; y: number; vx: number; vy: number; r: number; hp: number; max: number; t: number }
export interface FruitGame { mode: 'duel' | 'team' | 'coop'; phase: 'ready' | 'play' | 'over'; t: number; left: number; total: number; /** Còn mấy người đang bật cam. */ wait: number; lives: number; wave: number; slow: number; rush: number; p: Cutter[]; f: Fruit[]; ev: GameEvent[] }
interface Hand { s: number; px: number; py: number; down: boolean; inside: Set<number>; ct: number }
interface AI { wait: number; t: number; dur: number; x0: number; y0: number; x1: number; y1: number }
const { max, min, hypot, floor, sin, PI } = Math, G = 1.75, LIFT = 9
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
/** Khoảng cách từ tâm trái tới nhát dao (đoạn thẳng). */
export const reach = (x: number, y: number, a: number, b: number, c: number, d: number) => { const u = c - a, v = d - b, L = u * u + v * v, k = L ? clamp(((x - a) * u + (y - b) * v) / L, 0, 1) : 0; return hypot(x - a - u * k, y - b - v * k) }

export class FruitSim implements GameHost<FruitGame> {
  state: FruitGame
  private r: Rng; private ev = new EventLog(); private hands: Hand[]; private ai: AI[]; private off = new Set<string>(); private ids = 0
  private queue: { at: number; k: Kind; x: number; vx: number; vy: number; y?: number }[] = []; private nextT = 0.4; private clock = 0; private giftT = 11; private bossT: number; private done = false; private cams: CamWait; private skill: number; private aid: number
  constructor(private ctx: HostCtx) {
    const o = ctx.options, mode = (['duel', 'team', 'coop'].includes(o.mode) ? o.mode : 'duel') as FruitGame['mode'], left = mode === 'coop' ? 0 : clamp(Number(o.time) || 90, 30, 180)
    this.r = rng(ctx.seed); this.skill = { easy: 0.25, mid: 0.55, hard: 0.9 }[o.bots ?? 'mid'] ?? 0.55; this.aid = { easy: 0.06, mid: 0.03, hard: 0 }[o.aid ?? 'mid'] ?? 0.03; this.bossT = mode === 'coop' ? 1e9 : left * 0.5
    this.state = { mode, phase: 'ready', t: 0, left, total: left, wait: 0, lives: 3, wave: 0, slow: 0, rush: 0, f: [], ev: this.ev.list, p: ctx.players.map((p, i) => ({ id: p.id, team: p.team ?? i % 2, x: 0, y: 0, d: false, pts: 0, cut: 0, best: 0, cn: 0, stun: 0, x2: 0, o: false })) }; this.cams = new CamWait(o.ctl === 'cam', ctx.players)
    for (const p of ctx.players) if (!p.online) this.off.add(p.id)
    this.hands = ctx.players.map(() => ({ s: 0, px: 0, py: 0, down: false, inside: new Set(), ct: 0 })); this.ai = ctx.players.map(() => ({ wait: 0.5 + this.r(), t: 9, dur: 0.2, x0: 0, y0: 0, x1: 0, y1: 0 }))
  }
  private bot(i: number) { const p = this.ctx.players[i]; return p.bot || this.off.has(p.id) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); if (!on) this.cams.drop(id); const i = this.state.p.findIndex((p) => p.id === id); if (i >= 0) this.lift(i) }
  /** Điện thoại gửi vài điểm cuối của đường vuốt kèm số thứ tự, nên gói tin rớt cũng không đứt nhát chém. Điểm (9, 9) là nhấc tay. */
  input(id: string, d: any) {
    const i = this.state.p.findIndex((p) => p.id === id); if (i < 0 || !d || !fin(d.s) || !Array.isArray(d.p) || this.bot(i)) return
    this.cams.note(id, d); const h = this.hands[i], n = min(12, floor(d.p.length / 2)); if (d.s < h.s) h.s = d.s
    for (let k = max(0, n - max(0, d.s - h.s)); k < n; k++) { const x = d.p[k * 2], y = d.p[k * 2 + 1]; if (!fin(x) || !fin(y)) continue; if (x === LIFT) this.lift(i); else this.move(i, clamp(x, -1.1, 1.1) * ASP, clamp(y, -1.1, 1.1)) }
    h.s = d.s; const q = this.state.p[i]; q.o = Array.isArray(d.c) && fin(d.c[0]) && fin(d.c[1]); if (q.o && !h.down) { q.x = clamp(d.c[0], -1.1, 1.1) * ASP; q.y = clamp(d.c[1], -1.1, 1.1) }
  }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id); return p ? { phase: s.phase, wait: s.wait, mode: s.mode, pts: p.pts, cn: p.cn, stun: p.stun > 0, x2: p.x2 > 0, team: s.mode === 'team' ? p.team : -1, lives: s.lives, wave: s.wave, left: Math.ceil(s.left), rank: 1 + s.p.filter((q) => q.pts > p.pts).length, n: s.p.length } : null }

  private lift(i: number) { const h = this.hands[i]; h.down = false; h.inside.clear(); this.state.p[i].d = false }
  private move(i: number, x: number, y: number) {
    const h = this.hands[i], p = this.state.p[i], from = h.down; const a = h.px, b = h.py; h.px = p.x = x; h.py = p.y = y; h.down = p.d = true
    if (from && this.state.phase === 'play' && p.stun <= 0 && hypot(x - a, y - b) > 0.018) this.slash(i, a, b, x, y)
  }
  /** Một đoạn lưỡi dao quét qua: trúng trái nào thì xẻ trái đó. */
  private slash(i: number, a: number, b: number, c: number, d: number) {
    const h = this.hands[i], s = this.state, ang = Math.atan2(d - b, c - a)
    for (const f of [...s.f]) {
      const q = reach(f.x, f.y, a, b, c, d), on = q < f.r + (f.k === 'bom' ? -0.03 : this.aid)
      if (!on) { h.inside.delete(f.id); continue }
      const had = h.inside.has(f.id); if (hypot(f.x - c, f.y - d) < f.r + 0.05) h.inside.add(f.id); else h.inside.delete(f.id) // dao ra khỏi trái thì kéo ngược lại mới tính nhát nữa
      if (had) continue
      this.hit(i, f, ang, q < f.r * 0.22); if (s.p[i].stun > 0) return
    }
  }
  private hit(i: number, f: Fruit, ang: number, dead: boolean) {
    const s = this.state, p = s.p[i], D = FRUIT[f.k], h = this.hands[i]
    if (f.k === 'bom') { this.drop(f); p.stun = 1.5; p.cn = 0; if (s.mode === 'coop') this.hurt(f); else this.pay(i, D.p, f); this.ev.push('bom', { a: i, x: f.x, y: f.y }); this.ctx.vibrate(p.id, [120, 60, 200]); return }
    f.hp--; this.ctx.vibrate(p.id, f.hp > 0 ? 40 : 22)
    if (f.hp > 0) { f.vy = max(f.vy, f.k === 'vua' ? f.vy : 0.55); if (f.k === 'vua') this.pay(i, 10, f); this.ev.push('tap', { a: i, x: f.x, y: f.y, b: f.k, z: ang }); return }
    this.drop(f); p.cut++; p.cn++; h.ct = 0.42; p.best = max(p.best, p.cn); this.pay(i, D.p + (dead ? 5 : 0), f); this.ev.push('cut', { a: i, x: f.x, y: f.y, b: f.k, z: ang })
    if (f.k === 'da') { s.slow = 5; this.ev.push('gift', { a: i, x: f.x, y: f.y, b: f.k }) }
    if (f.k === 'vang') { p.x2 = 8; this.ev.push('gift', { a: i, x: f.x, y: f.y, b: f.k }) }
    if (f.k === 'phao') { s.rush = 4.5; this.ev.push('gift', { a: i, x: f.x, y: f.y, b: f.k }) }
    if (f.k === 'vua') { this.ev.push('king', { a: i, x: f.x, y: f.y }); if (s.mode === 'coop' && s.lives < 3) s.lives++; for (let k = 0; k < 8; k++) this.toss(this.pick(), k * 0.05) }
  }
  private pay(i: number, n: number, f: Fruit) { const p = this.state.p[i], v = n > 0 && p.x2 > 0 ? n * 2 : n; p.pts = max(0, p.pts + v); this.ev.push('pts', { a: i, x: f.x, y: f.y, b: v }) }
  private drop(f: Fruit) { const s = this.state; s.f = s.f.filter((q) => q !== f); for (const h of this.hands) h.inside.delete(f.id) }
  private hurt(f: Fruit) { const s = this.state; s.lives = max(0, s.lives - 1); this.ev.push('life', { x: clamp(f.x, -1.5, 1.5), y: -0.85 }); if (!s.lives) this.finish() }

  // ---------- Trái cây bay ra ----------
  private pick(): Kind { let q = this.r() * COMMON.reduce((a, c) => a + c[1], 0); for (const [k, w] of COMMON) if ((q -= w) <= 0) return k; return 'tao' }
  add(k: Kind, x: number, y: number, vx: number, vy: number) { const D = FRUIT[k], hp = k === 'vua' ? 10 + 8 * this.state.p.length : D.hp ?? 1, f: Fruit = { id: ++this.ids, k, x, y, vx, vy, r: D.r, hp, max: hp, t: 0 }; this.state.f.push(f); return f }
  private toss(k: Kind, wait = 0, x = (this.r() * 2 - 1) * ASP * 0.8) { const top = 0.25 + this.r() * 0.55; this.queue.push({ at: this.clock + wait, k, x, vx: -x * (0.12 + this.r() * 0.3) + (this.r() - 0.5) * 0.3, vy: Math.sqrt(2 * G * (top + 1.25)) }) }
  private wave() {
    const s = this.state, n = s.p.length, coop = s.mode === 'coop'; s.wave++
    const hard = coop ? min(1, s.wave / 26) : 1 - s.left / s.total, many = min(9, Math.round(1.6 + hard * 3 + n * 0.55 + this.r() * 2)), kind = this.r(), bombs = (coop ? s.wave > 3 : hard > 0.08) ? (this.r() < 0.28 + hard * 0.4 ? 1 : 0) + (this.r() < hard * 0.4 ? 1 : 0) : 0
    if (kind < 0.5) for (let k = 0; k < many; k++) this.toss(this.pick(), k * (0.1 + this.r() * 0.16))
    // Hàng ngang cùng lên: chém một nhát ăn cả hàng
    else if (kind < 0.75) { const m = min(6, many), k0 = this.pick(), vy = Math.sqrt(2 * G * 1.75); for (let k = 0; k < m; k++) this.queue.push({ at: this.clock, k: FRUIT[k0].hp ? 'cam' : k0, x: (k - (m - 1) / 2) * 0.42, vx: 0, vy }) }
    // Hai bên bắn chéo vào giữa
    else for (let k = 0; k < many; k++) { const q = k % 2 ? 1 : -1; this.queue.push({ at: this.clock + k * 0.14, k: this.pick(), x: q * (ASP + 0.25), y: -0.5, vx: -q * (0.75 + this.r() * 0.5), vy: 1.25 + this.r() * 0.5 }) }
    for (let k = 0; k < bombs; k++) this.toss('bom', this.r() * 0.6)
    if (coop && s.wave % 8 === 0) this.king()
    this.nextT = coop ? max(1.15, 2.5 - s.wave * 0.05) : max(0.85, 1.9 - hard * 0.9) * (0.85 + this.r() * 0.3)
  }
  private king() { this.queue.push({ at: this.clock + 0.3, k: 'vua', x: 0, vx: 0, vy: 1.5 }); this.ev.push('boss') }

  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'ready') { s.wait = this.cams.step(dt); if (s.wait) s.t = min(s.t, 0.5); if (s.t > 3.2) { s.phase = 'play'; s.t = 0; this.ev.push('go') } return }
    const q = dt * (s.slow > 0 ? 0.4 : 1); this.clock += q; s.slow = max(0, s.slow - dt)
    if (s.mode !== 'coop') { const was = Math.ceil(s.left); s.left = max(0, s.left - dt); if (s.left < 5 && Math.ceil(s.left) !== was) this.ev.push('tick') }
    if (s.rush > 0) { s.rush = max(0, s.rush - dt); if (this.r() < dt * 9) this.toss(this.pick()) }
    const busy = s.f.some((f) => f.k === 'vua')
    if ((this.nextT -= q) <= 0 && (s.mode === 'coop' || s.left > 1.5) && !busy) this.wave()
    if ((this.giftT -= q) <= 0) { this.giftT = 13 + this.r() * 6; this.toss((['da', 'vang', 'phao'] as const)[floor(this.r() * 3)]) }
    if (s.mode !== 'coop' && s.left <= this.bossT) { this.bossT = -1; this.king() }
    for (const e of this.queue) if (e.at <= this.clock) { const f = this.add(e.k, e.x, e.y ?? -1.25, e.vx, e.vy); this.ev.push('up', { x: f.x, y: f.y, b: f.k }) }
    this.queue = this.queue.filter((e) => e.at > this.clock)
    for (const f of [...s.f]) {
      f.t += q
      // Trùm nằm lơ lửng giữa màn cho cả nhà xúm vào chém
      if (f.k === 'vua' && f.t < 7) { const k = min(1, q * 2.4); f.y += (sin(f.t * 2) * 0.05 - 0.12 - f.y) * k; f.x += (sin(f.t * 1.1) * 0.35 - f.x) * k; f.vy = 0.3; f.vx = 0; continue }
      f.vy -= G * q; f.x += f.vx * q; f.y += f.vy * q
      if (f.y < -1.3 && f.vy < 0) { this.drop(f); if (s.mode === 'coop' && f.k !== 'bom' && !FRUIT[f.k].gift) { this.hurt(f); if (this.done) return } }
    }
    s.p.forEach((p, i) => {
      p.stun = max(0, p.stun - dt); p.x2 = max(0, p.x2 - dt); const h = this.hands[i]
      if (h.ct > 0 && (h.ct -= dt) <= 0) { const b = comboPts(p.cn); if (b) { const v = p.x2 > 0 ? b * 2 : b; p.pts += v; this.ev.push('combo', { a: i, b: p.cn, x: p.x, y: p.y, z: v }) } p.cn = 0 }
      if (this.bot(i)) this.think(i, dt)
    })
    if (s.mode !== 'coop' && s.left <= 0) this.finish()
  }
  private think(i: number, dt: number) {
    const A = this.ai[i], s = this.state, L = this.skill
    if (A.t < A.dur) { A.t += dt; const k = min(1, A.t / A.dur); this.move(i, A.x0 + (A.x1 - A.x0) * k, A.y0 + (A.y1 - A.y0) * k); if (A.t >= A.dur) { this.lift(i); const boss = s.f.some((f) => f.k === 'vua'); A.wait = boss ? 0.12 + (1 - L) * 0.25 : 0.3 + (1 - L) * 0.9 + this.r() * 0.5 } return }
    if ((A.wait -= dt) > 0 || s.p[i].stun > 0) return
    const see = s.f.filter((f) => f.k !== 'bom' && f.y > -0.75 && Math.abs(f.x) < ASP); if (!see.length) return
    const f = see[floor(this.r() * see.length)], lead = 0.1, off = (1 - L) * 0.25 + (f.k === 'vua' ? 0.4 : 0), x = f.x + f.vx * lead + (this.r() - 0.5) * off, y = f.y + f.vy * lead + (this.r() - 0.5) * off
    // Giỏi thì kéo luôn nhát dao qua trái thứ hai
    const two = see.filter((o) => o !== f).sort((a, b) => hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y))[0], g = two && this.r() < L ? Math.atan2(two.y - y, two.x - x) : this.r() * PI * 2, far = two && this.r() < L ? min(0.9, hypot(two.x - x, two.y - y) + 0.25) : 0.35
    const c = { x0: x - Math.cos(g) * 0.3, y0: y - Math.sin(g) * 0.3, x1: x + Math.cos(g) * far, y1: y + Math.sin(g) * far }
    if (s.f.some((b) => b.k === 'bom' && reach(b.x + b.vx * lead, b.y + b.vy * lead, c.x0, c.y0, c.x1, c.y1) < 0.2) && this.r() < 0.55 + L * 0.44) { A.wait = 0.12; return }
    Object.assign(A, c, { t: 0, dur: 0.12 + (1 - L) * 0.1 }); this.lift(i)
  }
  private finish() {
    const s = this.state; if (this.done) return; this.done = true; s.phase = 'over'
    // Nhát chém dở dang lúc hết giờ vẫn được tính thưởng
    for (const p of s.p) { p.pts += comboPts(p.cn); p.cn = 0 }
    const P = this.ctx.players, T = [0, 1].map((t) => s.p.filter((p) => p.team === t).reduce((a, p) => a + p.pts, 0)), win = T[0] >= T[1] ? 0 : 1, even = T[0] === T[1], order = [...s.p].sort((a, b) => (s.mode === 'team' ? Number(b.team === win) - Number(a.team === win) : 0) || b.pts - a.pts)
    for (const p of s.p) if (!P.find((q) => q.id === p.id)!.bot) { this.ctx.setSave('best', p.pts); this.ctx.setSave('combo', p.best); if (s.mode === 'coop') this.ctx.setSave('wave', s.wave) }
    const rows = order.map((p) => { const q = P.find((o) => o.id === p.id)!; return { id: p.id, name: q.name, color: q.color, rank: s.mode === 'coop' ? 1 : s.mode === 'team' ? (even || p.team === win ? 1 : 2) : 1 + order.filter((o) => o.pts > p.pts).length, detail: msg('{0} điểm, {1} trái, chuỗi {2}', p.pts, p.cut, p.best) } })
    this.ctx.end({ title: s.mode === 'coop' ? msg('Trụ được {0} đợt!', s.wave) : s.mode === 'team' ? (even ? 'Hai đội hoà!' : win ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!') : msg('{0} là thợ dao số một!', rows[0].name), rows })
  }
}
