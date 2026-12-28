/** Bản đồ nhỏ ở góc và bản đồ lớn, cùng một cách vẽ. Dấu trên bản đồ lấy hết từ guide.ts. */
import { useEffect, useRef } from 'react'
import { getLang, tr } from '@arcade/sdk'
import { marks, type Goal } from './guide'
import type { Mode } from './kit'
import { pad } from './local'
import { H, MAPS, W, WALL, WATER, type GameMap } from './maps'

const base = new Map<string, HTMLCanvasElement>()
/** Nền bản đồ chỉ vẽ một lần cho mỗi cỡ. */
function ground(M: GameMap, k: number, names: boolean) {
  const key = `${M.id}${k.toFixed(2)}${names}${getLang()}`, old = base.get(key); if (old) return old
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k)
  const g = c.getContext('2d')!
  g.fillStyle = M.bg === WATER ? '#235a70' : '#1b1530'; g.fillRect(0, 0, c.width, c.height)
  for (const r of M.rooms) { g.fillStyle = r.col; g.fillRect(r.x * k, r.y * k, r.w * k, r.h * k) }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const t = M.grid[j * W + i], room = M.rooms.some((r) => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h)
    g.fillStyle = t === WALL ? (room ? '#4a3a48' : '#1b1530') : t === WATER ? '#235a70' : t === 3 ? 'rgba(27,21,48,.28)' : t === 4 ? '#5f9a4a' : room ? 'rgba(255,244,220,.12)' : '#a3927c'
    g.fillRect(i * k, j * k, k + 0.6, k + 0.6)
  }
  if (names) {
    const f = Math.max(13 * (devicePixelRatio || 1), k * 1.25); g.font = `700 ${f}px "Baloo 2", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    for (const r of M.rooms) {
      // Tên dài hơn phòng thì xuống dòng cho khỏi đè sang phòng bên
      const lines: string[] = []
      for (const w of tr(r.name).split(' ')) { const l = lines[lines.length - 1]; if (l && g.measureText(l + ' ' + w).width < Math.max(r.w * k, f * 3.4)) lines[lines.length - 1] = l + ' ' + w; else lines.push(w) }
      lines.forEach((l, i) => { const x = (r.x + r.w / 2) * k, y = (r.y + r.h / 2) * k + (i - (lines.length - 1) / 2) * f * 1.02; g.strokeStyle = 'rgba(27,21,48,.85)'; g.lineWidth = f * 0.28; g.strokeText(l, x, y); g.fillStyle = '#fff4dc'; g.fillText(l, x, y) })
    }
  }
  if (base.size > 6) base.clear()
  base.set(key, c); return c
}
const PIN: Record<string, [string, number]> = { task: ['#ffd23e', 0.95], table: ['#fff4dc', 0.8], hide: ['#7fe07a', 0.62], vent: ['#c25bff', 0.72], sab: ['#ff4b3e', 1.15], held: ['#22c36b', 1.15] }
export function MapView({ map, mode, goal, names = false, className = '' }: { map: number; mode: Mode; goal: Goal | null; names?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, M = MAPS[map], g = c.getContext('2d')!
    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * dpr); if (!w) return
      if (c.width !== w) { c.width = w; c.height = Math.round((w * H) / W) }
      const k = c.width / W, h = pad.hud, t = performance.now() / 1000, big = names ? 0.72 : 1
      g.drawImage(ground(M, k, names), 0, 0, c.width, c.height)
      if (!h) return
      const x = pad.x || h.x, y = pad.y || h.y
      if (pad.path.length && goal) { g.strokeStyle = goal.red ? '#ff4b3e' : '#ffd23e'; g.lineWidth = Math.max(2, k * 0.55); g.lineJoin = 'round'; g.setLineDash([k * 1.1, k * 0.9]); g.lineDashOffset = -t * k * 3; g.beginPath(); g.moveTo(x * k, y * k); for (const [a, b] of pad.path) g.lineTo(a * k, b * k); g.stroke(); g.setLineDash([]) }
      for (const m of marks(M, h, goal, mode)) {
        const px = m.x * k, py = m.y * k
        if (m.k === 'goal') { const r = k * (1.5 + Math.sin(t * 5) * 0.35) * big; g.strokeStyle = goal!.red ? '#ff4b3e' : '#ffffff'; g.lineWidth = k * 0.42 * big; g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); continue }
        const [col, s] = PIN[m.k], r = k * s * big
        if (m.k === 'sab' && t % 0.7 > 0.42) continue
        g.fillStyle = col; g.strokeStyle = '#1b1530'; g.lineWidth = Math.max(1, k * 0.25 * big); g.beginPath()
        // Hình khác nhau để người khó phân biệt màu vẫn đọc được: việc tròn, đường tắt vuông, chỗ nấp tam giác
        if (m.k === 'vent') g.rect(px - r, py - r, r * 2, r * 2); else if (m.k === 'hide') { g.moveTo(px, py - r * 1.2); g.lineTo(px + r * 1.15, py + r); g.lineTo(px - r * 1.15, py + r); g.closePath() } else g.arc(px, py, r, 0, 7)
        g.fill(); g.stroke()
      }
      g.save(); g.translate(x * k, y * k); g.rotate(pad.a); const r = k * 1.5 * big; g.fillStyle = '#2f8cff'; g.strokeStyle = '#fff'; g.lineWidth = k * 0.4 * big; g.lineJoin = 'round'; g.beginPath(); g.moveTo(r * 1.35, 0); g.lineTo(-r * 0.85, r * 0.95); g.lineTo(-r * 0.4, 0); g.lineTo(-r * 0.85, -r * 0.95); g.closePath(); g.fill(); g.stroke(); g.restore()
    }
    draw(); const id = setInterval(draw, 90); return () => clearInterval(id)
  }, [map, mode, goal?.id, names])
  return <canvas ref={ref} className={className} style={{ aspectRatio: `${W}/${H}` }} />
}
