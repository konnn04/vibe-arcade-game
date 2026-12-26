import { isUs, ladderEnd, ladderWon, ladderRules, ladderSkill, msg, onLadder, pick, round, shuffle, type GameEvent, type HostCtx } from '@arcade/sdk'
import { CardSim, deck52 } from '@arcade/cards'
import { judge, MIN_DEALER, MIN_PLAYER, TABLES, total, TRICK_IDS, versus, type Hand, type Trick } from './rules'

/** bet: đặt điểm; deal: chia; draw: các nhà con cùng rút; dealer: nhà cái rút và xét; show: tính điểm; over: hết. */
export type Phase = 'bet' | 'deal' | 'draw' | 'dealer' | 'show' | 'over'
export interface Seat { id: string; pts: number; bet: number; n: number; done: boolean; /** Đã lật và tính xong. */ open: boolean; gain: number; /** Số lá mánh còn giữ, có bùa đỡ, đã gấp đôi. */
  tricks: number; guard: boolean; twice: boolean; hand?: number[]; kind?: Hand; total?: number }
export interface XDGame { phase: Phase; t: number; turn: number; time: number; dealer: number; round: number; rounds: number; deck: number; seats: Seat[]; ev: GameEvent[] }
export const BETS = [5, 10, 20]

export class XDSim extends CardSim<XDGame> {
  state: XDGame
  private hands: number[][] = []
  private deck: number[] = []
  private ready: boolean[] = []
  private rev = 0
  private wait = 0
  private done = false
  private bag: Trick[][]
  /** Lá để dành cho người đã nhìn trước. */
  private held: number[] = []

