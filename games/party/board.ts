/**
 * Hội choảng: đi từng người trên bàn, dùng đồ nghề đánh nhau, mang xu tới rương đổi cúp.
 * Mỗi vòng kết thúc bằng một trò, hạng của trò quyết định ai đi trước ở vòng sau.
 */
import { clamp, msg, type EventLog, type Rng, type Text } from '@arcade/sdk'
import { boardById, type Board, type Tile } from './boards'
import type { BoardPad, Btn, Pad, Pl } from './core'
import { COMMON, RARE, W, WEAPONS } from './weapons'

const { max, min, floor, ceil, hypot, atan2, cos, sin, PI, abs, round } = Math
export const HP = 30, BAG = 5, /** Giây đi bộ một ô, và khi cưỡi pháo. */ HOP = 0.62, FLY = 0.24, /** Mỗi trang hướng dẫn đầu ván. */ SLIDE = 6.5, SLIDES = 5, /** Xúc xắc dừng lại khi còn từng này giây để cả nhà kịp đọc số. */ SHOW = 1.1
export interface Seat {
  at: number; from: number; hop: number; coins: number; cups: number; hp: number; items: number[]; rom: boolean; stink: number;
  steps: number; skip: boolean; /** Hạng trò vừa rồi. */ rank: number; dmg: number; games: number; kills: number; got: number; hurt: number
}
/** Bảng giải thích ô vừa giẫm. */
export interface Card { k: Tile; n: Text; d: Text; c: 'good' | 'bad' | 'info' }
export type Sub = 'open' | 'order' | 'turn' | 'menu' | 'aim' | 'act' | 'dice' | 'move' | 'ask' | 'land' | 'event' | 'ghost' | 'night' | 'bonus' | 'end'
export interface AimState { k: number; /** Góc ngắm, radian, 0 là +z. */ a: number; who: number; x: number; z: number; list: number[] }
export interface ActState { k: number; by: number; to: number[]; a: number; x: number; z: number; t: number; /** Lúc gây đòn. */ hit: number; dur: number; done: boolean; note: Text }
export interface BoardState {
  id: string; seed: number; round: number; rounds: number; goal: number; sub: Sub; t: number; clock: number; cur: number; order: number[]; chests: number[]; caches: [number, number][]; seats: Seat[]
  owned: [node: number, seat: number, kind: 0 | 1][]; piles: [node: number, coins: number][]; ghost: { at: number; by: number } | null; ke: number
  aim: AimState | null; act: ActState | null; roll: number; zone: number[]; note: Text; ask: { k: Prompt['k']; hint: Text; at: number[] } | null; map: boolean; last: boolean; /** Trang hướng dẫn đang mở. */ slide: number; card: Card | null; awards: { name: string; who: string[]; text: Text }[]
}
export type Request = { mini: 'duel'; who: Pl[] } | { mini: 'any' } | { mini: 'end' } | null
interface Prompt { k: 'branch' | 'chest' | 'shop' | 'land' | 'exact'; opts: Btn[]; vals: number[]; hint: Text; def: number; wait: number }

export class BoardGame {
  s: BoardState
  B: Board
  private q: Prompt | null = null
  private used = false
  private think = 0
  private duel: { a: number; b: number } | null = null
  private awards: BoardState['awards'] = []
  private bets = new Map<number, boolean>()
  private queue: number[] = []
  private endNow = false
  constructor(private p: Pl[], id: string, rounds: number, goal: number, private r: Rng, private lvl: number, private ev: EventLog, private buzz: (p: Pl, v: number | number[]) => void, /** Nhịp chơi, 1 là thong thả. */ private pace = 1) {
    const seed = floor(r() * 1e6); this.B = boardById(id, seed)
    const seats = p.map((): Seat => ({ at: 0, from: 0, hop: 1, coins: 10, cups: 0, hp: HP, items: [], rom: false, stink: 0, steps: 0, skip: false, rank: 0, dmg: 0, games: 0, kills: 0, got: 0, hurt: 0 }))
    this.s = { id: this.B.id, seed, round: 1, rounds, goal, sub: 'open', t: SLIDE * SLIDES, slide: 0, card: null, clock: 0, cur: -1, order: p.map((_, i) => i), chests: [], caches: this.B.nodes.map((n, i): [number, number] => [n.k === 'cache' ? i : -1, 0]).filter(([i]) => i >= 0), seats, owned: [], piles: [], ghost: null, ke: -1, aim: null, act: null, roll: 0, zone: [], note: msg(this.B.about), ask: null, map: false, last: false, awards: [] }
    if (this.B.id === 'ma') this.s.ke = floor(this.B.nodes.length / 2)
    for (let i = 0; i < this.B.chests; i++) this.addChest()
    const o = this.s.order; for (let i = o.length - 1; i > 0; i--) { const j = this.int(0, i); [o[i], o[j]] = [o[j], o[i]] }
    // Người đi sau được bù thêm chút xu và đồ
    o.forEach((i, k) => { seats[i].coins += k; this.give(i, this.pick(COMMON), true); if (k >= o.length / 2) this.give(i, this.pick(COMMON), true) })
  }
  private int(a: number, b: number) { return a + floor(this.r() * (b - a + 1)) }
  private pick<T>(l: readonly T[]) { return l[floor(this.r() * l.length)] }
  name(i: number) { return this.p[i].name }
  private isBot(i: number) { return this.p[i].bot || this.p[i].off }
  node(i: number) { return this.B.nodes[this.s.seats[i].at] }
  private sfx(k: string, i = -1) { const n = i >= 0 ? this.node(i) : null; this.ev.push('s', { a: k, x: n?.x, y: n?.y, z: n?.z }) }
  private pop(i: number, t: Text, c = '#ffd23f') { const n = this.node(i); this.ev.push('pop', { a: t, b: c, x: n.x, y: n.y + 0.9, z: n.z }) }
  /** Sự kiện để màn hình diễn: x là số ghế. */
  private fx(k: string, i: number, e: { a?: any; b?: any; z?: number } = {}) { this.ev.push(k, { x: i, ...e }) }

