import { isUs, ladderEnd, ladderRules, ladderSkill, ladderWon, msg, onLadder, pick, round, shuffle, type GameEvent, type HostCtx } from '@arcade/sdk'
import { CardSim } from '@arcade/cards'
import { decide, equity, type Look } from './bot'
import { bestCards, bigBlind, catOf, deckFor, EMOTES, handScore, holeCount, nameKey, pots, split, STYLES, TABLES, type Pot, type Style, type Variant } from './rules'

/** deal: chia bài; bet: đang tố; gather: gom chip; reveal: lật bài khi tất tay; board: mở bài chung; show: so bài; end: nghỉ giữa ván. */
export type Phase = 'deal' | 'bet' | 'gather' | 'reveal' | 'board' | 'show' | 'end' | 'over'
export type Act = '' | 'sb' | 'bb' | 'ante' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'fold' | 'muck' | 'show' | 'win'
export interface Seat {
  id: string; stack: number; /** Đang đặt trước mặt ở vòng này. */ bet: number; /** Tổng đã bỏ vào ván này. */ put: number
  folded: boolean; /** Hết chip (hoặc ngồi ngoài). */ out: boolean; allin: boolean; /** Số lá đang cầm. */ n: number
  /** Chỉ có khi đã lật cho cả bàn xem. */ cards?: number[]; act: Act; /** Phần thắng khi tất tay lật bài, phần trăm. */ eq?: number; style?: Style; won: number
}
export interface Result { seats: number[]; cards: number[]; name: string; amt: number; pot: number; pots: number }
export interface PKGame {
  phase: Phase; t: number; turn: number; time: number; hand: number; hands: number; variant: Variant; bb: number; sb: number; ante: number
  btn: number; sbPos: number; bbPos: number; board: number[]; seats: Seat[]; pot: number; pots: Pot[]; cur: number; minRaise: number; street: number; /** Đang chạy bài tất tay. */ allin: boolean; result: Result | null; seq: number; start: number; ev: GameEvent[]
}
const rest = { folded: false, allin: false, n: 0, act: '' as Act, won: 0, bet: 0, put: 0 }

export class PKSim extends CardSim<PKGame> {
  state: PKGame
  private holes: number[][] = []
  private deck: number[] = []
  /** Mức cược lúc mỗi người hành động gần nhất ở vòng này, -1 là chưa. */
  private acted: number[] = []
  private jobs: [number, () => void][] = []
  private wait = 0
  private done = false
  private lastAgg = -1
  private raises = 0
  private raised = new Set<number>()
  private pre: boolean[]
  private want: boolean[]
  private bank: number[]
  private buyins: number[]
  private busted: number[] = []
  private began: number[] = []
  private faced: number[]
  private gave: number[]
  private chat: number[]
  private clock = 0
  private fmt: 'tour' | 'free'
  private fast: boolean
  private anteOn: boolean

  constructor(ctx: HostCtx) {
    const o = ladderRules(ctx.options, TABLES)
    super({ ...ctx, options: o })
    this.skill = ladderSkill(o, TABLES)
    const n = ctx.players.length, variant = (o.variant ?? (o.mode === 'short' ? 'short' : o.mode === 'omaha' ? 'omaha' : 'holdem')) as Variant
    this.fmt = o.mode === 'free' ? 'free' : 'tour'
    this.fast = o.mode === 'fast' || o.speed === 'fast'
    this.anteOn = o.ante === 'on'
    const chips = Number(o.chips) || 1500, start = o.mode === 'fast' ? Math.round(chips / 3) : chips
    this.pre = Array(n).fill(false); this.want = Array(n).fill(false); this.bank = Array(n).fill(3); this.buyins = Array(n).fill(1); this.faced = Array(n).fill(0); this.gave = Array(n).fill(0); this.chat = Array(n).fill(-9)
    const shift = Math.floor(this.r() * STYLES.length)
    this.state = {
      phase: 'deal', t: 0, turn: -1, time: 0, hand: 0, hands: this.fmt === 'free' ? Number(o.hands) || 15 : 0, variant, bb: 20, sb: 10, ante: 0, btn: -1, sbPos: -1, bbPos: -1, board: [], pot: 0, pots: [], cur: 0, minRaise: 20, street: 0, allin: false, result: null, seq: 0, start, ev: this.ev.list,
      seats: ctx.players.map((p, i) => ({ id: p.id, stack: start, out: false, style: p.bot ? (o.crowd as Style) ?? STYLES[(i + shift) % STYLES.length] : undefined, ...rest })),
    }
    this.newHand()
  }

