import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { FISH, REGIONS } from './data'
import { AnglerSim } from './sim'
import { ELDER, HORN } from './world'

function make(options: Options, n = 0, bots = 3, seed = 5) {
  const out: { end?: any } = {}, s = new AnglerSim({ options, players: Array.from({ length: n + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'N' + i, color: '#fff', bot: i >= n, online: true })), seed, setSave() {}, end: (r: any) => { out.end = r }, vibrate() {}, sound() {} } as unknown as HostCtx)
  return { s, out, run: (t: number) => { for (let i = 0; i < t * 60 && !out.end; i++) s.step(1 / 60) } }
}
test('toàn máy chơi hết một chuyến', () => {
  const log: string[] = []; for (const [o, n] of [[{ mode: 'trip' }, 4], [{ mode: 'trip', hard: 'de', sk: 'kho' }, 2], [{ mode: 'duel', time: '4', reg: '1' }, 4], [{ mode: 'free', time: '3', reg: '2' }, 1]] as [Options, number][]) {
    const { s, out } = make(o, 0, n); let ph = ''
    for (let i = 0; i < 60 * 2700 && !out.end; i++) { s.step(1 / 60); const S = s.state; if (S.phase + S.reg !== ph) { ph = S.phase + S.reg; log.push(`${o.mode}${n} ${ph} left${S.left.toFixed(0)} cash${S.cash} earn${S.earn}/${S.quota} lives${S.lives} got${S.men.map((m) => m.got)} lv${s.me[0].lv} kills${s.me.map((q) => q.kills)}`) } if (i % 30 === 0) { s.snapshot(); for (const q of s.me) expect(Number.isFinite(q.x + q.y + q.z)).toBe(true) } }
    log.push(`${o.mode} end ${s.state.win} earn${s.state.earn} got${s.state.men.map((m) => m.got)} t${s.state.t.toFixed(0)}`); expect(out.end.rows).toHaveLength(n); expect(s.state.men.reduce((a, m) => a + m.got, 0)).toBeGreaterThan(100)
  }
  if (process.env.LOG) throw new Error(log.join('\n'))
}, 120000)
test('tay không, nhặt sò mua cần, cá treo cần, nướng khi đứng gần, thau cá độ', () => {
  const { s, run } = make({ mode: 'trip' }, 1, 0), m = s.state.men[0], q = s.me[0]; let c = 0; const send = (d: object) => s.input('p0', { ...q.inp, sp: m.sp, ...d }), at = (x: number, z: number) => { q.x = x; q.z = z; q.y = s.W.floor(x, 2, z); run(0.05) }; send({}); expect(q.gear).toEqual([])
  for (let i = 0; i < 9; i++) { const d = s.loose.find((o) => o.it.c === 4)!; at(d.x, d.z); expect(s.useAt(m).u).toBe('so'); send({ u: true }); run(0.05); send({ u: false }); run(0.05) } expect(m.sc[0]).toBeGreaterThanOrEqual(9); at(0, -2.6); send({ u: true }); run(0.05); send({ u: false }); run(0.05); expect(s.state.cash).toBeGreaterThanOrEqual(25)
  send({ w: 0, buy: ++c }); run(0.05); expect(q.gear).toEqual([0]); expect(m.tl).toBe(0); at(0, 3); m.yaw = q.inp.y = 0
  const b = s.beasts[0]; q.line = { n: b.n, ten: 0.2, d: 1.7, d0: 9, sg: false, t: 5 }; b.st = 2; run(0.05); expect(b.st).toBe(4); run(3); expect(b.st).toBe(4); send({ tl: 7 }); run(0.1); expect(b.st).toBe(3); expect(m.hg).toBe(0); const x = b.x, z = b.z; run(3); expect(Math.hypot(b.x - x, b.z - z)).toBeLessThan(7)
  m.bag = [{ k: 0, s: 1, c: 0, x: 1, v: 100, b: 100, t: 0 }]; at(-4, 2); run(2); expect(m.bag[0].v).toBe(100); at(3, -3.6); send({ gc: 0, g: 1 }); run(0.1); expect(m.bag).toHaveLength(1)
})
test('đảo 2 có thau cá độ, đảo 3 mới có lò', () => {
  const { s, run } = make({ mode: 'trip', reg: '2' }, 1, 0), m = s.state.men[0], q = s.me[0], send = (d: object) => s.input('p0', { ...q.inp, sp: m.sp, ...d }), at = (x: number, z: number) => { q.x = x; q.z = z; q.y = s.W.floor(x, 2, z); run(0.05) }; send({})
  m.bag = [{ k: 0, s: 1, c: 0, x: 1, v: 100, b: 100, t: 0 }]; at(-4, 2); run(7); expect(m.bag[0].v).toBe(190); at(0, 2); const t = m.bag[0].t; run(2); expect(m.bag[0].t).toBe(t)
  at(3, -3.6); send({ gc: 0, g: 1 }); run(0.1); expect(m.bag).toHaveLength(0); expect(s.state.luck.st).toBe(1); run(9); expect(s.state.luck.in[0].w).toBeGreaterThanOrEqual(0)
})
test('hạ trùm rớt vật, nộp Ông Tư mới sang được đảo sau', () => {
  const { s, run } = make({ mode: 'trip' }, 1, 0), m = s.state.men[0], q = s.me[0], S = s.state, send = (d: object) => s.input('p0', { ...q.inp, sp: m.sp, ...d }), at = (x: number, z: number) => { q.x = x; q.z = z; q.y = s.W.floor(x, 2, z); run(0.05) }, use = (t = 0.05) => { send({ u: true }); run(t); send({ u: false }); run(0.05) }; send({})
  S.earn = S.quota; run(0.05); at(HORN.x, HORN.z); use(0.8); expect(S.phase).toBe('boss'); s.beasts = []; s.wound(1e6, m); expect(S.phase).toBe('rest'); expect(S.relic.st).toBe(1); use(1); expect(S.reg).toBe(0)
  at(S.relic.x, S.relic.z); expect(s.useAt(m).u).toBe('vat'); use(); expect(S.relic.a).toBe(0); at(ELDER.x + 1, ELDER.z + 1); expect(s.useAt(m).u).toBe('nop'); use(); expect(S.relic.st).toBe(3); at(HORN.x, HORN.z); use(0.8); expect(S.reg).toBe(1); expect(S.phase).toBe('fish'); expect(S.relic.st).toBe(0)
})
