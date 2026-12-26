import { clamp, damp, EventLog, lerpAngle, msg, pick, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng } from '@arcade/sdk'
import { goalText, missionOf, type Goal, type Mission, type Move } from './campaign'
import { eventOf, PERK_IDS, PERKS, type Perk } from './perks'
import { blocksOf, camPose, gap, GRID, mapOf, Nav, push, R, ray, ringOf, spawnsOf, type Block } from './world'

export type Weapon = 'pistol' | 'smg' | 'shotgun' | 'rocket' | 'rifle' | 'flame'
export type ZKind = 'walk' | 'run' | 'brute' | 'spit' | 'boss' | 'bomb' | 'armor'
export type Loot = 'smg' | 'shotgun' | 'rocket' | 'rifle' | 'flame' | 'med' | 'nade'
export interface Hero { id: string; x: number; z: number; yaw: number; pitch: number; hp: number; wep: Weapon; ammo: number; nades: number; mv: number; st: 'up' | 'down' | 'dead'; bleed: number; rev: number; kills: number; saves: number; inv: number }
export interface Zed { id: number; k: ZKind; x: number; z: number; h: number; hp: number; atk: number; sp: number }
export interface Proj { id: number; k: 'nade' | 'acid' | 'rocket'; x: number; y: number; z: number }
export interface Drop { id: number; k: Loot; x: number; z: number }
/** mission 0 là chế độ sinh tồn. */
export interface ZombieGame { mission: number; lives: number; goal: Goal | null; phase: 'intro' | 'rest' | 'wave' | 'won' | 'lost'; wave: number; waves: number; timer: number; left: number; heroes: Hero[]; zeds: Zed[]; projs: Proj[]; drops: Drop[]; ev: GameEvent[] }

export const GUNS: Record<Weapon, { name: string; dmg: number; rate: number; ammo: number; spread: number; pellets: number; range: number }> = {
  pistol: { name: 'Súng lục', dmg: 26, rate: 0.27, ammo: 0, spread: 0.012, pellets: 1, range: 40 },
  smg: { name: 'Tiểu liên', dmg: 17, rate: 0.085, ammo: 160, spread: 0.035, pellets: 1, range: 36 },
  shotgun: { name: 'Súng săn', dmg: 17, rate: 0.72, ammo: 26, spread: 0.1, pellets: 9, range: 17 },
  rocket: { name: 'Phóng lựu', dmg: 190, rate: 1.05, ammo: 8, spread: 0, pellets: 1, range: 60 },
  rifle: { name: 'Súng trường', dmg: 92, rate: 0.85, ammo: 30, spread: 0.004, pellets: 1, range: 60 },
  flame: { name: 'Súng phun lửa', dmg: 8, rate: 0.065, ammo: 170, spread: 0.17, pellets: 2, range: 8.5 },
}
export const ZED: Record<ZKind, { hp: number; sp: number; dmg: number; r: number; h: number; reach: number; cd: number }> = {
  walk: { hp: 62, sp: 1.9, dmg: 10, r: 0.42, h: 1.8, reach: 1.25, cd: 0.9 },
  run: { hp: 40, sp: 4.3, dmg: 8, r: 0.38, h: 1.65, reach: 1.2, cd: 0.7 },
  spit: { hp: 75, sp: 1.8, dmg: 12, r: 0.5, h: 1.8, reach: 11, cd: 2.6 },
  brute: { hp: 460, sp: 1.7, dmg: 28, r: 0.85, h: 2.9, reach: 2, cd: 1.4 },
  boss: { hp: 1700, sp: 2.1, dmg: 34, r: 1.3, h: 4.3, reach: 2.9, cd: 1.3 },
  bomb: { hp: 85, sp: 3.1, dmg: 30, r: 0.5, h: 1.8, reach: 1.7, cd: 1 },
  armor: { hp: 230, sp: 2.2, dmg: 16, r: 0.46, h: 1.9, reach: 1.3, cd: 0.9 },
}
interface HP { mx: number; my: number; ax: number; ay: number; fire: boolean; cd: number; nade: number; nadePrev: number; gy: number; gp: number; gInit: boolean; bot: boolean; auto: boolean; field: Int16Array; think: number; goal: { x: number; z: number } | null; hurt: number; calm: number }
interface PP { vx: number; vy: number; vz: number; life: number; owner: string }
const SPEED = 5.3
const MAX_ALIVE = 46
const GOAL_R = 4.2

