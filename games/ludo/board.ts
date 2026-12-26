/** Bàn N cánh. Mỗi cánh 15 ô đường chạy: 7 ô đi ra, ô đỉnh, 7 ô đi vào; giữa cánh là 6 bậc chuồng. */
export const arms = (seats: number) => (seats <= 4 ? 4 : seats <= 6 ? 6 : 8)
export const track = (n: number) => n * 15, HOME = 6
const { sin, cos, PI } = Math
export const inner = (n: number) => (0.62 + cos(PI / n)) / sin(PI / n)
export const angle = (n: number, k: number) => (-k * 2 * PI) / n
const place = (n: number, k: number, r: number, l: number) => { const a = angle(n, k), d = inner(n) + r; return { x: sin(a) * d + cos(a) * l, z: cos(a) * d - sin(a) * l } }
export function cell(n: number, i: number) { i = ((i % track(n)) + track(n)) % track(n); const k = Math.floor(i / 15), j = i % 15; return place(n, k, j < 7 ? j : j === 7 ? 6 : 14 - j, j < 7 ? 1 : j === 7 ? 0 : -1) }
export const lane = (n: number, k: number, step: number) => place(n, k, 6 - step, 0)
export const yard = (n: number, k: number, h: number) => { const a = angle(n, k) - PI / n, d = inner(n) + (n === 4 ? 4.6 : n === 6 ? 5.2 : 5.9), w = n === 8 ? 0.62 : 0.85, x = (h % 2 ? 1 : -1) * w, y = (h > 1 ? 1 : -1) * w; return { x: sin(a) * (d + y) + cos(a) * x, z: cos(a) * (d + y) - sin(a) * x } }
/** Ô ra quân, ngay sau ô đỉnh của cánh mình. Đi hết vòng thì về lại ô đỉnh. */
export const start = (k: number) => k * 15 + 8
export const abs = (n: number, k: number, p: number) => (start(k) + p) % track(n)
/** p: -1 trong sân, 0..L-1 trên đường, L..L+5 trong chuồng (bậc 1..6). */
export const spot = (n: number, k: number, h: number, p: number) => (p < 0 ? yard(n, k, h) : p < track(n) ? cell(n, start(k) + p) : lane(n, k, p - track(n) + 1))
/** Ô sao cho thẻ phép: hai ô mỗi cánh. */
export const isStar = (i: number) => i % 15 === 3 || i % 15 === 11
