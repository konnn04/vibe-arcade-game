/** Bom lửa và bom khói, dùng chung cho Đấu Trường Sơn Màu và Sinh Tồn. Ở đây chỉ có luật, hình nằm ở clouds.ts. */
export const FIRE = 0, SMOKE = 1
export const BOMB = ['Bom lửa', 'Bom khói']
export interface Lob { id: number; k: number; o: number; x: number; y: number; z: number }
/** Đám lửa hoặc màn khói đang có trên sân; t là lúc bắt đầu, theo đồng hồ của trận. */
export interface Field extends Lob { t: number }
interface Fly extends Lob { vx: number; vy: number; vz: number; age: number; /** Đã chạm đất. */ hit?: boolean }
interface Ground {
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): { n: number; t: number; nx: number; ny: number; nz: number }
  /** Mặt đứng được cao nhất không vượt quá y. */
  floor(x: number, y: number, z: number): number
}
const { hypot, sin, cos, min, max, abs, atan } = Math
export const LASTS = [7, 15], GRAV = 15, LOB = 14
/** Bán kính lúc này: khói nở dần, cả hai cùng thu lại trước khi tắt. */
export const reach = (f: { k: number; t: number }, now: number, big = 1) => {
  const a = now - f.t; if (a < 0 || a > LASTS[f.k]) return 0
  return (f.k ? 3.7 : 2.9) * big * min(1, (.25 + a / (f.k ? 1.5 : .35))) * min(1, (LASTS[f.k] - a) / (f.k ? 2.5 : 1))
}
/** Có màn khói nào chắn giữa hai điểm không. */
export function veiled(l: readonly Field[], now: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, big = 1) {
  for (const f of l) {
    if (f.k !== SMOKE) continue
    const r = reach(f, now, big) * .88, dx = bx - ax, dy = by - ay, dz = bz - az, x = f.x - ax, y = f.y + r * .35 - ay, z = f.z - az, k = max(0, min(1, (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1)))
    if (r > 1 && hypot(x - dx * k, y - dy * k, z - dz * k) < r) return true
  }
  return false
}
/** Góc ngẩng để ném từ độ cao h rơi trúng chỗ cách d mét. */
export const loft = (d: number, v = LOB, h = 1.3) => { const k = GRAV * d * d / (2 * v * v), q = d * d - 4 * k * (k - h); return q < 0 ? .75 : atan((d - Math.sqrt(q)) / (2 * k)) }

export class Bombs {
  fly: Fly[] = []; fields: Field[] = []; private ids = 0
  constructor(private at: () => Ground, private on: (k: 'burst' | 'bounce', q: Lob) => void, readonly big = 1) {}
  clear() { this.fly = []; this.fields = [] }
  throw(o: number, k: number, x: number, y: number, z: number, yaw: number, pitch: number, vx = 0, vz = 0, v = LOB) {
    const c = cos(pitch); this.fly.push({ id: ++this.ids, k, o, x, y, z, vx: sin(yaw) * c * v + vx * .5, vy: sin(pitch) * v, vz: cos(yaw) * c * v + vz * .5, age: 0 })
  }
  step(dt: number, now: number) {
    const G = this.at()
    if (this.fields.length) this.fields = this.fields.filter((f) => now - f.t < LASTS[f.k])
    this.fly = this.fly.filter((f) => {
      f.age += dt; f.vy -= GRAV * dt; const l = hypot(f.vx, f.vy, f.vz), h = l > .01 ? G.ray(f.x, f.y, f.z, f.vx / l, f.vy / l, f.vz / l, l * dt + .12) : { n: -1, t: 0, nx: 0, ny: 0, nz: 0 }
      let down = h.n >= 0 && h.ny > .5
      if (h.n >= 0 && !down) { const k = 1.4 * (f.vx * h.nx + f.vz * h.nz); f.vx -= k * h.nx; f.vz -= k * h.nz; f.vx *= .6; f.vz *= .6; if (h.ny < -.5) f.vy = min(0, f.vy); if (l > 3) this.on('bounce', f) }
      const k = h.n >= 0 ? .2 : 1; f.x += f.vx * dt * k; f.y += f.vy * dt * k; f.z += f.vz * dt * k
      const y = G.floor(f.x, f.y + .25, f.z); if (f.y <= y + .08 && f.vy < 0) { f.y = y + .08; down = true }
      if (f.y < -8) return false
      // Chai lửa chạm đất là vỡ; lon khói nảy vài cái rồi mới xì
      if (down) { if (f.k === FIRE) { this.burst(f, now); return false } f.hit = true; if (l > 3) this.on('bounce', f); f.vy = abs(f.vy) < 1.5 ? 0 : -f.vy * .36; f.vx *= .6; f.vz *= .6 }
      if (f.age > (f.k === FIRE || !f.hit ? 4 : 1.5)) { this.burst(f, now); return false }
      return true
    })
  }
  private burst(f: Lob, now: number) {
    const y = max(this.at().floor(f.x, f.y + .3, f.z), f.y - 6), q: Field = { id: f.id, k: f.k, o: f.o, x: +f.x.toFixed(2), y: +y.toFixed(2), z: +f.z.toFixed(2), t: +now.toFixed(2) }
    // Khói dập được lửa, và lửa ném vào giữa màn khói thì không cháy
    const over = (a: Field, b: Field) => hypot(a.x - b.x, a.z - b.z) < 3.4 * this.big && abs(a.y - b.y) < 2.5
    if (f.k === SMOKE) this.fields = this.fields.filter((o) => o.k !== FIRE || !over(o, q))
    else if (this.fields.some((o) => o.k === SMOKE && over(o, q))) { this.on('burst', { ...q, k: -1 }); return }
    this.fields = [...this.fields.slice(-11), q]; this.on('burst', q)
  }
  /** Đám lửa đang liếm vào chỗ này, m là chừa thêm bao xa. */
  heat(x: number, y: number, z: number, now: number, m = .25) { return this.fields.find((f) => f.k === FIRE && y > f.y - 1 && y < f.y + 1.7 && hypot(f.x - x, f.z - z) < reach(f, now, this.big) + m) }
  /** Hướng cần đẩy để chạy khỏi lửa, theo góc nhìn yaw. */
  flee(x: number, y: number, z: number, yaw: number, now: number): [number, number] | null {
    const f = this.heat(x, y, z, now, .7); if (!f) return null
    let dx = x - f.x, dz = z - f.z; const l = hypot(dx, dz); if (l < .05) { dx = 1; dz = 0 } else { dx /= l; dz /= l }
    return [-dx * cos(yaw) + dz * sin(yaw), -(dx * sin(yaw) + dz * cos(yaw))]
  }
  snap(): { lob: Lob[]; field: Field[] } { return { lob: this.fly.map(({ id, k, o, x, y, z }) => ({ id, k, o, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) })), field: this.fields } }
}
