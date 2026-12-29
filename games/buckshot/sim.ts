import { EventLog, isUs, ladderEnd, ladderRules, ladderSkill, msg, onLadder, packPoints, pick, readPoints, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type LadderTable, type Rng, type Text } from '@arcade/sdk'

export type Item = 'glass' | 'patch' | 'soda' | 'saw' | 'cuffs' | 'flip' | 'phone' | 'pill' | 'steal'
export const ITEMS: Record<Item, { name: string; use: string }> = {
  glass: { name: 'Kính lúp', use: 'Xem viên đạn đang nằm trong nòng' },
  patch: { name: 'Băng cá nhân', use: 'Hồi 1 mạng' },
  soda: { name: 'Nước ngọt', use: 'Lên nòng, bỏ viên hiện tại' },
  saw: { name: 'Cưa', use: 'Phát tới gây gấp đôi sát thương' },
  cuffs: { name: 'Còng tay', use: 'Một người bị mất lượt kế tiếp' },
  flip: { name: 'Máy đảo', use: 'Đổi viên hiện tại từ thật thành giả và ngược lại' },
  phone: { name: 'Điện thoại lạ', use: 'Báo cho bạn một viên phía sau' },
  pill: { name: 'Viên thuốc lạ', use: 'Một nửa cơ may hồi 2 mạng, một nửa mất 1 mạng' },
  steal: { name: 'Găng tay', use: 'Lấy một món bất kỳ của người khác' },
}
/** load: khoe đạn; deal: phát đồ; turn: chờ chọn; use: diễn đồ; aim: chĩa súng; shot: kết quả; over: hết ván. */
export type Phase = 'load' | 'deal' | 'turn' | 'use' | 'aim' | 'shot' | 'over'
export const delivery = (order: number, seat: number) => 0.28 + order * 0.27 + seat * 0.035
export interface Seat { dealt: number; id: string; hp: number; items: Item[]; cuffed: boolean; alive: boolean; team: number }
export interface BuckGame {
  phase: Phase; t: number; turn: number; seats: Seat[]
  /** Chỉ có ở lúc nạp đạn. Thứ tự hiển thị đã xáo, không phải thứ tự trong nòng. */
  show: boolean[]; live: number; blank: number; left: number
  target: number; saw: boolean; result: 'live' | 'blank' | null; item: Item | null; /** Viên thuốc lạ vừa uống là tốt hay xấu. */ luck: boolean | null; time: number; round: number; maxHp: number
  ev: GameEvent[]
}
interface Mind { known: Map<number, boolean>; note: Text; think: number; bot: boolean; auto: boolean }
type Act = { a: 'shoot'; to: number } | { a: 'item'; i: number; to?: number }

const ALL = Object.keys(ITEMS) as Item[]
const MAX_ITEMS = 6
/** Giải ba ván: mạng và đồ nghề tăng dần, điểm cũng vậy. */
export const LEGS = [{ hp: 3, items: 0 }, { hp: 4, items: 2 }, { hp: 5, items: 4 }]

