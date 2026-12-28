import type { HostCtx, Options } from '@arcade/sdk'
import { describe, expect, test } from 'vitest'
import { marks, nextTask, taskGoal, urgent } from './guide'
import { ALARM_T, CAST_T, ri } from './kit'
import { MAPS } from './maps'
import { GooseSim } from './sim'

function make(options: Options, n = 2, bots = 6, seed = 7) {
  const out: { end?: any; fx: [string, string, number][] } = { fx: [] }, save: Record<string, number> = {}
  let s: GooseSim | undefined
  s = new GooseSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'Người' + i, color: '#fff', bot: i >= n, online: true })), seed, setSave: (k: string, v: number) => { save[k] = v }, end: (r: any) => { out.end = r }, vibrate: (id: string) => out.fx.push([id, 'v', s?.clock ?? 0]), sound: (id: string) => out.fx.push([id, 's', s?.clock ?? 0]) } as unknown as HostCtx)
  const sim: GooseSim = s
  return { s: sim, out, save, run: (sec: number) => { for (let i = 0; i < sec * 60 && !out.end; i++) sim.step(1 / 60) } }
}

/** Ván 7 người thật, vai xếp sẵn: 0 thám tử, 1 vịt, 2 chứng kiến, còn lại ngỗng đứng xa. */
function stage(options: Options = {}, roles = ['thamtu', 'vit']) {
  const g = make({ map: '0', mode: 'co', ...options }, 7, 0, 5); g.run(11)
  const b = (g.s as any).me as any[], M = MAPS[0], [x, y] = M.table, far = M.rooms[M.rooms.length - 1]
  b.forEach((q, i) => { q.role = ri(roles[i] ?? 'ngong'); q.team = i === 1 ? 'd' : 'g'; q.uses = 9; q.cd = q.ab = 0; q.x = far.x + 1 + i * 0.4; q.y = far.y + 1 })
  b[0].x = x - 2; b[1].x = x - 1; b[2].x = x + 1; for (const i of [0, 1, 2]) b[i].y = y + 1.5
  // Gói đầu tiên chỉ để máy chính ghi nhớ số thứ tự
  b.forEach((_, i) => g.s.input('p' + i, { mx: 0, my: 0, h: -1, n: 50, a: '', v: -1, w: -1, r: -1 }))
  let n = 50; const cmd = (i: number, a: string, v = -1) => g.s.input('p' + i, { mx: 0, my: 0, h: -1, n: ++n, a, v, w: -1, r: -1 }), hud = (i: number) => g.s.hud('p' + i) as any
  return { ...g, b, M, cmd, hud, snap: () => g.s.snapshot() as any }
}

describe('hạ và báo', () => {
  test('chỉ nạn nhân và thủ phạm nhận màn riêng; gói chung và con ở xa không biết gì', () => {
    const g = stage(), pub = () => { const { t, ...s } = g.snap(); return JSON.stringify(s) }
    expect(g.hud(1).at.kill[0]).toBe(0)
    const before = pub(), farBefore = JSON.stringify(g.hud(5))
    g.cmd(1, 'kill', 0)
    expect(g.b[0].alive).toBe(false)
    expect(g.hud(0).cut).toMatchObject({ how: 'kill', who: 1 })
    expect(g.hud(1).cut).toMatchObject({ how: 'did', who: 0 })
    for (const i of [2, 3, 4, 5, 6]) expect(g.hud(i).cut ?? null).toBeNull()
    expect(pub()).toBe(before); expect(JSON.stringify(g.hud(5))).toBe(farBefore)
    // Đứng cạnh thì thấy đúng thủ phạm và nạn nhân, ở xa thì không có hiệu ứng nào
    expect(g.hud(2).fx.some((f: any[]) => f[1] === 'kill' && f[4] === 1 && f[5] === 0)).toBe(true)
    expect(g.hud(5).fx.some((f: any[]) => f[1] === 'kill')).toBe(false)
    g.run(1); expect(g.snap().who[0].out).toBe(0)
    // Hồn ma chưa được nghịch khi chưa ai biết có con gục
    g.cmd(0, 'haunt'); expect(g.snap().ev.some((e: any) => e.k === 'haunt')).toBe(false)
  })

  test('báo xác thì cả làng mới biết ai, ở đâu; có màn báo động trước khi khai', () => {
    const g = stage(); g.cmd(1, 'kill', 0); g.b[2].x = g.b[0].x + 1; g.run(0.2)
    expect(g.hud(2).at.report).toBe(0); expect(g.hud(5).at.report).toBeUndefined()
    g.cmd(5, 'report'); expect(g.snap().phase).toBe('play')
    g.cmd(2, 'report')
    expect(g.snap().meet).toMatchObject({ sub: 'alarm', by: 2, body: 0 }); expect(g.snap().meet.room).toBeTruthy(); expect(g.snap().who[0].out).toBeTruthy()
    g.run(ALARM_T + 0.2); expect(g.snap().meet.sub).toBe('talk')
  })
})

