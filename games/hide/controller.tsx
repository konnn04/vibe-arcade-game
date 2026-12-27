import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { pad } from './look'

/** Hai phe hai bộ nút riêng, bộ nào cũng dời được. */
const HUNT: Slots = { move: { ...MOVE, x: 36, y: 33 }, fire: { side: 'r', x: 39.5, y: 35.5, s: 33 }, jump: { side: 'r', x: 12, y: 40, s: 20 }, pep: { side: 'r', x: 13, y: 63, s: 20 }, net: { side: 'r', x: 36, y: 64, s: 19 }, det: { side: 'r', x: 13, y: 16, s: 20 }, fire2: { side: 'l', x: 11, y: 63, s: 18 } }
const HIDE: Slots = { move: { ...MOVE, x: 36, y: 33 }, morph: { side: 'r', x: 39, y: 36, s: 30 }, lock: { side: 'r', x: 13, y: 38, s: 24 }, rot: { side: 'r', x: 13, y: 14, s: 19 }, jump: { side: 'r', x: 36, y: 11, s: 18 }, decoy: { side: 'r', x: 13, y: 62, s: 19 }, flour: { side: 'r', x: 35, y: 65, s: 19 }, taunt: { side: 'r', x: 57, y: 62, s: 19 } }
const GONE: Slots = { ghost: { side: 'r', x: 20, y: 30, s: 30 }, next: { side: 'r', x: 50, y: 22, s: 24 } }
const r2 = (v: number) => Math.round(v * 100) / 100

