import { expect, test } from 'vitest'
import { join, seat, shuffle, trade } from './teams'
test('xếp đội: người mới vào chỗ trống, đổi chỗ, đội đầy thì thôi', () => {
  const even = { n: 2, size: 2, even: true }, s = seat(['a', 'b', 'c'], even, {})
  expect(s).toEqual({ a: 0, b: 1, c: 0 })
  expect(join(s, even, 'b', 0)).toBeNull()
  expect(join(s, even, 'a', 1)).toEqual({ a: 1, b: 1, c: 0 })
  expect(trade(s, 'a', 'b')).toEqual({ a: 1, b: 0, c: 0 })
  expect(trade(s, 'a', 'c')).toBeNull()
  expect(seat(['a', 'b', 'd'], even, { a: 1, b: 1, c: 0 })).toEqual({ a: 1, b: 1, d: 0 })
  expect(seat(['a', 'b', 'c'], { n: 4, size: 2 }, {})).toEqual({ a: 0, b: 0, c: 1 })
  expect(Object.values(shuffle(s, even)).sort()).toEqual([0, 0, 1])
})
