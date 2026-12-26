import { ladderEnd, ladderWon, ladderRules, ladderSkill, msg, onLadder, packPoints, readPoints, round, shuffle, type GameEvent, type HostCtx } from '@arcade/sdk'
import { CardSim, deck52, rankOf } from '@arcade/cards'
import { beats, costOf, instant, isBomb, kindOf, moves, plan, sorted, TABLES, TWO, type Combo } from './rules'

/** deal: chia; turn: chờ đánh; move: bài đang bay; sweep: gom bài, hết vòng; over: hết ván. */
export type Phase = 'deal' | 'turn' | 'move' | 'sweep' | 'over'
export interface Seat { id: string; n: number; passed: boolean; /** Hạng về, 0 là chưa. */ rank: number; cong: boolean; pts: number; hand?: number[] }
export interface TLGame {
  phase: Phase; t: number; turn: number; time: number; seats: Seat[]
  /** Bài trên bàn của vòng này. g: lượt đánh thứ mấy, j/m: lá thứ j trong m lá. */
  pile: { k: number; c: number; s: number; g: number; j: number; m: number }[]
  on: { cards: number[]; s: number } | null; /** Lá bắt buộc có trong lượt đánh đầu tiên. */ must: number; white: string; win: number; ev: GameEvent[]
}
const PRIZE: Record<number, number[]> = { 2: [2, -2], 3: [2, 0, -2], 4: [3, 1, -1, -3] }
const LEGS = 5

export class TLSim extends CardSim<TLGame> {
  state: TLGame
  private hands: number[][]
  private k = 0
  private g = 0
  private next = 0
  private rev = 0
  /** Điểm chặt đang dồn trong vòng, tính cho người chặt cuối cùng. */
  private pot = { v: 0, from: -1, to: -1 }
  private out: number[] = []
  private leg: number
  private done = false
  private north: boolean

