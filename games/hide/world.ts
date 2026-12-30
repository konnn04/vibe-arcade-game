import { clamp } from '@arcade/sdk'
import { kindAt, KINDS } from './kit'
import { layout, MAPS, type Box, type GameMap, type Obj } from './maps'

export const R = 0.32, TALL = 1.65, EYE = 1.42, STEP = 0.43, G = 20, JUMP = 7
const CELL = 4
export class World {
  private grid = new Map<number, Box[]>(); box: Box[]
  /** Đồ đang bày, là vật cản như nhau dù thật hay giả. skip: bỏ qua món của chính mình. */
  dyn: Box[] = []; skip = -1
  constructor(public map: GameMap) { this.box = map.box; for (const b of map.box) for (let i = Math.floor((b.x0 - 1) / CELL); i <= Math.floor((b.x1 + 1) / CELL); i++) for (let j = Math.floor((b.z0 - 1) / CELL); j <= Math.floor((b.z1 + 1) / CELL); j++) { const k = i * 1000 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(b) } }
  near(x: number, z: number) { return this.grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? [] }
  put(l: Iterable<Obj>) { const d: Box[] = []; for (const o of l) { const K = kindAt(o.k); d.push({ x0: o.x - K.r, x1: o.x + K.r, z0: o.z - K.r, z1: o.z + K.r, y0: o.y, y1: o.y + K.h * 0.94, m: '', c: '', id: o.id }) } this.dyn = d }
  /** Chạm vật nào không; trả về vật có đỉnh cao nhất. */
  hit(x: number, y: number, z: number, h: number, r = R, solid = false): Box | null {
    let o: Box | null = null; const t = (b: Box) => { if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y < b.y1 - 1e-4 && y + h > b.y0 + 1e-4 && (!o || b.y1 > o.y1)) o = b }
    for (const b of this.near(x, z)) t(b); if (!solid) for (const b of this.dyn) if (b.id !== this.skip) t(b); return o
  }
  /** Mặt đứng được cao nhất không vượt quá y. */
  floor(x: number, y: number, z: number, r = R, solid = false) { let o = -9; const t = (b: Box) => { if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 <= y + 1e-3 && b.y1 > o) o = b.y1 }; for (const b of this.near(x, z)) t(b); if (!solid) for (const b of this.dyn) if (b.id !== this.skip) t(b); return o }
  /** Tia chạm vật cố định đầu tiên. n: mặt chạm 0..5 theo ±x ±y ±z. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): { t: number; n: number } {
    let T = far, n = -1; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9)
    for (const b of this.box) {
      const ax = (b.x0 - x) * ix, bx = (b.x1 - x) * ix, ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy, az = (b.z0 - z) * iz, bz = (b.z1 - z) * iz
      const nx = ax < bx ? ax : bx, ny = ay < by ? ay : by, nz = az < bz ? az : bz, a = nx > ny ? (nx > nz ? nx : nz) : ny > nz ? ny : nz, e = Math.min(ax > bx ? ax : bx, ay > by ? ay : by, az > bz ? az : bz)
      if (a > 0 && a < e && a < T) { T = a; n = a === nx ? (dx > 0 ? 1 : 0) : a === ny ? (dy > 0 ? 3 : 2) : dz > 0 ? 5 : 4 }
    }
    return { t: T, n }
  }
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; return this.ray(ax, ay, az, dx / l, dy / l, dz / l, l).n < 0 }
}
/** Tia có trúng món đồ không, tính theo khối hộp xoay đúng hướng của nó. Trả về khoảng cách hoặc -1. */
export function rayObj(o: Obj, x: number, y: number, z: number, dx: number, dy: number, dz: number, pad = 0) {
  const K = KINDS[o.k], s = Math.sin(-o.r), c = Math.cos(-o.r), px = x - o.x, pz = z - o.z, X = c * px + s * pz, Z = -s * px + c * pz, A = c * dx + s * dz, C = -s * dx + c * dz; let lo = 0, hi = 1e9
  for (const [p, d, a, b] of [[X, A, -K.w / 2 - pad, K.w / 2 + pad], [y - o.y, dy, 0, K.h + pad], [Z, C, -K.d / 2 - pad, K.d / 2 + pad]]) { if (Math.abs(d) < 1e-7) { if (p < a || p > b) return -1; continue } const u = (a - p) / d, v = (b - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)) }
  return lo < hi ? lo : -1
}

