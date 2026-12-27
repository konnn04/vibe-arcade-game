import type { BulName } from './pat'
/** Quái và trùm mô tả bằng số liệu: cách đi và danh sách đòn. Đòn nào cũng có thời gian báo trước (w). */
export type Move = 'chase' | 'keep' | 'strafe' | 'hop' | 'fly' | 'still' | 'flee' | 'crab'
export type ActKind = 'ring' | 'aim' | 'dash' | 'jump' | 'lob' | 'snipe' | 'spiral' | 'spawn' | 'spray' | 'blink' | 'buff' | 'heal' | 'swing' | 'burst' | 'hide' | 'pulse' | 'rain' | 'flower' | 'sweepline' | 'beams' | 'orbs' | 'quakes' | 'safe' | 'split' | 'trail' | 'maze' | 'chain'
export interface Act { a: ActKind; /** Báo trước. */ w: number; /** Nghỉ. */ cd: number; /** Tầm dùng. */ rg?: number; n?: number; arc?: number; b?: BulName; sp?: number; acc?: number; cv?: number; rep?: number; gap?: number; off?: number; d?: number; r?: number; dur?: number; k?: string; el?: 'fire' | 'ice' | 'bane' | ''; life?: number }
export interface Foe { id: string; name: string; /** Chương 0..4, 5 là khách lạ gặp ở mọi nơi. */ th: number; cost: number; hp: number; sp: number; r: number; mv: Move; want?: number; d?: number; acts: Act[]; /** Chỉ chịu đòn từ sau lưng hay khi hở. */ guard?: boolean; float?: boolean; die?: Act; kb?: number; h?: number; boss?: boolean }
const f = (id: string, name: string, th: number, cost: number, hp: number, sp: number, r: number, mv: Move, acts: Act[], o: Partial<Foe> = {}): Foe => ({ id, name, th, cost, hp, sp, r, mv, acts, d: 1, kb: 1, h: r * 2.4, ...o })
export const FOES: Foe[] = [
  // Hang Phong Nha
  f('bat', 'Dơi Vải', 0, 1, 14, 3.6, 0.42, 'fly', [{ a: 'dash', w: 0.45, cd: 2.2, rg: 6, sp: 11, dur: 0.45 }], { float: true, kb: 1.6 }),
  f('gecko', 'Tắc Kè Đá', 0, 2, 22, 2.4, 0.45, 'keep', [{ a: 'aim', w: 0.45, cd: 2.4, rg: 11, n: 1, b: 'orb', sp: 7, rep: 3, gap: 0.14 }], { want: 6.5 }),
  f('mush', 'Nấm Bụi', 0, 2, 26, 1.1, 0.5, 'chase', [{ a: 'ring', w: 0.7, cd: 3, rg: 9, n: 10, b: 'orb', sp: 4 }], { want: 4 }),
  f('snail', 'Ốc Đá', 0, 3, 46, 1.2, 0.6, 'chase', [{ a: 'ring', w: 0.8, cd: 3.6, rg: 10, n: 8, b: 'curl', sp: 4.5, cv: 0.9, rep: 2, gap: 0.3 }], { guard: true, kb: 0.3 }),
  f('stala', 'Bù Nhìn Thạch Nhũ', 0, 3, 34, 1.5, 0.55, 'keep', [{ a: 'rain', w: 1, cd: 3.4, rg: 13, n: 3, r: 1.3, d: 2 }], { want: 8 }),
  f('roller', 'Đá Lăn', 0, 3, 40, 1.8, 0.6, 'chase', [{ a: 'dash', w: 0.75, cd: 3, rg: 12, sp: 13, dur: 1.1, rep: 2 }], { d: 2, kb: 0.3 }),
  // Rừng Tre Ma
  f('shoot', 'Măng Nhảy', 1, 2, 24, 0, 0.48, 'hop', [{ a: 'jump', w: 0.4, cd: 1.5, rg: 14, r: 1.5, dur: 0.55, d: 1 }], {}),
  f('ghost', 'Ma Lồng Đèn', 1, 3, 26, 1.7, 0.5, 'fly', [{ a: 'spiral', w: 0.6, cd: 3.6, rg: 11, n: 16, gap: 0.07, arc: 0.5, b: 'orb', sp: 4.6 }], { float: true, want: 5 }),
  f('archer', 'Bù Nhìn Cung', 1, 3, 26, 2, 0.48, 'keep', [{ a: 'snipe', w: 1, cd: 3, rg: 18, b: 'dart', sp: 18, d: 2 }], { want: 10 }),
  f('boar', 'Heo Rơm', 1, 3, 48, 2.2, 0.62, 'chase', [{ a: 'dash', w: 0.65, cd: 2.8, rg: 10, sp: 14, dur: 0.75 }], { d: 2, kb: 0.4 }),
  f('hive', 'Tổ Ong Đất', 1, 4, 52, 0.7, 0.68, 'keep', [{ a: 'spawn', w: 0.8, cd: 4.4, rg: 20, n: 2, k: 'wasp' }], { want: 8, kb: 0.2 }),
  f('wasp', 'Ong Rơm', 1, 1, 7, 4.6, 0.3, 'fly', [{ a: 'dash', w: 0.35, cd: 1.6, rg: 4.5, sp: 12, dur: 0.35 }], { float: true, kb: 2 }),
  // Lăng Đất Nung
  f('jar', 'Hũ Ma', 2, 2, 28, 0, 0.5, 'still', [{ a: 'aim', w: 0.5, cd: 2.6, rg: 14, n: 5, arc: 0.8, b: 'orb', sp: 6.5 }, { a: 'hide', w: 0.1, cd: 4, rg: 30, dur: 1.6 }], {}),
  f('soldier', 'Lính Khiên', 2, 3, 44, 2.2, 0.55, 'chase', [{ a: 'swing', w: 0.5, cd: 1.6, rg: 2.4, r: 2.6, arc: 1.4, d: 2 }], { guard: true, kb: 0.4 }),
  f('cross', 'Nỏ Đất', 2, 3, 32, 1.9, 0.5, 'keep', [{ a: 'aim', w: 0.6, cd: 2.8, rg: 14, n: 5, arc: 0.7, b: 'dart', sp: 9, rep: 2, gap: 0.35 }], { want: 8 }),
  f('mask', 'Mặt Nạ Tuồng', 2, 3, 30, 1.6, 0.5, 'fly', [{ a: 'blink', w: 0.4, cd: 3.2, rg: 20, n: 12, b: 'dia', sp: 5.5 }], { float: true, want: 6 }),
  f('drum', 'Quân Trống', 2, 3, 38, 1.8, 0.55, 'keep', [{ a: 'buff', w: 0.8, cd: 5, rg: 20, r: 9, dur: 4 }], { want: 10 }),
  f('scarab', 'Bọ Hung Gốm', 2, 3, 40, 2, 0.58, 'strafe', [{ a: 'aim', w: 0.6, cd: 3, rg: 12, n: 1, b: 'big', sp: 5.5 }, { a: 'dash', w: 0.6, cd: 5, rg: 6, sp: 11, dur: 0.6 }], { want: 6, d: 2, kb: 0.5 }),
  // Lò Rèn
  f('imp', 'Tàn Lửa', 3, 1, 18, 3.8, 0.38, 'chase', [{ a: 'trail', w: 0.05, cd: 0.7, rg: 30, r: 0.8, dur: 2.2, el: 'fire' }], { die: { a: 'burst', w: 0, cd: 0, r: 1.6, d: 1, el: 'fire' } }),
  f('bellow', 'Ống Bễ', 3, 4, 50, 1.5, 0.62, 'chase', [{ a: 'spray', w: 0.7, cd: 3, rg: 6, n: 20, arc: 0.6, b: 'ember', sp: 7.5, dur: 1.3 }], { kb: 0.4, want: 4 }),
  f('smith', 'Thợ Búa', 3, 4, 66, 1.8, 0.68, 'chase', [{ a: 'pulse', w: 0.75, cd: 2.8, rg: 3.4, r: 3, d: 2, n: 14, b: 'orb', sp: 5 }], { d: 2, kb: 0.2 }),
  f('pot', 'Nồi Đồng', 3, 3, 40, 0.8, 0.62, 'still', [{ a: 'lob', w: 0.55, cd: 2.4, rg: 18, n: 2, r: 1.5, d: 2, el: 'fire' }], { kb: 0.1 }),
  f('anvil', 'Đe Lửa', 3, 5, 90, 0.9, 0.75, 'chase', [{ a: 'flower', w: 0.8, cd: 3.4, rg: 14, n: 4, b: 'orb', sp: 5, rep: 9, gap: 0.16, off: 0.18 }], { kb: 0, d: 2 }),
  // Thủy Cung
  f('jelly', 'Sứa Đèn', 4, 2, 32, 1.4, 0.52, 'fly', [{ a: 'pulse', w: 0.7, cd: 2.6, rg: 5, r: 2.7, d: 1 }, { a: 'ring', w: 0.6, cd: 4, rg: 12, n: 6, b: 'wob', sp: 4.6, cv: 0.9 }], { float: true, want: 2 }),
  f('crab', 'Cua Lính', 4, 3, 48, 3, 0.6, 'crab', [{ a: 'aim', w: 0.45, cd: 1.9, rg: 12, n: 2, arc: 0.5, b: 'pearl', sp: 6.5 }], { want: 6, kb: 0.4 }),
  f('puffer', 'Cá Nóc', 4, 3, 42, 1.8, 0.55, 'fly', [{ a: 'ring', w: 0.9, cd: 3.2, rg: 8, n: 18, b: 'dart', sp: 6 }], { float: true, want: 3.5, die: { a: 'ring', w: 0, cd: 0, n: 8, b: 'dart', sp: 5 } }),
  f('squid', 'Mực Tàu', 4, 4, 48, 2, 0.58, 'keep', [{ a: 'aim', w: 0.6, cd: 2.8, rg: 14, n: 5, arc: 0.9, b: 'wob', sp: 6, cv: 0.7, rep: 2, gap: 0.4 }], { want: 7, float: true }),
  f('eel', 'Cá Chình Điện', 4, 4, 46, 2.4, 0.5, 'strafe', [{ a: 'dash', w: 0.45, cd: 2.8, rg: 12, sp: 17, dur: 0.4, rep: 3, n: 4, b: 'dia' }], { want: 6, d: 2, float: true }),
  f('clam', 'Trai Ngọc', 4, 4, 60, 0, 0.68, 'still', [{ a: 'aim', w: 0.7, cd: 3, rg: 18, n: 3, arc: 0.4, b: 'pearl', sp: 8, rep: 2, gap: 0.3 }, { a: 'hide', w: 0.1, cd: 5, rg: 30, dur: 2 }], { kb: 0 }),
  // Khách lạ
  f('mimic', 'Rương Răng Cưa', 5, 5, 70, 3.4, 0.62, 'chase', [{ a: 'jump', w: 0.5, cd: 2.2, rg: 9, r: 1.8, dur: 0.5, d: 2 }, { a: 'aim', w: 0.5, cd: 2.6, rg: 12, n: 7, arc: 1.2, b: 'star', sp: 6.5 }], { d: 2, kb: 0.4 }),
  f('rat', 'Chuột Vác Vàng', 5, 2, 60, 4.8, 0.45, 'flee', [], { d: 0, kb: 0.6 }),
]
export const FI = Object.fromEntries(FOES.map((q, i) => [q.id, i])) as Record<string, number>
export const ELITES = ['nhanh', 'day', 'chia', 'lua', 'bang', 'hut'] as const
export const ELITE_NAME = ['Lanh Lẹ', 'Bọc Đồng', 'Phân Thân', 'Rực Lửa', 'Giá Băng', 'Hút Máu'], ELITE_COL = ['#ffe14a', '#c8d0e0', '#d88aff', '#ff7a2a', '#7ad8ff', '#ff4a6a']

