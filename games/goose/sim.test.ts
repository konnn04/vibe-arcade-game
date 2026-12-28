import type { HostCtx, Options } from '@arcade/sdk'
import { describe, expect, test } from 'vitest'
import { ri, ROLES, SEE_DUCK } from './kit'
import { H, MAPS, W, WALL } from './maps'
import { GooseSim } from './sim'
import { Grid } from './world'

export function make(options: Options, n = 2, bots = 6, seed = 7) {
  const out: { end?: any; fx: [string, string, number][] } = { fx: [] }, save: Record<string, number> = {}
  let s: GooseSim | undefined
  s = new GooseSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'Người' + i, color: '#fff', bot: i >= n, online: true })), seed, setSave: (k: string, v: number) => { save[k] = v }, end: (r: any) => { out.end = r }, vibrate: (id: string) => out.fx.push([id, 'v', s?.clock ?? 0]), sound: (id: string) => out.fx.push([id, 's', s?.clock ?? 0]) } as unknown as HostCtx)
  const sim: GooseSim = s
  return { s: sim, out, save, run: (sec: number) => { for (let i = 0; i < sec * 60 && !out.end; i++) sim.step(1 / 60) } }
}
const me = (g: ReturnType<typeof make>) => (g.s as any).me as any[]
const put = (q: any, x: number, y: number) => { q.x = x; q.y = y }
/** Đoạn thẳng đi qua bao nhiêu đơn vị trong tường (dò mẫu, độc lập với Grid). */
const inWall = (map: number, ax: number, ay: number, bx: number, by: number) => {
  const d = Math.hypot(bx - ax, by - ay); let k = 0
  for (let t = 0; t <= d; t += 0.05) { const x = ax + ((bx - ax) * t) / (d || 1), y = ay + ((by - ay) * t) / (d || 1); if (MAPS[map].grid[Math.floor(y) * W + Math.floor(x)] === WALL) k += 0.05 }
  return k
}

describe('không lộ thông tin', () => {
  test('điện thoại chỉ nhận con và xác mà nó thấy được; TV không có chỗ đứng hay vai', () => {
    for (const map of [0, 1, 2]) {
      const g = make({ map: String(map), mode: 'co' }, 8, 0, 100 + map), h = make({ map: String(map), mode: 'co' }, 0, 8, 100 + map)
      let checked = 0
      // Bot chơi ván h, rồi hỏi hud của từng con như thể nó là người
      for (let f = 0; f < 60 * 240 && !h.out.end; f++) {
        h.s.step(1 / 60)
        if (f % 90 || h.s.state.phase !== 'play') continue
        const birds = me(h)
        for (const w of h.s.state.who) {
          const hud = h.s.hud(w.id) as any, q = birds[w.i]
          if (!q.alive) continue
          const seen = (x: number, y: number) => Math.hypot(x - q.x, y - q.y) <= SEE_DUCK + 0.05 && inWall(map, q.x, q.y, x, y) < 0.2
          for (let k = 0; k < hud.v.length; k += 5) { if (hud.v[k + 4] & 2 && ROLES[q.role].id === 'codong') continue; expect(seen(hud.v[k + 1], hud.v[k + 2]), `bản đồ ${map}`).toBe(true); checked++ }
          for (let k = 0; k < hud.b.length; k += 3) expect(seen(hud.b[k + 1], hud.b[k + 2])).toBe(true)
        }
        const snap = h.s.snapshot() as any
        expect(snap.sec).toBeUndefined(); expect(snap.recap).toBeUndefined(); expect(snap.end).toBeFalsy()
        expect(Object.keys(snap.who[0]).sort()).toEqual(['col', 'hat', 'i', 'id', 'name', 'out', 'slot'])
      }
      expect(checked).toBeGreaterThan(50)
      expect(g.s.snapshot()).toBeTruthy()
    }
  })

  test('đổi vai và chỗ đứng của con không nhìn thấy thì gói tin không đổi', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = make({ map: String(seed % 3), set: 'goiy' }, 8, 0, seed)
      g.run(11)
      const birds = me(g), M = MAPS[seed % 3], watcher = birds.find((q) => q.team === 'g' && !['codong', 'landau'].includes(ROLES[q.role].id))
      const other = birds.find((q) => q !== watcher)
      // Giấu con kia ở góc xa, ngoài tầm nhìn
      const far = [...M.spots].sort((a, b) => Math.hypot(b.x - watcher.x, b.y - watcher.y) - Math.hypot(a.x - watcher.x, a.y - watcher.y))
      put(other, far[0].x, far[0].y)
      const id = g.s.state.who[watcher.i].id, before = JSON.stringify([g.s.hud(id), g.s.snapshot()])
      put(other, far[1].x, far[1].y)
      other.role = ri('vit'); other.team = 'd'; other.cd = 0; other.hidden = true; other.doing = 3
      expect(JSON.stringify([g.s.hud(id), g.s.snapshot()])).toBe(before)
    }
  })

  test('một cú hạ ở xa không rung, không kêu trên máy người ngoài cuộc', () => {
    const g = make({ set: 'moi' }, 8, 0, 3)
    g.run(40)
    const birds = me(g), duck = birds.find((q) => q.team === 'd'), prey = birds.find((q) => q.team === 'g'), [tx, ty] = MAPS[0].table
    for (const q of birds) put(q, tx, ty)
    const corner = MAPS[0].spots.reduce((a, b) => (Math.hypot(b.x - tx, b.y - ty) > Math.hypot(a.x - tx, a.y - ty) ? b : a))
    put(duck, corner.x, corner.y); put(prey, corner.x, corner.y)
    const before = g.out.fx.length, snap = JSON.stringify(g.s.snapshot()), third = birds.find((q) => q !== duck && q !== prey), hud = JSON.stringify(g.s.hud(g.s.state.who[third.i].id))
    duck.cd = 0; g.s.cmd(duck, 'kill')
    expect(prey.alive).toBe(false)
    for (const [id] of g.out.fx.slice(before)) expect([g.s.state.who[duck.i].id, g.s.state.who[prey.i].id]).toContain(id)
    expect(JSON.stringify(g.s.snapshot())).toBe(snap)
    expect(JSON.stringify(g.s.hud(g.s.state.who[third.i].id))).toBe(hud)
  })
})

