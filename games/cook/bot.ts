import { CRATE, DIRTY, DISHES, EXT, FOODS, PAN, PLATE, POT } from './maps'
import { fits, isFood, NEED, raw2pan, ready, type It, type Kitchen, type Pl } from './kitchen'

/** Phụ bếp máy: nhìn phiếu gọi món, xem còn thiếu gì, chia nhau việc gần nhất. */
interface Want { q: It; miss: number[]; full: boolean }
interface Lack { k: number; plate: It | null; src: It | null; r: number; n: number }
interface Plan { want: Map<number, Want>; lack: Lack[]; bare: number; mine: Map<number, Lack> }
interface Goal { c: number; a: 'g' | 'w'; key: string }
export function study(K: Kitchen): Plan {
  const s = K.s, used = new Set<number>(), want = new Map<number, Want>(), lack: Lack[] = [], mine = new Map<number, Lack>(), left = new Map<number, number[]>(); let bare = 0
  const N = Math.min(s.ord.length, 1 + Math.ceil(s.p.length * 0.75))
  s.ord.slice(0, N).forEach((o, r) => {
    const f = DISHES[o.d].f, q = s.it.filter((q) => q.k === PLATE && !used.has(q.i) && fits(f, q.c)).sort((a, b) => b.c.length - a.c.length)[0], miss = [...f]; if (q) { used.add(q.i); for (const k of q.c) miss.splice(miss.indexOf(k), 1); want.set(q.i, { q, miss, full: !miss.length }) } else bare++
    for (const k of miss) lack.push({ k, plate: q ?? null, src: null, r, n: lack.filter((l) => l.k === k).length })
  })
  for (const l of lack) { const L = s.it.filter((q) => q.k === l.k && !used.has(q.i)), a = L.find(ready) ?? s.it.find((q) => (q.k === POT || q.k === PAN) && !q.b && (left.get(q.i) ?? q.c).includes(l.k)) ?? L.find((q) => q.s) ?? L[0]; if (!a) continue; l.src = a; if (isFood(a.k)) { used.add(a.i); mine.set(a.i, l) } else { const c = [...(left.get(a.i) ?? a.c)]; c.splice(c.indexOf(l.k), 1); left.set(a.i, c) } }
  return { want, lack, bare, mine }
}
export class Bot {
  goal: Goal | null = null; private t = Math.random() * 0.3; private age = 0; private path: number[] = []; private lag = 0; private dist: number[] = []; private prev: number[] = []
  constructor(private lv: number, private r: () => number) {}
  private flood(K: Kitchen, c0: number) { const D = Array(K.s.g.length).fill(1e9), P = Array(K.s.g.length).fill(-1), Q = [c0]; D[c0] = 0; for (let i = 0; i < Q.length; i++) for (const b of K.near(Q[i])) if (K.floor(b) && D[b] > 1e8) { D[b] = D[Q[i]] + 1; P[b] = Q[i]; Q.push(b) } this.dist = D; this.prev = P }
  private stand(K: Kitchen, c: number) { if (K.floor(c)) return this.dist[c] < 1e8 ? c : -1; let b = -1; for (const q of K.near(c)) if (K.floor(q) && this.dist[q] < 1e8 && !'12'.includes(K.s.g[q]) && (b < 0 || this.dist[q] < this.dist[b])) b = q; return b }
  private far(K: Kitchen, c: number) { const b = this.stand(K, c); return b < 0 ? 1e9 : this.dist[b] }
  private regs(K: Kitchen, c: number) { return new Set(K.floor(c) ? [K.reg[c]] : K.near(c).filter((q) => K.floor(q)).map((q) => K.reg[q])) }
  private cells(K: Kitchen, set: string) { const o: number[] = []; for (let c = 0; c < K.s.g.length; c++) if (set.includes(K.s.g[c])) o.push(c); return o }
  private pick(K: Kitchen, L: number[]) { return L.length ? L.reduce((a, b) => (this.far(K, b) < this.far(K, a) ? b : a)) : -1 }
  private free(K: Kitchen, set: string, busy: Set<number>) { return this.cells(K, set).filter((c) => !K.on(c) && !K.burning(c) && !busy.has(c)) }
  private ware(K: Kitchen, k: number) { return K.s.it.filter((q) => q.k === (FOODS[k].cook === 'pot' ? POT : PAN) && q.at >= 0 && 'ON'.includes(K.s.g[q.at]) && !K.burning(q.at) && K.room(q) && (!q.c.length || (!K.done(q) && q.c.every((c) => c === k)))) }
  /** Nơi món đồ cần tới tiếp theo, -1 là chưa có. */
  private dest(K: Kitchen, q: It, A: Plan, busy: Set<number>): number {
    if (q.k === PLATE) { const w = A.want.get(q.i); if (!w) return q.c.length ? this.pick(K, this.cells(K, 'T')) : -1; if (w.full) return this.pick(K, this.cells(K, 'V')); const L: number[] = []; for (const o of K.s.it) if (o.at >= 0 && o !== q) { if ((o.k === POT || o.k === PAN) && !o.b && o.c.some((k) => w.miss.includes(k)) && o.p >= NEED[o.k] * o.c.length - 2) L.push(o.at); else if (ready(o) && w.miss.includes(o.k)) L.push(o.at) } return this.pick(K, L) }
    if (isFood(q.k)) { const l = A.mine.get(q.i); if (!l) return -1; if (FOODS[q.k].chop && !q.s) return this.pick(K, this.free(K, 'B', busy)); if (raw2pan(q)) return this.pick(K, this.ware(K, q.k).map((o) => o.at)); return l.plate && l.plate.at >= 0 ? l.plate.at : -1 }
    if (q.k === POT || q.k === PAN) { if (q.b || (q.c.length && !A.lack.some((l) => q.c.includes(l.k)))) return this.pick(K, this.cells(K, 'T')); return q.c.length && K.done(q) ? -1 : this.pick(K, this.free(K, q.k === POT ? 'ON' : 'NO', busy).sort((a) => ((K.s.g[a] === 'O') === (q.k === POT) ? -1 : 1))) }
    if (q.k === DIRTY) return this.pick(K, this.cells(K, 'W')); if (q.k === EXT) return K.s.fire.length ? this.pick(K, K.s.fire.map((f) => f[0])) : -1
    return -1
  }
  private table(K: Kitchen, busy: Set<number>, to = -1, share = false) {
    const L = this.free(K, '#E', busy).concat(this.free(K, '<>^v', busy)).filter((c) => this.far(K, c) < 1e8); let R = L; if (to >= 0) { const g = this.regs(K, to), q = L.filter((c) => [...this.regs(K, c)].some((x) => g.has(x))); if (q.length) R = q } else if (share && K.regs > 1) { const q = L.filter((c) => this.regs(K, c).size > 1); if (q.length > 2) R = q } const S = R.filter((c) => '#E'.includes(K.s.g[c])); if (S.length) return this.pick(K, S); if (R.length) return this.pick(K, R); const e = this.free(K, CRATE, busy).filter((c) => this.far(K, c) < 1e8); return e.length ? this.pick(K, e) : this.pick(K, this.cells(K, 'T').filter((c) => this.far(K, c) < 1e8))
  }
  private choose(K: Kitchen, p: Pl, A: Plan, mates: Goal[]): Goal | null {
    const s = K.s, busy = new Set(mates.filter((g) => g.a === 'g').map((g) => g.c)), keys = new Set(mates.map((g) => g.key)), h = K.item(p.h)
    if (h) { const d = this.dest(K, h, A, busy); if (h.k === EXT && d >= 0) return { c: d, a: 'w', key: 'fire' }; if (d >= 0 && this.far(K, d) < 1e8) return { c: d, a: 'g', key: 'i' + h.i }; if (h.k === PLATE && !h.c.length && !A.want.has(h.i)) { const P = this.cells(K, 'P')[0]; if (this.far(K, P) < 1e8) return { c: P, a: 'g', key: 'i' + h.i } } if (isFood(h.k) && !A.mine.has(h.i) && this.free(K, '#', busy).length < 5) { const T = this.pick(K, this.cells(K, 'T')); if (this.far(K, T) < 1e8) return { c: T, a: 'g', key: 'i' + h.i } } const c = this.table(K, busy, d, h.k === PLATE); return c < 0 ? null : { c, a: 'g', key: 'i' + h.i } }
    let best: Goal | null = null, bv = 1e8; const add = (pr: number, c: number, a: 'g' | 'w', key: string) => { if (c < 0 || keys.has(key)) return; const f = this.far(K, c); if (f > 1e8) return; const v = pr * 5 + f + this.r() * (1 - this.lv) * 14; if (v < bv) { bv = v; best = { c, a, key } } }
    const where = (q: It) => (q.at >= 0 ? q.at : K.at(q.x, q.y)), held = (q: It) => q.by >= 0, okay = (q: It, d: number) => { if (d < 0) return false; if (this.far(K, d) < 1e8) return true; const g = this.regs(K, d); return ![...this.regs(K, where(q))].some((x) => g.has(x)) }
    const ext = s.it.find((q) => q.k === EXT && !held(q)); if (s.fire.length && ext) add(0, where(ext), 'g', 'i' + ext.i)
    for (const w of A.want.values()) { if (held(w.q)) continue; const d = this.dest(K, w.q, A, busy), o = d >= 0 && !w.full ? K.on(d) : undefined; if (w.full ? okay(w.q, d) : o && !isFood(o.k) && okay(w.q, d)) add(w.full ? 0.6 : o && o.d > 0.3 ? 0.8 : 1.6, where(w.q), 'g', 'i' + w.q.i) }
    let boards = this.free(K, 'B', busy).length
    for (const l of A.lack) {
      const q = l.src, F = FOODS[l.k]
      if (!q) { if (F.chop ? boards-- > 0 : F.cook ? this.ware(K, l.k).length > 0 : !!l.plate) add(5 + l.r * 0.8, this.pick(K, this.cells(K, CRATE[l.k])), 'g', `n${l.k}.${l.n}`); continue }
      if (!isFood(q.k) || held(q)) continue; const c = where(q); if (F.chop && !q.s && s.g[c] === 'B' && q.at >= 0) { add(3 + l.r * 0.4, c, 'w', 'i' + q.i); continue }
      const d = this.dest(K, q, A, busy); if (okay(q, d)) add(3 + l.r * 0.4, c, 'g', 'i' + q.i); else if (q.at >= 0 && s.g[c] === 'B' && d < 0) add(6.5, c, 'g', 'i' + q.i)
    }
    for (let i = 0; i < A.bare; i++) { const P = this.cells(K, 'P')[0]; if (s.st[P] > i) add(4.5 + i, P, 'g', 'plate' + i) }
    for (const c of this.cells(K, 'D')) if (s.st[c] > 0) add(A.bare ? 3 : 5.5, c, 'g', 'dirty'); for (const c of this.cells(K, 'W')) if (s.st[c] > 0) add(A.bare ? 2.5 : 5, c, 'w', 'wash')
    for (const q of s.it) { if (held(q)) continue; const c = where(q); if (q.k === POT || q.k === PAN) { const on = q.at >= 0 && 'ON'.includes(s.g[c]), junk = K.done(q) && !A.lack.some((l) => q.c.includes(l.k)), block = junk && A.lack.some((l) => !l.src && FOODS[l.k].cook === (q.k === POT ? 'pot' : 'pan')); if (K.burning(c)) continue; if (q.b || block) add(2.5, c, 'g', 'i' + q.i); else if (on && q.d > 0.5) add(1, c, 'g', 'i' + q.i); else if (!on && (!q.c.length || !K.done(q)) && this.dest(K, q, A, busy) >= 0) add(3.5, c, 'g', 'i' + q.i) } else if (q.k === DIRTY) add(3, c, 'g', 'i' + q.i); else if (isFood(q.k) && !A.mine.has(q.i) && (s.g[c] === 'B' || this.free(K, '#', busy).length < 4)) add(8, c, 'g', 'i' + q.i); else if (q.k === PLATE && q.c.length && !A.want.has(q.i) && this.free(K, '#', busy).length < 4) add(7, c, 'g', 'i' + q.i) }
    return best
  }
  step(K: Kitchen, i: number, A: Plan, mates: Goal[], inp: { mx: number; my: number; w: boolean }, dt: number) {
    const s = K.s, p = s.p[i]; inp.mx = inp.my = 0; inp.w = false; if (p.out > 0 || p.st > 0) { this.goal = null; return } this.t -= dt; this.lag -= dt; this.age += dt; const c0 = K.at(p.x, p.y); if (c0 < 0) return
    if (this.lag > 0) return
    if (!this.goal || this.t <= 0) { if (K.floor(c0)) this.flood(K, c0); const o = this.goal, g = this.choose(K, p, A, mates); this.t = 0.45 - this.lv * 0.25; if (!o || !g || o.key !== g.key || o.c !== g.c) this.age = 0; this.goal = g; if (this.age > 9) { this.goal = null; this.lag = 0.6; this.age = 0; const f = K.near(c0).filter((c) => K.floor(c)); if (f.length) { const c = f[Math.floor(this.r() * f.length)]; inp.mx = (c % s.w) - p.x; inp.my = Math.floor(c / s.w) - p.y } } this.path = []; if (this.goal) { let c = this.stand(K, this.goal.c); while (c >= 0 && c !== c0) { this.path.unshift(c); c = this.prev[c] } } }
    const g = this.goal; if (!g) { let ax = 0, ay = 0; for (const o of s.p) { const dx = p.x - o.x, dy = p.y - o.y, l = Math.hypot(dx, dy); if (o !== p && l < 1.5) { ax += dx / (l * l + 0.05); ay += dy / (l * l + 0.05) } } const l = Math.hypot(ax, ay); if (l > 0.1) { const nx = p.x + (ax / l) * 0.8, ny = p.y + (ay / l) * 0.8, c = K.at(nx, ny); if (c >= 0 && s.g[c] === '.') { inp.mx = (ax / l) * 0.7; inp.my = (ay / l) * 0.7 } else { inp.mx = (ay / l) * 0.5; inp.my = (-ax / l) * 0.5; const d = K.at(p.x + inp.mx * 1.6, p.y + inp.my * 1.6); if (d < 0 || s.g[d] !== '.') inp.mx = inp.my = 0 } } return } while (this.path.length && Math.hypot((this.path[0] % s.w) - p.x, Math.floor(this.path[0] / s.w) - p.y) < 0.22) this.path.shift()
    const n = this.path[0]
    if (n !== undefined) {
      const q = s.g[n], here = s.g[c0]; let wait = false
      if (!K.solo && '1234'.includes(q) && !'1234'.includes(here)) wait = !K.open(n) || (s.gt < 1.7 && !(s.gate[0] && s.gate[1])) || (s.gate[0] && s.gate[1] && !this.stay(K, n))
      if ('=!'.includes(q) && !'=!'.includes(here) && this.lv > 0.4) wait = K.lanes.some((l, j) => s.warn[j] > 0) || s.sc.some((b) => (b.dx ? (b.dx > 0 ? b.x < p.x + 1 : b.x > p.x - 1) : b.dy > 0 ? b.y < p.y + 1 : b.y > p.y - 1))
      if (wait) return; const dx = (n % s.w) - p.x, dy = Math.floor(n / s.w) - p.y, l = Math.hypot(dx, dy) || 1, v = 0.72 + this.lv * 0.28; inp.mx = (dx / l) * v; inp.my = (dy / l) * v; if (this.lv > 0.8 && this.path.length > 4 && s.slick <= 0 && !/[1-4]/.test(s.g) && this.r() < dt * 1.5) K.dash(p); return
    }
    const dx = (g.c % s.w) - p.x, dy = Math.floor(g.c / s.w) - p.y, l = Math.hypot(dx, dy) || 1; p.a = Math.atan2(dy, dx); if (!K.floor(g.c) && p.t !== g.c) { inp.mx = (dx / l) * 0.3; inp.my = (dy / l) * 0.3; return }
    if (g.a === 'w') { const o = K.on(g.c); inp.w = true; if (g.key === 'fire' ? !s.fire.length : s.g[g.c] === 'W' ? !s.st[g.c] : !o || o.s > 0) this.goal = null; return }
    const o = K.on(g.c), h = K.item(p.h); if (h?.k === PLATE && o && (o.k === POT || o.k === PAN) && !K.done(o)) return
    K.grab(p); this.goal = null; this.lag = 0.08 + (1 - this.lv) * 0.45
  }
  /** Lúc hai nhịp cùng mở: chỉ bước lên nhịp vừa mới mở. */
  private stay(K: Kitchen, c: number) { const ph = K.clock % 15, a = '13'.includes(K.s.g[c]); return a ? ph < 2 : ph > 7 }
}
