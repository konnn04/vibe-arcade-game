import { lerpList, type HostCtx } from '@arcade/sdk'
import { FightSim, type FightGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new FightSim(ctx)
export function interpolate(a: FightGame, b: FightGame, t: number): FightGame {
  if (a.arena !== b.arena || a.floor !== b.floor || a.phase === 'pick') return b
  return { ...b, f: lerpList(a.f, b.f, t, ['x', 'y']), bolts: lerpList(a.bolts, b.bolts, t, ['x', 'y']) }
}