describe('bản đồ và việc', () => {
  test('mọi chỗ làm, chỗ nấp, đường tắt, chốt sửa đều đi tới được từ bàn giữa làng', () => {
    for (const M of MAPS) {
      const G = new Grid(M), [tx, ty] = M.table
      const goals: [number, number][] = [...M.spots.map((s) => [s.x, s.y] as [number, number]), ...M.vents.map((v) => [v.x, v.y] as [number, number]), ...M.hides, M.lights, M.comms, ...M.crisis, ...(M.lever ? [M.lever] : [])]
      for (const [x, y] of goals) {
        expect(x > 0 && x < W && y > 0 && y < H).toBe(true)
        const p = { x: tx, y: ty }, path = [...G.path(tx, ty, x, y)] as any[]
        // Đi thật theo đường tìm được
        for (let f = 0; f < 60 * 60 && path.length; f++) { const c = path[0], cx = c.x ?? c[0], cy = c.y ?? c[1], d = Math.hypot(cx - p.x, cy - p.y); if (d < 0.25) { path.shift(); continue } G.walk(p, (cx - p.x) / d, (cy - p.y) / d, 3.3, 1 / 60) }
        expect(Math.hypot(p.x - x, p.y - y), `${M.name} ${x},${y}`).toBeLessThan(1.3)
      }
    }
  })

  test('một con làm được hết mọi việc của mình bằng gói tin thật', () => {
    for (const map of ['0', '1', '2']) {
      const g = make({ map }, 8, 0, 5)
      g.run(11)
      const birds = me(g), q = birds.find((b) => b.team === 'g'), id = g.s.state.who[q.i].id, M = MAPS[Number(map)]
      let n = 0
      const send = (a: string, v: number) => g.s.input(id, { mx: 0, my: 0, h: -1, n: ++n, a, v, w: -1, r: -1 })
      send('', -1)
      for (let k = 0; k < 30 && q.tasks.some((t: any) => !t.done); k++) {
        const t = q.tasks.find((t: any) => !t.done), s = t.kind === 1 && t.step ? t.s2 : t.s
        put(q, M.spots[s].x, M.spots[s].y)
        if (t.kind === 2) {
          const mate = birds.find((b) => b !== q), other = M.spots[t.s2]
          put(mate, other.x, other.y)
          for (let f = 0; f < 200 && !t.done; f++) { q.inp.h = t.s; mate.inp.h = t.s2; g.s.step(1 / 60) }
        } else { send('use', s); g.run(1.1); send('done', s) }
      }
      expect(q.tasks.every((t: any) => t.done), `bản đồ ${map}`).toBe(true)
    }
  })
})

