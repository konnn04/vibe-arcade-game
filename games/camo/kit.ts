import type { Pose } from '@arcade/kit3d'

/** Người trốn nhỏ hơn thợ săn một chút cho dễ nép. */
export const SC = 0.86
export const HIDET = 75, SHOWT = 12, CHASE = 30, SPEED = 5.1, RUN = 5.6, NUDGE = 1.1, UPMAX = 2.4
/** Súng nước. tank: số phát mỗi bình; back: trúng thì được trả lại. */
export const GUN = { rate: 2.6, far: 34, tank: 8, back: 3, fill: 0.32, well: 2.6 }
export const BUCKET = { cd: 15, far: 4.6, arc: 0.75 }
export const CHIRP = 25, TAUNT = 7, HP = 2, DASH = 2.6
export const CMODE = ['co', 'lay', 'nguoc'] as const
export type Mode = (typeof CMODE)[number]

/** Một dáng nấp. ball: các quả cầu bao quanh thân để tính trúng nước [x, y, z, bán kính] trong hệ của người, và điểm bị trôi màu ở tư thế dựng. */
export interface Stance { id: string; name: string; pose: Pose; /** Ngả cả người quanh trục x. */ rx: number; /** Lật ngang. */ rz: number; dy: number; dz: number; dx?: number; /** Leo lên được tường. */ wall?: boolean; /** Vừa giữ dáng vừa đi thì nhanh bằng mấy phần lúc chạy. */ go: number; ball: [number, number, number, number][] }
const HEAD: [number, number, number] = [0, 1.38, 0.12], BELLY: [number, number, number] = [0, 0.82, 0.1], LEGS: [number, number, number] = [0, 0.35, 0.05]
export const WASH = [HEAD, BELLY, LEGS]
export const STANCE: Stance[] = [
  { id: 'dung', go: 1, name: 'Đứng nghiêm', pose: { l: [0, 0.02, 0], r: [0, 0.02, 0] }, rx: 0, rz: 0, dy: 0, dz: 0, ball: [[0, 1.36, 0, 0.42], [0, 0.82, 0, 0.32], [0, 0.32, 0, 0.27]] },
  { id: 'dan', go: 0.55, name: 'Dán tường', pose: { h: [-0.12, 0, 0], l: [-0.1, 1.9, 0], r: [-0.1, 1.9, 0], ll: [0, 0.5, 0], rl: [0, 0.5, 0] }, rx: 0, rz: 0, dy: 0, dz: 0, wall: true, ball: [[0, 1.36, 0, 0.42], [0, 0.82, 0, 0.42], [0, 0.32, 0, 0.36]] },
  { id: 'xom', go: 0.6, name: 'Ngồi xổm', pose: { b: [0.35, 0, 0, -0.27], h: [-0.2, 0, 0], l: [-0.9, 0.15, -1.9], r: [-0.9, 0.15, -1.9], ll: [-1.75, 0.25, 2.1], rl: [-1.75, 0.25, 2.1] }, rx: 0, rz: 0, dy: 0, dz: 0, ball: [[0, 1.04, 0.2, 0.42], [0, 0.55, 0.05, 0.36], [0, 0.22, 0.1, 0.32]] },
  { id: 'cuon', go: 0.75, name: 'Cuộn tròn', pose: { b: [1.15, 0, 0, -0.3], h: [0.55, 0, 0], l: [-1.5, -0.1, -2], r: [-1.5, -0.1, -2], ll: [-2, 0.1, 2.2], rl: [-2, 0.1, 2.2] }, rx: 0, rz: 0, dy: 0, dz: -0.2, ball: [[0, 0.62, 0.42, 0.42], [0, 0.45, 0, 0.38], [0, 0.22, 0, 0.32]] },
  { id: 'nam', go: 0.4, name: 'Nằm ngửa', pose: { l: [0, 0.35, 0], r: [0, 0.35, 0], ll: [0, 0.12, 0], rl: [0, 0.12, 0] }, rx: -Math.PI / 2, rz: 0, dy: 0.24, dz: 0.85, ball: [[0, 0.3, -0.5, 0.42], [0, 0.24, 0.02, 0.32], [0, 0.2, 0.5, 0.27]] },
  { id: 'nghieng', go: 0.4, name: 'Nằm nghiêng', pose: { b: [0.4, 0, 0, 0], l: [-0.8, 0, -1.2], r: [-0.5, 0, -1.4], ll: [-0.9, 0, 1.3], rl: [-0.7, 0, 1.2] }, rx: 0, rz: Math.PI / 2, dy: 0.24, dz: 0, dx: 0.8, ball: [[-0.55, 0.26, 0.1, 0.42], [0, 0.26, 0, 0.34], [0.35, 0.22, 0.1, 0.3]] },
  { id: 'cay', go: 0.9, name: 'Giơ tay làm cây', pose: { h: [-0.1, 0, 0], l: [0, 2.75, 0], r: [0, 2.75, 0], ll: [0, 0, 0], rl: [0, 0, 0] }, rx: 0, rz: 0, dy: 0, dz: 0, ball: [[0, 1.4, 0, 0.46], [0, 0.82, 0, 0.32], [0, 0.32, 0, 0.25]] },
  { id: 'chuoi', go: 0.6, name: 'Trồng chuối', pose: { h: [-0.2, 0, 0], l: [0, 2.7, 0], r: [0, 2.7, 0], ll: [0, 0.25, 0.2], rl: [0, 0.25, 0.2] }, rx: Math.PI, rz: 0, dy: 1.86, dz: 0, ball: [[0, 0.46, 0, 0.42], [0, 1.02, 0, 0.32], [0, 1.52, 0, 0.27]] },
]

