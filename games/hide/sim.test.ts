import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { HIDET, KINDS, KNO } from './kit'
import { kindsOf, MAPS } from './maps'
import { HideSim } from './sim'
import { deal, navOf, World } from './world'

function make(options: Options, n = 2, bots = 0, seed = 7) {
  const out: { end?: any } = {}
  const s = new HideSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'Người' + i, color: '#fff', bot: i >= n, online: true })), seed, setSave() {}, end: (r: any) => { out.end = r }, vibrate() {}, sound() {} } as unknown as HostCtx)
  return { s, out, run: (sec: number) => { for (let i = 0; i < sec * 60 && !out.end; i++) s.step(1 / 60) } }
}
/** Bốn người thật đứng yên, đã vào lúc săn. */
function field(o: Options = {}, seed = 7) { const g = make({ hs: '1', map: '3', ...o }, 4, 0, seed); g.run(HIDET + 0.1); const s = g.s, h = s.state.h[0], hid = s.state.who.filter((w) => w.ro); return { ...g, s, h, hid } }
/** Đưa thợ săn tới đứng nhìn một điểm từ cách hai mét rưỡi. */
function face(s: HideSim, x: number, y: number, z: number) { const h = s.state.h[0], q = s.me[h.i]; for (let a = 0; a < 6.28; a += 0.2) { const X = x - Math.sin(a) * 2.2, Z = z - Math.cos(a) * 2.2, f = s.W.floor(X, y + 0.4, Z), cov = s.all.filter((o) => Math.hypot(o.x - x, o.z - z) > 0.05 && Math.abs(o.x - (X + x) / 2) < 1.2 && Math.abs(o.z - (Z + z) / 2) < 1.2).some((o) => Math.abs((o.x - X) * Math.cos(a) - (o.z - Z) * Math.sin(a)) < KINDS[o.k].r + 0.35); if (!cov && !s.W.hit(X, f + 0.05, Z, 1.6) && s.W.sees(X, f + 1.42, Z, x, y + 0.3, z)) { Object.assign(q, { x: X, y: f, z: Z, vx: 0, vz: 0 }); s.input(s.state.who[h.i].id, { sp: h.sp, y: a, p: Math.atan2(y - f - 1.42, 2.2) }); return true } } return false }

test('sáu bản đồ đủ loại đồ, đồ không kẹt tường, chỗ nào cũng tới được', () => {
  expect(MAPS.length).toBeGreaterThanOrEqual(5)
  MAPS.forEach((m, i) => {
    for (const s of m.spot) for (const k of s.k) expect(k in KNO, m.id + ' ' + k).toBe(true); expect(kindsOf(m).length, m.id).toBeGreaterThanOrEqual(18); const N = navOf(i), w = new World(m); expect(N.main.length / N.x.length, m.id).toBeGreaterThan(0.85)
    for (const seed of [1, 2, 3, 4]) { const l = deal(i, seed); expect(l.length, m.id).toBeGreaterThan(95); expect(new Set(l.map((o) => o.k)).size, m.id).toBeGreaterThanOrEqual(18); for (const o of l) expect(w.hit(o.x, o.y + 0.03, o.z, KINDS[o.k].h * 0.85, KINDS[o.k].r * 0.9, true), `${m.id} ${KINDS[o.k].id} ${o.x} ${o.z}`).toBeNull() }
  })
})
test('nhập đồ: chỉ hình có ở gần, máu và tốc độ theo cỡ, lúc săn thì đổi có hạn', () => {
  const { s, run } = make({ hs: '1', map: '0' }, 4); run(0.1); const w = s.state.who.find((q) => q.ro)!, q = s.me[w.i], real = s.all.filter((o) => !s.fakeId(o.id)), a = real.find((o) => KINDS[o.k].id === 'ghe')!, big = real.find((o) => KINDS[o.k].id === 'bao')!; s.input(w.id, {}); let m = 0
  const at = (o: typeof a) => Object.assign(q, { x: o.x + 0.7, y: o.y, z: o.z + 0.7 }), go = (k: number) => { s.input(w.id, { m: ++m, mk: k }); run(0.05) }
  at(a); const missing = KINDS.findIndex((K) => !real.some((o) => KINDS[o.k].id === K.id)); go(missing * 8); expect(q.o).toBeNull(); go(a.k * 8 + a.c); expect(q.o!.k).toBe(a.k); const small = q.max; at(big); go(big.k * 8 + big.c); expect(q.o!.k).toBe(big.k); expect(q.max).toBeGreaterThan(small); expect(KINDS[big.k].spd).toBeLessThan(KINDS[a.k].spd)
  run(HIDET); expect(s.state.phase).toBe('hunt'); const left = q.morph; let last = q.o!.k; for (let i = 0; i < 12; i++) { const o = real[i * 7]; at(o); go(o.k * 8 + o.c); if (q.o) last = q.o.k } expect(q.morph).toBe(0); expect(left).toBe(3); expect(last).toBe(q.o!.k)
})
test('thợ săn: bắn nhầm đồ thật mất cọc và nóng ống, bắn đúng thì bắt được', () => {
  const g = field(), { s, h, hid } = g, id = s.state.who[h.i].id, v = s.me[hid[0].i].o!, real = s.all.filter((o) => !s.fakeId(o.id) && KINDS[o.k].h > 0.4 && KINDS[o.k].h < 0.9).find((o) => face(s, o.x, o.y + 0.05, o.z))!; expect(real).toBeTruthy(); let q = s.me[h.i]
  s.input(id, { sp: h.sp, y: q.yaw, p: q.pitch, f: true }); g.run(0.1); expect(h.hp).toBeLessThan(100); expect(h.ht).toBeGreaterThan(0.2); s.input(id, { f: false }); g.run(3); expect(h.ht).toBe(0)
  expect(face(s, v.x, v.y, v.z)).toBe(true); q = s.me[h.i]; s.input(id, { sp: h.sp, y: q.yaw, p: q.pitch, f: true }); const n = s.all.length; for (let i = 0; i < 400 && !hid[0].st; i++) g.run(0.02); expect(hid[0].st).toBe(1); expect(s.all.length).toBe(n - 1); expect(s.me[h.i].got).toBe(1)
})
test('hết tiền cọc thì đi rửa chén rồi quay lại', () => { const { s, h, run } = field(); h.hp = 5; const o = s.all.filter((e) => !s.fakeId(e.id) && KINDS[e.k].h > 0.4).find((e) => face(s, e.x, e.y + 0.05, e.z))!, q = s.me[h.i]; expect(o).toBeTruthy(); s.input(s.state.who[h.i].id, { sp: h.sp, y: q.yaw, p: q.pitch, f: true }); run(0.2); expect(h.st).toBe(1); s.input(s.state.who[h.i].id, { f: false }); run(7.5); expect(h.st).toBe(0); expect(h.hp).toBeGreaterThan(40) })

