import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { KartSim, type KartGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new KartSim(c)
export const interpolate = (a: KartGame, b: KartGame, t: number): KartGame => ({
  ...b, t: lerp(a.t, b.t, t),
  karts: lerpList(a.karts, b.karts, t, ['x', 'y', 'z', 'sp', 'st', 'hop', 'spin'], ['h', 'pit']),
  drops: lerpList(a.drops, b.drops, t, ['x', 'y', 'z'], ['h']),
})
