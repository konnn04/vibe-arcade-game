import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { MISSIONS } from './campaign'
import { PISTOL } from './guns'
import { ZombieSim } from './sim'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new ZombieSim({ players: mk(humans, bots), options: { mode: 'surv', map: 'town', cam: 'shared', waves: '3', level: 'mid', ...o }, seed: 3, vibrate() {}, sound() {}, setSave() {}, end: (r: GameResult) => { out.r = r } } as any)
  return { s, out }
}
test.each([['town', 'mid'], ['farm', 'hard'], ['harbor', 'easy']])('sinh tồn: bốn máy đánh hết trận ở %s (%s)', (map, level) => {
  const { s, out } = make(0, 4, { map, level })
  let t = 0
  for (; t < 700 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log(map, level, s.state.phase, 'đợt', s.state.wave, t.toFixed(0), 's', out.r?.rows.map((r) => JSON.stringify(r.detail)).join(' | '))
  expect(out.r).not.toBeNull()
})
test('đứng yên một mình thì thua, không treo trận', () => {
  const { s, out } = make(1, 0)
  for (let t = 0; t < 260 && !out.r; t += 1 / 60) s.step(1 / 60)
  expect(s.state.phase).toBe('lost')
})
test('cứu đồng đội gục', () => {
  const { s } = make(2, 0)
  const [a, b] = s.state.heroes
  a.hp = 0; a.st = 'down'; a.bleed = 25; b.x = a.x + 1; b.z = a.z
  for (let i = 0; i < 200; i++) s.step(1 / 60)
  expect(a.st).toBe('up')
  expect(b.saves).toBe(1)
})
test('leo cửa sổ: đi thẳng vào bậu cửa thì trèo qua', () => {
  const { s } = make(1, 0), h = s.state.heroes[0], w = s.lv.blocks.find((q) => q.k === 'sill' && q.y === 0 && q.w > q.d && s.sp.free(q.x, 0, q.z + 0.8) && s.sp.free(q.x, 0, q.z - 0.8))!
  Object.assign(h, { x: w.x, y: 0, z: w.z + 0.9 })
  s.input('p0', { my: -1 })
  for (let i = 0; i < 60; i++) s.step(1 / 60)
  expect(h.z).toBeLessThan(w.z - 0.4)
})
test('túi đồ: nhặt súng, đổi súng, nạp đạn, ném bom lửa đốt được zombie', () => {
  const { s } = make(1, 0), h = s.state.heroes[0], S = s as any
  s.state.drops.push({ id: 900, k: 'gun', g: 1, x: h.x, y: 0, z: h.z }, { id: 901, k: 'fire', g: -1, x: h.x, y: 0, z: h.z })
  s.step(1 / 60)
  expect([h.g, h.b[1]]).toEqual([1, 1])
  s.state.drops.push({ id: 902, k: 'gun', g: 3, x: h.x, y: 0, z: h.z }); s.step(1 / 60)
  expect((s.hud('p0') as any).near).toBe(3)
  s.input('p0', { e: 1 }); s.step(1 / 60); s.step(1 / 60); expect(h.g).toBe(3)
  s.input('p0', { e: 1, s: 1 }); s.step(1 / 60); expect(h.g).toBe(PISTOL)
  s.input('p0', { e: 1, s: 1, k: 1 }); h.yaw = Math.PI
  const z = S.birth('brute', { x: h.x, y: 0, z: h.z - 7 }, 1, 0); z.sp = 0; S.zp.get(z.id).stun = 99
  s.input('p0', { e: 1, s: 1, k: 1, n: 1 })
  for (let i = 0; i < 240; i++) s.step(1 / 60)
  expect(z.hp).toBeLessThan(400)
})
test.each(MISSIONS.map((m, i) => [i + 1, m.name] as const))('màn %i (%s): bốn máy đi hết được bản đồ', (n) => {
  const { s, out } = make(0, 4, { mode: 'camp', mission: String(n), level: 'easy' })
  let t = 0, last = '', log = ''
  const c = performance.now()
  for (; t < 1300 && !out.r; t += 1 / 30) { s.step(1 / 30); const k = `${s.state.wave}.${s.state.task}`; if (k !== last) { last = k; log += ` ${k}@${t.toFixed(0)}` } s.state.lives = Math.max(s.state.lives, 1) }
  console.log(n, s.state.phase, log, t.toFixed(0) + 's, tính', (performance.now() - c).toFixed(0) + 'ms')
  expect(s.state.phase).toBe('won')
}, 90000)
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
