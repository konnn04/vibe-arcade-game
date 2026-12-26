import { lerp, type HostCtx } from '@arcade/sdk'
import { DanceSim, type DanceGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new DanceSim(ctx)
export const interpolate = (a: DanceGame, b: DanceGame, t: number): DanceGame => ({ ...b, t: lerp(a.t, b.t, t) })
