import { clamp, wrapAngle } from '@arcade/sdk'

/** Hướng nhìn và mọi thứ tay cầm với hình 3D cùng cần, nằm chung một trang nên không đợi máy chính. */
const num = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k) ?? d); return Number.isFinite(v) ? v : d } catch { return d } }
export const pad = {
  yaw: 0, pitch: 0, /** Lượt vào sân mà góc nhìn này thuộc về. */ sp: -1, mx: 0, my: 0, f: false, j: 0, on: false, can: true, slow: 1, hud: null as any,
  /** Người trốn: khoá chỗ, hướng món đồ, độ lệch so với hướng nhìn, đang giữ nút xoay. */ lock: false, /** Camera đang bay riêng khỏi món đồ. */ fly: false, r: 0, off: 0, spin: false,
  /** Món đang ngắm (loại × 8 + màu), -1 là không có. */ aim: -1, /** Đổi người để xem khi đã bị bắt. */ next: 0,
  sens: clamp(num('hide-sens', 5), 1, 10),
  turn(dx: number, dy: number, k = 1) { const s = (0.0022 + pad.sens * 0.00075) * k * pad.slow; pad.yaw = wrapAngle(pad.yaw - dx * s); pad.pitch = clamp(pad.pitch - dy * s * 0.85, -1.35, 1.3) },
  save() { try { localStorage.setItem('hide-sens', String(pad.sens)) } catch { /* chế độ ẩn danh */ } },
}
