/** Vật lý bi: trượt rồi lăn, xoáy ba trục, băng đàn hồi. Đơn vị mét, giây. */
export const L = 2.54, W = 1.27, R = 0.0286
const G = 9.81, MU_S = 0.2, MU_R = 0.0105, MU_SPIN = 0.044, E_BALL = 0.95, E_RAIL = 0.78
export const H = 1 / 500
const CG = 0.083, SG = 0.066
export interface Ball { n: number; x: number; z: number; vx: number; vz: number; /** Vận tốc góc nhân bán kính: wx, wz là lăn, wy là xoáy ngang. */ wx: number; wy: number; wz: number; on: boolean }
export const ball = (n: number, x: number, z: number): Ball => ({ n, x, z, vx: 0, vz: 0, wx: 0, wy: 0, wz: 0, on: true })
export type Seg = [number, number, number, number]
/** Mép băng. Bàn phăng không có lỗ nên băng liền. */
export const rails = (pockets: boolean): Seg[] => {
  const a = L / 2, b = W / 2
  if (!pockets) return [[-a, b, a, b], [-a, -b, a, -b], [-a, -b, -a, b], [a, -b, a, b]]
  const o: Seg[] = []
  for (const s of [-1, 1]) {
    o.push([-a + CG, s * b, -SG, s * b], [SG, s * b, a - CG, s * b], [s * a, -b + CG, s * a, b - CG])
    // Má lỗ: hai cạnh chéo dẫn vào lỗ
    for (const t of [-1, 1]) o.push([t * (a - CG), s * b, t * (a - CG + 0.05), s * (b + 0.05)], [t * a, s * (b - CG), t * (a + 0.05), s * (b - CG + 0.05)], [t * SG, s * b, t * (SG - 0.012), s * (b + 0.06)])
  }
  return o
}
export const POCKETS: [number, number, number][] = [-1, 1].flatMap((s) => [[-L / 2 - 0.012, s * (W / 2 + 0.012), 0.06], [0, s * (W / 2 + 0.034), 0.054], [L / 2 + 0.012, s * (W / 2 + 0.012), 0.06]] as [number, number, number][])

