import { describe, expect, it } from 'vitest'
import { rng, type GamePlayer, type GameResult } from '@arcade/sdk'
import { def, has, ITEMS, shape } from './items'
import { floorH } from './level'
import { STAGES } from './maps'
import { MoverSim, needFor, speedOf } from './sim'

const make = (n: number, o: Record<string, string> = {}, seed = 3, bot = true) => {
  const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}
  const players: GamePlayer[] = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot, online: true }))
  return { out, save, s: new MoverSim({ options: { mode: 'coop', map: '1', ...o }, players, seed, setSave: (k: string, v: number) => { save[k] = v }, end: (r: GameResult) => { out.r = r }, vibrate() {}, sound() {} }) }
}
const play = (s: MoverSim, secs: number) => { for (let i = 0; i < secs * 60 && s.phase !== 'over'; i++) s.step(1 / 60) }
/** Mọi món còn hữu hạn, nằm trong bản đồ, tâm không lọt vào tường. */
const sane = (s: MoverSim) => {
  for (const it of s.items) {
    for (const v of [it.x, it.y, it.z, it.a, it.vx, it.vz, it.w]) expect(Number.isFinite(v)).toBe(true)
    expect(it.x > -0.5 && it.x < s.L.W + 0.5 && it.z > -0.5 && it.z < s.L.H + 0.5).toBe(true)
    if (it.gone <= 0 && s.phase !== 'drive' && s.phase !== 'over') expect(`${def(it.k).id} ${s.L.g[Math.floor(it.z)]?.[Math.floor(it.x)]}`).not.toMatch(/ #$/)
  }
  for (const p of s.P) for (const v of [p.x, p.y, p.z]) expect(Number.isFinite(v)).toBe(true)
}

describe('máy chơi dọn xong trong mức huy chương đồng', () => {
  // Chạy đủ 24 màn (khoảng ba phút): đặt MOVERS_FULL=1
  const list = process.env.MOVERS_FULL ? STAGES.map((_, i) => i + 1) : [1, 3, 14, 24]
  for (const map of list) for (const n of [1, 4, 8]) it(`màn ${map}, ${n} người`, () => {
    const { s } = make(n, { map: String(map) })
    play(s, 500)
    const [got, all] = s.counts()
    expect(`${got}/${all}`).toBe(`${all}/${all}`)
    expect(Math.round(s.time + s.pen)).toBeLessThanOrEqual(s.medals[2])
    expect(s.stars).toBeGreaterThan(0)
    sane(s)
  }, 60000)
})

describe('luật', () => {
  it('danh mục đủ món, đặt kiểu nào cũng có khối', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(40)
    for (let k = 0; k < ITEMS.length; k++) for (const o of [0, 1, 2]) expect(shape(k, o).h).toBeGreaterThan(0)
  })
  it('ít người vẫn làm được, thiếu người thì chậm', () => {
    expect(needFor(5, 1, false)).toBeLessThanOrEqual(2); expect(needFor(4, 8, false)).toBe(4); expect(needFor(4, 8, true)).toBe(3)
    expect(speedOf(0.5)).toBeLessThan(speedOf(1)); expect(speedOf(0.2)).toBeGreaterThan(0)
  })
  it('dữ liệu rác và rớt mạng không làm hỏng trận', () => {
    const { s } = make(2, {}, 3, false)
    for (const d of [null, 0, 'x', [], { mx: NaN, my: Infinity, g: -5, ak: 1e9, j: 'a', fk: {}, gr: 2.5, a: 'yes' }]) s.input('p0', d)
    s.input('ai-do', { mx: 1 })
    play(s, 6)
    const p = s.P[0], it = s.items.find((q) => !has(def(q.k), 'a'))!
    p.x = it.x; p.z = it.z; const n = s.nearest(p)!; s.grab(p, n.it, n.g)
    s.setOnline('p0', false); play(s, 8); s.setOnline('p0', true); play(s, 1)
    sane(s)
    expect(s.hud('p0')).toBeTruthy(); expect(s.hud('khong-co')).toBeNull()
  })
  it('đóng gói gọn', () => { const { s } = make(8, { map: '10' }); play(s, 8); expect(JSON.stringify(s.snapshot()).length).toBeLessThan(9000) })
  it('xong màn thì lưu sao, mở màn kế', () => {
    const { s, out, save } = make(4)
    play(s, 500); for (let i = 0; i < 300; i++) s.step(1 / 60)
    expect(save.m1).toBe(s.stars); expect(out.r?.next?.map).toBe('2'); expect(out.r?.rows.length).toBe(4)
  })
})

describe('quậy phá ngẫu nhiên không làm đồ xuyên tường hay bay mất', () => {
  for (const map of [2, 7, 13]) it(`màn ${map}`, () => {
    const { s } = make(8, { map: String(map) }, 5, false), r = rng(map), count = { g: 0, ak: 0, j: 0, fk: 0 }
    for (let t = 0; t < 40 * 60; t++) {
      if (t % 20 === 0) s.P.forEach((p) => {
        // Kéo đám đông về phía món đồ gần nhất cho có va chạm thật
        const near = s.items.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a))
        const a = p.hold >= 0 || r() < 0.3 ? r() * 6.3 : Math.atan2(near.z - p.z, near.x - p.x)
        for (const k of ['g', 'ak', 'j', 'fk'] as const) if (r() < (k === 'g' ? 0.3 : 0.08)) count[k]++
        s.input(p.id, { mx: Math.cos(a), my: Math.sin(a), a: r() < 0.3, f: r() < 0.1, ...count })
      })
      s.step(1 / 60)
      if (t % 30 === 0) sane(s)
    }
    for (const it of s.items) expect(it.y).toBeGreaterThan(floorH(s.L, it.x, it.z) - 1.6)
  }, 60000)
})

describe('chế độ khác', () => {
  for (const o of [{ mode: 'duel', venue: '0' }, { mode: 'movein', map: '2' }, { mode: 'daily', day: '20261228' }, { mode: 'endless' }, { mode: 'mini', arena: '1' }] as Record<string, string>[]) it(o.mode, () => {
    const { s } = make(4, o)
    play(s, 20); sane(s)
    expect(s.items.length).toBeGreaterThan(3)
  }, 60000)
})
