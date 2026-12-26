/** Bảng đòn và võ sĩ. Khoảng cách tính bằng mét, thời gian bằng giây. */
export type MoveId = 'l1' | 'l2' | 'l3' | 'heavy' | 'low' | 'over' | 'air' | 'grab' | 'a' | 'b' | 'sup'
export type Kind = 'hit' | 'bolt' | 'dash' | 'rise' | 'slam' | 'spin' | 'leap' | 'blink' | 'fan'
export type Pose = 'jab' | 'cross' | 'upper' | 'kick' | 'sweep' | 'smash' | 'throwIt' | 'dive' | 'cheer'
export interface Move {
  kind: Kind; pose: Pose; dur: number; /** Khoảng đòn có hiệu lực. */ on: number; off: number
  range: number; dmg: number; stun: number; push: number; /** Hất tung. */ up?: number
  /** low: phải ngồi đỡ; high: phải đứng đỡ; grab: không đỡ được. */ lv?: 'low' | 'high' | 'grab'
  cost?: number; hits?: number; vx?: number; vy?: number; armor?: boolean; name?: string; col?: string; size?: number; v?: number; n?: number
}
const B: Record<Exclude<MoveId, 'a' | 'b' | 'sup'>, Move> = {
  l1: { kind: 'hit', pose: 'jab', dur: 0.24, on: 0.07, off: 0.13, range: 1.3, dmg: 4, stun: 0.3, push: 1.6, vx: 2.6 },
  l2: { kind: 'hit', pose: 'cross', dur: 0.28, on: 0.08, off: 0.15, range: 1.4, dmg: 5, stun: 0.34, push: 1.8, vx: 3.4 },
  l3: { kind: 'hit', pose: 'upper', dur: 0.46, on: 0.13, off: 0.23, range: 1.4, dmg: 8, stun: 0.5, push: 2.4, up: 8, vx: 4 },
  heavy: { kind: 'hit', pose: 'kick', dur: 0.5, on: 0.19, off: 0.29, range: 1.7, dmg: 11, stun: 0.42, push: 7 },
  low: { kind: 'hit', pose: 'sweep', dur: 0.5, on: 0.17, off: 0.27, range: 1.65, dmg: 8, stun: 0.6, push: 3, up: 3.5, lv: 'low' },
  over: { kind: 'hit', pose: 'smash', dur: 0.66, on: 0.32, off: 0.42, range: 1.5, dmg: 13, stun: 0.5, push: 4, lv: 'high', vx: 3 },
  air: { kind: 'hit', pose: 'kick', dur: 0.42, on: 0.09, off: 0.36, range: 1.45, dmg: 8, stun: 0.42, push: 3.5, lv: 'high' },
  grab: { kind: 'hit', pose: 'throwIt', dur: 0.55, on: 0.1, off: 0.19, range: 1.05, dmg: 13, stun: 0.8, push: 8, up: 6, lv: 'grab' },
}
/** Mỗi võ sĩ là con thú nào trong bộ mẫu chung. */
export const PET = [0, 1, 3, 6, 2, 5, 4, 7]
export interface Fighter { name: string; style: string; hp: number; sp: number; jump: number; pow: number; moves: { a: Move; b: Move; sup: Move } }
const m = (o: Partial<Move> & { kind: Kind; pose: Pose; name: string; col: string }): Move => ({ dur: 0.6, on: 0.15, off: 0.35, range: 1.5, dmg: 13, stun: 0.45, push: 6, cost: 25, ...o })
const sup = (o: Partial<Move> & { kind: Kind; pose: Pose; name: string; col: string }) => m({ cost: 100, dmg: 36, stun: 0.8, push: 10, up: 9, dur: 0.95, ...o })
export const FIGHTERS: Fighter[] = [
  { name: 'Mèo Chớp', style: 'Nhanh, áp sát liên tục', hp: 96, sp: 6.6, jump: 14, pow: 0.95, moves: {
    a: m({ kind: 'dash', pose: 'jab', name: 'Vuốt Chớp', col: '#ffd23f', vx: 17, on: 0.08, off: 0.32, dur: 0.48 }), b: m({ kind: 'rise', pose: 'upper', name: 'Cào Trăng', col: '#ffe9a0', vy: 14, vx: 4, on: 0.05, off: 0.32, up: 11 }),
    sup: sup({ kind: 'dash', pose: 'cross', name: 'Chín Mạng Một Lượt', col: '#ff7a3a', vx: 15, on: 0.2, off: 0.8, hits: 6 }) } },
  { name: 'Gấu Thép', style: 'Chậm, đòn nặng, lì đòn', hp: 124, sp: 4.5, jump: 12, pow: 1.2, moves: {
    a: m({ kind: 'slam', pose: 'smash', name: 'Dậm Đất', col: '#c08a4a', range: 3.6, on: 0.3, off: 0.45, dur: 0.75, up: 7, dmg: 15, lv: 'low' }), b: m({ kind: 'dash', pose: 'throwIt', name: 'Ôm Gấu', col: '#8ab4ff', vx: 9, on: 0.18, off: 0.45, lv: 'grab', armor: true, dmg: 17, up: 8 }),
    sup: sup({ kind: 'slam', pose: 'smash', name: 'Động Đất', col: '#ffb04a', range: 7, on: 0.45, off: 0.6, up: 14, armor: true }) } },
  { name: 'Thỏ Lò Xo', style: 'Nhảy cao, đánh từ trên xuống', hp: 94, sp: 6.2, jump: 17, pow: 0.96, moves: {
    a: m({ kind: 'leap', pose: 'kick', name: 'Cú Đá Sao Rơi', col: '#ff9ac0', vy: 11, vx: 10, on: 0.12, off: 0.7, dur: 0.75, lv: 'high' }), b: m({ kind: 'rise', pose: 'kick', name: 'Đạp Trời', col: '#ffe27a', vy: 17, vx: 2, on: 0.04, off: 0.35, up: 12 }),
    sup: sup({ kind: 'leap', pose: 'kick', name: 'Mưa Bàn Chân', col: '#ff6aa0', vy: 13, vx: 9, on: 0.15, off: 0.9, hits: 5 }) } },
  { name: 'Voi Bong Bóng', style: 'Giữ khoảng cách, khống chế', hp: 100, sp: 5.2, jump: 15.5, pow: 1, moves: {
    a: m({ kind: 'bolt', pose: 'throwIt', name: 'Bong Bóng Nặng', col: '#7ae8ff', v: 5, size: 0.62, on: 0.2, off: 0.22, stun: 0.7, dmg: 11 }), b: m({ kind: 'leap', pose: 'smash', name: 'Voi Nhún', col: '#8af07a', vy: 13, vx: 8, on: 0.2, off: 0.75, dur: 0.8, up: 6 }),
    sup: sup({ kind: 'bolt', pose: 'smash', name: 'Bong Bóng Khổng Lồ', col: '#4ad0ff', v: 6, size: 1.5, on: 0.4, off: 0.42 }) } },
  { name: 'Cáo Ảo Ảnh', style: 'Lừa đòn, vòng ra sau lưng', hp: 95, sp: 6, jump: 14, pow: 0.98, moves: {
    a: m({ kind: 'bolt', pose: 'throwIt', name: 'Lửa Hồ Ly', col: '#b07aff', v: 13, size: 0.32, on: 0.16, off: 0.18, dur: 0.46, dmg: 9 }), b: m({ kind: 'blink', pose: 'sweep', name: 'Biến Hình', col: '#d8b0ff', on: 0.24, off: 0.36, dur: 0.55, range: 1.6, dmg: 12 }),
    sup: sup({ kind: 'fan', pose: 'smash', name: 'Chín Đuôi Lửa', col: '#c05aff', v: 11, size: 0.42, on: 0.35, off: 0.37, n: 5, dmg: 13, up: 5 }) } },
  { name: 'Trâu Vô Địch', style: 'Áp lực mạnh, vật giỏi', hp: 116, sp: 5, jump: 12.5, pow: 1.1, moves: {
    a: m({ kind: 'dash', pose: 'cheer', name: 'Húc Bụng', col: '#ff9ab8', vx: 13, on: 0.12, off: 0.42, armor: true, push: 11 }), b: m({ kind: 'spin', pose: 'throwIt', name: 'Quay Chong Chóng', col: '#ffd23f', vx: 5, on: 0.1, off: 0.65, dur: 0.8, hits: 4, dmg: 18, range: 1.55 }),
    sup: sup({ kind: 'spin', pose: 'throwIt', name: 'Lốc Đai Vàng', col: '#ffc12e', vx: 7, on: 0.2, off: 1, dur: 1.15, hits: 7, range: 2, armor: true }) } },
  { name: 'Cún Thông Thái', style: 'Đánh xa, bẫy trên không', hp: 97, sp: 5.4, jump: 15, pow: 1, moves: {
    a: m({ kind: 'fan', pose: 'throwIt', name: 'Quạt Lá Cọ', col: '#6af0e0', v: 12, size: 0.24, on: 0.18, off: 0.2, n: 3, dmg: 6, stun: 0.35 }), b: m({ kind: 'rise', pose: 'cheer', name: 'Đạp Gió', col: '#bafff4', vy: 15, vx: -3, on: 0.05, off: 0.4, push: 9, up: 8 }),
    sup: sup({ kind: 'fan', pose: 'cheer', name: 'Bão Lá Cọ', col: '#3af0d8', v: 14, size: 0.3, on: 0.3, off: 0.32, n: 7, dmg: 9, up: 4 }) } },
  { name: 'Cọp Điện', style: 'Tia sét xa, đòn chính xác', hp: 108, sp: 4.8, jump: 13, pow: 1.05, moves: {
    a: m({ kind: 'bolt', pose: 'cross', name: 'Tia Xanh', col: '#5ad8ff', v: 20, size: 0.24, on: 0.26, off: 0.28, dur: 0.6, dmg: 11 }), b: m({ kind: 'slam', pose: 'smash', name: 'Nổ Tĩnh Điện', col: '#fff06a', range: 2.3, on: 0.22, off: 0.4, dur: 0.7, up: 10 }),
    sup: sup({ kind: 'bolt', pose: 'cross', name: 'Pháo Quá Tải', col: '#ff5a5a', v: 26, size: 0.9, on: 0.5, off: 0.52, dur: 1.1 }) } },
]
export const moveOf = (f: number, id: MoveId): Move => (id === 'a' || id === 'b' || id === 'sup' ? FIGHTERS[f].moves[id] : B[id])
export const ARENAS = ['roof', 'dock', 'dojo', 'lava'] as const
export type Arena = (typeof ARENAS)[number]
export const WALL = 8.4
