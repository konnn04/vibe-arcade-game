import { expect, test } from 'vitest'
import type { GamePlayer, GameResult } from '@arcade/sdk'
import { C, GW, MAPS, SPAWN, STAGES, unfold } from './maps'
import { BombSim } from './sim'
const make = (n: number, bots: boolean, o: Record<string, string> = {}, seed = 3) => { const out: { r: GameResult | null } = { r: null }, save: Record<string, number> = {}, P: GamePlayer[] = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: bots, online: true })); return { out, save, s: new BombSim({ players: P, options: o, seed, vibrate() {}, sound() {}, setSave: (k, v) => { save[k] = v }, end: (r) => { out.r = r } }) } }
const go = (s: BombSim, t: number) => { for (let i = 0; i < t * 60; i++) s.step(1 / 60) }
/** Sàn trống, đang đánh, không ai được miễn. */
const arena = (n = 2, o = {}) => { const g = make(n, false, o), s = g.s.state; s.phase = 'play'; s.t = 0; s.g.fill(0); s.p.forEach((p, i) => { p.inv = 0; p.x = 2 + i * 6; p.y = 5 }); return { ...g, p: s.p } }
const I = (d: any = {}) => ({ mx: 0, my: 0, b: 0, k: 0, ...d })

test.each(MAPS.map((m, i) => [m.name, i] as const))('sàn %s: mọi chỗ xuất phát thông với nhau khi phá hết thùng', (_, i) => {
  const { s } = make(8, false, { map: String(i) }), g = s.state.g, seen = new Set([0]), q = [0]; expect(MAPS[i].q.every((r) => r.length === 8)).toBe(true); expect(unfold(MAPS[i]).every((v) => v !== undefined)).toBe(true)
  while (q.length) { const c = q.pop()!, x = c % GW; for (const [ok, n] of [[x < 14, c + 1], [x > 0, c - 1], [true, c + GW], [true, c - GW]] as [boolean, number][]) if (ok && n >= 0 && n < g.length && g[n] !== C.wall && !seen.has(n)) { seen.add(n); q.push(n) } }
  for (const [x, y] of SPAWN) expect(seen.has(y * GW + x), `${x},${y}`).toBe(true)
})
test('bom nổ chữ thập, dừng ở tường, phá thùng đầu tiên', () => { const { s } = arena(), g = s.state.g; g[5 * GW + 4] = C.wall; g[3 * GW + 2] = C.crate; g[2 * GW + 2] = C.crate; s.state.p[0].r = 5; s.state.p[0].kim = 0; s.input('p0', I({ b: 1 })); go(s, 2.7); expect(g[3 * GW + 2]).toBe(C.free); expect(g[2 * GW + 2]).toBe(C.crate); const w = s.state.fl.map((f) => f[0]); expect(w).toContain(5 * GW + 3); expect(w).not.toContain(5 * GW + 5); expect(s.state.p[0].bub).toBeGreaterThan(0) })
test('hai bom cạnh nhau nổ dây chuyền', () => { const { s } = arena(); s.state.b.push({ id: 900, x: 6, y: 1, t: 0.1, own: '', r: 3 }, { id: 901, x: 8, y: 1, t: 9, own: '', r: 1 }); go(s, 0.2); expect(s.state.b.length).toBe(0) })
test('mắc bóng: bạn chạm thì thoát, địch chạm thì thua, kim chọc tự thoát', () => {
  const t = arena(2, { mode: 'team' }); t.p[1].team = 0; (t.s as any).trap(t.p[0], ''); expect(t.p[0].bub).toBe(5); t.p[1].x = 2.4; go(t.s, 0.1); expect(t.p[0].bub).toBe(0); expect(t.p[0].alive).toBe(true)
  const f = arena(); (f.s as any).trap(f.p[0], 'p1'); f.p[1].x = 2.4; go(f.s, 0.1); expect(f.p[0].alive).toBe(false); expect(f.s.state.wins).toEqual([0, 1])
  const k = arena(); (k.s as any).trap(k.p[0], ''); k.s.input('p0', I({ k: 1 })); go(k.s, 0.1); expect(k.p[0].bub).toBe(0); expect(k.p[0].kim).toBe(0)
})
test('đi lệch hàng vẫn tự trượt vào lối', () => { const { s, p } = arena(), g = s.state.g; g[5 * GW + 3] = C.wall; p[0].x = 2; p[0].y = 5.3; s.input('p0', I({ mx: 1 })); go(s, 1); expect(p[0].x).toBeGreaterThan(3); expect(Math.round(p[0].y)).toBe(6) })
test('đá bom trượt tới vật cản, đẩy được thùng gỗ', () => { const { s, p } = arena(), g = s.state.g; p[0].kick = true; s.state.b.push({ id: 900, x: 4, y: 5, t: 9, own: '', r: 1 }); p[1].y = 0; s.input('p0', I({ mx: 1 })); go(s, 2.5); expect(s.state.b[0].x).toBeGreaterThan(8); const a = arena(); a.s.state.g[5 * GW + 3] = C.push; a.s.input('p0', I({ mx: 1 })); go(a.s, 0.4); expect(a.s.state.g[5 * GW + 4]).toBe(C.push); void g })
test.each([['ffa', 4], ['ffa', 8], ['team', 6]] as const)('máy đấu hết trận %s %i người', (mode, n) => { const { s, out } = make(n, true, { mode, need: '3' }, n); let t = 0; for (; t < 3600 * 40 && !out.r; t++) { s.step(1 / 60); for (const p of s.state.p) if (!Number.isFinite(p.x + p.y)) throw new Error('NaN') } console.log(mode, n, 'ván', s.state.round, 'giây/ván', (t / 60 / s.state.round).toFixed(0), JSON.stringify(s.state.kills)); expect(out.r).not.toBeNull() }, 60000)
test('hợp sức: máy qua hết hai mươi ải', () => { const { s, out, save } = make(4, true, { mode: 'coop', level: 'hard' }, 7), L: Record<number, number> = {}; let t = 0; for (; t < 3600 * 60 && !out.r; t++) { if (s.state.lives < 3) { L[s.state.stage] = (L[s.state.stage] ?? 0) + 1; s.state.lives = 3 } s.step(1 / 60) } console.log('hợp sức', (t / 3600).toFixed(1), 'phút, tới', s.state.stage, 'mất', JSON.stringify(L)); expect(save.f).toBe(STAGES) }, 90000)
