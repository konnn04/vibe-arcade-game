import { drawCard52, FONT } from '@arcade/cards'

/** Hình vẽ của quán, dùng chung cho bàn 3D và điện thoại. Mọi hình vẽ quanh gốc (0, 0), bán kính khoảng 1. */
type G = CanvasRenderingContext2D
const INK = '#1b1530', PAPER = '#fff6e2'
export const TINT = ['#2f8f6b', '#e0662a', '#d8456a', '#e0a21e', '#5a3aa8', '#1b1530', '#d8231f']
const path = (g: G, f: () => void, fill?: string, w = 0.1) => { g.beginPath(); f(); if (fill) { g.fillStyle = fill; g.fill() } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke() } }
const dot = (g: G, x: number, y: number, r: number, c: string, w = 0) => path(g, () => g.arc(x, y, r, 0, 7), c, w)
const PIC: ((g: G) => void)[] = [
  // Ốc: vỏ xoắn, miệng ốc
  (g) => { path(g, () => { g.moveTo(-0.92, 0.55); g.bezierCurveTo(-1.05, -0.5, -0.35, -1, 0.2, -0.92); g.bezierCurveTo(1.05, -0.8, 1.1, 0.35, 0.45, 0.68); g.bezierCurveTo(0, 0.88, -0.5, 0.8, -0.92, 0.55) }, '#3fae82'); path(g, () => { for (let i = 0; i <= 40; i++) { const a = i * 0.27, r = 0.72 - i * 0.0165; const x = 0.14 + Math.cos(a + 2.4) * r, y = -0.12 + Math.sin(a + 2.4) * r * 0.95; if (i) g.lineTo(x, y); else g.moveTo(x, y) } }); path(g, () => g.ellipse(-0.62, 0.55, 0.36, 0.2, 0.25, 0, 7), '#ffe2b0') },
  // Ghẹ: mai, hai càng, chân
  (g) => { for (const s of [-1, 1]) { for (const k of [0, 1, 2]) path(g, () => { g.moveTo(s * 0.55, 0.2 + k * 0.17); g.quadraticCurveTo(s * 0.95, 0.12 + k * 0.24, s * (0.98 - k * 0.12), 0.5 + k * 0.2) }, undefined, 0.13); path(g, () => { g.moveTo(s * 0.5, -0.1); g.quadraticCurveTo(s * 0.95, -0.15, s * 0.8, -0.5) }, undefined, 0.2); path(g, () => { g.moveTo(s * 0.8, -0.42); g.bezierCurveTo(s * 1.15, -0.6, s * 1.05, -1, s * 0.62, -1); g.lineTo(s * 0.76, -0.76); g.lineTo(s * 0.45, -0.82); g.bezierCurveTo(s * 0.4, -0.55, s * 0.6, -0.4, s * 0.8, -0.42) }, '#ff8a3a') } path(g, () => g.ellipse(0, 0.2, 0.72, 0.5, 0, 0, 7), '#ff7a2a'); for (const s of [-1, 1]) { dot(g, s * 0.22, -0.28, 0.13, '#fff', 0.08); dot(g, s * 0.22, -0.28, 0.05, INK) } path(g, () => { g.arc(0, 0.2, 0.24, 0.3, 2.84) }) },
  // Tôm: thân cong, đốt, râu
  (g) => { path(g, () => { g.moveTo(-0.7, -0.45); g.quadraticCurveTo(-0.3, -1.1, 0.5, -1); g.moveTo(-0.7, -0.35); g.quadraticCurveTo(-1.05, -0.8, -0.6, -1.02) }, undefined, 0.07); path(g, () => { g.moveTo(-0.85, -0.2); g.bezierCurveTo(-0.5, -0.85, 0.75, -0.85, 0.85, 0.05); g.bezierCurveTo(0.9, 0.55, 0.4, 0.85, 0.02, 0.72); g.lineTo(0.14, 0.42); g.bezierCurveTo(0.45, 0.4, 0.4, 0, 0.1, 0); g.bezierCurveTo(-0.2, 0, -0.5, 0.15, -0.85, -0.2) }, '#ff6f8a'); path(g, () => { g.moveTo(0.04, 0.56); g.lineTo(-0.42, 0.42); g.lineTo(-0.3, 0.68); g.lineTo(-0.5, 0.92); g.closePath() }, '#ff9ab0'); path(g, () => { for (const [a, b, c, d] of [[0.02, -0.68, 0.05, -0.02], [0.42, -0.56, 0.28, 0.06], [0.76, -0.24, 0.4, 0.2], [0.8, 0.32, 0.38, 0.32]]) { g.moveTo(a, b); g.lineTo(c, d) } }, undefined, 0.07); dot(g, -0.52, -0.28, 0.09, INK) },
  // Bia: ly có bọt
  (g) => { path(g, () => { g.moveTo(0.45, -0.3); g.bezierCurveTo(1.1, -0.4, 1.1, 0.6, 0.42, 0.5) }, undefined, 0.2); path(g, () => { g.moveTo(-0.6, -0.5); g.lineTo(0.5, -0.5); g.lineTo(0.42, 0.92); g.lineTo(-0.52, 0.92); g.closePath() }, '#ffc23a'); path(g, () => { for (const x of [-0.28, -0.05, 0.18]) { g.moveTo(x, -0.1); g.lineTo(x, 0.62) } }, undefined, 0.08); path(g, () => { g.arc(-0.48, -0.55, 0.24, 1.6, 4.8); g.arc(-0.12, -0.78, 0.26, 3.6, 5.8); g.arc(0.34, -0.62, 0.28, 4.4, 1.4); g.closePath() }, '#fffaf0') },
  // Đập Bàn: nắm tay và tia
  (g) => { path(g, () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? 0.66 : 1.05; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) } g.closePath() }, '#ffd23f'); path(g, () => g.roundRect(-0.5, -0.38, 0.95, 0.74, 0.2), '#ffb98a'); path(g, () => { for (const x of [-0.24, 0, 0.23]) { g.moveTo(x, -0.36); g.lineTo(x, 0.02) } g.moveTo(-0.46, 0.05); g.lineTo(0.2, 0.05) }, undefined, 0.07) },
  // Chủ Quán: nón lá, ria mép
  (g) => { path(g, () => g.ellipse(0, 0.25, 0.55, 0.6, 0, 0, 7), '#ffcf9a'); path(g, () => { g.moveTo(-1, -0.12); g.lineTo(0, -1); g.lineTo(1, -0.12); g.quadraticCurveTo(0, 0.16, -1, -0.12) }, '#f0d68a'); for (const s of [-1, 1]) { dot(g, s * 0.2, 0.2, 0.07, INK); path(g, () => { g.moveTo(0, 0.42); g.quadraticCurveTo(s * 0.3, 0.3, s * 0.46, 0.56); g.quadraticCurveTo(s * 0.2, 0.6, 0, 0.46) }, INK, 0.05) } },
  // Ớt
  (g) => { path(g, () => { g.moveTo(-0.52, -0.6); g.bezierCurveTo(-0.1, -0.85, 0.35, -0.6, 0.42, -0.15); g.bezierCurveTo(0.5, 0.45, 0.1, 0.85, -0.7, 0.95); g.bezierCurveTo(-0.2, 0.55, -0.45, 0, -0.52, -0.6) }, '#ff3a2a'); path(g, () => { g.moveTo(-0.6, -0.55); g.quadraticCurveTo(-0.1, -1, 0.3, -0.62); g.quadraticCurveTo(-0.15, -0.6, -0.6, -0.55) }, '#4aa84a'); path(g, () => { g.moveTo(-0.12, -0.8); g.quadraticCurveTo(0, -1.05, 0.28, -1.02) }, undefined, 0.16); path(g, () => { g.moveTo(-0.2, -0.3); g.quadraticCurveTo(-0.05, 0.1, -0.18, 0.45) }, undefined, 0) },
]
export function pic(g: G, i: number, x: number, y: number, r: number) { g.save(); g.translate(x, y); g.scale(r, r); PIC[i](g); g.restore() }
/** Lá bài món nhậu. Tên lá do nơi hiển thị dịch sẵn. */
export const dishCard = (name: (i: number) => string) => (g: G, w: number, h: number, i: number) => {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h)
  g.fillStyle = TINT[i]; g.fillRect(0, h * 0.77, w, h * 0.23); g.globalAlpha = 0.16; g.beginPath(); g.arc(w / 2, h * 0.41, w * 0.42, 0, 7); g.fill(); g.globalAlpha = 1
  pic(g, i, w / 2, h * 0.41, w * 0.34)
  g.fillStyle = '#fff6e2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * 0.155}px ${FONT}`; g.fillText(name(i), w / 2, h * 0.892, w * 0.92)
}
export const pokerCard = drawCard52
/** Lưng bài của quán: nền xanh, vân sóng và con ốc. */
export function dishBack(g: G, w: number, h: number) {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.roundRect(w * 0.06, h * 0.045, w * 0.88, h * 0.91, w * 0.08); g.clip()
  g.fillStyle = '#134e5a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0b64a'; g.globalAlpha = 0.5; g.lineWidth = w * 0.02
  for (let y = 0; y < 12; y++) for (let x = -1; x < 6; x++) { g.beginPath(); g.arc((x + (y % 2) * 0.5 + 0.5) * w * 0.2, y * h * 0.09, w * 0.1, 0, Math.PI); g.stroke() }
  g.globalAlpha = 1; g.fillStyle = '#f0b64a'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.27, 0, 7); g.fill(); pic(g, 0, w / 2, h / 2, w * 0.18); g.restore()
}
/** Ô máy kéo: 0 tim, còn lại chanh, khế, chuông, ớt. */
export function symbol(g: G, i: number, x: number, y: number, r: number) {
  if (i === 4) return pic(g, 6, x, y, r)
  g.save(); g.translate(x, y); g.scale(r, r)
  if (i === 0) { path(g, () => { g.moveTo(0, 0.9); g.bezierCurveTo(-1.3, 0, -0.9, -0.95, -0.4, -0.85); g.bezierCurveTo(-0.15, -0.8, 0, -0.55, 0, -0.45); g.bezierCurveTo(0, -0.55, 0.15, -0.8, 0.4, -0.85); g.bezierCurveTo(0.9, -0.95, 1.3, 0, 0, 0.9) }, '#ff3f62'); path(g, () => g.arc(-0.42, -0.42, 0.22, 3.2, 4.6), undefined, 0) }
  else if (i === 1) { dot(g, 0, 0, 0.85, '#8fd04a', 0.1); dot(g, 0, 0, 0.62, '#eaf7b0'); path(g, () => { for (let k = 0; k < 4; k++) { const a = k * 0.785; g.moveTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6); g.lineTo(-Math.cos(a) * 0.6, -Math.sin(a) * 0.6) } }, undefined, 0.07) }
  else if (i === 2) path(g, () => { for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283 - 1.571, q = k % 2 ? 0.48 : 0.98; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.closePath() }, '#ffd23f')
  else { path(g, () => { g.moveTo(-0.75, 0.5); g.bezierCurveTo(-0.4, 0.3, -0.6, -0.8, 0, -0.85); g.bezierCurveTo(0.6, -0.8, 0.4, 0.3, 0.75, 0.5); g.closePath() }, '#f0a83a'); dot(g, 0, 0.68, 0.18, '#f0a83a', 0.1) }
  g.restore()
}
export function bomb(g: G, x: number, y: number, r: number) { g.save(); g.translate(x, y); g.scale(r, r); path(g, () => { g.moveTo(0.3, -0.5); g.quadraticCurveTo(0.45, -0.95, 0.85, -0.8) }, undefined, 0.14); dot(g, -0.05, 0.15, 0.72, '#2a2440', 0.1); dot(g, -0.3, -0.1, 0.16, '#fff'); dot(g, 0.85, -0.8, 0.2, '#ffb61e', 0.08); g.restore() }
/** Mặt nón số phận hay vòng quay lớn: cells[k] là màu và hình từng ô, ô 0 nằm trên đỉnh, đi theo chiều kim đồng hồ. */
export function disc(g: G, S: number, cells: { c: string; draw(g: G, x: number, y: number, r: number): void }[]) {
  const n = cells.length, R = S / 2
  cells.forEach((q, k) => { const a = (k / n) * 6.2832 - 1.5708, h = 3.1416 / n; g.fillStyle = q.c; g.beginPath(); g.moveTo(R, R); g.arc(R, R, R, a - h, a + h); g.closePath(); g.fill(); g.strokeStyle = '#1b1530'; g.lineWidth = S * 0.008; g.stroke(); g.save(); g.translate(R + Math.cos(a) * R * 0.68, R + Math.sin(a) * R * 0.68); g.rotate(a + 1.5708); q.draw(g, 0, 0, R * Math.min(0.2, 1.5 / n)); g.restore() })
}
