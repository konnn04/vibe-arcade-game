import { lerp, type HostCtx } from '@arcade/sdk'
import { XqSim, type XqGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new XqSim(ctx)
export const interpolate = (a: XqGame, b: XqGame, t: number): XqGame => (a.phase === b.phase && a.ply === b.ply ? { ...b, t: lerp(a.t, b.t, t) } : b)
