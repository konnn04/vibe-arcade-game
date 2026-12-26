import { lerp, lerpList, type HostCtx } from '@arcade/sdk'
import { SnakeSim, type SnakeGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new SnakeSim(ctx)
/** Đầu rắn vừa sang ô mới thì tiến độ quay vòng, cộng 1 rồi mới nội suy. */
export function interpolate(a: SnakeGame, b: SnakeGame, t: number): SnakeGame {
  if (a.round !== b.round || a.phase !== b.phase) return b
  return { ...b, t: lerp(a.t, b.t, t), clock: lerp(a.clock, b.clock, t), foes: lerpList(a.foes, b.foes, t, []), s: b.s.map((q, i) => { const p = a.s[i]; if (!p.alive || !q.alive || !p.b.length) return q; if (p.b[0] === q.b[0]) return { ...q, u: lerp(p.u, q.u, t) }; const u = lerp(p.u, q.u + 1, t); return u >= 1 ? { ...q, u: u - 1 } : { ...p, u } }) }
}
