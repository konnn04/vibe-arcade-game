import type { LadderTable } from '@arcade/sdk'
import { rankOf, suitOf } from '@arcade/cards'

export type Variant = 'holdem' | 'short' | 'omaha'
/** Giá trị 2..14 (xì là 14) của một mã lá trong bộ bài chung. */
export const valueOf = (c: number) => (rankOf(c) === 12 ? 2 : rankOf(c) + 3)
/** Short deck bỏ hết lá 2 tới 5, còn 36 lá. */
export const deckFor = (v: Variant) => Array.from({ length: 52 }, (_, i) => i).filter((c) => v !== 'short' || valueOf(c) >= 6)
export const holeCount = (v: Variant) => (v === 'omaha' ? 4 : 2)

/** Loại bài: 0 mậu thầu, 1 đôi, 2 hai đôi, 3 sám, 4 sảnh, 5 thùng, 6 cù lũ, 7 tứ quý, 8 thùng phá sảnh. */
export const CAT_NAME = ['Mậu thầu', 'Một đôi', 'Hai đôi', 'Sám cô', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh']
export const ROYAL = 'Thùng phá sảnh lớn'
const BASE = 15 ** 5
/** Short deck: thùng khó hơn cù lũ nên đổi chỗ cho nhau. */
const flip = (c: number, short: boolean) => (short && c === 5 ? 6 : short && c === 6 ? 5 : c)
export const catOf = (score: number, short = false) => flip(Math.floor(score / BASE), short)
export const nameKey = (score: number, short = false) => (catOf(score, short) === 8 && score % BASE === 14 * 15 ** 4 ? ROYAL : CAT_NAME[catOf(score, short)])

/** Lá cao nhất của sảnh trong mặt nạ hạng, 0 nếu không có. Xì làm được đầu thấp: A2345, short deck là A6789. */
function straight(mask: number, short: boolean) {
  for (let hi = 14; hi >= (short ? 10 : 6); hi--) if (((mask >> (hi - 4)) & 31) === 31) return hi
  const low = short ? (1 << 14) | (15 << 6) : (1 << 14) | (15 << 2)
  return (mask & low) === low ? (short ? 9 : 5) : 0
}
const CNT = new Uint8Array(15)
/** Điểm bộ bài tốt nhất từ 5 tới 7 lá; lớn hơn là mạnh hơn, bằng nhau là hoà. */
export function score(cards: number[], short = false): number {
  CNT.fill(0)
  let mask = 0
  const suits = [0, 0, 0, 0], sm = [0, 0, 0, 0]
  for (const c of cards) { const v = valueOf(c), s = suitOf(c); CNT[v]++; mask |= 1 << v; suits[s]++; sm[s] |= 1 << v }
  let flush = -1
  for (let s = 0; s < 4; s++) if (suits[s] >= 5) flush = s
  if (flush >= 0) { const hi = straight(sm[flush], short); if (hi) return flip(8, short) * BASE + hi * 15 ** 4 }
  let four = 0, t1 = 0, t2 = 0, p1 = 0, p2 = 0
  const single: number[] = []
  for (let v = 14; v >= 2; v--) {
    const n = CNT[v]
    if (n === 4) four = v
    else if (n === 3) { if (!t1) t1 = v; else if (!t2) t2 = v }
    else if (n === 2) { if (!p1) p1 = v; else if (!p2) p2 = v; else single.push(v) }
    else if (n === 1) single.push(v)
  }
  const pack = (cat: number, k: number[]) => { let x = flip(cat, short); for (let i = 0; i < 5; i++) x = x * 15 + (k[i] ?? 0); return x }
  const rest = (skip: number[], n: number) => { const out: number[] = []; for (let v = 14; v >= 2 && out.length < n; v--) if (CNT[v] && !skip.includes(v)) out.push(v); return out }
  if (four) return pack(7, [four, ...rest([four], 1)])
  let best = 0
  if (flush >= 0) { const k: number[] = []; for (let v = 14; v >= 2 && k.length < 5; v--) if (sm[flush] & (1 << v)) k.push(v); best = pack(5, k) }
  if (t1 && (t2 || p1)) best = Math.max(best, pack(6, [t1, Math.max(t2, p1)]))
  if (best) return best
  const hi = straight(mask, short)
  if (hi) return pack(4, [hi])
  if (t1) return pack(3, [t1, ...rest([t1], 2)])
  if (p2) return pack(2, [p1, p2, ...rest([p1, p2], 1)])
  if (p1) return pack(1, [p1, ...rest([p1], 3)])
  return pack(0, single)
}
function combos<T>(a: T[], k: number): T[][] {
  if (!k) return [[]]
  const out: T[][] = []
  for (let i = 0; i <= a.length - k; i++) for (const rest of combos(a.slice(i + 1), k - 1)) out.push([a[i], ...rest])
  return out
}
/** Điểm của một tay: Omaha bắt buộc đúng hai lá tẩy và ba lá chung. */
export function handScore(hole: number[], board: number[], v: Variant): number {
  if (v !== 'omaha') return score([...hole, ...board], v === 'short')
  let best = 0
  const bs = combos(board, Math.min(3, board.length))
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) for (const b of bs) { const s = score([hole[i], hole[j], ...b]); if (s > best) best = s }
  return best
}
/** Đúng năm lá làm nên bộ mạnh nhất (ít hơn khi chưa đủ bài chung), để làm nổi trên bàn. */
export function bestCards(hole: number[], board: number[], v: Variant): { score: number; cards: number[] } {
  const short = v === 'short', all = [...hole, ...board]
  const list = v === 'omaha' ? combos(hole, 2).flatMap((h) => combos(board, Math.min(3, board.length)).map((b) => [...h, ...b])) : combos(all, Math.min(5, all.length))
  let best = { score: -1, cards: [] as number[] }
  for (const c of list) { const s = score(c, short); if (s > best.score) best = { score: s, cards: c } }
  return best
}

