import { lerp, lerpList, type HostCtx, type Save } from '@arcade/sdk'
import { PartySim, type PartyGame } from './sim'
export { createView } from './view'
/** Huy chương, kỷ lục và danh sách trò vừa chơi đọc lại từ chỗ màn hình chính ghi setSave. */
const saved = (): Save => { try { return JSON.parse(localStorage.getItem('save-party') ?? '{}') ?? {} } catch { return {} } }
export const createHost = (ctx: HostCtx) => new PartySim(ctx, saved())
export function interpolate(a: PartyGame, b: PartyGame, t: number): PartyGame {
  if (a.phase !== b.phase || a.mini !== b.mini) return b
  return { ...b, t: lerp(a.t, b.t, t), p: lerpList(a.p, b.p, t, ['x', 'y', 'z'], ['ry']), o: lerpList(a.o, b.o, t, ['x', 'y', 'z']) }
}