describe('bền bỉ', () => {
  test('gói tin rác, rớt mạng và vào lại không làm sập', () => {
    const g = make({}, 4, 3, 11)
    const junk: any[] = [null, 1, 'x', [], { mx: NaN, my: 1e99, h: 'a', n: {}, a: 5 }, { n: 1, a: 'kill', v: 1e9 }, { n: 2, a: 'vent', v: -7 }, { n: 3, a: 'sab', v: 3, w: 99 }, { n: 4, a: 'claim', v: 99, w: 99, r: 99 }, { n: 5, a: 'vote', v: 99 }, { n: 6, a: 'phan', v: -1, w: -1 }, { n: 7, a: 'done', v: 1000 }, { n: 8, a: 'use', v: -3 }, { n: 9, a: 'hat', v: 99 }, { n: 10, a: 'bet', v: 7 }]
    for (let f = 0; f < 60 * 200 && !g.out.end; f++) {
      if (f % 7 === 0) g.s.input('p' + (f % 4), junk[(f / 7) % junk.length])
      if (f % 900 === 100) g.s.setOnline('p1', false)
      if (f % 900 === 500) g.s.setOnline('p1', true)
      g.s.step(1 / 60)
      if (f % 300 === 0) for (let i = 0; i < 4; i++) expect(JSON.stringify(g.s.hud('p' + i))).not.toContain('null,null,null')
    }
    g.s.input('ai đó', { n: 1 }); g.s.setOnline('ai đó', false)
    for (const q of me(g)) expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true)
  })

  test('mọi kiểu chơi, mọi bản đồ, mọi cỡ làng đều kết thúc', () => {
    for (const mode of ['co', 'nhanh', 'dem', 'lay']) for (const map of ['0', '1', '2']) for (const [n, set] of [[6, 'goiy'], [8, 'loan']] as const) {
      const g = make({ mode, map, set }, 0, n, n * 17 + Number(map))
      g.run(900)
      expect(g.out.end, `${mode} ${map} ${n}`).toBeTruthy()
    }
  }, 120000)

  test('nhiều ván loạn làng với bộ vai lạ không sập', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const g = make({ set: 'loan', map: String(seed % 3) }, 0, 6 + (seed % 3), seed * 31)
      g.run(900)
      expect(g.out.end, `hạt ${seed}`).toBeTruthy()
    }
  }, 120000)

  test('một người và ba con bot, cả giải ba ván mang điểm sang', () => {
    const g = make({ rds: '3' }, 1, 5, 9)
    g.run(900)
    expect(g.out.end.next).toBeTruthy()
    expect(g.out.end.carry).toBeTruthy()
    expect(g.save['x:Người0']).toBeGreaterThan(0)
  }, 60000)

  test('cùng hạt giống thì cùng diễn biến', () => {
    const a = make({ set: 'loan' }, 0, 8, 42), b = make({ set: 'loan' }, 0, 8, 42)
    a.run(150); b.run(150)
    expect(JSON.stringify(a.s.snapshot())).toBe(JSON.stringify(b.s.snapshot()))
    expect(JSON.stringify(me(a).map((q) => [q.x, q.y, q.role, q.alive]))).toBe(JSON.stringify(me(b).map((q) => [q.x, q.y, q.role, q.alive])))
  })
})

test('tỉ lệ thắng theo bản đồ và số con', () => {
  const rows: string[] = []
  const stats: Record<string, number> = {}
  const N = Number(process.env.N ?? 0)
  if (!N) return
  for (const mode of (process.env.MODES ?? 'co').split(',')) for (const map of ['0', '1', '2']) for (const n of (process.env.NS ?? '6,7,8').split(',').map(Number)) {
    const win: Record<string, number> = { g: 0, d: 0, n: 0, x: 0 }; let time = 0, meets = 0, kills = 0, prog = 0
    for (let seed = 1; seed <= N; seed++) {
      const g = make({ mode, map, ...JSON.parse(process.env.OPTS ?? '{}') }, 0, n, seed * 131 + n)
      for (let i = 0; i < 60 * 900 && !g.out.end; i++) g.s.step(1 / 60)
      const e = g.s.state.end; win[e?.win ?? 'x']++; time += g.s.clock; meets += g.s.state.recap?.meets.length ?? 0; kills += g.s.state.recap?.kills.length ?? 0; prog += g.s.state.prog
      stats[e ? String(e.why && typeof e.why === 'object' ? e.why.m : e.why) : 'x'] = (stats[e ? String(typeof e.why === 'object' ? e.why.m : e.why) : 'x'] ?? 0) + 1
    }
    rows.push(`${mode} map${map} n${n}: goose ${win.g} duck ${win.d} lone ${win.n} none ${win.x} | ${(time / N).toFixed(0)}s meets ${(meets / N).toFixed(1)} dead ${(kills / N).toFixed(1)} prog ${(prog / N).toFixed(2)}`)
  }
  console.log(rows.join('\n') + '\n' + JSON.stringify(stats, null, 1))
}, 600000)
