import { clamp, rng, type Rng } from '@arcade/sdk'
import { CRATE, crowd, DIRTY, DISHES, EXT, FOODS, PAN, PLATE, POT, type Level } from './maps'

/** k: mã món (0..14), 20 đĩa, 21 nồi, 22 chảo, 23 bình chữa cháy, 24 chồng đĩa dơ. s: đã thái. c: đồ bên trong. p: tiến độ. d: quá lửa 0..1. */
export interface It { i: number; k: number; s: number; c: number[]; p: number; d: number; b: boolean; at: number; by: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; m: number; from: number }
export interface Pl { id: string; x: number; y: number; a: number; vx: number; vy: number; h: number; w: boolean; t: number; ds: number; cd: number; st: number; out: number; n: number }
export interface Ord { i: number; d: number; t: number; m: number }
export interface Kit { w: number; h: number; g: string; p: Pl[]; it: It[]; st: Record<number, number>; wash: number; ord: Ord[]; score: number; combo: number; done: number; miss: number; fire: [number, number][]; sc: { x: number; y: number; dx: number; dy: number; i: number }[]; warn: number[]; gate: [boolean, boolean]; gt: number; cat: { x: number; y: number; s: number; a: number } | null; slick: number }
export const NEED = { [POT]: 7, [PAN]: 6 } as Record<number, number>, SPD = 3.9, LANE = 9
const BELT: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }, D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
export const isFood = (k: number) => k < 20, ready = (f: { k: number; s: number }) => isFood(f.k) && !FOODS[f.k].cook && (!FOODS[f.k].chop || f.s > 0)
/** Đồ sống đã sẵn sàng bỏ vào nồi hoặc chảo. */
export const raw2pan = (f: { k: number; s: number }) => isFood(f.k) && !!FOODS[f.k].cook && (!FOODS[f.k].chop || f.s > 0)
export const fits = (dish: number[], c: number[]) => { const q = [...dish]; for (const k of c) { const i = q.indexOf(k); if (i < 0) return false; q.splice(i, 1) } return true }
export type Emit = (k: string, x: number, y: number, a?: number) => void

