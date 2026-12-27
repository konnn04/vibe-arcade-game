import { lerpAngle } from '@arcade/sdk'
import { PETS } from './data'
import { at, solid, T, type Floor } from './gen'
import type { Game, HV } from './sim'
const { hypot, min, cos, sin, exp, atan2, max, abs, ceil } = Math
/** Thú của mình chạy ngay theo cần trên điện thoại, không đợi máy chính; rồi nắn dần về chỗ máy chính báo. */
export function lead() {
  const b = { x: 0, y: 0, a: 0, on: false, key: 0 }, trail: [number, number, number][] = []; let T0 = 0, rolls = -1, roll = 0, ra = 0, cd = 0
  return (h: HV, S: Game, F: Floor, shut: (i: number) => boolean, dt: number, mx: number, my: number, nr: number): HV => {
    const L = min(1, hypot(mx, my)), run = L > 0.12, busy = h.st || h.f & (8 | 64) || S.ph !== 'play'
    T0 += dt; cd -= dt; if (rolls < 0) rolls = nr
    if (busy || !b.on || b.key !== S.fl.seed || hypot(b.x - h.x, b.y - h.y) > 3) { b.x = h.x; b.y = h.y; b.a = h.a; b.on = !busy; b.key = S.fl.seed; trail.length = 0; roll = 0; rolls = nr; return h }
    if (dt <= 0) return { ...h, x: b.x, y: b.y }
    if (nr !== rolls) { rolls = nr; if (cd <= 0) { roll = 0.3; cd = h.k === 3 ? 0.62 : 0.95; ra = run ? atan2(my, mx) : h.a } }
    const stop = (x: number, y: number) => { const i = at(x, y); return solid(F.t[i]) || F.t[i] === T.pit || shut(i) }, hit = (x: number, y: number) => stop(x - 0.36, y - 0.36) || stop(x + 0.36, y - 0.36) || stop(x - 0.36, y + 0.36) || stop(x + 0.36, y + 0.36)
    const go = (dx: number, dy: number) => { const n = max(1, ceil(max(abs(dx), abs(dy)) / 0.3)); for (let i = 0; i < n; i++) { if (!hit(b.x + dx / n, b.y)) b.x += dx / n; if (!hit(b.x, b.y + dy / n)) b.y += dy / n } }
    if (roll > 0) { roll -= dt; go(cos(ra) * 13 * dt, sin(ra) * 13 * dt) }
    else if (run) { const a = atan2(my, mx), v = PETS[h.k].sp * (0.35 + 0.65 * L) * (F.t[at(b.x, b.y)] === T.mud ? 0.6 : 1) * (h.cg > 0 ? 0.78 : 1) * (h.f & 2 ? 1.15 : 1) * (h.f & 1 ? 1.25 : 1); go(cos(a) * v * dt, sin(a) * v * dt); b.a = lerpAngle(b.a, a, min(1, dt * 15)) }
    trail.push([T0, b.x, b.y]); while (trail.length > 2 && trail[0][0] < T0 - 0.45) trail.shift()
    // Máy chính báo chỗ của một lúc trước: so với vệt đã đi, chỉ nắn phần lệch thật
    let far = 1e9, dx = 0, dy = 0; for (const [, x, y] of trail) { const l = hypot(h.x - x, h.y - y); if (l < far) { far = l; dx = h.x - x; dy = h.y - y } }
    if (far > 0.08) { const k = 1 - exp(-(run && far < 1 ? 6 : 13) * dt); b.x += dx * k; b.y += dy * k; for (const q of trail) { q[1] += dx * k; q[2] += dy * k } }
    return { ...h, x: b.x, y: b.y, a: h.a, mv: run ? L : h.mv, ac: roll > 0 ? 3 : h.ac, at: roll > 0 ? 0.3 - roll : h.at }
  }
}
