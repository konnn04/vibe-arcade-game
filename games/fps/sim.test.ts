import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { CUP, ELITE, GUNS, PISTOL, PRICE, TOAD } from './kit'
import { FpsSim } from './sim'
import { MAPS, navOf, starts, walk, World, worldOf } from './world'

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
    const n = navOf(i), ok = new Set(n.main), at = [...starts(m, 0).concat(starts(m, 1)).map(([x, z]) => [x, 0, z]), ...m.sites.map(({ x, y, z }) => [x, y, z]), ...m.item.map((q) => [q.x, q.y, q.z])]
    for (const [x, y, z] of at) { const k = n.near(x, y, z); expect(ok.has(k), `${m.name} ${x} ${z}`).toBe(true); expect(Math.hypot(n.x[k] - x, n.z[k] - z)).toBeLessThan(2) }
    for (const side of [0, 1]) for (const [x, z] of starts(m, side)) {
      expect(n.w.hit(x, 0.01, z, 1.7), m.name + ' ' + [x, z]).toBeNull()
      for (const p of m.sites) {
        expect(n.w.hit(p.x, p.y + 0.01, p.z, 1.7)).toBeNull()
        const path = n.path(n.near(x, 0, z), n.near(p.x, p.y, p.z))
        expect(path.length, m.name + ' ' + [x, z, p.x, p.z]).toBeGreaterThan(0)
      }
    }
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

const slanted = () => new World({ ...MAPS[0], box: [MAPS[0].box[4], { x0: -10, x1: 14, z0: 2.9, z1: 3.1, y0: 0, y1: 3, m: 'be', c: '#fff', r: Math.PI / 4 }] })
test('đi ép vào tường chéo vẫn trượt dọc mặt tường, không lọt qua', () => {
  const w = slanted(), b = { x: 2, z: 1, y: 0, vx: 0, vy: 0, vz: 0, gr: true, h: 1.7 }
  for (let i = 0; i < 145; i++) {
    walk(w, b, 0, -1, 0, 5.5, false, false, 1 / 60)
    expect(b.x + b.z).toBeLessThan(4.39)
    expect(w.hit(b.x, 0.01, b.z, b.h)).toBeNull()
  }
  expect(b.z).toBeGreaterThan(7)
  expect(w.floor(-5, 4, 10)).toBe(3)
  expect(w.hit(-5, 0.01, 3, 1.7)).toBeNull()
})
test('đạn trúng mặt chéo trả về khoảng cách và pháp tuyến trong sân', () => {
  const w = slanted(), h = w.ray(2, 1, -2, 0, 0, 1, 10)
  expect(h.n).toBe(5); expect(h.t).toBeCloseTo(5 - 0.1 * Math.SQRT2)
  expect(h.nx).toBeCloseTo(-Math.SQRT1_2); expect(h.nz).toBeCloseTo(-Math.SQRT1_2)
  expect(w.ray(-5, 1, 3, 0, 0, 1, 5).n).toBe(-1)
})
test('Xóm Lò Gốm che hai đầu sân và cho phe thủ tới từng điểm sớm vài giây', () => {
  const n = navOf(3), m = n.w.map
  for (const [x, z] of starts(m, 0)) for (const [u, v] of starts(m, 1)) expect(n.w.sees(x, 1.42, z, u, 1.42, v)).toBe(false)
  for (const p of m.sites) {
    const times = [0, 1].map(side => Math.min(...starts(m, side).map(([x, z]) => {
      const path = n.path(n.near(x, 0, z), n.near(p.x, p.y, p.z))
      return path.slice(1).reduce((s, b, i) => s + n.cost[path[i]][n.to[path[i]].indexOf(b)], 0) / 5.5
    })))
    expect(times[0] - times[1]).toBeGreaterThan(2)
    expect(times[0] - times[1]).toBeLessThan(6)
  }
})

