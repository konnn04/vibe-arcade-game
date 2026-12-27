import type { HostCtx } from '@arcade/sdk'
import { MobaSim } from './sim'
export { interpolate } from './net'
export { createView } from './view'
export const createHost = (c: HostCtx) => new MobaSim(c)
