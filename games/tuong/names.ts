import { addEnglish } from '@arcade/sdk'
addEnglish({ 'Tướng': 'General', 'Sĩ': 'Advisor', 'Tượng': 'Elephant', 'Mã': 'Horse', 'Xe': 'Chariot', 'Pháo': 'Cannon', 'Tốt': 'Soldier' })
/** Chữ trên quân: Đỏ, Đen theo loại 1 tới 7. */
export const HAN = [['', '帥', '仕', '相', '傌', '俥', '炮', '兵'], ['', '將', '士', '象', '馬', '車', '砲', '卒']]
export const VIET = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt']
export const kind = (c: number) => { const a = Math.abs(c); return a > 9 ? 0 : a === 8 ? 2 : a === 9 ? 3 : a }
