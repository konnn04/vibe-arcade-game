import type { HostCtx } from '@arcade/sdk'
import { TycoonSim, type TyState } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new TycoonSim(ctx)
/** TV tự diễn từng nước nên chỉ cần bản mới nhất. */
export const interpolate = (_a: TyState, b: TyState): TyState => b
