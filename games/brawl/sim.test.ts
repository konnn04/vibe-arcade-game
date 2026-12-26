import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { GUNS, MAPS, type Wp } from './maps'
import { BrawlSim } from './sim'
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 3) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}; return { out, save, s: new BrawlSim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => (save[k] = v), end: (r) => { out.r = r } }) } }
const go = (s: BrawlSim, t: number) => { for (let i = 0; i < t; i += 1 / 60) s.step(1 / 60) }
const ready = (o = {}) => { const g = make(2, 0, { map: 'isle', ...o }); go(g.s, 2.6); const [a, b] = g.s.state.p; (g.s as any).supply = () => {}; a.x = -2; b.x = 0; a.y = b.y = 0; a.g = b.g = true; return { ...g, a, b, i: (id: string, d: any) => g.s.input(id, { mx: 0, my: 0, ax: 0, ay: 0, j: 0, d: 0, t: 0, fire: false, ...d }) } }

test.each(MAPS.map((m) => m.id))('bản đồ %s: tám chỗ xuất phát đều đứng được', (map) => { const { s } = make(8, 0, { map }); (s as any).hazard = () => {}; go(s, 1.9); expect(s.state.p.every((p) => p.y > -4)).toBe(true) })
test.each(Object.keys(GUNS) as Wp[])('vũ khí %s có tác dụng', (w) => {
  const g = ready(); g.b.x = w === 'nade' ? 3 : GUNS[w].melee ? -1 : 1; g.a.w = w; g.a.am = 9; g.i('p0', { ax: 1, fire: true }); go(g.s, 0.12); g.i('p0', { ax: 1 }); let bub = 0; for (let i = 0; i < 90; i++) { g.s.step(1 / 60); bub = Math.max(bub, g.b.bub) }
  expect(w === 'bubble' ? bub : 100 - g.b.hp).toBeGreaterThan(0)
})
test('nhảy đôi cao hơn nhảy đơn, lướt đi xa hơn chạy', () => {
  const top = (n: number) => { const g = ready(); g.a.x = 0.5; g.b.x = 7; let y = 0; g.i('p0', { j: 1 }); for (let k = 0; k < 60; k++) { if (k === 18 && n > 1) g.i('p0', { j: 2 }); g.s.step(1 / 60); y = Math.max(y, g.a.y) } return y }
  expect(top(2)).toBeGreaterThan(top(1) + 1)
  const run = (d: number) => { const g = ready(); g.a.x = -7; g.b.x = 7; g.i('p0', { mx: 1, d }); go(g.s, 0.3); return g.a.x }
  expect(run(1)).toBeGreaterThan(run(0) + 1)
})
test('rơi vực là thua ván, công thuộc về người đánh cuối', () => { const g = ready(); g.a.w = 'bat'; g.a.am = 5; g.b.x = 8.2; g.a.x = 7; g.b.hp = 30; g.i('p0', { ax: 1, fire: true }); go(g.s, 1.8); expect(g.b.alive).toBe(false); expect(g.s.state.kills.p0).toBe(1); expect(g.s.state.wins[0]).toBe(1) })
test('đánh trúng đạn thì đạn bật ngược', () => { const g = ready(); g.b.x = 3; g.b.w = 'rocket'; g.b.am = 2; g.i('p1', { ax: -1, fire: true }); g.s.step(1 / 60); g.i('p1', {}); for (let i = 0; i < 60 && g.s.state.shots[0]?.x > -0.7; i++) g.s.step(1 / 60); g.i('p0', { ax: 1, fire: true }); go(g.s, 0.6); expect(g.a.hp).toBe(100); expect(g.b.hp).toBeLessThan(100) })
test('60 trận toàn máy ở mọi chế độ đều kết thúc', () => {
  let time = 0, rounds = 0, fall = 0
  for (let seed = 1; seed <= 60; seed++) { const mode = ['ffa', 'team', 'waves'][seed % 3], { s, out } = make(0, 2 + (seed % 7), { mode, wins: '3', level: ['easy', 'mid', 'hard'][seed % 3] }, seed); let t = 0; for (; t < 1500 && !out.r; t += 1 / 60) { s.step(1 / 60); for (const p of s.state.p) if (!Number.isFinite(p.x + p.y)) throw new Error('NaN ' + seed) } if (mode !== 'waves') { time += t; rounds += s.state.round; fall += Object.values(s.state.kills).reduce((a, b) => a + b, 0) } expect(out.r, `${mode} ${seed}`).not.toBeNull() }
  console.log('brawl giây/ván', (time / rounds).toFixed(1), 'hạ/ván', (fall / rounds).toFixed(1))
}, 60000)
test('đánh đợt: máy yếu vẫn qua được vài đợt', () => { let best = 0; for (let seed = 1; seed <= 8; seed++) { const { s, save } = make(0, 4, { mode: 'waves', level: 'easy' }, seed); go(s, 900); best = Math.max(best, save.wave ?? 0) } console.log('brawl đợt xa nhất', best); expect(best).toBeGreaterThanOrEqual(3) }, 60000)
