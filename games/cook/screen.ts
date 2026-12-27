import type { HostCtx } from '@arcade/sdk'
import { CookSim, type CookGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new CookSim(ctx)
export function interpolate(a: CookGame, b: CookGame, t: number): CookGame { return { ...b, ks: b.ks.map((k, i) => { const o = a.ks[i]; return o ? { ...k, p: k.p.map((p, j) => { const q = o.p[j]; return q && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 1.5 ? { ...p, x: q.x + (p.x - q.x) * t, y: q.y + (p.y - q.y) * t } : p }), sc: k.sc.map((c) => { const q = o.sc.find((v) => v.i === c.i); return q ? { ...c, x: q.x + (c.x - q.x) * t, y: q.y + (c.y - q.y) * t } : c }) } : k }) } }
