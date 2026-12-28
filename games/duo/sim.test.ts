import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { buildLevel, FREE, jetOn, LEVELS, levelName } from './levels'
import manifest from './manifest'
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
  for (; t < 900 && !out.r; t += 1 / 60) s.step(1 / 60)
  const at = s.state.heroes.map((h) => `${h.role}:${h.x.toFixed(1)},${h.y.toFixed(1)},${h.z.toFixed(1)}`)
  console.log('KQ', n, out.r ? 'xong' : 'KẸT', t.toFixed(0) + 's', 'ngã', s.state.falls, 'sao', s.state.stars.length, out.r ? '' : at.join(' ') + ' bước ' + [...(s as any).inp.values()].map((q: any, i: number) => q.n + JSON.stringify(s.level.steps[s.state.heroes[i].role][q.n])).join(' | '))
  expect(out.r).not.toBeNull()
  expect(out.save['m' + n]).toBeGreaterThan(0)
  expect(s.state.falls).toBeLessThan(8)
}, 60000)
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

// ---- Chương 5: lửa và nước
const temple = all.filter((n) => buildLevel(n).ch === 4)
const sim = (n: number) => { const q = make(2, n); for (let i = 0; i < 200; i++) q.s.step(1 / 60); return q }
const run = (s: DuoSim, t: number, f?: () => void) => { for (let i = 0; i < t * 60; i++) { f?.(); s.step(1 / 60) } }
test('chương 5 có tám màn, màn đầu mở sẵn', () => { expect(temple).toHaveLength(8); expect(temple[0]).toBe(FREE) })
test('ai nấy chỉ đi được hồ của mình, nhựa độc thì hại cả hai', () => {
  for (const el of [0, 1, 2] as const) for (const r of [0, 1]) {
    const { s } = sim(14), P = s.level.pools.find((p) => p.el === el)!, h = s.state.heroes[r]
    Object.assign(h, { x: P.x, y: P.y, z: P.z, gr: true }); s.step(1 / 60)
    expect(h.out > 0, `vai ${r} hồ ${el}`).toBe(el !== r)
  }
})
test('hồ sát mép sàn thì không lách ra rìa để né được', () => { const { s } = sim(13), P = s.level.pools.find((p) => p.el === 0)!, h = s.state.heroes[1]; Object.assign(h, { x: -5.7, y: P.y, z: P.z }); s.step(1 / 60); expect(h.out).toBeGreaterThan(0) })
test('nhảy hết sức cũng không qua nổi hồ của bạn', () => {
  for (const n of temple) for (const p of buildLevel(n).pools.filter((q) => q.f)) expect(p.d).toBeGreaterThan(6)
  const { s } = sim(15), P = s.level.pools[0], h = s.state.heroes[0]
  expect(P.el).toBe(1); Object.assign(h, { x: 0, y: P.y, z: P.z + P.d / 2 + 2 })
  let j = 0; run(s, 2.5, () => { if (h.z < P.z + P.d / 2 + 0.05) j = 1; s.input('p0', { mx: 0, my: -1, j }) })
  expect(s.state.falls).toBeGreaterThan(0)
})
test('hồ đổi dòng khi giẫm nút, lúc đang đổi thì vô hại', () => {
  const { s } = sim(15), P = s.level.pools[0], pl = s.level.plates.find((q) => q.f === P.f)!, [a, b] = s.state.heroes
  Object.assign(b, { x: pl.x, y: pl.y, z: pl.z }); s.step(1 / 60); expect(s.state.pools[0]).toBe(3)
  Object.assign(a, { x: P.x, y: P.y, z: P.z }); run(s, 0.3); expect(a.out).toBe(0); run(s, 0.5); expect(s.state.pools[0]).toBe(0); expect(a.out).toBe(0)
  Object.assign(b, { x: 0, z: pl.z - 1 }); run(s, 1); expect(s.state.falls).toBe(1)
})
test('ngọc chỉ đúng vai mới nhặt được', () => { for (const r of [0, 1]) { const { s } = sim(13), i = s.level.stars.findIndex((q) => q.el === 0), g = s.level.stars[i]; Object.assign(s.state.heroes[r], { x: g.x, y: g.y - 0.6, z: g.z, gr: false }); s.step(1 / 60); expect(s.state.stars.includes(i)).toBe(r === 0) } })
test('khối đá: người đúng hệ đẩy tới nút, có người ngã thì về chỗ cũ', () => {
  const { s } = sim(14), B = s.level.solids.find((q) => q.push?.el === 0)!, c = s.level.checks.filter((q) => q.z > B.z).length - 1, at = () => s.state.dyn[(s as any).bodies.find((q: any) => q.id === B.id).di][2], [a, b] = s.state.heroes
  ;(s as any).cp = c; Object.assign(a, { x: B.x, y: B.y - B.h, z: B.z + 1.6 }); Object.assign(b, { x: 0, y: B.y - B.h, z: B.z + 2.4 })
  run(s, 4, () => s.input('p0', { mx: 0, my: -1 })); expect(at()).toBeCloseTo(B.push!.end, 1); expect(s.state.flags).toContain(s.level.plates.find((q) => Math.abs(q.z - B.push!.end) < 0.1 && Math.abs(q.x - B.x) < 0.1)!.f)
  s.input('p0', {}); b.gr = false; b.y = -50; run(s, 2); expect(s.state.falls).toBe(1); expect(at()).toBeCloseTo(B.z, 1); expect(a.z).toBeCloseTo(s.level.checks[c].z, 1)
})
test('nồi hơi cần cả hai cùng làm', () => {
  const go = (who: number[]) => { const { s } = sim(16), p = s.level.pots[0]; s.state.heroes.forEach((h, r) => Object.assign(h, { x: p.x + (r ? 3 : -3), y: p.y, z: p.z, h: r ? -Math.PI / 2 : Math.PI / 2 })); run(s, 5, () => who.forEach((r) => s.input('p' + r, { a: 1 }))); return s.state.flags.includes(p.f) }
  expect(go([0])).toBe(false); expect(go([1])).toBe(false); expect(go([0, 1])).toBe(true)
})
test('cần gạt gọi bè qua lại', () => {
  const { s } = sim(17), l = s.level.levers[0], a = s.state.heroes[0], tap = () => { s.input('p0', { a: 1 }); run(s, 0.1); s.input('p0', { a: 0 }); run(s, 0.1) }
  Object.assign(a, { x: l.x - 1, y: l.y, z: l.z }); s.step(1 / 60); expect(s.hud('p0')!.near).toBe(true); tap(); expect(s.state.flags).toContain(l.f); tap(); expect(s.state.flags).not.toContain(l.f)
})
test('vòi phun khác hệ thì ngã, cùng hệ thì không', () => { for (const r of [0, 1]) { const { s } = sim(16), j = s.level.jets[0], h = s.state.heroes[r]; while (!jetOn(j, s.state.time + 0.05)) s.step(1 / 60); Object.assign(h, { x: 0, y: j.y, z: j.z, gr: false }); s.step(1 / 60); expect(h.out > 0).toBe(r !== j.el) } })
test.each(temple)('màn %i: phá lung tung một phút rồi bỏ máy, máy vẫn đi tới cuối', (n) => {
  const { s, out } = make(1, n); let k = 0, q: any = {}
  run(s, 60, () => { if (k++ % 25 === 0) q = { mx: Math.sin(k * 7.3) * 0.8, my: Math.cos(k * 3.1) - 0.45, j: (q.j ?? 0) + (k % 50 ? 0 : 1), a: k % 75 ? 0 : 1 }; s.input('p0', q) })
  s.setOnline('p0', false); let t = 0; for (; t < 300 && !out.r; t += 1 / 60) s.step(1 / 60)
  expect(out.r).not.toBeNull()
}, 30000)