describe('tài riêng có đích', () => {
  test('ngửi phải đứng gần cho tới khi xong, kết quả chỉ mình thấy', () => {
    const g = stage(), pub = JSON.stringify(g.snap().ev)
    expect(g.hud(0).at.abil[3]).toBe(1)
    g.cmd(0, 'abil', 1); g.run(0.2); expect(g.hud(0).cast[1]).toBe(1); expect(g.hud(1).cast ?? null).toBeNull()
    g.run(CAST_T + 0.1); expect(g.hud(0).card.who).toBe(1)
    for (const i of [1, 2, 5]) expect(g.hud(i).card ?? null).toBeNull()
    expect(JSON.stringify(g.snap().ev)).toBe(pub)
  })
  test('con kia đi mất thì huỷ, có lời giải thích và không mất lượt', () => {
    const g = stage(); g.cmd(0, 'abil', 1); g.run(0.2); g.b[1].x += 6; g.run(0.3)
    expect(g.hud(0).cast ?? null).toBeNull(); expect(g.hud(0).card ?? null).toBeNull(); expect(g.hud(0).info.length).toBeGreaterThan(0); expect(g.hud(0).at.abil[1]).toBeLessThan(5)
  })
})

test('bản đồ nhỏ chỉ vẽ chỗ cố định và việc của mình, không đụng tới con hay xác đang thấy', () => {
  for (const [i, m] of MAPS.entries()) {
    const g = make({ map: String(i), mode: 'co' }, 7, 0, 30 + i); g.run(11)
    const h = g.s.hud('p0') as any, goal = taskGoal(m, h, nextTask(m, h, (x, y) => Math.hypot(x - h.x, y - h.y))), a = JSON.stringify(marks(m, h, goal, 'co'))
    expect(goal).toBeTruthy()
    const { v, b, w, fx, ...rest } = h
    expect(JSON.stringify(marks(m, rest, goal, 'co'))).toBe(a)
    const fixed = new Set([...m.spots.map((s) => [s.x, s.y]), m.table, ...m.hides, ...m.vents.map((s) => [s.x, s.y]), m.lights, m.comms, ...m.crisis].map((p) => `${p[0]},${p[1]}`))
    for (const k of marks(m, h, goal, 'co')) expect(fixed.has(`${k.x},${k.y}`), k.k).toBe(true)
    if (h.role < 10 && h.role !== ri('thoong')) expect(a).not.toContain('"vent"')
  }
})

test('có chuyện khẩn thì dẫn tới chỗ sửa trước', () => {
  const g = stage(), s = g.s as any; s.sabCd = 0
  g.cmd(1, 'sab', 0); g.run(0.1)
  const h = g.hud(2); expect(h.sb?.[0]).toBe('den')
  expect(urgent(g.M, h, h.x, h.y)).toMatchObject({ red: true, x: g.M.lights[0], y: g.M.lights[1] })
})

test('tắt Tuỳ chỉnh thêm thì các mục ẩn không còn tác dụng', () => {
  const a = make({ map: '0', mode: 'co', adv: 'off', talk: '120', tasks: 'nhieu', kcd: '45' }, 6, 0).s as any, b = make({ map: '0', mode: 'co', adv: 'off' }, 6, 0).s as any, c = make({ map: '0', mode: 'co', adv: 'on', talk: '120' }, 6, 0).s as any
  expect([a.talk, a.kcd]).toEqual([b.talk, b.kcd]); expect(c.talk).toBe(120)
})
