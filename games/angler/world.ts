import { clamp } from '@arcade/sdk'
import { open, REGIONS } from './data'

const { hypot, sin, cos, atan2, max, min, abs, exp } = Math
export const G = 20, EYE = 1.45, LIMIT = 27
export interface Rock { x: number; z: number; r: number; h: number; k: 'da' | 'cay' | 'do' }
export interface Slab { x0: number; x1: number; z0: number; z1: number; y: number }
/** Chỗ làm việc trên đảo, giống nhau ở mọi vùng cho dễ nhớ. */
export const SHOP = { x: 0, z: -5.2 }, GRILLS = [{ x: -5.2, z: 0.6 }, { x: -5.2, z: 1.9 }, { x: -5.2, z: 3.2 }, { x: -5.2, z: 4.5 }], POTS = [{ x: 5.4, z: 1.2 }, { x: 5.4, z: 3.6 }], LUCK = { x: 4.8, z: -3.8 }, HORN = { x: 1.02, z: 0 }, ELDER = { x: -4.2, z: -3.7 }
export class Isle {
  rocks: Rock[] = []; slabs: Slab[]; pier: number; private a: number[]
  constructor(public no: number) {
    const s = REGIONS[no].seed; this.a = [s * 1.7, s * 2.9, s * 0.6]; const R = this.shore(0); this.pier = R; this.slabs = [{ x0: -1.3, x1: 1.3, z0: R - 3.6, z1: R + 7, y: 0.55 }, { x0: -5.6, x1: -1.5, z0: R + 2.6, z1: R + 5.4, y: 0.5 }]
    const rnd = (k: number) => { const v = sin(k * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }
    for (let i = 0, n = 0; n < 17 && i < 120; i++) { const t = rnd(i) * 6.283, d = 7.6 + rnd(i + 50) * 6.6, x = sin(t) * d, z = cos(t) * d; if (abs(x) < 3 && z > 0) continue; if (this.h(x, z) < 0.35 || this.rocks.some((q) => hypot(q.x - x, q.z - z) < q.r + 1.9)) continue; const tree = n % 3 !== 2; this.rocks.push({ x, z, r: tree ? 0.28 : 0.55 + rnd(i + 90) * 0.4, h: tree ? 4 : 0.9 + rnd(i + 70) * 0.7, k: tree ? 'cay' : 'da' }); n++ }
    this.rocks.push({ x: SHOP.x, z: SHOP.z, r: 1.15, h: 2, k: 'do' }, { ...ELDER, r: 0.45, h: 1.8, k: 'do' }); if (open(no, 'thau')) this.rocks.push({ x: LUCK.x, z: LUCK.z, r: 1.15, h: 0.8, k: 'do' }); if (open(no, 'lo')) for (const g of GRILLS.slice(0, 4)) this.rocks.push({ ...g, r: 0.42, h: 0.8, k: 'do' }); if (open(no, 'bep')) for (const p of POTS) this.rocks.push({ ...p, r: 0.5, h: 0.9, k: 'do' })
  }
  /** Bán kính đảo theo hướng. */
  shore(t: number) { const [a, b, c] = this.a; return 14.6 + sin(t * 3 + a) * 1.5 + sin(t * 5 + b) * 0.8 + sin(t * 2 + c) * 1.1 }
  /** Độ cao mặt đất; âm là dưới nước. */
  h(x: number, z: number) { const r = hypot(x, z), d = this.shore(atan2(x, z)) - r; return d > 0 ? 0.95 * (1 - exp(-d * 0.42)) + 0.1 * sin(x * 0.7) * cos(z * 0.6) * min(1, d * 0.3) : max(-2.6, d * 0.42) }
  /** Mặt đứng được, tính cả cầu tàu với ghe. */
  floor(x: number, y: number, z: number) { let o = this.h(x, z); for (const s of this.slabs) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y - 0.5 && s.y > o) o = s.y; return o }
  /** Đứng sát lò là cá trên tay tự chín. */
  hot(x: number, z: number) { return open(this.no, 'lo') && GRILLS.some((g) => hypot(g.x - x, g.z - z) < 1.9) }
  /** Tia chạm đất, đá hay mặt cầu. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) { for (let t = 0.4; t < far; t += 0.4) { const X = x + dx * t, Y = y + dy * t, Z = z + dz * t; if (Y < this.floor(X, Y + 0.3, Z)) return t; if (Y < 4) for (const r of this.rocks) if (Y < r.h + 0.7 && hypot(X - r.x, Z - r.z) < r.r * 0.8) return t } return far }
}
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; gr: boolean; sw: boolean }
export const body = (): Body => ({ x: 0, y: 1, z: 8, vx: 0, vy: 0, vz: 0, gr: true, sw: false })
export function walk(w: Isle, b: Body, mx: number, my: number, yaw: number, spd: number, jump: boolean, dt: number) {
  const l = hypot(mx, my), k = l > 1 ? 1 / l : 1, s = sin(yaw), c = cos(yaw), v = spd * (b.sw ? 0.5 : 1), tx = (s * -my - c * mx) * k * v, tz = (c * -my + s * mx) * k * v, a = 1 - exp(-(b.gr || b.sw ? 13 : 3.5) * dt); b.vx += (tx - b.vx) * a; b.vz += (tz - b.vz) * a
  if (jump && (b.gr || b.sw)) { b.vy = b.sw ? 5.4 : 7.2; b.gr = b.sw = false }
  let x = b.x + b.vx * dt, z = b.z + b.vz * dt; const r = hypot(x, z); if (r > LIMIT) { x *= LIMIT / r; z *= LIMIT / r }
  for (const o of w.rocks) { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz), q = o.r + 0.32; if (d < q && b.y < o.h + w.h(o.x, o.z) - 0.1) { const m = d || 1; x = o.x + (dx / m) * q; z = o.z + (dz / m) * q } }
  // Mép cầu cao hơn chân thì không chui vào được
  for (const o of w.slabs) if (b.y < o.y - 0.5 && x > o.x0 - 0.2 && x < o.x1 + 0.2 && z > o.z0 - 0.2 && z < o.z1 + 0.2 && !b.sw) { x = b.x; z = b.z }
  b.x = x; b.z = z; let f = w.floor(x, b.y, z); if (b.sw) for (const o of w.slabs) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) f = max(f, o.y)
  if (f < -0.62 && b.y <= -0.45) { b.sw = true; b.gr = false; b.y += (-0.5 - b.y) * min(1, dt * 8); b.vy = 0; return } b.sw = false
  if (b.gr && b.vy <= 0) { if (b.y - f < 0.4) { b.y = f; b.vy = 0; return } b.gr = false } b.vy -= G * dt; b.y += b.vy * dt; if (b.y <= f && b.vy <= 0) { b.y = f; b.vy = 0; b.gr = true } else b.gr = false
}
const isles: (Isle | undefined)[] = []
/** Tù và đứng theo cầu tàu của đảo đang chơi. */
export const isleOf = (i: number) => { const w = (isles[i] ??= new Isle(i)); HORN.z = w.pier + 1.6; return w }
export const regNo = (v: unknown) => clamp(Math.floor(Number(v)) || 0, 0, REGIONS.length - 1)
