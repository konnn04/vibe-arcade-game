import { lerp, type HostCtx } from '@arcade/sdk'
import { CaroSim, type CaroGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new CaroSim(ctx)
export const interpolate = (a: CaroGame, b: CaroGame, t: number): CaroGame => (a.phase === b.phase ? { ...b, t: lerp(a.t, b.t, t) } : b)
