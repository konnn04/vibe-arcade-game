import type { LadderTable } from '@arcade/sdk'
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Mới biết đánh dấu nhân' }, { foes: 1, skill: 0, note: 'Mải công quên thủ' }, { foes: 1, skill: 0, need: 2, note: 'Hai ván thắng' }, { foes: 1, skill: 1, note: 'Chặn hai đầu không tính', o: { cap: '1' } }, { foes: 1, skill: 1, need: 2, note: 'Đánh nhanh, mười giây một nước', o: { clock: '10' } },
  { foes: 1, skill: 1, note: 'Giấy to, đường dài', o: { size: '19' } }, { foes: 1, skill: 2, note: 'Hay giăng bẫy bốn ba' }, { foes: 1, skill: 2, need: 2, note: 'Chặn hai đầu, hai ván thắng', o: { cap: '1' } }, { foes: 1, skill: 2, note: 'Tính trước cả chuỗi bốn' }, { foes: 1, skill: 2, need: 2, note: 'Vua Bàn của cả trường' },
]
/** Nét của từng phe: nhân, tròn, tam giác, sao, vuông, tim, thoi, cộng. */
const ring = (n: number, r: (i: number) => number, a0 = -Math.PI / 2) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((i % n) / n) * Math.PI * 2; return [Math.cos(a) * r(i % n), Math.sin(a) * r(i % n)] as [number, number] })
export const SHAPES: [number, number][][][] = [
  [[[-0.3, -0.3], [0.3, 0.3]], [[0.3, -0.3], [-0.3, 0.3]]], [ring(20, () => 0.32)], [ring(3, () => 0.38).map(([x, y]) => [x, y + 0.06])], [ring(10, (i) => (i % 2 ? 0.17 : 0.4))], [ring(4, () => 0.4, Math.PI / 4)],
  [Array.from({ length: 19 }, (_, i) => { const t = (i / 18) * Math.PI * 2; return [(16 * Math.sin(t) ** 3) / 46, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 46] })], [ring(4, (i) => (i % 2 ? 0.27 : 0.4))], [[[0, -0.34], [0, 0.34]], [[-0.34, 0], [0.34, 0]]],
]
export const path = (k: number, x = 0, y = 0) => SHAPES[k % 8].map((l) => 'M' + l.map(([a, b]) => `${(a + x).toFixed(2)} ${(b + y).toFixed(2)}`).join('L')).join('')
export const DUEL = ['#dc3428', '#2458c8']
/** Màu người chơi sáng quá thì tô đậm lại cho rõ trên giấy. */
export const ink = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), l = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255, k = l > 0.45 ? 0.45 / l : 1; return '#' + v.map((q) => Math.round(q * k).toString(16).padStart(2, '0')).join('') }
