import { expect, test } from 'vitest'
import { RANKS, SUITS } from '@arcade/cards'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { judge, total, versus, TABLES } from './rules'
import { XDSim } from './sim'

const C = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + SUITS.indexOf(x.slice(-1)))
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, seed = 1, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new XDSim({ players: mk(h, b), options: { time: '30', turns: '1', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out, x: s as any }
}
const until = (s: XDSim, f: () => boolean, max = 60) => { for (let t = 0; t < max && !f(); t += 1 / 30) s.step(1 / 30) }

test('tính nút và gọi tên bài', () => {
  expect(total(C('A♠ 9♥'))).toBe(20); expect(total(C('A♠ 5♥ 5♦'))).toBe(21); expect(total(C('A♠ 9♥ 5♦'))).toBe(15); expect(total(C('A♠ 10♥ 5♦ 4♣'))).toBe(20); expect(total(C('A♠ A♥ 9♣'))).toBe(21); expect(total(C('K♠ Q♥ 5♦'))).toBe(25)
  expect([judge(C('A♠ A♥')), judge(C('A♠ K♥')), judge(C('2♠ 3♥ 4♦ 5♣ 6♣')), judge(C('K♠ Q♥ 5♦')), judge(C('K♠ Q♥'))]).toEqual(['bang', 'dach', 'five', 'bust', 'plain'])
})
test('so bài với nhà cái', () => {
  expect(versus(C('A♠ A♥'), C('A♦ K♥'))).toBe(3); expect(versus(C('A♠ K♥'), C('A♦ A♣'))).toBe(-3); expect(versus(C('A♠ K♥'), C('A♦ Q♣'))).toBe(0)
  expect(versus(C('2♠ 3♥ 4♦ 5♣ 6♣'), C('K♠ Q♥'))).toBe(2); expect(versus(C('K♠ Q♥ 5♦'), C('K♦ Q♦ 6♦'))).toBe(0); expect(versus(C('K♠ Q♥ 5♦'), C('10♦ 6♦'))).toBe(-1); expect(versus(C('K♠ 9♥'), C('10♦ 8♦'))).toBe(1)
})
test('150 trận toàn máy: đủ vòng, điểm bảo toàn, ai cũng làm cái', () => {
  let time = 0, wins = 0, plays = 0
  for (let seed = 1; seed <= 150; seed++) {
    const n = 2 + (seed % 7), { s, out } = make(0, n, seed), boss = new Set<number>()
    let t = 0, was = ''
    for (; t < 3600 && !out.r; t += 1 / 20) {
      s.step(1 / 20); boss.add(s.state.dealer)
      if (s.state.phase === 'show' && was !== 'show') { s.state.seats.forEach((q, i) => { if (i !== s.state.dealer) { plays++; if (q.gain > 0) wins++ } }); if (s.state.seats.some((q) => !q.open || (q.n < 5 && q.total! < 15 && !s.state.seats.some((o) => o.kind === 'dach' || o.kind === 'bang')))) throw new Error('có người chưa đủ nút, seed ' + seed) }
      was = s.state.phase
    }
    time += t
    expect(out.r, 'seed ' + seed).not.toBeNull(); expect(boss.size).toBe(n); expect(s.state.seats.reduce((a, q) => a + q.pts, 0)).toBe(n * 100)
  }
  console.log('xì dách trung bình', (time / 150).toFixed(0), 'giây, nhà con thắng', ((wins / plays) * 100).toFixed(0) + '%')
})
/** p0 làm cái, bài xếp sẵn. */
const rig = (hands: string[], deck = '2♣ 3♣ 4♣') => {
  const { s, x } = make(hands.length, 0, 2); s.state.dealer = -1; s.state.round = 0; x.newRound()
  let n = 0; const go = (i: number, d: any) => s.input('p' + i, { ...d, n: ++n, r: d.r ?? x.hands[i].length })
  for (let i = 1; i < hands.length; i++) go(i, { a: 'bet', v: 20 })
  until(s, () => s.state.phase === 'deal'); x.hands = hands.map(C); x.deck = C(deck).reverse(); s.state.seats.forEach((q, i) => (q.n = x.hands[i].length)); s.step(2.5)
  return { s, x, go }
}
test('nhà con dưới 16 không được dằn, nhà cái dưới 15 không được xét', () => {
  const { s, go, x } = rig(['10♠ 4♠', '9♥ 5♥', '10♥ 9♦'])
  go(1, { a: 'stand' }); expect(s.state.seats[1].done).toBe(false)
  go(1, { a: 'hit' }); expect(total(x.hands[1])).toBe(16); go(1, { a: 'hit', r: 2 }); expect(x.hands[1], 'lệnh cũ gửi lại không rút thêm').toHaveLength(3)
  go(1, { a: 'stand' }); go(2, { a: 'stand' }); until(s, () => s.state.phase === 'dealer')
  go(0, { a: 'all' }); expect(s.state.phase).toBe('dealer')
  go(0, { a: 'hit' }); expect(total(x.hands[0])).toBe(17)
  go(0, { a: 'open', to: 'p1' }); expect(s.state.seats[1].gain).toBe(-20); expect(s.state.phase).toBe('dealer')
  go(0, { a: 'all' }); expect(s.state.seats.map((q) => q.pts)).toEqual([100, 80, 120])
})
test('nhà cái có xì dách thì lật ngay, nhà con có xì bàng ăn gấp ba', () => {
  expect(rig(['A♠ K♠', '9♥ 9♦', 'A♥ K♥']).s.state.seats.map((q) => q.pts)).toEqual([140, 60, 100])
  const { s } = rig(['9♠ 9♣', 'A♥ A♦', '10♥ 9♦']); expect(s.state.phase).toBe('draw'); expect(s.state.seats[1].gain).toBe(60)
})
test('hết giờ thì tự rút cho đủ nút; bài úp không lộ ra trạng thái chung', () => {
  const { s, x } = rig(['10♠ 9♠', '9♥ 3♥'], '5♣ 3♣ 4♣')
  expect(s.snapshot().seats.every((q) => q.hand === undefined && q.total === undefined)).toBe(true)
  until(s, () => s.state.phase === 'dealer', 40); expect(total(x.hands[1])).toBe(17)
})

test('leo mười bàn: bàn nào cũng tới kết quả, thắng đủ ván mới qua', () => {
  const rate: string[] = []
  for (let t = 1; t <= 10; t++) {
    let w = 0
    const n = TABLES[t - 1].foes
    for (let seed = 1; seed <= 24; seed++) {
      const { s, out } = make(0, n + 1, seed, { mode: 'ladder', table: String(t) })
      for (let i = 0; i < 3600 * 20 && !out.r; i++) s.step(1 / 20)
      expect(out.r, `bàn ${t} seed ${seed}`).not.toBeNull()
      const x = out.r!, need = TABLES[t - 1].need ?? 1
      expect(x.rows).toHaveLength(n + 1)
      if (need > 1) { expect(x.carry).toMatch(/w=[01],l=[01]/); if (x.carry!.includes('w=1')) w++ } else if (x.next?.table === String(t + 1) || (t === 10 && !x.next)) w++
    }
    rate.push(Math.round((w / 24) * 100) + '%')
  }
  console.log('ghế người thắng mỗi ván theo bàn:', rate.join(' '))
}, 60000)

test('lá mánh: nhìn trước đúng lá rút, bùa đỡ không mất điểm, gấp đôi, đổi lá cứu quắc', () => {
  const a = rig(['10♠ 9♠', '9♥ 5♥', '10♥ 6♦'], '4♣ 3♣ 2♣')
  a.go(1, { a: 'trick', v: 'peek' }); const next = (a.s.hud('p1') as any).peek
  expect(next).toBe(C('4♣')[0]); expect((a.s.hud('p2') as any).peek).toBe(-1); expect(JSON.stringify(a.s.snapshot().seats)).not.toContain('peek')
  a.go(2, { a: 'hit' }); a.go(1, { a: 'trick', v: 'double' }); expect(a.s.state.seats[1].bet).toBe(40)
  a.go(1, { a: 'hit' }); expect(a.x.hands[1][2]).toBe(next)
  a.go(1, { a: 'stand' }); a.go(2, { a: 'trick', v: 'shield' }); a.go(2, { a: 'trick', v: 'shield' }); expect(a.s.state.seats[2].tricks).toBe(3)
  a.go(2, { a: 'stand' }); until(a.s, () => a.s.state.phase === 'dealer'); a.go(0, { a: 'all' })
  expect(a.s.state.seats.map((q) => q.gain)).toEqual([40, -40, 0])
  const b = rig(['10♠ 9♠', '10♥ 6♥'], '9♣ 4♣'); b.go(1, { a: 'hit' }); expect(total(b.x.hands[1])).toBe(25)
  b.go(1, { a: 'trick', v: 'swap' }); expect(total(b.x.hands[1])).toBe(20); expect(b.s.state.seats[1].done).toBe(false)
})
