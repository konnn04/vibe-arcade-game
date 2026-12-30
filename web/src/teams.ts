import type { GameManifest, Options, TeamPlan } from '@arcade/sdk'

/** Màu và tên bốn đội, dùng chung cho màn hình và điện thoại. */
export const TEAMS: [string, string][] = [['Đội Đỏ', '#ff5a4d'], ['Đội Xanh', '#3f95ff'], ['Đội Vàng', '#ffc02e'], ['Đội Lục', '#35c974']]
export type Sides = Record<string, number>
export const planOf = (g: GameManifest | null | undefined, o: Options): TeamPlan | null => g?.teams?.(o) ?? null
const count = (s: Sides, t: number) => Object.values(s).filter((x) => x === t).length
/** Đội nên vào: chia đều thì đội ít người nhất, không thì lấp đầy từng đội. */
export function roomy(s: Sides, p: TeamPlan) {
  let best = -1
  for (let t = 0; t < p.n; t++) { const c = count(s, t); if (c < p.size && (best < 0 || (p.even && c < count(s, best)))) best = t }
  return Math.max(best, 0)
}
/** Giữ lựa chọn cũ còn hợp lệ, xếp chỗ cho người mới. */
export function seat(ids: string[], p: TeamPlan, old: Sides): Sides {
  const out: Sides = {}
  for (const id of ids) if (old[id] < p.n && count(out, old[id]) < p.size) out[id] = old[id]
  for (const id of ids) out[id] ??= roomy(out, p)
  return out
}
/** Sang đội t nếu còn chỗ. */
export const join = (s: Sides, p: TeamPlan, id: string, t: number): Sides | null => (id in s && Number.isInteger(t) && t >= 0 && t < p.n && s[id] !== t && count(s, t) < p.size ? { ...s, [id]: t } : null)
export const trade = (s: Sides, a: string, b: string): Sides | null => (a in s && b in s && s[a] !== s[b] ? { ...s, [a]: s[b], [b]: s[a] } : null)
export function shuffle(s: Sides, p: TeamPlan, random = Math.random): Sides {
  const ids = Object.keys(s); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]] }
  return seat(ids, p, {})
}
