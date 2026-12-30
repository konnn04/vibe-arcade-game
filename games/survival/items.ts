/** Đồ rơi trên đảo. 0 tới 10 là súng theo GUNS, còn lại ở đây. */
export const ARMOR = 11, KIT = 12, DRINK = 13, AMMO = 14, PACK = 18, MOLO = 19, FOG = 20
/** Đồ đánh gần: chảo, gậy, ống tuýp. Phụ kiện súng: ống ngắm, băng dài, giảm thanh. */
export const PAN = 21, STICK = 22, PIPE = 23, SIGHT = 24, LONG = 25, MUTE = 26
/** Tay không rồi tới PAN, STICK, PIPE: sát thương, tầm với, nghỉ giữa hai đòn, lúc trúng tính từ khi vung. */
export const MELEE = [
  { name: 'Tay không', dmg: 17, far: 1.9, rate: .42, at: .1 },
  { name: 'Chảo', dmg: 40, far: 2.1, rate: .8, at: .2 },
  { name: 'Gậy', dmg: 30, far: 2.6, rate: .58, at: .16 },
  { name: 'Ống tuýp', dmg: 48, far: 2.3, rate: .95, at: .24 },
]
/** Phụ kiện đang gắn trên một khẩu là ba bit theo thứ tự này. */
export const PARTS = ['Ống ngắm', 'Băng đạn dài', 'Giảm thanh'], P_SIGHT = 1, P_LONG = 2, P_MUTE = 4
/** Ống ngắm tăng sát thương và độ phóng, băng dài chứa thêm nửa băng. */
export const BOOST = 1.18
export const zoomOf = (zoom: number, at: number) => at & P_SIGHT ? zoom < 2 ? zoom * 1.45 : zoom * 1.2 : zoom
export const capOf = (mag: number, at: number) => at & P_LONG ? Math.ceil(mag * 1.5) : mag
/** Bốn cỡ đạn: nhẹ, trường, hoa cải, nặng. */
export const AMMOS = [
  { name: 'Đạn nhẹ', pack: 30, cap: 180, color: '#f2c14e' },
  { name: 'Đạn súng trường', pack: 30, cap: 180, color: '#5fbf6a' },
  { name: 'Đạn hoa cải', pack: 10, cap: 50, color: '#e8543c' },
  { name: 'Đạn nặng', pack: 10, cap: 50, color: '#5b8def' },
]
/** Súng nào ăn đạn nào. */
export const FEED = [0, 1, 2, 3, 1, 0, 3, 3, 1, 2, 3]
export const CARRY = 5
/** Sức nặng mỗi món, và túi chứa được bao nhiêu khi chưa có hoặc đã có ba lô. */
export const LOAD = { ammo: [.3, .4, 1, 1], kit: 12, drink: 6, bomb: 8, bag: 100, pack: 80 }
export const nameOf = (type: number) => type >= SIGHT ? PARTS[type - SIGHT] : type >= PAN ? MELEE[type - PAN + 1].name : type === ARMOR ? 'Giáp' : type === KIT ? 'Hộp cứu thương' : type === DRINK ? 'Nước tăng lực' : type === PACK ? 'Ba lô' : type === MOLO ? 'Bom lửa' : type === FOG ? 'Bom khói' : AMMOS[type - AMMO]?.name ?? ''
/** Giây để dùng, và tác dụng. */
export const USE = { kit: 3.6, drink: 2.4, heal: 65, boost: 45 }
/** Mỗi ký tự giữ sáu món: gói tin nhỏ dù đảo có hơn nghìn món. */
export const has = (s: string, i: number) => !!((s.charCodeAt(i / 6 | 0) - 48) >> (i % 6) & 1)
export const mark = (s: string, i: number) => { const k = i / 6 | 0; return s.slice(0, k) + String.fromCharCode(48 + ((s.charCodeAt(k) - 48) | 1 << i % 6)) + s.slice(k + 1) }
export const none = (n: number) => '0'.repeat(Math.ceil(n / 6))
