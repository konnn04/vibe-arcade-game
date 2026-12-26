/** Bản đồ nhìn ngang. Mỗi khối là [x giữa, y mặt trên, rộng, dày]. Rơi xuống dưới y = -9 là thua ván. */
export type Fx = 'solid' | 'thin' | 'move' | 'crumb' | 'ice' | 'bounce' | 'saw' | 'lava'
export interface Block { x: number; y: number; w: number; h: number; k: Fx; /** Biên độ và chu kỳ khi di chuyển. */ ax?: number; ay?: number; s?: number; p?: number }
export type Theme = 'sky' | 'mill' | 'ice' | 'volcano' | 'candy'
export interface BMap { id: string; name: string; th: Theme; blocks: Block[]; spawn: [number, number][]; /** Dung nham dâng, gió thổi, sao băng rơi. */ hz?: 'rise' | 'wind' | 'meteor' }
const b = (x: number, y: number, w: number, h = 0.7, k: Fx = 'solid', o: Partial<Block> = {}): Block => ({ x, y, w, h, k, ...o })
const S4: [number, number][] = [[-6, 3], [6, 3], [-3, 3], [3, 3], [-7.5, 3], [7.5, 3], [-1.2, 3], [1.2, 3]]
export const MAPS: BMap[] = [
  { id: 'isle', name: 'Đảo bay', th: 'sky', spawn: S4, blocks: [b(0, 0, 17, 2), b(-5.6, 3.1, 4, 0.4, 'thin'), b(5.6, 3.1, 4, 0.4, 'thin'), b(0, 5.6, 4.4, 0.4, 'thin')] },
  { id: 'twin', name: 'Hai bờ', th: 'sky', hz: 'wind', spawn: [[-7, 2], [7, 2], [-5.6, 2], [5.6, 2], [-8.4, 2], [8.4, 2], [-4.4, 2], [4.4, 2]], blocks: [b(-6.4, 0, 6, 3), b(6.4, 0, 6, 3), b(0, 1.2, 3, 0.4, 'move', { ax: 1.6, s: 5 }), b(-6.4, 4, 3, 0.4, 'thin'), b(6.4, 4, 3, 0.4, 'thin')] },
  { id: 'saw', name: 'Xưởng cưa', th: 'mill', spawn: S4, blocks: [b(0, 0, 18, 1.4), b(-4, 0.55, 1.5, 1.5, 'saw', { ax: 2.4, s: 4 }), b(4, 0.55, 1.5, 1.5, 'saw', { ax: 2.4, s: 4, p: 3.1 }), b(-6.4, 3.2, 3.6, 0.4, 'thin'), b(6.4, 3.2, 3.6, 0.4, 'thin'), b(0, 4.4, 5, 0.4, 'thin')] },
  { id: 'press', name: 'Băng chuyền', th: 'mill', spawn: S4, blocks: [b(-6, 0, 5.4, 1), b(6, 0, 5.4, 1), b(0, -1.4, 5, 0.8), b(-3.2, 2.8, 2.6, 0.4, 'move', { ay: 1.7, s: 4.4 }), b(3.2, 2.8, 2.6, 0.4, 'move', { ay: 1.7, s: 4.4, p: 3.1 }), b(0, 5.8, 3, 0.4, 'thin'), b(0, -0.75, 1.3, 1.3, 'saw', { ax: 1.6, s: 3 })] },
  { id: 'lake', name: 'Hồ băng', th: 'ice', spawn: S4, blocks: [b(0, 0, 19, 1.2, 'ice'), b(-5, 2.9, 3.4, 0.5, 'ice'), b(5, 2.9, 3.4, 0.5, 'ice'), b(0, 5, 2.2, 0.5, 'bounce')] },
  { id: 'berg', name: 'Tảng băng vỡ', th: 'ice', spawn: S4, blocks: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((x, i) => b(x, i % 2 ? 0.3 : 0, 2.9, 1, 'crumb')).concat([b(-4.5, 3.4, 2.6, 0.5, 'ice'), b(4.5, 3.4, 2.6, 0.5, 'ice'), b(0, 4.8, 2.6, 0.5, 'ice')]) },
  { id: 'rise', name: 'Dung nham dâng', th: 'volcano', hz: 'rise', spawn: S4, blocks: [b(0, 0, 17, 1.4), b(-6, 2.6, 3.4, 0.5), b(6, 2.6, 3.4, 0.5), b(0, 3.8, 3.4, 0.5), b(-3.4, 5.6, 2.6, 0.5), b(3.4, 5.6, 2.6, 0.5), b(0, 7.4, 3, 0.5)] },
  { id: 'meteor', name: 'Mưa sao băng', th: 'volcano', hz: 'meteor', spawn: S4, blocks: [b(-5.4, 0, 7, 1.6, 'crumb'), b(5.4, 0, 7, 1.6, 'crumb'), b(0, 0.6, 3.6, 1.8), b(-5, 3.4, 3, 0.4, 'thin'), b(5, 3.4, 3, 0.4, 'thin')] },
  { id: 'jelly', name: 'Vườn thạch', th: 'candy', spawn: S4, blocks: [b(-6.2, 0, 5.4, 1.2), b(6.2, 0, 5.4, 1.2), b(0, -0.8, 5.6, 1, 'bounce'), b(-4.6, 3.6, 2.6, 0.6, 'bounce'), b(4.6, 3.6, 2.6, 0.6, 'bounce'), b(0, 5.8, 4, 0.4, 'thin')] },
  { id: 'cake', name: 'Tháp bánh', th: 'candy', spawn: S4, blocks: [b(0, 0, 13, 1.4), b(0, 2.2, 7.4, 0.4, 'thin'), b(0, 4.4, 3.6, 0.4, 'thin'), b(-8.6, 1.4, 2, 0.5, 'move', { ay: 1.8, s: 5 }), b(8.6, 1.4, 2, 0.5, 'move', { ay: 1.8, s: 5, p: 2.5 })] },
]
export type Wp = 'fist' | 'bat' | 'sword' | 'pistol' | 'shotgun' | 'smg' | 'rail' | 'rocket' | 'bubble' | 'nade' | 'hook'
export interface Gun { name: string; dmg: number; push: number; cd: number; ammo: number; v?: number; n?: number; spread?: number; kick?: number; melee?: number; boom?: number; g?: number; life?: number; col: string; w: number }
export const GUNS: Record<Wp, Gun> = {
  fist: { name: 'Tay không', dmg: 13, push: 8, cd: 0.32, ammo: Infinity, melee: 1.25, col: '#fff4dc', w: 0 },
  bat: { name: 'Chảo gang', dmg: 24, push: 19, cd: 0.5, ammo: 9, melee: 1.7, col: '#c8d0e0', w: 3 },
  sword: { name: 'Kiếm gỗ', dmg: 33, push: 9, cd: 0.36, ammo: 8, melee: 1.95, col: '#e8b06a', w: 3 },
  pistol: { name: 'Súng nước', dmg: 17, push: 6, cd: 0.26, ammo: 12, v: 27, kick: 1.5, col: '#5ad0ff', w: 4 },
  shotgun: { name: 'Súng bắp', dmg: 11, push: 7, cd: 0.78, ammo: 5, v: 25, n: 6, spread: 0.3, kick: 9, life: 0.34, col: '#ffd23f', w: 3 },
  smg: { name: 'Súng hạt đậu', dmg: 7, push: 3, cd: 0.085, ammo: 34, v: 25, spread: 0.13, kick: 1.1, col: '#8af07a', w: 3 },
  rail: { name: 'Súng tia', dmg: 62, push: 16, cd: 1.05, ammo: 3, v: 75, kick: 11, col: '#ff6ad8', w: 2 },
  rocket: { name: 'Ống phóng dưa', dmg: 48, push: 19, cd: 1, ammo: 3, v: 15, boom: 2.7, kick: 8, col: '#5ac05a', w: 2 },
  bubble: { name: 'Súng bong bóng', dmg: 4, push: 2, cd: 0.4, ammo: 7, v: 9, life: 1.8, col: '#a8e8ff', w: 2 },
  nade: { name: 'Pháo trứng', dmg: 44, push: 20, cd: 0.6, ammo: 4, v: 14, boom: 2.9, g: 22, col: '#ffe27a', w: 2 },
  hook: { name: 'Móc dây', dmg: 9, push: -24, cd: 0.7, ammo: 8, v: 32, col: '#c8a878', w: 2 },
}
