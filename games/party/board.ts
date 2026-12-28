/** Hội chợ bàn cờ: đi cùng lúc, mua cờ hội, dùng bảo bối, mỗi lượt một trò chơi. */
import { clamp, msg, type EventLog, type Rng, type Text } from '@arcade/sdk'
import { boardById, type Board, type Tile } from './boards'
import type { Btn, Pad, Pl } from './core'

const { max, min, floor, abs } = Math
export const ITEMS: { n: string; d: string; e: string; price: number; target?: boolean }[] = [
  { n: 'Giày rơm', d: 'Đi thêm 3 bước', e: '👟', price: 6 },
  { n: 'Xúc xắc đôi', d: 'Đổ hai hột lượt này', e: '🎲', price: 9 },
  { n: 'Xúc xắc vàng', d: 'Tự chọn số bước', e: '🎯', price: 10 },
  { n: 'Đò ngang', d: 'Chèo tới chỗ người bạn chọn', e: '⛵', price: 7, target: true },
  { n: 'Kiệu rước', d: 'Rước tới sát lá cờ', e: '🏮', price: 18 },
  { n: 'Bùa hộ mệnh', d: 'Tự chặn một lần xui', e: '🧿', price: 7 },
  { n: 'Bẫy chuột', d: 'Đặt tại chỗ, ai qua mất xu cho bạn', e: '🪤', price: 6 },
  { n: 'Pháo tép', d: 'Một người rơi 8 xu', e: '🧨', price: 6, target: true },
  { n: 'Dây thừng', d: 'Một người chỉ đi 1 tới 3 bước', e: '🪢', price: 5, target: true },
  { n: 'Tay khéo', d: 'Mượn đỡ 7 xu của người khác', e: '🤏', price: 8, target: true },
  { n: 'Đổi chỗ', d: 'Tráo chỗ đứng với một người', e: '🔀', price: 9, target: true },
  { n: 'Loa làng', d: 'Dời lá cờ đi nơi khác', e: '📣', price: 6 },
  { n: 'Phiếu nửa giá', d: 'Lá cờ kế tiếp giảm một nửa', e: '🎫', price: 8 },
  { n: 'Lộc đôi', d: 'Trò chơi lượt này được gấp đôi xu', e: '🧧', price: 7 },
]
export const DICE = [{ n: 'Xúc xắc tre', d: '1 tới 8', f: [1, 2, 3, 4, 5, 6, 7, 8] }, { n: 'Xúc xắc rùa', d: '1 tới 4, thêm 3 xu', f: [1, 2, 3, 4] }, { n: 'Xúc xắc hổ', d: 'Được ăn cả, ngã về không', f: [0, 0, 7, 9, 10, 12] }]
export interface Seat { at: number; from: number; hop: number; coins: number; flags: number; items: number[]; die: number; roll: number; steps: number; done: boolean; prompt: Prompt | null; bonus: number; slow: boolean; double: boolean; half: boolean; extra: number; twice: boolean; games: number; walked: number; bad: number; bought: number; duels: number; note: Text }
interface Prompt { k: 'branch' | 'buy' | 'shop' | 'target' | 'exact' | 'duel'; till: number; opts: Btn[]; vals: number[]; hint: Text; item?: number; def: number; wait: number }
export interface BoardState { id: string; turn: number; turns: number; sub: 'open' | 'choose' | 'roll' | 'move' | 'land' | 'duel' | 'bonus'; t: number; flag: number; price: number; night: boolean; tide: number; dragon: number; traps: [number, string][]; seats: Seat[]; note: Text; last: boolean; awards: { name: string; who: string[]; text: Text }[] }
export type Request = { mini: 'duel'; who: Pl[] } | { mini: 'any' } | { mini: 'end' } | null

