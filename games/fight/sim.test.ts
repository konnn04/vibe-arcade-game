import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { COMBOS, FIGHTERS, moveOf, type MoveId } from './moves'
import { FightSim } from './sim'
const mk = (h: number, b: number): GamePlayer[] => Array.from({ length: h + b }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= h, online: true }))
const make = (h: number, b: number, o: Record<string, string> = {}, seed = 3) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}; const s = new FightSim({ players: mk(h, b), options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => (save[k] = v), end: (r) => { out.r = r } }); return { s, out, save, x: s as any } }
const go = (s: FightSim, t: number) => { for (let i = 0; i < t; i += 1 / 60) s.step(1 / 60) }
/** Hai người thật, đứng sát nhau, sẵn sàng đánh. */
const duel = (a = 0, b = 1, gap = 1.1) => {
  const g = make(2, 0); g.s.input('p0', { c: a, ok: true }); g.s.input('p1', { c: b, ok: true }); g.s.state.queue = ['p0', 'p1']; go(g.s, 3.3)
  expect(g.s.state.phase).toBe('fight'); const [f, o] = g.s.state.f; f.x = 0; o.x = gap; f.en = o.en = 100
  const n = { p0: { l: 0, h: 0, s: 0 }, p1: { l: 0, h: 0, s: 0 } } as any
  return { ...g, f, o, hold: (id: string, d = {}) => g.s.input(id, { mx: 0, my: 0, ...n[id], ...d }), tap: (id: string, k: string, d = {}) => { n[id][k]++; g.s.input(id, { mx: 0, my: 0, ...n[id], ...d }) } }
}
test('đấm liền ba cái thành combo rồi nối chiêu', () => {
  const g = duel(); let co = 0; const run = (t: number) => { for (let i = 0; i < t; i += 1 / 60) { g.s.step(1 / 60); co = Math.max(co, g.o.co) } }
  for (let i = 0; i < 3; i++) { g.tap('p0', 'l'); run(0.22) } g.tap('p0', 's'); run(0.4)
  expect(co).toBeGreaterThanOrEqual(4); expect(g.o.hp).toBeLessThan(g.o.max - 15)
})
test('đứng đỡ chặn đấm, không chặn quét chân; ngồi đỡ chặn quét, không chặn bổ xuống', () => {
  for (const [low, me, block] of [[false, { g: true }, false], [true, { g: true, my: 1 }, true]] as const) { const g = duel(); g.hold('p1', me); go(g.s, 0.05); g.tap('p0', 'h', { my: 1 }); go(g.s, 0.4); expect(g.o.hp === g.o.max, String(low)).toBe(block) }
  let g = duel(); g.hold('p1', { g: true }); go(g.s, 0.05); g.tap('p0', 'l'); go(g.s, 0.3); expect(g.o.hp).toBe(g.o.max)
  g = duel(); g.hold('p1', { g: true, my: 1 }); go(g.s, 0.05); g.tap('p0', 'h', { mx: 1 }); go(g.s, 0.6); expect(g.o.hp).toBeLessThan(g.o.max)
})
test('vật phá thế đỡ', () => { const g = duel(0, 1, 0.9); g.hold('p1', { g: true }); go(g.s, 0.05); g.tap('p0', 'l', { g: true }); go(g.s, 0.3); expect(g.o.hp).toBeLessThan(g.o.max) })
test('chiêu tốn nộ, hết nộ thì không ra', () => { const g = duel(); g.f.en = 10; g.tap('p0', 's'); go(g.s, 0.1); expect(g.f.mv).toBe(''); g.f.en = 60; g.tap('p0', 's'); go(g.s, 0.05); expect(g.f.mv).toBe('a'); expect(g.f.en).toBeLessThan(40) })
test('mọi chiêu của mọi võ sĩ đều trúng được đối thủ đứng yên', () => {
  for (let c = 0; c < FIGHTERS.length; c++) for (const id of ['a', 'b', 'sup'] as const) { const g = duel(c, 1, 1); g.tap('p0', 's', id === 'b' ? { mx: 1 } : id === 'sup' ? { my: 1 } : {}); go(g.s, id === 'sup' ? 3 : 1.9); expect(g.o.hp, FIGHTERS[c].name + ' ' + moveOf(c, id).name).toBeLessThan(g.o.max) }
})
test('60 giải toàn máy đều có người thắng, không ai ra khỏi sàn', () => {
  const win = Array(FIGHTERS.length).fill(0), use = Array(FIGHTERS.length).fill(0); let time = 0
  for (let seed = 1; seed <= 60; seed++) {
    const { s, out } = make(0, 2 + (seed % 7), { goal: '2', level: ['easy', 'mid', 'hard'][seed % 3] }, seed)
    let t = 0, was = ''
    for (; t < 1500 && !out.r; t += 1 / 60) { s.step(1 / 60); for (const f of s.state.f) if (Math.abs(f.x) > 8.5 || f.y < 0 || !Number.isFinite(f.x + f.y + f.hp)) throw new Error('lỗi vị trí ' + seed); if (s.state.phase === 'ko' && was !== 'ko') { const w = 1 - (s as any).lose; win[s.state.f[w].c]++; for (const f of s.state.f) use[f.c]++ } was = s.state.phase }
    time += t; expect(out.r, 'seed ' + seed).not.toBeNull()
  }
  console.log('fight giây/giải', (time / 60).toFixed(0), 'tỉ lệ thắng', win.map((w, i) => Math.round((w / use[i]) * 100)).join(' '))
}, 60000)
test('leo tháp: thua thì người kế vào, trùm giữ máu, lưu tầng', () => {
  let hit = 0
  for (let seed = 1; seed <= 12; seed++) { const { s, out, save } = make(0, 4, { mode: 'tower', level: 'easy' }, seed); go(s, 1200); expect(out.r).not.toBeNull(); hit = Math.max(hit, save.floor ?? 0) }
  expect(hit).toBeGreaterThan(3)
}, 60000)

