/** Không gian ba chiều của trận: tường, sàn, cầu thang, cửa sổ. Luật chơi, camera và hình vẽ dùng chung. */
export const FH = 3 // chiều cao một tầng, mét
export const LEVELS = 3, SILL = 0.9
export type Kind = 'car' | 'crate' | 'wall' | 'tomb' | 'crypt' | 'tree' | 'barrel' | 'hay' | 'box' | 'conc' | 'silo' | 'tube' | 'prop' | 'bus'
  | 'w' | 'sill' | 'top' | 'rail' | 'side' | 'gate' | 'fence' | 'water' | 'table' | 'shelf' | 'bed'
/** Khối đặc. y là chân khối; b là nhà nó thuộc về; door là cửa mở đóng được. */
export interface Block { k: Kind; x: number; z: number; w: number; d: number; h: number; y: number; b: number; door: number }
export interface Slab { x: number; z: number; w: number; d: number; y: number; b: number }
/** Cầu thang dốc lên theo hướng (dx, dz). */
export interface Ramp { x: number; z: number; w: number; d: number; y: number; dx: number; dz: number; b: number }
export interface House { x: number; z: number; w: number; d: number; fl: number; flat: boolean; style: number; safe: boolean }
export interface Spot { x: number; z: number; y: number; b: number }
export interface Paint { x: number; z: number; w: number; d: number; c: string; k?: 'stripe' | 'zebra' | 'plank' | 'tile' }
export interface World { key: string; W: number; L: number; look: string; blocks: Block[]; slabs: Slab[]; ramps: Ramp[]; houses: House[]; rooms: Spot[]; paint: Paint[]; gates: number[][] }

export interface Body { x: number; y: number; z: number }
export interface Hit { t: number; n: number; nx: number; ny: number; nz: number }
const { min, max, abs, floor, ceil, hypot, round, sign } = Math
const BIN = 4
const thin = (q: Block) => min(q.w, q.d) < 0.3

export class Space {
  open = new Set<number>()
  /** Khối đang di chuyển, ví dụ xe tải được hộ tống. */
  live: Block[] = []
  private cols: number; private rows: number
  private bins: Block[][]; private flo: Slab[][]
  private seen = new WeakMap<object, number>(); private mark = 0
  constructor(readonly w: World) {
    this.cols = ceil(w.W / BIN) + 1; this.rows = ceil(w.L / BIN) + 1
    const n = this.cols * this.rows
    this.bins = Array.from({ length: n }, () => []); this.flo = Array.from({ length: n }, () => [])
    const put = <T extends { x: number; z: number; w: number; d: number }>(l: T[][], q: T, m: number) => { for (let j = this.row(q.z - q.d / 2 - m); j <= this.row(q.z + q.d / 2 + m); j++) for (let i = this.col(q.x - q.w / 2 - m); i <= this.col(q.x + q.w / 2 + m); i++) l[j * this.cols + i].push(q) }
    for (const q of w.blocks) put(this.bins, q, 1)
    for (const q of w.slabs) put(this.flo, q, 0.1)
  }
  private col(x: number) { return max(0, min(this.cols - 1, floor((x + this.w.W / 2) / BIN))) }
  private row(z: number) { return max(0, min(this.rows - 1, floor((z + this.w.L / 2) / BIN))) }
  private bin(x: number, z: number) { return this.row(z) * this.cols + this.col(x) }
  private shut(q: Block) { return !q.door || !this.open.has(q.door) }

