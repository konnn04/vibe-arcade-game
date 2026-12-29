import { expect, test } from 'vitest'
import type { GamePlayer, GameResult, Save } from '@arcade/sdk'
import { PartySim } from './sim'
import { MINIS } from './mini'
import { MICROS } from './micro'
import { BOARDS } from './boards'

const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string>, seed = 5, save: Save = {}) => { const out: { r: GameResult | null } = { r: null }; return { out, save, s: new PartySim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave: (k, v, best) => { if (best === 'max' && save[k] !== undefined && save[k] >= v) return; save[k] = v }, end: (r) => (out.r = r) }, { ...save }) } }
const run = (s: PartySim, out: { r: GameResult | null }, max: number, dt = 1 / 30) => { let t = 0; for (; t < max && !out.r; t += dt) { s.step(dt); if (Math.floor(t * 30) % 90 === 0) { const st = s.snapshot(); for (const p of st.p) expect(Number.isFinite(p.x + p.y + p.z + p.ry + p.score)).toBe(true); for (const o of st.o) expect(Number.isFinite(o.x + o.y + o.z + o.s)).toBe(true); for (const p of st.p) s.hud(p.id) } } return t }

test('đủ số trò và không trùng mã', () => { expect(MINIS.length).toBeGreaterThanOrEqual(30); expect(MICROS.length).toBeGreaterThanOrEqual(28); expect(new Set(MINIS.map((m) => m.id)).size).toBe(MINIS.length); expect(new Set(MICROS.map((m) => m.id)).size).toBe(MICROS.length) })
test.each(MINIS.map((m) => m.id))('trò %s: máy chơi tới kết quả với 1 đến 8 người', (game) => {
  const seen: string[] = []
  for (const [n, level] of [[1, 'mid'], [2, 'easy'], [3, 'hard'], [5, 'mid'], [8, 'hard']] as [number, string][]) {
    const { s, out } = make(0, n, { mode: 'free', game, level }, 11 + n)
    const t = run(s, out, 160)
    expect(out.r, `${game} ${n}`).toBeTruthy(); expect(out.r!.rows).toHaveLength(n); expect(t).toBeGreaterThan(6)
    seen.push(`${n}:${s.snapshot().p.map((p) => Math.round(p.score)).join(',')}`)
  }
  console.log(game, seen.join(' | '))
}, 120000)
test.each(BOARDS.map((b) => b.id))('bàn %s: máy chơi hết hội', (board) => {
  for (const [n, turns, level] of [[1, '8', 'mid'], [4, '12', 'easy'], [8, '8', 'hard']] as [number, string, string][]) {
    const { s, out } = make(0, n, { mode: 'board', board, turns, level }, 3 + n)
    const t = run(s, out, 3000)
    expect(out.r, `${board} ${n}`).toBeTruthy(); expect(out.r!.rows).toHaveLength(n)
    console.log(board, n, turns, 'lượt', (t / 60).toFixed(1), 'phút', s.board!.s.seats.map((q) => `${q.cups}c${q.coins}x k${q.kills}`).join(' '))
  }
}, 200000)
test('chớp nhoáng, giải đấu và hợp sức đều kết thúc', () => {
  for (const [mode, n] of [['quick', 1], ['quick', 8], ['tour', 3], ['tour', 8], ['coop', 1], ['coop', 4]] as [string, number][]) {
    const { s, out } = make(0, n, { mode, count: '3' }, n + 2)
    const t = run(s, out, 1200)
    expect(out.r, mode + n).toBeTruthy(); console.log(mode, n, t.toFixed(0) + 's', out.r!.rows.map((r) => r.rank).join(''), mode === 'quick' ? s.state.micro!.n : s.state.hearts)
  }
}, 200000)
test.each(MICROS.map((m) => m.id))('trò nhanh %s: máy giải đúng thì thắng', (id) => {
  const m = MICROS.find((x) => x.id === id)!
  let ok = 0
  for (let k = 0; k < 8; k++) {
    const { s } = make(0, 1, { mode: 'quick', level: 'hard' }, 40 + k)
    ;(s as any).bag = [m]
    const q = s as any
    if (m.boss) { s.state.micro!.n = 9 + ['trumlan', 'trumtrong', 'trumrong'].indexOf(id) * 10 }
    for (let i = 0; i < 600 && !(s.state.micro!.step === 'res'); i++) { s.step(1 / 60); if (q.micro) q.micro.plan = [1] }
    if (s.state.micro!.res[0] > 0) ok++
  }
  expect(ok, id).toBeGreaterThanOrEqual(6)
})
test('nút rác, mất kết nối và vào lại không làm hỏng trận', () => {
  for (const game of MINIS.map((m) => m.id)) {
    const { s } = make(2, 1, { mode: 'free', game })
    for (let i = 0; i < 900; i++) {
      s.input('p0', i % 2 ? { x: 'a', y: 1e99, a: {}, s: [1, 99], p: [i, 77], d: ['x'], rd: i, hat: 99 } : null)
      s.input('p1', { x: -5, y: NaN, a: i, b: i, h: 1, s: [i, i % 4], p: [i, i % 12], d: [Math.random(), Math.random(), i % 7 ? 1 : 0], k: i, rd: 1 })
      if (i === 100) s.setOnline('p1', false); if (i === 300) s.setOnline('p1', true)
      s.step(1 / 30)
      if (i % 100 === 0) { s.hud('p0'); s.hud('p1'); JSON.stringify(s.snapshot()) }
    }
  }
}, 120000)
test('sẵn sàng hết thì vào trận, kỷ lục và huy chương được lưu', () => {
  const { s, out, save } = make(1, 2, { mode: 'free', game: 'lan' })
  s.step(1 / 30); expect(s.state.phase).toBe('intro'); s.input('p0', { rd: 1 }); for (let i = 0; i < 30; i++) s.step(1 / 30); expect(s.state.phase).toBe('count')
  run(s, out, 100); expect(save.seq).toBeUndefined(); expect(out.r).toBeTruthy()
})
test('tới rương cúp là dừng: xúc xắc còn dư thì đi tiếp, pháo thì tắt rồi quay lại lượt', () => {
  for (const [how, coins] of [['dice', 99], ['dice', 0], ['rocket', 99], ['rocket', 0]] as const) {
    const b = make(2, 0, { mode: 'board', board: 'nui' }).s.board as any, at = `${how} ${coins}`, s = b.s
    s.cur = 0; const q = s.seats[0], from = b.B.nodes.findIndex((n: any, i: number) => n.next.length === 1 && b.B.nodes[n.next[0]].next.length === 1 && i > 0), chest = b.B.nodes[b.B.nodes[from].next[0]].next[0]
    s.chests = [chest]; s.piles = []; s.caches = []; s.owned = []; q.at = q.from = from; q.hop = 1; q.coins = coins; s.act = null
    if (how === 'dice') { b.roll(5) } else { q.items = [8]; b.used = false; b.set('menu', 30); b.use(8) }
    const seen: string[] = []; let still = 0, asked = false; for (let i = 0; i < 60 * 30 && !(seen.includes('menu') && how === 'rocket') && s.sub !== 'land' && s.cur === 0; i++) { b.step(1 / 60, b.p); if (q.at === chest) still += 1 / 60; if (s.ask?.k === 'chest') { asked = true; b.p[0].pk = 0 } else if (s.ask) b.p[0].pk = 0; if (seen.at(-1) !== s.sub) seen.push(s.sub) }
    expect(still, at).toBeGreaterThan(1.2); expect(asked, at).toBe(coins > 0); expect(q.cups, at).toBe(coins ? 1 : 0)
    if (how === 'rocket') { expect(q.at, at).toBe(chest); expect(s.sub, at).toBe('menu') } else { expect(q.at, at).not.toBe(chest); expect(q.steps, at).toBe(0) }
  }
})