test('máy chơi hết trận đặt bom trên cả bốn sân, đổi phe và có đặt bom', () => {
  let plants = 0
  for (let i = 0; i < MAPS.length; i++) {
    const { s, out } = make({ mode: 'bomb', map: String(i) }, 0, 6)
    let last = -1
    for (let tick = 0; tick < 750 * 60 && !out.end; tick++) {
      s.step(1 / 60)
      const b = s.state.bomb!
      if (b.site >= 0 && last !== b.round) { plants++; last = b.round }
    }
    expect(out.end, MAPS[i].name).toBeTruthy()
    expect(s.state.bomb!.attack).toBe(1)
    expect(Math.max(...s.state.score)).toBe(3)
  }
  expect(plants).toBeGreaterThan(0)
}, 30000)

function bombRound() {
  const g = make({ mode: 'bomb', map: '3', arms: 'pistol' }, 4)
  g.run(7.2)
  const { s } = g, b = s.state.bomb!, p = MAPS[3].sites[0]
  const put = (i: number, dx = 0) => {
    Object.assign(s.me[i], { x: p.x + dx, y: p.y, z: p.z, vx: 0, vz: 0 })
    g.run(0.05)
  }
  const hold = (i: number, use = true) => s.input('p' + i, { sp: s.state.m[i].sp, use })
  put(0)
  return { ...g, b, p, put, hold }
}
test('đặt và gỡ phải giữ liên tục, rời chỗ hoặc trúng đạn thì làm lại', () => {
  const { s, b, put, hold, run } = bombRound()
  expect(s.hud('p0')!.action).toBe('plant')
  expect(s.hud('p1')!.action).toBe('')
  hold(0); run(2); expect(b.progress).toBeCloseTo(2 / 3)
  put(0, -1); expect(b.progress).toBeLessThan(0.03)
  run(2); hold(0, false); run(0.05); expect(b.progress).toBe(0)
  hold(0); run(2); s['damage'](s.state.m[0], s.state.m[1], 5, 5, false); run(1)
  expect(b.site).toBe(-1); expect(b.progress).toBeLessThan(0.34)
  run(2.1); expect(b.site).toBe(0); expect(s.state.left).toBeCloseTo(35, 0)
  put(1); expect(s.hud('p1')!.action).toBe('defuse')
  hold(1); run(4); expect(b.progress).toBeCloseTo(0.8)
  put(1, 1); expect(s.hud('p1')!.action).toBe(''); expect(b.progress).toBe(0)
  put(1); run(5); expect(s.state.score).toEqual([0, 1])
  run(3); expect(s.state.phase).toBe('ready'); expect(s.state.left).toBe(100)
})
test('rơi bom, đồng đội nhặt, bị hạ không hồi sinh và bom vẫn nổ khi hết người công', () => {
  const { s, b, put, hold, run } = bombRound()
  const out = (i: number) => s['damage'](s.state.m[i], s.state.m[1], 110, 5, false)
  out(0); run(4); expect(b.carrier).toBe(-1); expect(s.state.m[0].st).toBe(1)
  put(1); expect(b.carrier).toBe(-1); put(2, 1); expect(b.carrier).toBe(2)
  hold(2); run(3.1); expect(b.site).toBe(0); out(2); run(34)
  expect(s.state.phase).toBe('play'); run(1); expect(s.state.score).toEqual([1, 0])
})
test('thủ thắng khi hết giờ hoặc hết người công trước khi đặt, công thắng khi hết người thủ', () => {
  for (const eliminated of [-1, 0, 1]) {
    const { s, run } = bombRound()
    if (eliminated === -1) s.state.left = 0.01
    else for (const m of s.state.m) if (m.t === eliminated) s['damage'](m, s.state.m[1 - eliminated], 110, 5, false)
    run(0.1); expect(s.state.score).toEqual(eliminated === 1 ? [1, 0] : [0, 1])
  }
})

test('máy bỏ vị trí cũ, về gỡ khi người công cuối cùng đã bị hạ', () => {
  for (const site of [0, 1]) {
    const { s, run } = make({ mode: 'bomb', map: '3' }, 1, 1)
    run(5.2)
    const { x, y, z } = s.W.map.sites[site]
    Object.assign(s.state.bomb!, { carrier: -1, site, x, y, z })
    s.state.left = 35; s.state.m[0].st = 1
    for (let i = 0; i < 35 && s.state.phase === 'play'; i++) run(1)
    expect(s.state.score, 'AB'[site]).toEqual([0, 1])
  }
})
test('lựu đạn nảy lệch theo pháp tuyến mặt chéo', () => {
  const { s } = make({})
  s.W = slanted()
  const grenade = { id: 1, o: 0, k: 'nade' as const, x: 2, y: 1, z: 2.7, vx: 0, vy: 0.25, vz: 10, t: 0 }
  s['fly'].push(grenade); s['shells'](1 / 60)
  expect(grenade.vx).toBeCloseTo(-5.22); expect(grenade.vz).toBeCloseTo(1.98)
})

