import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { chart, LANES, lengthOf, LEVELS, padChart, screenPad, SONGS, stepOf, TOUR } from './songs'
import { DanceSim } from './sim'
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 5) => { const out: { r: GameResult | null; save: Record<string, number> } = { r: null, save: {} }; return { out, s: new DanceSim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => (out.save[k] = v), end: (r) => (out.r = r) }) } }
test('lưu diễn chỉ dùng bài có thật, bài nào cũng dài gần một phút trở lên', () => { for (const q of TOUR) expect(SONGS.some((s) => s.id === q.song), q.song).toBe(true); for (const s of SONGS) expect(lengthOf(s), s.id).toBeGreaterThan(45) })
test('bài thu sẵn và thảm chín ô: bước đi được, dùng đủ ô, mức sau dày hơn', () => { for (const s of SONGS) for (const mat of [false, true]) { let prev = 0; for (const l of Object.values(LEVELS)) { const c = chart(s, l, 0, mat), at = `${s.id} mức ${l}`; expect(c.length, at).toBeGreaterThan(prev); prev = c.length; const last = new Map<number, number>(); for (const n of c) { expect(n.l, at).toBeLessThan(mat ? 9 : LANES[l]); expect(n.t - (last.get(n.l) ?? -9), at).toBeGreaterThan(0.1); last.set(n.l, n.t) } if (mat && l) expect(last.size, at).toBe(9) } } })
/** Người chơi hoàn hảo, trễ đều một khoảng. */
const play = (g: ReturnType<typeof make>, late = 0, skip = 0) => { const c = Array(9).fill(0); let n = 0; const s = g.s, E: { t: number; l: number; on: boolean }[] = []; s.notes.forEach((x, k) => { if (skip && k % skip === 0) return; E.push({ t: x.t + late, l: x.l, on: true }, { t: x.t + late + Math.max(x.d, 0.06), l: x.l, on: false }) }); E.sort((a, b) => a.t - b.t); let m = 0; s.input('p0', { c: [...c], m: 0 }); for (let t = 0; t < 9000 && !g.out.r; t++) { while (n < E.length && E[n].t <= s.state.t) { const e = E[n++]; if (e.on) { c[e.l]++; m |= 1 << e.l } else m &= ~(1 << e.l); s.input('p0', { c: [...c], m }) } s.step(1 / 60) } }
test('nhảy đúng nhịp được điểm tuyệt đối, có cao hứng', () => { const g = make(1, 0, { song: 'still', level: 'mid' }); play(g); const p = g.s.state.pl[0]; expect(p.h[3]).toBe(0); expect(g.s.acc(0)).toBeGreaterThan(97); expect(p.best).toBe(g.s.notes.length); expect(g.out.save.a_still_1).toBeGreaterThan(97) })
test('tivi trễ đều 100 ms thì game tự bù', () => { const g = make(1, 0, { song: 'bouncer', level: 'mid' }); play(g, 0.1); expect(g.s.state.pl[0].h[3]).toBeLessThan(3); expect(g.s.acc(0)).toBeGreaterThan(90) })
test('lưu diễn: đủ yêu cầu mới qua, bỏ nhiều thì diễn lại', () => { const a = make(1, 0, { mode: 'tour', night: '1' }); play(a); expect(a.out.save.n1).toBe(3); expect(a.out.r?.next?.night).toBe('2'); const b = make(1, 0, { mode: 'tour', night: '3' }); play(b, 0, 2); expect(b.out.save.n3).toBeUndefined(); expect(b.out.r?.next).toBeUndefined() })
test('bỏ mặc thì trượt hết, chung sức hết năng lượng thì dừng', () => { const g = make(1, 1, { mode: 'crew', bots: 'easy', song: 'slampe' }); g.s.input('p0', { c: Array(9).fill(0), m: 0 }); for (let i = 0; i < 9000 && !g.out.r; i++) g.s.step(1 / 60); expect(g.s.state.pass).toBe(-1); expect(g.s.state.t).toBeLessThan(g.s.state.len) })
test('loại dần còn đúng một người', () => { const g = make(0, 6, { mode: 'last', song: 'moon', level: 'hard' }); for (let i = 0; i < 9000 && !g.out.r; i++) g.s.step(1 / 60); expect(g.s.state.pl.filter((p) => !p.out).length).toBe(1); expect(g.out.r!.rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6]) })
test('mọi đêm diễn có bài, máy giỏi đi hết được', () => { for (let i = 1; i <= TOUR.length; i++) { const g = make(0, 2, { mode: 'tour', night: String(i), bots: 'hard' }); for (let k = 0; k < 9000 && !g.out.r; k++) g.s.step(1 / 60); expect(g.out.r, 'đêm ' + i).toBeTruthy(); expect(g.s.state.pass, `đêm ${i} acc ${g.s.acc(0)} miss ${g.s.state.pl[0].h[3]} combo ${g.s.state.pl[0].best}`).toBeGreaterThan(0) } })

