import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { DAB, decode, encode, fill, PAGE } from './kit'
import { CamoSim } from './sim'

function make(options: Options, n = 0, bots = 6, seed = 5) {
  const out: { end?: any } = {}, s = new CamoSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'N' + i, color: '#fff', bot: i >= n, online: true })), seed, setSave() {}, end: (r: any) => { out.end = r }, vibrate() {}, sound() {} } as unknown as HostCtx)
  return { s, out, run: (t: number) => { for (let i = 0; i < t * 60 && !out.end; i++) s.step(1 / 60) } }
}
test('toàn máy chơi hết trận, hai phe đều có cửa', () => {
  const log: string[] = [], win = [0, 0]; let got = 0
  for (const [mode, map, sk] of [['co', '0', 'vua'], ['co', '1', 'vua'], ['co', '2', 'kho'], ['co', '3', 'vua'], ['lay', '5', 'vua'], ['nguoc', '4', 'vua']]) {
    const { s, out } = make({ mode, map, sk, rds: '2', hide: '50', time: '100' }); let last = 0
    for (let i = 0; i < 60 * 420 && !out.end; i++) { s.step(1 / 60); const S = s.state; if (S.phase === 'show' && last !== S.rd) { last = S.rd; win[S.win]++; log.push(`${mode}${map} win${S.win} left${S.left.toFixed(0)} rv${S.rv.map((v) => v.m)} n${s.me.map((q) => q.paint.length / DAB)} up${s.me.map((q) => q.up.toFixed(1))} pts${S.who.map((w) => w.pts)}`) } if (i % 20 === 0) { s.snapshot(); for (const q of s.me) expect(Number.isFinite(q.x + q.y + q.z + q.pts)).toBe(true) } }
    expect(out.end.rows).toHaveLength(6); got += s.me.reduce((a, q) => a + q.got, 0)
  }
  if (process.env.LOG) throw new Error(`win ${win} got ${got}\n` + log.join('\n')); expect(got).toBeGreaterThan(5); expect(win[1]).toBeGreaterThan(0)
}, 120000)
test('nét sơn: mã hoá, gửi lại không đổi kết quả, hoàn tác, lúc trốn không lộ', () => {
  const d = decode(encode({ x: 0.3, y: 1.2, z: -0.4, r: 0.1, c: 0x12ab9f, g: 1, dot: true }), 0, {} as any); expect(d.c).toBe(0x12ab9f); expect(d.x).toBeCloseTo(0.3, 2); expect(d.dot).toBe(true)
  const { s, run } = make({ hs: '1' }, 5, 0), w = s.state.who.find((q) => q.ro)!, q = s.me[w.i], a = fill(0x336699), b = encode({ x: 0, y: 1, z: 0.2, r: 0.1, c: 1, g: 0, dot: false }); run(0.1)
  s.input(w.id, { pt: [q.sp, 0, a] }); for (let i = 0; i < 3; i++) s.input(w.id, { pt: [q.sp, 1, b + b] }); expect(q.paint).toBe(a + b + b); s.input(w.id, { pt: [q.sp, 1, ''] }); expect(q.paint).toBe(a); s.input(w.id, { pt: [q.sp, 9, b] }); s.input(w.id, { pt: [q.sp, 1, 'rác'] }); expect(q.paint).toBe(a)
  const snap = JSON.stringify(s.snapshot()); expect(snap).not.toContain(a); expect(s.snapshot().b).toEqual([]); expect(s.state.sec).toHaveLength(4)
  s.input(w.id, { pt: [q.sp, 1, b.repeat(90)] }); run(75); expect(s.state.phase).toBe('hunt'); const got = new Map<number, string>(); for (let i = 0; i < 30; i++) for (const p of s.snapshot().pg) if (p.i === w.i) got.set(p.at, p.s); expect(got.size).toBe(Math.ceil(91 / PAGE)); expect([...got].sort((x, y) => x[0] - y[0]).map((x) => x[1]).join('')).toBe(q.paint)
})
test('hai phát nước là bị bắt, bắn trúng được trả nước', () => {
  const { s, run } = make({ hs: '1' }, 5, 0); run(75.1); const h = s.state.h[0], w = s.state.who.find((q) => q.ro)!, q = s.me[w.i], g = s.me[h.i]; g.am = 2; (s as any).wet(w.i, h, 1, true); expect(q.hp).toBe(1); expect(g.am).toBe(5); expect(w.st).toBe(0); q.safe = 0; (s as any).wet(w.i, h, 1, true); expect(w.st).toBe(1); expect(g.got).toBe(1)
})
test('dữ liệu rác không làm hỏng trận', () => { const { s } = make({ mode: '?', map: 'x', hide: 'a', time: '-1' }, 2, 2), junk = [null, 4, [], { pt: 1 }, { pt: [1, -1, 5] }, { mx: 'a', sp: 1, y: NaN }, { mx: 9, my: -9, fa: 1e9, up: 1e9, ps: 99, lk: 1, sp: 1, y: 1e9, p: 1e9, f: 1, j: 1e99 }]; for (let i = 0; i < 6000; i++) { s.input('p' + (i % 2), junk[i % junk.length]); s.step(1 / 60) } for (const q of s.me) expect(Number.isFinite(q.x + q.y + q.z + q.yaw)).toBe(true); expect(() => JSON.stringify(s.snapshot())).not.toThrow() })
