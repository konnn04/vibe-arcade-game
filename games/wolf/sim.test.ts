import { expect, test } from 'vitest'
import type { GamePlayer, GameResult, Options } from '@arcade/sdk'
import { ALL, CUSTOM, deal, checkDeck, isWolf, ROLES } from './rules'
import { fallAt, WolfSim } from './sim'
import { rng } from '@arcade/sdk'

const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
const make = (humans: number, bots: number, seed = 1, o: Options = {}, carry?: string) => {
  const out: { r: GameResult | null; save: string[]; buzz: [string, unknown][] } = { r: null, save: [], buzz: [] }
  const s = new WolfSim({ players: mk(humans, bots), options: o, seed, carry, vibrate(id, p) { out.buzz.push([id, p]) }, sound() { throw new Error('không được kêu theo người') }, setSave(k) { out.save.push(k) }, end: (r) => { out.r = r } })
  return { s, out }
}
const until = (s: WolfSim, f: () => boolean, max = 3000, dt = 0.25) => { for (let t = 0; t < max && !f(); t += dt) s.step(dt) }

test('mọi bộ vai, 5 tới 16 người, đều chơi hết và đúng phe thắng', () => {
  const rows: string[] = []
  for (const set of ['coban', 'roinao', 'honloan', 'tuy']) for (const n of [5, 6, 7, 8, 9, 10, 11, 12, 14, 16]) {
    const win: Record<string, number> = {}; let days = 0, total = 200
    if (set === 'tuy' && n % 2) continue
    for (let seed = 1; seed <= total; seed++) {
      const all = set === 'tuy' ? Object.fromEntries(CUSTOM.map((r) => ['r_' + r, seed % 3 || r.length % 2 ? '1' : '0'])) : {}
      const { s, out } = make(0, Math.min(n, 4), seed * 7 + n, { set, size: String(n), events: seed % 4 === 0 ? 'on' : 'off', vote: seed % 5 === 0 ? 'secret' : 'open', reveal: seed % 6 === 0 ? 'off' : 'on', tie: seed % 2 ? 'none' : 'draw', ...all })
      until(s, () => !!out.r)
      expect(out.r, `${set} ${n} seed ${seed} ${s.state.phase} ngày ${s.state.day}`).not.toBeNull()
      expect(s.state.seats).toHaveLength(n); days += s.state.day; win[s.state.win!.team] = (win[s.state.win!.team] ?? 0) + 1
    }
    const pc = (k: string) => Math.round(((win[k] ?? 0) / total) * 100)
    rows.push(`${set.padEnd(8)} ${String(n).padStart(2)} | làng ${pc('lang')}% sói ${pc('soi')}% riêng ${pc('rieng')}% đôi ${pc('yeu')}% hoà ${pc('hoa')}% | ${(days / total).toFixed(1)} ngày`)
  }
  console.log(rows.join('\n'))
}, 120000)

test('chia vai: đủ người, số sói đúng, vai tự chọn được giữ', () => {
  for (let n = 5; n <= 16; n++) for (const set of ['coban', 'roinao', 'honloan']) for (let k = 0; k < 20; k++) {
    const d = deal({ set }, n, rng(n * 100 + k)); expect(d).toHaveLength(n)
    const bad = d.filter((r) => ROLES[r].camp === 'soi').length; expect(bad).toBeGreaterThan(0); expect(bad).toBeLessThan(n / 2); expect(d.some(isWolf)).toBe(true)
  }
  const d = deal({ set: 'tuy', wolves: '3', r_soicon: '1', r_khung: '1', r_tientri: '1' }, 10, rng(3))
  expect(d.filter(isWolf)).toHaveLength(3); for (const r of ['soicon', 'khung', 'tientri'] as const) expect(d).toContain(r)
  expect(ALL.length).toBeGreaterThanOrEqual(16)
})

test('không lộ vai: hình chung và tay cầm người khác không đổi dù đổi vai', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { s } = make(3, 5, seed, { set: seed % 2 ? 'honloan' : 'roinao', size: '10' })
    for (const phase of ['intro', 'n1', 'n2', 'talk', 'verdict'] as const) {
      until(s, () => s.state.phase === phase || s.state.phase === 'recap', 600)
      if (s.state.phase === 'recap') break
      const me = [0, 1, 2].find((i) => s.state.seats[i].alive && s.roles[i] === 'dan'), hidden = s.state.seats.flatMap((q, i) => (i !== me && q.alive && !q.role ? [i] : []))
      const snap = JSON.stringify(s.snapshot()), pad = me === undefined ? '' : JSON.stringify(s.hud('p' + me)), keep = [...s.roles]
      expect(s.snapshot().recap).toBeNull(); expect(s.snapshot().scores).toBeNull()
      const rotated = hidden.map((i) => keep[i]); rotated.push(rotated.shift()!); hidden.forEach((i, k) => (s.roles[i] = rotated[k]))
      expect(JSON.stringify(s.snapshot()), phase).toBe(snap); if (me !== undefined) expect(JSON.stringify(s.hud('p' + me)), phase).toBe(pad)
      s.roles = keep
    }
  }
})

