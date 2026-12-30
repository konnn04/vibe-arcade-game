import { expect, test } from 'vitest'
import { readDevice } from './device'
test('đọc đúng trình duyệt và loại máy gửi kèm đánh giá', () => {
  const q = (ua: string, touch = 5) => { const d = readDevice(ua, touch, 390, 844, 3); return d.browser + ' | ' + d.device }
  expect(q('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari 18.1 | phone iOS 18.1')
  expect(q('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.1 Mobile/15E148 Safari/604.1')).toBe('Chrome iOS 130 | phone iOS 17.5')
  expect(q('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36')).toBe('Samsung Internet 26 | phone Android 14')
  expect(q('Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe('Chrome 131 | tablet Android 13')
  expect(q('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15')).toBe('Safari 17.4 | tablet iPadOS')
  expect(q('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 0)).toBe('Edge 131 | PC Windows')
  expect(readDevice('', 0, 390.4, 844, 2.625).screen).toBe('390×844 @2.63')
})
