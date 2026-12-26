import { clamp, EventLog, msg, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { ball, H, L, R, Table, W, type Ball, type Hit } from './physics'
import { PUZZLES, slack, starsOf, type Puzzle } from './puzzles'

export type Mode = '8' | '9' | 'carom' | 'quiz'
export interface Seat { id: string; team: number; score: number; pots: number; fouls: number }
export interface PoolGame {
  mode: Mode
  phase: 'aim' | 'run' | 'rest' | 'over'
  balls: { n: number; x: number; z: number; on: boolean }[]
  seats: Seat[]
  turn: number
  /** Mỗi đội đang giữ nhóm nào: 0 chưa chia, 1 bi trơn, 2 bi khoang. */
  group: [number, number]
  frames: number[]
  need: number
  ang: number
  pow: number
  sx: number
  sy: number
  hand: boolean
  open: boolean
  top: boolean
  time: number
  t: number
  note: Text
  cue: number
  /** Thế bi: số thứ tự, số cú đã đánh và được phép. */
  quiz: { n: number; used: number; max: number; stars: number } | null
  ev: GameEvent[]
}
interface Pad { ang: number; a0: number | null; pow: number; shot: number; sx: number; sy: number; px: number; pz: number; p0: [number, number] | null; bot: boolean; auto: boolean; top: boolean }
export const FOOT = -L / 4, HEAD = L / 4
export const VMAX = 6.6
/** Lực kéo gậy sang tốc độ: đoạn đầu mềm để đánh nhẹ chính xác. */
export const speed = (p: number) => 0.25 + VMAX * p ** 1.7
export const groupOf = (n: number) => (n === 0 || n === 8 ? 0 : n < 8 ? 1 : 2)

export class PoolSim implements GameHost<PoolGame> {
  state: PoolGame
  private tb!: Table
  private ev = new EventLog()
  private r: Rng
  private pads = new Map<string, Pad>()
  private hits: Hit[] = []
  private acc = 0
  private seen = 0
  private breaking = false
  private breaker = 0
  private shotT = 0
  private onHead = false
  private brain: { list: [number, number, number, number][]; i: number; best: [number, number, number, number]; sc: number; wait: number } | null = null
  private limit: number
  private lastBy = [-1, -1]
  private pz: Puzzle | null = null

  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    const mode = (ctx.options.mode ?? '8') as Mode
    this.limit = Number(ctx.options.time) || 60
    const need = mode === 'carom' ? Number(ctx.options.points) || 10 : Number(ctx.options.race) || 1
    // Bi 9 mỗi người một phe; các thể loại khác chia hai đội xen kẽ.
    const solo = mode === '9', qn = clamp(Math.floor(Number(ctx.options.stage)) || 1, 1, PUZZLES.length)
    if (mode === 'quiz') this.pz = PUZZLES[qn - 1]
    // Thế bi là cả đội cùng giải; có người thật thì máy đứng xem.
    const seated = mode === 'quiz' && ctx.players.some((p) => !p.bot) ? ctx.players.filter((p) => !p.bot) : ctx.players
    this.state = { mode, phase: 'aim', balls: [], seats: seated.map((p, i) => ({ id: p.id, team: this.pz ? 0 : solo ? i : i % 2, score: 0, pots: 0, fouls: 0 })), turn: 0, group: [0, 0], frames: Array(this.pz ? 1 : solo ? ctx.players.length : 2).fill(0), need: this.pz ? 1 : need, ang: 0, pow: 0, sx: 0, sy: 0, hand: true, open: true, top: false, time: this.limit, t: 0, note: '', cue: 0, quiz: this.pz && { n: qn, used: 0, max: this.pz.par + slack(this.pz), stars: 3 }, ev: this.ev.list }
    for (const p of ctx.players) this.pads.set(p.id, { ang: 0, a0: null, pow: 0, shot: 0, sx: 0, sy: 0, px: 0, pz: 0, p0: null, bot: p.bot, auto: false, top: false })
    this.rack(0)
  }
  private get me() { return this.state.seats[this.state.turn] }
  private get cueBall() { return this.tb.balls.find((b) => b.n === this.state.cue)! }

  private rack(first: number) {
    const s = this.state, bs: Ball[] = []
    this.breaker = first
    s.turn = first
    s.group = [0, 0]
    s.open = true
    s.cue = 0
    this.lastBy = [-1, -1]
    if (s.mode === 'carom') {
      bs.push(ball(0, HEAD, 0), ball(1, HEAD, 0.18), ball(2, FOOT, 0))
      s.hand = false
    } else if (this.pz) {
      bs.push(ball(0, ...this.pz.cue), ...this.pz.balls.map(([n, x, z]) => ball(n, x, z)))
      s.hand = false
    } else {
      bs.push(ball(0, HEAD, 0))
      const jig = () => (this.r() - 0.5) * 0.0004
      const spots: [number, number][] = []
      const rows = s.mode === '8' ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 1]
      rows.forEach((n, i) => { for (let j = 0; j < n; j++) spots.push([FOOT - i * R * 1.7325, (j - (n - 1) / 2) * R * 2.004]) })
      let order: number[]
      if (s.mode === '8') {
        const a = shuffle(this.r, [2, 3, 4, 5, 6, 7]), b = shuffle(this.r, [9, 10, 11, 12, 13, 14, 15])
        order = Array(15).fill(0)
        order[0] = 1; order[4] = 8; order[10] = a.pop()!; order[14] = b.pop()!
        const rest = shuffle(this.r, [...a, ...b])
        order = order.map((n) => n || rest.pop()!)
      } else {
        const rest = shuffle(this.r, [2, 3, 4, 5, 6, 7, 8])
        order = spots.map((_, i) => (i === 0 ? 1 : i === 4 ? 9 : rest.pop()!))
      }
      spots.forEach(([x, z], i) => bs.push(ball(order[i], x + jig(), z + jig())))
      s.hand = true
    }
    this.onHead = this.breaking = s.mode === '8' || s.mode === '9'
    this.tb = new Table(bs, s.mode !== 'carom')
    this.sync()
    this.begin(this.pz ? msg(this.pz.name) : msg(s.mode === 'carom' ? 'Khai cuộc' : 'Phá bi'))
    this.ev.push('rack')
  }
  private sync() { this.state.balls = this.tb.balls.map((b) => ({ n: b.n, x: b.x, z: b.z, on: b.on })) }
  private begin(note: Text) {
    const s = this.state
    s.phase = 'aim'; s.time = this.limit; s.t = 0; s.pow = 0; s.sx = s.sy = 0; s.note = note
    if (s.mode === 'carom') s.cue = this.me.team
    const p = this.pads.get(this.me.id)!
    p.a0 = null; p.p0 = null; p.pow = 0; p.sx = p.sy = 0
    s.top = p.top
    // Ngắm sẵn về bi hợp lệ gần nhất để người chơi chỉ cần chỉnh nhẹ.
    const c = this.cueBall
    const t = this.legal().map((b) => ({ b, d: Math.hypot(b.x - c.x, b.z - c.z) })).sort((a, b) => a.d - b.d)[0]?.b
    s.ang = t ? Math.atan2(t.x - c.x, t.z - c.z) : -Math.PI / 2
    this.brain = null
    if (!p.bot) { this.ctx.vibrate(this.me.id, [40, 60, 40]); this.ctx.sound(this.me.id, 'item') }
  }
  /** Các bi được phép chạm trước. */
  private legal(): Ball[] {
    const s = this.state, on = this.tb.balls.filter((b) => b.on && b.n !== s.cue)
    if (s.mode === 'carom') return on
    if (this.pz) { const t = on.filter((b) => b.n < 8); return this.pz.order ? t.sort((a, b) => a.n - b.n).slice(0, 1) : t }
    if (s.mode === '9') { const n = Math.min(...on.map((b) => b.n)); return on.filter((b) => b.n === n) }
    const g = s.group[this.me.team]
    if (!g) return on.filter((b) => b.n !== 8)
    const mine = on.filter((b) => groupOf(b.n) === g)
    return mine.length ? mine : on.filter((b) => b.n === 8)
  }

  input(id: string, d: any) {
    const p = this.pads.get(id), s = this.state
    if (!p || p.bot || !d) return
    const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0)
    const shot = num(d.n), fresh = shot > p.shot
    p.shot = Math.max(p.shot, shot)
    p.top = !!d.top
    const a = num(d.a)
    if (s.phase !== 'aim' || this.me.id !== id || p.auto) { p.ang = a; p.a0 = null; p.p0 = null; p.pow = 0; return }
    if (p.a0 !== null && Math.abs(a - p.ang) < 7) s.ang = wrapAngle(s.ang + a - p.ang)
    p.a0 = a; p.ang = a
    s.sx = clamp(num(d.sx), -1, 1); s.sy = clamp(num(d.sy), -1, 1)
    const l = Math.hypot(s.sx, s.sy)
    if (l > 1) { s.sx /= l; s.sy /= l }
    s.pow = clamp(num(d.pw), 0, 1)
    s.top = p.top
    const px = num(d.px), pz = num(d.pz)
    if (s.hand && p.p0 && Math.hypot(px - p.p0[0], pz - p.p0[1]) < 2) {
      // Kéo theo hướng nhìn: lên là ra xa người đánh.
      const dx = px - p.p0[0], dz = pz - p.p0[1], sn = s.top ? 0 : Math.sin(s.ang), cs = s.top ? 1 : Math.cos(s.ang)
      this.place(this.cueBall.x + (s.top ? dx : -cs * dx - sn * dz), this.cueBall.z + (s.top ? dz : sn * dx - cs * dz))
    }
    p.p0 = [px, pz]
    if (fresh) this.shoot(clamp(num(d.sp), 0.02, 1), s.sx, s.sy)
  }
  private place(x: number, z: number) {
    const c = this.cueBall
    x = clamp(x, this.onHead ? HEAD : -L / 2 + R, L / 2 - R); z = clamp(z, -W / 2 + R, W / 2 - R)
    if (this.tb.balls.some((b) => b !== c && b.on && Math.hypot(b.x - x, b.z - z) < 2 * R + 0.001)) return
    c.x = x; c.z = z
    this.sync()
  }
  setOnline(id: string, on: boolean) { const p = this.pads.get(id); if (p) { p.auto = !on; p.a0 = null; this.brain = null } }
  hud(id: string) {
    const s = this.state, me = s.seats.find((x) => x.id === id)
    if (!me) return null
    const mine = this.me.id === id
    return { mine, phase: s.phase, mode: s.mode, hand: mine && s.hand, group: s.group[me.team] ?? 0, left: this.left(me.team), frames: s.frames, team: me.team, turn: this.me.id, time: Math.ceil(s.time), need: s.need, note: s.note, quiz: s.quiz, score: s.seats.map((x) => x.score) }
  }
  private left(team: number) {
    const s = this.state
    const on = this.tb.balls.filter((b) => b.on && b.n)
    if (s.mode === '9') return on.map((b) => b.n).sort((a, b) => a - b).slice(0, 1)
    if (s.mode === 'carom') return []
    if (this.pz) return on.map((b) => b.n).filter((n) => n < 8)
    const g = s.group[team]
    if (!g) return []
    const m = on.filter((b) => groupOf(b.n) === g).map((b) => b.n)
    return m.length ? m : [8]
  }
  snapshot(): PoolGame {
    const s = this.state
    return { ...s, balls: s.balls.map((b) => ({ ...b, x: round(b.x, 1e4), z: round(b.z, 1e4) })), ang: round(s.ang, 1e4), pow: round(s.pow), time: round(s.time, 10), t: round(s.t), ev: this.ev.list.slice(-20) }
  }

  step(dt: number) {
    const s = this.state
    s.t += dt
    if (s.phase === 'aim') {
      const p = this.pads.get(this.me.id)!
      if (p.bot || p.auto) return this.think(p.bot ? this.ctx.options.level : 'mid')
      if ((s.time -= dt) <= 0) { if (this.pz) return this.next(); this.me.fouls++; this.foul(msg('Hết giờ')) }
      return
    }
    if (s.phase === 'run') {
      this.acc += dt
      this.shotT += dt
      while (this.acc >= H) { this.acc -= H; this.tb.step(this.hits) }
      for (let i = this.seen; i < this.hits.length; i++) {
        const h = this.hits[i]
        if (h.k === 'pot' || h.v > 0.05) this.ev.push(h.k, { x: round(h.x, 1e3), z: round(h.z, 1e3), a: h.a, b: round(h.v) })
      }
      this.seen = this.hits.length
      this.sync()
      if (!this.tb.moving() || this.shotT > 25) { for (const b of this.tb.balls) b.vx = b.vz = b.wx = b.wy = b.wz = 0; this.judge() }
      return
    }
    if (s.phase === 'rest' && s.t > 2.2) this.after?.()
    if (s.phase === 'over' && s.t > 4 && !this.ended) { this.ended = true; this.finish() }
  }
  private ended = false

  private after: (() => void) | null = null

  private shoot(p: number, sx: number, sy: number) {
    const s = this.state
    s.pow = p; s.sx = sx; s.sy = sy
    this.hits = []; this.seen = 0; this.acc = 0; this.shotT = 0
    this.tb.strike(this.cueBall, s.ang, speed(p), sx, sy)
    s.phase = 'run'; s.t = 0; s.hand = false; this.onHead = false
    this.ev.push('strike', { x: this.cueBall.x, z: this.cueBall.z, a: this.me.id, b: round(p) })
    if (!this.pads.get(this.me.id)!.bot) this.ctx.vibrate(this.me.id, Math.round(20 + p * 60))
  }

  /** Bi dừng hẳn thì xét luật. */
  private judge() {
    const s = this.state, me = this.me, hs = this.hits
    const cue = s.cue
    if (s.mode === 'carom') {
      const seen = new Set<number>()
      let rails = 0, railsAtSecond = 0
      for (const h of hs) { if (h.k === 'rail' && h.a === cue) rails++; if (h.k === 'ball' && (h.a === cue || h.b === cue)) { const o = h.a === cue ? h.b : h.a; if (!seen.has(o)) { seen.add(o); if (seen.size === 2) railsAtSecond = rails } } }
      const three = this.ctx.options.rule === '3'
      const ok = seen.size === 2 && (!three || railsAtSecond >= 3)
      if (ok) {
        me.score++; me.pots++; s.frames[me.team]++
        this.ev.push('point', { a: me.id })
        if (s.frames[me.team] >= s.need) return this.over(me.team, msg('{0} đủ {1} điểm!', this.name(me.id), s.need))
        return this.rest(msg('Ăn điểm! {0} đánh tiếp', this.name(me.id)), () => this.begin(''))
      }
      return this.rest(msg(seen.size === 2 ? 'Chưa đủ ba băng' : 'Trượt'), () => this.next())
    }
    if (this.pz) return this.judgeQuiz(this.pz)
    const pots = hs.filter((h) => h.k === 'pot').map((h) => h.a)
    const first = hs.find((h) => h.k === 'ball' && (h.a === cue || h.b === cue))
    const f = first ? (first.a === cue ? first.b : first.a) : 0
    const fi = first ? hs.indexOf(first) : 0
    const rail = pots.length > 0 || hs.slice(fi).some((h) => h.k === 'rail')
    const scratch = pots.includes(cue)
    const wasOn = (n: number) => this.tb.balls.find((b) => b.n === n)!.on || pots.includes(n)
    const brk = this.breaking
    this.breaking = false
    const g = s.group[me.team]
    let bad: Text | null = null
    if (scratch) bad = msg('Bi cái rơi lỗ')
    else if (!f) bad = msg('Không chạm bi nào')
    else if (s.mode === '9') { let low = 1; while (low < 9 && !wasOn(low)) low++; if (f !== low) bad = msg('Phải chạm bi {0} trước', low) }
    else if (!brk && g) { const mine = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].filter((n) => groupOf(n) === g && wasOn(n)); if (mine.length ? groupOf(f) !== g : f !== 8) bad = msg('Chạm nhầm bi đối phương') }
    else if (!brk && f === 8) bad = msg('Chạm bi 8 quá sớm')
    if (!bad && !rail) bad = msg('Không có bi nào chạm băng')
    const good = pots.filter((n) => n !== cue)
    me.pots += bad ? 0 : good.length
    if (bad) me.fouls++

    if (s.mode === '9') {
      if (pots.includes(9)) { if (!bad) { s.frames[me.team]++; me.score++; return this.frameWon(me.team, msg('{0} ăn bi 9!', this.name(me.id))) } this.respot(9) }
      if (bad) return this.foul(bad)
      return good.length ? this.rest(msg('{0} đánh tiếp', this.name(me.id)), () => this.begin('')) : this.rest('', () => this.next())
    }
    if (pots.includes(8)) {
      if (brk) this.respot(8)
      else {
        const cleared = !!g && ![1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].some((n) => groupOf(n) === g && wasOn(n))
        const win = cleared && !bad
        const t = win ? me.team : 1 - me.team
        if (win) me.score++
        s.frames[t]++
        return this.frameWon(t, win ? msg('{0} ăn bi 8!', this.name(me.id)) : msg('{0} làm rơi bi 8, thua ván', this.name(me.id)))
      }
    }
    if (bad) return this.foul(bad)
    let mineIn = good.filter((n) => n !== 8 && (!g || groupOf(n) === g)).length
    if (!g && !brk && mineIn) {
      const k = groupOf(good.find((n) => n !== 8)!)
      s.group = me.team === 0 ? [k, 3 - k] as [number, number] : [3 - k, k] as [number, number]
      s.open = false
      mineIn = good.filter((n) => groupOf(n) === k).length
      return this.rest(msg(k === 1 ? '{0} nhận bi trơn' : '{0} nhận bi khoang', this.name(me.id)), () => this.begin(''))
    }
    return mineIn ? this.rest(msg('{0} đánh tiếp', this.name(me.id)), () => this.begin('')) : this.rest('', () => this.next())
  }
  private judgeQuiz(z: Puzzle) {
    const s = this.state, q = s.quiz!, me = this.me, hs = this.hits, c = this.cueBall
    const home = (n: number) => { const b = this.tb.balls.find((o) => o.n === n)!, p = z.balls.find((o) => o[0] === n)!; b.on = true; this.free(b, p[1], p[2]) }
    let note: Text = '', bad = false
    q.used++
    if (!c.on) { bad = true; note = msg('Bi cái rơi lỗ, mất thêm một cú'); c.on = true; this.free(c, ...z.cue) }
    hs.forEach((h, i) => {
      if (h.k !== 'pot' || !h.a) return
      if (h.a >= 8) { bad = true; note = msg('Bi cản rơi lỗ, mất thêm một cú'); return home(h.a) }
      const low = Math.min(...this.tb.balls.filter((b) => b.on && b.n && b.n < 8).map((b) => b.n))
      if (z.order && low < h.a) { note = msg('Phải ăn bi {0} trước', low); return home(h.a) }
      if (z.bank && !hs.slice(0, i).some((o) => o.k === 'rail' && (o.a === h.a || o.a === 0))) { note = msg('Phải chạm băng trước khi vào lỗ'); return home(h.a) }
      me.pots++
      if (!note) note = msg('Ăn bi {0}!', h.a)
    })
    if (bad) { q.used++; me.fouls++; this.ev.push('foul', { a: me.id }) }
    let left = this.tb.balls.some((b) => b.on && b.n && b.n < 8)
    if (!left && z.ring && Math.hypot(c.x - z.ring[0], c.z - z.ring[1]) > z.ring[2]) {
      const last = hs.filter((h) => h.k === 'pot' && h.a && h.a < 8).pop()!
      home(last.a); left = true; note = msg('Bi cái phải dừng trong vòng sáng')
    }
    this.sync()
    q.stars = q.used > q.max ? 0 : starsOf(z, q.used)
    if (!left && q.used <= q.max) {
      s.frames[0] = 1
      this.ctx.setSave('q' + q.n, q.stars, 'max')
      return this.over(0, msg('Dọn sạch bàn trong {0} cú!', q.used))
    }
    if (q.used >= q.max) { q.stars = 0; return this.over(-1, msg('Hết cú rồi, thử lại nhé')) }
    this.rest(note || msg('Còn {0} cú', q.max - q.used), () => this.next())
  }
  private name(id: string) { return this.ctx.players.find((p) => p.id === id)!.name }
  private rest(note: Text, f: () => void) { const s = this.state; s.phase = 'rest'; s.t = note ? 0 : 1.5; s.note = note; this.after = f }
  private foul(why: Text) {
    this.ev.push('foul', { a: this.me.id })
    this.rest(msg('Phạm luật: {0}', why), () => {
      const s = this.state
      this.next()
      if (s.mode === 'carom') return
      s.hand = true
      const c = this.cueBall
      if (!c.on) { c.on = true; this.free(c, HEAD, 0) }
      this.sync()
      this.begin(msg('Đặt bi cái ở đâu cũng được'))
    })
  }
  private respot(n: number) { const b = this.tb.balls.find((q) => q.n === n)!; b.on = true; this.free(b, FOOT, 0); this.sync() }
  /** Chỗ trống gần điểm muốn đặt nhất. */
  private free(b: Ball, x: number, z: number) {
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4, d = Math.sqrt(i) * R * 0.6, X = clamp(x + Math.cos(a) * d, -L / 2 + 2 * R, L / 2 - 2 * R), Z = clamp(z + Math.sin(a) * d, -W / 2 + 2 * R, W / 2 - 2 * R)
      if (!this.tb.balls.some((q) => q !== b && q.on && Math.hypot(q.x - X, q.z - Z) < 2 * R + 0.002)) { b.x = X; b.z = Z; return }
    }
  }
  private next() {
    const s = this.state, n = s.seats.length, me = this.me
    if (s.mode === '9' || this.pz) s.turn = (s.turn + 1) % n
    else {
      // Sang đội kia, tới người kế tiếp trong đội đó.
      this.lastBy[me.team] = s.turn
      const team = 1 - me.team
      let i = this.lastBy[team] < 0 ? team - 2 : this.lastBy[team]
      do i = (i + 2) % (n + 2); while (i >= n || s.seats[(i + n) % n].team !== team)
      s.turn = i
    }
    this.begin(msg('Lượt của {0}', this.name(this.me.id)))
  }
  private frameWon(team: number, note: Text) {
    const s = this.state
    if (s.frames[team] >= s.need) return this.over(team, note)
    this.ev.push('frame', { a: team })
    this.rest(note, () => { const f = (this.breaker + 1) % s.seats.length; this.rack(f) })
    this.state.t = -1.5
  }
  private winner = 0
  private over(team: number, note: Text) { const s = this.state; s.phase = 'over'; s.t = 0; s.note = note; this.winner = team; this.ev.push(team < 0 ? 'foul' : 'win', { a: team }) }
  private finish() {
    const s = this.state
    if (this.pz) {
      const q = s.quiz!, ok = q.stars > 0, more = ok ? q.n < PUZZLES.length : true
      return this.ctx.end({
        title: ok ? msg('{0}: {1}', msg(this.pz.name), '★'.repeat(q.stars) + '☆'.repeat(3 - q.stars)) : msg('Hết cú, bàn vẫn còn bi'),
        rows: [...s.seats].sort((a, b) => b.pots - a.pots).map((x) => { const p = this.ctx.players.find((o) => o.id === x.id)!; return { id: x.id, name: p.name, color: p.color, rank: 1, detail: msg('{0} bi, {1} lỗi', x.pots, x.fouls) } }),
        ...(more && { next: { stage: String(ok ? q.n + 1 : q.n) }, nextText: ok ? 'Thế tiếp theo' : 'Thử lại' }),
      })
    }
    const key = (x: Seat) => s.frames[x.team] * 1000 + (x.team === this.winner ? 1e6 : 0) + x.pots - x.fouls * 0.1
    const rows = [...s.seats].sort((a, b) => key(b) - key(a))
    const lead = s.seats.filter((x) => x.team === this.winner)
    this.ctx.end({
      title: lead.length > 1 ? msg('Đội {0} thắng!', lead.map((x) => this.name(x.id)).join(' + ')) : msg('{0} thắng!', this.name(lead[0].id)),
      rows: rows.map((x) => { const p = this.ctx.players.find((q) => q.id === x.id)!; return { id: x.id, name: p.name, color: p.color, rank: s.mode === '9' ? 1 + rows.filter((o) => key(o) > key(x)).length : x.team === this.winner ? 1 : 2, detail: s.mode === 'carom' ? msg('{0} điểm', x.score) : msg('{0} bi, {1} lỗi', x.pots, x.fouls) } }),
    })
  }

  /** Máy thử hàng chục cú đánh trên bản sao của bàn rồi chọn cú tốt nhất, thêm sai số theo độ khó. */
  private think(level = 'mid') {
    const s = this.state, c = this.cueBall
    if (!this.brain) {
      if (s.hand && !this.onHead) this.pickSpot()
      const list: [number, number, number, number][] = []
      const tries = { easy: 10, mid: 26, hard: 60 }[level] ?? 26
      if (this.breaking) { const f = this.legal()[0] ?? this.tb.balls[1]; list.push([Math.atan2(f.x - c.x, f.z - c.z) + (this.r() - 0.5) * 0.01, 0.97, 0, 0.1]) }
      else if (s.mode === 'carom') for (let i = 0; i < tries * 5; i++) { const o = this.legal()[i % 2]; const d = Math.hypot(o.x - c.x, o.z - c.z); list.push([Math.atan2(o.x - c.x, o.z - c.z) + (this.r() * 2 - 1) * Math.asin(Math.min(0.98, (2 * R) / d)), 0.35 + this.r() * 0.45, (this.r() - 0.5) * 1.2, (this.r() - 0.5) * 1.3]) }
      else {
        const shots: { a: number; cut: number; d: number }[] = []
        for (const b of this.legal()) for (const [px, pz] of POCK) {
          const ex = px - b.x, ez = pz - b.z, d = Math.hypot(ex, ez), gx = b.x - (ex / d) * 2 * R, gz = b.z - (ez / d) * 2 * R
          const a = Math.atan2(gx - c.x, gz - c.z), cut = Math.abs(wrapAngle(Math.atan2(ex, ez) - a))
          if (cut < 1.35) shots.push({ a, cut, d: d + Math.hypot(gx - c.x, gz - c.z) })
        }
        shots.sort((a, b) => a.cut + a.d * 0.35 - b.cut - b.d * 0.35)
        for (const q of shots.slice(0, Math.ceil(tries / 3))) for (const sy of [0, -0.6, 0.6]) list.push([q.a, clamp(0.26 + q.d * 0.11 + q.cut * 0.12 + this.r() * 0.08, 0.2, 0.85), 0, sy])
        for (const b of this.legal()) list.push([Math.atan2(b.x - c.x, b.z - c.z), 0.42, 0, 0])
        for (let i = 0; i < 6; i++) list.push([this.r() * 6.28, 0.5, 0, 0])
        if (this.pz?.bank) for (let i = 0; i < tries * 8; i++) list.push([this.r() * 6.28, 0.35 + this.r() * 0.4, (this.r() - 0.5) * 0.8, 0])
        if (this.pz?.ring && this.legal().length === 1) for (const q of shots.slice(0, 3)) for (let i = 0; i < tries; i++) list.push([q.a + (this.r() - 0.5) * 0.02, 0.18 + this.r() * 0.6, (this.r() - 0.5) * 1.2, this.r() * 2 - 1])
      }
      this.brain = { list, i: 0, best: list[0], sc: -Infinity, wait: 0 }
    }
    const b = this.brain
    // Mỗi bước chỉ thử vài cú để không làm giật hình.
    for (let k = 0; k < 2 && b.i < b.list.length; k++) { const q = b.list[b.i++], v = this.rate(q); if (v > b.sc) { b.sc = v; b.best = q } }
    b.wait += 1 / 60
    const goal = b.best
    s.ang = wrapAngle(s.ang + clamp(wrapAngle(goal[0] - s.ang), -0.05, 0.05))
    if (b.i < b.list.length || b.wait < 1.4) return
    s.sx = goal[2]; s.sy = goal[3]
    s.pow = clamp((b.wait - 1.4) / 0.7, 0, 1) * goal[1]
    if (b.wait < 2.3) return
    const err = { easy: 0.022, mid: 0.0085, hard: 0.0022 }[level] ?? 0.0085
    s.ang = goal[0] + (this.r() + this.r() - 1) * err
    this.brain = null
    this.shoot(clamp(goal[1] * (1 + (this.r() - 0.5) * err * 5), 0.05, 1), goal[2], goal[3])
  }
  private rate([ang, pow, sx, sy]: [number, number, number, number]) {
    const s = this.state, t = this.tb.clone(), c = t.balls.find((b) => b.n === s.cue)!
    const hs: Hit[] = []
    t.strike(c, ang, speed(pow), sx, sy)
    for (let i = 0; i < 9 / H && t.moving(); i++) { t.step(hs); if (s.mode === 'carom' && i > 5 / H) break }
    const cueHits = hs.filter((h) => h.k === 'ball' && (h.a === s.cue || h.b === s.cue)).map((h) => (h.a === s.cue ? h.b : h.a))
    if (s.mode === 'carom') {
      const i2 = hs.findIndex((h, i) => h.k === 'ball' && new Set(hs.slice(0, i + 1).filter((q) => q.k === 'ball' && (q.a === s.cue || q.b === s.cue)).map((q) => (q.a === s.cue ? q.b : q.a))).size === 2)
      const rails = i2 < 0 ? 0 : hs.slice(0, i2).filter((h) => h.k === 'rail' && h.a === s.cue).length
      const three = this.ctx.options.rule === '3'
      const [a, b] = t.balls.filter((q) => q.n !== s.cue)
      return (i2 >= 0 ? (three ? (rails >= 3 ? 100 : rails * 8) : 100) : cueHits.length ? 5 : 0) - Math.hypot(a.x - b.x, a.z - b.z) - Math.min(Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) - pow
    }
    const legal = this.legal().map((b) => b.n), pots = hs.filter((h) => h.k === 'pot').map((h) => h.a)
    let v = 0
    if (pots.includes(s.cue)) v -= 70
    if (!cueHits.length) v -= 60; else if (!legal.includes(cueHits[0])) v -= 50
    if (this.pz) {
      const z = this.pz, last = !t.balls.some((b) => b.on && b.n && b.n < 8)
      hs.forEach((h, i) => { if (h.k === 'pot' && h.a) v += h.a >= 8 ? -120 : z.bank && !hs.slice(0, i).some((o) => o.k === 'rail' && (o.a === h.a || !o.a)) ? 5 : z.order && h.a !== legal[0] ? 5 : 90 })
      if (last && z.ring) v -= Math.max(0, Math.hypot(c.x - z.ring[0], c.z - z.ring[1]) - z.ring[2] * 0.7) * 150
      const next = t.balls.filter((b) => b.on && b.n && b.n < 8 && (!z.order || b.n > legal[0]))
      if (next.length) v -= Math.min(...next.map((b) => Math.hypot(b.x - c.x, b.z - c.z))) * 4
      return v - pow * 2
    }
    const g = s.group[this.me.team]
    for (const n of pots) {
      if (n === s.cue) continue
      if (s.mode === '9') v += n === 9 ? 120 : 40
      else if (n === 8) v += legal.length === 1 && legal[0] === 8 && !pots.includes(s.cue) && cueHits[0] === 8 ? 300 : -300
      else v += !g || groupOf(n) === g ? 40 : -12
    }
    // Để bi cái gần bi kế tiếp, tránh sát băng.
    const rest = t.balls.filter((b) => b.on && legal.includes(b.n))
    if (rest.length) v -= Math.min(...rest.map((b) => Math.hypot(b.x - c.x, b.z - c.z))) * 4
    if (Math.abs(c.x) > L / 2 - 0.08 || Math.abs(c.z) > W / 2 - 0.08) v -= 3
    return v - pow * 2
  }
  private pickSpot() {
    const t = this.legal()[0]
    if (!t) return
    let best = -Infinity, at: [number, number] | null = null
    for (const b of this.legal()) for (const [px, pz] of POCK) {
      const ex = px - b.x, ez = pz - b.z, d = Math.hypot(ex, ez)
      for (const k of [0.25, 0.45]) {
        const x = b.x - (ex / d) * k, z = b.z - (ez / d) * k
        if (Math.abs(x) > L / 2 - 2 * R || Math.abs(z) > W / 2 - 2 * R) continue
        if (this.tb.balls.some((q) => q !== this.cueBall && q.on && Math.hypot(q.x - x, q.z - z) < 2.2 * R)) continue
        const see = this.tb.look({ x, z }, Math.atan2(ex, ez), this.state.cue).hit === b
        const v = (see ? 2 : 0) - d
        if (v > best) { best = v; at = [x, z] }
      }
    }
    if (at) this.place(...at)
  }
}
/** Điểm ngắm vào lỗ, hơi lùi vào trong để tránh má lỗ. */
const POCK: [number, number][] = [[-L / 2 + 0.01, -W / 2 + 0.01], [0, -W / 2 - 0.005], [L / 2 - 0.01, -W / 2 + 0.01], [-L / 2 + 0.01, W / 2 - 0.01], [0, W / 2 + 0.005], [L / 2 - 0.01, W / 2 - 0.01]]
