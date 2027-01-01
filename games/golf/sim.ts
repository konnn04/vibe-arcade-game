/** Luật chơi golf: mọi người đánh cùng lúc (hoặc theo lượt), đấu gậy, ăn xu, đua, tiệc phá, đồng đội, sao và hành trình. */
import { clamp, EventLog, getGfx, msg, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type ResultRow, type Rng, type Text } from '@arcade/sdk'
import { choose, LEVELS, Planner, type Level, type Shot } from './bot'
import { COURSES } from './courses'
import { defOf, type Ref } from './daily'
import { BR, Hole } from './geo'
import { ITEMS, itemOf, unlocked, type Slot } from './items'
import { collide, makeBall, plain, shoot, stepBall, STEP, type Ball, type Emit } from './physics'

export type Mode = 'stroke' | 'skins' | 'race' | 'party' | 'team' | 'stars' | 'tour'
export const FX = { magnet: 1, rocket: 2, ghost: 4, sticky: 8, wide: 16, big: 32, frozen: 64, shield: 128, slip: 256, dizzy: 512, jump: 1024 }
export interface GBall {
  id: string; x: number; y: number; z: number
  s: number; st: number; a: number; p: number; team: number
  done: boolean; in: boolean; it: string; fx: number; cam: number
  tot: number; pts: number; deco: [string, string, string]
}
export interface GolfState {
  mode: Mode; ref: Ref; no: number; n: number; par: number; name: string; course: string
  phase: 'intro' | 'play' | 'end' | 'replay' | 'over'
  t: number; left: number; turn: number
  balls: GBall[]
  box: { x: number; y: number; on: boolean }[]
  lan: { x: number; y: number; got: number }[]
  card: number[][]; pars: number[]
  note: Text
  replay: { b: number; p: number[]; k: Text; at: number } | null
  /** Kỷ lục ít gậy nhất của lỗ này, 0 là chưa có */
  rec: number
  awards: Text[]
  ev: GameEvent[]
}
interface Seat {
  b: Ball; bot: boolean; auto: boolean; level: Level
  n: number; u: number
  plan: Planner | null; shot: Shot | null; fire: number; think: number
  rest: number; mine: boolean; shotTeam: boolean
  frozen: number; big: number; gust: number; dizzy: number
  next: { magnet?: boolean; rocket?: boolean; ghost?: boolean; sticky?: boolean; wide?: boolean; slip?: boolean; jump?: boolean; shield?: boolean }
  path: number[]; from: [number, number]; finish: number
  aces: number; water: number; bounce: number; long: number; bump: number; best: number
  stars: number; lanterns: number
  /** Băng tin riêng gửi tay cầm: số đếm, câu, lời phụ, màu. */
  news: [number, Text, Text, Tone]
}
const { hypot, sin, cos, min, max, round: R, floor, PI } = Math
export const INTRO = 3.2, END = 4.5, OVER = 9
const DT = 1 / 60
/** Số bước vật lý máy được nghĩ trong một nhịp, chia chung cho mọi máy. */
const BRAIN = 700
/** Cộng dồn trong phiên để mở khoá đồ, kể cả khi chưa quay về sảnh. */
let bank: [number, number, number] = [0, 0, 0]
type Tone = 'info' | 'good' | 'bad' | 'gold'

export class GolfSim implements GameHost<GolfState> {
  state: GolfState
  hole!: Hole
  private seats: Seat[] = []
  private ev = new EventLog()
  private r: Rng
  private refs: Ref[] = []
  private phaseT = 0
  private max: number
  private limit: number
  private alone: boolean
  private turnT = 0
  private pot = 1
  private spot: [number, number][] = []
  private teamS = [0, 0]
  private teamDone = [false, false]
  private roundT = [0, 0]
  private order = 0
  private steps = 0
  private cache: { x: number; y: number; level: Level; t: number; list: Shot[] }[] = []
  private replayBest: { b: number; p: number[]; k: Text; score: number } | null = null
  private have: [number, number, number]
  private day: number
  private over = false

