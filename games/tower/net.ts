import { lerp, lerpList } from '@arcade/sdk'
import { STRIDE, type TowerGame } from './types'

/** Nội suy danh sách phẳng: cột 0 là id; `cols` là các cột toạ độ cần trượt mượt. */
const flat = (a: number[], b: number[], n: number, t: number, cols: number[]) => {
  const at = new Map<number, number>()
  for (let i = 0; i < a.length; i += n) at.set(a[i], i)
  const o = b.slice()
  for (let i = 0; i < b.length; i += n) {
    const j = at.get(b[i])
    if (j !== undefined) for (const c of cols) if (Math.abs(a[j + c] - b[i + c]) < 6) o[i + c] = lerp(a[j + c], b[i + c], t)
  }
  return o
}
export const interpolate = (a: TowerGame, b: TowerGame, t: number): TowerGame => ({ ...b, t: lerp(a.t, b.t, t), heroes: lerpList(a.heroes, b.heroes, t, ['x', 'z'], ['yaw']), en: flat(a.en, b.en, STRIDE.en, t, [2, 3]), sol: flat(a.sol, b.sol, STRIDE.sol, t, [2, 3]), shot: flat(a.shot, b.shot, STRIDE.shot, t, [2, 3, 4]) })
