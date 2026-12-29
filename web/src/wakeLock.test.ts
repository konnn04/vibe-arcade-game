import { afterEach, expect, test, vi } from 'vitest'
import { keepScreenOn } from './wakeLock'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('giữ sáng khi hiện, xin lại khi bị ngắt và trả khoá nếu rời phòng lúc đang chờ', async () => {
  vi.useFakeTimers()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const win = Object.assign(new EventTarget(), { setTimeout })
  const first = Object.assign(new EventTarget(), { release: vi.fn(async () => {}) })
  const late = Object.assign(new EventTarget(), { release: vi.fn(async () => {}) })
  const request = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(first).mockResolvedValueOnce(late)
  vi.stubGlobal('navigator', { wakeLock: { request } })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', win)
  const stop = keepScreenOn()
  await vi.advanceTimersByTimeAsync(1600)
  win.dispatchEvent(new Event('focus'))
  expect(request).toHaveBeenCalledTimes(2)
  first.dispatchEvent(new Event('release'))
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(5000)
  expect(request).toHaveBeenCalledTimes(2)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  stop?.()
  await vi.advanceTimersByTimeAsync(5000)
  expect(request).toHaveBeenCalledTimes(3)
  expect(late.release).toHaveBeenCalledOnce()
})
