import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { ZombieSim } from './sim'
import { MAPS, Nav, push, R, SPAWNS } from './world'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new ZombieSim({ players: mk(humans, bots), options: { map: 'town', cam: 'shared', waves: '3', level: 'mid', ...o }, seed: 3, vibrate() {}, sound() {}, end: (r) => { out.r = r } })
  return { s, out }
}
test.each(['town', 'grave'])('bản đồ %s: mọi cửa ra zombie đều tới được giữa bản đồ', (m) => {
  const n = new Nav(MAPS[m])
  const start = { x: 0, z: 6 }
  push(MAPS[m], start, 0.45)
  const f = n.field([start], new Int16Array(R * 2 * R * 2))
  for (const [x, z] of SPAWNS) expect(f[n.cell(x, z)]).toBeLessThan(200)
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
