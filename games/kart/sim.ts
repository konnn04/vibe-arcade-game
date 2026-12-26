import { clamp, damp, EventLog, lerpAngle, msg, packPoints, pick, readPoints, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng } from '@arcade/sdk'
import { baseOf, buildTrack, CUPS, locate, trackOf, type Track } from './track'
import { CAR_IDS, CARS, GOAL, stageNo, stageOf, starsFor, TOUR, type Car, type GoalKind, type Stage } from './tour'

export type Item = 'boost' | 'triple' | 'oil' | 'rocket' | 'shield' | 'bolt' | 'star' | 'thief'
export interface KartState {
  id: string; x: number; y: number; z: number; h: number; pit: number
  sp: number; st: number
  /** hướng trượt -1/0/1 và mức tích lực 0..2 */
  dr: number; ch: number
  bo: number; sh: number; sm: number; spin: number; hop: number
  lap: number; rank: number; prog: number
  item: Item | null; n: number; roll: boolean; off: boolean; fin: number; back: boolean
  /** giây còn bất tử, và mức gió đẩy 0..1 khi bám đuôi */
  star: number; tow: number
  car: Car
}
export interface Drop { id: number; k: 'oil' | 'rocket'; x: number; y: number; z: number; h: number; own?: string }
export interface KartGame {
  /** Giây còn lại để chọn xe, 0 là đã xuất phát. */
  pick: number; goal: { k: GoalKind; at: number[]; v: number } | null
  t: number; count: number; laps: number; over: boolean
  karts: KartState[]; boxes: boolean[]; drops: Drop[]; ev: GameEvent[]
}
interface Priv { i: number; move: number; prog: number; charge: number; inv: number; rollT: number; steer: number; brake: boolean; drift: boolean; use: number; usePrev: number; lane: number; laneT: number; botUse: number; auto: boolean; bot: boolean; wall: number; stuck: number; hold: number; lap0: number; best: number; sure: boolean; mini: number; hits: number }
interface RocketPriv { i: number; owner: string; target: string | null; life: number; arm: number }

const MAX = 30
const COUNT = 3.6
const PICK = 12
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1]
export const BOX_LATS = [-5, -1.7, 1.7, 5]

