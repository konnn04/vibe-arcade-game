import type { HostCtx } from '@arcade/sdk'
import { BuckSim, type BuckGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new BuckSim(c)
/** Trạng thái theo pha, hình tự làm mượt nên không cần nội suy. */
export const interpolate = (a: BuckGame, b: BuckGame, t: number): BuckGame => (t < 1 ? a : b)