  rampAt(x: number, z: number, y?: number) {
    for (const r of this.w.ramps) if (abs(x - r.x) <= r.w / 2 && abs(z - r.z) <= r.d / 2) { const u = this.rise(r, x, z); if (y === undefined || abs(y - r.y - u * FH) < 1.2) return r }
    return null
  }
  /** Đã lên được bao nhiêu phần cầu thang, 0 tới 1. */
  rise(r: Ramp, x: number, z: number) { const l = r.dx ? r.w : r.d; return max(0, min(1, ((x - r.x) * r.dx + (z - r.z) * r.dz) / l + 0.5)) }
  /** Mặt đứng được cao nhất không vượt quá y. */
  floor(x: number, y: number, z: number) {
    let best = 0
    for (const s of this.flo[this.bin(x, z)]) if (s.y <= y && s.y > best && abs(x - s.x) <= s.w / 2 + 0.02 && abs(z - s.z) <= s.d / 2 + 0.02) best = s.y
    for (const r of this.w.ramps) if (abs(x - r.x) <= r.w / 2 && abs(z - r.z) <= r.d / 2) { const h = r.y + this.rise(r, x, z) * FH; if (h <= y && h > best) best = h }
    return best
  }
  /** Tia: chạm khối hay sàn đầu tiên. n = -1 là không chạm gì. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): Hit {
    const out: Hit = { t: far, n: -1, nx: 0, ny: 0, nz: 0 }, id = ++this.mark
    const test = (q: { x: number; z: number; w: number; d: number }, y0: number, y1: number) => {
      let t0 = 0, t1 = out.t, ax = -1
      const X0 = q.x - q.w / 2, X1 = q.x + q.w / 2, Z0 = q.z - q.d / 2, Z1 = q.z + q.d / 2
      if (abs(dx) < 1e-9) { if (ox < X0 || ox > X1) return } else { let n = (X0 - ox) / dx, f = (X1 - ox) / dx; if (n > f) { const s = n; n = f; f = s } if (n > t0) { t0 = n; ax = 0 } t1 = min(t1, f); if (t0 > t1) return }
      if (abs(dz) < 1e-9) { if (oz < Z0 || oz > Z1) return } else { let n = (Z0 - oz) / dz, f = (Z1 - oz) / dz; if (n > f) { const s = n; n = f; f = s } if (n > t0) { t0 = n; ax = 2 } t1 = min(t1, f); if (t0 > t1) return }
      if (abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return } else { let n = (y0 - oy) / dy, f = (y1 - oy) / dy; if (n > f) { const s = n; n = f; f = s } if (n > t0) { t0 = n; ax = 1 } t1 = min(t1, f); if (t0 > t1) return }
      if (t0 < out.t) { out.t = t0; out.n = 1; out.nx = ax === 0 ? -sign(dx) : 0; out.ny = ax === 1 ? -sign(dy) : 0; out.nz = ax === 2 ? -sign(dz) : 0 }
    }
    for (const q of this.live) test(q, q.y, q.y + q.h)
    // Đi qua từng ô lưới theo tia, dừng khi đã chạm trước mép ô kế.
    const hl = hypot(dx, dz)
    let t = 0
    let i = this.col(ox), j = this.row(oz)
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1
    for (let g = 0; g < 200; g++) {
      const b = j * this.cols + i
      for (const q of this.bins[b]) if (this.seen.get(q) !== id) { this.seen.set(q, id); if (this.shut(q)) test(q, q.y, q.y + q.h) }
      if (abs(dy) > 1e-6) for (const s of this.flo[b]) if (this.seen.get(s) !== id) { this.seen.set(s, id); test(s, s.y - 0.18, s.y) }
      if (hl < 1e-6) break
      const bx = -this.w.W / 2 + (i + (sx > 0 ? 1 : 0)) * BIN, bz = -this.w.L / 2 + (j + (sz > 0 ? 1 : 0)) * BIN
      const tx = abs(dx) < 1e-9 ? 1e9 : (bx - ox) / dx, tz = abs(dz) < 1e-9 ? 1e9 : (bz - oz) / dz
      if (tx < tz) { t = tx; i += sx } else { t = tz; j += sz }
      if (t > out.t || i < 0 || j < 0 || i >= this.cols || j >= this.rows) break
    }
    return out
  }
  /** Hai điểm có nhìn thấy nhau không. */
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = hypot(dx, dy, dz) || 1; return this.ray(ax, ay, az, dx / l, dy / l, dz / l, l).t >= l - 0.05 }
  /** Đẩy hình tròn ra khỏi vật cản cùng độ cao. Trả về bậu cửa sổ đang chắn, nếu có. */
  push(o: Body, r: number): Block | null {
    let sill: Block | null = null
    const lo = o.y + 0.5, hi = o.y + 1.5
    const one = (q: Block) => {
      if (q.y >= hi || q.y + q.h <= lo) return
      const hw = q.w / 2, hd = q.d / 2, cx = max(q.x - hw, min(o.x, q.x + hw)), cz = max(q.z - hd, min(o.z, q.z + hd))
      let dx = o.x - cx, dz = o.z - cz
      const d = hypot(dx, dz)
      if (d >= r) return
      if (q.k === 'sill') sill = q
      if (d > 1e-5) { o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; return }
      dx = hw - abs(o.x - q.x); dz = hd - abs(o.z - q.z)
      if (dx < dz) o.x += (o.x < q.x ? -1 : 1) * (dx + r); else o.z += (o.z < q.z ? -1 : 1) * (dz + r)
    }
    for (const q of this.bins[this.bin(o.x, o.z)]) if (this.shut(q)) one(q)
    for (const q of this.live) one(q)
    const X = this.w.W / 2 - r - 0.3, Z = this.w.L / 2 - r - 0.3
    o.x = max(-X, min(X, o.x)); o.z = max(-Z, min(Z, o.z))
    return sill
  }
  /** Chỗ này có trống cho một người đứng không. */
  free(x: number, y: number, z: number, r = 0.5) { const o = { x, y, z }; this.push(o, r); return hypot(o.x - x, o.z - z) < 0.02 }
  /** Nhà đang ở trong, hoặc -1. */
  inside(x: number, z: number, m = 0) { return this.w.houses.findIndex((h) => abs(x - h.x) < h.w / 2 + m && abs(z - h.z) < h.d / 2 + m) }
}