  constructor(private ctx: HostCtx, day = 0) {
    this.r = rng(ctx.seed)
    this.day = day
    const o = ctx.options, mode = (o.mode ?? 'stroke') as Mode, course = o.course ?? 'river'
    const saved = String(o.u ?? '').split(',').map((v) => Number(v) || 0)
    this.have = [max(saved[0] ?? 0, bank[0]), max(saved[1] ?? 0, bank[1]), max(saved[2] ?? 0, bank[2])]
    bank = [...this.have]
    this.max = Number(o.strokes) || 8
    this.limit = Number(o.time) || 90
    this.alone = mode !== 'team' && o.flow === 'turn'
    const want = mode === 'stars' || mode === 'tour' ? 9 : Number(o.holes) || 9
    const c = COURSES.findIndex((q) => q.id === course)
    if (c >= 0) {
      const from = o.holes === '3' || o.holes === '6' ? clamp(floor(Number(o.start) || 0), 0, 9 - want) : 0
      for (let i = 0; i < want; i++) { const q = COURSES[(c + floor((from + i) / 9)) % COURSES.length]; this.refs.push({ c: q.id, i: (from + i) % 9, seed: 0 }) }
    } else {
      const seed = course === 'day' ? day : ctx.seed % 1000000
      for (let i = 0; i < want; i++) this.refs.push({ c: 'gen', i, seed })
    }
    const balls: GBall[] = ctx.players.map((p, i) => ({ id: p.id, x: 0, y: 0, z: 0, s: 0, st: 0, a: 0, p: 0, cam: 0, team: mode === 'team' ? i % 2 : i, done: false, in: false, it: '', fx: 0, tot: 0, pts: 0, deco: ['plain', p.bot ? 'none' : 'dust', p.bot ? 'none' : 'flag'] }))
    const level = (o.level ?? 'mid') as Level
    this.seats = ctx.players.map((p) => ({ b: null as unknown as Ball, bot: p.bot, auto: false, level: LEVELS[level] ? level : 'mid', n: 0, u: 0, plan: null, shot: null, fire: 0, think: 0, rest: 0, mine: true, shotTeam: false, frozen: 0, big: 0, gust: 0, dizzy: 0, next: {}, path: [], from: [0, 0], finish: 0, aces: 0, water: 0, bounce: 0, long: 0, bump: 0, best: 99, stars: 0, lanterns: 0, news: [0, '', '', 'info'] }))
    this.state = { mode, ref: this.refs[0], no: 1, n: want, par: 3, name: '', course, phase: 'intro', t: 0, left: this.limit, turn: -1, balls, box: [], lan: [], card: balls.map(() => []), pars: [], note: '', replay: null, rec: 0, awards: [], ev: this.ev.list }
    this.load(0)
  }

  private load(k: number) {
    const s = this.state, ref = this.refs[k], def = defOf(ref)
    this.hole = new Hole(def)
    Object.assign(s, { ref, no: k + 1, par: def.par, name: def.name, phase: 'intro', t: 0, left: this.limit, replay: null, note: '', rec: this.record(ref) })
    s.pars[k] = def.par
    this.phaseT = 0; this.order = 0; this.cache = []; this.replayBest = null
    this.spot = [def.tee, def.tee]; this.teamS = [0, 0]; this.teamDone = [false, false]; this.roundT = [0, 0]
    const n = s.balls.length
    this.seats.forEach((q, i) => {
      // Xếp hàng ở bệ phát bóng, không chồng lên nhau
      const col = i % 4, row = floor(i / 4)
      let x = def.tee[0] + (col - (min(n, 4) - 1) / 2) * 0.34, y = def.tee[1] - row * 0.36
      if (this.hole.sdf(x, y) > -BR) [x, y] = def.tee
      q.b = makeBall(this.hole, x, y)
      Object.assign(q, { plan: null, shot: null, think: 0.4 + this.r() * 1.2, rest: 0, mine: true, shotTeam: false, frozen: 0, big: 0, gust: 0, dizzy: 0, next: q.next.shield ? { shield: true } : {}, path: [], finish: 0, lanterns: 0 })
      const g = s.balls[i]
      Object.assign(g, { s: 0, done: false, in: false, fx: 0, p: 0, a: Math.atan2(def.cup[0] - x, def.cup[1] - y) })
    })
    s.box = s.mode === 'party' ? this.spawnBoxes() : []
    s.lan = s.mode === 'stars' ? (def.stars ?? []).map(([x, y]) => ({ x, y, got: 0 })) : []
    s.turn = this.alone ? k % max(1, n) : -1
    this.turnT = 30
    this.sync()
  }
  private spawnBoxes() {
    const h = this.hole, out: GolfState['box'] = [], d = h.def
    for (let i = 0; i < 400 && out.length < 5; i++) {
      const x = h.x0 + this.r() * (h.x1 - h.x0), y = h.y0 + this.r() * (h.y1 - h.y0)
      if (h.sdf(x, y) > -0.5 || h.zone(x, y, 'water') || hypot(x - d.tee[0], y - d.tee[1]) < 2.5 || hypot(x - d.cup[0], y - d.cup[1]) < 1.2 || out.some((q) => hypot(q.x - x, q.y - y) < 2) || h.way(x, y) > 150) continue
      out.push({ x: round(x), y: round(y), on: true })
    }
    return out
  }

  private tell(i: number, title: Text, sub: Text = '', tone: Tone = 'info') { const q = this.seats[i]; q.news = [q.news[0] + 1, title, sub, tone] }
  private idx(id: string) { return this.state.balls.findIndex((g) => g.id === id) }
  private driven(i: number) { return this.seats[i].bot || this.seats[i].auto }
  private say = (k: string, x: number, y: number, z: number, i: number, v = 0) => this.ev.push(k, { x: round(x), y: round(y), z: round(z), a: i, b: round(v) })

