export type Wp = 'fist' | 'sword' | 'bat' | 'pistol' | 'smg' | 'shotgun' | 'rail' | 'rocket' | 'nade'
export interface Gun { name: string; dmg: number; cd: number; ammo: number; v: number; n?: number; spread?: number; boom?: number; g?: number; melee?: number; kick: number; push: number; col: string; w: number }
/** w: tỉ lệ rơi ra. */
export const GUNS: Record<Wp, Gun> = {
  fist: { name: 'Tay không', dmg: 13, cd: 0.3, ammo: 0, v: 0, melee: 1.15, kick: 0, push: 6, col: '#fff', w: 0 },
  sword: { name: 'Kiếm', dmg: 38, cd: 0.42, ammo: 14, v: 0, melee: 1.75, kick: 0, push: 7, col: '#cfe6ff', w: 3 },
  bat: { name: 'Gậy bóng chày', dmg: 22, cd: 0.45, ammo: 14, v: 0, melee: 1.6, kick: 0, push: 17, col: '#e8b06a', w: 3 },
  pistol: { name: 'Súng lục', dmg: 19, cd: 0.24, ammo: 12, v: 32, kick: 1.5, push: 4, col: '#ffe08a', w: 4 },
  smg: { name: 'Súng máy', dmg: 9, cd: 0.075, ammo: 34, v: 30, spread: 0.09, kick: 1.1, push: 2.2, col: '#ffd23f', w: 3 },
  shotgun: { name: 'Súng hoa cải', dmg: 9, cd: 0.7, ammo: 6, v: 28, n: 7, spread: 0.2, kick: 9, push: 4, col: '#ffb04a', w: 3 },
  rail: { name: 'Súng tia', dmg: 75, cd: 1.05, ammo: 4, v: 70, kick: 8, push: 13, col: '#ff8ae0', w: 1.6 },
  rocket: { name: 'Pháo', dmg: 60, cd: 1, ammo: 3, v: 17, boom: 2.6, kick: 10, push: 14, col: '#ff7a4a', w: 1.4 },
  nade: { name: 'Súng phóng lựu', dmg: 48, cd: 0.7, ammo: 5, v: 15, boom: 2.2, g: 24, kick: 4, push: 11, col: '#9af06a', w: 2 },
}
export type Kind = 'solid' | 'ice' | 'crumb' | 'spike' | 'lava' | 'bounce' | 'saw' | 'box'
/** x là tâm, y là mặt trên. m: lắc ngang, lắc dọc, chu kỳ, lệch pha. */
export interface Block { x: number; y: number; w: number; h: number; k: Kind; m?: [number, number, number, number]; /** Treo bằng xích. */ hang?: boolean }
export type Theme = 'dock' | 'plant' | 'ice' | 'forge' | 'night' | 'desert'
export interface SMap { name: string; th: Theme; b: Block[]; sp: [number, number][] }
type Q = [number, number, number, number, Kind?, [number, number, number, number]?, boolean?]
const M = (name: string, th: Theme, q: Q[], sp: [number, number][]): SMap => ({ name, th, sp, b: q.map(([x, y, w, h, k = 'solid', m, hang]) => ({ x, y, w, h, k, m, hang })) })
const four = (x: number, y: number, x2: number, y2: number): [number, number][] => [[-x, y], [x, y], [-x2, y2], [x2, y2], [-x + 1.2, y], [x - 1.2, y], [-x2 + 1.1, y2], [x2 - 1.1, y2]]
export const MAPS: SMap[] = [
  M('Bến cảng', 'dock', [[0, 2, 15, 3], [-6, 4.3, 3.6, 0.5], [6, 4.3, 3.6, 0.5], [0, 6.5, 5, 0.5], [0, 3.1, 1.1, 1.1, 'box'], [-10.5, 5.8, 2.6, 0.5], [10.5, 5.8, 2.6, 0.5]], four(5.5, 2, 6.6, 4.3)),
  M('Khung thép', 'plant', [[-8, 1, 6, 1], [8, 1, 6, 1], [0, 1, 4.5, 1], [-4.5, 3.4, 4, 0.5], [4.5, 3.4, 4, 0.5], [0, 5.8, 6, 0.5], [-9, 5.8, 4, 0.5], [9, 5.8, 4, 0.5], [-4.6, 8.1, 3, 0.5], [4.6, 8.1, 3, 0.5]], four(8, 1, 9.5, 5.8)),
  M('Xích treo', 'dock', [[-9.5, 3, 4.5, 6], [9.5, 3, 4.5, 6], [-4, 3.4, 3.4, 0.5, 'solid', [1.6, 0, 4, 0], true], [4, 3.4, 3.4, 0.5, 'solid', [1.6, 0, 4, 0.5], true], [0, 5.7, 4, 0.5, 'solid', [2.2, 0, 5, 0.25], true]], four(10, 3, 8.6, 3)),
  M('Tảng băng', 'ice', [[0, 2.5, 18, 2, 'ice'], [-5, 5, 4, 0.5, 'ice'], [5, 5, 4, 0.5, 'ice'], [0, 7.3, 3.4, 0.5, 'ice']], four(7, 2.5, 5.5, 5)),
  M('Lò rèn', 'forge', [[0, -1.2, 40, 3, 'lava'], [-8, 2, 3.4, 5], [8, 2, 3.4, 5], [-3.2, 2.4, 2.6, 5, 'solid', [0, 1.3, 3.4, 0]], [3.2, 2.4, 2.6, 5, 'solid', [0, 1.3, 3.4, 0.5]], [0, 6.4, 3.6, 0.5], [-7.2, 5.6, 2.6, 0.5], [7.2, 5.6, 2.6, 0.5]], four(8.5, 2, 7.4, 5.6)),
  M('Hố chông', 'night', [[-7, 3, 7, 4], [7, 3, 7, 4], [0, 0.4, 7, 1, 'spike'], [0, 5.2, 3.6, 0.5], [-6, 7.4, 4, 0.5], [6, 7.4, 4, 0.5]], four(8, 3, 6.5, 7.4)),
  M('Sàn mục', 'desert', [[-9.4, 3, 3, 5], [9.4, 3, 3, 5], ...[-6, -3, 0, 3, 6].map((x) => [x, 3, 2.8, 0.6, 'crumb'] as Q), ...[-4.5, -1.5, 1.5, 4.5].map((x) => [x, 5.4, 2.7, 0.6, 'crumb'] as Q), [0, 7.7, 3, 0.5]], four(9.6, 3, 5, 5.4)),
  M('Lò xo', 'plant', [[-6.5, 1.5, 4, 2], [6.5, 1.5, 4, 2], [0, 1, 4, 0.8, 'bounce'], [-10.5, 1, 2.4, 0.8, 'bounce'], [10.5, 1, 2.4, 0.8, 'bounce'], [-4, 6.4, 3.6, 0.5], [4, 6.4, 3.6, 0.5], [0, 9, 3, 0.5]], four(7, 1.5, 4.4, 6.4)),
  M('Lưỡi cưa', 'plant', [[0, 1.5, 20, 2], [0, 3.1, 2.2, 2.2, 'saw', [6.5, 0, 6, 0]], [-6.5, 4.2, 4, 0.5], [6.5, 4.2, 4, 0.5], [0, 6.2, 5, 0.5]], four(8.5, 1.5, 7, 4.2)),
  M('Hai tháp', 'night', [[-6.5, 5, 3, 9], [6.5, 5, 3, 9], [0, 2.6, 4, 0.5], [0, 7.2, 4.4, 0.5], [-11, 3, 2.4, 0.5], [11, 3, 2.4, 0.5], [-10.6, 7, 2.6, 0.5], [10.6, 7, 2.6, 0.5]], four(6.8, 5, 10.8, 7)),
  M('Thang máy', 'dock', [[-9, 2, 5, 3], [9, 2, 5, 3], [-3.4, 4, 3, 0.6, 'solid', [0, 2.2, 5, 0]], [3.4, 4, 3, 0.6, 'solid', [0, 2.2, 5, 0.5]], [0, 1, 2.8, 0.6], [-8.6, 6.6, 3, 0.5], [8.6, 6.6, 3, 0.5]], four(9.5, 2, 8.6, 6.6)),
  M('Kho thùng', 'desert', [[0, 1.5, 21, 2], [-4, 2.7, 1.2, 1.2, 'box'], [-4, 3.9, 1.2, 1.2, 'box'], [4, 2.7, 1.2, 1.2, 'box'], [4, 3.9, 1.2, 1.2, 'box'], [0, 2.7, 1.2, 1.2, 'box'], [-7.5, 4.6, 3.6, 0.5], [7.5, 4.6, 3.6, 0.5], [0, 6, 6, 0.5], [0, 7.2, 1.2, 1.2, 'box']], four(8.5, 1.5, 7.6, 4.6)),
  M('Băng chông', 'ice', [[-7, 3.5, 6, 0.8, 'ice'], [7, 3.5, 6, 0.8, 'ice'], [0, 2.4, 5, 0.8, 'ice'], [0, -0.6, 30, 1, 'spike'], [-3.6, 6, 3, 0.5, 'ice'], [3.6, 6, 3, 0.5, 'ice']], four(8, 3.5, 4, 6)),
  M('Biển lửa', 'forge', [[0, -1, 40, 3, 'lava'], [-9, 2.6, 3, 0.6, 'crumb'], [9, 2.6, 3, 0.6, 'crumb'], [-4.6, 3.6, 3.6, 0.6], [4.6, 3.6, 3.6, 0.6], [0, 3, 3, 0.5, 'solid', [0, 1.4, 4.4, 0.2]], [0, 7.4, 4, 0.5], [-8, 6, 3, 0.5], [8, 6, 3, 0.5]], four(4.8, 3.6, 8, 6)),
  M('Cầu dây', 'desert', [[-10, 4, 3.6, 8], [10, 4, 3.6, 8], ...[-6, -3.6, -1.2, 1.2, 3.6, 6].map((x, i) => [x, 3.5, 2.2, 0.4, 'solid', [0, 0.35, 3, i / 6]] as Q), [-5, 6.6, 3, 0.5], [5, 6.6, 3, 0.5]], four(10.2, 4, 5.2, 6.6)),
  M('Bánh răng', 'plant', [[-9, 2, 4.4, 1], [9, 2, 4.4, 1], [0, 3, 3, 0.6, 'solid', [4.6, 0, 6, 0]], [0, 5.6, 3, 0.6, 'solid', [-4.6, 0, 6, 0]], [0, 1.6, 2, 2, 'saw'], [-9, 6.8, 3.6, 0.5], [9, 6.8, 3.6, 0.5], [0, 8.2, 3, 0.5]], four(9.4, 2, 9.2, 6.8)),
]
/** Tháp người que: tầng nào sàn nấy, cứ năm tầng gặp một trùm. */
export const FLOORS = 20
export const BOSS = ['Đại Ca Bến Cảng', 'Bà Chị Lưỡi Kiếm', 'Ông Trùm Pháo', 'Cái Bóng Khổng Lồ']
