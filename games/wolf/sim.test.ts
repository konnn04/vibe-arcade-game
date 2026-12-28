import { expect, test } from 'vitest'
import type { GamePlayer, GameResult, Options } from '@arcade/sdk'
import { ALL, CUSTOM, deal, isWolf, ROLES } from './rules'
import { WolfSim } from './sim'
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

test('đêm: mọi người còn sống cùng một kiểu bảng, rung giống nhau, không tiếng', () => {
  const { s, out } = make(8, 0, 5, { set: 'honloan', size: '8' })
  until(s, () => s.state.phase === 'n1')
  const shape = () => s.state.seats.map((_, i) => { const h = s.hud('p' + i) as any; return JSON.stringify([h.night.step, h.night.modes.length, h.night.p.length, h.night.dots.length, Object.keys(h).filter((k) => h[k] !== undefined).length >= 20]) })
  expect(new Set(shape()).size).toBe(1)
  expect(new Set(out.buzz.map((b) => JSON.stringify(b[1]))).size).toBe(1); expect(out.buzz).toHaveLength(8)
  out.buzz.length = 0
  // Không ai bấm thì hết giờ vẫn qua lượt
  until(s, () => s.state.phase === 'n2', 100); expect(new Set(shape()).size).toBe(1); expect(out.buzz).toHaveLength(0)
  until(s, () => s.state.phase === 'dawn', 100); expect(out.buzz).toHaveLength(8)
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
  until(s, () => s.state.phase === 'sentence'); expect(s.state.tally[0]).toBeGreaterThan(3); until(s, () => s.state.phase === 'recap'); expect(s.state.win!.team).toBe('lang')
  expect(s.state.recap!.length).toBeGreaterThan(2); until(s, () => !!out.r); expect(out.r!.next).toEqual({ leg: '1' })
  const b = make(8, 0, 9, { size: '8', series: '3' }, out.r!.carry); expect(b.s.state.match).toBe(2)
})
