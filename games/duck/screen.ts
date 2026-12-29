import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { DuckSim, type DuckGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new DuckSim(ctx)
export const interpolate = (a: DuckGame, b: DuckGame, t: number): DuckGame => (a.phase === b.phase && a.round === b.round ? { ...b, t: lerp(a.t, b.t, t), b: lerpList(a.b, b.b, t, ['x', 'y', 'd']), p: lerpList(a.p, b.p, t, ['x', 'y']) } : b)
