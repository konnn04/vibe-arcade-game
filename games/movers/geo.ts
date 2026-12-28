/** Hình học phẳng: hộp xoay (OBB) đối hộp xoay, điểm chạm và độ lấn. */
export interface Obb { x: number; z: number; hx: number; hz: number; c: number; s: number }
export interface Hit { nx: number; nz: number; d: number; px: number; pz: number }
export const obb = (x: number, z: number, w: number, d: number, a = 0): Obb => ({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(a), s: Math.sin(a) })
/** Bán kính bao theo trục thế giới, để loại nhanh. */
export const spanX = (o: Obb) => Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz
export const spanZ = (o: Obb) => Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz

const corners = (o: Obb, out: number[]) => { let i = 0; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { out[i++] = o.x + u * o.hx * o.c - v * o.hz * o.s; out[i++] = o.z + u * o.hx * o.s + v * o.hz * o.c } return out }
const inside = (o: Obb, x: number, z: number) => { const dx = x - o.x, dz = z - o.z; return Math.abs(dx * o.c + dz * o.s) <= o.hx + 0.02 && Math.abs(-dx * o.s + dz * o.c) <= o.hz + 0.02 }
const A: number[] = [], B: number[] = []
/** a đè lên b: trả pháp tuyến đẩy a ra khỏi b. */
export function overlap(a: Obb, b: Obb): Hit | null {
  const dx = a.x - b.x, dz = a.z - b.z
  if (Math.abs(dx) > spanX(a) + spanX(b) || Math.abs(dz) > spanZ(a) + spanZ(b)) return null
  let best = 1e9, nx = 0, nz = 0
  for (let i = 0; i < 4; i++) {
    const o = i < 2 ? a : b, ux = i & 1 ? -o.s : o.c, uz = i & 1 ? o.c : o.s
    const ra = a.hx * Math.abs(ux * a.c + uz * a.s) + a.hz * Math.abs(-ux * a.s + uz * a.c)
    const rb = b.hx * Math.abs(ux * b.c + uz * b.s) + b.hz * Math.abs(-ux * b.s + uz * b.c)
    const q = dx * ux + dz * uz, d = ra + rb - Math.abs(q)
    if (d <= 0) return null
    if (d < best - 1e-6) { best = d; const k = q < 0 ? -1 : 1; nx = ux * k; nz = uz * k }
  }
  corners(a, A); corners(b, B)
  let px = 0, pz = 0, n = 0
  for (let i = 0; i < 8; i += 2) { if (inside(b, A[i], A[i + 1])) { px += A[i]; pz += A[i + 1]; n++ } if (inside(a, B[i], B[i + 1])) { px += B[i]; pz += B[i + 1]; n++ } }
  // Hai thanh bắt chéo, không góc nào lọt vào nhau
  if (!n) { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; n = 1 }
  return { nx, nz, d: best, px: px / n, pz: pz / n }
}
/** Đẩy hình tròn ra khỏi hộp xoay. */
export function circleObb(x: number, z: number, r: number, o: Obb): { nx: number; nz: number; d: number } | null {
  const dx = x - o.x, dz = z - o.z, u = dx * o.c + dz * o.s, v = -dx * o.s + dz * o.c
  if (Math.abs(u) > o.hx + r || Math.abs(v) > o.hz + r) return null
  let qu = Math.max(-o.hx, Math.min(o.hx, u)), qv = Math.max(-o.hz, Math.min(o.hz, v)), au = u - qu, av = v - qv, l = Math.hypot(au, av), d: number
  if (l > 1e-6) { d = r - l; if (d <= 0) return null; au /= l; av /= l }
  else if (o.hx - Math.abs(u) < o.hz - Math.abs(v)) { au = u < 0 ? -1 : 1; av = 0; d = r + o.hx - Math.abs(u) }
  else { au = 0; av = v < 0 ? -1 : 1; d = r + o.hz - Math.abs(v) }
  return { nx: au * o.c - av * o.s, nz: au * o.s + av * o.c, d }
}
