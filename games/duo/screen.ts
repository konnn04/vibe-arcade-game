import { lerp, lerpAngle, lerpList, type HostCtx } from '@arcade/sdk'
import { DuoSim, type DuoGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new DuoSim(ctx)
export function interpolate(a: DuoGame, b: DuoGame, t: number): DuoGame {
  return {
    ...b, spins: b.spins.map((v, i) => lerpAngle(a.spins[i] ?? v, v, t)), heroes: lerpList(a.heroes, b.heroes, t, ['x', 'y', 'z'], ['h']),
    dyn: b.dyn.map((q, i) => { const o = a.dyn[i]; return o ? [lerp(o[0], q[0], t), lerp(o[1], q[1], t), lerp(o[2], q[2], t), q[3]] : q }),
    ghosts: b.ghosts.map((q, i) => { const o = a.ghosts[i]; return o ? { ...q, x: lerp(o.x, q.x, t), z: lerp(o.z, q.z, t) } : q }),
  }
}
