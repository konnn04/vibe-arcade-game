import type { HostCtx } from '@arcade/sdk'
import { WolfSim, type WolfState } from './sim'
export { createView } from './view'
/** Hướng dẫn mở đầu chỉ chiếu một lần mỗi buổi chơi, và không chiếu cho cảnh máy tự chơi ở menu. */
let told = false
export const createHost = (c: HostCtx) => { const first = !told && c.players.some((p) => !p.bot); if (first) told = true; return new WolfSim(c, first) }
/** Trạng thái theo pha, hình tự làm mượt nên không cần nội suy. */
export const interpolate = (a: WolfState, b: WolfState, t: number): WolfState => (t < 1 ? a : b)
