import type { Note } from './songs'
/** Luật gõ kiểu osu!taiko, dùng chung cho máy chính và điện thoại. Bốn vùng: 0 mặt trái, 1 vành trái, 2 mặt phải, 3 vành phải. */
export const KAT = (zone: number) => zone & 1
/** Cửa sổ: tuyệt, được, hụt (giây). */
export const TIME = [[0.06, 0.12, 0.15], [0.05, 0.105, 0.13], [0.042, 0.09, 0.115], [0.036, 0.08, 0.1]]
export interface Tap { k: number; /** 0 tuyệt, 2 được, 3 hụt, 5 nốt dồn, 6 trống lắc. */ j: number }
/** Một cú gõ ở giờ t trúng nốt nào. */
export function strike(notes: Note[], done: ArrayLike<number>, from: number, t: number, l: number, lvl: number, mine: (n: Note) => boolean): Tap | null {
  const W = TIME[lvl]
  for (let k = from; k < notes.length; k++) {
    const n = notes[k]
    if (n.t > t + W[2]) break
    if (done[k] || !mine(n)) continue
    if (n.roll) { if (t >= n.t - 0.06 && t <= n.t + n.d) return { k, j: 4 + n.roll }; continue }
    if (t > n.t + W[2]) continue
    // Mức Dễ gõ nhầm màu thì bỏ qua, các mức trên tính hụt như osu!
    if (n.l !== l) { if (!lvl) continue; return Math.abs(n.t - t) <= W[1] ? { k, j: 3 } : null }
    const d = Math.abs(n.t - t)
    return d > W[1] ? (n.t > t ? null : { k, j: 3 }) : { k, j: d <= W[0] ? 0 : 2 }
  }
  return null
}
