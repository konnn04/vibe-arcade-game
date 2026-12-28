/** Sân ngẫu nhiên và sân hôm nay: ghép từng khúc theo hạt giống, khúc nào cũng nối thẳng tới khúc sau nên luôn tới được lỗ. */
import { pick, rng, shuffle, type Rng } from '@arcade/sdk'
import { COURSES } from './courses'
import { boat, bumper, cannon, cut, D, gate, link, loop, P, pipe, post, R, slide, spin, walker, Z, RIGHT, type HoleDef, type Obj, type Shape } from './courses/kit'
import { Hole, type Zone } from './geo'

export interface Ref { c: string; i: number; seed: number }
interface Out { f: Shape[]; o: Obj[]; z: Zone[]; open: Shape[] }
/** Mỗi khúc bắt đầu ở (x, y), trả về (x, y) cuối. */
type Piece = (q: Out, r: Rng, x: number, y: number) => [number, number]
const W = 2.6
const PIECES: Record<string, Piece> = {
  straight: (q, r, x, y) => { q.f.push(P(W, [x, y], [x, y + 4])); q.o.push(post(x + (r() - 0.5) * 1.4, y + 2, 0.28)); return [x, y + 4] },
  bend: (q, r, x, y) => { const dx = x > 2 ? -3.5 : x < -2 ? 3.5 : r() < 0.5 ? -3.5 : 3.5; q.f.push(P(W, [x, y], [x, y + 2], [x + dx, y + 4.5], [x + dx, y + 6])); return [x + dx, y + 6] },
  bridge: (q, _r, x, y) => { const s = x > 0 ? -1 : 1; q.f.push(P(W, [x, y], [x, y + 1]), P(0.85, [x, y + 0.5], [x, y + 5.5]), P(1.4, [x, y + 0.6], [x + s * 3, y + 2], [x + s * 3, y + 4], [x, y + 5.4]), P(W, [x, y + 5], [x, y + 6])); q.open.push(R(x, y + 3, 1.3, 3)); return [x, y + 6] },
  sand: (q, r, x, y) => { q.f.push(P(W + 1, [x, y], [x, y + 4.5])); q.z.push(Z(r() < 0.5 ? 'sand' : 'mud', D(x + (r() < 0.5 ? -0.9 : 0.9), y + 2.2, 0.9))); q.o.push(bumper(x + (r() - 0.5), y + 3.4, 0.3)); return [x, y + 4.5] },
  bumpers: (q, r, x, y) => { q.f.push(P(4, [x, y], [x, y + 5])); for (let i = 0; i < 3; i++) q.o.push(bumper(x + (i - 1) * 1.2 + (r() - 0.5) * 0.4, y + 2 + (i % 2) * 1.4, 0.35)); return [x, y + 5] },
  spinner: (q, r, x, y) => { q.f.push(P(W, [x, y], [x, y + 5]), D(x, y + 2.5, 2)); q.o.push(spin(x, y + 2.5, 1.7, 2 + Math.floor(r() * 3), (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.6))); return [x, y + 5] },
  ramp: (q, r, x, y) => { q.f.push(P(W, [x, y], [x, y + 0.6], [x, y + 3, 0.7], [x, y + 4.5, 0.7], [x, y + 6.9], [x, y + 7.5])); q.o.push(post(x + (r() < 0.5 ? -0.6 : 0.6), y + 3.8, 0.3)); return [x, y + 7.5] },
  jump: (q, _r, x, y) => { const s = x > 0 ? -1 : 1; q.f.push(P(2.4, [x, y], [x, y + 1.5], [x, y + 4, 0.7]), P(2.8, [x, y + 6.2], [x, y + 10]), P(1.3, [x, y + 0.8], [x + s * 3.4, y + 2], [x + s * 3.4, y + 7.5], [x, y + 9])); q.open.push(R(x, y + 4.3, 3, 1.2), R(x, y + 6, 3.2, 1.2)); q.z.push(Z('boost', R(x, y + 1.2, 1.3, 1.2), 0, 7.4)); q.o.push(link(x, y + 3.5, x, y + 7)); return [x, y + 10] },
  belt: (q, r, x, y) => { const k = r() < 0.5 ? -1 : 1; q.f.push(R(x, y + 2.6, 4.6, 5.4)); q.z.push(Z('flow', R(x, y + 1.8, 4.6, 1.2), 1.5 * k, 0), Z('flow', R(x, y + 3.6, 4.6, 1.2), -1.5 * k, 0)); return [x, y + 5] },
  pipe: (q, _r, x, y) => { q.f.push(R(x, y + 1.6, 3, 3.6), R(x, y + 7.6, 3, 3.6)); q.o.push(pipe(x, y + 2.6, x, y + 6.8, 0, 0.9)); return [x, y + 9] },
  ice: (q, r, x, y) => { q.f.push(R(x, y + 3, 5, 6.2)); q.z.push(Z('ice', R(x, y + 3, 4.4, 5))); q.o.push(post(x - 1 + r() * 0.4, y + 2, 0.35), post(x + 1 - r() * 0.4, y + 4, 0.35)); return [x, y + 6] },
  cross: (q, r, x, y) => { q.f.push(P(W, [x, y], [x, y + 1]), R(x, y + 2.8, 7, 3.8), P(W, [x, y + 4.5], [x, y + 5.5])); q.o.push(walker(pick(r, ['duck', 'bike', 'cat']), 1.4 + r(), 0.33, [[x - 2.9, y + 2.2], [x + 2.9, y + 2.2], [x + 2.9, y + 3.4], [x - 2.9, y + 3.4]], r())); return [x, y + 5.5] },
  gates: (q, r, x, y) => { q.f.push(P(2.2, [x, y], [x, y + 5])); q.o.push(gate(x - 1.1, y + 1.6, x + 1.1, y + 1.6, 3, 0.45, r()), slide(x - 0.5, y + 3.6, x + 0.5, y + 3.6, 1.1, RIGHT, 2.6, 'lantern', r())); return [x, y + 5] },
  boats: (q, r, x, y) => { q.f.push(R(x, y + 1, 4, 2.4), R(x, y + 7, 4, 2.4)); q.o.push(boat(x, y + 3.25, x, y + 4.75, 2, 2.2, 6 + r() * 2, r()), link(x, y + 2, x, y + 6)); q.open.push(R(x, y + 2.2, 2, 0.6), R(x, y + 5.8, 2, 0.6)); return [x, y + 7.5] },
  loop: (q, _r, x, y) => { const s = x > 0 ? -1 : 1; q.f.push(P(2.4, [x, y], [x, y + 3.2]), P(2.4, [x, y + 4], [x, y + 7]), P(1.2, [x, y + 3], [x, y + 4.2]), P(1.4, [x, y + 0.8], [x + s * 3, y + 2.4], [x + s * 3, y + 5], [x, y + 6])); q.o.push(loop(x, y + 3.5, 0, 0.9, 5), post(x - 0.95, y + 3.4, 0.2), post(x + 0.95, y + 3.4, 0.2), link(x, y + 2.8, x, y + 4.4)); return [x, y + 7] },
}
void cannon
void cut

