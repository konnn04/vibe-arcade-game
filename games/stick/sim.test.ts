import { describe, expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { FLOORS, MAPS } from './maps'
import { StickSim } from './sim'
const make = (n: number, bots: boolean, o: Record<string, string> = {}, seed = 3) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}, P: GamePlayer[] = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: bots, online: true })); return { out, save, s: new StickSim({ players: P, options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => { save[k] = v }, end: (r) => { out.r = r } }) } }
const go = (s: StickSim, t: number, f?: () => void) => { for (let i = 0; i < t * 60; i++) { f?.(); s.step(1 / 60) } }
const I = (d: any = {}) => ({ mx: 0, my: 0, ax: 0, ay: 0, fire: false, g: false, j: 0, t: 0, ...d })
/** Hai người đứng sát nhau trên sàn bến cảng. */
const duel = (gap = 1) => { const g = make(2, false); g.s.state.phase = 'play'; (g.s as any).drop = 999; const [a, b] = g.s.state.p; a.x = -gap / 2 - 3; b.x = gap / 2 - 3; a.y = b.y = 2; a.f = 1; b.f = -1; a.a = 0; g.s.step(1 / 60); return { ...g, a, b } }

test.each(MAPS.map((m, i) => [m.name, i] as const))('sàn %s: mọi chỗ xuất phát đều đứng được', (_, i) => {
  const { s } = make(8, false); s.state.map = i; const m = MAPS[i]; expect(m.sp.length).toBeGreaterThanOrEqual(8)
  for (const [x, y] of m.sp) expect(m.b.some((b) => !['lava', 'spike', 'saw'].includes(b.k) && Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) < 0.05), `${x} ${y}`).toBe(true)
})
describe('đòn đánh', () => {
  test('đấm trúng, đấm liền ba phát thì văng mạnh', () => { const { s, a, b } = duel(); s.input('p0', I({ fire: true })); go(s, 0.1); expect(b.hp).toBeLessThan(100); expect(a.hp).toBe(100) })
  test('giơ khiên thì không mất máu nhưng mỏi dần', () => { const { s, b } = duel(); s.input('p1', I({ g: true })); go(s, 0.4); s.input('p0', I({ fire: true })); go(s, 0.2); expect(b.hp).toBe(100); expect(b.sh).toBeLessThan(0.9); go(s, 6); expect(b.sh).toBeLessThan(0.4) })
  test('giơ khiên đúng lúc thì đạn dội ngược', () => { const { s, a, b } = duel(5); a.w = 'pistol'; a.ammo = 5; s.input('p0', I({ fire: true })); go(s, 0.05); s.input('p0', I()); go(s, 0.03); s.input('p1', I({ g: true })); go(s, 0.5); expect(b.hp).toBe(100); expect(a.hp).toBeLessThan(100) })
  test('trúng đầu đau gấp đôi', () => { const hp = (y: number) => { const { s, a, b } = duel(4); a.w = 'pistol'; a.ammo = 1; const d = y - 1.15; a.y = 2; s.input('p0', I({ fire: true, ax: 1, ay: -d / 4 })); go(s, 0.4); return 100 - b.hp }; expect(hp(1.5)).toBeCloseTo(hp(0.8) * 2, 0) })
  test('ném vũ khí gây đau rồi rơi xuống đất nhặt lại được', () => { const { s, a, b } = duel(4); a.w = 'smg'; a.ammo = 9; s.input('p0', I({ t: 1 })); go(s, 0.5); expect(b.hp).toBe(65); expect(a.w).toBe('fist'); expect(s.state.picks.length + (b.w === 'smg' ? 1 : 0)).toBe(1) })
  test('rơi vực, chạm dung nham là thua ván', () => { const { s, a } = duel(); a.x = 18.9; a.y = -6; go(s, 0.5); expect(a.alive).toBe(false); expect(s.state.wins).toEqual([0, 1]); go(s, 2); expect(s.state.round).toBe(2) })
})
test.each([['ffa', 4], ['ffa', 8], ['team', 6]] as const)('máy đấu hết trận %s %i người', (mode, n) => {
  const { s, out } = make(n, true, { mode, need: '5' }, n); let t = 0; for (; t < 60 * 60 * 25 && !out.r; t++) { s.step(1 / 60); for (const p of s.state.p) if (!Number.isFinite(p.x + p.y + p.hp)) throw new Error('NaN') }
  expect(out.r).not.toBeNull(); expect(s.state.round).toBeGreaterThan(4); expect((t / 60 / s.state.round)).toBeLessThan(45); console.log(mode, n, 'ván', s.state.round, 'giây mỗi ván', (t / 60 / s.state.round).toFixed(1))
})
test('tháp: máy leo hết hai mươi tầng', () => {
  const { s, out, save } = make(4, true, { mode: 'tower', level: 'hard' }, 9); let lost = 0, t = 0
  for (; t < 60 * 60 * 40 && !out.r; t++) { if (s.state.lives < 3) { lost += 3 - s.state.lives; s.state.lives = 3 } s.step(1 / 60) }
  console.log('tháp', (t / 3600).toFixed(1), 'phút, thua', lost); expect(out.r?.title).toBe('Lên tới đỉnh tháp!'); expect(save.f).toBe(FLOORS)
}, 60000)
