import { useEffect, useMemo, useRef } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import './controller.css'
import MatPad from './matpad'
import { setup } from './sim'
import { chart, LANES } from './songs'
export interface Hud { t: number; i: number; n: number; sc: number; combo: number; h: number[]; f: boolean; m: number; out: number; phase: string; pass: number; rank: number; acc: number; e: number }
const LANE = ['#ff4fa0', '#ffc12e', '#3fc8ff', '#7be05a']
/** Hai ngón tay là hai chân. Chạm để dậm, giữ để đứng, miết sang làn bên để lướt. Nốt cũng chạy ngay trên điện thoại. */
export default function DancePad(p: ControllerProps<Hud>) { return setup(p.options).pad === 'mat' ? <MatPad {...p} /> : <LanePad {...p} /> }
function LanePad({ send, hud: h, me, options }: ControllerProps<Hud>) {
  const inp = useInput({ c: [0, 0, 0, 0], m: 0 }, send), cv = useRef<HTMLCanvasElement>(null), cfg = useMemo(() => setup(options), [options]), N = LANES[cfg.lvl], notes = useMemo(() => chart(cfg.song, cfg.lvl, cfg.mode === 'crew' ? h?.n ?? 1 : 0), [cfg, h?.n]), tap = useRef(new Map<number, { x: number; y: number; l: number }>()), sync = useRef({ off: NaN, at: 0 }), cur = useRef(h); cur.current = h; const flash = useRef<{ j: number; t: number }>({ j: -1, t: 0 }), old = useRef<number[]>([])
  if (h && h.h.join() !== old.current.join()) { const j = h.h.findIndex((v, i) => v > (old.current[i] ?? 0)); if (j >= 0 && old.current.length) flash.current = { j, t: performance.now() }; old.current = h.h }
  useEffect(() => { if (!h) return; const now = performance.now() / 1000, o = h.t - now, s = sync.current; if (Number.isNaN(s.off) || Math.abs(o - s.off) > 0.4 || o > s.off) s.off = o; else s.off += (o - s.off) * 0.06; s.at = now }, [h?.t])
  const put = () => { let m = 0; tap.current.forEach((q) => (m |= 1 << q.l)); inp.set({ c: [...inp.cur.c], m }, true) }, lane = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - r.left) / r.width) * N))) }, step = (l: number) => { inp.cur.c = inp.cur.c.map((v, i) => (i === l ? v + 1 : v)); buzz(12) }
  useEffect(() => {
    const c = cv.current!; let id = 0, last = 0
    const draw = () => {
      id = requestAnimationFrame(draw); const g = c.getContext('2d')!, W = c.clientWidth, H = c.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D) } g.setTransform(D, 0, 0, D, 0, 0); const now = performance.now() / 1000, h = cur.current, live = h?.phase === 'play' && now - sync.current.at < 1.2; if (live) last = now + sync.current.off; const t = last, w = W / N, Y = H * 0.74, sp = H * (cfg.mod === 'fast' ? 1.4 : 1) * [0.55, 0.75, 1.05][cfg.lvl]
      g.fillStyle = '#1a1030'; g.fillRect(0, 0, W, H); for (let l = 0; l < N; l++) { const on = [...tap.current.values()].some((q) => q.l === l); g.fillStyle = LANE[l]; g.globalAlpha = on ? 0.34 : 0.1; g.fillRect(l * w + 2, 0, w - 4, H); g.globalAlpha = on ? 1 : 0.65; g.lineWidth = 5; g.strokeStyle = LANE[l]; g.beginPath(); g.ellipse(l * w + w / 2, Y, Math.min(w * 0.36, 62), Math.min(H * 0.13, 46), 0, 0, 7); g.stroke() } g.globalAlpha = 1
      if (h && !Number.isNaN(sync.current.off)) for (let k = 0; k < notes.length; k++) { const n = notes[k], y = Y - (n.t - t) * sp, y2 = y - n.d * sp; if (y2 > Y + 30 || (!n.d && y > Y + 30)) continue; if (y < -50) break; const my = n.w < 0 || n.w === h.i, x = n.l * w + w / 2, z = Math.min(w * 0.3, 50); g.globalAlpha = (my ? 1 : 0.16) * (cfg.mod === 'hide' ? Math.max(0, Math.min(1, (Y - y - H * 0.18) / (H * 0.15))) : 1); if (n.s >= 0) { g.strokeStyle = '#fff4dc'; g.lineWidth = 10; g.beginPath(); g.moveTo(n.s * w + w / 2, y + (n.t - notes[k - 1].t) * sp); g.lineTo(x, y); g.stroke() } if (n.d) { g.fillStyle = LANE[n.l]; g.fillRect(x - z * 0.34, y2, z * 0.68, Math.min(y, Y) - y2) } shoe(g, x, Math.min(y, n.d ? Y : y), z, LANE[n.l]) } g.globalAlpha = 1
      const f = [...tap.current.values()].sort((a, b) => a.x - b.x); f.forEach((q, i) => shoe(g, q.x, q.y - 34, Math.min(w * 0.42, 66), me.color, f.length > 1 ? (i ? 0.16 : -0.16) : 0))
      const j = flash.current, q = (performance.now() - j.t) / 600; if (j.j >= 0 && q < 1) { g.globalAlpha = 1 - q; g.font = `800 ${Math.round(H * 0.13)}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#1b1230'; g.fillStyle = ['#ffe27a', '#8be86a', '#8ad0ff', '#ff8a7a'][j.j]; const s = tr(['Tuyệt!', 'Giỏi', 'Được', 'Hụt'][j.j]); g.strokeText(s, W / 2, H * 0.42 - q * 20); g.fillText(s, W / 2, H * 0.42 - q * 20); g.globalAlpha = 1 }
    }
    draw(); return () => cancelAnimationFrame(id)
  }, [N, notes, cfg, me.color])
  const end = (e: React.PointerEvent) => { if (tap.current.delete(e.pointerId)) put() }
  return (
    <div className="pad da-pad" style={{ ['--c' as any]: me.color }}>
      <canvas ref={cv} role="application" aria-label={tr('Sàn nhảy hai ngón tay')} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(), l = lane(e); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } tap.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top, l }); step(l); put() }}
        onPointerMove={(e) => { const q = tap.current.get(e.pointerId); if (!q) return; const r = e.currentTarget.getBoundingClientRect(), l = lane(e); q.x = e.clientX - r.left; q.y = e.clientY - r.top; if (l !== q.l) { q.l = l; step(l); put() } }} onPointerUp={end} onPointerCancel={end} />
      <div className="da-top"><b>{h ? h.sc : 0}</b><span>{h ? (h.combo > 4 ? tr('chuỗi {0}', h.combo) : tr('chuẩn {0}%', h.acc)) : ''}</span></div>
      <div className={`da-m ${h?.f ? 'f' : ''}`}><span>{h?.f ? tr('Cao hứng! x2') : h && h.e >= 0 ? tr('Năng lượng {0}', h.e) : tr('Cao hứng')}</span><i><s style={{ width: `${h?.m ?? 0}%` }} /></i></div>
      {h && h.t < 0 && <p className="da-tip">{tr('Hai ngón tay là hai chân: chạm để dậm, giữ để đứng, miết để lướt')}</p>}
      {h && (h.out > 0 || h.phase !== 'play') && <div className="da-out"><b>{h.phase !== 'play' ? (h.pass < 0 ? tr('Chưa đạt!') : tr('Hết bài!')) : tr('Bạn rời sàn rồi')}</b><span>{h.phase !== 'play' ? tr('chuẩn {0}%', h.acc) : tr('Cổ vũ bạn bè nhé')}</span></div>}
    </div>
  )
}
/** Chiếc giày nhìn từ trên, mũi hướng lên. */
function shoe(g: CanvasRenderingContext2D, x: number, y: number, k: number, c: string, a = 0) { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = Math.max(2.5, k * 0.07); g.strokeStyle = '#1b1230'; const p = (s: number) => { g.beginPath(); g.moveTo(0, -k * 0.95 * s); g.bezierCurveTo(k * 0.75 * s, -k * 0.95 * s, k * 0.5 * s, 0, k * 0.44 * s, k * 0.4 * s); g.bezierCurveTo(k * 0.44 * s, k * 0.95 * s, -k * 0.44 * s, k * 0.95 * s, -k * 0.44 * s, k * 0.4 * s); g.bezierCurveTo(-k * 0.5 * s, 0, -k * 0.75 * s, -k * 0.95 * s, 0, -k * 0.95 * s); g.closePath() }; p(1); g.fillStyle = '#fff4dc'; g.fill(); g.stroke(); p(0.82); g.fillStyle = c; g.fill(); g.lineWidth = k * 0.09; g.strokeStyle = '#fff4dc'; g.lineCap = 'round'; for (const v of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(-k * 0.2, v * k); g.lineTo(k * 0.2, v * k); g.stroke() } g.restore() }
