import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { BuckSim, TABLES } from './sim'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, seed = 1, o: Record<string, string> = {}) => {
  const out: { r: GameResult | null } = { r: null }
  const s = new BuckSim({ players: mk(humans, bots), options: { hp: '4', items: 'on', time: '30', ...o }, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => { out.r = r } })
  return { s, out }
}
const until = (s: BuckSim, f: () => boolean, max = 200) => { for (let t = 0; t < max && !f(); t += 1 / 60) s.step(1 / 60) }

test('100 ván toàn máy đều kết thúc, số đạn luôn khớp', () => {
  let total = 0
  for (let seed = 1; seed <= 100; seed++) {
    const { s, out } = make(0, 2 + (seed % 7), seed)
    let t = 0
    for (; t < 3000 && !out.r; t += 1 / 30) {
      s.step(1 / 30)
      if (s.state.live + s.state.blank !== s.state.left || s.state.live < 0 || s.state.blank < 0) throw new Error('lệch số đạn, seed ' + seed)
    }
    total += t
    expect(out.r, 'seed ' + seed).not.toBeNull()
    expect(new Set(out.r!.rows.map((r) => r.id)).size).toBe(s.state.seats.length)
  }
  console.log('trung bình', (total / 100).toFixed(0), 'giây một ván')
})
test('không lộ thứ tự đạn trong ảnh chụp trạng thái và tay cầm', () => {
  const { s } = make(2, 0)
  until(s, () => s.state.phase === 'turn')
  const j = JSON.stringify([s.snapshot(), s.hud('p0'), s.hud('p1')])
  expect(j).not.toContain('shells')
  expect(s.snapshot().show).toEqual([])
})
test('tự bắn trúng đạn giả thì được đi tiếp; bắn người khác thì mất lượt', () => {
  const { s } = make(2, 0, 5)
  until(s, () => s.state.phase === 'turn')
  const me = s.state.seats[s.state.turn].id, foe = me === 'p0' ? 'p1' : 'p0'
  ;(s as any).shells = [false, false, true]; Object.assign(s.state, { live: 1, blank: 2, left: 3 })
  s.input(me, { n: 1, a: 'shoot', to: me, r: (s.hud(me) as any).key })
  until(s, () => s.state.phase === 'shot'); until(s, () => s.state.phase === 'turn')
  expect(s.state.seats[s.state.turn].id).toBe(me)
  s.input(me, { n: 2, a: 'shoot', to: foe, r: (s.hud(me) as any).key })
  until(s, () => s.state.phase === 'shot'); until(s, () => s.state.phase === 'turn')
  expect(s.state.seats[s.state.turn].id).toBe(foe)
})
test('không đánh hộ lượt người khác, hết giờ thì tự bắn', () => {
  const { s } = make(2, 0, 9)
  until(s, () => s.state.phase === 'turn')
  const other = s.state.seats[1 - s.state.turn].id
  s.input(other, { n: 1, a: 'shoot', to: other, r: (s.hud(other) as any).key })
  expect(s.state.phase).toBe('turn')
  until(s, () => s.state.phase === 'aim', 31)
  expect(s.state.phase).toBe('aim')
})
test('cưa gây 2 sát thương, còng làm mất lượt', () => {
  const { s } = make(3, 0, 2)
  until(s, () => s.state.phase === 'turn')
  const t = s.state.turn, me = s.state.seats[t], a = s.state.seats[(t + 1) % 3], b = s.state.seats[(t + 2) % 3]
  me.items = ['saw', 'cuffs']
  ;(s as any).shells = [true, false, true]; Object.assign(s.state, { live: 2, blank: 1, left: 3 })
  const key = () => (s.hud(me.id) as any).key
  s.input(me.id, { n: 1, a: 'item', i: 'saw', r: key() }); until(s, () => s.state.phase === 'turn')
  s.input(me.id, { n: 2, a: 'item', i: 'cuffs', to: a.id, r: key() }); until(s, () => s.state.phase === 'turn')
  s.input(me.id, { n: 3, a: 'shoot', to: b.id, r: key() }); until(s, () => s.state.phase === 'shot')
  expect(b.hp).toBe(2)
  until(s, () => s.state.phase === 'turn')
  expect(s.state.seats[s.state.turn]).toBe(b)
})
test('chia đội: máy không bắn đồng đội, còn một đội thì hết ván', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { s, out } = make(0, 4, seed, { mode: 'team' })
    for (let t = 0; t < 3000 && !out.r; t += 1 / 30) {
      s.step(1 / 30)
      if (s.state.phase === 'aim' && s.state.target !== s.state.turn) expect(s.state.seats[s.state.target].team).not.toBe(s.state.seats[s.state.turn].team)
    }
    expect(out.r!.rows.filter((r) => r.rank === 1)).toHaveLength(2)
  }
})
test('giải ba ván: mạng tăng dần, điểm cộng dồn', () => {
  const { s, out } = make(0, 3, 4, { set: '3', leg: '1' })
  expect(s.state.maxHp).toBe(4)
  until(s, () => !!out.r, 3000)
  expect(out.r!.next).toEqual({ leg: '2' })
  expect(out.r!.carry).toContain('p0=')
})
test('uống thuốc lạ ở mạng cuối có thể chết, ván vẫn đi tiếp', () => {
  let died = 0
  for (let seed = 1; seed < 30; seed++) {
    const { s } = make(3, 0, seed)
    until(s, () => s.state.phase === 'turn')
    const me = s.state.seats[s.state.turn]
    me.hp = 1; me.items = ['pill']
    s.input(me.id, { n: 1, a: 'item', i: 'pill', r: (s.hud(me.id) as any).key })
    until(s, () => s.state.phase === 'turn', 20)
    if (me.alive) expect(me.hp).toBe(3)
    else { died++; expect(s.state.seats[s.state.turn]).not.toBe(me) }
  }
  expect(died).toBeGreaterThan(5)
})
test('găng tay chuyển một món đồ sang người dùng', () => {
  const { s } = make(2, 0, 3)
  until(s, () => s.state.phase === 'turn')
  const me = s.state.seats[s.state.turn], foe = s.state.seats[1 - s.state.turn]
  me.items = ['steal']; foe.items = ['saw']
  s.input(me.id, { n: 1, a: 'item', i: 'steal', to: foe.id, r: (s.hud(me.id) as any).key })
  expect(me.items).toEqual(['saw'])
  expect(foe.items).toEqual([])
})

test('leo mười bàn: phe người đấu phe nhà, bàn nào cũng có kết quả', () => {
  const rate: string[] = []
  for (let t = 1; t <= 10; t++) for (const crew of [1]) {
    let w = 0
    for (let seed = 1; seed <= 30; seed++) {
      const { s, out } = make(0, TABLES[t - 1].foes + crew, seed, { mode: 'ladder', table: String(t) })
      expect(s.state.seats.map((q) => q.team)).toEqual([0, ...Array(TABLES[t - 1].foes).fill(1)])
      for (let i = 0; i < 3600 * 20 && !out.r; i++) s.step(1 / 20)
      expect(out.r, `bàn ${t} seed ${seed}`).not.toBeNull()
      if (out.r!.next?.table === String(t + 1) || (t === 10 && !out.r!.next)) w++
    }
    rate.push(Math.round((w / 30) * 100) + '%')
  }
  console.log('phe người thắng theo bàn:', rate.join(' '))
}, 60000)
