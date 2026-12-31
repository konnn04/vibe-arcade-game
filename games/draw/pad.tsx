import { usePaperDetail } from './detail'
/** Bàn vẽ trên điện thoại: một ngón vẽ, hai ngón phóng to và kéo giấy, công cụ không bao giờ đè lên giấy. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as PE } from 'react'
import { tr } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import { blank, decode, encode, inkSize, MAX_INK, MAX_OPS, paint, paintStroke, penPart, S, simplify, SIZES, type Op, type Stroke, type Tool } from './ink'

type Pick = 'p' | 'e' | 'f' | 'l' | 'r' | 'o'
export const PALETTE = ['#1b1530', '#ffffff', '#9aa0ab', '#8a5a32', '#e8382f', '#ff8a1f', '#ffd21f', '#8fd14f', '#27a857', '#4cc9e8', '#2f7df6', '#2b3a9e', '#8b4bd1', '#ff74b1', '#ffd2a8', '#c68642']
/** Công cụ đang cầm, giữ qua các lượt. */
const kit: { tool: Pick; color: string; size: number; solid: boolean } = { tool: 'p', color: '#1b1530', size: 1, solid: false }

const ICONS: Record<string, string> = {
  p: 'M4 20l1-5L16 4l4 4L9 19z M13 7l4 4', e: 'M8 20l-5-5 10-11 8 7-9 9z M7 10l8 8 M11 20h10', f: 'M5 11l8-8 7 7-8 8z M5 11h15 M21 15c1.5 2 2 3 2 4a2 2 0 01-4 0c0-1 .5-2 2-4z',
  l: 'M5 19L19 5', r: 'M4 6h16v12H4z', o: 'M12 5c5 0 9 3 9 7s-4 7-9 7-9-3-9-7 4-7 9-7z', undo: 'M9 5L4 10l5 5 M4 10h10a6 6 0 010 12h-3', redo: 'M15 5l5 5-5 5 M20 10H10a6 6 0 000 12h3', clear: 'M5 7h14 M9 7V4h6v3 M7 7l1 14h8l1-14', zoom: 'M10 4a6 6 0 100 12 6 6 0 000-12z M15 15l6 6 M7 10h6',
}
const NAMES: Record<string, string> = { p: 'Bút', e: 'Tẩy', f: 'Đổ màu', l: 'Đường thẳng', r: 'Chữ nhật', o: 'Bầu dục' }
export const Icon = ({ n, fill }: { n: string; fill?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden><path d={ICONS[n]} fill={fill ? 'currentColor' : 'none'} /></svg>

export interface PadProps {
  ops: Op[]
  onChange(ops: Op[]): void
  /** Nét có sẵn, không xoá khỏi nền được. */
  base?: Op[]
  /** Khung trước, hiện mờ. */
  onion?: Op[]
  blind?: boolean
  /** Gửi nét đang kéo để TV vẽ theo. */
  live?(op: Op | null): void
  /** Hoạ sĩ giả: chỉ một nét bút, màu cố định. */
  one?: string
  locked?: boolean
  head: ReactNode
  done: ReactNode
}

interface Cur { id: number; t: Tool; c: string; w: number; pts: number[]; from: number; at: number; moved: number; sx: number; sy: number; drawn: number; sent: number }

export function DrawPad({ ops, onChange, base, onion, blind, live, one, locked, head, done }: PadProps) {
  const detail = usePaperDetail()
  const [, bump] = useState(0), again = () => bump((v) => v + 1)
  const [armed, setArmed] = useState(false), [zoom, setZoom] = useState(1)
  const frame = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), ink = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), ghost = useRef<HTMLCanvasElement>(null), dot = useRef<HTMLElement>(null)
  const cur = useRef<Cur | null>(null), pts = useRef(new Map<number, [number, number]>()), cam = useRef({ z: 1, x: 0, y: 0 }), pinch = useRef<{ d: number; z: number; px: number; py: number } | null>(null), lock = useRef(false), stylus = useRef(false)
  const redo = useRef<Op[]>([]), shown = useRef<{ base?: Op[]; ops: Op[] }>({ ops: [] })
  const full = ops.length >= (one ? 1 : MAX_OPS) || inkSize(ops) >= MAX_INK - 600
  const tool: Pick = one ? 'p' : kit.tool, size = one ? 1 : kit.size, color = one ?? kit.color
  const g2 = (c: HTMLCanvasElement | null) => c!.getContext('2d', { willReadFrequently: true })!

  // Vẽ lại giấy: chỉ thêm nét mới nếu được, còn hoàn tác thì vẽ lại hết
  useLayoutEffect(() => {
    const g = g2(ink.current), was = shown.current
    if (was.base === base && ops.length >= was.ops.length && was.ops.every((o, i) => ops[i] === o) && (was.ops.length || was.base)) { for (const o of ops.slice(was.ops.length)) paintStroke(g, decode(o)) }
    else paint(g, [...(base ?? []), ...ops])
    shown.current = { base, ops }
    if (!cur.current) g2(top.current).clearRect(0, 0, S, S)
  }, [ops, base])
  useEffect(() => { const c = ghost.current; if (!c) return; const g = g2(c); if (onion) paint(g, onion); else blank(g) }, [onion])

  const place = () => { const { z, x, y } = cam.current; view.current!.style.transform = `translate(${x}px, ${y}px) scale(${z})`; setZoom(z) }
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = frame.current!.getBoundingClientRect(), { z, x, y } = cam.current, inner = frame.current!.clientWidth, border = (r.width - inner) / 2
    return [((e.clientX - r.left - border - x) / z / inner) * S, ((e.clientY - r.top - border - y) / z / inner) * S]
  }
  const stroke = (c: Cur): Stroke => ({ t: c.t, c: c.c, w: SIZES[c.w], p: c.pts })
  const cancel = () => { if (!cur.current) return; cur.current = null; g2(top.current).clearRect(0, 0, S, S); live?.(null) }
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 } }

  const down = (e: PE) => {
    e.preventDefault()
    if (e.pointerType === 'pen') stylus.current = true
    // Đã dùng bút cảm ứng thì ngón tay chỉ để kéo giấy; vệt chạm quá to là lòng bàn tay
    else if (e.pointerType === 'touch' && e.width > 60) return
    if (pts.current.size >= 2) return
    const c = cur.current
    // Đang kéo một nét dài mà có thêm ngón chạm vào thì đó là chạm nhầm
    if (c && pts.current.size === 1 && c.moved > 50 && performance.now() - c.at > 300) return
    try { frame.current!.setPointerCapture(e.pointerId) } catch { /* sự kiện giả lập */ }
    pts.current.set(e.pointerId, [e.clientX, e.clientY])
    if (pts.current.size === 2) {
      cancel(); lock.current = true
      const { d, mx, my } = two(), r = frame.current!.getBoundingClientRect(), k = cam.current
      pinch.current = { d, z: k.z, px: (mx - r.left - k.x) / k.z, py: (my - r.top - k.y) / k.z }
      return
    }
    if (lock.current || locked || (stylus.current && e.pointerType === 'touch')) return
    if (full) { buzz([30, 40, 30]); return }
    const [x, y] = at(e), t: Tool = tool === 'r' ? (kit.solid ? 'R' : 'r') : tool === 'o' ? (kit.solid ? 'O' : 'o') : tool
    cur.current = { id: e.pointerId, t, c: color, w: size, pts: [x, y], from: ops.length, at: performance.now(), moved: 0, sx: e.clientX, sy: e.clientY, drawn: 0, sent: 0 }
    if (t === 'p' || t === 'e') { penPart(g2(top.current), stroke(cur.current), 0, 1); cur.current.drawn = 1 }
    mark(x, y)
  }
  const mark = (x: number, y: number) => { const d = dot.current; if (d) { d.style.left = x / 8 + '%'; d.style.top = y / 8 + '%'; d.style.opacity = '1' } }
  const move = (e: PE) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, [e.clientX, e.clientY])
    const p = pinch.current
    if (p && pts.current.size === 2) {
      const { d, mx, my } = two(), r = frame.current!.getBoundingClientRect(), w = frame.current!.clientWidth, z = Math.max(1, Math.min(5, (p.z * d) / p.d))
      cam.current = { z, x: Math.min(0, Math.max(w - w * z, mx - r.left - p.px * z)), y: Math.min(0, Math.max(w - w * z, my - r.top - p.py * z)) }
      place()
      return
    }
    const c = cur.current
    if (!c || c.id !== e.pointerId) return
    const all = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? []
    c.moved = Math.max(c.moved, Math.hypot(e.clientX - c.sx, e.clientY - c.sy))
    const g = g2(top.current), min = 2.5 / cam.current.z
    if (c.t === 'p' || c.t === 'e') {
      for (const q of all.length ? all : [e.nativeEvent]) {
        const [x, y] = at(q), n = c.pts.length
        if (Math.hypot(x - c.pts[n - 2], y - c.pts[n - 1]) >= min && n < 3000) c.pts.push(x, y)
      }
      const n = c.pts.length / 2
      if (n > c.drawn) { penPart(g, stroke(c), c.drawn - 1, n); c.drawn = n }
      mark(c.pts[n * 2 - 2], c.pts[n * 2 - 1])
    } else {
      const [x, y] = at(e)
      c.pts = [c.pts[0], c.pts[1], x, y]
      if (c.t !== 'f') { g.clearRect(0, 0, S, S); paintStroke(g, stroke(c)) }
      mark(x, y)
    }
    if (live && c.t !== 'f' && performance.now() - c.sent > 90) { c.sent = performance.now(); live(encode(c.t, c.c, c.w, c.pts)) }
  }
  const up = (e: PE) => {
    if (!pts.current.delete(e.pointerId)) return
    if (pts.current.size < 2) pinch.current = null
    if (!pts.current.size) lock.current = false
    const c = cur.current
    if (!c || c.id !== e.pointerId) return
    cur.current = null
    if (dot.current) dot.current.style.opacity = '0'
    const shape = c.t !== 'p' && c.t !== 'e' && c.t !== 'f'
    if (e.type === 'pointercancel' || (c.t === 'f' && c.moved > 14) || (shape && c.moved < 6)) { g2(top.current).clearRect(0, 0, S, S); live?.(null); return }
    const op = encode(c.t, c.c, c.w, c.t === 'p' || c.t === 'e' ? simplify(c.pts) : c.pts)
    redo.current = []
    onChange([...ops, op])
  }

  const set = (p: Partial<typeof kit>) => { Object.assign(kit, p); buzz(8); again() }
  const undo = () => { if (!ops.length || locked) return; redo.current.push(ops[ops.length - 1]); buzz(8); onChange(ops.slice(0, -1)) }
  const redoIt = () => { const o = redo.current.pop(); if (o && !locked) { buzz(8); onChange([...ops, o]) } }
  const clear = () => {
    if (locked) return
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 2200); return }
    setArmed(false); redo.current = []
    // Xoá cũng là một nét nên hoàn tác lại được; giấy đầy thì bỏ sạch
    onChange(one || full ? [] : base?.length || ops.length ? [...ops, encode('c', '#ffffff', 0, [])] : ops)
  }
  const btn = (k: Pick) => <button key={k} className="dw-tool" aria-label={tr(NAMES[k])} aria-pressed={tool === k} disabled={!!one && k !== 'p'} onClick={() => set(k === tool && (k === 'r' || k === 'o') ? { solid: !kit.solid } : { tool: k })}><Icon n={k} fill={kit.solid && (k === 'r' || k === 'o')} /></button>

  return (
    <div data-detail={detail || undefined} className="dw dw-pad">
      <div className="dw-head">{head}</div>
      <div className="dw-area">
        <div className={`dw-paper ${blind ? 'blind' : ''}`} ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="dw-view" ref={view}>
            <canvas ref={ink} width={S} height={S} />
            <canvas ref={top} width={S} height={S} />
            {onion && <canvas ref={ghost} className="ghost" width={S} height={S} />}
            {blind && <i className="dw-dot" ref={dot} />}
          </div>
          {blind && <span className="dw-blind">{tr('Bịt mắt: nét vẽ đang được giấu')}</span>}
          {zoom > 1.02 && <button className="dw-unzoom" onPointerDown={(e) => e.stopPropagation()} onClick={() => { cam.current = { z: 1, x: 0, y: 0 }; place() }}><Icon n="zoom" /> ×{zoom.toFixed(1)}</button>}
          {full && !one && <span className="dw-full">{tr('Giấy đầy rồi')}</span>}
        </div>
      </div>
      <div className="dw-colors">
        {!one && PALETTE.map((c) => <button key={c} aria-label={c} aria-pressed={color === c} style={{ background: c }} onClick={() => set({ color: c, ...(tool === 'e' && { tool: 'p' }) })} />)}
        {!one && <label className="dw-custom" style={{ ['--c' as any]: PALETTE.includes(color) ? 'transparent' : color }} aria-label={tr('Màu khác')}><input type="color" value={color} onChange={(e) => set({ color: e.target.value, ...(tool === 'e' && { tool: 'p' }) })} /></label>}
        {one && <p className="dw-one"><i style={{ background: one }} />{tr('Đúng một nét, màu của bạn')}</p>}
      </div>
      <div className="dw-tools">
        <div className="dw-sizes">{SIZES.map((w, i) => <button key={w} aria-label={tr('Cỡ {0}', i + 1)} aria-pressed={size === i} disabled={!!one} onClick={() => set({ size: i })}><i style={{ width: 4 + i * 5, height: 4 + i * 5, background: tool === 'e' ? '#fff' : color }} /></button>)}</div>
        <div className="dw-kit">
          {(['p', 'e', 'f', 'l', 'r', 'o'] as Pick[]).map(btn)}
          <button className="dw-tool" aria-label={tr('Hoàn tác')} disabled={!ops.length || locked} onClick={undo}><Icon n="undo" /></button>
          <button className="dw-tool" aria-label={tr('Làm lại')} disabled={!redo.current.length || locked} onClick={redoIt}><Icon n="redo" /></button>
          <button className={`dw-tool ${armed ? 'armed' : ''}`} aria-label={tr('Xoá hết')} disabled={locked} onClick={clear}>{armed ? tr('Xoá?') : <Icon n="clear" />}</button>
        </div>
      </div>
      <div className="dw-done">{done}</div>
    </div>
  )
}
