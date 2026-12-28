import { describe, expect, it } from 'vitest'
import { drawn, frame, hidden, project } from './cam'
import { def } from './items'
import { build, floorH, type Spec } from './level'
import { DUELS, MINIS, STAGES } from './maps'

const specs: Spec[] = [
  ...STAGES.map((_, lv) => ({ mode: 'coop' as const, lv, seed: 1, n: 8 })), ...DUELS.map((_, lv) => ({ mode: 'duel' as const, lv, seed: 1, n: 8 })),
  ...MINIS.map((_, lv) => ({ mode: 'mini' as const, lv, seed: 1, n: 4 })), { mode: 'daily', lv: 0, seed: 20260301, n: 4 },
]
describe('tường không che đồ, cửa hay xe', () => {
  for (const s of specs) it(`${s.mode} ${s.lv + 1}`, () => {
    const L = build(s), boxes = drawn(L)
    for (const aspect of [16 / 9, 1.1]) {
      const f = frame(L, aspect), bad: string[] = []
      const see = (what: string, x: number, y: number, z: number) => { if (hidden(f, boxes, x, y, z)) bad.push(`${what} ${x},${z}`) }
      L.g.forEach((row, z) => [...row].forEach((c, x) => { if (c !== '#' && c !== 'C' && c !== '-' && c !== '~') see('ô ' + c, x + 0.5, floorH(L, x + 0.5, z + 0.5) + 0.45, z + 0.5) }))
      for (const i of L.items) see(def(i.k).id, i.x, floorH(L, i.x, i.z) + 0.35, i.z)
      expect(bad).toEqual([])
      for (const x of [0, L.W]) for (const z of [0.3, L.H - 0.3]) { const p = project(f, aspect, x, 0, z); expect(Math.abs(p.x)).toBeLessThanOrEqual(1); expect(Math.abs(p.y)).toBeLessThanOrEqual(1) }
    }
  })
})
