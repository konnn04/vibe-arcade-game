
// Shared only by the local controller and its renderer. The host validates all actions.
export const look = { active:false, a:Math.PI/2, p:0, aim:false, /** Nghiêng đầu: -1 trái, 1 phải. */ ln:0, map:false, fire:false, /** Bản đồ lớn: tâm và mức phóng. */ mx:0, mz:0, mk:1, /** Bị loại: bấm Trước/Sau để đổi người xem. */ step:0, using:'', out:false, /** Đang kéo để nhìn. */ drag:false, /** Tâm đang nằm trên địch, và mức vuốt chậm lại khi tâm lướt gần địch. */ hot:false, slow:1, /** Mức phóng khi ngắm. */ zoom:1 }
const read = (k: string, d: number, lo: number, hi: number) => { try { const v = Number(localStorage.getItem('sr-' + k) ?? d); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d } catch { return d } }
/** Cài đặt riêng của Sinh Tồn, lưu trên điện thoại. gyro: 0 tắt, 1 chỉ khi ngắm, 2 luôn bật. */
export const opt = { ads: read('ads', 5, 1, 10), gyro: read('gyro', 0, 0, 2), gk: read('gk', 5, 1, 10), inv: read('inv', 0, 0, 1) > 0, assist: read('assist', 1, 0, 1) > 0, grab: read('grab', 2, 0, 2), /** Nút Bắn: 0 bên phải, 1 cả hai bên, 2 bên trái. */ side: read('side', 0, 0, 2) }
export function saveOpt() { try { for (const [k, v] of Object.entries(opt)) localStorage.setItem('sr-' + k, String(+v)) } catch { /* chế độ ẩn danh */ } }
/** Giữ bản đồ trong khung khi kéo hoặc phóng. */
export function pan(dx: number, dz: number, k = 1) {
  look.mk = Math.min(7, Math.max(1, look.mk * k))
  const m = 470 * (1 - 1 / look.mk)
  look.mx = Math.min(m, Math.max(-m, look.mx + dx)); look.mz = Math.min(m, Math.max(-m, look.mz + dz))
}
