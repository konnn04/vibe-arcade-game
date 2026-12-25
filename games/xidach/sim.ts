import { msg, round, shuffle, type GameEvent, type HostCtx } from '@arcade/sdk'
import { CardSim, deck52 } from '@arcade/cards'
import { judge, MIN_DEALER, MIN_PLAYER, total, versus, type Hand } from './rules'

/** bet: đặt điểm; deal: chia; draw: các nhà con cùng rút; dealer: nhà cái rút và xét; show: tính điểm; over: hết. */
export type Phase = 'bet' | 'deal' | 'draw' | 'dealer' | 'show' | 'over'
export interface Seat { id: string; pts: number; bet: number; n: number; done: boolean; /** Đã lật và tính xong. */ open: boolean; gain: number; hand?: number[]; kind?: Hand; total?: number }
export interface XDGame { phase: Phase; t: number; turn: number; time: number; dealer: number; round: number; rounds: number; deck: number; seats: Seat[]; ev: GameEvent[] }
export const BETS = [5, 10, 20]

export class XDSim extends CardSim<XDGame> {
  state: XDGame
  private hands: number[][] = []
  private deck: number[] = []
  private ready: boolean[] = []
  private rev = 0
  private done = false

  constructor(ctx: HostCtx) {
    super(ctx)
    const n = ctx.players.length
    this.state = { phase: 'bet', t: 0, turn: -1, time: 0, dealer: Math.floor(this.r() * n) - 1, round: 0, rounds: n * (ctx.options.turns === '2' ? 2 : 1), deck: 52, seats: ctx.players.map((p) => ({ id: p.id, pts: 100, bet: 10, n: 0, done: false, open: false, gain: 0 })), ev: this.ev.list }
    this.newRound()
  }
  private newRound() {
    const s = this.state, n = s.seats.length
    s.round++; s.dealer = (s.dealer + 1 + n) % n; s.turn = -1; s.time = 12; this.rev++
    this.hands = s.seats.map(() => [])
    this.deck = shuffle(this.r, deck52())
    this.ready = s.seats.map((_, i) => i === s.dealer)
    s.seats = s.seats.map((q, i) => ({ id: q.id, pts: q.pts, bet: i === s.dealer ? 0 : q.bet || 10, n: 0, done: i === s.dealer, open: false, gain: 0 }))
    s.seats.forEach((_, i) => { this.who[i].think = 0.8 + this.r() * 1.8; if (i !== s.dealer) this.ping(i, 60) })
    s.deck = 52
    this.ev.push('round')
    this.go('bet')
  }
  private give(i: number) { this.hands[i].push(this.deck.pop()!); this.state.seats[i].n = this.hands[i].length; this.state.deck = this.deck.length }
  private open(i: number) { const q = this.state.seats[i], h = this.hands[i]; q.open = true; q.done = true; q.hand = [...h]; q.kind = judge(h); q.total = total(h) }
  /** So bài một nhà con với nhà cái rồi trả điểm ngay. */
  private settle(i: number) {
    const s = this.state, d = s.dealer, q = s.seats[i]
    if (q.open) return
    const g = versus(this.hands[i], this.hands[d]) * q.bet
    this.open(i)
    q.gain = g; q.pts += g; s.seats[d].gain -= g; s.seats[d].pts -= g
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
  protected cmd(i: number, d: any) {
    const s = this.state, q = s.seats[i], boss = i === s.dealer
    if (s.phase === 'bet' && !boss && d.a === 'bet' && BETS.includes(d.v)) { q.bet = d.v; this.ready[i] = true; this.ev.push('bet', { a: q.id }) }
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
        s.seats.forEach((_, i) => { if (!this.ready[i] && this.auto(i) && s.t > this.who[i].think) { if (this.who[i].bot) s.seats[i].bet = BETS[Math.floor(this.r() ** 1.6 * 3)]; this.ready[i] = true; this.ev.push('bet', { a: s.seats[i].id }) } })
        if ((this.ready.every(Boolean) && s.t > 1.5) || s.time <= 0) { for (let k = 0; k < 2; k++) s.seats.forEach((_, i) => this.give(i)); this.ev.push('deal'); this.go('deal') }
        break
      case 'deal': if (s.t > 2.4) this.dealt(); break
      case 'draw':
        for (const i of this.rivals()) if (!s.seats[i].done) {
          const w = this.who[i], h = this.hands[i]
          if (s.time <= 0) { while (total(h) < MIN_PLAYER && h.length < 5) this.hit(i); s.seats[i].done = true }
          else if (this.auto(i) && (w.think -= dt) <= 0) { w.think = 1 + this.r(); const v = total(h); if (v < MIN_PLAYER || (h.length === 4 && v <= 16) || (v === 16 && this.r() < 0.35)) this.hit(i); else this.stand(i) }
        }
        if (this.rivals().every((i) => s.seats[i].done)) { if (s.t < 0.6) break; s.turn = s.dealer; s.time = this.limit; this.who[s.dealer].think = 1.4; this.rev++; this.ping(s.dealer, [60, 60, 120], 'item'); this.go('dealer') }
        break
      case 'dealer': {
        const d = s.dealer, h = this.hands[d], v = total(h), w = this.who[d]
        if (!this.rivals().length) { if (s.t > 1) this.show(); break }
        // Quắc hoặc đủ năm lá thì không còn gì để chọn
        if (v > 21 || h.length === 5) { if ((w.think = Math.min(w.think, 1) - dt) <= 0) this.settleAll(); break }
        if (s.time <= 0) { while (total(h) < MIN_DEALER && h.length < 5) this.hit(d); this.settleAll(); break }
        if (!this.auto(d) || (w.think -= dt) > 0) break
        w.think = 1.2 + this.r() * 0.6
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
      phase: s.phase, boss, dealer: s.seats[s.dealer].id, hand: h, total: v, kind: h.length ? judge(h) : 'plain', pts: q.pts, bet: q.bet, ready: this.ready[i], done: q.done, open: q.open, gain: q.gain, round: s.round, rounds: s.rounds,
      time: s.phase === 'bet' || (s.phase === 'draw' && !q.done) || (s.phase === 'dealer' && boss) ? Math.ceil(s.time) : 0, seats: s.seats.map((o) => ({ id: o.id, n: o.n, open: o.open, gain: o.gain, bet: o.bet })),
    }
  }
  snapshot(): XDGame { return { ...this.state, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-12) } }
  private finish() {
    const s = this.state, P = this.ctx.players, o = P.map((_, i) => i).sort((a, b) => s.seats[b].pts - s.seats[a].pts)
    this.ctx.end({ title: msg('{0} thắng!', P[o[0]].name), rows: o.map((i, k) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail: msg('{0} điểm', s.seats[i].pts) })) })
  }
}
