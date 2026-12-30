/** Đồ rơi trên đảo. 0 tới 10 là súng theo GUNS, còn lại ở đây. */
export const ARMOR = 11, KIT = 12, DRINK = 13, AMMO = 14, PACK = 18, MOLO = 19, FOG = 20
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
export const nameOf = (type: number) => type === ARMOR ? 'Giáp' : type === KIT ? 'Hộp cứu thương' : type === DRINK ? 'Nước tăng lực' : type === PACK ? 'Ba lô' : type === MOLO ? 'Bom lửa' : type === FOG ? 'Bom khói' : AMMOS[type - AMMO]?.name ?? ''
/** Giây để dùng, và tác dụng. */
export const USE = { kit: 3.6, drink: 2.4, heal: 65, boost: 45 }
/** Mỗi ký tự giữ sáu món: gói tin nhỏ dù đảo có hơn nghìn món. */
export const has = (s: string, i: number) => !!((s.charCodeAt(i / 6 | 0) - 48) >> (i % 6) & 1)
export const mark = (s: string, i: number) => { const k = i / 6 | 0; return s.slice(0, k) + String.fromCharCode(48 + ((s.charCodeAt(k) - 48) | 1 << i % 6)) + s.slice(k + 1) }
export const none = (n: number) => '0'.repeat(Math.ceil(n / 6))
