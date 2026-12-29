import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { CUP, GUNS, TOAD } from './kit'
import { FpsSim } from './sim'
import { MAPS, navOf, worldOf } from './world'

function make(options: Options, n = 2, bots = 0) {
  const out: { end?: any; save: Record<string, number> } = { save: {} }
  const s = new FpsSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= n, online: true })), seed: 7, setSave: (k: string, v: number) => { out.save[k] = v }, end: (r: any) => { out.end = r }, vibrate() {}, sound() {} } as unknown as HostCtx)
  return { s, out, run: (sec: number) => { for (let i = 0; i < sec * 60 && !out.end; i++) s.step(1 / 60) } }
}
/** Hai người đứng đối mặt trên bãi trống, hết thời gian che chở. */
function duel(options: Options = {}, gun = 1) {
  const g = make({ mode: 'tdm', map: '1', arms: 'all', ...options }), { s } = g; g.run(5.1)
  const [a, b] = s.state.m, spot = navOf(1).main.map((i) => [navOf(1).x[i], navOf(1).y[i], navOf(1).z[i]]).find(([x, y, z]) => y < 0.1 && [1, 2, 3, 4, 5].every((d) => !worldOf(1).hit(x + d, 0.05, z, 1.7)) && worldOf(1).sees(x, 1.4, z, x + 5, 1.4, z))!
  Object.assign(s.me[0], { x: spot[0], y: 0, z: spot[2], vx: 0, vz: 0, safe: 0, main: gun }); Object.assign(s.me[1], { x: spot[0] + 4, y: 0, z: spot[2], vx: 0, vz: 0, safe: 0 }); a.w = gun; s.input('p0', { sp: a.sp, y: Math.PI / 2, p: -0.07 }); s.input('p1', { sp: b.sp, y: -Math.PI / 2, p: 0 }); g.run(0.4)
  return { ...g, a, b }
}

