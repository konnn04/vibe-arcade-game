import type { HostCtx } from '@arcade/sdk'
import { XDSim, type XDGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new XDSim(c)
/** Trạng thái theo lượt, bàn bài tự làm mượt nên không cần nội suy. */
export const interpolate = (a: XDGame, b: XDGame, t: number): XDGame => (t < 1 ? a : b)
