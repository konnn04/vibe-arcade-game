import { expect, it } from 'vitest'
import { lead } from './ahead'
import { arenaOf } from './data'
import { blank, MobaSim } from './sim'

it('tướng của mình chạy ngay theo cần, không giật lùi, dừng đúng chỗ máy chính dừng', () => {
  const o = { mode: 'full', size: '1', side: 'mix', level: 'mid' }, players = [0, 1].map((i) => ({ id: 'p' + i, name: 'N', color: '#fff', bot: false, online: true, slot: i }))
  const g = new MobaSim({ players, options: o, seed: 3, end() {}, setSave() {}, sound() {}, vibrate() {} } as any), dt = 1 / 60
  for (const ok of [false, true]) { players.forEach((p, i) => g.input(p.id, { ...blank(), p: i, ok })); for (let i = 0; i < 12; i++) g.step(dt) }
  expect(g.phase).toBe('play')
  // Lệnh tới máy chính sau 3 khung (50 ms), hình về tới mắt sau 8 khung nữa
  const A = arenaOf(o), spots = [...g.towers.map((u) => ({ x: u.x, y: u.y, core: false })), ...g.cores.map((u) => ({ x: u.x, y: u.y, core: true }))], f = lead(A, () => spots), cmd: [number, number][] = [], snaps: any[] = [], stick = (i: number): [number, number] => (i < 60 ? [0, 0] : i < 200 ? [1, 0] : i < 330 ? [0, 1] : i < 460 ? [-1, -0.4] : [0, 0])
  let first = 0, back = 0, px = 0, py = 0, end = null as any, real = null as any
  for (let i = 0; i < 600; i++) {
    cmd.push(stick(i)); const [cx, cy] = cmd[Math.max(0, i - 3)]
    g.input('p0', { ...blank(), p: 0, ok: true, mx: cx, my: cy }); g.step(dt); snaps.push(structuredClone(g.snapshot()))
    const S = snaps[Math.max(0, i - 8)], h = S.h.find((q: any) => q.id === 0), [mx, my] = stick(i), v = f(h, S, dt, mx, my)
    if (i === 60) first = v.x - px
    if (i > 62 && (mx || my)) back = Math.min(back, (v.x - px) * mx + (v.y - py) * my)
    expect(Math.hypot(v.x - px, v.y - py)).toBeLessThan(i ? 0.5 : 1e9)
    px = v.x; py = v.y; end = v; real = snaps[i].h.find((q: any) => q.id === 0)
  }
  expect(first).toBeGreaterThan(0.05)
  expect(back).toBeGreaterThan(-0.02)
  expect(Math.hypot(end.x - real.x, end.y - real.y)).toBeLessThan(0.15)
})
