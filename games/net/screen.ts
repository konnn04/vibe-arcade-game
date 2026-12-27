import type { HostCtx } from '@arcade/sdk'
import { NetSim, type NetGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new NetSim(ctx)
export function interpolate(a: NetGame, b: NetGame, t: number): NetGame {
  const f = (p: number, q: number) => p + (q - p) * t, far = Math.abs(a.b.x - b.b.x) + Math.abs(a.b.y - b.b.y) > 4
  return { ...b, now: f(a.now, b.now), H: f(a.H, b.H), b: far ? b.b : { ...b.b, x: f(a.b.x, b.b.x), y: f(a.b.y, b.b.y), z: f(a.b.z, b.b.z) }, m: b.m.map((m, i) => { const o = a.m[i]; return o && o.id === m.id && Math.abs(o.x - m.x) + Math.abs(o.y - m.y) < 2 ? { ...m, x: f(o.x, m.x), y: f(o.y, m.y), z: f(o.z, m.z) } : m }) }
}
