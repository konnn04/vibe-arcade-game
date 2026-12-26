import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { KartSim } from './sim'
import { buildTrack, TRACKS, WALL } from './track'
import { CARS, starsFor, TOUR } from './tour'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const run = (track: string, humans: number, bots: number, drive?: (s: KartSim) => void, max = 400) => {
  let res: GameResult | null = null
  const s = new KartSim({ players: mk(humans, bots), options: { track, laps: '2', level: 'mid', pick: 'off' }, seed: 7, vibrate() {}, sound() {}, setSave() {}, end: (r) => { res = r } })
  let t = 0
  for (; t < max && !res; t += 1 / 60) { drive?.(s); s.step(1 / 60) }
  return { s, res: res as GameResult | null, t }
}

test.each(TRACKS)('đường %s không tự cắt và đủ dài', (id) => {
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
test.each(TRACKS)('máy chạy hết đường %s', (id) => {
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
test('giải đấu cộng điểm qua từng chặng và chỉ có nút tiếp khi còn chặng', () => {
  const leg = (n: string, carry: string) => {
    let res: GameResult | null = null
    const s = new KartSim({ players: mk(0, 4), options: { mode: 'cup', cup: 'sun', leg: n, laps: '2', level: 'mid' }, carry, seed: 3, vibrate() {}, sound() {}, setSave() {}, end: (r) => { res = r } })
    for (let t = 0; t < 400 && !res; t += 1 / 60) s.step(1 / 60)
    return { id: s.track.id, res: res as unknown as GameResult }
  }
  const a = leg('0', '')
  expect(a.id).toBe('bay')
  expect(a.res.next).toEqual({ leg: '1' })
  const b = leg('2', 'p0=100,p1=1')
  expect(b.id).toBe('snow')
  expect(b.res.next).toBeUndefined()
  expect(b.res.rows[0].id).toBe('p0')
})
test('bấm Trượt ở giây cuối thì xuất phát nhanh, giữ từ đầu thì không', () => {
  const go = (from: number) => { const { s } = run('bay', 1, 0, (g) => g.input('p0', { s: 0, d: g.state.count > 0 && g.state.count < from }), 4.2); return s.state.karts[0].prog }
  expect(go(0.8)).toBeGreaterThan(go(9) + 2)
})
test('sao bất tử không bị trúng, móc túi lấy đồ của người khác', () => {
  const { s } = run('bay', 2, 0, undefined, 5)
  const [a, b] = s.state.karts
  a.star = 5
  expect((s as any).hit(a)).toBe(false)
  expect((s as any).hit(b)).toBe(true)
  a.item = 'thief'; a.n = 1; b.item = 'rocket'; b.n = 1
  ;(s as any).useItem(a, (s as any).p.get(a.id))
  expect([a.item, b.item]).toEqual(['rocket', null])
})

const tour = (n: number, seed = 5) => { let res: GameResult | null = null; const save: Record<string, number> = {}; const s = new KartSim({ players: mk(0, TOUR[n - 1].foes + 1), options: { mode: 'tour', stage: String(n) }, seed, vibrate() {}, sound() {}, setSave: (k, v) => { save[k] = v }, end: (r) => { res = r } }); for (let t = 0; t < 500 && !res; t += 1 / 60) s.step(1 / 60); return { s, save, res: res as unknown as GameResult } }
test('hành trình: chặng nào cũng tới kết quả, đạt thì mở chặng sau', () => {
  const log: string[] = []
  TOUR.forEach((q, i) => {
    const { s, save, res } = tour(i + 1), v = s.state.goal!.v, st = starsFor(q, v)
    expect(res, q.name).not.toBeNull(); expect(save['r' + (i + 1)] ?? 0).toBe(st)
    if (st && i + 1 < TOUR.length) expect(res.next).toEqual({ stage: String(i + 2) }); else if (!st) expect(res.next).toEqual({ stage: String(i + 1) })
    log.push(`${i + 1} ${q.k} ${q.track} ${v} [${q.at}] ${st}★`)
  })
  console.log(log.join('\n'))
})
test('chờ chọn xe rồi mới đếm; đường lật gương dài bằng đường gốc', () => {
  const s = new KartSim({ players: mk(2, 2), options: { track: 'bay' }, seed: 1, vibrate() {}, sound() {}, setSave() {}, end() {} })
  s.input('p0', { c: 'heavy', ok: 1 }); s.step(1 / 60); expect(s.state.count).toBeGreaterThan(3.5); expect(s.state.pick).toBeGreaterThan(0)
  s.input('p1', { c: 'light', ok: 1 }); s.step(1 / 60); expect(s.state.pick).toBe(0); s.step(1 / 60); s.input('p0', { c: 'light' })
  expect(s.state.karts.slice(0, 2).map((k) => k.car)).toEqual(['heavy', 'light'])
  const a = buildTrack('bay'), b = buildTrack('bay~'); expect(b.len).toBeCloseTo(a.len, 3); expect(b.pts[50].x).toBeCloseTo(-a.pts[50].x, 3); expect(b.pts[50].curve).toBeCloseTo(-a.pts[50].curve, 3)
})
test('năm loại xe chạy một vòng chênh nhau không quá 6%', () => {
  const lap = (c: string) => { let sum = 0; for (const tr of ['bay', 'canyon']) { const { s } = run(tr, 0, 1, (g) => { g.state.karts[0].car = c as any }); sum += s.state.karts[0].fin } return sum }
  const t = Object.keys(CARS).map((c) => [c, lap(c)] as const); console.log(t.map(([c, v]) => c + ' ' + v.toFixed(1)).join(', '))
  const v = t.map((x) => x[1]); expect(Math.max(...v) / Math.min(...v)).toBeLessThan(1.06)
})
