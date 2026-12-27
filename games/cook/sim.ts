import { clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { Bot, study } from './bot'
import { isFood, Kitchen, type Kit } from './kitchen'
import { DUELS, EXT, FOODS, LEVELS, starsOf } from './maps'

export interface CookGame { mode: 'coop' | 'duel' | 'endless'; lv: number; phase: 'ready' | 'play' | 'over'; t: number; left: number; ks: Kit[]; stars: number; note: Text; ev: GameEvent[] }
interface In { mx: number; my: number; w: boolean; g: number; k: number; d: number; sg: number; sk: number; sd: number }
export const STRIKES = 5
export class CookSim implements GameHost<CookGame> {
  state: CookGame; K: Kitchen[] = []; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private bots: Bot[][] = []; private seat = new Map<string, [number, number]>(); private n: number; private ended = false; private hurry = false
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, mode = (['coop', 'duel', 'endless'].includes(o.mode) ? o.mode : 'coop') as CookGame['mode'], lv = mode === 'duel' ? clamp(Number(o.map) || 0, 0, DUELS.length - 1) : clamp((Number(o.stage) || 1) - 1, 0, LEVELS.length - 1), L = mode === 'duel' ? DUELS[lv] : LEVELS[lv], sk = { easy: 0.2, mid: 0.6, hard: 0.95 }[o.level ?? 'mid'] ?? 0.6
    this.n = P.length; for (const p of P) { this.inp.set(p.id, { mx: 0, my: 0, w: false, g: 0, k: 0, d: 0, sg: 0, sk: 0, sd: 0 }); if (!p.online) this.off.add(p.id) }
    const T = mode === 'duel' ? [P.filter((_, i) => i % 2 === 0), P.filter((_, i) => i % 2)] : [P], r = rng(ctx.seed + 9)
    // Thi bếp lẻ người: đội ít người được khách gọi thưa như đội kia nhờ cùng một hạt giống
    T.forEach((q, i) => { this.K.push(new Kitchen(L, q.map((p) => p.id), ctx.seed, (k, x, y, a) => this.ev.push(k, { x, y, a: a ?? 0, b: i }), mode === 'endless')); this.bots.push(q.map(() => new Bot(sk, r))); q.forEach((p, j) => this.seat.set(p.id, [i, j])) })
    this.state = { mode, lv, phase: 'ready', t: 0, left: mode === 'endless' ? 0 : L.time, ks: this.K.map((k) => k.s), stars: 0, note: L.name, ev: this.ev.list }
  }
  private bot(id: string) { return this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) { q.mx = q.my = 0; q.w = false } }
  input(id: string, d: any) { const q = this.inp.get(id); if (!q || !d) return; const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); q.w = d.w === true || d.w === 1; for (const [a, s] of [['g', 'sg'], ['k', 'sk'], ['d', 'sd']] as const) if (Number.isInteger(d[a])) { if (d[a] < q[s]) q[s] = 0; q[a] = Math.min(d[a], q[s] + 2) } }
  snapshot() { return this.state }
  hud(id: string) {
    const s = this.state, at = this.seat.get(id); if (!at) return null; const [ki, i] = at, K = this.K[ki], k = K.s, p = k.p[i]; if (!p) return null; const h = K.item(p.h), t = p.t >= 0 ? K.on(p.t) : undefined, g = k.g[p.t] ?? ''
    const gv = h ? (g === 'V' ? 'Giao' : g === 'T' ? 'Bỏ' : t ? (!isFood(t.k) || !isFood(h.k) ? 'Thêm vào' : 'Đặt') : 'Đặt') : 'Lấy', wv = h ? (h.k === EXT ? 'Dập lửa' : isFood(h.k) ? 'Ném' : 'Làm') : g === 'W' ? 'Rửa' : g === 'B' && t && t.k < 20 && FOODS[t.k].chop && !t.s ? 'Thái' : 'Làm'
    return { gv, wv, h: h ? { k: h.k, s: h.s, c: h.c, b: h.b } : null, ord: k.ord.map((o) => [o.d, Math.ceil((o.t / o.m) * 10)]), score: k.score, foe: s.mode === 'duel' ? this.K[1 - ki].s.score : -1, left: Math.ceil(s.left), miss: s.mode === 'endless' ? STRIKES - k.miss : -1, team: s.mode === 'duel' ? ki : -1, st: p.out > 0 ? 2 : p.st > 0 ? 1 : 0, phase: s.phase }
  }
  step(dt: number) {
    const s = this.state; s.t += dt
    if (s.phase === 'ready') { if (s.t > 4) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('start') } return }
    if (s.phase === 'over') { if (s.t > 3.2 && !this.ended) { this.ended = true; this.finish() } return }
    this.K.forEach((K, ki) => {
      const A = study(K), B = this.bots[ki]
      const I = K.s.p.map((p, i) => { const q = this.inp.get(p.id)!; if (this.bot(p.id)) { const o = { mx: 0, my: 0, w: false }; B[i].step(K, i, A, B.filter((b, j) => j !== i && b.goal && this.bot(K.s.p[j].id)).map((b) => b.goal!), o, dt); return o } B[i].goal = null; if (q.g > q.sg) { q.sg++; K.grab(p) } if (q.k > q.sk) { q.sk++; K.act(p) } if (q.d > q.sd) { q.sd++; K.dash(p) } return q })
      K.step(dt, I)
    })
    if (s.mode === 'endless') { s.left += dt; if (this.K[0].s.miss >= STRIKES) this.over() } else { s.left = Math.max(0, s.left - dt); if (s.left <= 30 && !this.hurry) { this.hurry = true; this.ev.push('hurry') } if (s.left <= 0) this.over() }
  }
  private over() {
    const s = this.state, k = s.ks[0]; s.phase = 'over'; s.t = 0
    if (s.mode === 'coop') { s.stars = starsOf(s.lv, this.n, k.score); s.note = s.stars ? 'Hết giờ, dọn bếp!' : 'Khách về hết rồi'; if (s.stars) this.ctx.setSave('s' + (s.lv + 1), s.stars, 'max') } else if (s.mode === 'endless') { s.note = msg('Phục vụ {0} món', k.done); this.ctx.setSave('e' + (s.lv + 1), k.score, 'max') } else s.note = s.ks[0].score === s.ks[1].score ? 'Hoà nhau!' : s.ks[1].score > s.ks[0].score ? 'Bếp Xanh thắng!' : 'Bếp Đỏ thắng!'
    this.ev.push('over', { a: s.stars })
  }
  private finish() {
    const s = this.state, P = this.ctx.players, k = s.ks[0], duel = s.mode === 'duel', win = duel ? Math.sign(s.ks[1].score - s.ks[0].score) : 0, o = this.ctx.options, ok = s.stars > 0
    this.ctx.end({ title: s.mode === 'coop' ? (ok ? msg('{0} sao, {1} điểm', s.stars, k.score) : 'Chưa đủ một sao') : s.note,
      rows: P.map((p) => { const [ki] = this.seat.get(p.id)!, q = s.ks[ki]; return { id: p.id, name: p.name, color: p.color, rank: duel && win && (win > 0 ? ki === 0 : ki === 1) ? 2 : 1, detail: msg('{0} điểm, {1} món', q.score, q.done) } }).sort((a, b) => a.rank - b.rank),
      ...(s.mode === 'coop' ? (ok ? (s.lv + 1 < LEVELS.length ? { next: { ...o, stage: String(s.lv + 2) }, nextText: 'Màn kế tiếp' } : {}) : { next: { ...o, stage: String(s.lv + 1) }, nextText: 'Nấu lại màn này' }) : {}) })
  }
}