  constructor(ctx: HostCtx) {
    const o = ladderRules(ctx.options, TABLES)
    super({ ...ctx, options: o })
    this.skill = ladderSkill(o, TABLES)
    this.north = o.law === 'bac'
    this.leg = ctx.options.set === '5' && !onLadder(o) ? Math.min(LEGS - 1, Number(ctx.options.leg) || 0) : -1
    const d = shuffle(this.r, deck52())
    this.hands = ctx.players.map(() => sorted(d.splice(0, 13)))
    // Ván sau người thắng ván trước đi trước, không cần lá thấp nhất
    const old = readPoints(ctx.carry), lead = ctx.players.findIndex((p) => old.has('@' + p.id)), low = Math.min(...this.hands.flat())
    const first = lead >= 0 ? lead : this.hands.findIndex((h) => h.includes(low))
    this.state = {
      phase: 'deal', t: 0, turn: first, time: 0, seats: ctx.players.map((p) => ({ id: p.id, n: 13, passed: false, rank: 0, cong: false, pts: 0 })),
      pile: [], on: null, must: lead >= 0 ? -1 : low, white: '', win: -1, ev: this.ev.list,
    }
    this.ev.push('deal')
  }
  private live = (i: number) => !this.state.seats[i].rank && !this.state.seats[i].cong
  private begin(i: number) {
    const s = this.state
    s.turn = i; s.time = this.limit; this.rev++
    this.go('turn')
    this.who[i].think = 0.8 + this.r() * 1.2
    this.ping(i, [60, 60, 120], 'item')
  }
  private combo() { return this.state.on && kindOf(this.state.on.cards, this.north) }
  /** Bốn đôi thông được chặt ngay, không cần tới lượt hay còn vòng. */
  private jump(i: number, k: Combo) { const on = this.combo(); return !!on && k.t === 'pairs' && k.n >= 8 && this.live(i) && this.state.on!.s !== i && beats(k, on, this.north) }
  private play(i: number, cards: number[]) {
    const s = this.state, h = this.hands[i], k = kindOf(cards, this.north), on = this.combo()
    if (!k || !cards.every((c) => h.includes(c))) return false
    if (s.turn !== i && !this.jump(i, k)) return false
    if (on ? !beats(k, on, this.north) : s.must >= 0 && !cards.includes(s.must)) return false
    const chop = on && isBomb(k) && (isBomb(on) || rankOf(on.top) === TWO)
    if (chop) { this.pot = { v: this.pot.v + costOf(s.on!.cards), from: s.on!.s, to: i }; this.ev.push('chop', { a: s.seats[i].id, b: s.seats[s.on!.s].id }); this.ping(s.on!.s, [250, 80, 250], 'hurt') }
    this.hands[i] = h.filter((c) => !cards.includes(c))
    const c = sorted(cards)
    this.g++
    s.pile.push(...c.map((x, j) => ({ k: ++this.k, c: x, s: i, g: this.g, j, m: c.length })))
    s.on = { cards: c, s: i }; s.must = -1; s.turn = i
    s.seats[i].n = this.hands[i].length; s.seats[i].passed = false
    this.ev.push('play', { a: s.seats[i].id, b: k.t })
    if (!this.hands[i].length) {
      if (!this.out.length) {
        s.win = i
        // Người đầu tiên về mà ai chưa đánh lá nào thì cóng, thua luôn
        s.seats.forEach((q, j) => { if (j !== i && this.hands[j].length === 13) { q.cong = true; this.ev.push('cong', { a: q.id }) } })
      }
      this.out.push(i); s.seats[i].rank = this.out.length
      this.ev.push('out', { a: s.seats[i].id, b: this.out.length })
    }
    this.go('move')
    return true
  }
  private pass(i: number) { this.state.seats[i].passed = true; this.ev.push('pass', { a: this.state.seats[i].id }); this.go('move') }
  protected cmd(i: number, d: any) {
    const s = this.state
    if (s.phase !== 'turn') return
    if (d.a === 'play' && Array.isArray(d.c)) { if (s.turn !== i || d.r === this.rev) this.play(i, d.c.map(Number)) } else if (d.a === 'pass' && s.turn === i && d.r === this.rev && s.on) this.pass(i)
  }
  private advance() {
    const s = this.state, n = s.seats.length, alive = s.seats.map((_, i) => i).filter(this.live)
    if (alive.length <= 1) { this.settle(); return this.end() }
    for (let k = 1; k <= n; k++) { const j = (s.turn + k) % n; if (this.live(j) && !s.seats[j].passed && j !== s.on!.s) return this.begin(j) }
    this.settle()
    this.ev.push('sweep')
    this.next = s.on!.s
    while (!this.live(this.next)) this.next = (this.next + 1) % n
    this.go('sweep')
  }
  private settle() { const p = this.pot, q = this.state.seats; if (p.v) { q[p.from].pts -= p.v; q[p.to].pts += p.v } this.pot = { v: 0, from: -1, to: -1 } }
  private end() {
    const s = this.state, n = s.seats.length
    const rest = s.seats.map((_, i) => i).filter((i) => !s.seats[i].rank).sort((a, b) => Number(s.seats[a].cong) - Number(s.seats[b].cong) || this.hands[a].length - this.hands[b].length)
    for (const i of rest) { this.out.push(i); s.seats[i].rank = this.out.length }
    this.out.forEach((i, k) => (s.seats[i].pts += s.white ? (k ? -3 : 3 * (n - 1)) : PRIZE[n][k]))
    if (!s.white) for (const i of rest) {
      // Thối heo, thối hàng trả cho người về nhất; cóng trả thêm 3
      const h = this.hands[i], bombs = plan(h, this.north).filter((m) => m.length > 3 && isBomb(kindOf(m, this.north)!)), v = costOf(h.filter((c) => rankOf(c) === TWO && !bombs.flat().includes(c))) + bombs.reduce((a, m) => a + costOf(m), 0) + (s.seats[i].cong ? 3 : 0)
      s.seats[i].pts -= v; s.seats[this.out[0]].pts += v
    }
    s.win = this.out[0]
    s.seats.forEach((q, i) => (q.hand = [...this.hands[i]]))
    this.ev.push('win', { a: s.seats[s.win].id })
    this.go('over')
  }
  step(dt: number) {
    const s = this.state
    s.t += dt
    switch (s.phase) {
      case 'deal': if (s.t > 2.8) {
        const w = this.ctx.options.white === 'off' ? -1 : this.hands.findIndex((h) => instant(h))
        if (w >= 0) { s.white = instant(this.hands[w])!; this.out.push(w); s.seats[w].rank = 1; this.end() } else this.begin(s.turn)
      } break
      case 'turn': {
        s.time = Math.max(0, s.time - dt)
        const w = this.who[s.turn]
        if (this.auto(s.turn)) { if ((w.think -= dt) <= 0) this.brain(s.turn) } else if (s.time <= 0) { if (s.on) this.pass(s.turn); else this.brain(s.turn) }
        break
      }
      case 'move': if (s.t > 0.75) this.advance(); break
      case 'sweep': if (s.t > 0.9) { s.pile = []; s.on = null; s.seats.forEach((q) => (q.passed = false)); this.begin(this.next) } break
      case 'over': if (s.t > 6 && !this.done) { this.done = true; this.finish() }
    }
  }
  private brain(i: number) {
    const s = this.state, h = this.hands[i], on = this.combo(), pl = plan(h, this.north)
    const near = Math.min(...s.seats.filter((_, j) => j !== i && this.live(j)).map((q) => q.n)), val = (m: number[]) => m[m.length - 1]
    if (!on) {
      if (s.must >= 0) return void this.play(i, pl.find((m) => m.includes(s.must)) ?? [s.must])
      const plain = pl.filter((m) => !isBomb(kindOf(m, this.north)!) && rankOf(val(m)) < TWO)
      if (!plain.length) return void this.play(i, pl.sort((a, b) => val(b) - val(a))[0])
      // Người khác còn một lá thì tránh đánh lẻ, đành lẻ thì đánh lá to
      const safe = near === 1 ? plain.filter((m) => m.length > 1) : plain
      const m = safe.length ? safe.sort((a, b) => val(a) - a.length * 2 - (val(b) - b.length * 2))[0] : plain.sort((a, b) => val(b) - val(a))[0]
      return void this.play(i, m)
    }
    const all = moves(h, on, this.north).sort((a, b) => val(a) - val(b))
    // Máy dễ hay bỏ lượt hoặc đánh bừa một nước hợp lệ
    const wit = this.wit(i)
    if (!wit && this.r() < 0.4) { const any = all.filter((m) => !isBomb(kindOf(m, this.north)!)); if (this.r() < 0.5 || !any.length || !this.play(i, any[Math.floor(this.r() * any.length)])) this.pass(i); return }
    const key = (m: number[]) => sorted(m).join(), own = new Set(pl.map(key))
    const bomb = all.find((m) => isBomb(kindOf(m, this.north)!) && !isBomb(on)), last = all.find((m) => m.length === h.length)
    let m = last ?? all.find((x) => own.has(key(x)) && (rankOf(val(x)) < TWO || isBomb(kindOf(x, this.north)!)))
    if (!m && bomb) m = bomb
    const hot = near <= (wit > 1 ? 6 : 4) || h.length <= 6
    if (!m && (hot || rankOf(on.top) >= 10)) m = all.find((x) => own.has(key(x)))
    if (!m && (hot || this.r() < 0.2)) m = all.find((x) => !pl.some((p) => isBomb(kindOf(p, this.north)!) && p.some((c) => x.includes(c))))
    if (!m || !this.play(i, m)) this.pass(i)
  }
  hud(id: string) {
    const s = this.state, i = this.at(id)
    if (i < 0) return null
    const mine = s.phase === 'turn' && s.turn === i, q = s.seats[i], on = this.combo()
    return {
      phase: s.phase, turn: s.seats[s.turn].id, mine, hand: this.hands[i], on: s.on && { cards: s.on.cards, id: s.seats[s.on.s].id }, must: s.must, time: mine ? Math.ceil(s.time) : 0, r: this.rev, rank: q.rank, cong: q.cong, passed: q.passed, pts: s.phase === 'over' ? q.pts : null, white: s.white, north: this.north,
      jump: s.phase === 'turn' && !mine && !!on && moves(this.hands[i], on, this.north).some((m) => this.jump(i, kindOf(m, this.north)!)),
    }
  }
  snapshot(): TLGame { return { ...this.state, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-10) } }
  private finish() {
    const s = this.state, P = this.ctx.players, sg = (v: number) => (v > 0 ? '+' + v : String(v))
    const row = (i: number, k: number, detail: any) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail })
    if (onLadder(this.ctx.options)) return ladderEnd(this.ctx, TABLES, ladderWon(this.ctx, TABLES, this.out), this.out.map((i, k) => row(i, k, msg('{0} điểm', sg(s.seats[i].pts)))))
    if (this.leg < 0) return this.ctx.end({ title: s.white ? msg('{0} tới trắng!', P[s.win].name) : msg('{0} về nhất!', P[s.win].name), rows: this.out.map((i, k) => row(i, k, s.seats[i].cong ? msg('cóng, {0} điểm', sg(s.seats[i].pts)) : msg('{0} điểm', sg(s.seats[i].pts)))) })
    const old = readPoints(this.ctx.carry), sum = new Map(P.map((p, i) => [p.id, (old.get(p.id) ?? 0) + s.seats[i].pts])), last = this.leg === LEGS - 1
    const o = [...this.out].sort((a, b) => sum.get(P[b].id)! - sum.get(P[a].id)!)
    this.ctx.end({
      title: last ? msg('{0} thắng chung cuộc!', P[o[0]].name) : msg('Ván {0}/{1}: {2} thắng', this.leg + 1, LEGS, P[s.win].name),
      rows: o.map((i, k) => row(i, k, msg('{0} điểm ({1})', sum.get(P[i].id)!, sg(s.seats[i].pts)))),
      ...(!last && { next: { leg: String(this.leg + 1) }, nextText: 'Ván tiếp theo', carry: packPoints(new Map([...sum, ['@' + P[s.win].id, 1]])) }),
    })
  }
}