export interface Pot { amt: number; who: number[] }
/** Chia pot chính và các pot phụ theo số chip mỗi người đã bỏ ra. Người đã bỏ bài vẫn góp nhưng không được ăn. */
export function pots(put: number[], folded: boolean[]): Pot[] {
  const levels = [...new Set(put.filter((x, i) => x > 0 && !folded[i]))].sort((a, b) => a - b), out: Pot[] = []
  let prev = 0
  for (const lv of levels) {
    const amt = put.reduce((a, x) => a + Math.max(0, Math.min(x, lv) - prev), 0), who = put.map((x, i) => (!folded[i] && x >= lv ? i : -1)).filter((i) => i >= 0), last = out[out.length - 1]
    if (last && last.who.length === who.length) last.amt += amt
    else out.push({ amt, who })
    prev = lv
  }
  // Chip của người bỏ bài vượt mức cao nhất còn lại thì dồn vào pot cuối
  const over = put.reduce((a, x) => a + Math.max(0, x - prev), 0)
  if (over && out.length) out[out.length - 1].amt += over
  return out
}
/** Chia đều; chip lẻ lần lượt cho người ngồi gần bên trái nút chia nhất. */
export function split(amt: number, winners: number[], btn: number, n: number): [number, number][] {
  const order = [...winners].sort((a, b) => ((a - btn - 1 + n) % n) - ((b - btn - 1 + n) % n)), each = Math.floor(amt / order.length), rest = amt - each * order.length
  return order.map((i, k) => [i, each + (k < rest ? 1 : 0)])
}

/** Các mức mù; hết bảng thì cứ gấp đôi. */
const BLINDS = [10, 15, 25, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 6000, 8000]
export const bigBlind = (level: number) => (level < BLINDS.length ? BLINDS[level] * 2 : BLINDS[BLINDS.length - 1] * 2 * 2 ** (level - BLINDS.length + 1))

export const STYLES = ['tight', 'loose', 'aggro', 'bluff', 'calm'] as const
export type Style = (typeof STYLES)[number]
export const STYLE_NAME: Record<Style, string> = { tight: 'Chặt tay', loose: 'Lỏng tay', aggro: 'Hung hăng', bluff: 'Hay bịp', calm: 'Điềm tĩnh' }
export const EMOTES = ['Hay đấy!', 'Bịp đấy!', 'Haha', 'Trời ơi', 'Nhanh lên nào', 'Chúc mừng']

/** Mười bàn leo: càng cao đối thủ càng đông, càng giỏi. */
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Tay đôi làm quen', o: { chips: '1000', speed: 'fast' } },
  { foes: 2, skill: 0, note: 'Ba người, mù tăng nhanh', o: { chips: '1000', speed: 'fast' } },
  { foes: 3, skill: 0, note: 'Bốn người, khách lỏng tay', o: { chips: '1500', speed: 'fast', crowd: 'loose' } },
  { foes: 3, skill: 1, note: 'Bàn có tiền cọc ante', o: { chips: '1500', speed: 'fast', ante: 'on' } },
  { foes: 4, skill: 1, note: 'Năm người, toàn tay hung hăng', o: { chips: '1500', speed: 'fast', crowd: 'aggro' } },
  { foes: 3, skill: 1, note: 'Short deck: thùng ăn cù lũ', o: { chips: '1500', speed: 'fast', variant: 'short' } },
  { foes: 3, skill: 1, note: 'Omaha: bốn lá, dùng đúng hai', o: { chips: '1500', speed: 'fast', variant: 'omaha' } },
  { foes: 1, skill: 2, note: 'Tay đôi với kẻ hay bịp', o: { chips: '2000', speed: 'fast', crowd: 'bluff' } },
  { foes: 5, skill: 2, top: 2, note: 'Sáu người, toàn tay giỏi', o: { chips: '1500', speed: 'fast', ante: 'on' } },
  { foes: 3, skill: 2, note: 'Vua Bàn ngồi chờ', o: { chips: '2000', speed: 'fast', ante: 'on' } },
]
