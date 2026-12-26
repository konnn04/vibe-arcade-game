import { lerpList, type HostCtx } from '@arcade/sdk'
import { BombSim, type BombGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new BombSim(ctx)
export function interpolate(a: BombGame, b: BombGame, t: number): BombGame { return a.round !== b.round ? b : { ...b, p: lerpList(a.p, b.p, t, ['x', 'y']), b: lerpList(a.b, b.b, t, ['x', 'y']), m: lerpList(a.m, b.m, t, ['x', 'y']) } }