test('Cực khó tăng mật độ nhưng vẫn bấm được bằng hai ngón khi chơi chung', () => {
  for (const s of SONGS) {
    const lanes = chart(s, LEVELS.expert, 3), mat = chart(s, LEVELS.expert, 3, true)
    expect(lanes.length, s.id).toBeGreaterThan(chart(s, LEVELS.hard, 3).length * 1.2)
    const rhythm = (notes: typeof lanes) => notes.map(({ t, d, w }) => [t, d, w])
    expect(rhythm(mat)).toEqual(rhythm(lanes))
    for (const notes of [lanes, mat]) {
      let free = -1
      const last = Array(9).fill(-1)
      for (const [i, n] of notes.entries()) {
        const prev = notes[i - 1], at = s.id + ' #' + i
        expect(n.t - last[n.l], at).toBeGreaterThan(0.15)
        last[n.l] = n.t + n.d
        expect(n.t + 1e-6, at).toBeGreaterThanOrEqual(free)
        free = n.t + n.d
        if (prev?.t === n.t) {
          expect(notes[i - 2]?.t, at).not.toBe(n.t)
          expect(n.d + prev.d, at).toBe(0)
          expect(n.w).toBe(prev.w)
          if (notes === lanes) expect((n.l >> 1) !== (prev.l >> 1)).toBe(true)
        }
        if (n.s >= 0) {
          expect(prev.w).toBe(n.w)
          expect(prev.l).toBe(n.s)
          expect(prev.t + prev.d).toBeCloseTo(n.t)
          expect(n.l).not.toBe(n.s)
          if (notes === lanes) expect(Math.abs(n.l - n.s)).toBe(1)
          else expect(Math.max(Math.abs(n.l % 3 - n.s % 3), Math.abs(Math.floor(n.l / 3) - Math.floor(n.s / 3)))).toBe(1)
        }
      }
    }
  }
})

test('Cực khó với bài tự thêm 190 BPM bỏ đoạn im lặng, có nghỉ giữa các chuỗi', () => {
  const signal = '0'.repeat(64) + '9'.repeat(128)
  const song = { ...SONGS[0], bpm: 190, form: 'cAB', tr: { ...SONGS[0].tr, bpm: 190, form: 'cAB', lo: signal, hi: signal, pit: signal, len: undefined } }
  const charted = chart(song, LEVELS.expert)
  const steps = [...new Set(charted.map((n) => Math.round(n.t / stepOf(song))))]
  expect(steps[0]).toBe(64)
  expect(steps.filter((k) => k >= 128).length).toBeGreaterThan(steps.filter((k) => k < 128).length)
  let run = 0
  steps.forEach((k, i) => {
    run = steps[i - 1] === k - 1 ? run + 1 : 1
    expect(run).toBeLessThanOrEqual(5)
  })
})

test('Cực khó chơi trọn bài ở cả hai kiểu nút và lưu điểm riêng', () => {
  for (const pad of ['mat', 'lane']) {
    const g = make(1, 0, { song: 'santa', level: 'expert', pad })
    play(g)
    expect(g.s.state.pl[0].best).toBe(g.s.notes.length)
    expect(g.out.save.a_santa_3).toBe(100)
  }
})

test('Taiko giữ nhịp và điểm của từng bài, không gõ lên nút đang giữ', () => {
  for (const song of SONGS) for (const level of Object.values(LEVELS)) {
    const base = chart(song, level, 3), drums = padChart(song, level, 3, 'taiko')
    const rhythm = (notes: typeof drums) => notes.map((n) => [n.t, n.d, n.w])
    expect(rhythm(drums)).toEqual(rhythm(base))
    const free = [-1, -1]
    for (const n of drums) {
      expect(n.s).toBe(-1)
      expect(n.t - free[n.l], song.id).toBeGreaterThan(0.07)
      free[n.l] = n.t + n.d
    }
  }
})

test('Tự do chấm ba tay cầm khác nhau trong một phòng, giữ nguyên kiểu khi kết nối lại', () => {
  const pads = ['mat', 'lane', 'taiko'] as const
  const players = mk(3, 0).map((p, i) => ({ ...p, control: pads[i] }))
  const options = { pad: 'free', level: 'expert', song: 'santa' }
  const s = new DanceSim({ players, options, seed: 123, vibrate() {}, sound() {}, setSave() {}, end() {} })
  expect(screenPad('free', players)).toBe('lane')
  expect(screenPad('free', players.slice(2))).toBe('taiko')
  s.setOnline('p2', false)
  s.setOnline('p2', true)
  const charts = pads.map((pad) => padChart(s.S, s.cfg.lvl, 0, pad))
  const counters = players.map(() => Array(9).fill(0))
  players.forEach(({ id }, i) => s.input(id, { c: [...counters[i]], m: 0 }))
  let k = 0
  for (let frame = 0; frame < 9000 && s.state.phase !== 'over'; frame++) {
    while (k < s.notes.length && s.notes[k].t <= s.state.t) {
      players.forEach(({ id }, i) => {
        const n = charts[i][k]
        counters[i][n.l]++
        s.input(id, { c: [...counters[i]], m: 1 << n.l })
      })
      k++
    }
    s.step(1 / 60)
  }
  expect(s.state.phase).toBe('over')
  for (const p of s.state.pl) {
    expect(p.best).toBe(s.notes.length)
    expect(p.sc).toBe(s.state.pl[0].sc)
  }
})

test('Taiko chơi được tới cuối cả khi gõ đôi và giữ nốt dài', () => {
  for (const level of ['easy', 'mid', 'hard', 'expert']) {
    const g = make(1, 0, { pad: 'taiko', level, song: 'bouncer' })
    play(g)
    expect(g.s.state.pl[0].best).toBe(g.s.notes.length)
    expect(g.s.acc(0)).toBe(100)
    expect(g.out.r).toBeTruthy()
  }
})
