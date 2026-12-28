import { clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { think, type Bot } from './bot'
import { circleObb, obb, overlap, spanX, spanZ, type Obb } from './geo'
import { def, has, gripsOf, KIND, shape, type Grip } from './items'
import { build, cellAt, floorH, liftH, specOf, UP, keyOf, type Level, type Mode, type Truck } from './level'
import { DUELS, GEAR, MINIS, STAGES, TIERS } from './maps'
import { baseH, blocked, fieldOf, partsAt, solidsOf } from './plan'

const { abs, hypot, max, min, sin, cos, PI, sign } = Math
export const DT = 1 / 180, LIFT = 0.32, REACH_MAX = 1.9
export interface Item {
  i: number; k: number; x: number; y: number; z: number; a: number; o: number; vx: number; vy: number; vz: number; w: number
  hp: number; need: number; req: boolean
  /** Người đang cầm và điểm cầm trong hệ của món. */ h: { p: number; g: Grip }[]
  plug: { x: number; z: number } | null
  home: { x: number; z: number; a: number; o: number }
  /** Chỗ quay về khi rơi nước, kẹt: mặc định là chỗ ban đầu. */ back?: { x: number; z: number; a: number; o: number }
  in: boolean; gone: number; calm: number; poss: number; hit: number; slosh: number; sx: number; sz: number
  spilled: number; thrown: number; stuck: number; dragT: number; wx: number; wz: number; wait: number
  /** Đã vào đúng chỗ (chế độ xếp nhà). */ ok: boolean; team: number; fall: number; strain: number; drive: { vx: number; vz: number; w: number } | null
}
export interface Mover {
  id: string; i: number; team: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number
  hold: number; charge: number; ready: number; st: number; dry: number; gear: number; slap: number; flip: number; ground: boolean; bot: boolean; need: number
}
interface In { mx: number; my: number; a: boolean; f: boolean; g: number; ak: number; j: number; fk: number; gr: number; sg: number; sak: number; sj: number; sfk: number; sgr: number }
export interface Bike { x: number; z: number; d: number; lane: number }
export interface MoverGame {
  key: string; mode: Mode; lv: number; phase: 'ready' | 'play' | 'tie' | 'drive' | 'over'; t: number; time: number; left: number
  medals: [number, number, number]
  /** [số món, x, y, z, góc, cách đặt, máu%, cờ, người cầm, số người cần]. Cờ: 1 đã lên xe, 2 còn cắm điện, 4 bị ma nhập, 8 biến mất, 16 bắt buộc, 32 đúng chỗ. */
  it: [number, number, number, number, number, number, number, number, number[], number, number, number][]
  /** [x, y, z, hướng, tốc độ, choáng, món đang cầm, tích lực, đồ nghề, cờ, dx, dz]. Cờ: 1 đang rơi nước, 2 vừa đập, 4 sẵn sàng ném. */
  pl: number[][]
  broke: number[]; ox: number; count: [number, number][]; money: number[]; pen: number; tie: number
  bikes: [number, number, number][]; warn: number[]; wave: [number, number, number]; wet: [number, number][]
  goals: [string, number][]; hidden: boolean; stars: number; round: number; score: number; note: Text; ev: GameEvent[]
}
export const F = { in: 1, plug: 2, poss: 4, gone: 8, req: 16, ok: 32 }
const n2 = (v: number) => Math.round(v * 100) / 100
/** Số người cần, co theo số người trong đội để ít người vẫn làm được. */
export const needFor = (need: number, n: number, light: boolean) => max(0.3, min(need - (light ? 1 : 0), max(1, min(n, 6)) === 1 ? 2 : max(2, n)))
/** Tốc độ khiêng theo tỉ lệ sức trên sức cần. */
export const speedOf = (ratio: number) => (ratio >= 1 ? 3.3 : 3.3 * (0.22 + 0.4 * ratio))
export const compact = (k: number, o: number) => { const s = shape(k, o); return max(s.w, s.d) <= 0.95 }

export class MoverSim implements GameHost<MoverGame> {
  state!: MoverGame; L!: Level; items: Item[] = []; P: Mover[] = []; bots: Bot[] = []; bikes: Bike[] = []; time = 0; t = 0
  phase: MoverGame['phase'] = 'ready'; mode: Mode; lv: number; limit = 0; medals: [number, number, number] = [0, 0, 0]
  broke = new Set<number>(); private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); r: Rng
  ox = 0; pen = 0; tie = 0; money = [0, 0]; wet: { x: number; z: number; t: number }[] = []; stat = { glass: 0, drag: 0, hit: 0, water: 0, spill: 0, fell: 0, toss: 0, pair: 0, broke: 0 }
  private ended = false; private hurry = false; private bikeT: number[] = []; private ghostT = 0; private crackT = 0; warn: number[] = []; private wave: [number, number, number] = [0, 0, 0]; private allT = 0; private falls: Item[] = []
  stars = 0; private note: Text = ''; round = 0; score = 0; private seed: number; private assist: string; kit: number; private doneList: number[]; private acc = 0; private liftY = 0

  constructor(private ctx: HostCtx) {
    const o = ctx.options
    this.mode = (['coop', 'duel', 'movein', 'daily', 'endless', 'mini'].includes(o.mode) ? o.mode : 'coop') as Mode
    this.lv = this.mode === 'duel' ? clamp(Number(o.venue) || 0, 0, DUELS.length - 1) : this.mode === 'mini' ? clamp(Number(o.arena) || 0, 0, MINIS.length - 1) : this.mode === 'endless' ? 0 : clamp((Number(o.map) || 1) - 1, 0, STAGES.length - 1)
    this.assist = o.assist ?? 'none'; this.kit = clamp(Number(o.kit) || 0, 0, TIERS.length - 1)
    this.doneList = (o.done ?? '').split(',').filter(Boolean).map(Number)
    this.seed = this.mode === 'daily' ? Number(o.day) || 20260101 : this.mode === 'endless' ? (ctx.seed % 1e6) + 1 : 1
    this.r = rng(ctx.seed + 17)
    ctx.players.forEach((p, i) => {
      this.inp.set(p.id, { mx: 0, my: 0, a: false, f: false, g: 0, ak: 0, j: 0, fk: 0, gr: 0, sg: 0, sak: 0, sj: 0, sfk: 0, sgr: 0 })
      if (!p.online) this.off.add(p.id)
      this.P.push({ id: p.id, i, team: this.mode === 'duel' ? i % 2 : 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hold: -1, charge: 0, ready: 0, st: 0, dry: 0, gear: 0, slap: 0, flip: 0, ground: true, bot: p.bot, need: 0 })
    })
    this.load()
    if (this.mode === 'endless') this.limit = 150
    this.pack()
  }
  /** Số người trong mỗi đội. */
  crew(team = 0) { return max(1, this.mode === 'duel' ? this.P.filter((p) => p.team === team).length : this.P.length) }
  private load() {
    const n = this.ctx.players.length
    this.L = build({ mode: this.mode, lv: this.lv, seed: this.seed, n })
    const L = this.L, light = this.assist === 'light' || this.assist === 'both'
    this.broke.clear(); this.bikes = []; this.wet = []; this.ox = 0; this.bikeT = L.lanes.map((_, i) => 2 + i * 1.3); this.ghostT = L.ghost; this.crackT = L.crack; this.tie = 0; this.falls = []; this.allT = 0; this.bots = []
    this.items = []
    // Nhà sinh ngẫu nhiên: món nào không có đường ra xe thì bỏ, màn nào cũng làm xong được
    const random = this.mode === 'daily' || this.mode === 'endless'
    for (const s of L.items) if (!random || fieldOf(L, s.k, 0).cost(s) < 1e9) this.spawn(s.k, s.x, s.z, s.a, s.o, s.req, this.mode === 'duel' ? (s.x < L.W / 2 ? 0 : 1) : 0)
    for (const it of this.items) { it.need = needFor(def(it.k).need, this.crew(it.team), light); if (has(def(it.k), 'p')) it.plug = { x: it.x, z: it.z } }
    this.P.forEach((p, i) => { const list = L.spawns.filter((s) => this.mode !== 'duel' || s.team === p.team), s = list[(this.mode === 'duel' ? i >> 1 : i) % list.length], k = Math.floor((this.mode === 'duel' ? i >> 1 : i) / list.length); p.x = s.x + k * 0.45; p.z = s.z - k * 0.2; p.y = 0; p.hold = -1; p.a = PI })
    if (this.mode === 'movein') this.stage()
    this.plan()
  }
  /** Chuyển tới: đồ nằm sẵn trên xe và sân, chỗ ban đầu trong nhà thành chỗ cần đặt. */
  private stage() {
    const L = this.L, T = L.trucks[0], spots: [number, number][] = []
    for (let z = T.z0 + 0.6; z < T.z1; z += 0.5) for (let x = T.x0 + 0.6; x < T.x1; x += 0.5) spots.push([x, z])
    L.g.forEach((row, z) => [...row].forEach((c, x) => { if (c === ',' || c === 'P') spots.push([x + 0.5, z + 0.5]) }))
    const placed: Obb[] = [], order = [...this.items].sort((a, b) => shape(b.k, b.o).w * shape(b.k, b.o).d - shape(a.k, a.o).w * shape(a.k, a.o).d)
    for (const it of order) {
      it.home = { x: it.x, z: it.z, a: it.a, o: it.o }; it.plug = null
      const s = shape(it.k, it.o)
      const spot = spots.find(([x, z]) => { const me = obb(x, z, s.w + 0.1, s.d + 0.1, 0); return !blocked(L, it.k, { x, z, a: 0, o: it.o }, 0.02) && !placed.some((q) => overlap(me, q)) })
      if (spot) { it.x = spot[0]; it.z = spot[1]; it.a = 0; placed.push(obb(it.x, it.z, s.w, s.d)) }
      it.back = { x: it.x, z: it.z, a: it.a, o: it.o }
    }
  }
  private plan() {
    const L = this.L, n = this.crew(), T = L.trucks[0], tx = (T.x0 + T.x1) / 2, tz = (T.z0 + T.z1) / 2
    let work = 0
    for (const it of this.items) { if (!it.req) continue; const d = (abs(it.home.x - tx) + abs(it.home.z - tz)) * 1.15, crew = min(this.crew(it.team), max(1, Math.ceil(it.need))); work += (d / 3.4 + d / speedOf(crew / it.need) + (def(it.k).parts[0].h > 1.6 || it.k === KIND.lsofa ? 5 : 2.5)) * crew }
    if (this.mode === 'duel') work /= 2
    const par = 18 + work / (min(n, 8) * 0.6 + 0.4) + (L.roll ? 15 : 0) + (L.lift ? 10 : 0) + (L.wave + L.wind + L.bikes ? 12 : 0)
    const slow = this.assist === 'time' || this.assist === 'both' ? 1.6 : 1, round = (v: number) => Math.round((v * slow) / 5) * 5
    this.medals = [round(par), round(par * 1.4), round(par * 2.1)]
    if (this.mode === 'mini') this.limit = MINIS[this.lv].time * slow
    else if (this.mode !== 'endless') this.limit = round(max(par * 3.2, 150))
  }
  private spawn(k: number, x: number, z: number, a: number, o: number, req: boolean, team = 0) {
    const it: Item = { i: this.items.length, k, x, y: floorH(this.L, x, z), z, a, o, vx: 0, vy: 0, vz: 0, w: 0, hp: 1, need: def(k).need, req, h: [], plug: null, home: { x, z, a, o }, in: false, gone: 0, calm: 0, poss: 0, hit: 0, slosh: 0, sx: 0, sz: 0, spilled: 0, thrown: 0, stuck: 0, dragT: 0, wx: x, wz: z, wait: 0, ok: false, team, fall: 0, strain: 0, drive: null }
    this.items.push(it); return it
  }
  isBot(p: Mover) { return p.bot || this.off.has(p.id) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) { q.mx = q.my = 0; q.a = q.f = false } }
  input(id: string, d: any) {
    const q = this.inp.get(id); if (!q || !d || typeof d !== 'object') return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); q.a = d.a === 1 || d.a === true; q.f = d.f === 1 || d.f === true
    for (const [a, s] of [['g', 'sg'], ['ak', 'sak'], ['j', 'sj'], ['fk', 'sfk'], ['gr', 'sgr']] as const) if (Number.isInteger(d[a])) { if (d[a] < q[s]) q[s] = 0; q[a] = min(d[a], q[s] + 2) }
  }
  emit(k: string, x = 0, z = 0, a?: any, b?: any, y = 0.5) { this.ev.push(k, { x: n2(x), y: n2(y), z: n2(z), a, b }) }
  private say(p: Mover, k: string, a?: any) { this.ev.push(k, { x: n2(p.x), y: n2(p.y + 1), z: n2(p.z), a, b: p.i }) }

  // ----- Hành động của người chơi -----
  anchor(it: Item, g: Grip) { const c = cos(it.a), s = sin(it.a); return { x: it.x + g.x * c - g.z * s, z: it.z + g.x * s + g.z * c, nx: g.nx * c - g.nz * s, nz: g.nx * s + g.nz * c } }
  gearOf(p: Mover) { return GEAR[p.gear] }
  /** Món và điểm cầm gần tay nhất. */
  nearest(p: Mover): { it: Item; g: Grip; d: number } | null {
    const hx = p.x + cos(p.a) * 0.3, hz = p.z + sin(p.a) * 0.3, reach = this.gearOf(p).reach; let best: { it: Item; g: Grip; d: number } | null = null
    for (const it of this.items) {
      if (it.gone > 0 || it.fall || it.y > p.y + 1.3 || it.y + shape(it.k, it.o).h < p.y - 0.2 || abs(it.x - p.x) > 3.5 || abs(it.z - p.z) > 3.5) continue
      // Đứng sát bất kỳ cạnh nào cũng cầm được, ưu tiên điểm cầm gần
      let edge = 9
      for (const o of partsAt(it.k, it)) { const c = circleObb(hx, hz, reach, o); if (c) edge = min(edge, reach - c.d) }
      if (edge > reach) continue
      for (const g of gripsOf(it.k, it.o)) { if (it.h.some((h) => h.g === g)) continue; const q = this.anchor(it, g), d = hypot(q.x - p.x, q.z - p.z) + edge * 0.5; if (!best || d < best.d) best = { it, g, d } }
    }
    return best
  }
  grab(p: Mover, it: Item, g: Grip) {
    if (p.hold >= 0) this.drop(p)
    it.h.push({ p: p.i, g }); p.hold = it.i; p.charge = 0; p.ready = 0; it.poss = 0; it.thrown = 0; it.in = false; it.ok = false
    this.say(p, 'grab', it.k)
    if (this.strength(it) < it.need) this.say(p, 'need', Math.ceil(it.need))
  }
  drop(p: Mover) { const it = this.items[p.hold]; p.hold = -1; p.charge = 0; p.ready = 0; if (it) it.h = it.h.filter((h) => h.p !== p.i) }
  strength(it: Item) { let s = 0; for (const h of it.h) { const g = this.gearOf(this.P[h.p]); s += g.id === 'trolley' && it.h.length > 1 ? 1 : g.str } return s }
  /** Lật món sang cách đặt khác (đứng, ngả, dựng đầu) nếu có chỗ. */
  tilt(it: Item, want?: number): boolean {
    const d = def(it.k); if (has(d, 'n')) return false
    for (let n = 1; n < 3; n++) {
      const o = want ?? (it.o + n) % 3
      if (o === it.o) return false
      for (const [dx, dz] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.4, 0.4], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4]]) for (const da of [0, 0.2, -0.2]) {
        const q = { x: it.x + dx, z: it.z + dz, a: it.a + da, o }
        if (blocked(this.L, it.k, q)) continue
        it.x = q.x; it.z = q.z; it.a = q.a; it.o = o; it.w = 0
        // Ai đang cầm thì chuyển sang điểm cầm mới gần nhất
        const used: Grip[] = []
        for (const h of it.h) { const p = this.P[h.p]; let best = gripsOf(it.k, o)[0], bd = 1e9; for (const g of gripsOf(it.k, o)) { if (used.includes(g)) continue; const a = this.anchor(it, g), v = hypot(a.x - p.x, a.z - p.z); if (v < bd) { bd = v; best = g } } h.g = best; used.push(best) }
        this.emit('tilt', it.x, it.z, it.k)
        if (has(d, 'l')) this.spill(it)
        return true
      }
      if (want !== undefined) break
    }
    return false
  }
  private spill(it: Item) {
    if (it.spilled >= (it.k === KIND.fridge ? 3 : 2)) return
    it.spilled++
    const k = it.k === KIND.fridge ? (it.spilled === 2 ? KIND.melon : KIND.veg) : KIND.drawer, a = this.r() * PI * 2
    const q = this.spawn(k, it.x, it.z, 0, 0, false, it.team); q.need = 0.4; q.y = it.y + 0.6
    for (let t = 0; t < 8 && blocked(this.L, k, q); t++) { q.x = it.x + cos(a + t) * 0.6; q.z = it.z + sin(a + t) * 0.6 }
    if (blocked(this.L, k, q)) { q.x = it.x; q.z = it.z }
    q.vx = cos(a) * 1.6; q.vz = sin(a) * 1.6; q.vy = 2; q.home = { x: q.x, z: q.z, a: 0, o: 0 }
    this.emit('spill', it.x, it.z, it.k)
  }
  damage(it: Item, speed: number, x = it.x, z = it.z) {
    const d = def(it.k)
    if (it.hit > 0 || speed < 1.4) return
    if (speed > 2.2) { this.emit('thud', x, z, d.id, n2(speed)); it.hit = 0.25 }
    if (has(d, 'l') && speed > 3) this.spill(it)
    if (!d.fr || this.phase === 'ready') return
    const soft = it.h.some((h) => this.gearOf(this.P[h.p]).id === 'hat') ? 0.7 : 1, th = 3.1 - d.fr * 1.3
    if (speed <= th) return
    it.hp = max(0, it.hp - (speed - th) * d.fr * 0.2 * soft); it.hit = 0.45
    this.emit('crack', x, z, it.k, Math.round(it.hp * 100))
    if (it.hp <= 0) this.smash(it)
  }
  /** Vỡ tan: một lát sau hiện lại ở chỗ cũ, mất giá và bị phạt giờ. */
  private smash(it: Item) {
    this.emit('break', it.x, it.z, it.k); this.stat.broke++; this.pen += 6; this.release(it); it.gone = 2.5; it.hp = 0.5
  }
  private release(it: Item) { for (const h of [...it.h]) this.drop(this.P[h.p]) }
  reset(it: Item, why: 'water' | 'back' | 'lost') {
    this.release(it); const h = it.back ?? it.home; it.x = h.x; it.z = h.z; it.a = h.a; it.o = h.o; it.vx = it.vz = it.vy = it.w = 0; it.y = floorH(this.L, h.x, h.z) + 0.05; it.in = false; it.stuck = 0; it.thrown = 0
    if (why === 'water') { this.stat.water++; this.pen += 8; it.hp = max(0.3, it.hp - 0.25) }
    if (why === 'back') this.pen += 8
    this.emit(why, it.x, it.z, it.k)
  }
  private slap(p: Mover) {
    p.slap = 0.35; const fx = cos(p.a), fz = sin(p.a), x = p.x + fx * 0.65, z = p.z + fz * 0.65; this.say(p, 'slap')
    for (const b of this.L.boxes) if (b.k === 'glass' && !this.broke.has(b.win!) && x > b.x0 - 0.35 && x < b.x1 + 0.35 && z > b.z0 - 0.35 && z < b.z1 + 0.35) return this.shatter(b.win!)
    for (const q of this.P) if (q !== p && hypot(q.x - x, q.z - z) < 0.55 && abs(q.y - p.y) < 0.8) {
      // Hợp sức thì chỉ xô nhẹ cho vui, thi đấu mới làm choáng
      const foe = q.team !== p.team
      q.vx = fx * (foe ? 5 : 2.5); q.vz = fz * (foe ? 5 : 2.5)
      if (foe && this.gearOf(q).id !== 'helmet') { q.st = 1; this.drop(q); this.say(q, 'dizzy') }
      return
    }
    for (const it of this.items) if (it.gone <= 0 && partsAt(it.k, it).some((o) => circleObb(x, z, 0.3, o))) {
      if (it.poss > 0) { it.poss = 0; this.emit('calm', it.x, it.z, it.k); return }
      if (has(def(it.k), 'a')) { it.calm = 4; this.emit('calm', it.x, it.z, it.k); return }
      if (!it.h.length) { const m = def(it.k).need + 0.5; it.vx += (fx * 2) / m; it.vz += (fz * 2) / m; this.damage(it, 2.4, x, z) }
      return
    }
  }
  private shatter(w: number) { this.broke.add(w); this.stat.glass++; const q = this.L.windows[w]; this.emit('window', q.x + 0.5, q.z + 0.5) }
  private press(p: Mover) {
    if (p.hold >= 0) { p.charge = 0.001; return }
    // Rút phích món gần đó
    for (const it of this.items) if (it.plug && hypot(it.x - p.x, it.z - p.z) < 1.4) { it.plug = null; this.say(p, 'unplug', it.k); return }
    if (this.phase === 'tie') { const T = this.truck(p.team); if (p.x > T.x0 - 1 && p.x < T.x1 + 1 && p.z > T.z0 - 1 && p.z < T.z1 + 1) { this.tie = min(1, this.tie + 0.9 / min(4, this.crew())); this.say(p, 'tie'); return } }
    this.slap(p)
  }
  private releaseAction(p: Mover) {
    const it = this.items[p.hold], c = p.charge; p.charge = 0
    if (!it || c < 0.15) return
    if (this.gearOf(p).thr === 0) { this.say(p, 'nothrow'); return }
    const S = this.strength(it)
    if (S < it.need) { this.say(p, 'need', Math.ceil(it.need)); return }
    p.ready = 0.8; p.need = min(1, c)
    if (it.h.length > 1 && !it.h.every((h) => this.P[h.p].ready > 0 || this.isBot(this.P[h.p]))) { this.say(p, 'sync'); return }
    this.toss(it, p)
  }
  private toss(it: Item, last: Mover) {
    let dx = 0, dz = 0, c = 0, thr = 0, n = 0
    for (const h of it.h) { const p = this.P[h.p], q = this.inp.get(p.id)!, m = this.isBot(p) ? 0 : hypot(q.mx, q.my); dx += m > 0.3 ? q.mx / m : cos(last.a); dz += m > 0.3 ? q.my / m : sin(last.a); c += this.isBot(p) ? last.need : p.need || 0.5; thr += this.gearOf(p).thr; n++ }
    const l = hypot(dx, dz) || 1, pow = ((3 + 4.5 * (c / n)) * (thr / n)) / Math.sqrt(max(1, it.need * 0.8))
    if (it.plug) it.plug = null
    if (n > 1) this.stat.pair++
    this.emit('toss', it.x, it.z, it.k, n)
    this.release(it); it.vx = (dx / l) * pow; it.vz = (dz / l) * pow; it.vy = 3.2 + 1.8 * (c / n); it.y += 0.1; it.thrown = 1
  }

  // ----- Một bước -----
  step(dt: number) {
    if (!(dt > 0) || this.ended) return
    dt = min(dt, 0.05); this.t += dt
    if (this.phase === 'ready') { if (this.t > 3.5) { this.phase = 'play'; this.t = 0; this.emit('start') } this.pack(); return }
    if (this.phase === 'over') { if (this.t > 3.5) { this.ended = true; this.finish() } this.pack(); return }
    if (this.phase === 'drive') { this.drive(dt); this.pack(); return }
    this.time += dt
    think(this, dt)
    for (const p of this.P) this.player(p, dt)
    this.world(dt)
    for (this.acc = min(this.acc + dt, 0.1); this.acc >= DT - 1e-9; this.acc -= DT) this.physics(DT)
    for (const it of this.items) this.after(it, dt)
    this.rules(dt)
    this.pack()
  }
  private player(p: Mover, dt: number) {
    const q = this.inp.get(p.id)!, bot = this.isBot(p)
    p.st = max(0, p.st - dt); p.slap = max(0, p.slap - dt); p.ready = max(0, p.ready - dt)
    if (p.dry > 0) { p.dry -= dt; if (p.dry <= 0) { const list = this.L.spawns.filter((s) => this.mode !== 'duel' || s.team === p.team), s = list[p.i % list.length]; p.x = s.x; p.z = s.z; p.y = 0; p.vx = p.vy = p.vz = 0 } return }
    let mx = 0, my = 0
    if (bot) { const b = this.bots[p.i]; mx = b?.mx ?? 0; my = b?.my ?? 0; if (b?.jump) { this.jump(p); b.jump = false } }
    else {
      mx = q.mx; my = q.my; const m = hypot(mx, my); if (m > 1) { mx /= m; my /= m }
      while (q.gr > q.sgr) { q.sgr++; if (p.hold < 0) { const ok = GEAR.map((g, i) => [g, i] as const).filter(([g]) => g.tier <= this.kit).map(([, i]) => i); p.gear = ok[(ok.indexOf(p.gear) + 1) % ok.length]; this.say(p, 'gear', p.gear) } }
      while (q.g > q.sg) { q.sg++; if (p.st > 0) continue; if (p.hold >= 0) { this.drop(p); this.say(p, 'drop') } else { const n = this.nearest(p); if (n) this.grab(p, n.it, n.g) } }
      while (q.j > q.sj) { q.sj++; if (p.st <= 0) this.jump(p) }
      while (q.ak > q.sak) { q.sak++; if (p.st <= 0) this.press(p) }
      if (p.charge > 0) { if (q.a && p.hold >= 0) p.charge = min(1, p.charge + dt / 0.8); else this.releaseAction(p) }
      while (q.fk > q.sfk) { q.sfk++; if (p.st <= 0) p.flip = 0.001 }
      // Bấm nhanh là lật, giữ lâu là trả món về chỗ cũ
      if (p.flip > 0) { const it = this.items[p.hold]; if (q.f) { p.flip += dt; if (p.flip > 1.4) { p.flip = 0; if (it) this.reset(it, 'back') } } else { p.flip = 0; this.flipPress(p) } }
    }
    if (p.st > 0) mx = my = 0
    const g = this.gearOf(p), L = this.L
    const it = p.hold >= 0 ? this.items[p.hold] : null
    if (it && !(compact(it.k, it.o) && it.h.length === 1 && !bot)) {
      // Cầm món to: người đi theo điểm cầm, gạt cần là kéo món đồ
      const h = it.h.find((h) => h.p === p.i)!, a = this.anchor(it, h.g), tx = a.x + a.nx * 0.3, tz = a.z + a.nz * 0.3, ox = p.x, oz = p.z
      p.x += (tx - p.x) * min(1, dt * 18); p.z += (tz - p.z) * min(1, dt * 18)
      p.a = Math.atan2(a.z - p.z, a.x - p.x); this.walls(p); p.vx = (p.x - ox) / dt; p.vz = (p.z - oz) / dt; p.y += (max(floorH(L, p.x, p.z, this.time), min(it.y, floorH(L, it.x, it.z, this.time))) - p.y) * min(1, dt * 12); p.ground = true; p.vy = 0
      if (hypot(a.x - p.x, a.z - p.z) > REACH_MAX) { this.drop(p); this.say(p, 'slip') }
      return
    }
    const wet = cellAt(L, p.x, p.z) === ':' && p.y < 0.2, slip = this.wet.some((w) => hypot(w.x - p.x, w.z - p.z) < 1)
    const load = it ? min(1, this.strength(it) / it.need) : 1
    const sp = (it ? speedOf(load) : 3.7) * g.spd * (wet ? 0.65 : 1), k = slip ? 2 : p.ground ? 16 : 6
    if (p.st <= 0) { p.vx += (mx * sp - p.vx) * min(1, k * dt); p.vz += (my * sp - p.vz) * min(1, k * dt) } else { p.vx *= 0.92; p.vz *= 0.92 }
    if (wet) { p.vx += L.cur[0] * dt * 2; p.vz += L.cur[1] * dt * 2 }
    if (this.wave[2] === 2 && !bot) { p.x += this.wave[0] * dt * 0.25; p.z += this.wave[1] * dt * 0.25 }
    if (hypot(mx, my) > 0.2) p.a = Math.atan2(my, mx)
    const bx = p.x, bz = p.z
    p.x = clamp(p.x + p.vx * dt, 0.3, L.W - 0.3); p.z = clamp(p.z + p.vz * dt, 0.3, L.H - 0.3)
    // Máy chơi vững chân, không rớt xuống nước
    if (bot && floorH(L, p.x, p.z) < -0.5) { if (floorH(L, p.x, bz) >= -0.5) p.z = bz; else if (floorH(L, bx, p.z) >= -0.5) p.x = bx; else { p.x = bx; p.z = bz } }
    p.vy -= 18 * dt; p.y += p.vy * dt
    this.walls(p)
    let floor = floorH(L, p.x, p.z, this.time), mat = false
    // Đứng được lên đồ thấp
    if (!bot) for (const o of this.items) {
      if (o.gone > 0 || o.h.length || o === it || abs(o.x - p.x) > 2.4 || abs(o.z - p.z) > 2.4) continue
      const s = shape(o.k, o.o), top = o.y + s.h
      if (top < p.y + 0.15) { if (top > floor && partsAt(o.k, o).some((q) => circleObb(p.x, p.z, 0.05, q))) { floor = top; mat = has(def(o.k), 'b') } continue }
      if (o.y > p.y + 1) continue
      for (const part of partsAt(o.k, o)) { const c = circleObb(p.x, p.z, 0.26, part); if (!c) continue; p.x += c.nx * c.d; p.z += c.nz * c.d; const push = max(0, -(p.vx * c.nx + p.vz * c.nz)); if (push > 0.3) { const f = min(1, 0.35 / (o.need * o.need + 0.1)) * push * dt * 8; o.vx -= c.nx * f; o.vz -= c.nz * f } }
    }
    this.walls(p)
    if (p.y <= floor) { if (floor < -0.5) { if (p.y < -0.6) { p.dry = 1.6; this.stat.water++; this.say(p, 'water'); this.drop(p) } } else { p.y = floor; if (p.vy < -3 && mat) { p.vy = -p.vy * 0.75; this.say(p, 'boing') } else { p.vy = 0; p.ground = true } } } else p.ground = p.y - floor < 0.04
    if (it) {
      // Món nhỏ một người cầm thì đi trước mặt
      const s = shape(it.k, it.o), r = 0.28 + max(s.w, s.d) / 2, tx = p.x + cos(p.a) * r, tz = p.z + sin(p.a) * r
      it.drive = { vx: clamp((tx - it.x) * 14 + p.vx, -6, 6), vz: clamp((tz - it.z) * 14 + p.vz, -6, 6), w: 0 }
      let d = p.a + PI / 2 - it.a; d = ((((d + PI / 4) % (PI / 2)) + PI / 2) % (PI / 2)) - PI / 4; it.drive.w = clamp(d * 8, -4, 4)
      if (hypot(it.x - p.x, it.z - p.z) > r + 1) { this.drop(p); this.say(p, 'slip') }
    }
  }
  private jump(p: Mover) { if (p.ground && p.hold < 0) { p.vy = this.gearOf(p).id === 'belt' ? 5 : 5.8; p.ground = false; this.say(p, 'jump') } }
  private flipPress(p: Mover) {
    let it = p.hold >= 0 ? this.items[p.hold] : this.nearest(p)?.it
    if (!it) return
    if (this.strength(it) < it.need * 0.5 && !(it.need <= 1)) { this.say(p, 'need', Math.ceil(it.need * 0.5)); return }
    if (has(def(it.k), 'n')) this.say(p, 'notilt', it.k)
    else if (!this.tilt(it)) this.say(p, 'noroom', it.k)
  }
  /** Đẩy người ra khỏi tường, bậu cửa, thành xe. */
  private walls(p: { x: number; y: number; z: number }) {
    for (const { b, o } of solidsOf(this.L)) {
      if (p.y >= b.y1 - 0.36 || p.y + 1.1 <= b.y0 || (b.win !== undefined && b.k === 'glass' && this.broke.has(b.win))) continue
      const ox = b.k === 'board' ? this.ox : 0
      if (p.x < b.x0 + ox - 0.26 || p.x > b.x1 + ox + 0.26 || p.z < b.z0 - 0.26 || p.z > b.z1 + 0.26) continue
      const c = circleObb(p.x - ox, p.z, 0.24, o); if (c) { p.x += c.nx * c.d; p.z += c.nz * c.d }
    }
  }
  truck(team = 0): Truck { const t = this.L.trucks[team] ?? this.L.trucks[0]; return this.ox ? { ...t, x0: t.x0 + this.ox, x1: t.x1 + this.ox } : t }
  inTruck(x: number, z: number, team = 0, pad = 0) { const t = this.truck(team); return x > t.x0 + pad && x < t.x1 - pad && z > t.z0 + pad && z < t.z1 - pad }

  // ----- Môi trường -----
  private world(dt: number) {
    const L = this.L
    if (L.roll) {
      // Xe lăn tới lăn lui, đồ trên xe đi theo
      const was = this.ox; this.ox = sin(this.time * 0.35) * L.roll; const d = this.ox - was
      const T = L.trucks[0]
      for (const it of this.items) if (!it.h.length && it.x > T.x0 + was && it.x < T.x1 + was && it.z > T.z0 && it.z < T.z1 && it.y < 2.5) it.x += d
      for (const p of this.P) if (p.hold < 0 && p.x > T.x0 + was && p.x < T.x1 + was && p.z > T.z0 && p.z < T.z1) p.x += d
    }
    if (L.lift.length) { const h = liftH(this.time); if ((h > 0 && this.liftY === 0) || (h < UP && this.liftY === UP)) this.emit('lift', L.lift[0].x + 0.5, L.lift[0].z + 0.5); this.liftY = h }
    this.warn = []
    L.lanes.forEach((x, i) => {
      this.bikeT[i] -= dt
      if (this.bikeT[i] < 1.1) this.warn.push(x)
      if (this.bikeT[i] < 0) { this.bikeT[i] = L.bikes * (0.7 + this.r() * 0.7); const d = i % 2 ? -1 : 1; this.bikes.push({ x: x + 0.5, z: d > 0 ? -1 : L.H + 1, d, lane: i }); this.emit('bike', x + 0.5, d > 0 ? 0 : L.H) }
    })
    for (const b of this.bikes) {
      b.z += b.d * 7.5 * dt
      for (const p of this.P) if (p.dry <= 0 && p.st <= 0 && p.y < 0.7 && abs(p.x - b.x) < 0.55 && abs(p.z - b.z) < 0.7) { this.drop(p); p.vx = (p.x < b.x ? -1 : 1) * 5; p.vz = b.d * 3; p.vy = 4; p.y += 0.05; if (this.gearOf(p).id !== 'helmet') p.st = 1.2; this.stat.hit++; this.say(p, 'run') }
      for (const it of this.items) if (it.gone <= 0 && it.hit <= 0 && it.y < 1 && abs(it.x - b.x) < 0.8 && abs(it.z - b.z) < 0.8 && !this.inTruck(it.x, it.z, it.team)) { this.release(it); it.vx = (it.x < b.x ? -1 : 1) * 3; it.vz = b.d * 3.5; it.vy = 2.5; this.damage(it, 4); it.hit = 0.6; this.stat.hit++ }
    }
    this.bikes = this.bikes.filter((b) => b.z > -2 && b.z < L.H + 2)
    if (L.wave) {
      // Sóng đổi chiều mỗi nhịp, có báo trước
      const c = this.time % 8, dir = Math.floor(this.time / 8) % 4, v: [number, number][] = [[1, 0.3], [-1, -0.2], [0.2, 1], [-0.3, -1]]
      this.wave = c > 6.6 ? [v[(dir + 1) % 4][0] * L.wave, v[(dir + 1) % 4][1] * L.wave, 1] : c > 1 && c < 2.6 ? [v[dir][0] * L.wave, v[dir][1] * L.wave, 2] : [0, 0, 0]
      if (c - dt < 6.6 && c >= 6.6) this.emit('wave')
    } else if (L.wind) {
      const c = this.time % 9, dir = Math.floor(this.time / 9) % 3, v: [number, number][] = [[1, 0.2], [0.3, 1], [-0.8, 0.5]]
      this.wave = c > 5 && c < 7.6 ? [v[dir][0] * L.wind, v[dir][1] * L.wind, 2] : c > 3.8 && c <= 5 ? [v[dir][0] * L.wind, v[dir][1] * L.wind, 1] : [0, 0, 0]
      if (c - dt < 3.8 && c >= 3.8) this.emit('wind')
    }
    if (L.ghost && (this.ghostT -= dt) < 0) {
      this.ghostT = L.ghost * (0.7 + this.r() * 0.6)
      const list = this.items.filter((it) => !it.h.length && it.gone <= 0 && !this.inTruck(it.x, it.z, it.team) && def(it.k).need <= 3)
      const it = list[Math.floor(this.r() * list.length)]
      if (it) { it.poss = 4; this.emit('ghost', it.x, it.z, it.k) }
    }
    if (L.crack && (this.crackT -= dt) < 0) {
      this.crackT = L.crack * (0.7 + this.r() * 0.6)
      const p = this.P[Math.floor(this.r() * this.P.length)], x = clamp(p.x + (this.r() - 0.5) * 6, 1, L.W - 1), z = clamp(p.z + (this.r() - 0.5) * 6, 1, L.H - 1)
      this.crackers.push({ x, z, t: 1.4 }); this.emit('fuse', x, z)
    }
    for (const c of this.crackers) {
      c.t -= dt
      if (c.t > 0) continue
      this.emit('bang', c.x, c.z)
      for (const q of this.P) if (hypot(q.x - c.x, q.z - c.z) < 1.3) { q.vx = (q.x - c.x) * 4; q.vz = (q.z - c.z) * 4; q.vy = 3; q.y += 0.05; this.stat.hit++; if (this.gearOf(q).id !== 'helmet') { q.st = 0.8; this.drop(q) } }
      for (const it of this.items) if (it.gone <= 0 && !it.h.length && def(it.k).need <= 1.5 && hypot(it.x - c.x, it.z - c.z) < 1.5) { it.vx += (it.x - c.x) * 2.5; it.vz += (it.z - c.z) * 2.5; it.vy = 3 }
    }
    this.crackers = this.crackers.filter((c) => c.t > 0)
    for (const w of this.wet) w.t -= dt
    this.wet = this.wet.filter((w) => w.t > 0)
  }
  private crackers: { x: number; z: number; t: number }[] = []

  // ----- Vật lý -----
  private physics(dt: number) {
    for (const it of this.items) if (it.gone <= 0) this.move(it, dt)
    for (let i = 0; i < this.items.length; i++) {
      const a = this.items[i]; if (a.gone > 0) continue
      for (let j = i + 1; j < this.items.length; j++) {
        const b = this.items[j]; if (b.gone > 0 || abs(a.x - b.x) > 3.8 || abs(a.z - b.z) > 3.8) continue
        this.pair(a, b, dt)
      }
      this.statics(a)
    }
  }
  /** Máy khiêng một mình nhấc cao qua đầu đồ đạc, khỏi kẹt nhau. */
  private botHeld(it: Item) { return it.h.length > 0 && it.h.every((h) => this.isBot(this.P[h.p])) }
  private move(it: Item, dt: number) {
    const d = def(it.k), L = this.L, held = it.h.length > 0
    let lifted = false
    if (held) {
      const S = this.strength(it), ratio = min(1, S / it.need), V = speedOf(ratio), dr = it.drive
      lifted = ratio >= 0.999
      let vx = 0, vz = 0, w = 0
      if (dr) { vx = dr.vx; vz = dr.vz; w = dr.w; const m = hypot(vx, vz), cap = compact(it.k, it.o) && it.h.length === 1 ? 6 : V; if (m > cap) { vx *= cap / m; vz *= cap / m } }
      else {
        // Chuyển động cứng gần nhất với ý muốn của mọi người đang cầm: cùng hướng thì đi, ngược nhau ở hai đầu thì xoay
        const c = cos(it.a), s = sin(it.a), n = it.h.length, R: number[][] = []
        let rx = 0, rz = 0, ux = 0, uz = 0
        for (const h of it.h) {
          const p = this.P[h.p], q = this.inp.get(p.id)!, bot = this.isBot(p), b = this.bots[p.i]
          let mx = bot ? (b?.mx ?? 0) : q.mx, my = bot ? (b?.my ?? 0) : q.my; const m = hypot(mx, my); if (m > 1) { mx /= m; my /= m }
          if (p.st > 0) mx = my = 0
          if (has(d, 'a') && it.calm <= 0) { mx += sin(this.time * 7 + it.i) * 0.35; my += cos(this.time * 5 + it.i * 2) * 0.35 }
          const q2 = [h.g.x * c - h.g.z * s, h.g.x * s + h.g.z * c, mx * V, my * V]; R.push(q2); rx += q2[0]; rz += q2[1]; ux += q2[2]; uz += q2[3]
        }
        rx /= n; rz /= n; ux /= n; uz /= n
        const sh = shape(it.k, it.o), gy = (sh.w * sh.w + sh.d * sh.d) / 12
        let num = 0, den = gy * 0.6
        for (const [x, z, mx, mz] of R) { num += (x - rx) * (mz - uz) - (z - rz) * (mx - ux); den += (x - rx) ** 2 + (z - rz) ** 2 }
        num += (rx * uz - rz * ux) * 0.9 * n; den += (rx * rx + rz * rz) * 0.9 * n
        w = clamp(num / den, -2.6, 2.6); vx = ux + w * rz * 0.75; vz = uz - w * rx * 0.75
      }
      const k = min(1, (lifted ? 14 : 6) * dt)
      it.vx += (vx - it.vx) * k; it.vz += (vz - it.vz) * k; it.w += (w - it.w) * k
      const sp = hypot(it.vx, it.vz)
      if (has(d, 'g') && sp > 2.3 && d.fr) { it.hp = max(0.05, it.hp - dt * 0.07 * d.fr); if (it.hit <= 0) { it.hit = 1.2; this.emit('gentle', it.x, it.z, it.k) } }
      if (!lifted && sp > 0.35) { if (it.need >= 2) { it.dragT += dt; this.stat.drag += dt } if (L.g[Math.floor(it.z)]?.[Math.floor(it.x)] === ':' && has(d, 'p')) it.hp = max(0.1, it.hp - dt * 0.08); if (d.fr > 0.5) it.hp = max(0.1, it.hp - dt * 0.02 * d.fr) }
    } else {
      it.drive = null
      const ground = it.vy === 0, slick = has(d, 's') || this.wet.some((q) => hypot(q.x - it.x, q.z - it.z) < 1)
      if (ground) { const f = Math.exp(-(slick ? 0.9 : has(d, 'r') && it.o === 0 ? 1.8 : 8) * dt); it.vx *= f; it.vz *= f; it.w *= Math.exp(-9 * dt) }
      const inBed = this.inTruck(it.x, it.z, it.team)
      if (this.wave[2] === 2 && !inBed) { const light = this.L.wind ? def(it.k).need <= 1.2 : def(it.k).need <= 3; if (light) { const k = this.L.wind ? 2.4 - d.need : slick ? 1.2 : 2.6 - d.need * 0.6; it.vx += this.wave[0] * dt * max(0.4, k) * 2.2; it.vz += this.wave[1] * dt * max(0.4, k) * 2.2 } }
      if (L.g[Math.floor(it.z)]?.[Math.floor(it.x)] === ':' && it.y < 0.2) { it.vx += (L.cur[0] - it.vx) * 0.7 * dt * (d.need < 2 ? 1 : 0.25); it.vz += (L.cur[1] - it.vz) * 0.7 * dt * (d.need < 2 ? 1 : 0.25) }
      if (it.poss > 0) { it.vx += sin(this.time * 3 + it.i) * 9 * dt; it.vz += cos(this.time * 2.3 + it.i) * 9 * dt; it.w += sin(this.time * 4) * 8 * dt; if (ground && sin(this.time * 9 + it.i) > 0.97) it.vy = 2.6 }
      if (has(d, 'a') && it.calm <= 0 && ground && !inBed) this.animal(it, dt)
    }
    const sp = hypot(it.vx, it.vz); if (sp > 9) { it.vx *= 9 / sp; it.vz *= 9 / sp }
    it.x += it.vx * dt; it.z += it.vz * dt; it.a += it.w * dt
    // Độ cao: được nhấc thì lơ lửng, không thì rơi xuống chỗ đỡ
    const parts = partsAt(it.k, it), ground = baseH(L, parts, it.x, it.z, this.time), base = held ? max(0, ground) : ground, sup = this.support(it, parts, base)
    if (held) {
      const want = max(base + (lifted ? LIFT : 0), sup.y + (lifted ? 0.08 : 0))
      it.y += (want - it.y) * min(1, 12 * dt); it.vy = 0
    } else if (it.y > sup.y + 0.001 || it.vy > 0) {
      it.vy -= 16 * dt; it.y += it.vy * dt
      if (it.y <= sup.y && it.vy <= 0) {
        const v = -it.vy; it.y = sup.y
        if ((sup.bouncy || has(d, 'b')) && v > 2) { it.vy = v * 0.55; this.emit('boing', it.x, it.z) } else { it.vy = 0; if (v > 2) { it.vx *= 0.5; it.vz *= 0.5 } if (it.thrown ? v > 2 : v > 3.8) this.damage(it, it.thrown ? v : v - 1.5) }
        if (it.thrown && this.inTruck(it.x, it.z, it.team)) { this.stat.toss++; this.emit('swish', it.x, it.z, it.k); it.thrown = 0 }
      }
    } else { it.y = sup.y; it.vy = 0 }
  }
  private animal(it: Item, dt: number) {
    let ax = 0, az = 0
    for (const p of this.P) { const d = hypot(it.x - p.x, it.z - p.z); if (d < 1.6 && p.hold < 0 && !this.isBot(p)) { ax += (it.x - p.x) / (d * d + 0.2); az += (it.z - p.z) / (d * d + 0.2) } }
    const sp = it.k === KIND.pig ? 1.5 : it.k === KIND.cat ? 2.6 : 2
    if (ax || az) { const l = hypot(ax, az); it.wx = it.x + (ax / l) * 2; it.wz = it.z + (az / l) * 2; it.wait = 0.6 }
    else if ((it.wait -= dt) < 0) { it.wait = 1.5 + this.r() * 3; const go = this.r() < 0.5; it.wx = it.x + (go ? (this.r() - 0.5) * 3 : 0); it.wz = it.z + (go ? (this.r() - 0.5) * 3 : 0) }
    const dx = it.wx - it.x, dz = it.wz - it.z, l = hypot(dx, dz)
    // Không tự nhảy xuống nước
    if (l > 0.2 && cellAt(this.L, it.x + (dx / l) * 0.5, it.z + (dz / l) * 0.5) !== '~') { it.vx += ((dx / l) * (ax || az ? sp : sp * 0.5) - it.vx) * min(1, 9 * dt); it.vz += ((dz / l) * (ax || az ? sp : sp * 0.5) - it.vz) * min(1, 9 * dt); let d = Math.atan2(dz, dx) - PI / 2 - it.a; d = Math.atan2(sin(d), cos(d)); it.w = d * 6 }
  }
  /** Mặt đỡ cao nhất ngay dưới món: nền nhà hoặc đồ nằm dưới. */
  private support(it: Item, parts: Obb[], base: number) {
    let y = base, bouncy = false
    for (const o of this.items) {
      if (o === it || o.gone > 0 || o.h.length || abs(o.x - it.x) > 2.6 || abs(o.z - it.z) > 2.6) continue
      const s = shape(o.k, o.o), top = o.y + s.h
      if (top <= y || top > it.y + (it.h.length ? 1.4 : 0.22) || top > 2.3 || (it.h.length && !this.inTruck(it.x, it.z, it.team, -0.4)) || has(def(o.k), 'a') || (this.botHeld(it) && !this.inTruck(it.x, it.z, it.team, -0.4))) continue
      // Đang cầm thì chỉ cần chạm mép là nhấc qua; đặt xuống thì tâm phải nằm trên
      const q = partsAt(o.k, o)
      if (it.h.length ? parts.some((p) => q.some((r) => overlap(p, r))) : q.some((r) => circleObb(it.x, it.z, 0.05, r))) { y = top; bouncy = has(def(o.k), 'b') }
    }
    return { y, bouncy }
  }
  private pair(a: Item, b: Item, dt: number) {
    const sa = shape(a.k, a.o), sb = shape(b.k, b.o)
    if (a.y >= b.y + sb.h - 0.06 || b.y >= a.y + sa.h - 0.06) return
    if (!a.h.length && !b.h.length && a.vx * a.vx + a.vz * a.vz + b.vx * b.vx + b.vz * b.vz < 0.0004) return
    // Món máy đang khiêng không va đồ nằm yên
    if (this.botHeld(a) || this.botHeld(b)) return
    const pa = partsAt(a.k, a), pb = partsAt(b.k, b)
    for (let i = 0; i < pa.length; i++) for (let j = 0; j < pb.length; j++) {
      const h = overlap(pa[i], pb[j]); if (!h) continue
      const ma = a.need * (a.h.length ? 3 : 1) + 0.2, mb = b.need * (b.h.length ? 3 : 1) + 0.2, wa = mb / (ma + mb), wb = 1 - wa
      const d = min(h.d, 0.12)
      a.x += h.nx * d * wa; a.z += h.nz * d * wa; b.x -= h.nx * d * wb; b.z -= h.nz * d * wb
      const rv = (a.vx - b.vx) * h.nx + (a.vz - b.vz) * h.nz
      if (rv < 0) {
        if (rv < -1.4) { this.damage(a, -rv, h.px, h.pz); this.damage(b, -rv, h.px, h.pz) }
        a.vx -= rv * h.nx * wa; a.vz -= rv * h.nz * wa; b.vx += rv * h.nx * wb; b.vz += rv * h.nz * wb
        a.w += (((h.px - a.x) * h.nz - (h.pz - a.z) * h.nx) * -rv * wa) / (sa.w * sa.w + sa.d * sa.d + 0.3); b.w -= (((h.px - b.x) * h.nz - (h.pz - b.z) * h.nx) * -rv * wb) / (sb.w * sb.w + sb.d * sb.d + 0.3)
      }
      // Chồng đè lâu lên đồ mỏng manh thì món dưới bị nứt
      return
    }
  }
  /** Va tường: đẩy ra và xoay theo điểm chạm. */
  private statics(it: Item) {
    const sh = shape(it.k, it.o), d = def(it.k), I = (sh.w * sh.w + sh.d * sh.d) / 12 + 0.04, base = baseH(this.L, partsAt(it.k, it), it.x, it.z, this.time)
    for (let pass = 0; pass < 2; pass++) {
      const parts = partsAt(it.k, it)
      for (const { b, o } of solidsOf(this.L)) {
        const ox = b.k === 'board' ? this.ox : 0
        if (b.win !== undefined && b.k === 'glass' && this.broke.has(b.win)) continue
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i], lo = (b.k === 'lintel' ? min(it.y, base) : it.y) + sh.parts[i].y
          if (lo >= b.y1 - 0.36 || lo + sh.parts[i].h <= b.y0) continue
          if (abs(p.x - ox - o.x) > spanX(p) + o.hx || abs(p.z - o.z) > spanZ(p) + o.hz) continue
          const h = overlap(ox ? { ...p, x: p.x - ox } : p, o); if (!h) continue
          const rx = h.px + ox - it.x, rz = h.pz - it.z, cr = rx * h.nz - rz * h.nx, w = 1 + (cr * cr) / I, l = min(h.d, 0.2) / w
          it.x += h.nx * l; it.z += h.nz * l; it.a += (cr / I) * l
          const vn = (it.vx - it.w * rz) * h.nx + (it.vz + it.w * rx) * h.nz
          if (vn < 0) {
            // Đồ bay vào kính thì vỡ kính
            if (b.k === 'glass' && vn < -2.4) { this.shatter(b.win!); this.damage(it, -vn * 0.7); continue }
            if (vn < -1.4 && b.k !== 'board') this.damage(it, -vn * (d.fr > 0.8 ? 1.1 : 1), h.px, h.pz)
            const j = -vn / w; it.vx += h.nx * j; it.vz += h.nz * j; it.w += (cr / I) * j
          }
        }
      }
    }
    if (it.x < 0.2 || it.x > this.L.W - 0.2) { it.x = clamp(it.x, 0.2, this.L.W - 0.2); it.vx *= -0.3 }
    if (it.z < 0.2 || it.z > this.L.H - 0.2) { it.z = clamp(it.z, 0.2, this.L.H - 0.2); it.vz *= -0.3 }
  }
  private after(it: Item, dt: number) {
    it.hit = max(0, it.hit - dt); it.calm = max(0, it.calm - dt); it.poss = max(0, it.poss - dt)
    if (it.gone > 0) { if ((it.gone -= dt) <= 0) { it.gone = 0; const hp = it.hp; this.reset(it, 'lost'); it.hp = hp } return }
    const d = def(it.k)
    if (it.y < -0.7 || !Number.isFinite(it.x + it.z + it.a + it.y)) return this.reset(it, 'water')
    if (it.plug) {
      const dx = it.x - it.plug.x, dz = it.z - it.plug.z, r = hypot(dx, dz)
      if (r > 1.6) {
        // Căng dây: giữ lại, giật lâu thì đứt ổ điện
        it.x = it.plug.x + (dx / r) * 1.6; it.z = it.plug.z + (dz / r) * 1.6; it.vx *= 0.3; it.vz *= 0.3
        if (it.h.length && it.strain === 0) this.emit('cord', it.x, it.z, it.k)
        if (it.h.length && (it.strain += dt) > 1.4) { it.plug = null; it.strain = 0; it.hp = max(0.2, it.hp - 0.3); this.emit('rip', it.x, it.z, it.k) }
      } else it.strain = 0
    }
    if (has(d, 'w')) {
      // Nước sóng sánh theo gia tốc, mạnh quá thì đổ
      const ax = it.vx - it.sx, az = it.vz - it.sz; it.sx = it.vx; it.sz = it.vz; it.slosh = max(0, it.slosh + hypot(ax, az) * 0.5 - dt * 1.3)
      if (it.slosh > 2.2) { it.slosh = 0.4; it.hp = max(0.3, it.hp - 0.08); this.stat.spill++; this.wet.push({ x: it.x, z: it.z, t: 9 }); this.emit('splash', it.x, it.z, it.k) }
    }
    if (has(d, 'i') && this.phase === 'play' && !this.inTruck(it.x, it.z, it.team)) it.hp = max(0.1, it.hp - dt * 0.012)
    // Kẹt sâu trong tường thì dời ra chỗ trống gần nhất
    if (blocked(this.L, it.k, it, -0.14) && it.y < 0.2 && !this.broke.size) {
      if ((it.stuck += dt) > 0.6) { it.stuck = 0; for (let r = 0.2; r < 3; r += 0.2) for (let a = 0; a < 8; a++) { const x = it.x + cos((a * PI) / 4) * r, z = it.z + sin((a * PI) / 4) * r; if (!blocked(this.L, it.k, { x, z, a: it.a, o: it.o })) { it.x = x; it.z = z; this.emit('unstick', x, z, it.k); return } } this.reset(it, 'lost') }
    } else it.stuck = 0
  }

  // ----- Luật -----
  loaded(it: Item) { return it.gone <= 0 && !it.h.length && this.inTruck(it.x, it.z, it.team, -0.05) && it.y < 2.6 && abs(it.vy) < 0.5 }
  counts(team = 0): [number, number] { let n = 0, t = 0; for (const it of this.items) if (it.req && it.team === team) { t++; if (this.mode === 'movein' ? it.ok : it.in) n++ } return [n, t] }
  private rules(dt: number) {
    for (const it of this.items) {
      const was = it.in; it.in = this.loaded(it)
      if (it.in && !was) { this.emit('loaded', it.x, it.z, it.k, it.team); it.thrown = 0 }
      if (this.mode === 'movein') {
        const h = it.home, turn = shape(it.k, it.o).sym ? PI : PI * 2, da = abs(((((it.a - h.a) % turn) + turn * 1.5) % turn) - turn / 2)
        const ok = !it.h.length && hypot(it.x - h.x, it.z - h.z) < 0.75 && da < 0.6
        if (ok && !it.ok) this.emit('placed', it.x, it.z, it.k)
        it.ok = ok
      }
    }
    const teams = this.mode === 'duel' ? [0, 1] : [0]
    this.money = teams.map((t) => Math.round(this.items.reduce((s, it) => s + (it.in && it.team === t ? def(it.k).val * it.hp : 0), 0)))
    if (this.mode === 'mini') return this.mini(dt)
    if (this.mode === 'duel') {
      // Đồ sang xe đội nào thì tính cho đội đó
      for (const it of this.items) if (!it.h.length) for (const t of [0, 1]) if (this.inTruck(it.x, it.z, t)) it.team = t
    }
    const done = teams.filter((t) => this.items.every((it) => !it.req || it.team !== t || (this.mode === 'movein' ? it.ok : it.in)))
    const all = done.length > 0 && this.items.some((it) => it.req && it.team === done[0]) && (this.mode !== 'duel' || this.counts(done[0])[0] >= 6)
    this.allT = all ? this.allT + dt : 0
    if (this.phase === 'play' && this.allT > 0.8) {
      this.emit('allin')
      if (this.mode === 'duel') return this.over(done[0])
      if (this.mode === 'movein') return this.over(0)
      this.phase = 'tie'; this.t = 0; this.tie = 0
      return
    }
    if (this.phase === 'tie') { if (this.tie >= 1 || this.t > (this.crew() < 2 ? 8 : 11)) this.depart(); return }
    const left = this.limit - this.time - (this.mode === 'endless' ? 0 : this.pen)
    if (left <= 30 && !this.hurry && this.limit > 45) { this.hurry = true; this.emit('hurry') }
    if (left <= 0) this.over(this.mode === 'duel' ? (this.counts(1)[0] > this.counts(0)[0] || (this.counts(1)[0] === this.counts(0)[0] && this.money[1] > this.money[0]) ? 1 : 0) : -1)
  }
  private mini(dt: number) {
    const M = MINIS[this.lv]
    if (M.refill) for (const it of this.items) {
      if (!it.in) continue
      it.wait = it.wait > 90 ? it.wait + dt : 91
      if (it.wait > 91.6) { this.score += Math.round(def(it.k).val * (0.4 + 0.6 * it.hp)); it.wait = 1; it.in = false; it.hp = 1; this.reset(it, 'lost') }
    }
    else this.score = this.broke.size * 100 + this.stat.broke * 50
    if (this.time >= this.limit || (!M.refill && this.broke.size >= this.L.windows.length)) this.over(0)
    else if (this.limit - this.time < 10 && !this.hurry) { this.hurry = true; this.emit('hurry') }
  }
  /** Xe chạy: đồ chất lỏng lẻo lắc rồi rơi. */
  private depart() {
    this.phase = 'drive'; this.t = 0
    const T = this.truck()
    this.falls = []
    for (const it of this.items) {
      if (!it.in) continue
      const s = shape(it.k, it.o), over = partsAt(it.k, it).some((o) => o.x - spanX(o) < T.x0 - 0.25 || o.x + spanX(o) > T.x1 + 0.25 || o.z - spanZ(o) < T.z0 - 0.25 || o.z + spanZ(o) > T.z1 + 0.25)
      const stacked = it.y > 0.25, loose = over || it.y + s.h > 2.5 || (this.tie < 1 && (stacked || s.h > 1.3 || has(def(it.k), 'r')) && this.r() < 0.6)
      if (loose) { it.fall = 0.8 + this.r() * 2.4; this.falls.push(it) }
    }
    this.emit('drive', (T.x0 + T.x1) / 2, (T.z0 + T.z1) / 2, this.falls.length)
  }
  private drive(dt: number) {
    for (const it of this.falls) {
      if (it.fall > 0 && this.t > it.fall) { it.fall = -1; it.vy = 3.5; it.vx = -2 - this.r() * 2; it.vz = (this.r() - 0.5) * 4; this.stat.fell++; it.hp = max(0.1, it.hp - def(it.k).fr * 0.5); this.pen += 5; this.emit('fall', it.x, it.z, it.k, undefined, it.y) }
      if (it.fall < 0) { it.vy -= 14 * dt; it.y = max(0, it.y + it.vy * dt); it.x += it.vx * dt; it.z += it.vz * dt; it.a += dt * 5; if (it.y === 0) { if (it.vy < -2) { it.vy = 2; it.vx *= 0.5; it.vz *= 0.5; this.emit('thud', it.x, it.z, def(it.k).id, 4) } else it.vy = it.vx = it.vz = 0 } }
    }
    if (this.t > 4.8) this.over(0)
  }
  goalsMet(): [string, boolean][] {
    const req = this.items.filter((it) => it.req), S = this.stat
    return this.L.goals.map((g) => [g, g === 'whole' ? !S.broke && req.every((it) => it.hp > 0.93) : g === 'glass' ? this.broke.size >= this.L.windows.length : g === 'nowin' ? !this.broke.size : g === 'nodrag' ? S.drag < 1 : g === 'pets' ? this.items.every((it) => !has(def(it.k), 'a') || it.in) : g === 'safe' ? !S.hit : g === 'dry' ? !S.water : g === 'nospill' ? !S.spill : g === 'clean' ? !S.fell : g === 'throw' ? S.toss >= 2 : g === 'gift' ? this.items.some((it) => it.k === KIND.gift && it.in) : false])
  }
  private over(win: number) {
    this.phase = 'over'; this.t = 0; const total = this.time + this.pen, mode = this.mode
    if (mode === 'duel') this.note = win === 1 ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!'
    else if (mode === 'mini') { this.note = msg('{0} điểm!', this.score); this.ctx.setSave('k' + this.lv, this.score, 'max') }
    else if (win < 0) { this.note = mode === 'endless' ? msg('Dọn được {0} căn nhà', this.round) : 'Hết giờ, chủ nhà giận rồi!'; if (mode === 'endless') this.ctx.setSave('endless', this.round, 'max') }
    else if (mode === 'endless') {
      this.round++; this.note = msg('Xong căn thứ {0}!', this.round); this.ctx.setSave('endless', this.round, 'max')
    } else {
      this.stars = total <= this.medals[0] ? 3 : total <= this.medals[1] ? 2 : 1
      this.note = this.stars === 3 ? 'Huy chương vàng!' : this.stars === 2 ? 'Huy chương bạc!' : total <= this.medals[2] ? 'Huy chương đồng!' : 'Dọn xong!'
      if (mode === 'coop') {
        const n = this.lv + 1, met = this.goalsMet().filter(([, v]) => v).length
        this.ctx.setSave('m' + n, this.stars, 'max'); this.ctx.setSave('t' + n, Math.round(total), 'min'); this.ctx.setSave('g' + n, met, 'max')
        for (const [id, ok] of [['piano', this.items.some((it) => it.k === KIND.piano && it.in && it.hp > 0.95)], ['whole', !this.stat.broke && this.items.every((it) => !it.req || it.hp > 0.93)], ['zoo', this.items.filter((it) => has(def(it.k), 'a') && it.in).length >= 3], ['toss', this.stat.pair > 0], ['gold', this.stars === 3], ['triple', met === 3], ['glass', this.L.windows.length > 0 && this.broke.size >= this.L.windows.length], ['hut', this.items.some((it) => (it.k === KIND.hut || it.k === KIND.gate) && it.in)], ['gift', this.items.some((it) => it.k === KIND.gift && it.in)]] as const) if (ok) { this.ctx.setSave('a_' + id, 1, 'max'); this.emit('badge', 0, 0, id) }
      } else this.ctx.setSave(mode === 'movein' ? 'a_movein' : 'a_daily', 1, 'max')
    }
    if (mode === 'duel') this.ctx.setSave('a_duel', 1, 'max')
    this.emit('over', 0, 0, mode === 'duel' || mode === 'mini' ? 1 : win < 0 ? 0 : 1)
  }
  private finish() {
    const P = this.ctx.players, o = this.ctx.options, mode = this.mode, ok = this.stars > 0, team = (i: number) => this.P[i].team
    // Ca không nghỉ: xong một căn thì sang căn kế, không kết thúc trận
    if (mode === 'endless' && this.note && typeof this.note === 'object' && this.note.m.startsWith('Xong')) {
      const bonus = this.medals[1]; this.seed++; this.lv = min(4, Math.floor(this.round / 2)); const left = this.limit - this.time
      this.time = 0; this.pen = 0; this.ended = false; this.phase = 'ready'; this.t = 0; this.hurry = false; this.note = ''; for (const p of this.P) p.hold = -1
      // Giờ dư chỉ mang theo một nửa, giờ thưởng ít dần: đội giỏi rồi cũng có lúc hụt hơi
      this.load(); this.limit = Math.round(left * 0.5 + bonus * max(0.26, 0.74 - 0.05 * this.round))
      return
    }
    const total = Math.round(this.time + this.pen), winner = mode === 'duel' && this.note === 'Đội Xanh thắng!' ? 1 : 0
    const done = [...new Set([...this.doneList, this.lv + 1])].join(','), next = mode === 'coop' && this.lv + 1 < STAGES.length
    const failSkip = mode === 'coop' && !ok && o.skip === 'on' && this.lv + 1 < STAGES.length
    if (failSkip) this.ctx.setSave('m' + (this.lv + 1), 0, 'max')
    this.ctx.end({
      title: this.note || 'Xong việc',
      rows: P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: mode === 'duel' && team(i) !== winner ? 2 : 1, detail: mode === 'duel' ? msg('{0} nghìn đồng tiền hàng', this.money[team(i)] ?? 0) : mode === 'mini' ? msg('{0} điểm!', this.score) : msg('{0} giây, {1} món', total, this.counts()[0]) })).sort((a, b) => a.rank - b.rank),
      ...(mode === 'coop' ? (ok ? (next ? { next: { ...o, map: String(this.lv + 2), done }, nextText: 'Màn kế tiếp' } : {}) : failSkip ? { next: { ...o, map: String(this.lv + 2) }, nextText: 'Bỏ qua màn này' } : { next: { ...o, map: String(this.lv + 1) }, nextText: 'Dọn lại căn này' }) : {}),
    })
  }

  // ----- Gửi trạng thái -----
  private pack() {
    const g = this.state ?? (this.state = { ev: this.ev.list } as MoverGame)
    g.key = keyOf({ mode: this.mode, lv: this.lv, seed: this.seed, n: this.ctx.players.length }); g.mode = this.mode; g.lv = this.lv; g.phase = this.phase; g.t = n2(this.t); g.time = n2(this.time)
    g.left = max(0, Math.ceil(this.limit - this.time - (this.mode === 'endless' || this.mode === 'mini' ? 0 : this.pen))); g.medals = this.medals
    g.it = this.items.map((it) => [it.k, n2(it.x), n2(it.y), n2(it.z), n2(it.a), it.o, Math.round(it.hp * 100), (it.in ? F.in : 0) | (it.plug ? F.plug : 0) | (it.poss > 0 ? F.poss : 0) | (it.gone > 0 ? F.gone : 0) | (it.req ? F.req : 0) | (it.ok ? F.ok : 0), it.h.map((h) => h.p), Math.ceil(it.need - 0.001), n2(it.plug?.x ?? 0), n2(it.plug?.z ?? 0)])
    g.pl = this.P.map((p) => { const q = this.inp.get(p.id)!, b = this.bots[p.i], bot = this.isBot(p); return [n2(p.x), n2(p.y), n2(p.z), n2(p.a), n2(hypot(p.vx, p.vz)), n2(p.st), p.hold, n2(p.charge), p.gear, (p.dry > 0 ? 1 : 0) | (p.slap > 0 ? 2 : 0) | (p.ready > 0 ? 4 : 0), n2(bot ? (b?.mx ?? 0) : q.mx), n2(bot ? (b?.my ?? 0) : q.my)] })
    g.broke = [...this.broke]; g.ox = n2(this.ox); g.count = (this.mode === 'duel' ? [0, 1] : [0]).map((t) => this.counts(t)); g.money = this.money; g.pen = this.pen; g.tie = n2(this.tie)
    g.bikes = this.bikes.map((b) => [n2(b.x), n2(b.z), b.d]); g.warn = this.warn; g.wave = [n2(this.wave[0]), n2(this.wave[1]), this.wave[2]]; g.wet = this.wet.map((w) => [n2(w.x), n2(w.z)])
    g.hidden = !this.doneList.includes(this.lv + 1) && this.phase !== 'over'
    g.goals = this.goalsMet().map(([k, v]) => [k, v ? 1 : 0]); g.stars = this.stars; g.round = this.round; g.score = this.score; g.note = this.note
  }
  snapshot() { return this.state ?? (this.pack(), this.state) }
  /** Dữ liệu riêng cho tay cầm: đang gần gì, cầm gì, còn gì. */
  hud(id: string) {
    const p = this.P.find((q) => q.id === id); if (!p) return null
    const it = p.hold >= 0 ? this.items[p.hold] : null, near = !it && p.st <= 0 ? this.nearest(p) : null, t = it ?? near?.it
    const plug = !it && this.items.find((o) => o.plug && hypot(o.x - p.x, o.z - p.z) < 1.4)
    const T = this.truck(p.team), tied = this.phase === 'tie' && p.x > T.x0 - 1 && p.x < T.x1 + 1 && p.z > T.z0 - 1 && p.z < T.z1 + 1
    const glass = !it && this.L.boxes.some((b) => b.k === 'glass' && !this.broke.has(b.win!) && hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z) < 1.3)
    const [got, all] = this.counts(p.team)
    return {
      phase: this.phase, gear: p.gear, kit: this.kit, team: this.mode === 'duel' ? p.team : -1,
      hold: it ? 1 : 0,
      item: t ? { k: t.k, o: t.o, need: Math.ceil(t.need - 0.001), have: Math.round(this.strength(t) * 10) / 10, hp: Math.round(t.hp * 100), plug: t.plug ? 1 : 0, val: def(t.k).val, grips: t.h.map((h) => ({ p: h.p, x: h.g.x, z: h.g.z })), me: p.i, a: Math.round(t.a * 10) / 10 } : null,
      act: it ? (this.gearOf(p).thr && this.strength(it) >= it.need ? 'Ném' : '') : plug ? 'Rút phích' : tied ? 'Buộc dây' : glass ? 'Đập kính' : 'Đập',
      flip: t ? (has(def(t.k), 'n') ? '' : 'Lật') : '',
      charge: Math.round(p.charge * 10) / 10, ready: p.ready > 0 ? 1 : 0, stun: p.st > 0 || p.dry > 0 ? 1 : 0,
      got, all, left: Math.max(0, Math.ceil(this.limit - this.time - this.pen)), time: Math.floor(this.time + this.pen), medals: this.medals, mode: this.mode, score: this.mode === 'mini' ? this.score : this.round, tie: Math.round(this.tie * 10) / 10,
    }
  }
}
export { UP }
