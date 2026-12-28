import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { GolfSim, type GolfState } from './sim'
export { createView } from './view'
/** Sân hôm nay theo ngày trên máy làm màn hình; luật chơi nhận số ngày từ ngoài để vẫn tất định. */
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() }
export const createHost = (ctx: HostCtx) => new GolfSim(ctx, today())
export function interpolate(a: GolfState, b: GolfState, t: number): GolfState {
  if (a.no !== b.no) return b
  return {
    ...b, t: lerp(a.t, b.t, t),
    balls: b.balls.map((q, i) => { const o = a.balls[i]; return !o || Math.hypot(o.x - q.x, o.y - q.y) > 1.5 ? q : { ...q, x: lerp(o.x, q.x, t), y: lerp(o.y, q.y, t), z: lerp(o.z, q.z, t), a: lerpAngle(o.a, q.a, t), p: lerp(o.p, q.p, t) } }),
    replay: b.replay && a.replay ? { ...b.replay, at: lerp(a.replay.at, b.replay.at, t) } : b.replay,
  }
}
