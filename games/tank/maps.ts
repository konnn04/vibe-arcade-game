/** Bản đồ vẽ nửa trái, nửa phải là ảnh xoay 180 độ nên hai bên luôn công bằng.
 *  # tường cứng, o gạch vỡ được, ~ hố (đạn bay qua), * bụi cây (đi qua, che mắt máy), a-d chỗ xuất phát. */
export const COLS = 22, ROWS = 13, T = 2
export const HX = (COLS * T) / 2, HZ = (ROWS * T) / 2
export type MapId = 'yard' | 'desert' | 'snow' | 'toy' | 'port' | 'forge'
const HALF: Record<MapId, string[]> = {
  yard: ['...........', '.a..#......', '....#..oo..', '..o.#......', '..o......#.', '.b....##.#.', '....o......', '....o..~~..', '.c.##..~~..', '......o....', '......o..#.', '.d.#.....#.', '...#.......'],
  desert: ['.......**..', '.a.o...**..', '...o.......', '...oo..#...', '......##...', '.b.........', '...~~..oo.o', '...~~......', '.c.....##..', '....#...#..', '....#......', '.d..oo..**.', '........**.'],
  snow: ['....#......', '.a..#...o..', '....o...o..', '..~~.......', '..~~..###..', '.b.........', '....oo..~~.', '........~~.', '.c.##......', '....#..oo..', '......*....', '.d.o..*.#..', '...o....#..'],
  port: ['.....#.....', '.a...#..oo.', '..##....oo.', '........#..', '.oo..~~....', '.b...~~.#..', '....#......', '..o.#...oo.', '.c....#....', '......#..~~', '.##......~~', '.d..oo.....', '.......#...'],
  forge: ['......o....', '.a.#..o..~.', '...#.....~.', '.......##..', '.o.~~......', '.b.~~..o.o.', '.......o.o.', '..##.......', '.c....~..#.', '......~..#.', '..oo.......', '.d...##..o.', '.........o.'],
  toy: ['...........', '.a.##..oo..', '...#....o..', '.......*...', '..oo..#....', '.b....#..~~', '...*..#..~~', '......o....', '.c.o.....#.', '...o..~..#.', '....#.~....', '.d..#...oo.', '...........'],
}
export const MAPS = Object.fromEntries(Object.entries(HALF).map(([k, h]) => [k, h.map((row, j) => row + [...h[ROWS - 1 - j]].reverse().join('').replace(/[a-d]/g, (c) => c.toUpperCase()))])) as Record<MapId, string[]>
export const MAP_IDS = Object.keys(HALF) as MapId[]
export const cx = (i: number) => (i - (COLS - 1) / 2) * T
export const cz = (j: number) => (j - (ROWS - 1) / 2) * T
export const ci = (x: number) => Math.max(0, Math.min(COLS - 1, Math.floor(x / T + COLS / 2)))
export const cj = (z: number) => Math.max(0, Math.min(ROWS - 1, Math.floor(z / T + ROWS / 2)))
