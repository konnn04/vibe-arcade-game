import { clamp, lerp, msg, rng, round, wrapAngle, type GameHost, type HostCtx } from '@arcade/sdk'
import { GUNS, PISTOL, RARE } from './guns'
import { Bombs, FIRE, loft, SMOKE, veiled, type Field, type Lob } from '../fps/bombs'
import { walk, TALL, type Body } from '../fps/world'
import { ARRIVE, AWAY, bench, cars, clear, dist, drops, dropY, FENCE, fences, FLY, ground, houses, INTRO, land, lift, loadMap, type Ride, route, SPEED, spots, stations, terrain, type Point } from './island'
import { AMMO, AMMOS, ARMOR, BOOST, capOf, CARRY, DRINK, FEED, FOG, FULL, has, KIT, LOAD, mark, MELEE, MOLO, nameOf, none, P_LONG, P_MUTE, P_SIGHT, PACK, PAN, PLATE, SIGHT, SLOTS, TILE, USE } from './items'

export const ABOARD = 0, DIVE = 1, GLIDE = 2, LIVE = 3, DOWN = 4, OUT = 5
export interface Actor extends Point {
  y: number; a: number; p: number; team: number; f: number; g: number; hp: number; /** Xe đang lái, -1 đi bộ, -2 ngồi trên trực thăng. */ v: number; k: number
  /** Đang làm gì, cộng các cờ ở dưới. */ m: number
}
export const CROUCH = 1, LOADING = 2, AIMING = 4, USING = 8, PLATED = 16, SPRINT = 32, SLIDE = 64, PACKED = 128, LEANL = 256, LEANR = 512
/** Đang cầm đồ đánh gần; đang vung; đang uống nước (không có cờ này mà có USING là băng bó). */
export const FIST = 1024, SWING = 65536, SIP = 131072
/** Đang nằm; đang nhét mảnh giáp vào áo; áo mấy ngăn. */
export const PRONE = 262144, PLATING = 524288, vest = (m: number) => SLOTS + (m >> 20 & 3)
/** Món đánh gần đang mang (0 là tay không) và phụ kiện trên khẩu đang cầm, đọc từ cờ dáng. */
export const held = (m: number, g: number) => m & FIST ? -5 - blade(m) : g
export const blade = (m: number) => m >> 11 & 3, parts = (m: number) => m >> 13 & 7
/** Hòm đồ của người bị loại (who >= 0), thùng tiếp tế đã mở (-2) hoặc một món vứt xuống (-1). g là loại của món nằm trên cùng. */
export interface Pile extends Point { id: number; y: number; who: number; g: number; /** Loại súng, đạn trong băng, phụ kiện. */ guns: [number, number, number?][]; /** Đồ đánh gần và phụ kiện rời. */ gear: number[]; ammo: number[]; kits: number; drinks: number; /** Áo giáp mấy ngăn, 0 là không có; và mảnh giáp rời. */ armor: number; plates: number; pack: boolean; /** Bom lửa, bom khói. */ bombs: number[] }
/** Một món ở quanh mình: mã để nhặt, loại, số lượng (đạn trong băng nếu là súng), và nằm trong hòm của ai. */
export type Near = [id: string, type: number, n: number, who: number]
/** Đồ của một người cho thẻ quan sát: số thứ tự, giáp, số ngăn, mảnh rời, đạn trong băng, đạn dự trữ, súng phụ, túi cứu thương, nước, bom lửa, bom khói. */
export type Stuff = number[]
export const stuffOf = (u: Unit): Stuff => [u.i, Math.ceil(u.armor), u.slots, u.plates, u.mag, u.ammo[FEED[u.g]], u.alt, u.kits, u.drinks, ...u.bombs]
interface Vehicle extends Point { y: number; a: number; driver: number; hp: number; s: number; /** Tay lái, -1 tới 1. */ w: number; vy: number
  /** 0 còn chạy được; số dương là giờ sẽ nổ; -1 đã thành xác xe. */ boom: number }
