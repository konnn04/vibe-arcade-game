import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { FruitSim, type FruitGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new FruitSim(ctx)
export const interpolate = (a: FruitGame, b: FruitGame, t: number): FruitGame => (a.phase === b.phase ? { ...b, t: lerp(a.t, b.t, t), f: lerpList(a.f, b.f, t, ['x', 'y']), p: lerpList(a.p, b.p, t, ['x', 'y']) } : b)