test('đêm: ai có việc thì máy rung ba nhịp, người không có phép ngủ, xong hết việc là qua lượt', () => {
  const { s, out } = make(8, 0, 5, { set: 'honloan', size: '8' })
  until(s, () => s.state.phase === 'n1')
  const jobs = () => s.state.seats.map((_, i) => { const t = (s.hud('p' + i) as any).night.task; expect(t.ask).toBeTruthy(); expect(t.why).toBeTruthy(); expect(t.ban).toHaveLength(8); return t.k as string })
  const busy = jobs().flatMap((k, i) => (k === 'act' ? ['p' + i] : [])); expect(busy.length).toBeGreaterThan(0); expect(busy.length).toBeLessThan(8)
  const buzzed = () => out.buzz.filter((b) => Array.isArray(b[1])).map((b) => b[0]).sort(); expect(buzzed()).toEqual(busy.sort())
  out.buzz.length = 0; until(s, () => s.state.phase === 'n2', 100); expect(buzzed()).toEqual(jobs().flatMap((k, i) => (k === 'act' ? ['p' + i] : [])).sort())
  for (let i = 0; i < 8; i++) expect((s.hud('p' + i) as any).letters.filter((l: any) => l.d === 1).length).toBeGreaterThan(0)
  until(s, () => s.state.phase === 'dawn', 100)
})

test('thước đo bộ bài: bộ sẵn thì cân, lệch thì báo đúng phe', () => {
  for (const size of ['6', '8', '10', '12']) for (const set of ['coban', 'roinao', 'honloan']) expect(checkDeck({ set, size }, 4).tone).toBe('ok')
  const own = (o: object) => checkDeck({ set: 'tuy', size: '8', ...o } as any, 4)
  expect(own({ wolves: '1', r_tientri: '1', r_baove: '1', r_phuthuy: '1', r_thosan: '1' }).verdict).toBe('Dân quá mạnh')
  expect(own({ wolves: '4' }).verdict).toBe('Sói quá mạnh')
})

test('người thật không làm gì vẫn hết trận; rớt mạng thì máy chơi thay; dữ liệu rác bỏ qua', () => {
  const junk = [null, 5, 'a', [], {}, { a: 'night', p: 'x', m: 9 }, { a: 'night', p: [NaN, 1e9] }, { a: 'say', s: 'khong', t: -1 }, { a: 'say', s: '__proto__' }, { a: 'say', s: 'role', r: 'toString' }, { a: 'vote', v: 99 }, { a: 'judge', v: 'x' }, { a: 'shoot', v: -5 }, { a: 'note', t: 1.5, v: 7 }, { a: 'chat', v: 1e9 }, { a: 'skip' }, { a: 'more' }, { a: 'mayor' }, { a: 'ready' }]
  for (let seed = 1; seed <= 6; seed++) {
    const { s, out } = make(6, 2, seed, { set: 'honloan' })
    for (let t = 0, i = 0; t < 4000 && !out.r; t += 0.25, i++) {
      s.step(0.25); const d = junk[i % junk.length]
      s.input('p' + (i % 7), d && typeof d === 'object' && !Array.isArray(d) ? { ...d, k: s.state.seq } : d)
      if (i === 100) s.setOnline('p1', false); if (i === 300) s.setOnline('p1', true)
      if (i % 40 === 0) { JSON.stringify(s.hud('p1')); JSON.stringify(s.snapshot()) }
    }
    expect(out.r, 'seed ' + seed).not.toBeNull()
  }
  expect(make(1, 0).s.hud('la')).toBeNull()
})

test('lệnh người chơi: khai, đề cử, treo, Thợ Săn bắn, Lý Trưởng, giải nhiều ván', () => {
  const { s, out } = make(8, 0, 2, { size: '8', series: '3', set: 'tuy', r_thosan: '1', r_lytruong: '1', r_tientri: '0', r_baove: '0', r_phuthuy: '0', wolves: '1' })
  const id = (r: string) => s.roles.indexOf(r as any), send = (i: number, d: object) => s.input('p' + i, { ...d, k: s.state.seq })
  const wolf = s.roles.findIndex(isWolf), hunter = id('thosan'), mayor = id('lytruong')
  until(s, () => s.state.phase === 'n1'); const prey = s.roles.findIndex((r, i) => r === 'dan' && i !== wolf); send(wolf, { a: 'night', p: [hunter, prey], ok: true })
  until(s, () => s.state.phase === 'words'); expect(s.state.fallen).toEqual([hunter]); expect((s.hud('p' + hunter) as any).shoot).toBe(-1)
  send(hunter, { a: 'shoot', v: prey }); until(s, () => s.state.phase === 'talk'); expect(s.state.seats[prey].alive).toBe(false); expect(s.state.seats[hunter].role).toBe('thosan')
  send(mayor, { a: 'mayor' }); expect(s.state.seats[mayor].mayor).toBe(true); send(mayor, { a: 'say', s: 'nghi', t: wolf }); expect(s.state.claims.some((c) => c.by === mayor && c.t === wolf)).toBe(true)
  for (const i of s.alive()) send(i, { a: 'skip' })
  until(s, () => s.state.phase === 'name'); for (const i of s.alive()) send(i, { a: 'vote', v: i === wolf ? -1 : wolf })
  until(s, () => s.state.phase === 'verdict'); for (const i of s.alive()) if (i !== wolf) send(i, { a: 'judge', v: 1 })
  until(s, () => s.state.phase === 'sentence'); expect(s.state.dur).toBeGreaterThanOrEqual(12); expect(s.state.tally[0]).toBeGreaterThan(3); until(s, () => s.state.phase === 'recap'); expect(s.state.win!.team).toBe('lang')
  expect(s.state.recap!.length).toBeGreaterThan(2); until(s, () => !!out.r); expect(out.r!.next).toEqual({ leg: '1' })
  const b = make(8, 0, 9, { size: '8', series: '3' }, out.r!.carry); expect(b.s.state.match).toBe(2)
})

