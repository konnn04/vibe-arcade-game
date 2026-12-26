export type Perk = 'tough' | 'power' | 'quick' | 'legs' | 'pack' | 'bomb' | 'heal' | 'medic' | 'drain'
/** Kỹ năng của chế độ sinh tồn, chọn trên điện thoại giữa hai đợt. */
export const PERKS: Record<Perk, { name: string; note: string; max: number }> = {
  tough: { name: 'Da trâu', note: 'Chịu đòn ít hơn 15%', max: 3 },
  power: { name: 'Đạn nặng', note: 'Đạn đau hơn 18%', max: 5 },
  quick: { name: 'Ngón tay nhanh', note: 'Bắn nhanh hơn 12%', max: 3 },
  legs: { name: 'Chân gió', note: 'Chạy nhanh hơn 8%', max: 3 },
  pack: { name: 'Ba lô đạn', note: 'Nhặt súng được thêm 40% đạn', max: 3 },
  bomb: { name: 'Thợ pháo', note: 'Lựu đạn nổ rộng hơn, mang thêm một quả', max: 3 },
  heal: { name: 'Mau lành', note: 'Tự hồi máu khi không bị đánh', max: 3 },
  medic: { name: 'Quân y', note: 'Cứu đồng đội nhanh gấp đôi, đứng dậy nhiều máu hơn', max: 1 },
  drain: { name: 'Hút sức', note: 'Hạ một con thì hồi 2 máu', max: 2 },
}
export const PERK_IDS = Object.keys(PERKS) as Perk[]
/** Đợt đặc biệt: cứ bốn đợt có một đợt chỉ gồm một kiểu zombie. */
export const EVENTS = [
  { name: 'Đêm chạy đua', k: 'run' }, { name: 'Mưa axit', k: 'spit' }, { name: 'Đoàn xe bom', k: 'bomb' }, { name: 'Hàng khiên sắt', k: 'armor' }, { name: 'Bầy khổng lồ', k: 'brute' },
] as const
export const eventOf = (w: number) => (w % 4 === 0 && w % 5 ? EVENTS[(w / 4 - 1) % EVENTS.length] : null)