test('BO5 tính tiền kiểm tra giá, đổi súng, hết giờ mua và không nhận lại gói hiệp cũ', () => {
  const { s, run } = make({ rules: 'buy', mode: 'cup', arms: 'boom' }, 2)
  const q = s.me[0], buy = (m: number, buyRound = 1) => s.input('p0', { m, buyRound })
  expect(s.state.mode).toBe('bomb')
  expect(q.main).toBe(PISTOL)
  expect(q.cash).toBe(1000)
  for (const w of [-1, 3, TOAD, NaN, 1.1]) buy(w)
  expect(q.cash).toBe(1000)
  buy(0); buy(0)
  expect(q.cash).toBe(1000 - PRICE[0])
  buy(2)
  expect(q.cash).toBe(0)
  buy(PISTOL)
  expect(q.cash).toBe(1000)
  buy(0)
  run(10.1)
  buy(PISTOL)
  expect(q.main).toBe(0)
  s.state.left = 0
  run(3.2)
  expect(s.state.bomb?.round).toBe(2)
  expect(s.me[1].cash).toBe(2500)
  expect(q.cash).toBe(1900)
  buy(1)
  expect(q.main).toBe(PISTOL)
  buy(1, 2)
  expect(q.cash).toBe(1900 - PRICE[1])
})

test('máy mua đúng ngân sách và chơi hết BO5', () => {
  const { s, run, out } = make({ rules: 'buy', map: '3' }, 0, 6)
  for (const q of s.me) expect(q.cash + PRICE[q.main]).toBe(1000)
  run(810)
  expect(out.end).toBeTruthy()
  expect(Math.max(...s.state.score)).toBe(3)
  expect(s.state.bomb!.round).toBeLessThanOrEqual(5)
})
test('đẩy hết cần là chạy nhanh, bấm ngồi lúc đó thì trượt, giữ nằm thì thấp và chụm hơn', () => {
  const { s, a, run } = duel(), q = s.me[0]; s.me[1].x -= 40; const go = (d: object) => s.input('p0', { sp: a.sp, y: Math.PI / 2, p: 0, ...d })
  go({ my: -1 }); run(0.5); expect(a.mo).toBe(1); expect(a.mv).toBeGreaterThan(6)
  go({ my: -1, c: true }); run(0.1); expect(a.mo).toBe(2); expect(a.mv).toBeGreaterThan(7); run(1); expect(a.mo).toBe(0); expect(a.cr).toBe(1)
  go({}); run(0.4); const up = s.spread(a, q); go({ l: true }); run(0.4); expect(a.cr).toBe(2); expect(s.spread(a, q)).toBeLessThan(up * 0.6)
})
test('súng xịn chỉ lấy được cuối trận và phải có vé', () => {
  const { s, a, run } = duel(), q = s.me[0], pick = (e: number) => s.input('p0', { sp: a.sp, y: 0, p: 0, m: 17, e }); expect(ELITE).toContain(17)
  q.tix = 1; pick(1); run(0.1); expect(a.w).toBe(1); s.state.left = 20; run(0.1); expect(s.state.rich).toBe(true)
  pick(2); run(0.1); expect(a.w).toBe(17); expect(q.tix).toBe(0)
  a.w = 1; q.paid = false; q.next = q.base; pick(3); run(0.1); expect(a.w).toBe(1)
})
test('chế độ mua: súng xịn bán từ hiệp 4', () => {
  const { s } = make({ rules: 'buy' }, 2), buy = () => s.input('p0', { m: 17, buyRound: s.state.bomb!.round }); s.me[0].cash = 4000; buy(); expect(s.me[0].main).toBe(PISTOL)
  s.state.rich = true; buy(); expect(s.me[0].main).toBe(17); expect(s.me[0].cash).toBe(4000 - PRICE[17])
})
