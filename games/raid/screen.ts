import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { RaidSim, type RaidGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new RaidSim(ctx)
export function interpolate(a: RaidGame, b: RaidGame, t: number): RaidGame {
  if (a.phase !== b.phase || Math.abs(a.cx - b.cx) > 6) return b
  return { ...b, p: lerpList(a.p, b.p, t, ['x', 'y']), e: lerpList(a.e, b.e, t, ['x', 'y']), sh: lerpList(a.sh, b.sh, t, ['x', 'y']), it: lerpList(a.it, b.it, t, ['y']), cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), chase: b.chase < 0 || a.chase < 0 ? b.chase : lerp(a.chase, b.chase, t) }
}
