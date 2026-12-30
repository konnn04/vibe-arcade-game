import { clamp, damp, EventLog, lerpAngle, msg, pick, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng } from '@arcade/sdk'
import { Bombs, FIRE, GRAV, LOB, loft, SMOKE, veiled, type Field, type Lob } from '../fps/bombs'
import { goalText, MISSIONS, missionOf, type Goal, type Mission, type Move } from './campaign'
import { ARMS, FLAME, LIKE, PISTOL, TOAD } from './guns'
import { AREA, levelOf, SAFE, spawnsOf, type Area, type Level } from './levels'
import { eventOf, PERK_IDS, PERKS, type Perk } from './perks'
import { camPose, FAR, gap, Nav, ringOf, Space, type Block, type Body } from './world'

export type ZKind = 'walk' | 'run' | 'brute' | 'spit' | 'boss' | 'bomb' | 'armor' | 'leap' | 'nest'
/** gun: g là loại súng. Còn lại nhặt là vào túi. */
export type Loot = 'gun' | 'ammo' | 'med' | 'frag' | 'fire' | 'smoke' | 'drink'
export interface Hero {
  id: string; x: number; y: number; z: number; yaw: number; pitch: number; hp: number; st: 'up' | 'down' | 'dead'; bleed: number; rev: number; kills: number; saves: number; inv: number; mv: number
  /** Súng đang cầm, đạn trong băng, đạn dự trữ, đã nạp được mấy phần. */ g: number; mag: number; res: number; load: number
  /** Lựu đạn, bom lửa, bom khói; đang chọn quả nào; số túi cứu thương; đã băng được mấy phần. */ b: number[]; bk: number; kit: number; heal: number
  /** Đang leo cửa sổ. */ va: number; /** Con đang đè lên người. */ pin: number; fast: number
}
export interface Zed { id: number; k: ZKind; x: number; y: number; z: number; h: number; hp: number; atk: number; sp: number; /** 1 là đang ngủ gật. */ sl: number; va: number }
export interface Proj { id: number; k: 'nade' | 'acid' | 'rocket'; x: number; y: number; z: number }
export interface Drop { id: number; k: Loot; g: number; x: number; y: number; z: number }
/** mission 0 là chế độ sinh tồn. wave là chặng đang chơi hoặc số đợt. */
export interface ZombieGame {
  mission: number; lives: number; goal: Goal | null; task: number; phase: 'intro' | 'rest' | 'wave' | 'won' | 'lost'; wave: number; waves: number; timer: number; left: number; time: number
  heroes: Hero[]; zeds: Zed[]; projs: Proj[]; drops: Drop[]; lob: Lob[]; field: Field[]; open: number[]; cart: { x: number; z: number } | null; crate: { x: number; y: number; z: number } | null; ev: GameEvent[]
}
export const ZED: Record<ZKind, { hp: number; sp: number; dmg: number; r: number; h: number; reach: number; cd: number }> = {
  walk: { hp: 62, sp: 2, dmg: 10, r: 0.42, h: 1.8, reach: 1.25, cd: 0.9 },
  run: { hp: 40, sp: 4.4, dmg: 8, r: 0.38, h: 1.65, reach: 1.2, cd: 0.7 },
  spit: { hp: 75, sp: 1.8, dmg: 12, r: 0.5, h: 1.8, reach: 11, cd: 2.6 },
  brute: { hp: 460, sp: 1.8, dmg: 28, r: 0.85, h: 2.9, reach: 2, cd: 1.4 },
  boss: { hp: 1700, sp: 2.2, dmg: 34, r: 1.3, h: 4.3, reach: 2.9, cd: 1.3 },
  bomb: { hp: 85, sp: 3.1, dmg: 30, r: 0.5, h: 1.8, reach: 1.7, cd: 1 },
  armor: { hp: 230, sp: 2.2, dmg: 16, r: 0.46, h: 1.9, reach: 1.3, cd: 0.9 },
  leap: { hp: 130, sp: 3.4, dmg: 7, r: 0.45, h: 1.5, reach: 1.2, cd: 0.8 },
  nest: { hp: 420, sp: 0, dmg: 0, r: 0.9, h: 1.3, reach: 0, cd: 9 },
}
interface Jump { t: number; T: number; fx: number; fz: number; tx: number; tz: number; y: number }
interface HP {
  mx: number; my: number; ax: number; ay: number; fire: boolean; tap: boolean; cd: number; gy: number; gp: number; gInit: boolean; bot: boolean; auto: boolean; c: Record<string, number>; do: Set<string>
  main: { g: number; mag: number; res: number } | null; pmag: number; load: number; heal: number; shove: number; vy: number; jump: Jump | null; press: number
  field: Int16Array; think: number; goal: Body | null; hurt: number; calm: number; far: number; near: Drop | null; gone: number; free: number; /** Món đồ máy đang nhắm, từ lúc nào, và những món với không tới. */ eye: number; eyeT: number; bad: Set<number>
}
interface ZP { vy: number; jump: Jump | null; press: number; cool: number; pin: string; stun: number; born: number }
interface PP { vx: number; vy: number; vz: number; life: number; owner: string }
const SPEED = 5.3, MAX_ALIVE = 48, GOAL_R = 4.2, RELIC = 1.25
const KEYS = ['n', 'r', 's', 'h', 'e', 'p'] as const

