import { ladderEnd, ladderWon, ladderRules, ladderSkill, msg, onLadder, packPoints, pick, readPoints, round, shuffle, type GameEvent, type HostCtx } from '@arcade/sdk'
import { CardSim } from '@arcade/cards'
import { canPlay, colorOf, fullDeck, points, REV, SEVEN, SKIP, sortHand, TABLES, TWO, FOUR, valOf, ZERO } from './rules'

/** deal: chia; turn: chờ đánh; drawn: vừa rút được lá đánh được; move: bài đang bay; over: hết ván. */
export type Phase = 'deal' | 'turn' | 'drawn' | 'move' | 'over'
export interface Seat { id: string; n: number; hand?: number[] }
export interface UnoGame {
  phase: Phase; t: number; turn: number; time: number; dir: number; color: number; top: number; pend: number
  /** Vài lá trên cùng chồng bài đánh, k tăng dần. */
  pile: { k: number; c: number; s: number }[]
  deck: number; seats: Seat[]; /** Người còn một lá mà chưa hô. */ risk: number; win: number; ev: GameEvent[]
}
const LEGS = 3

export class UnoSim extends CardSim<UnoGame> {
  state: UnoGame
  private hands: number[][]
  private deck: number[]
  private trash: number[] = []
  private k = 0
  private next = 0
  private got = -1
  private said: boolean[]
  private riskT = 0
  private callAt = 0
  private catchAt = 0
  private stack: boolean
  private leg: number
  private done = false
  private rev = 0
  private seven: boolean
  private hunt: boolean

