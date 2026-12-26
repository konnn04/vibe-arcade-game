import type { LadderTable } from '@arcade/sdk'
import { rankOf } from '@arcade/cards'

export type Kind = 'single' | 'pair' | 'triple' | 'quad' | 'run' | 'pairs'
export interface Combo { t: Kind; n: number; top: number }
export const TWO = 12
export const sorted = (c: number[]) => [...c].sort((a, b) => a - b)
const red = (c: number) => (c & 3) > 1
/** Luật miền Bắc: đôi phải cùng màu, sảnh phải cùng chất, không có đôi thông. */
export function kindOf(cards: number[], north = false): Combo | null {
  const c = sorted(cards), n = c.length, top = c[n - 1], rk = c.map(rankOf)
  if (!n || new Set(c).size !== n) return null
  if (rk.every((r) => r === rk[0])) return n > 4 || (north && n === 2 && red(c[0]) !== red(c[1])) ? null : { t: (['single', 'pair', 'triple', 'quad'] as const)[n - 1], n, top }
  if (rk[n - 1] === TWO) return null
  if (north && c.some((x) => (x & 3) !== (top & 3))) return null
  if (n >= 3 && rk.every((r, i) => r === rk[0] + i)) return { t: 'run', n, top }
  if (n >= 6 && n % 2 === 0 && rk.every((r, i) => r === rk[0] + (i >> 1))) return { t: 'pairs', n, top }
  return null
}
/** Hàng: tứ quý và đôi thông, chặt được heo. */
export const isBomb = (a: Combo) => a.t === 'quad' || a.t === 'pairs'
const power = (a: Combo) => (a.t === 'quad' ? 7 : a.t === 'pairs' ? a.n : 0)
export function beats(a: Combo, b: Combo, north = false) {
  if (north) return beatsNorth(a, b)
  if (a.t === b.t && a.n === b.n) return a.top > b.top
  if (!isBomb(a)) return false
  if (isBomb(b)) return power(a) > power(b)
  if (rankOf(b.top) !== TWO) return false
  return b.t === 'single' || (b.t === 'pair' && power(a) >= 7)
}
/** Miền Bắc: lá lẻ và sảnh phải cùng chất mới chặn được, đôi phải cùng màu; heo chặn mọi chất, tứ quý chặt heo. */
function beatsNorth(a: Combo, b: Combo) {
  const ra = rankOf(a.top), rb = rankOf(b.top)
  if (a.t === 'quad') return b.t === 'quad' ? ra > rb : rb === TWO && b.n <= 2
  if (a.t !== b.t || a.n !== b.n) return false
  if (ra === TWO && a.t !== 'triple') return rb !== TWO || a.top > b.top
  if (ra <= rb) return false
  return a.t === 'triple' || (a.t === 'pair' ? red(a.top) === red(b.top) : (a.top & 3) === (b.top & 3))
}
/** Giá trị khi bị chặt hoặc thối: heo đen 1, heo đỏ 2, hàng 3 trở lên. */
export const costOf = (cards: number[]) => { const k = kindOf(cards); return k && isBomb(k) ? (power(k) === 6 ? 2 : power(k) === 7 ? 3 : 4) : cards.reduce((s, c) => s + (rankOf(c) === TWO ? ((c & 3) > 1 ? 2 : 1) : 0), 0) }
const groups = (h: number[]) => { const g: number[][] = Array.from({ length: 13 }, () => []); for (const c of sorted(h)) g[rankOf(c)].push(c); return g }
const choose = (a: number[], k: number): number[][] => (k === 0 ? [[]] : a.flatMap((x, i) => choose(a.slice(i + 1), k - 1).map((r) => [x, ...r])))
/** Mọi cách đánh đáng kể. Trong sảnh chỉ chất của lá cao nhất có ý nghĩa nên các lá khác lấy chất thấp nhất. */
export function moves(h: number[], on: Combo | null, north = false): number[][] {
  if (north) return movesNorth(h, on)
  const g = groups(h), out: number[][] = []
  for (const q of g) for (let k = 1; k <= q.length; k++) out.push(...choose(q, k))
  for (let a = 0; a < TWO; a++) {
    for (let b = a; b < TWO && g[b].length; b++) if (b - a >= 2) for (const top of g[b]) out.push([...g.slice(a, b).map((q) => q[0]), top])
    for (let b = a; b < TWO && g[b].length >= 2; b++) if (b - a >= 2) for (const top of choose(g[b], 2)) out.push([...g.slice(a, b).flatMap((q) => q.slice(0, 2)), ...top])
  }
  return on ? out.filter((m) => beats(kindOf(m)!, on)) : out
}
function movesNorth(h: number[], on: Combo | null): number[][] {
  const g = groups(h), out: number[][] = []
  for (const q of g) for (let k = 1; k <= q.length; k++) out.push(...choose(q, k).filter((m) => kindOf(m, true)))
  for (let s = 0; s < 4; s++) for (let a = 0; a < TWO; a++) for (let b = a; b < TWO && h.includes(b * 4 + s); b++) if (b - a >= 2) out.push(Array.from({ length: b - a + 1 }, (_, i) => (a + i) * 4 + s))
  return on ? out.filter((m) => beats(kindOf(m, true)!, on, true)) : out
}
function planNorth(h: number[]): number[][] {
  const out: number[][] = []
  let rest = sorted(h)
  const take = (m: number[]) => { out.push(m); rest = rest.filter((c) => !m.includes(c)) }
  for (const q of groups(rest)) if (q.length === 4) take(q)
  for (;;) { const m = movesNorth(rest, null).filter((x) => kindOf(x, true)!.t === 'run').sort((a, b) => b.length - a.length)[0]; if (!m) break; take(m) }
  for (const q of groups(rest)) if (q.length === 3) take(q); else { for (const c of [q.filter(red), q.filter((x) => !red(x))]) if (c.length === 2) take(c); else c.forEach((x) => take([x])) }
  return out
}
/** Chia bài thành ít nhóm nhất có thể: giữ hàng, rồi thử lấy sảnh trước hoặc đôi trước. */
export function plan(h: number[], north = false): number[][] {
  if (north) return planNorth(h)
  const cut = (rest: number[], m: number[]) => rest.filter((c) => !m.includes(c))
  const base: number[][] = []
  let rest = sorted(h)
  for (;;) { const b = moves(rest, null).filter((m) => m.length > 3 && isBomb(kindOf(m)!)).sort((a, z) => z.length - a.length)[0]; if (!b) break; base.push(b); rest = cut(rest, b) }
  const same = (r: number[]) => groups(r).filter((q) => q.length)
  const runs = (r: number[], min: number) => { const o: number[][] = []; for (;;) { const m = moves(r, null).filter((x) => kindOf(x)!.t === 'run' && x.length >= min).sort((a, z) => z.length - a.length || a[a.length - 1] - z[z.length - 1])[0]; if (!m) return { o, r }; o.push(m); r = cut(r, m) } }
  const A = runs(rest, 3), B = runs(rest, 5)
  const lone = runs(same(rest).filter((q) => q.length === 1).flat(), 3)
  const all = [[...A.o, ...same(A.r)], [...B.o, ...same(B.r)], [...lone.o, ...same(cut(rest, lone.o.flat()))]]
  return [...base, ...all.sort((a, b) => a.length - b.length)[0]]
}
/** Tới trắng: thắng ngay khi chia xong. */
export function instant(h: number[]): string | null {
  const g = groups(h)
  if (h.length !== 13) return null
  if (g[TWO].length === 4) return 'Tứ quý heo'
  if (g.slice(0, TWO).every((q) => q.length)) return 'Sảnh rồng'
  for (let a = 0, k = 0; a < TWO; a++) { k = g[a].length >= 2 ? k + 1 : 0; if (k >= 5) return 'Năm đôi thông' }
  if (g.reduce((s, q) => s + (q.length >> 1), 0) >= 6) return 'Sáu đôi'
  return null
}

export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Tay đôi, luật miền Nam' },
  { foes: 2, skill: 0, need: 2, note: 'Luật miền Nam' },
  { foes: 3, skill: 0, need: 2, note: 'Luật miền Bắc: đôi cùng màu, sảnh cùng chất', o: { law: 'bac' } },
  { foes: 2, skill: 1, need: 2, note: 'Luật miền Nam' },
  { foes: 1, skill: 2, need: 2, note: 'Tay đôi với tay bài giỏi' },
  { foes: 3, skill: 1, need: 2, note: 'Luật miền Bắc: đôi cùng màu, sảnh cùng chất', o: { law: 'bac' } },
  { foes: 3, skill: 1, need: 2, note: 'Mười lăm giây mỗi lượt', o: { time: '15' } },
  { foes: 2, skill: 2, need: 2, note: 'Luật miền Bắc: đôi cùng màu, sảnh cùng chất', o: { law: 'bac' } },
  { foes: 3, skill: 2, need: 2, note: 'Luật miền Nam, toàn tay giỏi' },
  { foes: 1, skill: 2, need: 3, note: 'Thắng ba ván trước Vua Bàn', o: { time: '15' } },
]