  constructor(ctx: HostCtx) {
    const o = ladderRules(ctx.options, TABLES)
    super({ ...ctx, options: o })
    this.skill = ladderSkill(o, TABLES)
    const n = ctx.players.length
    this.bag = ctx.players.map((p, i) => (o.trick === 'off' ? [] : [...TRICK_IDS, ...(o.king && p.bot && i === ctx.players.findIndex((q, k) => q.bot && !isUs(ctx, k)) ? (['swap', 'shield'] as const) : [])]))
    this.state = { phase: 'bet', t: 0, turn: -1, time: 0, dealer: Math.floor(this.r() * n) - 1, round: 0, rounds: n * (Number(o.turns) || 1), deck: 52, seats: ctx.players.map((p, i) => ({ id: p.id, pts: 100, bet: 10, n: 0, done: false, open: false, gain: 0, tricks: this.bag[i].length, guard: false, twice: false })), ev: this.ev.list }
    this.newRound()
  }
  private newRound() {
    const s = this.state, n = s.seats.length
    s.round++; s.dealer = (s.dealer + 1 + n) % n; s.turn = -1; s.time = 12; this.rev++
    this.hands = s.seats.map(() => [])
    this.held = s.seats.map(() => -1)
    this.deck = shuffle(this.r, deck52())
    this.ready = s.seats.map((_, i) => i === s.dealer)
    s.seats = s.seats.map((q, i) => ({ id: q.id, pts: q.pts, bet: i === s.dealer ? 0 : (q.twice ? q.bet / 2 : q.bet) || 10, n: 0, done: i === s.dealer, open: false, gain: 0, tricks: this.bag[i].length, guard: false, twice: false }))
    s.seats.forEach((_, i) => { this.who[i].think = 0.8 + this.r() * 1.8; if (i !== s.dealer) this.ping(i, 60) })
    s.deck = 52
    this.ev.push('round')
    this.go('bet')
  }
  private give(i: number) { this.hands[i].push(this.held[i] >= 0 ? this.held[i] : this.deck.pop()!); this.held[i] = -1; this.state.seats[i].n = this.hands[i].length; this.state.deck = this.deck.length }
  private open(i: number) { const q = this.state.seats[i], h = this.hands[i]; q.open = true; q.done = true; q.hand = [...h]; q.kind = judge(h); q.total = total(h) }
  /** So bài một nhà con với nhà cái rồi trả điểm ngay. */
  private settle(i: number) {
    const s = this.state, d = s.dealer, q = s.seats[i]
    if (q.open) return
    const v = versus(this.hands[i], this.hands[d]) * q.bet, g = v < 0 && q.guard ? 0 : v
    this.open(i)
    q.gain = g; q.pts += g; s.seats[d].gain -= g; s.seats[d].pts -= g
    // Thua đậm thì được bù một lá mánh cho trận còn cửa lật
    if (g <= -20 && this.ctx.options.trick !== 'off' && this.bag[i].length < 5) { this.bag[i].push(pick(this.r, TRICK_IDS)); q.tricks = this.bag[i].length }
    this.ev.push(g > 0 ? 'gain' : g < 0 ? 'loss' : 'tie', { a: q.id, b: Math.abs(g) })
    this.ping(i, g > 0 ? [40, 40, 40, 40, 120] : g < 0 ? 300 : 40, g > 0 ? 'win' : g < 0 ? 'lose' : undefined)
  }
  private rivals = () => this.state.seats.map((_, i) => i).filter((i) => i !== this.state.dealer && !this.state.seats[i].open)
  private settleAll() { for (const i of this.rivals()) this.settle(i); this.show() }
  private show() { this.open(this.state.dealer); this.ev.push('show'); this.state.turn = -1; this.go('show') }
  private dealt() {
    const s = this.state, k = judge(this.hands[s.dealer])
    if (k === 'bang' || k === 'dach') { this.ev.push('lucky', { a: s.seats[s.dealer].id, b: k }); return this.settleAll() }
    for (const i of this.rivals()) { const q = judge(this.hands[i]); if (q === 'bang' || q === 'dach') { this.ev.push('lucky', { a: s.seats[i].id, b: q }); this.settle(i) } }
    if (!this.rivals().length) return this.show()
    s.time = this.limit; this.rev++
    for (const i of this.rivals()) { this.who[i].think = 1 + this.r() * 1.5; this.ping(i, [60, 60, 120], 'item') }
    this.go('draw')
  }
  private hit(i: number) {
    const s = this.state, h = this.hands[i]
    if (h.length >= 5 || total(h) >= 21) return
    this.give(i)
    this.ev.push('hit', { a: s.seats[i].id })
    this.ping(i, 30)
    if (i !== s.dealer) { if (h.length === 5 || total(h) >= 21) s.seats[i].done = true } else if (h.length === 5 || total(h) > 21) this.rev++
  }
  private stand(i: number) { if (total(this.hands[i]) >= MIN_PLAYER || this.hands[i].length === 5) { this.state.seats[i].done = true; this.ev.push('stand', { a: this.state.seats[i].id }) } }
  /** Dùng một lá mánh. Mọi người thấy tên lá, chỉ chủ lá biết điều nhìn được. */
  private trick(i: number, k: Trick) {
    const s = this.state, q = s.seats[i], h = this.hands[i], boss = i === s.dealer, at = this.bag[i].indexOf(k)
    if (at < 0 || q.open || !(boss ? s.phase === 'dealer' && (k === 'peek' || k === 'swap') : s.phase === 'draw')) return false
    if (k === 'peek') { if (this.held[i] >= 0 || h.length >= 5 || total(h) >= 21) return false; this.held[i] = this.deck.pop()! }
    if (k === 'swap') {
      if (h.length < 3 && total(h) >= 21) return false
      const old = h.pop()!
      this.give(i); this.deck.unshift(old)
      const v = total(h)
      if (!boss) q.done = h.length === 5 || v >= 21
    }
    if (k === 'shield') { if (q.guard) return false; q.guard = true }
    if (k === 'double') { if (q.twice || q.done) return false; q.twice = true; q.bet *= 2 }
    this.bag[i].splice(at, 1); q.tricks = this.bag[i].length
    this.ev.push('trick', { a: q.id, b: k })
    return true
  }
  private botTrick(i: number) {
    const b = this.bag[i], h = this.hands[i], v = total(h), q = this.state.seats[i], wit = this.wit(i)
    if (!b.length || (!wit && this.r() < 0.6)) return false
    if (v > 21 && b.includes('swap')) return this.trick(i, 'swap')
    if (i !== this.state.dealer && v > 21 && b.includes('shield') && !q.guard) return this.trick(i, 'shield')
    if (i !== this.state.dealer && !q.done && (v >= 20 && v <= 21 || h.length === 5) && b.includes('double')) return this.trick(i, 'double')
    if (wit && v >= 14 && v <= 17 && h.length < 5 && this.held[i] < 0 && b.includes('peek')) return this.trick(i, 'peek')
    return false
  }
  protected cmd(i: number, d: any) {
    const s = this.state, q = s.seats[i], boss = i === s.dealer
    if (d.a === 'trick') this.trick(i, d.v)
    else if (s.phase === 'bet' && !boss && d.a === 'bet' && BETS.includes(d.v)) { q.bet = d.v; this.ready[i] = true; this.ev.push('bet', { a: q.id }) }
    else if (s.phase === 'draw' && !boss && !q.done) { if (d.a === 'hit' && d.r === this.hands[i].length) this.hit(i); else if (d.a === 'stand') this.stand(i) }
    else if (s.phase === 'dealer' && boss) {
      if (d.a === 'hit' && d.r === this.hands[i].length) this.hit(i)
      else if (total(this.hands[i]) >= MIN_DEALER) { if (d.a === 'all') this.settleAll(); else if (d.a === 'open') { const j = this.at(d.to); if (j >= 0 && j !== i && !s.seats[j].open) this.settle(j) } }
    }
  }
  step(dt: number) {
    const s = this.state
    s.t += dt
    if (s.phase === 'bet' || s.phase === 'draw' || s.phase === 'dealer') s.time = Math.max(0, s.time - dt)
    switch (s.phase) {
      case 'bet':
        s.seats.forEach((_, i) => { if (!this.ready[i] && this.auto(i) && s.t > this.who[i].think) { if (this.who[i].bot) s.seats[i].bet = this.skill > 1 && s.seats[i].pts < Math.max(...s.seats.map((q) => q.pts)) - 30 ? 20 : BETS[Math.floor(this.r() ** 1.6 * 3)]; this.ready[i] = true; this.ev.push('bet', { a: s.seats[i].id }) } })
        if ((this.ready.every(Boolean) && s.t > 1.5) || s.time <= 0) { for (let k = 0; k < 2; k++) s.seats.forEach((_, i) => this.give(i)); this.ev.push('deal'); this.go('deal') }
        break
      case 'deal': if (s.t > 2.4) this.dealt(); break
      case 'draw':
        for (const i of this.rivals()) if (!s.seats[i].done) {
          const w = this.who[i], h = this.hands[i]
          if (s.time <= 0) { while (total(h) < MIN_PLAYER && h.length < 5) this.hit(i); s.seats[i].done = true }
          else if (this.auto(i) && (w.think -= dt) <= 0) { w.think = 1 + this.r(); if (this.botTrick(i)) continue; const v = total(h), nx = this.held[i]; if (nx >= 0) { const g = total([...h, nx]); if (v < MIN_PLAYER || (g <= 21 && (g > v || h.length === 4))) this.hit(i); else this.stand(i) } else if (v < MIN_PLAYER || (!this.wit(i) && v < 19 && this.r() < 0.3) || (h.length === 4 && v <= 16) || (v === 16 && this.r() < 0.35)) this.hit(i); else this.stand(i) }
        }
        // Đã quắc mà còn lá đổi hoặc bùa thì máy vẫn kịp dùng
        for (const i of this.rivals()) if (s.seats[i].done && this.auto(i) && total(this.hands[i]) > 21 && s.t > 0.6) this.botTrick(i)
        if (this.rivals().every((i) => s.seats[i].done)) { this.wait += dt; const slow = this.rivals().some((i) => !this.auto(i) && total(this.hands[i]) > 21 && this.bag[i].some((k) => k === 'swap' || (k === 'shield' && !s.seats[i].guard))); if (s.t < 0.6 || (slow && this.wait < 5)) break; this.wait = 0; s.turn = s.dealer; s.time = this.limit; this.who[s.dealer].think = 1.4; this.rev++; this.ping(s.dealer, [60, 60, 120], 'item'); this.go('dealer') }
        break
      case 'dealer': {
        const d = s.dealer, h = this.hands[d], v = total(h), w = this.who[d]
        if (!this.rivals().length) { if (s.t > 1) this.show(); break }
        // Quắc hoặc đủ năm lá thì không còn gì để chọn
        if (v > 21 && this.auto(d) && this.bag[d].includes('swap') && w.think <= 1 && this.botTrick(d)) { w.think = 1.4; break }
        if ((v > 21 && !(this.bag[d].includes('swap') && !this.auto(d) && s.time > 0)) || h.length === 5) { if ((w.think = Math.min(w.think, 1) - dt) <= 0) this.settleAll(); break }
        if (s.time <= 0) { while (total(h) < MIN_DEALER && h.length < 5) this.hit(d); this.settleAll(); break }
        if (!this.auto(d) || (w.think -= dt) > 0) break
        w.think = 1.2 + this.r() * 0.6
        if (this.botTrick(d)) break
        if (this.held[d] >= 0) { if (total([...h, this.held[d]]) <= 21) { this.hit(d); break } if (v >= MIN_DEALER) { this.settleAll(); break } }
        // Nhà cái máy chỉ nhìn số lá, không nhìn bài úp của người khác
        const fat = this.rivals().filter((i) => s.seats[i].n >= 4)
        if (v < MIN_DEALER) this.hit(d)
        else if (v >= 18) this.settleAll()
        else if (fat.length) this.settle(fat[0])
        else if (v <= 16 && this.r() < 0.6) this.hit(d)
        else this.settleAll()
        break
      }
      case 'show': if (s.t > 5.5) { if (s.round >= s.rounds) { this.ev.push('win'); this.go('over') } else this.newRound() } break
      case 'over': if (s.t > 2 && !this.done) { this.done = true; this.finish() }
    }
  }
  hud(id: string) {
    const s = this.state, i = this.at(id)
    if (i < 0) return null
    const q = s.seats[i], h = this.hands[i], boss = i === s.dealer, v = h.length ? total(h) : 0
    return {
      phase: s.phase, boss, dealer: s.seats[s.dealer].id, hand: h, total: v, kind: h.length ? judge(h) : 'plain', pts: q.pts, bet: q.bet, ready: this.ready[i], done: q.done, tricks: this.bag[i], peek: this.held[i], guard: q.guard, twice: q.twice, open: q.open, gain: q.gain, round: s.round, rounds: s.rounds,
      time: s.phase === 'bet' || (s.phase === 'draw' && !q.done) || (s.phase === 'dealer' && boss) ? Math.ceil(s.time) : 0, seats: s.seats.map((o) => ({ id: o.id, n: o.n, open: o.open, gain: o.gain, bet: o.bet })),
    }
  }
  snapshot(): XDGame { return { ...this.state, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-12) } }
  private finish() {
    const s = this.state, P = this.ctx.players, o = P.map((_, i) => i).sort((a, b) => s.seats[b].pts - s.seats[a].pts)
    const rows = o.map((i, k) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail: msg('{0} điểm', s.seats[i].pts) }))
    if (onLadder(this.ctx.options)) { const top = s.seats[o[0]].pts; return ladderEnd(this.ctx, TABLES, ladderWon(this.ctx, TABLES, o), rows, top >= 160 ? 3 : top >= 130 ? 2 : 1) }
    this.ctx.end({ title: msg('{0} thắng!', P[o[0]].name), rows })
  }
}
