import type { Options } from '@arcade/sdk'
import { missionOf, PROP } from './campaign'

export const R = 32 // nửa cạnh bản đồ, mét
export const GRID = R * 2
export type Kind = 'house' | 'car' | 'crate' | 'wall' | 'tomb' | 'crypt' | 'tree' | 'barrel' | 'barn' | 'hay' | 'box' | 'conc' | 'silo' | 'tube' | 'prop'
export interface Block { x: number; z: number; w: number; d: number; h: number; k: Kind }
const b = (k: Kind, x: number, z: number, w: number, d: number, h: number): Block => ({ k, x, z, w, d, h })

const town: Block[] = [
  b('house', -21, -21, 11, 9, 5), b('house', 21, -22, 12, 8, 5), b('house', -22, 20, 9, 11, 5), b('house', 22, 21, 10, 10, 5),
  b('house', -23, -2, 6, 8, 4.5), b('house', 23, 1, 6, 9, 4.5),
  b('car', -7, -13, 2.2, 4.6, 1.5), b('car', 8, 12, 4.6, 2.2, 1.5), b('car', 11, -9, 2.2, 4.6, 1.5), b('car', -12, 9, 4.6, 2.2, 1.5),
  b('crate', -3, 4, 1.8, 1.8, 1.7), b('crate', -4.9, 4.3, 1.4, 1.4, 1.3), b('crate', 4, -4, 1.8, 1.8, 1.7), b('crate', 13, 3, 1.8, 1.8, 1.7), b('crate', -13, -4, 1.8, 1.8, 1.7), b('crate', 1, 19, 1.8, 1.8, 1.7), b('crate', -2, -22, 1.8, 1.8, 1.7),
  b('barrel', 6, 5, 0.9, 0.9, 1.2), b('barrel', -8, -5, 0.9, 0.9, 1.2), b('barrel', 1, -14, 0.9, 0.9, 1.2), b('barrel', -4, 13, 0.9, 0.9, 1.2),
  b('wall', 0, -9, 5, 0.6, 1.1), b('wall', 0, 9, 5, 0.6, 1.1), b('wall', -16, 5, 0.6, 5, 1.1), b('wall', 16, -5, 0.6, 5, 1.1),
]
const grave: Block[] = [b('crypt', 0, 0, 7, 7, 5), b('crypt', -21, -20, 7, 6, 4), b('crypt', 21, 20, 7, 6, 4), b('barrel', 7, 7, 0.9, 0.9, 1.2), b('barrel', -7, -7, 0.9, 0.9, 1.2), b('barrel', 18, -16, 0.9, 0.9, 1.2), b('barrel', -18, 16, 0.9, 0.9, 1.2)]
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((Math.abs(i) > 0 && Math.abs(j) > 0) && !(i === -2 && j === -2) && !(i === 2 && j === 2)) for (const o of [-1.9, 1.9]) grave.push(b('tomb', i * 10.5 + o, j * 10 + (i % 2), 1.3, 0.6, 1.5))
for (const [x, z] of [[-13, 1], [13, -2], [2, 14], [-2, -15], [25, -4], [-26, 4], [7, 27], [-9, -27], [26, -26], [-26, 27]]) grave.push(b('tree', x, z, 1, 1, 6))

const farm: Block[] = [
  b('barn', 0, -16, 13, 9, 6.5), b('silo', 9.5, -17, 4, 4, 9), b('silo', -9.5, -18, 4, 4, 8), b('house', -23, 16, 9, 9, 5), b('house', 23, -4, 7, 9, 4.5),
  b('car', -9, 10, 2.2, 4.6, 1.5), b('car', 10, 16, 4.6, 2.2, 1.5), b('barrel', 4, 12, 0.9, 0.9, 1.2), b('barrel', -6, -8, 0.9, 0.9, 1.2), b('barrel', 16, -10, 0.9, 0.9, 1.2), b('barrel', -17, 4, 0.9, 0.9, 1.2),
  b('wall', -16, -14, 7, 0.6, 1.1), b('wall', 18, 11, 0.6, 7, 1.1), b('wall', -14, 19, 0.6, 6, 1.1), b('wall', 8, 25, 6, 0.6, 1.1),
]
for (const [x, z] of [[-13, -2], [-10.5, -1.5], [7, 1], [6, -6], [20, 24], [-24, -20], [-20, -4], [25, -20], [-4, 24], [14, -24], [-25, 28], [18, 3]]) farm.push(b('hay', x, z, 1.9, 1.7, 1.7))
for (const [x, z] of [[27, 10], [-28, 4], [-5, -27], [28, 28]]) farm.push(b('tree', x, z, 1, 1, 6))

