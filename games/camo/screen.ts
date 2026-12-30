import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { CamoSim, type CamoGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new CamoSim(c)
export const interpolate = (a: CamoGame, b: CamoGame, t: number): CamoGame => ({ ...b, h: b.h.map((h) => { const o = a.h.find((q) => q.i === h.i); return !o || o.sp !== h.sp ? h : { ...h, x: lerp(o.x, h.x, t), y: lerp(o.y, h.y, t), z: lerp(o.z, h.z, t), yaw: lerpAngle(o.yaw, h.yaw, t), pitch: lerp(o.pitch, h.pitch, t), mv: lerp(o.mv, h.mv, t) } }) })
