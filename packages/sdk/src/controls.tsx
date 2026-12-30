import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { clamp, wrapAngle } from './math'
import { getLang, onLang, setLang , tr } from './i18n'
import { Ico, useSlot } from './layout'
import './controls.css'

export const useLang = () => useSyncExternalStore(onLang, getLang)
const ICONS = {
  lang: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  sound: <><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor" /><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor" /><path d="M16 9.500l5 5M21 9.500l-5 5" /></>,
  gfx: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.600" fill="currentColor" /><circle cx="8" cy="17" r="2.600" fill="currentColor" /></>,
  full: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  exit: <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
}
/** Nút chỉ có hình; rê chuột hoặc dùng bàn phím tới thì mở rộng ra hiện chữ. */
export function IconButton({ icon, label, tag, onClick, lang }: { icon: keyof typeof ICONS; label: string; tag?: string; onClick(): void; lang?: string }) {
  return <button className="icon-btn" lang={lang} aria-label={label} onClick={onClick}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[icon]}</svg>{tag && <i>{tag}</i>}<span><em>{label}</em></span></button>
}
export function LangButton() {
  const l = useLang(), to = l === 'vi' ? 'en' : 'vi'
  return <IconButton icon="lang" tag={l.toUpperCase()} lang={to} label={to === 'en' ? 'English' : 'Tiếng Việt'} onClick={() => setLang(to)} />
}
export function toggleFull() { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}) }
const onFull = (f: () => void) => { document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }
/** iPhone không cho trang web phóng to toàn màn hình nên ẩn nút, đỡ bấm mà không có gì xảy ra. */
export function FullButton() {
  const on = useSyncExternalStore(onFull, () => !!document.fullscreenElement)
  if (!document.documentElement.requestFullscreen) return null
  return <IconButton icon={on ? 'exit' : 'full'} label={tr(on ? 'Thu nhỏ' : 'Toàn màn hình')} onClick={toggleFull} />
}

export function buzz(p: number | number[]) {
  try { navigator.vibrate?.(p) } catch { /* máy không hỗ trợ rung */ }
}

/**
 * Gửi trạng thái nút, không gửi sự kiện: mất một gói thì gói sau tự sửa.
 * Đổi nút gửi ngay, cần gạt gửi tối đa 40 lần/giây, đứng yên vẫn nhắc lại mỗi 200ms.
 */
export function useInput<T extends object>(initial: T, send: (d: T) => void) {
  const sendRef = useRef(send)
  sendRef.current = send
  const api = useMemo(() => {
    const cur = { ...initial }
    let dirty = true
    let last = 0
    const flush = () => { dirty = false; last = performance.now(); sendRef.current(cur) }
    return {
      cur,
      set(p: Partial<T>, urgent = false) { Object.assign(cur, p); dirty = true; if (urgent) flush() },
      tick() { if (dirty || performance.now() - last > 200) flush() },
      reset() { Object.assign(cur, initial); flush() },
    }
  }, [])
  useEffect(() => {
    const t = setInterval(api.tick, 25)
    const hide = () => { if (document.hidden) api.reset() }
    document.addEventListener('visibilitychange', hide)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide) }
  }, [api])
  return api
}

export function PadButton(p: { onChange(down: boolean): void; /** Ngón tay đang đè đã kéo ngang bao nhiêu điểm ảnh. */ onDrag?(dx: number): void; className?: string; style?: CSSProperties; children?: ReactNode; disabled?: boolean; label?: string; /** Chỗ đặt trong PadArea, nhờ vậy người chơi dời được. */ slot?: string; icon?: string }) {
  const at = useSlot(p.slot)
  const [down, setDown] = useState(false)
  const ptr = useRef<number | null>(null), from = useRef(0)
  const up = (id: number) => {
    if (ptr.current !== id) return
    ptr.current = null
    setDown(false)
    p.onChange(false)
  }
  const body = p.icon ? <div className="pad-face"><Ico n={p.icon} /><small>{p.children}</small></div> : p.children
  if (at?.edit) return <div className={`pad-btn round pad-item ${p.className ?? ''} ${at.edit.sel ? 'is-sel' : ''}`} aria-label={p.label} style={{ ...p.style, ...at.style }} {...at.edit.on}>{body}</div>
  return (
    <div role="button" aria-label={p.label} aria-disabled={p.disabled} style={at ? { ...p.style, ...at.style } : p.style}
      className={`pad-btn ${at ? 'round pad-item' : ''} ${p.className ?? ''} ${down ? 'is-down' : ''} ${p.disabled ? 'is-off' : ''}`}
      onPointerDown={(e) => {
        if (p.disabled || ptr.current !== null) return
        ptr.current = e.pointerId; from.current = e.clientX
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ }
        setDown(true)
        buzz(12)
        p.onChange(true)
      }}
      onPointerMove={p.onDrag && ((e) => { if (ptr.current === e.pointerId) p.onDrag!(e.clientX - from.current) })}
      onPointerUp={(e) => up(e.pointerId)} onPointerCancel={(e) => up(e.pointerId)} onLostPointerCapture={(e) => up(e.pointerId)}>
      {body}
    </div>
  )
}

