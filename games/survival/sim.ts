import { clamp, lerp, msg, rng, round, wrapAngle, type GameHost, type HostCtx } from '@arcade/sdk'
import { GUNS, PISTOL } from '../fps/kit'
import { walk, TALL, type Body } from '../fps/world'
import { cars, clear, dist, drops, dropY, FLY, ground, houses, INTRO, land, OUTRO, route, SPEED, spots, stations, terrain, type Point } from './island'
import { AMMO, AMMOS, ARMOR, CARRY, DRINK, FEED, has, KIT, mark, none, USE } from './items'

export const ABOARD = 0, DIVE = 1, GLIDE = 2, LIVE = 3, DOWN = 4, OUT = 5
export interface Actor extends Point {
  y: number; a: number; p: number; team: number; f: number; g: number; hp: number; v: number; k: number
  /** Đang làm gì, cộng các cờ ở dưới. */ m: number
}
export const CROUCH = 1, LOADING = 2, AIMING = 4, USING = 8, PLATED = 16, SPRINT = 32, SLIDE = 64
/** Hòm đồ của người bị loại (who >= 0) hoặc khẩu súng vứt xuống (who = -1). g là khẩu nằm trên cùng. */
export interface Pile extends Point { y: number; who: number; g: number; guns: [number, number][]; ammo: number[]; kits: number; drinks: number; armor: number }
interface Vehicle extends Point { y: number; a: number; driver: number; hp: number; s: number }
interface Circle extends Point { r: number }
interface Strike extends Point { at: number }
/** Thùng tiếp tế thả dù: ai tới trước lấy trước. */
export interface Crate extends Point { y: number; open: boolean }
/** Dòng báo hạ gục, a = -1 là khí độc hoặc tên lửa. */
export interface Feed { a: number; b: number; t: number }
interface Shot extends Point { i: number; y: number; t: number }
export interface Match {
  time: number; actors: Actor[]; cars: Vehicle[]; zone: Circle; next: Circle; wait: number; close: number
  red: Strike | null; missiles: Strike[]; ruins: number[]; used: number[]; /** Bitmap món đã nhặt, đọc bằng has(). */ taken: string; piles: Pile[]
  shots: Shot[]; crates: Crate[]; feed: Feed[]; alive: number; teams: number; winner: number
  /** Chỗ trực thăng đáp rước đội thắng. */
  over: { t: number; x: number; y: number; z: number; a: number } | null
}
export interface Controls { x: number; z: number; a: number; p: number; fire: boolean; aim: boolean; jump: number; use: boolean; reload: number; heal: number; swap: number; drink: number; crouch: boolean }
export const neutral = (): Controls => ({ x: 0, z: 0, a: Math.PI / 2, p: 0, fire: false, aim: false, jump: 0, use: false, reload: 0, heal: 0, swap: 0, drink: 0, crouch: false })
interface Unit extends Actor, Body {
  i: number; bot: boolean; mag: number; alt: number; altMag: number; shotAt: number; armor: number; kits: number; reload: number; cool: number
  input: Controls; prev: Controls; action: string; timer: number; bleed: number; lastHit: number; by: number
  ammo: number[]; drinks: number; boost: number; using: '' | 'kit' | 'drink'; useAt: number; heat: number; slide: number; ready: number; sight: number; burst: number; got: string; gotAt: number
  tap: boolean; interact: boolean; protection: number; goal: Point; think: number; target: number; jumpAt: number; steer: number; side: number; lost: number; px: number; pz: number; rank: number; hit: number
}
export interface Hud {
  /** Đang chiếu phim mở đầu hay kết thúc thì ẩn nút. */ filming: boolean; canJump: boolean; f: number; hp: number; g: number; armor: number; kits: number; mag: number; reload: number
  action: string; progress: number; vehicle: boolean; hurt: boolean; hit: boolean; bleed: number
  /** Khẩu thứ hai đang đeo, -1 là chưa có; hướng vừa bị bắn. */
  alt: number; from: number | null
  /** Đạn dự trữ cho súng đang cầm, nước tăng lực, còn bao lâu sức bật; đang dùng món gì; vừa nhặt gì. */
  ammo: number; drinks: number; boost: number; using: string; got: string; m: number
}
const tau = Math.PI * 2
const choose = (n: unknown, cap = 1) => clamp(Number(n) || 0, -cap, cap)
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
const blank = () => ({ x: 0, z: 0, r: 435 })
const radii = [435, 300, 185, 105, 52, 20, 4, 0]
/** Mỗi vòng: chờ bao lâu rồi thu trong bao lâu, tính ở trận vừa (khoảng 12 phút). */
const WAIT = [120, 90, 75, 62, 50, 38, 26], SHRINK = [70, 60, 52, 44, 36, 28, 22]
export const PACE: Record<string, number> = { short: .58, mid: 1, long: 1.5 }
function targetZone(q: Circle, r: number, random: () => number) {
  const a = random() * tau, d = (q.r - r) * (.23 + random() * .46)
  return { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d, r }
}
export class Survival implements GameHost<Match> {
  state: Match
  units: Unit[] = []
  world = terrain([])
  private random: () => number
  private level: number
  private zones: Circle[] = [blank()]
  private clock = 0
  private pace: number
  private ring = 0
  private ringAt = INTRO + FLY
  private nextRed = 100
  private nextCrate = 85
  private teams = new Set<number>()
  constructor(private ctx: HostCtx) {
    this.random = rng(ctx.seed)
    const o = ctx.options, count = o.size === '100' ? 100 : 64
    this.pace = PACE[o.length] ?? 1
    this.level = o.level === 'easy' ? 0 : o.level === 'hard' ? 2 : 1
    for (const r of radii.slice(1)) this.zones.push(targetZone(this.zones.at(-1)!, r, this.random))
    const targets = new Map<number, Point>()
    // Mỗi tổ nhắm xuống một chỗ có súng nằm trên mặt đất, cách tổ khác một quãng
    const camps = drops.filter(d => d.type < ARMOR && Math.abs(d.y - ground(d.x,d.z)) < .5), pickCamp = () => {
      let best = camps[0], far = -1
      for (let k = 0; k < 7; k++) { const c = camps[Math.floor(this.random() * camps.length)], e = Math.min(60, ...[...targets.values()].map(v => dist(v,c))); if (e > far) { far = e; best = c } }
      return best
    }
    const people = ctx.players.filter(p => !p.bot).length
    for (let i = 0; i < count; i++) {
      const team = o.mode === 'squad' ? i >> 2 : o.mode === 'lone' && i >= people ? people + ((i - people) >> 2) : i
      this.teams.add(team)
      if (!targets.has(team)) targets.set(team, pickCamp())
      const loc = targets.get(team)!
      const goal = { x: loc.x + (this.random() - .5) * 5, z: loc.z + (this.random() - .5) * 5 }
      this.units.push({
        i, team, bot: ctx.players[i]?.bot ?? true, ...route(0), a: Math.PI / 2, p: 0, f: ABOARD, hp: 100, k: 0, v: -1,
        h: TALL, vx: 0, vy: 0, vz: 0, gr: false, g: PISTOL, mag: GUNS[PISTOL].mag, alt: -1, altMag: 0, shotAt: -10, armor: 0, kits: 1,
        input: neutral(), prev: neutral(), m: 0, ammo: [36, 0, 0, 0], drinks: 0, boost: 0, using: '', useAt: 0, heat: 0, slide: 0, ready: 0, sight: 0, burst: 0, got: '', gotAt: -9, action: '', timer: 0, bleed: 0, lastHit: -10, by: -1, reload: 0, cool: 0, hit: -10,
        tap: false, interact: false, protection: 0, goal, jumpAt: INTRO + (goal.x + 380) / SPEED + this.random() * .8, think: this.random() * .32, target: -1, steer: 0, side: 0, lost: 0, px: 0, pz: 0, rank: 0,
      })
    }
    this.state = {
      time: 0, actors: this.units, cars: cars.map((p,i) => ({ ...p, y: land(p.x, p.z), driver: -1, s: 0, hp: 150 + (i % 2 ? -40 : 0) })),
      zone: blank(), next: this.zones[1], wait: this.ringAt + WAIT[0] * this.pace, close: this.ringAt + (WAIT[0] + SHRINK[0]) * this.pace, red: null, missiles: [], ruins: [], used: [], taken: none(drops.length), piles: [],
      shots: [], crates: [], feed: [], alive: count, teams: this.teams.size, winner: -1, over: null,
    }
  }
  private player(id: string) { return this.units[this.ctx.players.findIndex(p => p.id === id)] }
  setOnline(id: string, online: boolean) {
    const u = this.player(id)
    if (!u || u.bot === !online) return
    u.tap = u.interact = false
    u.bot = !online
    u.prev = u.input = { ...neutral(), a: u.a, p: u.p }
  }
  input(id: string, d: Partial<Controls>) {
    const u = this.player(id)
    if (!u || u.bot || !d) return
    u.tap ||= !!d.fire && !u.input.fire
    u.interact ||= !!d.use && !u.input.use
    u.input = { x: choose(d.x), z: choose(d.z), a: wrapAngle(choose(d.a, 1000)), p: choose(d.p, 1.35), fire: !!d.fire, aim: !!d.aim,
      jump: choose(d.jump, 1e6), use: !!d.use, reload: choose(d.reload, 1e6), heal: choose(d.heal, 1e6), swap: choose(d.swap, 1e6), drink: choose(d.drink, 1e6), crouch: !!d.crouch }
  }
  hud(id: string): Hud | null {
    const u = this.player(id)
    if (!u) return null
    const now = this.state.time
    return { filming: now<INTRO || !!this.state.over, canJump: now>=INTRO && (u.f!==GLIDE || u.y-Math.max(land(u.x,u.z),this.world.floor(u.x,u.y,u.z))>17), f: u.f, g: u.g, mag: u.mag, reload: round(u.reload, 10), armor: Math.ceil(u.armor), hp: Math.ceil(u.hp), kits: u.kits,
      action: u.action, progress: round(u.using ? u.useAt / USE[u.using] : u.timer, 20), bleed: Math.ceil(u.bleed), vehicle: u.v >= 0, hurt: now - u.lastHit < .35, hit: now - u.hit < .17, alt: u.alt,
      ammo: u.ammo[FEED[u.g]], drinks: u.drinks, boost: Math.ceil(u.boost), using: u.using, got: now - u.gotAt < 1.8 ? u.got : '', m: u.m,
      from: u.by >= 0 && now - u.shotAt < 1.2 ? round(bearing(u, this.units[u.by]), 100) : null }
  }
  snapshot(): Match {
    const s = this.state
    return { ...s, time: round(s.time), actors: this.units.map(u => ({
      x: round(u.x), y: round(u.y), z: round(u.z), a: round(u.a, 1000), p: round(u.p, 1000), team: u.team, f: u.f,
      g: u.g, hp: Math.ceil(u.hp), v: u.v, k: u.k, m: u.m,
    })), cars: s.cars.map(c => ({ ...c, x: round(c.x), y: round(c.y), z: round(c.z), a: round(c.a), s: round(c.s), hp: Math.ceil(c.hp) })),
      shots: s.shots.slice(), ruins: s.ruins.slice(), used: s.used.slice(), piles: s.piles.map(q => ({ x: q.x, y: q.y, z: q.z, who: q.who, g: q.g }) as Pile), missiles: s.missiles.slice(),
      crates: s.crates.map(c => ({ ...c, y: round(c.y) })), feed: s.feed.slice() }
  }
  private exit(u: Unit) {
    if (u.v < 0) return
    const car = this.state.cars[u.v]
    car.driver = -1; car.s = 0
    u.v = -1
    for (const offset of [Math.PI/2, -Math.PI/2, Math.PI, 0]) {
      const d = Math.abs(offset) === Math.PI/2 ? 2.1 : 3
      const x = car.x + Math.sin(car.a + offset) * d, z = car.z + Math.cos(car.a + offset) * d
      const y = this.base(x,car.y,z)
      if (this.world.hit(x,y,z,TALL) || !clear(this.world,u,{x,y,z})) continue
      u.x = x; u.z = z
      break
    }
    u.y = this.base(u.x, car.y, u.z)
  }
  /** Mặt đất hoặc mặt cầu mà xe ở độ cao y đang chạy trên đó. */
  private base(x: number, y: number, z: number) { return Math.max(land(x,z), this.world.floor(x, y + .7, z)) }
  private eliminate(u: Unit) {
    if (u.f === OUT) return
    this.exit(u)
    this.state.feed = [...this.state.feed.slice(-3), { a: u.by, b: u.i, t: round(this.state.time) }]
    u.hp = 0; u.f = OUT; u.action = ''; u.timer = 0; u.using = ''
    this.spill(u)
    if (u.by >= 0) this.units[u.by].k++
    if (!this.units.some(v => v.team === u.team && v.f < DOWN)) {
      const rank = this.teams.size
      this.teams.delete(u.team)
      for (const v of this.units) if (v.team === u.team) {
        if (v.f === DOWN) { v.f = OUT; v.hp = 0; this.spill(v); if (v.by >= 0) this.units[v.by].k++ }
        v.rank = rank
      }
    }
  }
  /** Người bị loại để lại hòm đồ: súng, đạn, thuốc, giáp. */
  private spill(u: Unit) {
    const r = this.random, guns = ([[u.g, u.mag], [u.alt, u.altMag]] as [number, number][]).filter(q => q[0] >= 0 && q[0] !== PISTOL)
    const ammo = u.bot ? [0, 0, 0, 0] : u.ammo.slice()
    if (u.bot) { ammo[0] = 15 + Math.floor(r() * 20); for (const [g] of guns) ammo[FEED[g]] += AMMOS[FEED[g]].pack * (1 + Math.floor(r() * 2)) }
    this.pile({ x: round(u.x), z: round(u.z), y: round(Math.max(land(u.x, u.z), this.world.floor(u.x, u.y + .1, u.z))), who: u.i, g: guns[0]?.[0] ?? -1, guns, ammo, kits: u.bot ? Math.floor(r() * 2.4) : u.kits, drinks: u.bot ? Math.floor(r() * 2.4) : u.drinks, armor: Math.ceil(u.armor) })
    u.alt = -1; u.g = PISTOL; u.mag = GUNS[PISTOL].mag; u.ammo = [24, 0, 0, 0]; u.kits = u.drinks = u.armor = 0
  }
  private pile(q: Pile) { this.state.piles = [...this.state.piles.slice(-55), q] }
  private toss(u: Unit, g: number, mag: number) {
    if (g < 0 || g === PISTOL) return
    this.pile({ x: round(u.x + Math.sin(u.a) * .8), z: round(u.z + Math.cos(u.a) * .8), y: round(u.y), who: -1, g, guns: [[g, mag]], ammo: [0, 0, 0, 0], kits: 0, drinks: 0, armor: 0 })
  }
  private say(u: Unit, text: string) {
    if (u.bot) return
    u.got = text; u.gotAt = this.state.time
    this.ctx.sound(this.ctx.players[u.i].id, 'pickup')
  }
  /** Lấy một món, trả về false nếu đã đủ. */
  private stow(u: Unit, type: number) {
    if (type === ARMOR) { if (u.armor >= 60) return false; u.armor = 60 }
    else if (type === KIT) { if (u.kits >= CARRY) return false; u.kits++ }
    else if (type === DRINK) { if (u.drinks >= CARRY) return false; u.drinks++ }
    else { const k = type - AMMO, q = AMMOS[k]; if (u.ammo[k] >= q.cap) return false; u.ammo[k] = Math.min(q.cap, u.ammo[k] + q.pack) }
    return true
  }
  /** Mở hòm: đạn, thuốc, giáp lấy hết; súng thì lấy khi còn chỗ. */
  private rob(u: Unit, q: Pile) {
    AMMOS.forEach((a, k) => { const n = Math.min(q.ammo[k], a.cap - u.ammo[k]); u.ammo[k] += n; q.ammo[k] -= n })
    const kits = Math.min(q.kits, CARRY - u.kits), drinks = Math.min(q.drinks, CARRY - u.drinks)
    u.kits += kits; q.kits -= kits; u.drinks += drinks; q.drinks -= drinks
    if (q.armor > u.armor) { const old = u.armor; u.armor = q.armor; q.armor = old }
    const full = u.g !== PISTOL && u.alt >= 0 && u.alt !== PISTOL
    const i = q.guns.findIndex(([g]) => g !== u.g && g !== u.alt)
    // Đủ hai khẩu rồi thì lần mở thứ hai mới đổi khẩu đang cầm
    if (i >= 0 && (!full || q.armor < 0)) { const [g, mag] = q.guns.splice(i, 1)[0]; this.take(u, g, mag) }
    q.armor = q.guns.length ? -1 : 0
    q.g = q.guns[0]?.[0] ?? -1
    if (!q.guns.length) this.state.piles = this.state.piles.filter(o => o !== q)
  }
  private damage(u: Unit, dmg: number, by = -1) {
    if (u.f === OUT || u.f === ABOARD || this.teams.size <= 1) return
    if (by >= 0) {
      if (u.protection > this.state.time) return
      const absorb = Math.min(u.armor, dmg * .55)
      u.armor -= absorb; dmg -= absorb; u.by = by; u.shotAt = this.state.time; this.units[by].hit = this.state.time
      if (u.bot) u.target = by
    }
    u.lastHit = this.state.time; u.timer = 0
    if (by >= 0) u.using = ''
    u.hp = Math.max(0, u.hp - dmg)
    if (u.hp > 0) return
    if (u.f === LIVE && this.units.some(p => p !== u && p.team === u.team && p.f < DOWN)) {
      this.exit(u); u.f = DOWN; u.bleed = 22; u.hp = 34; u.action = ''; u.reload = 0
    } else this.eliminate(u)
  }
  private air(u: Unit, dt: number, jump: boolean) {
    const t = this.state.time
    if (u.f === ABOARD) {
      Object.assign(u, route(t))
      if (t < INTRO || (!jump && t < INTRO + FLY)) return
      u.f = DIVE; u.vy = -3
    } else if (jump) u.f = u.f === DIVE ? GLIDE : DIVE
    const floor = Math.max(land(u.x, u.z), this.world.floor(u.x, u.y, u.z))
    if (u.y - floor < 17) u.f = GLIDE
    const open = u.f === GLIDE, speed = open ? 14 : 12, q = u.input
    const forward = clamp(.32 - q.z * .76, -.5, 1), side = q.x * .85
    const x = u.x + (Math.sin(u.a) * forward - Math.cos(u.a) * side) * speed * dt
    const z = u.z + (Math.cos(u.a) * forward + Math.sin(u.a) * side) * speed * dt
    if (!this.world.hit(x, u.y, z, TALL) && Math.hypot(x, z) < 440) { u.x = x; u.z = z }
    u.vy = lerp(u.vy, open ? -5 : -24, Math.min(1, dt * 6))
    const y = Math.max(this.world.floor(u.x, u.y, u.z), land(u.x, u.z))
    u.y += u.vy * dt
    if (u.y <= y) { u.y = y; u.gr = true; u.vy = 0; u.f = LIVE; u.think = 0; u.protection = t + 3 }
  }
  private drive(u: Unit, dt: number) {
    const c = this.state.cars[u.v], bike = u.v % 2
    // Có đà: đạp ga lên dần, buông ga trôi thêm một đoạn, đứng yên thì không quay được đầu
    const want = -u.input.z * (bike ? 19 : 15) * (u.input.z > 0 ? .45 : 1)
    c.s += clamp(want - c.s, -(Math.abs(want) < Math.abs(c.s) ? 13 : 8) * dt, 8 * dt)
    c.a = wrapAngle(c.a - u.input.x * dt * 1.9 * clamp(c.s / 6, -1, 1))
    const d = c.s * dt
    const x = c.x + Math.sin(c.a) * d, z = c.z + Math.cos(c.a) * d
    const y = this.base(x,c.y,z)
    if (y > 0 && y - c.y < 1.6 && !this.world.hit(x, y + .2, z, 1.65, bike ? .65 : 1.2)) {
      c.x = u.x = x; c.z = u.z = z; c.y = y; u.y = y + .65
    } else c.s *= -.25
  }
  /** Đeo được hai khẩu: chỗ trống hoặc súng lục bị thay trước, không thì thay khẩu đang cầm. */
  private take(u: Unit, k: number, mag = GUNS[k].mag) {
    if (u.g !== PISTOL && (u.alt < 0 || u.alt === PISTOL)) { u.alt = u.g; u.altMag = u.mag }
    else if (u.alt < 0) { u.alt = PISTOL; u.altMag = u.mag }
    else this.toss(u, u.g, u.mag)
    u.g = k; u.mag = mag; u.reload = 0; u.cool = .7
  }
  private reload(u: Unit) {
    if (u.reload <= 0 && u.mag < GUNS[u.g].mag && (u.bot || u.ammo[FEED[u.g]] > 0)) { u.reload = GUNS[u.g].load * 1.15; u.using = '' }
  }
  private loaded(u: Unit) {
    const full = GUNS[u.g].mag, k = FEED[u.g], n = u.bot ? full - u.mag : Math.min(full - u.mag, u.ammo[k])
    u.reload = 0; u.mag += n; if (!u.bot) u.ammo[k] -= n
  }
  private fire(u: Unit) {
    const gun = GUNS[u.g], aim = u.input.aim
    if (u.cool > 0 || u.reload > 0 || u.ready > 0) return
    if (!u.mag) return this.reload(u)
    u.mag--; u.cool = 1 / gun.rate
    u.heat = Math.min(1, u.heat + gun.kick * 7)
    // Vừa chạy vừa bắn, bắn liền tay thì tản; ngồi xuống thì chụm hơn
    const move = Math.min(1, Math.hypot(u.vx, u.vz) / 5), spread = ((aim ? gun.ads * (1 + move) : gun.spr * (1 + move * .9)) + u.heat * (aim ? .014 : .03)) * (u.input.crouch ? .7 : 1) + (u.bot ? [.075, .046, .024][this.level] * (1 + move * .6) : 0)
    const eye = this.eye(u)
    let far = 160
    for (let j = 0; j < gun.pel; j++) {
      const a = u.a + (this.random() - .5) * spread * 2, pitch = u.p + (this.random() - .5) * spread * 2
      const dx = Math.sin(a) * Math.cos(pitch), dz = Math.cos(a) * Math.cos(pitch), dy = Math.sin(pitch)
      let best = 161, target: Unit | undefined, head = false
      for (const v of this.units) {
        if (v.team === u.team || v.f === OUT || v.f === ABOARD) continue
        const x = v.x - u.x, z = v.z - u.z, d = (x * dx + z * dz) / (dx * dx + dz * dz)
        if (d < .05 || d >= best || Math.abs(x * dz - z * dx) > (v.v >= 0 ? 1.1 : .46)) continue
        const h = u.y + eye + d * dy - v.y, top = v.f === DOWN ? .85 : v.m & (CROUCH | SLIDE) ? 1.35 : 1.85
        if (h < -.05 || h > top) continue
        best = d; target = v; head = h > top - .5 && v.f !== DOWN
      }
      if (target && clear(this.world, u, target)) {
        if (target.v >= 0) {
          const car = this.state.cars[target.v]
          car.hp -= gun.dmg
          if (car.hp <= 0) { this.exit(target); this.damage(target, 58, u.i) }
        } else this.damage(target, gun.dmg * .82 * (u.bot ? [.6, .75, .9][this.level] * (target.bot ? .45 : 1) : 1) * (head ? gun.head : 1) * Math.max(.5, 1 - Math.max(0, best - gun.far) / 130), u.i)
        far = best
      } else if (!j) far = this.world.ray(u.x, u.y + eye, u.z, dx, dy, dz, 120).t
      if (!j) this.state.shots.push({ i: u.i, x: round(u.x + dx * far), z: round(u.z + dz * far), y: round(u.y + eye + dy * far), t: round(this.state.time) })
    }
    if (!u.mag) this.reload(u)
  }
  private eye(u: Unit) { return u.m & (CROUCH | SLIDE) ? .95 : 1.35 }
  private interact(u: Unit, dt: number) {
    const s = this.state, q = u.input, tap = u.interact || (q.use && !u.prev.use)
    let action = ''
    if (u.v >= 0) {
      action = 'exit'
      if (tap) this.exit(u)
    } else {
      const at = (q: Point & { y: number }) => Math.abs(u.x - q.x) < 1.4 && Math.abs(u.z - q.z) < 1.4 && Math.abs(u.y - q.y) < 1.4
      const fallen = this.units.find(v => v.team === u.team && v.f === DOWN && dist(v, u) < 3 && Math.abs(v.y - u.y) < 2)
      const idx = stations.findIndex((p,i) => !s.used.includes(i) && dist(p, u) < 4 && Math.abs(u.y - ground(p.x,p.z)) < 2)
      const out = idx < 0 ? null : this.units.find(v => v.team === u.team && v.f === OUT)
      if (fallen || out) {
        action = fallen ? 'help' : 'recall'
        if (q.use && s.time - u.lastHit > .3) {
          u.timer = (u.action === action ? u.timer : 0) + dt / (fallen ? 3 : 5)
          if (u.timer >= 1) {
            const v = (fallen || out)!
            v.hp = 65; v.bleed = 0; v.by = -1; v.f = LIVE; v.think = 0; v.vy = 0; v.timer = 0; v.protection = s.time + 2
            if (out) {
              s.used.push(idx); v.x = u.x; v.z = u.z; v.y = u.y + 67; v.f = GLIDE
              v.alt = -1; v.g = PISTOL; v.mag = GUNS[PISTOL].mag; v.armor = 0; v.gr = false; v.m = 0
            }
            u.timer = 0
          }
        } else u.timer = 0
        u.action = action
        return
      }
      const h = houses.find((h, i) => h.stops.length > 1 && Math.abs(u.x - h.x) < 30 && Math.abs(u.z - h.z) < 30 && !s.ruins.includes(i) && h.stops.some(at))
      const crate = s.crates.find(c => !c.open && dist(c, u) < 3 && Math.abs(c.y - u.y) < 2)
      const car = s.cars.findIndex(c => c.hp > 0 && c.driver < 0 && dist(c, u) < 3.6 && Math.abs(u.y - c.y) < 2)
      // Món gần nhất cần bấm mới lấy: súng khác loại đang cầm, hoặc giáp
      let item = -1, near = 2.4
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i]
        if (Math.abs(d.x - u.x) > 2.4 || Math.abs(d.z - u.z) > 2.4 || has(s.taken, i) || Math.abs(dropY(d,s.ruins) - u.y) > 1.7) continue
        const e = dist(d,u)
        if (d.type > ARMOR || (d.type === ARMOR && u.armor < 20) || d.type === u.g || d.type === u.alt) {
          // Đạn, thuốc, nước tự vào túi khi đi ngang; súng trùng loại thì lấy đạn của nó
          const type = d.type < ARMOR ? AMMO + FEED[d.type] : d.type
          if (e < 1.7 && this.stow(u,type)) { s.taken = mark(s.taken,i); this.say(u, type === ARMOR ? 'Giáp' : type === KIT ? 'Hộp cứu thương' : type === DRINK ? 'Nước tăng lực' : AMMOS[type - AMMO].name) }
        } else if (e < near && (d.type !== ARMOR || u.armor < 60)) { near = e; item = i }
      }
      const pile = s.piles.filter(q => dist(q,u) < 2.3 && Math.abs(q.y - u.y) < 1.7 && !(u.bot && q.who < 0)).sort((a,b) => dist(a,u) - dist(b,u))[0]
      if (crate) {
        action = 'crate'
        if (tap || u.bot) {
          crate.open = true; u.armor = 100; u.kits = Math.min(CARRY, u.kits + 2); u.drinks = Math.min(CARRY, u.drinks + 2)
          const g = this.random() < .5 ? 3 : 4; this.take(u, g); for (let k = 0; k < 3; k++) this.stow(u, AMMO + FEED[g])
          this.say(u, 'Thùng tiếp tế')
        }
      } else if (h) {
        action = 'climb'
        if (tap) { const q = h.stops[(h.stops.findIndex(at) + 1) % h.stops.length]; u.x = q.x; u.y = q.y; u.z = q.z; u.vx = u.vy = u.vz = 0 }
      } else if (pile && (item < 0 || dist(pile,u) < near)) {
        action = pile.who < 0 ? 'gun' + pile.g : 'box'
        if (tap || (u.bot && pile.who >= 0)) { if (pile.who < 0) pile.armor = -1; this.rob(u,pile); this.say(u, pile.who < 0 ? GUNS[u.g].name : 'Hòm đồ') }
      } else if (item >= 0) {
        const k = drops[item].type
        action = k === ARMOR ? 'armor' : 'gun' + k
        if (tap || (u.bot && (u.g === PISTOL || k === ARMOR))) {
          if (k === ARMOR) u.armor = 60
          else this.take(u, k)
          s.taken = mark(s.taken,item); this.say(u, k === ARMOR ? 'Giáp' : GUNS[k].name)
        }
      } else if (car >= 0) {
        action = 'drive'
        if (tap) { u.v = car; s.cars[car].driver = u.i; u.vy = 0 }
      }
    }
    u.action = action; u.timer = 0
  }
  private bot(u: Unit, dt: number) {
    const s = this.state, r = this.random, q = { ...u.input, fire: false, use: false, aim: true }
    u.input = q
    const leader = u.f < LIVE ? this.units.find(v=>!v.bot && v.team===u.team && v.f<DOWN) : undefined
    if (u.f === ABOARD) {
      if (leader ? leader.f!==ABOARD : s.time >= u.jumpAt) q.jump++
      return
    }
    if (u.f < LIVE) {
      if (leader) u.goal = { x: leader.x + Math.cos(u.i * 2) * 9, z: leader.z + Math.sin(u.i * 2) * 9 }
      const d = dist(u, u.goal)
      q.a = bearing(u,u.goal); q.z = d < 4 ? .4 : -1
      if (u.f === DIVE && d > Math.max(20, (u.y - ground(u.goal.x,u.goal.z)) * .48)) q.jump++
      return
    }
    const danger = dist(u,s.zone) > s.zone.r - 12
    u.think -= dt
    if (u.think <= 0) {
      u.think = .24 + r() * .18
      let best = [38,54,74][this.level] * (u.g === PISTOL ? .3 : s.time < 150 ? .55 : 1), enemy = -1
      for (const p of this.units) {
        if (p.protection > s.time || p.team === u.team || p.f < LIVE || p.f === OUT || Math.abs(p.x - u.x) > best) continue
        const d = dist(p,u) + (p.f === DOWN ? 20 : 0)
        // Chỉ thấy người trước mặt, trừ khi ở rất gần hoặc vừa bị bắn
        if (d > 9 && p.i !== u.target && Math.abs(wrapAngle(bearing(u,p) - u.a)) > 1.15) continue
        // Máy ít để ý nhau lúc đầu trận, càng về cuối càng gắt, để trận không tàn sớm
        if (p.bot && d > 7 && d > best * (.24 + .12 * this.ring)) continue
        if (d < best && clear(this.world,u,p)) { enemy = p.i; best = d }
      }
      if (enemy >= 0 && enemy !== u.target) u.sight = [1.3,.85,.5][this.level] + r() * .5
      u.target = enemy
      const red = s.red && dist(u,s.red) < 42
      let goal: Point | undefined
      // Còn đủ giờ chạy vào vòng kế thì mới đi nhặt đồ
      const away = dist(u,s.next) - s.next.r * .9, late = away > 0 && (s.time > s.wait || (s.wait - s.time) * 4.2 < away + 15)
      if (!danger && !red && enemy < 0 && !late) {
        goal = this.units.find(v => v.team === u.team && v.f === DOWN && dist(u,v) < 55)
        if (!goal && (u.g === PISTOL || u.armor < 20 || u.kits < 2 || s.time < this.ringAt + 60 * this.pace)) {
          let near = u.g === PISTOL ? 45 : 24
          for (let i = 0; i < drops.length; i++) {
            const v = drops[i], t = v.type
            if (Math.abs(v.x - u.x) > near || Math.abs(v.z - u.z) > near || has(s.taken,i) || t >= AMMO) continue
            if (t < ARMOR ? u.g !== PISTOL : t === ARMOR ? u.armor >= 20 : t === KIT ? u.kits > 2 : u.drinks > 2) continue
            if (Math.abs(dropY(v,s.ruins) - u.y) > 1.7) continue
            const d = dist(v,u)
            if (d < near) { near = d; goal = v }
          }
        }
        if (!goal) goal = s.piles.find(q => q.who >= 0 && dist(q,u) < 26 && Math.abs(q.y - u.y) < 1.5 && (q.g >= 0 && u.g === PISTOL || q.kits > 0 && u.kits < 2))
        if (!goal) goal = s.crates.find(c => !c.open && dist(c,u) < 75 && dist(c,s.next) < s.next.r)
        if (!goal && this.units.some(v => v.team === u.team && v.f === OUT)) goal = stations.find((v,i) => !s.used.includes(i) && dist(u,v) < 50 && dist(v,s.zone) < s.zone.r)
        if (!goal) goal = this.units.find(v => v.team === u.team && v.i < u.i && v.f === LIVE && dist(v,u) > 16 && dist(v,s.next) < s.next.r)
      }
      if (red || ((danger || late) && dist(u.goal,s.next) > s.next.r * .9) || dist(u,u.goal) < 4) {
        // Chưa phải chạy bo thì lùng đồ quanh đây, đi dần về phía vòng kế
        const near = !danger && !red && !late && s.next.r > 100 ? spots[Math.floor(r() * spots.length)] : undefined, a = r() * tau, d = r() * s.next.r * .72
        u.goal = near && dist(near,u) < 140 && dist(near,s.zone) < s.zone.r - 20 ? { ...near } : { x: s.next.x + Math.cos(a) * d, z: s.next.z + Math.sin(a) * d }
        // Phố đông nhà: nhắm vào một chỗ trống trên đường gần đó thì ít vướng tường
        if (s.next.r > 40) { let near = 45; for (let k = 0; k < 24; k++) { const p = spots[Math.floor(r() * spots.length)], e = dist(p,u.goal); if (e < near && dist(p,s.next) < s.next.r) { near = e; u.goal = { ...p } } } }
      }
      if (goal) u.goal = goal
      // Không nhích được bao nhiêu: dò tia quanh mình, chọn lối thoáng gần hướng muốn đi (cửa, hẻm)
      const stuck = enemy < 0 && !u.using && !u.action.startsWith('h') && u.action !== 'recall' && dist(u,u.goal) > 3 && Math.hypot(u.x - u.px, u.z - u.pz) < .35
      u.px = u.x; u.pz = u.z
      u.lost = stuck ? u.lost + 1 : Math.max(0, u.lost - .12)
      if (stuck && u.steer <= 0) {
        const want = bearing(u,u.goal); let top = -9
        for (let k = 0; k < 16; k++) {
          const a = k / 16 * tau, t = Math.min(14, this.world.ray(u.x,u.y + .7,u.z,Math.sin(a),0,Math.cos(a),14).t), v = t - Math.abs(wrapAngle(a - want)) * 1.4 + r() * 5
          if (t > 1.2 && v > top) { top = v; u.side = a }
        }
        u.steer = .8 + r() * 1.1; q.jump++
      }
      // Kẹt mãi mà không người chơi nào ở gần thì đưa ra con đường gần nhất
      if (u.lost > 7 && !this.units.some(v => !v.bot && v.f !== OUT && dist(v,u) < 90)) {
        const open = spots.reduce((a,b) => dist(b,u) < dist(a,u) ? b : a)
        if (u.v >= 0) this.exit(u)
        u.x = open.x; u.z = open.z; u.y = Math.max(land(open.x,open.z), this.world.floor(open.x, land(open.x,open.z) + 2, open.z)); u.lost = 0; u.steer = 0
      }
    }
    const v = this.units[u.target]
    if (u.v >= 0) {
      q.x = clamp(wrapAngle(s.cars[u.v].a - bearing(u,u.goal)) * 2,-1,1); q.z = -.8
      q.use = (dist(u,u.goal) < 12 || !!v || s.zone.r < 90) && !u.prev.use
      return
    }
    q.x = 0; q.z = -1; q.crouch = false
    if (!danger && v && v.f !== OUT && dist(u,v) < 110) {
      const d = dist(u,v)
      q.a = bearing(u,v); q.p = Math.atan2(v.y - u.y - (v.f === DOWN ? .85 : .2), d)
      u.sight -= dt
      // Bắn từng loạt rồi nghỉ, ở xa thì ngồi xuống bắn cho chắc
      u.burst -= dt; if (u.burst < -(.5 + (u.i % 5) * .12 + d * .012)) u.burst = .35 + r() * .6
      q.fire = u.sight <= 0 && u.burst > 0
      q.z = d > 34 ? -.7 : d < 7 ? .4 : 0; q.x = Math.sin(s.time * .9 + u.i) * (d > 24 ? .35 : .7)
      q.crouch = d > 18 && u.i % 3 !== 0
    } else {
      q.a = bearing(u,u.goal)
      if (u.steer > 0) { q.a = u.side; u.steer -= dt }
      if (u.action === 'help' || u.action === 'recall') { q.use = true; q.z = 0 }
      else if (u.action === 'drive' && dist(u,u.goal) > 110 && s.zone.r > 150) q.use = !u.prev.use
      if (!v && !u.using && u.hp < 60 && u.kits) q.heal++
      else if (!v && !u.using && u.hp < 85 && u.drinks && u.boost <= 0) q.drink++
      if (u.using) { q.z = 0; q.crouch = true }
    }
  }
  private advance(u: Unit, dt: number) {
    const s = this.state
    if (u.f === OUT) return
    if (u.f === DOWN) { u.y = Math.max(land(u.x,u.z),this.world.floor(u.x,u.y,u.z)); u.bleed -= dt; if (u.bleed <= 0) this.eliminate(u); return }
    if (u.bot) this.bot(u,dt)
    const q = u.input, old = u.prev, jump = q.jump !== old.jump
    u.a = q.a; u.p = q.p
    if (u.f < LIVE) this.air(u,dt,jump)
    else {
      if (u.v >= 0) this.drive(u,dt)
      else if (jump && !u.gr && u.y - land(u.x,u.z) > 4 && !this.world.hit(u.x,u.y + 1,u.z,3)) u.f = GLIDE
      else {
        // Đẩy cần hết cỡ về trước là chạy nhanh; ngồi lúc đang chạy nhanh là trượt
        const busy = q.fire || q.aim && !u.bot || !!u.using || u.reload > 0
        const sprint = q.z < -.86 && !q.crouch && !busy && u.slide <= 0 && !(u.bot && u.target >= 0)
        if (q.crouch && !old.crouch && u.m & SPRINT && u.gr) u.slide = .75
        u.slide = Math.max(0, u.slide - dt)
        if (u.m & SPRINT && !sprint) u.ready = .22
        u.ready = Math.max(0, u.ready - dt)
        const speed = (ground(u.x,u.z) < 0 ? 2.8 : u.slide > 0 ? 4 + u.slide * 7 : u.using ? 2.1 : q.crouch ? 2.3 : q.aim && !u.bot ? 2.9 : sprint ? 6.5 : q.fire ? 3.4 : 4.6) * (u.boost > 0 ? 1.07 : 1) * GUNS[u.g].walk
        u.m = (q.crouch ? CROUCH : 0) | (u.reload > 0 ? LOADING : 0) | (q.aim && !u.bot || u.bot && u.target >= 0 ? AIMING : 0) | (u.using ? USING : 0) | (u.armor > 0 ? PLATED : 0) | (sprint ? SPRINT : 0) | (u.slide > 0 ? SLIDE : 0)
        walk(this.world,u,q.x,q.z,u.a,speed,jump && !q.crouch,q.crouch || u.slide > 0,dt)
        const d = Math.hypot(u.x,u.z)
        if (d > 440) { u.x *= 440 / d; u.z *= 440 / d }
        const base = Math.max(land(u.x,u.z), this.world.floor(u.x,u.y + .01,u.z))
        if (u.y <= base + .2 && u.vy <= 0) { u.y = base; u.vy = 0; u.gr = true }
        // Thuốc và nước phải đứng dùng vài giây; bắn, nhảy hay trúng đạn thì hỏng
        const want = q.heal !== old.heal ? 'kit' : q.drink !== old.drink ? 'drink' : ''
        if (want) { if (u.using === want) u.using = ''; else if (want === 'kit' ? u.kits && u.hp < 100 : u.drinks) { u.using = want; u.useAt = 0; u.reload = 0 } }
        if (u.using && (q.fire || jump)) u.using = ''
        if (u.using && (u.useAt += dt) >= USE[u.using]) {
          if (u.using === 'kit') { u.kits--; u.hp = Math.min(100, u.hp + USE.heal) } else { u.drinks--; u.boost = USE.boost }
          u.using = ''
        }
        if (u.boost > 0) { u.boost -= dt; u.hp = Math.min(100, u.hp + dt * 1.1) }
        if (q.reload !== old.reload) this.reload(u)
        if (q.swap !== old.swap && u.alt >= 0) { [u.g, u.alt] = [u.alt, u.g]; [u.mag, u.altMag] = [u.altMag, u.mag]; u.reload = 0; u.cool = .55; u.using = '' }
        if ((q.fire || u.tap) && !q.use && u.f === LIVE) { u.protection=0; this.fire(u) }
      }
      if (!u.bot || u.action || u.think > .22) this.interact(u,dt)
    }
    u.tap = u.interact = false
    u.prev = q
    u.cool -= dt; u.heat = Math.max(0, u.heat - dt * 1.9)
    if (u.reload > 0 && (u.reload -= dt) <= 0) this.loaded(u)
  }
  private hazards() {
    const s = this.state, t = s.time, r = this.random
    const last = this.zones.length - 2
    if (t >= this.ringAt + (WAIT[this.ring] + SHRINK[this.ring]) * this.pace && this.ring < last) { this.ringAt += (WAIT[this.ring] + SHRINK[this.ring]) * this.pace; this.ring++ }
    const index = this.ring
    s.wait = this.ringAt + WAIT[index] * this.pace; s.close = s.wait + SHRINK[index] * this.pace
    const u = clamp((t - s.wait) / (s.close - s.wait),0,1), from = this.zones[index], to = this.zones[index + 1]
    s.zone = { x: lerp(from.x,to.x,u), z: lerp(from.z,to.z,u), r: lerp(from.r,to.r,u) }
    s.next = to
    if (t >= this.nextRed && s.zone.r > 46) {
      const possible = houses.filter((p,i) => !p.solid && dist(p,s.zone) < s.zone.r && !s.ruins.includes(i))
      const center = possible[Math.floor(r() * possible.length)] ?? s.zone
      s.red = { x: center.x, z: center.z, at: t + 9 }
      s.missiles = Array.from({ length: 8 }, (_,i) => {
        const a = r() * tau, d = i ? Math.sqrt(r()) * 34 : 0
        return { x: center.x + d * Math.cos(a), z: center.z + d * Math.sin(a), at: t + 9 + i * .6 }
      })
      this.nextRed = t + 72 * this.pace
    }
    if (t >= this.nextCrate && s.zone.r > 60) {
      const near = spots.filter(p => dist(p,s.next) < s.next.r * .85), p = near[Math.floor(r() * near.length)]
      if (p) s.crates.push({ x: p.x, z: p.z, y: 150, open: false })
      this.nextCrate = t + 90 * this.pace
    }
    if (s.red && t > s.red.at + 5.5) s.red = null
    const hit = s.missiles.filter(m => m.at <= t)
    if (!hit.length) return
    s.missiles = s.missiles.filter(m => m.at > t)
    for (const m of hit) {
      for (const v of this.units) if (v.f >= LIVE && v.f !== OUT && dist(m,v) < 13) this.damage(v, 132 * (1 - dist(m,v) / 13))
      s.cars.forEach(c => { if (dist(c,m) < 10) { c.hp = 0; if (c.driver >= 0) this.exit(this.units[c.driver]) } })
      houses.forEach((h,i) => {
        if (!h.solid && dist(m,h) < 10 && !s.ruins.includes(i)) { s.ruins.push(i); this.world = terrain(s.ruins) }
      })
    }
  }
  step(dt: number) {
    const s = this.state
    if (this.ended) return
    this.clock += dt
    if (this.clock < 1 / 30 - 1e-7) return
    const delta = Math.min(this.clock, .05)
    this.clock = 0; s.time += delta
    if (s.over) { if (s.time - s.over.t >= OUTRO) this.close(); return }
    this.hazards()
    for (const c of s.crates) c.y = Math.max(this.base(c.x, c.y, c.z), c.y - 11 * delta)
    s.shots = s.shots.filter(q => q.t > s.time - .12).slice(-24)
    for (const u of this.units) {
      if (this.teams.size <= 1) break
      this.advance(u, delta)
      if (u.f !== OUT && (dist(u,s.zone) > s.zone.r || !s.zone.r)) {
        this.damage(u, delta * (s.zone.r < 8 ? 22 : [1.2, 2, 3.2, 5, 8, 11, 16][this.ring]))
      }
    }
    s.alive = this.units.filter(u => u.f < OUT).length; s.teams = this.teams.size
    if (s.teams === 1) {
      s.winner = [...this.teams][0]; s.red = null; s.shots = []; s.missiles = []
      const last = this.units.find(u => u.team === s.winner && u.f < OUT) ?? this.units[0]
      s.over = { t: s.time, ...this.pad(last), a: this.random() * 6.28 }
    }
  }
  private ended = false
  /** Bãi trống phẳng gần người thắng nhất để trực thăng đáp. */
  private pad(u: Point) {
    const free = (x: number, z: number) => {
      const y = land(x, z); if (ground(x, z) < .8) return false
      for (let r = 0; r <= 12; r += 3) for (let i = 0; i < (r ? 8 : 1); i++) { const X = x + Math.cos(i * .785) * r, Z = z + Math.sin(i * .785) * r; if (Math.abs(ground(X, Z) - y) > .9 || this.world.hit(X, ground(X, Z) + .6, Z, 1.5, 1.6)) return false }
      return true
    }
    for (let r = 0; r < 170; r += 6) for (let i = 0, n = Math.max(1, Math.round(r * 1.05)); i < n; i++) { const x = u.x + Math.cos(i / n * 6.283) * r, z = u.z + Math.sin(i / n * 6.283) * r; if (free(x, z)) return { x: round(x), y: round(land(x, z)), z: round(z) } }
    const q = stations.reduce((a, b) => dist(b, u) < dist(a, u) ? b : a); return { x: q.x, y: land(q.x, q.z), z: q.z }
  }
  private close() {
    const s = this.state; this.ended = true
    const rows = this.ctx.players.map((p,i) => {
      const u = this.units[i]
      return { id: p.id, name: p.name, color: p.color, rank: u.rank || 1, detail: msg('Hạng {0} · {1} lần hạ', u.rank || 1, u.k) }
    }).sort((a,b) => a.rank - b.rank || this.player(b.id).k - this.player(a.id).k)
    const win = rows.find(p => p.rank === 1)
    this.ctx.end({ title: win ? msg('Chiến thắng trên Đảo Mắt Bão!') : msg('Đội máy {0} sống sót', s.winner + 1), rows })
  }
}