/** Một người vào luyện tập, đứng sát hình nộm. */
const train = (c: number) => {
  const g = make(1, 0, { mode: 'train' }); g.s.input('p0', { c, ok: true }); go(g.s, 1.6); expect(g.s.state.phase).toBe('fight')
  const [f, o] = g.s.state.f; f.x = 0; o.x = 1.1
  const n = { l: 0, h: 0, s: 0, t: 0 }
  const press = (k: 'l' | 'h' | 's' | 't', d = {}) => { n[k]++; g.s.input('p0', { mx: 0, my: 0, ...n, ...d }) }
  const idle = () => g.s.input('p0', { mx: 0, my: 0, ...n })
  return { ...g, f, o, press, idle }
}
/** Bấm lần lượt từng đòn, chờ đòn trước trúng rồi mới bấm đòn sau. */
const perform = (g: ReturnType<typeof train>, list: MoveId[]) => {
  const run = (until: () => boolean, max = 1.5) => { for (let t = 0; t < max && !until(); t += 1 / 60) g.s.step(1 / 60) }
  for (const [i, id] of list.entries()) {
    if (id === 'air') { g.s.input('p0', { my: -1 }); run(() => g.f.st === 'air' && g.x.xs[0].vy < 0 && g.f.y < 1.8); g.press('h'); run(() => g.x.xs[0].hits > 0); g.idle(); run(() => g.f.y <= 0); continue }
    if (id === 'l1' || id === 'l2' || id === 'l3') g.press('l')
    else if (id === 'heavy') g.press('h'); else if (id === 'low') g.press('h', { my: 1 }); else if (id === 'over') g.press('h', { mx: 1 })
    else if (id === 'a') g.press('s'); else if (id === 'b') g.press('s', { mx: 1 }); else if (id === 'c') g.press('s', { mx: -1 }); else g.press('s', { my: 1 })
    run(() => g.f.mv === id); g.idle()
    if (i < list.length - 1) run(() => g.f.mv !== id || g.x.xs[0].hits > 0)
  }
  run(() => false, list.includes('sup') ? 3.2 : 2)
}
test('mọi thử thách liên hoàn đều làm được', () => {
  const bad: string[] = []
  COMBOS.forEach((list, c) => list.forEach((need, k) => {
    const g = train(c)
    // Mở đầu bằng cú đá trên không thì nhảy vào từ xa một chút
    if (need[0] === 'air') g.o.x = 1.2
    perform(g, need)
    if (!g.s.state.done.includes(k)) bad.push(`${FIGHTERS[c].name} ${need.join('>')} -> ${g.s.state.seq.join('>')}`)
    else expect(g.save[`k${c}_${k}`]).toBe(1)
  }))
  expect(bad).toEqual([])
})
test('đấu đội: đổi người kèm đá, ngoài sân hồi máu, gục thì đồng đội vào, hỗ trợ đánh được', () => {
  const g = make(2, 0, { mode: 'team', size: '3' })
  for (let n = 1; n <= 3; n++) for (const id of ['p0', 'p1']) g.s.input(id, { c: n - 1, n })
  go(g.s, 3.5); const s = g.s.state
  expect(s.phase).toBe('fight'); expect(s.team!.map((t) => t.map((m) => m.c))).toEqual([[0, 1, 2], [0, 1, 2]])
  const first = s.f[0].id; s.f[0].hp = 40; s.f[0].red = 70
  s.f[0].x = -1; s.f[1].x = 1
  g.s.input(first, { t: 1 }); go(g.s, 0.8)
  expect(s.act[0]).toBe(1); expect(s.f[0].c).toBe(1); expect(s.f[1].hp).toBeLessThan(s.f[1].max)
  go(g.s, 4); expect(s.team![0][0].hp).toBeGreaterThan(45); expect(s.team![0][0].hp).toBeLessThanOrEqual(70)
  s.as = [0, 0]; const hp = s.f[1].hp; s.f[1].x = s.f[0].x + 1.5; g.s.input(s.f[0].id, { t: 2, my: 1 }); go(g.s, 1.5); expect(s.f[1].hp).toBeLessThan(hp)
  s.f[1].hp = 0; go(g.s, 2); expect(s.phase).toBe('fight'); expect(s.act[1]).toBe(1); expect(s.f[1].hp).toBeGreaterThan(0)
})
test('đấu đội toàn máy kết thúc được với mọi số người', () => {
  for (let n = 2; n <= 8; n++) for (const size of ['2', '3']) { const { s, out } = make(0, n, { mode: 'team', size, level: 'hard' }, n); for (let t = 0; t < 600 && !out.r; t += 1 / 60) { s.step(1 / 60); for (const f of s.state.f) expect(Number.isFinite(f.x + f.y + f.hp + f.en + f.gm)).toBe(true) } expect(out.r, n + 'x' + size).not.toBeNull() }
}, 60000)
test('đội lệch người: thiếu thì máy lấp, một người một phe thì giữ cả đội', () => {
  const a = make(2, 0, { mode: 'team' }).s.state.team!
  expect(a.map((t) => new Set(t.map((m) => m.id)).size)).toEqual([1, 1])
  const b = make(3, 0, { mode: 'team' }).s.state.team!
  expect(b.flat().filter((m) => m.id[0] === '#').length).toBe(1); expect(new Set(b.flat().map((m) => m.id)).size).toBe(4)
})
test('đỡ mãi thì vỡ thế, đang bị đánh thì tốn nộ thoát ra, vật bấm đúng lúc thì thoát', () => {
  let g = duel(1, 0); g.hold('p1', { g: true }); go(g.s, 0.3); g.o.gm = 5; g.tap('p0', 'h'); go(g.s, 0.35); expect(g.o.st).toBe('stun')
  g = duel(); g.tap('p0', 'l'); go(g.s, 0.2); expect(g.o.st).toBe('stun'); g.tap('p1', 's'); go(g.s, 0.05); expect(g.o.st).not.toBe('stun'); expect(g.o.en).toBeLessThan(60)
  g = duel(0, 1, 0.9); g.tap('p1', 'l', { g: true }); g.tap('p0', 'l', { g: true }); go(g.s, 0.5); expect(g.o.hp).toBe(g.o.max); expect(g.f.hp).toBe(g.f.max)
})
test('ép sát đấm liên tục cũng không khoá được đối thủ mãi', () => {
  const g = duel(0, 1, 1); let free = 0
  for (let i = 0; i < 600; i++) { if (i % 6 === 0) g.tap('p0', 'l'); g.o.hp = g.o.max; g.f.x = g.o.x - 1; g.s.step(1 / 60); if (g.o.st === 'free' || g.o.dz > 0) free++; expect(g.o.co).toBeLessThan(14) }
  expect(free).toBeGreaterThan(60)
})
test('hướng gửi kèm lúc bấm quyết định chiêu dù cần gạt đã thả', () => {
  const mv = (ax?: number) => { const { s, f, tap } = duel(); tap('p0', 's', { ax }); go(s, 0.1); return f.mv }
  expect(mv(1)).toBe('b'); expect(mv(-1)).toBe('c'); expect(mv()).toBe('a')
})
test('dữ liệu rác không làm hỏng trận', () => {
  const g = duel()
  for (const d of [null, 5, 'x', {}, { mx: NaN, my: 1e9, l: -1, h: 1.5, s: '2', t: 1e12, c: 'length', sk: 9, cmd: 'c:99', cn: 1 }]) { g.s.input('p0', d); g.s.input('nobody', d); go(g.s, 0.2) }
  g.s.step(NaN); g.s.step(-1)
  for (const f of g.s.state.f) expect(Number.isFinite(f.x + f.y + f.hp + f.en)).toBe(true)
  const t = train(0); t.s.input('p0', { cmd: 'c:-1', cn: 1 }); t.s.input('p0', { cmd: 'dummy:zzz', cn: 2 }); t.s.input('p0', { cmd: 'c:3', cn: 3 }); go(t.s, 2); expect(t.s.state.f[0].c).toBe(3)
  t.s.input('p0', { cmd: 'end', cn: 4 }); expect(t.out.r).not.toBeNull()
})
test('thành thạo cộng dồn theo bản lưu cũ', () => {
  const g = make(2, 0, { sv: JSON.stringify({ floor: 4, x0: 100 }) }); g.s.input('p0', { c: 0, ok: true }); g.s.input('p1', { c: 1, ok: true }); go(g.s, 3.3); g.s.state.f[1].hp = 0; go(g.s, 0.1)
  expect(g.save['x' + g.s.state.f[0].c]).toBeGreaterThan(0); expect(g.save.x0).toBeGreaterThan(100)
  expect(() => make(2, 0, { sv: '{bad' })).not.toThrow()
})
test('một người, không thêm máy vẫn có đối thủ', () => { const g = make(1, 0); g.s.input('p0', { c: 2, ok: true }); go(g.s, 4); expect(g.s.state.phase).toBe('fight'); expect(g.s.state.f.length).toBe(2) })

test('máu nhiều lớp, hồi trong lớp còn lại và không tự hồi sinh', () => {
  const { s } = make(2, 0, { health: '150', layers: '3', regen: '5' })
  for (const id of ['p0', 'p1']) s.input(id, { c: 0, ok: true })
  go(s, 3.4)
  const f = s.state.f[0], layer = Math.round(FIGHTERS[0].hp * 1.5)
  expect(f.max).toBe(layer * 3)
  f.hp = layer - 3
  go(s, 2)
  expect(f.hp).toBe(layer - 3)
  go(s, 4)
  expect(f.hp).toBe(layer)
  f.hp = 0
  go(s, 0.1)
  expect(f.hp).toBe(0)
})
