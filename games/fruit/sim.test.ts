import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { comboPts } from './data'
import { FruitSim } from './sim'
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 4) => { const out: { r: GameResult | null } = { r: null }, players: GamePlayer[] = Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }) as GamePlayer); const s = new FruitSim({ seed, options: o, players, save: {}, setSave: () => {}, vibrate: () => {}, end: (r: GameResult) => { out.r = r } } as any); return { s, out } }
const go = (s: FruitSim, t: number) => { for (let i = 0; i < t * 60; i++) s.step(1 / 60) }
test('vuốt qua ba trái thì xẻ đôi cả ba và được thưởng, đứng yên thì không', () => {
  const { s } = make(1, 0), p = s.state.p[0]; go(s, 3.3); s.state.f = []; for (const x of [-0.5, 0, 0.5]) s.add('tao', x, 0, 0, 0)
  s.input('p0', { s: 1, p: [0, 0] }); expect(p.cut).toBe(0); s.input('p0', { s: 2, p: [0, 0, 9, 9] })
  s.input('p0', { s: 5, p: [0, 0, 9, 9, -0.6, 0, 0, 0, 0.6, 0] }); expect(p.cut).toBe(3); const was = p.pts; go(s, 0.5); expect(p.pts).toBe(was + comboPts(3))
})
test('chạm bom thì mất điểm, dao mẻ không chém được; dừa cần hai nhát', () => {
  const { s } = make(1, 0), p = s.state.p[0]; go(s, 3.3); s.state.f = []; p.pts = 100; const d = s.add('dua', 0, 0, 0, 0); s.input('p0', { s: 2, p: [-0.3, 0, 0.3, 0] }); expect(d.hp).toBe(1); s.input('p0', { s: 3, p: [-0.3, 0] }); expect(p.cut).toBe(1)
  s.state.f = []; const before = p.pts; s.add('bom', 0, 0, 0, 0); s.input('p0', { s: 4, p: [0.3, 0] }); expect(p.pts).toBe(before - 40); expect(p.stun).toBeGreaterThan(1); s.add('tao', 0, 0, 0, 0); s.input('p0', { s: 5, p: [-0.3, 0] }); expect(p.cut).toBe(1)
})
test('mọi chế độ đều chơi hết với máy; máy khó hơn thì nhiều điểm hơn', () => {
  const sum: Record<string, number> = {}; for (const bots of ['easy', 'hard']) for (const mode of ['duel', 'team', 'coop']) { const { s, out } = make(0, 4, { mode, bots }, 7); go(s, mode === 'coop' ? 240 : 100); if (mode !== 'coop') { expect(out.r!.rows.length).toBe(4); sum[bots] = (sum[bots] ?? 0) + s.state.p.reduce((a, p) => a + p.pts, 0) } console.log(bots, mode, s.state.wave, s.state.lives, s.state.p.map((p) => p.pts + '/' + p.best).join(' ')) }
  expect(sum.hard).toBeGreaterThan(sum.easy)
})
test('không ai chém thì giữ vườn phải thua', () => { const { s, out } = make(1, 0, { mode: 'coop' }); go(s, 40); expect(out.r).toBeTruthy() })
test('dữ liệu gửi lạ không làm hỏng trận', () => { const { s } = make(1, 1); go(s, 4); for (const d of [null, 5, { s: NaN }, { s: 3, p: ['a', null, 1] }, { s: 1e9, p: [1, 2, 3] }]) s.input('p0', d); go(s, 2); expect(Number.isFinite(s.state.p[0].x)).toBe(true) })
