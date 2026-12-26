import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { ball, H, L, R, Table, W } from './physics'
import { PoolSim } from './sim'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, o: Record<string, string> = {}, seed = 1) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new PoolSim({ players: mk(humans, bots), options: { mode: '8', race: '1', points: '5', time: '60', level: 'hard', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out }
}
const roll = (t: Table, sec = 12) => { for (let i = 0; i < sec / H && t.moving(); i++) t.step() }

test('đánh giữa bi: bi cái dừng gần chỗ chạm, bi mục tiêu chạy thẳng', () => {
  const t = new Table([ball(0, 0.5, 0), ball(1, 0.3, 0)], true)
  t.strike(t.balls[0], -Math.PI / 2, 1.6, 0, 0)
  roll(t)
  expect(Math.abs(t.balls[1].z)).toBeLessThan(0.01)
  expect(t.balls[1].x).toBeLessThan(0.1)
})
test('xoáy dưới kéo bi cái lùi lại, xoáy trên đẩy đi tiếp', () => {
  const end = (sy: number) => { const t = new Table([ball(0, 0.4, 0), ball(1, 0.1, 0)], true); t.strike(t.balls[0], -Math.PI / 2, 2.6, 0, sy); let hit = 0, n = 0; for (let i = 0; i < 12 / H && t.moving(); i++) { t.step(); if (!hit && t.balls[1].vx) hit = t.balls[0].x; if (hit && ++n > 0.5 / H) break } return t.balls[0].x - hit }
  expect(end(-1)).toBeGreaterThan(0.12)
  expect(end(1)).toBeLessThan(-0.12)
})
test('xoáy ngang đổi góc dội băng về hai phía ngược nhau', () => {
  const end = (sx: number) => { const t = new Table([ball(0, 0, 0)], false); t.strike(t.balls[0], 0, 2.2, sx, 0); for (let i = 0; i < 0.6 / H; i++) t.step(); return t.balls[0].x }
  expect(Math.abs(end(0))).toBeLessThan(0.005)
  expect(Math.sign(end(1))).toBe(-Math.sign(end(-1)))
  // Đánh về +z thì bên phải người đánh là -x: xoáy phải phải dội sang phải.
  expect(end(1)).toBeLessThan(-0.03)
})
test('bi không bao giờ lọt ra ngoài bàn hay chồng lên nhau', () => {
  for (let k = 0; k < 40; k++) {
    const t = new Table(Array.from({ length: 10 }, (_, i) => ball(i, -0.9 + (i % 5) * 0.4, i < 5 ? -0.3 : 0.3)), k % 2 === 0)
    t.strike(t.balls[0], k * 0.7, 6.8, Math.sin(k), Math.cos(k))
    roll(t, 20)
    expect(t.moving()).toBe(false)
    const on = t.balls.filter((b) => b.on)
    for (const b of on) { expect(Math.abs(b.x)).toBeLessThan(L / 2); expect(Math.abs(b.z)).toBeLessThan(W / 2) }
    for (const a of on) for (const b of on) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * R - 1e-3)
  }
})
test('đánh thẳng vào lỗ góc và lỗ giữa thì bi rơi', () => {
  for (const [x, z] of [[-L / 2, -W / 2], [0, W / 2], [L / 2, W / 2]]) for (const v of [0.9, 2.5, 5]) {
    const a = Math.atan2(x * 0.995 - x * 0.5, z - z * 0.3), t = new Table([ball(0, x * 0.5, z * 0.3)], true)
    t.strike(t.balls[0], a, v, 0, 0.4)
    roll(t)
    expect(t.balls[0].on, `${x},${z} v${v}`).toBe(false)
  }
})
test.each([['8', 2], ['8', 5], ['9', 3], ['carom', 2]])('máy đánh hết ván %s với %i người', (mode, n) => {
  const { s, out } = make(0, n, { mode })
  let t = 0
  for (; t < 3000 && !out.r; t += 1 / 60) s.step(1 / 60)
  console.log('KQ', mode, n, t.toFixed(0) + 's', s.state.seats.map((x) => x.pots + 'bi/' + x.fouls + 'lỗi').join(' '), JSON.stringify(s.state.note))
  expect(out.r).not.toBeNull()
})
test('đánh trượt thì phạm luật và đối phương được đặt bi cái', () => {
  const { s } = make(2, 0)
  s.input('p0', { a: 0, n: 0 })
  s.input('p0', { a: Math.PI, n: 0 })
  s.input('p0', { a: Math.PI, n: 1, sp: 0.03 })
  expect(s.state.phase).toBe('run')
  for (let t = 0; t < 12 && !(s.state.phase === 'aim'); t += 1 / 60) s.step(1 / 60)
  expect(s.state.seats[s.state.turn].id).toBe('p1')
  expect(s.state.hand).toBe(true)
  expect(s.state.seats[0].fouls).toBe(1)
})
test('chỉ người tới lượt mới đánh được', () => {
  const { s } = make(2, 0)
  s.input('p1', { a: 1, n: 1, sp: 0.5 })
  expect(s.state.phase).toBe('aim')
})

test('thế bi nào cũng giải được, số cú chuẩn không quá khó hay quá dễ', async () => {
  const { PUZZLES, slack } = await import('./puzzles')
  const lines: string[] = []
  PUZZLES.forEach((p, i) => {
    // Bi không được nằm chồng nhau hay ngoài bàn
    const all = [p.cue, ...p.balls.map((b) => [b[1], b[2]])]
    all.forEach((a, j) => { expect(Math.abs(a[0])).toBeLessThanOrEqual(L / 2 - R); expect(Math.abs(a[1])).toBeLessThanOrEqual(W / 2 - R); all.slice(j + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(2 * R)) })
    const got: number[] = []
    for (let seed = 1; seed <= (process.env.LOG ? 8 : 3); seed++) {
      const { s, out } = make(0, 1, { mode: 'quiz', stage: String(i + 1) }, seed)
      for (let t = 0; t < 400 * 60 && !out.r; t++) s.step(1 / 60)
      expect(out.r).toBeTruthy()
      got.push(s.state.quiz!.stars ? s.state.quiz!.used : 99)
    }
    lines.push(`${i + 1} ${p.name} par ${p.par}/${p.par + slack(p)}: ${got.join(' ')}`)
    if (!process.env.LOG) expect(Math.min(...got), p.name).toBeLessThanOrEqual(p.par + 1)
  })
  if (process.env.LOG) throw new Error('\n' + lines.join('\n'))
}, 300000)