const harbor: Block[] = [b('silo', -26, -24, 6, 6, 7), b('silo', 26, -24, 6, 6, 7), b('barrel', 5, 5, 0.9, 0.9, 1.2), b('barrel', -5, -9, 0.9, 0.9, 1.2), b('barrel', 21, -8, 0.9, 0.9, 1.2), b('barrel', -21, 20, 0.9, 0.9, 1.2), b('crate', 3, -5, 1.8, 1.8, 1.7), b('crate', -7, 4, 1.8, 1.8, 1.7), b('crate', 8, -17, 1.8, 1.8, 1.7), b('crate', -8, -16, 1.8, 1.8, 1.7)]
for (const x of [-17, -9.5, 9.5, 17]) for (const z of [-7, 9, 19.5]) if (!(Math.abs(x) < 10 && z === -7)) harbor.push(b('box', x + (z === 9 ? 1.4 : 0), z, 2.6, 7.2, z === 19.5 ? 5.4 : 2.8))
harbor.push(b('box', 0, 8.5, 7.2, 2.6, 2.8), b('box', 0, 20.5, 7.2, 2.6, 2.8), b('box', 24.5, 8, 2.6, 7.2, 2.8), b('box', -24.5, 8, 2.6, 7.2, 2.8))

const bridge: Block[] = [b('conc', -14, 0, 0.8, 62, 1.1), b('conc', 14, 0, 0.8, 62, 1.1), b('conc', -5, 14, 5, 0.8, 1.1), b('conc', 6, 6, 5, 0.8, 1.1), b('conc', -7, -8, 5, 0.8, 1.1), b('conc', 5, -16, 5, 0.8, 1.1), b('barrel', 9, 20, 0.9, 0.9, 1.2), b('barrel', -9, 6, 0.9, 0.9, 1.2), b('barrel', 9, -6, 0.9, 0.9, 1.2), b('barrel', -4, -20, 0.9, 0.9, 1.2)]
for (const [x, z, s] of [[-8, 21, 0], [5, 17, 1], [9, 11, 0], [-10, -1, 0], [-5, 8, 1], [6, -3, 0], [10, -12, 0], [-9, -14, 1], [2, -22, 0], [-10, -25, 0], [9, -24, 1]]) bridge.push(s ? b('car', x, z, 4.6, 2.2, 1.5) : b('car', x, z, 2.2, 4.6, 1.5))

const lab: Block[] = []
// Tường phòng: mỗi đoạn chừa cửa rộng để cả đội đi lọt
for (const s of [-1, 1]) {
  lab.push(b('conc', s * 14, 21, 0.8, 9, 3), b('conc', s * 14, 7, 0.8, 9, 3), b('conc', s * 14, -9, 0.8, 11, 3), b('conc', s * 14, -26.5, 0.8, 8, 3))
  lab.push(b('conc', s * 8.5, 14, 9, 0.8, 3), b('conc', s * 22, 10, 7, 0.8, 3), b('conc', s * 21, -14, 7, 0.8, 3), b('conc', s * 8, -16, 9, 0.8, 3))
  lab.push(b('tube', s * 6, 5, 1.4, 1.4, 2.8), b('tube', s * 6, -5, 1.4, 1.4, 2.8), b('tube', s * 26, 17, 1.4, 1.4, 2.8), b('tube', s * 19, 3, 1.4, 1.4, 2.8), b('tube', s * 26, -8, 1.4, 1.4, 2.8), b('crate', s * 9, 21, 1.8, 1.8, 1.7), b('crate', s * 18, -25, 1.8, 1.8, 1.7))
}
lab.push(b('barrel', 3, 19, 0.9, 0.9, 1.2), b('barrel', -3, -12, 0.9, 0.9, 1.2))

export const MAPS: Record<string, Block[]> = { town, grave, farm, harbor, bridge, lab }
/** Vật cản của trận: bản đồ cộng với đồ nhiệm vụ. Luật chơi, camera và hình vẽ đều dùng chung. */
export function blocksOf(o: Options): Block[] {
  const m = missionOf(o)
  if (!m) return MAPS[o.map] ?? MAPS.town
  return [...MAPS[m.map], ...m.props.map((p) => b('prop', p.x, p.z, ...PROP[p.k]))]
}
export const mapOf = (o: Options) => missionOf(o)?.map ?? (MAPS[o.map] ? o.map : 'town')
export const spawnsOf = (map: string) => (map === 'bridge' ? [[-9, -30.5], [0, -30.5], [9, -30.5], [-9, 30.5], [0, 30.5], [9, 30.5]] : SPAWNS)
/** Khoảng cách từ một điểm tới mép vật cản. */
export const gap = (q: Block, x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2))
export const ringOf = (x: number, z: number, r: number, n = 8) => Array.from({ length: n }, (_, i) => ({ x: x + Math.sin((i / n) * 6.283) * r, z: z + Math.cos((i / n) * 6.283) * r }))
export const SPAWNS = [[0, -R + 1.5], [0, R - 1.5], [-R + 1.5, -11], [R - 1.5, 12], [-R + 1.5, 12], [R - 1.5, -12], [-11, -R + 1.5], [11, R - 1.5]]

