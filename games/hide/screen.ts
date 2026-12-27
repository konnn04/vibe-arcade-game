import { lerp, lerpAngle, lerpList, type HostCtx } from '@arcade/sdk'
import { HideSim, type HideGame, type Hunter } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new HideSim(c)
const man = (a: Hunter | undefined, b: Hunter, t: number): Hunter => (!a || a.sp !== b.sp ? b : { ...b, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), yaw: lerpAngle(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), mv: lerp(a.mv, b.mv, t), at: b.at < a.at ? b.at : lerp(a.at, b.at, t) })
/** Chỉ những món vừa xê dịch mới cần nội suy, ghép theo số hiệu. */
function moved(a: number[] | undefined, b: number[] | undefined, t: number) { if (!a?.length || !b?.length) return b; const o = b.slice(); for (let i = 0; i < b.length; i += 6) for (let j = 0; j < a.length; j += 6) if (a[j] === b[i]) { if (Math.hypot(a[j + 2] - b[i + 2], a[j + 4] - b[i + 4]) < 150) { for (const k of [2, 3, 4]) o[i + k] = lerp(a[j + k], b[i + k], t); o[i + 5] = lerpAngle(a[j + 5] / 100, b[i + 5] / 100, t) * 100 } break } return o }
export const interpolate = (a: HideGame, b: HideGame, t: number): HideGame => ({ ...b, h: b.h.map((h) => man(a.h.find((q) => q.i === h.i), h, t)), sh: lerpList(a.sh, b.sh, t, ['x', 'y', 'z']), mv: moved(a.mv, b.mv, t) })
