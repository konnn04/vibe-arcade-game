import { lerp, lerpList, type HostCtx, type Save } from '@arcade/sdk'
import { DashSim, type DashGame } from './sim'
export { createView } from './view'
/** Tủ đồ cần đọc lại tiến trình mỗi trận, cùng chỗ máy chủ màn hình ghi setSave. */
const saved = (): Save => { try { return JSON.parse(localStorage.getItem('save-dash') ?? '{}') ?? {} } catch { return {} } }
export const createHost = (ctx: HostCtx) => new DashSim(ctx, saved())
export function interpolate(a: DashGame, b: DashGame, t: number): DashGame { return a.round !== b.round || a.phase === 'intro' || b.rt < a.rt ? b : { ...b, rt: lerp(a.rt, b.rt, t), t: lerp(a.t, b.t, a.phase === b.phase ? t : 1), p: lerpList(a.p, b.p, t, ['x', 'y', 'z'], ['ry']), o: lerpList(a.o, b.o, t, ['x', 'y', 'z']) } }
