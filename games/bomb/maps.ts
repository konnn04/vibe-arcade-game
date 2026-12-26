export const GW = 15, GH = 11
export const C = { free: 0, wall: 1, crate: 2, push: 3, bush: 4 }
export type Theme = 'xom' | 'bien' | 'tuyet' | 'keo'
export interface BMap { name: string; th: Theme; /** Một phần tư sàn, soi gương ra bốn góc. */ q: string[] }
const K: Record<string, number> = { '.': 0, '#': 1, '+': 2, o: 3, '~': 4 }
export const MAPS: BMap[] = [
  { name: 'Xóm Chợ', th: 'xom', q: ['...++.+.', '.#+#.#+#', '.+~~++o.', '+#+#+#+#', '++o++~~+', '..+#+#..'] },
  { name: 'Bãi Biển', th: 'bien', q: ['...+~~+.', '.++#+++#', '.+..o+..', '+#+++#++', '~~+#++o+', '..+.+.+#'] },
  { name: 'Làng Tuyết', th: 'tuyet', q: ['..++o+..', '.#.#.#+#', '++.+..++', 'o#+#+#.#', '++.+..o+', '.o+#+#+.'] },
  { name: 'Xưởng Kẹo', th: 'keo', q: ['...+++o.', '..##+#++', '.+#+++~~', '++++#+~#', '+o#~~+++', '...~~+#.'] },
  { name: 'Vườn Rau', th: 'xom', q: ['...~~~~.', '.++~##~+', '.+o+~~+.', '~~++++o#', '~#~#+#++', '..~.+.+.'] },
  { name: 'Cầu Cảng', th: 'bien', q: ['...+.+..', '#+####+#', '.+.oo.+.', '++++++++', '.#+##+#+', '...++o.#'] },
  { name: 'Hồ Băng', th: 'tuyet', q: ['...o....', '.o.+.#+.', '.+++.+o.', 'o.+#+.++', '.#.+.#.+', '...o+..#'] },
  { name: 'Mê Cung Bánh', th: 'keo', q: ['..+.+#+.', '.#+#+++#', '++.+.#+.', '#+#++#o#', '+++o+..+', '..#+#++.'] },
]
export function unfold(m: BMap): number[] { const g: number[] = []; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) g.push(K[m.q[y < 6 ? y : GH - 1 - y][x < 8 ? x : GW - 1 - x]]); return g }
export const SPAWN: [number, number][] = [[0, 0], [14, 10], [14, 0], [0, 10], [7, 0], [7, 10], [0, 5], [14, 5]]
export type Item = 'n' | 'r' | 's' | 'kick' | 'kim' | 'khien'
export const ITEMS: Record<Item, [string, number]> = { n: ['Thêm bom', 5], r: ['Nước mạnh', 5], s: ['Giày chạy', 4], kick: ['Giày đá', 1.4], kim: ['Kim chọc', 1.6], khien: ['Áo phao', 0.9] }
export type Mon = 'jelly' | 'crab' | 'ghost' | 'frog' | 'boss'
/** sp: ô mỗi giây. */
export const MONS: Record<Mon, { sp: number; hp: number }> = { jelly: { sp: 1.5, hp: 1 }, crab: { sp: 2.5, hp: 1 }, ghost: { sp: 1.7, hp: 1 }, frog: { sp: 1.9, hp: 2 }, boss: { sp: 1.5, hp: 8 } }
export const STAGES = 20
export const BOSSES = ['Thạch Khổng Lồ', 'Cua Chúa', 'Ma Tuyết', 'Vua Kẹo Dẻo']
export const stageOf = (n: number) => {
  const w = Math.floor((n - 1) / 5), i = (n - 1) % 5, L: Mon[] = []; const add = (k: Mon, c: number) => { for (let q = 0; q < c; q++) L.push(k) }
  if (i === 4) { L.push('boss'); add(w > 0 ? 'crab' : 'jelly', 2 + w) } else { add('jelly', Math.max(0, 4 + i - w * 2)); add('crab', Math.floor((n + 1) / 3)); if (w > 0) add('ghost', w + Math.floor(i / 2)); if (w > 1) add('frog', w - 1 + (i > 2 ? 1 : 0)) }
  return { map: [0, 4, 1, 5, 2, 6, 3, 7][w * 2 + (i % 2)], mons: L, boss: i === 4 ? w : -1 }
}
