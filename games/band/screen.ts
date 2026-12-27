import { lerp, type HostCtx } from '@arcade/sdk'
import { engine } from './synth'
import { BandSim, type BandGame } from './sim'
export { createView } from './view'
/** Nốt đi thẳng từ gói tin tới loa: input() gọi out() ngay trong lúc nhận, không qua khung hình. */
export function createHost(ctx: HostCtx) {
  const s = new BandSim(ctx), step = s.step.bind(s), demo = ctx.players.every((p) => p.bot)
  engine.start(true, demo ? 0.45 : 1); s.out = (x) => engine.play(x); s.step = (dt) => { step(dt); engine.sync(s.state) }
  return s
}
export const interpolate = (a: BandGame, b: BandGame, t: number): BandGame => ({ ...b, t: lerp(a.t, b.t, t) })