// ---- Nét sơn. Mỗi chấm 13 ký tự: x y z (2 ký tự một trục), bán kính, màu (4), độ bóng kèm lấm tấm, chừa một ký tự.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', B: Record<string, number> = Object.fromEntries([...A].map((c, i) => [c, i]))
export const DAB = 13, MAXDAB = 3200, PAGE = 80
/** Khoảng không gian ở tư thế dựng mà sơn phủ được. */
export const LO = [-0.9, -0.05, -1] as const, SPAN = 2.1
export interface Dab { x: number; y: number; z: number; r: number; /** 0xrrggbb. */ c: number; /** Độ bóng 0..1. */ g: number; dot: boolean }
const two = (v: number, lo: number) => { const n = Math.max(0, Math.min(4095, Math.round(((v - lo) / SPAN) * 4095))); return A[n >> 6] + A[n & 63] }
export const encode = (d: Dab) => two(d.x, LO[0]) + two(d.y, LO[1]) + two(d.z, LO[2]) + A[Math.max(1, Math.min(63, Math.round(d.r * 100)))] + A[(d.c >> 18) & 63] + A[(d.c >> 12) & 63] + A[(d.c >> 6) & 63] + A[d.c & 63] + A[Math.round(Math.max(0, Math.min(1, d.g)) * 15) + (d.dot ? 16 : 0)] + 'A'
export function decode(s: string, i: number, o: Dab): Dab { const v = (k: number) => B[s[i + k]] ?? 0, p = (k: number, lo: number) => lo + ((v(k) * 64 + v(k + 1)) / 4095) * SPAN; o.x = p(0, LO[0]); o.y = p(2, LO[1]); o.z = p(4, LO[2]); o.r = v(6) / 100; o.c = (v(7) << 18) | (v(8) << 12) | (v(9) << 6) | v(10); const g = v(11); o.g = (g & 15) / 15; o.dot = g >= 16; return o }
/** Dọn các chấm đã bị lớp sau phủ kín, để tô bao nhiêu cũng được mà danh sách không dài mãi. */
export function tidy(s: string, keep = 1800) {
  const n = s.length / DAB, l: Dab[] = [], out: boolean[] = Array(n).fill(true); let base = -1; for (let i = 0; i < n; i++) { l.push(decode(s, i * DAB, {} as Dab)); if (l[i].r >= FILL - 0.005) base = i } for (let i = 0; i < base; i++) out[i] = false
  for (let i = base + 1; i < n; i++) { const a = l[i]; for (let j = n - 1; j > i; j--) { const b = l[j]; if (!b.dot && b.r >= a.r * 0.9 && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < Math.max(b.r - a.r, b.r * 0.4)) { out[i] = false; break } } }
  let left = out.filter(Boolean).length; for (let i = base + 1; i < n && left > keep; i++) if (out[i]) { out[i] = false; left-- } let o = ''; for (let i = 0; i < n; i++) if (out[i]) o += s.slice(i * DAB, (i + 1) * DAB); return o
}
export const okPaint = (s: unknown): s is string => typeof s === 'string' && s.length % DAB === 0 && /^[\w-]*$/.test(s)
/** r = 0,63 là đổ màu cả người. */
export const FILL = 0.63
export const fill = (c: number, g = 0) => encode({ x: 0, y: 0.8, z: 0, r: FILL, c, g, dot: false })
export const WHITE = 0xf1ede4
