import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { PoolSim, type PoolGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new PoolSim(ctx)
export function interpolate(a: PoolGame, b: PoolGame, t: number): PoolGame {
  return { ...b, ang: lerpAngle(a.ang, b.ang, t), balls: b.balls.map((q, i) => { const o = a.balls[i]; return !o || !o.on || !q.on || Math.hypot(o.x - q.x, o.z - q.z) > 0.6 ? q : { ...q, x: lerp(o.x, q.x, t), z: lerp(o.z, q.z, t) } }) }
}
