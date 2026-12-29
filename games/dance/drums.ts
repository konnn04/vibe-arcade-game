import type { setup } from './sim'
import { stepOf, type Note } from './songs'

const colors = ['#ff5848', '#29c8ff']
/** Hai hàng chạy chung một vạch. Hình tròn và hình thoi giúp phân biệt kể cả khi khó nhìn màu. */
export function drawDrums(canvas: HTMLCanvasElement, notes: Note[], cfg: ReturnType<typeof setup>, t: number, player?: number) {
  const g = canvas.getContext('2d')!, w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  const d = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
  }
  g.setTransform(d, 0, 0, d, 0, 0)
  g.clearRect(0, 0, w, h)
  const beat = stepOf(cfg.song) * 4, x = w * 0.13, r = Math.min(h * 0.18, w * 0.035)
  const speed = (w - x) / ([2.4, 2.1, 1.8, 1.65][cfg.lvl] / (cfg.mod === 'fast' ? 1.4 : 1))
  const pulse = (1 - (t / beat - Math.floor(t / beat))) ** 3
  const y = (lane: number) => h * (lane ? 0.735 : 0.265)
  g.save()
  g.beginPath(); g.roundRect(0, 0, w, h, r); g.clip()
  g.fillStyle = '#151129'; g.fillRect(0, 0, w, h)
  g.translate(0, cfg.mod === 'sway' ? Math.sin(t / beat) * h * 0.04 : 0)
  for (let i = Math.floor(t / beat) - 1; i * beat < t + w / speed; i++) {
    g.fillStyle = i % 4 ? '#ffffff22' : '#ffc94e88'
    g.fillRect(x + (i * beat - t) * speed, 0, i % 4 ? 2 : 4, h)
  }
  const mark = (cx: number, l: number, radius: number) => {
    g.beginPath()
    if (l) {
      const z = radius * 1.12
      g.moveTo(cx, y(l) - z); g.lineTo(cx + z, y(l)); g.lineTo(cx, y(l) + z); g.lineTo(cx - z, y(l)); g.closePath()
    } else g.arc(cx, y(l), radius, 0, Math.PI * 2)
  }
  for (const l of [0, 1]) {
    g.fillStyle = colors[l] + '22'; g.fillRect(0, y(l) - r * 1.23, w, r * 2.46)
    mark(x, l, r * (1 + 0.09 * pulse)); g.strokeStyle = '#fff4dc'; g.lineWidth = 3; g.stroke()
  }
  g.fillStyle = '#fff4dc'; g.fillRect(x - 1, 0, 2, h)
  g.lineCap = 'round'
  for (const n of notes) {
    const dt = n.t - t
    if (dt * speed > w - x + r) break
    if (dt + n.d < -0.12) continue
    const a = player === undefined || n.w < 0 || n.w === player ? 1 : 0.18
    g.globalAlpha = a * (cfg.mod === 'hide' ? Math.max(0, Math.min(1, (dt - 0.16) * 6)) : cfg.mod === 'blink' && Math.floor(t / beat / 2) % 4 === 3 ? 0.12 : 1)
    const head = x + speed * (n.d ? Math.max(dt, 0) : dt)
    if (n.d) {
      g.beginPath(); g.moveTo(head, y(n.l)); g.lineTo(x + speed * (dt + n.d), y(n.l))
      g.strokeStyle = colors[n.l]; g.lineWidth = r * 0.85; g.stroke()
      g.strokeStyle = '#ffffff99'; g.lineWidth = 2; g.stroke()
    }
    mark(head, n.l, r * 0.8)
    g.fillStyle = colors[n.l]; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff4dc'; g.stroke()
    mark(head, n.l, r * 0.32); g.fillStyle = '#251736'; g.fill()
  }
  g.restore()
}
