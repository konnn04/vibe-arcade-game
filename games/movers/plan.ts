/** Tìm đường trong không gian (vị trí, góc xoay, cách đặt) để đưa một món từ bất kỳ đâu lên xe. Dùng cho máy chơi và để kiểm tra màn giải được. */
import { obb, overlap, type Obb } from './geo'
import { def, has, shape } from './items'
import { cellAt, floorH, isUp, type Box, type Level } from './level'

export const G = 0.25
export interface Pose { x: number; z: number; a: number; o: number }
const isRamp = (c: string) => c === '<' || c === '>' || c === '^' || c === 'v'
const SAMPLE = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]
/** Đáy của món đang đặt ở đây: nền dưới tâm, nếu có mép nào đang trên dốc thì nhấc theo mép cao nhất. */
export function baseH(L: Level, parts: Obb[], x: number, z: number, t = 0): number {
  if (flat(L)) return floorH(L, x, z, t)
  const mid = floorH(L, x, z, t); let ramp = isRamp(cellAt(L, x, z)), hi = mid
  for (const o of parts) for (const [u, v] of SAMPLE) {
    const px = o.x + u * o.hx * o.c - v * o.hz * o.s, pz = o.z + u * o.hx * o.s + v * o.hz * o.c, c = cellAt(L, px, pz)
    if (isRamp(c)) { ramp = true; hi = Math.max(hi, floorH(L, px, pz, t)) } else if (isUp(c)) hi = Math.max(hi, floorH(L, px, pz, t))
  }
  return ramp ? hi : mid
}
export function partsAt(k: number, p: Pose, grow = 0): Obb[] {
  const c = Math.cos(p.a), s = Math.sin(p.a)
  return shape(k, p.o).parts.map((q) => ({ x: p.x + q.x * c - q.z * s, z: p.z + q.x * s + q.z * c, hx: q.w / 2 + grow, hz: q.d / 2 + grow, c, s }))
}
const flats = new WeakMap<Level, boolean>()
function flat(L: Level) { let f = flats.get(L); if (f === undefined) flats.set(L, (f = !L.g.some((r) => [...r].some((c) => isRamp(c) || isUp(c) || c === 'E')))); return f }
const sums = new WeakMap<Level, Int32Array>()
/** Bảng cộng dồn: trong khung này có vật cản nào không, để bỏ qua nhanh chỗ trống. */
function empty(L: Level, x0: number, z0: number, x1: number, z1: number) {
  const W = L.W * 4, H = L.H * 4, w = W + 1; let t = sums.get(L)
  if (!t) {
    const g = new Uint8Array(W * H)
    for (const b of L.boxes) for (let z = Math.max(0, Math.floor(b.z0 * 4)); z < Math.min(H, Math.ceil(b.z1 * 4)); z++) for (let x = Math.max(0, Math.floor(b.x0 * 4)); x < Math.min(W, Math.ceil(b.x1 * 4)); x++) g[z * W + x] = 1
    sums.set(L, (t = new Int32Array(w * (H + 1))))
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) t[(z + 1) * w + x + 1] = g[z * W + x] + t[z * w + x + 1] + t[(z + 1) * w + x] - t[z * w + x]
  }
  const a = Math.max(0, Math.floor(x0 * 4)), b = Math.max(0, Math.floor(z0 * 4)), c = Math.min(W, Math.ceil(x1 * 4)), d = Math.min(H, Math.ceil(z1 * 4))
  return c <= a || d <= b || t[d * w + c] - t[b * w + c] - t[d * w + a] + t[b * w + a] === 0
}
const statics = new WeakMap<Level, { b: Box; o: Obb }[]>()
export function solidsOf(L: Level) { let s = statics.get(L); if (!s) statics.set(L, (s = L.boxes.map((b) => ({ b, o: obb((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0) })))); return s }
/** Món đặt ở dáng này có đụng tường, rơi nước không. */
export function blocked(L: Level, k: number, p: Pose, grow = -0.012): boolean {
  if (cellAt(L, p.x, p.z) === '~' || p.x < 0 || p.z < 0 || p.x > L.W || p.z > L.H) return true
  const sh = shape(k, p.o), c = Math.abs(Math.cos(p.a)), n = Math.abs(Math.sin(p.a)), hx = (c * sh.w + n * sh.d) / 2 + grow, hz = (n * sh.w + c * sh.d) / 2 + grow
  if (empty(L, p.x - hx, p.z - hz, p.x + hx, p.z + hz)) return false
  const parts = partsAt(k, p, grow), y = baseH(L, parts, p.x, p.z)
  for (const { b, o } of solidsOf(L)) for (let i = 0; i < parts.length; i++) {
    const lo = y + sh.parts[i].y
    if (lo < b.y1 - 0.36 && lo + sh.parts[i].h > b.y0 && overlap(parts[i], o)) return true
  }
  return false
}

export class Field {
  nx: number; nz: number; na: number; no: number; step: number; dist: Int32Array; private free: Int8Array; private high: Float32Array
  constructor(public L: Level, public k: number, team = 0, goal?: Pose) {
    const d = def(k), sym = d.parts.length === 1
    this.nx = Math.ceil(L.W / G); this.nz = Math.ceil(L.H / G); this.na = sym ? 4 : 8; this.no = has(d, 'n') ? 1 : 3; this.step = Math.PI / 4
    const N = this.nx * this.nz * this.na * this.no
    this.dist = new Int32Array(N).fill(1e9); this.free = new Int8Array(N); this.high = new Float32Array(N)
    const T = L.trucks[team] ?? L.trucks[0], q: number[][] = []
    const push = (i: number, c: number) => { if (c < this.dist[i]) { this.dist[i] = c; (q[c] ??= []).push(i) } }
    if (goal) {
      const gx = Math.round(goal.x / G), gz = Math.round(goal.z / G), o = this.no > 1 ? goal.o : 0, ga = ((Math.round(goal.a / this.step) % this.na) + this.na) % this.na
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const i = this.id(gx + dx, gz + dz, ga, o); if (gx + dx >= 0 && gz + dz >= 0 && gx + dx < this.nx && gz + dz < this.nz && this.ok(i)) push(i, (Math.abs(dx) + Math.abs(dz)) * 4) }
      if (!q.length) for (let r = 3; r <= 6 && !q.length; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let a = 0; a < this.na; a++) { const i = this.id(gx + dx, gz + dz, a, o); if (gx + dx >= 0 && gz + dz >= 0 && gx + dx < this.nx && gz + dz < this.nz && this.ok(i)) push(i, (Math.abs(dx) + Math.abs(dz)) * 4) }
    } else for (let o = 0; o < this.no; o++) for (let a = 0; a < this.na; a++) for (let z = Math.ceil((T.z0 + 0.5) / G); z <= (T.z1 - 0.5) / G; z++) for (let x = Math.ceil((T.x0 + 0.5) / G); x <= (T.x1 - 0.5) / G; x++) { const i = this.id(x, z, a, o); if (this.ok(i)) push(i, 0) }
    for (let c = 0; c < q.length; c++) for (const i of q[c] ?? []) {
      if (this.dist[i] !== c) continue
      // Không cho nhảy thẳng qua mép sàn gác
      this.around(i, (j, w) => { if (this.ok(j) && Math.abs(this.high[j] - this.high[i]) <= 0.6) push(j, c + w + (this.free[j] === 2 ? 6 : 0)) })
    }
  }
  private id(x: number, z: number, a: number, o: number) { return ((o * this.na + a) * this.nz + z) * this.nx + x }
  pose(i: number): Pose { const x = i % this.nx, r = (i - x) / this.nx, z = r % this.nz, u = (r - z) / this.nz, a = u % this.na; return { x: x * G, z: z * G, a: a * this.step, o: (u - a) / this.na } }
  private ok(i: number) {
    let v = this.free[i]
    if (!v) { const p = this.pose(i); v = blocked(this.L, this.k, p) ? -1 : blocked(this.L, this.k, p, 0.07) ? 2 : 1; this.free[i] = v; if (v > 0 && !flat(this.L)) this.high[i] = baseH(this.L, partsAt(this.k, p), p.x, p.z) }
    return v > 0
  }
  private around(i: number, fn: (j: number, w: number) => void) {
    const nx = this.nx, x = i % nx, r = (i - x) / nx, z = r % this.nz, u = (r - z) / this.nz, a = u % this.na, o = (u - a) / this.na
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && x + dx >= 0 && x + dx < nx && z + dz >= 0 && z + dz < this.nz) fn(this.id(x + dx, z + dz, a, o), dx && dz ? 14 : 10)
    fn(this.id(x, z, (a + 1) % this.na, o), 8); fn(this.id(x, z, (a + this.na - 1) % this.na, o), 8)
    for (let k = 0; k < this.no; k++) if (k !== o) fn(this.id(x, z, a, k), 90)
  }
  /** Trạng thái lưới gần dáng hiện tại nhất mà còn đường đi. */
  snap(p: Pose, far = 4): number {
    const gx = Math.round(p.x / G), gz = Math.round(p.z / G), ga = ((Math.round(p.a / this.step) % this.na) + this.na) % this.na, o = this.no > 1 ? p.o : 0
    let best = -1, bs = 1e18
    for (let r = 0; r <= far && best < 0; r += 2) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let da = -1; da <= 1; da++) {
      const x = gx + dx, z = gz + dz; if (x < 0 || z < 0 || x >= this.nx || z >= this.nz) continue
      const i = this.id(x, z, (ga + da + this.na) % this.na, o); if (!this.ok(i) || this.dist[i] >= 1e9) continue
      const s = this.dist[i] + (Math.abs(dx) + Math.abs(dz)) * 25 + Math.abs(da) * 4
      if (s < bs) { bs = s; best = i }
    }
    return best
  }
  /** Chặng kế tiếp: đi xuôi theo trường khoảng cách vài ô, dừng trước khi phải lật. */
  next(p: Pose, hops = 3): { pose: Pose; cost: number } | null {
    let i = this.snap(p); if (i < 0) return null
    const o0 = this.pose(i).o
    for (let h = 0; h < hops && this.dist[i] > 0; h++) {
      let b = i; this.around(i, (j) => { if (this.ok(j) && this.dist[j] < this.dist[b] && Math.abs(this.high[j] - this.high[i]) <= 0.6) b = j })
      if (b === i) break
      if (this.pose(b).o !== o0) { if (h) break; i = b; break }
      i = b
    }
    return { pose: this.pose(i), cost: this.dist[i] }
  }
  cost(p: Pose) { const i = this.snap(p, 6); return i < 0 ? 1e9 : this.dist[i] }
}
const fields = new WeakMap<Level, Map<string, Field>>()
export function fieldOf(L: Level, k: number, team = 0, goal?: Pose) {
  let m = fields.get(L); if (!m) fields.set(L, (m = new Map()))
  const key = k + ':' + team + (goal ? `:${goal.x}:${goal.z}:${goal.a}:${goal.o}` : ''); let f = m.get(key); if (!f) m.set(key, (f = new Field(L, k, team, goal)))
  return f
}