const PRICE = 20
export class BoardGame {
  s: BoardState
  B: Board
  private clock = 0
  private duel: { a: number; b: number } | null = null
  private moveT = 0
  private awards: BoardState['awards'] = []
  constructor(private p: Pl[], id: string, turns: number, private r: Rng, private lvl: number, private ev: EventLog, private buzz: (p: Pl, v: number | number[]) => void) {
    this.B = boardById(id)
    const seat = (): Seat => ({ at: 0, from: 0, hop: 1, coins: 10, flags: 0, items: [], die: 0, roll: 0, steps: 0, done: false, prompt: null, bonus: 0, slow: false, double: false, half: false, extra: 0, twice: false, games: 0, walked: 0, bad: 0, bought: 0, duels: 0, note: '' })
    this.s = { id: this.B.id, turn: 1, turns, sub: 'open', t: 3.5, flag: 0, price: PRICE, night: false, tide: 0, dragon: -1, traps: [], seats: p.map(seat), note: msg(this.B.about), last: false, awards: [] }
    p.forEach((_, i) => this.give(i, this.int(0, 13), true))
    this.moveFlag()
  }
  private int(a: number, b: number) { return a + floor(this.r() * (b - a + 1)) }
  private name(i: number) { return this.p[i].name }
  private sfx(k: string) { this.ev.push('s', { a: k }) }
  private pop(i: number, t: Text, c = '#ffd23f') { const n = this.B.nodes[this.s.seats[i].at]; this.ev.push('pop', { a: t, b: c, x: n.x, y: 1.5, z: n.z }) }
  private isBot(i: number) { return this.p[i].bot || this.p[i].off }
  /** Cộng trừ xu, bùa chặn được một lần mất. */
  coins(i: number, n: number, guard = false) {
    const q = this.s.seats[i]
    if (n < 0 && guard) { const k = q.items.indexOf(5); if (k >= 0) { q.items.splice(k, 1); this.pop(i, 'Bùa đỡ!', '#7ae0ff'); this.sfx('shield'); return 0 } }
    const d = max(-q.coins, n); q.coins += d; if (d) this.pop(i, (d > 0 ? '+' : '') + d, d > 0 ? '#ffd23f' : '#ff6a5a'); return d
  }
  give(i: number, item: number, quiet = false) { const q = this.s.seats[i]; if (q.items.length >= 3) { if (!quiet) this.coins(i, 3); return } q.items.push(item); if (!quiet) { this.pop(i, msg(ITEMS[item].n), '#a8ff9a'); this.sfx('item') } }
  /** Cách đi từ a tới b, tính cả cầu đang đóng. */
  dist(a: number, b: number) { const seen = new Set([a]); let q = [a], d = 0; while (q.length && d < 80) { if (q.includes(b)) return d; const nq: number[] = []; for (const x of q) for (const y of this.open(x)) if (!seen.has(y)) { seen.add(y); nq.push(y) } q = nq; d++ } return 99 }
  open(a: number) { const l = this.B.nodes[a].next, o = l.filter((n) => { const t = this.B.nodes[n].tide; return t === undefined || t === this.s.tide }); return o.length ? o : l }
  private moveFlag() { const s = this.s, l = this.B.spots.filter((n) => n !== s.flag && s.seats.every((q) => this.dist(q.at, n) >= 3)); const all = l.length ? l : this.B.spots.filter((n) => n !== s.flag); s.flag = all[this.int(0, all.length - 1)] }
  cost(i: number) { const q = this.s.seats[i]; return q.half ? floor(this.s.price / 2) : this.s.price }
  /** Thứ hạng hiện tại: cờ trước, xu sau. */
  standing(i: number) { const q = this.s.seats[i]; return q.flags * 1000 + q.coins }
  private order() { return this.s.seats.map((_, i) => i).sort((a, b) => this.standing(b) - this.standing(a)) }
  private ask(i: number, k: Prompt['k'], opts: Btn[], vals: number[], hint: Text, sec: number, def: number, item?: number) { this.s.seats[i].prompt = { k, opts, vals, hint, till: this.clock + sec, def, item, wait: this.clock + (this.isBot(i) ? [1.4, 0.9, 0.6][this.lvl] * (0.6 + this.r()) : 0) }; this.buzz(this.p[i], 60) }
  private others(i: number) { const l = this.p.map((_, j) => j).filter((j) => j !== i); return { opts: l.map((j) => ({ t: this.name(j) as Text, c: this.p[j].color, big: `${this.s.seats[j].coins}` })), vals: l } }

