/** Loạt đạn bay theo công thức: máy chính và mọi màn hình tính ra cùng một chỗ, nên chỉ cần gửi lúc bắn và viên nào đã mất. */
export interface Bul { /** Hình vẽ. */ s: number; c: string; /** Bán kính trúng. */ r: number; /** Cỡ vẽ. */ z: number; /** Kiểu bay: 0 thẳng, 1 lượn cong, 2 lượn sóng, 3 dừng rồi lao, 4 xoáy quanh tâm. */ m: 0 | 1 | 2 | 3 | 4; /** Kéo dài theo hướng bay. */ l: number }
const b = (s: number, c: string, r: number, z: number, m: Bul['m'] = 0, l = 1): Bul => ({ s, c, r, z, m, l })
/** Hình: 0 tròn, 1 kim, 2 thoi, 3 sao, 4 lưỡi liềm, 5 giọt lửa, 6 lá, 7 nốt nhạc, 8 vòng sóng. */
export const BUL = {
  // Phe mình: nhỏ, mảnh, màu dịu
  pea: b(0, '#ffe08a', 0.16, 0.42, 0, 1.5), needle: b(1, '#dff2ff', 0.13, 0.4, 0, 2.4), stone: b(0, '#d8c8b0', 0.24, 0.62), corn: b(3, '#fff0b8', 0.2, 0.5), hop: b(6, '#9be84a', 0.2, 0.6, 0, 1.3), stick: b(1, '#e8b070', 0.16, 0.55, 0, 2.8), arrow: b(1, '#fff2c0', 0.2, 0.7, 0, 3), water: b(0, '#7ad8ff', 0.24, 0.55, 0, 1.5),
  flame: b(5, '#ff8a2a', 0.42, 1.05), ice: b(2, '#a8f0ff', 0.22, 0.66, 0, 1.4), leaf: b(6, '#5fe08a', 0.22, 0.72, 0, 1.5), marble: b(0, '#7ab0ff', 0.24, 0.6), rainbow: b(3, '#ff8ae0', 0.24, 0.72), shard: b(2, '#ffd86a', 0.18, 0.5, 0, 1.4), note: b(7, '#ffd23a', 0.3, 0.85, 2), arc: b(8, '#ffe9a8', 0.95, 2.3), ink: b(0, '#8a7ae8', 0.26, 0.7, 2, 1.7), chalk: b(1, '#ffffff', 0.2, 0.55, 3, 1.8), moon: b(4, '#bfe0ff', 0.62, 1.7), bolt: b(1, '#ffc83a', 0.22, 0.8, 0, 3), spike: b(2, '#c8d84a', 0.2, 0.55, 0, 1.8), spark: b(3, '#fff27a', 0.2, 0.5), rice: b(0, '#ffffff', 0.18, 0.4), paw: b(4, '#ffb060', 0.7, 1.9),
  // Quái: lõi trắng, viền đậm, nóng màu, luôn to và rõ hơn đạn phe mình
  orb: b(10, '#ff3d6e', 0.24, 0.78), big: b(10, '#ff2a4a', 0.44, 1.4), dart: b(11, '#ff5a2a', 0.2, 0.72, 0, 2), curl: b(10, '#c03aff', 0.25, 0.8, 1), wob: b(10, '#e8308a', 0.25, 0.8, 2), swirl: b(10, '#d048ff', 0.25, 0.8, 4), ember: b(15, '#ff6a1a', 0.26, 0.9), dia: b(12, '#ff3a9a', 0.22, 0.82, 0, 1.3), pearl: b(10, '#ff70b8', 0.34, 1.1), stop: b(12, '#ff4a4a', 0.24, 0.85, 3, 1.3), star: b(13, '#ff4a7a', 0.28, 1), leafF: b(16, '#ff3a8a', 0.24, 0.9, 1, 1.5),
} satisfies Record<string, Bul>
export type BulName = keyof typeof BUL
export const BUL_IDS = Object.keys(BUL) as BulName[], BULS: Bul[] = Object.values(BUL)
export const bi = (n: BulName) => BUL_IDS.indexOf(n)

