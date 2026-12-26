import { lerp, type HostCtx } from '@arcade/sdk'
import { LudoSim, type LudoGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new LudoSim(ctx)
export const interpolate = (a: LudoGame, b: LudoGame, t: number): LudoGame => (a.mv && b.mv && a.r === b.r ? { ...b, mv: { ...b.mv, t: lerp(a.mv.t, b.mv.t, t) } } : a.phase === b.phase && a.r === b.r ? { ...b, t: lerp(a.t, b.t, t) } : b)
