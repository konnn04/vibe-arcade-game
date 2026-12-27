import type { Arena } from './data'
import type { MobaGame } from './sim'
const { hypot, max, min, exp } = Math
/** Máy quay tường thuật cho TV: tìm chỗ đang đánh nhau, phóng vào, cắt cảnh khi ở xa, lúc yên thì theo từng tướng. */
export class Director {
  x = 0; y = 0; span = 34; kind: 'wide' | 'fight' | 'tower' | 'boss' | 'follow' | 'kill' = 'wide'; focus = -1; cuts = 0
  private hp = new Map<number, number>(); private heat = new Map<number, number>(); private s: number[] = []; private hold = 0; private shot = 0; private seen = -1; private kill = { x: 0, y: 0, t: 0 }; private tw = { i: 0, t: 0 }; private turn = 0; private tx = 0; private ty = 0; private tz = 34; private first = true
  constructor(private A: Arena, private spots: { x: number; y: number }[]) {}
  update(S: MobaGame, dt: number) {
    if (S.ph === 'over') { const c = this.spots[this.spots.length - 2 + (1 - S.win)]; return this.move(c.x, c.y, 19, dt, 'tower') }
    const H = S.h.filter((h) => !h.rs)
    for (const h of S.h) { const o = this.hp.get(h.id) ?? h.hp, lost = max(0, o - h.hp) / h.mh; this.hp.set(h.id, h.hp); this.heat.set(h.id, min(1.5, (this.heat.get(h.id) ?? 0) * exp(-dt * 0.8) + (h.rs ? 0 : lost * 4))) }
    S.s.forEach((v, i) => { if (this.s[i] !== undefined && v < this.s[i]) { this.tw = { i, t: v < 45 || i >= S.s.length - 2 ? 2.5 : 1.2 } } this.s[i] = v }); this.tw.t -= dt; this.kill.t -= dt; this.hold -= dt; this.shot += dt
    const last = S.ev.length ? S.ev[S.ev.length - 1].i : 0; if (this.seen < 0) this.seen = last; for (const e of S.ev) if (e.i > this.seen && e.k === 'kill') this.kill = { x: e.x!, y: e.y!, t: 1.7 }; this.seen = max(this.seen, last)
    if (!H.length) return this.move(0, 0, 34, dt, 'wide')
    // Chấm điểm từng cụm người quanh mỗi tướng
    let best = null as null | { v: number; x: number; y: number; z: number; id: number; k: Director['kind'] }
    const add = (v: number, x: number, y: number, z: number, id: number, k: Director['kind']) => { if (hypot(x - this.tx, y - this.ty) < 9) v *= 1.45; if (!best || v > best.v) best = { v, x, y, z, id, k } }
    for (const h of H) { const L = H.filter((q) => hypot(q.x - h.x, q.y - h.y) < 10.5), a = L.filter((q) => q.t === 0).length, b = L.length - a, hot = L.reduce((s, q) => s + this.heat.get(q.id)!, 0), low = L.filter((q) => q.hp < q.mh * 0.35).length; if (!a || !b) continue; const x0 = min(...L.map((q) => q.x)), x1 = max(...L.map((q) => q.x)), y0 = min(...L.map((q) => q.y)), y1 = max(...L.map((q) => q.y)); add(min(a, b) * 1.6 + hot * 3 + (hot > 0.1 ? low * 1.2 : 0), (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0 + 13, (y1 - y0) * 1.9 + 13), h.id, hot > 0.15 ? 'fight' : 'follow') }
    if (this.kill.t > 0) add(6, this.kill.x, this.kill.y, 18, -1, 'kill')
    if (this.tw.t > 0) { const q = this.spots[this.tw.i], c = this.tw.i >= this.spots.length - 2; add(c ? 7 : 2.6, q.x, q.y, 23, -1, 'tower') }
    for (let i = 0; i < S.j.length; i += 6) if (S.j[i + 1] % 3 === 2 && S.j[i + 4] < 99 && H.some((h) => hypot(h.x - S.j[i + 2], h.y - S.j[i + 3]) < 11)) add(4.2, S.j[i + 2], S.j[i + 3], 23, -1, 'boss')
    const B = best as null | { v: number; x: number; y: number; z: number; id: number; k: Director['kind'] }
    if (B && B.v > 1.5) { const far = hypot(B.x - this.tx, B.y - this.ty) > 9; if (!far || this.hold <= 0) { if (far) { this.hold = 2.6; this.shot = 0 } this.focus = B.id; return this.move(B.x, B.y, max(19, min(34, B.z)), dt, B.k) } return this.move(this.tx, this.ty, this.tz, dt, this.kind) }
    // Yên ắng: theo từng tướng một lúc, ưu tiên người đang lên chân
    if (this.kind !== 'follow' || this.shot > 7 || !H.some((h) => h.id === this.focus)) { if (this.hold > 0) return this.move(this.tx, this.ty, this.tz, dt, this.kind); const L = [...H].sort((p, q) => q.k * 2 + q.g / 1500 - q.d - p.k * 2 - p.g / 1500 + p.d); this.focus = L[this.turn++ % L.length].id; this.shot = 0; this.hold = 2 }
    const h = H.find((q) => q.id === this.focus)!; this.move(h.x + Math.cos(h.a) * 2, h.y + Math.sin(h.a), 25, dt, 'follow')
  }
  private move(x: number, y: number, z: number, dt: number, k: Director['kind']) {
    const A = this.A; x = max(-A.HX + z * 0.32, min(A.HX - z * 0.32, x)); y = max(-A.HY + z * 0.12, min(A.HY - z * 0.12, y)); this.tx = x; this.ty = y; this.tz = z; this.kind = k
    if (this.first || hypot(x - this.x, y - this.y) > 22) { this.x = x; this.y = y; this.span = z * (this.first ? 1 : 1.25); this.first = false; this.cuts++; return }
    const f = 1 - exp(-dt * 2.6), g = 1 - exp(-dt * 1.7); this.x += (x - this.x) * f; this.y += (y - this.y) * f; this.span += (z - this.span) * g
  }
}
