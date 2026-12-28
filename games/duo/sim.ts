import { clamp, damp, EventLog, msg, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { buildLevel, HOME, jetOn, jetRest, LEVELS, levelName, type Level, type Solid, type Step } from './levels'

export interface Hero { id: string; role: 0 | 1; x: number; y: number; z: number; h: number; mv: number; gr: boolean; act: boolean; out: number; em: number; /** Đang tí hon. */ sm: boolean; /** Đang được bế. */ held: boolean; /** Đang bay sau cú ném. */ fly: boolean }
export interface MiniState { i: number; t: number; sc: [number, number]; x: number; z: number; it: number }
export interface BossState { hp: number; sx: number; sz: number; /** Giây còn lại trước cú giẫm. */ st: number }
export interface Ghost { x: number; z: number; y: number; on: boolean; ice: boolean }
export interface DuoGame { level: number; phase: 'intro' | 'play' | 'won' | 'lost'; t: number; time: number; heroes: Hero[]; /** Vị trí các khối động: x, y, z, đang hiện. */ dyn: [number, number, number, number][]; flags: string[]; prog: Record<string, number>; mills: number[]; /** Góc của từng thanh quay. */ spins: number[]; ghosts: Ghost[]; stars: number[]; falls: number; /** Hồ đang là gì: 0 lửa, 1 nước, 2 nhựa, 3 đang đổi dòng nên vô hại. */ pools: number[]; tip: string; near: number; /** Kẹt lâu: hiện gợi ý. */ hint: string; /** Mép khối lăn đang đuổi. */ chase: number | null; mini: MiniState | null; boss: BossState | null; ev: GameEvent[] }

export const RAD = 0.38
const G = 24, SPEED = 6, JUMP = 10.2, BOUNCE = 14.6
const LAMP = 5.2
/** Khối nào thay đổi trong lúc chơi thì phải gửi vị trí. */
export const isDyn = (s: Solid) => !!s.mv || !!s.cart || !!s.push || s.k === 'glow' || s.k === 'ice'
/** Chỗ đứng để mở trận trong sân đấu nhỏ. */
export const miniPad = (m: { z: number }, role: number) => ({ x: role ? 7.6 : -7.6, z: m.z + 3 })
const tall = (h: Hero) => (h.sm ? 0.6 : 1.35)
interface In { mx: number; mz: number; j: number; jp: number; act: boolean; bot: boolean; off: boolean; n: number; coy: number; buf: number; still: number }
interface Body extends Solid { px: number; py: number; pz: number; ox: number; oy: number; oz: number; p: number; dir: number; hold: number; vis: boolean; di: number; vel: number }

export class DuoSim implements GameHost<DuoGame> {
  state: DuoGame
  level: Level
  private ev = new EventLog()
  private bodies: Body[]
  private flags = new Set<string>()
  private inp = new Map<string, In>()
  private vel: { x: number; y: number; z: number; on: Body | null; /** Đà của bè khi nhảy khỏi nó. */ cz: number }[] = [{ x: 0, y: 0, z: 0, on: null, cz: 0 }, { x: 0, y: 0, z: 0, on: null, cz: 0 }]
  private rand: () => number
  private cool = 0
  /** Người khổng lồ phải thả nút rồi mới bế lại được. */
  private noGrab = false
  private bossT = 0
  private bossHeld = 0
  private armed = true
  private slams = 0
  private waves = new Set<number>()
  private played = new Set<number>()
  private wait = 0
  private stuck = 0
  private mark = ''
  private far = 0
  private cp = 0
  private lt = new Map<string, number>()
  /** Hồ còn mấy giây nữa mới đổi xong. */
  private turn: number[] = []
  private act0 = [false, false]
  private idle = 0
  private ended = false

  constructor(private ctx: HostCtx) {
    const n = clamp(Number(ctx.options.mission) || 1, 1, LEVELS)
    this.level = buildLevel(n)
    this.rand = rng(ctx.seed + n * 17)
    let di = 0
    this.bodies = this.level.solids.map((s) => ({ ...s, px: s.x, py: s.y, pz: s.z, ox: s.x, oy: s.y, oz: s.z, p: 0, dir: 1, hold: 0, vis: s.k !== 'glow' && s.k !== 'ice', di: isDyn(s) ? di++ : -1, vel: 0 }))
    const sw = ctx.options.role === 'swap'
    this.state = {
      level: n, phase: 'intro', t: 0, time: 0, dyn: [], flags: [], prog: {}, mills: this.level.mills.map(() => 0), spins: this.level.spins.map(() => 0), stars: [], falls: 0, pools: this.level.pools.map((p) => p.el), tip: '', near: 0, hint: '', chase: null, mini: null, boss: this.level.boss ? { hp: this.level.boss.need.length, sx: 0, sz: 0, st: 0 } : null,
      heroes: ctx.players.slice(0, 2).map((p, i) => ({ id: p.id, role: (sw ? 1 - i : i) as 0 | 1, x: i ? 1.4 : -1.4, y: 0, z: -2.4, h: Math.PI, mv: 0, gr: true, act: false, out: 0, em: 0, sm: false, held: false, fly: false })),
      ghosts: this.level.ghosts.map((g) => ({ x: g.x, y: g.y, z: g.z, on: g.wave === undefined, ice: false })), ev: this.ev.list,
    }
    for (const p of ctx.players) this.inp.set(p.id, { mx: 0, mz: 0, j: 0, jp: 0, act: false, bot: p.bot, off: false, n: 0, coy: 0, buf: 0, still: 0 })
    this.sync()
  }
  private sync() { const d: DuoGame['dyn'] = []; for (const b of this.bodies) if (b.di >= 0) d[b.di] = [round(b.px, 1e3), round(b.py, 1e3), round(b.pz, 1e3), b.vis ? (b.k === 'ice' ? b.h : 1) : 0]; this.state.dyn = d }
  private hero(role: number) { return this.state.heroes.find((h) => h.role === role) }

  input(id: string, d: any) {
    const q = this.inp.get(id)
    if (!q || q.bot || !d) return
    q.mx = clamp(Number(d.mx) || 0, -1, 1); q.mz = clamp(Number(d.my) || 0, -1, 1)
    const j = Number(d.j) || 0
    if (j > q.jp) { if (q.jp || j === 1) q.buf = 0.14; q.jp = j }
    q.act = !!d.a
    const e = Number(d.e) || 0, h = this.state.heroes.find((x) => x.id === id)
    if (h && e !== q.j) { q.j = e; if (e) { h.em = 1.6; this.ev.push('wave', { a: id }) } }
  }
  setOnline(id: string, on: boolean) {
    const q = this.inp.get(id), h = this.state.heroes.find((x) => x.id === id)
    if (!q) return
    q.off = !on
    if (on || !h || this.state.phase !== 'play') return
    if (this.together()) this.team()
    else { q.n = this.level.checks[this.cp].at[h.role]; q.still = 0 }
  }
  /** Chặng này phải làm lại cả hai người cùng lúc: hai chương khó, chương tuyết và đầm, đoạn đi bè hay bị đuổi. */
  private together() { const sec = this.level.secs[this.cp] ?? []; return this.level.ch >= 4 || this.level.rides.some((r) => sec.includes(r.f)) || this.level.chases.some((c) => sec.includes(c.f)) }
  /** Đưa cả hai về điểm lưu để máy chơi tiếp từ đầu chặng. */
  private team() { for (const h of this.state.heroes) if (h.out <= 0) { h.out = 0.6; h.act = false; h.mv = 0; this.ev.push('pull', { x: round(h.x), y: round(h.y), z: round(h.z), a: h.role }) } }
  hud(id: string) { const s = this.state, h = s.heroes.find((x) => x.id === id); return h ? { role: h.role, ch: this.level.ch, level: s.level, stars: s.stars.length, max: this.level.stars.length, near: this.level.levers.some((l) => Math.hypot(l.x - h.x, l.z - h.z) < 1.8 && Math.abs(l.y - h.y) < 1), out: h.out > 0, phase: s.phase, tip: s.tip } : null }
  snapshot(): DuoGame { const s = this.state; return { ...s, t: round(s.t), time: round(s.time, 10), spins: s.spins.map((a) => round(a, 1e3)), heroes: s.heroes.map((h) => ({ ...h, x: round(h.x), y: round(h.y), z: round(h.z), h: round(h.h), mv: round(h.mv), em: round(h.em) })), ghosts: s.ghosts.map((g) => ({ ...g, x: round(g.x), z: round(g.z) })), mills: s.mills.map((m) => round(m)), near: round(s.near), ev: this.ev.list.slice(-20) } }

  /** Biểu thức cờ: | là hoặc, & là và. Chuỗi rỗng là luôn bật. */
  private on(e: string) { return !e || e.split('|').some((q) => q.split('&').every((f) => this.flags.has(f))) }

  step(dt: number) {
    const s = this.state
    s.t += dt
    if (s.phase === 'intro') { if (s.t > 3.2) { s.phase = 'play'; s.t = 0 } return }
    if (s.phase !== 'play') { for (const h of s.heroes) h.mv = 0; if (s.t > 3.2 && !this.ended) { this.ended = true; this.finish() } return }
    s.time += dt
    this.cool -= dt
    this.world(dt)
    if (this.level.ch === 4) this.temple(dt)
    s.heroes.forEach((h, i) => this.move(h, i, dt))
    this.touch(dt)
    this.events(dt)
    this.sync()
    s.flags = [...this.flags]
  }

  private world(dt: number) {
    const s = this.state, L = this.level, A = this.hero(0), B = this.hero(1)
    const live = (h?: Hero) => !!h && h.out <= 0
    // Nút bấm
    for (const p of L.plates) {
      if (p.latch && this.flags.has(p.f)) continue
      const ok = s.heroes.some((h) => live(h) && Math.hypot(h.x - p.x, h.z - p.z) < 1.05 && h.y < p.y + 0.35 && h.y > p.y - 0.3 && (p.who === undefined || p.who === h.role) && (p.need === 'any' || (h.act && ((L.ch === 0 && h.role === 1) || (L.ch === 5 && h.role === 0)))) && !(L.ch === 2 && h.role === 1 && h.act)) || this.bodies.some((b) => b.push && Math.abs(b.px - p.x) < 0.8 && Math.abs(b.pz - p.z) < 0.7)
      if (ok !== this.flags.has(p.f)) { ok ? this.flags.add(p.f) : this.flags.delete(p.f); this.ev.push(ok ? 'press' : 'release', { x: p.x, y: p.y, z: p.z }) }
    }
    for (const l of L.latches) {
      if (this.flags.has(l.out)) continue
      const v = (this.lt.get(l.out) ?? 0) + (this.on(l.f) ? dt : 0)
      this.lt.set(l.out, v); s.prog[l.out] = round(v / l.t)
      if (v >= l.t) { this.flags.add(l.out); this.ev.push('open') }
    }
    // Chong chóng: gió làm quay, ngừng thổi thì chậm dần
    L.mills.forEach((m, i) => {
      let blow = false
      if (L.ch === 0 && live(A) && A!.act) { const dx = m.x - A!.x, dz = m.z - A!.z, d = Math.hypot(dx, dz); blow = d < 7.5 && Math.abs(m.y - A!.y) < 2.5 && (dx * Math.sin(A!.h) + dz * Math.cos(A!.h)) / (d || 1) > 0.72 }
      if (m.role !== undefined) { const h = this.hero(m.role); if (live(h) && h!.act) { const dx = m.x - h!.x, dz = m.z - h!.z, d = Math.hypot(dx, dz); blow = d < 4.4 && Math.abs(m.y - h!.y) < 1.5 && (dx * Math.sin(h!.h) + dz * Math.cos(h!.h)) / (d || 1) > 0.5 } }
      s.mills[i] = clamp(s.mills[i] + dt * (blow ? 2.2 : -0.42), 0, 1)
      s.mills[i] > 0.35 ? this.flags.add(m.f) : this.flags.delete(m.f)
    })
    const ice = this.frozen()
    for (const b of this.bodies) {
      b.ox = b.px; b.oy = b.py; b.oz = b.pz
      if (b.mv) {
        const m = b.mv, len = Math.hypot(m.dx, m.dy, m.dz), on = this.on(m.f)
        if (m.stop && this.on(m.stop.f)) { const v = (m.sp * dt) / len; b.p += clamp(m.stop.p - b.p, -v, v) }
        else if (m.loop) { if (on && !ice) { if (b.hold > 0) b.hold -= dt; else { b.p += (b.dir * m.sp * dt) / len; if (b.p >= 1 || b.p <= 0) { b.p = clamp(b.p, 0, 1); b.dir = b.p >= 1 ? -1 : 1; b.hold = m.wait ?? 1.6 } } } }
        else b.p = clamp(b.p + ((on ? 1 : -1) * m.sp * dt) / len, 0, 1)
        b.px = b.x + m.dx * b.p; b.py = b.y + m.dy * b.p; b.pz = b.z + m.dz * b.p
      }
      if (b.cart) {
        const c = b.cart, x = c.ax === 'x', pos = x ? b.px : b.pz
        let v = 0
        if (L.ch === 1) for (const h of s.heroes) {
          if (!live(h) || !h.act || this.vel[s.heroes.indexOf(h)].on === b) continue
          const dx = b.px - h.x, dz = b.pz - h.z, d = Math.hypot(dx, dz)
          if (d > 19 || Math.abs(b.py - h.y) > 5 || (dx * Math.sin(h.h) + dz * Math.cos(h.h)) / (d || 1) < 0.25) continue
          const dir = Math.sign(x ? dx : dz)
          v += (h.role === 0 ? -dir : dir) * 4.6
        }
        if (!v && Math.abs(pos - c.home) > 0.03) { const riding = s.heroes.some((_, i) => this.vel[i].on === b); b.hold = Math.min(1.4, b.hold + dt); if (b.hold > (riding ? 1.3 : 0.5)) v = Math.sign(c.home - pos) * (x ? 1.9 : 3) } else if (v) b.hold = 0
        b.vel = damp(b.vel, v, 9, dt)
        const np = clamp(pos + b.vel * dt, c.min, c.max)
        if (np === c.min || np === c.max) b.vel = 0
        if (x) b.px = np; else b.pz = np
      }
      if (b.k === 'glow') b.vis = L.ch === 2 && live(A) && A!.act && Math.hypot(b.px - A!.x, b.pz - A!.z) < LAMP
    }
    L.spins.forEach((q, i) => { if (!this.flags.has(q.off) && !ice) s.spins[i] = wrapAngle(s.spins[i] + q.sp * dt) })
    // Ma
    for (let i = 0; i < s.ghosts.length; i++) {
      const g = s.ghosts[i], d = L.ghosts[i]
      if (!g.on) continue
      const hit = s.heroes.filter((h) => live(h) && !(h.role === 1 && h.act) && h.z < d.z0 && h.z > d.z1)
      g.ice = live(A) && A!.act && Math.hypot(A!.x - g.x, A!.z - g.z) < LAMP
      if (live(B) && B!.act && g.ice && Math.hypot(B!.x - g.x, B!.z - g.z) < 1.25) { g.on = false; this.ev.push('ghost', { x: g.x, y: g.y, z: g.z }); if (L.ghosts.every((o, k) => o.zone !== d.zone || !s.ghosts[k].on)) { this.flags.add(d.zone); this.ev.push('open') } continue }
      if (g.ice) continue
      const t = hit.sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]
      const tx = t ? t.x : d.x + Math.sin(s.time * 0.8 + i) * 1.6, tz = t ? t.z : d.z, l = Math.hypot(tx - g.x, tz - g.z)
      if (l > 0.1) { g.x += ((tx - g.x) / l) * Math.min(l, 2.5 * dt); g.z += ((tz - g.z) / l) * Math.min(l, 2.5 * dt) }
      for (const o of s.ghosts) if (o !== g && o.on) { const dx = g.x - o.x, dz = g.z - o.z, q = Math.hypot(dx, dz); if (q < 1.5 && q > 0.01) { g.x += (dx / q) * dt * 1.5; g.z += (dz / q) * dt * 1.5 } }
    }
  }

  /** Chương 5: cần gạt, hồ đổi dòng, vòi phun. */
  private temple(dt: number) {
    const s = this.state, L = this.level
    s.heroes.forEach((h, i) => {
      const tap = h.act && !this.act0[i]; this.act0[i] = h.act
      if (!tap || h.out > 0) return
      const l = L.levers.find((q) => Math.hypot(q.x - h.x, q.z - h.z) < 1.8 && Math.abs(q.y - h.y) < 1)
      if (l) { this.flags.has(l.f) ? this.flags.delete(l.f) : this.flags.add(l.f); this.ev.push('lever', { x: l.x, y: l.y, z: l.z }) }
    })
    L.pools.forEach((p, i) => {
      if (!p.f) return
      const want = this.flags.has(p.f) ? 1 - p.el : p.el
      if (s.pools[i] === want) return
      if (s.pools[i] !== 3) { s.pools[i] = 3; this.turn[i] = 0.55; this.ev.push('turn', { x: p.x, y: p.y, z: p.z, a: want }); return }
      if ((this.turn[i] -= dt) <= 0) s.pools[i] = want
    })
  }
  /** Chỗ này có hại cho vai r không: hồ khác hệ hoặc nhựa độc. */
  private bad(r: number, x: number, y: number, z: number, e = 0) {
    return this.level.pools.some((p, i) => { const k = this.state.pools[i]; return k !== 3 && k !== r && x > p.x - p.w / 2 + (p.x - p.w / 2 < -5.2 ? -0.6 : e) && x < p.x + p.w / 2 - (p.x + p.w / 2 > 5.2 ? -0.6 : e) && Math.abs(z - p.z) < p.d / 2 - e && y < p.y + 0.14 && y > p.y - 0.5 })
  }
  /** Có người ngã thì cả hai về điểm lưu và chặng đang chơi dựng lại từ đầu, nên không bao giờ kẹt. */
  private rewind() {
    const L = this.level, z = L.checks[this.cp].z + 2.6, gone = new Set(L.secs.slice(this.cp).flat())
    for (const f of gone) { this.flags.delete(f); this.lt.delete(f); delete this.state.prog[f] }
    this.state.chase = null
    for (const b of this.bodies) if (b.k === 'ice') { b.vis = false; b.py = b.oy = -60 }
    L.mills.forEach((m, i) => { if (gone.has(m.f)) this.state.mills[i] = 0 })
    L.pools.forEach((p, i) => { if (p.f && gone.has(p.f)) this.state.pools[i] = p.el })
    for (const b of this.bodies) if (b.z < z && (b.push || (b.mv && !b.mv.loop) || (b.mv && gone.has(b.mv.f)))) { b.px = b.ox = b.x; b.py = b.oy = b.y; b.pz = b.oz = b.z; b.p = 0; b.dir = 1; b.hold = 0 }
  }

  /** Chương 4: người giữ giờ đang bấm thì mọi thứ tự chạy đều đứng yên. */
  private frozen() { const a = this.hero(0); return this.level.ch === 3 && !!a && a.out <= 0 && a.act }
  private solidFor(b: Body, h: Hero) { return b.vis && !(b.k === 'leaf' && !h.sm) && !(b.k === 'veil' && this.level.ch === 2 && h.role === 1 && h.act) }
  private over(b: Body, x: number, z: number, r = RAD) { return Math.abs(x - b.px) < b.w / 2 + r && Math.abs(z - b.pz) < b.d / 2 + r }
  /** Mặt đất cao nhất dưới chân tại một điểm. */
  private floor(h: Hero, x: number, z: number, r = 0.1) { let y = -99; for (const b of this.bodies) if (this.solidFor(b, h) && this.over(b, x, z, r) && b.py <= h.y + 0.45 && b.py > y) y = b.py; return y }

  private move(h: Hero, i: number, dt: number) {
    const s = this.state, q = this.inp.get(h.id)!, v = this.vel[i], ch = this.level.ch
    h.em = Math.max(0, h.em - dt)
    if (h.out > 0) { if ((h.out -= dt) <= 0) this.respawn(h, i); return }
    if (q.bot || q.off) this.think(h, i, q, dt)
    const was = h.act, mate = s.heroes[1 - i]
    h.act = q.act
    if (ch >= 5 && this.power(h, i, q, mate, was)) return
    if (h.act !== was && h.act) this.ev.push('act', { x: round(h.x), y: round(h.y), z: round(h.z), a: h.role })
    const stone = ch === 0 && h.role === 1 && h.act, lamp = ch === 2 && h.role === 0 && h.act, big = ch === 5 && h.role === 0 && h.act
    const l = Math.hypot(q.mx, q.mz), k = l > 1 ? 1 / l : 1
    const sp = SPEED * (stone ? 0.34 : lamp ? 0.58 : big ? 0.62 : h.sm ? 0.82 : h.act && ch < 5 && ch !== 2 && !(ch === 3 && h.role === 1) ? 0.45 : 1)
    if (!h.fly) { v.x = damp(v.x, q.mx * k * sp, h.gr ? 16 : 7, dt); v.z = damp(v.z, q.mz * k * sp, h.gr ? 16 : 7, dt) }
    // Khi đang thổi, hút, đẩy thì cần gạt vẫn xoay được hướng nhìn.
    if (l > 0.15 && !h.fly) h.h = wrapAngle(h.h + clamp(wrapAngle(Math.atan2(q.mx, q.mz) - h.h), -13 * dt, 13 * dt))
    q.coy = h.gr ? 0.1 : q.coy - dt; q.buf -= dt
    if (q.buf > 0 && q.coy > 0 && !stone && !big) { v.cz = v.on && this.level.rides.some((r) => r.id === v.on!.id) ? (v.on.pz - v.on.oz) / dt : 0; v.y = JUMP; q.buf = q.coy = 0; h.gr = false; v.on = null; this.ev.push('jump', { x: round(h.x), y: round(h.y), z: round(h.z), a: h.role }) }
    v.y = Math.max(-26, v.y - G * dt * (stone ? 1.8 : 1))
    if (ch === 3 && h.role === 1 && h.act && v.y < -2.2) v.y = -2.2
    // Đứng trên khối đang chạy thì đi theo khối
    if (v.on && h.gr) { h.x += v.on.px - v.on.ox; h.z += v.on.pz - v.on.oz; h.y = v.on.py }
    if (!h.gr && v.cz) h.z += v.cz * dt
    const rock = ch === 0 && mate && mate.role === 1 && mate.act && mate.out <= 0
    const hits = (y: number) => this.bodies.filter((b) => this.solidFor(b, h) && this.over(b, h.x, h.z) && y < b.py - 0.02 && y + tall(h) > b.py - b.h)
    const slide = (ax: 'x' | 'z', d: number) => {
      h[ax] += d
      // Đẩy khối đá: chỉ đi tới theo rãnh, nặng nên chậm
      if (ax === 'z' && d < 0 && h.gr) for (const b of hits(h.y)) if (b.push && b.pz < h.z && b.py - h.y > 0.4) { const go = Math.min(2.6 * dt, b.pz - b.push.end); if (go > 0) { b.pz -= go; if (b.pz <= b.push.end + 1e-4) this.ev.push('press', { x: b.px, y: h.y, z: b.pz }); else if ((this.idle -= dt) < 0) { this.idle = 0.4; this.ev.push('drag', { x: round(b.px), y: round(h.y), z: round(b.pz + 1) }) } } }
      for (const b of hits(h.y)) {
        if (h.gr && b.py - h.y < 0.36) { h.y = b.py; continue }
        const c = ax === 'x' ? b.px : b.pz, w = (ax === 'x' ? b.w : b.d) / 2 + RAD
        const side = h[ax] < c ? -1 : 1
        h[ax] = c + side * (w + 0.001); v[ax] = 0
      }
      if (rock && h.y < mate.y + 1.2 && h.y > mate.y - 1.3) { const r = RAD + 0.5; if (Math.abs(h.x - mate.x) < r && Math.abs(h.z - mate.z) < r) { h[ax] = mate[ax] + Math.sign(h[ax] - mate[ax] || 1) * r; v[ax] = 0 } }
    }
    slide('x', v.x * dt); slide('z', v.z * dt)
    const oy = h.y
    h.y += v.y * dt
    const wasGr = h.gr
    h.gr = false; v.on = null
    if (v.y <= 0) {
      let best: Body | null = null
      for (const b of this.bodies) if (this.solidFor(b, h) && this.over(b, h.x, h.z, RAD * 0.7) && oy >= b.oy - 0.3 && h.y <= b.py && (!best || b.py > best.py)) best = b
      if (rock && Math.hypot(h.x - mate.x, h.z - mate.z) < 1 && oy >= mate.y + 1.1 && h.y <= mate.y + 1.25) { h.y = mate.y + 1.25; v.y = BOUNCE; this.ev.push('bounce', { x: round(h.x), y: round(h.y), z: round(h.z) }) }
      else if (best) { h.y = best.py; if (!wasGr && v.y < -7) this.ev.push('land', { x: round(h.x), y: round(h.y), z: round(h.z), a: stone ? 1 : 0 }); v.y = 0; h.gr = true; v.on = best; v.cz = 0; h.fly = false }
    } else for (const b of this.bodies) if (this.solidFor(b, h) && this.over(b, h.x, h.z, RAD * 0.6) && h.y + tall(h) > b.py - b.h && oy + tall(h) <= b.oy - b.h + 0.05) { h.y = b.py - b.h - tall(h) - 0.01; v.y = 0 }
    h.mv = Math.hypot(v.x, v.z)
    if (h.y < this.level.checks[this.cp].y - 9) this.fall(h)
  }
  /** Khả năng của hai chương sau. Trả về true nếu lượt này người chơi không tự di chuyển. */
  private power(h: Hero, i: number, q: In, mate: Hero, was: boolean) {
    const s = this.state, v = this.vel[i], at = () => ({ x: round(h.x), y: round(h.y), z: round(h.z), a: h.role }), tap = h.act && !was
    if (this.level.ch === 5) {
      if (h.role === 1) {
        // Đang chui dưới trần thấp thì chưa lớn lại được
        h.sm = h.act || (h.sm && this.bodies.some((b) => this.solidFor(b, h) && this.over(b, h.x, h.z) && b.py - b.h > h.y + 0.55 && b.py - b.h < h.y + 1.35))
        if (!h.held) return false
        if (mate.out > 0) { h.held = false; return false }
        if (q.buf > 0) { h.held = false; this.noGrab = true; v.y = JUMP; q.buf = 0; return false }
        h.x = mate.x; h.z = mate.z; h.y = mate.y + 2.1; h.h = mate.h; h.gr = false; h.mv = 0; q.buf -= 1 / 60; v.x = v.y = v.z = 0; v.on = null
        return true
      }
      if (!h.act) this.noGrab = false
      if (!mate || mate.out > 0) return false
      if (h.act && !this.noGrab && !mate.held && !mate.fly && mate.sm && Math.hypot(mate.x - h.x, mate.z - h.z) < 2 && Math.abs(mate.y - h.y) < 1.2) { mate.held = true; this.ev.push('grab', at()) }
      else if (!h.act && mate.held) {
        mate.held = false; mate.fly = true; mate.y = h.y + 2.1
        Object.assign(this.vel[1 - i], { x: Math.sin(h.h) * 9.5, y: 10, z: Math.cos(h.h) * 9.5, on: null })
        this.ev.push('throw', at())
      }
      return false
    }
    if (!tap) return false
    if (h.role === 0) {
      if (this.cool > 0 || !mate || mate.out > 0 || Math.hypot(mate.x - h.x, mate.z - h.z) > 32) return false
      this.cool = 1
      this.ev.push('swap', at()); this.ev.push('swap', { x: round(mate.x), y: round(mate.y), z: round(mate.z), a: mate.role })
      const p = { x: h.x, y: h.y, z: h.z }
      Object.assign(h, { x: mate.x, y: mate.y, z: mate.z }); Object.assign(mate, p)
      for (const [k, o] of [h, mate].entries()) { o.gr = false; Object.assign(this.vel[k ? 1 - i : i], { x: 0, y: 0, z: 0, on: null, cz: 0 }) }
      return false
    }
    const b = this.bodies.find((x) => x.k === 'ice')!, x = h.x + Math.sin(h.h) * 3.6, z = h.z + Math.cos(h.h) * 3.6
    const land = this.bodies.some((o) => o !== b && o.k !== 'wall' && this.solidFor(o, h) && this.over(o, x, z, 0) && Math.abs(o.py - h.y) < 0.5)
    b.h = land ? 1.5 : 0.5; b.vis = true; b.px = b.ox = x; b.pz = b.oz = z; b.py = b.oy = h.y + (land ? 1.5 : 0)
    for (const o of this.vel) if (o.on === b) o.on = null
    this.ev.push('ice', { x: round(x), y: round(b.py), z: round(z) })
    return false
  }

  private hitBoss() {
    const s = this.state, B = this.level.boss!, q = s.boss!
    q.hp--; this.bossHeld = 0
    // Hiệp sau đòi đúng điều kiện cũ (xe sắt) thì phải làm lại từ đầu
    this.armed = B.need[B.need.length - q.hp] !== B.need[B.need.length - q.hp - 1]
    this.ev.push('hurt', { x: B.x, y: B.y + 2.4, z: B.z, a: q.hp })
    if (q.hp > 0) return
    q.st = 0; this.flags.add(B.f); this.ev.push('down', { x: B.x, y: B.y + 1, z: B.z })
    for (const b of this.bodies) if (b.id === 'pot' + B.f) b.vis = false
  }

  /** Đoạn đuổi, bè, trùm và sân đấu nhỏ. */
  private events(dt: number) {
    const s = this.state, L = this.level, live = s.heroes.every((h) => h.out <= 0)
    if (!live && this.together()) s.chase = null
    for (const c of L.chases) {
      if (this.flags.has(c.f)) continue
      if (s.chase === null) { if (live && s.heroes.length > 1 && s.heroes.every((h) => h.z < c.z0 && h.z > c.z1 && Math.abs(h.y - c.y) < 3)) { s.chase = c.z0 + 10; this.ev.push('roar', { x: 0, y: c.y, z: c.z0 + 10 }) } continue }
      // Chỉ khối của đoạn đang ở
      if (s.chase > c.z0 + 10 || s.chase < c.z1 - 0.01 || !live) continue
      // Chạy nhanh quá thì khối vẫn bám ngay sau lưng, lúc nào cũng nhìn thấy
      s.chase = Math.max(c.z1, Math.min(s.chase - c.sp * dt, Math.max(...s.heroes.map((h) => h.z)) + 6.5))
      if (s.heroes.every((h) => h.z < c.z1 - 0.3)) { this.flags.add(c.f); s.chase = null; this.ev.push('open'); continue }
      const caught = s.heroes.find((h) => h.z > s.chase! - 0.5 && h.z < c.z0 + 12)
      if (caught) { s.chase = null; this.fall(caught) }
    }
    for (const r of L.rides) if (!this.flags.has(r.f) && live && s.heroes.length > 1 && s.heroes.every((_, i) => this.vel[i].on?.id === r.id)) { this.flags.add(r.f); this.ev.push('ride') }
    this.fight(dt)
    this.minigame(dt)
  }

  private fight(dt: number) {
    const s = this.state, B = this.level.boss, q = s.boss
    if (!B || !q || q.hp <= 0) return
    const inside = s.heroes.filter((h) => h.out <= 0 && h.z < B.z0 && h.z > B.z1)
    if (!inside.length) { q.st = 0; this.bossT = 0; return }
    const i = B.need.length - q.hp
    if (!this.waves.has(i)) { this.waves.add(i); this.level.ghosts.forEach((g, k) => { if (g.wave === i) { s.ghosts[k].on = true; this.ev.push('ghost', { x: g.x, y: g.y, z: g.z }) } }) }
    const need = B.need[i]
    if (need !== 'toss') {
      const ok = need.split('&').every((p) => { if (!p.startsWith('far:')) return this.flags.has(p); const b = this.bodies.find((x) => x.id === p.slice(4))!; return Math.abs(b.pz - b.cart!.min) < 0.2 })
      if (!ok) { this.armed = true; this.bossHeld = 0 } else if (this.armed && (this.bossHeld += dt) >= B.hold) this.hitBoss()
    } else s.heroes.forEach((h, k) => {
      const v = this.vel[k]
      if (!h.fly || q.hp !== B.need.length - i || v.y > 1 || h.y > B.y + 3.7 || Math.hypot(h.x - B.x, h.z - B.z) > 1.9) return
      this.hitBoss(); v.x *= -0.5; v.z *= -0.5; v.y = 9
    })
    if (q.hp <= 0) return
    // Trùm giẫm: vòng đỏ báo trước dưới chân một người
    if (q.st > 0) {
      if ((q.st -= dt) > 0) return
      q.st = 0; this.ev.push('slam', { x: round(q.sx), y: B.y, z: round(q.sz) })
      for (const h of inside) if (!h.held && !h.fly && Math.hypot(h.x - q.sx, h.z - q.sz) < 1.45 && Math.abs(h.y - B.y) < 1.2) this.fall(h)
    } else if ((this.bossT += dt) > 5) {
      const pick = inside.filter((h) => !h.held && !h.fly)
      const h = pick[this.slams++ % Math.max(1, pick.length)]
      this.bossT = 0
      if (h) { q.st = 1.6; q.sx = round(h.x); q.sz = round(h.z); this.ev.push('warn', { x: q.sx, y: B.y, z: q.sz }) }
    }
  }

  private minigame(dt: number) {
    const s = this.state, L = this.level
    if (s.heroes.length < 2) return
    const roles = [this.hero(0)!, this.hero(1)!]
    if (!s.mini) {
      const i = L.minis.findIndex((m, k) => !this.played.has(k) && roles.every((h) => { const p = miniPad(m, h.role); return h.out <= 0 && Math.abs(h.y - m.y) < 1 && Math.hypot(h.x - p.x, h.z - p.z) < 1.2 }))
      this.wait = i < 0 ? 0 : this.wait + dt
      if (this.wait < 1) return
      s.mini = { i, t: 20, sc: [0, 0], x: 0, z: L.minis[i].z, it: this.rand() < 0.5 ? 0 : 1 }
      this.spot(L.minis[i])
      this.cool = 1.5; this.ev.push('start')
      return
    }
    const g = s.mini, m = L.minis[g.i]
    g.t -= dt
    // Bỏ sân đi tiếp thì trận tự huỷ
    if (roles.some((h) => h.z < m.z - 9 || h.z > m.z + 12)) { s.mini = null; return }
    if (m.kind === 'stars') { const w = roles.find((h) => h.out <= 0 && Math.hypot(h.x - g.x, h.z - g.z) < 0.9); if (w) { g.sc[w.role]++; this.ev.push('coin', { x: g.x, y: m.y + 1, z: g.z, a: w.role }); this.spot(m) } }
    else if (m.kind === 'hill') {
      const inn = roles.filter((h) => h.out <= 0 && Math.hypot(h.x - g.x, h.z - g.z) < 2.2)
      if (inn.length === 1) g.sc[inn[0].role] += dt
      if (Math.ceil(g.t + dt) !== Math.ceil(g.t) && Math.ceil(g.t) % 5 === 0) this.spot(m)
    } else if (this.cool <= 0 && Math.hypot(roles[0].x - roles[1].x, roles[0].z - roles[1].z) < 1) { g.it = 1 - g.it; this.cool = 1.2; this.ev.push('tag', { x: round(roles[g.it].x), y: m.y + 1, z: round(roles[g.it].z) }) }
    if (g.t > 0) return
    if (m.kind === 'tag') g.sc[1 - g.it] = 1
    const a = Math.floor(g.sc[0]), b = Math.floor(g.sc[1])
    this.played.add(g.i); this.ev.push('mini', { x: 0, y: m.y + 1, z: m.z, a: a === b ? 2 : a > b ? 0 : 1 })
    s.mini = null
  }
  private spot(m: { z: number }) { const g = this.state.mini!; g.x = round((this.rand() - 0.5) * 15); g.z = round(m.z + (this.rand() - 0.5) * 9) }

  /** Máy chơi cùng người thật trong sân đấu nhỏ. */
  private versus(h: Hero, mate: Hero | undefined, q: In, to: (x: number, z: number, near?: number) => boolean) {
    const s = this.state, g = s.mini, other = mate && this.inp.get(mate.id)!
    if (!mate || !other || other.bot || other.off) return false
    if (g) {
      const d = Math.hypot(h.x - mate.x, h.z - mate.z)
      if (this.level.minis[g.i].kind !== 'tag') to(g.x + (h.role ? 0.3 : -0.3), g.z, 0.2)
      else if (g.it === h.role) to(mate.x, mate.z, 0.1)
      else if (d < 5) to(clamp(h.x * 2 - mate.x, -9, 9), clamp(h.z * 2 - mate.z, this.level.minis[g.i].z - 5, this.level.minis[g.i].z + 5))
      return true
    }
    const m = this.level.minis.find((m, k) => !this.played.has(k) && Math.hypot(mate.x - miniPad(m, mate.role).x, mate.z - miniPad(m, mate.role).z) < 1.2)
    if (!m) return false
    const p = miniPad(m, h.role); to(p.x, p.z)
    return true
  }

  /** Lâu không tiến thêm được gì thì hiện gợi ý. */
  private help(dt: number, hint: string) {
    const s = this.state, z = Math.min(...s.heroes.map((h) => h.z))
    this.far = Math.min(this.far, z)
    const k = `${this.cp}|${this.flags.size}|${s.stars.length}|${s.boss?.hp}|${Math.round(this.far / 4)}`
    if (k !== this.mark) { this.mark = k; this.stuck = 0 } else this.stuck += dt
    s.hint = this.stuck > 45 ? hint : ''
  }

  private fall(h: Hero) {
    if (h.out > 0) return
    const team = this.together()
    h.out = 1.3; h.act = false; h.mv = 0; h.held = h.fly = false; this.state.falls++
    this.ev.push('out', { x: round(h.x), y: round(h.y), z: round(h.z), a: h.role })
    this.ctx.vibrate(h.id, 180)
    if (team) for (const m of this.state.heroes) if (m !== h && m.out <= 0) { m.out = 1.3; m.act = false; m.mv = 0; m.held = m.fly = false; this.ev.push('pull', { x: round(m.x), y: round(m.y), z: round(m.z), a: m.role }) }
  }
  private respawn(h: Hero, i: number) {
    const c = this.level.checks[this.cp], q = this.inp.get(h.id)!
    if (i === 0 && this.together()) this.rewind()
    h.sm = h.held = h.fly = false
    h.out = 0; h.x = c.x + (h.role ? 1.4 : -1.4); h.y = c.y + 0.1; h.z = c.z; h.h = Math.PI; h.gr = false; h.act = false
    Object.assign(this.vel[i], { x: 0, y: 0, z: 0, on: null, cz: 0 })
    q.n = c.at[h.role]; q.still = 0; q.act = false
    this.ev.push('back', { x: h.x, y: h.y, z: h.z })
  }

  /** Va chạm với bẫy, sao, điểm lưu và đích. */
  private touch(dt: number) {
    const s = this.state, L = this.level
    for (const h of s.heroes) {
      if (h.out > 0 || h.held) continue
      const stone = L.ch === 0 && h.role === 1 && h.act
      for (const f of L.flames) { if (this.flags.has(f.off) || stone) continue; if (Math.abs(h.x - f.x) < 1.35 && Math.abs(h.y - f.y) < 1.6 && h.z > f.z && h.z < this.reach(f)) this.fall(h) }
      for (const [n, q] of L.spins.entries()) {
        if (this.idleSpin(q)) continue
        const dx = h.x - q.x, dz = h.z - q.z, d = Math.hypot(dx, dz)
        if (d > q.r || d < 0.9 || h.y > q.y + 0.62 || h.y < q.y - 0.5) continue
        const a = Math.atan2(dx, dz)
        if (Math.min(Math.abs(wrapAngle(a - s.spins[n])), Math.abs(wrapAngle(a - s.spins[n] - Math.PI))) * d < 0.42) this.fall(h)
      }
      if (L.ch === 4) {
        if (this.bad(h.role, h.x, h.y, h.z, 0.12)) { this.ev.push(h.role ? 'steam' : 'fizz', { x: round(h.x), y: round(h.y), z: round(h.z) }); this.fall(h) }
        for (const j of L.jets) if (j.el !== h.role && h.out <= 0 && jetOn(j, s.time) && Math.abs(h.z - j.z) < 0.75 && Math.abs(h.x - j.x) < j.w / 2 && Math.abs(h.y - j.y) < 3) this.fall(h)
        if (h.out > 0) continue
      }
      s.ghosts.forEach((g) => { if (g.on && !g.ice && !(h.role === 1 && h.act) && Math.hypot(g.x - h.x, g.z - h.z) < 0.95 && Math.abs(h.y - g.y) < 1.4) this.fall(h) })
      L.stars.forEach((q, i) => { if (!s.stars.includes(i) && (q.el ?? h.role) === h.role && Math.hypot(q.x - h.x, q.z - h.z) < 0.95 && Math.abs(q.y - h.y - 0.6) < 1.2) { s.stars.push(i); this.ev.push('star', { x: q.x, y: q.y, z: q.z, a: q.el ?? 2 }); this.ctx.sound(h.id, 'pickup') } })
    }
    const all = s.heroes.every((h) => h.out <= 0)
    for (let c = this.cp + 1; c < L.checks.length; c++) if (all && s.heroes.every((h) => h.z < L.checks[c].z + 2.6 && Math.abs(h.y - L.checks[c].y) < 2)) { this.cp = c; this.ev.push('check', { x: 0, y: L.checks[c].y, z: L.checks[c].z }) }
    const back = Math.max(...s.heroes.map((h) => h.z))
    const tip = [...L.tips].reverse().find((t) => back < t.z)
    s.tip = tip?.t ?? ''
    this.help(dt, tip?.h ?? '')
    const g = L.goal, inG = s.heroes.map((h) => h.out <= 0 && (L.ch === 4 ? Math.abs(h.x - g.x - (h.role ? 2.6 : -2.6)) < 1.5 && Math.abs(h.z - g.z) < 1.5 : Math.hypot(h.x - g.x, h.z - g.z) < 2.2) && Math.abs(h.y - g.y) < 1.5)
    s.near = clamp(s.near + (inG.every(Boolean) ? dt : -dt * 2), 0, 1)
    if (s.near >= 1) { s.phase = 'won'; s.t = 0; this.ev.push('win', { x: g.x, y: g.y, z: g.z }); this.ctx.setSave('m' + s.level, Math.max(1, s.stars.length), 'max') }
  }
  /** Lửa phun tới đâu: người đá đứng chắn thì dừng ở đó. */
  reach(f: Level['flames'][number]) {
    const B = this.hero(1), e = f.z + f.len
    return B && B.act && B.out <= 0 && this.level.ch === 0 && Math.abs(B.x - f.x) < 1 && Math.abs(B.y - f.y) < 1 && B.z > f.z ? Math.min(e, B.z) : e
  }
  private finish() {
    const s = this.state, n = s.level, tm = `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`
    this.ctx.end({
      title: n === HOME ? msg('Hai đứa đã về tới nhà!') : n === 20 ? msg('Ngôi đền đã thức giấc!') : n === 24 ? msg('Đầm nấm yên bình trở lại!') : n === LEVELS ? msg('Hai đứa đã chinh phục đỉnh tuyết!') : msg('Qua màn {0}: {1}', n, msg(levelName(n))),
      rows: s.heroes.map((h) => { const p = this.ctx.players.find((q) => q.id === h.id)!; return { id: h.id, name: p.name, color: p.color, rank: 1, detail: msg('{0}/{1} sao, {2}, ngã {3} lần', s.stars.length, this.level.stars.length, tm, s.falls) } }),
      next: n < LEVELS ? { mission: String(n + 1) } : undefined,
    })
  }

  // ---- Máy làm bạn chơi: đi theo lời giải có sẵn của màn ----
  private cond(e: string, h: Hero): boolean {
    const s = this.state, m = s.heroes.find((x) => x !== h)
    const [k, a] = e.split(':')
    const b = () => this.bodies.find((x) => x.id === a)!
    switch (k) {
      case 'at': return b().p >= 0.97 && (!b().mv?.loop || b().hold > 0.5)
      case 'low': return b().p <= 0.03 && b().hold > 0.9
      case 'mid': return Math.abs(b().p - 0.5) < 0.06
      case 'sunk': return b().p > 0.95
      case 'hand': { const n = this.nearSpin(h); return Math.abs(Math.sin(s.spins[n] ?? 0)) < 0.3 }
      case 'home': { const q = b(), c = q.cart!; return Math.abs((c.ax === 'x' ? q.px : q.pz) - c.home) < 0.08 }
      case 'end': { const q = b(), c = q.cart!; return Math.abs((c.ax === 'x' ? q.px : q.pz) - (c.home === c.max ? c.min : c.max)) < 0.1 }
      case 'on': { const k = s.heroes.findIndex((x) => x !== h); return k >= 0 && this.vel[k].on?.id === a && Math.hypot(m!.x - b().px, m!.z - b().pz) < 0.7 }
      case 'open': return b().px < -2.9
      case 'past': return !!m && m.out <= 0 && m.gr && m.z < Number(a) - 0.4
      case 'stone': return !!m && m.act && m.gr && m.mv < 0.3 && m.z < h.z - 1
      case 'near': return !!m && m.out <= 0 && Math.hypot(m.x - h.x, m.z - h.z) < 2.6
      case 'pushed': return Math.abs(b().pz - b().push!.end) < 0.02
      case 'p0': return b().p <= 0.01
      case 'p1': return b().p >= 0.99
      case 'pool': return s.pools[Number(a)] === h.role && e.endsWith(String(h.role))
      case 'jet': return jetRest(this.level.jets[Number(a)], s.time) > 1
      case 'lit': return !!m && m.act
      case 'carry': return !!m && m.held
      case 'carried': return h.held
      case 'thrown': return !!m && !m.held
      case 'me': return h.gr && h.z < Number(a)
      case 'back': return h.z > Number(a)
      case 'out': return h.x < Number(a)
      case 'block': { const b = this.bodies.find((x) => x.k === 'ice')!; return b.vis && Math.abs(b.pz - Number(a)) < 1.2 }
      case 'caged': return !!m && m.gr && m.mv < 1 && Math.hypot(m.x - 5, m.z - Number(a)) < 0.6
      case 'boss': return !!s.boss && this.level.boss!.need.length - s.boss.hp >= Number(a)
      default: return this.flags.has(e)
    }
  }
  private think(h: Hero, i: number, q: In, dt: number) {
    const s = this.state, steps = this.level.steps[h.role], m = s.heroes[1 - i]
    q.mx = q.mz = 0; q.act = false
    const hp = s.boss?.hp ?? 0, done = s.boss ? this.level.boss!.need.length - hp : 0
    while (steps[q.n]?.till !== undefined && done >= steps[q.n].till!) { q.n++; q.still = 0 }
    const st: Step | undefined = steps[q.n]
    if (!st) return
    const to = (x: number, z: number, near = 0.3) => { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < near) return true; const k = Math.min(1, d * 1.6 + 0.25) / d; q.mx = dx * k; q.mz = dz * k; return false }
    if (this.versus(h, m, q, to)) return
    // Trùm sắp giẫm chỗ này thì né ra, đang bế bạn thì vẫn giữ
    if (s.boss && s.boss.st > 0 && s.boss.st < 1.25) {
      const dx = h.x - s.boss.sx, dz = h.z - s.boss.sz, d = Math.hypot(dx, dz)
      if (d < 1.9) { const ex = d > 0.1 ? dx / d : h.x > 0 ? -1 : 1, ez = d > 0.1 ? dz / d : 0; q.act = h.act; q.mx = ex; q.mz = ez; this.hop(h, i, q); return }
    }
    if ('use' in st) {
      const a = Math.atan2(st.use[0] - h.x, st.use[1] - h.z)
      if (h.act) { q.n++; q.still = 0 } else if (Math.abs(wrapAngle(a - h.h)) > 0.08) { q.mx = Math.sin(a) * 0.2; q.mz = Math.cos(a) * 0.2 } else q.act = true
    } else if ('go' in st) {
      q.act = !!st.act
      if (to(...st.go) && h.gr) { q.n++; q.still = 0; return }
      this.hop(h, i, q)
      q.still += dt
      // Kẹt quá lâu (người kia làm khác lời giải) thì nhảy lại từ điểm lưu gần nhất.
      if (q.still > 18) { q.still = 0; q.n = this.level.checks[this.cp].at[h.role] }
    } else if ('hold' in st) {
      if (this.cond(st.hold, h)) { q.n++; q.still = 0; return }
      if (st.act !== false) q.act = true
      // Vừa né trùm xong thì quay về đúng chỗ
      if (s.boss && s.boss.hp > 0 && !h.held && h.z < this.level.boss!.z0) { let k = q.n - 1; while (k >= 0 && !('go' in steps[k])) k--; const p = steps[k]; if (p && 'go' in p && Math.hypot(p.go[0] - h.x, p.go[1] - h.z) > 0.8 && Math.hypot(p.go[0] - h.x, p.go[1] - h.z) < 5) { to(...p.go); this.hop(h, i, q); return } }
      if (st.face) { const a = Math.atan2(st.face[0] - h.x, st.face[1] - h.z); if (Math.abs(wrapAngle(a - h.h)) > 0.12) { q.mx = Math.sin(a) * 0.2; q.mz = Math.cos(a) * 0.2 } }
      else if (st.act === false) { const p = steps[q.n - 1]; if (p && 'go' in p && h.gr && !this.vel[i].cz && !this.vel[i].on?.mv && !this.vel[i].on?.cart) to(...p.go, 0.35) }
      this.dodge(h, q)
      // Đang đi bè: xà tới gần thì nhảy
      const on = this.vel[i].on
      if (on && h.gr && this.level.rides.some((r) => r.id === on.id) && this.level.solids.some((b) => b.k === 'beam' && h.z - b.z > 0 && h.z - b.z < 1.15)) q.buf = 0.1
    } else if ('flip' in st) {
      if (this.flags.has(st.flip) === st.v) { q.n++; q.still = 0; return }
      q.act = Math.floor(s.time * 4) % 2 === 0
    } else if ('shove' in st) {
      const b = this.bodies.find((x) => x.id === st.shove)!
      if (this.cond('pushed:' + st.shove, h)) { q.n++; q.still = 0; return }
      to(b.px, b.pz - 3)
    } else if ('follow' in st) {
      if (this.cond(st.until, h)) { q.n++; return }
      if (m && m.out <= 0 && Math.hypot(m.x - h.x, m.z - h.z) > st.follow) to(m.x, m.z + st.follow * 0.8, 0.12)
    } else {
      if (this.cond(st.hunt, h)) { q.n++; return }
      const g = s.ghosts.filter((x) => x.on && x.ice && Math.abs(x.z - h.z) < 18).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]
      q.act = true
      if (g) to(g.x, g.z, 0.2); else if (m && Math.hypot(m.x - h.x, m.z - h.z) > 2) to(m.x + 1, m.z + 1)
    }
  }
  private idleSpin(p: { off: string; wave?: number }) { return this.flags.has(p.off) || (p.wave !== undefined && p.wave !== this.level.boss!.need.length - this.state.boss!.hp) }
  /** Thanh quay gần người này nhất. */
  private nearSpin(h: Hero) { let best = 0, d = 1e9; this.level.spins.forEach((p, i) => { const k = Math.hypot(p.x - h.x, p.z - h.z); if (!this.idleSpin(p) && k < d) { d = k; best = i } }); return best }
  private dodge(h: Hero, q: In) {
    if (this.frozen()) return
    for (const [n, p] of this.level.spins.entries()) {
      if (this.idleSpin(p) || !h.gr) continue
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz)
      if (d > p.r + 0.4 || d < 0.6) continue
      const a = Math.atan2(dx, dz)
      for (const o of [0, Math.PI]) { const g = wrapAngle(a - this.state.spins[n] - o); if (g > 0 && g / p.sp < 0.24) q.buf = 0.1 }
    }
  }
  private hop(h: Hero, i: number, q: In) {
    this.dodge(h, q)
    if (!h.gr) return
    const l = Math.hypot(q.mx, q.mz)
    if (l < 0.1) return
    const dx = q.mx / l, dz = q.mz / l
    const gap = this.floor(h, h.x + dx * 0.55, h.z + dz * 0.55) < h.y - 0.6
    const wall = this.bodies.some((b) => this.solidFor(b, h) && b.py > h.y + 0.36 && b.py < h.y + 2 && b.py - b.h < h.y + 1 && this.over(b, h.x + dx * 0.8, h.z + dz * 0.8, 0.2))
    const m = this.state.heroes[1 - i], rock = m && this.level.ch === 0 && m.role === 1 && m.act && Math.abs(h.y - m.y) < 0.5 && Math.hypot(m.x - h.x, m.z - h.z) < 2.1 && (m.x - h.x) * dx + (m.z - h.z) * dz > 0
    // Chương 5: thấy hồ có hại ngay trước mặt thì nhảy
    const pit = this.level.ch === 4 && this.bad(h.role, h.x + dx * 0.6, h.y, h.z + dz * 0.6)
    if (gap || wall || rock || pit) q.buf = 0.1
  }
}
