import type { HostCtx } from '@arcade/sdk'
import { UnoSim, type UnoGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new UnoSim(c)
/** Trạng thái theo lượt, bàn bài tự làm mượt nên không cần nội suy. */
export const interpolate = (a: UnoGame, b: UnoGame, t: number): UnoGame => (t < 1 ? a : b)
