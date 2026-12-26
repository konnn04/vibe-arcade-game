import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { DashSim, type DashGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new DashSim(ctx)
export function interpolate(a: DashGame, b: DashGame, t: number): DashGame { return a.round !== b.round || a.phase === 'intro' || b.rt < a.rt ? b : { ...b, rt: lerp(a.rt, b.rt, t), t: lerp(a.t, b.t, a.phase === b.phase ? t : 1), p: lerpList(a.p, b.p, t, ['x', 'y', 'z'], ['ry']) } }