  constructor(ctx: HostCtx) {
    const o = ladderRules(ctx.options, TABLES), house = o.house ?? 'none', deal = Number(o.cards) || 7
    super({ ...ctx, options: o })
    this.skill = ladderSkill(o, TABLES)
    this.seven = house === 'seven' || house === 'all'; this.hunt = house === 'hunt' || house === 'all'
    this.stack = ctx.options.stack !== 'off'
    this.leg = ctx.options.set === '3' && !onLadder(o) ? Math.min(LEGS - 1, Number(ctx.options.leg) || 0) : -1
    this.deck = shuffle(this.r, fullDeck())
    this.hands = ctx.players.map(() => sortHand(this.deck.splice(0, deal)))
    this.said = ctx.players.map(() => false)
    // Lá mở đầu luôn là lá số để ai cũng bắt đầu như nhau
    const i = this.deck.findIndex((c) => c < 52 && valOf(c) < 10), [top] = this.deck.splice(i, 1)
    this.state = {
      phase: 'deal', t: 0, turn: Math.floor(this.r() * ctx.players.length), time: 0, dir: 1, color: colorOf(top), top, pend: 0, pile: [{ k: ++this.k, c: top, s: -1 }],
      deck: this.deck.length, seats: ctx.players.map((p) => ({ id: p.id, n: deal })), risk: -1, win: -1, ev: this.ev.list,
    }
    this.ev.push('deal')
  }
  private count() { this.state.seats.forEach((q, i) => (q.n = this.hands[i].length)); this.state.deck = this.deck.length }
  private step1 = (from: number, by = 1) => { const n = this.hands.length; return (((from + this.state.dir * by) % n) + n) % n }
  private take(i: number, n: number) {
    const got: number[] = []
    for (let k = 0; k < n; k++) {
      if (!this.deck.length) { this.deck = shuffle(this.r, this.trash); this.trash = []; if (this.deck.length) this.ev.push('mix') }
      const c = this.deck.pop()
      if (c === undefined) break
      got.push(c)
    }
    this.hands[i].push(...got)
    sortHand(this.hands[i])
    if (this.hands[i].length > 1) this.said[i] = false
    this.count()
    return got
  }
  private begin(i: number) {
    const s = this.state
    s.turn = i; s.time = this.limit; this.got = -1; this.rev++
    this.go('turn')
    this.who[i].think = 0.9 + this.r() * 1.3
    if (!this.forced()) this.ping(i, [60, 60, 120], 'item')
  }
  /** Đang bị phạt mà không chồng tiếp được thì phải rút, không có gì để chọn. */
  private forced() { const s = this.state; return s.pend > 0 && !(this.stack && this.hands[s.turn].some((c) => canPlay(c, s.top, s.color, s.pend))) }
  private play(i: number, c: number, col: number, to = -1) {
    const s = this.state, h = this.hands[i], at = h.indexOf(c)
    if (at < 0 || !canPlay(c, s.top, s.color, s.pend) || (s.pend && !this.stack) || (s.phase === 'drawn' && c !== this.got)) return
    if (c >= 52 && !(col >= 0 && col < 4)) return
    h.splice(at, 1)
    // Lá mới phủ lên thì các lá dưới mới được xào lại
    this.trash.push(s.top)
    s.top = c; s.color = c >= 52 ? Math.floor(col) : colorOf(c)
    s.pile = [...s.pile.slice(-6), { k: ++this.k, c, s: i }]
    s.risk = -1
    this.count()
    this.ev.push('play', { a: s.seats[i].id, b: c })
    const v = valOf(c), two = h.length >= 0 && this.hands.length === 2
    let by = 1
    if (v === SKIP) { by = 2; this.ev.push('skip', { a: s.seats[this.step1(i)].id }) }
    if (v === REV) { s.dir = -s.dir; if (two) by = 2 }
    if (v === TWO) s.pend += 2
    if (c === FOUR) s.pend += 4
    this.next = this.step1(i, by)
    if (this.seven && h.length && (v === SEVEN || v === ZERO)) { this.trade(i, v, to); return this.go('move') }
    if (h.length === 1) {
      if (this.said[i]) this.ev.push('uno', { a: s.seats[i].id })
      else { s.risk = i; this.riskT = 0; this.callAt = this.auto(i) && this.r() < [0.5, 0.82, 0.97][this.wit(i)] ? 0.5 + this.r() * 0.5 : 99; this.catchAt = [4, 2.4, 1.5][this.skill] + this.r() * 2.5 }
    }
    this.go('move')
  }
  /** Số 7: đổi cả tay bài với một người. Số 0: mọi người chuyền bài theo chiều đang đi. */
  private trade(i: number, v: number, to: number) {
    const s = this.state, n = this.hands.length
    if (v === SEVEN) {
      const j = to >= 0 && to < n && to !== i ? to : this.hands.map((h, k) => ({ k, n: h.length })).filter((q) => q.k !== i).sort((a, b) => a.n - b.n)[0].k
      ;[this.hands[i], this.hands[j]] = [this.hands[j], this.hands[i]]
      this.ev.push('trade', { a: s.seats[i].id, b: s.seats[j].id })
      this.ping(j, [120, 60, 120], 'zap')
    } else {
      const old = this.hands
      this.hands = old.map((_, k) => old[(((k - s.dir) % n) + n) % n])
      this.ev.push('spin')
      s.seats.forEach((_, k) => this.ping(k, 80))
    }
    // Cầm một lá do người khác đưa sang thì không bị bắt quên hô
    this.said = this.hands.map((h) => h.length === 1)
    this.count()
  }
  private draw(i: number) {
    const s = this.state
    s.risk = -1
    if (s.pend) {
      const n = this.take(i, s.pend).length
      s.pend = 0
      this.ev.push('punish', { a: s.seats[i].id, b: n })
      this.ping(i, 250, 'hurt')
      this.next = this.step1(i)
      return this.go('move')
    }
    let [c] = this.take(i, 1)
    for (let k = 0; this.hunt && c !== undefined && !canPlay(c, s.top, s.color, 0) && k < 9; k++) [c] = this.take(i, 1)
    this.ev.push('draw', { a: s.seats[i].id })
    if (c !== undefined && canPlay(c, s.top, s.color, 0)) { this.got = c; s.time = Math.min(10, this.limit); this.rev++; this.go('drawn'); this.who[i].think = 0.8 } else this.pass(i)
  }
  private pass(i: number) { this.next = this.step1(i); this.go('move') }
  protected cmd(i: number, d: any) {
    const s = this.state
    if (d.a === 'uno') {
      if (s.risk === i) { s.risk = -1; this.said[i] = true; this.ev.push('uno', { a: s.seats[i].id }) } else if (s.turn === i && s.phase === 'turn' && this.hands[i].length === 2) this.said[i] = true
      return
    }
    if (d.a === 'catch') { if (s.risk >= 0 && s.risk !== i && this.riskT > 1.2) this.caught(i); return }
    if (s.turn !== i || d.r !== this.rev || (s.phase !== 'turn' && s.phase !== 'drawn')) return
    if (s.phase === 'turn' && this.forced()) return
    if (d.a === 'play') this.play(i, Number(d.c), Number(d.col ?? -1), d.to === undefined ? -1 : this.at(d.to))
    else if (d.a === 'draw' && s.phase === 'turn') this.draw(i)
    else if (d.a === 'pass' && s.phase === 'drawn') this.pass(i)
  }
  private caught(by: number) {
    const s = this.state, i = s.risk
    s.risk = -1
    this.take(i, 2)
    this.ev.push('caught', { a: s.seats[i].id, b: s.seats[by].id })
    this.ping(i, [200, 80, 200], 'hurt')
  }
  step(dt: number) {
    const s = this.state
    s.t += dt
    if (s.risk >= 0) {
      this.riskT += dt
      if (this.riskT > this.callAt) this.cmd(s.risk, { a: 'uno' })
      else if (this.riskT > this.catchAt) { const j = this.who.findIndex((_, k) => k !== s.risk && this.auto(k)); if (j >= 0) this.caught(j) }
    }
    switch (s.phase) {
      case 'deal': if (s.t > 2.4) this.begin(s.turn); break
      case 'turn': case 'drawn': {
        if (s.phase === 'turn' && this.forced()) { if (s.t > 1) this.draw(s.turn); break }
        const w = this.who[s.turn]
        s.time = Math.max(0, s.time - dt)
        if (this.auto(s.turn)) { if ((w.think -= dt) <= 0) this.brain(s.turn) } else if (s.time <= 0) s.phase === 'turn' ? this.draw(s.turn) : this.pass(s.turn)
        break
      }
      case 'move': if (s.t > 0.8) {
        const w = this.hands.findIndex((h) => !h.length)
        if (w < 0) { this.begin(this.next); break }
        // Lá cuối là lá phạt thì người kế vẫn phải rút trước khi tính điểm
        if (s.pend) { this.take(this.next, s.pend); this.ev.push('punish', { a: s.seats[this.next].id, b: s.pend }); s.pend = 0 }
        s.win = w; s.risk = -1
        s.seats.forEach((q, i) => (q.hand = [...this.hands[i]]))
        this.ev.push('win', { a: s.seats[w].id })
        this.go('over')
      } break
      case 'over': if (s.t > 5 && !this.done) { this.done = true; this.finish() }
    }
  }
  private brain(i: number) {
    const s = this.state, h = this.hands[i]
    if (s.phase === 'drawn') return this.play(i, this.got, this.best(i))
    const ok = h.filter((c) => canPlay(c, s.top, s.color, s.pend))
    if (!ok.length) return this.draw(i)
    const wit = this.wit(i)
    if (!wit && this.r() < 0.6) return this.play(i, pick(this.r, ok), this.best(i))
    const least = Math.min(...this.hands.filter((_, k) => k !== i).map((x) => x.length))
    const foe = this.hands[this.step1(i)].length
    const score = (c: number) => (c >= 52 ? (foe <= 2 && c === FOUR ? 60 : h.length <= 2 ? 25 : -30) : valOf(c) > 9 ? (foe <= 2 ? 50 : 12) : valOf(c)) + (c < 52 ? h.filter((x) => colorOf(x) === colorOf(c)).length * 3 : 0) + (this.seven && valOf(c) === SEVEN && c < 52 ? (h.length - 1 - least) * 9 : 0) + this.r() * (wit > 1 ? 1 : 4)
    const c = ok.map((x) => [x, score(x)]).sort((a, b) => b[1] - a[1])[0][0]
    this.play(i, c, this.best(i))
  }
  private best(i: number) { const n = [0, 1, 2, 3].map((k) => this.hands[i].filter((c) => colorOf(c) === k).length); const m = Math.max(...n); return pick(this.r, [0, 1, 2, 3].filter((k) => n[k] === m)) }
  hud(id: string) {
    const s = this.state, i = this.at(id)
    if (i < 0) return null
    const mine = s.turn === i && (s.phase === 'turn' || s.phase === 'drawn'), forced = mine && s.phase === 'turn' && this.forced(), h = this.hands[i]
    return {
      phase: s.phase, turn: s.seats[s.turn].id, mine: mine && !forced, forced, hand: h, color: s.color, top: s.top, pend: s.pend, got: s.phase === 'drawn' && mine ? this.got : -1, time: mine ? Math.ceil(s.time) : 0, r: this.rev, win: s.win === i,
      ok: mine && !forced ? h.filter((c) => (s.phase === 'drawn' ? c === this.got : canPlay(c, s.top, s.color, s.pend))) : [],
      seven: this.seven, uno: s.risk === i || (mine && s.phase === 'turn' && h.length === 2 && !this.said[i]), risk: s.risk >= 0 && s.risk !== i && this.riskT > 1.2 ? s.seats[s.risk].id : '', seats: s.seats.map((q) => ({ id: q.id, n: q.n })),
    }
  }
  snapshot(): UnoGame { return { ...this.state, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-10) } }
  private finish() {
    const s = this.state, P = this.ctx.players, left = this.hands.map((h) => h.reduce((a, c) => a + points(c), 0)), gain = left.reduce((a, b) => a + b, 0)
    if (this.leg < 0) {
      const o = P.map((_, i) => i).sort((a, b) => Number(b === s.win) - Number(a === s.win) || left[a] - left[b] || this.hands[a].length - this.hands[b].length)
      const rows = o.map((i, k) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail: i === s.win ? msg('Hết bài') : msg('còn {0} lá, {1} điểm', this.hands[i].length, left[i]) }))
      if (onLadder(this.ctx.options)) return ladderEnd(this.ctx, TABLES, ladderWon(this.ctx, TABLES, o), rows)
      return this.ctx.end({ title: msg('{0} hết bài trước!', P[s.win].name), rows })
    }
    const old = readPoints(this.ctx.carry), sum = new Map(P.map((p, i) => [p.id, (old.get(p.id) ?? 0) + (i === s.win ? gain : 0)]))
    const o = P.map((_, i) => i).sort((a, b) => sum.get(P[b].id)! - sum.get(P[a].id)! || left[a] - left[b]), last = this.leg === LEGS - 1
    this.ctx.end({
      title: last ? msg('{0} thắng chung cuộc!', P[o[0]].name) : msg('Ván {0}/{1}: {2} thắng', this.leg + 1, LEGS, P[s.win].name),
      rows: o.map((i, k) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail: msg('{0} điểm (+{1})', sum.get(P[i].id)!, i === s.win ? gain : 0) })),
      ...(!last && { next: { leg: String(this.leg + 1) }, nextText: 'Ván tiếp theo', carry: packPoints(sum) }),
    })
  }
}
