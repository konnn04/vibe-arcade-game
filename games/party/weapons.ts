/** Đồ nghề choảng nhau. aim: cách dùng trên điện thoại. */
export type Aim = 'dir' | 'who' | 'drive' | 'now'
export interface Weapon { n: string; d: string; e: string; price: number; aim: Aim; /** Tầm đánh, mét. */ range?: number; /** Nửa góc quét, radian. */ cone?: number; dmg?: number; /** Chỉ có trong hòm báu. */ rare?: boolean }
export const W = { dam: 0, bap: 1, pho: 2, ong: 3, nam: 4, mit: 5, trao: 6, chay: 7, phao: 8, rom: 9, qua: 10, ma: 11, loi: 12, mam: 13, dau: 14, vang: 15 } as const
export const WEAPONS: Weapon[] = [
  { n: 'Đấm Thôi Sơn', d: 'Đứng sát mà đấm, trúng là bay luôn', e: '🥊', price: 14, aim: 'dir', range: 4.6, cone: 0.42, dmg: 30 },
  { n: 'Súng Bắp Rang', d: 'Bắn thẳng, trúng một người, mất 15 máu', e: '🌽', price: 11, aim: 'dir', range: 11, cone: 0.17, dmg: 15 },
  { n: 'Tô Phở Đặc Biệt', d: 'Hồi 20 máu', e: '🍜', price: 7, aim: 'now' },
  { n: 'Tổ Ong Vò Vẽ', d: 'Ong đốt mọi người quanh bạn, mất 9 máu', e: '🐝', price: 9, aim: 'now', range: 6.5, dmg: 9 },
  { n: 'Nam Châm Hút Xu', d: 'Hút xu và một món đồ của ai đứng trước mặt', e: '🧲', price: 10, aim: 'dir', range: 9, cone: 0.42 },
  { n: 'Mít Nổ', d: 'Lái quả mít tới gần rồi cho nổ, mất 20 máu', e: '🍈', price: 11, aim: 'drive', range: 3, dmg: 20 },
  { n: 'Lá Bùa Tráo Chỗ', d: 'Đổi chỗ với một người, xong là hết lượt', e: '🌀', price: 10, aim: 'who' },
  { n: 'Chày Giã Gạo', d: 'Chày trời giáng xuống một người, mất 12 máu', e: '🪵', price: 9, aim: 'who', dmg: 12 },
  { n: 'Pháo Thăng Thiên', d: 'Cưỡi pháo bay 10 ô, tới rương cúp thì tắt, húc ai mất 15 máu', e: '🚀', price: 13, aim: 'now', dmg: 15 },
  { n: 'Áo Bù Nhìn', d: 'Đỡ trọn đòn kế tiếp', e: '🎃', price: 8, aim: 'now' },
  { n: 'Hộp Quà Ông Bụt', d: 'Mở ra mới biết: may thì tới sát rương, xui thì mất lượt', e: '🎁', price: 6, aim: 'now' },
  { n: 'Trống Gọi Ma', d: 'Con ma đi tuần, cuối mỗi vòng hạ người đứng trước nó', e: '🥁', price: 16, aim: 'now', rare: true },
  { n: 'Búa Thiên Lôi', d: 'Sét đánh gục một người bất kỳ trên bàn', e: '⚡', price: 24, aim: 'who', dmg: 30, rare: true },
  { n: 'Hũ Mắm Tôm', d: 'Ba lượt liền mất 4 máu và không dùng được đồ', e: '🏺', price: 10, aim: 'who' },
  { n: 'Chiến Thư', d: 'Đấu tay đôi với một người, ai thắng được một cúp', e: '📜', price: 26, aim: 'who', rare: true },
  { n: 'Xúc Xắc Vàng', d: 'Tự chọn đi mấy bước', e: '🎯', price: 8, aim: 'now' },
]
export const COMMON = WEAPONS.map((_, i) => i).filter((i) => !WEAPONS[i].rare), RARE = [W.ma, W.loi, W.dau, W.dam]
