import { clamp, wrapAngle } from '@arcade/sdk'

const num = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k) ?? d); return Number.isFinite(v) ? v : d } catch { return d } }
/** Tay cầm và hình 3D nằm chung một trang nên dùng chung chỗ này. */
export const pad = {
  yaw: 0, pitch: 0, sp: -1, mx: 0, my: 0, f: false, j: 0, on: false, zoom: false, hud: null as any, sens: clamp(num('angler-sens', 5), 1, 10),
  turn(dx: number, dy: number, k = 1) { const s = (0.0022 + pad.sens * 0.00075) * k * (pad.zoom ? 0.4 : 1); pad.yaw = wrapAngle(pad.yaw - dx * s); pad.pitch = clamp(pad.pitch - dy * s * 0.85, -1.35, 1.4) },
  save() { try { localStorage.setItem('angler-sens', String(pad.sens)) } catch { /* chế độ ẩn danh */ } },
}