const E = 1, S = 2, WE = 4, WS = 8
export const FAR = 32000
/** Lưới đi lại một mét, mỗi tầng một lớp; tầng nối nhau qua cầu thang, và nhảy xuống được từ chỗ trống. */
export class Nav {
  readonly C: number; readonly R: number; readonly N: number
  private ok: Uint8Array; /** Chỗ có sàn, dù đang bị đồ đạc chiếm. */ private base: Uint8Array; private wall: Uint8Array
  /** Ô cầu thang nối lên hoặc xuống tầng khác. */
  private link: Int32Array
  private buckets: number[][] = Array.from({ length: 8 }, () => [])
  constructor(private sp: Space) {
    this.C = sp.w.W; this.R = sp.w.L; this.N = this.C * this.R
    this.ok = new Uint8Array(this.N * LEVELS); this.wall = new Uint8Array(this.N * LEVELS); this.base = new Uint8Array(this.N * LEVELS); this.link = new Int32Array(this.N * LEVELS).fill(-1)
    this.build()
  }
  make() { return new Int16Array(this.N * LEVELS) }
  private X(x: number) { return max(0, min(this.C - 1, floor(x + this.C / 2))) }
  private Z(z: number) { return max(0, min(this.R - 1, floor(z + this.R / 2))) }
  /** Dựng lại khi có cửa mở hoặc đóng. */
  build() {
    const { C, R, N, ok, wall, link } = this, w = this.sp.w
    ok.fill(0); wall.fill(0); link.fill(-1); ok.fill(1, 0, N)
    for (const s of w.slabs) { const L = round(s.y / FH); if (L >= LEVELS) continue; for (let j = this.Z(s.z - s.d / 2 + 0.5); j <= this.Z(s.z + s.d / 2 - 0.5); j++) for (let i = this.X(s.x - s.w / 2 + 0.5); i <= this.X(s.x + s.w / 2 - 0.5); i++) ok[L * N + j * C + i] = 1 }
    this.base.set(ok)
    for (const q of w.blocks) {
      if (q.door && this.sp.open.has(q.door)) continue
      for (let L = 0; L < LEVELS; L++) {
        if (q.y >= L * FH + 1.5 || q.y + q.h <= L * FH + 0.5) continue
        const o = L * N
        if (thin(q)) {
          const win = q.k === 'sill'
          if (q.w >= q.d) { const j = round(q.z + R / 2) - 1; if (j >= 0 && j < R) for (let i = this.X(q.x - q.w / 2 + 0.3); i <= this.X(q.x + q.w / 2 - 0.3); i++) wall[o + j * C + i] |= win ? WS : S }
          else { const i = round(q.x + C / 2) - 1; if (i >= 0 && i < C) for (let j = this.Z(q.z - q.d / 2 + 0.3); j <= this.Z(q.z + q.d / 2 - 0.3); j++) wall[o + j * C + i] |= win ? WE : E }
        } else {
          const m = 0.42
          for (let j = ceil(q.z - q.d / 2 - m + R / 2 - 0.5); j <= floor(q.z + q.d / 2 + m + R / 2 - 0.5); j++) for (let i = ceil(q.x - q.w / 2 - m + C / 2 - 0.5); i <= floor(q.x + q.w / 2 + m + C / 2 - 0.5); i++) if (i >= 0 && j >= 0 && i < C && j < R) ok[o + j * C + i] = 0
        }
      }
    }
    for (const r of w.ramps) {
      const L = round(r.y / FH), long = r.dx ? r.w : r.d, wide = r.dx ? r.d : r.w
      for (let v = 0; v < wide; v++) for (let u = 0; u < long; u++) {
        const a = u + 0.5 - long / 2, b = v + 0.5 - wide / 2
        const c = this.Z(r.z + a * r.dz + (r.dx ? b : 0)) * C + this.X(r.x + a * r.dx + (r.dx ? 0 : b)), low = u + 0.5 < long / 2
        ok[L * N + c] = low ? 1 : 0; ok[(L + 1) * N + c] = this.base[(L + 1) * N + c] = low ? 0 : 1
        const step = r.dx * 1 + r.dz * C
        if (low && u + 1.5 >= long / 2) { link[L * N + c] = (L + 1) * N + c + step; link[(L + 1) * N + c + step] = L * N + c }
      }
    }
  }
  /** Nút lưới của một vật thể. */
  node(o: Body) {
    const c = this.Z(o.z) * this.C + this.X(o.x)
    const r = this.sp.rampAt(o.x, o.z, o.y)
    if (r) return (round(r.y / FH) + (this.sp.rise(r, o.x, o.z) < 0.5 ? 0 : 1)) * this.N + c
    return max(0, min(LEVELS - 1, round(o.y / FH))) * this.N + c
  }
  at(n: number): Body { const c = n % this.N; return { x: (c % this.C) - this.C / 2 + 0.5, z: floor(c / this.C) - this.R / 2 + 0.5, y: floor(n / this.N) * FH } }
  walk(n: number) { return !!this.ok[n] }
  /** Cách sang ô kế bên: -1 là không được, 1 là đi thường, 4 là phải leo cửa sổ. */
  private pass(L: number, c: number, k: number) {
    const o = L * this.N, C = this.C
    const [a, e, w] = k === 0 ? [c, E, WE] : k === 1 ? [c - 1, E, WE] : k === 2 ? [c, S, WS] : [c - C, S, WS], v = this.wall[o + a]
    return v & e ? -1 : v & w ? 4 : 1
  }
  private step(c: number, k: number) { const C = this.C, x = c % C; return k === 0 ? (x < C - 1 ? c + 1 : -1) : k === 1 ? (x ? c - 1 : -1) : k === 2 ? (c + C < this.N ? c + C : -1) : c >= C ? c - C : -1 }
  /** Bản đồ khoảng cách lan ra từ các đích; ai cũng dò xuống dốc là tới nơi. */
  field(to: Body[], out: Int16Array, limit = 400) {
    out.fill(FAR)
    const B = this.buckets, N = this.N, ok = this.ok
    for (const b of B) b.length = 0
    for (const g of to) { let n = this.node(g); if (!ok[n]) n = this.near(n); if (out[n]) { out[n] = 0; B[0].push(n) } }
    let idle = 0
    for (let d = 0; d < limit && idle < 8; d++) {
      const b = B[d & 7]
      if (!b.length) { idle++; continue }
      idle = 0
      for (let i = 0; i < b.length; i++) {
        const n = b[i]
        if (out[n] !== d) continue
        const L = floor(n / N), c = n - L * N
        const go = (m: number, k: number) => { if (out[m] > d + k) { out[m] = d + k; B[(d + k) & 7].push(m) } }
        if (this.link[n] >= 0) go(this.link[n], 1)
        for (let k = 0; k < 4; k++) {
          const e = this.step(c, k)
          if (e < 0) continue
          const p = this.pass(L, c, k)
          if (p > 0 && ok[L * N + e]) go(L * N + e, p)
          // Từ tầng trên nhảy xuống ô này
          for (let U = L + 1; U < LEVELS; U++) { if (this.base[U * N + c]) break; const q = this.pass(U, c, k); if (q > 0 && ok[U * N + e]) { go(U * N + e, 5); break } }
        }
      }
      b.length = 0
    }
    return out
  }
  /** Ô đứng được gần nhất, cho đích nằm sát tường. */
  near(n: number) {
    const L = floor(n / this.N), c = n % this.N, x = c % this.C, z = floor(c / this.C)
    for (let r = 1; r < 5; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Z = z + j; if (max(abs(i), abs(j)) === r && X >= 0 && Z >= 0 && X < this.C && Z < this.R && this.ok[L * this.N + Z * this.C + X]) return L * this.N + Z * this.C + X }
    return n
  }
  /** Hướng đi tiếp theo bản đồ khoảng cách. */
  dir(f: Int16Array, o: Body): [number, number] {
    let n = this.node(o)
    if (!this.ok[n]) { const g = this.at(this.near(n)), l = hypot(g.x - o.x, g.z - o.z) || 1; return [(g.x - o.x) / l, (g.z - o.z) / l] }
    const N = this.N, L = floor(n / N), c = n - L * N, C = this.C
    let best = f[n], to = -1
    const lk = this.link[n]
    if (lk >= 0 && f[lk] < best) { best = f[lk]; to = lk }
    const fr = [0, 0, 0, 0]
    for (let k = 0; k < 4; k++) {
      const e = this.step(c, k)
      if (e < 0) continue
      const p = this.pass(L, c, k)
      if (p < 0) continue
      if (this.ok[L * N + e]) { fr[k] = p === 1 ? 1 : 0; if (f[L * N + e] < best) { best = f[L * N + e]; to = L * N + e } }
      else if (!this.base[L * N + e]) for (let D = L - 1; D >= 0; D--) if (this.ok[D * N + e]) { if (f[D * N + e] < best - 3) { best = f[D * N + e]; to = L * N + e } break }
    }
    // Đi chéo khi cả hai phía đều trống, không cắt góc tường.
    for (const [a, b, m] of [[0, 2, 1 + C], [0, 3, 1 - C], [1, 2, C - 1], [1, 3, -1 - C]] as const) if (fr[a] && fr[b]) { const e = c + m; if (this.ok[L * N + e] && f[L * N + e] + 0.4 < best && this.pass(L, this.step(c, a), b) === 1 && this.pass(L, this.step(c, b), a) === 1) { best = f[L * N + e] + 0.4; to = L * N + e } }
    if (to < 0) return [0, 0]
    const g = this.at(to), l = hypot(g.x - o.x, g.z - o.z) || 1
    return [(g.x - o.x) / l, (g.z - o.z) / l]
  }
}

