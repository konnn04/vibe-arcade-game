import { describe, expect, test } from 'vitest'
import { Planner } from './bot'
import { COURSES } from './courses'
import { generate } from './daily'
import { Hole, type HoleDef } from './geo'
import { makeBall, shoot, simulate } from './physics'

/** Bot đánh một mình từ bệ tới khi vào lỗ, trả về số gậy. */
function solve(def: HoleDef, level: 'hard' | 'mid' = 'hard') {
  const h = new Hole(def)
  let b = makeBall(h, ...def.tee), t = 0, n = 0
  while (n < def.par + 3 && b.st !== 2) {
    const plan = new Planner(h, b, t, level)
    plan.work(1e9)
    shoot(b, plan.list[0].a, plan.list[0].p); n++
    t = simulate(h, b, t, 30) + 0.5
    if (b.st === 4) { b = makeBall(h, b.lx, b.ly); n++ }
    if (b.st !== 2) b.st = 0
  }
  return b.st === 2 ? n : 99
}

describe('mọi lỗ đều qua được trong chuẩn + 2', () => {
  for (const c of COURSES) test(c.id, () => {
    expect(c.holes.length).toBeGreaterThanOrEqual(9)
    for (const d of c.holes) expect(solve(d), d.name).toBeLessThanOrEqual(d.par + 2)
  }, 120000)
  test('sân ghép ngẫu nhiên', () => {
    for (let s = 1; s <= 8; s++) { const d = generate(s * 977); expect(solve(d), d.name + ' ' + s).toBeLessThanOrEqual(d.par + 2) }
  }, 120000)
})
