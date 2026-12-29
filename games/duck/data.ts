/** Bắn vịt chơi trên mặt phẳng màn hình: x, y từ -1 tới 1 (khung 16:9), d là độ xa để tính cỡ. */
export const CAM = { h: 2.2, pitch: 0.2, fov: 42 }, ASP = 16 / 9, TY = Math.tan((CAM.fov * Math.PI) / 360), HORIZON = -Math.tan(CAM.pitch) / TY
const C = Math.cos(CAM.pitch), S = Math.sin(CAM.pitch)
/** Từ toạ độ màn hình và độ xa ra vị trí trong cảnh 3D (z âm là xa). */
export const world = (x: number, y: number, d: number): [number, number, number] => { const yc = y * TY * d; return [x * TY * ASP * d, CAM.h + yc * C + d * S, -(d * C - yc * S)] }
export type Kind = 'vit' | 'le' | 'vang' | 'mu' | 'me' | 'con' | 'go' | 'ga' | 'dia' | 'trung' | 'bom' | 'qua' | 'bong' | 'vua' | 'may' | 'rong'
export interface Def { name: string; /** Bán kính trong cảnh. */ s: number; p: number; v: number; hp?: number; boss?: boolean; bad?: boolean }
export const DUCK: Record<Kind, Def> = {
  vit: { name: 'Vịt cỏ', s: 0.95, p: 100, v: 0.42 }, le: { name: 'Le le', s: 0.68, p: 160, v: 0.7 }, vang: { name: 'Vịt vàng', s: 0.8, p: 500, v: 0.82 }, mu: { name: 'Vịt đội nồi', s: 1, p: 220, v: 0.36, hp: 2 },
  me: { name: 'Vịt mẹ', s: 1.05, p: 150, v: 0.26 }, con: { name: 'Vịt con', s: 0.5, p: -150, v: 0.26, bad: true }, go: { name: 'Vịt gỗ', s: 0.9, p: 80, v: 0.3 }, ga: { name: 'Gà nhà', s: 0.85, p: -120, v: 0.3, bad: true },
  dia: { name: 'Đĩa bay', s: 0.6, p: 130, v: 1 }, trung: { name: 'Trứng ném', s: 0.42, p: 60, v: 0 }, bom: { name: 'Bom hẹn giờ', s: 0.8, p: 60, v: 0.3 }, qua: { name: 'Thùng quà', s: 0.85, p: 50, v: 0.12 }, bong: { name: 'Bóng bay', s: 0.75, p: 70, v: 0.2 },
  vua: { name: 'Vịt Vua', s: 2.5, p: 1500, v: 0.3, hp: 26, boss: true }, may: { name: 'Vịt Máy', s: 2.6, p: 2200, v: 0.38, hp: 36, boss: true }, rong: { name: 'Vịt Rồng', s: 2.8, p: 3000, v: 0.46, hp: 48, boss: true },
}
export interface Gun { name: string; tip: string; ammo: number; cd: number; rel: number; /** Độ toả thêm quanh tâm. */ r: number; hits: number; mul: number; dmg: number }
export const GUNS: Gun[] = [
  { name: 'Súng Nút Chai', tip: 'Sáu phát, bắn nhanh', ammo: 6, cd: 0.2, rel: 0.8, r: 0, hits: 1, mul: 1, dmg: 1 },
  { name: 'Súng Hoa Cải', tip: 'Hai phát, toả rộng, trúng nhiều con', ammo: 2, cd: 0.42, rel: 0.95, r: 0.085, hits: 4, mul: 0.8, dmg: 2 },
  { name: 'Súng Ngắm', tip: 'Ba phát, phải chuẩn, điểm nhân rưỡi', ammo: 3, cd: 0.6, rel: 1.05, r: -0.008, hits: 1, mul: 1.5, dmg: 3 },
]
export type Power = '' | 'rapid' | 'double' | 'big'
export const POWER: Record<Exclude<Power, ''> | 'slow', { name: string; t: number }> = { rapid: { name: 'Bắn liên thanh', t: 6 }, double: { name: 'Điểm nhân đôi', t: 8 }, big: { name: 'Đạn pháo hoa', t: 7 }, slow: { name: 'Vịt buồn ngủ', t: 5 } }
/** 0 ruộng sáng, 1 đầm sen chiều, 2 hội chợ, 3 đêm sương. */
export type Place = 0 | 1 | 2 | 3
export interface Stage { name: string; rule: string; at: Place; secs: number; pool: [Kind, number][]; /** Số con mỗi giây với một người. */ rate: number; quota: number; mode?: 'row' | 'dia'; dark?: boolean; egg?: boolean; boss?: Kind; fast?: number }
export const STAGES: Stage[] = [
  { name: 'Ruộng Sớm', rule: 'Vịt bay lên từ bụi lúa, bắn càng liền tay điểm càng cao', at: 0, secs: 40, pool: [['vit', 8], ['le', 2]], rate: 0.85, quota: 1600 },
  { name: 'Quầy Vịt Gỗ', rule: 'Vịt gỗ chạy trên kệ. Đừng bắn gà nhà', at: 2, secs: 40, pool: [['go', 7], ['ga', 2], ['bong', 2]], rate: 1.3, quota: 1800, mode: 'row' },
  { name: 'Đầm Sen', rule: 'Vịt mẹ dắt đàn con. Chỉ bắn vịt mẹ, tha vịt con', at: 1, secs: 45, pool: [['vit', 5], ['me', 3], ['le', 2]], rate: 0.85, quota: 2300 },
  { name: 'Vịt Vua', rule: 'Bắn liên tục vào Vịt Vua, nhớ bắn cả trứng nó ném', at: 0, secs: 55, pool: [['vit', 5], ['le', 1]], rate: 0.35, quota: 0, boss: 'vua', egg: true },
  { name: 'Đĩa Bay', rule: 'Đĩa vút lên từ hai bên, bắn trước khi rơi', at: 1, secs: 40, pool: [['dia', 1]], rate: 1.2, quota: 2900, mode: 'dia' },
  { name: 'Đêm Đèn Pin', rule: 'Trời tối, đèn pin soi theo tâm ngắm', at: 3, secs: 45, pool: [['vit', 6], ['le', 2], ['vang', 0.6]], rate: 1, quota: 2600, dark: true },
  { name: 'Trận Mưa Trứng', rule: 'Vịt ném trứng vào màn hình, bắn vỡ trước khi trứng tới', at: 0, secs: 45, pool: [['vit', 6], ['mu', 3]], rate: 0.95, quota: 3200, egg: true },
  { name: 'Vịt Máy', rule: 'Vịt Máy thả bom, bắn bom để nó tự nổ trúng mình', at: 2, secs: 60, pool: [['le', 3], ['bom', 3]], rate: 0.5, quota: 0, boss: 'may', egg: true },
  { name: 'Hội Chợ Đông', rule: 'Kệ chạy nhanh gấp rưỡi, bóng bay lên khắp nơi', at: 2, secs: 45, pool: [['go', 6], ['ga', 3], ['bong', 3], ['vang', 0.5]], rate: 1.8, quota: 3400, mode: 'row', fast: 1.5 },
  { name: 'Đàn Di Cư', rule: 'Vịt bay thành đàn, súng hoa cải ăn đứt', at: 1, secs: 45, pool: [['vit', 5], ['le', 4], ['mu', 2], ['bom', 1.4]], rate: 1.5, quota: 4600, fast: 1.2 },
  { name: 'Đêm Vịt Vàng', rule: 'Đêm sương có vịt vàng lẩn trong bóng tối', at: 3, secs: 45, pool: [['vit', 4], ['le', 3], ['vang', 2]], rate: 1.2, quota: 5000, dark: true, fast: 1.15 },
  { name: 'Vịt Rồng', rule: 'Trùm cuối: né trứng lửa, dồn đạn vào đầu', at: 3, secs: 70, pool: [['le', 3], ['bom', 2], ['mu', 1]], rate: 0.55, quota: 0, boss: 'rong', egg: true, fast: 1.1 },
]
/** Vòng đấu điểm bốc từ những màn không có trùm; vòng chót luôn là đêm vịt vàng nhân đôi. */
export const DUEL = [0, 1, 2, 4, 5, 6, 8, 9]