/** Thân người chơi; r, tall đổi theo món đồ đang nhập. */
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; gr: boolean; r: number; tall: number }
export const body = (): Body => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gr: true, r: R, tall: TALL })
/** Một nhịp đi lại. Luật chơi và điện thoại dùng chung để đoán trước vị trí của mình. */
export function walk(w: World, b: Body, mx: number, my: number, yaw: number, spd: number, jump: boolean, dt: number) {
  const l = Math.hypot(mx, my), k = l > 1 ? 1 / l : 1, s = Math.sin(yaw), c = Math.cos(yaw), tx = (s * -my - c * mx) * k * spd, tz = (c * -my + s * mx) * k * spd, a = 1 - Math.exp(-(b.gr ? 14 : 4) * dt), h = b.tall - 0.03, r = b.r
  b.vx += (tx - b.vx) * a; b.vz += (tz - b.vz) * a; if (l < 0.01 && Math.hypot(b.vx, b.vz) < 0.05) b.vx = b.vz = 0
  if (jump && b.gr) { b.vy = JUMP; b.gr = false }
  // Đang kẹt trong vật khác thì cho đi ra
  const stuck = w.hit(b.x, b.y + 0.02, b.z, h, r)
  const go = (nx: number, nz: number) => { if ((Math.abs(nx) > w.map.W - r && Math.abs(nx) > Math.abs(b.x)) || (Math.abs(nz) > w.map.H - r && Math.abs(nz) > Math.abs(b.z))) return false; const o = w.hit(nx, b.y + 0.02, nz, h, r); if (!o || (stuck && o.id !== undefined && !w.hit(nx, b.y + 0.02, nz, h, r, true))) { b.x = nx; b.z = nz; return true } const up = o.y1 - b.y; if (up <= STEP && (b.gr || b.vy <= 1) && !w.hit(nx, o.y1 + 0.02, nz, h, r)) { b.x = nx; b.z = nz; b.y = o.y1; b.gr = true; if (b.vy < 0) b.vy = 0; return true } return false }
  if (b.vx && !go(b.x + b.vx * dt, b.z)) b.vx = 0; if (b.vz && !go(b.x, b.z + b.vz * dt)) b.vz = 0
  const f = w.floor(b.x, b.y + 0.03, b.z, r)
  if (b.gr && b.vy <= 0) { if (b.y - f <= STEP) { b.y = f; b.vy = 0; return } b.gr = false }
  b.vy -= G * dt; const ny = b.y + b.vy * dt
  if (b.vy <= 0) { if (ny <= f) { b.y = f; b.vy = 0; b.gr = true } else b.y = ny } else if (w.hit(b.x, ny, b.z, b.tall, r)) b.vy = 0; else b.y = ny
}

