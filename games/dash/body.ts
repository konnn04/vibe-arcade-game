import { barAng, orb, pose, wind, type Course, type Hz, type Pc } from './course'
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: boolean; pid: number; coy: number; dv: number; st: number }
export interface Inp { mx: number; my: number; j: boolean; d: boolean; h: boolean; slow?: number }
/** gone: thời điểm lá bị giẫm; db: 1 cửa đã vỡ, 2 vách đã lộ. blind: máy chưa biết cửa nào là vách. */
export interface Live { gone: Map<number, number>; db: Map<number, number>; blind?: boolean; /** Độ nghiêng của thúng. */ tx?: number; tz?: number }
export const SINK = 0.9, R = 0.38, TALL = 1.45
const { abs, hypot, sin, cos, max, min, sign } = Math, A = { x: 0, y: 0, z: 0, a: 0, warn: 0 }, B = { ...A }, O = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 }
export type Hit = '' | 'hit' | 'bounce' | 'door' | 'wall' | 'post'
/** Một bước chạy, dùng chung cho luật thật và cho máy tính trước. */
export function stepBody(b: Body, i: Inp, c: Course, pcs: Pc[], hzs: Hz[], t: number, dt: number, L: Live): { hit: Hit; id: number; jump: boolean; land: boolean } {
  const out = { hit: '' as Hit, id: -1, jump: false, land: false }; b.coy = b.g ? 0.1 : b.coy - dt; b.dv = max(0, b.dv - dt); b.st = max(0, b.st - dt)
  // Sàn đang đứng kéo mình theo
  let cur: Pc | undefined; if (b.g) for (const p of pcs) if (p.id === b.pid) { cur = p; break }
  let ice = !!cur?.ice
  if (cur) { pose(cur, t, c.seed, A); pose(cur, t - dt, c.seed, B); b.x += A.x - B.x; b.z += A.z - B.z; b.y += A.y - B.y; const w = A.a - B.a; if (w) { const dx = b.x - A.x, dz = b.z - A.z; b.x = A.x + dx * cos(w) + dz * sin(w); b.z = A.z - dx * sin(w) + dz * cos(w) } if (cur.tl) { b.x += (L.tx ?? 0) * 13 * dt; b.z += (L.tz ?? 0) * 13 * dt } if (cur.cv) { b.x += cur.cv[0] * dt; b.z += cur.cv[1] * dt } }
  const m = hypot(i.mx, i.my), k = m > 1 ? 1 / m : 1, sp = 6.4 * (i.slow ?? 1), ctl = b.st > 0 || b.dv > 0 ? 0 : b.g ? (ice ? 9 : 46) : 20, tx = i.mx * k * sp, tz = i.my * k * sp
  if (ctl) { const dx = tx - b.vx, dz = tz - b.vz, d = hypot(dx, dz), q = min(1, (ctl * dt) / (d || 1)); b.vx += dx * q; b.vz += dz * q } else if (b.g) { const f = Math.exp(-(ice ? 0.7 : b.dv > 0 ? 2.2 : 4) * dt); b.vx *= f; b.vz *= f }
  if (b.st <= 0 && b.dv <= 0) {
    if (i.j && b.coy > 0) { b.vy = 8.6; b.g = false; b.coy = 0; out.jump = true }
    if (i.d) { const h = hypot(b.vx, b.vz), ux = m > 0.2 ? (i.mx * k) / min(1, m || 1) : h ? b.vx / h : 0, uz = m > 0.2 ? (i.my * k) / min(1, m || 1) : h ? b.vz / h : -1, n = hypot(ux, uz) || 1; b.vx = (ux / n) * 9.4; b.vz = (uz / n) * 9.4; b.vy = max(b.vy, 0) * 0.4 + 3.6; b.dv = 0.62; b.g = false }
  }
  for (const h of hzs) if (h.k === 'fan' && abs(b.z - h.z) < h.L && b.y > h.y - 1 && b.y < h.y + 3) b.vx += wind(h, t) * dt * (b.g ? 1.6 : 1)
  b.vy -= 24 * dt; b.vy = max(b.vy, -22); b.x += b.vx * dt; b.z += b.vz * dt; const y0 = b.y; b.y += b.vy * dt; const was = b.g; b.g = false
  for (const p of pcs) {
    if (abs(p.z - b.z) > p.hz + 4 || abs(p.x - b.x) > p.hx + 4) continue
    const f = p.fall ? L.gone.get(p.id) : undefined; if (f !== undefined && t > f + SINK) continue
    const D = p.door ? L.db.get(p.id) : 0; if (D === 1) continue
    pose(p, t, c.seed, A); const dx = b.x - A.x, dz = b.z - A.z, top = A.y - dz * (p.sl ?? 0) - (p.tl ? dx * (L.tx ?? 0) + dz * (L.tz ?? 0) : 0)
    if (p.s ? dx * dx + dz * dz > (p.hx + 0.12) ** 2 : abs(dx) > p.hx + (p.door ? R : 0.12) || abs(dz) > p.hz + (p.door ? R : 0.12)) { if (p.s || abs(dx) > p.hx + R || abs(dz) > p.hz + R || b.y > top - 0.35 || b.y + TALL < top - p.h) continue; push(); continue }
    if (p.door) { if (b.y > A.y || b.y + TALL < A.y - p.h) continue; if (p.door === 1 || (L.blind && !D)) { out.hit = 'door'; out.id = p.id; b.vx *= 0.8; b.vz *= 0.8; if (!L.blind) { b.st = max(b.st, b.dv > 0 ? 0 : 0.12) } continue } out.hit = 'wall'; out.id = p.id; push(); continue }
    if (b.vy <= (p.tl ? 1.5 : 0.01) && y0 >= top - 0.42 - max(0, -b.vy * dt) && b.y <= top + (was ? 0.3 : 0)) {
      if (p.bn) { b.y = top; b.vy = p.bn; b.dv = 0; out.hit = 'bounce'; out.id = p.id; continue }
      if (!was) out.land = true; b.y = top; b.vy = 0; b.g = true; b.pid = p.id; ice = !!p.ice; continue
    }
    if (b.y < top - 0.42 && b.y + TALL > top - p.h) push()
    function push() {
      if (p.s) { const d = hypot(dx, dz) || 1, r = p.hx + R; if (d < r) { b.x = A.x + (dx / d) * r; b.z = A.z + (dz / d) * r } return }
      const ox = p.hx + R - abs(dx), oz = p.hz + R - abs(dz); if (ox < 0 || oz < 0) return
      if (ox < oz) { b.x += sign(dx || 1) * ox; if (sign(b.vx) !== sign(dx)) b.vx = 0 } else { b.z += sign(dz || 1) * oz; if (sign(b.vz) !== sign(dz)) b.vz = 0 }
      // Nắm được mép thì đu lên
      if (i.h && !p.door && b.y > top - 1.6 && b.vy < 3 && b.st <= 0) b.vy = 7.4
    }
  }
  for (const h of hzs) {
    if (h.k === 'fan' || abs(h.z - b.z) > h.L + 3) continue
    if (h.k === 'bar') {
      if (b.st > 0 || b.y > h.y + h.r + 0.05 || b.y + TALL < h.y - h.r) continue; const dx = b.x - h.x, dz = b.z - h.z, d = hypot(dx, dz); if (d > h.L + 0.2) continue
      const a = barAng(h, t), w = h.w + (h.acc ?? 0) * t
      for (let n = 0; n < h.n!; n++) { const q = a + (n * Math.PI * 2) / h.n!, ux = cos(q), uz = -sin(q), al = dx * ux + dz * uz, pe = dx * uz - dz * ux; if (al > 0 && abs(pe) < h.r + R) { const v = min(12, max(5.5, abs(w) * d * 1.3)), s = sign(w); b.vx = -sin(q) * s * v + ux * 1.5; b.vz = -cos(q) * s * v + uz * 1.5; b.vy = 5; b.g = false; b.st = 0.85; out.hit = 'hit'; break } }
      continue
    }
    orb(h, t, O); const dx = b.x - O.x, dy = b.y + 0.7 - O.y, dz = b.z - O.z, r = h.r + 0.42
    if (h.k === 'post' ? abs(dy) > 1.3 || dx * dx + dz * dz > r * r : dx * dx + dy * dy + dz * dz > r * r) continue
    const d = hypot(dx, dz) || 1; if (h.k === 'post') { b.vx = (dx / d) * 8; b.vz = (dz / d) * 8; b.x = O.x + (dx / d) * r; b.z = O.z + (dz / d) * r; out.hit = out.hit || 'post'; b.dv = 0; continue }
    if (b.st > 0.25) continue; orb(h, t - 0.02, Q); const ux = (O.x - Q.x) / 0.02, uz = (O.z - Q.z) / 0.02; b.vx = (dx / d) * 5.5 + ux * 0.9; b.vz = (dz / d) * 5.5 + uz * 0.8; const v = hypot(b.vx, b.vz), q = min(1, 12 / (v || 1)); b.vx *= q; b.vz *= q; b.vy = 4.6; b.g = false; b.st = 0.9; b.dv = 0; out.hit = 'hit'
  }
  return out
}
/** Có sàn nào ngay dưới không, để biết nhảy có tới bờ. */
export function under(b: Body, c: Course, pcs: Pc[], t: number, L: Live) { for (const p of pcs) { if (p.door || abs(p.x - b.x) > p.hx + 3 || abs(p.z - b.z) > p.hz + 1) continue; const f = p.fall ? L.gone.get(p.id) : undefined; if (f !== undefined) continue; pose(p, t, c.seed, A); const dx = b.x - A.x, dz = b.z - A.z; if ((p.s ? hypot(dx, dz) < p.hx : abs(dx) < p.hx && abs(dz) < p.hz) && b.y > A.y - dz * (p.sl ?? 0) - (p.tl ? dx * (L.tx ?? 0) + dz * (L.tz ?? 0) : 0) - 0.4) return true } return false }