/** Máu đầy của xe; dưới MỘT NỬA thì bốc khói, dưới BURN phần thì cháy và tự hao dần. */
export const TOUGH = (i: number) => i % 2 ? 210 : 300, BURN = .28, FUSE = 5
/** Đang nghiêng đầu về đâu, đọc từ cờ dáng. */
export const tilt = (m: number) => m & LEANL ? -1 : m & LEANR ? 1 : 0
const lean = (u: Actor) => { const k = tilt(u.m) * .36; return k ? { x: u.x - Math.cos(u.a) * k, y: u.y, z: u.z + Math.sin(u.a) * k } : u }
interface Circle extends Point { r: number }
interface Strike extends Point { at: number }
/** Thùng tiếp tế thả dù: ai tới trước lấy trước. */
export interface Crate extends Point { y: number; open: boolean }
/** Dòng báo hạ gục, a = -1 là khí độc hoặc tên lửa. */
export interface Feed { a: number; b: number; t: number; /** Súng số mấy; -2 lửa, -3 xe nổ, -4 xe tông, -5 trở xuống là đòn đánh gần. */ w: number; /** Mới gục, đồng đội còn cứu được. */ d?: 1; /** Trúng đầu. */ h?: 1 }
interface Shot extends Point { i: number; y: number; t: number; /** Có giảm thanh. */ q?: 1; /** Đạn nổ. */ b?: 1; /** Trúng người: 1 thân, 2 giáp, 3 vỡ mảnh giáp, 4 đầu. */ h?: number }
/** Đòn đánh gần: k là món, h là trúng gì (0 hụt, 1 người, 2 vật); k = 9 là chảo đỡ đạn. */
export interface Blow extends Point { y: number; t: number; k: number; h: number; i: number }
export interface Match {
  time: number; actors: Actor[]; cars: Vehicle[]; zone: Circle; next: Circle; wait: number; close: number
  /** Các cú tông xe gần đây, cho hình và tiếng. */ rams: { t: number; x: number; y: number; z: number; v: number }[]
  red: Strike | null; missiles: Strike[]; ruins: number[]; /** Bitmap tấm rào đã gãy. */ broken: string; used: number[]; /** Bitmap món đã nhặt, đọc bằng has(). */ taken: string; piles: Pile[]
  shots: Shot[]; blows: Blow[]; crates: Crate[]; feed: Feed[]; alive: number; teams: number; winner: number
  /** Bom lửa, bom khói đang bay và đang toả. */ lob: Lob[]; field: Field[]
  /** Trực thăng rước đội thắng. */
  over: Ride | null
  /** Mỗi bản chụp chỉ kèm đồ của vài người, xoay vòng cho nhẹ đường truyền. */
  stuff?: Stuff[]
}
/** Vứt một loại đồ rồi thì chừng này giây sau mới tự nhặt lại loại đó. */
export const SHUN = 12
export interface Controls { x: number; z: number; a: number; p: number; fire: boolean; aim: boolean; jump: number; use: boolean; reload: number; heal: number; swap: number; drink: number; /** Bộ đếm ném bom lửa, bom khói. */ burn: number; fog: number; /** Bộ đếm lắp mảnh giáp. */ plate: number; crouch: boolean; prone: boolean; /** Nghiêng đầu khi ngắm: -1 trái, 1 phải. */ lean: number; /** Tự nhặt: 0 tắt, 1 đạn đúng súng, 2 thêm thuốc, nước, giáp tốt hơn và ba lô. */ auto: number; /** Lệnh túi đồ, có hiệu lực mỗi khi ask đổi. */ ask: number; cmd: string }
export const neutral = (): Controls => ({ x: 0, z: 0, a: Math.PI / 2, p: 0, fire: false, aim: false, jump: 0, use: false, reload: 0, heal: 0, swap: 0, drink: 0, burn: 0, fog: 0, plate: 0, crouch: false, prone: false, lean: 0, auto: 0, ask: 0, cmd: '' })
export interface Unit extends Actor, Body {
  i: number; bot: boolean; mag: number; alt: number; altMag: number; shotAt: number; /** Giáp còn chịu được bao nhiêu, áo mấy ngăn, mảnh giáp dự trữ. */ armor: number; slots: number; plates: number; kits: number; reload: number; cool: number
  input: Controls; prev: Controls; action: string; timer: number; bleed: number; lastHit: number; by: number; how: number
  ammo: number[]; drinks: number; boost: number; using: '' | 'kit' | 'drink' | 'plate'; useAt: number; heat: number; slide: number; ready: number; sight: number; burst: number; got: string; gotAt: number
  tap: boolean; interact: boolean; protection: number; goal: Point; think: number; target: number; jumpAt: number; steer: number; side: number; lost: number; px: number; pz: number; rank: number; hit: number; /** Phát trúng gần nhất là loại gì, tổng số phát trúng, và mình vừa ăn đạn vào đầu. */ mark: number; hits: number; brain: boolean; /** Đang ở viên thứ mấy của loạt ba; nòng đã quay bao lâu. */ volley: number; rev: number; pack: boolean; near: Near[]; rammed: number; asked: number; flee: number; fled: number
  /** Nhịp chân đang chạy tới, hướng trượt, lúc được trượt lại; các món vừa tự tay vứt. */ stuck: number; spin: number; pace: number; way: number; again: number; left: number[]; /** Loại đồ → tới lúc nào mới tự nhặt lại. */ shun: Record<number, number>; /** Phụ kiện trên hai khẩu; món đánh gần đang mang; có đang cầm nó không; khẩu đang cầm nằm ở ô thứ hai; lúc vung, lúc đòn trúng. */ at: number; altAt: number; mel: number; fist: boolean; flip: boolean; swing: number; land: number; /** Bom đang mang, muốn ném xa mấy mét, chờ ném lại, chờ lần bỏng kế. */ bombs: number[]; far: number; lobAt: number; burnt: number
}
export interface Hud {
  /** Trận đã xong, chờ trực thăng. */ over: boolean; /** Đã ngồi trên trực thăng. */ aboard: boolean; canJump: boolean; f: number; hp: number; g: number; armor: number; slots: number; plates: number; kits: number; mag: number; reload: number
  action: string; progress: number; vehicle: boolean; hurt: boolean; /** Vừa bắn trúng: 1 thân, 2 giáp, 3 vỡ mảnh giáp, 4 đầu; và tổng số phát trúng. */ hit: number; hits: number; /** Độ tản lúc này, radian. */ spread: number; bleed: number
  /** Khẩu thứ hai đang đeo, -1 là chưa có; hướng vừa bị bắn. */
  alt: number; from: number | null
  /** Đạn dự trữ cho súng đang cầm, nước tăng lực, còn bao lâu sức bật; đang dùng món gì; vừa nhặt gì. */
  ammo: number; drinks: number; boost: number; using: string; got: string; m: number
  /** Túi đồ: bốn cỡ đạn, đang nặng bao nhiêu trên sức chứa, đạn trong khẩu đeo lưng, và những món nhặt được quanh mình. */
  bag: number[]; bombs: number[]; load: number; room: number; pack: boolean; altMag: number; near: Near[]
  /** Sức chứa băng đạn, đang cầm đồ đánh gần, món đánh gần, phụ kiện hai khẩu, khẩu đang cầm nằm ô thứ hai. */ cap: number; fist: boolean; mel: number; at: number; altAt: number; flip: boolean
  /** Đang chạy đủ nhanh để trượt. */ fast: boolean
  /** Xe mình ngồi, hay xe ngay cạnh, còn mấy giây thì nổ; 0 là không. */ blow: number; /** Phần máu xe đang lái. */ car: number
}
const tau = Math.PI * 2, SHUT = new Set(['ong', 'chungcu', 'ngoi', 'hoian', 'sapa'])
/** Tốc độ xoay của máy, rad/giây: lúc đi và lúc thấy địch, theo độ khó. */
const SPIN = [[1.9, 2.1], [2.3, 2.9], [2.6, 3.7]]
const choose = (n: unknown, cap = 1) => clamp(Number(n) || 0, -cap, cap)
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
const blank = () => ({ x: 0, z: 0, r: 435 })
const radii = [435, 300, 185, 105, 52, 20, 4, 0]
/** Ít người thì vòng đầu nhỏ ngay để còn gặp nhau. */
const SMALL = [435, 230, 145, 88, 46, 20, 4, 0], TIGHT = [435, 130, 85, 52, 30, 14, 4, 0]
/** Lực ném bom. */
const THROW = 25
/** Một cú trượt kéo dài mấy giây trên đất bằng. */
const SLIP = .95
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
  /** Dựng sau khi nạp bản đồ, không thì va chạm vẫn là của đảo trước. */
  world: ReturnType<typeof terrain>
  private random: () => number
  private level: number
  private zones: Circle[] = [blank()]
  private crack = new Map<number, number>()
  private clock = 0
  private pace: number
  private ring = 0
  private ringAt = INTRO + FLY
  private nextRed = 100
  private nextCrate = 85
  private teams = new Set<number>()
  /** Còn mấy đội thì hết trận: 1, hoặc 0 khi cả phòng chung một đội dạo đảo. */
  private end = 1
  constructor(private ctx: HostCtx) {
    loadMap(ctx.options.map); this.world = terrain([])
    this.random = rng(ctx.seed)
    const o = ctx.options, few = o.size === 'none', count = few ? ctx.players.length : o.size === '100' ? 100 : o.size === '32' ? 32 : 64
    this.pace = PACE[o.length] ?? 1
    this.level = o.level === 'easy' ? 0 : o.level === 'hard' ? 2 : 1
    for (const r of (few ? TIGHT : count === 32 ? SMALL : radii).slice(1)) this.zones.push(targetZone(this.zones.at(-1)!, r, this.random))
    const targets = new Map<number, Point>()
    // Mỗi tổ nhắm xuống một chỗ có súng nằm trên mặt đất, cách tổ khác một quãng
    const camps = drops.filter(d => d.type < ARMOR && Math.abs(d.y - ground(d.x,d.z)) < .5), pickCamp = () => {
      let best = camps[0], far = -1
      for (let k = 0; k < 7; k++) { const c = camps[Math.floor(this.random() * camps.length)], e = Math.min(60, ...[...targets.values()].map(v => dist(v,c))); if (e > far) { far = e; best = c } }
      return best
    }
    const people = ctx.players.filter(p => !p.bot).length
    // Đội bốn người: ai xếp đâu ngồi đó, máy lấp chỗ trống (hoặc tự lập đội riêng)
    const fill = new Map<number, number>()
    if (o.mode === 'squad') ctx.players.forEach((p, i) => { const t = p.team ?? i >> 2; fill.set(t, (fill.get(t) ?? 0) + 1) })
    if (o.fill === 'off') for (const t of fill.keys()) fill.set(t, 4)
    const squad = (i: number) => { const p = ctx.players[i]; if (p) return p.team ?? i >> 2; let t = 0; while ((fill.get(t) ?? 0) >= 4) t++; fill.set(t, (fill.get(t) ?? 0) + 1); return t }
    for (let i = 0; i < count; i++) {
      const team = o.mode === 'squad' ? squad(i) : o.mode === 'lone' && i >= people ? people + ((i - people) >> 2) : i
      this.teams.add(team)
      if (!targets.has(team)) targets.set(team, pickCamp())
      const loc = targets.get(team)!
      const goal = { x: loc.x + (this.random() - .5) * 5, z: loc.z + (this.random() - .5) * 5 }
      this.units.push({
        i, team, bot: ctx.players[i]?.bot ?? true, ...route(0), a: Math.PI / 2, p: 0, f: ABOARD, hp: 100, k: 0, v: -1,
        h: TALL, vx: 0, vy: 0, vz: 0, gr: false, g: PISTOL, mag: GUNS[PISTOL].mag, alt: -1, altMag: 0, shotAt: -10, armor: SLOTS * TILE, slots: SLOTS, plates: 1, kits: 1,
        input: neutral(), prev: neutral(), m: 0, ammo: [36, 0, 0, 0], drinks: 0, boost: 0, using: '', useAt: 0, heat: 0, slide: 0, ready: 0, sight: 0, burst: 0, got: '', gotAt: -9, action: '', timer: 0, bleed: 0, lastHit: -10, by: -1, how: -1, reload: 0, cool: 0, hit: -10, mark: 0, hits: 0, brain: false, volley: 0, rev: 0,
        tap: false, interact: false, protection: 0, goal, jumpAt: INTRO + (goal.x + 380) / SPEED + this.random() * .8, think: this.random() * .32, target: -1, pack: false, near: [], stuck: 0, spin: 0, pace: 0, way: 0, again: 0, left: [], shun: {}, at: 0, altAt: 0, mel: 0, fist: false, flip: false, swing: -9, land: 0, bombs: [0, 0], far: 0, lobAt: 0, burnt: 0, rammed: -9, asked: 0, flee: 0, fled: -99, steer: 0, side: 0, lost: 0, px: 0, pz: 0, rank: 0,
      })
    }
    this.end = this.teams.size > 1 ? 1 : 0
    this.state = {
      time: 0, actors: this.units, cars: cars.map((p,i) => ({ ...p, y: land(p.x, p.z), driver: -1, s: 0, w: 0, vy: 0, hp: TOUGH(i), boom: 0 })),
      zone: blank(), next: this.zones[1], wait: this.ringAt + WAIT[0] * this.pace, close: this.ringAt + (WAIT[0] + SHRINK[0]) * this.pace, red: null, rams: [], missiles: [], ruins: [], broken: none(fences.length), used: [], taken: none(drops.length), piles: [],
      shots: [], blows: [], crates: [], feed: [], alive: count, teams: this.teams.size, winner: -1, lob: [], field: [], over: null,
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
      jump: choose(d.jump, 1e6), use: !!d.use, reload: choose(d.reload, 1e6), heal: choose(d.heal, 1e6), swap: choose(d.swap, 1e6), drink: choose(d.drink, 1e6), burn: choose(d.burn, 1e6), fog: choose(d.fog, 1e6), plate: choose(d.plate, 1e6), crouch: !!d.crouch, prone: !!d.prone, lean: Math.round(choose(d.lean, 1)), auto: choose(d.auto, 2), ask: choose(d.ask, 1e6), cmd: typeof d.cmd === 'string' ? d.cmd.slice(0, 24) : '' }
    if (u.input.ask !== u.asked) { u.asked = u.input.ask; if (u.input.cmd && u.f === LIVE && u.v === -1 && !this.state.over) this.order(u, u.input.cmd) }
  }
  private rush(u: Unit) { return u.f === LIVE && u.v === -1 && u.gr && !u.using && u.slide <= 0 && this.state.time > u.again && Math.hypot(u.vx, u.vz) > 4.3 }
  hud(id: string): Hud | null {
    const u = this.player(id)
    if (!u) return null
    const now = this.state.time
    return { over: !!this.state.over, aboard: u.v === -2, canJump: now>=INTRO && u.v !== -2 && (u.f!==GLIDE || u.y-Math.max(land(u.x,u.z),this.world.floor(u.x,u.y,u.z))>17), f: u.f, g: u.g, mag: u.mag, reload: round(u.reload, 10), armor: Math.ceil(u.armor), slots: u.slots, plates: u.plates, spread: round(this.spray(u), 200), hits: u.hits, hp: Math.ceil(u.hp), kits: u.kits,
      action: u.action, progress: round(u.using ? u.useAt / USE[u.using] : u.timer, 20), bleed: Math.ceil(u.bleed), vehicle: u.v >= 0, hurt: now - u.lastHit < .35, hit: now - u.hit < .2 ? u.mark : 0, alt: u.alt,
      ammo: u.ammo[FEED[u.g]], drinks: u.drinks, boost: Math.ceil(u.boost), using: u.using, got: now - u.gotAt < 1.8 ? u.got : '', m: u.m, bag: u.ammo.slice(), bombs: u.bombs.slice(), load: Math.ceil(this.weight(u)), room: this.room(u), pack: u.pack, altMag: u.altMag, cap: capOf(GUNS[u.g].mag, u.at), fist: u.fist, mel: u.mel, at: u.at, altAt: u.altAt, flip: u.flip, near: u.f === LIVE ? u.near : [], blow: this.fuse(u), car: u.v >= 0 ? round(Math.max(0, this.state.cars[u.v].hp) / TOUGH(u.v)) : 1, fast: this.rush(u),
      from: u.by >= 0 && now - u.shotAt < 1.2 && !this.hushed(u, this.units[u.by]) ? round(bearing(u, this.units[u.by]), 100) : null }
  }
  snapshot(): Match {
    const s = this.state, live = this.units.filter((u) => u.f !== OUT), from = Math.floor(s.time * 30) * 6
    const stuff = Array.from({ length: Math.min(6, live.length) }, (_, k) => { const u = live[(from + k) % live.length]; return stuffOf(u) })
    return { ...s, stuff, time: round(s.time), actors: this.units.map(u => ({
      x: round(u.x), y: round(u.y), z: round(u.z), a: round(u.a, 1000), p: round(u.p, 1000), team: u.team, f: u.f,
      g: u.g, hp: Math.ceil(u.hp), v: u.v, k: u.k, m: u.m,
    })), cars: s.cars.map(c => ({ ...c, x: round(c.x), y: round(c.y), z: round(c.z), a: round(c.a, 1000), s: round(c.s), w: round(c.w), vy: 0, hp: Math.ceil(c.hp), boom: round(c.boom) })),
      shots: s.shots.slice(), blows: s.blows.slice(), rams: s.rams.slice(), ruins: s.ruins.slice(), used: s.used.slice(), piles: s.piles.map(q => ({ x: q.x, y: q.y, z: q.z, who: q.who, g: q.g }) as Pile), missiles: s.missiles.slice(),
      crates: s.crates.map(c => ({ ...c, y: round(c.y) })), feed: s.feed.slice() }
  }
  private exit(u: Unit) {
    if (u.v < 0) return
    const car = this.state.cars[u.v]
    car.driver = -1; car.s = car.w = 0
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
  private tell(u: Unit, d?: 1) { this.state.feed = [...this.state.feed.slice(-7), { a: u.by, b: u.i, t: round(this.state.time), w: u.how, ...(d && { d }), ...(u.brain && { h: 1 as const }) }] }
  private eliminate(u: Unit) {
    if (u.f === OUT) return
    this.exit(u)
    this.tell(u)
    u.hp = 0; u.f = OUT; u.action = ''; u.timer = 0; u.using = ''
    this.spill(u)
    if (u.by >= 0) this.units[u.by].k++
    if (!this.units.some(v => v.team === u.team && v.f < DOWN)) {
      const rank = this.teams.size
      this.teams.delete(u.team)
      for (const v of this.units) if (v.team === u.team) {
        if (v.f === DOWN) { v.f = OUT; v.hp = 0; this.tell(v); this.spill(v); if (v.by >= 0) this.units[v.by].k++ }
        v.rank = rank
      }
    }
  }
  /** Người bị loại để lại hòm đồ: súng, đạn, thuốc, giáp, ba lô. */
  private spill(u: Unit) {
    const r = this.random, guns = ([[u.g, u.mag, u.at], [u.alt, u.altMag, u.altAt]] as [number, number, number][]).filter(q => q[0] >= 0 && q[0] !== PISTOL)
    const ammo = u.bot ? [0, 0, 0, 0] : u.ammo.slice()
    if (u.bot) { ammo[0] = 15 + Math.floor(r() * 20); for (const [g] of guns) ammo[FEED[g]] += AMMOS[FEED[g]].pack * (1 + Math.floor(r() * 2)) }
    this.pile({ x: round(u.x), z: round(u.z), y: round(Math.max(land(u.x, u.z), this.world.floor(u.x, u.y + .1, u.z))), who: u.i, guns, gear: u.mel ? [PAN + u.mel - 1] : [], ammo, kits: u.bot ? Math.floor(r() * 2.4) : u.kits, drinks: u.bot ? Math.floor(r() * 2.4) : u.drinks, armor: u.slots > SLOTS ? u.slots : 0, plates: u.bot ? 1 + Math.floor(r() * 2.6) : u.plates + Math.floor(u.armor / TILE), pack: u.bot ? r() < .3 : u.pack, bombs: u.bombs.slice() })
    u.at = u.altAt = u.mel = 0; u.fist = false; u.alt = -1; u.g = PISTOL; u.mag = GUNS[PISTOL].mag; u.ammo = [24, 0, 0, 0]; u.kits = u.drinks = u.armor = u.plates = 0; u.slots = SLOTS; u.pack = false; u.bombs = [0, 0]
  }
  private serial = 0
  private pile(q: Partial<Pile> & Point & { y: number; who: number }) {
    const p: Pile = { guns: [], gear: [], ammo: [0, 0, 0, 0], kits: 0, drinks: 0, armor: 0, plates: 0, pack: false, bombs: [0, 0], ...q, id: ++this.serial, g: -1 }
    this.settle(p); this.state.piles = [...this.state.piles.slice(-55), p]
  }
  /** Món nằm trên cùng để vẽ; hòm rỗng thì dọn đi. */
  private settle(q: Pile) {
    const k = q.ammo.findIndex(n => n > 0)
    q.g = q.guns[0]?.[0] ?? q.gear[0] ?? (q.pack ? PACK : q.armor > 0 ? ARMOR : q.plates > 0 ? PLATE : q.kits ? KIT : q.drinks ? DRINK : q.bombs[0] ? MOLO : q.bombs[1] ? FOG : k >= 0 ? AMMO + k : -1)
    if (q.g < 0) this.state.piles = this.state.piles.filter(o => o !== q)
  }
  /** Vứt xuống trước mặt; món cùng loại rơi gần nhau thì tản ra cho dễ thấy. */
  private lay(u: Unit, q: Partial<Pile>) {
    const a = u.a + (this.serial % 5 - 2) * .45, x = u.x + Math.sin(a) * .9, z = u.z + Math.cos(a) * .9, wall = this.world.hit(x, u.y + .3, z, 1), at = wall ? u : { x, z }
    this.pile({ ...q, x: round(at.x), z: round(at.z), y: round(Math.max(land(at.x, at.z), this.world.floor(at.x, u.y + .3, at.z))), who: -1 })
    // Đồ tự tay bỏ ra thì không bao giờ tự nhảy lại vào túi
    u.left = [...u.left, this.serial].slice(-24)
  }
  private toss(u: Unit, g: number, mag: number, at = 0) { if (g >= 0 && g !== PISTOL) this.lay(u, { guns: [[g, mag, at]] }) }
  /** Cầm món đánh gần mới (món cũ rơi xuống), hoặc gắn phụ kiện vào khẩu còn trống chỗ. */
  private equip(u: Unit, type: number) {
    if (type < SIGHT) { if (u.mel) this.lay(u, { gear: [PAN + u.mel - 1] }); u.mel = type - PAN + 1; return true }
    const bit = 1 << type - SIGHT, main = !(u.at & bit), back = u.alt >= 0 && !(u.altAt & bit)
    if (main && (u.g !== PISTOL || !back)) u.at |= bit; else if (back) u.altAt |= bit; else return false
    return true
  }
  /** Tháo một phụ kiện: khẩu kia còn trống chỗ thì gắn sang đó, không thì đặt xuống đất. Đạn dư về túi. */
  private strip(u: Unit, main: boolean, k: number) {
    const bit = 1 << k, at = main ? u.at : u.altAt; if (!(at & bit)) return
    if (main) u.at &= ~bit; else u.altAt &= ~bit
    if (bit === P_LONG) { const g = main ? u.g : u.alt, over = (main ? u.mag : u.altMag) - GUNS[g].mag; if (over > 0) { u.ammo[FEED[g]] += over; if (main) u.mag -= over; else u.altMag -= over } }
    if (main ? u.alt >= 0 && !(u.altAt & bit) : !(u.at & bit)) { if (main) u.altAt |= bit; else u.at |= bit } else this.lay(u, { gear: [SIGHT + k] })
  }
  /** Bị bắn từ xa bằng súng giảm thanh thì không biết đạn tới từ đâu. */
  private hushed(u: Unit, by: Unit) { return !by.fist && (!!(by.at & P_MUTE) || !!GUNS[by.g].hush) && dist(u, by) > 16 }
  private say(u: Unit, text: string) {
    if (u.bot) return
    u.got = text; u.gotAt = this.state.time
    this.ctx.sound(this.ctx.players[u.i].id, 'pickup')
  }
  private weight(u: Unit) { return u.ammo.reduce((n, a, k) => n + a * LOAD.ammo[k], 0) + u.kits * LOAD.kit + u.drinks * LOAD.drink + u.plates * LOAD.plate + (u.bombs[0] + u.bombs[1]) * LOAD.bomb }
  private room(u: Unit) { return LOAD.bag + (u.pack ? LOAD.pack : 0) }
  /** Bỏ n món loại này vào túi, trả về số còn thừa vì túi đầy. */
  private give(u: Unit, type: number, n: number): number {
    const left = this.room(u) - this.weight(u) + 1e-6, fit = (w: number) => Math.max(0, Math.min(n, Math.floor(left / w)))
    if (type === PACK) { if (u.pack) return n; u.pack = true; return 0 }
    if (type === ARMOR) { if (n <= u.slots) return n; if (u.slots > SLOTS) this.lay(u, { armor: u.slots }); u.slots = n; return 0 }
    if (type === PLATE) { const k = fit(LOAD.plate); u.plates += k; return n - k }
    if (type === KIT) { const k = fit(LOAD.kit); u.kits += k; return n - k }
    if (type === DRINK) { const k = fit(LOAD.drink); u.drinks += k; return n - k }
    if (type >= MOLO) { const k = fit(LOAD.bomb); u.bombs[type - MOLO] += k; return n - k }
    const k = type - AMMO, q = fit(LOAD.ammo[k]); u.ammo[k] += q; return n - q
  }
  /** Lấy đúng một món trong danh sách quanh mình. */
  private pick(u: Unit, [id, type, n, who]: Near) {
    const s = this.state, full = () => { u.got = 'Túi đầy, vứt bớt đồ'; u.gotAt = s.time }, fit = () => { if (this.equip(u, type)) return true; u.got = 'Súng đã gắn món này'; u.gotAt = s.time; return false }
    if (id[0] === 'd') {
      const i = Number(id.slice(1))
      if (has(s.taken, i)) return
      if (type >= PAN) { if (!fit()) return }
      else if (type < ARMOR) this.take(u, type)
      else { const over = this.give(u, type, n); if (over === n) { if (type !== ARMOR && type !== PACK) full(); return } if (over) this.lay(u, { ammo: AMMOS.map((_, k) => k === type - AMMO ? over : 0) })
        // Áo giáp nằm trên đảo luôn kèm sẵn một mảnh
        if (type === ARMOR) u.plates++ }
      s.taken = mark(s.taken, i)
    } else {
      const [p, slot] = id.slice(1).split(':'), q = s.piles.find(o => o.id === Number(p))
      if (!q) return
      if (type < ARMOR) { const at = q.guns[Number(slot)]; if (!at || at[0] !== type) return; q.guns.splice(Number(slot), 1); this.take(u, type, at[1], at[2]) }
      else if (type >= PAN) { const k = q.gear.indexOf(type); if (k < 0 || !fit()) return; q.gear.splice(k, 1) }
      else {
        const have = type === ARMOR ? q.armor : type === PLATE ? q.plates : type === KIT ? q.kits : type === DRINK ? q.drinks : type === PACK ? +q.pack : type >= MOLO ? q.bombs[type - MOLO] : q.ammo[type - AMMO], over = this.give(u, type, have)
        if (over === have) { if (type !== ARMOR && type !== PACK) full(); return }
        if (type === ARMOR) q.armor = over; else if (type === PLATE) q.plates = over; else if (type === KIT) q.kits = over; else if (type === DRINK) q.drinks = over; else if (type === PACK) q.pack = false; else if (type >= MOLO) q.bombs[type - MOLO] = over; else q.ammo[type - AMMO] = over
      }
      this.settle(q)
    }
    this.say(u, type < ARMOR ? GUNS[type].name : nameOf(type))
    void who
  }
  /** Món này có đáng lấy khi bấm Lấy đồ cần không: hợp súng đang mang, hoặc tốt hơn đồ đang có. */
  private wants(u: Unit, [, type, n]: Near) {
    if (type < ARMOR) return (u.g === PISTOL || u.alt < 0 || u.alt === PISTOL) && type !== u.g && type !== u.alt
    if (type >= SIGHT) return [[u.g, u.at], [u.alt, u.altAt]].some(([g, at]) => g >= 0 && g !== PISTOL && !(at & 1 << type - SIGHT))
    if (type >= PAN) return !u.mel
    if (type === ARMOR) return n > u.slots
    if (type === PACK) return !u.pack
    if (type === KIT || type === DRINK || type === PLATE || type >= MOLO) return true
    return [u.g, u.alt].some(g => g >= 0 && FEED[g] === type - AMMO)
  }
  /** Lệnh từ túi đồ: lấy một món, lấy hết đồ cần, hoặc vứt bớt. */
  private order(u: Unit, cmd: string) {
    const [verb, id = '', count] = cmd.split(' ')
    this.scan(u)
    if (verb === 'hold') { const k = Number(id); if (k === 2) this.wield(u, true); else { this.wield(u, false); if (+u.flip !== k) this.swap(u) } }
    else if (verb === 'mod') this.strip(u, id === 'g', clamp(Math.floor(Number(count)) || 0, 0, 2))
    else if (verb === 'take') { const q = u.near.find(o => o[0] === id); if (q) this.pick(u, q) }
    else if (verb === 'all') {
      // Ba lô trước cho rộng chỗ, rồi súng, để biết cần đạn gì
      const rank = (q: Near) => q[1] === PACK ? 0 : q[1] < ARMOR ? 1 : q[1] >= AMMO ? 2 : 3
      for (const type of [...new Set(u.near.slice().sort((a, b) => rank(a) - rank(b)).map(q => q[1]))]) for (let k = 0; k < 8; k++) {
        const q = u.near.find(o => o[1] === type && this.wants(u, o)), before = u.near.length
        if (!q) break
        this.pick(u, q); this.scan(u)
        if (u.near.length >= before && type !== ARMOR) break
      }
    } else if (verb === 'drop') {
      const n = Math.max(1, Math.floor(Number(count) || 1)), k = id.charCodeAt(1) - 48
      if (id === 'g' || id === 'alt') {
        const main = id === 'g', g = main ? u.g : u.alt
        if (g < 0 || g === PISTOL) return
        this.toss(u, g, main ? u.mag : u.altMag, main ? u.at : u.altAt)
        if (main) { u.at = u.alt >= 0 ? u.altAt : 0; u.flip = !u.flip; u.g = u.alt >= 0 ? u.alt : PISTOL; u.mag = u.alt >= 0 ? u.altMag : 0; u.reload = 0; u.cool = .5 }
        u.alt = -1; u.altMag = u.altAt = 0
      } else if (id === 'mel') { if (u.mel) { this.lay(u, { gear: [PAN + u.mel - 1] }); u.mel = 0 }
      } else if (id === 'armor') { if (u.slots > SLOTS) { this.lay(u, { armor: u.slots }); u.slots = SLOTS; u.armor = Math.min(u.armor, SLOTS * TILE) } }
      else if (id === 'pack') { if (u.pack) { u.pack = false; this.lay(u, { pack: true }) } }
      else if (id === 'kit' || id === 'drink' || id === 'plate') {
        const key = id === 'kit' ? 'kits' : id === 'drink' ? 'drinks' : 'plates', m = Math.min(n, u[key]); if (m) { u[key] -= m; if (u.using === id) u.using = ''; this.lay(u, { [key]: m }) }
      } else if (id === 'burn' || id === 'fog') { const j = +(id === 'fog'); if (u.bombs[j]) { u.bombs[j]--; this.lay(u, { bombs: [1 - j, j] }) }
      } else if (id[0] === 'a' && u.ammo[k] > 0) { const m = Math.min(n, u.ammo[k]); u.ammo[k] -= m; this.lay(u, { ammo: AMMOS.map((_, i) => i === k ? m : 0) }) }
      // Vừa vứt loại nào thì ngừng tự nhặt loại đó một lúc, kể cả hộp khác nằm gần
      const type = id === 'kit' ? KIT : id === 'drink' ? DRINK : id === 'plate' ? PLATE : id === 'burn' ? MOLO : id === 'fog' ? FOG : id[0] === 'a' && k >= 0 && k < 4 ? AMMO + k : -1
      if (type >= 0) u.shun[type] = this.state.time + SHUN
    }
    this.scan(u)
  }
  /** Lập danh sách món quanh mình, gần trước xa sau, trong hòm thì xếp theo hòm. */
  private scan(u: Unit) {
    const s = this.state, near: { d: number; q: Near }[] = []
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]
      if (Math.abs(d.x - u.x) > 2.4 || Math.abs(d.z - u.z) > 2.4 || has(s.taken, i) || Math.abs(dropY(d, s.ruins) - u.y) > 1.7) continue
      const e = dist(d, u); if (e < 2.4) near.push({ d: e, q: ['d' + i, d.type, d.type < ARMOR ? GUNS[d.type].mag : d.type === ARMOR ? i % 4 ? 3 : FULL : d.type === PLATE ? 2 : d.type >= AMMO && d.type < PACK ? AMMOS[d.type - AMMO].pack : 1, -1] })
    }
    for (const p of s.piles) {
      const e = dist(p, u); if (e > 2.4 || Math.abs(p.y - u.y) > 1.7) continue
      const put = (slot: string, type: number, n: number) => { if (n > 0 || type < ARMOR) near.push({ d: e + (p.who === -1 ? 0 : 5), q: ['p' + p.id + ':' + slot, type, n, p.who] }) }
      p.guns.forEach(([g, mag], k) => put(String(k), g, mag)); p.gear.forEach((g, k) => put('x' + k, g, 1)); put('b', PACK, +p.pack); put('v', ARMOR, p.armor); put('t', PLATE, p.plates); put('k', KIT, p.kits); put('n', DRINK, p.drinks); put('m', MOLO, p.bombs[0]); put('s', FOG, p.bombs[1]); p.ammo.forEach((n, k) => put('a' + k, AMMO + k, n))
    }
    // Hộp đạn nằm rải rác thì ít nhảy chỗ: xếp theo loại trong cùng tầm gần
    u.near = near.sort((a, b) => Math.floor(a.d / 5) - Math.floor(b.d / 5) || a.q[3] - b.q[3] || a.q[1] - b.q[1] || (a.q[0] < b.q[0] ? -1 : 1)).slice(0, 16).map(o => o.q)
  }
  /** Máy nhặt đồ theo kiểu đơn giản: có gì hợp thì lấy. */
  private stow(u: Unit, type: number, i = 1) {
    if (type >= PAN) return type >= SIGHT && u.g !== PISTOL && this.equip(u, type)
    if (type === ARMOR) { const n = i % 4 ? 3 : FULL; if (u.slots >= n) return false; u.slots = n; u.plates++ }
    else if (type === PLATE) { if (u.plates >= CARRY) return false; u.plates += 2 }
    else if (type === KIT) { if (u.kits >= CARRY) return false; u.kits++ }
    else if (type === DRINK) { if (u.drinks >= CARRY) return false; u.drinks++ }
    else if (type === PACK) { if (u.pack) return false; u.pack = true }
    else if (type >= MOLO) { if (u.bombs[type - MOLO] >= 2) return false; u.bombs[type - MOLO]++ }
    return true
  }
  private rob(u: Unit, q: Pile) {
    const kits = Math.min(q.kits, CARRY - u.kits), drinks = Math.min(q.drinks, CARRY - u.drinks)
    u.kits += kits; q.kits -= kits; u.drinks += drinks; q.drinks -= drinks
    for (const k of [FIRE, SMOKE]) while (q.bombs[k] && u.bombs[k] < 2) { q.bombs[k]--; u.bombs[k]++ }
    const plates = Math.min(q.plates, Math.max(0, CARRY - u.plates)); u.plates += plates; q.plates -= plates
    if (q.armor > u.slots) { const old = u.slots; u.slots = q.armor; q.armor = old > SLOTS ? old : 0 }
    if (u.g === PISTOL && q.guns.length) { const [g, mag, at] = q.guns.shift()!; this.take(u, g, mag, at) }
    this.settle(q)
  }
  private damage(u: Unit, dmg: number, by = -1, how = by < 0 ? -1 : this.units[by].fist ? -5 - this.units[by].mel : this.units[by].g, head = false) {
    if (u.f === OUT || u.f === ABOARD || this.teams.size <= this.end) return
    if (by >= 0) {
      if (u.protection > this.state.time) return
      // Giáp hứng hết phần của nó trước, thủng rồi mới tới máu
      const absorb = Math.min(u.armor, dmg), left = Math.ceil(u.armor / TILE), me = this.units[by]
      u.armor -= absorb; dmg -= absorb; u.brain = head
      const mark = head ? 4 : absorb ? Math.ceil(u.armor / TILE) < left ? 3 : 2 : 1
      if (me.hit !== this.state.time) { me.mark = mark; me.hits++ } else me.mark = Math.max(me.mark, mark)
      u.by = by; u.how = how; u.shotAt = this.state.time; this.units[by].hit = this.state.time
      if (u.bot && !this.hushed(u, this.units[by])) u.target = by
    }
    u.lastHit = this.state.time; u.timer = 0
    // Đang nhét giáp thì trúng đạn vẫn nhét tiếp, thuốc với nước thì hỏng
    if (by >= 0 && u.using !== 'plate') u.using = ''
    if (by < 0) u.brain = false
    u.hp = Math.max(0, u.hp - dmg)
    if (u.hp > 0) return
    if (u.f === LIVE && this.units.some(p => p !== u && p.team === u.team && p.f < DOWN)) {
      this.exit(u); u.f = DOWN; u.bleed = 22; u.hp = 34; u.action = ''; u.reload = 0
      if (u.by >= 0) this.tell(u, 1)
    } else this.eliminate(u)
  }
  private air(u: Unit, dt: number, jump: boolean) {
    const t = this.state.time
    if (u.f === ABOARD) {
      Object.assign(u, route(t))
      if (t < INTRO || (!jump && t < INTRO + FLY)) return
      // Nhảy ra từ cửa sau
      u.x -= 11; u.y -= 1.5; u.f = DIVE; u.vy = -3; u.vx = 9; u.vz = 0
    } else if (jump) u.f = u.f === DIVE ? GLIDE : DIVE
    const floor = Math.max(land(u.x, u.z), this.world.floor(u.x, u.y, u.z))
    if (u.y - floor < 26) u.f = GLIDE
    // Trôi theo đà: đẩy cần là lướt đi xa dần, buông cần vẫn còn trôi; chúc đầu xuống thì rơi nhanh hơn
    const open = u.f === GLIDE, speed = open ? 17 : 23, q = u.input, e = 1 - Math.exp(-dt * (open ? 1.5 : 1.9))
    const forward = clamp(.22 - q.z * .85, -.45, 1), side = q.x * .9, sin = Math.sin(u.a), cos = Math.cos(u.a)
    u.vx += ((sin * forward - cos * side) * speed - u.vx) * e; u.vz += ((cos * forward + sin * side) * speed - u.vz) * e
    const x = u.x + u.vx * dt, z = u.z + u.vz * dt
    if (!this.world.hit(x, u.y, z, TALL) && Math.hypot(x, z) < 440) { u.x = x; u.z = z }
    u.vy = lerp(u.vy, open ? -4.4 : -17 + Math.min(0, u.p) * 9, Math.min(1, dt * (open ? 3.4 : 2.5)))
    const y = Math.max(this.world.floor(u.x, u.y, u.z), land(u.x, u.z))
    u.y += u.vy * dt
    if (u.y <= y) { u.y = y; u.gr = true; u.vy = 0; u.f = LIVE; u.think = 0; u.protection = t + 3 }
  }
  /** Xe dài: xét cả đầu và đuôi, để mũi xe không lọt vào tường. */
  private fits(x: number, y: number, z: number, a: number, bike: boolean) {
    const o = bike ? .45 : 1, r = bike ? .38 : .8
    for (const h of houses) if (SHUT.has(h.kind) && Math.abs(x - h.x) < h.w / 2 - .2 && Math.abs(z - h.z) < h.d / 2 - .2 && y < h.y + 3 && !this.state.ruins.includes(houses.indexOf(h))) return false
    return [o, -o].every(k => !this.world.hit(x + Math.sin(a) * k, y + .55, z + Math.cos(a) * k, 1, r))
  }
  private drive(u: Unit, dt: number) {
    const c = this.state.cars[u.v], bike = u.v % 2 === 1, q = this.state.over ? { x: 0, z: 0 } : u.input
    // Có đà: đạp ga lên dần, buông ga trôi thêm một đoạn, đứng yên thì không quay được đầu
    const want = -q.z * (bike ? 19 : 15) * (q.z > 0 ? .4 : 1) * (land(c.x, c.z) < .6 && c.y < .7 ? .35 : 1)
    c.s += clamp(want - c.s, -(want * c.s < 0 ? 22 : Math.abs(want) < Math.abs(c.s) ? 10 : 8) * dt, (want * c.s < 0 ? 22 : 8) * dt)
    // Tay lái xoay dần, chạy nhanh thì bẻ ít lại
    c.w += (-q.x - c.w) * Math.min(1, dt * 7)
    const a = wrapAngle(c.a + c.w * dt * (bike ? 2.3 : 1.9) * clamp(c.s / 5, -1, 1) / (1 + Math.max(0, Math.abs(c.s) - 9) * .06))
    for (const k of [-1, 0, 1]) { const way = c.s < 0 ? -1 : 1, i = this.pen(c.x + Math.sin(c.a) * way * (bike ? 1 : 1.9) + Math.cos(c.a) * k * .7, c.y + .4, c.z + Math.cos(c.a) * way * (bike ? 1 : 1.9) - Math.sin(c.a) * k * .7, .5); if (i >= 0 && Math.abs(c.s) > 3) { this.smash(i); c.s *= .9 } }
    const d = c.s * dt, free = (x: number, z: number, a: number) => {
      const y = this.base(x, c.y, z)
      return y > 0 && y - c.y < .75 && this.fits(x, y, z, a, bike) ? y : null
    }
    const stuck = !this.fits(c.x, c.y, c.z, c.a, bike), dx = Math.sin(a) * d, dz = Math.cos(a) * d
    let at: [number, number, number] | null = null
    // Chạm tường thì trượt dọc theo tường thay vì bật ngược lại
    for (const [x, z, h] of [[c.x + dx, c.z + dz, a], [c.x + dx, c.z + dz, c.a], [c.x + dx, c.z, a], [c.x, c.z + dz, a], [c.x + dx, c.z, c.a], [c.x, c.z + dz, c.a]]) {
      const y = free(x, z, h) ?? (stuck ? this.base(x, c.y, z) : null)
      if (y !== null) { at = [x, z, y]; c.a = h; break }
    }
    if (at) {
      const gone = Math.hypot(at[0] - c.x, at[1] - c.z); if (gone < Math.abs(d) * .98) c.s *= Math.max(.2, 1 - dt * 4)
      c.x = at[0]; c.z = at[1]
      c.vy = at[2] < c.y - .12 ? c.vy - 20 * dt : 0
      c.y = Math.max(at[2], c.vy ? c.y + c.vy * dt : lerp(c.y, at[2], Math.min(1, dt * 14)))
    } else { if (Math.abs(c.s) > 7) c.hp = Math.max(1, c.hp - Math.abs(c.s)); c.s *= -.18 }
    u.x = c.x; u.z = c.z; u.y = c.y + .65; u.m = 0
    // Tông trúng người khác phe
    if (Math.abs(c.s) > 3.5) for (const v of this.units) if ((v.f === LIVE || v.f === DOWN) && v.v === -1 && Math.abs(v.x - c.x) < 3.4 && Math.abs(v.z - c.z) < 3.4 && Math.abs(v.y - c.y) < 1.8) {
      const fx = (v.x - c.x) * Math.sin(c.a) + (v.z - c.z) * Math.cos(c.a), sx = (v.x - c.x) * Math.cos(c.a) - (v.z - c.z) * Math.sin(c.a)
      if (Math.abs(fx) < (bike ? 1.7 : 2.7) && Math.abs(sx) < (bike ? .95 : 1.5) && this.state.time - v.rammed > .7) {
        // Hất tung lên và văng theo hướng xe; đồng đội chỉ bị đẩy ra chứ không mất máu
        const foe = v.team !== u.team, hard = Math.abs(c.s), out = Math.sign(sx) || 1
        v.rammed = this.state.time; v.slide = 0
        if (v.f === LIVE) { v.vx = Math.sin(c.a) * c.s * .95 + Math.cos(c.a) * out * 3; v.vz = Math.cos(c.a) * c.s * .95 - Math.sin(c.a) * out * 3; v.vy = foe ? 3 + hard * .3 : 2.4; v.gr = false }
        this.state.rams.push({ t: this.state.time, x: round(v.x), y: round(v.y), z: round(v.z), v: round(hard) }); this.state.rams = this.state.rams.slice(-6)
        if (foe) this.damage(v, hard * (bike ? 4.4 : 6.2), u.i, -4)
        c.s *= foe ? .82 : .94
      }
    }
  }
  /** Đeo được hai khẩu: chỗ trống hoặc súng lục bị thay trước, không thì thay khẩu đang cầm. */
  private take(u: Unit, k: number, mag = GUNS[k].mag, at = 0) {
    if (u.g !== PISTOL && (u.alt < 0 || u.alt === PISTOL)) { u.alt = u.g; u.altMag = u.mag; u.altAt = u.at; u.flip = !u.flip }
    else if (u.alt < 0) { u.alt = PISTOL; u.altMag = u.mag; u.altAt = u.at; u.flip = !u.flip }
    // Súng lục bị thay thì phụ kiện của nó chuyển sang khẩu mới
    else if (u.g === PISTOL) at |= u.at
    else this.toss(u, u.g, u.mag, u.at)
    u.fist = false; u.at = at; u.g = k; u.mag = mag; u.reload = 0; u.volley = 0; u.cool = .7
  }
  private wield(u: Unit, on: boolean) { if (u.fist === on) return; u.fist = on; u.reload = 0; u.cool = .35; u.land = 0; u.using = '' }
  private swap(u: Unit) { if (u.alt < 0) return; [u.g, u.alt] = [u.alt, u.g]; [u.mag, u.altMag] = [u.altMag, u.mag]; [u.at, u.altAt] = [u.altAt, u.at]; u.flip = !u.flip; u.reload = 0; u.volley = 0; u.cool = .55; u.using = '' }
  /** Đòn đánh gần chạm: người gần nhất trước mặt, không thì xe hoặc hàng rào. */
  private smack(u: Unit) {
    const w = MELEE[u.mel], X = u.x + Math.sin(u.a) * 1.3, Z = u.z + Math.cos(u.a) * 1.3; let near = w.far, v: Unit | undefined, h = 0
    for (const o of this.units) { if (o.team === u.team || o.f !== LIVE && o.f !== DOWN || Math.abs(o.x - u.x) > 3 || Math.abs(o.z - u.z) > 3 || Math.abs(o.y - u.y) > 1.6) continue; const d = dist(o, u); if (d < near && (d < .7 || Math.abs(wrapAngle(bearing(u, o) - u.a)) < .85) && clear(this.world, u, o)) { near = d; v = o } }
    if (v) { h = 1; this.damage(v, w.dmg, u.i) }
    else {
      const c = this.state.cars.findIndex(c => c.boom >= 0 && Math.hypot(c.x - X, c.z - Z) < 1.7 && Math.abs(c.y - u.y) < 1.6), f = c < 0 ? this.pen(X, u.y + .5, Z, .5) : -1
      if (c >= 0) this.dent(c, w.dmg * .5, u.i); else if (f >= 0) this.smash(f)
      h = c >= 0 || f >= 0 || this.world.hit(u.x + Math.sin(u.a) * .8, u.y + 1, u.z + Math.cos(u.a) * .8, .2, .2) ? 2 : 0
    }
    this.blow(v?.x ?? X, (v?.y ?? u.y) + 1.1, v?.z ?? Z, u.mel, h, u.i)
  }
  private blow(x: number, y: number, z: number, k: number, h: number, i: number) { this.state.blows = [...this.state.blows.slice(-9), { x: round(x), y: round(y), z: round(z), t: round(this.state.time), k, h, i }] }
  private reload(u: Unit) {
    if (!u.fist && u.reload <= 0 && u.mag < capOf(GUNS[u.g].mag, u.at) && (u.bot || u.ammo[FEED[u.g]] > 0)) { u.reload = GUNS[u.g].load * 1.15; u.using = '' }
  }
  private loaded(u: Unit) {
    const full = capOf(GUNS[u.g].mag, u.at), k = FEED[u.g], n = u.bot ? full - u.mag : Math.min(full - u.mag, u.ammo[k])
    u.reload = 0; u.mag += n; if (!u.bot) u.ammo[k] -= n
  }
  private fire(u: Unit) {
    if (u.fist) { if (u.cool <= 0 && !u.land) { const w = MELEE[u.mel]; u.cool = w.rate; u.swing = this.state.time; u.land = this.state.time + w.at }; return }
    const gun = GUNS[u.g], aim = u.input.aim, sharp = u.at & P_SIGHT, dmg = gun.dmg * (sharp ? BOOST : 1)
    if (u.cool > 0 || u.reload > 0 || u.ready > 0) return
    if (!u.mag) { u.volley = 0; return this.reload(u) }
    if (gun.wind && u.rev < gun.wind) return
    u.mag--; u.cool = 1 / gun.rate
    // Súng bắn loạt: đủ mấy viên thì nghỉ một nhịp
    if (gun.burst && ++u.volley >= gun.burst) { u.volley = 0; u.cool = gun.rest! }
    const move = Math.min(1, Math.hypot(u.vx, u.vz) / 5), spread = this.spray(u) + (u.bot ? [.075, .046, .024][this.level] * (1 + move * .6) : 0)
    u.heat = Math.min(1, u.heat + gun.kick * 7)
    const eye = this.eye(u), le = this.world.lean(u.x, u.y + eye, u.z, u.a, tilt(u.m)), ex = u.x - Math.cos(u.a) * le, ez = u.z + Math.sin(u.a) * le
    let far = 160, struck = 0
    for (let j = 0; j < gun.pel; j++) {
      const a = u.a + (this.random() - .5) * spread * 2, pitch = u.p + (this.random() - .5) * spread * 2
      const dx = Math.sin(a) * Math.cos(pitch), dz = Math.cos(a) * Math.cos(pitch), dy = Math.sin(pitch)
      let best = 161, target: Unit | undefined, head = false
      const flat = Math.hypot(dx, dz) || 1e-6
      for (const v of this.units) {
        if (v.team === u.team || v.f === OUT || v.f === ABOARD) continue
        const x = v.x - ex, z = v.z - ez, d = (x * dx + z * dz) / (dx * dx + dz * dz)
        if (d < .05 || d >= best + 1) continue
        if (v.m & PRONE && v.f === LIVE) {
          // Người nằm dài theo hướng nhìn, đầu ở phía trước
          const ux = Math.sin(v.a), uz = Math.cos(v.a)
          for (let k = 3; k >= -3; k--) { const s = k * .28, X = x + ux * s, Z = z + uz * s, e = (X * dx + Z * dz) / (flat * flat), h = u.y + eye + e * dy - v.y; if (e > .05 && e < best && h > -.1 && h < .52 && Math.abs(X * dz - Z * dx) / flat < .28) { best = e; target = v; head = k >= 2 } }
          continue
        }
        if (d >= best) continue
        // Người đang nghiêng thì vai và đầu lệch theo
        const h = u.y + eye + d * dy - v.y, sway = tilt(v.m) * .4 * Math.min(1, Math.max(0, (h - .5) / .9)), side = (x - Math.cos(v.a) * sway) * dz - (z + Math.sin(v.a) * sway) * dx, top = v.f === DOWN ? .85 : v.m & (CROUCH | SLIDE) ? 1.35 : 1.85
        if (h < -.05 || h > top || Math.abs(side) > (v.v >= 0 ? 1.1 : .46)) continue
        best = d; target = v; head = h > top - .5 && v.f !== DOWN
      }
      // Đạn đi đúng theo tâm: vách nào chắn trên chính đường đạn thì dừng ở đó
      const wall = Math.min(this.world.ray(ex, u.y + eye, ez, dx, dy, dz, 120).t, this.slope(ex, u.y + eye, ez, dx, dy, dz, 120))
      if (target && wall > best - .45) {
        if (target.v >= 0) {
          // Đạn trúng xe trước, người ngồi trong chỉ dính một phần
          this.dent(target.v, dmg, u.i); if (!(target.v % 2) || this.random() < .5) this.damage(target, dmg * .22, u.i)
        } else if (!head && target.mel === 1 && !target.fist && target.f === LIVE && Math.abs(wrapAngle(u.a - target.a)) < .7) { if (!j) this.blow(target.x, target.y + .9, target.z, 9, 2, target.i) }
        else this.damage(target, dmg * .82 * (u.bot ? [.6, .75, .9][this.level] * (target.bot ? .45 : 1) : 1) * (head ? gun.head : 1) * Math.max(.5, 1 - Math.max(0, best - gun.far) / 130), u.i, u.g, head)
        if (target.v < 0) struck = Math.max(struck, u.mark)
        far = best
      } else {
        let k = -1, near = wall
        // Xe bỏ trống cũng bắn cháy được
        for (let i = 0; i < this.state.cars.length; i++) {
          const c = this.state.cars[i]; if (c.boom < 0 || i === u.v || Math.abs(c.x - u.x) > 120 || Math.abs(c.z - u.z) > 120) continue
          const x = c.x - ex, y = c.y + .75 - u.y - eye, z = c.z - ez, d = x * dx + y * dy + z * dz
          if (d > .5 && d < near && x * x + y * y + z * z - d * d < (i % 2 ? .5 : 1.7)) { near = d; k = i }
        }
        if (k >= 0) this.dent(k, dmg, u.i)
        if (!j) far = near
      }
      if (!j) this.state.shots.push({ i: u.i, x: round(ex + dx * far), z: round(ez + dz * far), y: round(u.y + eye + dy * far), t: round(this.state.time), ...((u.at & P_MUTE || gun.hush) && { q: 1 as const }), ...(gun.blast && far < 119 && { b: 1 as const }), ...(struck && { h: struck }) })
    }
    if (gun.blast && far < 119) this.burst(u, gun.blast)
    // Đạn găm vào rào thì vài viên là gãy
    if (far < 119) { const s = this.state.shots.at(-1)!, i = this.pen(s.x, s.y, s.z, .2); if (i >= 0) { const n = (this.crack.get(i) ?? 0) + gun.dmg * gun.pel; if (n > 62) this.smash(i); else this.crack.set(i, n) } }
    if (!u.mag) this.reload(u)
  }
  /** Độ tản của phát kế tiếp, radian. Đứng yên bắn phát đầu thì gần như trúng tâm; vừa chạy vừa bắn hay bắn liền tay thì tản. */
  private spray(u: Unit) {
    const gun = GUNS[u.g], aim = u.input.aim, move = Math.min(1, Math.hypot(u.vx, u.vz) / 5)
    return ((aim ? gun.ads * (u.at & P_SIGHT ? .65 : 1) * (1 + move) : gun.spr * (gun.pel > 1 ? 1 : .4 + move * 1.1 + u.heat * .6)) + u.heat * (aim ? .014 : .03)) * (u.m & PRONE ? .5 : u.input.crouch ? .7 : 1)
  }
  /** Tia chạm sườn đồi ở đâu. */
  private slope(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) { for (let s = 2; s < far; s += 1.4 + s * .03) if (ground(x + dx * s, z + dz * s) > y + dy * s + .04) return s; return far }
  /** Đạn nổ ở chỗ vừa chạm: ai đứng gần cũng dính, kể cả mình. */
  private burst(u: Unit, [r, dmg]: [number, number]) {
    const s = this.state.shots.at(-1)!, X = s.x - Math.sin(u.a) * .3, Z = s.z - Math.cos(u.a) * .3
    for (const v of this.units) { if (v.f < LIVE || v.f === OUT || v.team === u.team && v !== u) continue; const d = Math.hypot(v.x - s.x, v.y + .9 - s.y, v.z - s.z); if (d < r && this.world.sees(X, s.y + .15, Z, v.x, v.y + 1, v.z)) this.damage(v, dmg * (1 - d / r * .75) * (v === u ? .5 : v.bot && u.bot ? .5 : 1), v === u ? -1 : u.i, u.g) }
    this.state.cars.forEach((c, i) => { if (Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z) < r + 1) this.dent(i, dmg * 1.3, u.i) })
    fences.forEach((f, i) => { if (dist(f, s) < r * .7 && Math.abs(f.y - s.y) < 2.5 && !has(this.state.broken, i)) this.smash(i) })
  }
  /** Tấm rào gần một điểm, -1 là không có. */
  private pen(x: number, y: number, z: number, m: number) {
    for (let i = 0; i < fences.length; i++) { const f = fences[i]; if (Math.abs(x - f.x) < (f.r ? f.w / 2 : .11) + m && Math.abs(z - f.z) < (f.r ? .11 : f.w / 2) + m && y > f.y - .3 && y < f.y + FENCE + .4 && !has(this.state.broken, i)) return i }
    return -1
  }
  private smash(i: number) { this.state.broken = mark(this.state.broken, i); this.world.fell(i); this.crack.delete(i) }
  private dent(i: number, dmg: number, by: number) { const c = this.state.cars[i]; if (c.boom < 0) return; c.hp = Math.max(0, c.hp - dmg); if (by >= 0) this.blame[i] = by }
  private blame: number[] = []
  private fuse(u: Unit) { let o = 0; for (const c of this.state.cars) if (c.boom > 0 && dist(c, u) < 9 && Math.abs(c.y - u.y) < 5) { const t = Math.max(.1, c.boom - this.state.time); if (!o || t < o) o = t } return Math.ceil(o) }
  /** Xe hỏng nặng thì cháy và hao dần; hết máu thì đếm năm giây rồi nổ. */
  private wrecks(dt: number) {
    const s = this.state
    s.cars.forEach((c, i) => {
      if (c.boom < 0) return
      if (c.hp > 0) { if (c.hp < TOUGH(i) * BURN) c.hp = Math.max(0, c.hp - dt * TOUGH(i) * .018) }
      if (c.hp <= 0 && !c.boom) c.boom = s.time + FUSE
      if (c.boom <= 0 || s.time < c.boom) return
      const by = this.blame[i] ?? -1, inside = c.driver
      if (inside >= 0) { this.exit(this.units[inside]); this.damage(this.units[inside], 400, by, -3) }
      c.boom = -1; c.hp = 0; c.s = c.w = 0
      for (const v of this.units) { const d = dist(c, v); if (v.i !== inside && v.f >= LIVE && v.f !== OUT && d < 8.5 && Math.abs(v.y - c.y) < 5) this.damage(v, 115 * (1 - d / 9), by === v.i ? -1 : by, -3) }
      s.cars.forEach((o, k) => { if (o !== c && o.boom === 0 && dist(o, c) < 8) this.dent(k, 170, by) })
      fences.forEach((f, k) => { if (dist(f, c) < 5.5 && !has(s.broken, k)) this.smash(k) })
    })
  }
  private bombs = new Bombs(() => this.yard, () => {}, 1.45)
  private yard = { ray: (...q: [number, number, number, number, number, number, number]) => this.world.ray(...q), floor: (x: number, y: number, z: number) => Math.max(land(x, z), this.world.floor(x, y, z)) }
  private veil(a: Unit, b: Unit) { return veiled(this.bombs.fields, this.state.time, a.x, a.y + 1.35, a.z, b.x, b.y + 1, b.z, this.bombs.big) }
  /** Lửa táp người khác phe, chính người ném, và cả xe. */
  private burn(dt: number) {
    const s = this.state, B = this.bombs; B.step(dt, s.time); Object.assign(s, B.snap())
    if (!B.fields.some(f => f.k === FIRE)) return
    for (const u of this.units) {
      if (u.f < LIVE || u.f === OUT || u.v !== -1 || s.time < u.burnt) continue
      const f = B.heat(u.x, u.y, u.z, s.time); if (!f || f.o !== u.i && this.units[f.o].team === u.team) continue
      u.burnt = s.time + .35; this.damage(u, f.o === u.i ? 5 : 8, f.o === u.i ? -1 : f.o, -2)
    }
    s.cars.forEach((c, i) => { const f = c.boom < 0 ? undefined : B.heat(c.x, c.y, c.z, s.time, .9); if (f) this.dent(i, dt * 34, f.o) })
  }
  private eye(u: Unit) { return u.m & PRONE ? .42 : u.m & (CROUCH | SLIDE) ? .95 : 1.35 }
  private interact(u: Unit, dt: number) {
    if (this.state.over) { u.action = u.v >= 0 ? 'exit' : ''; u.near = []; return }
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
              v.alt = -1; v.g = PISTOL; v.mag = GUNS[PISTOL].mag; v.slots = SLOTS; v.armor = SLOTS * TILE; v.plates = 1; v.gr = false; v.m = 0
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
      if (u.bot) this.grab(u)
      if (crate) {
        action = 'crate'
        if (tap || u.bot) {
          crate.open = true
          if (u.bot) { u.slots = FULL; u.plates = Math.max(u.plates, 4); u.kits = Math.min(CARRY, u.kits + 2); u.drinks = Math.min(CARRY, u.drinks + 2); this.take(u, RARE[Math.floor(this.random() * RARE.length)]) }
          else { const k = Math.floor(this.random() * 4), two = [RARE[k], RARE[(k + 1 + Math.floor(this.random() * 3)) % 4]]
            this.pile({ x: crate.x, z: crate.z, y: round(crate.y), who: -2, guns: two.map(g => [g, GUNS[g].mag]), gear: [SIGHT, SIGHT + 1, SIGHT + 2], ammo: [0, 120, 0, 25], kits: 2, drinks: 2, armor: FULL, plates: 4, pack: true, bombs: [1, 1] }); this.say(u, 'Thùng tiếp tế') }
        }
      } else if (h) {
        action = 'climb'
        if (tap) { const q = h.stops[(h.stops.findIndex(at) + 1) % h.stops.length]; u.x = q.x; u.y = q.y; u.z = q.z; u.vx = u.vy = u.vz = 0 }
      } else if (car >= 0) {
        action = 'drive'
        if (tap) { u.v = car; s.cars[car].driver = u.i; u.vx = u.vz = u.vy = 0; u.reload = 0; u.using = '' }
      }
      if (!u.bot) {
        this.scan(u)
        const left = this.room(u) - this.weight(u)
        if (q.auto > 0) for (const o of u.near) {
          const t = o[1], ammo = t >= AMMO && t < PACK
          if (t < ARMOR || !ammo && q.auto < 2 || !this.wants(u, o) || o[0][0] === 'p' && u.left.includes(parseInt(o[0].slice(1))) || (u.shun[t] ?? 0) > s.time) continue
          if (t >= PAN ? false : ammo ? left <= LOAD.ammo[t - AMMO] * Math.min(o[2], 10) || u.ammo[t - AMMO] >= AMMOS[t - AMMO].cap : t === KIT ? u.kits > 2 || left < LOAD.kit : t === DRINK ? u.drinks > 2 || left < LOAD.drink : t === PLATE ? u.plates > 3 || left < LOAD.plate : t >= MOLO ? u.bombs[t - MOLO] > 1 || left < LOAD.bomb : false) continue
          this.pick(u, o); this.scan(u); break
        }
      }
    }
    if (u.v !== -1) u.near = []
    u.action = action; u.timer = 0
  }
  /** Máy đi ngang: thuốc, nước vào túi; hòm đồ và súng thì đổi khi cần. */
  private grab(u: Unit) {
    const s = this.state
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]
      if (Math.abs(d.x - u.x) > 1.9 || Math.abs(d.z - u.z) > 1.9 || has(s.taken, i) || Math.abs(dropY(d, s.ruins) - u.y) > 1.7) continue
      if (d.type < ARMOR) { if (u.g === PISTOL) { this.take(u, d.type); s.taken = mark(s.taken, i) } } else if (this.stow(u, d.type, i)) s.taken = mark(s.taken, i)
    }
    const q = s.piles.find(q => q.who !== -1 && dist(q, u) < 2.3 && Math.abs(q.y - u.y) < 1.7 && (q.kits && u.kits < CARRY || q.drinks && u.drinks < CARRY || q.armor > u.slots || q.plates && u.plates < 3 || q.guns.length && u.g === PISTOL))
    if (q) this.rob(u, q)
  }
  private bot(u: Unit, dt: number) {
    const s = this.state, r = this.random, q = { ...u.input, fire: false, use: false, aim: true }
    u.input = q
    const leader = u.f < LIVE ? this.units.find(v=>!v.bot && v.team===u.team && v.f<DOWN) : undefined
    if (s.over) {
      // Thắng rồi: chạy ra trực thăng
      const o = s.over, d = dist(u,o); q.a = bearing(u,o); q.p = 0; q.x = 0; q.crouch = false; q.z = u.f === LIVE && s.time - o.t < ARRIVE - .5 && d < 11 ? 0 : -1; q.aim = false
      return
    }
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
        if (d < best && clear(this.world,u,p) && !this.veil(u,p)) { enemy = p.i; best = d }
      }
      if (enemy >= 0 && enemy !== u.target) u.sight = [1.3,.85,.5][this.level] + r() * .5
      u.target = enemy
      const red = s.red && dist(u,s.red) < 42
      let goal: Point | undefined
      // Còn đủ giờ chạy vào vòng kế thì mới đi nhặt đồ
      const away = dist(u,s.next) - s.next.r * .9, late = away > 0 && (s.time > s.wait || (s.wait - s.time) * 4.2 < away + 15)
      if (!danger && !red && enemy < 0 && !late) {
        goal = this.units.find(v => v.team === u.team && v.f === DOWN && dist(u,v) < 55)
        if (!goal && (u.g === PISTOL || u.plates < 2 || u.kits < 2 || u.drinks < 1 || s.time < this.ringAt + 60 * this.pace)) {
          let near = u.g === PISTOL ? 45 : 24
          for (let i = 0; i < drops.length; i++) {
            const v = drops[i], t = v.type
            if (Math.abs(v.x - u.x) > near || Math.abs(v.z - u.z) > near || has(s.taken,i) || t >= AMMO) continue
            if (t < ARMOR ? u.g !== PISTOL : t === ARMOR ? u.slots >= 3 : t === PLATE ? u.plates > 2 : t === KIT ? u.kits > 2 : t === PACK || u.drinks > 2) continue
            if (Math.abs(dropY(v,s.ruins) - u.y) > 1.7) continue
            const d = dist(v,u)
            if (d < near) { near = d; goal = v }
          }
        }
        if (!goal) goal = s.piles.find(q => q.who !== -1 && dist(q,u) < 26 && Math.abs(q.y - u.y) < 1.5 && (q.guns.length > 0 && u.g === PISTOL || q.kits > 0 && u.kits < 2 || q.drinks > 0 && u.drinks < 2))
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
    // Yếu máu giữa lúc đấu súng: chạy ra chỗ khuất rồi mới dùng thuốc, nước
    if (this.level && v && v.f === LIVE && u.v < 0 && u.flee <= 0 && u.hp < 38 && (u.kits || u.drinks) && dist(u,v) > 9 && s.time - u.fled > 16) {
      u.fled = s.time; u.flee = 3.2; u.target = -1
      const away = bearing(v,u); let top = -9
      for (let k = -4; k <= 4; k++) { const a = away + k * .3, t = Math.min(16, this.world.ray(u.x,u.y + .7,u.z,Math.sin(a),0,Math.cos(a),16).t), x = u.x + Math.sin(a) * t * .9, z = u.z + Math.cos(a) * t * .9, n = (this.world.sees(v.x,v.y + 1.35,v.z,x,u.y + 1,z) ? 0 : 9) + t * .3 - Math.abs(k) * .3; if (n > top) { top = n; u.side = a } }
    }
    if (u.flee > 0) {
      u.flee -= dt; u.target = -1; q.x = 0; q.z = -1; q.a = u.side; q.aim = false; q.crouch = false
      if (u.flee > 0) return
      if (u.kits) q.heal++; else q.drink++
      q.z = 0; q.crouch = true
      return
    }
    if (u.v >= 0) {
      q.x = clamp(wrapAngle(s.cars[u.v].a - bearing(u,u.goal)) * 2,-1,1); q.z = -.8
      q.a = s.cars[u.v].a; q.p = 0
      q.use = (dist(u,u.goal) < 12 || !!v || s.zone.r < 90 || s.cars[u.v].boom > 0 || s.cars[u.v].hp < TOUGH(u.v) * .2) && !u.prev.use
      return
    }
    q.x = 0; q.z = -1; q.crouch = q.prone = false
    if (!danger && v && v.f !== OUT && dist(u,v) < 110) {
      const d = dist(u,v)
      q.a = bearing(u,v); q.p = Math.atan2(v.y - u.y + (v.f === DOWN ? .45 : v.m & PRONE ? .28 : v.m & CROUCH ? .85 : 1.12) - this.eye(u), d)
      u.sight -= dt
      // Bắn từng loạt rồi nghỉ, ở xa thì ngồi xuống bắn cho chắc
      u.burst -= dt; if (u.burst < -(.5 + (u.i % 5) * .12 + d * .012)) u.burst = .35 + r() * .6
      q.fire = u.sight <= 0 && u.burst > 0
      // Khói che mắt thì thôi bắn. Yếu máu thì thả khói, địch nấp lì hoặc đã ngã thì ném lửa
      if (this.veil(u,v)) q.fire = false
      else if (s.time > u.lobAt && u.sight <= 0 && Math.abs(v.y - u.y) < 3) {
        const fog = u.bombs[SMOKE] > 0 && u.hp < 45 && d > 9, burn = !fog && u.bombs[FIRE] > 0 && v.v < 0 && d > 9 && d < 22 && Math.hypot(v.vx,v.vz) < 3
        if ((fog || burn) && r() < dt * (fog ? 1.2 : .35)) { u.far = fog ? Math.min(7,d * .4) : d; if (fog) q.fog++; else q.burn++ }
      }
      q.z = d > 34 ? -.7 : d < 7 ? .4 : 0; q.x = Math.sin(s.time * .9 + u.i) * (d > 24 ? .35 : .7)
      q.crouch = d > 18 && u.i % 3 !== 0
      // Có người thích nằm bắn tỉa
      if (d > 32 && u.i % 5 === 1) { q.prone = true; q.x = q.z = 0 }
    } else {
      q.a = bearing(u,u.goal)
      if (u.steer > 0) { q.a = u.side; u.steer -= dt }
      if (u.action === 'help' || u.action === 'recall') { q.use = true; q.z = 0 }
      else if (u.action === 'drive' && dist(u,u.goal) > 110 && s.zone.r > 150) q.use = !u.prev.use
      if (!v && !u.using && u.hp < 60 && u.kits) q.heal++
      // Uống khi mất máu, hoặc uống trước khi phải chạy bo
      else if (!v && !u.using && u.drinks && u.boost <= 0 && (u.hp < 90 || u.drinks > 1 && this.level && !danger && s.zone.r < 330 && dist(u,s.next) > s.next.r)) q.drink++
      // Đánh xong thì lắp lại giáp, vừa đi vừa lắp
      else if (!v && !u.using && u.plates && u.armor < u.slots * TILE - 9 && s.time - u.lastHit > 2) q.plate++
      if (u.using && u.using !== 'plate') { q.z = 0; q.crouch = true }
    }
  }
  private advance(u: Unit, dt: number) {
    const s = this.state
    if (u.f === OUT) return
    if (u.f === DOWN) { u.y = Math.max(land(u.x,u.z),this.world.floor(u.x,u.y,u.z)); u.bleed -= dt; if (u.bleed <= 0) this.eliminate(u); return }
    if (u.bot) {
      this.bot(u,dt)
      // Vướng rào thì nhảy qua; nhảy không lọt thì đạp gãy
      if (u.f === LIVE && u.v === -1 && u.gr && Math.abs(u.input.z) > .3) { const i = this.pen(u.x, u.y + .3, u.z, .62); if (i >= 0) { if (u.stuck++ > 12) { this.smash(i); u.stuck = 0 } else u.input.jump++ } else u.stuck = 0 }
    }
    const q = u.fist && u.input.aim ? { ...u.input, aim: false } : u.input, old = u.prev, jump = q.jump !== old.jump
    if (u.bot) {
      // Máy xoay đầu có đà như người: rê nhanh khi còn xa, chậm lại khi gần tới, chân vẫn đi đúng hướng định đi
      const off = wrapAngle(q.a - u.a), top = SPIN[this.level][u.target >= 0 ? 1 : 0]
      u.spin += (clamp(off * 4.2, -top, top) - u.spin) * Math.min(1, dt * 9); u.a = wrapAngle(u.a + u.spin * dt); u.p += clamp((q.p - u.p) * Math.min(1, dt * 5), -top * dt * .6, top * dt * .6)
      const left = wrapAngle(q.a - u.a), c = Math.cos(left), n = Math.sin(left), f = -q.z
      if (u.f === LIVE && u.v < 0) { q.z = -(f * c + q.x * n); q.x = q.x * c - f * n }
      const v = this.units[u.target]
      const out = u.f === LIVE && u.v === -1 ? this.bombs.flee(u.x, u.y, u.z, u.a, s.time) : null; if (out) { [q.x, q.z] = out; q.crouch = q.use = false }
      if (q.fire && (!v || Math.abs(left) > .05 + .9 / Math.max(2, dist(u, v)))) q.fire = false
    } else { u.a = q.a; u.p = q.p }
    if (u.f < LIVE) this.air(u,dt,jump)
    else {
      if (u.v >= 0) this.drive(u,dt)
      else if (jump && !u.gr && u.y - land(u.x,u.z) > 4 && !this.world.hit(u.x,u.y + 1,u.z,3)) u.f = GLIDE
      else {
        // Đẩy cần hết cỡ về trước là chạy nhanh; ngồi lúc đang chạy nhanh là trượt
        const busy = q.fire || q.aim && !u.bot || !!u.using || u.reload > 0
        // Cần đẩy tới đâu nhanh tới đó: nhích nhẹ là đi, quá nửa là bước nhanh, gần hết về phía trước là chạy
        const push = Math.min(1, Math.hypot(q.x, q.z)), was = u.m & SPRINT
        const sprint = push > (was ? .74 : .86) && -q.z > push * (was ? .5 : .64) && !q.crouch && !q.prone && !busy && u.slide <= 0 && !(u.bot && u.target >= 0), lie = q.prone && u.slide <= 0 && u.gr && ground(u.x, u.z) > .05
        if (q.crouch && !old.crouch && this.rush(u)) { u.slide = SLIP; u.way = Math.atan2(u.vx, u.vz) }
        if (u.slide > 0) {
          // Trượt theo đà, xuống dốc thì trượt lâu, bẻ cần thì lái nhẹ, bấm nhảy là bật ra giữ nguyên đà
          const drop = ground(u.x, u.z) - ground(u.x + Math.sin(u.way) * 1.5, u.z + Math.cos(u.way) * 1.5)
          u.slide -= dt * clamp(1 - drop * .8, .35, 1.7); u.way -= q.x * dt * 1.3
          if (u.slide <= 0 || busy && u.using || jump) { u.slide = 0; u.again = s.time + .45 }
        }
        if (u.m & SPRINT && !sprint) u.ready = .22
        u.ready = Math.max(0, u.ready - dt)
        const top = ground(u.x,u.z) < 0 ? 2.8 : lie ? 1.15 : u.using ? u.using === 'plate' ? 3.5 : 2.1 : q.crouch ? 2.3 : q.aim && !u.bot ? 2.9 : sprint ? 6.5 : q.fire ? 3.4 : 4.9
        const want0 = push < .02 ? 0 : sprint ? top : top * (push < .6 ? .3 + push * .75 : .75 + (push - .6) * .625)
        u.pace += (want0 - u.pace) * Math.min(1, dt * (want0 > u.pace ? 7 : 12))
        const speed = (u.slide > 0 ? 4.6 + 4.8 * Math.min(1, u.slide / SLIP) : u.pace) * (u.boost > 0 ? 1.07 : 1) * (u.fist ? 1.1 : GUNS[u.g].walk)
        u.m = (q.crouch ? CROUCH : 0) | (u.reload > 0 ? LOADING : 0) | (q.aim && !u.bot || u.bot && u.target >= 0 ? AIMING : 0) | (u.using ? USING : 0) | (u.armor > 0 ? PLATED : 0) | (u.pack ? PACKED : 0) | (sprint ? SPRINT : 0) | (u.slide > 0 ? SLIDE : 0) | (q.aim && !u.bot && u.slide <= 0 ? q.lean < 0 ? LEANL : q.lean > 0 ? LEANR : 0 : 0) | (u.fist ? FIST : 0) | u.mel << 11 | u.at << 13 | (s.time - u.swing < .3 ? SWING : 0) | (u.using === 'drink' ? SIP : 0) | (lie ? PRONE : 0) | (u.using === 'plate' ? PLATING : 0) | u.slots - SLOTS << 20
        if (u.slide > 0) walk(this.world,u,0,-1,u.way,speed,false,true,dt)
        else walk(this.world,u,q.x / (push || 1),q.z / (push || 1),u.a,speed,jump && !lie && (!q.crouch || !!(u.m & SLIDE) || u.again > s.time),q.crouch || lie,dt)
        const d = Math.hypot(u.x,u.z)
        if (d > 440) { u.x *= 440 / d; u.z *= 440 / d }
        const base = Math.max(land(u.x,u.z), this.world.floor(u.x,u.y + .01,u.z))
        if (u.y <= base + .2 && u.vy <= 0) { u.y = base; u.vy = 0; u.gr = true }
        // Thuốc và nước phải đứng dùng vài giây; bắn, nhảy hay trúng đạn thì hỏng
        const want = q.heal !== old.heal ? 'kit' : q.drink !== old.drink ? 'drink' : q.plate !== old.plate ? 'plate' : '', room = u.slots * TILE - u.armor
        if (want) { if (u.using === want) u.using = ''; else if (want === 'kit' ? u.kits && u.hp < 100 : want === 'drink' ? u.drinks : u.plates && room >= 1) { u.using = want; u.useAt = 0; u.reload = 0 } }
        if (u.using && (q.fire || jump || u.using === 'plate' && (q.aim && !old.aim && !u.bot || u.slide > 0))) u.using = ''
        if (u.using && (u.useAt += dt) >= USE[u.using]) {
          if (u.using === 'kit') { u.kits--; u.hp = Math.min(100, u.hp + USE.heal) } else if (u.using === 'drink') { u.drinks--; u.boost = USE.boost }
          else { u.plates--; u.armor = Math.min(u.slots * TILE, u.armor + TILE) }
          // Còn ngăn trống, còn mảnh thì nhét tiếp
          if (u.using === 'plate' && u.plates && u.armor < u.slots * TILE - 1) u.useAt = 0; else u.using = ''
        }
        if (u.boost > 0) { u.boost -= dt; u.hp = Math.min(100, u.hp + dt * 1.1) }
        if (q.reload !== old.reload) this.reload(u)
        if (q.swap !== old.swap) { if (u.fist) this.wield(u, false); else this.swap(u) }
        for (const k of [FIRE, SMOKE]) if ((k ? q.fog !== old.fog : q.burn !== old.burn) && u.bombs[k] > 0 && u.lobAt < s.time) {
          u.bombs[k]--; u.lobAt = s.time + (u.bot ? 9 : .6); u.cool = Math.max(u.cool, .45); u.using = ''; u.protection = 0
          const x = u.x - Math.cos(u.a) * .25 + Math.sin(u.a) * .35, z = u.z + Math.sin(u.a) * .25 + Math.cos(u.a) * .35, ok = !this.world.hit(x, u.y + 1.1, z, .2, .1)
          this.bombs.throw(u.i, k, ok ? x : u.x, u.y + this.eye(u) - .05, ok ? z : u.z, u.a, u.bot ? loft(u.far, THROW) : u.p + .2, u.vx, u.vz, THROW)
        }
        const spin = GUNS[u.g].wind; u.rev = spin && q.fire && !u.fist && u.reload <= 0 ? Math.min(spin, u.rev + dt) : Math.max(0, u.rev - dt * 2)
        if ((q.fire || u.tap || u.volley > 0 && !u.fist) && !q.use && u.f === LIVE) { u.protection=0; this.fire(u) }
      }
      if (!u.bot || u.action || u.think > .22) this.interact(u,dt)
    }
    if (u.land && s.time >= u.land) { u.land = 0; if (u.f === LIVE && u.v === -1) this.smack(u) }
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
      s.cars.forEach((c, i) => { const d = dist(c,m); if (d < 11 && c.boom >= 0) { c.hp = d < 5 ? 0 : Math.max(0, c.hp - 190); if (d < 5) c.boom = t; delete this.blame[i] } })
      houses.forEach((h,i) => {
        if (!h.solid && dist(m,h) < 10 && !s.ruins.includes(i)) { s.ruins.push(i); this.world = terrain(s.ruins, s.broken) }
      })
      fences.forEach((f, i) => { if (dist(f, m) < 11 && !has(s.broken, i)) this.smash(i) })
    }
  }
  step(dt: number) {
    const s = this.state
    if (this.ended) return
    this.clock += dt
    if (this.clock < 1 / 30 - 1e-7) return
    const delta = Math.min(this.clock, .05)
    this.clock = 0; s.time += delta
    if (s.over) { this.leave(delta); return }
    this.hazards()
    this.wrecks(dt); this.burn(delta)
    for (const c of s.crates) c.y = Math.max(this.base(c.x, c.y, c.z), c.y - 11 * delta)
    s.shots = s.shots.filter(q => q.t > s.time - .12).slice(-24)
    for (const u of this.units) {
      if (this.teams.size <= this.end) break
      this.advance(u, delta)
      if (u.f !== OUT && (dist(u,s.zone) > s.zone.r || !s.zone.r)) {
        this.damage(u, delta * (s.zone.r < 8 ? 22 : [1.2, 2, 3.2, 5, 8, 11, 16][this.ring]))
      }
    }
    s.alive = this.units.filter(u => u.f < OUT).length; s.teams = this.teams.size
    // Dạo đảo một mình: gục rồi thì chờ xem hết cảnh mới tổng kết
    if (!s.teams) { if (!this.wake) this.wake = s.time + 5; else if (s.time > this.wake) this.close() }
    else if (s.teams === this.end) {
      s.winner = [...this.teams][0]; s.red = null; s.shots = []; s.missiles = []; s.blows = []; this.bombs.clear(); s.lob = []; s.field = []
      const last = this.units.find(u => u.team === s.winner && u.f < OUT) ?? this.units[0]
      s.over = { t: s.time, ...this.pad(last), a: this.random() * 6.28, go: -1 }
      // Có đội thắng là trời quang: bỏ vòng bo, khói, lửa và vùng bom
      s.zone = { ...s.zone, r: 9999 }; s.next = s.zone; s.red = null; s.missiles = []; s.field = []; s.lob = []
      for (const u of this.units) if (u.team === s.winner && u.f === DOWN) { u.f = LIVE; u.hp = 40; u.bleed = 0 }
    }
  }
  private ended = false
  private wake = 0
  private riders: Unit[] = []
  /** Đội thắng vẫn tự đi lại, ra tới cửa trực thăng thì lên; đủ người hoặc hết giờ chờ là cất cánh. */
  private leave(dt: number) {
    const s = this.state, o = s.over!, crew = this.units.filter(u => u.team === s.winner && u.f < OUT), down = s.time - o.t >= ARRIVE
    s.shots = s.shots.filter(q => q.t > s.time - .12)
    for (const u of crew) {
      if (u.v === -2) { u.a = u.input.a; u.p = u.input.p; u.prev = u.input; u.tap = u.interact = false; continue }
      if (u.v >= 0 && Math.abs(s.cars[u.v].s) < 1) this.exit(u)
      this.advance(u, dt)
      if (down && u.f === LIVE && dist(u, o) < 3.6) this.board(u)
    }
    if (o.go < 0 && down && (crew.every(u => u.v === -2) || s.time - o.t > ARRIVE + 24)) { for (const u of crew) this.board(u); o.go = s.time + 1.2 }
    const q = lift(o, s.time), c = Math.cos(q.a), n = Math.sin(q.a)
    this.riders.forEach((u, k) => { const b = bench(k, Math.max(3, this.riders.length)); u.x = q.x + b.x * c + b.z * n; u.y = q.y + b.y; u.z = q.z - b.x * n + b.z * c })
    if (o.go > 0 && s.time - o.go > AWAY) this.close()
  }
  private board(u: Unit) { if (u.v === -2) return; this.exit(u); u.f = LIVE; u.v = -2; u.m = 0; u.using = ''; u.near = []; u.action = ''; this.riders.push(u); if (!u.bot) this.ctx.sound(this.ctx.players[u.i].id, 'pickup') }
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
    this.ctx.end({ title: !this.end ? 'Hết chuyến dạo đảo' : win ? msg('Chiến thắng trên Đảo Mắt Bão!') : msg('Đội máy {0} sống sót', s.winner + 1), rows })
  }
}

