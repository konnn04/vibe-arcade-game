import type { HostCtx, Options } from '@arcade/sdk'
import { expect, test } from 'vitest'
import { FISH, REGIONS } from './data'
import { AnglerSim } from './sim'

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
