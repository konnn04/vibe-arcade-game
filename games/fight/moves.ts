/** Bảng đòn và võ sĩ. Khoảng cách tính bằng mét, thời gian bằng giây. */
export type MoveId = 'l1' | 'l2' | 'l3' | 'heavy' | 'low' | 'over' | 'air' | 'grab' | 'in' | 'a' | 'b' | 'c' | 'sup'
export type Kind = 'hit' | 'bolt' | 'dash' | 'rise' | 'slam' | 'spin' | 'leap' | 'blink' | 'fan' | 'carrot' | 'trap' | 'pillar' | 'counter'
export type Pose = 'jab' | 'cross' | 'upper' | 'kick' | 'sweep' | 'smash' | 'throwIt' | 'dive' | 'cheer' | 'block'
export interface Move {
  kind: Kind; pose: Pose; dur: number; /** Khoảng đòn có hiệu lực. */ on: number; off: number
  range: number; dmg: number; stun: number; push: number; /** Hất tung. */ up?: number
  /** low: phải ngồi đỡ; high: phải đứng đỡ; grab: không đỡ được. */ lv?: 'low' | 'high' | 'grab'
  cost?: number; hits?: number; vx?: number; vy?: number; armor?: boolean; name?: string; col?: string; size?: number; v?: number; n?: number
  /** Giữ Chiêu để gồng. */ hold?: boolean; /** Mòn thế đỡ thêm. */ crush?: number; /** Không thoát vật được. */ tough?: boolean; /** Luồn dưới đạn. */ under?: boolean; /** Gây giật, mất máu dần. */ shock?: boolean; /** Chỉ ra được khi đứng đất. */ ground?: boolean
}
export type Normal = Exclude<MoveId, 'a' | 'b' | 'c' | 'sup'>
export const B: Record<Normal, Move> = {
  l1: { kind: 'hit', pose: 'jab', dur: 0.24, on: 0.07, off: 0.13, range: 1.3, dmg: 4, stun: 0.3, push: 1.6, vx: 2.6 },
  l2: { kind: 'hit', pose: 'cross', dur: 0.28, on: 0.08, off: 0.15, range: 1.4, dmg: 5, stun: 0.34, push: 1.8, vx: 3.4 },
  l3: { kind: 'hit', pose: 'upper', dur: 0.46, on: 0.13, off: 0.23, range: 1.4, dmg: 8, stun: 0.5, push: 2.4, up: 8, vx: 4 },
  heavy: { kind: 'hit', pose: 'kick', dur: 0.5, on: 0.19, off: 0.29, range: 1.7, dmg: 11, stun: 0.42, push: 7, crush: 8 },
  low: { kind: 'hit', pose: 'sweep', dur: 0.5, on: 0.17, off: 0.27, range: 1.65, dmg: 8, stun: 0.6, push: 3, up: 3.5, lv: 'low' },
  over: { kind: 'hit', pose: 'smash', dur: 0.66, on: 0.32, off: 0.42, range: 1.5, dmg: 13, stun: 0.5, push: 4, lv: 'high', vx: 3, crush: 14 },
  air: { kind: 'hit', pose: 'kick', dur: 0.42, on: 0.09, off: 0.36, range: 1.45, dmg: 8, stun: 0.46, push: 1.4, lv: 'high' },
  grab: { kind: 'hit', pose: 'throwIt', dur: 0.55, on: 0.1, off: 0.19, range: 1.05, dmg: 13, stun: 0.8, push: 8, up: 6, lv: 'grab' },
  /** Vào sân khi đổi người: lao tới đá, cũng là đòn hỗ trợ. */
  in: { kind: 'hit', pose: 'kick', dur: 0.6, on: 0.12, off: 0.46, range: 1.6, dmg: 9, stun: 0.55, push: 4, up: 6, vx: 10 },
}
/** Mỗi võ sĩ là con thú nào trong bộ mẫu chung. */
export const PET = [0, 1, 3, 6, 2, 5, 4, 7, 8, 9, 10, 11]
export type Trait = 'airdash' | 'armor' | 'double' | 'reflect' | 'mirage' | 'grappler' | 'scholar' | 'shock' | 'sneak' | 'belly' | 'wall' | 'glide'
export interface Fighter { name: string; style: string; hp: number; sp: number; jump: number; pow: number; trait: Trait; tname: string; tdesc: string; moves: { a: Move; b: Move; c: Move; sup: Move } }
const m = (o: Partial<Move> & { kind: Kind; pose: Pose; name: string; col: string }): Move => ({ dur: 0.6, on: 0.15, off: 0.35, range: 1.5, dmg: 13, stun: 0.45, push: 6, cost: 25, ...o })
const sup = (o: Partial<Move> & { kind: Kind; pose: Pose; name: string; col: string }) => m({ cost: 100, dmg: 36, stun: 0.8, push: 10, up: 9, dur: 0.95, crush: 20, ...o })
export const FIGHTERS: Fighter[] = [
  { name: 'Mèo Chớp', style: 'Nhanh, áp sát liên tục', hp: 96, sp: 6.6, jump: 14, pow: 0.96, trait: 'airdash', tname: 'Lướt không', tdesc: 'Gạt hai lần khi đang nhảy để lướt giữa trời', moves: {
    a: m({ kind: 'dash', pose: 'jab', name: 'Vuốt Chớp', col: '#ffd23f', vx: 17, on: 0.08, off: 0.32, dur: 0.48 }), b: m({ kind: 'rise', pose: 'upper', name: 'Cào Trăng', col: '#ffe9a0', vy: 14, vx: 4, on: 0.05, off: 0.32, up: 11 }),
    c: m({ kind: 'dash', pose: 'sweep', name: 'Trượt Bụng', col: '#ffb46a', vx: 13, on: 0.1, off: 0.4, dur: 0.62, lv: 'low', under: true, dmg: 10, up: 5, ground: true }),
    sup: sup({ kind: 'dash', pose: 'cross', name: 'Chín Mạng Một Lượt', col: '#ff7a3a', vx: 15, on: 0.2, off: 0.8, hits: 6 }) } },
  { name: 'Gấu Thép', style: 'Chậm, đòn nặng, lì đòn', hp: 110, sp: 4.5, jump: 12, pow: 1.02, trait: 'armor', tname: 'Lông dày', tdesc: 'Đang ra đòn Đá thì chịu được một cú đánh mà không khựng', moves: {
    a: m({ kind: 'slam', pose: 'smash', name: 'Dậm Đất', col: '#c08a4a', range: 3, on: 0.34, off: 0.49, dur: 0.82, up: 7, dmg: 13, lv: 'low', hold: true, ground: true }), b: m({ kind: 'dash', pose: 'throwIt', name: 'Ôm Gấu', col: '#8ab4ff', vx: 9, on: 0.18, off: 0.45, lv: 'grab', armor: true, dmg: 17, up: 8, ground: true }),
    c: m({ kind: 'hit', pose: 'cheer', name: 'Gầm Rừng', col: '#ff8a5a', range: 2.5, on: 0.22, off: 0.34, dur: 0.66, dmg: 8, push: 13, crush: 48, stun: 0.5 }),
    sup: sup({ kind: 'slam', pose: 'smash', name: 'Động Đất', col: '#ffb04a', range: 7, on: 0.45, off: 0.6, up: 14, armor: true, ground: true }) } },
  { name: 'Thỏ Lò Xo', style: 'Nhảy cao, đánh từ trên xuống', hp: 104, sp: 6.2, jump: 16, pow: 1.11, trait: 'double', tname: 'Nhảy đúp', tdesc: 'Đang trên không gạt lên lần nữa để nhảy tiếp', moves: {
    a: m({ kind: 'leap', pose: 'kick', name: 'Cú Đá Sao Rơi', col: '#ff9ac0', vy: 11, vx: 10, on: 0.12, off: 0.7, dur: 0.75, lv: 'high' }), b: m({ kind: 'rise', pose: 'kick', name: 'Đạp Trời', col: '#ffe27a', vy: 17, vx: 2, on: 0.04, off: 0.35, up: 12 }),
    c: m({ kind: 'carrot', pose: 'throwIt', name: 'Ném Cà Rốt', col: '#ff8a2a', v: 8, size: 0.26, on: 0.14, off: 0.16, dur: 0.44, dmg: 9 }),
    sup: sup({ kind: 'leap', pose: 'kick', name: 'Mưa Bàn Chân', col: '#ff6aa0', vy: 13, vx: 9, on: 0.15, off: 0.9, hits: 5 }) } },
  { name: 'Voi Bong Bóng', style: 'Giữ khoảng cách, khống chế', hp: 109, sp: 5.2, jump: 15.5, pow: 1.11, trait: 'reflect', tname: 'Vòi đánh bóng', tdesc: 'Đòn Đá đánh bật đạn bay ngược về đối thủ', moves: {
    a: m({ kind: 'bolt', pose: 'throwIt', name: 'Bong Bóng Nặng', col: '#7ae8ff', v: 5, size: 0.55, on: 0.2, off: 0.22, stun: 0.7, dmg: 11, hold: true }), b: m({ kind: 'leap', pose: 'smash', name: 'Voi Nhún', col: '#8af07a', vy: 13, vx: 8, on: 0.2, off: 0.75, dur: 0.8, up: 6 }),
    c: m({ kind: 'hit', pose: 'throwIt', name: 'Vòi Rồng', col: '#5ab8ff', range: 3, on: 0.16, off: 0.56, dur: 0.78, hits: 4, dmg: 12, stun: 0.34, push: 9 }),
    sup: sup({ kind: 'bolt', pose: 'smash', name: 'Bong Bóng Khổng Lồ', col: '#4ad0ff', v: 6, size: 1.5, on: 0.4, off: 0.42 }) } },
  { name: 'Cáo Ảo Ảnh', style: 'Lừa đòn, vòng ra sau lưng', hp: 104, sp: 6, jump: 14, pow: 1.08, trait: 'mirage', tname: 'Bước ảo', tdesc: 'Gạt lùi hai lần: lùi nhanh và hoàn toàn né đòn', moves: {
    a: m({ kind: 'bolt', pose: 'throwIt', name: 'Lửa Hồ Ly', col: '#b07aff', v: 13, size: 0.32, on: 0.16, off: 0.18, dur: 0.46, dmg: 9 }), b: m({ kind: 'blink', pose: 'sweep', name: 'Biến Hình', col: '#d8b0ff', on: 0.24, off: 0.36, dur: 0.55, range: 1.6, dmg: 12 }),
    c: m({ kind: 'counter', pose: 'block', name: 'Thế Phản Đòn', col: '#ff6ad8', on: 0.04, off: 0.5, dur: 0.72, dmg: 18, up: 9, stun: 0.7, push: 5, ground: true }),
    sup: sup({ kind: 'fan', pose: 'smash', name: 'Chín Đuôi Lửa', col: '#c05aff', v: 11, size: 0.42, on: 0.35, off: 0.37, n: 5, dmg: 13, up: 5 }) } },
  { name: 'Trâu Vô Địch', style: 'Áp lực mạnh, vật giỏi', hp: 98, sp: 5, jump: 12.5, pow: 0.93, trait: 'grappler', tname: 'Đô vật', tdesc: 'Vật xa tay hơn và đau hơn', moves: {
    a: m({ kind: 'dash', pose: 'cheer', name: 'Húc Bụng', col: '#ff9ab8', vx: 13, on: 0.12, off: 0.42, armor: true, push: 11, ground: true }), b: m({ kind: 'spin', pose: 'throwIt', name: 'Quay Chong Chóng', col: '#ffd23f', vx: 5, on: 0.1, off: 0.65, dur: 0.8, hits: 4, dmg: 18, range: 1.55 }),
    c: m({ kind: 'hit', pose: 'throwIt', name: 'Quật Đai', col: '#ff4a4a', range: 1.5, on: 0.2, off: 0.32, dur: 0.8, dmg: 22, up: 11, stun: 0.9, push: 6, lv: 'grab', tough: true, vx: 4, ground: true }),
    sup: sup({ kind: 'spin', pose: 'throwIt', name: 'Lốc Đai Vàng', col: '#ffc12e', vx: 7, on: 0.2, off: 1, dur: 1.15, hits: 7, range: 2, armor: true }) } },
  { name: 'Cún Thông Thái', style: 'Đánh xa, gài bẫy', hp: 98, sp: 5.4, jump: 15, pow: 1, trait: 'scholar', tname: 'Học lỏm', tdesc: 'Nộ đầy nhanh hơn một phần ba', moves: {
    a: m({ kind: 'fan', pose: 'throwIt', name: 'Quạt Lá Cọ', col: '#6af0e0', v: 12, size: 0.24, on: 0.18, off: 0.2, n: 3, dmg: 6, stun: 0.35 }), b: m({ kind: 'rise', pose: 'cheer', name: 'Đạp Gió', col: '#bafff4', vy: 15, vx: -3, on: 0.05, off: 0.4, push: 9, up: 8 }),
    c: m({ kind: 'trap', pose: 'sweep', name: 'Bẫy Xương', col: '#f4ecd0', size: 0.34, on: 0.16, off: 0.18, dur: 0.42, dmg: 10, stun: 0.9, up: 5, lv: 'low', ground: true }),
    sup: sup({ kind: 'fan', pose: 'cheer', name: 'Bão Lá Cọ', col: '#3af0d8', v: 14, size: 0.3, on: 0.3, off: 0.32, n: 7, dmg: 9, up: 4 }) } },
  { name: 'Cọp Điện', style: 'Sấm sét xa, đòn chính xác', hp: 112, sp: 4.8, jump: 13, pow: 1.11, trait: 'shock', tname: 'Nhiễm điện', tdesc: 'Chiêu trúng làm đối thủ giật và mất máu dần', moves: {
    a: m({ kind: 'bolt', pose: 'cross', name: 'Tia Xanh', col: '#5ad8ff', v: 20, size: 0.24, on: 0.26, off: 0.28, dur: 0.6, dmg: 10, hold: true, shock: true }), b: m({ kind: 'slam', pose: 'smash', name: 'Nổ Tĩnh Điện', col: '#fff06a', range: 2.3, on: 0.22, off: 0.4, dur: 0.7, up: 10, shock: true, ground: true }),
    c: m({ kind: 'pillar', pose: 'cheer', name: 'Cột Sét', col: '#c8f0ff', size: 0.55, on: 0.2, off: 0.22, dur: 0.62, dmg: 11, stun: 0.6, up: 6, shock: true }),
    sup: sup({ kind: 'bolt', pose: 'cross', name: 'Pháo Quá Tải', col: '#ff5a5a', v: 26, size: 0.9, on: 0.5, off: 0.52, dur: 1.1, shock: true }) } },
  { name: 'Chuột Xẹt', style: 'Nhỏ, luồn lách, gài bẫy', hp: 96, sp: 6.8, jump: 14.5, pow: 0.98, trait: 'sneak', tname: 'Luồn lách', tdesc: 'Lướt tới thì chui qua chân đối thủ ra sau lưng', moves: {
    a: m({ kind: 'dash', pose: 'jab', name: 'Cắn Trộm', col: '#ffd86a', vx: 14, on: 0.07, off: 0.34, dur: 0.5, hits: 3, dmg: 13 }), b: m({ kind: 'leap', pose: 'kick', name: 'Nhảy Bàn', col: '#ffe9a0', vy: 10, vx: 9, on: 0.1, off: 0.6, dur: 0.68, lv: 'high', dmg: 11 }),
    c: m({ kind: 'trap', pose: 'sweep', name: 'Bẫy Phô Mai', col: '#ffc12e', size: 0.36, on: 0.14, off: 0.16, dur: 0.38, dmg: 10, stun: 0.9, up: 5, lv: 'low', ground: true }),
    sup: sup({ kind: 'dash', pose: 'cross', name: 'Bầy Chuột Tràn Qua', col: '#ffd23f', vx: 12, on: 0.2, off: 0.95, dur: 1.1, hits: 8 }) } },
  { name: 'Heo Ú', style: 'Tròn, lì, đỡ rất lâu vỡ', hp: 112, sp: 4.9, jump: 12.5, pow: 0.98, trait: 'belly', tname: 'Bụng mỡ', tdesc: 'Thế đỡ mòn chậm gần một nửa', moves: {
    a: m({ kind: 'spin', pose: 'dive', name: 'Lăn Tròn', col: '#ff9ab8', vx: 10, on: 0.12, off: 0.55, dur: 0.72, hits: 3, dmg: 14, range: 1.35, push: 8, ground: true }), b: m({ kind: 'leap', pose: 'smash', name: 'Nhảy Đè', col: '#ffb8c8', vy: 13, vx: 6, on: 0.16, off: 0.78, dur: 0.86, lv: 'high', dmg: 15, crush: 20 }),
    c: m({ kind: 'hit', pose: 'cheer', name: 'Ợ Hơi', col: '#a8e06a', range: 2.7, on: 0.2, off: 0.5, dur: 0.74, hits: 3, dmg: 10, push: 11, crush: 24 }),
    sup: sup({ kind: 'slam', pose: 'smash', name: 'Thiên Thạch Heo', col: '#ff7a4a', range: 6.5, on: 0.45, off: 0.62, up: 13, armor: true, ground: true }) } },
  { name: 'Khỉ Gậy', style: 'Tầm với dài, nhảy nhót khắp sân', hp: 103, sp: 6.1, jump: 15.2, pow: 1, trait: 'wall', tname: 'Bật tường', tdesc: 'Đang nhảy sát mép sân, gạt lên để bật tường', moves: {
    a: m({ kind: 'hit', pose: 'cross', name: 'Gậy Như Ý', col: '#ffc12e', range: 3.3, on: 0.2, off: 0.32, dur: 0.6, dmg: 12, push: 7 }), b: m({ kind: 'rise', pose: 'upper', name: 'Cân Đẩu Vân', col: '#fff0a8', vy: 15, vx: 4, on: 0.05, off: 0.36, up: 11 }),
    c: m({ kind: 'carrot', pose: 'throwIt', name: 'Vỏ Chuối', col: '#ffe14a', v: 6.5, size: 0.28, on: 0.14, off: 0.16, dur: 0.44, dmg: 7, lv: 'low', stun: 0.75, up: 5 }),
    sup: sup({ kind: 'spin', pose: 'throwIt', name: 'Đại Náo Võ Đài', col: '#ffb01e', vx: 6, on: 0.2, off: 1, dur: 1.15, hits: 8, range: 2.4 }) } },
  { name: 'Gà Chọi', style: 'Đá liên tục, lơ lửng trên không', hp: 100, sp: 6.3, jump: 15, pow: 1, trait: 'glide', tname: 'Vỗ cánh', tdesc: 'Giữ cần lên khi đang rơi để đáp thật chậm', moves: {
    a: m({ kind: 'dash', pose: 'kick', name: 'Cựa Sắt', col: '#ff5a3a', vx: 14, on: 0.1, off: 0.36, dur: 0.54, hits: 2, dmg: 14 }), b: m({ kind: 'rise', pose: 'kick', name: 'Đá Song Phi', col: '#ffb46a', vy: 14, vx: 3, on: 0.05, off: 0.4, hits: 2, up: 10 }),
    c: m({ kind: 'bolt', pose: 'cheer', name: 'Tiếng Gáy', col: '#ffe27a', v: 9, size: 0.5, on: 0.2, off: 0.22, dur: 0.56, dmg: 9, push: 10, crush: 26 }),
    sup: sup({ kind: 'fan', pose: 'cheer', name: 'Bình Minh Rực Lửa', col: '#ff8a2a', v: 13, size: 0.4, on: 0.35, off: 0.37, n: 6, dmg: 10, up: 5 }) } },
]
export const moveOf = (f: number, id: MoveId): Move => (id === 'a' || id === 'b' || id === 'c' || id === 'sup' ? FIGHTERS[f].moves[id] : B[id])
/** Thử thách liên hoàn của từng con: đánh đúng thứ tự trong một chuỗi. */
export const COMBOS: MoveId[][][] = [
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'l2', 'l3', 'b'], ['l1', 'a', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'c'], ['l1', 'heavy', 'a'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'low', 'b'], ['air', 'l1', 'l2'], ['l1', 'l2', 'b', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'c'], ['air', 'l1', 'low'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'heavy', 'b'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'heavy', 'a'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'l2', 'l3', 'b'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'heavy', 'a'], ['l1', 'l2', 'a'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'heavy', 'a'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'c'], ['l1', 'heavy', 'c'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'heavy', 'a'], ['l1', 'l2', 'l3', 'b'], ['l1', 'l2', 'l3', 'sup']],
  [['l1', 'l2', 'l3'], ['l1', 'l2', 'a'], ['l1', 'l2', 'l3', 'b'], ['l1', 'l2', 'l3', 'sup']],
]
export const INPUT: Record<MoveId, string> = { l1: 'Đấm', l2: 'Đấm', l3: 'Đấm', heavy: 'Đá', low: 'Xuống + Đá', over: 'Tiến + Đá', air: 'Đá trên không', grab: 'Đỡ + Đấm', in: 'Đổi', a: 'Chiêu', b: 'Tiến + Chiêu', c: 'Lùi + Chiêu', sup: 'Xuống + Chiêu' }
/** Danh hiệu theo độ thành thạo từng con, và màu lông mở dần. */
export const TITLES: [number, string][] = [[0, 'Tập sự'], [6, 'Môn sinh'], [18, 'Cao thủ'], [40, 'Võ sư'], [80, 'Huyền thoại']]
export const SKINS: [number, string, string][] = [[0, 'Màu của bạn', ''], [4, 'Bạc', '#c8d4e8'], [14, 'Than đêm', '#3a3454'], [30, 'Vàng ròng', '#ffc12e']]
export const titleOf = (xp: number) => TITLES.reduce((a, [n, t]) => (xp >= n ? t : a), TITLES[0][1])
export const ARENAS = ['roof', 'dock', 'dojo', 'lava'] as const
export type Arena = (typeof ARENAS)[number]
export const WALL = 8.4
