import { clamp } from '@arcade/sdk'

export interface Pt { x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number; curve: number }
export interface Theme {
  sky: [string, string, string]; fog: string; fogFar: number; sun: string; sunI: number; hemi: [string, string, number]
  ground: string; ground2: string; road: string; curb: [string, string]; wall: [string, string]; night: boolean; props: 'palm' | 'city' | 'desert'
}
export interface Track { id: string; pts: Pt[]; len: number; half: number; wall: number; boxes: number[]; pads: { i: number; lat: number }[]; theme: Theme }

export const HALF = 7.5
export const WALL = 12.5
const SPACING = 2

interface Def { p: [number, number, number][]; boxes: number[]; pads: [number, number][]; theme: Theme }
const defs: Record<string, Def> = {
  bay: {
    p: [[0, -100, 0], [70, -108, 0], [128, -84, 2], [142, -30, 5], [104, 6, 6], [56, 0, 4], [30, 30, 2], [58, 72, 1], [40, 118, 1], [-20, 124, 3], [-62, 92, 6], [-60, 44, 7], [-104, 14, 4], [-134, -36, 1], [-112, -88, 0], [-56, -104, 0]],
    boxes: [0.12, 0.36, 0.58, 0.82], pads: [[0.2, 3], [0.5, -3], [0.72, 0]],
    theme: { sky: ['#2f9fe8', '#8fdcf5', '#e9f7e6'], fog: '#c6ecf0', fogFar: 420, sun: '#fff0cc', sunI: 3, hemi: ['#cdefff', '#6da35a', 1.5], ground: '#58b84e', ground2: '#f0d690', road: '#565064', curb: ['#ff4b3e', '#fff4dc'], wall: ['#ffb61e', '#fff4dc'], night: false, props: 'palm' },
  },
  city: {
    p: [[0, -90, 0], [80, -92, 0], [118, -70, 0], [112, -26, 0], [66, -22, 0], [48, 14, 3], [92, 40, 6], [96, 92, 6], [44, 112, 3], [0, 86, 0], [-22, 40, 0], [-66, 40, 0], [-86, 86, 0], [-134, 78, 0], [-142, 20, 2], [-108, -14, 4], [-118, -62, 2], [-74, -90, 0]],
    boxes: [0.1, 0.33, 0.57, 0.8], pads: [[0.17, 0], [0.45, 3], [0.7, -3]],
    theme: { sky: ['#0b0a24', '#2a1c5c', '#7a2f74'], fog: '#2c1c50', fogFar: 330, sun: '#8fa4ff', sunI: 2.6, hemi: ['#a59cff', '#6a4a86', 3.2], ground: '#2c2844', ground2: '#241f3a', road: '#3a3654', curb: ['#19c8d6', '#f4f0e6'], wall: ['#ff3f9a', '#19c8d6'], night: true, props: 'city' },
  },
  canyon: {
    p: [[0, -110, 0], [62, -112, 2], [112, -132, 6], [156, -100, 9], [142, -46, 7], [98, -28, 3], [100, 20, 1], [144, 52, 4], [132, 106, 8], [74, 116, 8], [40, 76, 5], [34, 24, 2], [-8, -8, 0], [-52, 16, 2], [-50, 72, 6], [-92, 104, 9], [-142, 80, 7], [-146, 22, 3], [-108, -22, 1], [-126, -76, 0], [-80, -112, 0]],
    boxes: [0.09, 0.3, 0.52, 0.74, 0.9], pads: [[0.22, 0], [0.46, 3], [0.66, 0], [0.84, -3]],
    theme: { sky: ['#f08a4a', '#ffc27a', '#ffe6b8'], fog: '#ffd29a', fogFar: 440, sun: '#ffd9a0', sunI: 3.2, hemi: ['#ffe3bd', '#b8603a', 1.4], ground: '#d9814a', ground2: '#b95734', road: '#6b4a48', curb: ['#fff4dc', '#b93a2a'], wall: ['#8a4a34', '#fff4dc'], night: false, props: 'desert' },
  },
}

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

export function buildTrack(id: string): Track {
  const d = defs[id] ?? defs.bay
  const P = d.p
  const n = P.length
  const raw: [number, number, number][] = []
  for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
    const [a, b, c, e] = [P[(i - 1 + n) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]
    raw.push([0, 1, 2].map((j) => cr(a[j], b[j], c[j], e[j], k / 40)) as [number, number, number])
  }
  // Chia lại theo chiều dài để vị trí i tỉ lệ thẳng với quãng đường.
  const cum = [0]
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const total = cum[raw.length]
  const N = Math.round(total / SPACING)
  const pts: Pt[] = []
  let j = 0
  for (let i = 0; i < N; i++) {
    const s = (i / N) * total
    while (cum[j + 1] < s) j++
    const t = (s - cum[j]) / (cum[j + 1] - cum[j])
    const a = raw[j], b = raw[(j + 1) % raw.length]
    pts.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, tx: 0, tz: 0, nx: 0, nz: 0, curve: 0 })
  }
  pts.forEach((p, i) => {
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N]
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    p.tx = (b.x - a.x) / l
    p.tz = (b.z - a.z) / l
    p.nx = -p.tz // bên phải khi nhìn theo chiều chạy
    p.nz = p.tx
  })
  pts.forEach((p, i) => { const b = pts[(i + 4) % N]; p.curve = p.tx * b.tz - p.tz * b.tx })
  return { id, pts, len: total, half: HALF, wall: WALL, theme: d.theme, boxes: d.boxes.map((f) => Math.round(f * N)), pads: d.pads.map(([f, lat]) => ({ i: Math.round(f * N), lat })) }
}

/** Tìm điểm đường gần nhất quanh vị trí cũ, đủ rẻ để gọi mỗi bước. */
export function locate(t: Track, x: number, z: number, hint: number, win = 10): { i: number; lat: number; y: number } {
  const N = t.pts.length
  let best = Infinity
  let bi = hint
  for (let k = -win; k <= win; k++) {
    const i = (hint + k + N) % N
    const p = t.pts[i]
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < best) { best = d; bi = i }
  }
  const p = t.pts[bi]
  const along = (x - p.x) * p.tx + (z - p.z) * p.tz
  const q = t.pts[(bi + (along >= 0 ? 1 : -1) + N) % N]
  return { i: bi, lat: (x - p.x) * p.nx + (z - p.z) * p.nz, y: p.y + (q.y - p.y) * clamp(Math.abs(along) / SPACING, 0, 1) }
}
