import type { HostCtx } from '@arcade/sdk'
import { TLSim, type TLGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new TLSim(c)
/** Trạng thái theo lượt, bàn bài tự làm mượt nên không cần nội suy. */
export const interpolate = (a: TLGame, b: TLGame, t: number): TLGame => (t < 1 ? a : b)
