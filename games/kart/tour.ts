/** Hành trình: mỗi chặng một đường và một mục tiêu, đạt càng cao càng nhiều sao. */
export type GoalKind = 'place' | 'time' | 'mini' | 'hunt'
export interface Stage { name: string; track: string; k: GoalKind; laps: number; level: 'easy' | 'mid' | 'hard'; /** Mốc cho 1, 2, 3 sao: thứ hạng, giây, số lần bứt tốc, số lần bắn trúng. */ at: [number, number, number]; foes: number }
const S = (name: string, track: string, k: GoalKind, level: Stage['level'], at: [number, number, number], laps = 2, foes = k === 'time' ? 0 : 5): Stage => ({ name, track, k, level, at, laps, foes })
export const TOUR: Stage[] = [
  S('Lăn bánh', 'bay', 'place', 'easy', [3, 2, 1]),
  S('Đèn thành phố', 'city', 'place', 'easy', [3, 2, 1]),
  S('Một mình với gió', 'bay', 'time', 'mid', [0, 0, 0]),
  S('Học trượt', 'canyon', 'mini', 'easy', [4, 8, 12]),
  S('Đường trơn', 'snow', 'place', 'mid', [3, 2, 1]),
  S('Pháo binh núi lửa', 'lava', 'hunt', 'mid', [2, 4, 6]),
  S('Chiều buông', 'dusk', 'place', 'mid', [3, 2, 1]),
  S('Thành phố ngược', 'city~', 'time', 'mid', [0, 0, 0]),
  S('Dưới trăng', 'moon', 'place', 'mid', [3, 2, 1]),
  S('Vịnh lật gương', 'bay~', 'mini', 'mid', [6, 10, 15]),
  S('Ánh sáng phương bắc', 'aurora', 'place', 'mid', [2, 2, 1]),
  S('Hẻm núi phục kích', 'canyon~', 'hunt', 'mid', [3, 5, 8]),
  S('Phố vừa thức', 'dawn', 'place', 'hard', [3, 2, 1]),
  S('Tuyết lật gương', 'snow~', 'time', 'hard', [0, 0, 0]),
  S('Lửa hai mặt', 'lava~', 'place', 'hard', [3, 2, 1]),
  S('Săn lúc hoàng hôn', 'dusk~', 'hunt', 'hard', [3, 6, 9], 3),
  S('Cực quang tốc độ', 'aurora~', 'time', 'hard', [0, 0, 0]),
  S('Vua đường đua', 'moon~', 'place', 'hard', [2, 2, 1], 3, 7),
]
/** Giây mỗi vòng mà máy hạng khó chạy được, đo bằng test. Mốc sao của chặng tính giờ lấy theo số này. */
export const PAR: Record<string, number> = { bay: 28, city: 29, snow: 37, aurora: 29 }
for (const s of TOUR) if (s.k === 'time') { const p = (PAR[s.track.replace('~', '')] ?? 40) * s.laps; s.at = [Math.round(p * 1.12), Math.round(p * 1.03), Math.round(p * 0.96)] }
export const stageNo = (o: Record<string, string>) => Math.min(TOUR.length, Math.max(1, Math.floor(Number(o.stage)) || 1))
export const stageOf = (o: Record<string, string>) => TOUR[stageNo(o) - 1]
export const starsFor = (s: Stage, v: number) => s.at.filter((a) => (s.k === 'place' || s.k === 'time' ? v <= a : v >= a)).length
export const GOAL: Record<GoalKind, string> = { place: 'Về trong {0} hạng đầu', time: 'Chạy xong dưới {0} giây', mini: 'Bứt tốc sau khi trượt {0} lần', hunt: 'Bắn trúng xe khác {0} lần' }
/** Loại xe: nhân vào tốc độ tối đa, sức vọt, độ lái, độ nặng, tốc độ tích lực trượt. */
export type Car = 'even' | 'light' | 'heavy' | 'drift' | 'dash'
export const CARS: Record<Car, { name: string; note: string; top: number; acc: number; turn: number; mass: number; charge: number; size: [number, number, number] }> = {
  even: { name: 'Xe Cân Bằng', note: 'Gì cũng vừa, dễ lái', top: 1, acc: 1, turn: 1, mass: 1, charge: 1, size: [1, 1, 1] },
  light: { name: 'Xe Hạt Tiêu', note: 'Vọt nhanh, lái gắt, dễ bị húc', top: 0.985, acc: 1.35, turn: 1.12, mass: 0.6, charge: 1, size: [0.88, 0.9, 0.86] },
  heavy: { name: 'Xe Ông Voi', note: 'Chạy nhanh nhất, húc văng xe khác, ì lúc vọt', top: 1.03, acc: 0.72, turn: 0.92, mass: 1.7, charge: 0.9, size: [1.14, 1.08, 1.12] },
  drift: { name: 'Xe Lướt Ván', note: 'Trượt tích lực rất nhanh', top: 0.99, acc: 1, turn: 1.04, mass: 0.85, charge: 1.45, size: [1.04, 0.86, 1.06] },
  dash: { name: 'Xe Tên Lửa', note: 'Mỗi lần tăng tốc kéo dài hơn', top: 0.98, acc: 1.05, turn: 0.96, mass: 1, charge: 0.95, size: [0.94, 0.94, 1.14] },
}
export const CAR_IDS = Object.keys(CARS) as Car[]
