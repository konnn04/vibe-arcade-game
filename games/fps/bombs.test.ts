import { expect, test } from 'vitest'
import { Bombs, FIRE, LASTS, loft, SMOKE, veiled, type Lob } from './bombs'

const flat = { ray: () => ({ n: -1, t: 0, nx: 0, ny: 0, nz: 0 }), floor: () => 0 }
const make = () => { const seen: Lob[] = [], b = new Bombs(() => flat, (k, q) => { if (k === 'burst') seen.push({ ...q }) }); let t = 0; return { b, seen, now: () => t, run(s: number) { for (let i = 0; i < s * 30; i++) { t += 1 / 30; b.step(1 / 30, t) } } } }

test('bom lửa rơi đúng tầm rồi cháy, khói dập được lửa', () => {
  const { b, seen, now, run } = make()
  b.throw(3, FIRE, 0, 1.3, 0, 0, loft(9)); run(2.5)
  expect(seen[0].k).toBe(FIRE); expect(Math.abs(seen[0].z - 9)).toBeLessThan(2)
  expect(b.heat(0, 0, seen[0].z, now())?.o).toBe(3); expect(b.heat(0, 0, seen[0].z + 6, now())).toBeUndefined()
  const [x, z] = b.flee(0, 0, seen[0].z + 1, 0, now())!; expect(Math.abs(x)).toBeLessThan(.01); expect(z).toBeLessThan(0)
  b.throw(1, SMOKE, 0, 1, seen[0].z, 0, 0, 0, 0, .1); run(2)
  expect(b.fields.map((f) => f.k)).toEqual([SMOKE])
})
test('khói che tầm nhìn cho tới khi tan', () => {
  const { b, now, run } = make()
  b.throw(0, SMOKE, 0, 1, 0, 0, 0, 0, 0, .1); run(4)
  const l = b.fields; expect(veiled(l, now(), -9, 1.3, 0, 9, 1, 0)).toBe(true); expect(veiled(l, now(), -9, 1.3, 8, 9, 1, 8)).toBe(false)
  run(LASTS[SMOKE]); expect(b.fields).toHaveLength(0)
})
