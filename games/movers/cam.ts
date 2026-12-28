/** Máy quay đứng yên nhìn chéo từ phía nam xuống, thấy trọn căn nhà. Tường vẽ thấp nên không che ai. Toán thuần, bài kiểm tra dùng chung với hình. */
import { floorH, type Box, type Level } from './level'

export const PITCH = 1.02, FOV = 26
/** Tường cắt ngang tầm đầu gối, tính từ sàn thấp nhất kề bên. */
export const WALL_H = 0.5, SILL_H = 0.3, GLASS_H = 0.85, CAB_H = 1.05
export interface Frame { x: number; y: number; z: number; dist: number; pos: [number, number, number] }
const C = Math.cos(PITCH), S = Math.sin(PITCH), T = Math.tan((FOV * Math.PI) / 360)

/** Toạ độ màn hình (-1..1, y hướng lên) của một điểm với máy quay f. */
export function project(f: Frame, aspect: number, x: number, y: number, z: number) {
  const dx = x - f.pos[0], dy = y - f.pos[1], dz = z - f.pos[2]
  const depth = -dy * S - dz * C, up = dy * C - dz * S
  return { x: dx / (depth * T * aspect), y: up / (depth * T), depth }
}
/** Chỗ đặt máy sao cho cả bản đồ nằm trong khung, chừa mép trên cho bảng mục tiêu (tính theo tỉ lệ chiều cao). */
export function frame(L: Level, aspect: number, top = 0.1, bottom = 0.02): Frame {
  const pts: [number, number, number][] = []
  for (const x of [0, L.W]) for (const [y, z] of [[0, L.H - 0.3], [0, 0.3], [1.6, 0.3]]) pts.push([x, y, z])
  const make = (dist: number, tx: number, tz: number): Frame => ({ x: tx, y: 0, z: tz, dist, pos: [tx, dist * S, tz + dist * C] })
  const hi = 1 - top * 2, lo = -1 + bottom * 2
  let tz = L.H / 2, f = make(40, L.W / 2, tz)
  for (let k = 0; k < 6; k++) {
    let a = 5, b = 250
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2, q = pts.map((p) => project(make(m, L.W / 2, tz), aspect, ...p))
      const w = Math.max(...q.map((p) => Math.abs(p.x))), h = Math.max(...q.map((p) => p.y)) - Math.min(...q.map((p) => p.y))
      if (w > 0.99 || h > hi - lo) a = m; else b = m
    }
    f = make(b, L.W / 2, tz)
    // Đưa nội dung vào giữa phần màn còn trống
    const q = pts.map((p) => project(f, aspect, ...p)), mid = (Math.max(...q.map((p) => p.y)) + Math.min(...q.map((p) => p.y))) / 2
    tz -= ((mid - (hi + lo) / 2) * b * T) / S
    f = make(b, L.W / 2, tz)
  }
  return f
}

/** Độ cao sàn thấp nhất quanh một ô tường, để tường giữa hai tầng không cao vống lên. */
export function baseAt(L: Level, x: number, z: number) {
  let h = 99
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const c = L.g[z + dz]?.[x + dx]; if (c !== undefined && c !== '#' && c !== 'W' && c !== '~') h = Math.min(h, floorH(L, x + dx + 0.5, z + dz + 0.5)) }
  return h === 99 ? 0 : h
}
/** Khối vẽ ra trên hình, dùng cho kiểm tra che khuất. */
export function drawn(L: Level): Box[] {
  const out: Box[] = []
  L.g.forEach((row, z) => [...row].forEach((c, x) => { if (c === '#') out.push({ x0: x, z0: z, x1: x + 1, z1: z + 1, y0: 0, y1: baseAt(L, x, z) + WALL_H, k: 'wall' }) }))
  for (const b of L.boxes) if (b.k === 'step' || b.k === 'fence' || b.k === 'board' || b.k === 'rail') out.push(b)
  else if (b.k === 'cab') out.push({ ...b, y1: CAB_H })
  else if (b.k === 'sill') out.push({ ...b, y1: baseAt(L, b.x0, b.z0) + SILL_H })
  return out
}
/** Điểm (x,y,z) có bị khối nào che khỏi máy quay không. */
export function hidden(f: Frame, boxes: Box[], x: number, y: number, z: number) {
  const d = [f.pos[0] - x, f.pos[1] - y, f.pos[2] - z]
  return boxes.some((b) => {
    let t0 = 0.002, t1 = 1
    for (const [o, v, a, z1] of [[x, d[0], b.x0, b.x1], [y, d[1], b.y0, b.y1], [z, d[2], b.z0, b.z1]]) {
      if (Math.abs(v) < 1e-9) { if (o <= a || o >= z1) return false; continue }
      const p = (a - o) / v, q = (z1 - o) / v; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q))
    }
    return t0 < t1
  })
}
