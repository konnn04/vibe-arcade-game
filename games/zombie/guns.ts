import { GUNS as BASE } from '../fps/kit'
/** Súng lấy từ bộ của Sinh Tồn, chỉnh lại lực và tầm cho góc nhìn từ trên xuống. 0 tới 10 theo thứ tự ở fps/kit, 11 là súng phun lửa. */
export interface Arm { name: string; dmg: number; rate: number; mag: number; res: number; load: number; spread: number; pellets: number; range: number; /** Xuyên thêm mấy con. */ pierce: number; snd: string; /** Hiếm tới đâu, 1 tới 3. */ tier: number; auto: boolean }
const a = (i: number, dmg: number, res: number, range: number, tier: number, o: Partial<Arm> = {}): Arm => { const g = BASE[i]; return { name: g.name, dmg, rate: 1 / g.rate, mag: g.mag, res, load: g.load, spread: g.ads * 1.6 + 0.006, pellets: g.pel, range, pierce: 0, snd: g.snd, tier, auto: g.auto, ...o } }
export const PISTOL = 5, TOAD = 6, FLAME = 11
export const ARMS: Arm[] = [
  a(0, 17, 192, 30, 1), a(1, 27, 182, 38, 2), a(2, 17, 36, 15, 1, { pellets: 9, spread: 0.11, pierce: 1 }), a(3, 150, 30, 60, 3, { pierce: 5, spread: 0.002 }), a(4, 24, 210, 36, 3),
  a(5, 27, 0, 34, 0), a(6, 190, 12, 50, 3, { load: 3.2, spread: 0 }), a(7, 64, 70, 52, 2, { pierce: 1 }), a(8, 30, 162, 38, 2), a(9, 12, 84, 14, 2, { spread: 0.12, pellets: 7 }), a(10, 66, 48, 34, 1, { pierce: 1 }),
  { name: 'Súng phun lửa', dmg: 9, rate: 0.065, mag: 90, res: 180, load: 2.6, spread: 0.17, pellets: 2, range: 8.5, pierce: 3, snd: 'flame', tier: 3, auto: true },
]
/** Máy thích súng nào hơn. */
export const LIKE = [3, 6, 4, 4, 7, 1, 5, 5, 6, 5, 2, 5]
export const BOMBS = ['Lựu đạn', 'Bom lửa', 'Bom khói']