  /** Được đánh bây giờ không. */
  can(i: number) {
    const s = this.state, g = s.balls[i], q = this.seats[i]
    if (s.phase !== 'play' || g.done || q.frozen > 0 || (s.turn >= 0 && s.turn !== i) || (s.mode === 'team' && q.shotTeam)) return false
    const b = q.b
    // Bóng bị dòng nước ghì mãi một chỗ thì vẫn được đánh
    return b.st === 0 || (b.st === 1 && !b.air && b.run > 3 && hypot(b.vx, b.vy) < 0.3)
  }

  input(id: string, d: any) {
    const i = this.idx(id)
    if (i < 0 || !d || typeof d !== 'object') return
    const q = this.seats[i], g = this.state.balls[i]
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
    if (Array.isArray(d.deco)) g.deco = (['skin', 'trail', 'hat'] as Slot[]).map((k, j) => (unlocked(k, this.have).includes(d.deco[j]) ? d.deco[j] : g.deco[j])) as GBall['deco']
    g.cam = d.cam === 1 ? 1 : 0
    if (q.auto || q.bot) return
    if (typeof d.a === 'number' && Number.isFinite(d.a)) g.a = wrapAngle(d.a)
    g.p = clamp(num(d.p), 0, 1)
    const n = floor(num(d.n)), u = floor(num(d.u))
    // Lần đầu nghe (mới vào lại) thì chỉ ghi nhớ số đếm, không đánh lại cú cũ
    if (q.n < 0) q.n = n
    else if (n > q.n) { q.n = n; if (this.can(i) && num(d.sp) > 0) this.fire(i, g.a, clamp(num(d.sp), 0, 1)) }
    else if (n < q.n) q.n = n
    if (q.u < 0) q.u = u
    else if (u > q.u) { q.u = u; this.use(i) } else q.u = u
  }
  setOnline(id: string, online: boolean) {
    const i = this.idx(id)
    if (i < 0) return
    const q = this.seats[i]
    q.auto = !online; q.plan = null; q.shot = null; q.think = 1
    if (online) { q.n = -1; q.u = -1 }
  }

  private fire(i: number, a: number, p: number) {
    const q = this.seats[i], g = this.state.balls[i], b = q.b, nx = q.next
    if (q.dizzy > 0) a += sin(this.state.t * 7 + i) * 0.22
    const mod = plain()
    mod.magnet = nx.magnet; mod.ghost = nx.ghost; mod.sticky = nx.sticky; mod.wide = nx.wide; mod.ice = nx.slip
    if (q.big > 0) { mod.r = BR * 2.1; mod.mass = 6 }
    b.mod = mod
    q.from = [b.x, b.y]
    shoot(b, a, p, nx.rocket ? 1.4 : 1)
    if (nx.jump) { b.vz = 4.6; b.air = true; b.z += 0.02 }
    q.next = nx.shield ? { shield: true } : {}
    q.mine = true; q.shotTeam = true; q.path = [round(b.x), round(b.y), round(b.z)]; q.rest = 0; q.shot = null; q.plan = null
    g.s++; g.p = 0; g.a = a
    this.say('shot', b.x, b.y, b.z, i, p)
    if (!q.bot) this.ctx.vibrate(g.id, 25 + R(p * 60))
  }

