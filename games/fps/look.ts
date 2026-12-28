import { clamp, wrapAngle } from '@arcade/sdk'

/**
 * Hướng nhìn nằm ngay trên điện thoại: tay cầm ghi vào đây, hình 3D cùng trang đọc ra vẽ luôn,
 * nên vuốt tới đâu xoay tới đó, không đợi máy chính. Luật chơi chỉ nhận góc đã xoay xong.
 */
const num = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k) ?? d); return Number.isFinite(v) ? v : d } catch { return d } }
export const pad = {
  yaw: 0, pitch: 0, /** Lần vào sân mà góc nhìn này thuộc về. */ sp: -1, mx: 0, my: 0, f: false, a: false, c: false, j: 0, /** Tay cầm đang mở. */ on: false, /** Còn đạn và không bận nạp. */ can: true,
  /** Tâm lướt qua địch thì vuốt chậm lại cho dễ dừng. */ slow: 1, /** Hồng tâm đang nằm trên địch. */ hot: false, zoom: 1,
  sens: clamp(num('fps-sens', 5), 1, 10), auto: num('fps-auto', 0) > 0,
  turn(dx: number, dy: number, k = 1) { const s = ((0.0022 + pad.sens * 0.00075) * k * pad.slow) / pad.zoom; pad.yaw = wrapAngle(pad.yaw - dx * s); pad.pitch = clamp(pad.pitch - dy * s * 0.85, -1.4, 1.4) },
  /** Ảnh từng khẩu súng, hình 3D cùng trang chụp sẵn cho tay cầm. */ pics: [] as string[],
  save() { try { localStorage.setItem('fps-sens', String(pad.sens)); localStorage.setItem('fps-auto', pad.auto ? '1' : '0') } catch { /* chế độ ẩn danh */ } },
}
