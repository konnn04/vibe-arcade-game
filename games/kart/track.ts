import { clamp, msg, type Text } from '@arcade/sdk'
import { stageOf } from './tour'

export interface Pt { x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number; curve: number }
export interface Theme {
  sky: [string, string, string]; fog: string; fogFar: number; sun: string; sunI: number; hemi: [string, string, number]
  ground: string; ground2: string; road: string; curb: [string, string]; wall: [string, string]; night: boolean; props: 'palm' | 'city' | 'desert' | 'snow' | 'lava'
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
  snow: {
    p: [[0, -105, 0], [60, -112, 1], [118, -100, 4], [146, -54, 8], [112, -18, 11], [66, -34, 12], [22, -50, 11], [-8, -18, 10], [26, 16, 9], [82, 22, 10], [130, 50, 9], [118, 106, 6], [62, 122, 4], [14, 86, 5], [-30, 60, 7], [-74, 92, 9], [-126, 84, 8], [-144, 34, 5], [-104, 2, 3], [-66, -28, 3], [-100, -66, 1], [-62, -104, 0]],
    boxes: [0.1, 0.32, 0.55, 0.78], pads: [[0.18, 0], [0.42, -3], [0.64, 3], [0.88, 0]],
    theme: { sky: ['#3a74c0', '#a8cdee', '#ffe4d0'], fog: '#cfe0f0', fogFar: 380, sun: '#ffe6c4', sunI: 2.7, hemi: ['#d8e8ff', '#8fa4c8', 1.4], ground: '#eef4fb', ground2: '#c4d8ee', road: '#5c6a84', curb: ['#3a7ae0', '#ffffff'], wall: ['#7ac4f0', '#ffffff'], night: false, props: 'snow' },
  },
  lava: {
    p: [[0, -100, 2], [56, -94, 3], [98, -118, 5], [144, -98, 6], [152, -44, 4], [112, -14, 2], [134, 34, 3], [110, 84, 6], [58, 76, 9], [44, 28, 10], [6, 6, 10], [-28, 38, 9], [-20, 94, 7], [-66, 122, 5], [-120, 108, 3], [-138, 58, 2], [-104, 20, 3], [-72, -20, 4], [-120, -44, 3], [-132, -94, 2], [-66, -108, 2]],
    boxes: [0.11, 0.34, 0.56, 0.8], pads: [[0.2, -3], [0.44, 0], [0.68, 3], [0.9, 0]],
    theme: { sky: ['#1a0c18', '#4e1a22', '#d8521e'], fog: '#46222c', fogFar: 400, sun: '#ffb48a', sunI: 2.6, hemi: ['#d8b8c8', '#a84a28', 1.9], ground: '#54485a', ground2: '#352c3c', road: '#3e3844', curb: ['#ff8a1a', '#2a222a'], wall: ['#ff5a1a', '#3a3038'], night: true, props: 'lava' },
  },
}
/** Vòng khép kín theo góc quay nên không bao giờ tự cắt: bán kính và độ cao tại từng góc chia đều. */
const loop = (r: number[], y: number[]) => r.map((v, i): [number, number, number] => { const a = -Math.PI / 2 + (i / r.length) * Math.PI * 2; return [Math.cos(a) * v, Math.sin(a) * v * 0.92, y[i % y.length]] })
defs.dusk = {
  p: loop([112, 128, 140, 118, 78, 92, 140, 150, 120, 82, 70, 96, 138, 146, 112, 72, 84, 126, 148, 124], [0, 0, 2, 4, 6, 4, 2, 1, 3, 6, 8, 6, 3, 1, 1, 3, 5, 3, 1, 0]),
  boxes: [0.1, 0.3, 0.5, 0.7, 0.88], pads: [[0.18, 3], [0.4, 0], [0.62, -3], [0.8, 0]],
  theme: { sky: ['#5a3a8c', '#f0785a', '#ffd08a'], fog: '#f2a07a', fogFar: 400, sun: '#ffb070', sunI: 3, hemi: ['#ffc8b0', '#7a5a7a', 1.7], ground: '#4a9a5a', ground2: '#f0b878', road: '#5a4a5e', curb: ['#ff5a7a', '#fff4dc'], wall: ['#7a4a9a', '#ffcf7a'], night: false, props: 'palm' },
}
defs.dawn = {
  p: loop([104, 140, 156, 120, 88, 128, 158, 130, 84, 78, 120, 152, 150, 108, 76, 104, 146, 132], [0, 0, 1, 3, 5, 3, 0, 0, 2, 4, 2, 0, 0, 2, 5, 3, 1, 0]),
  boxes: [0.12, 0.34, 0.56, 0.78], pads: [[0.22, 0], [0.45, 3], [0.67, -3], [0.9, 0]],
  theme: { sky: ['#6aa8e0', '#ffc8c8', '#ffeec8'], fog: '#e8c8d0', fogFar: 360, sun: '#ffe0b8', sunI: 2.8, hemi: ['#ffe8f0', '#8a7a9a', 1.9], ground: '#8a94a8', ground2: '#a8a0b0', road: '#4a4a5a', curb: ['#ffb61e', '#fff4dc'], wall: ['#e86a8a', '#fff4dc'], night: false, props: 'city' },
}
defs.moon = {
  p: loop([116, 96, 82, 120, 154, 142, 100, 74, 94, 140, 156, 124, 84, 88, 130, 152, 134, 90, 86, 128], [0, 2, 5, 8, 6, 3, 1, 3, 7, 10, 7, 4, 2, 4, 7, 5, 3, 2, 1, 0]),
  boxes: [0.08, 0.28, 0.48, 0.68, 0.86], pads: [[0.16, 0], [0.38, -3], [0.58, 3], [0.78, 0]],
  theme: { sky: ['#0a1030', '#24306a', '#6a7ac0'], fog: '#2a3a70', fogFar: 380, sun: '#b8ccff', sunI: 2.9, hemi: ['#a8b8ff', '#6a5a8a', 2.6], ground: '#6a6a9a', ground2: '#4a4a7c', road: '#34345a', curb: ['#ffd23f', '#24243c'], wall: ['#ffb03a', '#5a5a90'], night: true, props: 'desert' },
}
defs.aurora = {
  p: loop([110, 136, 104, 78, 112, 152, 148, 104, 70, 82, 132, 156, 126, 84, 104, 148, 140, 92, 74, 106, 146, 134], [0, 1, 3, 6, 8, 6, 4, 6, 9, 12, 9, 6, 4, 3, 5, 4, 3, 5, 6, 4, 2, 0]),
  boxes: [0.11, 0.31, 0.53, 0.73, 0.91], pads: [[0.2, 3], [0.43, 0], [0.63, -3], [0.82, 0]],
  theme: { sky: ['#081428', '#124a5a', '#38c09a'], fog: '#1c4a5c', fogFar: 360, sun: '#a8ffe0', sunI: 2.3, hemi: ['#a0f0e0', '#5a6a9a', 2.5], ground: '#a8c4dc', ground2: '#7a9cc0', road: '#2c3c54', curb: ['#5affc0', '#20304a'], wall: ['#3ae0b0', '#b48aff'], night: true, props: 'snow' },
}
export const TRACK_NAME: Record<string, string> = { dusk: 'Bãi Hoàng Hôn', dawn: 'Phố Sớm Mai', moon: 'Sa Mạc Trăng', aurora: 'Đêm Cực Quang', bay: 'Vịnh Dừa', city: 'Phố Đêm', canyon: 'Hẻm Núi Đỏ', snow: 'Đỉnh Tuyết', lava: 'Lòng Núi Lửa' }
export const CUPS: Record<string, string[]> = { sun: ['bay', 'canyon', 'snow'], night: ['city', 'snow', 'lava'], new: ['dusk', 'dawn', 'moon', 'aurora'], all: ['bay', 'city', 'canyon', 'snow', 'lava'] }
export const TRACKS = ['bay', 'city', 'canyon', 'snow', 'lava', 'dusk', 'dawn', 'moon', 'aurora']
/** Dấu ~ ở cuối là đường lật gương. */
export const baseOf = (id: string) => id.replace('~', '')
export const trackTitle = (id: string): Text => (id.endsWith('~') ? msg('{0} (lật gương)', msg(TRACK_NAME[baseOf(id)])) : msg(TRACK_NAME[id] ?? TRACK_NAME.bay))
/** Đường của trận này: chọn thẳng, hoặc theo chặng của giải. */
export const trackOf = (o: Record<string, string>) => (o.mode === 'tour' ? stageOf(o).track : (o.mode === 'cup' ? (CUPS[o.cup] ?? CUPS.sun)[Number(o.leg) || 0] : o.track) ?? 'bay') + (o.mode !== 'tour' && o.mirror === 'on' ? '~' : '')

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

export function buildTrack(id: string): Track {
  const d = defs[baseOf(id)] ?? defs.bay, flip = id.endsWith('~') ? -1 : 1
  const P = d.p.map(([x, z, y]) => [x * flip, z, y] as [number, number, number])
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
