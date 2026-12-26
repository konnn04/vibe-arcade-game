import { expect, test } from 'vitest'
import { RANKS, SUITS } from '@arcade/cards'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { beats, instant, kindOf, moves, plan, TABLES } from './rules'
import { TLSim } from './sim'

/** 'J♥ Q♠' thành mã lá. */
const C = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + SUITS.indexOf(x.slice(-1)))
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, seed = 1, o: Record<string, string> = {}, carry?: string) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new TLSim({ players: mk(h, b), options: { time: '30', ...o }, seed, carry, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out, x: s as any }
}
const until = (s: TLSim, f: () => boolean, max = 60) => { for (let t = 0; t < max && !f(); t += 1 / 30) s.step(1 / 30) }
const rig = (...h: string[]) => {
  const g = make(h.length, 0, 3, { white: 'off' })
  until(g.s, () => g.s.state.phase === 'turn')
  g.x.hands = h.map(C); g.s.state.seats.forEach((q, i) => (q.n = g.x.hands[i].length)); g.s.state.turn = 0; g.s.state.must = -1
  let n = 0
  return { ...g, go: (i: number, a: string, c?: string) => { g.s.input('p' + i, { n: ++n, a, c: c && C(c), r: (g.s.hud('p' + i) as any).r }) }, wait: () => { g.s.step(0.8); until(g.s, () => g.s.state.phase === 'turn' || g.s.state.phase === 'over') } }
}
const over = (a: string, b: string) => beats(kindOf(C(a))!, kindOf(C(b))!)

