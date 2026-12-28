import { lerp, type HostCtx, type Save } from '@arcade/sdk'
import { GooseSim, type GooseGame } from './sim'
export { createView } from './view'
/** Tiến trình (điểm cấp, huy hiệu) lưu trên máy làm màn hình. */
const saved = (): Save => { try { return JSON.parse(localStorage.getItem('save-goose') ?? '{}') ?? {} } catch { return {} } }
export const createHost = (c: HostCtx) => new GooseSim(c, saved())
/** Ảnh chụp công khai gần như không có gì di chuyển: chỉ đồng hồ và xe ba gác. */
export const interpolate = (a: GooseGame, b: GooseGame, t: number): GooseGame => (a.cart !== undefined && b.cart !== undefined && Math.abs(a.cart - b.cart) < 4 ? { ...b, cart: lerp(a.cart, b.cart, t) } : b)
