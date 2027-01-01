import { expect, it } from 'vitest'
import { shelves } from './plays'

it('xếp game gần đây theo lần cuối, game hay chơi theo số lần, bỏ game không còn', () => {
  const s = shelves({ a: { n: 1, t: 9 }, b: { n: 5, t: 1 }, c: { n: 2, t: 5 }, gone: { n: 9, t: 99 } }, (i) => i !== 'gone')
  expect(s).toEqual({ recent: ['a', 'c', 'b'], most: ['b', 'c'] })
})