/** Đường đi bộ của một người tới điểm (tx, tz). */
const walkOk = new WeakMap<Level, Int8Array>()
export function walkable(L: Level, x: number, z: number) {
  const nx = Math.ceil(L.W / G), i = Math.round(z / G) * nx + Math.round(x / G)
  let a = walkOk.get(L); if (!a) walkOk.set(L, (a = new Int8Array(nx * (Math.ceil(L.H / G) + 1))))
  if (!a[i]) {
    const px = Math.round(x / G) * G, pz = Math.round(z / G) * G, me = obb(px, pz, 0.44, 0.44), y = baseH(L, [me], px, pz)
    a[i] = [[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]].some(([dx, dz]) => cellAt(L, px + dx, pz + dz) === '~') || px < 0.2 || pz < 0.2 || px > L.W - 0.2 || pz > L.H - 0.2 || solidsOf(L).some(({ b, o }) => y < b.y1 - 0.36 && y + 1.1 > b.y0 && overlap(me, o)) ? -1 : 1
  }
  return a[i] > 0
}
export function walkTo(L: Level, fx: number, fz: number, tx: number, tz: number): { x: number; z: number } {
  const nx = Math.ceil(L.W / G), nz = Math.ceil(L.H / G) + 1, from = Math.round(fz / G) * nx + Math.round(fx / G)
  // Đích nằm trong tường thì lấy chỗ đứng được gần nhất
  let gx = Math.round(tx / G), gz = Math.round(tz / G)
  if (!walkable(L, gx * G, gz * G)) search: for (let r = 1; r < 5; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (walkable(L, (gx + dx) * G, (gz + dz) * G)) { gx += dx; gz += dz; break search }
  const goal = gz * nx + gx
  if (goal === from) return { x: tx, z: tz }
  const prev = new Int32Array(nx * nz).fill(-1); prev[goal] = goal; const q = [goal]
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % nx, z = (i - x) / nx
    // Gần nơi đang đứng thì dừng
    if (Math.abs(x - fx / G) <= 2.01 && Math.abs(z - fz / G) <= 2.01 && walkable(L, x * G, z * G)) { let j = i; for (let k = 0; k < 1 && j !== goal; k++) j = prev[j]; return j === goal ? { x: tx, z: tz } : { x: (j % nx) * G, z: Math.floor(j / nx) * G } }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue
      const j = Z * nx + X; if (prev[j] >= 0 || !walkable(L, X * G, Z * G) || (dx && dz && !(walkable(L, X * G, z * G) && walkable(L, x * G, Z * G)))) continue
      if (!flat(L) && Math.abs(floorH(L, X * G, Z * G) - floorH(L, x * G, z * G)) > 0.6) continue
      prev[j] = i; q.push(j)
    }
  }
  return { x: tx, z: tz }
}
