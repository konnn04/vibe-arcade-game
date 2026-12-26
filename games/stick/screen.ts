import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { StickSim, type StickGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new StickSim(ctx)
export function interpolate(a: StickGame, b: StickGame, t: number): StickGame {
  if (a.round !== b.round) return b
  return { ...b, p: lerpList(a.p, b.p, t, ['x', 'y']), shots: lerpList(a.shots, b.shots, t, ['x', 'y']), picks: lerpList(a.picks, b.picks, t, ['x', 'y']), lava: lerp(a.lava, b.lava, t), b: b.b.map((q, i) => { const o = a.b[i]; return o ? [lerp(o[0], q[0], t), lerp(o[1], q[1], t), q[2]] : q }) }
}