/** Mười bàn: phe bạn đấu phe nhà. hp là mạng phe bạn, foe là mạng đối thủ, hurt là số mạng họ mất sẵn, gift là số đồ mỗi lần nạp. */
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Tay đôi, chưa có đồ nghề', o: { hp: '4', foe: '3', gift: '0' } },
  { foes: 1, skill: 0, note: 'Mỗi lần nạp được hai món', o: { hp: '3', foe: '3', gift: '2' } },
  { foes: 2, skill: 0, note: 'Hai đối thủ đang bị thương', o: { hp: '5', foe: '3', hurt: '1', gift: '3' } },
  { foes: 1, skill: 1, note: 'Đối thủ biết đếm đạn', o: { hp: '4', foe: '4', gift: '2' } },
  { foes: 1, skill: 1, note: 'Ít đồ nghề hơn', o: { hp: '4', foe: '4', gift: '1' } },
  { foes: 1, skill: 1, note: 'Đối thủ dày mạng', o: { hp: '4', foe: '5', gift: '4' } },
  { foes: 3, skill: 0, note: 'Ba đối thủ, ai cũng còn một mạng', o: { hp: '5', foe: '3', hurt: '2', gift: '4' } },
  { foes: 1, skill: 1, note: 'Không có đồ nghề, chỉ còn trí nhớ', o: { hp: '4', foe: '4', gift: '0' } },
  { foes: 2, skill: 1, note: 'Nhiều đồ, hai tay lão luyện', o: { hp: '5', foe: '3', gift: '4' } },
  { foes: 1, skill: 1, note: 'Vua Bàn, bạn chỉ có ba mạng', o: { hp: '3', foe: '5', gift: '4' } },
]
/** Thời lượng động tác của từng món, giây. */
export const USE: Record<Item, number> = { glass: 3.4, patch: 3.6, soda: 3.7, saw: 4.5, cuffs: 3.6, flip: 2.9, phone: 3.9, pill: 3.9, steal: 3.2 }
export class BuckSim implements GameHost<BuckGame> {
  state: BuckGame
  private shells: boolean[] = []
  /** Số thứ tự tuyệt đối của viên trong nòng, để điều đã biết không bị lệch khi bỏ đạn. */
  private pos = 0
  /** Viên trong nòng đã bị Máy đảo đổi loại. Số đạn đếm được luôn tính theo lúc nạp, vì cả bàn chỉ biết tới đó. */
  private flipped = false
  private m = new Map<string, Mind>()
  private ev = new EventLog()
  private r: Rng
  private seen = new Map<string, number>()
  private endT = 0
  private out: string[] = []
  private stats = new Map<string, { hit: number; self: number }>()
  private limit: number
  private leg: number
  private team: boolean
  private gift: number

  private skill: number
  private ctx: HostCtx
  constructor(raw: HostCtx) {
    const o = ladderRules(raw.options, TABLES), lad = onLadder(o), ctx = (this.ctx = { ...raw, options: o })
    this.skill = ladderSkill(o, TABLES)
    this.r = rng(ctx.seed)
    this.leg = ctx.options.set === '3' && !lad ? Math.min(2, Number(ctx.options.leg) || 0) : -1
    const hp = this.leg >= 0 ? LEGS[this.leg].hp : Number(ctx.options.hp) || 4
    this.team = ctx.options.mode === 'team' || lad
    this.gift = this.leg >= 0 ? LEGS[this.leg].items : lad ? Number(o.gift) : ctx.options.items === 'off' ? 0 : 3
    this.limit = Number(ctx.options.time) || 30
    this.state = {
      phase: 'load', t: 0, turn: Math.floor(this.r() * ctx.players.length), seats: ctx.players.map((p, i) => ({ id: p.id, hp: lad && !isUs(ctx, i) ? Number(o.foe) - (Number(o.hurt) || 0) : hp, items: [], dealt: 0, cuffed: false, alive: true, team: lad ? Number(!isUs(ctx, i)) : this.team ? i % 2 : i })),
      show: [], live: 0, blank: 0, left: 0, target: -1, saw: false, result: null, item: null, luck: null, time: 0, round: 0, maxHp: lad ? Math.max(hp, Number(o.foe)) : hp, ev: this.ev.list,
    }
    for (const p of ctx.players) { this.m.set(p.id, { known: new Map(), note: '', think: 0, bot: p.bot, auto: false }); this.stats.set(p.id, { hit: 0, self: 0 }) }
    this.load()
  }

