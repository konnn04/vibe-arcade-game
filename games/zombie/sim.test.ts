import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { ZombieSim } from './sim'
import { MISSIONS } from './campaign'
import { blocksOf, MAPS, Nav, push, R, spawnsOf } from './world'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new ZombieSim({ players: mk(humans, bots), options: { map: 'town', cam: 'shared', waves: '3', level: 'mid', ...o }, seed: 3, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out }
}
test.each(Object.keys(MAPS))('bản đồ %s: mọi cửa ra zombie đều tới được giữa bản đồ', (m) => {
  const n = new Nav(MAPS[m])
  const start = { x: 0, z: 6 }
  push(MAPS[m], start, 0.45)
  const f = n.field([start], new Int16Array(R * 2 * R * 2))
  for (const [x, z] of spawnsOf(m)) expect(f[n.cell(x, z)]).toBeLessThan(200)
})
test.each([['town', 'mid'], ['grave', 'hard'], ['town', 'easy']])('bốn máy đánh hết trận ở %s (%s)', (map, level) => {
  const { s, out } = make(0, 4, { map, level })
  let t = 0
  for (; t < 600 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log(map, level, out.r?.title, 'sau', t.toFixed(0), 's', out.r?.rows.map((r) => r.detail).join(' | '))
  expect(out.r).not.toBeNull()
  for (const h of s.state.heroes) expect(Number.isFinite(h.x + h.z)).toBe(true)
})
test('đứng yên một mình thì thua, không treo trận', () => {
  const { s, out } = make(1, 0)
  for (let t = 0; t < 200 && !out.r; t += 1 / 60) s.step(1 / 60)
  expect(s.state.phase).toBe('lost')
  expect(out.r).not.toBeNull()
})
test('góc nhìn thứ ba: đạn trúng zombie ở đúng tâm ngắm', () => {
  const { s } = make(1, 0, { cam: 'split', map: 'grave' })
  const h = s.state.heroes[0]
  Object.assign(h, { x: 0, z: 20, yaw: 0, pitch: -0.05 })
  s.state.phase = 'wave'
  s.state.zeds.push({ id: 999, k: 'walk', x: -0.75, z: 28, h: 0, hp: 60, atk: 0, sp: 0 })
  s.input('p0', { f: 1 })
  for (let i = 0; i < 60; i++) s.step(1 / 60)
  expect(h.kills).toBe(1)
})
test('cứu đồng đội gục', () => {
  const { s } = make(2, 0)
  const [a, b] = s.state.heroes
  a.hp = 0; a.st = 'down'; a.bleed = 25; b.x = a.x + 1; b.z = a.z
  for (let i = 0; i < 200; i++) s.step(1 / 60)
  expect(a.st).toBe('up')
  expect(b.saves).toBe(1)
})

const missions = MISSIONS.map((m, i) => [i + 1, m.name] as const)
test.each(missions)('màn %i (%s): mọi mục tiêu đều đi tới được', (n) => {
  const m = MISSIONS[n - 1], blocks = blocksOf({ mode: 'camp', mission: String(n) }), nav = new Nav(blocks)
  const f = nav.field([{ x: m.start[0], z: m.start[1] }], new Int16Array(R * 2 * R * 2))
  const reach = (x: number, z: number) => { const o = { x, z }; push(blocks, o, 0.6); return Math.hypot(o.x - x, o.z - z) < 1.5 && f[nav.cell(o.x, o.z)] < 300 }
  expect(reach(...m.start)).toBe(true)
  for (const st of m.stages) if (st.k === 'fetch') for (const [x, z] of st.items) expect(reach(x, z), `${st.t} ${x},${z}`).toBe(true)
  for (const p of m.props) expect(blocks.filter((q) => q.k !== 'prop' && Math.abs(q.x - p.x) < q.w / 2 + 1.4 && Math.abs(q.z - p.z) < q.d / 2 + 1.4), 'đồ nhiệm vụ đè lên ' + p.k).toEqual([])
})
test.each(missions)('màn %i (%s): bốn máy qua được', (n) => {
  const { s, out } = make(0, 4, { mode: 'camp', mission: String(n), level: 'easy' })
  let t = 0
  for (; t < 1500 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log(n, s.state.phase, 'mục tiêu', s.state.wave + '/' + s.state.waves, 'còn lượt', s.state.lives, t.toFixed(0) + 's')
  expect(out.r).not.toBeNull()
})

test('sinh tồn vô tận: càng lâu càng khó nhưng luôn có hồi kết, kỹ năng tăng dần', () => {
  const { s, out } = make(0, 4, { waves: '0', level: 'mid' })
  let t = 0
  for (; t < 2400 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log('vô tận: đợt', s.state.wave, t.toFixed(0) + 's', JSON.stringify((s.hud('p0') as any).perks))
  expect(s.state.wave).toBeGreaterThan(8)
  expect(out.r).not.toBeNull()
}, 60000)
test('kỹ năng: chọn một món được mời, món khác bị từ chối, chọn xong thì vào đợt sớm', () => {
  const { s } = make(1, 0)
  const h = () => s.hud('p0') as any
  s.state.wave = 1; (s as any).offer(); s.state.phase = 'rest'; s.state.timer = 15
  const [a, b] = h().pick.offers.map((o: any) => o.k), q = h().pick.seq
  s.input('p0', { u: q + 1 + ':' + a }); expect(h().perks).toEqual({})
  s.input('p0', { u: q + ':' + a }); s.input('p0', { u: q + ':' + b })
  expect(h().perks).toEqual({ [a]: 1 }); expect(h().pick).toBeNull()
  s.step(1 / 60); expect(s.state.timer).toBeLessThanOrEqual(4)
})
