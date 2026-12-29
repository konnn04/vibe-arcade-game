/** Thảm nhảy chín ô: hình vẽ chung cho điện thoại và màn hình lớn. Toạ độ 0..1 theo cạnh thảm. */
export const TILE = ['#ff6a5e', '#ffd23f', '#22cfd0', '#a45ae8', '#ff3f9d', '#ff6a5e', '#22cfd0', '#a45ae8', '#ffd23f']
/** Khi nốt dồn, làm mờ vòng còn xa để mắt bắt được phách sắp tới. */
export const ringFocus = (u: number) => Math.min(1, 0.2 + 1.8 * (1 - u) ** 3)
const INK = '#2a1636'
type C = CanvasRenderingContext2D
/** Tâm và cỡ từng ô. Ô chéo là hình thoi bo góc, ô thẳng hàng là hình tròn, ở giữa là ô lớn. */
export const spot = (i: number) => ({ x: (i % 3 + 0.5) / 3, y: (Math.floor(i / 3) + 0.5) / 3, r: i === 4 ? 0.148 : 0.138, q: i % 2 === 0 })
export function shape(g: C, x: number, y: number, r: number, q: boolean) { g.beginPath(); if (!q) g.arc(x, y, r, 0, 7); else g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.42) }
const line = (g: C, w: number, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.lineJoin = g.lineCap = 'round'; g.stroke() }
const fill = (g: C, c: string, w = 0.07) => { g.fillStyle = c; g.fill(); line(g, w) }
/** Mỗi hình vẽ trong ô vuông -1..1. */
const ART: ((g: C) => void)[] = [
  // Kẹo dừa
  (g) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.4, 0); g.lineTo(s * 0.92, -0.42); g.quadraticCurveTo(s * 0.74, 0, s * 0.92, 0.42); g.closePath(); fill(g, '#ffe0d0') } g.beginPath(); g.ellipse(0, 0, 0.52, 0.42, 0, 0, 7); fill(g, '#ff9f8a'); g.beginPath(); g.moveTo(0, 0.22); g.bezierCurveTo(-0.42, -0.06, -0.16, -0.32, 0, -0.1); g.bezierCurveTo(0.16, -0.32, 0.42, -0.06, 0, 0.22); g.fillStyle = '#fff'; g.fill() },
  // Bướm
  (g) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.25, -0.75, s * 0.95, -0.7, s * 0.8, -0.18); g.bezierCurveTo(s * 0.72, 0.1, s * 0.3, 0.1, 0, 0.05); fill(g, '#bff2ff'); g.beginPath(); g.moveTo(0, 0.05); g.bezierCurveTo(s * 0.5, 0.05, s * 0.72, 0.42, s * 0.45, 0.62); g.bezierCurveTo(s * 0.22, 0.74, s * 0.06, 0.4, 0, 0.05); fill(g, '#ff9ac8'); g.beginPath(); g.moveTo(s * 0.03, -0.3); g.quadraticCurveTo(s * 0.12, -0.72, s * 0.34, -0.74); line(g, 0.06) } g.beginPath(); g.ellipse(0, 0.05, 0.08, 0.38, 0, 0, 7); fill(g, INK, 0.03) },
  // Đèn ông sao
  (g) => { g.beginPath(); g.moveTo(0, 0.3); g.lineTo(0, 0.95); line(g, 0.12, '#a5642c'); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.34 : 0.78; g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 0.1) } g.closePath(); fill(g, '#ffd23f'); g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; g.moveTo(0, -0.1); g.lineTo(Math.cos(a) * 0.7, Math.sin(a) * 0.7 - 0.1) } line(g, 0.045, '#e8402e'); g.beginPath(); g.arc(0, -0.1, 0.17, 0, 7); fill(g, '#ff5a4a', 0.05) },
  // Nhẫn
  (g) => { g.beginPath(); g.arc(0, 0.28, 0.42, 0, 7); line(g, 0.24); line(g, 0.12, '#ffd23f'); g.beginPath(); g.moveTo(-0.34, -0.5); g.lineTo(-0.18, -0.72); g.lineTo(0.18, -0.72); g.lineTo(0.34, -0.5); g.lineTo(0, -0.08); g.closePath(); fill(g, '#8cf0ff'); g.beginPath(); g.moveTo(-0.34, -0.5); g.lineTo(0.34, -0.5); g.moveTo(-0.1, -0.5); g.lineTo(0, -0.1); g.lineTo(0.1, -0.5); line(g, 0.04); for (const a of [-0.75, 0, 0.75]) { g.beginPath(); g.moveTo(Math.sin(a) * 0.62, -0.42 - Math.cos(a) * 0.46); g.lineTo(Math.sin(a) * 0.76, -0.42 - Math.cos(a) * 0.6); line(g, 0.06, '#fff') } },
  // Nghé kỳ lân
  (g) => { g.beginPath(); g.moveTo(-0.08, -0.52); g.lineTo(0.06, -1.02); g.lineTo(0.18, -0.5); g.closePath(); fill(g, '#ffd23f'); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.66, -0.22, 0.26, 0.15, s * 0.35, 0, 7); fill(g, '#ffd9ea') } g.beginPath(); g.ellipse(0, 0, 0.58, 0.6, 0, 0, 7); fill(g, '#fff6fb'); g.beginPath(); g.moveTo(-0.55, -0.12); g.bezierCurveTo(-0.6, -0.75, 0.05, -0.78, 0.36, -0.52); g.bezierCurveTo(0.02, -0.5, -0.2, -0.4, -0.55, -0.12); fill(g, '#8a5af0'); g.beginPath(); g.moveTo(0.36, -0.52); g.bezierCurveTo(0.62, -0.4, 0.62, -0.1, 0.52, 0.02); g.bezierCurveTo(0.4, -0.26, 0.2, -0.42, 0, -0.45); fill(g, '#3fc8ff'); g.beginPath(); g.ellipse(0, 0.32, 0.36, 0.25, 0, 0, 7); fill(g, '#ffc4dd', 0.05); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.26, -0.02, 0.12, Math.PI * 1.08, Math.PI * 1.92); line(g, 0.07); g.beginPath(); g.ellipse(s * 0.12, 0.3, 0.035, 0.06, 0, 0, 7); g.fillStyle = INK; g.fill() } g.beginPath(); g.arc(0, 0.36, 0.13, 0.3, Math.PI - 0.3); line(g, 0.05) },
  // Bánh kem
  (g) => { g.beginPath(); g.moveTo(-0.46, 0.05); g.lineTo(-0.32, 0.72); g.lineTo(0.32, 0.72); g.lineTo(0.46, 0.05); g.closePath(); fill(g, '#ffb84a'); for (const x of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(x * 1.2, 0.12); g.lineTo(x * 0.85, 0.68); line(g, 0.04, '#c87820') } g.beginPath(); g.moveTo(-0.6, 0.1); g.bezierCurveTo(-0.76, -0.22, -0.42, -0.36, -0.36, -0.34); g.bezierCurveTo(-0.34, -0.66, 0.34, -0.66, 0.36, -0.34); g.bezierCurveTo(0.42, -0.36, 0.76, -0.22, 0.6, 0.1); g.quadraticCurveTo(0.4, 0.26, 0.2, 0.1); g.quadraticCurveTo(0, 0.26, -0.2, 0.1); g.quadraticCurveTo(-0.4, 0.26, -0.6, 0.1); fill(g, '#fff'); g.beginPath(); g.arc(0, -0.66, 0.17, 0, 7); fill(g, '#e8302e') },
  // Vương miện
  (g) => { g.beginPath(); g.moveTo(-0.66, 0.45); g.lineTo(-0.78, -0.38); g.lineTo(-0.36, -0.02); g.lineTo(0, -0.6); g.lineTo(0.36, -0.02); g.lineTo(0.78, -0.38); g.lineTo(0.66, 0.45); g.closePath(); fill(g, '#ffd23f'); g.beginPath(); g.roundRect(-0.66, 0.32, 1.32, 0.24, 0.06); fill(g, '#ffb01e'); for (const [x, y, c] of [[-0.78, -0.42, '#ff5a8a'], [0, -0.66, '#ff5a8a'], [0.78, -0.42, '#ff5a8a'], [0, 0.44, '#4ad0ff']] as const) { g.beginPath(); g.arc(x, y, 0.11, 0, 7); fill(g, c, 0.05) } },
  // Tách trà
  (g) => { g.beginPath(); g.ellipse(-0.04, 0.6, 0.76, 0.15, 0, 0, 7); fill(g, '#e6d8ff'); g.beginPath(); g.arc(0.5, 0.12, 0.21, -1.5, 1.7); line(g, 0.2); line(g, 0.09, '#fff'); g.beginPath(); g.moveTo(-0.58, -0.14); g.bezierCurveTo(-0.54, 0.5, -0.3, 0.6, -0.04, 0.6); g.bezierCurveTo(0.24, 0.6, 0.46, 0.5, 0.5, -0.14); g.closePath(); fill(g, '#fff'); g.beginPath(); g.ellipse(-0.04, -0.14, 0.54, 0.14, 0, 0, 7); fill(g, '#a8562c'); for (const x of [-0.24, 0.1]) { g.beginPath(); g.moveTo(x, -0.36); g.bezierCurveTo(x - 0.18, -0.52, x + 0.18, -0.64, x, -0.84); line(g, 0.075, '#fff') } },
  // Lọ nước hoa
  (g) => { g.beginPath(); g.roundRect(-0.14, -0.78, 0.28, 0.24, 0.05); fill(g, '#ffd23f'); g.beginPath(); g.rect(-0.2, -0.56, 0.4, 0.16); fill(g, '#ff9f3f'); g.beginPath(); g.ellipse(0, 0.16, 0.6, 0.54, 0, 0, 7); fill(g, '#7a5af0'); g.beginPath(); g.arc(0, 0.18, 0.3, 0, 7); fill(g, '#fff', 0.05); g.beginPath(); g.moveTo(-0.17, 0.1); g.lineTo(-0.08, 0); g.lineTo(0.08, 0); g.lineTo(0.17, 0.1); g.lineTo(0, 0.36); g.closePath(); fill(g, '#ff7ab8', 0.045); for (const [x, y] of [[0.42, -0.72], [0.62, -0.56], [0.6, -0.84]]) { g.beginPath(); g.arc(x, y, 0.045, 0, 7); g.fillStyle = '#fff'; g.fill() } },
]
const star = (g: C, x: number, y: number, r: number, a: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const t = a + i * Math.PI / 5, k = i % 2 ? r * 0.5 : r; g.lineTo(x + Math.cos(t) * k, y + Math.sin(t) * k) } g.closePath(); g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = r * 0.3; g.fill(); g.stroke() }
/** Một ô thảm. lit 0..1 là đang sáng. */
export function drawTile(g: C, i: number, S: number, lit = 0) {
  const p = spot(i), x = p.x * S, y = p.y * S, r = p.r * S, m = g.createRadialGradient(x, y, r * 0.1, x, y, r * 1.35), c = TILE[i]
  shape(g, x, y + r * 0.07, r * 1.05, p.q); g.fillStyle = 'rgba(80,0,60,.35)'; g.fill(); shape(g, x, y, r * 1.04, p.q); g.fillStyle = '#fff'; g.fill(); shape(g, x, y, r * 0.93, p.q); m.addColorStop(0, lit ? '#fff' : i === 4 ? '#ff8ac4' : '#ffffffcc'); m.addColorStop(lit ? 0.55 : 0.75, c); m.addColorStop(1, c); g.fillStyle = m; g.fill()
  g.save(); g.translate(x, y); g.scale(r * 0.74, r * 0.74); ART[i](g); g.restore()
}
/** Cả tấm thảm trong khung S×S. */
export function drawMat(g: C, S: number, edge = true) {
  g.save(); if (edge) { g.beginPath(); g.roundRect(0, 0, S, S, S * 0.05); g.clip() } g.fillStyle = '#ff5fae'; g.fillRect(0, 0, S, S); g.fillStyle = '#f0368f'
  for (let i = 0; i < 14; i += 2) { const a = i * Math.PI / 7 + 0.1, b = a + Math.PI / 7; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a) * S, S / 2 + Math.sin(a) * S); g.lineTo(S / 2 + Math.cos(b) * S, S / 2 + Math.sin(b) * S); g.fill() }
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = S * 0.006; for (const k of [1, 2]) { g.beginPath(); g.moveTo(S * k / 3, S * 0.05); g.lineTo(S * k / 3, S * 0.95); g.moveTo(S * 0.05, S * k / 3); g.lineTo(S * 0.95, S * k / 3); g.setLineDash([S * 0.02, S * 0.024]); g.stroke() } g.setLineDash([])
  for (const [x, y, r] of [[1 / 3, 1 / 3, 0.026], [2 / 3, 1 / 3, 0.026], [1 / 3, 2 / 3, 0.026], [2 / 3, 2 / 3, 0.026], [0.5, 0.025, 0.012], [0.5, 0.975, 0.012], [0.025, 0.5, 0.012], [0.975, 0.5, 0.012]]) star(g, x * S, y * S, r * S, -Math.PI / 2 + x)
  for (let i = 0; i < 9; i++) drawTile(g, i, S); if (edge) { g.beginPath(); g.roundRect(S * 0.008, S * 0.008, S * 0.984, S * 0.984, S * 0.045); g.lineWidth = S * 0.016; g.strokeStyle = '#d4146e'; g.stroke() } g.restore()
}
/** Bảy vạch như đồng hồ điện tử, vẽ số kiểu máy trò chơi. */
const SEG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011']
export function led(g: C, t: string, x: number, y: number, h: number, on = '#ff4a3a') {
  const w = h * 0.5, s = h * 0.11, d = w + h * 0.22; [...t].forEach((c, i) => { const v = SEG[Number(c)] ?? '0000000', X = x + i * d, seg = (k: number, a: number, b: number, q: boolean) => { g.fillStyle = v[k] === '1' ? on : 'rgba(255,90,70,.1)'; g.beginPath(); if (q) g.roundRect(a + s * 0.5, b - s / 2, w - s, s, s / 2); else g.roundRect(a - s / 2, b + s * 0.5, s, h / 2 - s, s / 2); g.fill() }
    seg(0, X, y, true); seg(1, X + w, y, false); seg(2, X + w, y + h / 2, false); seg(3, X, y + h, true); seg(4, X, y + h / 2, false); seg(5, X, y, false); seg(6, X, y + h / 2, true) })
  return t.length * d
}
