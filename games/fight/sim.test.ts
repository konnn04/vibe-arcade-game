import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { FIGHTERS, moveOf } from './moves'
import { FightSim } from './sim'
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 3) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}; const s = new FightSim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => (save[k] = v), end: (r) => { out.r = r } }); return { s, out, save, x: s as any } }
const go = (s: FightSim, t: number) => { for (let i = 0; i < t; i += 1 / 60) s.step(1 / 60) }
/** Hai người thật, đứng sát nhau, sẵn sàng đánh. */
const duel = (a = 0, b = 1, gap = 1.1) => {
  const g = make(2, 0); g.s.input('p0', { c: a, ok: true }); g.s.input('p1', { c: b, ok: true }); g.s.state.queue = ['p0', 'p1']; go(g.s, 3.3)
  expect(g.s.state.phase).toBe('fight'); const [f, o] = g.s.state.f; f.x = 0; o.x = gap; f.en = o.en = 100
  const n = { p0: { l: 0, h: 0, s: 0 }, p1: { l: 0, h: 0, s: 0 } } as any
  return { ...g, f, o, hold: (id: string, d = {}) => g.s.input(id, { mx: 0, my: 0, ...n[id], ...d }), tap: (id: string, k: string, d = {}) => { n[id][k]++; g.s.input(id, { mx: 0, my: 0, ...n[id], ...d }) } }
}
test('đấm liền ba cái thành combo rồi nối chiêu', () => {
  const g = duel(); let co = 0; const run = (t: number) => { for (let i = 0; i < t; i += 1 / 60) { g.s.step(1 / 60); co = Math.max(co, g.o.co) } }
  for (let i = 0; i < 3; i++) { g.tap('p0', 'l'); run(0.22) } g.tap('p0', 's'); run(0.4)
  expect(co).toBeGreaterThanOrEqual(4); expect(g.o.hp).toBeLessThan(g.o.max - 15)
})
test('đứng đỡ chặn đấm, không chặn quét chân; ngồi đỡ chặn quét, không chặn bổ xuống', () => {
  for (const [low, me, block] of [[false, { g: true }, false], [true, { g: true, my: 1 }, true]] as const) { const g = duel(); g.hold('p1', me); go(g.s, 0.05); g.tap('p0', 'h', { my: 1 }); go(g.s, 0.4); expect(g.o.hp === g.o.max, String(low)).toBe(block) }
  let g = duel(); g.hold('p1', { g: true }); go(g.s, 0.05); g.tap('p0', 'l'); go(g.s, 0.3); expect(g.o.hp).toBe(g.o.max)
  g = duel(); g.hold('p1', { g: true, my: 1 }); go(g.s, 0.05); g.tap('p0', 'h', { mx: 1 }); go(g.s, 0.6); expect(g.o.hp).toBeLessThan(g.o.max)
})
test('vật phá thế đỡ', () => { const g = duel(0, 1, 0.9); g.hold('p1', { g: true }); go(g.s, 0.05); g.tap('p0', 'l', { g: true }); go(g.s, 0.3); expect(g.o.hp).toBeLessThan(g.o.max) })
test('chiêu tốn nộ, hết nộ thì không ra', () => { const g = duel(); g.f.en = 10; g.tap('p0', 's'); go(g.s, 0.1); expect(g.f.mv).toBe(''); g.f.en = 60; g.tap('p0', 's'); go(g.s, 0.05); expect(g.f.mv).toBe('a'); expect(g.f.en).toBeLessThan(40) })
test('mọi chiêu của tám võ sĩ đều trúng được đối thủ đứng yên', () => {
  for (let c = 0; c < 8; c++) for (const id of ['a', 'b', 'sup'] as const) { const g = duel(c, 1, 1); g.tap('p0', 's', id === 'b' ? { mx: 1 } : id === 'sup' ? { my: 1 } : {}); go(g.s, 1.9); expect(g.o.hp, FIGHTERS[c].name + ' ' + moveOf(c, id).name).toBeLessThan(g.o.max) }
})
test('60 giải toàn máy đều có người thắng, không ai ra khỏi sàn', () => {
  const win = Array(8).fill(0), use = Array(8).fill(0); let time = 0
  for (let seed = 1; seed <= 60; seed++) {
    const { s, out } = make(0, 2 + (seed % 7), { goal: '2', level: ['easy', 'mid', 'hard'][seed % 3] }, seed)
    let t = 0, was = ''
    for (; t < 1500 && !out.r; t += 1 / 60) { s.step(1 / 60); for (const f of s.state.f) if (Math.abs(f.x) > 8.5 || f.y < 0 || !Number.isFinite(f.x + f.y + f.hp)) throw new Error('lỗi vị trí ' + seed); if (s.state.phase === 'ko' && was !== 'ko') { const w = 1 - (s as any).lose; win[s.state.f[w].c]++; for (const f of s.state.f) use[f.c]++ } was = s.state.phase }
    time += t; expect(out.r, 'seed ' + seed).not.toBeNull()
  }
  console.log('fight giây/giải', (time / 60).toFixed(0), 'tỉ lệ thắng', win.map((w, i) => Math.round((w / use[i]) * 100)).join(' '))
}, 60000)
test('leo tháp: thua thì người kế vào, trùm giữ máu, lưu tầng', () => {
  let hit = 0
  for (let seed = 1; seed <= 12; seed++) { const { s, out, save } = make(0, 4, { mode: 'tower', level: 'easy' }, seed); go(s, 1200); expect(out.r).not.toBeNull(); hit = Math.max(hit, save.floor ?? 0) }
  expect(hit).toBeGreaterThan(3)
}, 60000)
