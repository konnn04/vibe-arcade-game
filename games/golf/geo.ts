/** Hình học một lỗ golf: sàn là hợp của các khối phẳng (đường, đĩa, hộp), thành chạy theo viền, độ cao tính bằng công thức. Trục x sang phải, y tới trước, z lên trên. Không đụng DOM. */
export const BR = 0.14, CUP = 0.34, CELL = 0.25, WALL = 0.34

export type P3 = [x: number, y: number, h?: number]
export type Shape =
  | { k: 'path'; w: number; p: P3[]; /** Lòng máng: mép cao hơn giữa chừng này mét. */ u?: number; cut?: boolean }
  | { k: 'disc'; x: number; y: number; r: number; h?: number; grade?: [number, number]; cut?: boolean }
  | { k: 'box'; x: number; y: number; w: number; d: number; a?: number; h?: number; grade?: [number, number]; cut?: boolean }
export type ZoneKind = 'sand' | 'ice' | 'mud' | 'water' | 'flow' | 'boost' | 'jump' | 'wind'
export interface Zone { k: ZoneKind; s: Shape; dx?: number; dy?: number }
export interface Bump { x: number; y: number; r: number; a: number }
export type Obj =
  | { k: 'bumper'; x: number; y: number; r: number; look?: string }
  | { k: 'post'; x: number; y: number; r: number; look?: string }
  /** Thanh quay quanh tâm: n cánh, mỗi cánh dài len, v radian/giây. */
  | { k: 'spin'; x: number; y: number; len: number; n: number; v: number; ph?: number; look?: string }
  /** Thanh chắn chạy qua lại giữa hai điểm, chu kỳ T giây. */
  | { k: 'slide'; x1: number; y1: number; x2: number; y2: number; len: number; a: number; T: number; ph?: number; look?: string }
  /** Cổng sập: chắn khi phase < duty. */
  | { k: 'gate'; x1: number; y1: number; x2: number; y2: number; T: number; duty: number; ph?: number; look?: string }
  /** Vật tròn đi vòng theo đường gấp khúc. */
  | { k: 'walker'; p: [number, number][]; v: number; r: number; ph?: number; look: string }
  /** Sàn nổi chạy qua lại: xuồng, sà lan. */
  | { k: 'boat'; x1: number; y1: number; x2: number; y2: number; w: number; d: number; h: number; T: number; ph?: number; look?: string }
  | { k: 'pipe'; x: number; y: number; ox: number; oy: number; dir: number; t?: number; keep?: number }
  /** Vòng nhào lộn: đủ nhanh thì qua, chậm thì dội lại. */
  | { k: 'loop'; x: number; y: number; dir: number; r: number; vmin: number }
  /** Ống pháo: nuốt bóng rồi bắn tới đích, nòng quét qua lại. */
  | { k: 'cannon'; x: number; y: number; tx: number; ty: number; sweep: number; T: number; t: number }
  /** Cầu nối chỉ để máy biết đường (chỗ phải bay qua). */
  | { k: 'link'; x: number; y: number; tx: number; ty: number }

export interface HoleDef {
  name: string
  par: number
  tee: [number, number]
  cup: [number, number]
  f: Shape[]
  z?: Zone[]
  o?: Obj[]
  /** Thành thêm: đoạn thẳng. */
  w?: [number, number, number, number][]
  b?: Bump[]
  /** Chỗ không có thành, bóng lăn ra ngoài được. 'all' là cả lỗ không thành. */
  open?: Shape[] | 'all'
  /** Chỗ đặt đèn lồng cho chế độ sao. */
  stars?: [number, number][]
}

const { hypot, min, max, abs, floor, ceil, sin, cos } = Math

