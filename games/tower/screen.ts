import type { HostCtx, Save } from '@arcade/sdk'
import { TowerSim } from './sim'
export { interpolate } from './net'
export { createView } from './view'

/** Tiến trình lưu trên máy làm màn hình: dùng cho điểm thành thạo và huy hiệu đã có. */
const readSave = (): Save => { try { return JSON.parse(localStorage.getItem('save-tower') ?? '{}') } catch { return {} } }
/** Số ngày, để thử thách hôm nay giống nhau cả ngày. */
export const createHost = (c: HostCtx) => new TowerSim(c, readSave(), Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000))
