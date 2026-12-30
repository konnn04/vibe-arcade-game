import { STEP, walk, type Body, type World } from '../hide/world'
import { clamp } from '@arcade/sdk'

const { sin, cos, hypot } = Math
/** Thân người trốn: on là đang bám tường, wa là hướng mặt tường quay ra. */
export interface Crawler extends Body { on: boolean; wa: number }
/** Bề ngang của người trốn và tốc độ bò trên tường. */
export const CR = 0.2, CREEP = 2.1, CLIMB = 3.4
const GAP = CR + 0.012, BODY = 1.05
const back = (w: World, x: number, y: number, z: number, a: number) => w.hit(x - sin(a) * 0.3, y + 0.35, z - cos(a) * 0.3, 0.5, 0.06, true)
/** Bức tường bám được gần nhất, null là không có. */
export function wallBy(w: World, b: Crawler, far = 1): { x: number; z: number; a: number } | null {
  let o: { x: number; z: number; a: number } | null = null, bd = far
  for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2, r = w.ray(b.x, b.y + 0.7, b.z, sin(u), 0, cos(u), bd); if (r.n < 0) continue; const x = b.x + sin(u) * (r.t - GAP), z = b.z + cos(u) * (r.t - GAP), a = u + Math.PI; if (!back(w, x, b.y, z, a) || w.hit(x, b.y + 0.03, z, BODY, CR - 0.03)) continue; bd = r.t; o = { x, z, a } }
  return o
}
/** Một nhịp của người trốn: đi bộ hoặc bò trên tường. Luật chơi và điện thoại dùng chung nên đoán trước được vị trí. */
export function prowl(w: World, b: Crawler, mx: number, my: number, yaw: number, spd: number, grab: boolean, jump: boolean, dt: number) {
  if (grab) { if (b.on) { b.on = false; b.gr = false; b.vx = b.vy = b.vz = 0 } else { const t = wallBy(w, b); if (t) { b.on = true; b.x = t.x; b.z = t.z; b.wa = t.a; b.y += 0.02; b.vx = b.vy = b.vz = 0; b.gr = false } } }
  if (!b.on) { walk(w, b, mx, my, yaw, spd, jump, dt); return }
  if (jump) { b.on = false; b.gr = false; b.vx = sin(b.wa) * 3.4; b.vz = cos(b.wa) * 3.4; b.vy = 4.2; return }
  // Cần gạt theo hướng nhìn: sang phải là sang phải trên hình, đẩy lên là trèo lên
  const tx = cos(b.wa), tz = -sin(b.wa), side = -cos(yaw) * tx + sin(yaw) * tz < 0 ? -1 : 1, l = hypot(mx, my), k = (l > 1 ? 1 / l : 1) * CREEP * Math.min(1, spd / 5), u = mx * side * k, v = -my * k, a = 1 - Math.exp(-16 * dt)
  b.vx += (tx * u - b.vx) * a; b.vz += (tz * u - b.vz) * a; b.vy += (v - b.vy) * a; if (l < 0.01 && hypot(b.vx, b.vy, b.vz) < 0.05) b.vx = b.vy = b.vz = 0
  const free = (x: number, y: number, z: number) => !w.hit(x, y + 0.03, z, BODY, CR - 0.03) && !!back(w, x, y, z, b.wa), x = b.x + b.vx * dt, z = b.z + b.vz * dt, m = w.map
  if (Math.abs(x) < m.W - CR && Math.abs(z) < m.H - CR && free(x, b.y, z)) { b.x = x; b.z = z } else b.vx = b.vz = 0
  const f = w.floor(b.x, b.y + STEP, b.z, CR - 0.03), y = b.y + b.vy * dt
  if (b.vy < 0 && y <= f) { b.y = f; b.vy = 0; if (my > 0.35) { b.on = false; b.gr = true } } else if (y - w.floor(b.x, 0.6, b.z, CR - 0.03, true) < CLIMB && free(b.x, y, b.z)) b.y = y; else b.vy = 0
}
/** Nhanh chậm theo tư thế: vừa giữ dáng vừa đi thì lết chậm hơn. */
export const paceOf = (go: number, dash: boolean) => (dash ? Math.max(0.8, go) * 1.35 : go)
export const speedOf = (b: Crawler) => (b.on ? hypot(b.vx, b.vy, b.vz) : hypot(b.vx, b.vz))
export const turnTo = (a: number, to: number, k: number) => { const d = Math.atan2(sin(to - a), cos(to - a)); return a + clamp(d, -k, k) }
