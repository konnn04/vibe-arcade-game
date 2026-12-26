import { clamp, EventLog, isUs, ladderEnd, ladderRules, msg, onLadder, placeOf, rng, tableNo, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { BRAINS, chain, lineAt, quick, think, threat, wins, FOUR } from './engine'
import { QUIZ, unpack } from './quiz'
import { DUEL, ink, TABLES } from './rules'

export interface CaroGame {
  mode: 'duel' | 'free' | 'flash' | 'ladder' | 'quiz'; n: number; b: number[]; phase: 'ready' | 'play' | 'point' | 'over'; t: number
  /** Phe của từng người; phe k vẽ nét thứ k. */ side: number[]; ink: string[]; cur: number; who: number; last: number; line: number[] | null; score: number[]; need: number; len: number; /** Giây còn lại của lượt, hoặc của cả trận chớp; -1 là không tính. */ left: number
  ply: number; round: number; note: Text; hint: number; undo: number; hints: number; win: number; quiz: number; moves: number; tries: number; think: boolean; /** Caro chớp: giờ chờ, nét sắp phai của từng người, ô ngôi sao. */ cd: number[]; old: number[]; star: number; ev: GameEvent[]
}
const KEEP = 13, WAIT = 0.95
export class CaroSim implements GameHost<CaroGame> {
  state: CaroGame
  private r: Rng; private ev = new EventLog(); private off = new Set<string>(); private seen: number[]; private o: Record<string, string>; private lv: number; private job: Generator<void, number> | null = null; private aid: Generator<void, number[] | null> | null = null; private wait = 0; private turns: number[]; private hist: number[] = []; private done = false; private mine: number[][]; private bots: number[]; private starT = 6; private fail = false; private cap: boolean; private lines: number[]
  constructor(private ctx: HostCtx) {
    const o = (this.o = ladderRules(ctx.options, TABLES)), P = ctx.players, lad = onLadder(o), mode = (['free', 'flash', 'quiz'].includes(o.mode) ? o.mode : lad ? 'ladder' : 'duel') as CaroGame['mode'], own = mode === 'free' || mode === 'flash', K = own ? P.length : 2; this.r = rng(ctx.seed); this.seen = P.map(() => 0); for (const p of P) if (!p.online) this.off.add(p.id)
    this.lv = lad ? tableNo(o) - 1 : ({ easy: 1, mid: 4, hard: 8 }[o.level ?? 'mid'] ?? 4); this.cap = o.cap === '1' && !own; this.turns = Array(K).fill(0); this.mine = P.map(() => []); this.bots = P.map(() => 0.8 + this.r()); this.lines = P.map(() => 0); const q = clamp(Number(o.quiz) || 1, 1, QUIZ.length)
    this.state = { mode, n: mode === 'quiz' ? 15 : mode === 'flash' ? (P.length > 5 ? 13 : 11) : [13, 15, 19].includes(Number(o.size)) ? Number(o.size) : 15, b: [], phase: 'ready', t: 0, side: P.map((_, i) => (own ? i : mode === 'duel' ? i % 2 : isUs(ctx, i) ? 0 : 1)), ink: own ? P.map((p) => ink(p.color)) : DUEL, cur: 0, who: 0, last: -1, line: null, score: Array(K).fill(0), need: mode === 'duel' || mode === 'free' ? clamp(Number(o.games) || 2, 1, 3) : 1, len: mode === 'flash' || (mode === 'free' && K > 3) ? 4 : 5, left: mode === 'flash' ? Number(o.time) || 90 : -1, ply: 0, round: 0, note: mode === 'quiz' ? msg('Thế đố số {0}', q) : lad ? placeOf(o) : '', hint: -1, undo: mode === 'duel' ? 3 : 0, hints: mode === 'duel' ? 3 : mode === 'quiz' ? 1 : 0, win: -1, quiz: q, moves: 0, tries: 0, think: false, cd: P.map(() => 0), old: P.map(() => -1), star: -1, ev: this.ev.list }; this.setup()
  }
  private setup() {
    const s = this.state; s.b = s.mode === 'quiz' ? unpack(QUIZ[s.quiz - 1][1]) : Array(s.n * s.n).fill(0); s.moves = s.mode === 'quiz' ? QUIZ[s.quiz - 1][0] : 0; s.line = null; s.last = -1; s.hint = -1; this.hist = []; this.fail = false; s.ply++; this.turns.fill(s.round >> 1); s.cur = s.mode === 'quiz' ? 0 : s.round % s.score.length; this.turn()
  }
  private bot(i: number) { const p = this.ctx.players[i]; return p.bot || this.off.has(p.id) }
  private team(d: number) { return this.state.side.flatMap((q, i) => (q === d ? [i] : [])) }
  private solo(d: number) { return this.state.score.every((_, k) => k === d || this.team(k).every((i) => this.bot(i))) }
  private turn() { const s = this.state, T = this.team(s.cur); s.who = T[this.turns[s.cur] % T.length]; this.job = null; this.aid = null; this.wait = 0; s.think = false; if (s.mode !== 'flash' && s.mode !== 'quiz') { const c = Number(this.o.clock ?? 30); s.left = c > 0 && s.mode !== 'ladder' ? c : this.o.clock === '10' ? 10 : -1 } }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); this.job = null; this.wait = 0 }
  snapshot() { return this.state }
  hud(id: string) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0) return null; const d = s.side[i], fl = s.mode === 'flash'
    return { n: s.n, b: s.b, d, ink: s.ink, mode: s.mode, mine: s.phase === 'play' && (fl ? s.cd[i] <= 0 : s.who === i), who: this.ctx.players[s.who].name, foe: s.side[s.who] !== d, last: s.last, line: s.line, phase: s.phase, r: s.ply, left: s.left < 0 ? -1 : Math.ceil(s.left), undo: this.solo(d) ? s.undo : 0, hints: s.hints, hint: s.who === i ? s.hint : -1, moves: s.moves, score: s.score, need: s.need, len: s.len, old: fl ? s.old[i] : -1, star: s.star, win: s.win }
  }
  input(id: string, q: any) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0 || !q || !Number.isInteger(q.n) || q.n === this.seen[i]) return; this.seen[i] = q.n; if (s.phase !== 'play') return
    if (s.mode === 'flash') { if (q.a === 'put') this.dab(i, q.v); return }
    const d = s.side[i]; if (q.a === 'give' && (s.mode === 'duel' || s.mode === 'ladder')) { this.point(1 - d, msg('{0} xin thua', this.ctx.players[i].name)); return }
    if (s.who !== i || q.r !== s.ply) return
    if (q.a === 'undo' && s.undo > 0 && this.solo(d) && this.hist.length > 1) { s.undo--; for (let k = 0; k < 2; k++) { s.b[this.hist.pop()!] = 0; this.turns = this.turns.map((t, j) => (k ? t : Math.max(0, t - (j < 2 ? 1 : 0)))) } s.last = this.hist.at(-1) ?? -1; s.hint = -1; s.ply++; this.ev.push('undo'); this.turn(); return }
    if (q.a === 'hint' && s.hints > 0 && s.hint < 0 && !this.job) { s.hints--; if (s.mode === 'quiz') this.aid = chain([...s.b], s.n, 1, 2, s.moves, false); else this.job = think(s.b, s.n, d + 1, [2 - d], this.cap, BRAINS[8], this.r) }
    if (q.a === 'put' && Number.isInteger(q.v) && s.b[q.v] === 0) this.put(q.v)
  }
  private foes(d: number) { const K = this.state.score.length; return Array.from({ length: K - 1 }, (_, k) => ((d + 1 + k) % K) + 1) }
  private put(c: number) {
    const s = this.state, d = s.cur; s.b[c] = d + 1; s.last = c; s.hint = -1; s.note = ''; this.hist.push(c); this.turns[d]++; this.ev.push('put', { a: c, b: d }); const L = lineAt(s.b, s.n, c, s.len, this.cap); s.ply++
    if (L) { s.line = L; if (s.mode === 'quiz') { if (d === 0) this.point(0, 'Giải đúng rồi!'); else this.again('Thầy gỡ được rồi, bày lại') } else this.point(d, ''); return }
    if (s.mode === 'quiz') { if (!d) { s.moves--; if (!wins(s.b, s.n, 1, false).length || s.moves <= 0) return this.again('Phải tạo bốn liên tục, bày lại') } }
    else if (s.len === 5) for (let k = 0; k < 4; k++) if (threat(s.b, s.n, c, d + 1, k, this.cap) >= FOUR) { this.ev.push('four', { a: c, b: d }); break }
    if (s.b.every(Boolean)) return this.point(-1, 'Kín giấy, hoà ván này')
    s.cur = (d + 1) % s.score.length; this.turn()
  }
  private again(n: Text) { const s = this.state; this.fail = true; s.phase = 'point'; s.t = 0; s.note = n; s.tries++; this.ev.push('fail') }
  private point(d: number, n: Text) { const s = this.state; s.phase = 'point'; s.t = 0; s.win = d; s.note = n; s.think = false; if (d >= 0) s.score[d]++; this.ev.push('five', { a: d, b: s.line ?? [] }) }

  /** Caro chớp: đánh được khi hết giờ chờ; quá số nét thì nét cũ nhất phai mất. */
  private dab(i: number, c: number) {
    const s = this.state; if (s.cd[i] > 0 || !Number.isInteger(c) || s.b[c] !== 0) return; s.b[c] = i + 1; s.cd[i] = WAIT; this.ev.push('put', { a: c, b: i }); const M = this.mine[i]; M.push(c); s.ply++
    if (c === s.star) { s.star = -1; this.starT = 7; const x = c % s.n, y = Math.floor(c / s.n); let k = 0; for (let j = Math.max(0, y - 2); j <= Math.min(s.n - 1, y + 2); j++) for (let e = Math.max(0, x - 2); e <= Math.min(s.n - 1, x + 2); e++) { const q = j * s.n + e; if (s.b[q] && s.b[q] !== i + 1) { this.wipe(q); k++ } } this.ev.push('rub', { a: c, b: k }) }
    const L = lineAt(s.b, s.n, c, 4); if (L) { const g = (L.length - 3) * (s.left < 20 ? 2 : 1); s.score[i] += g; this.lines[i]++; for (const q of L) this.wipe(q); this.ev.push('line', { a: i, b: [g, ...L] }) } else if (M.length > KEEP) this.wipe(M[0]); s.old[i] = M.length >= KEEP ? M[0] : -1
  }
  private wipe(c: number) { const s = this.state, i = s.b[c] - 1; if (i < 0) return; s.b[c] = 0; const M = this.mine[i], k = M.indexOf(c); if (k >= 0) M.splice(k, 1); s.old[i] = M.length >= KEEP ? M[0] : -1 }

  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'ready') { if (s.t > 2) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('start') } return }
    if (s.phase === 'point') {
      if (s.t < 2.8) return; if (this.fail) { this.setup(); s.phase = 'play'; s.t = 0; s.note = ''; return }
      if (s.mode === 'quiz' || (s.win >= 0 && s.score[s.win] >= s.need)) { s.phase = 'over'; s.t = 0; this.ev.push('over', { a: s.win }); return }
      s.round++; s.win = -1; this.setup(); s.phase = 'play'; s.t = 0; s.note = msg('Ván {0}', s.round + 1); this.ev.push('start'); return
    }
    if (s.phase === 'over') { if (s.t > 2.6) this.finish(); return }
    if (s.mode === 'flash') return this.flash(dt)
    if (s.note && s.t > 2) s.note = ''
    if (this.aid) { const q = this.aid.next(); if (q.done) { s.hint = q.value?.[0] ?? -1; this.aid = null } }
    const auto = this.bot(s.who); if (!auto && this.job) { for (let k = 0; k < 2 && this.job; k++) { const q = this.job.next(); if (q.done) { s.hint = q.value; this.job = null } } }
    if (s.left >= 0) { s.left = Math.max(0, s.left - dt); if (!s.left && !auto) { const C = this.pick(BRAINS[0]); let q = C.next(); while (!q.done) q = C.next(); this.put(q.value); if (s.phase === 'play') { s.note = 'Hết giờ, máy đánh hộ'; s.t = 0 } return } }
    if (!auto) return; this.wait += dt; s.think = true
    if (s.mode === 'quiz') { if (this.wait < 0.7) return; const w = wins(s.b, s.n, 2, false), b = wins(s.b, s.n, 1, false); if (s.cur) return this.put(w[0] ?? b[0]); const g = chain([...s.b], s.n, 1, 2, s.moves, false); let q = g.next(); while (!q.done) q = g.next(); return this.put(q.value?.[0] ?? b[0] ?? s.b.indexOf(0)) }
    this.job ??= this.pick(BRAINS[this.lv]); for (let k = 0; k < 2; k++) { const q = this.held ?? this.job.next(); if (q.done) { this.held = q; if (this.wait > 0.75 + (this.hist.length < 2 ? 0.4 : 0)) { this.held = null; this.job = null; this.put(q.value) } return } }
  }
  private held: IteratorResult<void, number> | null = null
  private pick(B: (typeof BRAINS)[0]): Generator<void, number> { const s = this.state, d = s.cur, r = this.r, n = s.n, b = s.b, lv = this.lv; this.held = null; if (s.len === 4) return (function* () { return quick(b, n, d + 1, r, 0.35 + lv * 0.08) })(); return think(b, n, d + 1, this.foes(d), this.cap, B, r) }
  private flash(dt: number) {
    const s = this.state, P = this.ctx.players; const was = s.left; s.left = Math.max(0, s.left - dt); if (was > 20 && s.left <= 20) this.ev.push('hurry'); if (!s.left) { const m = Math.max(...s.score); s.win = s.score.indexOf(m); s.phase = 'over'; s.t = 0; s.note = 'Hết giờ!'; this.ev.push('over', { a: s.win }); return }
    if (s.star < 0 && (this.starT -= dt) <= 0) { const E = s.b.flatMap((v, c) => (v ? [] : [c])); if (E.length) { s.star = E[Math.floor(this.r() * E.length)]; this.ev.push('star', { a: s.star }) } }
    for (let i = 0; i < P.length; i++) { s.cd[i] = Math.max(0, s.cd[i] - dt); if (!this.bot(i) || (this.bots[i] -= dt) > 0) continue; const k = this.lv / 9; this.bots[i] = 1.05 + (1 - k) * 1.3 + this.r() * 0.7; const near = s.star >= 0 && this.r() < 0.12 + k * 0.3; this.dab(i, near ? s.star : quick(s.b, s.n, i + 1, this.r, 0.2 + k * 0.8, this.r() < 1.6 / P.length ? 1 : 0.1)) }
  }
  stars() { const s = this.state; return Math.max(1, 3 - Math.min(2, s.tries + (s.hints ? 0 : 1))) }
  private finish() {
    this.done = true; const s = this.state, P = this.ctx.players, top = [...s.score].sort((a, b) => b - a), fl = s.mode === 'flash'
    const rows = P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: 1 + top.findIndex((v) => v === s.score[s.side[i]]), detail: fl ? msg('{0} điểm, {1} hàng', s.score[i], this.lines[i]) : msg('Thắng {0} ván', s.score[s.side[i]]) })).sort((a, b) => a.rank - b.rank)
    if (s.mode === 'quiz') { const k = this.stars(); this.ctx.setSave('q' + s.quiz, k, 'max'); this.ctx.setSave('q', s.quiz, 'max'); return this.ctx.end({ title: msg('Giải xong thế {0}: {1}', s.quiz, '★'.repeat(k) + '☆'.repeat(3 - k)), rows: rows.filter((r) => r.rank === 1), ...(s.quiz < QUIZ.length && { next: { quiz: String(s.quiz + 1) }, nextText: 'Thế kế tiếp' }) }) }
    if (s.mode === 'ladder') return ladderEnd(this.ctx, TABLES, s.win === 0, rows)
    if (fl) { const best = Math.max(0, ...P.map((p, i) => (p.bot ? 0 : s.score[i]))); if (best) this.ctx.setSave('fl', best, 'max') }
    const T = this.team(s.win); this.ctx.end({ title: s.mode === 'duel' ? msg(s.win ? 'Phe O thắng {0} - {1}' : 'Phe X thắng {0} - {1}', top[0], top[1]) : msg('{0} thắng!', P[T[0]].name), rows })
  }
}