test('không gói nào gửi tới thợ săn hay màn góc thợ săn cho biết đồ nào là giả', () => {
  for (const [screen, map] of [['hunter', '0'], ['all', '3'], ['hunter', '4']]) {
    const g = make({ hs: '1', map, screen }, 4, 0, 11), { s } = g, hid = s.state.who.filter((w) => w.ro), hunter = s.state.who.find((w) => !w.ro)!; g.run(3)
    // Lúc trốn: chưa thấy món đồ nào, không có số bày đồ
    let snap: any = s.snapshot(), txt = JSON.stringify(snap); expect(snap.o ?? []).toEqual([]); expect(snap.mv).toEqual([]); expect('sec' in snap).toBe(false); expect(JSON.stringify(s.hud(hunter.id))).not.toContain(String(s.seed)); expect((s.hud(hunter.id) as any).seed).toBeUndefined(); expect(txt).not.toContain(String(s.seed)); if (screen === 'hunter') { expect(s.state.sec).toBeUndefined(); expect(s.state.objs).toEqual([]) }
    expect(Object.keys(snap.who[0]).sort()).toEqual(['col', 'i', 'id', 'name', 'pts', 'ro', 'slot', 'st']); expect(snap.h.map((h: any) => h.i)).toEqual([hunter.i])
    g.run(HIDET - 2.9); expect(s.state.phase).toBe('hunt'); const lay = deal(s.state.map, s.seed), fake = new Set(hid.map((w) => s.me[w.i].o!.id)); expect(fake.size).toBe(3)
    snap = s.snapshot(); while (!snap.o) snap = s.snapshot(); const n = snap.o.length / 6; expect(n).toBe(lay.length + 3); expect(snap.mv).toEqual([])
    // Món nào cũng đúng sáu số nguyên, số hiệu không trùng số bày ban đầu và không xếp theo thứ tự vào sau
    expect(snap.o.every((v: any) => Number.isInteger(v))).toBe(true); const ids = Array.from({ length: n }, (_, i) => snap.o[i * 6]); expect(new Set(ids).size).toBe(n); for (const o of s.state.objs) expect(Object.keys(o).sort()).toEqual(['c', 'id', 'k', 'r', 'x', 'y', 'z'])
    // Ngoài danh sách đồ, cả gói không nhắc tới số hiệu hay chỗ đứng của đồ giả
    const { o: _, mv: __, ...rest } = snap, hud: any = s.hud(hunter.id); for (const part of [JSON.stringify({ ...rest, t: 0, left: 0, h: 0 }), JSON.stringify(hud)]) for (const w of hid) { const o = s.me[w.i].o!; expect(part).not.toMatch(new RegExp(`\\b${o.id}\\b(?!\\.)`)); expect(part).not.toContain(`"x":${o.x},`) } for (const k of ['mates', 'me', 'k', 'at', 'seed', 'dk', 'near']) expect(hud[k], k).toBeUndefined(); expect(Object.keys(rest)).not.toContain('sec')
    if (screen === 'hunter') { expect(s.state.sec).toBeUndefined(); expect(JSON.stringify(s.state)).not.toContain('fake') }
    // Đổi vai đồ giả với đồ thật cùng chỗ: gói gửi đi y hệt
    const before = JSON.stringify(s.state.objs), w = hid[0], q = s.me[w.i], own = q.o; q.o = s.state.objs.find((o) => !fake.has(o.id))!; expect(JSON.stringify(s.state.objs)).toBe(before); expect(JSON.stringify(s.hud(hunter.id))).toBe(JSON.stringify(hud)); q.o = own
    // Phe trốn thì biết món của mình
    expect(fake.has((s.hud(hid[0].id) as any).me)).toBe(true)
  }
})
test('số hiệu và chỗ trong danh sách của đồ giả rải đều như đồ thật', () => {
  let at = 0, id = 0, n = 0; for (let seed = 1; seed <= 25; seed++) { const { s, hid } = field({ map: '5' }, seed), ids = s.all.map((o) => o.id).sort((a, b) => a - b); for (const w of hid) { const o = s.me[w.i].o!; at += s.all.indexOf(o) / s.all.length; id += ids.indexOf(o.id) / ids.length; n++ } } expect(Math.abs(at / n - 0.5)).toBeLessThan(0.12); expect(Math.abs(id / n - 0.5)).toBeLessThan(0.12)
})
test('lây nhiễm biến người bị bắt thành thợ săn, đảo vai thì đổi chỗ ngay', () => {
  for (const mode of ['lay', 'doi']) { const g = field({ mode }), { s, h, hid } = g, v = hid[0], hi = h.i; s.me[v.i].hp = 1; s.me[v.i].safe = 0; (s as any).wound(v.i, h, 20); if (mode === 'lay') { expect(v.st).toBe(1); g.run(4.2) } expect(v.ro, mode).toBe(0); expect(s.state.h.some((e) => e.i === v.i)).toBe(true); expect(s.state.who[hi].ro).toBe(mode === 'doi' ? 1 : 0); if (mode === 'doi') { expect(s.me[hi].o).toBeTruthy(); expect(s.state.h.some((e) => e.i === hi)).toBe(false) } }
})
test('máy chơi hết trận ở mọi kiểu và mọi bản đồ, hai phe đều có cửa', () => {
  const win = [0, 0], log: string[] = []; let caught = 0
  for (const [mode, map, seed] of [['co', '0', 1], ['co', '1', 2], ['co', '2', 3], ['co', '3', 4], ['co', '4', 5], ['co', '5', 6], ['lay', '2', 7], ['lay', '5', 8], ['doi', '0', 9], ['doi', '4', 10]] as const) {
    const g = make({ mode, map, time: '120', rds: '2' }, 0, 6, seed); let last = 0; for (let i = 0; i < 60 * 480 && !g.out.end; i++) { g.s.step(1 / 60); const s = g.s.state; if (s.phase === 'show' && last !== s.rd) { last = s.rd; if (s.win >= 0) win[s.win]++; log.push(`${mode}${map} win${s.win} left${s.left.toFixed(0)} alive${s.rv.length} hp${s.h.map((h) => h.hp)} pts${s.who.map((w) => w.pts)}`) } if (i % 30 === 0) { for (const q of g.s.me) { expect(Number.isFinite(q.x + q.y + q.z)).toBe(true); expect(Math.abs(q.x)).toBeLessThan(g.s.map.W); expect(Math.abs(q.z)).toBeLessThan(g.s.map.H) } g.s.snapshot() } } expect(g.out.end, mode + map).toBeTruthy(); expect(g.out.end.rows).toHaveLength(6); caught += g.s.me.reduce((a, q) => a + q.got, 0)
  }
  if (process.env.LOG) throw new Error(`win ${win} caught ${caught}\n${log.join('\n')}`); expect(caught).toBeGreaterThan(12); expect(win[1]).toBeGreaterThan(0)
}, 180000)
test('dữ liệu rác không làm hỏng trận', () => { const g = make({ mode: '?', map: 'x', time: 'abc', hs: '-3' }, 2, 2), junk = [null, 5, 'a', [], { mx: NaN, y: 'x', p: null, sp: 1 }, { mx: 99, my: -99, y: 1e9, p: 1e9, sp: 1, f: 1, m: 1e99, mk: 1e9 }, { m: 3, mk: 7, r: Infinity, d: 1, b: 2, t: 3, g: 4, e: 5, n: 6, j: 7 }]; for (let i = 0; i < 2400; i++) { g.s.input('p' + (i % 3), junk[i % junk.length]); g.s.step(1 / 60) } for (const q of g.s.me) expect(Number.isFinite(q.x + q.y + q.z + q.yaw + q.pitch)).toBe(true); expect(() => JSON.stringify(g.s.snapshot())).not.toThrow(); expect(g.s.hud('zz')).toBeNull() })