test('đêm: chọn sai người thì bị bỏ, thiếu người thì chưa xong, sát nhân giết đúng người đã chọn', () => {
  const { s } = make(8, 0, 4, { size: '8', set: 'tuy', r_satnhan: '1', r_tientri: '1', r_ongdo: '1', r_baove: '0', r_phuthuy: '0', wolves: '1' })
  const id = (r: string) => s.roles.indexOf(r as any), send = (i: number, d: object) => s.input('p' + i, { ...d, k: s.state.seq }), night = (i: number) => (s.hud('p' + i) as any).night
  until(s, () => s.state.phase === 'n1')
  const seer = id('tientri'), old = id('ongdo'), sk = id('satnhan'), wolf = s.roles.findIndex(isWolf), prey = id('dan')
  send(seer, { a: 'night', p: [seer], ok: true }); expect(night(seer).ok).toBe(false); send(seer, { a: 'night', p: [wolf], ok: true }); expect(night(seer).ok).toBe(true)
  send(old, { a: 'night', p: [wolf], ok: true }); expect(night(old).ok).toBe(false); send(old, { a: 'night', p: [wolf, wolf], ok: true }); expect(night(old).ok).toBe(false); send(old, { a: 'night', p: [wolf, prey], ok: true }); expect(night(old).ok).toBe(true)
  send(sk, { a: 'night', p: [prey], ok: true }); s.step(0.1); expect(s.state.total).toBe(8)
  until(s, () => s.state.phase === 'n2'); const news = (s.hud('p' + seer) as any).letters.at(-1); expect(news.big).toBe('LÀ SÓI!'); expect(news.who).toEqual([wolf])
  until(s, () => s.state.phase === 'dawn'); expect(s.state.fallen).toContain(prey)
  expect(s.state.causes[s.state.fallen.indexOf(prey)]).toBe('knife')
  expect(s.state.dur).toBeGreaterThanOrEqual(9)
  // Điện thoại không báo trước màn hình
  expect((s.hud('p' + prey) as any).alive).toBe(true); expect((s.hud('p' + prey) as any).death).toBeUndefined()
  expect((s.hud('p' + prey) as any).line).toBe('')
  for (const [k, id] of s.state.fallen.entries()) {
    const at = fallAt(s.state.fallen.length, s.state.dur, k)
    until(s, () => s.state.t >= at + 2)
    expect((s.hud('p' + id) as any).alive).toBe(true)
    until(s, () => s.state.t >= at + 3)
    expect((s.hud('p' + id) as any).alive).toBe(false)
  }
  until(s, () => s.state.phase === 'words'); expect((s.hud('p' + prey) as any).alive).toBe(false); expect((s.hud('p' + prey) as any).death.why).toBeTruthy()
})

test('người chết cược và hù được, trúng thì có điểm; hướng dẫn mở đầu bỏ qua được', () => {
  const s = new WolfSim({ players: mk(6, 0), options: { size: '12' }, seed: 4, vibrate() {}, sound() {}, setSave() {}, end() {} }, true)
  expect(s.state.phase).toBe('guide'); const send = (i: number, d: object) => s.input('p' + i, { ...d, k: s.state.seq })
  s.step(1.2); for (let i = 0; i < 4; i++) send(i, { a: 'skip' }); s.step(0.1); expect(s.state.phase).toBe('intro')
  until(s, () => s.state.phase === 'talk' && s.state.seats.slice(0, 6).some((q) => !q.alive) || s.state.phase === 'recap', 900)
  const g = s.state.seats.slice(0, 6).findIndex((q) => !q.alive); expect(g).toBeGreaterThanOrEqual(0)
  expect((s.hud('p' + g) as any).bet.on).toBe('day'); send(g, { a: 'bet', v: -1 }); expect((s.hud('p' + g) as any).bet.t).toBe(-1); send(g, { a: 'boo' }); expect(s.state.ev.some((e) => e.k === 'boo')).toBe(true)
  const d = s.state.day; until(s, () => s.state.day > d || s.state.phase === 'recap', 400); expect(typeof (s.hud('p' + g) as any).bet.won).toBe('boolean')
})