  private use(i: number) {
    const s = this.state, g = s.balls[i], q = this.seats[i], it = itemOf(g.it)
    if (!it || s.phase !== 'play' || g.done) return
    const others = s.balls.map((_, j) => j).filter((j) => j !== i && !s.balls[j].done && s.balls[j].team !== g.team)
    const way = (j: number) => this.hole.way(this.seats[j].b.x, this.seats[j].b.y)
    const lead = [...others].sort((a, b) => way(a) - way(b))[0]
    const guard = (j: number) => { const n = this.seats[j].next; if (!n.shield) return false; n.shield = false; this.say('block', this.seats[j].b.x, this.seats[j].b.y, this.seats[j].b.z, j); return true }
    switch (it.id) {
      case 'magnet': case 'rocket': case 'ghost': case 'sticky': case 'wide': q.next[it.id] = true; break
      case 'shield': q.next.shield = true; break
      case 'jump':
        if (q.b.st === 1 && !q.b.air) { q.b.air = true; q.b.vz = 4.4; q.b.z += 0.02 } else q.next.jump = true
        break
      case 'big': q.big = 14; q.b.mod.r = BR * 2.1; q.b.mod.mass = 6; break
      case 'boom':
        for (const j of others) {
          const o = this.seats[j].b, dx = o.x - q.b.x, dy = o.y - q.b.y, d = hypot(dx, dy) || 1
          if (d > 4 || o.st > 1 || guard(j)) continue
          const v = 7 * (1 - d / 5)
          o.vx += (dx / d) * v; o.vy += (dy / d) * v; o.vz = 2; o.air = true; o.z += 0.02; o.st = 1; o.run = 0; this.seats[j].mine = false
        }
        break
      case 'freeze': if (lead === undefined) return; if (!guard(lead)) this.seats[lead].frozen = 7; break
      case 'gust': { const a = this.r() * PI * 2; for (const j of others) if (!guard(j)) { this.seats[j].gust = 4; this.seats[j].b.mod.gust = [sin(a) * 2.6, cos(a) * 2.6] } break }
      case 'slip': for (const j of others) if (!guard(j)) { this.seats[j].next.slip = true; this.seats[j].b.mod.ice = true } break
      case 'dizzy': for (const j of others) if (!guard(j)) this.seats[j].dizzy = 9; break
      case 'swap': {
        if (lead === undefined || q.b.st > 1 || this.seats[lead].b.st > 1) return
        if (guard(lead)) break
        const a = q.b, b = this.seats[lead].b
        for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'st', 'air', 'lx', 'ly'] as const) { const t = a[k]; (a as any)[k] = b[k]; (b as any)[k] = t }
        q.plan = this.seats[lead].plan = null; q.shot = this.seats[lead].shot = null
        break
      }
    }
    g.it = ''
    this.say('use', q.b.x, q.b.y, q.b.z, i, ITEMS.indexOf(it))
    if (it.curse) for (const j of it.id === 'freeze' || it.id === 'swap' ? [lead] : others) if (j !== undefined) this.tell(j, msg('{0} dùng {1}!', this.name(i), msg(it.name)), msg(it.note), 'bad')
    s.note = msg('{0} dùng {1}!', this.name(i), msg(it.name))
  }
  private name(i: number) { return this.ctx.players.find((p) => p.id === this.state.balls[i].id)?.name ?? '' }

  step(dt: number) {
    const s = this.state
    if (this.over) return
    this.phaseT += dt
    if (s.phase === 'over') { if (this.phaseT > OVER) this.finish(); return }
    s.t += dt
    if (s.phase === 'intro') { if (this.phaseT >= INTRO) { s.phase = 'play'; this.phaseT = 0 } }
    else if (s.phase === 'play') this.play(dt)
    else if (s.phase === 'end') {
      if (this.phaseT > END) {
        const r = this.replayBest
        if (r && r.p.length > 30) { s.phase = 'replay'; this.phaseT = 0; s.replay = { b: r.b, p: r.p, k: r.k, at: 0 } } else this.advance()
      }
    } else if (s.replay) {
      s.replay.at = this.phaseT
      if (this.phaseT > s.replay.p.length / 3 / 20 + 1.6) this.advance()
    }
    // Bóng vẫn lăn nốt khi đã hết lỗ
    if (s.phase !== 'intro') this.physics()
    this.sync()
  }

  private play(dt: number) {
    const s = this.state
    s.left = max(0, s.left - dt)
    this.think(dt)
    this.seats.forEach((q, i) => {
      const g = s.balls[i]
      q.frozen = max(0, q.frozen - dt); q.dizzy = max(0, q.dizzy - dt)
      if (q.gust > 0 && (q.gust -= dt) <= 0) q.b.mod.gust = null
      if (q.big > 0 && (q.big -= dt) <= 0) { q.b.mod.r = BR; q.b.mod.mass = 1 }
      // Bóng rơi nước: chờ một nhịp rồi trả về chỗ đánh, phạt một gậy
      if (q.b.st === 4) {
        q.rest += dt
        if (q.rest > 1.3) {
          if (q.mine && !g.done && s.mode !== 'team') { g.s++; this.say('penalty', q.b.lx, q.b.ly, 0, i); this.tell(i, msg('Rớt rồi! Phạt 1 gậy'), msg('Bóng trả về chỗ vừa đánh'), 'bad') }
          let x = q.b.lx, y = q.b.ly
          if (this.hole.sdf(x, y) > -0.05) [x, y] = this.hole.def.tee
          const mod = q.b.mod
          q.b = makeBall(this.hole, x, y); q.b.mod = mod; q.rest = 0
        }
      } else if (q.b.st === 0) q.rest += dt
      else q.rest = 0
      if (!g.done && s.mode !== 'team' && g.s >= this.cap() && (q.b.st === 0 && q.rest > 0.4)) { g.done = true; g.s = this.cap() + 1; this.say('giveup', q.b.x, q.b.y, q.b.z, i); this.tell(i, msg('Hết gậy ở lỗ này'), msg('Chờ mọi người đánh xong'), 'bad') }
    })
    if (s.mode === 'team') this.teams(dt)
    if (s.turn >= 0) this.turns(dt)
    if (s.balls.every((g) => g.done)) this.endHole()
    else if (s.left <= 0) { this.ev.push('timeout'); s.balls.forEach((g, i) => { if (!g.done) this.tell(i, msg('Hết giờ!'), msg('Chưa vào lỗ thì tính tối đa'), 'bad') }); this.endHole() }
  }
  private cap() { return this.state.mode === 'race' ? 20 : this.max }

  private turns(dt: number) {
    const s = this.state, q = this.seats[s.turn], g = s.balls[s.turn]
    this.turnT -= dt
    const still = this.seats.every((o) => o.b.st === 0 || o.b.st === 2 || o.b.hold === null && o.b.st === 1 && o.b.run > 12)
    const played = q.shotTeam && still && q.rest > 0.6 && q.b.st !== 4
    if (!g.done && !played && this.turnT > 0) return
    if (!still && this.turnT > -10) return
    // Hết giờ mà chưa đánh thì tính một gậy
    if (!g.done && !q.shotTeam) { this.say('skip', q.b.x, q.b.y, q.b.z, s.turn); this.tell(s.turn, msg('Hết lượt!'), msg('Chậm quá, tính 1 gậy'), 'bad'); g.s++; if (g.s >= this.cap()) { g.done = true; g.s = this.cap() + 1 } }
    for (let k = 1; k <= s.balls.length; k++) {
      const j = (s.turn + k) % s.balls.length
      if (s.balls[j].done) continue
      s.turn = j; this.turnT = 30; this.tell(j, msg('Tới lượt bạn!'), msg('Đánh bóng vào lỗ'), 'gold'); this.seats[j].shotTeam = false; this.seats[j].shot = null; this.seats[j].plan = null; this.seats[j].think = 0.5
      return
    }
  }

  /** Đồng đội: cả đội đánh từ một chỗ, giữ lại cú tốt nhất. */
  private teams(dt: number) {
    const s = this.state
    for (const tm of [0, 1]) {
      const mem = s.balls.map((_, i) => i).filter((i) => s.balls[i].team === tm)
      if (!mem.length || this.teamDone[tm]) continue
      this.roundT[tm] += dt
      const all = mem.every((i) => this.seats[i].shotTeam), late = this.roundT[tm] > 30
      const holed = mem.find((i) => this.seats[i].b.st === 2)
      if (holed === undefined && !((all || late) && mem.every((i) => { const q = this.seats[i]; return q.b.st !== 1 && q.b.st !== 3 && (q.b.st !== 4) && (q.rest > 0.7 || !q.shotTeam) }))) continue
      this.teamS[tm]++
      if (holed !== undefined) {
        this.teamDone[tm] = true
        for (const i of mem) { const g = s.balls[i]; g.done = true; g.in = true; g.s = this.teamS[tm]; this.tell(i, msg('Cả đội vào lỗ!'), msg('{0} gậy', g.s), 'gold') }
        continue
      }
      const shooters = mem.filter((i) => this.seats[i].shotTeam && this.seats[i].b.st === 0 && this.hole.sdf(this.seats[i].b.x, this.seats[i].b.y) < -0.05)
      const best = shooters.sort((a, b) => this.hole.way(this.seats[a].b.x, this.seats[a].b.y) - this.hole.way(this.seats[b].b.x, this.seats[b].b.y))[0]
      if (best !== undefined) { this.spot[tm] = [this.seats[best].b.x, this.seats[best].b.y]; s.note = msg('Đội {0} chọn cú của {1}', tm + 1, this.name(best)); this.say('pick', ...this.spot[tm], this.seats[best].b.z, best) }
      const done = this.teamS[tm] >= this.max
      if (done) this.teamDone[tm] = true
      for (const i of mem) {
        const q = this.seats[i], g = s.balls[i]
        q.b = makeBall(this.hole, ...this.spot[tm]); q.shotTeam = false; q.rest = 0; q.shot = null; q.plan = null; q.think = 0.5 + this.r()
        g.s = done ? this.max + 1 : this.teamS[tm]; g.done = done
      }
      this.roundT[tm] = 0
    }
  }

  private physics() {
    const s = this.state, clash = this.ctx.options.clash !== 'off' && s.mode !== 'team'
    const n = R(DT / STEP)
    let t = s.t - DT
    for (let k = 0; k < n; k++, t += STEP) {
      for (let i = 0; i < this.seats.length; i++) {
        const q = this.seats[i], b = q.b, g = s.balls[i]
        if (g.done && b.st === 2) continue
        const emit: Emit = (k, x, y, z, v) => {
          if (k === 'wall') { q.bounce++ }
          if (k === 'splash') { q.water++; q.rest = 0 }
          if (k === 'bump') q.bump++
          if (k !== 'rest') this.say(k, x, y, z, i, v)
          if (k === 'splash' && !q.bot) this.ctx.vibrate(g.id, [60, 40, 60])
          if (k === 'cup') this.holed(i)
          if (k === 'rest') this.rested(i)
        }
        stepBall(this.hole, b, t, emit)
      }
      if (clash) for (let i = 0; i < this.seats.length; i++) for (let j = i + 1; j < this.seats.length; j++) {
        // Ở bệ phát bóng chưa đụng nhau, để ai cũng đánh được cú đầu cho đàng hoàng
        const a = this.seats[i].b, b = this.seats[j].b
        if (!s.balls[i].s || !s.balls[j].s || s.balls[i].done || s.balls[j].done) continue
        collide(a, b, (k, x, y, z, v) => { this.say(k, x, y, z, i, v); this.seats[i].bump++ })
      }
    }
    this.steps++
    this.seats.forEach((q) => {
      if (q.b.st === 1 && q.path.length && !(this.steps % 3) && q.path.length < 900) q.path.push(round(q.b.x), round(q.b.y), round(q.b.z))
    })
    // Nhặt hộp đồ và đèn lồng
    this.seats.forEach((q, i) => {
      const g = s.balls[i]
      if (q.b.st > 1 || g.done) return
      for (const bx of s.box) if (bx.on && !g.it && hypot(q.b.x - bx.x, q.b.y - bx.y) < 0.55) { bx.on = false; g.it = ITEMS[floor(this.r() * ITEMS.length)].id; this.say('box', bx.x, bx.y, q.b.z, i) }
      s.lan.forEach((l, k) => { if (!(l.got & (1 << i)) && hypot(q.b.x - l.x, q.b.y - l.y) < 0.55) { l.got |= 1 << i; q.lanterns |= 1 << k; this.say('lantern', l.x, l.y, q.b.z, i) } })
    })
  }

  private record(ref: Ref) {
    const c = COURSES.findIndex((x) => x.id === ref.c)
    return Number(String(this.ctx.options.rec ?? '').split(',')[c]?.split('.')[ref.i]) || 0
  }
  private keep(i: number, score: number, k: Text) {
    const q = this.seats[i]
    if (q.path.length > 30 && score > (this.replayBest?.score ?? 0)) this.replayBest = { b: i, p: [...q.path, round(q.b.x), round(q.b.y), round(q.b.z)], k, score }
  }
  private rested(i: number) {
    const q = this.seats[i], h = this.hole
    const gain = h.way(q.from[0], q.from[1]) - h.way(q.b.x, q.b.y)
    if (gain > 9 && gain < 100) this.keep(i, gain * 0.5 + q.b.bounces, msg('Cú đẹp của {0}', this.name(i)))
  }
  private holed(i: number) {
    const s = this.state, g = s.balls[i], q = this.seats[i]
    if (g.done || s.phase !== 'play') return
    g.in = true
    const dist = hypot(q.from[0] - q.b.x, q.from[1] - q.b.y)
    q.long = max(q.long, dist)
    this.keep(i, g.s <= 1 ? 100 + dist : 6 + dist, g.s <= 1 ? msg('{0} một gậy vào lỗ!', this.name(i)) : msg('{0} gạt từ xa vào lỗ', this.name(i)))
    if (s.mode === 'team') return
    g.done = true
    this.tell(i, g.s === 1 ? msg('Một gậy vào lỗ!') : msg('Vào lỗ sau {0} gậy!', g.s), g.s < s.par ? msg('Dưới chuẩn') : g.s === s.par ? msg('Đạt chuẩn') : msg('Trên chuẩn {0} gậy', g.s - s.par), g.s <= s.par ? 'gold' : 'good')
    q.finish = ++this.order
    const d = g.s - s.par
    s.note = g.s === 1 ? msg('{0} một gậy vào lỗ!', this.name(i)) : d <= -2 ? msg('{0}: đại bàng!', this.name(i)) : d === -1 ? msg('{0}: chim sẻ!', this.name(i)) : d === 0 ? msg('{0} đạt chuẩn', this.name(i)) : msg('{0} vào lỗ', this.name(i))
    if (g.s === 1) { q.aces++; this.say('ace', q.b.x, q.b.y, q.b.z, i) }
    if (!q.bot) {
      this.ctx.vibrate(g.id, [40, 60, 120])
      this.have[0]++; if (g.s === 1) this.have[1]++
      bank = [...this.have]
      this.ctx.setSave('holes', this.have[0], 'max'); this.ctx.setSave('aces', this.have[1], 'max')
      if (s.ref.c !== 'gen') this.ctx.setSave(`r_${s.ref.c}_${s.ref.i}`, g.s, 'min')
    }
    // Đua: người đầu vào lỗ thì đồng hồ bắt đầu đếm gấp
    if (s.mode === 'race' && q.finish === 1) s.left = min(s.left, 25)
  }

  private spare = 0
  private think(dt: number) {
    const s = this.state
    // Máy yếu thì cho máy chơi nghĩ chậm lại, khỏi làm khựng hình
    // Một cú thử có khi lố phần của nhịp này, phần lố trừ vào các nhịp sau
    let budget = Math.min(BRAIN, this.spare + (getGfx().lite ? BRAIN * 0.3 : BRAIN))
    this.spare = Math.min(0, budget)
    for (let i = 0; i < this.seats.length; i++) {
      const q = this.seats[i], g = s.balls[i]
      if (!this.driven(i) || !this.can(i) || q.rest < 0.3) { if (!q.shot) q.plan = null; continue }
      if ((q.think -= dt) > 0) continue
      if (g.it && this.r() < 0.012) this.use(i)
      const moving = this.hole.def.o?.some((o) => o.k !== 'bumper' && o.k !== 'post' && o.k !== 'pipe' && o.k !== 'loop')
      if (!q.shot) {
        if (!q.plan) {
          const c = this.cache.find((c) => c.level === q.level && !moving && hypot(c.x - q.b.x, c.y - q.b.y) < 0.7)
          q.fire = s.t + (moving ? 2.6 : 1.3)
          if (c) q.shot = choose(c.list, q.level, this.r)
          else q.plan = new Planner(this.hole, q.b, q.fire, q.level, { ...plain(), ghost: q.next.ghost, magnet: q.next.magnet, wide: q.next.wide }, s.mode === 'stars' ? s.lan.filter((l) => !(l.got & (1 << i))).map((l) => [l.x, l.y]) : [])
        }
        if (q.plan && budget > 0) {
          budget -= q.plan.work(budget); this.spare = Math.min(0, budget)
          if (q.plan.done) {
            // Nghĩ lâu quá, vật cản đã đi chỗ khác: xét lại theo giờ mới
            if (moving && !q.plan.retimed && s.t > q.fire - 0.8) { q.fire = s.t + 1.5; q.plan.retime(q.fire); continue }
            this.cache.push({ x: q.b.x, y: q.b.y, level: q.level, t: s.t, list: q.plan.list }); q.shot = choose(q.plan.list, q.level, this.r); q.plan = null; q.fire = max(q.fire, s.t + 0.9)
          }
        }
        continue
      }
      // Ngắm cho người xem thấy: xoay dần rồi kéo lực
      const left = q.fire - s.t
      g.a = wrapAngle(g.a + wrapAngle(q.shot.a - g.a) * min(1, dt * (left > 0.5 ? 4 : 14)))
      g.p = q.shot.p * clamp(1 - left / 0.7, 0, 1)
      if (left <= 0) this.fire(i, q.shot.a, q.shot.p)
    }
  }
  private endHole() {
    const s = this.state, k = s.no - 1
    s.phase = 'end'; this.phaseT = 0; s.turn = -1
    s.balls.forEach((g, i) => {
      const q = this.seats[i]
      if (!g.in) g.s = this.cap() + 1
      g.done = true; g.p = 0
      s.card[i][k] = g.s
      g.tot += g.s
      q.best = min(q.best, g.s - s.par)
    })
    if (s.mode === 'skins') {
      const low = min(...s.balls.map((g) => g.s)), win = s.balls.filter((g) => g.s === low)
      if (win.length === 1 && win[0].in) { win[0].pts += this.pot; s.note = msg('{0} ăn {1} xu', this.name(s.balls.indexOf(win[0])), this.pot); this.pot = 1 } else { this.pot++; s.note = msg('Huề! Lỗ sau đáng {0} xu', this.pot) }
    } else if (s.mode === 'race') {
      s.balls.forEach((g, i) => { if (g.in) g.pts += max(1, s.balls.length + 1 - this.seats[i].finish) })
      s.note = msg('Hết lỗ {0}', s.no)
    } else if (s.mode === 'stars') {
      let best = 0
      s.balls.forEach((g, i) => {
        const q = this.seats[i], all = q.lanterns === (1 << s.lan.length) - 1 && s.lan.length > 0
        const n = g.in ? 1 + (all ? 1 : 0) + (g.s < s.par ? 1 : 0) : 0
        g.pts += n; q.stars += n
        if (!q.bot) best = max(best, n)
      })
      if (s.balls.some((g, i) => !this.seats[i].bot) && s.ref.c !== 'gen') this.ctx.setSave(`s_${s.ref.c}_${s.ref.i}`, best, 'max')
      if (best) { this.have[2] += best; bank = [...this.have]; this.ctx.setSave('stars', this.have[2], 'max') }
      s.note = msg('Được {0} sao', best)
    } else s.note = msg('Hết lỗ {0}', s.no)
    this.ev.push('end')
  }
  private advance() {
    const s = this.state
    if (s.no < s.n) return this.load(s.no)
    s.phase = 'over'; this.phaseT = 0; s.replay = null
    const out: Text[] = [], top = (key: (q: Seat) => number, m: string, least = 1, low = false) => {
      const v = this.seats.map(key), best = low ? min(...v) : max(...v)
      if (low ? best > least : best < least) return
      out.push(msg(m, this.name(v.indexOf(best)), round(best, 10)))
    }
    top((q) => q.aces, 'Thiện xạ: {0} ({1} cú một gậy)')
    top((q) => q.long, 'Gạt xa nhất: {0} ({1} mét)', 4)
    top((q) => q.bounce, 'Vua dội thành: {0} ({1} lần)', 4)
    top((q) => q.water, 'Thợ lặn: {0} ({1} lần xuống nước)', 2)
    top((q) => q.bump, 'Chuyên gia húc: {0} ({1} cú)', 4)
    s.awards = out
    this.ev.push('over')
  }

  /** Bảng xếp hạng cuối trận. */
  standings() {
    const s = this.state, high = s.mode === 'skins' || s.mode === 'race' || s.mode === 'stars'
    const team = (t: number) => s.balls.find((g) => g.team === t)?.tot ?? 999
    const score = (g: GBall) => (high ? -g.pts : s.mode === 'team' ? team(g.team) : g.tot)
    return s.balls.map((g, i) => ({ g, i, v: score(g) })).sort((a, b) => a.v - b.v || a.g.tot - b.g.tot)
  }
  private finish() {
    this.over = true
    const s = this.state, list = this.standings(), par = s.pars.reduce((a, b) => a + b, 0)
    const rows: ResultRow[] = list.map(({ g, v }) => {
      const p = this.ctx.players.find((p) => p.id === g.id)!
      const rank = 1 + list.filter((o) => o.v < v).length, d = g.tot - par
      const detail = s.mode === 'skins' ? msg('{0} xu, {1} gậy', g.pts, g.tot) : s.mode === 'race' ? msg('{0} điểm', g.pts) : s.mode === 'stars' ? msg('{0} sao, {1} gậy', g.pts, g.tot) : msg('{0} gậy ({1})', s.mode === 'team' ? list.find((o) => o.g.team === g.team)!.g.tot : g.tot, d > 0 ? '+' + d : String(d))
      return { id: g.id, name: p.name, color: p.color, rank, detail }
    })
    const win = list[0]
    let title: Text = s.mode === 'team' ? msg('Đội {0} thắng!', win.g.team + 1) : msg('{0} vô địch!', this.name(win.i))
    const course = this.ctx.options.course ?? 'river'
    const humans = s.balls.filter((_, i) => !this.seats[i].bot)
    if (humans.length && s.ref.c === 'gen' && course === 'day') this.ctx.setSave('day' + this.day, min(...humans.map((g) => g.tot)), 'min')
    let next: Record<string, string> | undefined
    if (s.mode === 'tour' && humans.length) {
      const best = min(...humans.map((g) => g.tot)) - par
      const medal = best <= -6 ? 3 : best <= 0 ? 2 : best <= 8 ? 1 : 0
      if (medal && COURSES.some((c) => c.id === course)) this.ctx.setSave('m_' + course, medal, 'max')
      title = medal === 3 ? msg('Huy chương vàng!') : medal === 2 ? msg('Huy chương bạc!') : medal === 1 ? msg('Huy chương đồng!') : msg('Chưa có huy chương, thử lại nhé')
      const k = COURSES.findIndex((c) => c.id === course)
      if (medal && k >= 0 && k + 1 < COURSES.length) next = { course: COURSES[k + 1].id }
    }
    this.ctx.end({ title, rows, ...(next && { next, nextText: msg('Sân tiếp theo') }) })
  }

  private sync() {
    const s = this.state
    this.seats.forEach((q, i) => {
      const g = s.balls[i], b = q.b, n = q.next
      g.x = R(b.x * 100) / 100; g.y = R(b.y * 100) / 100; g.z = R(b.z * 100) / 100
      g.st = b.st
      g.fx = (n.magnet || b.mod.magnet ? FX.magnet : 0) | (n.rocket ? FX.rocket : 0) | (n.ghost || b.mod.ghost ? FX.ghost : 0) | (n.sticky || b.mod.sticky ? FX.sticky : 0) | (n.wide || b.mod.wide ? FX.wide : 0) | (q.big > 0 ? FX.big : 0) | (q.frozen > 0 ? FX.frozen : 0) | (n.shield ? FX.shield : 0) | (n.slip || b.mod.ice ? FX.slip : 0) | (q.dizzy > 0 ? FX.dizzy : 0) | (n.jump ? FX.jump : 0)
    })
  }

  snapshot(): GolfState {
    const s = this.state
    return { ...s, ev: s.ev.slice(-20) }
  }
  hud(id: string) {
    const s = this.state, i = this.idx(id)
    if (i < 0) return null
    const g = s.balls[i]
    return {
      i, mode: s.mode, ref: s.ref, no: s.no, n: s.n, par: s.par, name: s.name, phase: s.phase, t: R(s.t * 5) / 5, left: Math.ceil(s.left), max: this.cap(),
      can: this.can(i), turn: s.turn < 0 ? '' : this.name(s.turn), s: g.s, st: g.st, done: g.done, in: g.in, it: g.it, fx: g.fx, team: g.team, tot: g.tot, pts: g.pts, shot: this.seats[i].n,
      balls: s.balls.map((b) => [R(b.x * 10) / 10, R(b.y * 10) / 10, R(b.z * 10) / 10, b.st === 2 ? 1 : 0]),
      box: s.box.filter((b) => b.on).map((b) => [b.x, b.y]), lan: s.lan.filter((l) => !(l.got & (1 << i))).map((l) => [l.x, l.y]),
      note: s.note, news: this.seats[i].news, deco: g.deco, have: this.have,
    }
  }
}