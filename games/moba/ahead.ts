import { clamp, lerpAngle } from '@arcade/sdk'
import { HEROES, ITEMS, type Arena } from './data'
import type { HV, MobaGame } from './sim'
const { hypot, min, cos, sin, exp, atan2 } = Math

/** Tướng của mình chạy ngay theo cần trên điện thoại, không đợi máy chính; rồi nắn dần về chỗ máy chính báo. */
export function lead(A: Arena, spots: () => { x: number; y: number; core: boolean }[]) {
  const body = { x: 0, y: 0, a: 0, on: false }, trail: [number, number, number][] = []
  let T = 0
  const push = (x: number, y: number, r: number) => { const dx = body.x - x, dy = body.y - y, l = hypot(dx, dy); if (l < r) { body.x = x + (dx / (l || 1)) * r; body.y = y + (dy / (l || 1)) * r } }
  return (h: HV, S: MobaGame, dt: number, mx: number, my: number): HV => {
    const L = min(1, hypot(mx, my)), run = L > 0.12
    T += dt
    // Choáng, hạ gục, bị kéo hay lướt xa thì theo hẳn máy chính
    if (S.ph !== 'play' || h.rs || h.f & 1 || !body.on || hypot(body.x - h.x, body.y - h.y) > 3.4) { Object.assign(body, { x: h.x, y: h.y, a: h.a, on: S.ph === 'play' && !h.rs }); trail.length = 0; return h }
    if (dt > 0) {
      if (run) {
        const a = atan2(my, mx), v = HEROES[h.h].spd * (1 + h.i.reduce((q, i) => q + (ITEMS[i].spd ?? 0), 0)) * (0.45 + 0.55 * L) * (h.ac === 9 && h.at < 0.18 ? 0.45 : h.f & 2 ? 0.65 : 1)
        body.x += cos(a) * v * dt; body.y += sin(a) * v * dt; body.a = lerpAngle(body.a, a, min(1, dt * 15))
        for (const [x, y, r] of A.rocks) push(x, y, r + 0.44)
        spots().forEach((s, i) => { if (S.s[i] > 0) push(s.x, s.y, (s.core ? 3 : 1.5) + 0.385) })
        body.x = clamp(body.x, -A.HX + 0.6, A.HX - 0.6); body.y = clamp(body.y, -A.HY + 0.6, A.HY - 0.6)
      } else body.a = h.a
      trail.push([T, body.x, body.y]); while (trail.length > 2 && trail[0][0] < T - 0.45) trail.shift()
      let far = 1e9, dx = 0, dy = 0; for (const [, x, y] of trail) { const l = hypot(h.x - x, h.y - y); if (l < far) { far = l; dx = h.x - x; dy = h.y - y } }
      if (far > 0.1) { const k = 1 - exp(-(run && far < 1 ? 6 : 13) * dt); body.x += dx * k; body.y += dy * k; for (const q of trail) { q[1] += dx * k; q[2] += dy * k } }
    }
    return { ...h, x: body.x, y: body.y, a: run && h.ac !== 9 && h.ac !== 2 ? body.a : h.a, v: run ? L : h.v }
  }
}
