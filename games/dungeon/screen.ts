import type { HostCtx, Save } from '@arcade/sdk'
import { DungeonSim } from './sim'
export { interpolate } from './net'
export { createView } from './view'
/** Tiến trình lưu của màn này: máy chủ cần đọc lại để biết đã mở những gì. */
const saved = (): Save => { try { return JSON.parse(localStorage.getItem('save-dungeon') ?? '{}') ?? {} } catch { return {} } }
export const createHost = (c: HostCtx) => new DungeonSim(c, saved())
