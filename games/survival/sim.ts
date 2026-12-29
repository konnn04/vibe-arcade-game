import { clamp, lerp, msg, rng, round, wrapAngle, type GameHost, type HostCtx } from '@arcade/sdk'
import { GUNS, PISTOL } from '../fps/kit'
import { walk, TALL, type Body } from '../fps/world'
import { cars, clear, dist, drops, dropY, ground, houses, land, route, spots, stations, terrain, type Point } from './island'

export const ABOARD = 0, DIVE = 1, GLIDE = 2, LIVE = 3, DOWN = 4, OUT = 5
export interface Actor extends Point {
  y: number; a: number; p: number; team: number; f: number; g: number; hp: number; v: number; k: number
}
interface Vehicle extends Point { y: number; a: number; driver: number; hp: number }
interface Circle extends Point { r: number }
interface Strike extends Point { at: number }
/** Thùng tiếp tế thả dù: ai tới trước lấy trước. */
export interface Crate extends Point { y: number; open: boolean }
/** Dòng báo hạ gục, a = -1 là khí độc hoặc tên lửa. */
export interface Feed { a: number; b: number; t: number }
interface Shot extends Point { i: number; y: number; t: number }
export interface Match {
  time: number; actors: Actor[]; cars: Vehicle[]; zone: Circle; next: Circle; wait: number; close: number
  red: Strike | null; missiles: Strike[]; ruins: number[]; used: number[]; taken: number[]
  shots: Shot[]; crates: Crate[]; feed: Feed[]; alive: number; teams: number; winner: number
}
export interface Controls { x: number; z: number; a: number; p: number; fire: boolean; aim: boolean; jump: number; use: boolean; reload: number; heal: number; swap: number }
export const neutral = (): Controls => ({ x: 0, z: 0, a: Math.PI / 2, p: 0, fire: false, aim: false, jump: 0, use: false, reload: 0, heal: 0, swap: 0 })
interface Unit extends Actor, Body {
  i: number; bot: boolean; mag: number; alt: number; altMag: number; shotAt: number; armor: number; kits: number; reload: number; cool: number
  input: Controls; prev: Controls; action: string; timer: number; bleed: number; lastHit: number; by: number
  tap: boolean; interact: boolean; protection: number; goal: Point; think: number; target: number; jumpAt: number; steer: number; rank: number; hit: number
}
export interface Hud {
  canJump: boolean; f: number; hp: number; g: number; armor: number; kits: number; mag: number; reload: number
  action: string; progress: number; vehicle: boolean; hurt: boolean; hit: boolean; bleed: number
  /** Khẩu thứ hai đang đeo, -1 là chưa có; hướng vừa bị bắn. */
  alt: number; from: number | null
}
const tau = Math.PI * 2
const choose = (n: unknown, cap = 1) => clamp(Number(n) || 0, -cap, cap)
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
const blank = () => ({ x: 0, z: 0, r: 435 })
const radii = [435, 300, 185, 105, 52, 20, 4, 0]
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
  private used = new Set<number>()
  private nextRed = 42
  private nextCrate = 70
  private teams = new Set<number>()
  constructor(private ctx: HostCtx) {
    this.random = rng(ctx.seed)
    const o = ctx.options, count = o.size === '100' ? 100 : 64
    this.level = o.level === 'easy' ? 0 : o.level === 'hard' ? 2 : 1
    for (const r of radii.slice(1)) this.zones.push(targetZone(this.zones.at(-1)!, r, this.random))
    const targets = new Map<number, Point>()
    const people = ctx.players.filter(p => !p.bot).length
    for (let i = 0; i < count; i++) {
      const team = o.mode === 'squad' ? i >> 2 : o.mode === 'lone' && i >= people ? people + ((i - people) >> 2) : i
      this.teams.add(team)
      if (!targets.has(team)) targets.set(team, spots[Math.floor(this.random() * spots.length)])
      const loc = targets.get(team)!
      const goal = { x: loc.x + (this.random() - .5) * 5, z: loc.z + (this.random() - .5) * 5 }
      this.units.push({
        i, team, bot: ctx.players[i]?.bot ?? true, ...route(0), a: Math.PI / 2, p: 0, f: ABOARD, hp: 100, k: 0, v: -1,
        h: TALL, vx: 0, vy: 0, vz: 0, gr: false, g: PISTOL, mag: GUNS[PISTOL].mag, alt: -1, altMag: 0, shotAt: -10, armor: 0, kits: 1,
        input: neutral(), prev: neutral(), action: '', timer: 0, bleed: 0, lastHit: -10, by: -1, reload: 0, cool: 0, hit: -10,
        tap: false, interact: false, protection: 0, goal, jumpAt: 5 + (goal.x + 380) / 38 + this.random() * .5, think: this.random() * .32, target: -1, steer: 0, rank: 0,
      })
    }
    this.state = {
      time: 0, actors: this.units, cars: cars.map((p,i) => ({ ...p, y: land(p.x, p.z), driver: -1, hp: 150 + (i % 2 ? -40 : 0) })),
      zone: blank(), next: this.zones[1], wait: 60, close: 85, red: null, missiles: [], ruins: [], used: [], taken: [],
      shots: [], crates: [], feed: [], alive: count, teams: this.teams.size, winner: -1,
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
      jump: choose(d.jump, 1e6), use: !!d.use, reload: choose(d.reload, 1e6), heal: choose(d.heal, 1e6), swap: choose(d.swap, 1e6) }
  }
  hud(id: string): Hud | null {
    const u = this.player(id)
    if (!u) return null
    const now = this.state.time
    return { canJump: now>=5 && (u.f!==GLIDE || u.y-Math.max(land(u.x,u.z),this.world.floor(u.x,u.y,u.z))>17), f: u.f, g: u.g, mag: u.mag, reload: round(u.reload, 10), armor: Math.ceil(u.armor), hp: Math.ceil(u.hp), kits: u.kits,
      action: u.action, progress: round(u.timer, 10), bleed: Math.ceil(u.bleed), vehicle: u.v >= 0, hurt: now - u.lastHit < .35, hit: now - u.hit < .17, alt: u.alt,
      from: u.by >= 0 && now - u.shotAt < 1.2 ? round(bearing(u, this.units[u.by]), 100) : null }
  }
  snapshot(): Match {
    const s = this.state
    return { ...s, time: round(s.time), actors: this.units.map(u => ({
      x: round(u.x), y: round(u.y), z: round(u.z), a: round(u.a, 1000), p: round(u.p, 1000), team: u.team, f: u.f,
      g: u.g, hp: Math.ceil(u.hp), v: u.v, k: u.k,
    })), cars: s.cars.map(c => ({ ...c, x: round(c.x), y: round(c.y), z: round(c.z), a: round(c.a), hp: Math.ceil(c.hp) })),
      shots: s.shots.slice(), ruins: s.ruins.slice(), used: s.used.slice(), taken: s.taken.slice(), missiles: s.missiles.slice(),
      crates: s.crates.map(c => ({ ...c, y: round(c.y) })), feed: s.feed.slice() }
  }
  private exit(u: Unit) {
    if (u.v < 0) return
    const car = this.state.cars[u.v]
    car.driver = -1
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
    u.hp = 0; u.f = OUT; u.action = ''; u.timer = 0
    if (u.by >= 0) this.units[u.by].k++
    if (!this.units.some(v => v.team === u.team && v.f < DOWN)) {
      const rank = this.teams.size
      this.teams.delete(u.team)
      for (const v of this.units) if (v.team === u.team) {
        if (v.f === DOWN) { v.f = OUT; v.hp = 0; if (v.by >= 0) this.units[v.by].k++ }
        v.rank = rank
      }
    }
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
      if (t < 5 || (!jump && t < 25)) return
      u.f = DIVE; u.vy = -3
    } else if (jump) u.f = u.f === DIVE ? GLIDE : DIVE
    const floor = Math.max(land(u.x, u.z), this.world.floor(u.x, u.y, u.z))
    if (u.y - floor < 17) u.f = GLIDE
    const open = u.f === GLIDE, speed = open ? 19 : 13, q = u.input
    const forward = clamp(.32 - q.z * .76, -.5, 1), side = q.x * .85
    const x = u.x + (Math.sin(u.a) * forward - Math.cos(u.a) * side) * speed * dt
    const z = u.z + (Math.cos(u.a) * forward + Math.sin(u.a) * side) * speed * dt
    if (!this.world.hit(x, u.y, z, TALL) && Math.hypot(x, z) < 440) { u.x = x; u.z = z }
    u.vy = lerp(u.vy, open ? -5.7 : -32, Math.min(1, dt * 6))
    const y = Math.max(this.world.floor(u.x, u.y, u.z), land(u.x, u.z))
    u.y += u.vy * dt
    if (u.y <= y) { u.y = y; u.gr = true; u.vy = 0; u.f = LIVE; u.think = 0; u.protection = t + 3 }
  }
  private drive(u: Unit, dt: number) {
    const c = this.state.cars[u.v], bike = u.v % 2
    c.a = wrapAngle(c.a - u.input.x * dt * 2.7)
    const d = -u.input.z * (bike ? 34 : 26) * dt
    const x = c.x + Math.sin(c.a) * d, z = c.z + Math.cos(c.a) * d
    const y = this.base(x,c.y,z)
    if (y > 0 && y - c.y < 1.6 && !this.world.hit(x, y + .2, z, 1.65, bike ? .65 : 1.2)) {
      c.x = u.x = x; c.z = u.z = z; c.y = y; u.y = y + .65
    }
  }
  /** Đeo được hai khẩu: chỗ trống hoặc súng lục bị thay trước, không thì thay khẩu đang cầm. */
  private take(u: Unit, k: number) {
    if (u.g !== PISTOL && (u.alt < 0 || u.alt === PISTOL)) { u.alt = u.g; u.altMag = u.mag }
    else if (u.alt < 0) { u.alt = PISTOL; u.altMag = u.mag }
    u.g = k; u.mag = GUNS[k].mag; u.reload = 0; u.cool = .25
  }
  private reload(u: Unit) {
    if (u.reload <= 0 && u.mag < GUNS[u.g].mag) u.reload = GUNS[u.g].load
  }
  private fire(u: Unit) {
    const gun = GUNS[u.g], aim = u.input.aim
    if (u.cool > 0 || u.reload > 0) return
    if (!u.mag) return this.reload(u)
    u.mag--; u.cool = (u.bot ? 1.65 - this.level * .23 : 1) / gun.rate
    const spread = (aim ? gun.ads : gun.spr) + (u.bot ? [.06, .029, .012][this.level] : 0)
    let far = 160
    for (let j = 0; j < gun.pel; j++) {
      const a = u.a + (this.random() - .5) * spread * 2, pitch = u.p + (this.random() - .5) * spread * 2
      const dx = Math.sin(a) * Math.cos(pitch), dz = Math.cos(a) * Math.cos(pitch), dy = Math.sin(pitch)
      let best = 161, target: Unit | undefined, head = false
      for (const v of this.units) {
        if (v.team === u.team || v.f === OUT || v.f === ABOARD) continue
        const x = v.x - u.x, z = v.z - u.z, d = (x * dx + z * dz) / (dx * dx + dz * dz)
        if (d < .05 || d >= best || Math.abs(x * dz - z * dx) > (v.v >= 0 ? 1.1 : .49)) continue
        const h = u.y + 1.35 + d * dy - v.y
        if (h < -.05 || h > (v.f === DOWN ? .85 : 1.9)) continue
        best = d; target = v; head = h > 1.4
      }
      if (target && clear(this.world, u, target)) {
        if (target.v >= 0) {
          const car = this.state.cars[target.v]
          car.hp -= gun.dmg
          if (car.hp <= 0) { this.exit(target); this.damage(target, 58, u.i) }
        } else this.damage(target, gun.dmg * (head ? gun.head : 1) * Math.max(.55, 1 - Math.max(0, best - gun.far) / 145), u.i)
        far = best
      } else if (!j) far = this.world.ray(u.x, u.y + 1.35, u.z, dx, dy, dz, 105).t
      if (!j) this.state.shots.push({ i: u.i, x: round(u.x + dx * far), z: round(u.z + dz * far), y: round(u.y + 1.35 + dy * far), t: round(this.state.time) })
    }
    if (!u.mag) this.reload(u)
  }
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
              v.alt = -1; v.g = PISTOL; v.mag = GUNS[PISTOL].mag; v.armor = 0; v.gr = false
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
      const item = drops.findIndex((d,i) => Math.abs(d.x - u.x) < 2.6 && Math.abs(dropY(d,s.ruins) - u.y) < 1.7 && dist(d, u) < 2.6 && !this.used.has(i))
      if (crate) {
        action = 'crate'
        if (tap || u.bot) {
          crate.open = true; u.armor = 100; u.kits += 2; this.take(u, this.random() < .5 ? 3 : 4)
          if (!u.bot) this.ctx.sound(this.ctx.players[u.i].id, 'pickup')
        }
      } else if (h) {
        action = 'climb'
        if (tap) { const q = h.stops[(h.stops.findIndex(at) + 1) % h.stops.length]; u.x = q.x; u.y = q.y; u.z = q.z; u.vx = u.vy = u.vz = 0 }
      } else if (item >= 0) {
        const k = drops[item].type
        action = k === 11 ? 'armor' : k === 12 ? 'med' : 'gun' + k
        if (tap || (u.bot && (u.g === PISTOL || k > 10))) {
          if (k === 11) u.armor = 65
          else if (k === 12) u.kits++
          else this.take(u, k)
          this.used.add(item); s.taken.push(item)
          if (!u.bot) this.ctx.sound(this.ctx.players[u.i].id, 'pickup')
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
      let best = [50,76,104][this.level], enemy = -1
      for (const p of this.units) {
        if (p.protection > s.time || p.team === u.team || p.f < LIVE || p.f === OUT || Math.abs(p.x - u.x) > best) continue
        const d = dist(p,u) + (p.f === DOWN ? 20 : 0)
        if (d < best && clear(this.world,u,p)) { enemy = p.i; best = d }
      }
      u.target = enemy
      const red = s.red && dist(u,s.red) < 42
      let goal: Point | undefined
      if (!danger && !red && enemy < 0) {
        goal = this.units.find(v => v.team === u.team && v.f === DOWN && dist(u,v) < 55)
        if (!goal && u.g === PISTOL) {
          let near = 38
          drops.forEach((v,i) => {
            if (this.used.has(i) || Math.abs(v.x - u.x) > near || Math.abs(dropY(v,s.ruins) - u.y) > 1.7) return
            const d = dist(v,u)
            if (d < near) { near = d; goal = v }
          })
        }
        if (!goal) goal = s.crates.find(c => !c.open && dist(c,u) < 75 && dist(c,s.next) < s.next.r)
        if (!goal && this.units.some(v => v.team === u.team && v.f === OUT)) goal = stations.find((v,i) => !s.used.includes(i) && dist(u,v) < 50 && dist(v,s.zone) < s.zone.r)
        if (!goal) goal = this.units.find(v => v.team === u.team && v.i < u.i && v.f === LIVE && dist(v,u) > 16 && dist(v,s.next) < s.next.r)
      }
      if (danger || red || dist(u,s.next) > s.next.r * .9 || dist(u,u.goal) < 4) {
        const a = r() * tau, d = r() * s.next.r * .72
        u.goal = { x: s.next.x + Math.cos(a) * d, z: s.next.z + Math.sin(a) * d }
        // Phố đông nhà: nhắm vào một chỗ trống trên đường gần đó thì ít vướng tường
        if (s.next.r > 40) { let near = 45; for (let k = 0; k < 24; k++) { const p = spots[Math.floor(r() * spots.length)], e = dist(p,u.goal); if (e < near && dist(p,s.next) < s.next.r) { near = e; u.goal = { ...p } } } }
      }
      if (goal) u.goal = goal
      if (u.v < 0 && Math.hypot(u.vx,u.vz) < 1.2 && dist(u,u.goal) > 3) { u.steer = .9 + r() * .85; q.jump++ }
    }
    const v = this.units[u.target]
    if (u.v >= 0) {
      q.x = clamp(wrapAngle(s.cars[u.v].a - bearing(u,u.goal)) * 2,-1,1); q.z = -.8
      q.use = (dist(u,u.goal) < 12 || !!v || s.time > 180) && !u.prev.use
      return
    }
    q.x = 0; q.z = -1
    if (!danger && v && v.f !== OUT && dist(u,v) < 110) {
      const d = dist(u,v)
      q.a = bearing(u,v); q.p = Math.atan2(v.y - u.y - (v.f === DOWN ? .85 : .2), d)
      q.fire = true; q.z = d > 31 ? -.8 : d < 9 ? .4 : 0
      q.x = Math.sin(s.time * 2 + u.i) * .75
    } else {
      q.a = bearing(u,u.goal)
      if (u.steer > 0) { q.a += (u.i % 2 ? 1 : -1) * 1.42; u.steer -= dt }
      if (u.action === 'help' || u.action === 'recall') { q.use = true; q.z = 0 }
      else if (u.action === 'drive' && dist(u,u.goal) > 80 && s.time < 165) q.use = !u.prev.use
      if (!v && u.hp < 52) q.heal++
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
        const speed = ground(u.x,u.z) < 0 ? 4 : q.aim && q.fire ? 4.5 : 8.7
        walk(this.world,u,q.x,q.z,u.a,speed,jump,false,dt)
        const d = Math.hypot(u.x,u.z)
        if (d > 440) { u.x *= 440 / d; u.z *= 440 / d }
        const base = Math.max(land(u.x,u.z), this.world.floor(u.x,u.y + .01,u.z))
        if (u.y <= base + .2 && u.vy <= 0) { u.y = base; u.vy = 0; u.gr = true }
        if (q.heal !== old.heal && u.kits && u.hp < 100 && s.time - u.lastHit > 1.5) {
          u.kits--; u.hp = Math.min(100,u.hp + 55)
        }
        if (q.reload !== old.reload) this.reload(u)
        if (q.swap !== old.swap && u.alt >= 0) { [u.g, u.alt] = [u.alt, u.g]; [u.mag, u.altMag] = [u.altMag, u.mag]; u.reload = 0; u.cool = .35 }
        if ((q.fire || u.tap) && !q.use && u.f === LIVE) { u.protection=0; this.fire(u) }
      }
      if (!u.bot || u.action || u.think > .22) this.interact(u,dt)
    }
    u.tap = u.interact = false
    u.prev = q
    u.cool -= dt
    if (u.reload > 0 && (u.reload -= dt) <= 0) { u.reload = 0; u.mag = GUNS[u.g].mag }
  }
  private hazards() {
    const s = this.state, t = s.time, r = this.random
    const index = clamp(Math.floor((t - 50) / 36),0,this.zones.length - 2)
    s.wait = 60 + index * 36; s.close = s.wait + 26
    const u = clamp((t - s.wait) / 26,0,1), from = this.zones[index], to = this.zones[index + 1]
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
      this.nextRed = t + 31
    }
    if (t >= this.nextCrate && s.zone.r > 60) {
      const near = spots.filter(p => dist(p,s.next) < s.next.r * .85), p = near[Math.floor(r() * near.length)]
      if (p) s.crates.push({ x: p.x, z: p.z, y: 150, open: false })
      this.nextCrate = t + 62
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
    if (s.winner >= 0) return
    this.clock += dt
    if (this.clock < 1 / 30 - 1e-7) return
    const delta = Math.min(this.clock, .05)
    this.clock = 0; s.time += delta
    this.hazards()
    for (const c of s.crates) c.y = Math.max(this.base(c.x, c.y, c.z), c.y - 11 * delta)
    s.shots = s.shots.filter(q => q.t > s.time - .12).slice(-24)
    for (const u of this.units) {
      if (this.teams.size <= 1) break
      this.advance(u, delta)
      if (u.f !== OUT && (dist(u,s.zone) > s.zone.r || !s.zone.r)) {
        this.damage(u, delta * (s.zone.r < 8 ? 28 : s.zone.r < 55 ? 13 : s.zone.r < 180 ? 7 : 3))
      }
    }
    s.alive = this.units.filter(u => u.f < OUT).length; s.teams = this.teams.size
    if (s.teams === 1) {
      s.winner = [...this.teams][0]
      const rows = this.ctx.players.map((p,i) => {
        const u = this.units[i]
        return { id: p.id, name: p.name, color: p.color, rank: u.rank || 1, detail: msg('Hạng {0} · {1} lần hạ', u.rank || 1, u.k) }
      }).sort((a,b) => a.rank - b.rank || this.player(b.id).k - this.player(a.id).k)
      const win = rows.find(p => p.rank === 1)
      this.ctx.end({ title: win ? msg('Chiến thắng trên Đảo Mắt Bão!') : msg('Đội máy {0} sống sót', s.winner + 1), rows })
    }
  }
}

