import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { TankSim, type TankGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new TankSim(ctx)
export function interpolate(a: TankGame, b: TankGame, t: number): TankGame {
  if (a.round !== b.round || a.map !== b.map) return b
  return { ...b, ring: lerp(a.ring, b.ring, t), tanks: lerpList(a.tanks, b.tanks, t, ['x', 'z'], ['h', 't']), shells: lerpList(a.shells, b.shells, t, ['x', 'z']) }
}
