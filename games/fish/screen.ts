import { lerpList, type HostCtx } from '@arcade/sdk'
import { FishSim, type FishGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new FishSim(ctx)
export const interpolate = (a: FishGame, b: FishGame, t: number): FishGame => ({ ...b, f: lerpList(a.f, b.f, t, ['x', 'y'], ['a']), s: lerpList(a.s, b.s, t, ['x', 'y']), d: lerpList(a.d, b.d, t, ['x', 'y']), p: lerpList(a.p, b.p, t, [], ['a']) })
