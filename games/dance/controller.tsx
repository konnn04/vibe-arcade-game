import { useEffect, useMemo, useRef } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import './controller.css'
import MatPad from './matpad'
import { setup } from './sim'
import { chart, LANES, stepOf } from './songs'
export interface Hud { t: number; i: number; n: number; sc: number; combo: number; h: number[]; f: boolean; m: number; out: number; phase: string; pass: number; rank: number; acc: number; e: number }
const LANE = ['#ff4fa0', '#ffc12e', '#3fc8ff', '#7be05a']
/** Hai ngón tay là hai chân. Chạm để dậm, giữ để đứng, miết sang làn bên để lướt. Nốt cũng chạy ngay trên điện thoại. */
export default function DancePad(p: ControllerProps<Hud>) { return setup(p.options).pad === 'mat' ? <MatPad {...p} /> : <LanePad {...p} /> }
function LanePad({ send, hud: h, me, options, paused }: ControllerProps<Hud>) {
  const inp = useInput({ c: [0, 0, 0, 0], m: 0 }, send), cv = useRef<HTMLCanvasElement>(null), cfg = useMemo(() => setup(options), [options]), N = LANES[cfg.lvl], notes = useMemo(() => chart(cfg.song, cfg.lvl, cfg.mode === 'crew' ? h?.n ?? 1 : 0), [cfg, h?.n]), tap = useRef(new Map<number, { x: number; y: number; l: number }>()), sync = useRef({ off: NaN, at: 0 }), cur = useRef(h); cur.current = h; const flash = useRef<{ j: number; t: number }>({ j: -1, t: 0 }), old = useRef<number[]>([]), geo = useRef({ far: 1, Y: 0, H: 1, W: 1 })
  const frozen = useRef(paused)
  frozen.current = paused
  if (h && h.h.join() !== old.current.join()) { const j = h.h.findIndex((v, i) => v > (old.current[i] ?? 0)); if (j >= 0 && old.current.length) flash.current = { j, t: performance.now() }; old.current = h.h }
  useEffect(() => { if (!h) return; const now = performance.now() / 1000, o = h.t - now, s = sync.current; if (Number.isNaN(s.off) || Math.abs(o - s.off) > 0.4 || o > s.off) s.off = o; else s.off += (o - s.off) * 0.06; s.at = now }, [h?.t])
  const put = () => { let m = 0; tap.current.forEach((q) => (m |= 1 << q.l)); inp.set({ c: [...inp.cur.c], m }, true) }, lane = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), q = geo.current, y = Math.max(q.Y, Math.min(q.H, e.clientY - r.top)), s = q.far + (1 - q.far) * y / q.H; return Math.max(0, Math.min(N - 1, Math.floor((((e.clientX - r.left - q.W / 2) / s + q.W / 2) / q.W) * N))) }, step = (l: number) => { inp.cur.c = inp.cur.c.map((v, i) => (i === l ? v + 1 : v)); buzz(12) }
  useEffect(() => {
    const c = cv.current!; let id = 0, last = 0
    const draw = () => {
      id = requestAnimationFrame(draw); const g = c.getContext('2d')!, W = c.clientWidth, H = c.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D) } g.setTransform(D, 0, 0, D, 0, 0); const now = performance.now() / 1000, h = cur.current, live = !frozen.current && h?.phase === 'play' && now - sync.current.at < 1.2; if (live) last = now + sync.current.off; else if (frozen.current && h) last = h.t
      // Đường chạy phối cảnh: xa thì hẹp, gần thì rộng. s là độ to tại một độ cao, ở đáy màn là 1. Nằm ngang nghiêng nhiều hơn để thấy nốt lao tới.
      const t = last, flat = W > H, far = flat ? 0.24 : 0.5, Y = H * (flat ? 0.76 : 0.8), hy = (Y / H) * (1 - far) + far, ahead = [1.9, 1.5, 1.15][cfg.lvl] / (cfg.mod === 'fast' ? 1.4 : 1), kd = (1 / far - 1 / hy) / ahead; geo.current = { far, Y, H, W }
      const at = (dt: number) => 1 / Math.max(1 / 1.15, 1 / hy + dt * kd), yOf = (s: number) => ((s - far) / (1 - far)) * H, w = W / N, X = (l: number, s: number) => W / 2 + (l * w - W / 2) * s
      const quad = (l0: number, l1: number, s0: number, m0: number, m1: number, s1: number) => { g.beginPath(); g.moveTo(X(l0, s0), yOf(s0)); g.lineTo(X(l1, s0), yOf(s0)); g.lineTo(X(m1, s1), yOf(s1)); g.lineTo(X(m0, s1), yOf(s1)); g.closePath() }
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a1a5c'); bg.addColorStop(1, '#1a1030'); g.fillStyle = bg; g.fillRect(0, 0, W, H); quad(0, N, 1, 0, N, far); g.fillStyle = '#140b26'; g.fill()
      // Vạch phách trôi về phía người chơi
      const bt = stepOf(cfg.song) * 4; for (let k = Math.ceil((t - 0.3) / bt); k * bt < t + ahead; k++) { const s = at(k * bt - t); g.strokeStyle = '#fff'; g.globalAlpha = k % 4 ? 0.1 : 0.3; g.lineWidth = (k % 4 ? 2 : 4) * s; g.beginPath(); g.moveTo(X(0, s), yOf(s)); g.lineTo(X(N, s), yOf(s)); g.stroke() }
      const lit = (l: number) => [...tap.current.values()].some((q) => q.l === l), rx = Math.min(w * 0.42 * hy, 74), ry = rx * (flat ? 0.5 : 0.72)
      for (let l = 0; l < N; l++) { const on = lit(l), f = g.createLinearGradient(0, 0, 0, Y); f.addColorStop(0, LANE[l] + '08'); f.addColorStop(1, LANE[l]); g.globalAlpha = on ? 0.5 : 0.16; g.fillStyle = f; quad(l, l + 1, 1, l, l + 1, far); g.fill(); g.globalAlpha = on ? 1 : 0.7; g.lineWidth = 5; g.strokeStyle = LANE[l]; g.beginPath(); g.ellipse(X(l + 0.5, hy), Y, rx, ry, 0, 0, 7); if (on) { g.fillStyle = LANE[l] + '66'; g.fill() } g.stroke() }
      g.globalAlpha = 0.45; g.strokeStyle = '#fff'; g.lineWidth = 2; for (let l = 0; l <= N; l++) { g.beginPath(); g.moveTo(X(l, far), 0); g.lineTo(X(l, 1), H); g.stroke() } g.globalAlpha = 1
      if (h && !Number.isNaN(sync.current.off)) {
        const see: number[] = []; for (let k = 0; k < notes.length; k++) { const n = notes[k]; if (n.t - t > ahead) break; if (n.t + n.d < t - 0.12) continue; see.push(k) }
        for (const k of see.reverse()) {
          const n = notes[k], my = n.w < 0 || n.w === h.i, s = at(n.t - t), nx = notes[k + 1], c = n.l + 0.5, hid = (q: number) => (cfg.mod === 'hide' ? Math.max(0, Math.min(1, ((q - t) / ahead - 0.2) / 0.18)) : 1), al = my ? 1 : 0.16, slide = nx && nx.s >= 0 && n.d > 0
          // Đuôi giữ; nếu cuối đuôi là bước vuốt thì dải uốn sang làn kế, có mũi tên chỉ hướng
          if (n.d) { const e = n.t + n.d, bend = slide ? Math.max(n.t + 0.01, e - Math.min(n.d * 0.55, bt * 0.6)) : e, a0 = Math.max(n.t, t), hold = n.t < t && lit(n.l); g.globalAlpha = al * hid(a0) * (n.t < t && !hold ? 0.45 : 0.9); g.fillStyle = LANE[n.l]
            if (bend > a0) { quad(c - 0.16, c + 0.16, at(a0 - t), c - 0.16, c + 0.16, Math.max(far, at(bend - t))); g.fill(); g.strokeStyle = '#fff4dc'; g.lineWidth = 2; g.stroke() }
            if (slide && e > t) { const m = nx.l + 0.5, q0 = Math.max(bend, t), k0 = (q0 - bend) / (e - bend), c0 = c + (m - c) * k0, s0 = at(q0 - t), s1 = Math.max(far, at(e - t)), gr = g.createLinearGradient(0, yOf(s0), 0, yOf(s1) - 1); gr.addColorStop(0, LANE[n.l]); gr.addColorStop(1, LANE[nx.l]); g.fillStyle = gr; quad(c0 - 0.16, c0 + 0.16, s0, m - 0.16, m + 0.16, s1); g.fill(); g.strokeStyle = '#fff4dc'; g.lineWidth = 2; g.stroke() } }
          if (n.t < t - 0.12 || (n.t < t && n.d && lit(n.l))) continue
          g.globalAlpha = al * hid(n.t) * Math.min(1, (ahead - (n.t - t)) * 6); const z = Math.min(w * 0.36, 62) * s, x = X(c, s), y = yOf(s)
          if (n.s >= 0) arrow(g, x, y, z, LANE[n.l], n.l > n.s ? 1 : -1); else { g.save(); g.translate(x, y); g.scale(1, flat ? 0.72 : 0.88); shoe(g, 0, 0, z, LANE[n.l]); g.restore() }
        } g.globalAlpha = 1 }
      const f = [...tap.current.values()].sort((a, b) => a.x - b.x); f.forEach((q, i) => shoe(g, q.x, q.y - 34, Math.min(w * 0.36, 60), me.color, f.length > 1 ? (i ? 0.16 : -0.16) : 0))
      const j = flash.current, q = (performance.now() - j.t) / 600; if (j.j >= 0 && q < 1) { g.globalAlpha = 1 - q; g.font = `800 ${Math.round(Math.max(17, Math.min(H * 0.061, W * 0.054)))}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#1b1230'; g.fillStyle = ['#ffe27a', '#8be86a', '#8ad0ff', '#ff8a7a'][j.j]; const s = tr(['Tuyệt!', 'Giỏi', 'Được', 'Hụt'][j.j]); g.strokeText(s, W * 0.12, H * 0.26 - q * 6); g.fillText(s, W * 0.12, H * 0.26 - q * 6); g.globalAlpha = 1 }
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
/** Bước vuốt: hình thoi có mũi tên chỉ sang làn mới. */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, k: number, c: string, d: number) { g.save(); g.translate(x, y); g.scale(d, 0.8); g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(-k, 0); g.lineTo(0, -k * 0.9); g.lineTo(k, 0); g.lineTo(0, k * 0.9); g.closePath(); g.fillStyle = '#fff4dc'; g.fill(); g.lineWidth = Math.max(2.5, k * 0.1); g.strokeStyle = '#1b1230'; g.stroke(); g.scale(0.78, 0.78); g.fillStyle = c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = k * 0.24; g.beginPath(); for (const o of [-0.3, 0.16]) { g.moveTo(k * o, -k * 0.34); g.lineTo(k * (o + 0.32), 0); g.lineTo(k * o, k * 0.34) } g.stroke(); g.restore() }
