import { expect, it } from 'vitest'
import { assignLooks, changeLook } from './colors'
const m = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, slot: i }))
it('tám người thì tám con, tám màu khác nhau', () => { const l = Object.values(assignLooks(m(8), {})); expect(new Set(l.map((x) => x.p)).size).toBe(8); expect(new Set(l.map((x) => x.c)).size).toBe(8) })
it('không lấy được con hay màu người khác đang giữ, đổi sang con trống thì được', () => { const l = assignLooks(m(2), {}); expect(changeLook(l, 'a0', { p: 1 })).toBeNull(); expect(changeLook(l, 'a0', { c: 1 })).toBeNull(); expect(changeLook(l, 'a0', { p: 99 })).toBeNull(); expect(changeLook(l, 'a0', { p: 5 })!.a0).toEqual({ p: 5, c: 0 }) })
it('người vào sau né con người trước đã chọn, người cũ giữ nguyên', () => { const l = changeLook(assignLooks(m(1), {}), 'a0', { p: 1, c: 1 })!; const n = assignLooks(m(3), l); expect(n.a0).toEqual({ p: 1, c: 1 }); expect(new Set(Object.values(n).map((x) => x.p)).size).toBe(3) })