export interface Hit { k: 'ball' | 'rail' | 'pot'; a: number; b: number; v: number; x: number; z: number }
export class Table {
  segs: Seg[]
  constructor(public balls: Ball[], public pockets: boolean) { this.segs = rails(pockets) }
  moving() { return this.balls.some((b) => b.on && (b.vx || b.vz || b.wx || b.wz || Math.abs(b.wy) > 0.02)) }
  /** Gậy đánh bi: ang là hướng, v tốc độ, sx/sy điểm chạm trên mặt bi (-1..1). */
  strike(b: Ball, ang: number, v: number, sx: number, sy: number) {
    const dx = Math.sin(ang), dz = Math.cos(ang)
    b.vx = dx * v; b.vz = dz * v
    // Lăn thuần khi điểm chạm cao 0.4R: xoáy tỉ lệ với độ lệch tâm.
    const top = 2.5 * sy * 0.52 * v
    b.wx = dz * top; b.wz = -dx * top
    b.wy = 2.5 * sx * 0.5 * v
  }
  step(out?: Hit[]) {
    const bs = this.balls
    for (const b of bs) {
      if (!b.on || !(b.vx || b.vz || b.wx || b.wz || b.wy)) continue
      // Vận tốc trượt tại điểm tiếp xúc với nỉ
      const ux = b.vx - b.wz * -1, uz = b.vz - b.wx
      const u = Math.hypot(ux, uz)
      const k = MU_S * G * H
      if (u > k * 3.5) {
        const fx = (ux / u) * k, fz = (uz / u) * k
        b.vx -= fx; b.vz -= fz
        b.wz -= fx * 2.5; b.wx += fz * 2.5
      } else {
        const v = Math.hypot(b.vx, b.vz)
        if (v < 0.006) { b.vx = b.vz = b.wx = b.wz = 0 }
        else { const n = Math.max(0, v - MU_R * G * H * (1 + 0.25 / (v + 0.25))) / v; b.vx *= n; b.vz *= n; b.wx = b.vz; b.wz = -b.vx }
      }
      const s = MU_SPIN * G * 2.5 * H
      b.wy = Math.abs(b.wy) <= s ? 0 : b.wy - Math.sign(b.wy) * s
      b.x += b.vx * H; b.z += b.vz * H
    }
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i]
      if (!a.on) continue
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j]
        if (!b.on) continue
        const dx = b.x - a.x, dz = b.z - a.z
        if (dx > 2 * R || dx < -2 * R || dz > 2 * R || dz < -2 * R) continue
        const d = Math.hypot(dx, dz)
        if (d >= 2 * R || d < 1e-9) continue
        const nx = dx / d, nz = dz / d, push = (2 * R - d) / 2
        a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
        if (rel <= 0) continue
        const p = (rel * (1 + E_BALL)) / 2
        a.vx -= p * nx; a.vz -= p * nz; b.vx += p * nx; b.vz += p * nz
        out?.push({ k: 'ball', a: a.n, b: b.n, v: rel, x: a.x, z: a.z })
      }
      if (!(a.vx || a.vz)) continue
      const near = Math.abs(a.x) > L / 2 - R - 0.02 || Math.abs(a.z) > W / 2 - R - 0.02
      if (!near) continue
      if (this.pockets) {
        let pot = Math.abs(a.x) > L / 2 + 0.05 || Math.abs(a.z) > W / 2 + 0.06
        for (const [px, pz, pr] of POCKETS) if (Math.hypot(a.x - px, a.z - pz) < pr) pot = true
        if (pot) { a.on = false; out?.push({ k: 'pot', a: a.n, b: 0, v: Math.hypot(a.vx, a.vz), x: a.x, z: a.z }); a.vx = a.vz = a.wx = a.wy = a.wz = 0; continue }
      }
      for (const [x1, z1, x2, z2] of this.segs) {
        const ex = x2 - x1, ez = z2 - z1
        const t = Math.max(0, Math.min(1, ((a.x - x1) * ex + (a.z - z1) * ez) / (ex * ex + ez * ez)))
        const dx = a.x - x1 - ex * t, dz = a.z - z1 - ez * t
        const d = Math.hypot(dx, dz)
        if (d >= R || d < 1e-9) continue
        const nx = dx / d, nz = dz / d
        a.x += nx * (R - d); a.z += nz * (R - d)
        const vn = a.vx * nx + a.vz * nz
        if (vn >= 0) continue
        const tx = -nz, tz = nx
        const vt = a.vx * tx + a.vz * tz
        // Xoáy ngang cắn vào băng làm bi đổi góc.
        const slip = vt + a.wy
        const f = Math.max(-0.2 * -vn, Math.min(0.2 * -vn, slip * 0.28))
        const e = E_RAIL * (1 - Math.min(0.18, -vn * 0.035))
        const nvt = (vt - f) * 0.985, nvn = -vn * e
        a.wy = (a.wy - f * 2.5) * 0.75
        a.vx = nx * nvn + tx * nvt; a.vz = nz * nvn + tz * nvt
        // Phần lăn theo pháp tuyến mất gần hết khi chạm băng.
        a.wx = a.wx * 0.35 + a.vz * 0.3; a.wz = a.wz * 0.35 - a.vx * 0.3
        out?.push({ k: 'rail', a: a.n, b: 0, v: -vn, x: a.x, z: a.z })
      }
    }
  }
  /** Bi đầu tiên mà bi cái sẽ chạm nếu đi thẳng theo hướng ang. */
  look(from: { x: number; z: number }, ang: number, skip: number) {
    const dx = Math.sin(ang), dz = Math.cos(ang)
    let best = Infinity, hit: Ball | null = null
    for (const b of this.balls) {
      if (!b.on || b.n === skip) continue
      const ex = b.x - from.x, ez = b.z - from.z
      const al = ex * dx + ez * dz, off = Math.abs(ex * dz - ez * dx)
      if (al <= 0 || off >= 2 * R) continue
      const d = al - Math.sqrt(4 * R * R - off * off)
      if (d < best) { best = d; hit = b }
    }
    const wx = dx > 0 ? (L / 2 - R - from.x) / dx : dx < 0 ? (-L / 2 + R - from.x) / dx : Infinity
    const wz = dz > 0 ? (W / 2 - R - from.z) / dz : dz < 0 ? (-W / 2 + R - from.z) / dz : Infinity
    const wall = Math.max(0, Math.min(wx, wz))
    return hit && best < wall ? { d: Math.max(0, best), hit } : { d: wall, hit: null }
  }
  clone() { const t = new Table(this.balls.map((b) => ({ ...b })), this.pockets); return t }
}