const NAMES = ['Bến Dừa Nước', 'Xóm Sen Hồng', 'Chợ Bông Súng', 'Cầu Me Chua', 'Rạch Phượng Đỏ', 'Đồi Trúc Xanh', 'Ngõ Lúa Vàng', 'Vườn Mù U', 'Bến Sông Trăng', 'Xóm Cây Đa', 'Chợ Phiên Sớm', 'Cầu Ván Cũ', 'Rạch Cá Linh', 'Đồi Sim Tím', 'Ngõ Hoa Giấy', 'Vườn Ổi Xá Lị']
export function generate(seed: number): HoleDef {
  for (let k = 0; ; k++) {
    const r = rng(seed * 31 + k * 7919), q: Out = { f: [D(0, 0.2, 1.7)], o: [], z: [], open: [] }
    const names = shuffle(r, Object.keys(PIECES)).slice(0, 2 + (r() < 0.45 ? 1 : 0))
    let x = 0, y = 1
    for (const n of names) [x, y] = PIECES[n](q, r, x, y)
    q.f.push(P(W, [x, y - 0.4], [x, y + 1.5]), D(x, y + 2.4, 1.9))
    const def: HoleDef = { name: pick(r, NAMES), par: names.length > 2 ? 4 : 3, tee: [0, 0], cup: [x, y + 2.8], f: q.f, o: q.o, z: q.z, open: q.open, stars: [] }
    if (k > 8 || new Hole(def).way(0, 0) < 150) return def
  }
}
const memo = new Map<string, HoleDef>()
export function defOf(ref: Ref): HoleDef {
  const c = COURSES.find((q) => q.id === ref.c)
  if (c) return c.holes[ref.i % c.holes.length]
  const key = ref.seed + ':' + ref.i
  let d = memo.get(key)
  if (!d) memo.set(key, (d = generate(ref.seed + ref.i * 101)))
  return d
}
export const holeKey = (r: Ref) => `${r.c}:${r.i}:${r.seed}`
