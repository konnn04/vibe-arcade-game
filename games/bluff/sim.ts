import { EventLog, isUs, ladderEnd, ladderRules, ladderSkill, ladderWon, msg, onLadder, pick, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { brain, type Move } from './brain'
import { bombs, BOSS, CELLS, deckOf, DISH, doorOf, FATE, HOUSE, isCards, isDice, isTrue, isWild, LINES, OT, POT, power, rankName, ROUNDS, SLAM, SOULS, TABLES, timCell, WIN_PTS, type Play, type Soul } from './rules'

export type ActKind = 'deal' | 'play' | 'call' | 'show' | 'gun' | 'roll' | 'bid' | 'lift' | 'drink' | 'ante' | 'board' | 'bet' | 'duel' | 'pull' | 'claim' | 'nod' | 'open' | 'fate' | 'judge' | 'boast' | 'wheel' | 'bare' | 'slam'
/** Một việc đang diễn ra. a là người làm, b là người bị nhắm. h là lúc ngã ngũ, d là lúc xong. */
export interface Act {
  k: ActKind; d: number; h?: number; a: number; b?: number; n?: number; v?: number; cards?: number[]; ok?: boolean[]
  /** Người cùng làm một lúc: bắn, uống. */
  who?: number[]; to?: number[]; load?: number[]; hit?: boolean[]
  /** Lộ tật khi nói. */
  tell?: boolean; how?: string
}
/** act: đang diễn; turn: chờ một người; all: cả bàn cùng chọn; over: xong. */
export type Phase = 'act' | 'turn' | 'all' | 'over'
export interface Seat { id: string; alive: boolean; hp: number; /** Số ngăn còn lại trong ổ. */ left: number; n: number; cups: number; pts: number; bet: number; fold: boolean; peek: number; boast: number }
export interface BluffGame {
  play: Play; phase: Phase; t: number; turn: number; time: number; limit: number; round: number; act: Act | null; seats: Seat[]
  /** Món của bàn. */ table: number; pile: { by: number; n: number }[]
  bid: { by: number; n: number; f: number } | null; dice: number[][] | null
  board: number[]; hands: number[][] | null; all: boolean
  claim: { by: number; n: number } | null; reel: { i: number; c: number[] } | null
  cells: boolean[]; bets: number[] | null; sniff: number[] | null
  wait: boolean[]; /** Cả bàn đang chọn gì. */ ask: 'aim' | 'say' | 'bet' | null; maxHp: number; size: number; bul: number; cups: number; tim: number; win: number; titles: Text[]; ev: GameEvent[]
}
interface Mind { bot: boolean; auto: boolean; think: number; soul: Soul; chat: number; said: number }
export interface Stat { lies: number; clean: number; caught: number; calls: number; right: number; pulls: number; talk: number; out: number }
type Step = (Act & { on?: () => void }) | (() => void)

export class BluffSim implements GameHost<BluffGame> {
  state: BluffGame
  /** Tất cả thứ kín nằm trong biến riêng, chỉ trả qua hud. */
  hands: number[][] = []; last: { by: number; cards: number[] }[] = []; seen: number[] = []; dice: number[][] = []
  reels: number[][] = []; doors: number[] = []; tip = new Map<number, number[]>(); snif: number[] = []; swapped: boolean[] = []; swap: { i: number; opts: number[] } | null = null
  coward: boolean[] = []; again: boolean[] = []; stage = 0; aim: number[] = []; tells: number[] = []
  stats: Stat[]; skill: number; r: Rng; soul = (i: number) => this.m[i].soul
  private guns: boolean[][] = []; private m: Mind[]; private q: Step[] = []; private fired = false; private ev = new EventLog(); private had = new Map<string, number>()
  private key = 0; private onAll: (() => void) | null = null; private allKind: 'aim' | 'say' | 'bet' = 'aim'; private stock: number[] = []; private cell = 0; private owed: number[] = []; private acted: boolean[] = []; private done = false; private tellOn: boolean
  private ctx: HostCtx
  constructor(raw: HostCtx) {
    const o = ladderRules(raw.options, TABLES), n = raw.players.length, ctx = (this.ctx = { ...raw, options: o })
    this.r = rng(ctx.seed); this.skill = ladderSkill(o, TABLES); this.tellOn = o.tell !== 'off'
    const play = (o.play ?? (o.mode && o.mode !== 'ladder' ? o.mode : 'mon')) as Play, h = HOUSE[o.house] ?? HOUSE.std, hp = Number(o.lives) || 3
    this.m = ctx.players.map((p, i) => ({ bot: p.bot, auto: false, think: 0, soul: SOULS[(p.slot + i + ctx.seed) % SOULS.length], chat: 3 + this.r() * 8, said: -9 }))
    this.stats = ctx.players.map(() => ({ lies: 0, clean: 0, caught: 0, calls: 0, right: 0, pulls: 0, talk: 0, out: 99 }))
    this.state = {
      play, phase: 'act', t: 0, turn: Math.floor(this.r() * n), time: 0, limit: Number(o.time) || 30, round: 0, act: null, seats: ctx.players.map((p) => ({ id: p.id, alive: true, hp, left: h.size, n: 0, cups: h.cups, pts: 0, bet: 0, fold: false, peek: -1, boast: -1 })),
      table: -1, pile: [], bid: null, dice: null, board: [], hands: null, all: false, claim: null, reel: null, cells: [], bets: null, sniff: null, wait: ctx.players.map(() => false), ask: null, maxHp: hp, size: h.size, bul: h.bul, cups: h.cups, tim: h.tim, win: -1, titles: [], ev: this.ev.list,
    }
    for (let i = 0; i < n; i++) { this.load(i); this.hands.push([]); this.dice.push([]); this.reels.push([]) }
    this.coward = ctx.players.map(() => true); this.again = ctx.players.map(() => true)
    this.fresh(this.state.turn); this.pump()
  }

  /* ---------- Dây chuyền việc ---------- */
  private run(a: Act, on?: () => void) { this.q.push({ ...a, on }) }
  private then(f: () => void) { this.q.push(f) }
  private pump() {
    for (let x = this.q.shift(); x; x = this.q.shift()) {
      if (typeof x === 'function') { const n = this.q.length; const rest = this.q.splice(0, n); x(); this.q.push(...rest); if (this.state.phase !== 'act') return; continue }
      this.state.phase = 'act'; this.state.act = x; this.state.t = 0; this.fired = false; return
    }
  }
  private get s() { return this.state.seats }
  alive = () => this.s.flatMap((q, i) => (q.alive ? [i] : []))
  private after(i: number, ok: (i: number) => boolean = (j) => this.s[j].alive) { const n = this.s.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (ok(j)) return j } return i }
  private lv = 0
  private load(i: number) { const { size, bul } = this.state; this.guns[i] = shuffle(this.r, Array.from({ length: size }, (_, k) => k < bul)); this.s[i].left = size }
  private ping(i: number, v: number | number[], snd?: string) { if (this.m[i].bot) return; this.ctx.vibrate(this.s[i].id, v); if (snd) this.ctx.sound(this.s[i].id, snd) }
  private turn(i: number) {
    const s = this.state; s.phase = 'turn'; s.turn = i; s.t = 0; s.time = s.limit; s.act = null; this.key++
    this.m[i].think = 1.5 + this.r() * 2.2 + (this.r() < 0.18 ? 1.6 : 0); this.ping(i, [50, 50, 100], 'item')
  }
  private everyone(kind: 'aim' | 'say' | 'bet', who: number[], sec: number, f: () => void) {
    const s = this.state; s.phase = 'all'; s.t = 0; s.act = null; s.time = Math.min(s.limit, sec); this.key++; this.allKind = s.ask = kind; this.onAll = f
    s.wait = s.seats.map((_, i) => who.includes(i)); for (const i of who) { this.m[i].think = 1.2 + this.r() * 3; this.ping(i, [50, 50, 100], 'item') }
  }
  /** Tật khi nói xạo: hay lộ hơn khi xạo, nhưng người thật thà cũng có lúc bồn chồn. */
  private tell(lie: boolean, i: number) { const st = this.stats[i]; if (lie) st.lies++; return this.tellOn && this.r() < (lie ? (this.m[i].bot && this.skill > 1 ? 0.42 : 0.55) : 0.2) }

  /* ---------- Phạt ---------- */
  /** Cùng bóp cò. load: số viên trong ổ tám ngăn (xì tố). Trò luôn chừa lại một người. */
  private fire(shots: { a: number; b: number; load?: number }[], f: () => void) {
    if (!shots.length) return this.then(f)
    const hit = shots.map((x) => (x.load ? this.r() < Math.min(0.95, x.load / POT) : this.guns[x.a].shift()!))
    const hp = this.s.map((q) => (q.alive ? q.hp : 0)); shots.forEach((x, k) => { if (hit[k]) hp[x.b]-- })
    if (hp.every((v) => v <= 0)) { const k = hit.lastIndexOf(true); hit[k] = false; if (!shots[k].load) this.load(shots[k].a) }
    const h = 3 + this.r() * 0.9
    this.run({ k: 'gun', a: shots[0].a, b: shots[0].b, who: shots.map((x) => x.a), to: shots.map((x) => x.b), load: shots.map((x) => x.load ?? 0), hit, h, d: h + (hit.some(Boolean) ? 3.1 : 1.7) }, () => {
      shots.forEach((x, k) => {
        if (x.a === x.b && !hit[k]) this.stats[x.a].pulls++
        if (!x.load) { if (hit[k]) this.load(x.a); else this.s[x.a].left = this.guns[x.a].length }
        if (hit[k]) this.hurt(x.b); else this.ping(x.b, 30)
      })
      this.ev.push(hit.some(Boolean) ? 'bang' : 'click')
    })
    this.then(() => { if (!this.over()) f() })
  }
  private hurt(i: number) { const q = this.s[i]; if (!q.alive) return; q.hp--; this.heat(); this.ping(i, q.hp > 0 ? [300, 80, 200] : [600, 100, 600], 'hurt'); if (q.hp <= 0) this.kill(i) }
  /** Bàn nóng dần: cứ mất thêm số tim bằng nửa số người thì ổ đạn nạp thêm viên, ly ớt bớt đi, nón bớt ô tim. */
  private heat() {
    const s = this.state, lv = Math.min(3, Math.floor(this.s.reduce((a, q) => a + s.maxHp - Math.max(0, q.hp), 0) / this.s.length / 0.55)); if (lv <= this.lv) return
    this.lv = lv; s.bul = Math.min(s.size - 2, s.bul + 1); s.cups = 1; s.tim = Math.max(1, s.tim - 1)
    this.s.forEach((q, i) => { if (!q.alive) return; q.cups = 1; if (s.play !== 'to') this.load(i) }); this.ev.push('hot')
  }
  private kill(i: number) { const q = this.s[i]; q.alive = false; q.n = 0; q.hp = 0; q.fold = true; this.hands[i] = []; this.dice[i] = []; this.stats[i].out = this.s.filter((x) => x.alive).length }
  private sip(who: number[], f: () => void) {
    // Ai cũng ngã một lượt thì người còn nhiều sức nhất gượng lại
    const dead = who.map((i) => this.s[i].cups <= 1 && this.s[i].hp <= 1); if (dead.filter(Boolean).length === this.alive().length) dead[dead.length - 1] = false
    this.run({ k: 'drink', a: who[0], who, hit: dead, h: 2.7, d: dead.some(Boolean) ? 5.6 : 4.3 }, () => {
      who.forEach((i, k) => { const q = this.s[i]; q.cups--; this.ping(i, [120, 60, 120], 'gulp'); if (q.cups <= 0) { if (dead[k]) this.hurt(i); else { if (q.hp > 1) { q.hp--; this.heat() } q.cups = q.hp > 1 || this.state.maxHp > 1 ? this.state.cups : 1 } } })
      this.ev.push('sip')
    })
    this.then(() => { if (!this.over()) f() })
  }
  private fate(i: number, lose: number, f: () => void) {
    const tim = this.r() < this.state.tim / FATE, at = [...Array(FATE).keys()].filter((c) => tim === timCell(c, this.state.tim))
    this.run({ k: 'fate', a: i, v: pick(this.r, at), hit: [!tim], who: [i], h: 5.4, d: tim ? 7 : 8.4 }, () => {
      if (tim) { this.s[i].pts = Math.max(0, this.s[i].pts - lose); this.stats[i].pulls++; this.ping(i, 40, 'heal') } else this.hurt(i)
      this.ev.push(tim ? 'tim' : 'bang')
    })
    this.then(() => { if (!this.over()) f() })
  }
  private over() {
    const a = this.alive(); if (a.length > 1) return false
    this.finish(a[0]); return true
  }
  private finish(w: number) { const s = this.state; this.q.length = 0; s.phase = 'over'; s.t = 0; s.act = null; s.win = w; s.titles = this.titles(); this.ev.push('win', { a: s.seats[w].id }) }

  /* ---------- Mở vòng mới ---------- */
  private fresh(i: number) {
    const s = this.state, p = s.play; s.round++; if (!s.seats[i].alive) i = this.after(i); s.turn = i
    if (isCards(p)) this.cardRound(i); else if (isDice(p)) this.diceRound(i); else if (p === 'to') this.pokerRound(i); else if (p === 'may') this.slotTurn(i); else this.wheelRound()
  }
  private cardRound(i: number) {
    const s = this.state, p = s.play, al = this.alive(), keep = isWild(p) || p === 'dai', holds = al.filter((j) => this.hands[j].length)
    s.pile = []; this.last = []
    const again = keep && s.round > 1 && holds.length > 1
    if (!again) {
      const { deck, hand } = deckOf(p, al.length), sorts = isWild(p) ? 2 : p === 'dai' ? 4 : 3
      s.table = Math.floor(this.r() * sorts); shuffle(this.r, deck); this.seen = []
      this.hands = s.seats.map((q) => (q.alive ? deck.splice(0, hand).sort((a, b) => a - b) : []))
      if (p === 'ot' && al.length > 2) { const own = al.filter((j) => this.hands[j].includes(s.table)); if (own.length) { const h = this.hands[pick(this.r, own)]; h[h.indexOf(s.table)] = OT } }
    } else { s.table = Math.floor(this.r() * (p === 'dai' ? 4 : 2)); if (!this.hands[i].length) i = this.after(i, (j) => this.hands[j].length > 0) }
    this.count(); this.run({ k: 'deal', a: i, v: s.table, n: again ? 0 : 1, d: again ? 2.2 : 3.4 }); this.then(() => this.turn(i))
  }
  private count() { this.s.forEach((q, i) => (q.n = this.hands[i].length)) }
  /** Còn ai khác giữ bài không; không thì buộc phải bắt. */
  must = (i: number) => this.last.length > 0 && !this.s.some((_, j) => j !== i && this.hands[j].length)
  get loose() { return this.last.reduce((a, p) => a + p.cards.length, 0) }
  private playCards(i: number, idx: number[]) {
    const s = this.state, h = this.hands[i], cs = idx.map((k) => h[k]), max = isWild(s.play) ? 1 : 3
    if (this.must(i) || !cs.length || cs.length > max || new Set(idx).size !== idx.length || cs.some((c) => c === undefined) || (cs.includes(OT) && cs.length > 1)) return false
    this.hands[i] = h.filter((_, k) => !idx.includes(k)); this.count()
    if (s.play === 'loandai' && cs[0] === SLAM) {
      this.last = []; s.pile = []; this.run({ k: 'slam', a: i, cards: cs, d: 2.4 }); this.volley(() => this.fresh(this.after(i))); return true
    }
    const lie = cs.some((c) => c < 4 && !isTrue(c, s.table)); if (this.last.length) this.passed(this.last.at(-1)!)
    this.last.push({ by: i, cards: cs }); const tell = this.tell(lie, i); this.tells[i] = tell ? 1 : 0
    this.run({ k: 'play', a: i, n: cs.length, v: s.table, tell, d: 1.7 }, () => s.pile.push({ by: i, n: cs.length })); (this.q.at(-1) as Act).h = 0.55
    this.then(() => this.turn(this.after(i, (j) => this.s[j].alive && this.hands[j].length > 0))); return true
  }
  /** Lượt trước không ai bắt: nếu là xạo thì đã trót lọt. */
  private passed(p: { by: number; cards: number[] }) { if (p.cards.some((c) => c < 4 && !isTrue(c, this.state.table))) this.stats[p.by].clean++ }
  /** Cả bàn cùng chọn người rồi cùng bắn. */
  private volley(f: () => void) {
    this.then(() => { const al = this.alive(); this.aim = []; if (al.length === 2) { this.fire(al.map((a) => ({ a, b: al[0] === a ? al[1] : al[0] })), f); return }
      this.everyone('aim', al, 14, () => this.fire(al.map((a) => ({ a, b: this.aim[a] })), f)) })
  }
  private callCards(i: number, pot: boolean) {
    const s = this.state, p = this.last.at(-1); if (!p || p.by === i) return false
    const st = this.stats[i]; st.calls++; let cards = p.cards
    if (pot) { if (!(s.play === 'ot' || s.play === 'dai') || this.loose < 4) { st.calls--; return false } cards = this.last.flatMap((x) => x.cards).slice(-4) }
    const ok = cards.map((c) => isTrue(c, s.table)), hot = cards[0] === OT && !pot, wild = cards[0] === SLAM || cards[0] === BOSS, lie = !wild && ok.includes(false)
    if (lie && !pot) { st.right++; this.stats[p.by].caught++ } else if (!wild && !pot) this.passed(p)
    this.run({ k: 'call', a: i, b: p.by, how: pot ? 'pot' : 'lie', d: 1.8 }); this.run({ k: 'show', a: i, b: p.by, cards, ok, how: pot ? 'pot' : 'lie', h: 1.5, d: 3.4 + cards.length * 0.25 })
    this.seen.push(...cards)
    const all = (x: number) => this.alive().filter((j) => j !== x).map((j) => ({ a: j, b: j })), self = (x: number) => [{ a: x, b: x }]
    this.then(() => {
      if (pot) { const win = s.play === 'dai' ? !ok.includes(false) : !ok.includes(true); if (win) st.right++; const l = win ? this.after(i) : i; this.fire(win ? all(i) : self(i), () => this.fresh(l)) }
      else if (hot) this.fire(all(p.by), () => this.fresh(this.after(p.by)))
      else if (cards[0] === SLAM) this.volley(() => this.fresh(this.after(i)))
      else if (cards[0] === BOSS) this.then(() => { const others = this.alive().filter((j) => j !== p.by); const go = (b: number) => this.fire([{ a: p.by, b }], () => this.fresh(b)); this.aim = []; if (others.length === 1) go(others[0]); else this.everyone('aim', [p.by], 14, () => go(this.aim[p.by])) })
      else if (s.play === 'loan') this.fire([{ a: i, b: lie ? p.by : i }], () => this.fresh(lie ? p.by : i))
      else if (s.play === 'loandai' && lie) this.duel(p.by, i)
      else this.fire(self(lie ? p.by : i), () => this.fresh(lie ? p.by : i))
    })
    return true
  }
  /** Đấu cò: thay nhau tự bóp cò tới khi có tiếng nổ, kẻ xạo trước. */
  private duel(a: number, b: number) { const hp = this.s[a].hp; this.fire([{ a, b: a }], () => (this.s[a].alive && this.s[a].hp === hp ? this.duel(b, a) : this.fresh(b))) }

  /* ---------- Xúc xắc ---------- */
  private diceRound(i: number) {
    const s = this.state; s.bid = null; s.dice = null
    this.dice = s.seats.map((q) => (q.alive ? Array.from({ length: 5 }, () => 1 + Math.floor(this.r() * 6)).sort() : [])); s.seats.forEach((q, j) => (q.n = this.dice[j].length))
    this.run({ k: 'roll', a: i, d: 3.2 }); this.then(() => this.turn(i))
  }
  tally = (f: number) => this.dice.flat().filter((d) => d === f || (this.state.play === 'xxdo' && d === 1)).length
  private bid(i: number, n: number, f: number) {
    const s = this.state, b = s.bid, tot = this.dice.flat().length
    if (!Number.isInteger(n) || !Number.isInteger(f) || f < 1 || f > 6 || n < 1 || n > tot || (b && !(n > b.n || (n === b.n && f > b.f)))) return false
    const mine = this.dice[i].filter((d) => d === f || (s.play === 'xxdo' && d === 1)).length, lie = mine + Math.round((tot - this.dice[i].length) * (s.play === 'xxdo' ? 1 / 3 : 1 / 6)) < n
    if (b && this.tally(b.f) < b.n) this.stats[b.by].clean++
    const tell = this.tell(lie, i); this.tells[i] = tell ? 1 : 0; s.bid = { by: i, n, f }
    this.run({ k: 'bid', a: i, n, v: f, tell, d: 1.6 }); this.then(() => this.turn(this.after(i))); return true
  }
  private callDice(i: number, exact: boolean) {
    const s = this.state, b = s.bid; if (!b || b.by === i || (exact && s.play !== 'xxdo')) return false
    const c = this.tally(b.f), lie = c < b.n, st = this.stats[i]; st.calls++; if (exact ? c === b.n : lie) st.right++
    if (lie && !exact) this.stats[b.by].caught++
    this.run({ k: 'call', a: i, b: b.by, how: exact ? 'exact' : 'lie', d: 1.8 }); this.then(() => { s.dice = this.dice.map((d) => [...d]) })
    this.run({ k: 'lift', a: i, b: b.by, n: c, v: b.f, how: exact ? 'exact' : 'lie', ok: [exact ? c === b.n : lie], h: 2.4, d: 5 })
    const loser = exact ? i : lie ? b.by : i, who = exact && c === b.n ? this.alive().filter((j) => j !== i) : [loser]
    this.then(() => this.sip(who, () => this.fresh(who[0]))); return true
  }

  /* ---------- Xì tố ---------- */
  private pokerRound(i: number) {
    const s = this.state, d = (this.stock = shuffle(this.r, Array.from({ length: 52 }, (_, k) => k))); s.board = []; s.hands = null; s.all = false; this.stage = 0; this.swapped = s.seats.map(() => false); this.swap = null
    this.hands = s.seats.map((q) => { q.fold = !q.alive; q.bet = q.alive ? 1 + this.lv : 0; return q.alive ? d.splice(0, 2) : [] }); this.count(); this.acted = s.seats.map(() => false)
    this.run({ k: 'ante', a: i, d: 3.2 }); this.then(() => this.turn(i))
  }
  inHand = () => this.s.flatMap((q, i) => (q.alive && !q.fold ? [i] : []))
  private pokerNext(i: number) {
    const s = this.state, inn = this.inHand()
    if (inn.length < 2) { const w = inn[0]; this.fresh(this.after(w ?? i)); return }
    const todo = (j: number) => !s.seats[j].fold && s.seats[j].alive && !this.acted[j]
    if (inn.some(todo)) return this.turn(this.after(i, todo))
    if (this.stage < 2 || s.board.length < 5) {
      const first = this.after(s.turn, (j) => inn.includes(j)); this.stage++
      const n = s.board.length ? 5 - s.board.length : 3, cs = this.stock.splice(0, n); this.acted = s.seats.map(() => false)
      this.run({ k: 'board', a: first, cards: cs, d: 1.9 + n * 0.3 }, () => s.board.push(...cs)); (this.q.at(-1) as Act).h = 0.2
      this.then(() => (s.all ? this.pokerNext(i) : this.turn(first))); if (s.all) this.acted = s.seats.map(() => true); return
    }
    const val = s.seats.map((_, j) => (inn.includes(j) ? power([...this.hands[j], ...s.board]) : -1)), top = Math.max(...val), lose = inn.filter((j) => val[j] < top)
    s.hands = this.hands.map((h, j) => (inn.includes(j) ? [...h] : []))
    this.run({ k: 'duel', a: val.indexOf(top), how: rankName(top), ok: val.map((v) => v === top), h: 1.6, d: 5.4 })
    this.then(() => this.fire(lose.map((j) => ({ a: j, b: j, load: s.seats[j].bet })), () => this.fresh(this.after(val.indexOf(top)))))
  }
  private poker(i: number, a: string, d: any) {
    const s = this.state, q = s.seats[i]
    if (this.swap) { if (a !== 'take' || this.swap.opts[d.v] === undefined) return false; this.hands[i][this.swap.i] = this.swap.opts[d.v]; this.swap = null; this.key++; s.t = 0; this.m[i].think = 1.4; return true }
    if (a === 'swap') { if (this.swapped[i] || (d.v !== 0 && d.v !== 1)) return false; this.swapped[i] = true; this.swap = { i: d.v, opts: this.stock.splice(0, 4 - this.stage) }; this.key++; s.time = Math.max(s.time, 12); this.m[i].think = 1.6; this.ev.push('swap', { a: q.id }); return true }
    const eq = a === 'stay' || a === 'allin'
    if (a === 'allin' && (this.swapped[i] && this.acted.length && this.lastSwap === this.stage + ':' + i)) return false
    if (eq) {
      const big = a === 'allin' && !s.all; if (a === 'allin' && s.all) return false
      if (big) { s.all = true; this.acted = s.seats.map(() => false) }
      q.bet = s.all ? POT : q.bet + 1; this.acted[i] = true
      this.run({ k: 'bet', a: i, n: q.bet, how: big ? 'all' : 'stay', tell: big && this.tell(false, i), d: big ? 2.4 : 1.5 }); this.then(() => this.pokerNext(i)); return true
    }
    if (a === 'fold' || a === 'coward') {
      if (a === 'coward') { if (!this.coward[i]) return false; this.coward[i] = false }
      q.fold = true; this.run({ k: 'bet', a: i, how: a, d: 1.5 })
      if (a === 'coward') this.then(() => this.pokerNext(i)); else this.then(() => this.fire([{ a: i, b: i, load: q.bet }], () => this.pokerNext(i)))
      return true
    }
    return false
  }
  private lastSwap = ''

  /* ---------- Máy kéo ---------- */
  private pull(i: number) { this.reels[i] = Array.from({ length: 4 }, () => (this.r() < 0.42 ? 0 : 1 + Math.floor(this.r() * 4))); this.s[i].peek = this.reels[i][3] }
  hearts = (i: number) => this.reels[i].filter((c) => !c).length
  private slotTurn(i: number) { const s = this.state; s.claim = null; s.reel = null; s.seats[i].peek = -1; this.run({ k: 'pull', a: i, h: 2, d: 2.7 }, () => this.pull(i)); this.then(() => this.turn(i)) }
  private slot(i: number, a: string, d: any) {
    const s = this.state
    if (s.claim) {
      const c = s.claim, by = c.by, lie = this.hearts(by) < c.n
      if (a === 'trust') { if (lie) this.stats[by].clean++; this.run({ k: 'nod', a: i, b: by, n: c.n, d: 1.5 }, () => { s.seats[by].pts += c.n }); this.then(() => this.judge(by)); return true }
      if (a !== 'call') return false
      const st = this.stats[i]; st.calls++; if (lie) { st.right++; this.stats[by].caught++ }
      this.run({ k: 'call', a: i, b: by, how: 'lie', d: 1.8 }); this.then(() => { s.reel = { i: by, c: [...this.reels[by]] } }); this.run({ k: 'open', a: i, b: by, n: this.hearts(by), ok: [lie], h: 1.9, d: 4 }, () => { if (!lie) s.seats[by].pts += c.n })
      this.then(() => { s.reel = null; this.fate(lie ? by : i, c.n, () => this.judge(by)) }); return true
    }
    if (a === 'again') { if (!this.again[i]) return false; this.again[i] = false; s.seats[i].peek = -1; this.run({ k: 'pull', a: i, how: 'again', h: 2, d: 2.7 }, () => this.pull(i)); this.then(() => this.turn(i)); return true }
    if (a === 'pass') { this.run({ k: 'claim', a: i, n: 0, d: 1.4 }); this.then(() => this.judge(i)); return true }
    if (a !== 'claim' || ![1, 2, 3, 4].includes(d.v)) return false
    const tell = this.tell(this.hearts(i) < d.v, i); this.tells[i] = tell ? 1 : 0; s.claim = { by: i, n: d.v }; this.run({ k: 'claim', a: i, n: d.v, tell, d: 1.7 }); this.then(() => this.turn(this.after(i))); return true
  }
  private judge(from: number) {
    const s = this.state, al = this.alive(), top = Math.max(...al.map((j) => s.seats[j].pts)), lead = al.filter((j) => s.seats[j].pts === top); s.claim = null
    if (top < WIN_PTS || lead.length > 1) return this.fresh(this.after(from))
    const low = Math.min(...al.map((j) => s.seats[j].pts)), v = pick(this.r, al.filter((j) => s.seats[j].pts === low && j !== lead[0]))
    this.run({ k: 'judge', a: lead[0], b: v, d: 2.8 }, () => { s.seats[lead[0]].pts -= WIN_PTS }); this.fate(v, 0, () => this.fresh(this.after(from)))
  }

  /* ---------- Vòng Quay Lớn ---------- */
  private wheelRound() {
    const s = this.state, al = this.alive()
    if (s.round > ROUNDS) { const best = [...al].sort((a, b) => s.seats[b].pts - s.seats[a].pts || s.seats[b].hp - s.seats[a].hp)[0]; return this.finish(best) }
    const order = shuffle(this.r, [...Array(CELLS).keys()]), k = bombs(s.round); s.cells = Array.from({ length: CELLS }, (_, c) => order.indexOf(c) < k)
    this.cell = Math.floor(this.r() * CELLS); this.doors = s.seats.map(() => -1); this.snif = s.seats.map(() => -1); s.bets = null; s.sniff = null; s.seats.forEach((q) => (q.boast = -1)); this.tip.clear()
    // Chủ quán rỉ tai một hai người: cửa ra nằm trong hai cửa này
    for (const i of shuffle(this.r, [...al]).slice(0, al.length > 5 ? 2 : 1)) { const d = doorOf(this.cell), o = (d + 1 + Math.floor(this.r() * 3)) % 4; this.tip.set(i, [d, o].sort()) }
    this.run({ k: 'boast', a: s.turn, d: 2.4, n: s.round })
    this.then(() => this.everyone('say', al, 20, () => { this.run({ k: 'boast', a: s.turn, n: 0, d: 1.8 }); this.then(() => this.everyone('bet', al, 25, () => this.spin())) }))
  }
  private spin() {
    const s = this.state, al = this.alive(), d = doorOf(this.cell), bomb = s.cells[this.cell]
    al.forEach((i) => { const lie = this.doors[i] !== s.seats[i].boast; if (lie) this.stats[i].lies++; const x = this.snif[i]; if (x >= 0) { this.stats[i].calls++; if (this.doors[x] !== s.seats[x].boast) { this.stats[i].right++; this.stats[x].caught++ } } })
    this.run({ k: 'wheel', a: s.turn, v: this.cell, h: 5.6, d: 7.2 }, () => this.ev.push(bomb ? 'bomb' : 'good'))
    this.then(() => { s.bets = [...this.doors]; s.sniff = [...this.snif] })
    const gain = s.seats.map(() => 0), hitters = al.filter((i) => this.doors[i] === d)
    if (!bomb) for (const i of hitters) gain[i] += Math.max(1, 4 - hitters.length)
    for (const i of al) { const x = this.snif[i]; if (x >= 0) { if (this.doors[x] !== s.seats[x].boast) { gain[i]++; gain[x]-- } else gain[i]-- } if (this.doors[i] !== s.seats[i].boast && !al.some((j) => this.snif[j] === i)) { gain[i]++; this.stats[i].clean++ } }
    this.run({ k: 'bare', a: s.turn, v: this.cell, cards: gain, h: 1.4, d: 5.6 }, () => al.forEach((i) => (s.seats[i].pts = Math.max(0, s.seats[i].pts + gain[i]))))
    this.then(() => { const go = () => this.fresh(this.after(s.turn)); if (bomb && hitters.length) this.fire(hitters.map((a) => ({ a, b: a })), go); else go() })
  }

  /* ---------- Nhận lệnh ---------- */
  input(id: string, d: any) {
    const i = this.s.findIndex((q) => q.id === id), n = Number(d?.n) || 0, old = this.had.get(id) ?? 0
    if (i < 0) return
    // Tay cầm nhắc lại lệnh cuối liên tục; n tăng mới là lệnh mới.
    if (n <= old) { if (n < old) this.had.set(id, n); return }
    this.had.set(id, n)
    if (d.a === 'say') return this.say(i, Number(d.v))
    if (d.r === this.key) this.do(i, d)
  }
  say(i: number, v: number) { const m = this.m[i], now = this.clock; if (!LINES[v] || now - m.said < 1.4) return; m.said = now; this.stats[i].talk++; this.ev.push('say', { a: this.s[i].id, b: v }) }
  private clock = 0
  do(i: number, d: Move): boolean {
    const s = this.state, q = s.seats[i]
    if (s.phase === 'all') {
      if (!s.wait[i]) return false
      const v = Number(d.v)
      if (this.allKind === 'aim') { if (d.a !== 'aim' || v === i || !s.seats[v]?.alive) return false; this.aim[i] = v }
      else if (this.allKind === 'say') { if (d.a !== 'door' || !(v >= 0 && v < 4)) return false; q.boast = v }
      else { if (d.a !== 'door' || !(v >= 0 && v < 4)) return false; this.doors[i] = v; const x = Number(d.to ?? -1); this.snif[i] = x !== i && s.seats[x]?.alive ? x : -1 }
      s.wait[i] = false; this.ev.push('ready', { a: q.id }); if (!s.wait.includes(true)) this.close(); return true
    }
    if (s.phase !== 'turn' || s.turn !== i) return false
    const p = s.play; let ok = false
    if (isCards(p)) ok = d.a === 'play' ? this.playCards(i, d.c ?? []) : d.a === 'call' || d.a === 'pot' ? this.callCards(i, d.a === 'pot') : false
    else if (isDice(p)) ok = d.a === 'bid' ? this.bid(i, Number(d.c?.[0]), Number(d.c?.[1])) : d.a === 'call' || d.a === 'exact' ? this.callDice(i, d.a === 'exact') : false
    else if (p === 'to') { if (d.a === 'swap') this.lastSwap = this.stage + ':' + i; ok = this.poker(i, d.a, d) }
    else if (p === 'may') ok = this.slot(i, d.a, d)
    if (ok && this.q.length) { s.phase = 'act'; this.pump() }
    return ok
  }
  private close() { const f = this.onAll!; this.onAll = null; this.state.ask = null; this.state.wait.fill(false); this.state.phase = 'act'; f(); this.pump() }
  get asking() { return this.allKind }
  setOnline(id: string, on: boolean) { const i = this.s.findIndex((q) => q.id === id); if (i >= 0) { this.m[i].auto = !on; this.m[i].think = 2; this.had.delete(id) } }

  step(dt: number) {
    const s = this.state; s.t += dt; this.clock += dt
    if (s.phase === 'act') {
      const a = s.act as (Act & { on?: () => void }) | null
      if (a) { if (!this.fired && s.t >= (a.h ?? 0)) { this.fired = true; a.on?.() } if (s.t >= a.d) this.pump() }
    } else if (s.phase === 'turn') {
      s.time = Math.max(0, s.time - dt); const i = s.turn, m = this.m[i], own = m.bot || m.auto
      if (own ? (m.think -= dt) <= 0 : s.time <= 0) { const k = this.key; if (!this.do(i, brain(this, i))) { m.think = 0.5; if (k === this.key) this.fallback(i) } }
    } else if (s.phase === 'all') {
      s.time = Math.max(0, s.time - dt)
      for (let i = 0; i < s.seats.length && s.phase === 'all'; i++) if (s.wait[i]) { const m = this.m[i]; if (m.bot || m.auto ? (m.think -= dt) <= 0 : s.time <= 0) this.do(i, brain(this, i)) }
    } else if (s.t > 6 && !this.done) { this.done = true; this.result() }
    // Máy cũng biết khịa: hay nói nhất lúc tới lượt người khác hoặc vừa có tiếng nổ
    if (s.phase !== 'over') this.m.forEach((m, i) => { if (m.bot && s.seats[i].alive && (m.chat -= dt) <= 0) { m.chat = 7 + this.r() * 22 / (0.3 + m.soul.talk); this.say(i, s.act?.k === 'gun' ? pick(this.r, s.act.who!.includes(i) ? [5, 7] : [6, 3]) : s.turn === i ? pick(this.r, [0, 2, 4]) : pick(this.r, [1, 3, 6])) } })
  }
  /** Không bao giờ để bàn kẹt: nước đi đơn giản nhất luôn hợp lệ. */
  private fallback(i: number) { const p = this.state.play; for (const d of [{ a: 'call' }, { a: 'trust' }, { a: 'pass' }, { a: 'take', v: 0 }, { a: 'stay' }, { a: 'fold' }, { a: 'play', c: [0] }, { a: 'bid', c: [1, 1] }]) if (this.do(i, d)) return; throw new Error('stuck ' + p) }

  hud(id: string) {
    const s = this.state, i = s.seats.findIndex((q) => q.id === id); if (i < 0) return null
    const q = s.seats[i], p = s.play, mine = s.phase === 'turn' && s.turn === i, cards = isCards(p), l = s.pile.at(-1), rolling = s.act?.k === 'roll' && s.t < 2.4
    return {
      play: p, phase: s.phase, mine, ask: s.phase === 'all' && s.wait[i] ? this.allKind : null, key: this.key, turn: s.seats[s.turn].id, time: Math.ceil(s.time), round: s.round, alive: q.alive, hp: q.hp, max: s.maxHp, act: s.act?.k ?? null, i, win: s.win < 0 ? '' : s.seats[s.win].id, title: s.titles[i] ?? '',
      left: q.left, size: s.size, bul: s.bul, cups: q.cups, maxCups: s.cups, pts: q.pts, table: s.table, hand: this.hands[i],
      ...(cards && { must: mine && this.must(i), can: mine && this.last.length > 0, pot: mine && (p === 'ot' || p === 'dai') && this.loose >= 4, last: l ? { by: s.seats[l.by].id, n: l.n } : null }),
      ...(isDice(p) && { dice: rolling ? [] : this.dice[i], bid: s.bid && { by: s.seats[s.bid.by].id, n: s.bid.n, f: s.bid.f }, total: this.dice.flat().length }),
      ...(p === 'to' && { board: s.board, bet: q.bet, fold: q.fold, allin: s.all, coward: this.coward[i], swap: mine && this.swap ? this.swap : null, noswap: this.swapped[i], noall: this.lastSwap === this.stage + ':' + i, name: q.alive && s.board.length && this.hands[i].length ? rankName(power([...this.hands[i], ...s.board])) : '' }),
      ...(p === 'may' && { reel: s.act?.k === 'pull' && s.act.a === i ? [] : this.reels[i], again: this.again[i], claim: s.claim && { by: s.seats[s.claim.by].id, n: s.claim.n, peek: s.seats[s.claim.by].peek }, tim: s.tim }),
      ...(p === 'vong' && { tip: this.tip.get(i) ?? null, boast: q.boast, door: this.doors[i], cells: s.cells }),
      seats: s.seats.map((o) => ({ id: o.id, alive: o.alive, n: o.n, pts: o.pts, cups: o.cups, bet: o.bet, fold: o.fold, boast: s.phase === 'all' && this.allKind === 'say' ? -1 : o.boast })),
    }
  }
  /** Bài, xúc xắc, ô máy, cửa đặt không bao giờ có ở đây trước lúc lật. Kết quả phát súng cũng giấu tới đúng lúc bóp cò. */
  snapshot(): BluffGame {
    const s = this.state, a = s.act, say = s.phase === 'all' && this.allKind === 'say'; let act = a
    if (a) { const { on: _, hit, ...x } = a as Act & { on?: unknown }; act = { ...x, ...(this.fired && hit && { hit }), t: undefined } as Act }
    return { ...s, act, t: round(s.t), time: Math.ceil(s.time), seats: s.seats.map((q) => ({ ...q, boast: say ? -1 : q.boast })), ev: this.ev.list.slice(-10) }
  }

  /** Mỗi người một danh hiệu, trao theo thứ tự ai nổi bật nhất. */
  private titles(): Text[] {
    const n = this.s.length, out: Text[] = Array(n).fill(''), S = this.stats
    const T: [string, (i: number) => number, number][] = [['Trùm Nói Xạo', (i) => S[i].clean * 2 + S[i].lies, 2], ['Tai Thính', (i) => S[i].right * 3 - (S[i].calls - S[i].right), 2], ['Mạng Lớn', (i) => S[i].pulls, 1], ['Nghi Oan', (i) => S[i].calls - S[i].right, 1], ['Mồm Mép', (i) => S[i].talk, 2], ['Xạo Dở', (i) => S[i].caught, 1], ['Thật Thà', (i) => 20 - S[i].lies, 1]]
    for (const [name, f, min] of T) { const free = [...Array(n).keys()].filter((i) => !out[i]); if (!free.length) break; const b = free.reduce((x, y) => (f(y) > f(x) ? y : x)); if (f(b) >= min) out[b] = name }
    return out.map((x) => x || 'Khách Quen')
  }
  private result() {
    const s = this.state, S = this.stats, order = [...s.seats.keys()].sort((a, b) => Number(b === s.win) - Number(a === s.win) || S[a].out % 99 - S[b].out % 99 || s.seats[b].pts - s.seats[a].pts)
    const P = (i: number) => this.ctx.players[i]
    // Người còn sống tới cuối đứng trên, rồi tới người gục sau
    order.sort((a, b) => Number(b === s.win) - Number(a === s.win) || Number(s.seats[b].alive) - Number(s.seats[a].alive) || (s.seats[a].alive ? s.seats[b].pts - s.seats[a].pts : S[a].out - S[b].out))
    const rows = order.map((i, k) => ({ id: P(i).id, name: P(i).name, color: P(i).color, rank: k + 1, detail: msg('{0} · xạo {1} lần, bắt trúng {2}/{3}', msg(s.titles[i] as string), S[i].lies, S[i].right, S[i].calls) }))
    if (onLadder(this.ctx.options)) { const us = order.filter((i) => isUs(this.ctx, i)); return ladderEnd(this.ctx, TABLES, ladderWon(this.ctx, TABLES, order), rows, us.includes(order[0]) ? (us.some((i) => S[i].right) ? 3 : 2) : 1) }
    this.ctx.end({ title: msg('{0} là trùm quán đêm nay!', P(s.win).name), rows })
  }
}
export const dish = (c: number): Text => DISH[c]