export class Kitchen {
  s: Kit; dishes: number[]; plates: number; wash: boolean; lanes: { v: boolean; at: number; dir: number; t: number }[] = []; reg: number[] = []; regs = 0
  private r: Rng; private ro: Rng; private ids = 1; private nextO = 0.6; private back: number[] = []; private catT = 16; private catI = 0; clock = 0; private gap: number; private pat: number; private spread = 5; private grace = 12; private quick = 0; solo: boolean; private lens: number
  constructor(public lv: Level, ids: string[], seed: number, private emit: Emit, private endless = false) {
    const n = ids.length, w = lv.m[0].length, h = lv.m.length, solo = n < 2; this.r = rng(seed * 7 + 1); this.ro = rng(seed)
    const spawn: number[] = []; const g = [...lv.m.join('')].map((c, i) => { if (c === '@') { spawn.push(i); return '.' } return c === '+' ? (solo ? '.' : '#') : c }).join('')
    this.solo = solo; this.dishes = lv.d; if (/[1-4]/.test(g)) this.grace = 17; this.plates = Math.min(7, 3 + Math.ceil(n / 2)); this.wash = g.includes('W'); this.gap = (lv.gap * 1.02) / crowd(n); this.lens = n > 4 ? 6 : 5; this.pat = 78 + lv.d.length * 5 + (n < 2 ? 30 : 0)
    this.s = { w, h, g, p: [], it: [], st: {}, wash: 0, ord: [], score: 0, combo: 0, done: 0, miss: 0, fire: [], sc: [], warn: [], gate: [true, false], gt: 0, cat: null, slick: 0 }
    for (let y = 0; y < h; y++) if (g[y * w] === '=') this.lanes.push({ v: false, at: y, dir: this.lanes.length % 2 ? -1 : 1, t: 4 + this.r() * 5 }); for (let x = 0; x < w; x++) if (g[x] === '!') this.lanes.push({ v: true, at: x, dir: this.lanes.length % 2 ? -1 : 1, t: 4 + this.r() * 5 }); this.s.warn = this.lanes.map(() => 0)
    for (let c = 0; c < g.length; c++) { const q = g[c]; if (q === 'O' || q === 'N') this.make(q === 'O' ? POT : PAN, c); if (q === 'E') this.make(EXT, c); if ('PDW'.includes(q)) this.s.st[c] = q === 'P' ? this.plates : 0 }
    this.reg = Array(g.length).fill(-1); for (let c = 0; c < g.length; c++) if (this.floor(c) && this.reg[c] < 0) { const Q = [c]; this.reg[c] = this.regs; while (Q.length) { const a = Q.pop()!; for (const b of this.near(a)) if (this.floor(b) && this.reg[b] < 0) { this.reg[b] = this.regs; Q.push(b) } } this.regs++ }
    const cnt = Array(this.regs).fill(0); ids.forEach((id, i) => { const L = spawn.length ? spawn.splice(spawn.reduce((b, c, j) => (cnt[this.reg[c]] < cnt[this.reg[spawn[b]]] ? j : b), 0), 1) : [this.anyFloor(i)], c = L[0]; cnt[this.reg[c]]++; this.s.p.push({ id, x: c % w, y: Math.floor(c / w), a: Math.PI / 2, vx: 0, vy: 0, h: 0, w: false, t: -1, ds: 0, cd: 0, st: 0, out: 0, n: 0 }) })
  }
  private anyFloor(i: number) { const L = this.reg.map((r, c) => (r >= 0 && this.s.g[c] === '.' ? c : -1)).filter((c) => c >= 0); return L[(i * 17) % L.length] }
  /** Các ô kề bốn phía. */
  near(c: number) { const { w, h } = this.s, x = c % w, y = Math.floor(c / w), o: number[] = []; for (const [a, b] of D4) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) o.push(c + a + b * w); return o }
  floor(c: number) { return '.=!1234'.includes(this.s.g[c]) }
  open(c: number) { const q = this.s.g[c]; return q === '1' || q === '3' ? this.s.gate[0] : q === '2' || q === '4' ? this.s.gate[1] : true }
  use(c: number) { return c >= 0 && !this.floor(c) && !'X~'.includes(this.s.g[c]) }
  on(c: number) { return this.s.it.find((q) => q.at === c) }
  item(i: number) { return i ? this.s.it.find((q) => q.i === i) : undefined }
  burning(c: number) { return this.s.fire.some((f) => f[0] === c) }
  private make(k: number, at = -1): It { const i: It = { i: this.ids++, k, s: 0, c: [], p: 0, d: 0, b: false, at, by: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, m: 0, from: at }; this.s.it.push(i); return i }
  private drop(i: It) { this.s.it.splice(this.s.it.indexOf(i), 1); for (const p of this.s.p) if (p.h === i.i) p.h = 0 }
  private pos(c: number): [number, number] { return [c % this.s.w, Math.floor(c / this.s.w)] }
  accept(c: number[], k: number) { return this.dishes.some((d) => fits(DISHES[d].f, [...c, k])) }
  done(q: It) { return !q.b && q.c.length > 0 && q.p >= NEED[q.k] * q.c.length }
  room(q: It) { return !q.b && q.c.length < (q.k === POT ? 3 : 1) }
  private pour(pan: It, plate: It) { if (!this.done(pan)) return false; const i = pan.c.findIndex((k) => this.accept(plate.c, k)); if (i < 0) return false; plate.c.push(pan.c[i]); pan.c.splice(i, 1); pan.p = pan.c.length * NEED[pan.k]; if (!pan.c.length) pan.p = pan.d = 0; return true }
  /** Gộp thứ đang cầm (a) với thứ trên bàn (b). */
  private mix(a: It, b: It) {
    if (b.k === PLATE && ready(a) && this.accept(b.c, a.k)) { b.c.push(a.k); this.drop(a); return true }
    if (a.k === PLATE && ready(b) && this.accept(a.c, b.k)) { a.c.push(b.k); this.drop(b); return true }
    if ((b.k === POT || b.k === PAN) && raw2pan(a) && FOODS[a.k].cook === (b.k === POT ? 'pot' : 'pan') && this.room(b)) { b.c.push(a.k); b.d = 0; this.drop(a); return true }
    if (a.k === PLATE && (b.k === POT || b.k === PAN)) return this.pour(b, a)
    if (b.k === PLATE && (a.k === POT || a.k === PAN)) return this.pour(a, b)
    if (a.k === PLATE && b.k === PLATE && a.c.length && !b.c.length) { b.c = a.c; a.c = []; return true }
    if (a.k === PLATE && b.k === PLATE && a.c.length && b.c.length && this.dishes.some((d) => fits(DISHES[d].f, [...a.c, ...b.c]))) { b.c.push(...a.c); a.c = []; return true }
    return false
  }
  private canPut(c: number, q: It) { const g = this.s.g[c]; if (!this.use(c) || this.on(c) || this.burning(c)) return false; if (g === 'O' || g === 'N') return q.k === POT || q.k === PAN; if (g === 'B') return isFood(q.k); return g === '#' || g === 'E' || g in BELT || CRATE.includes(g) }
  serve(c: number, q: It): boolean {
    if (q.k !== PLATE || !q.c.length) return false; const s = this.s, [x, y] = this.pos(c), o = [...s.ord].sort((a, b) => a.t - b.t).find((o) => DISHES[o.d].f.length === q.c.length && fits(DISHES[o.d].f, q.c)); if (!o) return false
    const first = s.ord[0] === o; s.combo = first ? Math.min(4, s.combo + 1) : 1; const v = DISHES[o.d].f.length * 10 + Math.ceil((o.t / o.m) * 8) * s.combo; s.score += v; s.done++; s.ord.splice(s.ord.indexOf(o), 1); this.drop(q); this.back.push(5); this.emit('serve', x, y, v); return true
  }
  grab(p: Pl) {
    if (p.st > 0 || p.out > 0) return; const s = this.s, h = this.item(p.h), c = p.t, t = c >= 0 ? this.on(c) : undefined, g = s.g[c] ?? '.', [x, y] = c >= 0 ? this.pos(c) : [p.x, p.y], take = (q: It) => { q.at = -1; q.by = s.p.indexOf(p); q.m = 0; p.h = q.i; this.emit('take', x, y, q.k) }
    if (!h) {
      const f = s.it.filter((q) => q.at < 0 && q.by < 0 && q.z <= 0.05 && Math.hypot(q.x - p.x, q.y - p.y) < 0.85).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
      if (c >= 0 && !this.burning(c)) { if (t) return take(t); if (CRATE.includes(g)) return take(this.make(CRATE.indexOf(g))); if (g === 'P' && s.st[c] > 0) { s.st[c]--; return take(this.make(PLATE)) } if (g === 'D' && s.st[c] > 0) { const q = this.make(DIRTY); q.p = s.st[c]; s.st[c] = 0; return take(q) } }
      if (f) take(f); return
    }
    if (c < 0) { const [a, b] = [p.x + Math.cos(p.a) * 0.55, p.y + Math.sin(p.a) * 0.55], q = this.at(a, b); h.by = -1; h.x = q >= 0 && this.floor(q) && this.open(q) ? a : p.x; h.y = h.x === a ? b : p.y; h.z = 0; p.h = 0; this.emit('put', h.x, h.y); return }
    if (this.burning(c)) return this.emit('no', x, y)
    if (t) { if (this.mix(h, t)) this.emit('mix', x, y); else this.emit('no', x, y); return }
    if (g === 'V') { if (!this.serve(c, h)) this.emit('no', x, y); return }
    if (g === 'T') { if (h.k === PLATE || h.k === POT || h.k === PAN) { if (!h.c.length) return this.emit('no', x, y); h.c = []; h.p = h.d = 0; h.b = false } else if (isFood(h.k)) this.drop(h); else return this.emit('no', x, y); return this.emit('trash', x, y) }
    if (g === 'P') { if (h.k === PLATE && !h.c.length) { s.st[c]++; this.drop(h); return this.emit('put', x, y) } if (s.st[c] > 0 && ready(h) && this.accept([], h.k)) { s.st[c]--; const q = this.make(PLATE); q.c = [h.k]; this.drop(h); take(q); return } return this.emit('no', x, y) }
    if ((g === 'W' || g === 'D') && h.k === DIRTY) { s.st[c] += h.p; this.drop(h); return this.emit('put', x, y) }
    if (this.canPut(c, h)) { h.at = c; h.from = c; h.by = -1; h.m = 0; p.h = 0; this.emit('put', x, y) } else this.emit('no', x, y)
  }
  /** Nút việc vừa bấm: đang cầm nguyên liệu thì ném. */
  act(p: Pl) {
    const h = this.item(p.h); if (!h || !isFood(h.k) || p.st > 0 || p.out > 0) return; let a = p.a, R = 4.4
    const aim = [...this.s.p.filter((q) => q !== p && !q.h).map((q) => [q.x, q.y]), ...this.s.it.filter((q) => q.at >= 0 && (q.k === POT || q.k === PAN) && raw2pan(h) && FOODS[h.k].cook === (q.k === POT ? 'pot' : 'pan') && this.room(q)).map((q) => this.pos(q.at))]; let best = 0.42
    for (const [x, y] of aim) { const l = Math.hypot(x - p.x, y - p.y), b = Math.atan2(y - p.y, x - p.x), d = Math.abs(((b - p.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (l > 1.2 && l < 6.5 && d < best) { best = d; a = b; R = l } }
    const T = 0.28 + R * 0.075; p.h = 0; h.by = -1; h.at = -1; h.x = p.x + Math.cos(a) * 0.4; h.y = p.y + Math.sin(a) * 0.4; h.z = 1.1; h.vx = (Math.cos(a) * (R - 0.4)) / T; h.vy = (Math.sin(a) * (R - 0.4)) / T; h.vz = 7 * T - 0.35 / T; h.m = -1 - this.s.p.indexOf(p); this.emit('throw', p.x, p.y)
  }
  dash(p: Pl) { if (p.cd > 0 || p.st > 0 || p.out > 0) return; p.ds = 0.17; p.cd = 0.75; this.emit('dash', p.x, p.y) }
  at(x: number, y: number) { const a = Math.round(x), b = Math.round(y); return a < 0 || b < 0 || a >= this.s.w || b >= this.s.h ? -1 : b * this.s.w + a }
  private target(p: Pl) {
    const { w, h } = this.s, X = Math.round(p.x), Y = Math.round(p.y), cx = Math.cos(p.a), cy = Math.sin(p.a); let best = -9, out = -1
    for (let y = Y - 1; y <= Y + 1; y++) for (let x = X - 1; x <= X + 1; x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; const c = y * w + x; if (!this.use(c)) continue; const dx = Math.max(Math.abs(x - p.x) - 0.5, 0), dy = Math.max(Math.abs(y - p.y) - 0.5, 0), l = Math.hypot(dx, dy); if (l > 0.62) continue; const q = Math.hypot(x - p.x, y - p.y), dot = ((x - p.x) * cx + (y - p.y) * cy) / q; if (dot < 0.5) continue; const v = dot - l * 0.8 - q * 0.25; if (v > best) { best = v; out = c } }
    return out
  }
  private solid(c: number) { return c < 0 || !this.floor(c) || ('34'.includes(this.s.g[c]) && !this.open(c)) }
  private move(p: Pl, dt: number) {
    const R = 0.3, { w } = this.s; p.x += p.vx * dt; p.y += p.vy * dt
    for (let y = Math.round(p.y) - 1; y <= Math.round(p.y) + 1; y++) for (let x = Math.round(p.x) - 1; x <= Math.round(p.x) + 1; x++) { const c = x < 0 || y < 0 || x >= w || y >= this.s.h ? -1 : y * w + x; if (!this.solid(c)) continue; const nx = clamp(p.x, x - 0.5, x + 0.5), ny = clamp(p.y, y - 0.5, y + 0.5), dx = p.x - nx, dy = p.y - ny, l = Math.hypot(dx, dy); if (l >= R) continue; if (l > 1e-4) { p.x += (dx / l) * (R - l); p.y += (dy / l) * (R - l) } else { const f = this.near(y * w + x).filter((q) => !this.solid(q)).map((q) => this.pos(q)).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0]; if (f) { p.x = f[0]; p.y = f[1] } } }
  }
  private lose(p: Pl, vx = 0, vy = 0) { const h = this.item(p.h); if (!h) return; p.h = 0; h.by = -1; h.x = p.x; h.y = p.y; h.z = 0.9; h.vx = vx; h.vy = vy; h.vz = 3; h.m = -1 - this.s.p.indexOf(p) }
  /** Rơi xuống nước hay hết chỗ: nồi, chảo, bình về chỗ cũ, đĩa về chồng, đồ ăn mất. */
  private lost(q: It) { const g = this.s.g; if (q.k === POT || q.k === PAN || q.k === EXT) { const want = q.k === EXT ? 'E' : q.k === POT ? 'O' : 'N', c = [...g].findIndex((v, i) => v === want && !this.on(i)); q.c = []; q.p = q.d = 0; q.b = false; if (c >= 0) { q.at = c; q.by = -1; return } } else if (q.k === PLATE) this.back.push(2); else if (q.k === DIRTY) for (let i = 0; i < q.p; i++) this.back.push(2); this.drop(q) }
  step(dt: number, inp: { mx: number; my: number; w: boolean }[]) {
    const s = this.s; this.clock += dt
    // Cửa và ván: hai nhịp so le, có một giây cùng mở
    const ph = this.clock % 15, was = s.gate; s.gate = this.solo ? [true, true] : [ph < 8.5, ph > 7.5 || ph < 1]; s.gt = this.solo ? 9 : s.gate[0] && s.gate[1] ? 9 : ph < 8.5 ? 8.5 - ph : 16 - ph; if ((was[0] !== s.gate[0] || was[1] !== s.gate[1]) && /[1-4]/.test(s.g)) this.emit('gate', 0, 0)
    s.p.forEach((p, i) => {
      const q = inp[i], l = Math.hypot(q.mx, q.my); p.cd = Math.max(0, p.cd - dt); p.st = Math.max(0, p.st - dt); p.ds = Math.max(0, p.ds - dt)
      if (p.out > 0) { p.out -= dt; if (p.out <= 0) { const L = this.reg.map((r, c) => (r >= 0 && s.g[c] === '.' ? c : -1)).filter((c) => c >= 0).map((c) => this.pos(c)).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0]; p.x = L[0]; p.y = L[1]; p.vx = p.vy = 0 } return }
      const go = p.st <= 0 && l > 0.1, sp = p.ds > 0 ? 10 : SPD, tx = p.ds > 0 ? Math.cos(p.a) * sp : go ? (q.mx / Math.max(1, l)) * sp : 0, ty = p.ds > 0 ? Math.sin(p.a) * sp : go ? (q.my / Math.max(1, l)) * sp : 0, k = 1 - Math.exp(-(p.ds > 0 ? 40 : s.slick > 0 ? 3.2 : 18) * dt); p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k; if (go && p.ds <= 0) p.a = Math.atan2(q.my, q.mx)
      for (let j = 0; j < s.p.length; j++) { const o = s.p[j]; if (j === i || o.out > 0 || p.w) continue; const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy); if (d < 0.5 && d > 1e-3) { p.x += (dx / d) * (0.5 - d) * 0.18; p.y += (dy / d) * (0.5 - d) * 0.18 } }
      this.move(p, dt); const c = this.at(p.x, p.y); if (c >= 0 && '12'.includes(s.g[c]) && !this.open(c)) { this.lose(p); p.out = 2.6; this.emit('fall', p.x, p.y); return }
      p.t = this.target(p); p.w = q.w && p.st <= 0; if (p.w) this.work(p, dt)
    })
    this.items(dt); this.cook(dt); this.traffic(dt); this.pet(dt); this.orders(dt)
  }
  private work(p: Pl, dt: number) {
    const s = this.s, c = p.t, h = this.item(p.h)
    if (h?.k === EXT) { for (const f of [...s.fire]) { const [x, y] = this.pos(f[0]), l = Math.hypot(x - p.x, y - p.y), dot = ((x - p.x) * Math.cos(p.a) + (y - p.y) * Math.sin(p.a)) / (l || 1); if (l < 2.6 && dot > 0.55) { f[1] -= dt * 0.9; if (f[1] <= 0) { s.fire.splice(s.fire.indexOf(f), 1); this.emit('out', x, y) } } } return }
    p.w = false; if (h || c < 0 || this.burning(c)) return; const g = s.g[c], t = this.on(c), [x, y] = this.pos(c)
    if (g === 'B' && t && isFood(t.k) && FOODS[t.k].chop && !t.s) { p.w = true; t.p += dt / 1.7; if (t.p >= 1) { t.p = 0; t.s = 1; p.n++; this.emit('cut', x, y, t.k) } }
    if (g === 'W' && s.st[c] > 0) { p.w = true; s.wash += dt / 1.6; if (s.wash >= 1) { s.wash = 0; s.st[c]--; const P = [...s.g].indexOf('P'); s.st[P]++; p.n++; this.emit('clean', x, y) } }
  }
  private items(dt: number) {
    const s = this.s
    for (const q of [...s.it]) {
      if (q.by >= 0) continue
      if (q.at >= 0) {
        const b = BELT[s.g[q.at]]; if (!b) { q.m = 0; continue } if (q.m < 1) { q.m = Math.min(1, q.m + dt * 1.1) } if (q.m < 1) continue; const c = q.at + b[0] + b[1] * s.w
        if (s.g[c] === 'V') { if (!this.serve(c, q)) { const f = this.near(q.at).filter((a) => this.floor(a)); if (f.length) { const [x, y] = this.pos(f[q.i % f.length]); q.at = -1; q.x = x; q.y = y; q.z = 0; this.emit('no', x, y) } } continue } const o = this.on(c); if (!o && this.canPut(c, q)) { q.from = q.at; q.at = c; q.m = 0 }
        continue
      }
      if (q.z > 0 || q.vz) {
        q.vz -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const c = this.at(q.x, q.y), own = -1 - q.m
        const mate = s.p.findIndex((p, i) => i !== own && !p.h && p.out <= 0 && p.st <= 0 && Math.hypot(p.x - q.x, p.y - q.y) < 0.5); if (mate >= 0 && q.vz < 0 && q.z < 1.5 && isFood(q.k)) { q.by = mate; s.p[mate].h = q.i; q.z = q.vz = 0; q.m = 0; this.emit('catch', q.x, q.y); continue }
        if (c >= 0 && this.use(c) && q.z < 1 && q.vz < 0) { const t = this.on(c); if (t ? this.mix(q, t) : this.canPut(c, q)) { if (!t) { q.at = q.from = c; q.m = q.vz = q.z = 0 } this.emit(t ? 'mix' : 'put', q.x, q.y); continue } const f = this.near(c).filter((a) => this.floor(a)).map((a) => this.pos(a)).sort((a, b) => Math.hypot(a[0] - q.x, a[1] - q.y) - Math.hypot(b[0] - q.x, b[1] - q.y))[0]; if (f) { q.vx = (f[0] - q.x) * 3; q.vy = (f[1] - q.y) * 3; q.vz = 2 } else { this.lost(q); continue } }
        if (q.z <= 0) { q.z = q.vx = q.vy = q.vz = 0; q.m = 0; if (c < 0) { q.x = clamp(q.x, 0, s.w - 1); q.y = clamp(q.y, 0, s.h - 1) } }
      }
      if (q.z <= 0) { const c = this.at(q.x, q.y); if (c < 0 || s.g[c] === '~' || ('12'.includes(s.g[c]) && !this.open(c))) { this.emit('splash', q.x, q.y); this.lost(q) } else if (!this.floor(c)) { const L = this.reg.map((r, a) => (r >= 0 ? a : -1)).filter((a) => a >= 0).map((a) => this.pos(a)).sort((a, b) => Math.hypot(a[0] - q.x, a[1] - q.y) - Math.hypot(b[0] - q.x, b[1] - q.y))[0]; q.x = L[0]; q.y = L[1] } }
    }
  }
  private cook(dt: number) {
    const s = this.s
    for (const q of s.it) { if ((q.k !== POT && q.k !== PAN) || q.at < 0 || !'ON'.includes(s.g[q.at]) || !q.c.length || q.b) continue; const n = NEED[q.k] * q.c.length; if (q.p < n) { q.p += dt; if (q.p >= n) { q.p = n; this.emit('ding', ...this.pos(q.at)) } } else { q.d += dt / this.grace; if (q.d >= 1) { q.b = true; if (!this.burning(q.at)) s.fire.push([q.at, 1]); this.emit('fire', ...this.pos(q.at)) } } }
    if (s.fire.length) { this.spread -= dt; if (this.spread <= 0) { this.spread = 6; const f = s.fire[Math.floor(this.r() * s.fire.length)], L = this.near(f[0]).filter((c) => this.use(c) && !'VPWD'.includes(s.g[c]) && !this.burning(c) && this.on(c)?.k !== EXT); if (L.length && s.fire.length < 9) { const c = L[Math.floor(this.r() * L.length)]; s.fire.push([c, 1]); this.emit('fire', ...this.pos(c)) } } for (const f of s.fire) f[1] = Math.min(1, f[1] + dt * 0.12) } else this.spread = 6
    this.back = this.back.map((t) => t - dt).filter((t) => { if (t > 0) return true; const c = [...s.g].indexOf(this.wash ? 'D' : 'P'); s.st[c]++; this.emit('plate', ...this.pos(c)); return false })
  }
  private traffic(dt: number) {
    const s = this.s; this.lanes.forEach((l, i) => { l.t -= dt; s.warn[i] = l.t < 1.4 ? 1 : 0; if (l.t <= 0) { l.t = 5.5 + this.r() * 5; s.warn[i] = 0; const E = l.v ? s.h : s.w, a = l.dir > 0 ? -3 : E + 2; s.sc.push({ x: l.v ? l.at : a, y: l.v ? a : l.at, dx: l.v ? 0 : l.dir, dy: l.v ? l.dir : 0, i: this.ids++ }); this.emit('bike', l.v ? l.at : a, l.v ? a : l.at) } })
    for (const b of [...s.sc]) { b.x += b.dx * LANE * dt; b.y += b.dy * LANE * dt; if (b.x < -4 || b.y < -4 || b.x > s.w + 3 || b.y > s.h + 3) { s.sc.splice(s.sc.indexOf(b), 1); continue } for (const p of s.p) if (p.st <= 0 && p.out <= 0 && Math.abs((p.x - b.x) * (b.dx ? 1 : 0) + (p.y - b.y) * (b.dy ? 1 : 0)) < 0.85 && Math.abs((p.x - b.x) * (b.dy ? 1 : 0) + (p.y - b.y) * (b.dx ? 1 : 0)) < 0.52) { p.st = 1.4; const sx = b.dy ? Math.sign(p.x - b.x) || 1 : b.dx, sy = b.dx ? Math.sign(p.y - b.y) || 1 : b.dy; p.vx = sx * 9; p.vy = sy * 9; p.ds = 0; this.lose(p, sx * 2, sy * 2); this.emit('hit', p.x, p.y) } }
  }
  private pet(dt: number) {
    const s = this.s; if (!this.lv.cat) return; const meat = (q: It) => [3, 4, 9, 11].includes(q.k) && q.by < 0 && (q.at < 0 || !(q.at in BELT)), far = (x: number, y: number, d: number) => s.p.every((p) => Math.hypot(p.x - x, p.y - y) > d), xy = (q: It) => (q.at >= 0 ? this.pos(q.at) : [q.x, q.y])
    if (!s.cat) { this.catT -= dt; if (this.catT > 0) return; const q = s.it.find((q) => { const [x, y] = xy(q); return meat(q) && far(x, y, 1.8) }); if (!q) return; const [x, y] = xy(q); this.catI = q.i; s.cat = { x: x < s.w / 2 ? -2.5 : s.w + 1.5, y, s: 0, a: 0 }; this.emit('meow', s.cat.x, y); return }
    const c = s.cat, q = this.item(this.catI)
    if (c.s < 2 && (!q || !meat(q) || !far(c.x, c.y, 1.25))) { c.s = 2; this.emit('meow', c.x, c.y) }
    if (c.s === 2) { const d = c.x < s.w / 2 ? -1 : 1; c.a = d > 0 ? 0 : Math.PI; c.x += d * 7 * dt; if (c.x < -3 || c.x > s.w + 2) { s.cat = null; this.catT = 14 + this.r() * 10 } return }
    const [x, y] = xy(q!), l = Math.hypot(x - c.x, y - c.y); if (l > 0.25) { c.a = Math.atan2(y - c.y, x - c.x); c.x += ((x - c.x) / l) * 2.3 * dt; c.y += ((y - c.y) / l) * 2.3 * dt; c.s = 0 } else { c.s = 1; q!.d += dt / 2.2; if (q!.d >= 1) { this.drop(q!); this.emit('munch', x, y); c.s = 2 } }
  }
  private orders(dt: number) {
    const s = this.s, fast = this.endless ? Math.max(0.42, 1 - this.clock / 420) : 1; this.nextO -= dt; this.quick += dt
    if ((this.nextO <= 0 && s.ord.length < this.lens) || (s.ord.length <= s.p.length / 3 && this.quick > 1.6)) { this.quick = 0; this.nextO = this.gap * fast * (0.85 + this.ro() * 0.3); const m = this.pat * (0.7 + fast * 0.3), L = this.dishes.filter((d) => s.ord.filter((o) => o.d === d).length < 3), P = L.length ? L : this.dishes; s.ord.push({ i: this.ids++, d: P[Math.floor(this.ro() * P.length)], t: m, m }); this.emit('order', 0, 0) }
    for (const o of [...s.ord]) { o.t -= dt; if (o.t <= 0) { s.ord.splice(s.ord.indexOf(o), 1); s.miss++; s.combo = 0; s.score = Math.max(0, s.score - 10); this.emit('miss', 0, 0) } }
  }
}
