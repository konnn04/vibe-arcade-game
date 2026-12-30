import type { GamePlayer, HostCtx } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { BOSSES, FOES } from './foes'
import { at, makeFloor, T, W } from './gen'
import { FUSE, GI, GUNS } from './guns'
import { BUL_IDS, endOf, spot, unpack, VN, type Vol } from './pat'
import { DungeonSim, STRIDE } from './sim'

const crew = (n: number, human = 0): GamePlayer[] => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= human, online: true }))
function host(options: Record<string, string>, n: number, seed: number, human = 0) {
  const out: { end?: any; save: Record<string, number> } = { save: {} }
  const ctx: HostCtx = { players: crew(n, human), options, seed, setSave: (k, v) => { out.save[k] = v }, vibrate() {}, sound() {}, end: (r) => { out.end = r } }
  return { sim: new DungeonSim(ctx), out }
}
const run = (s: DungeonSim, out: { end?: any }, sec: number, each?: () => void) => { let n = 0; for (; n < sec * 60 && !out.end; n++) { s.step(1 / 60); each?.() } return n / 60 }

test('mọi tầng sinh ra đều đi được từ đầu tới cổng', () => {
  for (let seed = 1; seed < 120; seed++) for (const boss of [false, true]) {
    const f = makeFloor({ seed, ch: seed % 5, st: boss ? 2 : seed % 2, boss, n: 4 }), a = f.rooms[0], b = f.rooms[f.exit], seen = new Set<number>(), q = [at(a.cx, a.cy)]
    while (q.length) { const i = q.pop()!; if (seen.has(i) || ![T.floor, T.door, T.spike, T.mud].includes(f.t[i])) continue; seen.add(i); q.push(i + 1, i - 1, i + W, i - W) }
    expect(b.k).toBe('exit'); expect(seen.has(at(b.cx, b.cy))).toBe(true)
    for (const o of f.objs) if (f.rooms[o.r].k !== 'hidden') expect(seen.has(at(o.x, o.y))).toBe(true)
  }
})
test('số lượng và bảng số liệu', () => {
  expect(GUNS.length).toBeGreaterThanOrEqual(45); expect(FOES.length).toBeGreaterThanOrEqual(25); expect(BOSSES.length).toBeGreaterThanOrEqual(6)
  for (const [a, b, c] of FUSE) expect([GI[a], GI[b], GI[c]].every((x) => x >= 0), a + b + c).toBe(true)
  expect(new Set(GUNS.map((g) => g.id)).size).toBe(GUNS.length)
  for (const f of [...FOES, ...BOSSES.map((b) => ({ ...b, acts: b.ph.flat() }))]) for (const a of f.acts) if (a.b) expect(BUL_IDS).toContain(a.b)
})
test('ảnh chụp dựng lại đúng chỗ từng viên đạn, và đủ gọn', () => {
  const { sim, out } = host({ mode: 'run', len: 'quick', level: 'mid' }, 8, 5); let most = 0, vols = 0
  run(sim, out, 150, () => {
    const g = sim.state; if (Math.round(g.t * 60) % 30) return
    most = Math.max(most, JSON.stringify(g).length)
    for (const l of [['m', g.m], ['j', g.j], ['z', g.z], ['a', g.a], ['o', g.o], ['d', g.d]] as const) expect(l[1].length % STRIDE[l[0]]).toBe(0)
    for (let i = 0; i < g.v.length; i += VN) { const v = unpack(g.v, i, {} as Vol), q = sim.shots.find((s) => s.id === v.id)!, A = { x: 0, y: 0, a: 0, q: 0 }, B = { ...A }; vols++; for (let k = 0; k < v.n; k++) { const on = spot(q, k, sim.t, A); if (on && spot(v, k, sim.t, B)) expect(Math.hypot(A.x - B.x, A.y - B.y)).toBeLessThan(0.12) } expect(endOf(v)).toBeGreaterThan(0) }
  })
  expect(vols).toBeGreaterThan(50); expect(most).toBeLessThan(16000)
})
for (const [mode, len, n, seed] of [['run', 'quick', 4, 3], ['run', 'full', 8, 11], ['daily', 'quick', 2, 1], ['endless', 'quick', 3, 7], ['rush', 'quick', 5, 9], ['run', 'quick', 1, 21]] as const)
  test(`toàn máy chơi trọn chế độ: ${mode} ${len} ${n} con`, () => {
    const { sim, out } = host({ mode, len, level: mode === 'endless' ? 'hard' : 'easy' }, n, seed), sec = run(sim, out, mode === 'endless' ? 1500 : 5400)
    console.log(mode, len, n, 'giây', Math.round(sec), 'tầng', sim.depth + 1, 'thắng', sim.win, 'hạ', sim.hs.reduce((a, h) => a + h.kills, 0), 'súng', sim.hs.map((h) => h.guns.map((g) => GUNS[g.g].id).join('+')).join(' '))
    // Xuống mãi không có đích: chỉ cần đi đều qua nhiều tầng
    if (mode === 'endless' && !out.end) expect(sim.depth).toBeGreaterThan(4); else { expect(out.end).toBeTruthy(); expect(out.end.rows.length).toBe(n) } expect(sim.hs.every((h) => Number.isFinite(h.x + h.y + h.dealt))).toBe(true)
  }, 120000)
test('mọi vũ khí và mọi chiêu đều gây sát thương hoặc có tác dụng', () => {
  for (let g = 0; g < GUNS.length; g++) {
    const { sim } = host({ mode: 'run', len: 'quick', level: 'easy' }, 1, 4, 1); sim.input('p0', { c: '1:ok' }); while (sim.ph === 'camp') sim.step(1 / 60)
    const q = sim.F.rooms[sim.F.rooms.findIndex((r) => r.k === 'fight')], h = sim.hs[0]; for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) { sim.F.t[at(x, y)] = T.floor; sim.block[at(x, y)] = 0; sim.brkAt[at(x, y)] = -1 }
    h.x = q.cx - 1.5; h.y = q.cy; sim.active = q.i; h.guns = [{ g, lv: 0 }]; h.cur = 0; h.en = 999; const f = sim.add(1, h.x + (GUNS[g].k === 'mine' ? 3 : 1.9), q.cy); f.hp = f.mh = 1e5; f.born = 0; f.D = { ...f.D, acts: [], sp: 0, d: 0 }
    for (let i = 0; i < 240; i++) { sim.input('p0', { f: i % 70 < 60 ? 1 : 0, ax: 0, ay: 0 }); sim.step(1 / 60); h.inv = 1; if (GUNS[g].k === 'mine' && i === 100) f.x = h.x + 1.2 }
    expect(1e5 - f.hp, GUNS[g].id).toBeGreaterThan(8)
  }
})
test('quái lọt ra sau cửa khoá thì được kéo về phòng', () => {
  const { sim } = host({ mode: 'run', len: 'quick', level: 'easy' }, 2, 3) as any; for (let i = 0; i < 9000 && !(sim.active >= 0 && sim.foes.length); i++) sim.step(1 / 60)
  const q = sim.F.rooms[sim.active], f = sim.foes[0]; f.st = 0; f.x = q.x1 + 1.4; f.y = q.cy; sim.step(1 / 60)
  expect(f.x).toBeLessThan(q.x1); expect(f.x).toBeGreaterThanOrEqual(q.x0)
})
