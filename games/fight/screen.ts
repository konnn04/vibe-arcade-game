import { lerpList, type HostCtx } from '@arcade/sdk'
import { FightSim, type FightGame } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new FightSim(ctx)
export function interpolate(a: FightGame, b: FightGame, t: number): FightGame {
  if (a.arena !== b.arena || a.floor !== b.floor || a.phase === 'pick') return b
  // Đổi người trong đội thì con mới hiện ngay chỗ của nó
  const f = b.f.some((f, i) => a.f[i]?.id !== f.id || a.f[i]?.c !== f.c) ? b.f : lerpList(a.f, b.f, t, ['x', 'y'])
  return { ...b, f, bolts: lerpList(a.bolts, b.bolts, t, ['x', 'y']), help: lerpList(a.help, b.help, t, ['x']) }
}
