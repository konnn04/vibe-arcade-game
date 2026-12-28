/** Chỗ đặt máy quay và phép "cắt tường", dùng chung cho hình 3D và bài kiểm tra che khuất (không cần three). */
import type { Level, Solid } from './levels'

export type V = { x: number; y: number; z: number }
/** Hệ số đặt máy: cao và lùi theo `back`, rồi nhìn vào điểm trước mặt. */
export interface Rig { up: number; behind: number; ly: number; lz: number }
export const RIG: Rig = { up: 0.8, behind: 0.66, ly: 0.6, lz: -2.6 }
export function camPose(f: V, back: number, r: Rig = RIG) {
  return { pos: { x: f.x * 0.55, y: f.y + back * r.up, z: f.z + back * r.behind }, look: { x: f.x * 0.75, y: f.y + r.ly, z: f.z + r.lz } }
}
export const BACK = { joined: 12.5, split: 11.5, portrait: 20 }
/** Bán kính lỗ khoét trên tường quanh mỗi điểm cần thấy (người, nút, sao…). */
export const HOLE = 1.5
/** Điểm p của một bức tường có bị khoét để thấy được f từ cam không. Bản sao của đoạn shader trong see.ts. */
export function cut(cam: V, f: V, p: V, r = HOLE) {
  const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, t = ((p.x - cam.x) * dx + (p.y - cam.y) * dy + (p.z - cam.z) * dz) / (dx * dx + dy * dy + dz * dz)
  return t > 0 && t < 0.985 && p.y > f.y - 0.15 && Math.hypot(p.x - cam.x - dx * t, p.y - cam.y - dy * t, p.z - cam.z - dz * t) < r
}
/** Khối bị khoét khi chắn tầm nhìn: tường, cửa, xe, đá. */
export const cuttable = (s: Solid) => s.k === 'wall' || s.k === 'gate' || s.k === 'cart' || s.k === 'block'

/** Tia a→b có đâm qua hộp của khối không. */
export function hits(a: V, b: V, s: Solid) {
  let t0 = 0.001, t1 = 0.97
  for (const [o, d, lo, hi] of [[a.x, b.x - a.x, s.x - s.w / 2, s.x + s.w / 2], [a.y, b.y - a.y, s.y - s.h, s.y], [a.z, b.z - a.z, s.z - s.d / 2, s.z + s.d / 2]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; continue }
    const p = (lo - o) / d, q = (hi - o) / d
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q))
    if (t0 > t1) return false
  }
  return true
}

/** Thứ người chơi cần thấy rõ. */
export interface Mark { k: string; x: number; y: number; z: number; r: number; /** Số thứ tự sao. */ i?: number }
export function marks(L: Level): Mark[] {
  const m: Mark[] = []
  for (const p of L.plates) m.push({ k: 'plate', x: p.x, y: p.y + 0.2, z: p.z, r: 0.8 })
  for (const p of L.levers) m.push({ k: 'lever', x: p.x, y: p.y + 0.9, z: p.z, r: 0.4 })
  for (const p of L.mills) if (!p.pot) m.push({ k: 'mill', x: p.x, y: p.y + 1.8, z: p.z, r: 0.6 })
  L.stars.forEach((p, i) => m.push({ k: 'star', x: p.x, y: p.y, z: p.z, r: 0.3, i }))
  for (const p of L.spins) m.push({ k: 'spin', x: p.x, y: p.y + 0.45, z: p.z, r: 1.5 })
  for (const p of L.flames) m.push({ k: 'flame', x: p.x, y: p.y + 0.9, z: p.z, r: 0.5 })
  for (const p of L.jets) m.push({ k: 'jet', x: 0, y: p.y + 0.3, z: p.z, r: 2 })
  for (const p of L.pools) m.push({ k: 'pool', x: p.x, y: p.y + 0.1, z: p.z, r: Math.min(2, p.w / 3, p.d / 3) })
  for (const s of L.solids) if (s.k === 'gate') m.push({ k: 'gate', x: s.x, y: s.y - s.h + 0.6, z: s.z + s.d / 2 + 0.05, r: 0.8 })
  m.push({ k: 'goal', x: L.goal.x, y: L.goal.y + 0.3, z: L.goal.z, r: 1 })
  return m
}
