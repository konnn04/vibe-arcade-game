import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { KartSim } from './sim'
import { buildTrack, WALL } from './track'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const run = (track: string, humans: number, bots: number, drive?: (s: KartSim) => void, max = 400) => {
  let res: GameResult | null = null
  const s = new KartSim({ players: mk(humans, bots), options: { track, laps: '2', level: 'mid' }, seed: 7, vibrate() {}, sound() {}, end: (r) => { res = r } })
  let t = 0
  for (; t < max && !res; t += 1 / 60) { drive?.(s); s.step(1 / 60) }
  return { s, res: res as GameResult | null, t }
}

test.each(['bay', 'city', 'canyon'])('đường %s không tự cắt và đủ dài', (id) => {
  const t = buildTrack(id)
  const N = t.pts.length
  expect(t.len).toBeGreaterThan(700)
  let min = Infinity
  for (let i = 0; i < N; i++) for (let j = i + 24; j < N; j++) {
    if (N - j + i < 24) continue
    min = Math.min(min, Math.hypot(t.pts[i].x - t.pts[j].x, t.pts[i].z - t.pts[j].z))
  }
  expect(min).toBeGreaterThan(WALL * 2)
})
test.each(['bay', 'city', 'canyon'])('máy chạy hết đường %s', (id) => {
  const { s, t } = run(id, 0, 8)
  expect(s.state.karts.every((k) => k.fin > 0)).toBe(true)
  console.log(id, 'dài', Math.round(s.track.len), 'm, giây/vòng', (s.state.karts.find((k) => k.rank === 1)!.fin / 2).toFixed(1), 'tổng', t.toFixed(0))
  for (const k of s.state.karts) expect(Number.isFinite(k.x + k.z + k.sp)).toBe(true)
})
test('người rớt mạng được máy lái thay và trận vẫn kết thúc', () => {
  const { res } = run('bay', 2, 2, (s) => { if (s.state.t > 5) { s.setOnline('p0', false); s.setOnline('p1', false) } })
  expect(res?.rows).toHaveLength(4)
})
test('giữ thẳng lái không thoát khỏi tường, chạy lùi không được tính vòng', () => {
  const { s } = run('city', 1, 0, (g) => g.input('p0', { s: g.state.t < 6 ? 1 : 0, b: g.state.t > 6 }), 40)
  const k = s.state.karts[0]
  expect(k.lap).toBe(1)
  expect(Math.min(...s.track.pts.map((p) => Math.hypot(p.x - k.x, p.z - k.z)))).toBeLessThan(WALL)
})
