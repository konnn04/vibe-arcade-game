/** Đường bay: tính trọn từ lúc rời vợt tới lúc nằm đất, nên hình, máy chơi và vòng báo điểm rơi luôn khớp nhau. */
export interface Air { k: number; g: number; rest: number; fr: number; r: number; wx: number; wy: number; /** Uốn lượn ngang. */ cv: number; /** Xoáy lên (+) kéo bóng cắm xuống. */ top: number; /** Rơi chì sau khi qua lưới. */ heavy: boolean; W: number; net(t: number): number }
export interface Path { x: number[]; y: number[]; z: number[]; b: number[]; land: { x: number; y: number; i: number } | null; net: number; cross: number; cord: boolean }
export interface Vec { x: number; y: number; z: number }
const { hypot, abs, sin, cos, max } = Math, DT = 1 / 60
export function trace(p: Vec, v: Vec, a: Air, t0: number): Path {
  const o: Path = { x: [p.x], y: [p.y], z: [p.z], b: [0], land: null, net: -1, cross: -1, cord: false }; let { x, y, z } = p, vx = v.x, vy = v.y, vz = v.z, b = 0, over = 0, stop = false
  for (let i = 1; i < 600; i++) {
    const s = hypot(vx, vy, vz), t = i * DT, px = x, py = y, pz = z, live = !b
    vx += (-a.k * s * vx + (live ? a.wx : 0)) * DT; vy += (-a.k * s * vy + (live ? a.wy + a.cv * cos(t * 7.5) : 0)) * DT; vz += (-a.k * s * vz - a.g - (live ? a.top : 0)) * DT
    if (a.heavy && over && live && i - over > 5) { vz -= 34 * DT; vx *= 0.955; vy *= 0.955 }
    x += vx * DT; y += vy * DT; z += vz * DT
    if (px * x <= 0 && px !== 0 && !stop) {
      const f = px / (px - x || 1e-6), zc = pz + (z - pz) * f, yc = py + (y - py) * f, H = a.net(t0 + t)
      if (abs(yc) < a.W + 0.4 && zc - a.r * 0.4 < H) {
        stop = true; if (!b) o.net = i
        // Chạm mép trên thì lật qua, thấp hơn thì dội lại
        if (zc + a.r * 1.1 > H && !b) { o.cord = true; o.cross = i; over = i; vx *= 0.24; vy *= 0.5; vz = max(1.1, vz * 0.2); z = H + a.r } else { x = Math.sign(px) * (a.r + 0.04); z = zc; vx *= -0.1; vy *= 0.25; vz *= 0.25 }
      } else if (!b) { o.cross = i; over = i }
    }
    if (z < a.r) { b++; z = a.r; if (b === 1) o.land = { x, y, i }; vz = abs(vz) * a.rest; vx *= a.fr; vy *= a.fr; if (vz < 0.5) vz = 0 }
    o.x.push(x); o.y.push(y); o.z.push(z); o.b.push(b)
    if (b > 3 || (b && hypot(vx, vy, vz) < 0.2)) break
  }
  return o
}
/** Bay trong mặt phẳng đứng: chỗ rơi và độ cao lúc tới lưới. */
function flat(v: number, th: number, z0: number, dn: number, a: Air) {
  let s = 0, z = z0, vx = v * cos(th), vz = v * sin(th), zn = -1
  for (let i = 0; i < 400 && z > a.r; i++) { const q = hypot(vx, vz); vx -= a.k * q * vx * DT; vz -= (a.k * q * vz + a.g + a.top) * DT; const ps = s, pz = z; s += vx * DT; z += vz * DT; if (zn < 0 && s >= dn) zn = pz + ((z - pz) * (dn - ps)) / max(1e-6, s - ps) }
  return { d: s, zn }
}
export interface Shape { /** Góc thấp nhất muốn đánh. */ th: number; /** Tốc độ tối đa. */ v: number; /** Khoảng hở trên mép lưới. */ m: number }
/** Tìm góc thấp nhất và tốc độ vừa đủ để rơi cách D mà vẫn qua lưới. Chạm bóng càng thấp thì cú đập tự nhiên càng yếu. */
export function solve(z0: number, D: number, dn: number, H: number, sh: Shape, a: Air) {
  let best = { v: 6, th: 1.1 }, far = 0
  for (let th = sh.th; th < 1.32; th += 0.04) {
    const top = flat(sh.v, th, z0, dn, a); if (top.d < D) { if (top.zn > H + sh.m && top.d > far) { far = top.d; best = { v: sh.v, th } } continue }
    let lo = 0.8, hi = sh.v; for (let i = 0; i < 12; i++) { const v = (lo + hi) / 2; if (flat(v, th, z0, dn, a).d < D) lo = v; else hi = v }
    if (flat(hi, th, z0, dn, a).zn > H + sh.m) return { v: hi, th }; if (!far) best = { v: hi, th }
  }
  return best
}
/** Bắn tới (tx, ty), bù độ lệch do gió, uốn, rơi chì. comp: bù bao nhiêu phần. */
export function fire(p: Vec, tx: number, ty: number, H: number, sh: Shape, a: Air, t0: number, comp = 1) {
  let ax = tx, ay = ty, path!: Path, vel!: Vec, v0 = 0
  for (let k = 0; k < 4; k++) {
    const dx = ax - p.x, dy = ay - p.y, D = max(0.4, hypot(dx, dy)), dn = dx * p.x < 0 ? (abs(p.x) / max(0.05, abs(dx))) * D : 0, q = solve(p.z, D, dn, H, sh, a); v0 = q.v
    vel = { x: ((q.v * cos(q.th)) * dx) / D, y: ((q.v * cos(q.th)) * dy) / D, z: q.v * sin(q.th) }; path = trace(p, vel, a, t0)
    if (path.net >= 0 || !path.land || comp <= 0) break
    const ex = path.land.x - tx, ey = path.land.y - ty; if (hypot(ex, ey) < 0.12) break; ax -= ex * comp; ay -= ey * comp
  }
  return { path, vel, v: v0 }
}
/** Tâng bổng tới điểm (tx, ty, zt), đỉnh ở độ cao top. */
export function loft(p: Vec, tx: number, ty: number, zt: number, top: number, a: Air, t0: number) {
  const g = a.g, h = max(top, p.z + 0.35, zt + 0.15), vz = Math.sqrt(2 * g * (h - p.z)), T = vz / g + Math.sqrt((2 * (h - zt)) / g); return { path: trace(p, { x: (tx - p.x) / T, y: (ty - p.y) / T, z: vz }, { ...a, k: 0, cv: 0, top: 0, heavy: false }, t0), T }
}
