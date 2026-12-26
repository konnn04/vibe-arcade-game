import { describe, expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { CLS } from './kit'
import { RaidSim } from './sim'
import { at, build, MISSIONS, solid, T } from './world'
export const make = (n: number, bots: boolean, o: Record<string, string> = {}, seed = 5) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}, P: GamePlayer[] = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: bots, online: true })); return { out, save, s: new RaidSim({ players: P, options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => (save[k] = v), end: (r) => { out.r = r } }) } }
const go = (s: RaidSim, t: number) => { for (let i = 0; i < t; i += 1 / 60) s.step(1 / 60) }
const inp = (d: any = {}) => ({ mx: 0, my: 0, fire: false, j: 0, s: 0, ...d })
const solo = (c = 0) => { const g = make(1, false); g.s.input('p0', inp({ c })); g.s.input('p0', inp({ ok: true })); g.s.step(1 / 60); (g.s as any).asleep = []; g.s.state.e = []; return { ...g, p: g.s.state.p[0] } }

test.each(MISSIONS.map((m, i) => [i + 1, m.name] as const))('màn %i %s: cổng nào cũng có máy phát, trại đứng được', (i) => {
  const w = build(MISSIONS[i - 1], 0); expect(w.gates.length).toBeGreaterThan(4); for (const g of w.gates) expect(g.gens.length).toBeGreaterThan(0)
  for (const c of [...w.camps, w.pad]) { expect(solid(at(w, Math.floor(c.x), c.y - 1))).toBe(true); expect(solid(at(w, Math.floor(c.x), c.y))).toBe(false) }
  for (const s of w.sp) expect(solid(at(w, Math.floor(s.x), s.y)), `${s.k} ${s.x} ${s.y}`).toBe(false)
  expect(build(MISSIONS[i - 1], 0).c).toEqual(w.c)
})
describe('đất đá', () => {
  test('bắn xuống đất thì đào được hố', () => { const { s, p } = solo(); s.input('p0', inp({ my: 1, fire: true })); const y = p.y; go(s, 3); expect(p.y).toBeLessThan(y - 1); expect(s.state.cut.length).toBeGreaterThan(10) })
  test('khối mất chân đỡ thì sập', () => { const { s, p } = solo(), w = s.w, y = p.y, x = 9; for (let k = 0; k < 4; k++) w.c[(y + k) * w.W + x] = T.wood; for (let k = 0; k < 4; k++) w.c[(y + 3) * w.W + x + k] = T.brick; (s as any).wound(x, y, 9); go(s, 0.4); expect(at(w, x + 3, y + 3)).toBe(0) })
  test('phá máy phát thì cổng mở', () => { const { s } = solo(), g = s.w.gates[0]; expect(at(s.w, g.x, g.y)).toBe(T.gate); for (const i of g.gens) (s as any).hurtGen(s.state.it.find((q: any) => q.id === (s as any).genId.get(i))!, 999); for (let i = 0; i < 1500 && at(s.w, g.x, g.y); i++) { s.step(1 / 60); for (const e of [...s.state.e]) (s as any).hurtFoe(e, 999, '', 0) } expect(at(s.w, g.x, g.y)).toBe(0) })
})
test.each(CLS.map((c, i) => [i, c.name] as const))('nghề %i %s: đánh thường và chiêu đều hạ được lính', (c) => {
  for (const spec of [false, true]) { const { s, p } = solo(c); const e = (s as any).spawn('grunt', p.x + (c === 3 ? 1.8 : c === 5 && !spec ? 4 : 3.4), p.y); (s as any).foe = ((f: any) => (q: any, dt: number) => q.k === 'ally' ? f.call(s, q, dt) : undefined)((s as any).foe); if (spec) { e.x = p.x + (c === 2 ? 5 : 3.4) } for (let i = 0; i < 240 && e.hp > 0; i++) { s.input('p0', inp(spec ? { s: 1 } : { fire: true })); s.step(1 / 60) } expect(e.hp, spec ? 'chiêu' : 'thường').toBeLessThan(e.max) }
})
test('đồng đội đứng cạnh thì cứu được, cả đội gục thì mất tim', () => { const { s } = make(2, false); for (const id of ['p0', 'p1']) s.input(id, inp({ ok: true })); s.step(1 / 60); (s as any).asleep = []; const [a, b] = s.state.p; b.x = a.x + 0.5; (s as any).hurt(a, 9, 0); expect(a.down).toBeGreaterThan(0); go(s, 2); expect(a.down).toBe(0); const h = s.state.hearts; a.inv = b.inv = 0; (s as any).hurt(a, 9, 0); (s as any).hurt(b, 9, 0); go(s, 0.2); expect(s.state.hearts).toBe(h - 1); expect(a.hp).toBe(a.max) })
test('đá hất địch và đào đất, đẩy cần lên thì leo tường', () => {
  const { s, p } = solo(), e = (s as any).spawn('grunt', p.x + 1.2, p.y), hp = e.hp; s.input('p0', inp({ k: 1 })); s.step(1 / 60); expect(e.hp).toBeLessThan(hp); expect((s as any).eb.get(e.id).vx).toBeGreaterThan(3); s.state.e = []
  const w = s.w, x = Math.floor(p.x) + 2; for (let y = p.y | 0; y < p.y + 7; y++) for (let k = -2; k < 3; k++) w.c[y * w.W + x + k] = k < 0 ? 0 : T.steel
  const top = p.y; let best = p.y; s.input('p0', inp({ mx: 1, j: 1, k: 1 })); for (let i = 0; i < 150; i++) { s.input('p0', inp({ mx: 0.7, my: -0.7, j: 1, k: 1 })); s.step(1 / 60); best = Math.max(best, p.y) } expect(best).toBeGreaterThan(top + 6)
})
test('cứu bạn thì đổi nhân vật, đồng đội gục bay về', () => {
  for (const swap of ['on', 'off']) { const { s } = make(2, false, { swap }); for (const id of ['p0', 'p1']) s.input(id, inp({ ok: true })); s.step(1 / 60); (s as any).asleep = []; const [a, b] = s.state.p, c = a.c; b.x = a.x + 6; (s as any).hurt(b, 9, 0); a.hp = 1; s.state.it = [{ id: 999, k: 'cage', x: a.x, y: a.y, hp: 1 }]; s.step(1 / 60); expect(a.c === c).toBe(swap === 'off'); expect(b.bub).toBeGreaterThan(0); if (swap === 'on') expect(a.hp).toBe(a.max); expect(s.state.saved).toBe(1) }
})
test('trúng là gục: chỉ một tim', () => { const { s } = make(1, false, { life: 'one' }); s.input('p0', inp({ c: 3 })); expect(s.state.p[0].max).toBe(1) })