  private go(p: Phase) { this.state.phase = p; this.state.t = 0 }
  private load() {
    const s = this.state
    s.round++
    const n = 2 + Math.floor(this.r() * 7)
    const live = Math.max(1, Math.min(n - 1, Math.round(n * (0.35 + this.r() * 0.25))))
    this.shells = shuffle(this.r, Array.from({ length: n }, (_, i) => i < live))
    this.pos = 0
    this.flipped = false
    s.show = shuffle(this.r, [...this.shells])
    s.live = live; s.blank = n - live; s.left = n
    s.saw = false; s.target = -1; s.result = null; s.item = null
    for (const m of this.m.values()) { m.known.clear(); m.note = '' }
    this.ev.push('load', { a: live, b: n - live })
    this.go('load')
  }
  private deal() {
    const s = this.state
    this.go('deal')
    if (!this.gift) return
    const n = s.round === 1 ? Math.min(2, this.gift) : this.gift
    for (const q of s.seats) {
      q.dealt = q.alive ? Math.min(n, MAX_ITEMS - q.items.length) : 0
      for (let i = 0; i < q.dealt; i++) q.items.push(pick(this.r, ALL))
    }
    this.ev.push('deal')
  }
  private beginTurn(i: number) {
    const s = this.state
    s.turn = i; s.target = -1; s.result = null; s.item = null; s.saw = false
    s.time = this.limit
    this.go('turn')
    const m = this.m.get(s.seats[i].id)!
    m.think = 1.3 + this.r() * 1.3
    if (!m.bot) { this.ctx.vibrate(s.seats[i].id, [60, 60, 120]); this.ctx.sound(s.seats[i].id, 'item') }
  }
  private next(from: number) {
    const s = this.state
    if (!this.shells.length) return this.load()
    for (let k = 1; k <= s.seats.length * 2; k++) {
      const i = (from + k) % s.seats.length
      const q = s.seats[i]
      if (!q.alive) continue
      if (q.cuffed) { q.cuffed = false; this.ev.push('skip', { a: q.id }); continue }
      return this.beginTurn(i)
    }
  }
  private get cur() { return this.state.seats[this.state.turn] }

  input(id: string, d: any) {
    // Tay cầm nhắc lại lệnh cuối liên tục; n tăng mới là lệnh mới.
    const n = Number(d?.n) || 0
    if (n <= (this.seen.get(id) ?? 0)) { if (n < (this.seen.get(id) ?? 0)) this.seen.set(id, n); return }
    this.seen.set(id, n)
    if (this.state.phase !== 'turn' || this.cur.id !== id || d.r !== this.state.round * 1000 + this.pos) return
    const to = d.to === undefined ? undefined : this.state.seats.findIndex((q) => q.id === d.to)
    if (d.a === 'shoot') this.act({ a: 'shoot', to: to ?? -1 })
    else if (d.a === 'item') this.act({ a: 'item', i: this.cur.items.indexOf(d.i), to })
  }
  setOnline(id: string, on: boolean) { const m = this.m.get(id); if (m) { m.auto = !on; m.think = 2; this.seen.delete(id) } }

  private act(x: Act) {
    const s = this.state, me = this.cur
    const m = this.m.get(me.id)!
    if (x.a === 'shoot') {
      if (!s.seats[x.to]?.alive) return
      s.target = x.to
      this.ev.push('aim', { a: me.id, b: s.seats[x.to].id })
      return this.go('aim')
    }
    const it = me.items[x.i]
    if (!it) return
    const say = (t: Text) => { m.note = t }
    const word = (l: boolean) => msg(l ? 'ĐẠN THẬT' : 'đạn giả')
    if (it === 'saw' && s.saw) return
    if (it === 'patch' && me.hp >= s.maxHp) return
    if (it === 'steal') {
      const q = s.seats[x.to ?? -1]
      if (!q?.alive || q === me || !q.items.length) return
      s.target = x.to!
    } else if (it === 'cuffs') {
      const q = s.seats[x.to ?? -1]
      if (!q?.alive || q === me || q.cuffed) return
      q.cuffed = true
      s.target = x.to!
      if (!this.m.get(q.id)!.bot) this.ctx.vibrate(q.id, 200)
    } else s.target = -1
    me.items.splice(x.i, 1)
    s.item = it
    s.result = null
    s.luck = null
    if (it === 'patch') me.hp++
    if (it === 'steal') {
      const q = s.seats[s.target], g = q.items.splice(Math.floor(this.r() * q.items.length), 1)[0]
      me.items.push(g)
      say(msg('Lấy được {0}', msg(ITEMS[g].name)))
      if (!this.m.get(q.id)!.bot) this.ctx.vibrate(q.id, 150)
    }
    if (it === 'pill') {
      s.luck = this.r() < 0.5
      if (s.luck) me.hp = Math.min(s.maxHp, me.hp + 2)
      else { me.hp--; if (!me.hp) this.kill(me); if (!m.bot) this.ctx.vibrate(me.id, [200, 80, 200]) }
    }
    if (it === 'saw') s.saw = true
    if (it === 'glass') { m.known.set(this.pos, this.shells[0]); say(msg('Trong nòng là {0}', word(this.shells[0]))) }
    if (it === 'flip') {
      this.shells[0] = !this.shells[0]
      this.flipped = !this.flipped
      for (const o of this.m.values()) if (o.known.has(this.pos)) o.known.set(this.pos, !o.known.get(this.pos))
      m.note = m.known.has(this.pos) ? msg('Trong nòng giờ là {0}', word(m.known.get(this.pos)!)) : msg('Đã đảo viên trong nòng')
    }
    if (it === 'phone') {
      if (this.shells.length < 2) say(msg('Đầu dây im lặng…'))
      else { const k = 1 + Math.floor(this.r() * (this.shells.length - 1)); m.known.set(this.pos + k, this.shells[k]); say(msg('Viên thứ {0} là {1}', k + 1, word(this.shells[k]))) }
    }
    if (it === 'soda') { const l = this.pop(); s.result = l ? 'live' : 'blank'; say('') }
    this.ev.push('item', { a: me.id, b: it })
    this.go('use')
  }
  private pop() {
    const l = this.shells.shift()!
    this.pos++
    this.state.left--
    if (l !== this.flipped) this.state.live--; else this.state.blank--
    this.flipped = false
    return l
  }

