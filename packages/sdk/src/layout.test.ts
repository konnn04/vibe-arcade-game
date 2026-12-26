import { expect, test } from 'vitest'
import { cleanLayout, place, slotAt, type Slot } from './layout'

test('nút luôn nằm trọn trong màn hình ở mọi cỡ máy', () => {
  for (const [W, H] of [[568, 320], [667, 331], [844, 390], [320, 568]]) for (const side of ['l', 'r'] as const) for (const x of [0, 10, 120]) for (const y of [0, 50, 100]) {
    const p = place({ side, x, y, s: 40 }, W, H), r = p.d / 2
    expect(p.x - r).toBeGreaterThanOrEqual(0); expect(p.x + r).toBeLessThanOrEqual(W); expect(p.y - r).toBeGreaterThanOrEqual(0); expect(p.y + r).toBeLessThanOrEqual(H)
  }
})
test('thả nút ở đâu thì nút nằm đúng đó', () => {
  const q = slotAt(600, 200, 30, 844, 390), p = place(q, 844, 390)
  expect(q.side).toBe('r'); expect(p.x).toBeCloseTo(600, 0); expect(p.y).toBeCloseTo(200, 0)
})
test('bản lưu hỏng thì về bố cục gốc', () => {
  for (const raw of [null, '', '{', '[]', 'null', '{"s":{"a":{"side":"x"}}}', '{"s":{"a":null},"a":"b"}']) expect(cleanLayout(raw)).toEqual({ a: 1, s: {} })
  const ok: Slot = { side: 'l', x: 20, y: 30, s: 40 }
  expect(cleanLayout(JSON.stringify({ a: 0.1, s: { m: ok, n: { ...ok, s: 999 } } }))).toEqual({ a: 0.3, s: { m: ok, n: { ...ok, s: 80 } } })
})