export class ZombieSim implements GameHost<ZombieGame> {
  state: ZombieGame
  readonly lv: Level
  readonly sp: Space
  readonly nav: Nav
  private flow: Int16Array
  private flowT = 0
  private p = new Map<string, HP>()
  private zp = new Map<number, ZP>()
  private pp = new Map<number, PP>()
  private ev = new EventLog()
  private r: Rng
  private ids = 0
  private toSpawn: ZKind[] = []
  private spawnT = 0
  private dropT = 9
  private endT = 0
  private perks = new Map<string, Partial<Record<Perk, number>>>()
  private offers = new Map<string, Perk[]>()
  private seq = 0
  private tps: boolean
  private hard: number
  private crew: number
  private m: Mission | null
  private boss = { t: 5, mode: '' as Move | '', left: 0, dx: 0, dz: 0, i: 0 }
  private bossMax = 1
  /** Nhịp đàn: lúc yên, lúc cả bầy tràn tới. */
  private mood = { t: 20, special: 18, horde: 0 }
  private bombs: Bombs
  private gift = false
  private cp: Body

  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.lv = levelOf(ctx.options)
    this.sp = new Space(this.lv)
    this.nav = new Nav(this.sp)
    this.flow = this.nav.make()
    this.m = missionOf(ctx.options)
    this.cp = this.lv.start
    this.tps = ctx.options.cam !== 'shared'
    this.hard = { easy: 0.7, mid: 1, hard: 1.4 }[ctx.options.level] ?? 1
    this.crew = ctx.players.length
    this.bombs = new Bombs(() => this.sp, (k, q) => {
      if (k === 'bounce') return
      this.ev.push('burst', { x: q.x, y: q.y, z: q.z, a: q.k })
      if (q.k === SMOKE) for (const z of this.state.zeds) if (Math.hypot(z.x - q.x, z.z - q.z) < 4) this.unpin(z)
    }, 1)
    this.state = { mission: this.m ? MISSIONS.indexOf(this.m) + 1 : 0, lives: ctx.options.level === 'hard' ? 2 : 3, goal: null, task: 0, phase: this.m ? 'intro' : 'rest', wave: this.m ? 1 : 0, waves: this.m?.legs.length ?? (Number(ctx.options.waves ?? 5) || 0), timer: this.m ? 9 : 6, left: 0, time: 0, heroes: [], zeds: [], projs: [], drops: [], lob: [], field: [], open: [], cart: null, crate: null, ev: this.ev.list }
    ctx.players.forEach((pl, i) => {
      const h: Hero = { id: pl.id, ...this.stand(i), yaw: Math.PI, pitch: 0, hp: 100, st: 'up', bleed: 0, rev: 0, kills: 0, saves: 0, inv: 0, mv: 0, g: PISTOL, mag: ARMS[PISTOL].mag, res: 0, load: 0, b: [1, 0, 0], bk: 0, kit: 1, heal: 0, va: 0, pin: 0, fast: 0 }
      this.state.heroes.push(h)
      this.p.set(pl.id, { mx: 0, my: 0, ax: 0, ay: 0, fire: false, tap: false, cd: 0, gy: 0, gp: 0, gInit: false, bot: pl.bot, auto: false, c: {}, do: new Set(), main: null, pmag: ARMS[PISTOL].mag, load: 0, heal: 0, shove: 0, vy: 0, jump: null, press: 0, field: this.nav.make(), think: this.r(), goal: null, hurt: 0, calm: 0, far: 0, near: null, gone: 0, free: 0, eye: 0, eyeT: 0, bad: new Set() })
      if (this.m && this.m.lv > 2) this.arm(h, pick(this.r, this.m.lv > 6 ? [1, 8, 9, 7] : [0, 2, 1]))
    })
    if (this.m) this.stock(this.lv.start)
    else { const l = shuffle(this.r, this.guns(1)); for (let i = 0; i < Math.min(8, this.crew + 1); i++) { const a = (i / Math.min(8, this.crew + 1)) * 6.28 + 0.6, o = { x: this.cp.x + Math.sin(a) * 4.6, y: 0, z: this.cp.z + Math.cos(a) * 4 }; this.sp.push(o, 0.6); this.state.drops.push({ id: ++this.ids, k: 'gun', g: l[i % l.length], x: round(o.x), y: 0, z: round(o.z) }) } }
  }
  private stand(i: number): Body { const n = this.ctx.players.length, a = (i / n) * 6.28, o = { x: this.cp.x + Math.sin(a) * 2.4, y: this.cp.y, z: this.cp.z + Math.cos(a) * 1.6 }; this.sp.push(o, 0.45); return o }

  input(id: string, d: any) {
    const p = this.p.get(id), h = this.hero(id)
    if (!p || !h || p.bot || !d) return
    if (typeof d.u === 'string') { const [q, k] = d.u.split(':'); if (Number(q) === this.seq && k) this.choose(id, k as Perk) }
    const n = (v: any) => clamp(Number(v) || 0, -1, 1)
    p.mx = n(d.mx); p.my = n(d.my); p.ax = n(d.ax); p.ay = n(d.ay)
    if (d.f && !p.fire) p.tap = true
    p.fire = !!d.f
    for (const k of KEYS) { const c = Number(d[k]) || 0; if (c > (p.c[k] ?? 0)) p.do.add(k); p.c[k] = c }
    const bk = Number(d.k) || 0
    if (bk >= 0 && bk < 3 && bk !== p.c.k) { p.c.k = bk; h.bk = bk }
    // Góc xoay cộng dồn: gói mất không làm lệch tâm ngắm.
    const gy = Number(d.gy) || 0, gp = Number(d.gp) || 0
    if (p.gInit && this.tps && h.st === 'up' && Math.abs(gy - p.gy) < 2) { h.yaw = wrapAngle(h.yaw - (gy - p.gy)); h.pitch = clamp(h.pitch + gp - p.gp, -0.9, 0.7) }
    p.gy = gy; p.gp = gp; p.gInit = true
  }
  private hero(id: string) { return this.state.heroes.find((x) => x.id === id) }
  private perk(id: string, k: Perk) { return this.perks.get(id)?.[k] ?? 0 }
  private maxBomb(id: string) { return 2 + this.perk(id, 'bomb') }
  private resOf(id: string, g: number) { return Math.round(ARMS[g].res * (1 + this.perk(id, 'pack') * 0.4)) }
  /** Mời mỗi người ba kỹ năng; hết giờ nghỉ mà chưa chọn thì máy bốc hộ. */
  private offer() { this.seq++; this.offers.clear(); for (const h of this.state.heroes) { const l = PERK_IDS.filter((k) => this.perk(h.id, k) < PERKS[k].max && (k !== 'medic' || this.crew > 1)); if (l.length) this.offers.set(h.id, shuffle(this.r, l).slice(0, 3)) } }
  private choose(id: string, k: Perk) {
    if (!this.offers.get(id)?.includes(k)) return
    this.offers.delete(id)
    this.perks.set(id, { ...this.perks.get(id), [k]: this.perk(id, k) + 1 })
    this.tell(id, 40, 'item')
  }
  setOnline(id: string, on: boolean) { const p = this.p.get(id); if (p) { p.auto = !on; p.gInit = false; p.mx = p.my = p.ax = p.ay = 0; p.fire = false } }
  hud(id: string) {
    const h = this.hero(id), p = this.p.get(id)
    if (!h || !p) return null
    const s = this.state
    return {
      pick: this.offers.has(id) ? { seq: this.seq, left: Math.ceil(s.timer), offers: this.offers.get(id)!.map((k) => ({ k, n: this.perk(id, k) })) } : null, perks: this.perks.get(id) ?? {},
      goal: this.m && s.phase === 'wave' ? goalText(this.m, s.wave - 1, s.task, s.goal) : null, hp: Math.ceil(h.hp), st: h.st, g: h.g, mag: h.mag, cap: ARMS[h.g].mag, res: h.res, alt: p.main ? (h.g === PISTOL ? p.main.g : PISTOL) : -1, load: round(h.load, 10), b: h.b, bk: h.bk, kit: h.kit, heal: round(h.heal, 10),
      near: p.near && p.near.k === 'gun' ? p.near.g : -1, kills: h.kills, wave: s.wave, waves: s.waves, phase: s.phase, rev: Math.round(h.rev * 10), bleed: Math.ceil(h.bleed), pin: !!h.pin,
    }
  }
  snapshot(): ZombieGame {
    const s = this.state
    return {
      ...s, goal: s.goal && { ...s.goal, x: round(s.goal.x), z: round(s.goal.z), v: round(s.goal.v), hp: round(s.goal.hp) }, timer: round(s.timer, 10), time: round(s.time), ev: this.ev.list.slice(-22),
      heroes: s.heroes.map((h) => ({ ...h, x: round(h.x), y: round(h.y), z: round(h.z), yaw: round(h.yaw, 1000), pitch: round(h.pitch, 1000), hp: Math.ceil(h.hp), mv: round(h.mv, 10), bleed: round(h.bleed, 10), rev: round(h.rev), load: round(h.load), heal: round(h.heal), fast: round(h.fast, 10), inv: 0 })),
      zeds: s.zeds.map((z) => ({ ...z, x: round(z.x), y: round(z.y), z: round(z.z), h: round(z.h), hp: Math.ceil(z.hp), atk: round(z.atk), sp: round(z.sp, 10) })),
      projs: s.projs.map((q) => ({ ...q, x: round(q.x), y: round(q.y), z: round(q.z) })),
    }
  }

  step(dt: number) {
    const s = this.state
    s.time += dt
    if (s.phase === 'won' || s.phase === 'lost') { if ((this.endT += dt) > 3.5 && this.endT < 1000) { this.endT = 1000; this.finish() } }
    else if (this.m) this.campaign(this.m, dt)
    else this.waves(dt)
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.3; const up = s.heroes.filter((h) => h.st === 'up'); const q = this.target(); this.nav.field([...(up.length ? up : s.heroes), ...(q ? ringOf(q.x, q.z, Math.max(q.w, q.d) / 2 + 1).map((o) => ({ ...o, y: 0 })) : [])], this.flow, 130) }
    for (const h of s.heroes) this.move(h, dt)
    this.apart()
    this.bombs.step(dt, s.time); Object.assign(s, this.bombs.snap())
    this.zeds(dt)
    this.projs(dt)
    this.loot(dt)
    if ((s.phase === 'wave' || s.phase === 'rest') && (s.heroes.every((h) => h.st !== 'up') || (s.goal?.k === 'defend' && s.goal.hp <= 0))) this.wiped()
  }
  private door(id: number, open: boolean) {
    if (!id || this.sp.open.has(id) === open) return
    open ? this.sp.open.add(id) : this.sp.open.delete(id)
    this.state.open = [...this.sp.open]
    this.nav.build(); this.flowT = 0
    for (const p of this.p.values()) p.think = 0
    const [x, z] = this.lv.gates[id - 1]
    this.ev.push('gate', { x, z, a: open })
  }
  private wiped() {
    const s = this.state
    if (!this.m || s.lives <= 0) { s.phase = 'lost'; this.ev.push('lost'); return }
    // Còn lượt thì cả đội đứng dậy trong nhà an toàn và đi lại chặng đang dở.
    s.lives--
    s.zeds = []; s.projs = []; s.drops = []; s.crate = null; s.cart = null; this.zp.clear(); this.pp.clear(); this.bombs.clear(); this.toSpawn = []; this.sp.live = []
    const a = this.area
    this.door(a.inDoor, false); this.door(a.outDoor, false)
    s.goal = null; s.task = 0; s.phase = 'rest'; s.timer = 6
    s.heroes.forEach((h, i) => {
      Object.assign(h, this.stand(i), { hp: 100, st: 'up', rev: 0, inv: 3, pin: 0, va: 0, heal: 0, load: 0, kit: Math.max(1, h.kit) })
      h.b[0] = Math.max(1, h.b[0])
      const p = this.p.get(h.id)!; p.jump = null; p.load = p.heal = 0
      if (!p.main) this.arm(h, pick(this.r, [0, 2])); else { p.main.res = Math.max(p.main.res, this.resOf(h.id, p.main.g) >> 1); this.hold(h, p) }
    })
    this.stock(this.cp)
    this.ev.push('retry', { a: s.lives })
  }
  /** Cầm lên một khẩu mới, đầy đạn. */
  private arm(h: Hero, g: number, mag = ARMS[g].mag, res = this.resOf(h.id, g)) { const p = this.p.get(h.id)!; p.main = { g, mag, res }; h.g = g; p.load = 0; this.hold(h, p) }
  private hold(h: Hero, p: HP) { if (h.g !== PISTOL && !p.main) h.g = PISTOL; if (h.g === PISTOL) { h.mag = p.pmag; h.res = 0 } else { h.g = p.main!.g; h.mag = p.main!.mag; h.res = p.main!.res } h.load = p.load > 0 ? 1 - p.load / ARMS[h.g].load : 0 }
  /** Vật đang phải bảo vệ, zombie cũng tấn công nó. */
  private target(): Block | null { const g = this.state.goal; return g?.k === 'defend' ? this.lv.blocks.find((q) => q.k === 'prop' && q.x === g.x && q.z === g.z) ?? null : null }
  private get area(): Area { return this.lv.areas[Math.min(this.state.wave, this.lv.areas.length) - 1] }

  // ───── Chiến dịch: một bản đồ dài, mỗi chặng kết thúc ở nhà an toàn ─────
  private campaign(m: Mission, dt: number) {
    const s = this.state, a = this.area, leg = m.legs[s.wave - 1]
    if (s.phase === 'intro' || s.phase === 'rest') {
      s.timer -= dt
      for (const [id, l] of this.offers) { const p = this.p.get(id)!; if (s.timer <= 0 || ((p.bot || p.auto) && s.timer < 20)) this.choose(id, pick(this.r, l)) }
      if (s.phase === 'rest' && this.seq && !this.offers.size) s.timer = Math.min(s.timer, 4)
      if (s.timer > 0) return
      s.phase = 'wave'; s.task = 0
      this.door(a.inDoor, true)
      this.settle(m, a)
      this.begin(m)
      return
    }
    const st = leg.tasks[s.task], g = s.goal!, up = s.heroes.filter((h) => h.st === 'up')
    const inside = up.filter((h) => Math.abs(h.y - g.y) < 1.6 && Math.hypot(h.x - g.x, h.z - g.z) < g.r).length
    let done = false
    const busy = st.k === 'hold' ? (g.v > 0 ? 1.1 : 0) : st.k === 'defend' ? 1.35 : st.k === 'escort' ? 0.9 : st.k === 'boss' ? (this.crew < 3 ? 0.3 : 0.5) : st.k === 'reach' && st.rush ? 1.5 : 0
    this.direct(dt, m.lv + (s.wave - 1) * 0.6, busy)
    if (st.k === 'hold') {
      g.v = clamp(g.v + (inside ? (dt * Math.min(1.25, 0.7 + inside * 0.15)) / st.sec : (-dt * 0.25) / st.sec), 0, 1); done = g.v >= 1
      if (g.v > 0.4) this.supply(g)
    } else if (st.k === 'defend') { g.v = Math.min(1, g.v + dt / st.sec); done = g.v >= 1; if (g.v > 0.4) this.supply(g) }
    else if (st.k === 'fetch') {
      g.items = g.items.filter((it) => { const h = up.find((o) => Math.abs(o.y - it.y) < 1.5 && Math.hypot(o.x - it.x, o.z - it.z) < 1.6); if (!h) return true; g.n++; this.ev.push('got', { x: it.x, y: it.y, z: it.z, a: h.id }); this.tell(h.id, 60, 'pickup'); return false })
      done = !g.items.length
    } else if (st.k === 'nest') { const l = s.zeds.filter((z) => z.k === 'nest'); if (g.max - l.length > g.n) this.ev.push('nest', { a: l.length }); g.n = g.max - l.length; g.items = l.map((z) => ({ id: z.id, x: round(z.x), y: z.y, z: round(z.z) })); done = !l.length }
    else if (st.k === 'escort') {
      const [from, to] = a.lane, near = up.filter((h) => Math.hypot(h.x - g.x, h.z - g.z) < 6.5).length, block = s.zeds.filter((z) => !z.sl && Math.hypot(z.x - g.x, z.z - g.z) < 4).length
      if (near) g.z = Math.max(to, g.z - dt * Math.min(1.5, 0.95 + near * 0.12) * (block > 3 ? 0.25 : 1))
      g.v = (from - g.z) / (from - to); s.cart = { x: g.x, z: round(g.z) }; this.sp.live[0].z = g.z; done = g.v >= 1
      if (g.v > 0.5) this.supply({ x: g.x + 5, z: g.z })
    } else if (st.k === 'boss') { const z = s.zeds.find((q) => q.k === 'boss'); if (z) { g.x = z.x; g.y = z.y; g.z = z.z; if (z.hp < this.bossMax * 0.5) this.supply({ x: a.posts[0].x, z: a.posts[0].z }) } else done = true }
    else {
      const q = a.safe, last = s.wave === s.waves, home = up.filter((h) => h.y < 1.6 && Math.abs(h.x - q.x) < q.w / 2 && Math.abs(h.z - q.z) < q.d / 2).length
      g.v = home ? Math.min(1, g.v + dt / (home === up.length ? 1.2 : home * 2 >= up.length ? 12 : 30)) : Math.max(0, g.v - dt / 6); done = g.v >= 1
      if (done && !last) return this.shelter(a)
    }
    s.left = s.zeds.length
    if (!done) return
    if (s.task + 1 < leg.tasks.length) { this.regroup(); s.task++; this.ev.push('done'); this.begin(m); return }
    s.goal = null; s.phase = 'won'; s.zeds = []; this.ev.push('won'); this.ctx.setSave('c' + s.mission, Math.max(1, 3 + s.lives - (this.ctx.options.level === 'hard' ? 2 : 3)), 'max')
  }
  /** Cả đội đã vào nhà an toàn: đóng cửa, hồi sức, chọn kỹ năng, lấy đồ. */
  private shelter(a: Area) {
    const s = this.state
    this.cp = { x: a.safe.x, y: 0, z: a.safe.z }
    s.heroes.forEach((h, i) => { const p = this.p.get(h.id)!; if (h.st !== 'up' || Math.abs(h.x - a.safe.x) > a.safe.w / 2 - 0.4 || Math.abs(h.z - a.safe.z) > a.safe.d / 2 - 0.4 || h.y > 1.6) { Object.assign(h, this.stand(i)); p.jump = null; h.va = 0 } })
    this.regroup(true)
    this.door(a.outDoor, false)
    s.zeds = []; s.projs = []; s.drops = []; s.cart = null; s.crate = null; s.goal = null; this.zp.clear(); this.pp.clear(); this.bombs.clear(); this.toSpawn = []; this.sp.live = []
    this.ev.push('safe', { a: s.wave }); s.wave++; s.task = 0; s.phase = 'rest'; s.timer = 25
    this.stock(this.cp); this.offer()
  }
  /** Đồ tiếp tế trong nhà an toàn: đủ đạn, thuốc, và hai khẩu súng để đổi. */
  private stock(at: Body) {
    const lv = (this.m?.lv ?? 1) + this.state.wave, put = (k: Loot, x: number, z: number, g = -1) => this.state.drops.push({ id: ++this.ids, k, g, x: round(at.x + x), y: 0, z: round(at.z + z) })
    const n = Math.ceil(this.crew / 2)
    for (let i = 0; i < n; i++) { put('ammo', -4.6 + i * 0.9, 2.6); if (i < 3) put('med', 2.6 + i * 0.9, 2.6) }
    put('frag', -3, -2.9); put(this.r() > 0.5 ? 'fire' : 'smoke', 3, -2.9)
    const l = shuffle(this.r, this.guns(lv)); put('gun', -4.3, 0.2, l[0]); put('gun', 3.4, 0.2, l[1])
  }
  private guns(lv: number) { return ARMS.map((_, i) => i).filter((i) => i !== PISTOL && ARMS[i].tier <= (lv < 3 ? 1 : lv < 7 ? 2 : 3) && (lv < 7 || ARMS[i].tier > 1)) }
  /** Đầu chặng: rải đồ trong phòng, thả zombie ngủ gật khắp nhà và phố. */
  private settle(m: Mission, a: Area) {
    const s = this.state, lv = m.lv + s.wave
    const rooms = shuffle(this.r, a.rooms), out = shuffle(this.r, a.open)
    rooms.slice(0, Math.min(rooms.length, 9 + this.crew)).forEach((q, i) => {
      const k: Loot = i % 4 === 0 ? 'gun' : pick(this.r, ['ammo', 'ammo', 'med', 'frag', 'fire', 'smoke', 'drink'] as const)
      this.spawnLoot(k, q)
    })
    const n = Math.round(Math.min(26, 11 + lv * 0.7 + this.crew * 1.4) * (0.75 + 0.25 * this.hard)), spots = [...rooms, ...rooms, ...out, ...out]
    for (let i = 0; i < n; i++) { const q = spots[i % spots.length], z = this.birth(this.r() < 0.22 ? 'run' : 'walk', q, lv); if (z) z.sl = 1 }
    this.mood = { t: 16 + this.r() * 8, special: 14, horde: 0 }
  }
  private begin(m: Mission) {
    const s = this.state, a = this.area, st = m.legs[s.wave - 1].tasks[s.task]
    const g: Goal = { k: st.k, x: 0, y: 0, z: 0, r: GOAL_R, v: 0, hp: 1, n: 0, max: 0, items: [] }
    this.gift = false
    if (st.k === 'hold' || st.k === 'defend') { const q = a.posts[st.at]; g.x = q.x; g.z = q.z; if (st.k === 'defend') g.r = 7 }
    if (st.k === 'fetch' || st.k === 'nest') {
      // Chọn phòng cách xa nhau, ưu tiên khác nhà
      const l = shuffle(this.r, a.rooms), got: Body[] = []
      for (const min of [12, 7, 3]) for (const q of l) if (got.length < st.n && got.every((o) => Math.hypot(o.x - q.x, o.z - q.z) + Math.abs(o.y - q.y) * 2 > min)) got.push(q)
      if (st.k === 'fetch') g.items = got.map((q) => ({ id: ++this.ids, x: q.x, y: q.y, z: q.z })); else for (const q of got) this.birth('nest', q, m.lv, 0)
      g.max = got.length
    }
    if (st.k === 'escort') { g.z = a.lane[0]; g.r = 6.5; this.sp.live = [{ k: 'prop', x: 0, z: g.z, w: 2.6, d: 6, h: 2.6, y: 0, b: -1, door: 0 }]; s.cart = { x: 0, z: g.z }; for (const h of s.heroes) this.sp.push(h, 0.45) }
    if (st.k === 'boss') { const q = a.open[0]; this.birth('boss', q, m.lv + s.wave, 0); this.boss = { t: 5, mode: '', left: 0, dx: 0, dz: 0, i: 0 } }
    if (st.k === 'reach') { this.door(a.outDoor, true); const last = s.wave === s.waves; g.x = a.safe.x + (last ? 3.4 : 0); g.z = a.safe.z; g.r = last ? 3 : 3.6; if (st.rush) { this.ev.push('alarm'); this.mood.t = 1 } }
    s.goal = g
    this.ev.push('goal', { a: s.task, b: s.wave })
    for (const pl of this.ctx.players) if (!pl.bot) this.ctx.vibrate(pl.id, [80, 60, 80])
  }
  /** Xong một việc thì ai gục được đứng dậy; trong nhà an toàn thì hồi đầy. */
  private regroup(full = false) {
    const lead = this.state.heroes.find((h) => h.st === 'up')
    for (const h of this.state.heroes) {
      if (h.st !== 'up') { if (h.st === 'dead' && lead && !full) { h.x = lead.x; h.y = lead.y; h.z = lead.z } h.st = 'up'; h.hp = full ? 100 : 60; h.rev = 0; h.inv = 2; h.pin = 0 } else h.hp = full ? 100 : Math.min(100, h.hp + 25)
      h.b[0] = Math.min(this.maxBomb(h.id), h.b[0] + (full || !this.m ? 1 : 0) + this.perk(h.id, 'bomb'))
    }
  }
  /** Tiếp tế thả dù, mỗi việc một lần. */
  private supply(at: { x: number; z: number }) {
    if (this.gift) return
    this.gift = true
    const o = ringOf(at.x, at.z, 6).filter((q) => this.sp.inside(q.x, q.z, 1.5) < 0 && this.sp.free(q.x, 0, q.z, 0.9)), q = o.length ? pick(this.r, o) : { x: at.x + 4, z: at.z }
    this.state.crate = { x: round(q.x), y: 24, z: round(q.z) }
    this.ev.push('supply', { x: q.x, z: q.z })
  }
  /** Đạo diễn: khoảng yên, rồi một bầy, xen vài con đặc biệt. busy là lúc đang giữ chỗ nên zombie tới liên tục. */
  private direct(dt: number, w: number, busy: number) {
    const s = this.state, M = this.mood, awake = s.zeds.filter((z) => !z.sl && z.k !== 'nest').length
    if ((M.special -= dt) <= 0 && awake < MAX_ALIVE - 8) {
      M.special = clamp(27 - w * 0.9 - this.crew, 9, 26) * (busy ? 0.8 : 1)
      const l = (['leap', 'bomb', 'spit', 'armor', 'brute'] as const).filter((_, i) => w >= [1.5, 2.5, 3.5, 5, 6.5][i])
      if (l.length) this.toSpawn.push(pick(this.r, l))
    }
    if (busy) {
      if (!this.toSpawn.length && awake < Math.min(MAX_ALIVE - 6, (1.5 + w * 0.5 + this.crew * 2.4) * busy * (0.75 + 0.25 * this.hard))) this.toSpawn.push(this.kind(w))
      this.release(dt, clamp(2 - w * 0.07 - this.crew * 0.13, 0.4, 2) / busy, w)
      M.t = Math.max(M.t, 14)
      return
    }
    if (M.horde > 0) { M.horde -= dt; if (awake < 4) M.horde = 0; if (M.horde <= 0) M.t = 24 + this.r() * 16 } else if ((M.t -= dt) <= 0) {
      const n = Math.round((2 + w * 0.8 + this.crew * 2.4) * (0.7 + 0.3 * this.hard))
      for (let i = 0; i < n; i++) this.toSpawn.push(this.r() < 0.35 + w * 0.02 ? 'run' : 'walk')
      M.horde = 30; this.ev.push('horde')
    } else if (awake < 2 + this.crew * 0.6 && !this.toSpawn.length) this.toSpawn.push('walk')
    this.release(dt, M.horde > 0 ? 0.28 : 2.6, w)
  }
  private kind(w: number): ZKind {
    const x = this.r()
    if (w >= 5 && x < 0.05) return 'brute'
    if (w >= 5 && x < 0.13) return 'armor'
    if (w >= 4 && x < 0.19) return 'bomb'
    if (w >= 3 && x < 0.25) return 'spit'
    if (w >= 3 && x < 0.3) return 'leap'
    return w >= 2 && x < 0.52 ? 'run' : 'walk'
  }
  private pour(dt: number, w: number) {
    const s = this.state
    this.release(dt, clamp(1.05 - w * 0.06 - this.crew * 0.06, 0.16, 1), w)
    return (s.left = this.toSpawn.length + s.zeds.length)
  }
  private release(dt: number, every: number, w: number) {
    const s = this.state
    if ((this.spawnT -= dt) > 0 || !this.toSpawn.length || s.zeds.length >= MAX_ALIVE) return
    this.spawnT = every
    const q = this.m ? this.hidden() : this.border()
    if (q) this.birth(this.toSpawn.pop()!, q, w)
  }
  private border(): Body {
    const l = spawnsOf(this.lv.look), far = l.filter(([x, z]) => this.state.heroes.every((h) => h.st === 'dead' || Math.hypot(h.x - x, h.z - z) > 11)), [x, z] = pick(this.r, far.length ? far : l)
    return { x, y: 0, z }
  }
  /** Chỗ khuất mắt cả đội, đi bộ tới được và không quá xa. */
  private hidden(): Body | null {
    const a = this.area, live = this.state.heroes.filter((h) => h.st !== 'dead'), low = a.north - 1, high = a.south + 1
    let back: Body | null = null
    for (let i = 0; i < 26; i++) {
      const h = pick(this.r, live), t = this.r()
      const q: Body = t < 0.35 && a.rooms.length ? { ...pick(this.r, a.rooms) } : { x: clamp(h.x + (this.r() - 0.5) * 50, -22.5, 22.5), y: 0, z: clamp(h.z + (this.r() - 0.56) * 60, low, high) }
      const n = this.nav.node(q), f = this.nav.walk(n) ? this.flow[n] : FAR
      if (f > 60 || f < 11 || !this.sp.free(q.x, q.y, q.z)) continue
      const seen = live.some((o) => { const dx = Math.abs(q.x - o.x), dz = q.z - o.z, d = Math.hypot(dx, dz); if (this.sp.inside(q.x, q.z) >= 0 && this.sp.inside(q.x, q.z) !== this.sp.inside(o.x, o.z)) return d < 8; return this.tps ? d < 30 && this.sp.sees(o.x, o.y + 1.5, o.z, q.x, q.y + 1.2, q.z) : dx < 19 && dz > -17 && dz < 13 })
      if (!seen) return q
      if (!back || f > this.flow[this.nav.node(back)]) back = q
    }
    return back
  }
  private birth(k: ZKind, at: Body, w: number, jit = 2.4) {
    const s = this.state
    if (s.zeds.length >= MAX_ALIVE + 6 && k !== 'boss' && k !== 'nest') return null
    const o = { x: at.x + (this.r() - 0.5) * jit, y: at.y, z: at.z + (this.r() - 0.5) * jit }
    this.sp.push(o, 0.45)
    const hp = ZED[k].hp * (k === 'boss' ? (this.crew < 3 ? 0.4 + 0.35 * this.crew : 0.6 + 0.4 * this.crew) * (this.m ? 0.66 + w * 0.06 : 1) : k === 'nest' ? 0.7 + 0.3 * this.crew : 1 + (w - 1) * 0.06) * (0.7 + 0.3 * this.hard) * this.late(0.09)
    const z: Zed = { id: ++this.ids, k, x: o.x, y: o.y, z: o.z, h: this.r() * 6.28, hp, atk: k === 'nest' ? 4 : 0, sp: ZED[k].sp * (0.85 + this.r() * 0.3) * (0.9 + 0.1 * this.hard) * Math.min(1.35, this.late(0.02)), sl: 0, va: 0 }
    s.zeds.push(z)
    this.zp.set(z.id, { vy: 0, jump: null, press: 0, cool: 2, pin: '', stun: 0, born: s.time })
    if (k === 'boss') { this.bossMax = hp; if (s.goal) s.goal.max = 0 }
    this.ev.push('spawn', { x: o.x, y: o.y, z: o.z, a: k, b: round(hp) })
    return z
  }
  /** Sinh tồn: từ đợt 10 zombie khoẻ dần theo cấp số để cuộc nào cũng có hồi kết. */
  private late(step: number) { return this.m ? 1 : (1 + step) ** Math.max(0, this.state.wave - 9) }

  // ───── Sinh tồn: từng đợt trên sân vuông ─────
  private waves(dt: number) {
    const s = this.state
    if (s.phase === 'rest') {
      s.timer -= dt
      for (const [id, l] of this.offers) { const p = this.p.get(id)!; if (s.timer <= 0 || ((p.bot || p.auto) && s.timer < 11)) this.choose(id, pick(this.r, l)) }
      // Mọi người chọn xong thì khỏi chờ hết giờ
      if (this.seq && !this.offers.size && s.wave) s.timer = Math.min(s.timer, 4)
      if (s.timer > 0) return
      s.wave++
      s.phase = 'wave'
      const w = s.wave
      const n = Math.round(Math.min(5 + w * 4, 60 + w) * (0.55 + 0.45 * this.crew) * (0.8 + 0.2 * this.hard))
      this.toSpawn = Array.from({ length: n }, () => this.kind(w))
      const sp = eventOf(w)
      if (sp) this.toSpawn = Array.from({ length: Math.max(3, Math.round(n * { run: 1, spit: 0.55, bomb: 0.6, armor: 0.5, brute: 0.16 }[sp.k])) }, () => sp.k)
      if (w === 3) this.toSpawn.splice(n >> 1, 0, 'brute')
      if (w % 5 === 0 || w === s.waves) this.toSpawn.splice(n >> 1, 0, 'boss', ...(w >= 20 ? ['boss' as const] : []))
      s.left = this.toSpawn.length
      this.gift = false
      if (w % 2 === 0) this.supply({ x: 0, z: 0 })
      this.ev.push('wave', { a: w })
      for (const pl of this.ctx.players) if (!pl.bot) this.ctx.vibrate(pl.id, [80, 60, 80])
      return
    }
    if (this.pour(dt, s.wave)) return
    this.regroup()
    if (!this.ctx.players.every((p) => p.bot)) this.ctx.setSave('w_' + (this.ctx.options.map ?? 'town'), s.wave, 'max')
    if (s.waves && s.wave >= s.waves) { s.phase = 'won'; this.ev.push('won'); return }
    s.phase = 'rest'
    s.timer = 15
    this.offer()
    this.ev.push('clear', { a: s.wave })
    for (let i = 0; i < 2 + Math.ceil(this.crew / 2); i++) this.spawnLoot(i % 2 ? 'gun' : pick(this.r, ['ammo', 'med', 'fire'] as const))
  }

  // ───── Người chơi ─────
  /** Rơi, đi trên thang, leo bậu cửa. Trả về true nếu đang leo. */
  private body(o: Body & { va: number }, q: { vy: number; jump: Jump | null; press: number }, vx: number, vz: number, r: number, T: number, dt: number) {
    if (q.jump) {
      const j = q.jump
      j.t += dt
      const u = Math.min(1, j.t / j.T), e = u * u * (3 - 2 * u)
      o.x = j.fx + (j.tx - j.fx) * e; o.z = j.fz + (j.tz - j.fz) * e; o.y = j.y + Math.sin(u * Math.PI) * 0.85; o.va = Math.max(0.01, round(u))
      if (u >= 1) { q.jump = null; o.va = 0; o.y = j.y; q.press = 0 }
      return true
    }
    const sill = this.sp.push(o, r), v = Math.hypot(vx, vz)
    if (sill && v > 0.3) {
      const along = sill.w > sill.d, d = along ? sill.z - o.z : sill.x - o.x, push = (along ? vz : vx) * Math.sign(d)
      if (push > v * 0.35 && (q.press += dt) > 0.1) {
        const to = Math.abs(d) + r + 0.35, tx = along ? clamp(o.x, sill.x - 0.5, sill.x + 0.5) : o.x + Math.sign(d) * to, tz = along ? o.z + Math.sign(d) * to : clamp(o.z, sill.z - 0.5, sill.z + 0.5)
        if (this.sp.free(tx, o.y, tz, r * 0.85)) { q.jump = { t: 0, T, fx: o.x, fz: o.z, tx, tz, y: o.y }; o.va = 0.01; this.ev.push('climb', { x: o.x, y: o.y, z: o.z }); return true }
      }
    } else q.press = 0
    const fy = this.sp.floor(o.x, o.y + 0.55, o.z)
    if (o.y > fy + 0.6 || q.vy < 0) { q.vy -= 18 * dt; o.y += q.vy * dt; if (o.y <= fy) { o.y = fy; if (q.vy < -7) this.ev.push('land', { x: o.x, y: fy, z: o.z }); q.vy = 0 } } else o.y = fy
    return false
  }
  private move(h: Hero, dt: number) {
    const p = this.p.get(h.id)!
    h.inv = Math.max(0, h.inv - dt); h.fast = Math.max(0, h.fast - dt)
    p.hurt = Math.max(0, p.hurt - dt); p.cd = Math.max(0, p.cd - dt); p.shove = Math.max(0, p.shove - dt)
    if (h.st === 'dead') { h.mv = 0; return }
    // Vừa bị đánh thì năm giây sau mới bắt đầu tự lành
    p.calm += dt
    if (h.st === 'up' && p.calm > 5) h.hp = Math.min(100, h.hp + this.perk(h.id, 'heal') * 2 * dt)
    if (h.st === 'down') {
      h.mv = 0; h.heal = h.load = 0; p.heal = p.load = 0
      this.body(h, p, 0, 0, 0.42, 0.5, dt)
      const pal = this.state.heroes.find((o) => o.st === 'up' && !o.pin && Math.abs(o.y - h.y) < 1.4 && Math.hypot(o.x - h.x, o.z - h.z) < 2.1)
      if (pal) {
        h.rev += (dt / 2.6) * (1 + this.perk(pal.id, 'medic'))
        if (h.rev >= 1) { h.st = 'up'; h.hp = this.perk(pal.id, 'medic') ? 80 : 45; h.rev = 0; h.inv = 1.8; pal.saves++; this.ev.push('saved', { x: h.x, y: h.y, z: h.z, a: h.id }); this.tell(h.id, 80, 'heal'); this.tell(pal.id, 40, 'heal') }
      } else {
        h.rev = Math.max(0, h.rev - dt * 0.5)
        h.bleed -= dt
        if (h.bleed <= 0) { h.st = 'dead'; this.ev.push('dead', { x: h.x, y: h.y, z: h.z, a: h.id }) }
      }
      return
    }
    const auto = p.bot || p.auto
    let vx: number, vz: number, fire = p.fire
    if (auto) [vx, vz, fire] = this.bot(h, p, dt)
    else if (this.tps) {
      const f = -p.my, s = Math.sin(h.yaw), c = Math.cos(h.yaw)
      vx = s * f - c * p.mx
      vz = c * f + s * p.mx
      const q = (v: number) => v * Math.abs(v)
      // Chậm lại khi tâm ngắm lướt qua mục tiêu để dễ bắn bằng cần gạt.
      const slow = this.onTarget(h, 0.09) ? 0.5 : 1
      h.yaw = wrapAngle(h.yaw - q(p.ax) * 3.1 * slow * dt)
      h.pitch = clamp(h.pitch - q(p.ay) * 1.7 * slow * dt, -0.9, 0.7)
      fire = fire || this.onTarget(h, 0.035)
    } else {
      vx = p.mx; vz = p.my
      const l = Math.hypot(p.ax, p.ay)
      if (l > 0.25) { h.yaw = lerpAngle(h.yaw, Math.atan2(p.ax, p.ay), 1 - Math.exp(-22 * dt)); fire = l > 0.45 || fire }
      else if (Math.hypot(vx, vz) > 0.2 && !fire) h.yaw = lerpAngle(h.yaw, Math.atan2(vx, vz), 1 - Math.exp(-10 * dt))
    }
    // Đang bị đè thì chỉ còn chờ đồng đội
    if (h.pin) { if (!this.state.zeds.some((z) => z.id === h.pin)) h.pin = 0; else {
      // Không còn ai cứu thì tự giãy ra bằng nút xô
      const alone = !this.state.heroes.some((o) => o !== h && o.st === 'up' && !o.pin)
      if (alone) { p.free += p.do.has('p') ? 0.24 : auto ? dt * 0.5 : dt * 0.12; if (p.free >= 1) { p.free = 0; const z = this.state.zeds.find((q) => q.id === h.pin); if (z) this.unpin(z) } }
      h.mv = 0; p.do.clear(); return
    } } else p.free = 0
    const l = Math.hypot(vx, vz)
    if (l > 1) { vx /= l; vz /= l }
    if (p.heal > 0) { if (l > 0.55 && !auto) p.heal = 0; vx *= 0.4; vz *= 0.4 }
    const run = SPEED * (1 + this.perk(h.id, 'legs') * 0.08 + (h.fast > 0 ? 0.3 : 0)), x0 = h.x, z0 = h.z
    if (!p.jump) { h.x += vx * run * dt; h.z += vz * run * dt; if (!this.tps) this.leash(h, x0, z0) }
    const climb = this.body(h, p, vx, vz, 0.42, 0.5, dt)
    h.mv = climb ? 0 : damp(h.mv, Math.min(l, 1) * SPEED, 12, dt)
    if (h.heal = p.heal > 0 ? 1 - p.heal / 2.4 : 0) { if ((p.heal -= dt) <= 0) { p.heal = 0; h.heal = 0; h.kit--; h.hp = Math.min(100, h.hp + 65); this.tell(h.id, 60, 'heal'); this.ev.push('patch', { x: h.x, y: h.y, z: h.z, a: h.id }) } }
    for (const k of p.do) this.act(h, p, k)
    p.do.clear()
    if (p.load > 0 && (p.load -= dt * (1 + this.perk(h.id, 'quick') * 0.12)) <= 0) this.loaded(h, p)
    const semi = !ARMS[h.g].auto && !auto
    if ((fire || p.tap) && p.cd <= 0 && !climb && p.heal <= 0) { if (h.mag > 0 && p.load <= 0) this.shoot(h, p, semi); else if (h.mag <= 0 && p.load <= 0) this.reload(h, p) }
    p.tap = false
    this.hold(h, p)
  }
  /** Camera chung không kéo dãn vô hạn: ai chạy quá xa nhóm thì khựng lại ở mép. */
  private leash(h: Hero, x0: number, z0: number) {
    let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity
    for (const o of this.state.heroes) if (o !== h && o.st !== 'dead' && !this.p.get(o.id)!.bot) { ax = Math.min(ax, o.x); bx = Math.max(bx, o.x); az = Math.min(az, o.z); bz = Math.max(bz, o.z) }
    if (ax === Infinity) return
    if ((h.x > ax + 30 && h.x > x0) || (h.x < bx - 30 && h.x < x0)) h.x = x0
    if ((h.z > az + 19 && h.z > z0) || (h.z < bz - 19 && h.z < z0)) h.z = z0
  }
  private act(h: Hero, p: HP, k: string) {
    if (k === 'r') this.reload(h, p)
    else if (k === 's') { if (p.main) { h.g = h.g === PISTOL ? p.main.g : PISTOL; p.load = 0; p.cd = Math.max(p.cd, 0.25); this.hold(h, p); this.tell(h.id, 20, 'rack') } }
    else if (k === 'h') { if (p.heal > 0) p.heal = 0; else if (h.kit > 0 && h.hp < 95) { p.heal = 2.4; p.load = 0; this.tell(h.id, 20, 'tape') } }
    else if (k === 'e') { if (p.near) this.take(h, p, p.near) }
    else if (k === 'n') this.toss(h, p)
    else if (k === 'p' && p.shove <= 0) {
      p.shove = 1
      this.ev.push('shove', { x: h.x, y: h.y, z: h.z, a: h.id })
      const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw)
      for (const z of this.state.zeds) {
        const dx = z.x - h.x, dz = z.z - h.z, d = Math.hypot(dx, dz) || 1
        if (Math.abs(z.y - h.y) > 1.4 || d > 2.3 + ZED[z.k].r || (dx * fx + dz * fz) / d < (d < 1.3 ? -0.4 : 0.2)) continue
        this.unpin(z)
        const q = this.zp.get(z.id)!, m = z.k === 'boss' || z.k === 'nest' ? 0 : z.k === 'brute' ? 0.5 : 1.9
        q.stun = Math.max(q.stun, m ? 0.75 : 0); z.x += (dx / d) * m; z.z += (dz / d) * m; this.sp.push(z, 0.45); z.atk = Math.max(z.atk, 0.5)
        this.hurtZed(z, 14, h, 0, 0)
      }
    }
  }
  private unpin(z: Zed) { const q = this.zp.get(z.id); if (!q?.pin) return; const h = this.hero(q.pin); if (h) { h.pin = 0; h.inv = Math.max(h.inv, 0.6) } q.pin = ''; q.cool = 5; q.stun = 1.2 }
  private reload(h: Hero, p: HP) {
    if (p.load > 0 || p.heal > 0) return
    if (h.g !== PISTOL && !h.res) { if (h.mag <= 0) { h.g = PISTOL; this.hold(h, p); this.tell(h.id, 30, 'empty') } return }
    if (h.mag >= ARMS[h.g].mag) return
    p.load = ARMS[h.g].load; this.tell(h.id, 15, 'mag')
  }
  private loaded(h: Hero, p: HP) {
    p.load = 0
    if (h.g === PISTOL) p.pmag = ARMS[PISTOL].mag
    else { const q = p.main!, n = Math.min(ARMS[q.g].mag - q.mag, q.res); q.mag += n; q.res -= n }
    this.tell(h.id, 20, 'rack')
  }
  /** Người chơi không đứng chồng lên nhau. */
  private apart() {
    const hs = this.state.heroes.filter((h) => h.st === 'up' && !h.va)
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      const a = hs[i], b = hs[j]
      let dx = b.x - a.x, dz = b.z - a.z
      let d = Math.hypot(dx, dz)
      if (d >= 0.9 || Math.abs(a.y - b.y) > 1) continue
      if (d < 1e-3) { dx = 0.01 * (i + 1); dz = 0.01; d = Math.hypot(dx, dz) }
      const k = ((0.9 - d) / d) * 0.25
      a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k
      this.sp.push(a, 0.42); this.sp.push(b, 0.42)
    }
  }
  private tell(id: string, v: number | number[], s?: string) { if (!this.p.get(id)!.bot) { this.ctx.vibrate(id, v); if (s) this.ctx.sound(id, s) } }

  /** Tia bắn: góc nhìn thứ ba đi từ camera; góc nhìn chung đi từ nòng súng và tự chỉnh độ cao theo con gần tâm nhất. */
  private aim(h: Hero) {
    const p = this.p.get(h.id)!
    if (this.tps && !p.bot && !p.auto) return { ...camPose(this.sp, h), skip: 2.6 }
    const o = { x: h.x, y: h.y + 1.25, z: h.z, dx: Math.sin(h.yaw), dy: 0, dz: Math.cos(h.yaw), skip: 0 }
    let best = 0.13, tg: Zed | null = null
    const range = ARMS[h.g].range, fog = this.state.field
    for (const z of this.state.zeds) {
      const dx = z.x - h.x, dz = z.z - h.z, d = Math.hypot(dx, dz)
      if (d > range || d < 0.3) continue
      const a = Math.abs(wrapAngle(Math.atan2(dx, dz) - h.yaw)) - ZED[z.k].r / d + d * 0.0025
      if (a < best && this.sp.sees(o.x, o.y, o.z, z.x, z.y + ZED[z.k].h * 0.6, z.z) && !(fog.length && veiled(fog, this.state.time, o.x, o.y, o.z, z.x, z.y + 1, z.z))) { best = a; tg = z }
    }
    if (tg) { const dx = tg.x - h.x, dy = tg.y + ZED[tg.k].h * 0.6 - o.y, dz = tg.z - h.z, l = Math.hypot(dx, dy, dz), a = lerpAngle(h.yaw, Math.atan2(dx, dz), 0.6), c = Math.hypot(dx, dz) / l; o.dx = Math.sin(a) * c; o.dz = Math.cos(a) * c; o.dy = dy / l }
    return o
  }
  private trace(o: { x: number; y: number; z: number; dx: number; dy: number; dz: number; skip: number }, range: number, assist: number, past?: Set<Zed>) {
    let d = this.sp.ray(o.x, o.y, o.z, o.dx, o.dy, o.dz, range).t
    if (o.dy < -0.001) d = Math.min(d, -o.y / o.dy)
    let hit: Zed | null = null, head = false
    const hl = Math.hypot(o.dx, o.dz) || 1
    for (const z of this.state.zeds) {
      if (past?.has(z)) continue
      const t = ZED[z.k]
      const ex = z.x - o.x, ez = z.z - o.z
      const along = (ex * o.dx + ez * o.dz) / hl
      if (along < o.skip || along / hl > d) continue
      const off = Math.abs(ex * o.dz - ez * o.dx) / hl
      const w = t.r + along * assist + 0.08
      const y = o.y + (o.dy / hl) * along - z.y
      if (off > w || y < -0.2 - along * assist || y > t.h + 0.25 + along * assist) continue
      d = along / hl; hit = z; head = this.tps && o.dy !== 0 && y > t.h * 0.78
    }
    return { d, hit, head }
  }
  private onTarget(h: Hero, a: number) { const z = this.trace(this.aim(h), ARMS[h.g].range * 0.85, a).hit; return !!z && !z.sl }

  private shoot(h: Hero, p: HP, semi: boolean) {
    const g = ARMS[h.g], dmg = g.dmg * (1 + this.perk(h.id, 'power') * 0.18)
    p.cd = g.rate * (1 - this.perk(h.id, 'quick') * 0.12) * (semi ? 1 : g.auto ? 1 : 1.25)
    const o = this.aim(h), y = h.y + 1.3
    const mx = h.x + Math.sin(h.yaw) * 0.9 - Math.cos(h.yaw) * 0.28, mz = h.z + Math.cos(h.yaw) * 0.9 + Math.sin(h.yaw) * 0.28
    if (!p.bot) this.ctx.vibrate(h.id, g.dmg < 26 && g.pellets < 3 ? 12 : h.g === PISTOL ? 18 : 55)
    if (h.g === TOAD) {
      const id = ++this.ids, v = 25
      this.state.projs.push({ id, k: 'rocket', x: mx, y, z: mz })
      this.pp.set(id, { vx: o.dx * v, vy: o.dy * v + 0.9, vz: o.dz * v, life: 3, owner: h.id })
      this.ev.push('launch', { x: mx, y, z: mz, a: h.id })
    } else {
      const ends: number[] = []
      for (let i = 0; i < g.pellets; i++) {
        const a = (this.r() - 0.5) * 2 * g.spread, e = (this.r() - 0.5) * g.spread
        const c = Math.cos(a), s = Math.sin(a)
        const q = { ...o, dx: o.dx * c + o.dz * s, dz: o.dz * c - o.dx * s, dy: o.dy + (o.dy ? e * 0.5 : 0) }
        const as = p.bot || !this.tps ? 0.022 : 0.012, past = new Set<Zed>()
        let t = this.trace(q, g.range, as)
        while (t.hit && past.size < g.pierce) { past.add(t.hit); this.hurtZed(t.hit, dmg * (t.head ? 1.9 : 1), h, q.dx, q.dz, t.head); t = this.trace(q, g.range, as, past) }
        ends.push(round(q.x + q.dx * t.d, 10), round(q.y + q.dy * t.d, 10), round(q.z + q.dz * t.d, 10))
        if (t.hit) this.hurtZed(t.hit, dmg * (t.head ? 1.9 : 1), h, q.dx, q.dz, t.head)
      }
      this.ev.push('shot', { x: round(mx), y: round(y), z: round(mz), a: h.id, b: [h.g, ...ends] })
    }
    this.wake(h, h.g === FLAME ? 7 : 12)
    if (h.g === PISTOL) p.pmag--; else p.main!.mag--
    this.hold(h, p)
    if (h.mag <= 0) this.reload(h, p)
  }
  /** Tiếng động làm zombie quanh đó tỉnh dậy. */
  private wake(o: Body, r: number) { for (const z of this.state.zeds) if (z.sl && Math.hypot(z.x - o.x, z.z - o.z) < r) { z.sl = 0; z.atk = 0.4 + this.r() * 0.5 } }
  private hurtZed(z: Zed, d: number, h: Hero | null, dx: number, dz: number, head = false) {
    if (z.hp <= 0) return
    z.hp -= d; z.sl = 0
    const m = z.k === 'nest' ? 0 : z.k === 'boss' || z.k === 'brute' ? 0.03 : 0.16
    z.x += dx * m; z.z += dz * m
    const t = ZED[z.k]
    this.ev.push('hit', { x: round(z.x), y: round(z.y + (head ? t.h * 0.9 : t.h * 0.6)), z: round(z.z), a: z.k, b: head })
    if (z.hp > 0) return
    this.unpin(z)
    if (h) { h.kills++; if (h.st === 'up') h.hp = Math.min(100, h.hp + this.perk(h.id, 'drain') * 2) }
    this.ev.push('die', { x: round(z.x), y: round(z.y), z: round(z.z), a: z.k, b: round(z.h) })
    if (z.k === 'bomb') this.burst(z)
    if (z.k === 'boss') { this.spawnLoot('gun', z); this.spawnLoot('med', z); this.spawnLoot('ammo', z) }
    else if (this.r() < (z.k === 'walk' || z.k === 'run' ? 0.06 : 0.4)) this.spawnLoot(pick(this.r, ['ammo', 'ammo', 'med', 'frag', 'fire', 'smoke'] as const), z)
  }
  /** Con mang bom nổ hại cả hai phe. */
  private burst(z: Zed) {
    z.hp = 0
    this.explode(z.x, z.y + 0.8, z.z, 3.4, 120, '')
    for (const h of this.state.heroes) if (Math.abs(h.y - z.y) < 2 && Math.hypot(h.x - z.x, h.z - z.z) < 3.2) this.hurtHero(h, ZED.bomb.dmg)
  }
  /** Trùm chiến dịch thay phiên dùng các chiêu đã khai báo. */
  private bossMove(z: Zed, dt: number, tg: Hero | null): boolean {
    const st = this.m?.legs[this.state.wave - 1].tasks[this.state.task]
    if (st?.k !== 'boss') return false
    const b = this.boss
    if (b.mode === 'charge') {
      b.left -= dt
      if (b.left > 1.2) { if (tg) { b.dx = tg.x - z.x; b.dz = tg.z - z.z; const l = Math.hypot(b.dx, b.dz) || 1; b.dx /= l; b.dz /= l; z.h = Math.atan2(b.dx, b.dz) } return true }
      z.x += b.dx * 13 * dt; z.z += b.dz * 13 * dt
      for (const h of this.state.heroes) if (Math.abs(h.y - z.y) < 1.5 && Math.hypot(h.x - z.x, h.z - z.z) < 2.1 && h.inv <= 0) { this.hurtHero(h, 30); h.inv = Math.max(h.inv, 0.8) }
      if (b.left <= 0) { b.mode = ''; b.t = 5; this.ev.push('stomp', { x: z.x, y: z.y, z: z.z }) }
      return true
    }
    if ((b.t -= dt) > 0 || !tg) return false
    const mv = st.moves[b.i++ % st.moves.length]
    b.t = 6.5
    if (mv === 'charge') { b.mode = 'charge'; b.left = 2.1; this.ev.push('roar', { x: z.x, z: z.z }) }
    else if (mv === 'volley') { for (let i = 0; i < 7; i++) this.lob(z, tg.x + (this.r() - 0.5) * 9 * (i ? 1 : 0), tg.y, tg.z + (this.r() - 0.5) * 9 * (i ? 1 : 0), 2.6) }
    else { this.ev.push('roar', { x: z.x, z: z.z }); for (let i = 0; i < 3 + this.crew && this.state.zeds.length < MAX_ALIVE; i++) { const a = this.r() * 6.28; this.birth('run', { x: z.x + Math.sin(a) * 5, y: z.y, z: z.z + Math.cos(a) * 5 }, this.m!.lv, 0) } }
    return false
  }
  private lob(z: Zed, x: number, ty: number, y: number, h: number) {
    const dx = x - z.x, dz = y - z.z, y0 = z.y + h
    const id = ++this.ids, T = Math.max(0.35, Math.hypot(dx, dz) / 13)
    this.state.projs.push({ id, k: 'acid', x: z.x, y: y0, z: z.z })
    this.pp.set(id, { vx: dx / T, vy: 4.9 * T - (y0 - ty - 0.8) / T, vz: dz / T, life: 3, owner: '' })
    this.ev.push('spit', { x: z.x, y: y0, z: z.z })
  }
  /** Ném quả đang chọn; góc nhìn chung tự canh lực vào đám đông trước mặt. */
  private toss(h: Hero, p: HP) {
    if (!h.b[h.bk]) { const k = h.b.findIndex((n) => n > 0); if (k < 0) return; h.bk = k }
    h.b[h.bk]--
    let far = 8, best = 0
    if (!this.tps || p.bot || p.auto) for (const z of this.state.zeds) { const d = Math.hypot(z.x - h.x, z.z - h.z); if (d < 3.5 || d > 14 || Math.abs(wrapAngle(Math.atan2(z.x - h.x, z.z - h.z) - h.yaw)) > 0.4) continue; const n = this.state.zeds.filter((o) => Math.hypot(o.x - z.x, o.z - z.z) < 3.5).length; if (n > best) { best = n; far = d } }
    const up = this.tps && !p.bot && !p.auto ? h.pitch + 0.2 : loft(far, LOB, 1.4)
    p.cd = Math.max(p.cd, 0.4); p.heal = 0
    if (h.bk) this.bombs.throw(this.state.heroes.indexOf(h), h.bk === 1 ? FIRE : SMOKE, h.x, h.y + 1.4, h.z, h.yaw, up)
    else { const id = ++this.ids, c = Math.cos(up); this.state.projs.push({ id, k: 'nade', x: h.x, y: h.y + 1.4, z: h.z }); this.pp.set(id, { vx: Math.sin(h.yaw) * c * LOB, vy: Math.sin(up) * LOB, vz: Math.cos(h.yaw) * c * LOB, life: 1.5, owner: h.id }) }
    this.ev.push('toss', { x: h.x, y: h.y + 1.4, z: h.z, a: h.id })
  }
  private explode(x: number, y: number, z: number, r: number, dmg: number, owner: string) {
    this.ev.push('boom', { x: round(x), y: round(y), z: round(z) })
    const h = this.hero(owner) ?? null
    for (const e of this.state.zeds) { const d = Math.hypot(e.x - x, e.z - z); if (d < r + ZED[e.k].r && Math.abs(e.y + 0.8 - y) < 2.4) this.hurtZed(e, dmg * (1 - (d / (r + 1.5)) * 0.6), h, (e.x - x) / (d || 1), (e.z - z) / (d || 1)) }
    for (const o of this.state.heroes) if (Math.hypot(o.x - x, o.z - z) < 14) this.tell(o.id, 110)
    this.wake({ x, y, z }, 20)
  }
  private hurtHero(h: Hero, d: number) {
    if (h.st !== 'up' || h.inv > 0 || this.state.phase === 'won') return
    h.hp -= d * (0.6 + 0.4 * this.hard) * (this.crew < 3 ? 0.65 : 1) * (1 - this.perk(h.id, 'tough') * 0.15) * this.late(0.07)
    const p = this.p.get(h.id)!
    p.calm = 0; p.heal = 0
    this.ev.push('ouch', { x: h.x, z: h.z, a: h.id })
    if (!p.hurt) { p.hurt = 0.25; this.tell(h.id, 90, 'hurt') }
    if (h.hp > 0) return
    // Chơi một mình thì túi cứu thương cuối cùng kéo mình dậy
    if (this.crew === 1 && h.kit > 0) { h.kit--; h.hp = 55; h.inv = 2.5; for (const z of this.state.zeds) if (this.zp.get(z.id)!.pin === h.id) this.unpin(z); this.ev.push('patch', { x: h.x, y: h.y, z: h.z, a: h.id }); this.tell(h.id, 120, 'heal'); return }
    h.hp = 0; h.st = 'down'; h.bleed = 30; h.rev = 0
    for (const z of this.state.zeds) if (this.zp.get(z.id)!.pin === h.id) this.unpin(z)
    h.pin = 0
    this.ev.push('down', { x: h.x, y: h.y, z: h.z, a: h.id })
    this.tell(h.id, [250, 100, 250], 'down')
  }

  // ───── Zombie ─────
  private zeds(dt: number) {
    const s = this.state, now = s.time, fog = s.field
    const zs = s.zeds
    const up = s.heroes.filter((h) => h.st === 'up' && h.inv < 1.5)
    const tb = this.target()
    for (const z of zs) {
      const t = ZED[z.k], q = this.zp.get(z.id)!
      z.atk = Math.max(0, z.atk - dt); q.cool -= dt
      // Lửa đốt từng chút một
      const f = fog.length ? this.bombs.heat(z.x, z.y, z.z, now, t.r) : undefined
      if (f) { z.sl = 0; z.hp -= (z.k === 'boss' ? 70 : 48) * dt; if (z.hp <= 0) { z.hp = 0.01; this.hurtZed(z, 1, s.heroes[f.o] ?? null, 0, 0) } }
      if (z.hp <= 0) continue
      if (z.k === 'nest') { if (z.atk <= 0 && up.some((h) => Math.hypot(h.x - z.x, h.z - z.z) < 24)) { z.atk = t.cd * (this.crew < 3 ? 1.5 : 1); if (zs.filter((q) => !q.sl).length < 8 + this.crew * 5) for (let i = 0; i < (this.crew < 3 ? 1 : 2); i++) this.birth(this.r() < 0.4 ? 'run' : 'walk', { x: z.x + (this.r() - 0.5) * 3, y: z.y, z: z.z + (this.r() - 0.5) * 3 }, this.m?.lv ?? 1, 0) } continue }
      if (z.sl) { if (up.some((h) => { const d = Math.hypot(h.x - z.x, h.z - z.z); return d < 7 && Math.abs(h.y - z.y) < 1.6 && this.sp.sees(z.x, z.y + 1.2, z.z, h.x, h.y + 1.2, h.z) })) this.wake(z, 3.5); continue }
      if (q.jump) { this.body(z, q, 0, 0, 0.45, 0.8, dt); if (!q.jump && z.k === 'leap' && q.pin === '?') { q.pin = ''; const h = up.find((o) => !o.pin && Math.abs(o.y - z.y) < 1.3 && Math.hypot(o.x - z.x, o.z - z.z) < 1.4); if (h) { q.pin = h.id; h.pin = z.id; this.ev.push('pin', { x: h.x, y: h.y, z: h.z, a: h.id }); this.tell(h.id, [200, 80, 200], 'roar') } else q.stun = 0.9 } continue }
      if (q.stun > 0) { q.stun -= dt; this.body(z, q, 0, 0, 0.45, 0.8, dt); continue }
      if (q.pin) { const h = this.hero(q.pin); if (!h || h.st !== 'up') this.unpin(z); else { z.x = h.x; z.y = h.y; z.z = h.z + 0.05; if (z.atk <= 0) { z.atk = t.cd; this.hurtHero(h, t.dmg) } } continue }
      const mist = fog.length > 0 && fog.some((o) => o.k === SMOKE && Math.hypot(o.x - z.x, o.z - z.z) < 3.4 && Math.abs(o.y - z.y) < 2)
      let tg: Hero | null = null, td = Infinity
      for (const h of up) { const d = Math.hypot(h.x - z.x, h.z - z.z) + Math.abs(h.y - z.y) * 3; if (d < td) { td = d; tg = h } }
      if (z.k === 'boss' && this.bossMove(z, dt, tg)) { this.body(z, q, 0, 0, 0.6, 1, dt); continue }
      if (tb && z.y < 1.5) {
        const d = gap(tb, z.x, z.z)
        if (d < t.reach && z.k !== 'spit' && d < td) {
          z.h = lerpAngle(z.h, Math.atan2(tb.x - z.x, tb.z - z.z), 1 - Math.exp(-7 * dt))
          if (z.atk <= 0) { z.atk = t.cd; if (z.k === 'bomb') this.burst(z); s.goal!.hp = Math.max(0, s.goal!.hp - (t.dmg * (z.k === 'bomb' ? 1.5 : 0.55)) / (900 + this.crew * 130)); this.ev.push('bang', { x: z.x, z: z.z }) }
          continue
        }
      }
      const pace = z.sp * (mist ? 0.45 : 1)
      if (!tg) { if (tb) { const [ax, az] = this.nav.dir(this.flow, z); z.x += ax * pace * dt; z.z += az * pace * dt; this.body(z, q, ax, az, 0.45, 0.8, dt) } continue }
      let dx = tg.x - z.x, dz = tg.z - z.z
      td = Math.hypot(dx, dz) || 0.01
      const same = Math.abs(tg.y - z.y) < 1.2
      const see = td < 13 && !mist && this.sp.sees(z.x, z.y + 1.1, z.z, tg.x, tg.y + 1.1, tg.z) && !(fog.length && veiled(fog, now, z.x, z.y + 1.1, z.z, tg.x, tg.y + 1.1, tg.z))
      if (z.k === 'leap' && see && same && !tg.pin && q.cool <= 0 && td > 2.5 && td < 8.5) {
        q.cool = 6; q.pin = '?'; z.h = Math.atan2(dx, dz)
        const k = Math.max(0, td - 0.5) / td
        q.jump = { t: -0.35, T: 0.45, fx: z.x, fz: z.z, tx: z.x + dx * k, tz: z.z + dz * k, y: tg.y }
        this.ev.push('leap', { x: z.x, y: z.y, z: z.z }); continue
      }
      if (td < t.reach + (z.k === 'spit' ? 0 : 0.35) && (same || z.k === 'spit') && see && z.atk <= 0) {
        z.atk = t.cd
        z.h = Math.atan2(dx, dz)
        if (z.k === 'spit') this.lob(z, tg.x, tg.y, tg.z, 1.6)
        else if (z.k === 'bomb') { this.burst(z); continue }
        else {
          this.hurtHero(tg, t.dmg)
          if (z.k === 'boss') { this.ev.push('stomp', { x: z.x, y: z.y, z: z.z }); for (const h of up) if (h !== tg && Math.abs(h.y - z.y) < 1.5 && Math.hypot(h.x - z.x, h.z - z.z) < 4) this.hurtHero(h, t.dmg * 0.6) }
        }
      }
      const straight = see && same && td < 4 && this.sp.sees(z.x, z.y + 0.6, z.z, tg.x, tg.y + 0.6, tg.z)
      if (!straight) [dx, dz] = this.nav.dir(this.flow, z)
      else { dx /= td; dz /= td }
      // Vung tay thì đứng lại, kẻ phun axit giữ khoảng cách.
      const hold = z.atk > t.cd - 0.45 || (see && same && td < (z.k === 'spit' ? 8 : t.reach * 0.8))
      if (!hold) { z.x += dx * pace * dt; z.z += dz * pace * dt }
      if (dx || dz) z.h = lerpAngle(z.h, Math.atan2(dx, dz), 1 - Math.exp(-7 * dt))
      this.body(z, q, hold ? 0 : dx, hold ? 0 : dz, 0.45, z.k === 'run' || z.k === 'leap' ? 0.6 : 0.95, dt)
    }
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i], ra = ZED[a.k].r
      if (a.va) continue
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j]
        const dx = b.x - a.x, dz = b.z - a.z
        const m = ra + ZED[b.k].r
        if (Math.abs(dx) > m || Math.abs(dz) > m || Math.abs(a.y - b.y) > 1.2 || b.va || (a.sl && b.sl)) continue
        const d = Math.hypot(dx, dz)
        if (d >= m || d < 1e-4) continue
        const k = ((m - d) / d) * 0.35, wa = b.k === 'nest' ? 1 : a.k === 'nest' ? 0 : ZED[b.k].r / m
        a.x -= dx * k * wa; a.z -= dz * k * wa
        b.x += dx * k * (1 - wa); b.z += dz * k * (1 - wa)
      }
    }
    // Zombie thường lạc quá xa thì biến mất, bầy khác sẽ tới từ chỗ gần hơn
    if (zs.some((z) => z.hp <= 0) || this.m) s.zeds = zs.filter((z) => { const ok = z.hp > 0 && (!this.m || z.sl || z.k === 'boss' || z.k === 'nest' || now - this.zp.get(z.id)!.born < 12 || s.heroes.some((h) => Math.hypot(h.x - z.x, h.z - z.z) < 52)); if (!ok) { this.unpin(z); this.zp.delete(z.id) } return ok })
    for (const h of s.heroes) if (h.st === 'up' && fog.length && this.bombs.heat(h.x, h.y, h.z, now, 0) && !this.p.get(h.id)!.hurt) this.hurtHero(h, 6)
  }
  private projs(dt: number) {
    const s = this.state
    s.projs = s.projs.filter((q) => {
      const v = this.pp.get(q.id)!
      v.life -= dt
      v.vy -= (q.k === 'rocket' ? 1.5 : q.k === 'nade' ? GRAV : 9.8) * dt
      const l = Math.hypot(v.vx, v.vy, v.vz), n = l * dt
      const wall = l > 0.01 && this.sp.ray(q.x, q.y, q.z, v.vx / l, v.vy / l, v.vz / l, n + 0.15).t < n + 0.15
      const fy = this.sp.floor(q.x, q.y + 0.2, q.z)
      if (q.k === 'nade') {
        if (wall) { v.vx *= -0.35; v.vz *= -0.35 } else { q.x += v.vx * dt; q.z += v.vz * dt }
        q.y += v.vy * dt
        if (q.y < fy + 0.15) { q.y = fy + 0.15; v.vy = Math.abs(v.vy) * 0.35; v.vx *= 0.6; v.vz *= 0.6 }
        if (v.life > 0) return true
        this.explode(q.x, q.y + 0.2, q.z, 4.8 * (1 + this.perk(v.owner, 'bomb') * 0.15), 170, v.owner)
      } else {
        q.x += v.vx * dt; q.y += v.vy * dt; q.z += v.vz * dt
        const out = wall || q.y <= fy + 0.1 || v.life <= 0 || Math.abs(q.x) > this.lv.W / 2 || Math.abs(q.z) > this.lv.L / 2
        if (q.k === 'rocket') {
          if (!out && !s.zeds.some((z) => Math.hypot(z.x - q.x, z.z - q.z) < ZED[z.k].r + 0.3 && q.y > z.y - 0.2 && q.y < z.y + ZED[z.k].h)) return true
          this.explode(q.x, Math.max(q.y, fy + 0.3), q.z, 4.2, ARMS[TOAD].dmg, v.owner)
        } else {
          const h = s.heroes.find((o) => o.st === 'up' && Math.hypot(o.x - q.x, o.z - q.z) < 0.9 && q.y > o.y && q.y < o.y + 1.9)
          if (!out && !h) return true
          this.ev.push('acid', { x: q.x, y: q.y, z: q.z })
          for (const o of s.heroes) if (Math.abs(o.y - q.y) < 2 && Math.hypot(o.x - q.x, o.z - q.z) < 1.6) this.hurtHero(o, ZED.spit.dmg)
        }
      }
      this.pp.delete(q.id)
      return false
    })
  }

  // ───── Tiếp tế ─────
  private spawnLoot(k: Loot, at?: Body, spread = 2) {
    const s = this.state
    const o = at ? { x: at.x + (this.r() - 0.5) * spread, y: at.y, z: at.z + (this.r() - 0.5) * spread } : { x: (this.r() - 0.5) * 34, y: 0, z: (this.r() - 0.5) * 34 }
    this.sp.push(o, 0.7)
    s.drops.push({ id: ++this.ids, k, g: k === 'gun' ? pick(this.r, this.guns(this.m ? this.m.lv + s.wave : s.wave)) : -1, x: round(o.x), y: round(o.y), z: round(o.z) })
    if (s.drops.length > 34) s.drops.shift()
  }
  private want(h: Hero, p: HP, d: Drop) { const n = d.k === 'frag' ? 0 : d.k === 'fire' ? 1 : d.k === 'smoke' ? 2 : -1; return n >= 0 ? h.b[n] < this.maxBomb(h.id) : d.k === 'med' ? h.kit < 2 : d.k === 'ammo' ? !!p.main && p.main.res < this.resOf(h.id, p.main.g) : d.k === 'drink' ? true : !p.main || (d.g === p.main.g && p.main.res < this.resOf(h.id, d.g)) }
  private take(h: Hero, p: HP, d: Drop) {
    const s = this.state
    if (!s.drops.includes(d)) return
    s.drops.splice(s.drops.indexOf(d), 1)
    if (d.k === 'gun') {
      if (p.main?.g === d.g) p.main.res = this.resOf(h.id, d.g)
      else { if (p.main) s.drops.push({ id: ++this.ids, k: 'gun', g: p.main.g, x: round(h.x), y: round(h.y), z: round(h.z) }); this.arm(h, d.g) }
      p.gone = 1.5
    } else if (d.k === 'med') h.kit++
    else if (d.k === 'ammo') p.main!.res = Math.min(this.resOf(h.id, p.main!.g), p.main!.res + Math.ceil(this.resOf(h.id, p.main!.g) * 0.6))
    else if (d.k === 'drink') { h.fast = 14; h.hp = Math.min(100, h.hp + 25) }
    else { const n = d.k === 'frag' ? 0 : d.k === 'fire' ? 1 : 2; h.b[n]++; if (!h.b[h.bk] || h.b.filter(Boolean).length === 1) h.bk = n }
    this.hold(h, p)
    this.ev.push('loot', { x: d.x, y: d.y + 0.8, z: d.z, a: d.k })
    this.tell(h.id, 40, d.k === 'med' ? 'heal' : d.k === 'drink' ? 'gulp' : 'pickup')
  }
  private loot(dt: number) {
    const s = this.state
    if (!this.m && s.phase === 'wave' && (this.dropT -= dt) <= 0) { this.dropT = 17 - Math.min(8, this.crew); this.spawnLoot(pick(this.r, ['gun', 'ammo', 'ammo', 'med', 'frag', 'fire', 'smoke', 'drink'] as const)) }
    if (s.crate) {
      s.crate.y = Math.max(0, round(s.crate.y - dt * 5))
      if (!s.crate.y) { const q = { x: s.crate.x, y: 0, z: s.crate.z }; this.ev.push('crate', q); s.crate = null; for (const k of ['gun', 'ammo', 'ammo', 'med', this.r() > 0.5 ? 'fire' : 'smoke', 'frag', ...(this.crew > 3 ? ['ammo', 'med'] : [])] as Loot[]) this.spawnLoot(k, q, 3.4) }
    }
    for (const h of s.heroes) {
      const p = this.p.get(h.id)!
      p.near = null; p.gone = Math.max(0, p.gone - dt)
      if (h.st !== 'up') continue
      let best = 1.9
      for (const d of [...s.drops]) {
        const l = Math.hypot(h.x - d.x, h.z - d.z)
        if (l > 1.9 || Math.abs(h.y - d.y) > 1.3) continue
        if (l < RELIC && this.want(h, p, d)) { this.take(h, p, d); continue }
        if (d.k === 'gun' && p.main?.g !== d.g && l < best) { best = l; p.near = d }
      }
    }
  }

  // ───── Máy ─────
  private bot(h: Hero, p: HP, dt: number): [number, number, boolean] {
    const s = this.state
    let tg: Zed | null = null, td = Math.min(19, ARMS[h.g].range), close = 0
    for (const z of s.zeds) { if (z.sl) continue; const d = Math.hypot(z.x - h.x, z.z - h.z); if (d < 6 && Math.abs(z.y - h.y) < 1.5) close++; if (d < td && this.sp.sees(h.x, h.y + 1.25, h.z, z.x, z.y + 0.9, z.z)) { td = d; tg = z } }
    const boss = s.zeds.find((z) => z.k === 'nest' && Math.hypot(z.x - h.x, z.z - h.z) < 12 && Math.abs(z.y - h.y) < 1.5)
    if (boss && (!tg || td > 4) && this.sp.sees(h.x, h.y + 1.25, h.z, boss.x, boss.y + 0.7, boss.z)) { tg = boss; td = Math.hypot(boss.x - h.x, boss.z - h.z) }
    const pals = s.heroes.filter((o) => o !== h && o.st === 'up'), lead = pals.find((o) => !this.p.get(o.id)!.bot && !this.p.get(o.id)!.auto)
    if ((p.think -= dt) <= 0) {
      p.think = 0.45 + this.r() * 0.25
      const near = <T extends Body>(l: T[], m: number) => l.map((o) => ({ o, d: Math.hypot(o.x - h.x, o.z - h.z) + Math.abs(o.y - h.y) * 2 })).filter((q) => q.d < m).sort((a, b) => a.d - b.d)[0]?.o
      const fallen = near(s.heroes.filter((o) => o.st === 'down' || (o.pin && o !== h)), 40)
      const drop = near(s.drops.filter((d) => !p.bad.has(d.id) && (d.k === 'gun' ? !p.main || LIKE[d.g] > LIKE[p.main.g] : this.want(h, p, d))), lead ? 9 : 13)
      if (drop && drop.id === p.eye) { if (s.time - p.eyeT > 7) p.bad.add(drop.id) } else if (drop) { p.eye = drop.id; p.eyeT = s.time }
      if (p.near?.k === 'gun' && p.main && LIKE[p.near.g] > LIKE[p.main.g]) p.do.add('e')
      const want = this.errand(h, lead)
      p.goal = fallen ?? drop ?? want ?? (lead && Math.hypot(lead.x - h.x, lead.z - h.z) > 5 ? { x: lead.x, y: lead.y, z: lead.z } : null)
      if (p.goal) this.nav.field([p.goal], p.field, 150)
      if (h.kit && h.hp < 45 && close < 2) p.do.add('h')
      if (h.mag < ARMS[h.g].mag * 0.4 && !tg) p.do.add('r')
      if (h.g === PISTOL && p.main && p.main.mag + p.main.res > 0) p.do.add('s')
      const pack = tg ? s.zeds.filter((z) => !z.sl && Math.hypot(z.x - tg!.x, z.z - tg!.z) < 4).length : 0
      if (tg && td > 5 && td < 13 && this.r() < 0.5) { const k = pack > 5 ? (h.b[1] ? 1 : h.b[0] ? 0 : -1) : close > 4 && h.hp < 40 && h.b[2] ? 2 : -1; if (k >= 0) { h.bk = k; p.do.add('n') } }
    }
    // Lạc quá xa người dẫn thì chạy tắt về bên cạnh
    if (lead && Math.hypot(lead.x - h.x, lead.z - h.z) > 30) { if ((p.far += dt) > 3.5) { p.far = 0; h.x = lead.x + 0.6; h.y = lead.y; h.z = lead.z + 0.6; p.jump = null; h.va = 0 } } else p.far = 0
    let vx = 0, vz = 0
    if (p.goal && Math.hypot(p.goal.x - h.x, p.goal.z - h.z) + Math.abs(p.goal.y - h.y) > 0.9) [vx, vz] = this.nav.dir(p.field, h)
    // Lùi khỏi đám đông, trọng số tăng dần khi chúng áp sát.
    for (const z of s.zeds) { if (z.sl || Math.abs(z.y - h.y) > 1.4) continue; const d = Math.hypot(z.x - h.x, z.z - h.z) || 0.1; const safe = 4.2 + ZED[z.k].r; if (d < 1.7 && z.k !== 'nest') p.do.add('p'); if (d < safe) { const w = ((safe - d) / safe) * 2; vx += ((h.x - z.x) / d) * w - ((h.z - z.z) / d) * w * 0.45; vz += ((h.z - z.z) / d) * w + ((h.x - z.x) / d) * w * 0.45 } }
    // Trùm đang lấy đà thì né sang bên
    const big = this.boss.mode === 'charge' && s.goal?.k === 'boss' ? s.goal : null
    if (big) { const dx = h.x - big.x, dz = h.z - big.z, sd = dx * this.boss.dz - dz * this.boss.dx >= 0 ? 1 : -1; if (Math.hypot(dx, dz) < 16) { vx += this.boss.dz * sd * 3; vz -= this.boss.dx * sd * 3 } }
    const out = this.bombs.heat(h.x, h.y, h.z, s.time, 0.7)
    if (out) { vx += (h.x - out.x) * 2; vz += (h.z - out.z) * 2 }
    if (!this.m) { const edge = Math.max(Math.abs(h.x), Math.abs(h.z)); if (edge > 26) { vx -= (h.x / edge) * 1.1; vz -= (h.z / edge) * 1.1 } }
    let fire = false
    if (tg) {
      const e = wrapAngle(Math.atan2(tg.x - h.x, tg.z - h.z) - h.yaw)
      h.yaw = wrapAngle(h.yaw + clamp(e, -6 * dt, 6 * dt))
      fire = Math.abs(e) < 0.12 && this.r() < 0.75
    } else if (vx || vz) h.yaw = lerpAngle(h.yaw, Math.atan2(vx, vz), 1 - Math.exp(-8 * dt))
    h.pitch = 0
    return [vx, vz, fire]
  }
  /** Chỗ máy nên tới để làm nhiệm vụ. Có người thật thì máy đi theo, chỉ làm việc gần đó. */
  private errand(h: Hero, lead?: Hero): Body | null {
    const g = this.state.goal
    if (!g || g.k === 'boss') return g && !lead ? { x: this.area.posts[0].x, y: 0, z: this.area.posts[0].z } : null
    const i = this.state.heroes.indexOf(h), ok = (q: Body) => (!lead || Math.hypot(q.x - lead.x, q.z - lead.z) < 15 ? q : null)
    if (g.k === 'fetch' || g.k === 'nest') { const l = lead ? g.items.filter((q) => ok(q)) : g.items, near = [...l].sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)); return near[lead || g.k === 'nest' ? 0 : i % Math.min(2, Math.max(1, near.length))] ?? null }
    if (g.k === 'reach') { const q = { x: this.area.safe.x + (this.state.wave === this.state.waves ? 3 : -2 + (i % 5)), y: 0, z: this.area.safe.z + (i % 2 ? 1.5 : -1.5) }; return ok(q) }
    const o = { ...ringOf(g.x, g.z, g.k === 'defend' ? 5.5 : g.k === 'escort' ? 4 : 2.7)[(i * 3) % 8], y: 0 }
    this.sp.push(o, 0.6)
    return ok(o)
  }
  private finish() {
    const s = this.state
    const n = s.mission
    const rows = [...s.heroes].sort((a, b) => b.kills + b.saves * 5 - a.kills - a.saves * 5)
    this.ctx.end({
      ...(this.m && s.phase === 'won' && n < MISSIONS.length ? { next: { mission: String(n + 1) } } : {}),
      title: this.m ? (s.phase === 'won' ? (n === MISSIONS.length ? msg('Bình minh đã lên. Cả đội thoát rồi!') : msg('Qua màn {0}: {1}', n, msg(this.m.name))) : msg('Gục ngã ở chặng {0}: {1}', s.wave, msg(this.m.legs[s.wave - 1].name))) : s.phase === 'won' ? msg('Cả đội sống sót!') : s.waves ? msg('Thất thủ ở đợt {0}', s.wave) : msg('Trụ được {0} đợt', Math.max(0, s.wave - 1)),
      rows: rows.map((h, i) => { const p = this.ctx.players.find((x) => x.id === h.id)!; return { id: h.id, name: p.name, color: p.color, rank: i + 1, detail: msg('{0} hạ, {1} cứu', h.kills, h.saves) } }),
    })
  }
}
export { AREA, SAFE }