  private kill(q: Seat) { q.alive = false; q.cuffed = false; q.items = []; this.out.push(q.id) }
  /** Chỉ còn một người, hoặc một đội, thì hết ván. */
  private won() {
    const s = this.state, a = s.seats.filter((q) => q.alive)
    if (new Set(a.map((q) => q.team)).size > 1) return false
    this.ev.push('win', { a: a[0]?.id }); s.target = -1; s.item = null; this.go('over')
    return true
  }
  private fire() {
    const s = this.state, me = this.cur, q = s.seats[s.target]
    const live = this.pop()
    s.result = live ? 'live' : 'blank'
    const self = q === me
    const st = this.stats.get(me.id)!
    this.m.get(me.id)!.note = ''
    if (live) {
      const d = s.saw ? 2 : 1
      q.hp = Math.max(0, q.hp - d)
      if (!self) st.hit += d
      if (!q.hp) this.kill(q)
      if (!this.m.get(q.id)!.bot) { this.ctx.vibrate(q.id, q.hp ? [350, 80, 200] : [600, 100, 600]); this.ctx.sound(q.id, 'hurt') }
      if (!self && !this.m.get(me.id)!.bot) this.ctx.vibrate(me.id, 120)
    } else { if (self) st.self++; for (const o of [me, q]) if (!this.m.get(o.id)!.bot) this.ctx.vibrate(o.id, 25) }
    this.ev.push(live ? 'bang' : 'click', { a: me.id, b: q.id })
    this.go('shot')
  }

  step(dt: number) {
    const s = this.state
    s.t += dt
    switch (s.phase) {
      case 'load': if (s.t > 4.3 + s.show.length * 0.44) this.deal(); break
      case 'deal': if (s.t > (this.gift ? 2.45 : 0.4)) { s.show = []; const i = s.turn; s.seats[i].alive && !s.seats[i].cuffed ? this.beginTurn(i) : this.next(i) } break
      case 'turn': {
        const m = this.m.get(this.cur.id)!
        s.time = Math.max(0, s.time - dt)
        if (m.bot || m.auto) { if ((m.think -= dt) <= 0) this.act(this.brain()) } else if (s.time <= 0) this.act({ a: 'shoot', to: this.randomFoe() })
        break
      }
      case 'use': if (s.t > (s.item ? USE[s.item] : 1)) {
        s.item = null
        if (this.won()) break
        if (!this.cur.alive) { this.next(s.turn); break }
        if (!this.shells.length) { s.turn = this.after(s.turn); this.load() }
        else { this.go('turn'); s.result = null; s.target = -1; this.m.get(this.cur.id)!.think = 0.9 + this.r() * 0.8 }
      } break
      case 'aim': if (s.t > (s.target === s.turn ? 2.3 : 2.4)) this.fire(); break
      case 'shot': if (s.t > (s.result === 'live' ? (s.seats[s.target]?.alive ? 2.9 : 3.9) : 1.9)) {
        const again = s.result === 'blank' && s.target === s.turn
        if (this.won()) break
        if (!this.shells.length) { if (!again) s.turn = this.after(s.turn); this.load() } else if (again) this.beginTurn(s.turn)
        else this.next(s.turn)
      } break
      case 'over': if (s.t > 4 && !this.endT) { this.endT = 1; this.finish() }
    }
  }
  private after(i: number) { const s = this.state.seats; for (let k = 1; k <= s.length; k++) { const j = (i + k) % s.length; if (s[j].alive) return j } return i }
  private randomFoe() { const s = this.state; return pick(this.r, s.seats.map((q, i) => ({ q, i })).filter((o) => o.q.alive && o.q.team !== this.cur.team)).i }

