import { lerpAngle, type HostCtx } from '@arcade/sdk'
import { BallSim, type BallGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new BallSim(ctx)
export function interpolate(a: BallGame, b: BallGame, t: number): BallGame {
  const f = (p: number, q: number) => p + (q - p) * t, far = Math.abs(a.b.x - b.b.x) + Math.abs(a.b.y - b.b.y) > 5
  return { ...b, b: far ? b.b : { ...b.b, x: f(a.b.x, b.b.x), y: f(a.b.y, b.b.y), z: f(a.b.z, b.b.z) }, m: b.m.map((m, i) => { const o = a.m[i]; return o && Math.abs(o.x - m.x) + Math.abs(o.y - m.y) < 2.5 ? { ...m, x: f(o.x, m.x), y: f(o.y, m.y), z: f(o.z, m.z), a: lerpAngle(o.a, m.a, t) } : m }) }
}
