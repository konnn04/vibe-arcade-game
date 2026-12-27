import { lerp, lerpAngle, lerpList } from '@arcade/sdk'
import { STRIDE, type MobaGame } from './sim'
/** Nội suy danh sách phẳng: cột 0 là id, 2 và 3 là toạ độ, `ang` là cột góc. */
const flat = (a: number[], b: number[], n: number, t: number, ang = -1) => { const at = new Map<number, number>(); for (let i = 0; i < a.length; i += n) at.set(a[i], i); const o = b.slice(); for (let i = 0; i < b.length; i += n) { const j = at.get(b[i]); if (j === undefined || Math.abs(a[j + 2] - b[i + 2]) > 6) continue; o[i + 2] = lerp(a[j + 2], b[i + 2], t); o[i + 3] = lerp(a[j + 3], b[i + 3], t); if (ang > 0) o[i + ang] = lerpAngle(a[j + ang], b[i + ang], t) } return o }
export const interpolate = (a: MobaGame, b: MobaGame, t: number): MobaGame => ({ ...b, t: lerp(a.t, b.t, t), h: lerpList(a.h, b.h, t, ['x', 'y'], ['a']), m: flat(a.m, b.m, STRIDE.m, t, 5), j: flat(a.j, b.j, STRIDE.j, t, 5), p: flat(a.p, b.p, STRIDE.p, t), z: flat(a.z, b.z, STRIDE.z, t) })
