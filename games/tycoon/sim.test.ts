import { expect, it } from 'vitest'
import type { GamePlayer, HostCtx, GameResult } from '@arcade/sdk'
import { TycoonSim } from './sim'

const seat = (i: number, bot = true): GamePlayer => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#ff4b3e', bot, online: true })
function make(options: Record<string, string>, players: GamePlayer[], seed = 7) {
  let result: GameResult | null = null
  const buzz: string[] = []
  const ctx = { players, options, seed, carry: {}, setSave() {}, vibrate: (id: string) => buzz.push(id), sound() {}, end: (r: GameResult) => { result = r } } as unknown as HostCtx
  return { sim: new TycoonSim(ctx), done: () => result, buzz }
}

for (const map of ['24', '32', '40']) for (const rules of ['classic', 'festival'])
  it(`máy tự chơi hết ván ở bàn ${map} ô, luật ${rules}`, () => {
    const { sim, done } = make({ map, rules, rounds: '20', speed: 'fast' }, [0, 1, 2, 3].map((i) => seat(i)))
    expect(sim.engine.location.tiles).toHaveLength(Number(map))
    for (let i = 0; i < 400000 && !done(); i++) sim.step(0.1)
    expect(done()?.rows).toHaveLength(4)
  })

it('tới lượt thì rung máy người đó, bỏ đi thì máy chơi giúp', () => {
  const { sim, buzz } = make({ map: '24', rounds: '20' }, [seat(0, false), seat(1, false)])
  for (let i = 0; i < 300; i++) sim.step(0.1)
  expect(buzz[0]).toBe('p0')
  const v = sim.engine.getState().stateVersion
  for (let i = 0; i < 3000; i++) sim.step(0.1)
  expect(sim.engine.getState().stateVersion).toBeGreaterThan(v)
  expect(buzz).toContain('p1')
})
