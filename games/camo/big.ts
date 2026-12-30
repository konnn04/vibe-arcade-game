import { EXTRA, KINDS, kindAt, type Kind } from '../hide/kit'
import { MAPS, type Obj } from '../hide/maps'
import { baseOf, deal } from '../hide/world'

/** Đồ to cỡ người, chỉ có trong Tắc Kè. base: mẫu 3D phóng to lên bấy nhiêu lần. */
export interface Big extends Kind { base?: [string, number] }
const b = (id: string, w: number, d: number, h: number, col = ['#ffffff'], base?: [string, number]): Big => ({ id: 'to_' + id, name: '', w, d, h, col, r: (w + d) * 0.23, hp: 1, spd: 1, base })
const up = (id: string, k: number, col?: string[]) => { const q = KINDS.find((e) => e.id === id)!; return b(id, q.w * k, q.d * k, q.h * k, col ?? q.col, [id, k]) }
export const BIG: Big[] = [
  up('dua', 3), up('bao', 2.3), up('bongbi', 2.7), up('chum', 1.9), up('bapcai', 2.5), up('duaxiem', 2.6), up('gom', 3.1),
  b('cat', 1.7, 0.8, 1.18, ['#c8a86a', '#8a9a5a']), b('phuy', 0.72, 0.72, 1.12, ['#d8452f', '#2f7fb8', '#e0a02a', '#4a8a4a']), b('kien', 1.05, 0.95, 1.55, ['#b8854a', '#8f6238']), b('gau', 1.05, 0.95, 1.4, ['#b87a4a', '#f0b8c8', '#e8dcc8']), b('bunhin', 1.5, 0.5, 1.7, ['#3f6fb8', '#c8402a']), b('vai', 0.62, 0.62, 1.5, ['#c2407a', '#3f6fb8', '#d89a2a', '#3f8a5a']),
  // Tượng đúng dáng người chơi, đứng lẫn vào là khó phân biệt nhất
  ...[0, 1, 2, 3].map((i) => b('tuong' + i, 0.62, 0.55, 1.6, ['#a8a49a', '#b8905a', '#6f9a86', '#f1ede4'])),
]
if (!EXTRA.length) EXTRA.push(...BIG)
export const COUNT = 30
const N0 = KINDS.length, rnd = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const memo = new Map<string, Obj[]>()
/** Đồ bày của một hiệp: đồ nhỏ như Trốn Tìm cộng thêm đồ to. Máy chính và điện thoại tính ra y như nhau. */
export function stock(map: number, seed: number): Obj[] {
  const key = map + '_' + seed, had = memo.get(key); if (had) return had
  const l = deal(map, seed), w = baseOf(map), M = MAPS[map], r = rnd(seed ^ 0x51ed), out: Obj[] = [], [bx, bz] = M.base; let id = l.reduce((a, o) => Math.max(a, o.id), 0) + 1
  for (let t = 0; t < 1400 && out.length < COUNT; t++) {
    const j = (out.length * 5 + Math.floor(r() * 3)) % BIG.length, K = BIG[j]; let x = (r() * 2 - 1) * (M.W - 0.9), z = (r() * 2 - 1) * (M.H - 0.9); const c = Math.floor(r() * K.col.length), spin = r() * 6.283
    let y = w.floor(x, 0.62, z, 0.2, true); if (y < -0.2 || (M.water && y < M.water.y && x > M.water.x0 && x < M.water.x1 && z > M.water.z0 && z < M.water.z1) || Math.hypot(x - bx, z - bz) < 4) continue
    // Kê sát tường gần nhất, phía trước phải còn lối đi
    let bd = 2.4, a = -1; for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2, q = w.ray(x, y + 0.7, z, Math.sin(u), 0, Math.cos(u), bd); if (q.n >= 0) { bd = q.t; a = u } } if (a < 0) { if (r() > 0.3) continue } else { const m = bd - K.d / 2 - 0.06; x += Math.sin(a) * m; z += Math.cos(a) * m }
    y = w.floor(x, 0.62, z, 0.2, true); const half = Math.max(K.w, K.d) / 2; if (y < -0.2 || w.hit(x, y + 0.05, z, K.h, K.d / 2, true) || Math.abs(x) > M.W - 0.4 || Math.abs(z) > M.H - 0.4) continue
    const dirs = a < 0 ? [0, 1.571, 3.142, 4.712] : [a + Math.PI]; if (dirs.some((u) => w.ray(x, y + 0.5, z, Math.sin(u), 0, Math.cos(u), K.d / 2 + 1.5).n >= 0)) continue
    if (a >= 0 && [-1, 1].some((s) => w.hit(x + Math.cos(a) * s * (K.w / 2 - 0.1), y + 0.05, z - Math.sin(a) * s * (K.w / 2 - 0.1), K.h, 0.1, true))) continue
    if (l.some((o) => Math.hypot(o.x - x, o.z - z) < half + kindAt(o.k).r + 0.1 && Math.abs(o.y - y) < 1.3) || out.some((o) => Math.hypot(o.x - x, o.z - z) < half + kindAt(o.k).w / 2 + 0.75)) continue
    out.push({ id: id++, k: N0 + j, c, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100, r: a < 0 ? spin : a + Math.PI + (r() - 0.5) * 0.24 })
  }
  const all = [...l, ...out]; memo.clear(); memo.set(key, all); return all
}
