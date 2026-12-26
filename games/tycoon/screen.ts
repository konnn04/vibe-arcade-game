import { lerp, type HostCtx } from '@arcade/sdk'
import { TycoonSim, type TyGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new TycoonSim(ctx)
export const interpolate = (a: TyGame, b: TyGame, t: number): TyGame => (a.mv && b.mv && a.r === b.r ? { ...b, mv: { ...b.mv, t: lerp(a.mv.t, b.mv.t, t) } } : a.phase === b.phase && a.r === b.r ? { ...b, t: lerp(a.t, b.t, t) } : b)
