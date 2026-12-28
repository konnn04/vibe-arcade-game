import { rng, type Rng } from '@arcade/sdk'
import { cycle, kinds, ROADS, YARDS } from './arenas'
/** Hướng chạy là -z, y là mặt trên của sàn. Mọi thứ chuyển động đều là hàm của thời gian nên máy tính trước được. */
export type Mat = 'bam' | 'plank' | 'boat' | 'crate' | 'mud' | 'belt' | 'drum' | 'leaf' | 'disc' | 'door' | 'stone'
export interface Pc { id: number; s: 0 | 1; m: Mat; x: number; y: number; z: number; hx: number; hz: number; h: number; sl?: number; mv?: [0 | 1 | 2, number, number, number]; sp?: number; cv?: [number, number]; ice?: boolean; bn?: number; fall?: boolean; door?: 1 | 2; dip?: number; /** Sàn nghiêng theo Live.tx, tz. */ tl?: boolean; /** Số sạp trong bài Đúng Sạp. */ cyc?: number; /** Giây thứ mấy thì tấm bè rơi. */ drop?: number }
export interface Hz { k: 'bar' | 'pend' | 'punch' | 'stomp' | 'roll' | 'post' | 'fan'; x: number; y: number; z: number; w: number; ph: number; L: number; r: number; n?: number; acc?: number; d?: number; sl?: number; hx?: number }
export interface Course { id: string; pcs: Pc[]; hz: Hz[]; cps: { x: number; y: number; z: number }[]; end: number; len: number; mode: 'race' | 'stay' | 'egg' | 'kite' | 'score' | 'team'; seed: number; low: number; /** Đoạn hổng trên đường bao bố, từ z tới z. */ gaps: [number, number][]; /** Vương miện ở đích: ai chạm trước thì thắng. */ crown?: { x: number; y: number; z: number } }
const { sin, cos, floor, abs, max, min } = Math
interface Cx { p: Pc[]; h: Hz[]; z: number; y: number; r: Rng; k: number; cps: Course['cps']; gaps: [number, number][] }
const add = (c: Cx, d: number, x: number, hx: number, hz: number, m: Mat, o: Partial<Pc> = {}) => { const q: Pc = { id: c.p.length, s: 0, m, x, y: c.y, z: c.z - d, hx, hz, h: 0.6, ...o }; c.p.push(q); return q }
const haz = (c: Cx, k: Hz['k'], d: number, x: number, o: Partial<Hz>) => c.h.push({ k, x, y: c.y, z: c.z - d, w: 1, ph: 0, L: 1, r: 0.6, ...o })
const rest = (c: Cx, len = 6) => { add(c, len / 2, 0, 5, len / 2, 'plank'); c.cps.push({ x: 0, y: c.y, z: c.z - 1.5 }); c.z -= len }
/** Các chặng. k: 0..3 độ gắt. */
export const SECS: Record<string, (c: Cx) => void> = {
  bars: (c) => { add(c, 11, 0, 4.6, 11, 'bam'); for (let i = 0; i < 3; i++) haz(c, 'bar', 4 + i * 7, 0, { y: c.y + 0.5, L: 4.4, r: 0.2, n: 2, w: (i % 2 ? -1 : 1) * (1.1 + c.k * 0.3 + i * 0.12), ph: i }); c.z -= 22 },
  bridges: (c) => { for (const x of [-3.6, 0, 3.6]) add(c, 9, x, x ? 0.95 : 0.7, 9, 'bam'); for (let i = 0; i < 3; i++) haz(c, 'pend', 4 + i * 5, 0, { y: c.y + 5, L: 4.4, r: 0.8, hx: 1.05, w: 1.5 + c.k * 0.2, ph: i * 1.4 }); c.z -= 18 },
  boats: (c) => { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(c, 3 + i * 4.4, s * 3, 1.9, 1.45, 'boat', { mv: [0, 1.6 + c.k * 0.25, 0.9 + c.k * 0.15, i * 1.5], h: 0.7 }); c.z -= 19.4 },
  discs: (c) => { for (let i = 0; i < 3; i++) { add(c, 4 + i * 8, i % 2 ? 1.2 : -1.2, 3.9, 3.9, 'disc', { s: 1, sp: (i % 2 ? -1 : 1) * (0.7 + c.k * 0.18) }); if (i || c.k > 1) haz(c, 'post', 4 + i * 8, i % 2 ? 1.2 : -1.2, { r: 0.7 }) } c.z -= 24.4 },
  melons: (c) => { const sl = 0.3, L = 22; add(c, L / 2, 0, 4.6, L / 2, 'plank', { sl, y: c.y + (sl * L) / 2 }); const n = 4 + floor(c.k); for (let i = 0; i < n; i++) haz(c, 'roll', L, 0, { y: c.y + sl * L, L, r: 0.8, sl, hx: 3.6, w: 5 + c.k * 0.7, ph: i / n, d: floor(c.r() * 1e6) }); c.z -= L; c.y += sl * L },
  doors: (c) => { add(c, 10, 0, 5, 10, 'plank'); for (let i = 0; i < 4; i++) { const ok = floor(c.r() * 5), ok2 = floor(c.r() * 5); for (let j = 0; j < 5; j++) add(c, 3.5 + i * 4.6, -4 + j * 2, 0.98, 0.18, 'door', { y: c.y + 2.6, h: 2.6, door: j === ok || (c.k < 2 && j === ok2) ? 1 : 2 }) } c.z -= 20 },
  pestles: (c) => { add(c, 9, 0, 4, 9, 'stone'); for (let i = 0; i < 4; i++) for (const x of [-2.6, 0, 2.6]) haz(c, 'stomp', 2.8 + i * 4.2, x, { L: 3.2, r: 0.95, w: 1.7 + c.k * 0.25, ph: i * 1.1 + (x + 2.6) * 0.8 }); c.z -= 18 },
  punches: (c) => { add(c, 10, 0, 1.7, 10, 'bam'); for (let i = 0; i < 5; i++) haz(c, 'punch', 2.6 + i * 3.7, (i % 2 ? 1 : -1) * 4, { L: 3.6, r: 0.75, w: 1.5 + c.k * 0.25, ph: i * 1.3 }); c.z -= 20 },
  belts: (c) => { for (const i of [0, 1, 2]) { const v = (i === floor(c.r() * 3) ? 1 : -1) * (2 + c.k * 0.4); add(c, 9, -3.2 + i * 3.2, 1.58, 9, 'belt', { cv: [0, v] }); for (let j = 0; j < 2; j++) haz(c, 'post', 4 + j * 7 + i * 1.6, -3.2 + i * 3.2, { r: 0.6 }) } c.z -= 18 },
  mud: (c) => { add(c, 5, 0, 4.2, 5, 'mud', { ice: true }); add(c, 13.5, -1.5, 2.4, 2, 'mud', { ice: true }); add(c, 20, 1, 2.6, 3, 'mud', { ice: true }); for (let i = 0; i < 3; i++) haz(c, 'post', 3 + i * 2.6, [-2.4, 0.4, 2.6][i], { r: 0.6 }); haz(c, 'pend', 20, 1, { y: c.y + 5, L: 4.4, r: 0.8, hx: 0.9, w: 1.5 + c.k * 0.2 }); c.z -= 23.4 },
  drums: (c) => { for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(c, 2.4 + i * 5.4, s * 2.3, 1.5, 1.5, 'drum', { s: 1, bn: 11.5, y: c.y + i * 0.7 - 0.2 }); c.z -= 16.6; c.y += 1.5 },
  leaves: (c) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) add(c, 1.4 + i * 2.7, -3.9 + j * 2.6 + (i % 2) * 0.6, 1.24, 1.24, 'leaf', { s: 1, h: 0.25, fall: true }); c.z -= 16.6 },
  winds: (c) => { add(c, 9, 0, 2.3, 9, 'bam'); for (let i = 0; i < 3; i++) haz(c, 'fan', 3.5 + i * 5.5, (i % 2 ? 1 : -1) * 4.5, { L: 2.2, r: 17 + c.k * 3, w: 0.9, ph: i * 2 }); haz(c, 'bar', 9, 0, { y: c.y + 0.5, L: 2.3, r: 0.2, n: 1, w: 1.5 }); c.z -= 18 },
  lifts: (c) => { for (let i = 0; i < 3; i++) { add(c, 2.6 + i * 4.8, i % 2 ? 1.6 : -1.6, 2.4, 2, 'crate', { y: c.y + 0.9 + i * 0.9, mv: [1, 0.9, 1 + c.k * 0.15, i * 1.7], h: 0.8 }) } c.z -= 14.6; c.y += 2.4 },
}
const RACES: Record<string, string[]> = {
  tre: ['bars', 'bridges', 'boats', 'punches', 'bars', 'leaves', 'bridges'], coi: ['pestles', 'bars', 'lifts', 'pestles', 'drums', 'punches', 'pestles'], dua: ['melons', 'boats', 'belts', 'melons', 'mud', 'winds', 'melons'], la: ['doors', 'leaves', 'bridges', 'doors', 'punches', 'leaves', 'doors'],
  thuyen: ['boats', 'winds', 'boats', 'drums', 'discs', 'bridges', 'boats'], bun: ['mud', 'punches', 'belts', 'mud', 'bars', 'melons', 'mud'], quat: ['winds', 'lifts', 'leaves', 'winds', 'pestles', 'discs', 'winds'], hoi: ['discs', 'melons', 'doors', 'pestles', 'bridges', 'boats', 'drums', 'bars'],
  thap: ['bars', 'lifts', 'punches', 'drums', 'lifts', 'pestles'],
}
/** final: chỉ xuất hiện ở trận chung kết. pace: đường chậm hơn thì mốc huy chương rộng hơn. */
export const MAPS: { id: string; name: string; hint: string; mode: Course['mode']; final?: boolean; pace?: number }[] = [
  { id: 'tre', name: 'Cầu Tre Lắc Lẻo', hint: 'Nhảy qua thanh quay, né quả tạ trái mít', mode: 'race' }, { id: 'coi', name: 'Xóm Giã Gạo', hint: 'Chờ chày nhấc lên rồi hãy chạy', mode: 'race' }, { id: 'dua', name: 'Dốc Dưa Lăn', hint: 'Dưa đang lăn xuống, chạy lách qua khe', mode: 'race' }, { id: 'la', name: 'Nhà Lá Trăm Cửa', hint: 'Cửa nào cũng giống nhau, có cái chỉ là vách', mode: 'race' },
  { id: 'thuyen', name: 'Sông Thuyền Trôi', hint: 'Canh thuyền trôi tới rồi nhảy', mode: 'race' }, { id: 'bun', name: 'Đồng Bùn Trơn', hint: 'Bùn trơn, thả cần sớm để kịp dừng', mode: 'race' }, { id: 'quat', name: 'Xưởng Quạt Gió', hint: 'Đứng nép vào khi quạt thổi mạnh', mode: 'race' }, { id: 'hoi', name: 'Đường Đua Hội Làng', hint: 'Chặng dài nhất, đủ mọi loại bẫy', mode: 'race' },
  { id: 'rand', name: 'Đường Lạ', hint: 'Đường mới tinh, chưa ai chạy bao giờ', mode: 'race' },
  { id: 'sen', name: 'Đầm Sen Chìm', hint: 'Lá chìm sau khi bị giẫm, ở lại lâu nhất', mode: 'stay' }, { id: 'quay', name: 'Cối Xay Nổi Giận', hint: 'Thanh dưới thì nhảy, thanh trên thì đừng', mode: 'stay' }, { id: 'chim', name: 'Chợ Sắp Chìm', hint: 'Thùng nào rung là sắp chìm', mode: 'stay' },
  { id: 'do', name: 'Một Hai Ba Đứng Yên', hint: 'Bà quay lại thì thả cần, không thì bị hất lui', mode: 'race', pace: 1.8 }, { id: 'bao', name: 'Nhảy Bao Bố', hint: 'Bấm Nhảy đúng lúc chạm đất để lấy đà', mode: 'race', pace: 1.9 },
  { id: 'cho', name: 'Đúng Sạp Trái Cây', hint: 'Nhớ chỗ, đứng đúng sạp được gọi tên', mode: 'stay' }, { id: 'thung', name: 'Thúng Chai Chòng Chành', hint: 'Đông bên nào thúng nghiêng bên đó', mode: 'stay' }, { id: 'sau', name: 'Chuyền Sầu Riêng', hint: 'Chạm bạn khác để chuyền đi trước khi nó nổ', mode: 'stay' },
  { id: 'vit', name: 'Lùa Vịt Về Chuồng', hint: 'Đứng sau lưng vịt mà lùa về chuồng màu mình', mode: 'score' }, { id: 'trai', name: 'Vườn Trái Rụng', hint: 'Hứng trái chín, né dừa rơi trúng đầu', mode: 'score' },
  { id: 'bi', name: 'Lăn Bí Khổng Lồ', hint: 'Cả đội đẩy trái bí vào lưới bên kia', mode: 'team' }, { id: 'ngo', name: 'Đua Ghe Ngo', hint: 'Bấm Nhảy đúng nhịp trống, gạt cần để né cây trôi', mode: 'team' }, { id: 'nuoc', name: 'Gánh Nước Đầy Lu', hint: 'Múc ở giếng đổ vào lu đội mình, nhảy là sánh', mode: 'team' },
  { id: 'thap', name: 'Giật Cờ Đỉnh Tháp', hint: 'Leo lên đỉnh và nhảy lấy vương miện trước tiên', mode: 'race', final: true, pace: 1.3 }, { id: 'be', name: 'Bè Tan Giữa Sông', hint: 'Bè rã từng tấm, sầu riêng rơi, ai trụ cuối thắng', mode: 'stay', final: true },
  { id: 'trung', name: 'Mùa Nhặt Trứng', hint: 'Mang trứng về ổ của bạn, lấy trộm cũng được', mode: 'egg' }, { id: 'dieu', name: 'Giữ Đuôi Diều', hint: 'Giữ đuôi diều càng lâu càng nhiều điểm', mode: 'kite' },
]
const memo = new Map<string, Course>()
export function course(id: string, seed: number, k: number): Course {
  const key = [id, seed, k].join(); let v = memo.get(key); if (v) return v
  const r = rng(seed), c: Cx = { p: [], h: [], z: 7, y: 0, r, k, cps: [], gaps: [] }, mode = MAPS.find((m) => m.id === id)!.mode
  if (mode === 'race') {
    add(c, 7, 0, 6, 7, 'plank'); c.cps.push({ x: 0, y: 0, z: 1 }); c.z -= 14
    let list = RACES[id]; if (ROADS[id]) { ROADS[id](c); list = [] } else if (!list) { const all = Object.keys(SECS); list = []; while (list.length < 7) { const q = all[floor(r() * all.length)]; if (!list.includes(q)) list.push(q) } }
    list.forEach((q, i) => { SECS[q](c); if (i < list.length - 1) rest(c) }); add(c, 6, 0, 6, 6, 'plank')
    v = { id, pcs: c.p, hz: c.h, cps: c.cps, end: c.z - 3, len: -(c.z - 3), mode, seed, low: 0, gaps: c.gaps }
    if (id === 'thap') v.crown = { x: 0, y: c.y + 2.3, z: c.z - 6 }
  } else {
    c.z = 0; let low = 0
    if (YARDS[id]) low = YARDS[id](c)
    else if (id === 'sen') { for (let f = 0; f < 4; f++) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = (i + (abs(j) % 2) * 0.5) * 2.3, z = j * 2; if (x * x + z * z < 62) add(c, z, x, 1.13, 1.13, 'leaf', { s: 1, y: -f * 4.5, h: 0.25, fall: true }) } low = -13.5 }
    else if (id === 'quay') { add(c, 0, 0, 7.6, 7.6, 'disc', { s: 1, h: 1 }); haz(c, 'post', 0, 0, { r: 1 }); haz(c, 'bar', 0, 0, { y: 0.45, L: 7.4, r: 0.22, n: 2, w: 0.9 + k * 0.12, acc: 0.028 }); haz(c, 'bar', 0, 0, { y: 2, L: 7.4, r: 0.22, n: 1, w: -0.7, acc: -0.016, ph: 1 }) }
    else if (id === 'chim') for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) add(c, j * 2.4, i * 2.4, 1.18, 1.18, 'crate', { h: 1.2, dip: (i + 3) * 7 + j + 3 })
    else if (id === 'trung') { add(c, 0, 0, 10, 8, 'plank', { h: 1 }); add(c, 0, 0, 2.4, 2.4, 'disc', { s: 1, y: 0.7, sp: 0.8, h: 0.7 }); haz(c, 'bar', 0, 0, { y: 1.3, L: 4.4, r: 0.2, n: 1, w: 1.2 }) }
    else { add(c, 0, 0, 8, 7, 'plank', { h: 1 }); add(c, 0, -4.6, 1.7, 1.7, 'crate', { y: 1.1, h: 1.1 }); add(c, 0, 4.6, 1.7, 1.7, 'crate', { y: 1.1, h: 1.1 }); add(c, -4.6, 0, 1.4, 1.4, 'drum', { s: 1, y: 0.25, bn: 11 }); add(c, 4.6, 0, 1.4, 1.4, 'drum', { s: 1, y: 0.25, bn: 11 }); haz(c, 'pend', 0, 0, { y: 5.4, L: 4.6, r: 0.85, hx: 1, w: 1.4 }) }
    v = { id, pcs: c.p, hz: c.h, cps: [{ x: 0, y: 0, z: 0 }], end: 0, len: 0, mode, seed, low, gaps: [] }
  }
  if (memo.size > 12) memo.clear(); memo.set(key, v); return v
}
const hash = (a: number, b: number) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s) }
/** Sàn ở thời điểm t. Trả về dx, dy, dz so với chỗ gốc; warn: thùng sắp chìm. */
export function pose(p: Pc, t: number, seed: number, o = { x: 0, y: 0, z: 0, a: 0, warn: 0 }) {
  o.x = p.x; o.y = p.y; o.z = p.z; o.a = (p.sp ?? 0) * t; o.warn = 0
  if (p.mv) { const v = sin(p.mv[2] * t + p.mv[3]) * p.mv[1]; if (p.mv[0] === 0) o.x += v; else if (p.mv[0] === 1) o.y += v; else o.z += v }
  if (p.dip !== undefined && t > 2) { const T = 3.8, n = floor((t - 2) / T), u = (t - 2) % T; if (hash(seed + n, p.dip) < min(0.86, 0.3 + n * 0.045)) { if (u < 1.5) o.warn = 1; else o.y -= 5 * max(0, min(1, (u - 1.5) * 3, (T - u) * 3)) } }
  if (p.cyc !== undefined) { const q = cycle(t, seed); if (q.phase === 2 && kinds(seed, q.n)[p.cyc] !== q.call) o.y -= 6 * max(0, min(1, (q.u - 0.15) * 3, (2.2 - q.u) * 2.5)) }
  if (p.drop !== undefined && t > p.drop - 1.4) { if (t < p.drop) o.warn = 1; else o.y -= min(30, (t - p.drop) ** 2 * 9) }
  return o
}
/** Quả cầu nguy hiểm ở thời điểm t. */
export function orb(h: Hz, t: number, o = { x: 0, y: 0, z: 0 }) {
  o.x = h.x; o.y = h.y; o.z = h.z
  if (h.k === 'pend') { const a = (h.hx ?? 1) * sin(h.w * t + h.ph); o.x += sin(a) * h.L; o.y -= cos(a) * h.L }
  else if (h.k === 'punch') { const e = max(0, sin(h.w * t + h.ph)) ** 3; o.x -= Math.sign(h.x) * e * h.L; o.y += 0.8 }
  else if (h.k === 'stomp') { const s = sin(h.w * t + h.ph); o.y += 0.75 + h.L * (s > -0.35 ? min(1, (s + 0.35) * 1.4) : 0) }
  else if (h.k === 'roll') { const c = (t * h.w) / h.L + h.ph, n = floor(c), d = (c - n) * h.L; o.z += d; o.x += (hash(n, h.d! % 997) * 2 - 1) * h.hx! + sin(d * 0.4 + n) * 0.5; o.y += h.r - d * h.sl! }
  else if (h.k === 'post') o.y += 0.7
  return o
}
export const wind = (h: Hz, t: number) => max(0, sin(h.w * t + h.ph)) * h.r * -Math.sign(h.x)
export const barAng = (h: Hz, t: number) => h.w * t + h.ph + ((h.acc ?? 0) * t * t) / 2