/** Khoảng cách tới vật cản đầu tiên trên tia, hoặc max. */
export function ray(blocks: Block[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) {
  let best = max
  for (const q of blocks) {
    let t0 = 0, t1 = best
    const o = [ox, oy, oz], d = [dx, dy, dz]
    const lo = [q.x - q.w / 2, 0, q.z - q.d / 2], hi = [q.x + q.w / 2, q.h, q.z + q.d / 2]
    let ok = true
    for (let a = 0; a < 3 && ok; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) ok = false; continue }
      let n = (lo[a] - o[a]) / d[a], f = (hi[a] - o[a]) / d[a]
      if (n > f) [n, f] = [f, n]
      t0 = Math.max(t0, n); t1 = Math.min(t1, f)
      if (t0 > t1) ok = false
    }
    if (ok && t0 < best) best = t0
  }
  return best
}
/** Đẩy hình tròn ra khỏi vật cản và giữ trong bản đồ. */
export function push(blocks: Block[], o: { x: number; z: number }, r: number) {
  for (const q of blocks) {
    const cx = Math.max(q.x - q.w / 2, Math.min(o.x, q.x + q.w / 2)), cz = Math.max(q.z - q.d / 2, Math.min(o.z, q.z + q.d / 2))
    let dx = o.x - cx, dz = o.z - cz
    const d = Math.hypot(dx, dz)
    if (d >= r) continue
    if (d > 1e-5) { o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; continue }
    dx = q.w / 2 - Math.abs(o.x - q.x); dz = q.d / 2 - Math.abs(o.z - q.z)
    if (dx < dz) o.x += (o.x < q.x ? -1 : 1) * (dx + r); else o.z += (o.z < q.z ? -1 : 1) * (dz + r)
  }
  const L = R - r - 0.3
  o.x = Math.max(-L, Math.min(L, o.x)); o.z = Math.max(-L, Math.min(L, o.z))
}

export class Nav {
  solid = new Uint8Array(GRID * GRID)
  private q = new Int32Array(GRID * GRID)
  constructor(blocks: Block[]) {
    for (let i = 0; i < GRID * GRID; i++) {
      const x = (i % GRID) - R + 0.5, z = Math.floor(i / GRID) - R + 0.5
      this.solid[i] = blocks.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.45 && Math.abs(z - b.z) < b.d / 2 + 0.45) ? 1 : 0
    }
  }
  cell(x: number, z: number) { const c = (v: number) => Math.max(0, Math.min(GRID - 1, Math.floor(v + R))); return c(z) * GRID + c(x) }
  /** Bản đồ khoảng cách lan ra từ các đích; ai cũng dò xuống dốc là tới nơi. */
  field(targets: { x: number; z: number }[], out: Int16Array) {
    out.fill(32000)
    let h = 0, t = 0
    for (const g of targets) { const c = this.cell(g.x, g.z); if (out[c]) { out[c] = 0; this.q[t++] = c } }
    while (h < t) {
      const c = this.q[h++]
      const x = c % GRID, n = out[c] + 1
      for (const [k, ok] of [[c - 1, x > 0], [c + 1, x < GRID - 1], [c - GRID, c >= GRID], [c + GRID, c < GRID * (GRID - 1)]] as const) if (ok && !this.solid[k] && out[k] > n) { out[k] = n; this.q[t++] = k }
    }
    return out
  }
  dir(f: Int16Array, x: number, z: number): [number, number] {
    const c = this.cell(x, z)
    const cx = c % GRID, cz = Math.floor(c / GRID)
    let best = f[c], bx = 0, bz = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const X = cx + i, Z = cz + j
      if ((!i && !j) || X < 0 || Z < 0 || X >= GRID || Z >= GRID) continue
      // Không cắt góc tường.
      if (i && j && (this.solid[cz * GRID + X] || this.solid[Z * GRID + cx])) continue
      const v = f[Z * GRID + X] + (i && j ? 0.4 : 0)
      if (v < best) { best = v; bx = X - R + 0.5 - x; bz = Z - R + 0.5 - z }
    }
    const l = Math.hypot(bx, bz) || 1
    return [bx / l, bz / l]
  }
}

export interface Pose { x: number; y: number; z: number; dx: number; dy: number; dz: number }
/** Camera qua vai. Luật bắn và hình vẽ dùng chung hàm này nên đạn đi đúng tâm ngắm. */
export function camPose(blocks: Block[], p: { x: number; z: number; yaw: number; pitch: number }): Pose {
  const cp = Math.cos(p.pitch)
  const dx = Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = Math.cos(p.yaw) * cp
  const rx = -Math.cos(p.yaw), rz = Math.sin(p.yaw)
  const ox = p.x, oy = 1.75, oz = p.z
  const bx = rx * 0.75 - dx * 3.1, by = 0.35 - dy * 3.1, bz = rz * 0.75 - dz * 3.1
  const l = Math.hypot(bx, by, bz)
  let t = Math.min(l, Math.max(0.5, ray(blocks, ox, oy, oz, bx / l, by / l, bz / l, l) - 0.25))
  if (oy + (by / l) * t < 0.35) t = Math.min(t, (0.35 - oy) / (by / l))
  return { x: ox + (bx / l) * t, y: oy + (by / l) * t, z: oz + (bz / l) * t, dx, dy, dz }
}