/** Cần gạt nổi: chạm đâu trong vùng thì tâm cần nằm ở đó. */
export function Stick(p: { onMove(x: number, y: number): void; className?: string; label?: string; children?: ReactNode; slot?: string }) {
  const at = useSlot(p.slot)
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const o = useRef<{ id: number; x: number; y: number; r: number } | null>(null)
  const end = (id: number) => {
    if (o.current?.id !== id) return
    o.current = null
    setS(null)
    p.onMove(0, 0)
  }
  const size = at ? { width: at.d, height: at.d, margin: `${-at.d / 2}px 0 0 ${-at.d / 2}px` } : undefined
  const L = at?.q.side !== 'r', zw = at ? at.W * 0.47 : 0, ox = L ? 0 : at!.W - zw
  if (at?.edit) return <div className={`pad-item pad-stick-edit ${at.edit.sel ? 'is-sel' : ''}`} aria-label={p.label} style={at.style} {...at.edit.on}><div className="pad-stick-base" style={size}><div className="pad-stick-knob" /></div></div>
  return (
    <div className={`pad-stick ${at ? 'pad-zone' : ''} ${p.className ?? ''}`} aria-label={p.label} style={at ? { left: ox, width: zw, opacity: at.style.opacity } : undefined}
      onPointerDown={(e) => {
        if (o.current) return
        const b = e.currentTarget.getBoundingClientRect()
        const r = at ? at.d * 0.42 : Math.min(b.width, b.height, 190) * 0.36
        o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, r }
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ }
        setS({ x: e.clientX - b.left, y: e.clientY - b.top, dx: 0, dy: 0 })
      }}
      onPointerMove={(e) => {
        const c = o.current
        if (!c || c.id !== e.pointerId) return
        let dx = (e.clientX - c.x) / c.r
        let dy = (e.clientY - c.y) / c.r
        const l = Math.hypot(dx, dy)
        if (l > 1) { dx /= l; dy /= l }
        // Kéo quá xa thì tâm cần chạy theo ngón tay, nhờ vậy đổi hướng là ăn ngay
        if (l > 1.4) { const k = (l - 1.4) * c.r; c.x += dx * k; c.y += dy * k; setS((v) => v && { x: v.x + dx * k, y: v.y + dy * k, dx, dy }) } else setS((v) => v && { ...v, dx, dy })
        p.onMove(l < 0.12 ? 0 : dx, l < 0.12 ? 0 : dy)
      }}
      onPointerUp={(e) => end(e.pointerId)} onPointerCancel={(e) => end(e.pointerId)} onLostPointerCapture={(e) => end(e.pointerId)}>
      <div className="pad-stick-base" style={{ ...size, ...(s ? { left: s.x, top: s.y } : at ? { left: at.x - ox, top: at.y } : null) }}>
        <div className="pad-stick-knob" style={{ transform: `translate(${(s?.dx ?? 0) * 36}%, ${(s?.dy ?? 0) * 36}%)` }} />
      </div>
      {!s && p.children && <div className="pad-stick-hint">{p.children}</div>}
    </div>
  )
}

