import { walk, type Body, type World } from './world'

/** Luật đôi chân: máy chính và điện thoại cùng chạy đoạn này nên người chơi thấy mình đi ngay, khỏi đợi mạng. */
const { hypot, min, max, atan2 } = Math
export const SPEED = 5.5, DASH = 7, SLIP = 0.85
export interface Legs { /** Còn trượt bao lâu. */ sl: number; way: number; /** Chờ mới được trượt tiếp. */ again: number; c: boolean; run: boolean; lie: boolean; /** Vừa chạy nhanh xong, chưa đưa súng lên kịp. */ ready: number }
export const legs = (): Legs => ({ sl: 0, way: 0, again: 0, c: false, run: false, lie: false, ready: 0 })
export interface Step { mx: number; my: number; /** Ngồi. */ c: boolean; /** Nằm. */ l: boolean; f: boolean; a: boolean; /** Đang thay đạn. */ load: boolean; /** Không được chạy nhanh. */ calm?: boolean }

export function stride(w: World, b: Body, q: Legs, n: Step, yaw: number, mul: number, jump: boolean, dt: number) {
  const push = min(1, hypot(n.mx, n.my)), was = q.run
  // Đẩy cần hết cỡ về trước là chạy nhanh; bấm ngồi lúc đang chạy nhanh là trượt
  q.run = !n.calm && push > (was ? 0.74 : 0.86) && -n.my > push * (was ? 0.5 : 0.64) && !n.c && !n.l && !n.f && !n.a && !n.load && q.sl <= 0
  q.again = max(0, q.again - dt)
  if (n.c && !q.c && was && b.gr && q.again <= 0 && hypot(b.vx, b.vz) > 4.3) { q.sl = SLIP; q.way = atan2(b.vx, b.vz) }
  q.c = n.c
  if (q.sl > 0) { q.sl -= dt; q.way -= n.mx * dt * 1.3; if (q.sl <= 0 || jump) { q.sl = 0; q.again = 0.45 } }
  q.ready = was && !q.run && q.sl <= 0 ? 0.16 : max(0, q.ready - dt)
  q.lie = n.l && q.sl <= 0 && b.gr
  if (q.sl > 0) walk(w, b, 0, -1, q.way, (4.6 + 4.6 * q.sl / SLIP) * mul, false, true, dt)
  else walk(w, b, n.mx, n.my, yaw, mul * (q.lie ? 1.2 : q.run ? DASH : SPEED * (n.c ? 0.48 : n.a ? 0.62 : 1) * (n.f && !n.c ? 0.9 : 1)), jump && !q.lie, n.c || q.lie, dt)
}