/** Kéo ngón tay trên này là xoay góc nhìn; onDown báo giữ hay thả. */
function useDrag(onDown?: (d: boolean) => void) {
  const o = useRef<{ id: number; x: number; y: number } | null>(null), up = (e: React.PointerEvent) => { if (o.current?.id !== e.pointerId) return; o.current = null; onDown?.(false) }
  return { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (o.current) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } onDown?.(true) }, onPointerMove: (e: React.PointerEvent<HTMLElement>) => { const c = o.current; if (!c || c.id !== e.pointerId) return; const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY; pad.turn(dx, dy, 1 + Math.min(0.7, Math.hypot(dx, dy) * 0.022)) }, onPointerUp: up, onPointerCancel: up, onLostPointerCapture: up }
}
const Pic = ({ d }: { d: string }) => <svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
const I = { fire: 'M3 17L15 5l4 4L7 21zM17 3l4 4', pep: 'M8 9h8l2 4v7H6v-7zM9 5h6v4H9zM10 14h.1M14 14h.1M12 17h.1', net: 'M3 19c0-9 4-14 9-14s9 5 9 14zM8 19c0-7 2-11 4-14M16 19c0-7-2-11-4-14M4 14h16', det: 'M5 11c0 6 4 8 8 8s6-4 6-8l-4 2c-3-1-3-6-6-7-2 0-3 1-4 3l-2 1zM11 19v3M14 19v3', morph: 'M4 8a8 8 0 0 1 14-2M18 2v4h-4M20 16a8 8 0 0 1-14 2M6 22v-4h4M9 9h6v6H9z', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', rot: 'M20 12a8 8 0 1 1-3-6M20 3v4h-4', decoy: 'M4 8h9v9H4zM11 5h9v9', flour: 'M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9 0 4 4 0 0 1 1 8zM8 19h.1M12 20h.1M16 19h.1', taunt: 'M12 3a9 9 0 1 0 .1 0M8.500 10h.1M15.500 10h.1M8 14h8M12 14v3a2 2 0 0 0 4 0v-3', next: 'M5 5l8 7-8 7zM18 5v14' }
function Fire({ slot, set, big }: { slot: string; set(d: boolean): void; big?: boolean }) {
  const at = useSlot(slot), [on, setOn] = useState(false), drag = useDrag((d) => { setOn(d); if (d) buzz(10); set(d) }); if (!at) return null
  return <div role="button" aria-label={tr(big ? 'Bắn' : 'Bắn tay trái')} className={`pad-btn round pad-item ${big ? 'hc-main' : ''} ${on ? 'is-down' : ''} ${at.edit?.sel ? 'is-sel' : ''}`} style={at.style} {...(at.edit ? at.edit.on : drag)}><Pic d={I.fire} /></div>
}

export default function HidePad({ send, hud: h, me }: ControllerProps<any>) {
  const inp = useInput({ mx: 0, my: 0, y: 0, p: 0, sp: -1, f: false, l: false, r: 0, j: 0, m: 0, mk: 0, d: 0, b: 0, t: 0, g: 0, e: 0, n: 0 }, send), press = useRef([false, false]), [gear, setGear] = useState(false), [, redraw] = useState(0), look = useDrag(), [lock, setLock] = useState(false), [aim, setAim] = useState(false); pad.hud = h
  useEffect(() => {
    pad.on = true; let id = 0
    const f = () => { id = requestAnimationFrame(f); const c = inp.cur, y = Math.round(pad.yaw * 1e4) / 1e4, p = Math.round(pad.pitch * 1e4) / 1e4, fire = press.current[0] || press.current[1], r = r2(pad.r); pad.f = fire; setLock(pad.lock); setAim(pad.aim >= 0); if (fire !== c.f || pad.lock !== c.l) inp.set({ f: fire, l: pad.lock, y, p, r, sp: pad.sp }, true); else if (y !== c.y || p !== c.p || pad.sp !== c.sp || r !== c.r) inp.set({ y, p, r, sp: pad.sp }) }
    f(); return () => { cancelAnimationFrame(id); pad.on = pad.f = pad.spin = pad.lock = false; pad.mx = pad.my = 0; pad.hud = null }
  }, [])
  useEffect(() => { press.current = [false, false]; pad.spin = false }, [h?.ro, h?.st, h?.ph])
  const tap = (k: 'd' | 'b' | 't' | 'g' | 'e' | 'n') => (d: boolean) => { if (d) inp.set({ [k]: inp.cur[k] + 1 }, true) }, jump = (d: boolean) => { if (d) { pad.j = 1; pad.lock = false; inp.set({ j: inp.cur.j + 1, l: false }, true) } }, sens = (v: number) => { pad.sens = Math.min(10, Math.max(1, pad.sens + v)); pad.save(); redraw((n) => n + 1) }
  const move = <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { pad.mx = r2(x); pad.my = r2(y); inp.set({ mx: pad.mx, my: pad.my }, !x && !y) }} />, btn = (slot: string, name: string, pic: string, on: (d: boolean) => void, o: { off?: boolean; cls?: string; txt?: ReactNode } = {}) => <PadButton slot={slot} label={tr(name)} className={o.cls ?? ''} disabled={o.off} onChange={on}><div className="pad-face"><Pic d={pic} /><small>{o.txt ?? tr(name)}</small></div></PadButton>
  const idle = !h || h.ph === 'show' || h.ph === 'over', gone = !idle && h.ro && h.st, hunt = h?.ph === 'hunt', kind = idle ? 'watch' : gone ? 'gone' : h.ro ? 'hide' : 'hunt'
  return (
    <PadArea key={kind} id={kind === 'hide' ? 'hide-tron' : kind === 'gone' ? 'hide-xem' : 'hide'} slots={kind === 'hide' ? HIDE : kind === 'gone' ? GONE : HUNT} className={`hc ${idle || gone ? 'watch' : ''}`} style={{ ['--c' as any]: me.color }}>
      <div className="hc-look" aria-label={tr('Nhìn quanh')} {...look} />
      {kind === 'hunt' && hunt && !h.st && <>{move}
        <Fire slot="fire" big set={(d) => { press.current[0] = d }} /><Fire slot="fire2" set={(d) => { press.current[1] = d }} />
        <PadButton slot="jump" icon="jump" label={tr('Nhảy')} onChange={jump}>{tr('Nhảy')}</PadButton>
        {btn('pep', 'Bom tiêu', I.pep, tap('g'), { off: !h.pep, txt: `×${h.pep}` })}
        {btn('net', 'Nơm tre', I.net, tap('n'), { off: !h.nom, txt: `×${h.nom}` })}
        {btn('det', 'Gà dò', I.det, tap('e'), { off: h.dcd > 0, cls: h.det ? 'hc-on' : '', txt: h.dcd > 0 ? h.dcd : undefined })}</>}
      {kind === 'hide' && <>{move}
        {btn('morph', 'Biến', I.morph, (d) => { if (d && pad.aim >= 0) { pad.lock = false; inp.set({ m: inp.cur.m + 1, mk: pad.aim, l: false }, true) } }, { cls: `hc-main ${aim ? 'hc-go' : ''}`, off: hunt && !h.morph, txt: hunt ? `×${h.morph}` : undefined })}
        {btn('lock', lock ? 'Đã khoá' : 'Đứng im', I.lock, (d) => { if (d) { pad.lock = !pad.lock; setLock(pad.lock) } }, { cls: lock ? 'hc-on' : '', off: h.k < 0 })}
        {btn('rot', 'Xoay', I.rot, (d) => { pad.spin = d }, { off: h.k < 0 })}
        <PadButton slot="jump" icon="jump" label={tr('Nhảy')} onChange={jump}>{tr('Nhảy')}</PadButton>
        {hunt && btn('decoy', 'Hàng nhái', I.decoy, tap('d'), { off: !h.dec, txt: `×${h.dec}` })}
        {hunt && btn('flour', 'Tung bột', I.flour, tap('b'), { off: !h.flour, txt: `×${h.flour}` })}
        {hunt && btn('taunt', 'Trêu', I.taunt, tap('t'), { off: h.tc > 0, txt: h.tc > 0 ? h.tc : undefined })}</>}
      {kind === 'gone' && <>{!h.back && btn('ghost', 'Huýt lạc hướng', I.taunt, tap('t'), { off: h.tc > 0, cls: 'hc-main', txt: h.tc > 0 ? h.tc : tr('Huýt') })}{btn('next', 'Xem người khác', I.next, (d) => { if (d) pad.next++ }, { txt: tr('Đổi') })}</>}
      <button className="hc-gear" aria-label={tr('Chỉnh tốc độ xoay')} onClick={() => setGear(!gear)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3.500" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></svg></button>
      {gear && <div className="hc-set"><p><span>{tr('Tốc độ xoay')}</span><button aria-label={tr('Chậm hơn')} onClick={() => sens(-1)}>−</button><b>{pad.sens}</b><button aria-label={tr('Nhanh hơn')} onClick={() => sens(1)}>+</button></p><button onClick={() => setGear(false)}>{tr('Xong')}</button></div>}
    </PadArea>
  )
}
