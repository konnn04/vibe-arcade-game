import type { HostCtx } from '@arcade/sdk'
import { BluffSim, type BluffGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new BluffSim(c)
/** Trạng thái theo pha, hình tự làm mượt nên không cần nội suy. */
export const interpolate = (a: BluffGame, b: BluffGame, t: number): BluffGame => (t < 1 ? a : b)
