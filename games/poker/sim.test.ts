import { expect, test } from 'vitest'
import type { GamePlayer, GameResult, Options } from '@arcade/sdk'
import { bestCards, catOf, deckFor, handScore, pots, score, split, TABLES } from './rules'
import { PKSim } from './sim'

/** 'As Td 7c' → mã lá. */
const C = (t: string) => t.split(' ').map((s) => ['3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A', '2'].indexOf(s[0]) * 4 + 'scdh'.indexOf(s[1]))
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, seed = 1, o: Options = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new PKSim({ players: mk(h, b), options: { time: '30', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out, x: s as any }
}
const until = (s: PKSim, f: () => boolean, max = 60) => { for (let t = 0; t < max && !f(); t += 1 / 20) s.step(1 / 20); expect(f()).toBe(true) }
/** Bàn toàn người: gửi hành động cho người đang tới lượt. */
const table = (n: number, stacks: number[], o: Options = {}) => {
  const g = make(n, 0, 5, o), st = g.s.state
  // Chia lại ván đầu với đúng chồng chip, nút ở ghế 0
  st.hand = 0; st.btn = -1; st.seats.forEach((q, i) => (q.stack = stacks[i])); g.x.r = () => 0.99
  g.x.newHand()
  let k = 0
  const go = (a: string, v?: number) => { until(g.s, () => st.phase === 'bet'); const i = st.turn; g.s.input('p' + i, { a, v, r: st.seq, n: ++k }); return i }
  return { ...g, st, go, hud: (i: number) => g.s.hud('p' + i) as any }
}
const chips = (s: PKSim) => s.state.pot + s.state.seats.reduce((a, q) => a + q.bet + q.stack, 0)

test('chấm bài: đủ hạng, kicker, sảnh A thấp, short deck, omaha', () => {
  const list = ['As Kd 9h 7c 4s', 'As Ad 9h 7c 4s', 'As Ad 9h 9c 4s', '2s 2d 2h 7c 4s', 'Ah 2d 3s 4c 5h', 'As Ks 9s 7s 4s', '2s 2d 2h 3c 3s', '2s 2d 2h 2c 3s', 'Ah 2h 3h 4h 5h', 'Ah Kh Qh Jh Th']
  const sc = list.map((t) => score(C(t)))
  expect(sc.map((x) => catOf(x))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 8])
  expect([...sc].sort((a, b) => a - b)).toEqual(sc)
  expect(score(C('As Ad Kh 7c 4s'))).toBeGreaterThan(score(C('As Ad Qh 7c 4s')))
  expect(score(C('6h 2d 3s 4c 5h'))).toBeGreaterThan(score(C('Ah 2d 3s 4c 5h')))
  // Bảy lá: hai bộ ba thành cù lũ, ba đôi lấy hai đôi to nhất
  expect(catOf(score(C('9s 9d 9h 4c 4s 4d 2h')))).toBe(6)
  expect(score(C('As Ad Kh Kc 4s 4d 3h'))).toBe(score(C('As Ad Kh Kc 4h')))
  // Short deck: thùng ăn cù lũ, A6789 là sảnh, sảnh vẫn ăn sám
  expect(score(C('Ah Kh 9h 7h 6h'), true)).toBeGreaterThan(score(C('As Ad Ah Kc Ks'), true))
  expect(catOf(score(C('Ah 6d 7s 8c 9h'), true), true)).toBe(4)
  expect(catOf(score(C('Ah 6d 7s 8c 9h')))).toBe(0)
  expect(score(C('Ah 6d 7s 8c 9h'), true)).toBeGreaterThan(score(C('As Ad Ah Kc Qs'), true))
  expect(deckFor('short')).toHaveLength(36)
  // Omaha: đúng hai lá tẩy, ba lá chung
  const board = C('Ah Kh Qh Jh 2c')
  expect(catOf(handScore(C('Th 3s 4d 5c'), board, 'omaha'))).not.toBe(8)
  expect(catOf(handScore(C('Th 9h 4d 5c'), board, 'omaha'))).toBe(8)
  expect(bestCards(C('Th 9h 4d 5c'), board, 'omaha').cards.filter((c) => board.includes(c))).toHaveLength(3)
})
test('pot phụ nhiều tầng, chia pot và chip lẻ', () => {
  expect(pots([100, 300, 500, 500], [false, false, false, false])).toEqual([{ amt: 400, who: [0, 1, 2, 3] }, { amt: 600, who: [1, 2, 3] }, { amt: 400, who: [2, 3] }])
  expect(pots([50, 200, 200], [true, false, false])).toEqual([{ amt: 450, who: [1, 2] }])
  expect(split(101, [0, 2, 3], 2, 4)).toEqual([[3, 34], [0, 34], [2, 33]])
})
test('mù, mức tố tối thiểu, tất tay thiếu không mở lại cược, đấu hai người', () => {
  const g = table(3, [1000, 1000, 1000])
  expect([g.st.btn, g.st.sbPos, g.st.bbPos]).toEqual([0, 1, 2])
  until(g.s, () => g.st.phase === 'bet')
  expect(g.st.turn).toBe(0); expect(g.hud(0).min).toBe(40)
  g.go('raise', 60); expect(g.st.minRaise).toBe(40); expect(g.hud(1).min).toBe(100)
  g.go('raise', 30); expect(g.st.turn, 'tố thiếu bị từ chối, to <= cur thành theo').toBe(2)

  // Tất tay thiếu: người đã hành động chỉ được theo hoặc bỏ
  const h = table(3, [1000, 1000, 110])
  h.go('raise', 80); h.go('call'); h.go('raise', 110)
  expect(h.st.seats[2].allin).toBe(true); expect(h.st.turn).toBe(0)
  expect(h.hud(0).raise).toBe(false); expect(h.hud(0).call).toBe(30)

  const two = table(2, [1000, 1000])
  expect(two.st.btn).toBe(two.st.sbPos)
  until(two.s, () => two.st.phase === 'bet'); expect(two.st.turn, 'đấu đôi: nút là mù nhỏ và đi trước').toBe(two.st.btn)
  two.go('call'); two.go('check'); until(two.s, () => two.st.phase === 'bet' && two.st.street === 1)
  expect(two.st.turn).not.toBe(two.st.btn)
})
test('mọi người bỏ thì thắng không phải lật; trả cược thừa; chọn khoe bài', () => {
  const g = table(3, [1000, 1000, 1000])
  g.go('raise', 200); g.go('fold'); g.go('fold')
  until(g.s, () => g.st.phase === 'end')
  expect(g.st.seats[0].stack).toBe(1030); expect(g.st.seats[0].cards).toBeUndefined()
  expect(g.hud(0).show).toBe(true); g.s.input('p0', { a: 'show', n: 99 }); expect(g.st.seats[0].cards).toHaveLength(2)
  expect(JSON.stringify(g.s.snapshot().seats.slice(1))).not.toContain('cards')
})
test('tất tay ba chồng khác nhau: lật bài, có phần trăm, chia đúng pot', () => {
  const g = table(3, [1000, 300, 600])
  g.x.holes = [C('2s 7d'), C('As Ad'), C('Ks Kd')]
  g.x.deck = C('3c 4h 8s 9d Jc').reverse()
  g.go('raise', 1000); g.go('call'); g.go('call')
  until(g.s, () => g.st.phase === 'reveal')
  expect(g.st.seats.every((q) => q.cards && q.eq !== undefined)).toBe(true)
  until(g.s, () => g.st.phase === 'end')
  expect(g.st.seats.map((q) => q.stack)).toEqual([400, 900, 600])
})
test('toàn máy chơi hết trận mọi chế độ, chip luôn bảo toàn', () => {
  const modes: Options[] = [{ mode: 'tour' }, { mode: 'tour', ante: 'on', level: 'hard' }, { mode: 'free', hands: '30', level: 'easy' }, { mode: 'fast' }, { mode: 'short' }, { mode: 'omaha' }, ...TABLES.map((_, i) => ({ mode: 'ladder', table: String(i + 1) }))]
  modes.forEach((o, m) => {
    for (const seed of o.mode === 'ladder' ? [1] : [1, 2, 3]) {
      const n = o.mode === 'ladder' ? TABLES[Number(o.table) - 1].foes + 1 : 2 + ((seed * 3 + m) % 7)
      const g = make(0, n, seed * 31 + m, o), st = g.s.state
      let t = 0
      for (; t < 4000 && !g.out.r; t += 0.1) {
        g.s.step(0.1)
        const want = st.start * g.x.buyins.reduce((a: number, b: number) => a + b, 0)
        if (chips(g.s) !== want) throw new Error(`lệch chip ${chips(g.s)}/${want} ${JSON.stringify(o)} seed ${seed} ván ${st.hand} ${st.phase}`)
        if (st.seats.some((q) => q.stack < 0 || q.bet < 0)) throw new Error('chip âm')
      }
      expect(g.out.r, JSON.stringify(o) + seed).not.toBeNull()
      expect(g.out.r!.rows).toHaveLength(n)
      if (seed === 1) console.log(JSON.stringify(o), n, 'người:', st.hand, 'ván,', Math.round(t), 'giây')
    }
  })
}, 120000)