/** Một loạt tối đa 30 viên. mask: bit bật là viên đó đã mất. */
export interface Vol { id: number; b: number; x: number; y: number; t: number; n: number; a: number; arc: number; sp: number; acc: number; w: number; gap: number; life: number; own: number; jit: number; mask: number }
/** Số cột trong ảnh chụp. */
export const VN = 16
export const hash = (a: number, c: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(c + 11, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f); return ((h ^ (h >>> 15)) >>> 0) / 4294967296 }
const { sin, cos, min } = Math
/** Dừng ở T1, lao đi ở T2. */
const T1 = 0.4, T2 = 0.85
export interface Pt { x: number; y: number; a: number; /** Đã bay bao lâu. */ q: number }
/** Chỗ của viên thứ i lúc t. false: chưa bắn ra hoặc đã hết tầm. */
export function spot(v: Vol, i: number, t: number, o: Pt): boolean {
  const q = t - v.t - v.gap * i
  if (q < 0 || q > v.life) return false
  const a = v.a + (v.n > 1 ? v.arc * (i / (v.n - 1) - 0.5) : 0) + (v.jit ? (hash(v.id, i) - 0.5) * 2 * v.jit : 0), sp = v.jit && v.n > 1 ? v.sp * (0.82 + hash(v.id, i + 40) * 0.36) : v.sp, m = BULS[v.b].m
  o.q = q
  // arc từ 100 trở lên: một hàng ngang bay song song, phần lẻ là khoảng cách giữa hai viên
  if (v.arc >= 100) { const e = (i - (v.n - 1) / 2) * (v.arc - 100), d = v.sp * q; o.a = v.a; o.x = v.x + cos(v.a) * d - sin(v.a) * e; o.y = v.y + sin(v.a) * d + cos(v.a) * e; return true }
  if (m === 1 && v.w) { const h = a + v.w * q, R = sp / v.w; o.x = v.x + R * (sin(h) - sin(a)); o.y = v.y - R * (cos(h) - cos(a)); o.a = h; return true }
  if (m === 3) {
    const d = sp * min(q, T1), go = q - T2 - i * 0.05
    o.x = v.x + cos(a) * d; o.y = v.y + sin(a) * d
    // Bay lơ lửng rồi chụm về đích: hướng w, cách acc
    const h = v.acc ? Math.atan2(v.y + sin(v.w) * v.acc - o.y, v.x + cos(v.w) * v.acc - o.x) : v.w; o.a = q < T1 ? a : h
    if (go > 0) { const e = sp * 1.5 * go; o.x += cos(h) * e; o.y += sin(h) * e }
    return true
  }
  const e = v.acc < 0 ? min(q, -sp / v.acc) : q, d = sp * e + 0.5 * v.acc * e * e
  if (m === 4) { const h = a + v.w * q; o.x = v.x + cos(h) * d; o.y = v.y + sin(h) * d; o.a = h + v.w * 0.4; return true }
  o.x = v.x + cos(a) * d; o.y = v.y + sin(a) * d; o.a = a
  if (m === 2) { const s = sin(q * 7 + (i & 1) * Math.PI) * v.w; o.x -= sin(a) * s; o.y += cos(a) * s }
  return true
}
/** Lúc viên cuối cùng hết tầm. */
export const endOf = (v: Vol) => v.t + v.life + v.gap * (v.n - 1)
const r2 = (n: number) => Math.round(n * 100) / 100, r3 = (n: number) => Math.round(n * 1000) / 1000
export const pack = (v: Vol, o: number[]) => { o.push(v.id, v.b, r2(v.x), r2(v.y), r3(v.t), v.n, r3(v.a), r3(v.arc), r2(v.sp), r2(v.acc), r3(v.w), r3(v.gap), r2(v.life), v.own, r3(v.jit), v.mask) }
export const unpack = (a: number[], i: number, o: Vol): Vol => { o.id = a[i]; o.b = a[i + 1]; o.x = a[i + 2]; o.y = a[i + 3]; o.t = a[i + 4]; o.n = a[i + 5]; o.a = a[i + 6]; o.arc = a[i + 7]; o.sp = a[i + 8]; o.acc = a[i + 9]; o.w = a[i + 10]; o.gap = a[i + 11]; o.life = a[i + 12]; o.own = a[i + 13]; o.jit = a[i + 14]; o.mask = a[i + 15]; return o }