test('nhận diện bộ bài', () => {
  const t = (x: string) => kindOf(C(x))?.t
  expect([t('3♠'), t('3♠ 3♥'), t('3♠ 3♥ 3♦'), t('3♠ 3♥ 3♦ 3♣'), t('10♠ J♥ Q♦'), t('4♠ 4♥ 5♦ 5♣ 6♠ 6♥')]).toEqual(['single', 'pair', 'triple', 'quad', 'run', 'pairs'])
  for (const x of ['3♠ 4♥', 'K♠ A♥ 2♦', '3♠ 3♥ 4♦ 4♣', '3♠ 4♠ 6♠', 'K♠ K♥ A♦ A♣ 2♠ 2♥', '3♠ 3♠']) expect(t(x), x).toBeUndefined()
})
test('chặn bài và chặt heo', () => {
  expect(over('3♥', '3♦')).toBe(true); expect(over('4♠ 4♥', '4♣ 4♦')).toBe(true); expect(over('4♠ 5♠ 6♥', '4♥ 5♥ 6♦')).toBe(true); expect(over('4♠ 5♠ 6♥ 7♠', '3♥ 4♥ 5♦')).toBe(false)
  const p3 = '3♠ 3♥ 4♦ 4♣ 5♠ 5♥', p4 = p3 + ' 6♠ 6♥', q = '7♠ 7♥ 7♦ 7♣'
  expect(over(p3, '2♥')).toBe(true); expect(over(p3, '2♥ 2♦')).toBe(false); expect(over(q, '2♥ 2♦')).toBe(true); expect(over(q, p3)).toBe(true); expect(over(p4, q)).toBe(true); expect(over(p4, '2♥ 2♦')).toBe(true)
  expect(over(q, 'A♥')).toBe(false); expect(over(p3, 'A♥ A♠')).toBe(false); expect(over('8♠ 8♥ 8♦ 8♣', q)).toBe(true); expect(over(p3, q)).toBe(false)
})
test('mọi nước gợi ý đều hợp lệ; chia bộ không mất lá', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const h = make(0, 4, seed).x.hands[0] as number[]
    for (const m of moves(h, null)) if (!kindOf(m) || !m.every((c) => h.includes(c))) throw new Error('sai nước')
    expect(plan(h).flat().sort((a, b) => a - b)).toEqual([...h].sort((a, b) => a - b))
  }
})
test('tới trắng', () => {
  expect(instant(C('3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ J♠ Q♠ K♠ A♠ A♥'))).toBe('Sảnh rồng')
  expect(instant(C('2♠ 2♣ 2♦ 2♥ 7♠ 8♠ 9♠ 10♠ J♠ Q♠ K♠ A♠ A♥'))).toBe('Tứ quý heo')
  expect(instant(C('3♠ 3♣ 5♦ 5♥ 7♠ 7♥ 9♠ 9♥ J♠ J♥ K♠ K♥ A♥'))).toBe('Sáu đôi')
  expect(instant(C('3♠ 3♣ 4♦ 4♥ 5♠ 5♥ 6♠ 6♥ 7♠ 7♥ K♠ Q♥ A♥'))).toBe('Năm đôi thông')
  expect(instant(C('3♠ 3♣ 4♦ 4♥ 5♠ 5♥ 6♠ 6♥ 9♠ 8♥ K♠ Q♥ A♥'))).toBeNull()
})
test('300 ván toàn máy đều kết thúc, tổng điểm bằng 0', () => {
  let total = 0
  for (let seed = 1; seed <= 300; seed++) {
    const { s, out } = make(0, 2 + (seed % 3), seed)
    let t = 0
    for (; t < 1800 && !out.r; t += 1 / 20) s.step(1 / 20)
    total += t
    expect(out.r, 'seed ' + seed).not.toBeNull()
    expect(new Set(out.r!.rows.map((r) => r.id)).size).toBe(s.state.seats.length)
    expect(s.state.seats.reduce((a, q) => a + q.pts, 0)).toBe(0)
  }
  console.log('tiến lên trung bình', (total / 300).toFixed(0), 'giây')
})
test('lượt đầu phải có lá thấp nhất', () => {
  const { s, x } = make(4, 0, 5, { white: 'off' })
  until(s, () => s.state.phase === 'turn')
  const i = s.state.turn, h = x.hands[i] as number[], r = (s.hud('p' + i) as any).r
  expect(h).toContain(s.state.must)
  s.input('p' + i, { n: 1, a: 'play', c: [h.find((c) => c !== s.state.must)], r }); expect(s.state.phase).toBe('turn')
  s.input('p' + i, { n: 2, a: 'pass', r }); expect(s.state.phase).toBe('turn')
  s.input('p' + i, { n: 3, a: 'play', c: [s.state.must], r }); expect(s.state.phase).toBe('move')
})
test('bỏ lượt là hết vòng; mọi người bỏ thì người cuối được đi mới', () => {
  const g = rig('3♠ 9♠ K♠', '4♠ A♠ A♥', '5♠ 5♥ 7♠')
  g.go(0, 'play', '9♠'); g.wait(); g.go(1, 'play', 'A♠'); g.wait(); g.go(2, 'pass'); g.wait(); g.go(0, 'pass'); g.wait()
  expect(g.s.state.turn).toBe(1); expect(g.s.state.on).toBeNull(); expect(g.s.state.seats.some((q) => q.passed)).toBe(false)
})
test('chặt heo trả điểm khi hết vòng; bốn đôi thông chặt ngoài lượt', () => {
  const g = rig('2♥ 3♠ 8♦', '4♠ 4♥ 9♠', '5♠ 5♥ 6♠ 6♥ 7♠ 7♥ 8♠ 8♥ K♥')
  g.go(0, 'play', '2♥'); g.wait(); expect(g.s.state.turn).toBe(1)
  expect((g.s.hud('p2') as any).jump).toBe(true); g.go(2, 'play', '5♠ 5♥ 6♠ 6♥ 7♠ 7♥ 8♠ 8♥'); g.wait(); expect(g.s.state.on!.s).toBe(2)
  g.go(0, 'pass'); g.wait(); g.go(1, 'pass'); g.wait()
  expect(g.s.state.turn).toBe(2); expect(g.s.state.seats.map((q) => q.pts)).toEqual([-2, 0, 2])
})
test('cóng khi chưa đánh lá nào mà đã có người về nhất', () => {
  const { s } = rig('3♠', '4♠ 5♠ 6♠ 7♥ 8♥ 9♥ 10♥ J♥ Q♠ K♠ A♠ A♥ 7♦', '8♠ 9♠')
  s.input('p0', { n: 99, a: 'play', c: C('3♠'), r: (s.hud('p0') as any).r })
  expect(s.state.seats[1].cong).toBe(true); s.step(0.8)
  expect(s.state.phase).toBe('over'); expect(s.state.seats.map((q) => q.rank)).toEqual([1, 3, 2]); expect(s.state.seats.map((q) => q.pts)).toEqual([5, -5, 0])
})
test('năm ván: người thắng ván trước đi trước', () => {
  const { s } = make(4, 0, 5, { set: '5', leg: '2' }, 'p0=3,p1=-1,p2=1,p3=-3,@p2=1')
  expect(s.state.turn).toBe(2); expect(s.state.must).toBe(-1)
})
test('không lộ bài úp trong trạng thái chung', () => { const { s } = make(2, 0); expect(JSON.stringify(s.snapshot())).not.toContain('hand') })