  // ---------- của cải, máu ----------
  coins(i: number, n: number) { const q = this.s.seats[i], d = max(-q.coins, round(n)); q.coins += d; if (d > 0) q.got += d; if (d) this.pop(i, (d > 0 ? '+' : '') + d + ' 🪙', d > 0 ? '#ffd23f' : '#ff8a7a'); return d }
  give(i: number, k: number, quiet = false) { const q = this.s.seats[i]; if (q.items.length >= BAG) { if (!quiet) this.coins(i, 4); return } q.items.push(k); if (!quiet) { this.pop(i, `${WEAPONS[k].e}`, '#a8ff9a'); this.fx('got', i, { a: k }); this.sfx('item', i); this.buzz(this.p[i], 40) } }
  heal(i: number, n: number) { const q = this.s.seats[i], d = min(HP - q.hp, n); q.hp += d; this.pop(i, `+${d} ♥`, '#7dff9a'); this.sfx('heal', i); this.fx('heal', i) }
  /** Càng về cuối, chết càng mất nhiều xu. */
  private lossRate() { return 0.4 + 0.4 * (this.s.round / max(1, this.s.rounds)) }
  /** by là người gây đòn, -1 là bẫy hay quái. a là hướng văng. */
  hurt(i: number, n: number, by = -1, a = this.r() * 6.28, drop = true) {
    const s = this.s, q = s.seats[i]; if (q.hp <= 0) return 0
    if (q.rom) { q.rom = false; this.pop(i, 'Bù nhìn đỡ!', '#7ae0ff'); this.sfx('shield', i); this.fx('block', i); return 0 }
    const d = min(q.hp, n); q.hp -= d; q.hurt += d; if (by >= 0 && by !== i) s.seats[by].dmg += d
    this.pop(i, `-${d} ♥`, '#ff6a5a'); this.buzz(this.p[i], q.hp > 0 ? 180 : [200, 80, 300])
    const dead = q.hp <= 0, lost = drop || dead ? min(q.coins, dead ? max(8, ceil(q.coins * this.lossRate())) : ceil(d * 0.4)) : 0
    if (lost > 0) { q.coins -= lost; this.pile(q.at, lost) }
    this.fx(dead ? 'die' : 'hurt', i, { a, b: d, z: lost }); this.sfx(dead ? 'down' : 'hit', i)
    if (dead) { if (by >= 0 && by !== i) { s.seats[by].kills++; s.note = msg('{0} hạ gục {1}!', this.name(by), this.name(i)) } else s.note = msg('{0} đo ván!', this.name(i)) }
    return d
  }
  private pile(at: number, n: number) { const o = this.s.piles.find(([k]) => k === at); if (o) o[1] += n; else this.s.piles.push([at, n]) }
  private respawn(i: number) { const s = this.s, q = s.seats[i], g = this.B.nodes.map((n, k) => (n.grave ? k : -1)).filter((k) => k >= 0); const free = g.filter((k) => !s.seats.some((o, j) => j !== i && o.at === k)), l = free.length ? free : g; q.at = q.from = l.sort((a, b) => this.dist(b, s.chests[0]) - this.dist(a, s.chests[0]))[this.int(0, l.length - 1)]; q.hop = 1; q.hp = HP; q.stink = 0; q.steps = 0; this.fx('back', i); this.sfx('warp', i) }

  // ---------- đường đi ----------
  dist(a: number, b: number) { if (a === b) return 0; const seen = new Uint8Array(this.B.nodes.length); seen[a] = 1; let q = [a], d = 0; while (q.length) { d++; const nq: number[] = []; for (const x of q) for (const y of this.B.nodes[x].next) { if (y === b) return d; if (!seen[y]) { seen[y] = 1; nq.push(y) } } q = nq } return 99 }
  near(a: number) { return min(...this.s.chests.map((c) => this.dist(a, c) || 99)) }
  private addChest() { const s = this.s, l = this.B.spots.filter((n) => !s.chests.includes(n) && s.seats.every((q) => { const d = this.dist(q.at, n); return d >= 6 && d < 99 })), all = l.length ? l : this.B.spots.filter((n) => !s.chests.includes(n) && s.seats.every((q) => q.at !== n)); const c = this.pick(all.length ? all : this.B.spots); s.chests.push(c); return c }
  /** Cúp càng nhiều thì cúp sau càng đắt, để ai dẫn trước cũng còn phải lo. */
  cost(i: number) { return 30 + this.s.seats[i].cups * 6 }
  standing(i: number) { const q = this.s.seats[i]; return q.cups * 1000 + q.coins }
  ranking() { return this.s.seats.map((_, i) => i).sort((a, b) => this.standing(b) - this.standing(a)) }
  private flat(i: number, j: number) { const a = this.node(i), b = this.node(j); return hypot(a.x - b.x, a.z - b.z) }
  private bearing(i: number, j: number) { const a = this.node(i), b = this.node(j); return atan2(b.x - a.x, b.z - a.z) }
  private foes(i: number) { return this.s.seats.map((_, j) => j).filter((j) => j !== i && this.s.seats[j].hp > 0) }
  /** Ai nằm trong tầm vũ khí khi ngắm hướng a. */
  inCone(i: number, k: number, a: number) { const w = WEAPONS[k]; return this.foes(i).filter((j) => { const d = this.flat(i, j); if (d > w.range!) return false; if (d < 1.2) return true; const e = this.bearing(i, j) - a; return abs(atan2(sin(e), cos(e))) < max(w.cone!, 0.75 / d) }).sort((x, y) => this.flat(i, x) - this.flat(i, y)) }

