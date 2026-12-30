import { clamp, wrapAngle } from '@arcade/sdk'

/**
 * Hướng nhìn nằm ngay trên điện thoại: tay cầm ghi vào đây, hình 3D cùng trang đọc ra vẽ luôn,
 * nên vuốt tới đâu xoay tới đó, không đợi máy chính. Luật chơi chỉ nhận góc đã xoay xong.
 */
const num = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k) ?? d); return Number.isFinite(v) ? v : d } catch { return d } }
const str = (k: string, d: string, ok: string[]) => { try { const v = localStorage.getItem(k) ?? d; return ok.includes(v) ? v : d } catch { return d } }
/** Hồng tâm mỗi người tự chọn, lưu trên máy mình. */
export const XHAIR = ['#fff', '#5dff8f', '#4fe3ff', '#ffe34d', '#ff6ad5'], XKIND = ['plus', 'dot', 'ring'], XSIZE = [0.7, 1, 1.6]
export const pad = {
  xs: str('fps-xs', 'plus', XKIND), xk: clamp(num('fps-xk', 1), 0.7, 1.6), xc: clamp(Math.round(num('fps-xc', 0)), 0, 4),
  yaw: 0, pitch: 0, /** Lần vào sân mà góc nhìn này thuộc về. */ sp: -1, mx: 0, my: 0, f: false, a: false, c: false, l: false, /** Đang chạy nhanh, bấm ngồi là trượt. */ fast: false, ln: 0, j: 0, /** Tay cầm đang mở. */ on: false, /** Còn đạn và không bận nạp. */ can: true,
  /** Tâm lướt qua địch thì vuốt chậm lại cho dễ dừng. */ slow: 1, /** Hồng tâm đang nằm trên địch. */ hot: false, zoom: 1, /** Đếm phát đã bắn trên máy này. */ n: 0,
  /** Giữ nút Bắn thì mở ngắm, thả ra mới bắn: 0 tắt, 1 súng có ống ngắm, 2 mọi súng. */ hold: clamp(Math.round(num('fps-hold', 1)), 0, 2),
  sens: clamp(num('fps-sens', 5), 1, 10), auto: num('fps-auto', 0) > 0,
  turn(dx: number, dy: number, k = 1) { const s = ((0.0022 + pad.sens * 0.00075) * k * pad.slow) / pad.zoom; pad.yaw = wrapAngle(pad.yaw - dx * s); pad.pitch = clamp(pad.pitch - dy * s * 0.85, -1.4, 1.4) },
  /** Ảnh từng khẩu súng, hình 3D cùng trang chụp sẵn cho tay cầm. */ pics: [] as string[],
  save() { try { localStorage.setItem('fps-sens', String(pad.sens)); localStorage.setItem('fps-auto', pad.auto ? '1' : '0'); localStorage.setItem('fps-hold', String(pad.hold)); localStorage.setItem('fps-xs', pad.xs); localStorage.setItem('fps-xk', String(pad.xk)); localStorage.setItem('fps-xc', String(pad.xc)) } catch { /* chế độ ẩn danh */ } },
}
