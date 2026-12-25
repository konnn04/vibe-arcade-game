/** Bài tây: mã = hạng * 4 + chất. Hạng xếp theo tiến lên: 3 thấp nhất, 2 cao nhất. */
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']
/** Bích, chuồn, rô, cơ: đúng thứ tự mạnh dần của tiến lên. */
export const SUITS = ['♠', '♣', '♦', '♥']
export const rankOf = (c: number) => c >> 2
export const suitOf = (c: number) => c & 3
export const isRed = (c: number) => suitOf(c) > 1
export const nameOf = (c: number) => RANKS[rankOf(c)] + SUITS[suitOf(c)]
export const deck52 = () => Array.from({ length: 52 }, (_, i) => i)

const INK = '#1b1530', RED = '#d8232f', PAPER = '#fffaf0'
/** Tự vẽ chất bài, vì chữ ♥ trên một số máy Android biến thành emoji. Tâm (x, y), cao 2r. */
export function suitPath(g: CanvasRenderingContext2D, s: number, x: number, y: number, r: number) {
  g.beginPath()
  const M = (a: number, b: number) => g.moveTo(x + a * r, y + b * r), B = (...q: number[]) => g.bezierCurveTo(x + q[0] * r, y + q[1] * r, x + q[2] * r, y + q[3] * r, x + q[4] * r, y + q[5] * r), L = (a: number, b: number) => g.lineTo(x + a * r, y + b * r)
  if (s === 3) { M(0, 0.95); B(-0.35, 0.5, -1, 0.15, -1, -0.38); B(-1, -1.05, -0.2, -1.1, 0, -0.48); B(0.2, -1.1, 1, -1.05, 1, -0.38); B(1, 0.15, 0.35, 0.5, 0, 0.95) }
  else if (s === 2) { M(0, -1); L(0.74, 0); L(0, 1); L(-0.74, 0) }
  else if (s === 0) { M(0, -1); B(0.35, -0.5, 0.95, -0.2, 0.95, 0.25); B(0.95, 0.75, 0.3, 0.75, 0.1, 0.4); L(0.32, 0.98); L(-0.32, 0.98); L(-0.1, 0.4); B(-0.3, 0.75, -0.95, 0.75, -0.95, 0.25); B(-0.95, -0.2, -0.35, -0.5, 0, -1) }
  else { for (const [a, b] of [[0, -0.52], [-0.5, 0.16], [0.5, 0.16]]) { M(a + 0.44, b); g.arc(x + a * r, y + b * r, 0.44 * r, 0, 7) } M(0.1, 0); L(0.32, 0.98); L(-0.32, 0.98); L(-0.1, 0) }
  g.closePath(); g.fill()
}
export const FONT = "'Baloo 2', system-ui, sans-serif"
/** Chữ hạng thật to ở góc và ở giữa, để đọc được từ ghế sofa. */
export function drawCard52(g: CanvasRenderingContext2D, w: number, h: number, c: number) {
  const rank = RANKS[rankOf(c)], s = suitOf(c), face = 'JQK'.includes(rank)
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h)
  const col = isRed(c) ? RED : INK
  if (face) {
    g.fillStyle = isRed(c) ? '#ffe3d6' : '#dfe4f5'; g.beginPath(); g.roundRect(w * 0.36, h * 0.3, w * 0.56, h * 0.63, w * 0.07); g.fill()
    g.fillStyle = '#e0a21e'; g.beginPath(); const y = h * 0.47, k = w * 0.19, x = w * 0.64
    g.moveTo(x - k, y); for (const [a, b] of [[-1.15, -0.95], [-0.5, -0.42], [0, -1.15], [0.5, -0.42], [1.15, -0.95], [1, 0]]) g.lineTo(x + a * k, y + b * k)
    g.closePath(); g.fill()
  }
  g.fillStyle = col
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.font = `800 ${h * 0.33}px ${FONT}`
  g.save(); g.translate(w * 0.225, h * 0.285); if (rank === '10') g.scale(0.74, 1); g.fillText(rank, 0, 0); g.restore()
  suitPath(g, s, w * 0.215, h * 0.41, h * 0.075)
  suitPath(g, s, w * 0.64, h * (face ? 0.7 : 0.66), h * (face ? 0.16 : 0.215))
}
export function drawBack(g: CanvasRenderingContext2D, w: number, h: number, a = '#b3202c', b = '#ffcf5a') {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h)
  g.save(); g.beginPath(); g.roundRect(w * 0.07, h * 0.05, w * 0.86, h * 0.9, w * 0.08); g.clip()
  g.fillStyle = a; g.fillRect(0, 0, w, h)
  g.strokeStyle = b; g.globalAlpha = 0.45; g.lineWidth = w * 0.022
  for (let i = -12; i < 24; i++) { g.beginPath(); g.moveTo(i * w * 0.14, 0); g.lineTo(i * w * 0.14 + h, h); g.moveTo(i * w * 0.14, h); g.lineTo(i * w * 0.14 + h, 0); g.stroke() }
  g.globalAlpha = 1; g.fillStyle = a; g.beginPath(); g.arc(w / 2, h / 2, w * 0.27, 0, 7); g.fill(); g.lineWidth = w * 0.03; g.stroke()
  g.fillStyle = b; suitPath(g, 0, w / 2, h / 2, w * 0.15); g.restore()
}