/** Lưới đi lại nhiều tầng tự dựng từ các hộp cố định. */
export class Nav {
  static S = 0.65
  x: number[] = []; y: number[] = []; z: number[] = []; to: number[][] = []; cost: number[][] = []; private at = new Map<number, number[]>(); main: number[] = []
  constructor(public w: World) {
    const S = Nav.S, m = w.map, nx = Math.ceil((m.W * 2) / S), nz = Math.ceil((m.H * 2) / S), hit = (x: number, y: number, z: number, h: number) => w.hit(x, y, z, h, R, true)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -m.W + (i + 0.5) * S, z = -m.H + (j + 0.5) * S, l: number[] = [], tops = new Set<number>(); for (const b of w.near(x, z)) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 < 4.3) tops.add(b.y1); for (const t of tops) if (![...tops].some((q) => q > t && q - t <= STEP) && !hit(x, t + STEP + 0.01, z, TALL - STEP)) { l.push(this.x.length); this.x.push(x); this.y.push(t); this.z.push(z); this.to.push([]); this.cost.push([]) } this.at.set(i * 1000 + j, l) }
    const U = STEP + 0.01, H = TALL - STEP, ok = (a: number, b: number) => { const h = Math.max(this.y[a], this.y[b]) + U; return !hit((this.x[a] + this.x[b]) / 2, h, (this.z[a] + this.z[b]) / 2, H) && !hit(this.x[a], h, this.z[a], H) && !hit(this.x[b], h, this.z[b], H) }
    const steps = (a: number, b: number) => { const lo = Math.min(this.y[a], this.y[b]), hi = Math.max(this.y[a], this.y[b]); return w.near(this.x[a], this.z[a]).some((q) => q.y1 > lo && q.y1 < hi && q.y1 - lo <= STEP && hi - q.y1 <= STEP && q.x0 < Math.max(this.x[a], this.x[b]) + 0.1 && q.x1 > Math.min(this.x[a], this.x[b]) - 0.1 && q.z0 < Math.max(this.z[a], this.z[b]) + 0.1 && q.z1 > Math.min(this.z[a], this.z[b]) - 0.1) }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const a of this.at.get(i * 1000 + j)!) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const b of this.at.get((i + di) * 1000 + j + dj) ?? []) {
      const dy = this.y[b] - this.y[a], diag = di && dj; if (dy > 1.12 || dy < -3.6 || !ok(a, b)) continue
      if (diag && (dy !== 0 || hit(this.x[a], this.y[a] + 0.02, this.z[b], TALL) || hit(this.x[b], this.y[a] + 0.02, this.z[a], TALL) || w.floor(this.x[a], this.y[a] + 0.1, this.z[b], R, true) !== this.y[a] || w.floor(this.x[b], this.y[a] + 0.1, this.z[a], R, true) !== this.y[a])) continue
      const hop = dy > STEP && !steps(a, b); this.to[a].push(b); this.cost[a].push((diag ? 1.414 : 1) * S + (hop ? 2.5 : dy < -STEP ? 0.8 : 0))
    }
    const seen = new Set<number>([this.near(m.base[0], 0, m.base[1])]); for (const a of seen) for (const b of this.to[a]) seen.add(b); this.main = [...seen]
  }
  near(x: number, y: number, z: number) { const S = Nav.S, m = this.w.map, i = Math.floor((x + m.W) / S), j = Math.floor((z + m.H) / S); let o = 0, bd = 1e9; for (let r = 0; r < 5 && bd > 1e8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const n of this.at.get((i + a) * 1000 + j + b) ?? []) { const d = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 3; if (d < bd) { bd = d; o = n } } return o }
  path(a: number, b: number, extra?: (n: number) => number): number[] {
    const g = new Map<number, number>([[a, 0]]), from = new Map<number, number>(), h = (n: number) => Math.hypot(this.x[n] - this.x[b], this.z[n] - this.z[b]) + Math.abs(this.y[n] - this.y[b]), Q: [number, number][] = [[h(a), a]], done = new Set<number>()
    const push = (f: number, n: number) => { let i = Q.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (Q[p][0] <= f) break; Q[i] = Q[p]; i = p } Q[i] = [f, n] }, pop = () => { const t = Q[0], e = Q.pop()!; if (Q.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[c][0] >= e[0]) break; Q[i] = Q[c]; i = c } Q[i] = e } return t }
    while (Q.length) { const [, n] = pop(); if (n === b) { const o = [b]; let c = b; while (c !== a) { c = from.get(c)!; o.push(c) } return o.reverse() } if (done.has(n)) continue; done.add(n); const G0 = g.get(n)!; for (let i = 0; i < this.to[n].length; i++) { const q = this.to[n][i], v = G0 + this.cost[n][i] + (extra ? extra(q) : 0); if (v < (g.get(q) ?? 1e9)) { g.set(q, v); from.set(q, n); push(v + h(q), q) } } }
    return []
  }
}
const navs: (Nav | undefined)[] = [], base: (World | undefined)[] = []
/** Mỗi nơi dùng một World riêng vì đồ bày khác nhau; lưới đi lại thì dùng chung. */
export const MAPS_AT = (i: number) => MAPS[i]
export const worldOf = (i: number) => new World(MAPS[i])
export const navOf = (i: number) => (navs[i] ??= new Nav((base[i] ??= new World(MAPS[i]))))
export const mapNo = (v: unknown) => clamp(Math.floor(Number(v)) || 0, 0, MAPS.length - 1)
/** Bản đồ trống, chưa bày đồ. */
export const baseOf = (i: number) => (base[i] ??= new World(MAPS[i]))
/** Bày đồ cho một hiệp. Chỗ nào vướng tường thì bỏ. */
export function deal(i: number, seed: number) { const w = (base[i] ??= new World(MAPS[i])); return layout(MAPS[i], seed, (o) => { const K = KINDS[o.k], f = w.floor(o.x, o.y + 0.12, o.z, K.r * 0.55, true); return f < o.y - 0.5 || w.hit(o.x, f + 0.02, o.z, K.h * 0.9, K.r * 0.92, true) ? null : f }) }
