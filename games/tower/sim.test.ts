import { expect, test } from 'vitest'
import { TOWERS } from './data'
import { make, play } from './testkit'
import { STAGES } from './stages'

test.each(STAGES.map((d, i) => [i + 1, d.name] as const))('màn %i (%s): bốn máy đánh tới hết trận', (n) => {
  const { s, out } = make(0, 4, { stage: String(n) })
  const t = play(s, out)
  console.log(`màn ${n}: ${s.state.phase} đợt ${s.state.wave}/${s.state.waves} máu ${s.state.lives[0]} sau ${t.toFixed(0)}s, tháp ${s.towers.length}`)
  expect(out.r).not.toBeNull()
  for (const h of s.state.heroes) expect(Number.isFinite(h.x + h.z + h.hp)).toBe(true)
  expect(() => JSON.stringify(s.snapshot())).not.toThrow()
})
test.each(['endless', 'daily', 'versus'])('chế độ %s chạy được tới hết', (mode) => {
  const { s, out } = make(0, 4, { mode })
  const t = play(s, out, 2400)
  console.log(mode, 'đợt', s.state.wave, 'sau', t.toFixed(0))
  expect(out.r).not.toBeNull()
})
test('cùng hạt giống thì diễn ra y hệt', () => {
  const a = make(0, 3), b = make(0, 3)
  for (let i = 0; i < 3000; i++) { a.s.step(1 / 60); b.s.step(1 / 60) }
  expect(JSON.stringify(a.s.snapshot())).toBe(JSON.stringify(b.s.snapshot()))
})
test('lệnh rác, mất kết nối và vào lại không làm hỏng trận', () => {
  const { s } = make(2, 1)
  for (const d of [null, 5, 'x', {}, { mx: NaN, my: Infinity, c: 'no' }, { c: [1, 'build', 999] }, { c: [2, 'up', -5] }, { c: [3, 'pick', 2.7] }, { c: [4, 'skill', 9] }, { c: [5, 'gift', 77] }, { c: [6, 'relic', 1, 'x'] }]) { s.input('p0', d); s.input('nobody', d) }
  s.setOnline('p1', false)
  for (let i = 0; i < 2000; i++) s.step(1 / 60)
  s.setOnline('p1', true)
  for (let i = 0; i < 600; i++) s.step(1 / 60)
  for (const h of s.state.heroes) expect(Number.isFinite(h.x + h.z + h.coins)).toBe(true)
  for (const p of ['p0', 'p1', 'p2']) expect(() => JSON.stringify(s.hud(p))).not.toThrow()
})
test('xây, nâng tới cấp 5, chỉ bán được tháp của mình', () => {
  const { s } = make(2, 0)
  s.input('p0', { c: [1, 'pick', 0] }); s.input('p1', { c: [1, 'pick', 1] })
  const [a, b] = s.heroes, q = s.A.slots[0]
  Object.assign(a, { x: q.x, z: q.z, coins: 5000 }); Object.assign(b, { x: q.x, z: q.z, coins: 0 })
  expect(s.build(a, 0)).toBe(true)
  expect(s.build(a, 0)).toBe(false)
  s.upgrade(a, 0); s.upgrade(a, 0)
  expect(s.upgrade(a, 0)).toBe(false) // cấp 4 phải chọn nhánh
  expect(s.upgrade(a, 2)).toBe(true); s.upgrade(a, 0)
  expect(s.towers[0]).toMatchObject({ lv: 5, br: 2, own: 0 })
  expect(s.sell(b)).toBe(false)
  expect(s.sell(a)).toBe(true)
  expect(s.towers.length).toBe(0)
})
test('tặng xu cho đồng đội', () => {
  const { s, out } = make(2, 0)
  s.input('p0', { c: [1, 'pick', 0] }); s.input('p1', { c: [1, 'pick', 1] })
  const [a, b] = s.heroes, before = b.coins
  s.input('p0', { c: [2, 'gift', 1] })
  expect(b.coins).toBe(before + 100)
  expect(a.coins).toBe(before - 100)
  expect(out.save.a_saver).toBe(1)
})
test('cứu đồng đội gục', () => {
  const { s } = make(2, 0)
  s.input('p0', { c: [1, 'pick', 0] }); s.input('p1', { c: [1, 'pick', 1] })
  const [a, b] = s.heroes
  a.st = 'down'; a.hp = 0; a.downT = 30; b.x = a.x + 0.8; b.z = a.z
  for (let i = 0; i < 200; i++) s.step(1 / 60)
  expect(a.st).toBe('up')
  expect(b.saves).toBe(1)
})
test('mỗi loại tháp ở cả hai nhánh đều dùng được', () => {
  for (let t = 0; t < TOWERS.length; t++) for (const br of [1, 2]) {
    const { s } = make(0, 1, { mode: 'endless' })
    s.heroes[0].online = true; s.heroes[0].coins = 99999
    const q = s.A.slots[0]; Object.assign(s.heroes[0], { x: q.x, z: q.z })
    expect(s.build(s.heroes[0], t), TOWERS[t].name).toBe(true)
    for (const b of [0, 0, br, 0]) s.upgrade(s.heroes[0], b)
    for (let i = 0; i < 1800; i++) s.step(1 / 60)
  }
}, 120000)