test('leo mười bàn: bàn nào cũng tới kết quả, thắng đủ ván mới qua', () => {
  const rate: string[] = []
  for (let t = 1; t <= 10; t++) {
    let w = 0
    const n = TABLES[t - 1].foes
    for (let seed = 1; seed <= 24; seed++) {
      const { s, out } = make(0, n + 1, seed, { mode: 'ladder', table: String(t) })
      for (let i = 0; i < 1800 * 20 && !out.r; i++) s.step(1 / 20)
      expect(out.r, `bàn ${t} seed ${seed}`).not.toBeNull()
      const x = out.r!, need = TABLES[t - 1].need ?? 1
      expect(x.rows).toHaveLength(n + 1)
      if (need > 1) { expect(x.carry).toMatch(/w=[01],l=[01]/); if (x.carry!.includes('w=1')) w++ } else if (x.next?.table === String(t + 1) || (t === 10 && !x.next)) w++
    }
    rate.push(Math.round((w / 24) * 100) + '%')
  }
  console.log('ghế người thắng mỗi ván theo bàn:', rate.join(' '))
}, 60000)

test('miền Bắc: đôi cùng màu, sảnh cùng chất, chặn theo chất, tứ quý chặt heo', () => {
  const k = (x: string) => kindOf(C(x), true), b = (x: string, y: string) => beats(k(x)!, k(y)!, true)
  expect(k('3♠ 3♥')).toBeNull(); expect(k('3♠ 3♣')?.t).toBe('pair'); expect(k('4♠ 5♠ 6♠')?.t).toBe('run'); expect(k('4♠ 5♥ 6♠')).toBeNull(); expect(k('3♠ 3♣ 4♠ 4♣ 5♠ 5♣')).toBeNull()
  expect(b('9♠', '5♠')).toBe(true); expect(b('9♥', '5♠')).toBe(false); expect(b('2♠', 'A♥')).toBe(true); expect(b('2♥', '2♠')).toBe(true); expect(b('9♥ 9♦', '5♠ 5♣')).toBe(false); expect(b('9♠ 9♣', '5♠ 5♣')).toBe(true)
  expect(b('7♠ 7♥ 7♦ 7♣', '2♥')).toBe(true); expect(b('7♠ 7♥ 7♦ 7♣', 'A♥')).toBe(false); expect(b('5♥ 6♥ 7♥', '4♠ 5♠ 6♠')).toBe(false); expect(b('5♥ 6♥ 7♥', '4♥ 5♥ 6♥')).toBe(true)
})
test('miền Bắc: 200 ván toàn máy kết thúc, chia bộ không mất lá', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { s, out, x } = make(0, 2 + (seed % 3), seed, { law: 'bac', level: ['easy', 'mid', 'hard'][seed % 3] }), h = x.hands[0] as number[]
    expect(plan(h, true).flat().sort((a, b) => a - b)).toEqual([...h].sort((a, b) => a - b))
    for (let t = 0; t < 1800 && !out.r; t += 1 / 20) s.step(1 / 20)
    expect(out.r, 'seed ' + seed).not.toBeNull(); expect(s.state.seats.reduce((a, q) => a + q.pts, 0)).toBe(0)
  }
})
