import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import bank from './bank.json'
import { comp } from './comp'
import { chordTones, frets, INST, inScale, KIT, PROG, snap, SONGS, SPEC, TUNE } from './music'
import { BandSim, type Snd } from './sim'
import { rng } from '@arcade/sdk'
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 3) => { const q: { r: GameResult | null } = { r: null }, s = new BandSim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave() {}, end: (r) => (q.r = r) }), snd: Snd[] = []; s.out = (x) => snd.push(x); return { q, s, snd, run: (sec: number, f?: () => void) => { for (let i = 0; i < sec * 60; i++) { if (f && i % 6 === 0) f(); s.step(1 / 60) } } } }
let id = 1000
const cmd = (k: string, v: any = 0) => [++id, k, v, 0], ons = (l: Snd[]) => l.filter((x) => x.k === 'on') as Extract<Snd, { k: 'on' }>[]

test('bài mẫu: đủ hợp âm, nốt nằm trong thang âm, đủ số phách', () => {
  for (const s of SONGS) { expect(s.mel.length, s.id).toBeGreaterThan(10); const out = s.mel.filter((n) => !inScale(n[2], s.key, s.mode)); expect(out, s.id).toEqual([]); expect(Math.abs(s.len / s.cb - s.c.length) < 1 || (s.len / s.cb) % s.c.length === 0 || s.c.length === 1, `${s.id} ${s.len}/${s.cb} ${s.c.length}`).toBe(true) }
})
test('hợp âm guitar bấm được và đúng nốt; khoá thang âm luôn trả nốt trong thang', () => {
  for (const p of Object.values(PROG)) for (const c of p.c) for (let k = 0; k < 12; k++) { const f = frets(c, k), t = chordTones(c, k); expect(f.filter((x) => x >= 0).length).toBeGreaterThan(2); f.forEach((x, i) => { if (x >= 0) { expect(t).toContain((TUNE[i] + x) % 12); expect(x).toBeLessThan(10) } }) }
  for (let m = 30; m < 90; m++) for (const mo of ['major', 'minor', 'bac', 'nam'] as const) { const q = snap(m, 5, mo); expect(inScale(q, 5, mo)).toBe(true); expect(Math.abs(q - m)).toBeLessThan(3) }
})
test('mẫu âm phủ kín tầm của mọi nhạc cụ', () => {
  const B = bank as unknown as Record<string, [number | string][]>, of: Record<string, string> = { nhi: 'erhu', sao: 'dizi' }
  for (const i of INST) { const S = SPEC[i]; if (S.kind === 'kit') { for (const p of KIT[i as 'drums']) for (const n of p.s) expect(B[i].some((x) => x[0] === n), n).toBe(true); continue } for (const f of i === 'organ' ? ['organ', 'organ2', 'organ3'] : [of[i] ?? i]) for (let m = S.lo; m <= S.hi; m++) expect(Math.min(...B[f].map((x) => Math.abs((x[0] as number) - m))), `${f} ${m}`).toBeLessThan(i === 'bass' ? 12 : 8.2) }
})
test('nốt người chơi phát ngay trong input, nhấc tay thì nhả; gói lặp lại không kêu hai lần', () => {
  const g = make(1, 0); g.run(0.2); g.snd.length = 0; const s = g.s
  s.input('p0', { i: 'piano', v: [[501, 60, 0.8, 0, 0], [502, 64, 0.8, 0, 0], [503, 67, 0.8, 0, 0]] }); expect(ons(g.snd).map((x) => x.m)).toEqual([60, 64, 67]); expect(ons(g.snd).every((x) => x.t === 0)).toBe(true)
  s.input('p0', { i: 'piano', v: [[501, 60, 0.8, 0, 50], [502, 64, 0.8, 0, 50]] }); expect(ons(g.snd).length).toBe(3); expect(g.snd.filter((x) => x.k === 'off').length).toBe(1)
  s.input('p0', { i: 'piano', v: [], h: [[504, 72, 0.5, 0]] }); s.input('p0', { i: 'piano', v: [], h: [[504, 72, 0.5, 30]] }); expect(ons(g.snd).length).toBe(4); expect(s.state.pl[0].h).toBeDefined()
})
test('mất mạng khi đang giữ: tự nhả sau 0,7 giây; nối lại thì ngân tiếp êm; đánh cũ không dội', () => {
  const g = make(1, 0), s = g.s; s.input('p0', { i: 'piano', v: [], c: [cmd('inst', 'violin')] }); s.input('p0', { i: 'violin', v: [[900, 69, 0.8, 0, 0]] }); g.run(1); expect(g.snd.some((x) => x.k === 'off')).toBe(true); expect(s.state.pl[0].h).toEqual([])
  g.snd.length = 0; s.input('p0', { i: 'violin', v: [[900, 69, 0.8, 0, 1500]] }); expect(ons(g.snd)[0].soft).toBe(1); s.input('p0', { i: 'violin', v: [], h: [[950, 70, 0.8, 3000]] }); expect(ons(g.snd).length).toBe(1)
  for (const bad of [null, 5, 'x', {}, { v: 7, h: {}, c: 'a' }, { i: 'violin', v: [null, [NaN, 1], ['a']], h: [[1e20, -5, 9, 0]], c: [[1e14, 'inst', 'rm', 0]] }]) s.input('p0', bad); g.run(0.2); expect(s.state.pl[0].i).toBe('violin')
})
test('vòng lặp: thu hai ô rồi tự chạy, tắt được, xoá được; băng ghi phát lại đủ nốt', () => {
  const g = make(1, 0), s = g.s; let n = 5000; s.input('p0', { i: 'piano', v: [], c: [cmd('tape', 'rec'), cmd('loop', 2)] }); let k = 0; g.run(9, () => { if (s.state.pl[0].rec === 2 && k++ % 5 === 0) s.input('p0', { i: 'piano', v: [], h: [[++n, 60 + (k % 12), 0.8, 0]] }) })
  expect(s.state.pl[0].loops).toHaveLength(1); g.snd.length = 0; g.run(6); const a = ons(g.snd).filter((x) => x.p === 0).length; expect(a).toBeGreaterThan(6); expect(ons(g.snd).every((x) => x.t > 0)).toBe(true)
  s.input('p0', { i: 'piano', v: [], c: [cmd('lmute', 0)] }); g.run(0.3); g.snd.length = 0; g.run(3); expect(ons(g.snd)).toHaveLength(0)
  s.input('p0', { i: 'piano', v: [], c: [cmd('ldel', 0), cmd('tape', 'stop'), cmd('tape', 'play')] }); expect(s.state.tape).toBe('play'); g.run(16); expect(ons(g.snd).length).toBeGreaterThan(a); g.run(12); expect(s.state.tape).toBe('off')
})
test('toàn máy chơi ở mọi bối cảnh, mọi kiểu nhịp, vài seed; máy đệm đúng thang âm; kết thúc có bảng vui', () => {
  for (const place of ['dinh', 'cafe', 'lights', 'river', 'studio']) for (const groove of ['none', 'pop', 'dan']) for (const seed of [1, 7]) { const g = make(0, 6, { place, groove }, seed); g.run(24); const l = ons(g.snd); expect(l.length, place + groove).toBeGreaterThan(150); expect(new Set(l.map((x) => x.p)).size).toBeGreaterThan(5); expect(JSON.stringify(g.s.snapshot()).length).toBeLessThan(9000) }
  for (const i of INST) for (const sig of [3, 4] as const) for (const style of ['ballad', 'pop', 'funk', 'bossa', 'dan']) { const mem = { m: 0 }; for (let bar = 0; bar < 8; bar++) for (const h of comp(i, { style, sig, key: 0, mode: 'major', chord: () => ({ r: 0, q: 'M' }), bar, lvl: 2, r: rng(bar), mem })) { expect(h.b).toBeLessThan(sig); if (SPEC[i].kind !== 'kit') expect(inScale(h.m, 0, 'major'), i + h.m).toBe(true) } }
  const g = make(2, 1), s = g.s; for (const q of SONGS) { s.input('p0', { v: [], c: [cmd('song', q.id)] }); g.run(4); expect(s.state.song).toBe(q.id) } s.input('p1', { v: [], c: [cmd('end')] }); expect(s.state.phase).toBe('play'); s.input('p0', { v: [], c: [cmd('end')] }); g.run(6); expect(g.q.r!.rows.map((r) => r.rank)).toEqual([1, 1, 1])
})