/** Nút đánh to: bấm là đánh, giữ rồi kéo là ngắm. onAim(x, y, đang bấm); chưa kéo thì x = y = 0. */
export function AimButton(p: { slot: string; onAim(x: number, y: number, down: boolean): void; className?: string; label?: string; icon: string; children?: ReactNode }) {
  const at = useSlot(p.slot), [s, setS] = useState<{ x: number; y: number } | null>(null), o = useRef<{ id: number; x: number; y: number; far: boolean } | null>(null)
  if (!at) return null
  const end = (id: number) => { if (o.current?.id !== id) return; o.current = null; setS(null); p.onAim(0, 0, false) }
  const face = <><i className="pad-aim-ring" /><div className="pad-aim-knob" style={{ transform: s ? `translate(${s.x * at.d * 0.3}px, ${s.y * at.d * 0.3}px)` : undefined }}><Ico n={p.icon} /><small>{p.children}</small></div></>
  if (at.edit) return <div className={`pad-aim pad-item ${p.className ?? ''} ${at.edit.sel ? 'is-sel' : ''}`} aria-label={p.label} style={at.style} {...at.edit.on}>{face}</div>
  return (
    <div role="button" aria-label={p.label} className={`pad-aim pad-item ${p.className ?? ''} ${s ? 'is-down' : ''}`} style={at.style}
      onPointerDown={(e) => { if (o.current) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } buzz(12); setS({ x: 0, y: 0 }); p.onAim(0, 0, true) }}
      onPointerMove={(e) => { const c = o.current; if (!c || c.id !== e.pointerId) return; const r = at.d * 0.36, dx = (e.clientX - c.x) / r, dy = (e.clientY - c.y) / r, l = Math.hypot(dx, dy); if (l > 0.3) c.far = true; if (!c.far || l < 0.12) return; const k = Math.max(l, 1); setS({ x: dx / k, y: dy / k }); p.onAim(dx / l, dy / l, true); if (l > 1.5) { c.x += (dx / l) * (l - 1.5) * r; c.y += (dy / l) * (l - 1.5) * r } }}
      onPointerUp={(e) => end(e.pointerId)} onPointerCancel={(e) => end(e.pointerId)} onLostPointerCapture={(e) => end(e.pointerId)}>{face}</div>
  )
}

const rad = Math.PI / 180
/** Độ nghiêng kiểu vô lăng, -1..1. Dùng vector trọng lực nên đúng ở mọi chiều cầm máy. */
export function rollFrom(beta: number, gamma: number, screenAngle: number) {
  const ux = -Math.cos(beta * rad) * Math.sin(gamma * rad)
  const uy = Math.sin(beta * rad)
  const a = screenAngle * rad
  const right = Math.cos(a) * ux - Math.sin(a) * uy
  return clamp(-right / Math.sin(38 * rad), -1, 1)
}
/** Hướng mặt lưng điện thoại chỉ tới, dùng để ngắm. */
export function aimFrom(alpha: number, beta: number, gamma: number) {
  const [ca, sa, cb, sb, cg, sg] = [Math.cos(alpha * rad), Math.sin(alpha * rad), Math.cos(beta * rad), Math.sin(beta * rad), Math.cos(gamma * rad), Math.sin(gamma * rad)]
  const x = -(ca * sg + sa * sb * cg)
  const y = -(sa * sg - ca * sb * cg)
  const z = -(cb * cg)
  return { yaw: Math.atan2(x, y), pitch: Math.asin(clamp(z, -1, 1)) }
}
const screenAngle = () => screen.orientation?.angle ?? (Number((window as any).orientation) || 0)

export function useTilt(on: boolean, cb: (roll: number) => void) {
  const f = useRef(cb)
  f.current = cb
  useEffect(() => {
    if (!on) return
    const h = (e: DeviceOrientationEvent) => { if (e.beta !== null && e.gamma !== null) f.current(rollFrom(e.beta, e.gamma, screenAngle())) }
    window.addEventListener('deviceorientation', h)
    return () => window.removeEventListener('deviceorientation', h)
  }, [on])
}
/** Gọi lại với lượng xoay (radian) kể từ lần đo trước. */
export function useGyroAim(on: boolean, cb: (dYaw: number, dPitch: number) => void) {
  const f = useRef(cb)
  f.current = cb
  useEffect(() => {
    if (!on) return
    let last: { yaw: number; pitch: number } | null = null
    const h = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return
      const a = aimFrom(e.alpha, e.beta, e.gamma)
      if (last && Math.abs(a.pitch) < 1.35) f.current(wrapAngle(a.yaw - last.yaw), a.pitch - last.pitch)
      last = a
    }
    window.addEventListener('deviceorientation', h)
    return () => window.removeEventListener('deviceorientation', h)
  }, [on])
}