test('mọi chỗ vào sân, đồ nhặt và vòng chiếm đều đi tới được', () => {
  MAPS.forEach((m, i) => {
    const n = navOf(i), ok = new Set(n.main), at = [...m.spawn.flatMap(([x, z]) => [[x, 0, z], [-x, 0, -z]]), ...m.item.map((q) => [q.x, q.y, q.z])]
    for (const [x, y, z] of at) { const k = n.near(x, y, z); expect(ok.has(k), `${m.name} ${x} ${z}`).toBe(true); expect(Math.hypot(n.x[k] - x, n.z[k] - z)).toBeLessThan(2) }
    for (const z of m.zone) expect(n.main.filter((k) => Math.hypot(n.x[k] - z.x, n.z[k] - z.z) < z.r && Math.abs(n.y[k] - z.y) < 1.7).length, m.name).toBeGreaterThan(8)
  })
})
test('bắn trúng mất máu, hạ thì ghi điểm, vài giây sau vào lại đủ máu', () => {
  const { s, a, b, run } = duel(), sp = b.sp; s.input('p0', { sp: a.sp, y: Math.PI / 2, p: -0.07, f: true }); run(0.3); expect(b.hp).toBeLessThan(100); run(2.5)
  expect(b.st).toBe(1); expect(b.hp).toBe(0); expect([a.k, b.d, s.state.score[a.t]]).toEqual([1, 1, 1]); s.input('p0', { f: false }); for (let i = 0; i < 300 && b.st; i++) run(0.02); expect(b.st).toBe(0); expect(b.hp).toBe(100); expect(b.sp).toBe(sp + 1); expect(s.me[1].safe).toBeGreaterThan(0)
})
test('đồng đội không dính đạn của nhau', () => { const { s, a, b, run } = duel(); b.t = a.t; s.input('p0', { sp: a.sp, y: Math.PI / 2, p: -0.07, f: true }); run(1.5); expect(b.hp).toBe(100) })
test('hết đạn thì tự nạp, bấm nạp thì đầy băng, đang nạp không bắn được', () => {
  const { s, a, run } = duel(), q = s.me[0], G = GUNS[1]; s.input('p0', { sp: a.sp, y: -Math.PI / 2, p: 0, f: true }); run(0.5); const left = q.mag[1]; expect(left).toBeLessThan(G.mag); s.input('p0', { f: true, r: 1 }); run(0.3); const now = q.mag[1]; expect(q.rel).toBeGreaterThan(0); run(0.4); expect(q.mag[1]).toBe(now); s.input('p0', { f: false, r: 1 }); run(G.load); expect(q.mag[1]).toBe(G.mag)
  s.input('p0', { f: true, r: 1 }); run(G.mag / G.rate + 0.4); expect(q.rel).toBeGreaterThan(0)
})
test('đổi súng, ngồi, nhảy và bom sơn', () => {
  const { s, a, b, run } = duel(); s.input('p0', { w: 1 }); run(0.1); expect(a.w).toBe(5); s.input('p0', { w: 1, c: true }); run(0.3); expect(a.cr).toBe(1); s.input('p0', { w: 1, j: 1 }); run(0.2); expect(a.y).toBeGreaterThan(0.3); run(1); expect(a.y).toBeLessThan(0.1)
  s.input('p0', { sp: a.sp, y: Math.PI / 2, p: -0.9, w: 1, j: 1, g: 1 }); run(0.1); expect(s.state.sh).toHaveLength(1); const n = s.me[0].nade; run(2); expect(s.state.sh).toHaveLength(0); expect(s.me[0].nade).toBe(n); expect(b.hp).toBeLessThan(100)
})
test('núp lâu thì hồi máu', () => { const { b, run } = duel(); b.hp = 40; run(5); expect(b.hp).toBeGreaterThan(80) })
test('góc nhìn gửi từ lần vào sân cũ bị bỏ qua', () => { const { s, a } = duel(), y = a.yaw; s.input('p0', { sp: a.sp - 1, y: 0.3, p: 0.5 }); expect(a.yaw).toBe(y) })
test('giữ vòng chiếm một mình thì ghi điểm, có địch thì không', () => {
  const { s, run } = make({ mode: 'zone', map: '1' }); run(5.1); const Z = MAPS[1].zone[0], put = (i: number, d: number) => Object.assign(s.me[i], { x: Z.x + d, y: Z.y + 0.01, z: Z.z, vx: 0, vz: 0 }); put(0, 0.5); run(3); expect(s.state.score[0]).toBeGreaterThan(2.5); const was = s.state.score[0]; put(1, -0.8); run(1); expect(s.state.zone!.own).toBe(2); expect(s.state.score[0] - was).toBeLessThan(0.1)
})
test('đủ điểm hoặc hết giờ thì hết trận, có bảng kết quả', () => {
  const a = duel(); a.s.state.score[0] = a.s.state.goal; a.run(0.1); expect(a.s.state.phase).toBe('over'); a.run(6); expect(a.out.end!.rows.map((r: any) => [r.id, r.rank])).toEqual([['p0', 1], ['p1', 2]])
  const b = make({ mode: 'ffa', time: '60' }, 4); b.run(72); expect(b.out.end!.rows).toHaveLength(4)
})
test('cúp: thắng thì lưu sao và mở trận kế, thua thì đánh lại', () => {
  for (const win of [true, false]) { const g = make({ mode: 'cup', cup: '2' }, 1, 4); g.run(5.1); expect(g.s.state.m.filter((m) => m.t === 0)).toHaveLength(4); g.s.state.score = win ? [g.s.state.goal, 0] : [0, g.s.state.goal]; g.run(6); expect(g.out.save).toEqual(win ? { c2: 3 } : {}); expect(g.out.end!.next).toEqual({ cup: win ? '3' : '2' }) }
  expect(CUP).toHaveLength(8)
})
test('máy chơi hết trận ở mọi kiểu và mọi sân, không ai lọt khỏi sân', () => {
  for (const [mode, map] of [['tdm', '0'], ['zone', '1'], ['ffa', '2'], ['cup', '0']]) { const g = make({ mode, map, time: '120', cup: '8' }, 0, 8); let k = 0; for (let i = 0; i < 60 * 260 && !g.out.end; i++) { g.s.step(1 / 60); if (i % 60 === 0) for (const m of g.s.state.m) { expect(Math.abs(m.x)).toBeLessThan(g.s.W.map.W); expect(Math.abs(m.z)).toBeLessThan(g.s.W.map.H); expect(m.y).toBeGreaterThan(-3) } } k = g.s.state.m.reduce((a, m) => a + m.k, 0); expect(g.out.end, mode).toBeTruthy(); expect(k, mode).toBeGreaterThan(10) }
}, 60000)
test('dữ liệu rác không làm hỏng trận', () => {
  const g = make({ mode: 'tdm', map: 'x', arms: '?', time: 'abc' }, 2, 2), junk = [null, 5, 'a', [], { mx: NaN, my: Infinity, y: 'x', p: null, sp: 1 }, { mx: 99, my: -99, y: 1e9, p: 1e9, sp: 1, f: 1, j: -1, r: 1.5, g: 1e99, w: '3', m: TOAD }, { m: 99, y: NaN, p: 0, sp: 1 }]
  for (let i = 0; i < 1500; i++) { g.s.input('p' + (i % 3), junk[i % junk.length]); g.s.input('zz', junk[i % junk.length]); g.s.step(1 / 60) } for (const m of g.s.state.m) for (const v of [m.x, m.y, m.z, m.yaw, m.pitch, m.hp]) expect(Number.isFinite(v)).toBe(true); expect(g.s.me[0].next).not.toBe(TOAD); expect(() => JSON.stringify(g.s.snapshot())).not.toThrow(); expect(g.s.hud('zz')).toBeNull()
})
test('súng loạt ra đúng ba viên mỗi lần bóp, súng mới đều bắn được', () => { const { s, a, run } = duel(), q = s.me[0]; for (const [w, burst] of [[7, 1], [8, 3], [9, 1], [10, 1]] as const) { q.main = a.w = w; q.mag[w] = GUNS[w].mag; q.cd = q.bn = q.rel = 0; s.input('p0', { sp: a.sp, y: -Math.PI / 2, p: 0, f: true }); run(0.03); s.input('p0', { sp: a.sp, y: -Math.PI / 2, p: 0, f: false }); run(0.3); expect(GUNS[w].mag - q.mag[w], GUNS[w].name).toBe(burst) } })
