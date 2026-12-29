import { afterEach, expect, test, vi } from 'vitest'
import { exportProgress, parseProgress, readSave, writeSave } from './progress'

afterEach(() => vi.unstubAllGlobals())

test('giữ bản cũ nếu dữ liệu hỏng, chỉ xuất tiến độ game', () => {
  const store = new Map([['save-fps', '{"c1":2}'], ['token', 'private']])
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key), setItem: (k: string, v: string) => store.set(k, v) })
  expect(writeSave('fps', { c1: 3 })).toBe(true)
  expect(readSave('fps')).toEqual({ c1: 3 })
  store.set('save-fps', '{')
  expect(readSave('fps')).toEqual({ c1: 2 })
  const raw = JSON.stringify(exportProgress(['fps', 'dance']))
  expect(raw).not.toContain('private')
  expect(parseProgress(raw, ['fps'])).toEqual([['fps', { c1: 2 }]])
  expect(() => parseProgress(raw.replace('2', '"2"'), ['fps'])).toThrow()
  expect(() => parseProgress(raw, ['dance'])).toThrow()
})

test('vẫn giữ tiến độ trong phiên khi trình duyệt chặn ghi', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(writeSave('golf', { stars: 1 })).toBe(false)
  expect(readSave('golf')).toEqual({ stars: 1 })
})
