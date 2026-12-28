import type { HostCtx } from '@arcade/sdk'
import './en'
import { DrawSim, type DrawState } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new DrawSim(c)
/** Toàn chữ và nét đã chốt, không cần nội suy. */
export const interpolate = (a: DrawState, b: DrawState, t: number): DrawState => (t < 1 ? a : b)
