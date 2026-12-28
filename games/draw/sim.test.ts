import { describe, expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { ARTS, artFor, artWord, draw } from './art'
import { WORDS } from './bank'
import { decode, encode, floodData, hashOps, isOp, cleanOps, S } from './ink'
import { chainLength, MODES } from './modes'
import { DrawSim } from './sim'
import { judge } from './text'
import { packWord, readWords } from './words'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#2f8cff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, o: Record<string, string> = {}, seed = 1) => {
  const out: { r: GameResult | null; save: Record<string, number> } = { r: null, save: {} }
  const s = new DrawSim({ players: mk(humans, bots), options: { mode: 'chuyen', ...o }, seed, vibrate() {}, sound() {}, setSave: (k, v) => { out.save[k] = v }, end: (r) => { out.r = r } })
  return { s, out }
}
const run = (s: DrawSim, f: () => boolean, max = 1500) => { for (let t = 0; t < max && !f(); t += 0.1) s.step(0.1); return f() }
const hud = (s: DrawSim, i: number) => s.hud('p' + i) as any
const line = (x: number) => encode('p', '#1b1530', 1, [x, x, x + 40, x + 90])

test('mười ba trò, từ 1 tới 8 ghế, toàn máy đều chơi hết', () => {
  expect(MODES.length).toBeGreaterThanOrEqual(10)
  for (const { id } of MODES) for (const n of [1, 2, 3, 5, 8]) {
    const { s, out } = make(0, n, { mode: id, pace: 'auto' }, n * 7 + 1)
    expect(run(s, () => !!out.r), `${id} ${n} máy, kẹt ở ${s.state.phase} ${s.state.step}`).toBe(true)
    expect(out.r!.rows.length).toBe(n)
  }
})
test('người thật không bấm gì, hay rớt mạng, ván vẫn trôi', () => {
  for (const { id } of MODES) {
    const { s, out } = make(3, 0, { mode: id, pace: 'auto', len: 'short', time: 'fast' }, 5)
    run(s, () => s.state.phase !== 'intro')
    s.setOnline('p1', false)
    expect(run(s, () => s.state.phase === 'awards' || !!out.r, 3000), `${id} kẹt ở ${s.state.phase}`).toBe(true)
  }
})
test('không ai nhận lại cuốn của mình trước khi đi đủ một vòng', () => {
  for (let n = 2; n <= 8; n++) for (const len of ['short', 'mid', 'long']) for (let seed = 1; seed < 5; seed++) {
    const { s } = make(n, 0, { fill: 'off', len }, seed)
    run(s, () => s.state.phase === 'work')
    const L = chainLength('chuyen', n, len)
    for (let a = 0; a < n; a++) {
      const who = Array.from({ length: L }, (_, step) => Array.from({ length: n }, (_, i) => i).find((i) => s.albumOf(i, step) === a)!)
      expect(new Set(who.slice(0, Math.min(L, n))).size).toBe(Math.min(L, n))
      for (let k = 1; k < L; k++) expect(who[k]).not.toBe(who[k - 1])
    }
  }
})
test('chữ và tranh kín không lọt sang máy khác hay lên TV trước khi mở sổ', () => {
  const { s } = make(4, 0, {}, 3)
  s.input('p0', { a: 'go' })
  const secret = ['BiMatSo0', 'BiMatSo1', 'BiMatSo2', 'BiMatSo3']
  for (let i = 0; i < 4; i++) s.input('p' + i, { a: 'text', k: hud(s, i).task.k, t: secret[i], done: true })
  for (let i = 0; i < 4; i++) { const j = JSON.stringify(hud(s, i)); expect(secret.filter((x) => j.includes(x))).toEqual(i >= 0 ? [secret[i]] : []) }
  expect(JSON.stringify(s.snapshot())).not.toContain('BiMat')
  run(s, () => s.state.step === 1)
  const seen = new Set<string>()
  for (let i = 0; i < 4; i++) { const j = JSON.stringify(hud(s, i)); const got = secret.filter((x) => j.includes(x)); expect(got.length).toBe(1); expect(got[0]).not.toBe(secret[i]); seen.add(got[0]) }
  expect(seen.size).toBe(4)
  const ops = [0, 1, 2, 3].map((i) => line(100 + i * 50))
  for (let i = 0; i < 4; i++) s.input('p' + i, { a: 'ink', k: hud(s, i).task.k, from: 0, ops: [ops[i]] })
  for (let i = 0; i < 4; i++) { expect(hud(s, i).task.got).toEqual([1, hashOps([ops[i]])]); const j = JSON.stringify(hud(s, i)); ops.forEach((o, k) => expect(j.includes(o)).toBe(false)) }
  expect(JSON.stringify([s.state, s.snapshot()])).not.toContain(ops[0])
  for (let i = 0; i < 4; i++) s.input('p' + i, { a: 'done', k: hud(s, i).task.k, v: true })
  run(s, () => s.state.step === 2)
  // Mỗi người chỉ được thấy đúng một bức của người khác; nhận rồi thì thôi gửi
  for (let i = 0; i < 4; i++) { const h = hud(s, i), k = h.task.see; expect(Object.keys(h.pics)).toEqual([k]); expect(ops.indexOf(h.pics[k][0])).not.toBe(i); s.input('p' + i, { a: 'have', p: k }); expect(hud(s, i).pics).toEqual({}) }
  // Nối lại mạng thì được gửi lại đúng việc
  s.setOnline('p2', false); s.setOnline('p2', true)
  expect(Object.keys(hud(s, 2).pics).length).toBe(1)
})
test('rác, quá cỡ, sai phiên đều bị bỏ qua', () => {
  const { s } = make(4, 0, {}, 2)
  s.input('p0', { a: 'go' })
  const k = hud(s, 0).task.k
  for (const d of [null, 1, 'x', [], { a: 'ink' }, { a: 'ink', k, from: -1, ops: [] }, { a: 'ink', k, from: 9, ops: [] }, { a: 'text', k: 'sai', t: 'lạ' }, { a: 'react', v: 99 }, { a: 'vote', v: 1e9 }, { a: 'word', add: {} }]) s.input('p0', d)
  s.input('nobody', { a: 'go' })
  s.input('p0', { a: 'text', k, t: '<img src=x onerror=alert(1)>'.repeat(5000), done: true })
  expect(s.work[0].text.length).toBeLessThanOrEqual(90)
  expect(cleanOps([1, null, 'pzzzzzz0AAAA', 'q0000000', line(3), 'p1b15300' + 'A'.repeat(20000)])).toEqual([line(3)])
  expect(cleanOps(Array.from({ length: 5000 }, () => line(1))).length).toBeLessThanOrEqual(700)
  run(s, () => s.state.step === 1)
  s.input('p0', { a: 'ink', k: hud(s, 0).task.k, from: 0, ops: Array.from({ length: 900 }, () => 'p1b15301' + 'A'.repeat(7000)) })
  expect(s.work[0].ink.join('').length).toBeLessThanOrEqual(60_000)
})
test('đoán nhanh: người vẽ chọn từ, gõ không dấu vẫn trúng, từ không lộ', () => {
  const { s } = make(3, 0, { mode: 'doan' }, 4)
  s.input('p0', { a: 'go' })
  const d = s.state.turn!.drawers[0], others = [0, 1, 2].filter((i) => i !== d)
  s.input('p' + d, { a: 'pick', k: hud(s, d).guess.k, v: 0 })
  const word = hud(s, d).guess.word.m as string
  for (const i of others) expect(JSON.stringify([hud(s, i), s.snapshot()])).not.toContain(word)
  const op = line(200)
  s.input('p' + d, { a: 'ink', k: hud(s, d).guess.k, from: 0, ops: [op] })
  expect(s.state.pics.live).toEqual([op])
  s.input('p' + others[0], { a: 'guess', t: word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd').toUpperCase() })
  expect(hud(s, others[0]).guess.hit).toBe(true)
  expect(s.state.turn!.chat.at(-1)!.text).toBeUndefined()
  s.input('p' + others[1], { a: 'guess', t: word })
  s.step(0.1)
  expect(s.state.turn!.phase).toBe('reveal')
  expect(s.state.seats[others[0]].score).toBeGreaterThan(s.state.seats[others[1]].score - 30)
})
test('hoạ sĩ giả: chỉ kẻ giả không biết từ, mỗi lượt một nét', () => {
  const { s, out } = make(4, 0, { mode: 'gian', len: 'short' }, 6)
  s.input('p0', { a: 'go' })
  const fakes = [0, 1, 2, 3].filter((i) => hud(s, i).spy.fake)
  expect(fakes.length).toBe(1)
  expect(hud(s, fakes[0]).spy.word).toBeNull()
  expect(s.state.spy!.word).toBeNull()
  for (let n = 0; n < 8; n++) {
    run(s, () => s.state.spy!.phase === 'turns' && s.state.step === n + 1)
    const i = s.state.spy!.turn, k = hud(s, i).spy.k
    s.input('p' + i, { a: 'ink', k, from: 0, ops: [line(10 + n * 60), line(20)] })
    expect(s.state.pics.live.length).toBeLessThanOrEqual(n + 1)
    s.input('p' + i, { a: 'ink', k, from: 0, ops: [line(10 + n * 60)] })
    s.input('p' + i, { a: 'done', k, v: true })
  }
  expect(run(s, () => s.state.spy!.phase === 'vote')).toBe(true)
  expect(s.state.pics.live.length).toBe(8)
  for (let i = 0; i < 4; i++) s.input('p' + i, { a: 'vote', k: hud(s, i).spy.vote.k, v: i === fakes[0] ? (i + 1) % 4 : fakes[0] })
  run(s, () => s.state.spy!.phase === 'last')
  expect(hud(s, fakes[0]).spy.choices.length).toBeGreaterThanOrEqual(4)
  s.input('p' + fakes[0], { a: 'pick', v: 0 })
  expect(s.state.spy!.phase).toBe('reveal')
  expect(run(s, () => s.state.phase === 'awards')).toBe(true)
  s.input('p0', { a: 'finish' }); run(s, () => !!out.r)
  expect(out.r).not.toBeNull()
})
test('từ của nhóm lưu được bằng số và đọc lại nguyên vẹn', () => {
  const w = 'bác Tám xe ôm đầu xóm ạ'
  expect(readWords(Object.fromEntries(packWord(w).map((v, j) => [`w3_${j}`, v])))).toEqual([w])
  const { s, out } = make(2, 0)
  s.input('p1', { a: 'word', add: 'không phải trưởng phòng' })
  s.input('p0', { a: 'word', add: w })
  expect(readWords(out.save)).toEqual([w])
  s.input('p0', { a: 'word', del: w })
  expect(readWords(out.save)).toEqual([])
})
describe('nét và chữ', () => {
  test('mã hoá giữ nguyên toạ độ, kể cả bước nhảy xa', () => {
    const p = [0, 0, 5, 9, 799, 799, 700, 10, 702, 12]
    const op = encode('p', '#ff0000', 2, p)
    expect(isOp(op)).toBe(true)
    expect(decode(op)).toMatchObject({ t: 'p', c: '#ff0000', p })
  })
  test('đổ màu kín trong khung, không tràn, không để viền trắng', () => {
    const W = 40, d = new Uint8ClampedArray(W * W * 4).fill(255)
    const px = (x: number, y: number) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 3)]
    for (let i = 5; i <= 30; i++) for (const [x, y] of [[i, 5], [i, 30], [5, i], [30, i]]) d.set([0, 0, 0, 255], (y * W + x) * 4)
    d.set([150, 150, 150, 255], (10 * W + 6) * 4)
    floodData(d, W, W, 15, 15, 255, 0, 0)
    expect(px(6, 10)).toEqual([255, 0, 0])
    expect(px(29, 29)).toEqual([255, 0, 0])
    expect(px(2, 2)).toEqual([255, 255, 255])
    expect(px(35, 15)).toEqual([255, 255, 255])
  })
  test('tranh của máy hợp lệ, từ nào cũng có trong kho', () => {
    for (const id of Object.keys(ARTS)) {
      const ops = draw({ id, mod: 3 }, () => 0.5)
      expect(ops.every(isOp), id).toBe(true)
      expect(artWord(id), id).toBeDefined()
      for (const o of ops) for (const v of decode(o).p) expect(v).toBeLessThan(S)
    }
    expect(artFor('con mèo đang ngủ khò')).toMatchObject({ id: 'meo', mod: 0 })
    expect(artFor('a cat')?.id).toBe('meo')
    expect(WORDS.length).toBeGreaterThan(250)
  })
  test('so lời đoán không phân biệt dấu', () => {
    expect(judge('con meo', ['con mèo', 'cat'])).toBe('hit')
    expect(judge('mèo', ['con mèo'])).toBe('hit')
    expect(judge('A Cat', ['con mèo', 'cat'])).toBe('hit')
    expect(judge('banh my', ['bánh mì'])).toBe('near')
    expect(judge('đám cưới', ['đám mây'])).toBe('near')
    expect(judge('xe tăng', ['con mèo'])).toBe('no')
  })
})