export class ZombieSim implements GameHost<ZombieGame> {
  state: ZombieGame
  blocks: Block[]
  private nav: Nav
  private flow = new Int16Array(GRID * GRID)
  private flowT = 0
  private p = new Map<string, HP>()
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
  private spawns: number[][]
  private wv = 0
  private cp: [number, number] = [0, 6]
  private boss = { t: 5, mode: '' as Move | '', left: 0, dx: 0, dz: 0, i: 0 }

  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.blocks = blocksOf(ctx.options)
    this.spawns = spawnsOf(mapOf(ctx.options))
    this.m = missionOf(ctx.options)
    if (this.m) this.cp = this.m.start
    this.nav = new Nav(this.blocks)
    this.tps = ctx.options.cam !== 'shared'
    this.hard = { easy: 0.7, mid: 1, hard: 1.4 }[ctx.options.level] ?? 1
    this.crew = ctx.players.length
    this.state = { mission: this.m ? Number(ctx.options.mission) || 1 : 0, lives: 2, goal: null, phase: this.m ? 'intro' : 'rest', wave: 0, waves: this.m?.stages.length ?? (Number(ctx.options.waves ?? 5) || 0), timer: this.m ? 10 : 6, left: 0, heroes: [], zeds: [], projs: [], drops: [], ev: this.ev.list }
    ctx.players.forEach((pl, i) => {
      const a = (i / ctx.players.length) * 6.28
      const h: Hero = { id: pl.id, x: this.cp[0] + Math.sin(a) * 3, z: this.cp[1] + Math.cos(a) * 2.2, yaw: Math.PI, pitch: 0, hp: 100, wep: this.m?.gun ?? 'pistol', ammo: this.m && this.m.gun !== 'pistol' ? GUNS[this.m.gun].ammo : 0, nades: 2, mv: 0, st: 'up', bleed: 0, rev: 0, kills: 0, saves: 0, inv: 0 }
      push(this.blocks, h, 0.45)
      this.state.heroes.push(h)
      this.p.set(pl.id, { mx: 0, my: 0, ax: 0, ay: 0, fire: false, cd: 0, nade: 0, nadePrev: 0, gy: 0, gp: 0, gInit: false, bot: pl.bot, auto: false, field: new Int16Array(GRID * GRID), think: this.r(), goal: null, hurt: 0, calm: 0 })
    })
  }

  input(id: string, d: any) {
    const p = this.p.get(id), h = this.state.heroes.find((x) => x.id === id)
    if (!p || !h || p.bot || !d) return
    if (typeof d.u === 'string') { const [q, k] = d.u.split(':'); if (Number(q) === this.seq && k) this.choose(id, k as Perk) }
    const n = (v: any) => clamp(Number(v) || 0, -1, 1)
    p.mx = n(d.mx); p.my = n(d.my); p.ax = n(d.ax); p.ay = n(d.ay)
    p.fire = !!d.f
    const c = Number(d.n) || 0
    if (c > p.nadePrev) p.nade = 1
    p.nadePrev = c
    // Góc xoay cộng dồn: gói mất không làm lệch tâm ngắm.
    const gy = Number(d.gy) || 0, gp = Number(d.gp) || 0
    if (p.gInit && this.tps && h.st === 'up' && Math.abs(gy - p.gy) < 2) { h.yaw = wrapAngle(h.yaw - (gy - p.gy)); h.pitch = clamp(h.pitch + gp - p.gp, -0.7, 0.6) }
    p.gy = gy; p.gp = gp; p.gInit = true
  }
  private perk(id: string, k: Perk) { return this.perks.get(id)?.[k] ?? 0 }
  private maxNades(id: string) { return 4 + this.perk(id, 'bomb') }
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
    const h = this.state.heroes.find((x) => x.id === id)
    if (!h) return null
    const s = this.state
    return { pick: this.offers.has(id) ? { seq: this.seq, left: Math.ceil(s.timer), offers: this.offers.get(id)!.map((k) => ({ k, n: this.perk(id, k) })) } : null, perks: this.perks.get(id) ?? {}, goal: this.m && s.phase !== 'won' && s.phase !== 'lost' ? goalText(this.m, Math.max(0, s.wave - 1), s.goal) : null, hp: Math.ceil(h.hp), st: h.st, wep: h.wep, ammo: h.ammo, nades: h.nades, kills: h.kills, wave: s.wave, waves: s.waves, phase: s.phase, rev: Math.round(h.rev * 10), bleed: Math.ceil(h.bleed) }
  }
  snapshot(): ZombieGame {
    const s = this.state
    return {
      ...s, goal: s.goal && { ...s.goal, v: round(s.goal.v), hp: round(s.goal.hp) }, timer: round(s.timer, 10), ev: this.ev.list.slice(-22),
      heroes: s.heroes.map((h) => ({ ...h, x: round(h.x), z: round(h.z), yaw: round(h.yaw, 1000), pitch: round(h.pitch, 1000), hp: Math.ceil(h.hp), mv: round(h.mv, 10), bleed: round(h.bleed, 10), rev: round(h.rev), inv: 0 })),
      zeds: s.zeds.map((z) => ({ ...z, x: round(z.x), z: round(z.z), h: round(z.h), hp: Math.ceil(z.hp), atk: round(z.atk), sp: round(z.sp, 10) })),
      projs: s.projs.map((q) => ({ ...q, x: round(q.x), y: round(q.y), z: round(q.z) })),
    }
  }

  step(dt: number) {
    const s = this.state
    if (s.phase === 'won' || s.phase === 'lost') { if ((this.endT += dt) > 3.5 && this.endT < 1000) { this.endT = 1000; this.finish() } }
    else if (this.m) this.campaign(this.m, dt)
    else this.waves(dt)
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.3; const up = s.heroes.filter((h) => h.st === 'up'); const q = this.target(); this.nav.field([...(up.length ? up : s.heroes), ...(q ? ringOf(q.x, q.z, Math.max(q.w, q.d) / 2 + 1) : [])], this.flow) }
    for (const h of s.heroes) this.hero(h, dt)
    this.apart()
    this.zeds(dt)
    this.projs(dt)
    this.loot(dt)
    if ((s.phase === 'wave' || s.phase === 'rest') && (s.heroes.every((h) => h.st !== 'up') || (s.goal?.k === 'defend' && s.goal.hp <= 0))) this.wiped()
  }
  private wiped() {
    const s = this.state
    if (!this.m || s.lives <= 0) { s.phase = 'lost'; this.ev.push('lost'); return }
    // Còn lượt thì cả đội đứng dậy ở điểm lưu và làm lại mục tiêu đang dở.
    s.lives--
    s.zeds = []; s.projs = []; this.pp.clear(); this.toSpawn = []
    s.goal = null; s.wave--; s.phase = 'rest'; s.timer = 5
    s.heroes.forEach((h, i) => {
      const a = (i / s.heroes.length) * 6.28
      Object.assign(h, { x: this.cp[0] + Math.sin(a) * 3, z: this.cp[1] + Math.cos(a) * 2.2, hp: 100, st: 'up', rev: 0, inv: 3, nades: Math.max(2, h.nades) })
      if (h.wep === 'pistol') this.arm(h, this.m!.gun)
      push(this.blocks, h, 0.45)
    })
    this.ev.push('retry', { a: s.lives })
  }
  private arm(h: Hero, w: Weapon) { h.wep = w; h.ammo = w === 'pistol' ? 0 : Math.round(GUNS[w].ammo * (1 + this.perk(h.id, 'pack') * 0.4)) }
  /** Vật đang phải bảo vệ, zombie cũng tấn công nó. */
  private target(): Block | null { const g = this.state.goal; return g?.k === 'defend' ? this.blocks.find((q) => q.k === 'prop' && q.x === g.x && q.z === g.z) ?? null : null }

  private campaign(m: Mission, dt: number) {
    const s = this.state
    if (s.phase === 'intro' || s.phase === 'rest') {
      if ((s.timer -= dt) > 0) return
      s.phase = 'wave'
      s.wave++
      this.begin(m)
      return
    }
    const st = m.stages[s.wave - 1], g = s.goal!
    const up = s.heroes.filter((h) => h.st === 'up')
    const inside = up.filter((h) => Math.hypot(h.x - g.x, h.z - g.z) < g.r).length
    let done = false
    if (st.k === 'waves') {
      if (!this.pour(dt, m.lv + this.wv - 1)) { if (this.wv >= st.n) done = true; else { this.wv++; g.n = this.wv; this.toSpawn = this.horde(m.lv + this.wv - 1); this.ev.push('more') } }
    } else {
      this.trickle(dt, m.lv, st.k === 'boss' ? 0.5 : st.k === 'defend' ? 1.35 : 1)
      if (st.k === 'hold') { g.v = clamp(g.v + (inside ? (dt * Math.min(1.25, 0.7 + inside * 0.15)) / st.sec : (-dt * 0.25) / st.sec), 0, 1); done = g.v >= 1 }
      else if (st.k === 'defend') { g.v = Math.min(1, g.v + dt / st.sec); done = g.v >= 1 }
      else if (st.k === 'reach') { g.v = inside ? Math.min(1, g.v + dt / (inside === up.length ? 1.5 : inside * 2 >= up.length ? 10 : 30)) : Math.max(0, g.v - dt / 6); done = g.v >= 1 }
      else if (st.k === 'fetch') {
        g.items = g.items.filter((it) => { const h = up.find((o) => Math.hypot(o.x - it.x, o.z - it.z) < 1.6); if (!h) return true; g.n++; this.ev.push('got', { x: it.x, z: it.z, a: h.id }); this.tell(h.id, 60, 'pickup'); return false })
        done = !g.items.length
      } else { const z = s.zeds.find((q) => q.k === 'boss'); if (z) { g.x = z.x; g.z = z.z } else done = !this.toSpawn.length }
      s.left = s.zeds.length
    }
    if (!done) return
    this.regroup()
    if (st.k !== 'waves' && st.k !== 'boss' && st.k !== 'fetch') { const q = ringOf(g.x, g.z, 3)[0]; this.cp = [q.x, q.z] }
    s.goal = null
    if (s.wave >= s.waves) { s.phase = 'won'; s.zeds = []; this.ev.push('won'); this.ctx.setSave('m' + s.mission, s.lives + 1, 'max'); return }
    s.phase = 'rest'; s.timer = 4.5
    this.ev.push('done', { a: s.wave })
    for (let i = 0; i < 1 + Math.ceil(this.crew / 2); i++) this.spawnLoot(this.lootKind(), up.length ? pick(this.r, up) : undefined)
  }
  private begin(m: Mission) {
    const s = this.state, st = m.stages[s.wave - 1]
    const g: Goal = { k: st.k, x: 0, z: 0, r: GOAL_R, v: 0, hp: 1, n: 0, max: 0, items: [] }
    if (st.k === 'hold' || st.k === 'reach') [g.x, g.z] = st.at
    if (st.k === 'defend') { const p = m.props[st.prop]; g.x = p.x; g.z = p.z; g.r = 7 }
    if (st.k === 'fetch') { g.items = st.items.map(([x, z]) => ({ id: ++this.ids, x, z })); g.max = g.items.length }
    if (st.k === 'waves') { this.wv = 1; g.n = 1; g.max = st.n; this.toSpawn = this.horde(m.lv) }
    if (st.k === 'boss') { this.toSpawn = ['boss']; this.boss = { t: 5, mode: '', left: 0, dx: 0, dz: 0, i: 0 } }
    s.goal = g
    this.spawnT = 0
    this.ev.push('goal', { a: s.wave })
    for (const pl of this.ctx.players) if (!pl.bot) this.ctx.vibrate(pl.id, [80, 60, 80])
  }
  private regroup() { for (const h of this.state.heroes) { if (h.st !== 'up') { h.st = 'up'; h.hp = 60; h.rev = 0; h.inv = 2 } else h.hp = Math.min(100, h.hp + 35); h.nades = Math.min(this.maxNades(h.id), h.nades + 1 + this.perk(h.id, 'bomb')) } }
  private lootKind() { const w = this.m?.lv ?? this.state.wave; return pick(this.r, w < 3 ? (['smg', 'shotgun', 'med', 'nade'] as const) : (['smg', 'shotgun', 'rocket', 'med', 'nade', 'rifle', 'flame'] as const)) }
  private kind(w: number): ZKind {
    const x = this.r()
    if (w >= 5 && x < 0.05) return 'brute'
    if (w >= 5 && x < 0.13) return 'armor'
    if (w >= 4 && x < 0.2) return 'bomb'
    if (w >= 3 && x < 0.29) return 'spit'
    return w >= 2 && x < 0.52 ? 'run' : 'walk'
  }
  private horde(w: number) {
    const n = Math.round(Math.min(5 + w * 2.6, 34) * (0.5 + 0.5 * this.crew ** 0.85) * (0.8 + 0.2 * this.hard))
    return Array.from({ length: n }, () => this.kind(w))
  }
  /** Zombie lai rai trong lúc làm nhiệm vụ. */
  private trickle(dt: number, w: number, k: number) {
    const s = this.state
    if (!this.toSpawn.length && s.zeds.length < Math.min(MAX_ALIVE - 6, (4 + w * 0.7 + this.crew * 2.4) * k * (0.75 + 0.25 * this.hard))) this.toSpawn.push(this.kind(w))
    this.release(dt, clamp(2 - w * 0.07 - this.crew * 0.13, 0.4, 2) / k, w)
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
    // Ưu tiên cửa không nằm ngay cạnh người chơi.
    const far = this.spawns.filter(([x, z]) => s.heroes.every((h) => h.st === 'dead' || Math.hypot(h.x - x, h.z - z) > 11))
    const [x, z] = pick(this.r, far.length ? far : this.spawns)
    this.birth(this.toSpawn.pop()!, x, z, w)
  }
  private birth(k: ZKind, x: number, z: number, w: number) {
    const hp = ZED[k].hp * (k === 'boss' ? (0.6 + 0.4 * this.crew) * (this.m ? 0.8 + w * 0.09 : 1) : 1 + (w - 1) * 0.07) * (0.7 + 0.3 * this.hard) * this.late(0.09)
    this.state.zeds.push({ id: ++this.ids, k, x: x + (this.r() - 0.5) * 3, z: z + (this.r() - 0.5) * 3, h: 0, hp, atk: 0, sp: ZED[k].sp * (0.85 + this.r() * 0.3) * (0.9 + 0.1 * this.hard) * Math.min(1.35, this.late(0.02)) })
    if (k === 'boss') { this.bossMax = hp; if (this.state.goal) this.state.goal.max = 0 }
    this.ev.push('spawn', { x, z, a: k, b: round(hp) })
  }
  private bossMax = 1
  /** Sinh tồn: từ đợt 10 zombie khoẻ dần theo cấp số để cuộc nào cũng có hồi kết. */
  private late(step: number) { return this.m ? 1 : (1 + step) ** Math.max(0, this.state.wave - 9) }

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
    for (let i = 0; i < 1 + Math.ceil(this.crew / 2); i++) this.spawnLoot(pick(this.r, ['smg', 'shotgun', 'rocket', 'med'] as const))
  }

  private hero(h: Hero, dt: number) {
    const p = this.p.get(h.id)!
    h.inv = Math.max(0, h.inv - dt)
    p.hurt = Math.max(0, p.hurt - dt)
    p.cd = Math.max(0, p.cd - dt)
    if (h.st === 'dead') return
    // Vừa bị đánh thì năm giây sau mới bắt đầu tự lành
    p.calm += dt
    if (h.st === 'up' && p.calm > 5) h.hp = Math.min(100, h.hp + this.perk(h.id, 'heal') * 2 * dt)
    if (h.st === 'down') {
      h.mv = 0
      const pal = this.state.heroes.find((o) => o.st === 'up' && Math.hypot(o.x - h.x, o.z - h.z) < 2.1)
      if (pal) {
        h.rev += (dt / 2.6) * (1 + this.perk(pal.id, 'medic'))
        if (h.rev >= 1) { h.st = 'up'; h.hp = this.perk(pal.id, 'medic') ? 80 : 45; h.rev = 0; h.inv = 1.8; pal.saves++; this.ev.push('saved', { x: h.x, z: h.z, a: h.id }); this.tell(h.id, 80, 'heal'); this.tell(pal.id, 40, 'heal') }
      } else {
        h.rev = Math.max(0, h.rev - dt * 0.5)
        h.bleed -= dt
        if (h.bleed <= 0) { h.st = 'dead'; this.ev.push('dead', { x: h.x, z: h.z, a: h.id }) }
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
      h.pitch = clamp(h.pitch - q(p.ay) * 1.7 * slow * dt, -0.7, 0.6)
      fire = fire || this.onTarget(h, 0.035)
    } else {
      vx = p.mx; vz = p.my
      const l = Math.hypot(p.ax, p.ay)
      if (l > 0.25) { h.yaw = lerpAngle(h.yaw, Math.atan2(p.ax, p.ay), 1 - Math.exp(-22 * dt)); fire = l > 0.45 || fire }
      else if (Math.hypot(vx, vz) > 0.2 && !fire) h.yaw = lerpAngle(h.yaw, Math.atan2(vx, vz), 1 - Math.exp(-10 * dt))
    }
    const l = Math.hypot(vx, vz)
    if (l > 1) { vx /= l; vz /= l }
    const run = SPEED * (1 + this.perk(h.id, 'legs') * 0.08)
    h.x += vx * run * dt
    h.z += vz * run * dt
    push(this.blocks, h, 0.45)
    h.mv = damp(h.mv, Math.min(l, 1) * SPEED, 12, dt)
    if (p.nade) { p.nade = 0; if (h.nades > 0) { h.nades--; this.throwNade(h) } }
    if (fire && p.cd <= 0) this.shoot(h, p)
  }
  /** Người chơi không đứng chồng lên nhau. */
  private apart() {
    const hs = this.state.heroes.filter((h) => h.st === 'up')
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      const a = hs[i], b = hs[j]
      let dx = b.x - a.x, dz = b.z - a.z
      let d = Math.hypot(dx, dz)
      if (d >= 1) continue
      if (d < 1e-3) { dx = 0.01 * (i + 1); dz = 0.01; d = Math.hypot(dx, dz) }
      const k = ((1 - d) / d) * 0.25
      a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k
      push(this.blocks, a, 0.45); push(this.blocks, b, 0.45)
    }
  }
  private tell(id: string, v: number | number[], s?: string) { if (!this.p.get(id)!.bot) { this.ctx.vibrate(id, v); if (s) this.ctx.sound(id, s) } }

  /** Tia bắn: góc nhìn thứ ba đi từ camera, góc nhìn chung đi từ nòng súng. */
  private aim(h: Hero) {
    const p = this.p.get(h.id)!
    if (this.tps && !p.bot && !p.auto) return { ...camPose(this.blocks, h), skip: 2.6 }
    return { x: h.x, y: 1.25, z: h.z, dx: Math.sin(h.yaw), dy: 0, dz: Math.cos(h.yaw), skip: 0 }
  }
  private trace(o: { x: number; y: number; z: number; dx: number; dy: number; dz: number; skip: number }, range: number, assist: number, past?: Set<Zed>) {
    let d = ray(this.blocks, o.x, o.y, o.z, o.dx, o.dy, o.dz, range)
    if (o.dy < -0.001) d = Math.min(d, -o.y / o.dy)
    let hit: Zed | null = null, head = false
    for (const z of this.state.zeds) {
      if (past?.has(z)) continue
      const t = ZED[z.k]
      const ex = z.x - o.x, ez = z.z - o.z
      const hl = Math.hypot(o.dx, o.dz) || 1
      const along = (ex * o.dx + ez * o.dz) / hl
      if (along < o.skip || along > d) continue
      const off = Math.abs(ex * o.dz - ez * o.dx) / hl
      const w = t.r + along * assist + 0.08
      const y = o.y + (o.dy / hl) * along
      if (off > w || y < -0.2 - along * assist || y > t.h + 0.25 + along * assist) continue
      d = along; hit = z; head = o.dy !== 0 && y > t.h * 0.78
    }
    return { d, hit, head }
  }
  private onTarget(h: Hero, a: number) { return !!this.trace(this.aim(h), GUNS[h.wep].range * 0.85, a).hit }

  private shoot(h: Hero, p: HP) {
    const G = GUNS[h.wep], g = { ...G, dmg: G.dmg * (1 + this.perk(h.id, 'power') * 0.18) }
    p.cd = g.rate * (1 - this.perk(h.id, 'quick') * 0.12)
    const o = this.aim(h)
    const mx = h.x + Math.sin(h.yaw) * 0.9 - Math.cos(h.yaw) * 0.28, mz = h.z + Math.cos(h.yaw) * 0.9 + Math.sin(h.yaw) * 0.28
    if (!p.bot) this.ctx.vibrate(h.id, h.wep === 'smg' || h.wep === 'flame' ? 12 : h.wep === 'pistol' ? 18 : 55)
    if (h.wep === 'rocket') {
      const id = ++this.ids
      const v = 25
      this.state.projs.push({ id, k: 'rocket', x: mx, y: 1.3, z: mz })
      this.pp.set(id, { vx: o.dx * v, vy: o.dy * v + 0.9, vz: o.dz * v, life: 3, owner: h.id })
      this.ev.push('launch', { x: mx, y: 1.3, z: mz, a: h.id })
    } else {
      const ends: number[] = []
      for (let i = 0; i < g.pellets; i++) {
        const a = (this.r() - 0.5) * 2 * g.spread, e = (this.r() - 0.5) * g.spread
        const c = Math.cos(a), s = Math.sin(a)
        const q = { ...o, dx: o.dx * c + o.dz * s, dz: o.dz * c - o.dx * s, dy: o.dy + (o.dy ? e : 0) }
        const as = p.bot || !this.tps ? 0.022 : 0.012
        let t = this.trace(q, g.range, as)
        // Súng trường xuyên tối đa ba con.
        if (h.wep === 'rifle') { const past = new Set<Zed>(); while (t.hit && past.size < 2) { past.add(t.hit); this.hurtZed(t.hit, g.dmg * (t.head ? 1.9 : 1), h, q.dx, q.dz, t.head); t = this.trace(q, g.range, as, past) } }
        ends.push(round(q.x + q.dx * t.d, 10), round(q.y + q.dy * t.d, 10), round(q.z + q.dz * t.d, 10))
        if (t.hit) this.hurtZed(t.hit, g.dmg * (t.head ? 1.9 : 1), h, q.dx, q.dz, t.head)
      }
      this.ev.push('shot', { x: round(mx), y: 1.3, z: round(mz), a: h.id, b: [h.wep, ...ends] })
    }
    if (h.wep !== 'pistol' && --h.ammo <= 0) { this.arm(h, 'pistol'); this.tell(h.id, 30, 'empty') }
  }
  private hurtZed(z: Zed, d: number, h: Hero | null, dx: number, dz: number, head = false) {
    if (z.hp <= 0) return
    z.hp -= d
    const m = z.k === 'boss' || z.k === 'brute' ? 0.03 : 0.16
    z.x += dx * m; z.z += dz * m
    const t = ZED[z.k]
    this.ev.push('hit', { x: round(z.x), y: head ? t.h * 0.9 : t.h * 0.6, z: round(z.z), a: z.k, b: head })
    if (z.hp > 0) return
    if (h) { h.kills++; if (h.st === 'up') h.hp = Math.min(100, h.hp + this.perk(h.id, 'drain') * 2) }
    this.ev.push('die', { x: round(z.x), z: round(z.z), a: z.k, b: round(z.h) })
    if (z.k === 'bomb') this.burst(z)
    if (z.k === 'boss') { this.spawnLoot('rocket', z); this.spawnLoot('med', z) } else if (this.r() < 0.07) this.spawnLoot(this.lootKind(), z)
  }
  /** Con mang bom nổ hại cả hai phe. */
  private burst(z: Zed) {
    z.hp = 0
    this.explode(z.x, 0.8, z.z, 3.4, 120, '')
    for (const h of this.state.heroes) if (Math.hypot(h.x - z.x, h.z - z.z) < 3.2) this.hurtHero(h, ZED.bomb.dmg)
  }
  /** Trùm chiến dịch thay phiên dùng các chiêu đã khai báo. */
  private bossMove(z: Zed, dt: number, tg: Hero | null): boolean {
    const st = this.m?.stages[this.state.wave - 1]
    if (st?.k !== 'boss') return false
    const b = this.boss
    if (b.mode === 'charge') {
      b.left -= dt
      if (b.left > 1.2) { if (tg) { b.dx = tg.x - z.x; b.dz = tg.z - z.z; const l = Math.hypot(b.dx, b.dz) || 1; b.dx /= l; b.dz /= l; z.h = Math.atan2(b.dx, b.dz) } return true }
      z.x += b.dx * 13 * dt; z.z += b.dz * 13 * dt
      for (const h of this.state.heroes) if (Math.hypot(h.x - z.x, h.z - z.z) < 2.1 && h.inv <= 0) { this.hurtHero(h, 30); h.inv = Math.max(h.inv, 0.8) }
      if (b.left <= 0) { b.mode = ''; b.t = 5; this.ev.push('stomp', { x: z.x, y: 0, z: z.z }) }
      return true
    }
    if ((b.t -= dt) > 0 || !tg) return false
    const mv = st.moves[b.i++ % st.moves.length]
    b.t = 6.5
    if (mv === 'charge') { b.mode = 'charge'; b.left = 2.1; this.ev.push('roar', { x: z.x, z: z.z }) }
    else if (mv === 'volley') { for (let i = 0; i < 7; i++) this.lob(z, tg.x + (this.r() - 0.5) * 9 * (i ? 1 : 0), tg.z + (this.r() - 0.5) * 9 * (i ? 1 : 0), 2.6) }
    else { this.ev.push('roar', { x: z.x, z: z.z }); for (let i = 0; i < 3 + this.crew && this.state.zeds.length < MAX_ALIVE; i++) { const a = this.r() * 6.28, q = { x: z.x + Math.sin(a) * 5, z: z.z + Math.cos(a) * 5 }; push(this.blocks, q, 0.6); this.birth('run', q.x, q.z, this.m!.lv) } }
    return false
  }
  private lob(z: Zed, x: number, y: number, h: number) {
    const dx = x - z.x, dz = y - z.z
    const id = ++this.ids, T = Math.max(0.35, Math.hypot(dx, dz) / 13)
    this.state.projs.push({ id, k: 'acid', x: z.x, y: h, z: z.z })
    this.pp.set(id, { vx: dx / T, vy: 4.9 * T - (h - 0.8) / T, vz: dz / T, life: 3, owner: '' })
    this.ev.push('spit', { x: z.x, y: h, z: z.z })
  }
  private throwNade(h: Hero) {
    const id = ++this.ids
    const v = 11
    this.state.projs.push({ id, k: 'nade', x: h.x, y: 1.5, z: h.z })
    this.pp.set(id, { vx: Math.sin(h.yaw) * v, vy: 5 + h.pitch * 7, vz: Math.cos(h.yaw) * v, life: 1.5, owner: h.id })
  }
  private explode(x: number, y: number, z: number, r: number, dmg: number, owner: string) {
    this.ev.push('boom', { x: round(x), y: round(y), z: round(z) })
    const h = this.state.heroes.find((o) => o.id === owner) ?? null
    for (const e of this.state.zeds) { const d = Math.hypot(e.x - x, e.z - z); if (d < r + ZED[e.k].r) this.hurtZed(e, dmg * (1 - (d / (r + 1.5)) * 0.6), h, (e.x - x) / (d || 1), (e.z - z) / (d || 1)) }
    for (const o of this.state.heroes) if (Math.hypot(o.x - x, o.z - z) < 14) this.tell(o.id, 110)
  }
  private hurtHero(h: Hero, d: number) {
    if (h.st !== 'up' || h.inv > 0 || this.state.phase === 'won') return
    h.hp -= d * (0.6 + 0.4 * this.hard) * (1 - this.perk(h.id, 'tough') * 0.15) * this.late(0.07)
    const p = this.p.get(h.id)!
    p.calm = 0
    this.ev.push('ouch', { x: h.x, z: h.z, a: h.id })
    if (!p.hurt) { p.hurt = 0.25; this.tell(h.id, 90, 'hurt') }
    if (h.hp > 0) return
    h.hp = 0; h.st = 'down'; h.bleed = 25; h.rev = 0
    this.ev.push('down', { x: h.x, z: h.z, a: h.id })
    this.tell(h.id, [250, 100, 250], 'down')
  }

  private zeds(dt: number) {
    const s = this.state
    const zs = s.zeds
    const up = s.heroes.filter((h) => h.st === 'up' && h.inv < 1.5)
    const tb = this.target()
    for (const z of zs) {
      const t = ZED[z.k]
      z.atk = Math.max(0, z.atk - dt)
      let tg: Hero | null = null, td = Infinity
      for (const h of up) { const d = Math.hypot(h.x - z.x, h.z - z.z); if (d < td) { td = d; tg = h } }
      if (z.k === 'boss' && this.bossMove(z, dt, tg)) continue
      if (tb) {
        const d = gap(tb, z.x, z.z)
        if (d < t.reach && z.k !== 'spit' && d < td) {
          z.h = lerpAngle(z.h, Math.atan2(tb.x - z.x, tb.z - z.z), 1 - Math.exp(-7 * dt))
          if (z.atk <= 0) { z.atk = t.cd; if (z.k === 'bomb') this.burst(z); s.goal!.hp = Math.max(0, s.goal!.hp - (t.dmg * (z.k === 'bomb' ? 1.5 : 0.55)) / (900 + this.crew * 130)); this.ev.push('bang', { x: z.x, z: z.z }) }
          continue
        }
      }
      if (!tg) { if (tb) { const [ax, az] = this.nav.dir(this.flow, z.x, z.z); z.x += ax * z.sp * dt; z.z += az * z.sp * dt } continue }
      let dx = tg.x - z.x, dz = tg.z - z.z
      const see = td < 12 && ray(this.blocks, z.x, 0.9, z.z, dx / td, 0, dz / td, td) >= td - 0.01
      if (td < t.reach + (z.k === 'spit' ? 0 : 0.35) && see && z.atk <= 0) {
        z.atk = t.cd
        z.h = Math.atan2(dx, dz)
        if (z.k === 'spit') this.lob(z, tg.x, tg.z, 1.6)
        else if (z.k === 'bomb') { this.burst(z); continue }
        else {
          this.hurtHero(tg, t.dmg)
          if (z.k === 'boss') { this.ev.push('stomp', { x: z.x, y: 0, z: z.z }); for (const h of up) if (h !== tg && Math.hypot(h.x - z.x, h.z - z.z) < 4) this.hurtHero(h, t.dmg * 0.6) }
        }
      }
      if (!see || td > 9) [dx, dz] = this.nav.dir(this.flow, z.x, z.z)
      else { dx /= td; dz /= td }
      // Vung tay thì đứng lại, kẻ phun axit giữ khoảng cách.
      const hold = z.atk > t.cd - 0.45 || (see && td < (z.k === 'spit' ? 8 : t.reach * 0.8))
      if (!hold) { z.x += dx * z.sp * dt; z.z += dz * z.sp * dt }
      if (dx || dz) z.h = lerpAngle(z.h, Math.atan2(dx, dz), 1 - Math.exp(-7 * dt))
    }
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i], ra = ZED[a.k].r
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j]
        const dx = b.x - a.x, dz = b.z - a.z
        const m = ra + ZED[b.k].r
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue
        const d = Math.hypot(dx, dz)
        if (d >= m || d < 1e-4) continue
        const k = ((m - d) / d) * 0.35, wa = ZED[b.k].r / m
        a.x -= dx * k * wa; a.z -= dz * k * wa
        b.x += dx * k * (1 - wa); b.z += dz * k * (1 - wa)
      }
      push(this.blocks, a, Math.min(ra, 0.7))
    }
    s.zeds = zs.filter((z) => z.hp > 0)
  }
  private projs(dt: number) {
    const s = this.state
    s.projs = s.projs.filter((q) => {
      const v = this.pp.get(q.id)!
      v.life -= dt
      v.vy -= (q.k === 'rocket' ? 1.5 : 9.8) * dt
      const l = Math.hypot(v.vx, v.vy, v.vz), n = l * dt
      const wall = l > 0.01 && ray(this.blocks, q.x, q.y, q.z, v.vx / l, v.vy / l, v.vz / l, n + 0.15) < n + 0.15
      if (q.k === 'nade') {
        if (wall) { v.vx *= -0.35; v.vz *= -0.35 } else { q.x += v.vx * dt; q.z += v.vz * dt }
        q.y += v.vy * dt
        if (q.y < 0.15) { q.y = 0.15; v.vy = Math.abs(v.vy) * 0.35; v.vx *= 0.6; v.vz *= 0.6 }
        if (v.life > 0) return true
        this.explode(q.x, 0.3, q.z, 5.2 * (1 + this.perk(v.owner, 'bomb') * 0.15), 170, v.owner)
      } else {
        q.x += v.vx * dt; q.y += v.vy * dt; q.z += v.vz * dt
        const out = wall || q.y <= 0.1 || v.life <= 0 || Math.abs(q.x) > R || Math.abs(q.z) > R
        if (q.k === 'rocket') {
          if (!out && !s.zeds.some((z) => Math.hypot(z.x - q.x, z.z - q.z) < ZED[z.k].r + 0.3 && q.y < ZED[z.k].h)) return true
          this.explode(q.x, Math.max(q.y, 0.3), q.z, 4.4, GUNS.rocket.dmg, v.owner)
        } else {
          const h = s.heroes.find((o) => o.st === 'up' && Math.hypot(o.x - q.x, o.z - q.z) < 0.9 && q.y < 1.9)
          if (!out && !h) return true
          this.ev.push('acid', { x: q.x, y: q.y, z: q.z })
          for (const o of s.heroes) if (Math.hypot(o.x - q.x, o.z - q.z) < 1.6) this.hurtHero(o, ZED.spit.dmg)
        }
      }
      this.pp.delete(q.id)
      return false
    })
  }
  private spawnLoot(k: Loot, at?: { x: number; z: number }) {
    const o = at ? { x: at.x + (this.r() - 0.5) * 2, z: at.z + (this.r() - 0.5) * 2 } : { x: (this.r() - 0.5) * 34, z: (this.r() - 0.5) * 34 }
    push(this.blocks, o, 0.8)
    this.state.drops.push({ id: ++this.ids, k, x: round(o.x), z: round(o.z) })
    if (this.state.drops.length > 14) this.state.drops.shift()
  }
  private loot(dt: number) {
    const s = this.state
    if (s.phase === 'wave' && (this.dropT -= dt) <= 0) { this.dropT = 17 - Math.min(8, this.crew); this.spawnLoot(this.lootKind(), this.m ? pick(this.r, s.heroes) : undefined) }
    s.drops = s.drops.filter((d) => {
      const h = s.heroes.find((o) => o.st === 'up' && Math.hypot(o.x - d.x, o.z - d.z) < 1.3 && !(d.k === 'med' && o.hp >= 100) && !(d.k === 'nade' && o.nades >= this.maxNades(o.id)))
      if (!h) return true
      if (d.k === 'med') h.hp = Math.min(100, h.hp + 50)
      else if (d.k === 'nade') h.nades = Math.min(this.maxNades(h.id), h.nades + 2)
      else { h.ammo = (h.wep === d.k ? h.ammo : 0) + Math.round(GUNS[d.k].ammo * (1 + this.perk(h.id, 'pack') * 0.4)); h.wep = d.k }
      this.ev.push('loot', { x: d.x, y: 0.8, z: d.z, a: d.k })
      this.tell(h.id, 40, d.k === 'med' ? 'heal' : 'pickup')
      return false
    })
  }

  private bot(h: Hero, p: HP, dt: number): [number, number, boolean] {
    const s = this.state
    let tg: Zed | null = null, td = 19
    for (const z of s.zeds) { const d = Math.hypot(z.x - h.x, z.z - h.z); if (d < td && ray(this.blocks, h.x, 1.25, h.z, (z.x - h.x) / d, 0, (z.z - h.z) / d, d) >= d - 0.05) { td = d; tg = z } }
    if ((p.think -= dt) <= 0) {
      p.think = 0.4 + this.r() * 0.2
      const near = <T extends { x: number; z: number }>(l: T[], m: number) => l.map((o) => ({ o, d: Math.hypot(o.x - h.x, o.z - h.z) })).filter((q) => q.d < m).sort((a, b) => a.d - b.d)[0]?.o
      const fallen = near(s.heroes.filter((o) => o.st === 'down'), 40)
      const drop = near(s.drops.filter((d) => (d.k === 'med' ? h.hp < 60 : d.k === 'nade' ? false : h.wep === 'pistol')), 22)
      const want = this.errand(h)
      const lead = s.heroes.find((o) => o !== h && o.st === 'up' && !this.p.get(o.id)!.bot && !this.p.get(o.id)!.auto)
      p.goal = fallen ?? (want && drop && Math.hypot(drop.x - h.x, drop.z - h.z) > 9 ? null : drop) ?? want ?? (lead && Math.hypot(lead.x - h.x, lead.z - h.z) > 6 ? lead : null)
      if (p.goal) this.nav.field([p.goal], p.field)
    }
    let vx = 0, vz = 0
    if (p.goal) { if (Math.hypot(p.goal.x - h.x, p.goal.z - h.z) > 1) [vx, vz] = this.nav.dir(p.field, h.x, h.z) }
    // Lùi khỏi đám đông, trọng số tăng dần khi chúng áp sát.
    for (const z of s.zeds) { const d = Math.hypot(z.x - h.x, z.z - h.z); const safe = 4.6 + ZED[z.k].r; if (d < safe) { const w = ((safe - d) / safe) * 2.2; vx += ((h.x - z.x) / d) * w - ((h.z - z.z) / d) * w * 0.45; vz += ((h.z - z.z) / d) * w + ((h.x - z.x) / d) * w * 0.45 } }
    const edge = Math.max(Math.abs(h.x), Math.abs(h.z))
    if (edge > R - 6) { vx -= (h.x / edge) * 1.1; vz -= (h.z / edge) * 1.1 }
    let fire = false
    if (tg) {
      const e = wrapAngle(Math.atan2(tg.x - h.x, tg.z - h.z) - h.yaw)
      h.yaw = wrapAngle(h.yaw + clamp(e, -6 * dt, 6 * dt))
      fire = Math.abs(e) < 0.12 && this.r() < 0.75
      if (h.nades && s.zeds.filter((z) => Math.hypot(z.x - tg!.x, z.z - tg!.z) < 4).length > 6 && td > 6) p.nade = 1
    } else if (vx || vz) h.yaw = lerpAngle(h.yaw, Math.atan2(vx, vz), 1 - Math.exp(-8 * dt))
    h.pitch = 0
    return [vx, vz, fire]
  }
  /** Chỗ máy nên tới để làm nhiệm vụ. */
  private errand(h: Hero): { x: number; z: number } | null {
    const g = this.state.goal
    if (!g || g.k === 'waves' || g.k === 'boss') return null
    const i = this.state.heroes.indexOf(h)
    if (g.k === 'fetch') return g.items[i % Math.max(1, g.items.length)] ?? null
    const o = { ...ringOf(g.x, g.z, g.k === 'defend' ? 5.5 : g.k === 'reach' ? 1 : 2.7)[(i * 3) % 8] }
    push(this.blocks, o, 0.6)
    return o
  }
  private finish() {
    const s = this.state
    const n = s.mission
    const rows = [...s.heroes].sort((a, b) => b.kills + b.saves * 5 - a.kills - a.saves * 5)
    this.ctx.end({
      ...(this.m && s.phase === 'won' && missionOf({ mode: 'camp', mission: String(n + 1) }) !== missionOf({ mode: 'camp', mission: '1' }) ? { next: { mission: String(n + 1) } } : {}),
      title: this.m ? (s.phase === 'won' ? (n === 12 ? msg('Bình minh đã lên. Cả đội thoát rồi!') : msg('Qua màn {0}: {1}', n, msg(this.m.name))) : msg('Gục ngã ở màn {0}: {1}', n, msg(this.m.name))) : s.phase === 'won' ? msg('Cả đội sống sót!') : s.waves ? msg('Thất thủ ở đợt {0}', s.wave) : msg('Trụ được {0} đợt', Math.max(0, s.wave - 1)),
      rows: rows.map((h, i) => { const p = this.ctx.players.find((x) => x.id === h.id)!; return { id: h.id, name: p.name, color: p.color, rank: i + 1, detail: msg('{0} hạ, {1} cứu', h.kills, h.saves) } }),
    })
  }
}
