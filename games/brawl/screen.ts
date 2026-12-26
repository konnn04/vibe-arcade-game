import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { BrawlSim, type BrawlGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new BrawlSim(ctx)
export function interpolate(a: BrawlGame, b: BrawlGame, t: number): BrawlGame {
  if (a.round !== b.round) return b
  return { ...b, p: lerpList(a.p, b.p, t, ['x', 'y']), shots: lerpList(a.shots, b.shots, t, ['x', 'y']), crates: lerpList(a.crates, b.crates, t, ['x', 'y']), rocks: lerpList(a.rocks, b.rocks, t, ['x', 'y']), lava: lerp(a.lava, b.lava, t), bl: b.bl.map((q, i) => { const o = a.bl[i]; return o ? [lerp(o[0], q[0], t), lerp(o[1], q[1], t), q[2]] : q }) }
}
