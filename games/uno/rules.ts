import type { LadderTable } from '@arcade/sdk'
/** Mã lá: màu * 13 + giá trị (0 đến 9, 10 cấm lượt, 11 đổi chiều, 12 cộng hai); 52 đổi màu, 53 cộng bốn. */
export const SKIP = 10, REV = 11, TWO = 12, WILD = 52, FOUR = 53
export const colorOf = (c: number) => (c >= 52 ? -1 : Math.floor(c / 13))
export const valOf = (c: number) => (c >= 52 ? c : c % 13)
export const COLORS = ['#e8352a', '#f2b20f', '#2aa84a', '#2f6fe0']
export const COLOR_NAME = ['đỏ', 'vàng', 'xanh lá', 'xanh dương']
export const points = (c: number) => (c >= 52 ? 50 : valOf(c) > 9 ? 20 : valOf(c))
export const fullDeck = () => { const d: number[] = []; for (let k = 0; k < 4; k++) for (let v = 0; v < 13; v++) { d.push(k * 13 + v); if (v) d.push(k * 13 + v) } for (let i = 0; i < 4; i++) d.push(WILD, FOUR); return d }
/** top: lá trên cùng, color: màu đang đánh, pend: số lá phạt đang dồn. */
export function canPlay(c: number, top: number, color: number, pend: number) {
  if (pend) return c === FOUR || (valOf(top) === TWO && valOf(c) === TWO)
  return c >= 52 || colorOf(c) === color || (top < 52 && valOf(c) === valOf(top))
}
/** Luật thêm: số 7 đổi bài, số 0 xoay bài, rút tới khi có lá đánh được, số lá chia đầu ván. */
export const SEVEN = 7, ZERO = 0
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Luật thường, tay đôi' },
  { foes: 2, skill: 0, need: 2, note: 'Luật thường' },
  { foes: 2, skill: 1, need: 2, note: 'Rút tới khi có lá đánh được', o: { house: 'hunt' } },
  { foes: 3, skill: 1, need: 2, note: 'Mười lá đầu ván', o: { cards: '10' } },
  { foes: 1, skill: 2, need: 2, note: 'Tay đôi, đối thủ giỏi' },
  { foes: 3, skill: 1, need: 2, note: 'Số 7 đổi bài, số 0 xoay bài', o: { house: 'seven' } },
  { foes: 4, skill: 1, need: 2, note: 'Năm lá, đánh thật nhanh', o: { cards: '5', time: '15' } },
  { foes: 3, skill: 2, need: 2, note: 'Đủ mọi luật thêm', o: { house: 'all' } },
  { foes: 4, skill: 2, need: 2, note: 'Mười lá, đủ mọi luật', o: { cards: '10', house: 'all' } },
  { foes: 1, skill: 2, need: 3, note: 'Thắng ba ván trước Vua Bàn', o: { house: 'all', time: '15' } },
]
export const sortHand = (h: number[]) => h.sort((a, b) => a - b)
