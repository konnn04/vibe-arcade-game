import { clamp, EventLog, isUs, ladderEnd, ladderRules, msg, onLadder, placeOf, rng, shuffle, tableNo, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { after, checked, defend, initial, legal, mated, mates, notation, Search } from './engine'
import { QUIZ, unpack } from './quiz'
import { SKILL, TABLES } from './rules'

export interface XqGame {
  mode: 'duel' | 'ladder' | 'quiz'; up: boolean; phase: 'ready' | 'play' | 'move' | 'reset' | 'over'; t: number; b: number[]; red: boolean; /** Người đang tới lượt. */ who: number; /** 0 Đỏ, 1 Đen theo từng người. */ side: number[]
  clock: [number, number]; mv: { f: number; t: number; p: number; q: number; /** Quân thật vừa lật. */ n: number } | null; last: [number, number] | null; check: boolean; /** Quân Đỏ ăn được, quân Đen ăn được. */ cap: [number[], number[]]; log: [string, string, string, string][]; ply: number
  note: Text; undo: number; hints: number; hint: number; ask: number; win: number; quiz: number; left: number; tries: number; think: boolean; ev: GameEvent[]
}
const ANIM = 0.62

export class XqSim implements GameHost<XqGame> {
  state: XqGame
  private r: Rng; private ev = new EventLog(); private off = new Set<string>(); private seen: number[]; private real: number[] = []; private hist: { b: number[]; real: number[]; cap: [number[], number[]]; last: [number, number] | null; red: boolean; quiet: number; key: string }[] = []; private quiet = 0; private srch: Search | null = null; private wait = 0; private done = false; private o: Record<string, string>; private lv: number; private took: [number, number] = [0, 0]; private turns = [0, 0]; private fail = false; private hs: Search | null = null; private L: { ply: number; m: number[] } = { ply: -1, m: [] }
  constructor(private ctx: HostCtx) {
    const o = (this.o = ladderRules(ctx.options, TABLES)), P = ctx.players, quiz = o.mode === 'quiz', lad = onLadder(o); this.r = rng(ctx.seed); this.seen = P.map(() => 0); for (const p of P) if (!p.online) this.off.add(p.id)
    this.lv = lad ? tableNo(o) - 1 : ({ easy: 1, mid: 4, hard: 7 }[o.level ?? 'mid'] ?? 4); const min = Number(o.clock) || 0
    this.state = { mode: quiz ? 'quiz' : lad ? 'ladder' : 'duel', up: !quiz && o.kind === 'up', phase: 'ready', t: 0, b: [], red: true, who: 0, side: P.map((_, i) => (quiz || lad ? (isUs(ctx, i) ? 0 : 1) : i % 2)), clock: quiz || !min ? [-1, -1] : [min * 60, min * 60], mv: null, last: null, check: false, cap: [[], []], log: [], ply: 0, note: quiz ? msg('Thế cờ số {0}', clamp(Number(o.quiz) || 1, 1, QUIZ.length)) : lad ? placeOf(o) : '', undo: lad || quiz ? 0 : 3, hints: quiz ? 1 : lad ? 0 : 3, hint: -1, ask: -1, win: -1, quiz: clamp(Number(o.quiz) || 1, 1, QUIZ.length), left: 0, tries: 0, think: false, ev: this.ev.list }; this.setup()
  }
  private setup() {
    const s = this.state; if (s.mode === 'quiz') { const [n, q] = QUIZ[s.quiz - 1]; s.b = unpack(q); s.left = n } else s.b = initial()
    this.real = s.b.map((c) => c); if (s.up) for (const sg of [1, -1]) { const at = s.b.flatMap((c, i) => (c * sg > 1 ? [i] : [])), ids = shuffle(this.r, at.map((i) => Math.abs(s.b[i]))); at.forEach((i, k) => { this.real[i] = sg * (ids[k] === 2 ? 8 : ids[k] === 3 ? 9 : ids[k]); s.b[i] = sg * (10 + Math.abs(s.b[i])) }) }
    s.red = true; s.last = null; s.cap = [[], []]; s.log = []; s.check = false; s.mv = null; s.hint = -1; this.hist = []; this.quiet = 0; this.turns = [0, 0]; this.fail = false; s.ply++; this.turn()
  }
  private bot(i: number) { const p = this.ctx.players[i]; return p.bot || this.off.has(p.id) }
  private team(d: number) { return this.state.side.flatMap((q, i) => (q === d ? [i] : [])) }
  /** Phe đối diện toàn máy thì mới được đi lại, vì không làm phiền ai. */
  private solo(d: number) { return this.team(1 - d).every((i) => this.bot(i)) }
  private turn() { const s = this.state, d = s.red ? 0 : 1, T = this.team(d); s.who = T[this.turns[d] % T.length]; this.srch = null; this.wait = 0; s.think = false }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); this.srch = null; this.wait = 0 }
  snapshot() { return this.state }
  private moves() { if (this.L.ply !== this.state.ply) this.L = { ply: this.state.ply, m: legal(this.state.b, this.state.red) }; return this.L.m }
  hud(id: string) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0) return null; const d = s.side[i], mine = s.who === i && s.phase === 'play'
    return { b: s.b, d, mine, L: mine ? this.moves() : [], who: this.ctx.players[s.who].name, foe: s.side[s.who] !== d, last: s.last, check: s.check, c: s.clock.map((c) => (c < 0 ? -1 : Math.ceil(c))), phase: s.phase, r: s.ply, undo: d === s.side[i] && this.solo(d) ? s.undo : 0, hints: s.hints, hint: mine ? s.hint : -1, ask: s.ask < 0 ? 0 : s.ask === d ? 1 : 2, up: s.up, quiz: s.mode === 'quiz' ? s.left : 0, took: this.took[d], win: s.win, lad: s.mode === 'ladder' }
  }
  input(id: string, q: any) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0 || !q || !Number.isInteger(q.n) || q.n === this.seen[i]) return; this.seen[i] = q.n; const d = s.side[i]; if (s.phase !== 'play') return
    if (q.a === 'give' && s.mode !== 'quiz') { this.over(1 - d, msg('{0} xin thua', this.ctx.players[i].name)); return }
    if (q.a === 'draw' && s.mode === 'duel') { if (s.ask === 1 - d) return this.over(2, 'Hai bên bắt tay hoà'); if (s.ask < 0) { s.ask = d; this.ev.push('ask', { a: i }); if (this.solo(d)) { const S = new Search(s.b, s.red, { nodes: 8000, max: 3 }); while (!S.run()); const v = S.score * (s.red === (d === 0) ? 1 : -1); if (this.hist.length > 50 && v > -60) this.over(2, 'Hai bên bắt tay hoà'); else { s.ask = -1; s.note = 'Máy không chịu hoà' } } } return }
    if (q.a === 'no') { if (s.ask >= 0 && s.ask !== d) s.ask = -1; return }
    if (q.a === 'undo' && s.undo > 0 && this.solo(d) && s.side[s.who] === d && this.hist.length > 1) { s.undo--; this.back(2); return }
    if (s.who !== i || q.r !== s.ply) return
    if (q.a === 'hint' && s.hints > 0) { s.hints--; if (s.mode === 'quiz') s.hint = mates(s.b, s.left)[0] ?? -1; else this.hs = new Search(s.b, s.red, { nodes: 120000, max: 6 }) }
    if (q.a === 'mv' && this.moves().includes(q.v)) this.go(q.v)
  }
  private back(k: number) { const s = this.state; let h: (typeof this.hist)[0] | undefined; for (let i = 0; i < k; i++) h = this.hist.pop() ?? h; if (!h) return; Object.assign(s, { b: h.b, cap: h.cap, last: h.last, red: h.red, hint: -1, mv: null }); this.real = h.real; this.quiet = h.quiet; s.log.splice(-k); s.check = checked(s.b, s.red); this.turns = this.turns.map((t) => Math.max(0, t - 1)); s.ply++; s.note = 'Đi lại nước vừa rồi'; this.ev.push('undo'); this.turn() }
  private key(b = this.state.b, red = this.state.red) { return b.join() + red }
  private go(m: number) {
    const s = this.state, f = Math.floor(m / 90), t = m % 90, d = s.red ? 0 : 1; this.hist.push({ b: [...s.b], real: [...this.real], cap: [[...s.cap[0]], [...s.cap[1]]], last: s.last, red: s.red, quiet: this.quiet, key: this.key() })
    s.log.push(notation(s.b, m)); if (s.log.length > 400) s.log.shift(); s.mv = { f, t, p: s.b[f], q: s.b[t], n: this.real[f] }; s.phase = 'move'; s.t = 0; s.hint = -1; s.think = false; this.hs = null; s.ask = -1; s.note = ''; this.turns[d]++; this.ev.push('go', { a: s.b[f], b: s.b[t] })
  }
  private land() {
    const s = this.state, v = s.mv!, d = s.red ? 0 : 1, hid = Math.abs(v.p) > 9, q = this.real[v.t]
    if (v.q) { this.took[d] = q; s.cap[d].push(Math.abs(v.q) > 9 ? Math.sign(v.q) * 10 : v.q); this.quiet = 0; this.ev.push('eat', { a: v.t, b: [v.p, v.q] }) } else this.quiet++; if (hid) { this.quiet = 0; this.ev.push('flip', { a: v.t, b: v.n }) }
    s.b[v.t] = v.n; s.b[v.f] = 0; this.real[v.t] = v.n; this.real[v.f] = 0; s.last = [v.f, v.t]; s.mv = null; if (s.clock[d] >= 0) s.clock[d] += 3; s.red = !s.red; s.ply++; s.phase = 'play'; s.t = 0; s.check = checked(s.b, s.red); this.turn()
    const dead = mated(s.b, s.red); if (s.check) this.ev.push(dead ? 'mate' : 'check', { a: s.red ? 0 : 1 })
    if (s.mode === 'quiz') { if (!s.red) { s.left--; if (dead) return this.over(0, 'Chiếu hết!'); if (!s.check || s.left <= 0) this.retry(s.check ? 'Hết nước rồi, bày lại' : 'Phải chiếu liên tục, bày lại') } else if (this.fail || dead) this.retry('Đen thoát rồi, bày lại'); return }
    if (dead) return this.over(d, s.check ? 'Chiếu hết!' : 'Hết nước đi!')
    const k = this.key(), same = this.hist.filter((h) => h.key === k).length; if (same >= 2) { const per = s.check && this.hist.slice(-8).filter((h) => h.red === s.red).every((h) => checked(h.b, h.red)); return this.over(per ? 1 - d : 2, per ? 'Chiếu dai là thua' : 'Lặp ba lần, hoà cờ') } if (this.quiet >= 120) this.over(2, 'Sáu mươi nước không ăn quân, hoà cờ')
  }
  private retry(n: Text) { const s = this.state; s.phase = 'reset'; s.t = 0; s.note = n; s.tries++; this.ev.push('fail') }
  private over(w: number, n: Text) { const s = this.state; s.phase = 'over'; s.t = 0; s.win = w; s.note = n; s.think = false; s.mv = null; this.ev.push('over', { a: w }) }

  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'ready') { if (s.t > 1.8) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('start') } return }
    if (s.phase === 'move') { if (s.t >= ANIM) this.land(); return }
    if (s.phase === 'reset') { if (s.t > 2) { this.setup(); s.phase = 'play'; s.t = 0; s.note = '' } return }
    if (s.phase === 'over') { if (s.t > 4.2) this.finish(); return }
    const d = s.red ? 0 : 1; if (s.clock[d] >= 0) { s.clock[d] = Math.max(0, s.clock[d] - dt); if (!s.clock[d]) return this.over(1 - d, 'Hết giờ!') }
    if (this.hs?.run(9000)) { s.hint = this.hs.best; this.hs = null }
    if (this.bot(s.who)) this.brain(dt)
  }
  private brain(dt: number) {
    const s = this.state; this.wait += dt; s.think = true; if (s.mode === 'quiz') { if (this.wait < 0.7) return; const v = s.red ? (mates(s.b, s.left)[0] ?? this.moves()[0]) : defend(s.b, s.left); if (v === null) this.fail = true; if (v !== null) return this.go(v) }
    const [nodes, max, slip] = SKILL[this.lv]; if (!this.srch) { const sg = s.red; this.srch = new Search(s.b, sg, { nodes, max, wide: slip > 0, avoid: (m) => { const b = [...s.b], f = Math.floor(m / 90), t = m % 90; b[t] = after(b[f]); b[f] = 0; const k = this.key(b, !sg), n = this.hist.filter((h) => h.key === k).length; return n > 1 ? 4000 : n * 45 } }) }
    if (!this.srch.run(8000) || this.wait < 0.75) return; const L = this.srch.list; let m = this.srch.best; if (slip && this.r() < slip) { const C = L.filter((q) => q.v > L[0].v - 160).slice(0, 5); if (C.length) m = C[Math.floor(this.r() * C.length)].m } this.srch = null; this.go(m)
  }
  /** Qua thế ngay lần đầu, không xem gợi ý thì ba sao. */
  stars() { const s = this.state; return Math.max(1, 3 - Math.min(2, s.tries + (s.hints ? 0 : 1))) }
  private finish() {
    this.done = true; const s = this.state, P = this.ctx.players, n = Math.ceil(this.hist.length / 2), rows = P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: s.win === 2 || s.side[i] === s.win ? 1 : 2, detail: msg(s.side[i] ? 'Bên Đen, ăn {0} quân' : 'Bên Đỏ, ăn {0} quân', s.cap[s.side[i]].length) })).sort((a, b) => a.rank - b.rank)
    if (s.mode === 'quiz') { const k = this.stars(); this.ctx.setSave('q' + s.quiz, k, 'max'); this.ctx.setSave('q', s.quiz, 'max'); const last = s.quiz >= QUIZ.length; return this.ctx.end({ title: msg('Giải xong thế {0}: {1}', s.quiz, '★'.repeat(k) + '☆'.repeat(3 - k)), rows: rows.filter((r) => r.rank === 1), ...(!last && { next: { quiz: String(s.quiz + 1) }, nextText: 'Thế kế tiếp' }) }) }
    if (s.mode === 'ladder') return ladderEnd(this.ctx, TABLES, s.win === 0, rows, n <= 30 ? 3 : n <= 50 ? 2 : 1)
    this.ctx.end({ title: s.win === 2 ? 'Hoà cờ' : msg(s.win ? 'Bên Đen thắng sau {0} nước' : 'Bên Đỏ thắng sau {0} nước', n), rows })
  }
}
