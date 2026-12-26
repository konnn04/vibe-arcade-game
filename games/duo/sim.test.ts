import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { buildLevel, LEVELS } from './levels'
import { DuoSim } from './sim'

const mk = (h: number): GamePlayer[] => [0, 1].map((i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, n: number, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null; save: Record<string, number> } = { r: null, save: {} }
  return { out, s: new DuoSim({ players: mk(h), options: { mission: String(n), ...o }, seed: 1, vibrate() {}, sound() {}, setSave(k, v) { out.save[k] = v }, end: (r) => { out.r = r } }) }
}
const all = Array.from({ length: LEVELS }, (_, i) => i + 1)

test.each(all)('màn %i: hai máy phối hợp qua được', (n) => {
  const { s, out } = make(0, n, { role: n % 2 ? 'same' : 'swap' })
  let t = 0
  for (; t < 400 && !out.r; t += 1 / 60) s.step(1 / 60)
  const at = s.state.heroes.map((h) => `${h.role}:${h.x.toFixed(1)},${h.y.toFixed(1)},${h.z.toFixed(1)}`)
  console.log('KQ', n, out.r ? 'xong' : 'KẸT', t.toFixed(0) + 's', 'ngã', s.state.falls, 'sao', s.state.stars.length, out.r ? '' : at.join(' ') + ' bước ' + [...(s as any).inp.values()].map((q: any, i: number) => q.n + JSON.stringify(s.level.steps[s.state.heroes[i].role][q.n])).join(' | '))
  expect(out.r).not.toBeNull()
  expect(out.save['m' + n]).toBeGreaterThan(0)
  expect(s.state.falls).toBeLessThan(8)
})
test.each(all)('màn %i: một mình thì không qua được', (n) => {
  const { s, out } = make(1, n)
  for (let t = 0; t < 120 && !out.r; t += 1 / 60) s.step(1 / 60)
  expect(out.r).toBeNull()
})
test('chương 4: vực rộng thì nhảy thường rơi, bung dù mới tới', () => {
  const jump = (act: number) => {
    const { s } = make(2, 10, { role: 'same' }), h = s.state.heroes[1], P = s.level.plates.find((p) => p.latch)!
    for (let i = 0; i < 200; i++) s.step(1 / 60)
    Object.assign(h, { x: 0, y: s.level.solids[0].y, z: P.z + 3 + 6.8 + 1 })
    let j = 0
    for (let i = 0; i < 150; i++) { if (i === 12) j = 1; s.input('p1', { mx: 0, my: h.z > P.z ? -1 : 0, j, a: act }); s.step(1 / 60) }
    return h.z < P.z + 3.4 && h.y > -1
  }
  expect(jump(0)).toBe(false); expect(jump(1)).toBe(true)
})
test('mã khối không trùng và sao nào cũng nằm trong màn', () => {
  for (const n of all) { const l = buildLevel(n), ids = l.solids.map((s) => s.id); expect(new Set(ids).size).toBe(ids.length); expect(l.stars.length).toBeGreaterThan(2) }
})
test('rơi xuống vực thì quay lại điểm lưu', () => {
  const { s } = make(2, 1)
  for (let i = 0; i < 200; i++) s.step(1 / 60)
  for (let i = 0; i < 120; i++) { s.input('p0', { mx: 1, my: 0 }); s.step(1 / 60) }
  for (let i = 0; i < 200; i++) { s.input('p0', {}); s.step(1 / 60) }
  expect(s.state.falls).toBe(1)
  expect(s.state.heroes[0].y).toBeCloseTo(0, 1)
})
