import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { canPlay, colorOf, FOUR, fullDeck, REV, SKIP, TWO, WILD, TABLES } from './rules'
import { UnoSim } from './sim'

const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, seed = 1, o: Record<string, string> = {}, carry?: string) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new UnoSim({ players: mk(h, b), options: { time: '20', ...o }, seed, carry, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out, x: s as any }
}
const until = (s: UnoSim, f: () => boolean, max = 60) => { for (let t = 0; t < max && !f(); t += 1 / 30) s.step(1 / 30) }
/** Người chơi 0 cầm đúng những lá này và đang tới lượt. */
const rig = (hands: number[][], top: number, o = {}) => { const g = make(hands.length, 0, 3, o); g.x.hands = hands.map((h) => [...h]); g.s.state.top = top; g.s.state.color = colorOf(top); until(g.s, () => g.s.state.phase === 'turn'); g.s.state.turn = 0; g.x.count(); const hud = (i: number) => g.s.hud('p' + i) as any; let n = 0; return { ...g, hud, go: (i: number, d: any) => g.s.input('p' + i, { ...d, n: ++n, r: hud(i).r }) } }

test('bộ bài đủ 108 lá, 200 ván toàn máy đều kết thúc và không mất lá nào', () => {
  expect(fullDeck()).toHaveLength(108)
  let total = 0
  for (let seed = 1; seed <= 200; seed++) {
    const { s, out, x } = make(0, 2 + (seed % 7), seed, { stack: seed % 2 ? 'on' : 'off' })
    let t = 0
    for (; t < 3600 && !out.r; t += 1 / 20) { s.step(1 / 20); if (x.hands.flat().length + x.deck.length + x.trash.length + 1 !== 108) throw new Error('lệch bài, seed ' + seed) }
    total += t
    expect(out.r, 'seed ' + seed).not.toBeNull()
    expect(out.r!.rows).toHaveLength(s.state.seats.length)
  }
  console.log('uno trung bình', (total / 200).toFixed(0), 'giây')
})
test('luật đánh: cùng màu, cùng số, lá đổi màu, chồng phạt', () => {
  expect(canPlay(5, 3, 0, 0)).toBe(true); expect(canPlay(13 + 3, 3, 0, 0)).toBe(true); expect(canPlay(13 + 4, 3, 0, 0)).toBe(false)
  expect(canPlay(WILD, 3, 0, 0)).toBe(true); expect(canPlay(13 + TWO, TWO, 0, 2)).toBe(true); expect(canPlay(FOUR, TWO, 0, 2)).toBe(true)
  expect(canPlay(TWO, FOUR, 0, 4)).toBe(false); expect(canPlay(5, TWO, 0, 2)).toBe(false)
  // Sau lá đổi màu chỉ còn xét màu đã chọn
  expect(canPlay(13 + 1, WILD, 1, 0)).toBe(true); expect(canPlay(1, WILD, 1, 0)).toBe(false)
})
test('chồng +2 rồi người không đỡ được phải rút hết và mất lượt', () => {
  const { s, x, go, hud } = rig([[TWO, 1, 2], [13 + TWO, 14, 15], [27, 28, 29]], 5)
  s.state.dir = 1
  go(0, { a: 'play', c: TWO }); until(s, () => s.state.phase === 'turn' && s.state.turn === 1)
  expect(hud(1).ok).toEqual([13 + TWO]); go(1, { a: 'play', c: 13 + TWO })
  until(s, () => s.state.phase === 'turn' && s.state.turn === 0)
  expect(x.hands[2]).toHaveLength(7); expect(s.state.pend).toBe(0)
})
test('tắt chồng phạt thì người kế rút ngay dù có lá +2', () => {
  const { s, x, go } = rig([[TWO, 1, 2], [13 + TWO, 14, 15], [27, 28, 29]], 5, { stack: 'off' })
  s.state.dir = 1
  go(0, { a: 'play', c: TWO }); until(s, () => s.state.phase === 'turn' && s.state.turn === 2)
  expect(x.hands[1]).toHaveLength(5)
})
test('cấm lượt, đổi chiều; bàn hai người đổi chiều là đi tiếp', () => {
  let g = rig([[SKIP, 1, 2], [14, 15], [27, 28]], 5); g.s.state.dir = 1; g.go(0, { a: 'play', c: SKIP }); until(g.s, () => g.s.state.phase === 'turn'); expect(g.s.state.turn).toBe(2)
  g = rig([[REV, 1, 2], [14, 15], [27, 28]], 5); g.s.state.dir = 1; g.go(0, { a: 'play', c: REV }); until(g.s, () => g.s.state.phase === 'turn'); expect(g.s.state.turn).toBe(2)
  g = rig([[REV, 1, 2], [14, 15]], 5); g.go(0, { a: 'play', c: REV }); until(g.s, () => g.s.state.phase === 'turn'); expect(g.s.state.turn).toBe(0)
})
test('quên hô thì bị bắt phạt 2 lá, hô trước hoặc hô kịp thì không', () => {
  let g = rig([[1, 2], [14, 15, 16]], 5); g.go(0, { a: 'play', c: 1 }); expect(g.s.state.risk).toBe(0)
  g.go(1, { a: 'catch' }); expect(g.s.state.risk, 'chưa hết thời gian hô').toBe(0)
  until(g.s, () => g.hud(1).risk === 'p0'); g.go(1, { a: 'catch' }); expect(g.x.hands[0]).toHaveLength(3)
  g = rig([[1, 2], [14, 15, 16]], 5); g.go(0, { a: 'uno' }); g.go(0, { a: 'play', c: 1 }); expect(g.s.state.risk).toBe(-1)
  g = rig([[1, 2], [14, 15, 16]], 5); g.go(0, { a: 'play', c: 1 }); g.go(0, { a: 'uno' }); expect(g.s.state.risk).toBe(-1); expect(g.x.hands[0]).toHaveLength(1)
})
test('lá đổi màu phải chọn màu; không đánh hộ lượt, không đánh lá không có', () => {
  const { s, x, go } = rig([[WILD, 1, 2], [14, 15, 16]], 5)
  go(0, { a: 'play', c: WILD }); expect(x.hands[0]).toHaveLength(3)
  go(1, { a: 'play', c: 14 }); go(0, { a: 'play', c: 3 }); expect(s.state.phase).toBe('turn')
  go(0, { a: 'play', c: WILD, col: 2 }); expect(s.state.color).toBe(2)
})
test('không lộ bài úp trong trạng thái chung', () => {
  const { s } = make(2, 0)
  expect(s.snapshot().seats.every((q) => q.hand === undefined)).toBe(true)
  expect(JSON.stringify(s.snapshot())).not.toMatch(/hands|"deck":\[/)
})
test('ba ván: cộng dồn điểm và mang sang ván sau', () => {
  const { s, out } = make(0, 3, 4, { set: '3', leg: '1' }, 'p0=100,p1=0,p2=0')
  until(s, () => !!out.r, 3600)
  expect(out.r!.next).toEqual({ leg: '2' }); expect(out.r!.carry).toMatch(/p0=\d{3}/)
})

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

test('số 7 đổi bài, số 0 chuyền bài, rút tới khi có', () => {
  const g = rig([[7, 20, 21], [30, 31], [40]], 5, { house: 'all' })
  const r = () => (g.s.hud('p0') as any).r
  g.s.input('p0', { n: 1, a: 'play', c: 7, to: 'p1', r: r() })
  expect(g.x.hands[0]).toEqual([30, 31]); expect(g.x.hands[1]).toEqual([20, 21]); expect(g.s.state.seats.map((q) => q.n)).toEqual([2, 2, 1])
  const z = rig([[0, 20, 21], [30], [40, 41, 42, 43]], 5, { house: 'seven' })
  z.s.input('p0', { n: 1, a: 'play', c: 0, r: (z.s.hud('p0') as any).r })
  expect(z.x.hands.map((h: number[]) => h.length)).toEqual([4, 2, 1]); expect(z.s.state.risk).toBe(-1)
  const h = rig([[20, 21], [30, 31]], 5, { house: 'hunt' }); h.x.deck = [2, 22, 23, 24]
  h.s.input('p0', { n: 1, a: 'draw', r: (h.s.hud('p0') as any).r })
  expect(h.x.hands[0]).toContain(2); expect(h.x.hands[0]).toHaveLength(6); expect(h.s.state.phase).toBe('drawn')
})
test('đủ mọi luật thêm: không mất lá nào', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const { s, out, x } = make(0, 2 + (seed % 6), seed, { house: 'all', cards: seed % 2 ? '10' : '5', level: ['easy', 'mid', 'hard'][seed % 3] })
    for (let t = 0; t < 3600 && !out.r; t += 1 / 20) s.step(1 / 20)
    expect(out.r, 'seed ' + seed).not.toBeNull()
    expect(x.hands.flat().length + x.deck.length + x.trash.length + 1).toBe(108)
  }
})
