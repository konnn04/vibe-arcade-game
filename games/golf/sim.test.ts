import { rng, type GamePlayer, type HostCtx, type Options } from '@arcade/sdk'
import { describe, expect, test } from 'vitest'
import { Planner } from './bot'
import { COURSES } from './courses'
import { generate } from './daily'
import { BR, Hole, type HoleDef } from './geo'
import { makeBall, shoot, simulate } from './physics'
import { GolfSim } from './sim'

const players = (n: number, bot = true): GamePlayer[] => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'N' + i, color: '#fff', bot, online: true }))
function match(o: Options, n = 4, bot = true, seed = 7) {
  const out: { result: any; saves: Record<string, number> } = { result: null, saves: {} }
  const ctx: HostCtx = { players: players(n, bot), options: o, seed, setSave: (k, v) => { out.saves[k] = v }, vibrate() {}, sound() {}, end: (r) => { out.result = r } }
  return { sim: new GolfSim(ctx, 20261228), out }
}
const run = (m: ReturnType<typeof match>, sec = 1500, each?: () => void) => { for (let t = 0; t < sec && !m.out.result; t += 1 / 60) { m.sim.step(1 / 60); each?.() } return m.out.result }

/** Bot đánh một mình từ bệ tới khi vào lỗ, trả về số gậy. */
function solve(def: HoleDef, level: 'hard' | 'mid' = 'hard') {
  const h = new Hole(def)
  let b = makeBall(h, ...def.tee), t = 0, n = 0
  while (n < def.par + 3 && b.st !== 2) {
    const plan = new Planner(h, b, t, level)
    plan.work(1e9)
    shoot(b, plan.list[0].a, plan.list[0].p); n++
    t = simulate(h, b, t, 30) + 0.5
    if (b.st === 4) { b = makeBall(h, b.lx, b.ly); n++ }
    if (b.st !== 2) b.st = 0
  }
  return b.st === 2 ? n : 99
}

describe('mọi lỗ đều qua được trong chuẩn + 2', () => {
  for (const c of COURSES) test(c.id, () => {
    expect(c.holes.length).toBeGreaterThanOrEqual(9)
    for (const d of c.holes) expect(solve(d), d.name).toBeLessThanOrEqual(d.par + 2)
  }, 120000)
  test('sân ghép ngẫu nhiên', () => {
    for (let s = 1; s <= 8; s++) { const d = generate(s * 977); expect(solve(d), d.name + ' ' + s).toBeLessThanOrEqual(d.par + 2) }
  }, 120000)
})

test('bệ phát bóng, lỗ và đèn lồng đều nằm trên sân', () => {
  for (const c of COURSES) for (const d of c.holes) {
    const h = new Hole(d)
    // Đèn lồng được phép treo trên lối xuồng chạy
    const lane = (x: number, y: number) => d.o?.some((o) => (o.k === 'boat' && Math.abs(x - (o.x1 + o.x2) / 2) <= (Math.abs(o.x2 - o.x1) + o.w) / 2 && Math.abs(y - (o.y1 + o.y2) / 2) <= (Math.abs(o.y2 - o.y1) + o.d) / 2) || ((o.k === 'link' || o.k === 'cannon') && Math.abs(x - o.x) < 1 && y >= Math.min(o.y, o.ty) - 1 && y <= Math.max(o.y, o.ty) + 1))
    for (const [x, y] of [d.tee, d.cup, ...(d.stars ?? [])]) if (!lane(x, y)) expect(h.sdf(x, y), `${d.name} ${x},${y}`).toBeLessThan(-BR)
    expect(h.way(...d.tee), d.name).toBeLessThan(150)
  }
})

