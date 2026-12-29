import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { deckOf, PLAYS, power, rankName, type Play } from './rules'
import { BluffSim } from './sim'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, seed = 1, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new BluffSim({ players: mk(humans, bots), options: { mode: 'mon', time: '30', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out }
}
const until = (s: BluffSim, f: () => boolean, max = 300) => { for (let t = 0; t < max && !f(); t += 1 / 30) s.step(1 / 30) }
let n = 0
const cmd = (s: BluffSim, i: number, c: object) => s.input('p' + i, { n: ++n, r: (s.hud('p' + i) as any).key, ...c })

test('mười trò, 2 tới 8 máy, đều chơi hết trận', () => {
  for (const { id } of PLAYS) {
    let sum = 0, k = 0
    for (let seed = 1; seed <= 14; seed++) {
      const { s, out } = make(0, 2 + (seed % 7), seed, { mode: id, house: ['std', 'fast', 'hard'][seed % 3], lives: String(3 + (seed % 3)), level: ['easy', 'mid', 'hard'][seed % 3] })
      let t = 0; for (; t < 6000 && !out.r; t += 1 / 20) s.step(1 / 20)
      expect(out.r, id + ' seed ' + seed).not.toBeNull(); expect(new Set(out.r!.rows.map((x) => x.id)).size).toBe(s.state.seats.length); sum += t; k++
    }
    console.log(id, 'trung bình', (sum / k).toFixed(0), 'giây')
  }
})
test('leo mười bàn: bàn nào cũng xong và ai cũng có danh hiệu', () => {
  for (let i = 1; i <= 10; i++) { const { s, out } = make(0, 5, i, { mode: 'ladder', table: String(i) }); until(s, () => !!out.r, 6000); expect(out.r, 'bàn ' + i).not.toBeNull(); expect(s.state.titles.every(Boolean)).toBe(true) }
})
test('bộ bài đủ chia cho mọi số người; bàn bốn người đúng tỉ lệ gốc', () => {
  for (const p of ['mon', 'ot', 'loan', 'dai', 'loandai'] as Play[]) for (let k = 2; k <= 8; k++) { const d = deckOf(p, k); expect(d.deck.length).toBeGreaterThanOrEqual(d.hand * k) }
  expect(deckOf('mon', 4).deck.length).toBe(20); expect(deckOf('dai', 4).deck.length).toBe(28); expect(deckOf('loan', 4).deck.length).toBe(12)
})
test('bắt trúng thì kẻ xạo bóp cò, bắt sai thì người bắt; bài úp không lộ', () => {
  for (const lie of [true, false]) {
    const { s } = make(3, 0, 4); until(s, () => s.state.phase === 'turn')
    const a = s.state.turn; s.state.table = 0; s.hands = s.hands.map(() => [0, 0, 1, 1, 2])
    cmd(s, a, { a: 'play', c: lie ? [2, 3] : [0, 1] }); until(s, () => s.state.phase === 'turn')
    const b = s.state.turn, j = JSON.stringify([s.snapshot(), s.hud('p' + b)]); expect(b).toBe((a + 1) % 3); expect(j).not.toContain('"cards"')
    cmd(s, b, { a: 'call' }); until(s, () => s.state.act?.k === 'gun'); expect(s.snapshot().act!.hit).toBeUndefined()
    expect(s.state.act!.who).toEqual([lie ? a : b])
  }
})
test('lá Ớt bị bắt thì cả bàn trừ chủ lá bóp cò', () => {
  const { s } = make(4, 0, 4, { mode: 'ot' }); until(s, () => s.state.phase === 'turn')
  const a = s.state.turn; s.hands[a] = [6, 0, 1]
  cmd(s, a, { a: 'play', c: [0, 1] }); expect(s.state.phase).toBe('turn')
  cmd(s, a, { a: 'play', c: [0] }); until(s, () => s.state.phase === 'turn'); cmd(s, s.state.turn, { a: 'call' }); until(s, () => s.state.act?.k === 'gun')
  expect(s.state.act!.who!.length).toBe(3); expect(s.state.act!.who).not.toContain(a)
})
test('gáo dừa: cược phải tăng, mặt một thay mọi mặt, Đúng Y thì người khác uống', () => {
  const { s } = make(3, 0, 6, { mode: 'xxdo' }); until(s, () => s.state.phase === 'turn'); const a = s.state.turn
  s.dice = [[1, 1, 3, 3, 3], [2, 2, 2, 2, 2], [4, 4, 4, 4, 4]]
  cmd(s, a, { a: 'bid', c: [5, 3] }); until(s, () => s.state.phase === 'turn'); const b = s.state.turn
  cmd(s, b, { a: 'bid', c: [5, 2] }); expect(s.state.phase).toBe('turn')
  cmd(s, b, { a: 'exact' }); until(s, () => s.state.act?.k === 'drink'); expect(s.state.act!.who!.length).toBe(2); expect(s.state.act!.who).not.toContain(b)
})
test('xì tố: xếp đúng tay bài, bỏ thì bóp cò theo số viên, chuồn được một lần', () => {
  const c = (r: string, u: number) => ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'].indexOf(r) * 4 + u
  const h = (x: string) => rankName(power(x.split(' ').map((k) => c(k.slice(0, -1), Number(k.slice(-1))))))
  expect([h('A0 K0 Q0 J0 100 23 32'), h('A0 21 32 43 50 K1 K2'), h('A0 A1 A2 K0 K1 23 33'), h('20 70 90 J0 K0 A1 A2'), h('A0 A1 K0 K1 Q2 Q3 2 '.trim().replace(/ 2$/, ' 30'))]).toEqual(['Thùng phá sảnh', 'Sảnh', 'Cù lũ', 'Thùng', 'Hai đôi'])
  const { s } = make(3, 0, 3, { mode: 'to' }); until(s, () => s.state.phase === 'turn'); const a = s.state.turn
  cmd(s, a, { a: 'coward' }); until(s, () => s.state.phase === 'turn' && s.state.turn !== a); expect(s.state.seats[a].alive).toBe(true); expect((s.hud('p' + a) as any).coward).toBe(false)
  const b = s.state.turn; cmd(s, b, { a: 'fold' }); until(s, () => s.state.act?.k === 'gun'); expect(s.state.act!.load).toEqual([1])
})
test('ổ sáu ngăn một viên: tim đầu tiên mất trong sáu lần bóp', () => {
  const { s } = make(2, 0, 8); let pulls = 0
  while (s.state.seats.every((q) => q.hp === 3) && pulls < 12) { until(s, () => s.state.phase === 'turn'); if ((s.state.phase as string) !== 'turn') break; const a = s.state.turn; s.state.table = 0; s.hands = [[1, 1], [1, 1]]; cmd(s, a, { a: 'play', c: [0] }); until(s, () => s.state.phase === 'turn'); cmd(s, s.state.turn, { a: 'call' }); pulls++; until(s, () => s.state.act?.k === 'gun'); until(s, () => s.state.act?.k !== 'gun') }
  expect(s.state.seats.some((q) => q.hp === 2)).toBe(true); expect(pulls).toBeLessThanOrEqual(11)
})
