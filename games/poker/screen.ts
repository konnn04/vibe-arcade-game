import type { HostCtx } from '@arcade/sdk'
import { PKSim, type PKGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new PKSim(c)
/** Trạng thái theo lượt, bàn bài tự làm mượt nên không cần nội suy. */
export const interpolate = (a: PKGame, b: PKGame, t: number): PKGame => (t < 1 ? a : b)