  // ----- tiện ích -----
  private live = () => this.state.seats.map((_, i) => i).filter((i) => !this.state.seats[i].out && !this.state.seats[i].folded)
  private able = (i: number) => { const q = this.state.seats[i]; return !q.out && !q.folded && !q.allin }
  private next(from: number, ok: (i: number) => boolean) { const n = this.state.seats.length; for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (ok(i)) return i } return -1 }
  private total = () => this.state.pot + this.state.seats.reduce((a, q) => a + q.bet, 0)
  /** Số còn phải bỏ thêm để theo. Không còn ai tố được nữa thì chỉ cần bằng người đặt nhiều nhất. */
  private toCall(i: number) {
    const s = this.state, q = s.seats[i]
    const alone = !s.seats.some((_, j) => j !== i && this.able(j))
    const cap = alone ? Math.min(s.cur, Math.max(0, ...s.seats.map((o, j) => (j !== i && !o.folded && !o.out ? o.bet : 0)))) : s.cur
    return Math.max(0, cap - q.bet)
  }
  private needs(i: number) { return this.able(i) && (this.toCall(i) > 0 || (this.acted[i] < 0 && this.state.seats.some((_, j) => j !== i && this.able(j)))) }
  private canRaise(i: number) {
    const s = this.state, q = s.seats[i], a = this.acted[i]
    // Tất tay thiếu không mở lại cược cho người đã hành động
    return q.stack > this.toCall(i) && (a < 0 || s.cur - a >= s.minRaise) && s.seats.some((_, j) => j !== i && this.able(j))
  }
  private limits(i: number) {
    const s = this.state, q = s.seats[i], all = q.bet + q.stack
    // Omaha đánh theo giới hạn pot
    const max = s.variant === 'omaha' ? Math.min(all, s.cur + this.total() + this.toCall(i)) : all
    return { min: Math.min(s.cur === 0 ? s.bb : s.cur + s.minRaise, max), max }
  }
  private pay(i: number, v: number, live = true) {
    const q = this.state.seats[i], x = Math.min(v, q.stack)
    q.stack -= x; q.put += x
    if (live) q.bet += x; else this.state.pot += x
    if (!q.stack) q.allin = true
    return x
  }

  // ----- một ván -----
  private blinds() {
    const s = this.state, h = s.hand - 1
    s.bb = this.fmt === 'free' ? 20 : this.ctx.options.mode === 'fast' ? 20 * 2 ** Math.floor(h / 4) : bigBlind(Math.floor(h / (this.fast ? 3 : 6)))
    s.sb = s.variant === 'short' ? 0 : s.bb / 2
    s.ante = s.variant === 'short' ? s.bb : this.anteOn ? Math.max(1, Math.round(s.bb / 8)) : 0
  }
  private rebuy(i: number) { const q = this.state.seats[i]; q.stack = this.state.start; q.out = false; this.buyins[i]++; this.want[i] = false; this.ev.push('rebuy', { a: q.id }) }
  private newHand() {
    const s = this.state, n = s.seats.length, was = s.bb
    if (this.fmt === 'free') {
      s.seats.forEach((q, i) => { if (!q.stack && (this.auto(i) || this.want[i])) this.rebuy(i) })
      if (s.seats.filter((q) => q.stack > 0).length < 2) s.seats.forEach((q, i) => { if (!q.stack) this.rebuy(i) })
    }
    s.hand++
    this.blinds()
    if (s.hand > 1 && s.bb > was) this.ev.push('level', { a: s.bb })
    s.seats = s.seats.map((q) => ({ id: q.id, stack: q.stack, style: q.style, out: !q.stack, ...rest }))
    this.began = s.seats.map((q) => q.stack)
    const alive = (i: number) => !s.seats[i].out, count = s.seats.filter((q) => !q.out).length
    // Nút chia: mù lớn luôn tiến một người, mù nhỏ và nút đi theo sau, có thể rơi vào ghế trống (nút chết)
    if (s.btn < 0) {
      s.btn = this.next(Math.floor(this.r() * n), alive)
      s.sbPos = count === 2 ? s.btn : this.next(s.btn, alive)
      s.bbPos = this.next(s.sbPos, alive)
    } else if (s.variant === 'short') s.btn = s.sbPos = s.bbPos = this.next(s.btn, alive)
    else {
      const bb = this.next(s.bbPos, alive)
      if (count === 2) s.sbPos = s.btn = this.next(bb, alive)
      else { const sb = s.bbPos, btn = s.sbPos; s.sbPos = sb; s.btn = btn === bb || btn === sb ? (sb + n - 1) % n : btn }
      s.bbPos = bb
    }
    this.deck = shuffle(this.r, deckFor(s.variant))
    this.holes = s.seats.map(() => [])
    s.board = []; s.pot = 0; s.pots = []; s.street = 0; s.allin = false; s.result = null; s.turn = -1; s.minRaise = s.bb; s.seq++
    this.acted = s.seats.map(() => -1); this.lastAgg = -1; this.raises = 0; this.raised.clear(); this.pre.fill(false)
    // Ante là tiền chết vào thẳng pot, đặt trước mù
    if (s.ante) s.seats.forEach((q, i) => { if (!q.out) { this.pay(i, s.ante, false); q.act = 'ante' } })
    const post = (i: number, v: number, act: Act) => { if (v && i >= 0 && !s.seats[i].out) { const x = this.pay(i, v); s.seats[i].act = act; this.ev.push('post', { a: s.seats[i].id, b: x }) } }
    if (s.variant === 'short') post(s.btn, s.bb, 'bb')
    else { if (s.sbPos !== s.bbPos) post(s.sbPos, s.sb, 'sb'); post(s.bbPos, s.bb, 'bb') }
    s.cur = s.bb
    for (let k = 0; k < holeCount(s.variant); k++) for (let j = 1; j <= n; j++) { const i = (s.btn + j) % n; if (alive(i)) { this.holes[i].push(this.deck.pop()!); s.seats[i].n = this.holes[i].length } }
    this.ev.push('hand', { a: s.hand })
    this.go('deal')
  }
  private street() {
    const s = this.state
    if (s.street) {
      s.cur = 0; s.minRaise = s.bb; this.acted.fill(-1); this.raises = 0; this.lastAgg = -1
      for (const q of s.seats) if (!q.folded && !q.allin) q.act = ''
    }
    const from = s.street ? s.btn : s.variant === 'short' ? s.btn : s.bbPos, i = this.next(from, (j) => this.needs(j))
    if (i < 0 || (s.street && s.seats.filter((_, j) => this.able(j)).length < 2)) return this.endStreet()
    this.go('bet'); this.setTurn(i)
  }
  private setTurn(i: number) {
    const s = this.state, us = s.seats.some((q, j) => !q.out && !this.who[j].bot)
    s.turn = i; s.time = this.limit; s.seq++
    this.who[i].think = us || this.ctx.players.every((p) => p.bot) ? 0.7 + this.r() * (this.toCall(i) > s.bb * 6 ? 2.6 : 1.3) : 0.3
    this.ping(i, [60, 60, 120], 'item')
  }
  /** Thực hiện một hành động của người đang tới lượt. Trả về false nếu không hợp lệ. */
  private act(i: number, a: string, to = 0) {
    const s = this.state, q = s.seats[i], call = this.toCall(i)
    if (s.phase !== 'bet' || s.turn !== i) return false
    let kind: Act, paid = 0
    if (call > 0) this.faced[i]++
    if (a === 'fold') { q.folded = true; kind = 'fold'; if (call > 0) this.gave[i]++ }
    else if (a === 'check') { if (call > 0) return false; kind = 'check' }
    else if (a === 'call' || (a === 'raise' && Number.isFinite(to) && Math.min(to, q.bet + q.stack) <= s.cur)) { if (!call) return false; paid = this.pay(i, call); kind = q.allin ? 'allin' : 'call' }
    else if (a === 'raise') {
      if (!this.canRaise(i)) return false
      const { min, max } = this.limits(i), t = Math.min(max, Math.floor(to))
      if (!Number.isFinite(t) || t <= s.cur || (t < min && t !== q.bet + q.stack)) return false
      const up = t - s.cur, full = up >= s.minRaise
      kind = s.cur === 0 ? 'bet' : 'raise'
      paid = this.pay(i, t - q.bet); s.cur = t
      if (q.allin) kind = 'allin'
      if (full) s.minRaise = up
      else if (q.allin) this.ev.push('short', { a: q.id })
      this.lastAgg = i; this.raises++; this.raised.add(i)
    } else return false
    this.acted[i] = s.cur
    q.act = kind
    s.seq++
    this.ev.push(kind, { a: q.id, b: paid })
    this.after(i)
    return true
  }
  private after(i: number) {
    const nx = this.live().length > 1 ? this.next(i, (j) => this.needs(j)) : -1
    if (nx < 0) this.endStreet(); else this.setTurn(nx)
  }
  private endStreet() {
    const s = this.state
    s.turn = -1; s.seq++
    // Phần cược không ai theo thì trả lại
    const top = [...s.seats.keys()].sort((a, b) => s.seats[b].bet - s.seats[a].bet), over = s.seats[top[0]].bet - (s.seats[top[1]]?.bet ?? 0)
    if (over > 0) { const q = s.seats[top[0]]; q.bet -= over; q.put -= over; q.stack += over; q.allin = false; this.ev.push('return', { a: q.id, b: over }) }
    const bets = s.seats.reduce((a, q) => a + q.bet, 0)
    s.pot += bets
    s.seats.forEach((q) => (q.bet = 0))
    s.pots = pots(s.seats.map((q) => q.put), s.seats.map((q) => q.folded || q.out))
    if (bets) this.ev.push('collect', { a: s.pot })
    this.go('gather')
  }
  private advance() {
    const s = this.state, live = this.live()
    if (live.length === 1) return this.uncontested(live[0])
    if (s.street === 3) return this.showdown()
    if (!s.allin && live.filter((i) => !s.seats[i].allin).length <= 1) {
      // Không còn ai tố được: mọi tay còn lại lật ngửa rồi mới chạy bài
      s.allin = true
      for (const i of live) s.seats[i].cards = [...this.holes[i]]
      this.odds()
      this.ev.push('expose')
      return this.go('reveal')
    }
    this.board()
  }
  private board() {
    const s = this.state
    s.street++
    const k = s.street === 1 ? 3 : 1
    for (let i = 0; i < k; i++) s.board.push(this.deck.pop()!)
    if (s.allin) this.odds()
    this.ev.push('board', { a: s.street })
    this.go('board')
  }
  /** Phần thắng của các tay đang ngửa. Chỉ dựa trên bài đã lộ, không đụng bài đã bỏ. */
  private odds() {
    const s = this.state, live = this.live(), known = new Set([...s.board, ...live.flatMap((i) => this.holes[i])]), deck = deckFor(s.variant).filter((c) => !known.has(c)), need = 5 - s.board.length, win = live.map(() => 0), short = s.variant === 'short'
    let n = 0
    const one = (b: number[]) => {
      const sc = live.map((i) => (s.variant === 'omaha' ? handScore(this.holes[i], b, 'omaha') : handScore(this.holes[i], b, short ? 'short' : 'holdem'))), top = Math.max(...sc), ties = sc.filter((x) => x === top).length
      sc.forEach((x, k) => { if (x === top) win[k] += 1 / ties })
      n++
    }
    if (!need) one(s.board)
    else if (need === 1) for (const c of deck) one([...s.board, c])
    else if (need === 2 && s.variant !== 'omaha') for (let a = 0; a < deck.length; a++) for (let b = a + 1; b < deck.length; b++) one([...s.board, deck[a], deck[b]])
    else {
      const iters = s.variant === 'omaha' ? 300 : 1500
      for (let t = 0; t < iters; t++) { for (let k = 0; k < need; k++) { const j = k + Math.floor(this.r() * (deck.length - k)); [deck[k], deck[j]] = [deck[j], deck[k]] } one([...s.board, ...deck.slice(0, need)]) }
    }
    live.forEach((i, k) => (s.seats[i].eq = Math.round((win[k] / n) * 100)))
  }
  private uncontested(w: number) {
    const s = this.state, q = s.seats[w], amt = s.pot
    q.stack += amt; q.won = amt; q.act = 'win'; s.pot = 0; s.pots = []
    s.result = { seats: [w], cards: [], name: '', amt, pot: 0, pots: 1 }
    this.ev.push('win', { a: q.id, b: amt })
    this.ping(w, [40, 40, 120], 'win')
    this.botChat(w, amt > s.bb * 8 ? 2 : -1)
    this.endHand()
  }
  private showdown() {
    const s = this.state, live = this.live(), list = pots(s.seats.map((q) => q.put), s.seats.map((q) => q.folded || q.out))
    const sc = s.seats.map((_, i) => (live.includes(i) ? handScore(this.holes[i], s.board, s.variant) : -1))
    // Người tố cuối ở vòng river lật trước, không có thì người đầu tiên bên trái nút
    const first = this.lastAgg >= 0 && live.includes(this.lastAgg) ? this.lastAgg : this.next(s.btn, (i) => live.includes(i))
    const n = s.seats.length, order = [...live].sort((a, b) => ((a - first + n) % n) - ((b - first + n) % n))
    const shown: number[] = []
    this.jobs = []
    for (const i of order) {
      // Thua chắc mọi pot mình được tranh thì úp bài, không phải lộ
      const must = s.allin || list.some((p) => p.who.includes(i) && !shown.some((j) => p.who.includes(j) && sc[j] > sc[i]))
      if (must) shown.push(i)
      if (s.allin) continue
      this.jobs.push([0.75, () => {
        const q = s.seats[i]
        if (must) { q.cards = [...this.holes[i]]; q.act = 'show'; this.ev.push('show', { a: q.id, b: nameKey(sc[i], s.variant === 'short') }) } else { q.act = 'muck'; q.n = 0; this.ev.push('muck', { a: q.id }) }
      }])
    }
    // Chia từ pot phụ cuối cùng về pot chính
    for (let k = list.length - 1; k >= 0; k--) this.jobs.push([k === list.length - 1 ? 1 : 2.4, () => {
      const p = list[k], top = Math.max(...p.who.map((i) => sc[i])), win = p.who.filter((i) => sc[i] === top), cards = new Set(win.flatMap((i) => bestCards(this.holes[i], s.board, s.variant).cards))
      for (const [i, v] of split(p.amt, win, s.btn, n)) {
        const q = s.seats[i]
        q.stack += v; q.won += v; q.act = 'win'; s.pot -= v
        this.ev.push('win', { a: q.id, b: v })
        this.ping(i, [40, 40, 40, 40, 160], 'win')
      }
      s.pots = list.slice(0, k)
      s.result = { seats: win, cards: [...cards], name: nameKey(top, s.variant === 'short'), amt: p.amt, pot: k, pots: list.length }
      if (catOf(top, s.variant === 'short') >= 6) this.ev.push('monster', { a: s.seats[win[0]].id })
      if (k === 0) { for (const i of live) if (!win.includes(i) && !s.seats[i].won) this.ping(i, 250, 'lose'); this.botChat(win[0], p.amt > s.bb * 10 ? 5 : -1) }
    }])
    this.wait = 0.4
    this.go('show')
  }
  private botChat(winner: number, k: number) {
    if (k >= 0 && this.who[winner].bot && this.r() < 0.5) this.say(winner, this.r() < 0.5 ? 2 : 0)
    const sore = this.state.seats.findIndex((q, i) => i !== winner && this.who[i].bot && !q.folded && !q.out && q.put > this.state.bb * 8)
    if (sore >= 0 && this.r() < 0.4) this.say(sore, pick(this.r, [3, 1, 5]))
  }
  private say(i: number, k: number) {
    if (this.clock - this.chat[i] < 2.5 || !EMOTES[k]) return
    this.chat[i] = this.clock
    this.ev.push('emote', { a: this.state.seats[i].id, b: k })
  }
  private endHand() {
    const s = this.state
    const gone = s.seats.map((q, i) => i).filter((i) => !s.seats[i].out && !s.seats[i].stack).sort((a, b) => this.began[a] - this.began[b])
    for (const i of gone) { if (this.fmt === 'tour') this.busted.push(i); this.ev.push('bust', { a: s.seats[i].id }); this.ping(i, 400, 'lose') }
    s.turn = -1; s.seq++
    this.go('end')
  }
  private over() {
    const s = this.state
    if (this.fmt === 'free') return s.hand >= s.hands
    return s.seats.filter((q) => q.stack > 0).length < 2 || (onLadder(this.ctx.options) && !s.seats.some((q, i) => q.stack > 0 && isUs(this.ctx, i)))
  }

  // ----- vòng lặp -----
  protected cmd(i: number, d: any) {
    const s = this.state, q = s.seats[i]
    if (d.a === 'emote') return this.say(i, d.v)
    if (d.a === 'rebuy') { if (this.fmt === 'free' && !q.stack) { this.want[i] = true; this.ev.push('want', { a: q.id }) } return }
    if (d.a === 'pre') { if (!q.folded && !q.out && !q.allin) this.pre[i] = !this.pre[i]; return }
    if (d.a === 'show') { if (s.phase === 'end' && s.result?.seats[0] === i && !q.cards && !q.folded) { q.cards = [...this.holes[i]]; q.act = 'show'; this.ev.push('show', { a: q.id, b: '' }) } return }
    if (d.r !== s.seq) return
    if (d.a === 'time') { if (s.turn === i && this.bank[i] > 0) { this.bank[i]--; s.time += 30; this.ev.push('time', { a: q.id }) } return }
    this.act(i, d.a, Number(d.v))
  }
  private botMove(i: number) {
    const s = this.state, q = s.seats[i], { min, max } = this.limits(i), n = s.seats.length, live = this.live()
    // Vị trí: ai hành động càng muộn sau flop thì càng gần 1
    const rank = (j: number) => (j - s.btn - 1 + n) % n, pos = live.length > 1 ? live.filter((j) => rank(j) < rank(i)).length / (live.length - 1) : 1
    const foes = live.filter((j) => j !== i)
    const look: Look = {
      variant: s.variant, hole: this.holes[i], board: s.board, foes: foes.length, raisers: foes.filter((j) => this.raised.has(j)).length, toCall: this.toCall(i), pot: this.total(), stack: q.stack, bet: q.bet, bb: s.bb, minTo: min, maxTo: max, canRaise: this.canRaise(i), pos, raises: this.raises,
    }
    const folds = foes.reduce((a, j) => a + (this.gave[j] + 2) / (this.faced[j] + 5), 0) / Math.max(1, foes.length)
    const m = decide(look, q.style ?? 'calm', this.wit(i), this.r, folds)
    if (!this.act(i, m.a, m.to)) this.act(i, this.toCall(i) ? 'call' : 'check')
  }
  step(dt: number) {
    const s = this.state
    s.t += dt; this.clock += dt
    switch (s.phase) {
      case 'deal': if (s.t > 1.5 + s.seats.length * 0.1) this.street(); break
      case 'bet': {
        const i = s.turn, w = this.who[i]
        s.time = Math.max(0, s.time - dt)
        if (this.pre[i] && s.t > 0.35) { this.pre[i] = false; this.act(i, this.toCall(i) ? 'fold' : 'check') }
        else if (this.auto(i)) { if ((w.think -= dt) <= 0) this.botMove(i) }
        else if (s.time <= 0) this.act(i, this.toCall(i) ? 'fold' : 'check')
        break
      }
      case 'gather': if (s.t > (s.allin ? 0.3 : 0.75)) this.advance(); break
      case 'reveal': if (s.t > 2.4) this.board(); break
      case 'board': if (s.t > (s.allin ? [2, 2.4, 3][s.street - 1] : 1.1)) this.street(); break
      case 'show':
        if ((this.wait -= dt) > 0) break
        if (this.jobs.length) { const [d, f] = this.jobs.shift()!; f(); this.wait = this.jobs.length ? this.jobs[0][0] : d >= 1 ? 2.6 : 1 }
        else this.endHand()
        break
      case 'end': {
        const waiting = this.fmt === 'free' && s.seats.some((q, i) => !q.stack && !this.auto(i) && !this.want[i])
        if (s.t < (waiting ? 6 : s.allin || s.board.length === 5 ? 2.8 : 2.4)) break
        if (this.over()) { this.ev.push('over', { a: s.seats[this.order()[0]].id }); this.go('over') } else this.newHand()
        break
      }
      case 'over': if (s.t > 3 && !this.done) { this.done = true; this.finish() }
    }
  }
  hud(id: string) {
    const s = this.state, i = this.at(id)
    if (i < 0) return null
    const q = s.seats[i], h = this.holes[i] ?? [], mine = s.phase === 'bet' && s.turn === i, call = s.phase === 'bet' ? this.toCall(i) : 0
    const lim = this.limits(i), short = s.variant === 'short'
    const best = h.length && s.board.length >= 3 ? bestCards(h, s.board, s.variant) : null
    const name = best ? nameKey(best.score, short) : s.variant !== 'omaha' && h.length === 2 && (h[0] >> 2) === (h[1] >> 2) ? 'Một đôi' : ''
    return {
      phase: s.phase, mine, turn: s.turn >= 0 ? s.seats[s.turn].id : '', time: mine ? Math.ceil(s.time) : 0, r: s.seq, variant: s.variant, hand: s.hand, hands: s.hands,
      hole: q.n || q.cards ? h : [], name, used: best?.cards ?? [], board: s.board, stack: q.stack, bet: q.bet, call: Math.min(call, q.stack), pot: this.total(), cur: s.cur,
      min: lim.min, max: lim.max, raise: mine && this.canRaise(i), allinOk: lim.max === q.bet + q.stack, bb: s.bb, sb: s.sb, ante: s.ante,
      folded: q.folded, out: q.out || (!q.stack && !q.allin), allin: q.allin, pos: s.btn === i ? 'D' : s.variant === 'short' ? '' : s.sbPos === i ? 'SB' : s.bbPos === i ? 'BB' : '',
      rebuy: this.fmt === 'free' && !q.stack && s.phase !== 'over', want: this.want[i], show: s.phase === 'end' && s.result?.seats[0] === i && !q.cards && !q.folded && q.won > 0, shown: !!q.cards, won: q.won, pre: this.pre[i], bank: this.bank[i],
    }
  }
  snapshot(): PKGame { return { ...this.state, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-24) } }
  /** Xếp hạng từ nhất xuống: còn chip trước, ai bị loại sau đứng trên. */
  private order() {
    const s = this.state, net = (i: number) => s.seats[i].stack - this.buyins[i] * s.start
    const all = s.seats.map((_, i) => i)
    if (this.fmt === 'free') return all.sort((a, b) => net(b) - net(a))
    return all.sort((a, b) => s.seats[b].stack - s.seats[a].stack || this.busted.indexOf(b) - this.busted.indexOf(a))
  }
  private finish() {
    const s = this.state, P = this.ctx.players, o = this.order()
    const rows = o.map((i, k) => {
      const net = s.seats[i].stack - this.buyins[i] * s.start
      return { id: P[i].id, name: P[i].name, color: P[i].color, rank: k + 1, detail: this.fmt === 'free' ? msg('{0} chip ({1})', s.seats[i].stack, (net > 0 ? '+' : '') + net) : s.seats[i].stack ? msg('{0} chip', s.seats[i].stack) : msg('Đã bị loại') }
    })
    if (onLadder(this.ctx.options)) return ladderEnd(this.ctx, TABLES, ladderWon(this.ctx, TABLES, o), rows)
    this.ctx.end({ title: msg('{0} thắng!', P[o[0]].name), rows })
  }
}
