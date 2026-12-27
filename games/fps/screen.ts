import { lerp, lerpAngle, lerpList, type HostCtx } from '@arcade/sdk'
import { FpsSim, type FpsGame, type Man } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new FpsSim(c)
const man = (a: Man, b: Man, t: number): Man => (a.sp !== b.sp ? b : { ...b, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), yaw: lerpAngle(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), mv: lerp(a.mv, b.mv, t) })
export const interpolate = (a: FpsGame, b: FpsGame, t: number): FpsGame => ({ ...b, m: b.m.map((m, i) => (a.m[i] ? man(a.m[i], m, t) : m)), sh: lerpList(a.sh, b.sh, t, ['x', 'y', 'z']) })