test('đánh hết lực mọi hướng: bóng không xuyên thành, không lăn mãi', () => {
  const r = rng(3)
  for (const c of COURSES) for (const d of c.holes) {
    const h = new Hole(d)
    for (let k = 0; k < 12; k++) {
      const b = makeBall(h, ...d.tee)
      shoot(b, r() * 7, 1)
      const end = simulate(h, b, r() * 10, 40)
      expect(end, d.name).toBeLessThan(50)
      // Còn trên sân thì phải ở trong viền (hoặc đang trên xuồng), ra ngoài thì phải bị tính là rơi
      if (b.st === 0 && !d.o?.some((o) => o.k === 'boat')) expect(h.sdf(b.x, b.y), `${d.name} ${b.x.toFixed(2)},${b.y.toFixed(2)}`).toBeLessThan(0.05)
      expect(Number.isFinite(b.x + b.y + b.z), d.name).toBe(true)
    }
  }
}, 60000)

test('các thể loại: toàn máy chơi hết trận', () => {
  for (const [mode, extra] of [['stroke', {}], ['skins', { flow: 'turn' }], ['race', {}], ['party', { course: 'fair' }], ['team', { course: 'hills' }], ['stroke', { course: 'day' }]] as [string, Options][]) {
    const m = match({ mode, holes: '3', course: 'river', level: 'easy', ...extra }, mode === 'team' ? 4 : 3)
    const res = run(m)
    expect(res, mode + JSON.stringify(extra)).toBeTruthy()
    expect(res.rows).toHaveLength(mode === 'team' ? 4 : 3)
  }
}, 120000)

test('tám bóng cùng lúc, tất định', () => {
  const go = () => { const m = match({ mode: 'party', holes: '3', course: 'town', level: 'easy' }, 8); run(m, 40); return JSON.stringify(m.sim.state.balls) }
  expect(go()).toBe(go())
}, 60000)

test('lệnh rác, mất mạng rồi vào lại, không đánh lại cú cũ', () => {
  const m = match({ mode: 'party', holes: '3', course: 'river' }, 2, false)
  const s = m.sim
  for (const junk of [null, 5, 'x', {}, { n: 'a' }, { a: NaN, sp: Infinity, n: 1e9 }, { deco: [1, 2, 3], u: -4 }]) s.input('p0', junk)
  s.input('nobody', { n: 1 })
  for (let i = 0; i < 260; i++) s.step(1 / 60)
  s.input('p0', { n: 0 }); s.input('p0', { a: 0, sp: 0.5, n: 1 })
  expect(s.state.balls[0].s).toBe(1)
  s.input('p0', { a: 0, sp: 0.5, n: 1 })
  expect(s.state.balls[0].s).toBe(1)
  s.setOnline('p0', false); s.setOnline('p1', false)
  for (let i = 0; i < 1200; i++) s.step(1 / 60)
  const shots = s.state.balls[0].s
  s.setOnline('p0', true)
  s.input('p0', { a: 0, sp: 0.9, n: 1 })
  expect(s.state.balls[0].s).toBe(shots)
  expect(JSON.stringify(s.snapshot()).length).toBeLessThan(12000)
  expect(s.hud('p0')).toBeTruthy()
  expect(s.hud('zz')).toBeNull()
})

test('mỗi đồ trong chế độ tiệc đều dùng được', () => {
  const m = match({ mode: 'party', holes: '3', course: 'fair' }, 3, false)
  const s = m.sim
  for (let i = 0; i < 240; i++) s.step(1 / 60)
  const ids = ['magnet', 'rocket', 'ghost', 'sticky', 'jump', 'wide', 'big', 'boom', 'freeze', 'gust', 'swap', 'slip', 'dizzy', 'shield']
  ids.forEach((id, k) => {
    s.state.balls[0].it = id
    s.input('p0', { u: 0 }); s.input('p0', { u: k + 1 }); s.input('p0', { u: 0 })
    for (let i = 0; i < 20; i++) s.step(1 / 60)
  })
  s.input('p0', { a: 0, sp: 1, n: 1 })
  for (let i = 0; i < 600; i++) s.step(1 / 60)
  expect(s.state.balls.every((b) => Number.isFinite(b.x + b.y + b.z))).toBe(true)
})