  // ---------- lượt ----------
  private set(sub: Sub, t: number) { this.s.sub = sub; this.s.t = t }
  private startRound() { const s = this.s; s.last = s.round > s.rounds - 2; s.note = s.round === s.rounds ? 'Vòng cuối! Ô lộc và bẫy đều gấp đôi' : msg('Vòng {0}/{1}: thứ tự đi', s.round, s.rounds); this.queue = [...s.order]; s.cur = -1; this.set('order', 3.8); this.sfx('bell'); for (const c of s.caches) if (c[1] > 0) c[1]-- }
  private nextSeat() {
    const s = this.s; s.aim = null; s.act = null; s.zone = []; s.ask = null; this.q = null; s.map = false; s.roll = 0; s.card = null
    s.seats.forEach((q, i) => { if (q.hp <= 0) this.respawn(i) })
    const i = this.queue.shift(); if (i === undefined) { s.cur = -1; return this.monsters() }
    s.cur = i; const q = s.seats[i]; this.used = false; q.steps = 0
    if (q.stink > 0) { q.stink--; this.hurt(i, 4, -1, undefined, false); if (q.hp <= 0) { this.set('land', 3); return } }
    if (q.skip) { q.skip = false; s.note = msg('{0} bị nhốt trong hộp quà, mất lượt', this.name(i)); this.set('land', 3); return }
    s.note = msg('Lượt của {0}', this.name(i)); this.set('turn', 2); this.buzz(this.p[i], [60, 40, 60]); this.fx('turn', i)
  }
  private use(k: number) {
    const s = this.s, i = s.cur, q = s.seats[i], w = WEAPONS[k], at = q.items.indexOf(k); if (at < 0 || this.used || q.stink > 0) return
    if (k === W.vang) { this.askNow('exact', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ t: String(n), big: n === this.near(q.at) ? '🏆' : '' })), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'Muốn đi mấy bước?', 0); return }
    if (w.aim === 'now') { q.items.splice(at, 1); this.fire(k, 0, []); return }
    const f = this.foes(i); if (!f.length) return
    const n = this.node(i), list = f.sort((a, b) => this.standing(b) - this.standing(a)), near = [...f].sort((a, b) => this.flat(i, a) - this.flat(i, b))[0]
    s.aim = { k, a: w.aim === 'dir' ? this.bearing(i, near) + (this.isBot(i) ? 0.9 : 0.5) : 0, who: 0, x: n.x, z: n.z + 1.2, list }; this.bets.clear(); this.set('aim', w.aim === 'drive' ? 11 : 12); this.think = 1.8 + this.r() * 0.6; s.note = msg('{0} rút {1} ra…', this.name(i), msg(w.n)); this.sfx('pickup', i); this.fx('draw', i, { a: k })
  }
  private release() {
    const s = this.s, a = s.aim!, i = s.cur, q = s.seats[i], w = WEAPONS[a.k]; q.items.splice(q.items.indexOf(a.k), 1); s.aim = null
    let to: number[]
    if (w.aim === 'dir') { to = this.inCone(i, a.k, a.a); if (a.k !== W.nam) to = to.slice(0, 1) }
    else if (w.aim === 'who') to = [a.list[a.who]]
    else { const all = s.seats.map((_, j) => j).filter((j) => s.seats[j].hp > 0); to = all.filter((j) => hypot(this.node(j).x - a.x, this.node(j).z - a.z) < w.range!) }
    this.fire(a.k, a.a, to, a.x, a.z)
    // Người ngoài đoán trúng hay trượt
    const hit = to.some((j) => j !== i); if (w.aim !== 'who') for (const [j, yes] of this.bets) if (yes === hit) this.coins(j, 2)
  }
  private fire(k: number, a: number, to: number[], x = 0, z = 0) {
    const s = this.s, T: Record<number, [number, number]> = { [W.dam]: [0.45, 1.9], [W.bap]: [0.25, 1.8], [W.pho]: [0.9, 1.6], [W.ong]: [0.8, 2.2], [W.nam]: [0.8, 1.9], [W.mit]: [0.05, 1.9], [W.trao]: [0.8, 1.7], [W.chay]: [1.1, 2.6], [W.phao]: [0.7, 9], [W.rom]: [0.5, 1.2], [W.qua]: [1.4, 2.8], [W.ma]: [1.2, 2.4], [W.loi]: [1.5, 3], [W.mam]: [0.8, 2], [W.dau]: [1.2, 1.8] }
    const [hit, dur0] = T[k] ?? [0.5, 1.5], dur = dur0 + 1.1; this.used = true; s.act = { k, by: s.cur, to, a, x, z, t: 0, hit, dur, done: false, note: '' }; this.set('act', dur); s.note = msg('{0} dùng {1}', this.name(s.cur), msg(WEAPONS[k].n)); this.fx('fire', s.cur, { a: k })
  }
  /** Khoảnh khắc món đồ có tác dụng. */
  private effect(A: ActState) {
    const s = this.s, i = A.by, q = s.seats[i], w = WEAPONS[A.k], ang = (j: number) => (this.flat(i, j) < 0.3 ? A.a : this.bearing(i, j))
    if (A.k === W.dam || A.k === W.bap) { if (!A.to.length) { this.pop(i, 'Trượt!', '#ffffff'); this.sfx('wave', i) } for (const j of A.to) this.hurt(j, w.dmg!, i, ang(j)) }
    else if (A.k === W.pho) this.heal(i, 20)
    else if (A.k === W.ong) { const l = this.foes(i).filter((j) => this.flat(i, j) < w.range!); A.to = l; for (const j of l) this.hurt(j, w.dmg!, i, ang(j), false); if (!l.length) this.pop(i, 'Không có ai ở gần', '#ffffff') }
    else if (A.k === W.nam) { if (!A.to.length) this.pop(i, 'Trượt!', '#ffffff'); for (const j of A.to) { const o = s.seats[j], n = -this.coins(j, -max(6, ceil(o.coins * 0.25))); if (n) this.coins(i, n); if (o.items.length) { const [it] = o.items.splice(this.int(0, o.items.length - 1), 1); this.give(i, it) } } }
    else if (A.k === W.mit) { this.ev.push('blast', { x: A.x, z: A.z, a: w.range }); if (!A.to.length) this.pop(i, 'Nổ hụt!', '#ffffff'); for (const j of A.to) this.hurt(j, w.dmg!, i, atan2(this.node(j).x - A.x, this.node(j).z - A.z)) }
    else if (A.k === W.trao) { const j = A.to[0], o = s.seats[j], a = q.at; if (o.rom) { o.rom = false; this.fx('block', j); this.pop(j, 'Bù nhìn đỡ!', '#7ae0ff') } else { q.at = q.from = o.at; o.at = o.from = a; q.hop = o.hop = 1; this.fx('warp', i); this.fx('warp', j); this.sfx('warp', i) } }
    else if (A.k === W.chay || A.k === W.loi) this.hurt(A.to[0], w.dmg!, i)
    else if (A.k === W.phao) { q.steps = 10; this.hopAlong(i) }
    else if (A.k === W.rom) { q.rom = true; this.sfx('shield', i) }
    else if (A.k === W.qua) {
      const v = this.r()
      if (v < 0.42) { const c = [...s.chests].sort((a, b) => this.dist(q.at, a) - this.dist(q.at, b))[0], b = this.B.nodes.findIndex((n) => n.next.includes(c)); q.at = q.from = max(0, b); q.hop = 1; this.fx('warp', i); this.sfx('warp', i); s.note = 'Ông Bụt đưa tới sát rương cúp!' }
      else if (v < 0.75) { this.give(i, this.pick(RARE)); this.coins(i, 8); s.note = 'Ông Bụt cho đồ xịn!' }
      else { this.used = true; q.skip = true; A.note = 'skip'; s.note = msg('{0} bị hút vào hộp!', this.name(i)); this.sfx('down', i); this.fx('warp', i) }
    } else if (A.k === W.ma) { s.ghost = { at: this.ahead(q.at, 3), by: i }; s.note = 'Con ma bắt đầu đi tuần…'; this.sfx('roar', i) }
    else if (A.k === W.mam) { const j = A.to[0], o = s.seats[j]; if (o.rom) { o.rom = false; this.fx('block', j) } else { o.stink = 3; this.pop(j, 'Hôi quá!', '#c8a0ff'); this.sfx('splat', j) } }
    else if (A.k === W.dau) this.duel = { a: i, b: A.to[0] }
  }
  private ahead(at: number, n: number) { for (let k = 0; k < n; k++) at = this.B.nodes[at].next[0]; return at }
  /** Bước kế trên đường ngắn nhất tới rương. */
  private towards(at: number) { return [...this.B.nodes[at].next].sort((a, b) => (this.s.chests.includes(a) ? 0 : this.near(a)) - (this.s.chests.includes(b) ? 0 : this.near(b)))[0] }
  private hopAlong(i: number) { const s = this.s, q = s.seats[i]; if (q.steps <= 0) return; this.go(i, this.towards(q.at), true) }
  private go(i: number, to: number, rocket = false) {
    const s = this.s, q = s.seats[i]; q.from = q.at; q.at = to; q.hop = 0; q.steps--; this.sfx(rocket ? 'swish' : 'tick', i)
    const c = s.piles.findIndex(([n]) => n === to); if (c >= 0) { this.coins(i, s.piles[c][1]); s.piles.splice(c, 1); this.sfx('pickup', i) }
    const h = s.caches.find(([n, r]) => n === to && r === 0); if (h) { h[1] = 4; this.give(i, this.pick(RARE)); s.note = msg('{0} mở được hòm báu!', this.name(i)); this.sfx('win', i) }
    if (rocket) s.seats.forEach((o, j) => { if (j !== i && o.at === to && o.hp > 0) this.hurt(j, WEAPONS[W.phao].dmg!, i, atan2(this.B.nodes[to].x - this.B.nodes[q.from].x, this.B.nodes[to].z - this.B.nodes[q.from].z)) })
  }
  private roll(n = 0) { const s = this.s, q = s.seats[s.cur], turbo = this.p.length > 2 && this.ranking().at(-1) === s.cur && s.round > 2 ? 1 : 0; s.roll = n || this.int(1, 9) + turbo; q.steps = s.roll; s.map = false; this.set('dice', n ? 1.9 : 2.8); this.landed = false; s.note = msg('{0} đổ xúc xắc…', this.name(s.cur)); this.fx('dice', s.cur, { a: s.roll }); this.sfx('dice', s.cur) }
  private landed = false
  private askNow(k: Prompt['k'], opts: Btn[], vals: number[], hint: Text, def: number, sec = 16) { const s = this.s; this.q = { k, opts, vals, hint, def, wait: 0 }; s.ask = { k, hint, at: k === 'branch' ? vals : [] }; this.think = [2, 1.7, 1.5][this.lvl]; this.set('ask', sec); this.buzz(this.p[s.cur], 40) }
  private arrow(a: number, b: number) { const A = this.B.nodes[a], C = this.B.nodes[b], dx = C.x - A.x, dz = C.z - A.z; return abs(dx) > abs(dz) * 2 ? (dx > 0 ? '→' : '←') : abs(dz) > abs(dx) * 2 ? (dz > 0 ? '↓' : '↑') : dx > 0 ? (dz > 0 ? '↘' : '↗') : dz > 0 ? '↙' : '↖' }
  /** Đang đứng ở ô vừa tới: có gì phải hỏi không. */
  private stop(i: number) {
    const s = this.s, q = s.seats[i], n = this.B.nodes[q.at]
    if (s.chests.includes(q.at)) { const c = this.cost(i); if (q.coins >= c) { this.askNow('chest', [{ t: msg('Mở rương, {0} xu', c), big: '🏆', c: '#ffd23f' }, { t: 'Đi tiếp' }], [1, 0], 'Rương cúp ngay đây!', 1); return true } this.pop(i, msg('Rương cần {0} xu', c), '#ffffff'); if (q.steps > 0 || this.ride) { s.note = msg('{0} dừng ở rương cúp nhưng chưa đủ {1} xu', this.name(i), c); this.set('move', 1.8); return true } }
    if (n.k === 'shop' && q.items.length < BAG) {
      const off = this.ranking().at(-1) === i && this.p.length > 2 ? 2 : 0, pool = [...COMMON, ...COMMON, ...RARE], l: number[] = []; for (let t = 0; t < 20 && l.length < 4; t++) { const k = this.pick(pool); if (!l.includes(k)) l.push(k) }
      if (l.some((k) => WEAPONS[k].price - off <= q.coins)) { this.askNow('shop', [...l.map((k) => ({ t: msg('{0}: {1} xu', msg(WEAPONS[k].n), WEAPONS[k].price - off), big: WEAPONS[k].e, off: WEAPONS[k].price - off > q.coins })), { t: 'Đi tiếp' }], [...l.map((k) => k * 100 + off), -1], 'Hàng xén bán đồ nghề', -1, 24); return true }
    }
    return false
  }
  private walkOn() {
    const s = this.s, i = s.cur, q = s.seats[i]
    if (q.steps <= 0) return this.land(i)
    const l = this.B.nodes[q.at].next
    if (l.length > 1) { this.askNow('branch', l.map((n) => ({ t: s.chests.includes(n) || this.near(n) < 99 ? msg('Cách rương {0} ô', s.chests.includes(n) ? 1 : 1 + this.near(n)) : 'Đường vòng', big: this.arrow(q.at, n) })), l, msg('Ngã rẽ, còn {0} bước', q.steps), this.towards(q.at)); return }
    this.go(i, l[0]); this.set('move', HOP)
  }
  private answer(v: number) {
    const s = this.s, i = s.cur, q = s.seats[i], m = this.q!; this.q = null; s.ask = null
    if (m.k === 'exact') { if (v > 0) { q.items.splice(q.items.indexOf(W.vang), 1); this.roll(v) } else this.set('menu', 12); return }
    if (m.k === 'branch') { this.go(i, v); this.set('move', HOP); return }
    if (m.k === 'land') { if (v >= 0) { s.owned.push([q.at, i, v as 0 | 1]); s.note = msg(v ? '{0} đặt miệng hút máu ở đây' : '{0} dựng trạm thu xu ở đây', this.name(i)); this.sfx('brick', i); this.fx('own', i); s.card = v ? { k: 'land', n: 'Miệng hút máu đã đặt', d: 'Ai khác dừng ở đây mất 6 máu, bạn được hồi đúng chừng đó', c: 'good' } : { k: 'land', n: 'Trạm thu xu đã dựng', d: 'Ai khác dừng ở đây phải nộp cho bạn 6 xu', c: 'good' } } this.set('land', 2.6); return }
    if (m.k === 'chest' && v === 1 && q.coins >= this.cost(i)) {
      q.coins -= this.cost(i); q.cups++; s.chests = s.chests.filter((c) => c !== q.at); s.note = msg('{0} giành được cúp thứ {1}!', this.name(i), q.cups); this.sfx('win', i); this.buzz(this.p[i], [80, 40, 200]); this.fx('cup', i)
      if (s.goal && q.cups >= s.goal) { this.endNow = true; this.set('land', 4); q.steps = 0; return }
      this.fx('chest', i, { a: this.addChest() }); this.set('move', 4); return
    }
    if (m.k === 'shop' && v >= 0) { const k = floor(v / 100), c = WEAPONS[k].price - (v % 100); if (q.coins >= c) { this.coins(i, -c); this.give(i, k); } }
    this.set('move', 0.25)
  }
  private askedShop = -1
  /** Vừa cưỡi pháo tới rương: xong chuyện mở rương thì quay về chọn đồ hoặc đổ xúc xắc, không tính là hết lượt. */
  private ride = false
  private land(i: number) {
    const s = this.s, q = s.seats[i], n = this.B.nodes[q.at], x2 = s.round === s.rounds ? 2 : 1; this.set('land', 2.7); const card = (n2: Text, d: Text, c: Card['c'], v = 0) => { s.card = { k: n.k, n: v ? msg(n2 as string, v) : n2, d, c } }
    if (n.k === 'plus' || n.k === 'start') { this.coins(i, 4 * x2); this.sfx('pickup', i); card('Ô lộc: +{0} xu', 'Gom đủ xu rồi mang tới rương vàng để đổi cúp', 'good', 4 * x2) }
    else if (n.k === 'heal') { this.heal(i, 8); card('Quán nước: hồi {0} máu', 'Còn nhiều máu thì khó bị đo ván, đỡ rơi xu', 'good', 8) }
    else if (n.k === 'trap') { this.fx('spike', i); this.hurt(i, 7 * x2); card('Bẫy chông: mất {0} máu', 'Mất máu còn làm rơi xu ra đường, ai đi qua cũng nhặt được', 'bad', 7 * x2) }
    else if (n.k === 'item') { const k = this.pick(COMMON), full = q.items.length >= BAG; this.give(i, k); if (full) card('Túi đầy, đổi thành 4 xu', 'Túi chỉ chứa được năm món, nhớ dùng bớt', 'info'); else s.card = { k: 'item', n: msg('Nhặt được {0}', msg(WEAPONS[k].n)), d: WEAPONS[k].d, c: 'good' } }
    else if (n.k === 'event') this.danger(i)
    else if (n.k === 'duel' && this.p.length > 1 && this.foes(i).length) { const f = this.foes(i).sort((a, b) => this.standing(b) - this.standing(a)); this.duel = { a: i, b: f[0] }; s.note = msg('{0} thách {1} tay đôi, ăn 12 xu!', this.name(i), this.name(f[0])); this.stake = false; this.sfx('clash', i); card('Thách đấu tay đôi', 'Hai người đấu một trò, thắng lấy 12 xu của người thua', 'info'); this.set('land', 3.6) }
    else if (n.k === 'land') {
      const o = s.owned.find(([k]) => k === q.at)
      if (!o) this.askNow('land', [{ t: 'Trạm thu xu: khách nộp 6 xu', big: '🪙' }, { t: 'Miệng hút máu: khách mất 6 máu', big: '🩸' }], [0, 1], 'Đất trống! Chiếm làm gì?', 0)
      else if (o[1] !== i) { if (o[2]) { const d = this.hurt(i, 6, o[1], undefined, false); if (d && s.seats[o[1]].hp > 0) this.heal(o[1], d); s.card = { k: 'land', n: msg('Miệng hút máu của {0}', this.name(o[1])), d: 'Mất 6 máu, chủ đất được hồi đúng chừng đó', c: 'bad' } } else { const d = -this.coins(i, -6); if (d) this.coins(o[1], d); s.card = { k: 'land', n: msg('Trạm thu xu của {0}', this.name(o[1])), d: 'Nộp 6 xu cho chủ đất', c: 'bad' } } } else { this.coins(i, 3); card('Đất của mình: +3 xu', 'Về thăm đất mình cũng có lộc', 'good') }
    }
  }
  private stake = false
  get staked() { return this.stake }
  /** Mối nguy riêng của bàn: báo vùng đỏ trước rồi mới giáng xuống. */
  private danger(i: number) {
    const s = this.s, B = this.B, id = B.id; let z: number[] = []
    if (id === 'lang') { let a = s.seats[i].at; for (let k = 0; k < 13; k++) { a = B.nodes[a].next[0]; z.push(a) } }
    else if (id === 'song') z = B.nodes.map((n, k) => (n.y < 0.75 ? k : -1)).filter((k) => k >= 0)
    else if (id === 'ma') { z = [] ; const lead = this.ranking().find((j) => j !== i && s.seats[j].hp > 0) ?? i, back = B.nodes.findIndex((n) => n.next.includes(s.seats[lead].at)); s.ke = max(0, back); this.ev.push('ke', { a: s.ke }); s.note = 'Ông Kẹ hiện hình sau lưng người dẫn đầu!'; this.sfx('roar'); this.set('land', 3.4); return }
    else { const c: number[] = []; if (id === 'nui') { const l = [...s.seats.keys()].filter((j) => s.seats[j].hp > 0); c.push(s.seats[this.pick(l)].at) } else for (let k = 0; k < 6; k++) c.push(this.int(0, B.nodes.length - 1)); const R = id === 'nui' ? 7 : 3.4; z = B.nodes.map((n, k) => (c.some((o) => hypot(n.x - B.nodes[o].x, n.z - B.nodes[o].z, (n.y - B.nodes[o].y) * 2) < R) ? k : -1)).filter((k) => k >= 0) }
    s.zone = z; s.note = msg(B.danger); this.sfx('roar'); this.set('event', 6); this.fx('warn', i); this.struck = false
  }
  private struck = false
  private strike() { const s = this.s, me = s.cur; this.struck = true; this.ev.push('strike', {}); this.sfx('boom'); s.seats.forEach((q, i) => { if (s.zone.includes(q.at)) this.hurt(i, 12, i === me ? -1 : me) }) }
  /** Cuối vòng: ma đi tuần và Ông Kẹ săn người. */
  private monsters() {
    const s = this.s; s.cur = -1
    if (s.ghost) { const g = s.ghost; let best = -1, bd = 99; s.seats.forEach((q, i) => { if (i === g.by || q.hp <= 0) return; const d = q.at === g.at ? 0 : this.dist(g.at, q.at); if (d < bd) { bd = d; best = i } }); if (best >= 0) { g.at = s.seats[best].at; s.note = msg('Con ma vồ lấy {0}!', this.name(best)); this.ghostPrey = best; this.set('ghost', 5); this.sfx('roar'); return } }
    this.night()
  }
  private ghostPrey = -1
  private night() {
    const s = this.s
    if (s.ke >= 0) { let best = -1, bd = 1e9; const K = this.B.nodes[s.ke]; s.seats.forEach((q, i) => { if (q.hp <= 0) return; const n = this.node(i), d = hypot(n.x - K.x, n.z - K.z); if (d < bd) { bd = d; best = i } }); if (best >= 0) { s.ke = s.seats[best].at; this.kePrey = best; s.note = msg('Ông Kẹ vồ {0}!', this.name(best)); this.set('night', 5); this.sfx('roar'); return } }
    this.toMini()
  }
  private kePrey = -1
  private toMini() { const s = this.s; s.note = 'Hết vòng, vào trò chơi!'; s.cur = -1; this.set('end', 2.6) }

  /** Thưởng sau trò chơi, rồi xếp lượt vòng sau theo hạng. ranks: 1 là nhất. */
  reward(ranks: number[], pay: number[]) {
    const s = this.s; pay.forEach((v, i) => { const q = s.seats[i]; this.coins(i, v); q.rank = ranks[i]; if (ranks[i] === 1) q.games++ })
    s.order = s.seats.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b] || this.standing(a) - this.standing(b))
    // Nhất trò được đồ, và người đang chót bảng cũng được để còn gỡ
    const low = this.ranking().at(-1)!; s.seats.forEach((_, i) => { if (ranks[i] === 1 || i === low || this.r() < 0.35) this.give(i, this.pick(COMMON), true) })
  }
  duelDone(winner: number) {
    const s = this.s, d = this.duel; this.duel = null; if (!d) return
    if (winner >= 0) { const w = winner === d.a ? d.a : d.b, l = winner === d.a ? d.b : d.a; if (this.stake) { s.seats[w].cups++; this.fx('cup', w); s.note = msg('{0} thắng chiến thư, thêm một cúp!', this.name(w)); if (s.goal && s.seats[w].cups >= s.goal) this.endNow = true } else { const n = -this.coins(l, -12); this.coins(w, n + 2); s.note = msg('{0} thắng trận thách đấu', this.name(w)) } } else s.note = 'Hai bên bất phân thắng bại'
    if (this.stake) { this.stake = false; this.set(this.endNow ? 'land' : 'menu', this.endNow ? 3.5 : 25); this.think = 1.5 } else this.set('land', 3)
  }
  afterMini(): Request { const s = this.s; if (s.round >= s.rounds) this.finish(); else { s.round++; this.startRound() } return null }
  private finish() {
    const s = this.s; this.set('bonus', 3); s.cur = -1; s.note = 'Hết hội! Trao cúp thưởng'
    const cats: [string, (q: Seat) => number, string][] = [['Nắm Đấm Thép', (q) => q.dmg, 'gây {0} sát thương'], ['Vua Trò Chơi', (q) => q.games, 'thắng {0} trò'], ['Đại Gia Làng', (q) => q.got, 'kiếm được {0} xu'], ['Bao Cát', (q) => q.hurt, 'ăn {0} sát thương']]
    const i = this.int(2, 3); cats.splice(i, 1)
    this.awards = cats.map(([name, f, text]) => { const v = max(...s.seats.map(f)); return { name, v, who: s.seats.map((q, j) => (f(q) === v ? this.p[j].id : '')).filter(Boolean), text: msg(text, v) } }).filter((a) => a.v > 0 && a.who.length < max(2, this.p.length)).map(({ name, who, text }) => ({ name, who, text }))
  }

  step(dt: number, all: Pl[]): Request {
    // Nhịp nhanh chỉ rút ngắn đoạn đứng xem, giờ để người chơi bấm thì giữ nguyên
    const s = this.s, slow = s.sub === 'act' && s.act?.k === W.phao; if (!['open', 'menu', 'aim', 'ask', 'act'].includes(s.sub)) dt *= this.pace; s.t -= dt; s.clock += dt; this.think -= dt
    for (const q of s.seats) { q.hop = min(1, q.hop + dt / (slow ? FLY : HOP)) }
    const i = s.cur, me = i >= 0 ? all[i] : null, bot = i >= 0 && this.isBot(i), q = i >= 0 ? s.seats[i] : null
    if (s.sub === 'open') {
      s.slide = clamp(floor(SLIDES - s.t / SLIDE), 0, SLIDES - 1); all.forEach((p, j) => { if (p.pk >= 0) { p.pk = -1; this.ok.add(j) } })
      const men = s.seats.map((_, j) => j).filter((j) => !this.isBot(j)); if (s.t <= 0 || (men.length ? men.every((j) => this.ok.has(j)) : s.clock > 8)) this.startRound()
    }
    else if (s.sub === 'order') { if (s.t <= 0) this.nextSeat() }
    else if (s.sub === 'turn') { if (s.t <= 0) { this.set('menu', 30); this.think = [1.4, 1.1, 0.9][this.lvl] + this.r() * 0.5 } }
    else if (s.sub === 'menu') {
      if (bot) { if (this.think <= 0) this.botMenu() }
      else if (me!.pk >= 0) { const v = me!.pk; me!.pk = -1; if (v === 0) this.roll(); else if (v === 1) { s.map = !s.map; if (s.map) s.t = max(s.t, 10) } else { const k = [...new Set(q!.items)][v - 2]; if (k !== undefined) this.use(k) } }
      if (s.sub === 'menu' && s.t <= 0) this.roll()
    } else if (s.sub === 'aim') this.aimStep(dt, all)
    else if (s.sub === 'act') {
      const A = s.act!; A.t += dt
      if (!A.done && A.t >= A.hit) { A.done = true; this.effect(A) }
      if (slow && A.done && q!.hop >= 1) { if (q!.steps > 0 && s.chests.includes(q!.at)) { q!.steps = 0; this.ride = q!.hp > 0; s.t = min(s.t, 0.8) } else if (q!.steps > 0) this.hopAlong(i); else s.t = min(s.t, 1.2) }
      if (s.t <= 0) {
        if (this.duel) { this.stake = true; s.act = null; const d = this.duel; return { mini: 'duel', who: [all[d.a], all[d.b]] } }
        const over = A.note === 'skip' || A.k === W.trao; s.act = null
        if (A.note === 'skip') q!.skip = false
        if (this.ride && q!.hp > 0 && this.stop(i)) { this.askedShop = q!.at; return null } this.ride = false
        if (q!.hp <= 0 || over) this.set('land', 1.6); else { s.note = msg('Lượt của {0}', this.name(i)); this.set('menu', 25); this.think = 1.2 }
      }
    } else if (s.sub === 'dice') { if (!this.landed && s.t <= SHOW) { this.landed = true; s.note = msg('{0} đi {1} bước', this.name(i), s.roll); this.sfx('stone', i); this.fx('rolled', i, { a: s.roll }) } if (s.t <= 0) this.walkOn() }
    else if (s.sub === 'move') { if (s.t <= 0 && q!.hop >= 1 && this.ride) { this.ride = false; this.askedShop = -1; s.note = msg('Lượt của {0}', this.name(i)); this.set('menu', 25); this.think = 1.2 } else if (s.t <= 0 && q!.hop >= 1) { if (this.askedShop !== q!.at && this.stop(i)) { this.askedShop = q!.at; return null } this.askedShop = -1; this.walkOn() } }
    else if (s.sub === 'ask') {
      const m = this.q!
      if (bot) { if (this.think <= 0) this.answer(this.botAnswer(m)) }
      else if (me!.pk >= 0 && me!.pk < m.vals.length && !m.opts[me!.pk].off) { const v = m.vals[me!.pk]; me!.pk = -1; this.answer(v) }
      else if (s.t <= 0) this.answer(m.def)
    } else if (s.sub === 'event') { if (!this.struck && s.t <= 2.6) this.strike(); if (s.t <= 0) this.nextSeat() }
    else if (s.sub === 'land') {
      if (s.t <= 0) { if (this.endNow) { this.finish(); return null } if (this.duel) { const d = this.duel; return { mini: 'duel', who: [all[d.a], all[d.b]] } } this.nextSeat() }
    } else if (s.sub === 'ghost') { if (this.ghostPrey >= 0 && s.t <= 2.3) { this.hurt(this.ghostPrey, HP, s.ghost!.by); this.ghostPrey = -1 } if (s.t <= 0) this.night() }
    else if (s.sub === 'night') { if (this.kePrey >= 0 && s.t <= 2.3) { this.hurt(this.kePrey, 16); this.kePrey = -1 } if (s.t <= 0) this.toMini() }
    else if (s.sub === 'end') { if (s.t <= 0) { s.seats.forEach((o, j) => { if (o.hp <= 0) this.respawn(j) }); s.t = 99; return { mini: 'any' } } }
    else if (s.sub === 'bonus' && s.t <= 0) { const a = this.awards.shift(); if (a) { s.awards.push(a); s.t = 4.5; this.p.forEach((p, j) => { if (a.who.includes(p.id)) { s.seats[j].cups++; this.fx('cup', j); this.buzz(p, 200) } }); s.note = msg('{0}: thêm một cúp', msg(a.name)); this.sfx('win') } else return { mini: 'end' } }
    return null
  }
  private ok = new Set<number>()
  private aimStep(dt: number, all: Pl[]) {
    const s = this.s, a = s.aim!, i = s.cur, w = WEAPONS[a.k], p = all[i], bot = this.isBot(i)
    all.forEach((o, j) => { if (j !== i && j < s.seats.length && w.aim !== 'who' && !this.bets.has(j)) { if (this.isBot(j)) { if (this.r() < dt) this.bets.set(j, this.r() < 0.6) } else if (o.pk === 0 || o.pk === 1) { this.bets.set(j, o.pk === 0); o.pk = -1 } } })
    if (w.aim === 'dir') {
      let go = false
      if (bot) { const t = [...this.foes(i)].sort((x, y) => this.flat(i, x) - this.flat(i, y))[0], want = t === undefined ? 0 : this.bearing(i, t) + sin(s.clock * 2.3) * [0.42, 0.2, 0.06][this.lvl], e = atan2(sin(want - a.a), cos(want - a.a)); a.a += clamp(e, -2.6 * dt, 2.6 * dt); go = this.think <= -0.7 }
      else { if (hypot(p.in.x, p.in.y) > 0.3) { const e = atan2(p.in.x, p.in.y) - a.a; a.a += atan2(sin(e), cos(e)) * min(1, dt * 12) } go = p.da > 0 }
      if (go || s.t <= 0) this.release()
    } else if (w.aim === 'who') {
      if (bot) { if (this.think <= -0.4) { a.who = this.lvl === 0 ? this.int(0, a.list.length - 1) : 0; this.release(); return } }
      else if (p.pk >= 0 && p.pk < a.list.length) { a.who = p.pk; p.pk = -1; this.release(); return }
      if (s.t <= 0) this.release()
    } else {
      let mx = p.in.x, my = p.in.y, go = p.da > 0
      if (bot) { const t = [...this.foes(i)].sort((x, y) => this.flat(i, x) - this.flat(i, y))[0], n = this.node(t ?? i), d = hypot(n.x - a.x, n.z - a.z); mx = (n.x - a.x) / (d || 1); my = (n.z - a.z) / (d || 1); const me = this.node(i); go = d < 1 && hypot(me.x - a.x, me.z - a.z) > w.range! + 0.3 }
      const m = hypot(mx, my), k = m > 1 ? 1 / m : 1; a.x = clamp(a.x + mx * k * 8.5 * dt, -30, 30); a.z = clamp(a.z + my * k * 8.5 * dt, -22, 22); if (m > 0.2) a.a = atan2(mx, my)
      if (go || s.t <= 0) this.release()
    }
  }
  /** Máy xem món nào có lợi nhất; càng khó càng ít bỏ lỡ và càng nhắm người dẫn đầu. */
  private botMenu() {
    const s = this.s, i = s.cur, q = s.seats[i], f = this.foes(i), lead = [...f].sort((a, b) => this.standing(b) - this.standing(a))[0], d = this.near(q.at)
    if (!this.used && q.stink <= 0 && q.items.length && this.r() < [0.45, 0.8, 1][this.lvl]) {
      const v = (k: number): number => {
        const w = WEAPONS[k], close = f.filter((j) => this.flat(i, j) < (w.range ?? 0) * 0.92)
        if (k === W.pho) return q.hp <= 14 ? 9 : 0
        if (k === W.rom) return q.rom ? 0 : 3
        if (k === W.vang) return d <= 9 && q.coins >= this.cost(i) ? 11 : 0
        if (k === W.dam) return close.length ? 10 : 0
        if (k === W.bap) return close.length ? 6 + (close.some((j) => s.seats[j].hp <= 15) ? 3 : 0) : 0
        if (k === W.nam) return close.some((j) => s.seats[j].coins > 10) ? 7 : 0
        if (k === W.ong) return close.length * 3.5
        if (k === W.mit) return f.some((j) => this.flat(i, j) < 24 && this.flat(i, j) > 4) ? 6 : 0
        if (k === W.trao) return lead !== undefined && q.coins >= this.cost(i) && this.near(s.seats[lead].at) + 4 < d ? 8 : 0
        if (k === W.phao) return d <= 10 && q.coins >= this.cost(i) ? 9 : 4
        if (k === W.qua) return d > 10 ? 4 : 1
        if (k === W.chay) return 5; if (k === W.mam) return 5; if (k === W.loi) return 9; if (k === W.dau) return 7; if (k === W.ma) return s.ghost ? 0 : 7
        return 0
      }
      const best = [...new Set(q.items)].map((k) => [k, v(k) + this.r()] as const).sort((a, b) => b[1] - a[1])[0]
      if (best && best[1] > 3.5) { this.use(best[0]); if ((s.sub as Sub) !== 'menu') return }
    }
    this.roll()
  }
  private botAnswer(m: Prompt) {
    const s = this.s, i = s.cur, q = s.seats[i]
    if (m.k === 'exact') return clamp(this.near(q.at), 1, 9)
    if (m.k === 'chest') return 1
    if (m.k === 'land') return this.r() < 0.6 ? 0 : 1
    if (m.k === 'branch') return this.lvl === 0 && this.r() < 0.5 ? this.pick(m.vals) : this.towards(q.at)
    // Giữ đủ tiền mở rương rồi mới sắm đồ
    const l = m.vals.filter((v, k) => v >= 0 && !m.opts[k].off && q.coins - WEAPONS[floor(v / 100)].price >= (this.near(q.at) < 14 ? this.cost(i) : 4)); return l.length ? this.pick(l) : -1
  }

  pad(i: number): Pad {
    const s = this.s, q = s.seats[i], mine = i === s.cur, past = (j: number) => s.order.indexOf(j) < s.order.indexOf(s.cur), stop = { ui: 'pick' as const }
    const bag: Btn[] = [...new Set(q.items)].map((k) => { const n = q.items.filter((x) => x === k).length; return { t: WEAPONS[k].n, sub: WEAPONS[k].d, big: WEAPONS[k].e + (n > 1 ? `×${n}` : '') } })
    const near = this.near(q.at), board: BoardPad = { k: 'wait', hp: q.hp, coins: q.coins, cups: q.cups, round: s.round, rounds: s.rounds, near: near < 99 ? near : 0, cost: this.cost(i), cur: s.cur >= 0 ? { n: this.name(s.cur), c: this.p[s.cur].color } : null, now: s.note, ord: s.order.map((j) => ({ n: this.name(j), c: this.p[j].color, s: j === s.cur ? 1 : s.cur < 0 || past(j) ? 2 : 0 })), use: !this.used && q.stink <= 0 }
    const as = (k: BoardPad['k']) => ({ ...board, k })
    if (s.sub === 'open') return { ...stop, board: as('open'), hint: this.ok.has(i) ? 'Đợi những người khác đọc xong' : 'Xem hướng dẫn trên TV, hiểu rồi thì bấm', items: [{ t: this.ok.has(i) ? 'Đã sẵn sàng' : 'Hiểu rồi, chơi thôi', off: this.ok.has(i) }] }
    if (mine && s.sub === 'ask' && this.q) return { ...stop, board: as('ask'), hint: this.q.hint, items: this.q.opts }
    if (mine && s.sub === 'menu') {
      if (s.map) return { ui: 'stick', board: as('stick'), st: 'Gạt để xem', hint: 'Gạt để lia ống kính trên TV', a: 'Đóng' }
      return { ...stop, board: as('menu'), hint: q.stink > 0 ? 'Dính mắm tôm, không dùng được đồ' : this.used ? 'Đã dùng đồ, giờ đổ xúc xắc' : bag.length ? 'Dùng được một món, rồi đổ xúc xắc' : 'Túi trống. Dừng ở ô hộp quà xanh để nhặt đồ', items: [{ t: 'Đổ xúc xắc' }, { t: 'Xem cả bàn' }, ...bag.map((b) => ({ ...b, off: this.used || q.stink > 0 }))] }
    }
    if (s.sub === 'aim' && s.aim) {
      const w = WEAPONS[s.aim.k]
      if (mine) { if (w.aim === 'who') return { ...stop, board: as('ask'), hint: msg('{0}: chọn người', msg(w.n)), items: s.aim.list.map((j) => ({ t: this.name(j), sub: msg('{0} máu, {1} xu, {2} cúp', s.seats[j].hp, s.seats[j].coins, s.seats[j].cups), c: this.p[j].color })) }; return { ui: 'stick', board: as('stick'), st: w.aim === 'drive' ? 'Gạt để lái' : 'Gạt để ngắm', hint: w.aim === 'drive' ? 'Lái tới gần người khác rồi cho nổ' : 'Gạt để ngắm, bấm nút để ra đòn', a: w.aim === 'drive' ? 'Nổ!' : 'Ra đòn!' } }
      if (w.aim !== 'who') { const b = this.bets.get(i); return { ...stop, board: as('ask'), hint: msg('{0} sắp ra đòn. Đoán đúng được 2 xu', this.name(s.cur)), items: [{ t: 'Trúng', big: '🎯', on: b === true, off: b !== undefined }, { t: 'Trượt', big: '💨', on: b === false, off: b !== undefined }] } }
    }
    const turn = this.queue.indexOf(i)
    return { ui: 'wait', board, hint: q.hp <= 0 ? 'Bị hạ rồi, sắp hồi sinh ở miếu' : mine ? (s.sub === 'turn' ? 'Tới lượt bạn!' : q.steps > 0 && s.sub !== 'dice' ? msg('Còn {0} bước', q.steps) : 'Xem trên TV') : turn >= 0 && s.cur >= 0 ? (turn ? msg('Còn {0} người nữa tới lượt bạn', turn + 1) : 'Kế tiếp là bạn!') : 'Xem trên TV', bag }
  }
  /** Ống kính tự do khi xem bàn. */
  look = { x: 0, z: 0 }
  roam(dt: number, p: Pl) { const s = this.s; if (!s.map) { const n = s.cur >= 0 ? this.node(s.cur) : null; if (n) { this.look.x = n.x; this.look.z = n.z } return } this.look.x = clamp(this.look.x + p.in.x * dt * 18, -24, 24); this.look.z = clamp(this.look.z + p.in.y * dt * 18, -18, 18); if (p.da) s.map = false }
}
