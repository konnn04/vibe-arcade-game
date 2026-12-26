import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { ci, cj, COLS, cx, cz, MAP_IDS, MAPS, ROWS } from './maps'
import { CHAPTERS, PER, STAGES } from './campaign'
import { TankSim } from './sim'

const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 3) => {
  const out: { r: GameResult | null } = { r: null }
  return { out, s: new TankSim({ players: mk(h, b), options: { mode: 'ffa', map: 'yard', wins: '2', level: 'mid', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } }) }
}
const go = (s: TankSim, sec: number) => { for (let t = 0; t < sec; t += 1 / 60) s.step(1 / 60) }

test.each(MAP_IDS)('bản đồ %s: đủ chỗ xuất phát và mọi ô trống thông nhau', (m) => {
  const g = MAPS[m]
  expect(g.length).toBe(ROWS)
  for (const r of g) expect(r.length).toBe(COLS)
  for (const c of 'abcdABCD') expect(g.join('').split(c).length, c).toBe(2)
  const seen = new Set<number>(), q: number[] = [g[1].indexOf('a') + COLS]
  while (q.length) { const c = q.pop()!; if (seen.has(c)) continue; seen.add(c); const i = c % COLS, j = Math.floor(c / COLS); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !/[#~o]/.test(g[b][a])) q.push(b * COLS + a) }
  g.forEach((r, j) => [...r].forEach((c, i) => { if (/[a-dA-D.*]/.test(c)) expect(seen.has(j * COLS + i), `${m} ${i},${j}`).toBe(true) }))
})
test('đổi toạ độ ô và thế giới khớp nhau', () => { for (let i = 0; i < COLS; i++) expect(ci(cx(i))).toBe(i); for (let j = 0; j < ROWS; j++) expect(cj(cz(j))).toBe(j) })
test('xe không xuyên tường, đạn dội rồi tắt', () => {
  const { s } = make(2, 0)
  go(s, 3.1)
  s.input('p0', { mx: 1, my: 0.1, ax: 1, ay: 0.3 })
  let most = 0
  for (let i = 0; i < 600; i++) { s.step(1 / 60); most = Math.max(most, s.state.shells.length); const t = s.state.tanks[0]; expect('#~o'.includes(MAPS.yard[cj(t.z)][ci(t.x)]) && !s.state.gone.includes(cj(t.z) * COLS + ci(t.x))).toBe(false) }
  expect(most).toBeGreaterThan(0)
  expect(most).toBeLessThanOrEqual(4)
  s.input('p0', {})
  go(s, 7)
  expect(s.state.shells.length).toBe(0)
})
test('mìn nổ phá gạch và làm đau người đặt nếu đứng cạnh', () => {
  const { s } = make(2, 0)
  go(s, 3.1)
  s.input('p0', { n: 1 })
  go(s, 9.5)
  expect(s.state.tanks[0].hp).toBe(2)
})
test('chia đội: đạn đồng đội không gây hại', () => {
  const { s } = make(4, 0, { mode: 'team' })
  go(s, 3.1)
  const [a, , c] = s.state.tanks
  Object.assign(a, { x: cx(1), z: cz(0) }); Object.assign(c, { x: cx(1), z: cz(3) })
  s.input('p0', { ax: 0, ay: 1 })
  go(s, 1.5)
  expect(c.hp).toBe(4)
})
test.each([['ffa', 2], ['ffa', 8], ['team', 6]])('máy đấu %s %i xe tới lúc có người thắng', (mode, n) => {
  const { s, out } = make(0, n, { mode, map: 'mix' })
  let t = 0
  for (; t < 1200 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log('KQ', mode, n, t.toFixed(0) + 's', s.state.round, 'ván', s.state.wins.join('-'))
  expect(out.r).not.toBeNull()
})
test.each([1, 4])('hợp sức: %i máy đi được qua nhiều ải', (n) => {
  const { s, out } = make(0, n, { mode: 'coop', level: 'easy' })
  let t = 0
  for (; t < 2600 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log('KQ coop', n, t.toFixed(0) + 's', 'qua', s.state.wins[0], '/', STAGES.length)
  expect(out.r).not.toBeNull()
  expect(s.state.wins[0]).toBeGreaterThan(n > 1 ? 5 : 1)
})

test.each(CHAPTERS.map((_, i) => i + 1))('chương %i: vào thẳng được, chọn bù nâng cấp, có đủ loại địch', (c) => {
  const { s, out } = make(0, 4, { mode: 'coop', chap: String(c), level: 'easy' })
  let t = 0
  for (; t < 40 && s.state.phase === 'shop'; t += 1 / 60) s.step(1 / 60)
  expect(s.state.round).toBe((c - 1) * PER + 1)
  expect(Object.values(s.state.ups.p0 ?? {}).reduce((a, b) => a + b, 0)).toBe((c - 1) * 3)
  for (; t < 1500 && !out.r && s.state.wins[0] < c * PER; t += 1 / 60) s.step(1 / 60)
  console.log('KQ chương', c, t.toFixed(0) + 's', 'tới ải', s.state.wins[0], 'còn', s.state.lives, 'lượt')
  expect(s.state.wins[0]).toBeGreaterThan((c - 1) * PER)
})
test('nâng cấp: chỉ nhận món được mời, mỗi lượt một món', () => {
  const { s } = make(1, 0, { mode: 'coop', chap: '2' })
  const h = () => s.hud('p0') as any, [a, b] = h().shop.offers.map((o: any) => o.k), q = h().shop.seq
  s.input('p0', { u: (q + 5) + ':' + a }); expect(h().ups).toEqual({})
  s.input('p0', { u: q + ':' + a }); s.input('p0', { u: q + ':' + b }); expect(h().ups).toEqual({ [a]: 1 })
  go(s, 1.1); s.input('p0', { u: q + ':' + a }); expect(h().shop.offers).toHaveLength(3)
})
test('xe tách đôi nổ ra hai xe con, chưa hạ hết thì chưa qua ải', () => {
  const { s } = make(1, 0, { mode: 'coop' })
  go(s, 3.1)
  for (const t of s.state.tanks) if (t.team === 9) t.hp = 0
  const x = (s as any).add('e99', 'split', 9, cx(18), cz(6), true); x.hp = 1
  ;(s as any).hurt(x, 1, 'p0')
  s.step(1 / 60)
  expect(s.state.tanks.filter((t) => t.k === 'bit' && t.hp > 0)).toHaveLength(2)
  expect(s.state.phase).toBe('play')
})
