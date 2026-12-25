import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { clamp, wrapAngle } from './math'
import { getLang, onLang, setLang } from './i18n'
import './controls.css'

export const useLang = () => useSyncExternalStore(onLang, getLang)
export function LangButton() {
  const l = useLang()
  return <button className="lang-btn" lang={l === 'vi' ? 'en' : 'vi'} onClick={() => setLang(l === 'vi' ? 'en' : 'vi')}>{l === 'vi' ? 'English' : 'Tiếng Việt'}</button>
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

export function PadButton(p: { onChange(down: boolean): void; className?: string; style?: CSSProperties; children?: ReactNode; disabled?: boolean; label?: string }) {
  const [down, setDown] = useState(false)
  const ptr = useRef<number | null>(null)
  const up = (id: number) => {
    if (ptr.current !== id) return
    ptr.current = null
    setDown(false)
    p.onChange(false)
  }
  return (
    <div role="button" aria-label={p.label} aria-disabled={p.disabled} style={p.style}
      className={`pad-btn ${p.className ?? ''} ${down ? 'is-down' : ''} ${p.disabled ? 'is-off' : ''}`}
      onPointerDown={(e) => {
        if (p.disabled || ptr.current !== null) return
        ptr.current = e.pointerId
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ }
        setDown(true)
        buzz(12)
        p.onChange(true)
      }}
      onPointerUp={(e) => up(e.pointerId)} onPointerCancel={(e) => up(e.pointerId)} onLostPointerCapture={(e) => up(e.pointerId)}>
      {p.children}
    </div>
  )
}

/** Cần gạt nổi: chạm đâu trong vùng thì tâm cần nằm ở đó. */
export function Stick(p: { onMove(x: number, y: number): void; className?: string; label?: string; children?: ReactNode }) {
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const o = useRef<{ id: number; x: number; y: number; r: number } | null>(null)
  const end = (id: number) => {
    if (o.current?.id !== id) return
    o.current = null
    setS(null)
    p.onMove(0, 0)
  }
  return (
    <div className={`pad-stick ${p.className ?? ''}`} aria-label={p.label}
      onPointerDown={(e) => {
        if (o.current) return
        const b = e.currentTarget.getBoundingClientRect()
        const r = Math.min(b.width, b.height, 190) * 0.36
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
        setS((v) => v && { ...v, dx, dy })
        p.onMove(l < 0.12 ? 0 : dx, l < 0.12 ? 0 : dy)
      }}
      onPointerUp={(e) => end(e.pointerId)} onPointerCancel={(e) => end(e.pointerId)} onLostPointerCapture={(e) => end(e.pointerId)}>
      <div className="pad-stick-base" style={s ? { left: s.x, top: s.y } : undefined}>
        <div className="pad-stick-knob" style={{ transform: `translate(${(s?.dx ?? 0) * 36}%, ${(s?.dy ?? 0) * 36}%)` }} />
      </div>
      {!s && p.children && <div className="pad-stick-hint">{p.children}</div>}
    </div>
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
