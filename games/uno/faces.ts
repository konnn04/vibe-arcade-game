import { FONT } from '@arcade/cards'
import { COLORS, colorOf, FOUR, REV, SKIP, TWO, valOf } from './rules'

/** Mỗi màu đi kèm một hình (tròn, tam giác, vuông, thoi) cho người khó phân biệt màu. */
function shape(g: CanvasRenderingContext2D, k: number, x: number, y: number, r: number) {
  g.beginPath()
  if (k === 0) g.arc(x, y, r, 0, 7)
  else if (k === 1) { g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.85); g.lineTo(x - r, y + r * 0.85) }
  else if (k === 2) g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76)
  else { g.moveTo(x, y - r * 1.2); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.2); g.lineTo(x - r, y) }
  g.closePath(); g.fill()
}
function glyph(g: CanvasRenderingContext2D, v: number, x: number, y: number, r: number) {
  g.lineWidth = r * 0.26; g.lineCap = 'round'; g.lineJoin = 'round'
  if (v === SKIP) { g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.moveTo(x - r * 0.52, y + r * 0.52); g.lineTo(x + r * 0.52, y - r * 0.52); g.stroke() }
  else if (v === REV) for (const s of [1, -1]) { g.beginPath(); g.moveTo(x - s * r * 0.34, y + s * r * 0.7); g.lineTo(x - s * r * 0.34, y - s * r * 0.7); g.moveTo(x - s * r * 0.8, y - s * r * 0.22); g.lineTo(x - s * r * 0.34, y - s * r * 0.7); g.lineTo(x + s * r * 0.08, y - s * r * 0.24); g.stroke() }
  else { g.font = `800 ${r * 2.1}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(v === TWO ? '+2' : v === FOUR ? '+4' : String(v), x, y + r * 0.72) }
}
export function drawUno(g: CanvasRenderingContext2D, w: number, h: number, c: number) {
  const k = colorOf(c), v = valOf(c)
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h)
  g.save(); g.beginPath(); g.roundRect(w * 0.055, h * 0.04, w * 0.89, h * 0.92, w * 0.1); g.clip()
  g.fillStyle = k < 0 ? '#241c3c' : COLORS[k]; g.fillRect(0, 0, w, h)
  if (k < 0) {
    // Lá đổi màu: bốn cánh quạt bốn màu
    const r = w * 0.36, y = h * 0.53
    for (let i = 0; i < 4; i++) { g.fillStyle = COLORS[i]; g.beginPath(); g.moveTo(w / 2, y); g.arc(w / 2, y, r, (i * Math.PI) / 2 - 0.4, ((i + 1) * Math.PI) / 2 - 0.4); g.fill() }
    if (c === FOUR) { g.fillStyle = '#241c3c'; g.beginPath(); g.arc(w / 2, y, r * 0.72, 0, 7); g.fill(); g.fillStyle = '#fff'; glyph(g, v, w / 2, y, w * 0.21); glyph(g, v, w * 0.21, h * 0.13, w * 0.115) }
  } else {
    g.fillStyle = 'rgba(255,255,255,.16)'; shape(g, k, w / 2, h * 0.54, w * 0.5)
    g.fillStyle = g.strokeStyle = '#fff'; g.shadowColor = 'rgba(27,21,48,.55)'; g.shadowOffsetY = h * 0.012
    glyph(g, v, w / 2, h * 0.55, w * 0.31); glyph(g, v, w * 0.215, h * 0.135, w * 0.12)
    g.shadowColor = 'transparent'; shape(g, k, w * 0.82, h * 0.115, w * 0.062); shape(g, k, w * 0.18, h * 0.885, w * 0.062)
  }
  g.restore()
}
