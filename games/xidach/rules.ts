import type { LadderTable } from '@arcade/sdk'
import { rankOf } from '@arcade/cards'

const isAce = (c: number) => rankOf(c) === 11
/** Mặt bài: 2 tới 10 tính theo số, J Q K là 10. */
const face = (c: number) => { const r = rankOf(c); return r === 12 ? 2 : Math.min(10, r + 3) }
/** Xì tính 1, 10 hoặc 11; từ bốn lá trở lên chỉ còn tính 1. */
export function total(h: number[]) {
  const base = h.filter((c) => !isAce(c)).reduce((s, c) => s + face(c), 0), n = h.filter(isAce).length
  let sums = [base]
  for (let i = 0; i < n; i++) sums = sums.flatMap((s) => (h.length >= 4 ? [s + 1] : [s + 1, s + 10, s + 11]))
  const ok = sums.filter((s) => s <= 21)
  return ok.length ? Math.max(...ok) : Math.min(...sums)
}
/** Xì bàng là hai lá xì, xì dách là xì với lá 10, ngũ linh là năm lá không quá 21. */
export type Hand = 'bang' | 'dach' | 'five' | 'bust' | 'plain'
export function judge(h: number[]): Hand {
  if (h.length === 2) { const a = h.filter(isAce).length; if (a === 2) return 'bang'; if (a === 1 && h.some((c) => !isAce(c) && face(c) === 10)) return 'dach' }
  return total(h) > 21 ? 'bust' : h.length === 5 ? 'five' : 'plain'
}
export const HAND_NAME: Record<Hand, string> = { bang: 'Xì bàng', dach: 'Xì dách', five: 'Ngũ linh', bust: 'Quắc', plain: '' }
export const MULT: Record<Hand, number> = { bang: 3, dach: 2, five: 2, bust: 1, plain: 1 }
const POWER: Record<Hand, number> = { bang: 4, dach: 3, five: 2, plain: 1, bust: 0 }
/** Hệ số nhà con ăn (dương) hoặc thua (âm) nhà cái; 0 là hoà. */
export function versus(p: number[], d: number[]) {
  const a = judge(p), b = judge(d)
  if (a !== b) return POWER[a] > POWER[b] ? MULT[a] : -MULT[b]
  return a === 'plain' ? Math.sign(total(p) - total(d)) : 0
}
export const MIN_PLAYER = 16, MIN_DEALER = 15

/** Lá mánh: mỗi trận có vài lá, dùng xong là hết. Thua nặng thì được bù một lá. */
export type Trick = 'peek' | 'swap' | 'shield' | 'double'
export const TRICKS: Record<Trick, { name: string; use: string }> = {
  peek: { name: 'Nhìn trước', use: 'Biết lá mình sắp rút' },
  swap: { name: 'Đổi lá', use: 'Trả lá cuối, lấy lá khác' },
  shield: { name: 'Bùa đỡ', use: 'Thua vòng này không mất điểm' },
  double: { name: 'Gấp đôi', use: 'Nhân đôi điểm đặt' },
}
export const TRICK_IDS = Object.keys(TRICKS) as Trick[]
export const TABLES: LadderTable[] = [
  { foes: 2, skill: 0, note: 'Làm quen, không có lá mánh', o: { trick: 'off', turns: '2' } },
  { foes: 2, skill: 0, note: 'Có lá mánh: dùng đúng lúc', o: { turns: '2' } },
  { foes: 3, skill: 1, note: 'Bốn người, ai cũng có lá mánh' },
  { foes: 1, skill: 1, note: 'Tay đôi ba lượt làm cái', o: { turns: '3' } },
  { foes: 4, skill: 1, note: 'Bàn đông, không có lá mánh', o: { trick: 'off' } },
  { foes: 3, skill: 1, note: 'Rút thật nhanh, mười giây', o: { time: '10', turns: '2' } },
  { foes: 4, skill: 2, note: 'Đối thủ biết canh lá' },
  { foes: 1, skill: 2, note: 'Tay đôi với tay bài giỏi', o: { turns: '3' } },
  { foes: 5, skill: 2, note: 'Sáu người, toàn tay giỏi' },
  { foes: 2, skill: 2, note: 'Vua Bàn giữ sáu lá mánh', o: { turns: '2', king: '1' } },
]