export class KartSim implements GameHost<KartGame> {
  state: KartGame
  track: Track
  private p = new Map<string, Priv>()
  private meta = new Map<number, RocketPriv>()
  private boxT: number[]
  private ev = new EventLog()
  private r: Rng
  private ids = 0
  private endT = 0
  private ended = false
  private skill: number
  private stage: Stage | null

  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.track = buildTrack(trackOf(ctx.options))
    this.stage = ctx.options.mode === 'tour' ? stageOf(ctx.options) : null
    this.skill = { easy: 0.86, mid: 0.94, hard: 1.0 }[this.stage?.level ?? ctx.options.level] ?? 0.94
    const N = this.track.pts.length
    const boxes = this.track.boxes.length * BOX_LATS.length
    this.boxT = Array(boxes).fill(0)
    this.state = { pick: ctx.players.some((p) => !p.bot) && ctx.options.pick !== 'off' ? PICK : 0, goal: this.stage && { k: this.stage.k, at: this.stage.at, v: 0 }, t: 0, count: COUNT, laps: this.stage?.laps ?? (Number(ctx.options.laps) || 3), over: false, karts: [], boxes: Array(boxes).fill(true), drops: [], ev: this.ev.list }
    // Máy đứng trước, người đứng sau một chút cho có cảnh vượt xe.
    const grid = [...ctx.players].sort((a, b) => Number(b.bot) - Number(a.bot))
    ctx.players.forEach((pl) => {
      const g = grid.indexOf(pl)
      const i = N - 4 - Math.floor(g / 2) * 3
      const pt = this.track.pts[i]
      const lat = g % 2 ? 3 : -3
      const h = Math.atan2(pt.tx, pt.tz)
      this.state.karts.push({ id: pl.id, x: pt.x + pt.nx * lat, y: pt.y, z: pt.z + pt.nz * lat, h, pit: 0, sp: 0, st: 0, dr: 0, ch: 0, bo: 0, sh: 0, sm: 0, spin: 0, hop: 0, lap: 1, rank: g + 1, prog: i - N, item: null, n: 0, roll: false, off: false, fin: 0, back: false, star: 0, tow: 0, car: pl.bot ? pick(this.r, CAR_IDS) : 'even' })
      this.p.set(pl.id, { i, move: h, prog: i - N, charge: 0, inv: 0, rollT: 0, steer: 0, brake: false, drift: false, use: 0, usePrev: 0, lane: lat, laneT: 0, botUse: 0, auto: false, bot: pl.bot, wall: 0, stuck: 0, hold: 0, lap0: 0, best: 0, sure: pl.bot, mini: 0, hits: 0 })
    })
  }

  input(id: string, d: any) {
    const p = this.p.get(id)
    if (!p || p.bot || !d) return
    if (this.state.pick > 0) { const k = this.state.karts.find((q) => q.id === id)!; if (CAR_IDS.includes(d.c)) k.car = d.c; if (d.ok) p.sure = true }
    p.steer = clamp(Number(d.s) || 0, -1, 1)
    p.brake = !!d.b
    p.drift = !!d.d
    const u = Number(d.u) || 0
    // Bộ đếm lần bấm: chịu được mất gói và tải lại trang (bộ đếm quay về 0).
    if (u > p.usePrev) p.use = 1
    p.usePrev = u
  }
  setOnline(id: string, on: boolean) { const p = this.p.get(id); if (p) { p.auto = !on; if (!on) p.sure = true; if (!on) { p.steer = 0; p.brake = p.drift = false } } }
  hud(id: string) {
    const k = this.state.karts.find((x) => x.id === id)
    if (!k) return null
    return { pick: this.state.pick > 0 ? Math.ceil(this.state.pick) : 0, sure: this.p.get(id)!.sure, car: k.car, goal: this.state.goal && { ...this.state.goal, v: this.score(id) }, rank: k.rank, of: this.state.karts.length, lap: Math.min(k.lap, this.state.laps), laps: this.state.laps, item: k.item, n: k.n, roll: k.roll, ch: k.ch, fin: k.fin > 0, hit: k.spin > 0, count: Math.ceil(this.state.count) }
  }
  snapshot(): KartGame {
    const s = this.state
    return {
      ...s, t: round(s.t), count: round(s.count), pick: round(s.pick, 10),
      karts: s.karts.map((k) => ({ ...k, x: round(k.x), y: round(k.y), z: round(k.z), h: round(k.h, 1000), pit: round(k.pit), sp: round(k.sp, 10), st: round(k.st), bo: round(k.bo, 10), sh: round(k.sh, 10), sm: round(k.sm, 10), spin: round(k.spin), hop: round(k.hop), prog: round(k.prog, 10), fin: round(k.fin), star: round(k.star, 10), tow: round(k.tow, 10) })),
      drops: s.drops.map((d) => ({ ...d, x: round(d.x), y: round(d.y), z: round(d.z), h: round(d.h) })),
      ev: this.ev.list.slice(-16),
    }
  }

  /** Thành tích của một người theo mục tiêu của chặng. */
  private score(id: string) {
    const k = this.state.karts.find((q) => q.id === id)!, p = this.p.get(id)!, g = this.state.goal!.k
    return g === 'place' ? k.rank : g === 'time' ? Math.ceil(k.fin || this.state.t) : g === 'mini' ? p.mini : p.hits
  }
  private credit(id: string | undefined, to: KartState) { const p = id && id !== to.id && this.p.get(id); if (p) p.hits++ }
  step(dt: number) {
    const s = this.state
    if (s.pick > 0) {
      s.pick = [...this.p.values()].every((p) => p.sure) ? 0 : Math.max(0, s.pick - dt)
      if (!s.pick) this.ev.push('grid')
      return
    }
    if (s.goal) { const us = s.karts.filter((k) => !this.p.get(k.id)!.bot), v = (us.length ? us : [s.karts[0]]).map((k) => this.score(k.id)); s.goal.v = s.goal.k === 'place' || s.goal.k === 'time' ? Math.min(...v) : v.reduce((a, b) => a + b, 0) }
    if (s.count > 0) {
      const was = Math.ceil(s.count)
      s.count = Math.max(0, s.count - dt)
      const now = Math.ceil(s.count)
      for (const k of s.karts) { const p = this.p.get(k.id)!; if (p.bot ? was === 1 && now === 0 && this.r() < 0.35 : p.drift) p.hold += p.bot ? 0.5 : dt; else p.hold = 0 }
      // Bấm Trượt trong giây cuối cùng thì vọt lên; giữ từ sớm thì không được gì.
      if (!s.count) for (const k of s.karts) { const h = this.p.get(k.id)!.hold; if (h > 0 && h < 1.05) { k.bo = 1.1; k.sp = 14; this.ev.push('boost', { x: k.x, y: k.y, z: k.z, a: k.id }) } }
      if (now !== was && now <= 3) { this.ev.push(now ? 'count' : 'go', { a: now }); for (const p of this.ctx.players) if (!p.bot) this.ctx.vibrate(p.id, now ? 40 : 200) }
    } else s.t += dt
    for (const k of s.karts) this.drive(k, dt)
    this.collide()
    this.tow(dt)
    this.boxesAndPads(dt)
    this.dropsStep(dt)
    this.ranks()
    this.finish(dt)
  }

  private bot(k: KartState, p: Priv, dt: number) {
    const T = this.track
    const N = T.pts.length
    p.laneT -= dt
    if (p.laneT <= 0) { p.laneT = 1.5 + this.r() * 2.5; p.lane = (this.r() - 0.5) * 9 }
    let lane = p.lane
    // Né vũng dầu phía trước, lao vào hộp quà khi tay không.
    for (const d of this.state.drops) if (d.k === 'oil') { const o = locate(T, d.x, d.z, p.i, 14); const ahead = (o.i - p.i + N) % N; if (ahead < 13 && Math.abs(o.lat - lane) < 2.4) lane = o.lat + (o.lat > 0 ? -3.6 : 3.6) }
    if (!k.item && !k.roll) for (const b of T.boxes) { const a = (b - p.i + N) % N; if (a < 20) lane = BOX_LATS.reduce((m, l) => (Math.abs(l - lane) < Math.abs(m - lane) ? l : m), 99) }
    const look = T.pts[(p.i + 5 + Math.round(k.sp * 0.22)) % N]
    const want = Math.atan2(look.x + look.nx * lane - k.x, look.z + look.nz * lane - k.z)
    const e = wrapAngle(want - k.h)
    p.steer = clamp(-e * 2.6, -1, 1)
    p.brake = Math.abs(e) > 0.75 && k.sp > 18
    const c = T.pts[(p.i + 8) % N].curve
    p.drift = Math.abs(c) > 0.16 && Math.abs(p.steer) > 0.35 && k.sp > 18
    if (k.item && p.botUse > 0) { p.botUse -= dt; if (p.botUse <= 0) p.use = 1 }
    if (k.item && p.botUse <= 0 && !p.use) p.botUse = 1 + this.r() * 4
    // Kẹt vào tường thì được đặt lại giữa đường.
    p.stuck = k.sp < 3 && !k.spin && !this.state.count ? p.stuck + dt : 0
    if (p.stuck > 1.6) { const q = T.pts[p.i]; k.x = q.x; k.z = q.z; k.h = p.move = Math.atan2(q.tx, q.tz); p.stuck = 0 }
  }

  private drive(k: KartState, dt: number) {
    const p = this.p.get(k.id)!
    const T = this.track, C = CARS[k.car]
    const N = T.pts.length
    const auto = p.bot || p.auto || k.fin > 0
    if (auto) this.bot(k, p, dt)
    p.inv = Math.max(0, p.inv - dt)
    k.bo = Math.max(0, k.bo - dt * (k.car === 'dash' ? 0.78 : 1))
    k.sh = Math.max(0, k.sh - dt)
    k.sm = Math.max(0, k.sm - dt)
    k.star = Math.max(0, k.star - dt)
    p.wall = Math.max(0, p.wall - dt)
    k.hop = Math.max(0, k.hop - dt * 5)
    if (k.roll && (p.rollT -= dt) <= 0) { k.roll = false; k.item = this.rollItem(k); k.n = k.item === 'triple' ? 3 : 1; if (!p.bot) { this.ctx.sound(k.id, 'item'); this.ctx.vibrate(k.id, 30) } }
    if (p.use) { p.use = 0; if (k.item && !k.spin && !this.state.count && !k.fin) this.useItem(k, p) }

    let steer = p.steer
    const frozen = this.state.count > 0
    let max = MAX * C.top
    if (auto) {
      max *= p.bot ? this.skill : 0.92
      // Dây thun nhẹ: máy bị bỏ xa thì cố, dẫn xa thì nương tay.
      const best = this.state.karts.filter((o) => !this.p.get(o.id)!.bot && !o.fin).reduce((m, o) => Math.max(m, o.prog), -Infinity)
      if (p.bot && best > -Infinity) max *= 1 + clamp((best - k.prog) / 400, -0.1, 0.07)
    }
    if (k.off && k.bo <= 0 && !k.star) max *= 0.58
    if (k.sm > 0) max *= 0.68
    if (k.bo > 0) max = Math.max(max, MAX) * 1.38
    else if (k.star > 0) max = Math.max(max, MAX) * 1.22
    if (k.spin > 0) {
      k.spin = Math.max(0, k.spin - dt)
      max = 4
      steer = 0
      if (!k.spin) p.inv = 1.6
    }
    if (frozen) max = 0

    // Trượt: giữ nút lúc đang bẻ lái, tích lực rồi thả để bứt tốc.
    if (k.dr) {
      if (!p.drift || k.sp < 12 || k.spin || k.off) {
        if (k.ch && !k.spin) { k.bo = Math.max(k.bo, k.ch === 2 ? 1.35 : 0.7); p.mini++; this.ev.push('mini', { a: k.id }); if (!p.bot) this.ctx.vibrate(k.id, 60) }
        k.dr = 0; k.ch = 0; p.charge = 0
      } else {
        p.charge += dt * C.charge * (0.7 + 0.5 * Math.max(0, steer * k.dr))
        const c = p.charge > 1.9 ? 2 : p.charge > 0.8 ? 1 : 0
        if (c > k.ch && !p.bot) this.ctx.vibrate(k.id, 25)
        k.ch = c
      }
    } else if (p.drift && Math.abs(steer) > 0.25 && k.sp > 14 && !k.spin && !k.off) { k.dr = Math.sign(steer); k.hop = 1; p.charge = 0 }

    if (p.brake && !k.spin) k.sp = k.sp > 0.5 ? k.sp - 46 * dt : Math.max(-9, k.sp - 16 * dt)
    else if (k.sp < max) k.sp = Math.min(max, k.sp + (k.bo > 0 ? 60 : k.sp < 14 ? 20 : 11) * C.acc * dt)
    else k.sp = Math.max(max, k.sp - (k.spin ? 50 : 24) * dt)

    k.st = damp(k.st, steer, 14, dt)
    const grip = clamp(Math.abs(k.sp) / 9, 0, 1) * (k.sp < 0 ? -1 : 1)
    const rate = k.dr ? k.dr * 1.3 + k.st * 0.95 : k.st * (2.05 - 0.018 * k.sp) * C.turn
    k.h = wrapAngle(k.h - rate * grip * dt)
    p.move = lerpAngle(p.move, k.h, 1 - Math.exp(-(k.dr ? 4.2 : 11) * dt))
    k.x += Math.sin(p.move) * k.sp * dt
    k.z += Math.cos(p.move) * k.sp * dt

    let at = locate(T, k.x, k.z, p.i)
    const lim = T.wall - 1
    if (Math.abs(at.lat) > lim) {
      const q = T.pts[at.i]
      const push = Math.abs(at.lat) - lim
      const sg = Math.sign(at.lat)
      k.x -= q.nx * push * sg
      k.z -= q.nz * push * sg
      const fwd = Math.atan2(q.tx, q.tz)
      const same = Math.cos(wrapAngle(p.move - fwd)) >= 0 ? fwd : fwd + Math.PI
      const hard = Math.abs(Math.sin(wrapAngle(p.move - fwd)))
      p.move = lerpAngle(p.move, same, 0.5)
      k.h = lerpAngle(k.h, same, 0.08)
      k.sp *= 1 - hard * 0.12
      if (!p.wall && hard > 0.25 && k.sp > 8) { p.wall = 0.5; this.ev.push('bump', { x: k.x, y: k.y, z: k.z }); if (!p.bot) this.ctx.vibrate(k.id, 50) }
      at = locate(T, k.x, k.z, at.i)
    }
    let di = at.i - p.i
    if (di > N / 2) di -= N
    if (di < -N / 2) di += N
    p.prog += di
    p.i = at.i
    k.off = Math.abs(at.lat) > T.half + 0.6
    k.y = damp(k.y, at.y, 18, dt)
    const q = T.pts[at.i]
    const f = T.pts[(at.i + 1) % N], b = T.pts[(at.i - 1 + N) % N]
    const dir = Math.sin(k.h) * q.tx + Math.cos(k.h) * q.tz
    k.pit = damp(k.pit, Math.atan2(f.y - b.y, 4) * dir, 8, dt)
    k.back = dir < -0.3 && k.sp > 4
    const sub = (k.x - q.x) * q.tx + (k.z - q.z) * q.tz
    k.prog = p.prog + sub / 2
    const lap = Math.max(1, Math.floor(p.prog / N) + 1)
    if (lap > k.lap && !k.fin) {
      const lt = this.state.t - p.lap0
      p.lap0 = this.state.t
      p.best = p.best ? Math.min(p.best, lt) : lt
      k.lap = lap
      if (lap > this.state.laps) {
        k.fin = this.state.t
        k.item = null; k.n = 0; k.roll = false
        this.ev.push('finish', { a: k.id, b: k.rank })
        if (!p.bot) { this.ctx.vibrate(k.id, [100, 60, 100, 60, 250]); this.ctx.sound(k.id, k.rank <= 3 ? 'win' : 'lose') }
      } else this.ev.push('lap', { a: k.id, b: lap })
    }
  }

  private rollItem(k: KartState): Item {
    const back = (k.rank - 1) / Math.max(1, this.state.karts.length - 1)
    if (this.state.karts.length === 1) return pick(this.r, ['boost', 'triple', 'shield'] as const)
    const w: [Item, number][] = [['oil', 3 - 2.4 * back], ['shield', 2.2 - back], ['boost', 2], ['rocket', k.rank === 1 ? 0 : 2.4], ['triple', 2.4 * back], ['bolt', back > 0.55 ? 1 : 0], ['star', back > 0.6 ? 1.5 : 0], ['thief', k.rank === 1 ? 0 : 1.2]]
    let x = this.r() * w.reduce((a, b) => a + b[1], 0)
    for (const [i, v] of w) if ((x -= v) <= 0) return i
    return 'boost'
  }
  private useItem(k: KartState, p: Priv) {
    const it = k.item!
    if (--k.n <= 0) k.item = null
    if (!p.bot) this.ctx.vibrate(k.id, 45)
    const e = { x: k.x, y: k.y, z: k.z, a: k.id }
    switch (it) {
      case 'boost': case 'triple': k.bo = Math.max(k.bo, 1.5); this.ev.push('boost', e); break
      case 'shield': k.sh = 9; this.ev.push('shield', e); break
      case 'oil': this.state.drops.push({ id: ++this.ids, k: 'oil', x: k.x - Math.sin(k.h) * 3, y: k.y, z: k.z - Math.cos(k.h) * 3, h: this.r() * 6, own: k.id }); this.ev.push('drop', e); break
      case 'rocket': {
        const t = this.state.karts.filter((o) => o.rank < k.rank && !o.fin).sort((a, b) => b.rank - a.rank)[0]
        const id = ++this.ids
        this.state.drops.push({ id, k: 'rocket', x: k.x + Math.sin(k.h) * 3, y: k.y, z: k.z + Math.cos(k.h) * 3, h: k.h })
        this.meta.set(id, { i: p.i, owner: k.id, target: t?.id ?? null, life: 9, arm: 0.3 })
        this.ev.push('launch', e)
        break
      }
      case 'star': k.star = 6.5; k.sm = 0; this.ev.push('star', e); break
      case 'thief': {
        const o = this.state.karts.filter((q) => q !== k && q.item && !q.fin).sort((a, b) => Math.abs(a.prog - k.prog) - Math.abs(b.prog - k.prog))[0]
        if (!o) { k.bo = Math.max(k.bo, 1.5); this.ev.push('boost', e); break }
        k.item = o.item; k.n = o.n; o.item = null; o.n = 0; p.botUse = 0
        this.ev.push('steal', { x: o.x, y: o.y, z: o.z, a: k.id, b: o.id })
        if (!this.p.get(o.id)!.bot) this.ctx.vibrate(o.id, [60, 40, 60])
        break
      }
      case 'bolt':
        this.ev.push('bolt', e)
        for (const o of this.state.karts) if (o.rank < k.rank && !o.fin) {
          if (o.star > 0) continue
          if (o.sh > 0) { o.sh = 0; this.ev.push('block', { x: o.x, y: o.y, z: o.z }) }
          else { this.credit(k.id, o); o.sm = 4.5; o.item = null; o.n = 0; o.roll = false; if (!this.p.get(o.id)!.bot) this.ctx.vibrate(o.id, 250) }
        }
    }
  }
  private hit(k: KartState): boolean {
    const p = this.p.get(k.id)!
    if (k.spin > 0 || p.inv > 0 || k.fin || k.star > 0) return false
    if (k.sh > 0) { k.sh = 0; p.inv = 0.8; this.ev.push('block', { x: k.x, y: k.y, z: k.z }); return false }
    k.spin = 1.15
    k.bo = 0; k.dr = 0; k.ch = 0
    k.sp *= 0.35
    if (!p.bot) { this.ctx.vibrate(k.id, [180, 60, 180]); this.ctx.sound(k.id, 'hit') }
    return true
  }
  private collide() {
    const ks = this.state.karts
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j]
      const dx = b.x - a.x, dz = b.z - a.z
      const d = Math.hypot(dx, dz)
      const min = 2.1
      if (d >= min || Math.abs(a.y - b.y) > 2 || d < 1e-4) continue
      const o = (min - d) / 2 / d
      // Xe nhẹ bị đẩy nhiều hơn xe nặng
      const ma = CARS[a.car].mass * (a.sm > 0 ? 0.4 : 1), mb = CARS[b.car].mass * (b.sm > 0 ? 0.4 : 1), wa = (2 * mb) / (ma + mb)
      a.x -= dx * o * wa; a.z -= dz * o * wa
      b.x += dx * o * (2 - wa); b.z += dz * o * (2 - wa)
      if (a.star > 0 !== b.star > 0 && this.hit(a.star > 0 ? b : a)) { this.credit((a.star > 0 ? a : b).id, a.star > 0 ? b : a); this.ev.push('slip', { x: b.x, y: b.y, z: b.z, a: b.id }) }
      const pa = this.p.get(a.id)!, pb = this.p.get(b.id)!
      if (!pa.wall && !pb.wall && this.state.t > 0) {
        pa.wall = pb.wall = 0.4
        this.ev.push('bump', { x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2 })
        for (const k of [a, b]) if (!this.p.get(k.id)!.bot) this.ctx.vibrate(k.id, 35)
      }
    }
  }
  /** Núp gió: bám sau xe khác đủ lâu thì được đẩy vọt lên. */
  private tow(dt: number) {
    for (const k of this.state.karts) {
      const on = k.sp > 20 && !k.spin && !k.fin && k.bo <= 0 && this.state.karts.some((o) => {
        if (o === k || o.sp < 15) return false
        const dx = o.x - k.x, dz = o.z - k.z, f = dx * Math.sin(k.h) + dz * Math.cos(k.h)
        return f > 2.5 && f < 13 && Math.abs(dx * Math.cos(k.h) - dz * Math.sin(k.h)) < 1.7 && Math.abs(o.y - k.y) < 2
      })
      k.tow = clamp(k.tow + (on ? dt / 1.5 : -dt * 1.5), 0, 1)
      if (k.tow >= 1) { k.tow = 0; k.bo = 1; this.ev.push('boost', { x: k.x, y: k.y, z: k.z, a: k.id }); if (!this.p.get(k.id)!.bot) this.ctx.vibrate(k.id, 50) }
    }
  }
  private boxesAndPads(dt: number) {
    const T = this.track, s = this.state
    this.boxT.forEach((t, i) => { if (t > 0 && (this.boxT[i] = t - dt) <= 0) s.boxes[i] = true })
    const N = T.pts.length
    for (const k of s.karts) {
      const p = this.p.get(k.id)!
      if (k.fin) continue
      const near = (i: number, w: number) => { const d = Math.abs(p.i - i); return Math.min(d, N - d) <= w }
      T.boxes.forEach((bi, r) => {
        if (!near(bi, 2)) return
        const c = T.pts[bi]
        BOX_LATS.forEach((lat, j) => {
          const n = r * BOX_LATS.length + j
          if (!s.boxes[n] || Math.hypot(c.x + c.nx * lat - k.x, c.z + c.nz * lat - k.z) > 2.1) return
          s.boxes[n] = false
          this.boxT[n] = 4
          this.ev.push('box', { x: k.x, y: k.y + 1, z: k.z })
          if (!k.item && !k.roll) { k.roll = true; p.rollT = 1.1; p.botUse = 0; if (!p.bot) this.ctx.sound(k.id, 'pickup') }
        })
      })
      for (const pad of T.pads) {
        if (!near(pad.i, 2)) continue
        const c = T.pts[pad.i]
        if (Math.hypot(c.x + c.nx * pad.lat - k.x, c.z + c.nz * pad.lat - k.z) < 2.9 && k.bo < 0.8 && !k.spin) { k.bo = 1.1; this.ev.push('boost', { x: k.x, y: k.y, z: k.z, a: k.id }) }
      }
    }
  }
  private dropsStep(dt: number) {
    const s = this.state, T = this.track, N = T.pts.length
    s.drops = s.drops.filter((d) => {
      if (d.k === 'oil') {
        for (const k of s.karts) if (Math.hypot(k.x - d.x, k.z - d.z) < 1.9 && Math.abs(k.y - d.y) < 2) {
          const inv = this.p.get(k.id)!.inv > 0 || k.fin > 0
          if (inv) continue
          if (this.hit(k)) { this.credit(d.own, k); this.ev.push('slip', { x: k.x, y: k.y, z: k.z, a: k.id }) }
          return false
        }
        return true
      }
      const m = this.meta.get(d.id)!
      m.life -= dt
      m.arm -= dt
      const tg = s.karts.find((k) => k.id === m.target && !k.fin)
      const close = tg && Math.hypot(tg.x - d.x, tg.z - d.z) < 16
      const q = T.pts[(m.i + 5) % N]
      const want = close ? Math.atan2(tg!.x - d.x, tg!.z - d.z) : Math.atan2(q.x - d.x, q.z - d.z)
      d.h = lerpAngle(d.h, want, 1 - Math.exp(-9 * dt))
      d.x += Math.sin(d.h) * 50 * dt
      d.z += Math.cos(d.h) * 50 * dt
      const at = locate(T, d.x, d.z, m.i)
      m.i = at.i
      d.y = at.y
      for (const k of s.karts) if ((k.id !== m.owner || m.arm <= 0) && Math.hypot(k.x - d.x, k.z - d.z) < 2.2) { if (this.hit(k)) this.credit(m.owner, k); m.life = 0; break }
      if (m.life <= 0) { this.ev.push('boom', { x: d.x, y: d.y + 0.6, z: d.z }); this.meta.delete(d.id); return false }
      return true
    })
    if (s.drops.length > 40) s.drops.shift()
  }
  private ranks() {
    // Người đã về đích xếp trước theo thời gian, còn lại theo quãng đường.
    const o = [...this.state.karts].sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog))
    o.forEach((k, i) => { k.rank = i + 1 })
  }
  private finish(dt: number) {
    const s = this.state
    if (this.ended) return
    const humans = s.karts.filter((k) => !this.p.get(k.id)!.bot && !this.p.get(k.id)!.auto)
    const done = humans.length > 0 && humans.every((k) => k.fin)
    const first = s.karts.some((k) => k.fin && !this.p.get(k.id)!.bot)
    if (done) this.endT += dt * 4
    else if (first || s.karts.every((k) => k.fin)) this.endT += dt
    // Hết giờ chờ: 30 giây sau người đầu tiên, hoặc 7 giây khi mọi người đã về.
    if (this.endT < 28) return
    this.ended = s.over = true
    const names = new Map(this.ctx.players.map((p) => [p.id, p]))
    const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`
    const order = [...s.karts].sort((a, b) => a.rank - b.rank)
    // Kỷ lục vòng nhanh nhất của người thật trên từng đường
    for (const k of s.karts) { const p = this.p.get(k.id)!; if (!p.bot && !p.auto && p.best) this.ctx.setSave('t_' + this.track.id, Math.round(p.best * 100), 'min') }
    if (this.stage) {
      const S = this.stage, n = stageNo(this.ctx.options), g = s.goal!, us = s.karts.filter((k) => !this.p.get(k.id)!.bot), home = (us.length ? us : [s.karts[0]]).some((k) => k.fin)
      const st = (S.k === 'time' || S.k === 'place') && !home ? 0 : starsFor(S, g.v), show = '★'.repeat(st) + '☆'.repeat(3 - st), last = n === TOUR.length
      if (st) this.ctx.setSave('r' + n, st, 'max')
      return this.ctx.end({
        title: st ? msg('{0}: {1}', msg(S.name), show) : msg('Chưa đạt: {0}', msg(GOAL[S.k], S.at[0])),
        rows: order.map((k) => ({ id: k.id, name: names.get(k.id)!.name, color: names.get(k.id)!.color, rank: k.rank, detail: S.k === 'mini' ? msg('bứt tốc {0} lần', this.p.get(k.id)!.mini) : S.k === 'hunt' ? msg('bắn trúng {0} lần', this.p.get(k.id)!.hits) : k.fin ? fmt(k.fin) : msg('Chưa về đích') })),
        ...(!(st && last) && { next: { stage: String(st ? n + 1 : n) }, nextText: st ? 'Chặng tiếp theo' : 'Thử lại' }),
      })
    }
    if (this.ctx.options.mode === 'cup') {
      const legs = CUPS[this.ctx.options.cup] ?? CUPS.sun, leg = Number(this.ctx.options.leg) || 0, last = leg >= legs.length - 1
      const pts = readPoints(this.ctx.carry), got = new Map(order.map((k, i) => [k.id, CUP_POINTS[i] ?? 0]))
      const sum = new Map(order.map((k) => [k.id, (pts.get(k.id) ?? 0) + got.get(k.id)!]))
      // Bằng điểm thì ai về trước ở chặng này đứng trên.
      const top = [...order].sort((a, b) => sum.get(b.id)! - sum.get(a.id)! || a.rank - b.rank)
      return this.ctx.end({
        title: msg(last ? '{0} vô địch giải!' : 'Chặng {1}/{2}: {0} đang dẫn đầu', names.get(top[0].id)!.name, leg + 1, legs.length),
        rows: top.map((k, i) => ({ id: k.id, name: names.get(k.id)!.name, color: names.get(k.id)!.color, rank: i + 1, detail: msg('{0} điểm (+{1})', sum.get(k.id)!, got.get(k.id)!) })),
        ...(!last && { next: { leg: String(leg + 1) }, nextText: 'Chặng tiếp theo', carry: packPoints(sum) }),
      })
    }
    this.ctx.end({
      title: msg('{0} về nhất!', names.get([...s.karts].sort((a, b) => a.rank - b.rank)[0].id)!.name),
      rows: [...s.karts].sort((a, b) => a.rank - b.rank).map((k) => ({ id: k.id, name: names.get(k.id)!.name, color: names.get(k.id)!.color, rank: k.rank, detail: k.fin ? msg('{0}, vòng nhanh nhất {1}', fmt(k.fin), fmt(this.p.get(k.id)!.best)) : msg('Chưa về đích') })),
    })
  }
}
