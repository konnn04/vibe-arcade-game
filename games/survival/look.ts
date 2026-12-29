
// Shared only by the local controller and its renderer. The host validates all actions.
export const look = { active:false, a:Math.PI/2, p:0, aim:false, map:false, fire:false, /** Bản đồ lớn: tâm và mức phóng. */ mx:0, mz:0, mk:1, /** Bị loại: bấm Trước/Sau để đổi người xem. */ step:0, using:'', out:false }
/** Giữ bản đồ trong khung khi kéo hoặc phóng. */
export function pan(dx: number, dz: number, k = 1) {
  look.mk = Math.min(7, Math.max(1, look.mk * k))
  const m = 470 * (1 - 1 / look.mk)
  look.mx = Math.min(m, Math.max(-m, look.mx + dx)); look.mz = Math.min(m, Math.max(-m, look.mz + dz))
}
