import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { chart, LANES, lengthOf, LEVELS, padChart, screenPad, SONGS, stepOf, TOUR } from './songs'
import { SongClock } from './clock'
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

test('Taiko giữ đúng nhịp của bài, nốt đôi thành nốt lớn, nốt dồn không đè nốt khác', () => {
  for (const song of SONGS) for (const level of Object.values(LEVELS)) {
    const base = chart(song, level, 3), drums = padChart(song, level, 3, 'taiko'), at = `${song.id} mức ${level}`
    expect(drums.map((n) => n.t), at).toEqual([...new Set(base.map((n) => n.t))])
    drums.forEach((n, i) => { if (n.roll) expect(n.t + n.d, at).toBeLessThan(drums[i + 1]?.t ?? Infinity) })
    const reds = drums.filter((n) => !n.roll && !n.l).length / drums.length
    expect(reds, at).toBeGreaterThan(0.2); expect(reds, at).toBeLessThan(0.85)
  }
})

/** Người gõ trống: gõ mọi nốt, nốt lớn hai tay, nốt dồn gõ luân phiên. wire là độ trễ gói tin tới máy chính. */
const thump = (g: ReturnType<typeof make>, wire = () => 0, wrong = false) => {
  const s = g.s, E: { t: number; z: number }[] = [], c = [0, 0, 0, 0]
  s.notes.forEach((n, i) => { if (n.roll) for (let t = n.t + 0.02, k = 0; t < n.t + n.d; t += 0.09) E.push({ t, z: k++ % 2 }); else { const l = wrong ? n.l ^ 1 : n.l; E.push({ t: n.t, z: l + (i % 2) * 2 }); if (n.big) E.push({ t: n.t + 0.01, z: l + (1 - (i % 2)) * 2 }) } })
  // Đường truyền giữ thứ tự: gói sau không vượt gói trước
  let gate = 0, k = 0; const Q = E.sort((a, b) => a.t - b.t).map((e) => ({ ...e, at: (gate = Math.max(gate, e.t + wire())) })); s.input('p0', { c: [...c], m: 0 })
  for (let f = 0; f < 9000 && !g.out.r; f++) { while (k < Q.length && Q[k].at <= s.state.t) { c[Q[k].z]++; s.input('p0', { c: [...c], m: 1 << Q[k].z, t: Q[k].t }); k++ } s.step(1 / 60) }
}
test('Taiko chơi tới cuối ở mọi mức, gõ sai màu thì hụt', () => {
  for (const level of ['easy', 'mid', 'hard', 'expert']) {
    const g = make(1, 0, { pad: 'taiko', level, song: 'bouncer' }); thump(g)
    expect(g.s.state.pl[0].best, level).toBe(g.s.notes.filter((n) => !n.roll).length); expect(g.s.acc(0)).toBe(100); expect(g.out.r).toBeTruthy()
  }
  const g = make(1, 0, { pad: 'taiko', level: 'hard', song: 'bouncer' }); thump(g, undefined, true); expect(g.s.state.pl[0].best).toBe(0)
})
test('sóng chập chờn tới 150 ms vẫn chấm đúng giờ chạm, cả ba kiểu nút', () => {
  let k = 0; const wire = () => ((k++ * 37) % 100) / 100 * 0.15
  const g = make(1, 0, { pad: 'taiko', level: 'expert', song: 'santa' }); thump(g, wire); expect(g.s.acc(0)).toBe(100)
  for (const pad of ['mat', 'lane']) {
    const q = make(1, 0, { pad, level: 'mid', song: 'still' }), c = Array(9).fill(0), E = q.s.notes.flatMap((n) => { const w = wire(); return [{ t: n.t, at: n.t + w, l: n.l, on: true }, { t: n.t + Math.max(n.d, 0.06), at: n.t + Math.max(n.d, 0.06) + w, l: n.l, on: false }] }).sort((a, b) => a.at - b.at); let m = 0, i = 0
    q.s.input('p0', { c: [...c], m: 0 }); for (let f = 0; f < 9000 && !q.out.r; f++) { while (i < E.length && E[i].at <= q.s.state.t) { const e = E[i++]; if (e.on) { c[e.l]++; m |= 1 << e.l } else m &= ~(1 << e.l); q.s.input('p0', { c: [...c], m, t: e.t }) } q.s.step(1 / 60) }
    expect(q.s.state.pl[0].h[3], pad).toBeLessThan(2); expect(q.s.acc(0), pad).toBeGreaterThan(97)
  }
})
test('đồng hồ nhạc trên điện thoại không giật khi gói tin tới sớm muộn', () => {
  const c = new SongClock(); let last = -9, worst = 0, seed = 1
  const Q = Array.from({ length: 80 }, (_, i) => { seed = (seed * 16807) % 2147483647; return { t: i / 4, at: i / 4 + 0.01 + (seed % 100) / 100 * 0.12 } }); let k = 0
  for (let now = 0; now < 19; now += 1 / 60) { while (k < Q.length && Q[k].at <= now) c.hear(Q[k++].t, now); const t = c.at(now); if (now > 4) { expect(t).toBeGreaterThan(last); worst = Math.max(worst, Math.abs(t - last - 1 / 60)); expect(Math.abs(t - now)).toBeLessThan(0.06) } last = t }
  expect(worst).toBeLessThan(0.002)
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
  const charts = pads.map((pad) => padChart(s.S, s.cfg.lvl, 0, pad)), k = [0, 0, 0]
  const counters = players.map(() => Array(9).fill(0))
  players.forEach(({ id }, i) => s.input(id, { c: [...counters[i]], m: 0 }))
  for (let frame = 0; frame < 9000 && s.state.phase !== 'over'; frame++) {
    players.forEach(({ id }, i) => {
      while (k[i] < charts[i].length && charts[i][k[i]].t <= s.state.t) {
        const n = charts[i][k[i]++]; counters[i][n.l]++
        s.input(id, { c: [...counters[i]], m: 1 << n.l })
      }
    })
    s.step(1 / 60)
  }
  expect(s.state.phase).toBe('over')
  s.state.pl.forEach((p, i) => { expect(p.best).toBe(charts[i].filter((n) => !n.roll).length); expect(p.h[3]).toBe(0) })
})
