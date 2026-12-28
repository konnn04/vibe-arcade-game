/** Sân của các bài mới: hình sàn và những lịch cố định theo thời gian (đèn, trái cây gọi tên). */
import { rng, shuffle } from '@arcade/sdk'
import type { Course, Hz, Pc } from './course'
export interface Cx { p: Pc[]; h: Hz[]; z: number; y: number; r: () => number; k: number; cps: Course['cps']; gaps: [number, number][] }
const { sin, floor } = Math
const add = (c: Cx, d: number, x: number, hx: number, hz: number, m: Pc['m'], o: Partial<Pc> = {}) => { const q: Pc = { id: c.p.length, s: 0, m, x, y: c.y, z: c.z - d, hx, hz, h: 0.6, ...o }; c.p.push(q); return q }
const haz = (c: Cx, k: Hz['k'], d: number, x: number, o: Partial<Hz>) => c.h.push({ k, x, y: c.y, z: c.z - d, w: 1, ph: 0, L: 1, r: 0.6, ...o })
const rest = (c: Cx, len = 6) => { add(c, len / 2, 0, 5, len / 2, 'plank'); c.cps.push({ x: 0, y: c.y, z: c.z - 1.5 }); c.z -= len }
const gap = (c: Cx, len: number) => { c.gaps.push([c.z, c.z - len]); c.z -= len }
const hash = (a: number, b: number) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s) }

/** Đường đua riêng. */
export const ROADS: Record<string, (c: Cx) => void> = {
  // Một hai ba: đường rộng, ít bẫy, khó ở chỗ phải biết dừng
  do: (c) => {
    for (let s = 0; s < 4; s++) {
      add(c, 7, 0, 4.6, 7, s % 2 ? 'stone' : 'plank'); for (let i = 0; i < 2 + floor(c.k / 1.5); i++) haz(c, 'post', 3 + i * 4, (c.r() - 0.5) * 7, { r: 0.6 }); c.z -= 14
      gap(c, 1.5); if (s < 3) rest(c, 5)
    }
  },
  // Nhảy bao bố: hố ngắn, cọc và băng chuyền ngược
  bao: (c) => {
    for (let s = 0; s < 6; s++) {
      if (s === 2 || s === 4) { add(c, 5, 0, 3.6, 5, 'belt', { cv: [0, 1.2 + c.k * 0.2] }) } else add(c, 5, 0, s % 3 ? 3.4 : 4.2, 5, s === 3 ? 'mud' : 'plank', s === 3 ? { ice: true } : {})
      if (s % 2 === 0) for (let i = 0; i < 2; i++) haz(c, 'post', 3 + i * 4, (c.r() - 0.5) * 5, { r: 0.6 })
      if (s === 5) haz(c, 'punch', 5, 4.6, { L: 3.6, r: 0.75, w: 1.4, ph: 1 })
      c.z -= 10; if (s < 5) gap(c, 1.2 + (c.k > 1.5 ? 0.2 : 0)); if (s === 2) rest(c, 5)
    }
  },
}
export const FRUITS = [{ name: 'Xoài', color: '#ffc12e' }, { name: 'Dưa hấu', color: '#4aa63c' }, { name: 'Thanh long', color: '#e8468a' }, { name: 'Dừa', color: '#9a6a3a' }]
export const TILES = { nx: 5, nz: 4, hx: 1.3 }
/** Lịch của bài Đúng Sạp: nhìn (show), gọi tên và úp mẹt (call), sạp sai chìm (drop). */
export function cycle(t: number, seed: number) {
  let n = 0, s = t
  for (;;) { const show = Math.max(1.6, 3.6 - n * 0.3), call = Math.max(1.8, 3.6 - n * 0.22), len = show + call + 2.2; if (s < len) { const phase = s < show ? 0 : s < show + call ? 1 : 2, u = phase === 0 ? s : phase === 1 ? s - show : s - show - call; return { n, phase, u, left: phase === 1 ? call - u : 0, call: floor(hash(seed + 3, n) * 4) } } s -= len; n++ }
}
const kindMemo = new Map<string, number[]>()
export function kinds(seed: number, n: number) {
  const k = seed + ':' + n; let v = kindMemo.get(k)
  if (!v) { v = shuffle(rng(seed * 31 + n), Array.from({ length: TILES.nx * TILES.nz }, (_, i) => i % 4)); if (kindMemo.size > 40) kindMemo.clear(); kindMemo.set(k, v) }
  return v
}
/** Đèn của bài Một Hai Ba: 0 xanh, 1 sắp quay, 2 đang nhìn. */
export function lamp(t: number, seed: number) {
  let s = t, n = 0
  for (;;) { const d = [2 + hash(seed, n) * 2.4, 0.7, 1.6 + hash(seed + 9, n) * 1.3]; for (let k = 0; k < 3; k++) { if (s < d[k]) return { k, u: s, left: d[k] - s }; s -= d[k] } n++ }
}
/** Sân đấu (không phải đường đua). Trả về mức nước thấp nhất. */
export const YARDS: Record<string, (c: Cx) => number> = {
  cho: (c) => { for (let j = 0; j < TILES.nz; j++) for (let i = 0; i < TILES.nx; i++) add(c, 0, (i - 2) * 2.6, TILES.hx, TILES.hx, 'crate', { z: (j - 1.5) * 2.6, h: 1.2, cyc: j * TILES.nx + i }); return 0 },
  thung: (c) => { add(c, 0, 0, 8, 8, 'disc', { s: 1, h: 0.9, tl: true }); return -2 },
  sau: (c) => { add(c, 0, 0, 10, 7.6, 'plank', { h: 1 }); for (const [x, z] of [[-4.5, -3], [4.5, -3], [-4.5, 3], [4.5, 3]]) haz(c, 'post', 0, x, { z, r: 0.7 }); return 0 },
  vit: (c) => { add(c, 0, 0, 11, 8, 'mud', { h: 1 }); return 0 },
  trai: (c) => { add(c, 0, 0, 10, 7, 'plank', { h: 1 }); return 0 },
  bi: (c) => { add(c, 0, 0, 11.6, 7.6, 'plank', { h: 1 }); return 0 },
  ngo: () => 0,
  nuoc: (c) => { add(c, 0, 0, 11, 7.6, 'stone', { h: 1 }); haz(c, 'post', 0, 0, { r: 1.1 }); haz(c, 'bar', 0, 0, { y: 0.45, L: 4.6, r: 0.2, n: 1, w: 0.95 }); return 0 },
  // Bè tan dần từ ngoài vào
  be: (c) => {
    const all: { i: number; j: number; d: number }[] = []; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) all.push({ i, j, d: Math.hypot(i * 0.75, j) + c.r() * 1.5 })
    all.sort((a, b) => b.d - a.d).forEach((q, n) => add(c, 0, q.i * 2.4, 1.19, 1.19, 'crate', { z: q.j * 2.4, h: 0.8, drop: 7 + n * 1.9 })); return 0
  },
}
