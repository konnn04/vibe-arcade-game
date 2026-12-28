import type { HostCtx } from '@arcade/sdk'
import { WolfSim, type WolfState } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new WolfSim(c)
/** Trạng thái theo pha, hình tự làm mượt nên không cần nội suy. */
export const interpolate = (a: WolfState, b: WolfState, t: number): WolfState => (t < 1 ? a : b)