/** Trùm: mỗi giai đoạn một bộ đòn, máu tụt thì đổi. */
export interface Boss extends Foe { title: string; ph: Act[][] }
const b = (id: string, name: string, title: string, th: number, hp: number, sp: number, r: number, mv: Move, ph: Act[][], o: Partial<Boss> = {}): Boss => ({ ...f(id, name, th, 0, hp, sp, r, mv, []), title, ph, kb: 0, d: 2, boss: true, h: r * 2, ...o })
export const BOSSES: Boss[] = [
  b('kingbat', 'Chúa Dơi Rách', 'Cánh vá trăm mảnh', 0, 560, 2.6, 1.3, 'fly', [
    [{ a: 'aim', w: 0.6, cd: 1.3, n: 5, arc: 0.9, b: 'orb', sp: 6.5, rep: 3, gap: 0.35 }, { a: 'dash', w: 0.8, cd: 1.4, sp: 15, dur: 0.8, n: 6, b: 'orb' }, { a: 'spawn', w: 0.8, cd: 1.5, n: 3, k: 'bat' }],
    [{ a: 'flower', w: 0.7, cd: 1.4, n: 5, b: 'curl', sp: 5, cv: 0.55, rep: 10, gap: 0.17, off: 0.21 }, { a: 'dash', w: 0.65, cd: 0.8, sp: 17, dur: 0.75, rep: 3, n: 8, b: 'orb' }, { a: 'rain', w: 1, cd: 1.3, n: 9, r: 1.500, d: 2 }],
    [{ a: 'ring', w: 0.7, cd: 1.1, n: 24, b: 'swirl', sp: 4.200, cv: 0.35, rep: 3, gap: 0.55 }, { a: 'dash', w: 0.55, cd: 0.6, sp: 19, dur: 0.7, rep: 4, n: 10, b: 'orb' }, { a: 'spawn', w: 0.7, cd: 1, n: 4, k: 'bat' }]], { float: true }),
  b('toad', 'Cóc Kiện Trời', 'Nghiến răng thì trời đổ mưa', 0, 640, 0, 1.500, 'hop', [
    [{ a: 'jump', w: 0.6, cd: 0.9, r: 2.8, dur: 0.75, d: 2, n: 14, b: 'orb', sp: 5.500 }, { a: 'aim', w: 0.7, cd: 1.3, n: 7, arc: 1.1, b: 'pearl', sp: 6 }, { a: 'spray', w: 0.8, cd: 1.3, n: 26, arc: 1.3, b: 'wob', sp: 6, dur: 1.4 }],
    [{ a: 'rain', w: 1, cd: 1, n: 14, r: 1.300, d: 2, rep: 2 }, { a: 'jump', w: 0.5, cd: 0.6, r: 3, dur: 0.7, d: 2, n: 18, b: 'orb', sp: 5.500, rep: 2 }, { a: 'orbs', w: 0.8, cd: 1.500, n: 4, sp: 4 }],
    [{ a: 'jump', w: 0.4, cd: 0.6, r: 3.200, dur: 0.6, d: 2, n: 20, b: 'orb', sp: 6, rep: 3 }, { a: 'flower', w: 0.8, cd: 1.200, n: 6, b: 'wob', sp: 5, cv: 0.8, rep: 9, gap: 0.2, off: 0.3 }, { a: 'safe', w: 2.600, cd: 1.500, n: 3, r: 3, d: 4 }]]),
  b('tree', 'Mộc Tinh Già', 'Nghìn năm không ai tưới', 1, 760, 0, 1.700, 'still', [
    [{ a: 'maze', w: 0.8, cd: 1.500, n: 3, b: 'leafF', sp: 4.500, rep: 3, gap: 0.8 }, { a: 'chain', w: 0.8, cd: 1.200, n: 7, r: 1.300, d: 2 }, { a: 'ring', w: 0.6, cd: 1.200, n: 20, b: 'orb', sp: 5, rep: 2, gap: 0.4, off: 0.16 }],
    [{ a: 'beams', w: 1, cd: 1.400, n: 3, dur: 4.500, cv: 0.42, d: 2 }, { a: 'spawn', w: 0.8, cd: 1.200, n: 3, k: 'shoot' }, { a: 'flower', w: 0.7, cd: 1.200, n: 6, b: 'leafF', sp: 5, cv: 0.6, rep: 10, gap: 0.2, off: 0.17 }],
    [{ a: 'beams', w: 0.9, cd: 1, n: 4, dur: 5, cv: -0.5, d: 2 }, { a: 'chain', w: 0.7, cd: 0.8, n: 9, r: 1.400, d: 2, rep: 3 }, { a: 'flower', w: 0.6, cd: 1, n: 8, b: 'swirl', sp: 4.500, cv: 0.5, rep: 10, gap: 0.22, off: 0.2 }]]),
  b('tiger', 'Hổ Giấy Trung Thu', 'Bụng thắp nến, miệng phun tro', 1, 700, 3, 1.500, 'strafe', [
    [{ a: 'dash', w: 0.7, cd: 0.8, sp: 18, dur: 0.65, rep: 2, n: 0 }, { a: 'swing', w: 0.6, cd: 1, r: 4.500, arc: 2.200, d: 2, n: 9, b: 'orb', sp: 7 }, { a: 'spray', w: 0.8, cd: 1.200, n: 30, arc: 0.8, b: 'ember', sp: 8, dur: 1.500 }],
    [{ a: 'dash', w: 0.55, cd: 0.6, sp: 20, dur: 0.6, rep: 4, n: 6, b: 'dia' }, { a: 'spiral', w: 0.7, cd: 1.200, n: 30, gap: 0.06, arc: 0.42, b: 'ember', sp: 6 }, { a: 'orbs', w: 0.7, cd: 1.200, n: 5, sp: 4.500 }],
    [{ a: 'jump', w: 0.5, cd: 0.5, r: 3.200, dur: 0.6, d: 3, n: 20, b: 'ember', sp: 6, rep: 3 }, { a: 'dash', w: 0.45, cd: 0.6, sp: 21, dur: 0.55, rep: 5, n: 8, b: 'dia' }, { a: 'sweepline', w: 0.9, cd: 1.200, n: 22, b: 'ember', sp: 5.500, rep: 3, gap: 1 }]], { want: 6 }),
  b('general', 'Tướng Quân Đất Nung', 'Canh lăng quên cả giờ tan ca', 2, 980, 2.200, 1.500, 'chase', [
    [{ a: 'swing', w: 0.6, cd: 0.9, r: 4.500, arc: 2.400, d: 2, n: 11, b: 'dia', sp: 7 }, { a: 'sweepline', w: 0.9, cd: 1.200, n: 22, b: 'dart', sp: 6, rep: 2, gap: 1 }, { a: 'spawn', w: 0.8, cd: 1.200, n: 2, k: 'soldier' }],
    [{ a: 'quakes', w: 0.8, cd: 1.200, n: 4, r: 2.200, d: 2 }, { a: 'dash', w: 0.7, cd: 0.8, sp: 16, dur: 0.8, rep: 2, n: 10, b: 'dart' }, { a: 'flower', w: 0.7, cd: 1.200, n: 4, b: 'dia', sp: 6, rep: 14, gap: 0.12, off: 0.13 }],
    [{ a: 'sweepline', w: 0.7, cd: 0.8, n: 24, b: 'dart', sp: 6.500, rep: 4, gap: 0.8 }, { a: 'swing', w: 0.5, cd: 0.6, r: 5, arc: 2.600, d: 3, n: 15, b: 'dia', sp: 8, rep: 2 }, { a: 'spawn', w: 0.7, cd: 1, n: 3, k: 'cross' }]], { want: 2 }),
  b('furnace', 'Lò Rèn Nổi Giận', 'Đói than ba trăm năm', 3, 1150, 0.9, 1.800, 'chase', [
    [{ a: 'spray', w: 0.9, cd: 1.200, n: 30, arc: 1, b: 'ember', sp: 8, dur: 2 }, { a: 'lob', w: 0.7, cd: 1, n: 6, r: 1.700, d: 2, el: 'fire' }, { a: 'ring', w: 0.7, cd: 1, n: 26, b: 'orb', sp: 5, rep: 3, gap: 0.45, off: 0.12 }],
    [{ a: 'beams', w: 1, cd: 1.200, n: 2, dur: 5, cv: 0.65, d: 3 }, { a: 'lob', w: 0.6, cd: 0.9, n: 9, r: 1.700, d: 2, el: 'fire' }, { a: 'spawn', w: 0.8, cd: 1, n: 4, k: 'imp' }],
    [{ a: 'safe', w: 2.400, cd: 1.200, n: 3, r: 2.800, d: 5 }, { a: 'flower', w: 0.7, cd: 1, n: 7, b: 'curl', sp: 5.500, cv: 0.5, rep: 13, gap: 0.17, off: 0.23 }, { a: 'beams', w: 0.9, cd: 1, n: 3, dur: 5, cv: -0.6, d: 3 }]], { want: 3 }),
  b('fish', 'Ngư Tinh', 'Nuốt thuyền như ăn bánh', 4, 1350, 2.800, 1.700, 'strafe', [
    [{ a: 'dash', w: 0.7, cd: 0.8, sp: 18, dur: 0.8, rep: 2, n: 10, b: 'pearl' }, { a: 'orbs', w: 0.7, cd: 1.200, n: 6, sp: 4.500 }, { a: 'flower', w: 0.7, cd: 1.200, n: 5, b: 'wob', sp: 5.500, cv: 0.9, rep: 12, gap: 0.18, off: 0.2 }],
    [{ a: 'maze', w: 0.8, cd: 1.200, n: 4, b: 'curl', sp: 5, rep: 4, gap: 0.7 }, { a: 'safe', w: 2.500, cd: 1.200, n: 3, r: 2.800, d: 5 }, { a: 'spawn', w: 0.8, cd: 1, n: 3, k: 'puffer' }],
    [{ a: 'sweepline', w: 0.8, cd: 0.8, n: 24, b: 'pearl', sp: 6, rep: 5, gap: 0.75 }, { a: 'dash', w: 0.5, cd: 0.6, sp: 21, dur: 0.7, rep: 4, n: 14, b: 'pearl' }, { a: 'spiral', w: 0.7, cd: 1, n: 30, gap: 0.05, arc: 0.9, b: 'swirl', sp: 5, cv: 0.4, rep: 3 }]], { want: 6, float: true }),
  b('fox', 'Hồ Tinh Hồ Tây', 'Chín cái đuôi, chín lần nói dối', 4, 1500, 3.200, 1.400, 'strafe', [
    [{ a: 'blink', w: 0.5, cd: 0.7, n: 18, b: 'dia', sp: 6, rep: 2 }, { a: 'orbs', w: 0.6, cd: 1, n: 9, sp: 5 }, { a: 'aim', w: 0.6, cd: 1, n: 9, arc: 1.600, b: 'stop', sp: 8, rep: 2, gap: 0.5 }],
    [{ a: 'blink', w: 0.4, cd: 0.5, n: 22, b: 'curl', sp: 5.500, cv: 0.5, rep: 3 }, { a: 'flower', w: 0.6, cd: 1, n: 9, b: 'swirl', sp: 4.800, cv: 0.45, rep: 9, gap: 0.24, off: 0.18 }, { a: 'chain', w: 0.6, cd: 0.8, n: 9, r: 1.400, d: 2, rep: 3 }],
    [{ a: 'safe', w: 2.300, cd: 1, n: 2, r: 2.800, d: 5 }, { a: 'flower', w: 0.6, cd: 0.8, n: 9, b: 'leafF', sp: 5.500, cv: 0.7, rep: 12, gap: 0.18, off: 0.35 }, { a: 'blink', w: 0.35, cd: 0.4, n: 24, b: 'dia', sp: 6.500, rep: 4 }, { a: 'beams', w: 0.9, cd: 1, n: 5, dur: 4.500, cv: 0.4, d: 3 }]], { want: 6, float: true }),
]
/** Trùm có thể gặp theo chương. */
export const BOSS_OF = [[0, 1], [2, 3], [4], [5], [6, 7]]
export const FOE_ALL: Foe[] = [...FOES, ...BOSSES]
export const BOSS0 = FOES.length
