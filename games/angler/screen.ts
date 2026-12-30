import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { AnglerSim, type AnglerGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new AnglerSim(c)
type P = { n: number; x: number; y: number; z: number }
const move = <T extends P>(a: T[], b: T[], t: number) => b.map((h) => { const o = a.find((q) => q.n === h.n); return o ? { ...h, x: lerp(o.x, h.x, t), y: lerp(o.y, h.y, t), z: lerp(o.z, h.z, t) } : h })
export const interpolate = (a: AnglerGame, b: AnglerGame, t: number): AnglerGame => (a.reg !== b.reg ? b : { ...b, men: b.men.map((h) => { const o = a.men[h.i]; return !o || o.sp !== h.sp ? h : { ...h, x: lerp(o.x, h.x, t), y: lerp(o.y, h.y, t), z: lerp(o.z, h.z, t), yaw: lerpAngle(o.yaw, h.yaw, t), pitch: lerp(o.pitch, h.pitch, t), mv: lerp(o.mv, h.mv, t) } }), fish: move(a.fish, b.fish, t), drops: move(a.drops, b.drops, t), shots: move(a.shots, b.shots, t), boss: a.boss && b.boss ? { ...b.boss, x: lerp(a.boss.x, b.boss.x, t), y: lerp(a.boss.y, b.boss.y, t), z: lerp(a.boss.z, b.boss.z, t), yaw: lerpAngle(a.boss.yaw, b.boss.yaw, t) } : b.boss })
