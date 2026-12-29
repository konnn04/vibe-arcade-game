import { EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { strike, KAT, TIME } from './taiko'
import { padChart, padOf, screenPad, lengthOf, LEVELS, song, stepOf, TOUR, type Mod, type Note, type Song } from './songs'
/** Cửa sổ chấm: tuyệt, giỏi, được (giây). */
export const WIN = [0.05, 0.095, 0.15], PTS = [100, 70, 35]
export interface Dancer { sc: number; combo: number; best: number; h: number[]; meter: number; fever: number; down: number; out: number; off: number; step: number; hold: number; /** Taiko: đã gõ mấy cái trong nốt dồn đang chạy. */ roll: number }
export interface DanceGame { phase: 'play' | 'end' | 'over'; t: number; len: number; pl: Dancer[]; energy: number; knock: number; note: Text; ev: GameEvent[]; pass: number }
export type DMode = 'score' | 'crew' | 'last' | 'tour'
export function setup(o: Record<string, string>) { const mode = (o.mode ?? 'score') as DMode, n = mode === 'tour' ? TOUR[Number(o.night ?? 1) - 1] ?? TOUR[0] : null; return { mode, night: n, song: song(n?.song ?? o.song), lvl: n ? n.lvl : (LEVELS[o.level] ?? 0), pad: o.pad ?? 'mat', mod: (n ? n.mod : o.mod === 'none' ? '' : o.mod ?? '') as Mod } }
/** Chờ thêm chừng này rồi mới tính hụt, phòng cú chạm đúng giờ mà gói tin tới muộn. */
const LATE = 0.18
const { max, min, round, abs } = Math
export class DanceSim implements GameHost<DanceGame> {
  /** Nhạc chạy theo giờ thật nên máy khựng cũng phải đuổi cho kịp. */
  catchUp = 1.5
  private drum: boolean[]; private twin: { l: number; z: number; t: number; pts: number }[] = []
  state: DanceGame; notes: Note[]; S: Song; cfg: ReturnType<typeof setup>; private ev = new EventLog(); private r: () => number; private bot = new Set<string>(); private done: Uint8Array[]; private held: { n: number; l: number; t: number }[][]; private cnt = new Map<string, number[]>(); private from: number[]; private plan: Float32Array[]; private cut: number[] = []; private mark: number[]; private tail = 0
  private charts: Note[][]
  constructor(private ctx: HostCtx) {
    const P = ctx.players, c = (this.cfg = setup(ctx.options)); this.S = c.song; this.r = rng(ctx.seed); P.forEach((p) => p.bot && this.bot.add(p.id))
    const cache = new Map<string, Note[]>()
    const layout = (pad: ReturnType<typeof padOf>) => {
      if (!cache.has(pad)) cache.set(pad, padChart(c.song, c.lvl, c.mode === 'crew' ? P.length : 0, pad))
      return cache.get(pad)!
    }
    this.notes = layout(screenPad(c.pad, P))
    this.charts = P.map((p) => p.bot ? this.notes : layout(padOf(c.pad, p.control)))
    this.drum = this.charts.map((c) => c === cache.get('taiko'))
    this.from = P.map(() => 0); this.done = this.charts.map((c) => new Uint8Array(c.length)); this.held = P.map(() => []); this.mark = P.map(() => 0)
    const acc = { easy: 0.74, mid: 0.88, hard: 0.96 }[ctx.options.bots] ?? 0.88; this.plan = this.charts.map((q) => Float32Array.from(q, () => (this.r() < acc ? (this.r() + this.r() - 1) * (0.19 - acc * 0.12) : 9)))
    const len = lengthOf(c.song); if (c.mode === 'last') { const a = 16 * 4 * stepOf(c.song), k = P.length - 1; for (let i = 1; i <= k; i++) this.cut.push(a + ((len - a) * i) / k - 0.01) }
    this.state = { phase: 'play', t: -3.2, len, pl: P.map(() => ({ sc: 0, combo: 0, best: 0, h: [0, 0, 0, 0], meter: 0, fever: 0, down: 0, out: 0, off: 0, step: 0, hold: 0, roll: 0 })), energy: 60, knock: this.cut[0] ?? 0, note: c.night ? c.night.name : c.song.name, ev: this.ev.list, pass: 0 }
  }
  private mine(i: number, n: Note) { return n.w < 0 || n.w === i }
  acc(i: number) { const h = this.state.pl[i].h, n = h[0] + h[1] + h[2] + h[3]; return n ? ((h[0] + h[1] * 0.8 + h[2] * 0.45) / n) * 100 : 0 }
  hud(id: string) { const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id), p = s.pl[i], k = Math.floor(s.t * 4); if (k !== this.beat) { this.beat = k; this.sync = round(s.t * 1000) / 1000 } return { t: this.sync, i, n: this.ctx.players.length, sc: p.sc, combo: p.combo, h: p.h, f: p.fever > 0, m: round(p.meter / 5) * 5, out: p.out, phase: s.phase, pass: s.pass, rank: 1 + s.pl.filter((q) => q.sc > p.sc).length, acc: round(this.acc(i)), off: round(p.off * 1000) / 1000, rl: p.roll, e: this.cfg.mode === 'crew' ? round(s.energy) : -1 } }
  private beat = -99; private sync = -3.2
  snapshot(): DanceGame { const s = this.state, q = (v: number) => round(v * 1000) / 1000; return { ...s, t: q(s.t), pl: s.pl.map((p) => ({ ...p, h: [...p.h], meter: round(p.meter), fever: q(p.fever), off: 0 })), ev: [...s.ev] } }
  setOnline(id: string, on: boolean) { if (on) this.bot.delete(id); else this.bot.add(id); this.cnt.delete(id) }
  input(id: string, d: any) {
    const i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0 || !Array.isArray(d?.c) || this.bot.has(id)) return; const old = this.cnt.get(id), c = d.c.slice(0, 9).map(Number), m = Number(d.m) || 0, p = this.state.pl[i]; this.cnt.set(id, c); const was = p.down; p.down = m
    // Điện thoại gửi kèm giờ bài lúc chạm. Chấm theo giờ đó thì sóng chập chờn không làm lệch điểm.
    const now = this.state.t, at = Number.isFinite(d.t) && Math.abs(d.t - now) < LATE + 0.15 ? max(now - LATE, min(now + 0.06, d.t)) : now
    if (!old) return; c.forEach((v: number, l: number) => { if (v > (old[l] ?? 0)) this.press(i, l, at) }); for (let l = 0; l < 9; l++) if (was & (1 << l) && !(m & (1 << l))) this.lift(i, l, at)
  }
  press(i: number, l: number, at = this.state.t) {
    if (this.drum[i]) return this.beatDrum(i, l, at)
    const s = this.state, p = s.pl[i]; if (s.phase !== 'play' || p.out) return; p.step++; const now = at - p.off, C = this.charts[i]; let b = -1, bd = WIN[2]
    for (let k = this.from[i]; k < C.length; k++) { const n = C[k]; if (n.t > now + WIN[2]) break; if (n.l !== l || this.done[i][k] || !this.mine(i, n)) continue; const d = abs(n.t - now); if (d <= bd) { b = k; bd = d; break } }
    if (b < 0) { if (this.cfg.lvl > 0 && s.t > 0) { p.meter = max(0, p.meter - 3); if (this.cfg.lvl > 1) p.combo = Math.floor(p.combo * 0.7) } return }
    const d = now - C[b].t; p.off = max(-0.12, min(0.12, p.off + d * 0.07)); this.hit(i, b, bd <= WIN[0] ? 0 : bd <= WIN[1] ? 1 : 2)
  }
  /** Taiko: đỏ hoặc xanh ở bên nào cũng được, nốt lớn gõ cả hai bên thì gấp đôi. */
  private beatDrum(i: number, z: number, at: number) {
    const s = this.state, p = s.pl[i]; if (s.phase !== 'play' || p.out || z > 3) return
    p.step++; const now = at - p.off, l = KAT(z), w = this.twin[i], C = this.charts[i]
    if (w && w.l === l && w.z !== z && abs(at - w.t) < 0.07) { p.sc += w.pts; this.ev.push('twin', { a: i }); delete this.twin[i]; return }
    const q = strike(C, this.done[i], this.from[i], now, l, this.cfg.lvl, (n) => this.mine(i, n)); if (!q) return
    const n = C[q.k]
    if (q.j === 3) return this.miss(i, q.k)
    if (q.j > 3) return this.rollHit(i, q.k, l)
    p.off = max(-0.12, min(0.12, p.off + (now - n.t) * 0.07)); const was = p.sc; this.hit(i, q.k, q.j)
    if (n.big) this.twin[i] = { l, z, t: at, pts: p.sc - was }
  }
  private rollHit(i: number, k: number, l: number) {
    const s = this.state, p = s.pl[i], n = this.charts[i][k]
    if (n.roll === 2) { if (p.roll && this.side[i] === l) return; this.side[i] = l }
    p.roll++; p.sc += round(12 * (p.fever > 0 ? 2 : 1)); this.ev.push('roll', { a: i, b: p.roll, x: l })
    if (n.roll === 2 && p.roll >= n.need!) { this.done[i][k] = 1; p.roll = 0; p.sc += 150; p.meter = p.fever > 0 ? p.meter : min(100, p.meter + 6); this.ev.push('tail', { a: i }) }
  }
  private side: number[] = []
  private hit(i: number, k: number, j: number) {
    const s = this.state, p = s.pl[i], n = this.charts[i][k]; this.done[i][k] = 1; p.h[j]++; p.combo++; p.best = max(p.best, p.combo); p.sc += round(PTS[j] * (1 + min(p.combo, 50) / 50) * (p.fever > 0 ? 2 : 1)); p.meter += p.fever > 0 ? 0 : [3.4, 2, 0.6][j]; this.ev.push('hit', { a: i, b: j, x: n.l }); s.energy = min(100, s.energy + [1.1, 0.6, 0][j])
    if (n.d) { this.held[i].push({ n: k, l: n.l, t: n.t + n.d }); p.hold |= 1 << n.l } if (p.meter >= 100 && !p.fever) { p.meter = 100; p.fever = 32 * stepOf(this.S); this.ev.push('fever', { a: i }); this.ctx.vibrate(this.ctx.players[i].id, [40, 30, 40]) }
  }
  private lift(i: number, l: number, at: number) { const s = this.state, q = this.held[i], k = q.findIndex((h) => h.l === l); if (k < 0) return; const h = q[k], left = h.t - (at - s.pl[i].off); q.splice(k, 1); s.pl[i].hold &= ~(1 << l); if (left > 0.16) { this.ev.push('drop', { a: i, x: l }); s.pl[i].combo = 0 } else this.tailOk(i) }
  private tailOk(i: number) { const p = this.state.pl[i]; p.sc += round(60 * (p.fever > 0 ? 2 : 1)); p.meter = min(100, p.meter + 2); this.ev.push('tail', { a: i }) }
  private miss(i: number, k: number) { const s = this.state, p = s.pl[i]; this.done[i][k] = 1; p.h[3]++; p.combo = 0; p.meter = max(0, p.meter - 4); s.energy = max(0, s.energy - 4 / (this.charts[i][k].w < 0 ? this.ctx.players.length : 1)); this.ev.push('miss', { a: i, x: this.charts[i][k].l }) }
  step(dt: number) {
    const s = this.state, P = this.ctx.players; if (s.phase === 'over') return; if (s.phase === 'end') { this.tail -= dt; s.t += dt; if (this.tail <= 0) this.over(); return }
    s.t += dt
    s.pl.forEach((p, i) => {
      if (p.out) return; const auto = this.bot.has(P[i].id), now = s.t - p.off, C = this.charts[i], wait = auto ? 0 : LATE; if (p.fever > 0) { p.fever -= dt; p.meter = max(0, (p.fever / (32 * stepOf(this.S))) * 100); if (p.fever <= 0) { p.fever = 0; p.meter = 0 } }
      if (auto) { p.off = 0; for (let k = this.from[i]; k < C.length && C[k].t < s.t + 0.2; k++) { const n = C[k], e = this.plan[i][k]; if (n.roll) { if (!this.done[i][k] && this.mine(i, n) && s.t > n.t && s.t < n.t + n.d && Math.floor(s.t * 8) !== Math.floor((s.t - dt) * 8)) { p.down |= 1 << (p.step++ & 3); this.rollHit(i, k, p.roll & 1) } continue } if (this.done[i][k] || !this.mine(i, n) || e > 1 || s.t < n.t + e) continue; p.step++; p.down |= 1 << (this.drum[i] ? n.l + (n.big ? 2 : (p.step & 1) * 2) : n.l); if (n.big && this.drum[i]) p.down |= 1 << n.l; const d = abs(e); this.hit(i, k, d <= WIN[0] ? 0 : d <= WIN[1] ? 1 : 2) } if (Math.floor(s.t * 8) !== Math.floor((s.t - dt) * 8)) p.down = p.hold }
      this.held[i] = this.held[i].filter((h) => { if (now < h.t) return true; p.hold &= ~(1 << h.l); this.tailOk(i); return false })
      // Bước lướt: chân đang đặt sẵn ở làn đó cũng tính
      for (let k = this.from[i]; k < C.length; k++) { const n = C[k]; if (n.t > now) break; if (n.roll) { if (!this.done[i][k] && now - n.t > n.d + wait) { this.done[i][k] = 1; p.roll = 0 } } else if (!this.done[i][k] && this.mine(i, n)) { if (n.s >= 0 && p.down & (1 << n.l) && now - n.t < 0.05 && !auto) this.hit(i, k, 1); else if (now - n.t > (this.drum[i] ? TIME[this.cfg.lvl][1] : WIN[2]) + wait) this.miss(i, k) } if (k === this.from[i] && (this.done[i][k] || !this.mine(i, n))) this.from[i]++ }
    })
    if (this.cfg.mode === 'crew' && s.energy <= 0) { s.pass = -1; return this.finish(msg('Hết năng lượng rồi!')) }
    if (this.cut.length && s.t >= this.cut[0]) { this.cut.shift(); s.knock = this.cut[0] ?? 0; const L = s.pl.map((_, i) => i).filter((i) => !s.pl[i].out); if (L.length > 1) { const lo = L.sort((a, b) => s.pl[a].sc - this.mark[a] - (s.pl[b].sc - this.mark[b]) || s.pl[a].sc - s.pl[b].sc)[0]; s.pl[lo].out = L.length; s.note = msg('{0} rời sàn!', P[lo].name); this.ev.push('out', { a: lo }); this.ctx.vibrate(P[lo].id, 400) } s.pl.forEach((p, i) => (this.mark[i] = p.sc)); if (s.pl.filter((p) => !p.out).length < 2) return this.finish('') }
    if (s.t >= s.len + 0.6) this.finish('')
  }
  private humans() { const h = this.ctx.players.map((_, i) => i).filter((i) => !this.ctx.players[i].bot); return h.length ? h : this.ctx.players.map((_, i) => i) }
  private finish(n: Text) { const s = this.state, c = this.cfg, H = this.humans(), A = H.reduce((a, i) => a + this.acc(i), 0) / H.length; s.phase = 'end'; this.tail = 2.6; if (c.night) { const g = c.night, ok = g.k === 'acc' ? A >= g.v : g.k === 'combo' ? max(...H.map((i) => s.pl[i].best)) >= g.v : H.reduce((a, i) => a + s.pl[i].h[3], 0) / H.length <= g.v; s.pass = ok ? (A >= 94 ? 3 : A >= 84 ? 2 : 1) : -1 } else if (c.mode === 'crew' && !s.pass) s.pass = A >= 90 ? 3 : A >= 75 ? 2 : 1; if (n) s.note = n; this.ev.push(s.pass < 0 ? 'fail' : 'win', {}) }
  private over() {
    const s = this.state, c = this.cfg, P = this.ctx.players, o = P.map((_, i) => i).sort((a, b) => (s.pl[a].out || 0) - (s.pl[b].out || 0) || s.pl[b].sc - s.pl[a].sc), team = c.mode === 'crew' || c.mode === 'tour', H = this.humans(), A = round(H.reduce((a, i) => a + this.acc(i), 0) / H.length); s.phase = 'over'
    const real = P.some((p) => !p.bot), N = Number(this.ctx.options.night ?? 1); if (real && s.pass > 0 && c.night) { this.ctx.setSave('n' + N, s.pass, 'max') } if (real && !c.night && s.pass >= 0) this.ctx.setSave('a_' + c.song.id + '_' + c.lvl, A, 'max')
    this.ctx.end({ title: c.night ? (s.pass > 0 ? msg('Diễn thành công! {0}', '★'.repeat(s.pass)) : msg('Khán giả chưa ưng, diễn lại nhé')) : c.mode === 'crew' ? (s.pass > 0 ? msg('Cả nhóm nhảy xong! {0}', '★'.repeat(s.pass)) : msg('Hết năng lượng rồi!')) : msg('{0} nhảy đẹp nhất!', P[o[0]].name), rows: o.map((i, k) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: team ? 1 : k + 1, detail: msg('{0} điểm, chuẩn {1}%, chuỗi {2}', s.pl[i].sc, round(this.acc(i)), s.pl[i].best) })), ...(c.night && s.pass > 0 && N < TOUR.length ? { next: { ...this.ctx.options, night: String(N + 1) }, nextText: msg('Đêm {0}: {1}', N + 1, msg(TOUR[N].name)) } : {}) })
  }
}