/** Khoảng cách có dấu tới một khối: âm là ở trong. Trả thêm độ cao của khối tại đó. */
export function probe(s: Shape, x: number, y: number): [d: number, h: number] {
  if (s.k === 'disc') {
    const d = hypot(x - s.x, y - s.y) - s.r
    return [d, (s.h ?? 0) + (s.grade ? s.grade[0] * (x - s.x) + s.grade[1] * (y - s.y) : 0)]
  }
  if (s.k === 'box') {
    const a = s.a ?? 0, c = cos(a), n = sin(a), dx = x - s.x, dy = y - s.y, u = dx * c - dy * n, v = dx * n + dy * c
    const qx = abs(u) - s.w / 2, qy = abs(v) - s.d / 2
    const d = hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0)
    const cu = max(-s.w / 2, min(s.w / 2, u)), cv = max(-s.d / 2, min(s.d / 2, v))
    // Dốc tính theo trục của hộp
    return [d, (s.h ?? 0) + (s.grade ? s.grade[0] * cu + s.grade[1] * cv : 0)]
  }
  let best = 1e9, h = 0, lat = 0
  for (let i = 1; i < s.p.length; i++) {
    const a = s.p[i - 1], b = s.p[i], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey || 1
    const t = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l2)), d = hypot(x - a[0] - ex * t, y - a[1] - ey * t)
    if (d < best) { best = d; h = (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t; lat = d }
  }
  if (s.u) h += s.u * min(1, lat / (s.w / 2)) ** 3
  return [best - s.w / 2, h]
}
const inShape = (s: Shape, x: number, y: number) => probe(s, x, y)[0] <= 0

export interface Seg { x1: number; y1: number; x2: number; y2: number; /** Độ cao chân thành. */ z: number; /** Pháp tuyến hướng vào sân. */ nx: number; ny: number; post?: boolean }

export class Hole {
  x0: number; y0: number; x1: number; y1: number; nx: number; ny: number
  segs: Seg[] = []
  private grid: number[][]
  private gw: number; private gh: number
  /** Giá trị khoảng cách tại các đỉnh lưới, dùng để dựng hình. */
  sdfv: Float32Array
  private dist: Float64Array | null = null
  private dn = 0
  cupH: number
  teeH: number
  /** Mỗi ô một mét nhớ những khối nào ở gần, để đỡ phải dò cả lỗ mỗi bước. */
  private local: Shape[][] = []
  private lw = 0

