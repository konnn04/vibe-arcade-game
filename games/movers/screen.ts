import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { MoverSim, type MoverGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new MoverSim(c)
/** Đi quá xa một nhịp là bị đưa về chỗ cũ, không nội suy. */
const near = (a: number, b: number, t: number) => (Math.abs(a - b) < 2 ? lerp(a, b, t) : b)
export function interpolate(a: MoverGame, b: MoverGame, t: number): MoverGame {
  if (a.key !== b.key || a.it.length !== b.it.length) return b
  return {
    ...b, t: a.phase === b.phase ? lerp(a.t, b.t, t) : b.t, time: a.time <= b.time ? lerp(a.time, b.time, t) : b.time, ox: lerp(a.ox, b.ox, t),
    it: b.it.map((q, i) => { const p = a.it[i]; if (p[0] !== q[0]) return q; const out = [...q] as typeof q; out[1] = near(p[1], q[1], t); out[2] = near(p[2], q[2], t); out[3] = near(p[3], q[3], t); out[4] = lerpAngle(p[4], q[4], t); return out }),
    pl: b.pl.map((q, i) => { const p = a.pl[i]; if (!p) return q; const out = [...q]; out[0] = near(p[0], q[0], t); out[1] = near(p[1], q[1], t); out[2] = near(p[2], q[2], t); out[3] = lerpAngle(p[3], q[3], t); return out }),
    bikes: b.bikes.map((q, i) => { const p = a.bikes[i]; return p && p[2] === q[2] ? [near(p[0], q[0], t), near(p[1], q[1], t), q[2]] : q }),
  }
}