  private startTurn() {
    const s = this.s; s.sub = 'choose'; s.t = 14
    s.last = s.turn > s.turns - 3
    s.night = s.id === 'lang' && floor((s.turn - 1) / 2) % 2 === 1
    s.tide = s.id === 'song' ? (s.turn - 1) % 2 : 0
    s.price = s.night ? 15 : PRICE
    if (s.id === 'nui') s.dragon = s.turn % 2 === 0 ? this.int(0, 2) : -1
    s.note = s.last && s.turn === s.turns - 2 ? 'Ba lượt cuối: ô lộc và ô xui đều gấp đôi!' : s.dragon >= 0 ? msg('Rồng sắp phun lửa {0}!', ['sườn trái', 'giữa núi', 'sườn phải'].map((x) => msg(x))[s.dragon]) : s.night ? 'Đêm xuống: cờ rẻ, ô xui mất gấp đôi' : msg('Lượt {0}/{1}: chọn xúc xắc', s.turn, s.turns)
    for (const q of s.seats) { q.done = false; q.die = 0; q.roll = 0; q.steps = 0; q.slow = false; q.extra = 0; q.twice = false; q.prompt = null; q.note = '' }
    this.sfx('bell')
  }
  private useItem(i: number, k: number, target = -1) {
    const s = this.s, q = s.seats[i], at = q.items.indexOf(k); if (at < 0) return
    const t = target >= 0 ? s.seats[target] : null
    if (ITEMS[k].target && !t) { const o = this.others(i); if (o.vals.length) this.ask(i, 'target', o.opts, o.vals, msg(ITEMS[k].d), 8, -1, k); return }
    if (k === 2) { if (target < 0) { this.ask(i, 'exact', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ t: String(n) })), [1, 2, 3, 4, 5, 6, 7, 8], 'Chọn số bước', 8, -1, k); return } }
    if (k === 5) return
    q.items.splice(at, 1); this.sfx('pickup'); q.note = msg(ITEMS[k].n)
    this.pop(i, `${ITEMS[k].e}`, '#ffffff')
    const block = () => { const g = t!.items.indexOf(5); if (g >= 0) { t!.items.splice(g, 1); this.pop(target, 'Bùa đỡ!', '#7ae0ff'); this.sfx('shield'); return true } return false }
    if (k === 0) q.extra += 3
    else if (k === 1) q.twice = true
    else if (k === 2) { q.roll = target; q.die = -1; q.done = true }
    else if (k === 3 && t) this.jump(i, t.at)
    else if (k === 4) { const before = this.B.nodes.findIndex((n) => n.next.includes(s.flag)); this.jump(i, max(0, before)) }
    else if (k === 6) { s.traps = s.traps.filter(([n]) => n !== q.at); s.traps.push([q.at, this.p[i].id]) }
    else if (k === 7 && t) { if (!block()) this.coins(target, -8) }
    else if (k === 8 && t) { if (!block()) { t.slow = true; this.pop(target, '🪢') } }
    else if (k === 9 && t) { if (!block()) { const n = -this.coins(target, -7); this.coins(i, n) } }
    else if (k === 10 && t) { if (!block()) { const a = q.at; this.jump(i, t.at); this.jump(target, a) } }
    else if (k === 11) this.moveFlag()
    else if (k === 12) q.half = true
    else if (k === 13) q.double = true
  }
  private jump(i: number, to: number) { const q = this.s.seats[i]; q.from = q.at; q.at = to; q.hop = 0; this.sfx('warp') }

  /** Xúc xắc nên chọn: máy khôn nhắm đúng tầm lá cờ. */
  private botChoose(i: number) {
    const s = this.s, q = s.seats[i], d = this.dist(q.at, s.flag)
    if (q.items.length && this.r() < [0.25, 0.45, 0.7][this.lvl]) {
      const lead = this.order().find((j) => j !== i) ?? 0
      for (const k of [...q.items]) {
        if (k === 5 || (k === 4 && (q.coins < this.cost(i) || d < 5)) || (k === 2 && (d > 8 || q.coins < this.cost(i))) || (k === 12 && q.coins < 10)) continue
        if (k === 3 && this.dist(s.seats[lead].at, s.flag) >= d) continue
        if (k === 10 && this.dist(s.seats[lead].at, s.flag) + 3 >= d) continue
        if (k === 11 && this.dist(s.seats[lead].at, s.flag) > 6) continue
        this.useItem(i, k, ITEMS[k].target ? lead : k === 2 ? clamp(d, 1, 8) : -1); break
      }
    }
    if (q.done) return
    let die = 0; if (this.lvl && q.coins >= this.cost(i)) die = d <= 4 ? 1 : d >= 9 ? 2 : 0; else if (this.r() < 0.25) die = this.int(1, 2)
    q.die = die; q.done = true
  }
  private rollAll() {
    const s = this.s, low = this.order().at(-1)!
    s.sub = 'roll'; s.t = 2.2
    s.seats.forEach((q, i) => {
      const prompt = q.prompt; q.prompt = null; void prompt
      if (q.die !== -1) { const f = q.slow ? DICE[1].f : DICE[q.die].f, one = () => f[this.int(0, f.length - 1)]; q.roll = one() + (q.twice ? one() : 0); if (q.die === 1 && !q.slow) this.coins(i, 3) }
      q.roll += q.extra + (this.p.length > 2 && i === low && s.turn > 2 ? 1 : 0)
      q.steps = q.roll; q.walked += q.roll; this.pop(i, msg('{0} bước', q.roll), '#ffffff')
    })
    this.sfx('dice'); s.note = 'Cả làng cùng đi!'
  }
  private arrive(i: number) {
    const s = this.s, q = s.seats[i]
    const trap = s.traps.find(([n, who]) => n === q.at && who !== this.p[i].id)
    if (trap) { s.traps.splice(s.traps.indexOf(trap), 1); const o = this.p.findIndex((p) => p.id === trap[1]), n = -this.coins(i, -8, true); if (n && o >= 0) this.coins(o, n); q.bad++; this.sfx('hit'); this.buzz(this.p[i], 200) }
    if (q.at === s.flag) {
      if (q.coins >= this.cost(i)) this.ask(i, 'buy', [{ t: msg('Mua ({0} xu)', this.cost(i)), big: '🚩' }, { t: 'Thôi' }], [1, 0], 'Lá cờ hội đang ở ngay đây!', 7, 1)
      else this.pop(i, msg('Cần {0} xu', this.cost(i)), '#ffffff')
    }
    if (this.B.nodes[q.at].k === 'shop') {
      // Người đứng cuối được giá mềm
      const off = this.order().at(-1) === i ? 2 : 0, stock = [0, 1, 2].map(() => this.int(0, 13)).filter((k, j, a) => a.indexOf(k) === j && q.coins >= ITEMS[k].price - off)
      if (stock.length && q.items.length < 3) this.ask(i, 'shop', [...stock.map((k) => ({ t: msg('{0}: {1} xu', msg(ITEMS[k].n), ITEMS[k].price - off), big: ITEMS[k].e })), { t: 'Thôi' }], [...stock.map((k) => k * 10 + off), -1], 'Hàng xén ghé làng', 8, -1)
    }
  }
  private buy(i: number) { const s = this.s, q = s.seats[i], c = this.cost(i); if (q.coins < c || q.at !== s.flag) return; q.coins -= c; q.flags++; q.bought++; q.half = false; this.sfx('win'); this.buzz(this.p[i], [80, 40, 200]); this.ev.push('flag', { a: i }); s.note = msg('{0} giành được cờ hội!', this.name(i)); this.moveFlag() }
  private answer(i: number, v: number) {
    const q = this.s.seats[i], m = q.prompt!; q.prompt = null
    if (m.k === 'buy') { if (v === 1) this.buy(i) }
    else if (m.k === 'shop') { if (v >= 0) { const k = floor(v / 10), price = ITEMS[k].price - (v % 10); if (q.coins >= price) { q.coins -= price; this.give(i, k) } } }
    else if (m.k === 'branch') { const n = this.B.nodes[v]; if (n.toll) this.coins(i, -n.toll); this.go(i, v) }
    else if (m.k === 'target') { if (v >= 0) this.useItem(i, m.item!, v) }
    else if (m.k === 'exact') { if (v >= 0) this.useItem(i, 2, v) }
    else if (m.k === 'duel') this.duel = { a: i, b: v }
  }
  private go(i: number, to: number) { const q = this.s.seats[i]; q.from = q.at; q.at = to; q.hop = 0; q.steps--; this.sfx('tick'); this.arrive(i) }
  private prompts(all: Pl[]) {
    this.s.seats.forEach((q, i) => {
      const m = q.prompt; if (!m) return
      const p = all[i]
      if (this.isBot(i) && this.clock >= m.wait) {
        let v = m.def
        if (m.k === 'buy') v = 1
        else if (m.k === 'shop') v = this.r() < 0.6 ? m.vals[this.int(0, m.vals.length - 1)] : -1
        else if (m.k === 'branch') { const sorted = [...m.vals].sort((a, b) => this.dist(a, this.s.flag) - this.dist(b, this.s.flag)); v = this.lvl && q.coins >= this.cost(i) - 4 ? sorted[0] : m.vals[this.int(0, m.vals.length - 1)] }
        else v = m.vals[this.lvl === 2 ? m.vals.reduce((best, j, k) => (this.standing(j) > this.standing(m.vals[best]) ? k : best), 0) : this.int(0, m.vals.length - 1)]
        if (m.k === 'exact') v = clamp(this.dist(q.at, this.s.flag), 1, 8)
        this.answer(i, v); return
      }
      if (p.pk >= 0 && p.pk < m.vals.length && !m.opts[p.pk].off) { this.answer(i, m.vals[p.pk]); p.pk = -1 } else if (this.clock >= m.till) this.answer(i, m.k === 'duel' ? m.vals[0] : m.def)
    })
  }
  private land() {
    const s = this.s, k2 = s.last ? 2 : 1; s.sub = 'land'; s.t = 3.6; s.note = 'Xem ô mình đứng'
    let duelist = -1
    s.seats.forEach((q, i) => {
      const k: Tile = this.B.nodes[q.at].k
      if (k === 'plus' || k === 'start') { this.coins(i, 4 * k2); this.sfx('item') }
      else if (k === 'minus') { q.bad++; this.coins(i, -4 * k2 * (s.night ? 2 : 1), true); this.sfx('down') }
      else if (k === 'item') this.give(i, this.int(0, 13))
      else if (k === 'event') this.event(i)
      else if (k === 'duel' && duelist < 0 && this.p.length > 1) duelist = i
    })
    if (s.dragon >= 0) s.seats.forEach((q, i) => { const x = this.B.nodes[q.at].x, side = x < -4 ? 0 : x > 4 ? 2 : 1; if (side === s.dragon) { q.bad++; this.coins(i, -8, true); this.pop(i, '🔥', '#ff6a2a'); this.sfx('flame') } })
    if (duelist >= 0) { const o = this.others(duelist); this.ask(duelist, 'duel', o.opts, o.vals, 'Thách đấu ai? Thắng lấy 10 xu', 7, o.vals[0]); s.sub = 'duel'; s.note = msg('{0} thách đấu!', this.name(duelist)); this.sfx('clash') }
  }
  private event(i: number) {
    const s = this.s, q = s.seats[i], k = this.int(0, 9), low = this.order().at(-1)!
    const say = (t: Text) => { s.note = t; this.sfx('wave') }
    if (k === 0) { say('Hội mở: cả làng được 3 xu'); s.seats.forEach((_, j) => this.coins(j, 3)) }
    else if (k === 1) { say(msg('{0} trúng lộc lớn', this.name(i))); this.coins(i, 10) }
    else if (k === 2) { say(msg('{0} đánh rơi túi tiền', this.name(i))); q.bad++; this.coins(i, -6, true) }
    else if (k === 3) { say(msg('Lá lành đùm lá rách: {0} được giúp', this.name(low))); if (low !== i) { const n = -this.coins(i, -5); this.coins(low, n) } else this.coins(low, 6) }
    else if (k === 4) { say(msg('{0} nhặt được bảo bối', this.name(i))); this.give(i, this.int(0, 13)) }
    else if (k === 5) { say('Gió cuốn lá cờ sang nơi khác'); this.moveFlag() }
    else if (k === 6) { const j = (i + this.int(1, max(1, this.p.length - 1))) % this.p.length; say(msg('Lốc xoáy tráo chỗ {0} và {1}', this.name(i), this.name(j))); const a = q.at; this.jump(i, s.seats[j].at); this.jump(j, a) }
    else if (k === 7) { say(msg('Mừng tuổi: ai cũng lì xì {0}', this.name(i))); s.seats.forEach((_, j) => { if (j !== i) { const n = -this.coins(j, -2); this.coins(i, n) } }) }
    else if (k === 8) { say(msg('Trâu lạc đường chở {0} về đình', this.name(i))); this.jump(i, 0); this.coins(i, 5) }
    else { say('Mưa xu: người ít xu nhất nhặt được nhiều'); s.seats.forEach((o, j) => this.coins(j, o.coins < 12 ? 7 : 2)) }
  }
  private endTurn() {
    const s = this.s, o = this.order(), low = o.at(-1)!, top = o[0]
    // Lộc làng cho người đứng cuối, cách càng xa càng được thêm bảo bối
    if (this.p.length > 1) { const gap = s.seats[top].flags - s.seats[low].flags; this.coins(low, 3 + min(4, gap * 2)); if (gap >= 2) this.give(low, this.int(0, 13)) }
    if (s.turn >= s.turns) return this.finish()
    s.turn++; this.startTurn(); return null
  }
  private finish(): Request {
    const s = this.s; s.sub = 'bonus'; s.t = 2; s.note = 'Cuối hội: xét giải thưởng thêm'
    const cats: [string, (q: Seat) => number, string][] = [['Vua trò chơi', (q) => q.games, '{0} xu từ trò chơi'], ['Đôi chân vạn dặm', (q) => q.walked, '{0} bước'], ['Số nhọ', (q) => q.bad, '{0} lần xui'], ['Tay chơi hàng xén', (q) => q.items.length, 'còn {0} bảo bối'], ['Vua thách đấu', (q) => q.duels, 'thắng {0} lần']]
    for (let i = cats.length - 1; i > 0; i--) { const j = this.int(0, i); [cats[i], cats[j]] = [cats[j], cats[i]] }
    this.awards = cats.map(([name, f, text]) => { const v = max(...s.seats.map(f)); return { name, v, who: s.seats.map((q, i) => (f(q) === v ? this.p[i].id : '')).filter(Boolean), text: msg(text, v) } }).filter((a) => a.v > 0).slice(0, 3).map(({ name, who, text }) => ({ name, who, text }))
    return null
  }
  /** Xu thưởng sau trò chơi. rank 1 là nhất. */
  reward(n: number[]) { n.forEach((v, i) => { const q = this.s.seats[i], k = v * (q.double ? 2 : 1); q.double = false; q.games += k; this.coins(i, k) }) }
  duelDone(winner: number) {
    const d = this.duel; this.duel = null; if (!d) return
    if (winner >= 0) { const w = winner === d.a ? d.a : d.b, l = winner === d.a ? d.b : d.a, n = -this.coins(l, -10, true); this.coins(w, n); this.s.seats[w].duels++; this.s.note = msg('{0} thắng trận thách đấu', this.name(w)) } else this.s.note = 'Hai bên bất phân thắng bại'
    this.s.sub = 'land'; this.s.t = 2.5
  }
  /** Sau trò chơi của lượt thì sang lượt mới. */
  afterMini(): Request { return this.endTurn() ?? null }

  step(dt: number, all: Pl[]): Request {
    const s = this.s; this.clock += dt; s.t -= dt
    for (const q of s.seats) q.hop = min(1, q.hop + dt / 0.24)
    if (s.sub === 'open') { if (s.t <= 0) this.startTurn(); return null }
    if (s.sub === 'choose') {
      s.seats.forEach((q, i) => {
        if (this.isBot(i)) { if (!q.done && s.t < 13 - this.p[i].slot * 0.25) this.botChoose(i); if (q.prompt) this.prompts(all); return }
        const p = all[i]
        if (!q.done && !q.prompt && p.pk >= 0) { if (p.pk < 3) { q.die = p.pk; q.done = true; this.sfx('click') } else { const k = q.items[p.pk - 3]; if (k !== undefined) this.useItem(i, k) } p.pk = -1 }
      })
      this.prompts(all)
      if (s.t <= 0 || s.seats.every((q) => q.done && !q.prompt)) this.rollAll()
      return null
    }
    if (s.sub === 'roll') { if (s.t <= 0) { s.sub = 'move'; this.moveT = 0 } return null }
    if (s.sub === 'move') {
      this.prompts(all); this.moveT -= dt
      if (this.moveT <= 0) {
        this.moveT = 0.3
        s.seats.forEach((q, i) => {
          if (q.steps <= 0 || q.prompt) return
          const next = this.open(q.at).filter((n) => !this.B.nodes[n].toll || q.coins >= this.B.nodes[n].toll!)
          const l = next.length ? next : this.open(q.at)
          if (l.length === 1) this.go(i, l[0])
          else this.ask(i, 'branch', l.map((n) => { const a = this.B.nodes[q.at], b = this.B.nodes[n], dx = b.x - a.x, dz = b.z - a.z, arrow = abs(dx) > abs(dz) ? (dx > 0 ? '→' : '←') : dz > 0 ? '↓' : '↑'; return { t: b.toll ? msg('Cáp treo ({0} xu)', b.toll) : msg('Cách cờ {0} bước', 1 + this.dist(n, s.flag)), big: arrow } }), l, msg('Ngã rẽ! Còn {0} bước', q.steps), 6, l[0])
        })
      }
      if (s.seats.every((q) => q.steps <= 0 && !q.prompt && q.hop >= 1)) this.land()
      return null
    }
    if (s.sub === 'duel') {
      this.prompts(all)
      const d = this.duel as { a: number; b: number } | null
      if (d && s.t <= 2) return { mini: 'duel', who: [all[d.a], all[d.b]] }
      return null
    }
    if (s.sub === 'land') { if (s.t <= 0) return { mini: 'any' }; return null }
    if (s.sub === 'bonus' && s.t <= 0) {
      const a = this.awards.shift()
      if (a) { s.awards.push(a); s.t = 3.2; this.p.forEach((p, i) => { if (a.who.includes(p.id)) { s.seats[i].flags++; this.buzz(p, 200) } }); s.note = msg('{0}: thêm một cờ', msg(a.name)); this.sfx('win') } else return { mini: 'end' }
    }
    return null
  }
  pad(i: number): Pad {
    const s = this.s, q = s.seats[i], m = q.prompt
    const head = msg('{0} xu · {1} cờ', q.coins, q.flags)
    if (m) return { ui: 'pick', cols: m.opts.length > 4 ? 4 : m.opts.length, hint: m.hint, big: head, items: m.opts }
    if (s.sub === 'choose' && !q.done) return { ui: 'pick', cols: 3, big: head, hint: q.items.length ? 'Dùng bảo bối trước, rồi chọn xúc xắc' : 'Chọn xúc xắc', items: [...DICE.map((d) => ({ t: msg('{0}: {1}', msg(d.n), msg(d.d)), big: '🎲', c: '#bfe0ff' })), ...q.items.map((k) => ({ t: msg('{0}: {1}', msg(ITEMS[k].n), msg(ITEMS[k].d)), big: ITEMS[k].e, off: k === 5 }))] }
    return { ui: 'wait', big: head, hint: s.sub === 'choose' ? 'Chờ mọi người chọn' : q.steps ? msg('Còn {0} bước', q.steps) : 'Xem bàn cờ trên TV' }
  }
}