  /** Máy chỉ dùng thông tin mà một người chơi ở ghế đó cũng có. */
  private brain(): Act {
    const s = this.state, me = this.cur, m = this.m.get(me.id)!
    let live = s.live, blank = s.blank
    const k0 = m.known.get(this.pos)
    if (k0 === undefined) for (const [p, l] of m.known) if (p > this.pos) l ? live-- : blank--
    const p = k0 !== undefined ? Number(k0) : live + blank > 0 ? (this.flipped ? blank : live) / (live + blank) : 0.5
    const has = (i: Item) => me.items.indexOf(i)
    const foes = s.seats.map((q, i) => ({ q, i })).filter((o) => o.q.alive && o.q.team !== me.team)
    // Máy dễ không đếm đạn: lúc thì liều tự bắn, lúc thì bắn đại
    if (!this.skill && m.bot && this.r() < 0.55) return { a: 'shoot', to: this.r() < 0.35 && me.hp > 1 ? s.turn : pick(this.r, foes).i }
    const weak = [...foes].sort((a, b) => a.q.hp - b.q.hp || this.r() - 0.5)[0]
    if (has('patch') >= 0 && me.hp < s.maxHp) return { a: 'item', i: has('patch') }
    if (has('pill') >= 0 && me.hp > 1 && me.hp <= s.maxHp - 2) return { a: 'item', i: has('pill') }
    const rich = [...foes].sort((a, b) => b.q.items.length - a.q.items.length)[0]
    if (has('steal') >= 0 && rich?.q.items.length) return { a: 'item', i: has('steal'), to: rich.i }
    if (p > 0 && p < 1) {
      if (has('glass') >= 0) return { a: 'item', i: has('glass') }
      if (has('phone') >= 0 && s.left > 2) return { a: 'item', i: has('phone') }
      if (has('soda') >= 0 && p > 0.35 && p < 0.65 && s.left > 1) return { a: 'item', i: has('soda') }
    }
    if (p === 0 && has('flip') >= 0) return { a: 'item', i: has('flip') }
    if (p >= 0.5) {
      const free = foes.find((o) => !o.q.cuffed)
      if (has('cuffs') >= 0 && s.left > 1 && free && this.r() < 0.8) return { a: 'item', i: has('cuffs'), to: free.i }
      if (has('saw') >= 0 && !s.saw && p > 0.7) return { a: 'item', i: has('saw') }
      return { a: 'shoot', to: weak.i }
    }
    return { a: 'shoot', to: s.saw && p > 0 ? weak.i : s.turn }
  }