// ---- Hai chương sau và đồ mới
test('bản lưu cũ: 20 màn đầu giữ nguyên số, chương mới mở sẵn màn đầu', () => {
  expect([levelName(1), levelName(13), levelName(20)]).toEqual(['Bước chân đầu tiên', 'Hai bờ nóng lạnh', 'Trái tim ngôi đền'])
  const c = manifest.options[0].choices, old = { m1: 1, m2: 1 }, open = c.filter((q) => !('locked' in q) || !q.locked!(old)).map((q) => +q.value)
  expect(open).toEqual([1, 2, 3, 13, 21, 25])
  expect(manifest.resume!(old).mission).toBe('3')
})
test('mỗi màn đều dài: nhiều điểm lưu, chương nào cũng kết bằng trùm', () => {
  for (const n of all) { const l = buildLevel(n); expect(l.checks.length, `màn ${n}`).toBeGreaterThanOrEqual(5); expect(-l.goal.z, `màn ${n}`).toBeGreaterThan(90) }
  expect(all.filter((n) => buildLevel(n).boss)).toEqual([3, 6, 9, 12, 15, 20, 24, 28])
})
test('tay cầm gửi rác thì không sinh NaN, kể cả giữa trận trùm', () => {
  for (const n of [1, 21, 24, 25, 28]) {
    const { s } = make(2, n), junk = [null, undefined, 5, 'x', { mx: NaN, my: Infinity, j: 'a', a: {} }, { mx: 1e99, my: -1e99, j: 1e99, e: -1 }]
    let k = 0
    run(s, 8, () => { s.input('p' + (k % 2), junk[k % junk.length] as any); if (k % 7 === 0) s.input('p' + (k % 2), { mx: 0, my: -1, j: k, a: k % 14 ? 0 : 1 }); k++ })
    for (const h of s.state.heroes) expect([h.x, h.y, h.z, h.h].every(Number.isFinite), `màn ${n}`).toBe(true)
  }
})
test('kẹt lâu thì hiện gợi ý', () => {
  const { s } = sim(21), T = s.level.tips[0]
  s.state.heroes.forEach((h) => Object.assign(h, { z: T.z - 1 }))
  run(s, 20); expect(s.state.tip).toBe(T.t); expect(s.state.hint).toBe('')
  run(s, 40); expect(s.state.hint).toBe(T.h)
})
test('người đổi chỗ bấm nút thì hai người hoán vị trí', () => {
  const { s } = sim(25), [a, b] = s.state.heroes
  Object.assign(b, { x: 3, z: a.z - 2 }); const was = [a.x, a.z, b.x, b.z]
  s.input('p0', { a: 1 }); run(s, 0.1)
  expect(a.x).toBeCloseTo(was[2], 0); expect(a.z).toBeCloseTo(was[3], 0); expect(b.x).toBeCloseTo(was[0], 0); expect(b.z).toBeCloseTo(was[1], 0)
})
