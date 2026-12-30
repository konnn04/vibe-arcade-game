/** Máy đang dùng, gửi kèm đánh giá: trình duyệt, loại máy, hệ điều hành, cỡ màn hình. Chỉ đọc thứ trình duyệt nào cũng báo, không tạo mã nhận dạng. */
export interface Device { browser: string; device: string; screen: string }
const BROWSERS: [RegExp, string][] = [
  [/(?:Edg|EdgA|EdgiOS)\/(\d+)/, 'Edge'], [/OPR\/(\d+)|OPT\/(\d+)/, 'Opera'], [/SamsungBrowser\/(\d+)/, 'Samsung Internet'], [/coc_coc_browser\/(\d+)/, 'Coc Coc'],
  [/Zalo/, 'Zalo'], [/FBAN|FBAV/, 'Facebook'], [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'], [/CriOS\/(\d+)/, 'Chrome iOS'], [/; wv\).*Chrome\/(\d+)/, 'Android WebView'], [/Chrome\/(\d+)/, 'Chrome'], [/Version\/(\d+(?:\.\d+)?).*Safari/, 'Safari'],
]
export function readDevice(ua: string, touch: number, w: number, h: number, dpr: number): Device {
  let browser = '?'
  for (const [r, n] of BROWSERS) { const m = r.exec(ua); if (m) { browser = [n, m[1] ?? m[2]].filter(Boolean).join(' '); break } }
  // iPad đời mới tự xưng là máy Mac, chỉ khác ở chỗ có cảm ứng
  const pad = /iPad/.test(ua) || /Macintosh/.test(ua) && touch > 1, android = /Android (\d+(?:\.\d+)?)/.exec(ua), ios = /OS (\d+)[_.](\d+)?.*like Mac/.exec(ua)
  const os = pad ? 'iPadOS' : /iPhone|iPod/.test(ua) ? `iOS ${ios ? [ios[1], ios[2]].filter(Boolean).join('.') : ''}`.trim() : android ? 'Android ' + android[1] : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '?'
  const kind = pad || android && !/Mobile/.test(ua) ? 'tablet' : /iPhone|iPod/.test(ua) || android ? 'phone' : 'PC'
  return { browser, device: `${kind} ${os}`, screen: `${Math.round(w)}×${Math.round(h)} @${Math.round(dpr * 100) / 100}` }
}
export const thisDevice = () => readDevice(navigator.userAgent, navigator.maxTouchPoints, screen.width, screen.height, devicePixelRatio)
