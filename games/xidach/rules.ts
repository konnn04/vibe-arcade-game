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