  constructor(public def: HoleDef) {
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9
    const add = (x: number, y: number, r: number) => { ax = min(ax, x - r); ay = min(ay, y - r); bx = max(bx, x + r); by = max(by, y + r) }
    for (const s of def.f) {
      if (s.cut) continue
      if (s.k === 'path') for (const p of s.p) add(p[0], p[1], s.w / 2)
      else if (s.k === 'disc') add(s.x, s.y, s.r)
      else add(s.x, s.y, hypot(s.w, s.d) / 2 > 0 && s.a ? hypot(s.w, s.d) / 2 : 0), add(s.x - s.w / 2, s.y - s.d / 2, 0), add(s.x + s.w / 2, s.y + s.d / 2, 0)
    }
    this.x0 = floor(ax) - 0.5; this.y0 = floor(ay) - 0.5; this.x1 = ceil(bx) + 0.5; this.y1 = ceil(by) + 0.5
    this.nx = Math.round((this.x1 - this.x0) / CELL); this.ny = Math.round((this.y1 - this.y0) / CELL)
    this.lw = ceil(this.x1 - this.x0) + 1
    for (let j = 0; j <= ceil(this.y1 - this.y0); j++) for (let i = 0; i < this.lw; i++) this.local.push(def.f.filter((s) => probe(s, this.x0 + i + 0.5, this.y0 + j + 0.5)[0] < 1.2))
    this.sdfv = new Float32Array((this.nx + 1) * (this.ny + 1))
    for (let j = 0; j <= this.ny; j++) for (let i = 0; i <= this.nx; i++) {
      // Đẩy lệch một chút để đỉnh không nằm đúng trên viền
      const d = this.sdf(this.x0 + i * CELL, this.y0 + j * CELL)
      this.sdfv[j * (this.nx + 1) + i] = abs(d) < 1e-4 ? -1e-4 : d
    }
    this.contour()
    for (const w of def.w ?? []) this.addWall(w[0], w[1], w[2], w[3])
    this.gw = ceil((this.x1 - this.x0)) + 1; this.gh = ceil((this.y1 - this.y0)) + 1
    this.grid = Array.from({ length: this.gw * this.gh }, () => [])
    this.segs.forEach((s, k) => {
      for (let j = floor(min(s.y1, s.y2) - this.y0 - 0.5); j <= floor(max(s.y1, s.y2) - this.y0 + 0.5); j++)
        for (let i = floor(min(s.x1, s.x2) - this.x0 - 0.5); i <= floor(max(s.x1, s.x2) - this.x0 + 0.5); i++)
          if (i >= 0 && j >= 0 && i < this.gw && j < this.gh) this.grid[j * this.gw + i].push(k)
    })
    this.cupH = this.height(def.cup[0], def.cup[1])
    this.teeH = this.height(def.tee[0], def.tee[1])
  }
  private addWall(x1: number, y1: number, x2: number, y2: number) {
    const l = hypot(x2 - x1, y2 - y1) || 1, mx = (x1 + x2) / 2, my = (y1 + y2) / 2
    this.segs.push({ x1, y1, x2, y2, z: this.height(mx, my), nx: -(y2 - y1) / l, ny: (x2 - x1) / l, post: true })
  }
  private shapes(x: number, y: number) {
    const i = floor(x - this.x0), j = floor(y - this.y0), l = i >= 0 && j >= 0 && i < this.lw ? this.local[j * this.lw + i] : undefined
    return l?.length ? l : this.def.f
  }
  /** Âm là trên sân. Khối khoét (cut) đè lên mọi khối sàn. */
  sdf(x: number, y: number) {
    let d = 1e9, c = -1e9
    for (const s of this.shapes(x, y)) { const q = probe(s, x, y)[0]; if (s.cut) c = max(c, -q); else d = min(d, q) }
    return max(d, c)
  }
  /** Độ cao mặt sân: khối khai báo sau đè khối trước. Ngoài sân thì lấy khối gần nhất. */
  height(x: number, y: number) {
    let h = 0, near = 1e9, hit = false
    for (const s of this.shapes(x, y)) {
      if (s.cut) continue
      const [d, q] = probe(s, x, y)
      if (d <= 0) { h = q; hit = true }
      else if (!hit && d < near) { near = d; h = q }
    }
    for (const b of this.def.b ?? []) {
      const r2 = ((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r)
      if (r2 < 1) h += b.a * (1 - r2) * (1 - r2)
    }
    return h
  }
  private opened(x: number, y: number) {
    const o = this.def.open
    return o === 'all' || !!o?.some((s) => inShape(s, x, y))
  }
  /** Lưới ô vuông đi (marching squares): mỗi ô cắt ra đoạn viền, thành đứng trên viền đó. */
  private contour() {
    const W = this.nx + 1, v = this.sdfv
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
      const c = [v[j * W + i], v[j * W + i + 1], v[(j + 1) * W + i + 1], v[(j + 1) * W + i]]
      const x = this.x0 + i * CELL, y = this.y0 + j * CELL, at = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL]]
      const cr: [number, number, boolean][] = []
      for (let k = 0; k < 4; k++) {
        const a = c[k], b = c[(k + 1) % 4]
        if (a < 0 === b < 0) continue
        const t = a / (a - b)
        cr.push([at[k][0] + (at[(k + 1) % 4][0] - at[k][0]) * t, at[k][1] + (at[(k + 1) % 4][1] - at[k][1]) * t, a < 0])
      }
      for (let k = 0; k + 1 < cr.length; k += 2) {
        const p = cr[k], q = cr[k + 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2
        if (this.opened(mx, my)) continue
        const l = hypot(q[0] - p[0], q[1] - p[1])
        if (l < 1e-4) continue
        let nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l
        if (this.sdf(mx + nx * 0.05, my + ny * 0.05) > this.sdf(mx - nx * 0.05, my - ny * 0.05)) { nx = -nx; ny = -ny }
        this.segs.push({ x1: p[0], y1: p[1], x2: q[0], y2: q[1], z: this.height(mx + nx * 0.06, my + ny * 0.06), nx, ny })
      }
    }
  }
  near(x: number, y: number): number[] {
    const i = floor(x - this.x0), j = floor(y - this.y0)
    return i >= 0 && j >= 0 && i < this.gw && j < this.gh ? this.grid[j * this.gw + i] : NONE
  }
  zone(x: number, y: number, k: ZoneKind): Zone | null {
    for (const z of this.def.z ?? []) if (z.k === k && inShape(z.s, x, y)) return z
    return null
  }
  /**
   * Đường đi tới lỗ tính trên lưới nửa mét (Dijkstra từ lỗ ra), có tính ống, pháo, xuồng.
   * Máy và chế độ đồng đội dùng nó để biết chỗ nào "gần lỗ" thật sự, không chỉ gần theo đường chim bay.
   */
  way(x: number, y: number) {
    if (!this.dist) this.flood()
    const D = 0.5, W = this.dn, i = Math.round((x - this.x0) / D), j = Math.round((y - this.y0) / D)
    let best = 1e9
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = this.dist![(j + b) * W + i + a]
      if (i + a < 0 || i + a >= W || q === undefined) continue
      best = min(best, q + hypot(this.x0 + (i + a) * D - x, this.y0 + (j + b) * D - y))
    }
    return best > 1e8 ? 200 + hypot(x - this.def.cup[0], y - this.def.cup[1]) : best
  }
  private flood() {
    const D = 0.5, W = Math.round((this.x1 - this.x0) / D) + 1, H = Math.round((this.y1 - this.y0) / D) + 1, N = W * H
    this.dn = W
    const floorAt = new Float32Array(N).fill(NaN), dist = new Float64Array(N).fill(1e9)
    const objs = this.def.o ?? []
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = this.x0 + i * D, y = this.y0 + j * D
      if (this.sdf(x, y) < -0.05 && !this.zone(x, y, 'water')) floorAt[j * W + i] = this.height(x, y)
      else for (const o of objs) if (o.k === 'boat') {
        // Vệt xuồng đi cũng coi như đi được
        const ex = o.x2 - o.x1, ey = o.y2 - o.y1, t = max(0, min(1, ((x - o.x1) * ex + (y - o.y1) * ey) / (ex * ex + ey * ey || 1)))
        if (abs(x - o.x1 - ex * t) <= o.w / 2 && abs(y - o.y1 - ey * t) <= o.d / 2) floorAt[j * W + i] = o.h
      }
    }
    const cell = (x: number, y: number) => Math.round((y - this.y0) / D) * W + Math.round((x - this.x0) / D)
    const links: [from: number, to: number, c: number][] = []
    for (const o of objs) {
      if (o.k === 'pipe') links.push([cell(o.x, o.y), cell(o.ox, o.oy), 1.5])
      if (o.k === 'cannon' || o.k === 'link') links.push([cell(o.x, o.y), cell(o.tx, o.ty), 2])
    }
    const blocked = (x: number, y: number, a: number, b: number) => {
      for (const k of this.near((x + a) / 2, (y + b) / 2)) { const s = this.segs[k]; if (cross(x, y, a, b, s.x1, s.y1, s.x2, s.y2)) return true }
      return false
    }
    // Đống nhị phân nhỏ
    const heap: [number, number][] = []
    const push = (d: number, n: number) => { heap.push([d, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return top }
    const start = cell(this.def.cup[0], this.def.cup[1])
    dist[start] = 0; push(0, start)
    while (heap.length) {
      const [d, n] = pop()
      if (d > dist[n]) continue
      const i = n % W, j = (n / W) | 0, x = this.x0 + i * D, y = this.y0 + j * D
      const go = (m: number, c: number) => { if (d + c < dist[m]) { dist[m] = d + c; push(d + c, m) } }
      // Đi ngược: từ ô n lùi về ô m, tức là bóng đi m -> n
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((!a && !b) || i + a < 0 || i + a >= W || j + b < 0 || j + b >= H) continue
        const m = (j + b) * W + i + a
        if (Number.isNaN(floorAt[m]) || floorAt[n] - floorAt[m] > 0.3 || blocked(x + a * D, y + b * D, x, y)) continue
        go(m, D * (a && b ? 1.414 : 1) + (this.zone(x, y, 'sand') || this.zone(x, y, 'mud') ? 0.6 : 0))
      }
      for (const [from, to, c] of links) if (to === n) go(from, c)
    }
    this.dist = dist
  }
}
const NONE: number[] = []
function cross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px)
  return s(ax, ay, bx, by, cx, cy) * s(ax, ay, bx, by, dx, dy) < 0 && s(cx, cy, dx, dy, ax, ay) * s(cx, cy, dx, dy, bx, by) < 0
}