/** Khoảng cách từ một điểm tới mép vật cản. */
export const gap = (q: Block, x: number, z: number) => hypot(max(0, abs(x - q.x) - q.w / 2), max(0, abs(z - q.z) - q.d / 2))
export const ringOf = (x: number, z: number, r: number, n = 8) => Array.from({ length: n }, (_, i) => ({ x: x + Math.sin((i / n) * 6.283) * r, z: z + Math.cos((i / n) * 6.283) * r }))

export interface Pose { x: number; y: number; z: number; dx: number; dy: number; dz: number }
/** Camera qua vai. Luật bắn và hình vẽ dùng chung hàm này nên đạn đi đúng tâm ngắm. */
export function camPose(sp: Space, p: { x: number; y: number; z: number; yaw: number; pitch: number }): Pose {
  const cp = Math.cos(p.pitch)
  const dx = Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = Math.cos(p.yaw) * cp
  const rx = -Math.cos(p.yaw), rz = Math.sin(p.yaw)
  const ox = p.x, oy = p.y + 1.75, oz = p.z
  const bx = rx * 0.75 - dx * 3.1, by = 0.35 - dy * 3.1, bz = rz * 0.75 - dz * 3.1
  const l = hypot(bx, by, bz)
  let t = min(l, max(0.5, sp.ray(ox, oy, oz, bx / l, by / l, bz / l, l).t - 0.25))
  if (oy + (by / l) * t < p.y + 0.35) t = min(t, (p.y + 0.35 - oy) / (by / l))
  return { x: ox + (bx / l) * t, y: oy + (by / l) * t, z: oz + (bz / l) * t, dx, dy, dz }
}