  hud(id: string) {
    const s = this.state
    const i = s.seats.findIndex((q) => q.id === id)
    if (i < 0) return null
    const q = s.seats[i]
    return {
      mine: s.phase === 'turn' && s.turn === i, phase: s.phase, turn: s.seats[s.turn].id, hp: q.hp, max: s.maxHp, items: s.phase === 'deal' ? q.items.filter((_, j) => {
        const order = j - (q.items.length - q.dealt)
        return order < 0 || s.t >= delivery(order, i) + 0.68
      }) : q.items, alive: q.alive, cuffed: q.cuffed,
      note: this.m.get(id)!.note, live: s.phase === 'load' || s.phase === 'deal' ? s.live : null, blank: s.phase === 'load' || s.phase === 'deal' ? s.blank : null, left: s.left, saw: s.saw, time: Math.ceil(s.time),
      key: s.round * 1000 + this.pos, seats: s.seats.map((o) => ({ id: o.id, hp: o.hp, alive: o.alive, cuffed: o.cuffed, n: o.items.length, mate: this.team && o.id !== id && o.team === q.team })),
    }
  }
  /** Sau khi nạp xong, số đạn còn lại từng loại là thứ người chơi phải tự nhớ nên không gửi đi. */
  snapshot(): BuckGame { const early = this.state.phase === 'load'; return { ...this.state, live: early ? this.state.live : -1, blank: early ? this.state.blank : -1, t: round(this.state.t), time: Math.ceil(this.state.time), ev: this.ev.list.slice(-10) } }

  private finish() {
    const order = [...this.state.seats.filter((q) => q.alive).map((q) => q.id), ...[...this.out].reverse()]
    const p = (id: string) => this.ctx.players.find((x) => x.id === id)!
    const row = (id: string, i: number, detail: Text) => ({ id, name: p(id).name, color: p(id).color, rank: i + 1, detail })
    const tm = (id: string) => this.state.seats.find((q) => q.id === id)!.team
    const win = tm(order[0])
    if (this.team) order.sort((a, b) => Number(tm(b) === win) - Number(tm(a) === win))
    if (onLadder(this.ctx.options)) {
      const us = this.state.seats.filter((q) => q.team === 0), left = us.reduce((a, q) => a + q.hp, 0) / (us.length * Number(this.ctx.options.hp))
      return ladderEnd(this.ctx, TABLES, win === 0, order.map((id, i) => ({ ...row(id, i, msg('gây {0} sát thương, liều {1} lần', this.stats.get(id)!.hit, this.stats.get(id)!.self)), rank: tm(id) === win ? 1 : 2 })), left >= 0.6 ? 3 : left >= 0.3 ? 2 : 1)
    }
    const duo = (t: number) => this.ctx.players.filter((x) => tm(x.id) === t).map((x) => x.name).join(', ')
    if (this.leg >= 0) {
      // Ván sau đáng giá hơn, nên thua ván đầu vẫn còn cửa.
      const old = readPoints(this.ctx.carry), n = order.length, last = this.leg === 2
      const got = new Map(order.map((id, i) => [id, (this.leg + 1) * (this.team ? (tm(id) === win ? 2 : 0) : n - 1 - i)]))
      const sum = new Map(order.map((id) => [id, (old.get(id) ?? 0) + got.get(id)!]))
      const top = [...order].sort((a, b) => sum.get(b)! - sum.get(a)!)
      return this.ctx.end({
        title: last ? msg('{0} thắng chung cuộc!', this.team ? duo(tm(top[0])) : p(top[0]).name) : msg('Ván {0}/3: {1} thắng', this.leg + 1, this.team ? duo(win) : p(order[0]).name),
        rows: top.map((id, i) => row(id, i, msg('{0} điểm (+{1})', sum.get(id)!, got.get(id)!))),
        ...(!last && { next: { leg: String(this.leg + 1) }, nextText: 'Ván tiếp theo', carry: packPoints(sum) }),
      })
    }
    if (this.team) return this.ctx.end({ title: msg('{0} thắng!', duo(win)), rows: order.map((id, i) => ({ ...row(id, i, msg('gây {0} sát thương, liều {1} lần', this.stats.get(id)!.hit, this.stats.get(id)!.self)), rank: tm(id) === win ? 1 : 2 })) })
    this.ctx.end({
      title: msg('{0} sống sót cuối cùng!', p(order[0]).name),
      rows: order.map((id, i) => ({ id, name: p(id).name, color: p(id).color, rank: i + 1, detail: msg('gây {0} sát thương, liều {1} lần', this.stats.get(id)!.hit, this.stats.get(id)!.self) })),
    })
  }
}
