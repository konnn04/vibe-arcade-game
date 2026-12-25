import { rankOf } from '@arcade/cards'

export type Kind = 'single' | 'pair' | 'triple' | 'quad' | 'run' | 'pairs'
export interface Combo { t: Kind; n: number; top: number }
export const TWO = 12
export const sorted = (c: number[]) => [...c].sort((a, b) => a - b)
export function kindOf(cards: number[]): Combo | null {
  const c = sorted(cards), n = c.length, top = c[n - 1], rk = c.map(rankOf)
  if (!n || new Set(c).size !== n) return null
  if (rk.every((r) => r === rk[0])) return n > 4 ? null : { t: (['single', 'pair', 'triple', 'quad'] as const)[n - 1], n, top }
  if (rk[n - 1] === TWO) return null
  if (n >= 3 && rk.every((r, i) => r === rk[0] + i)) return { t: 'run', n, top }
  if (n >= 6 && n % 2 === 0 && rk.every((r, i) => r === rk[0] + (i >> 1))) return { t: 'pairs', n, top }
  return null
}
/** Hàng: tứ quý và đôi thông, chặt được heo. */
export const isBomb = (a: Combo) => a.t === 'quad' || a.t === 'pairs'
const power = (a: Combo) => (a.t === 'quad' ? 7 : a.t === 'pairs' ? a.n : 0)
export function beats(a: Combo, b: Combo) {
  if (a.t === b.t && a.n === b.n) return a.top > b.top
  if (!isBomb(a)) return false
  if (isBomb(b)) return power(a) > power(b)
  if (rankOf(b.top) !== TWO) return false
  return b.t === 'single' || (b.t === 'pair' && power(a) >= 7)
}
/** Giá trị khi bị chặt hoặc thối: heo đen 1, heo đỏ 2, hàng 3 trở lên. */
export const costOf = (cards: number[]) => { const k = kindOf(cards); return k && isBomb(k) ? (power(k) === 6 ? 2 : power(k) === 7 ? 3 : 4) : cards.reduce((s, c) => s + (rankOf(c) === TWO ? ((c & 3) > 1 ? 2 : 1) : 0), 0) }
const groups = (h: number[]) => { const g: number[][] = Array.from({ length: 13 }, () => []); for (const c of sorted(h)) g[rankOf(c)].push(c); return g }
const choose = (a: number[], k: number): number[][] => (k === 0 ? [[]] : a.flatMap((x, i) => choose(a.slice(i + 1), k - 1).map((r) => [x, ...r])))
/** Mọi cách đánh đáng kể. Trong sảnh chỉ chất của lá cao nhất có ý nghĩa nên các lá khác lấy chất thấp nhất. */
export function moves(h: number[], on: Combo | null): number[][] {
  const g = groups(h), out: number[][] = []
  for (const q of g) for (let k = 1; k <= q.length; k++) out.push(...choose(q, k))
  for (let a = 0; a < TWO; a++) {
    for (let b = a; b < TWO && g[b].length; b++) if (b - a >= 2) for (const top of g[b]) out.push([...g.slice(a, b).map((q) => q[0]), top])
    for (let b = a; b < TWO && g[b].length >= 2; b++) if (b - a >= 2) for (const top of choose(g[b], 2)) out.push([...g.slice(a, b).flatMap((q) => q.slice(0, 2)), ...top])
  }
  return on ? out.filter((m) => beats(kindOf(m)!, on)) : out
}
/** Chia bài thành ít nhóm nhất có thể: giữ hàng, rồi thử lấy sảnh trước hoặc đôi trước. */
export function plan(h: number[]): number[][] {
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
