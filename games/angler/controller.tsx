import { useEffect, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { FIST, SHELF, TOOLS, WARES, WNO } from './data'
import { pad } from './look'

const SLOTS: Slots = { move: { ...MOVE, x: 36, y: 33 }, fire: { side: 'r', x: 39.5, y: 35.5, s: 33 }, use: { side: 'r', x: 38, y: 69, s: 24 }, zoom: { side: 'r', x: 13, y: 40, s: 21 }, jump: { side: 'r', x: 13, y: 15, s: 20 }, load: { side: 'r', x: 66, y: 24, s: 18 }, bomb: { side: 'r', x: 68, y: 47, s: 18 } }
const r2 = (v: number) => Math.round(v * 100) / 100, money = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.')
const Pic = ({ d }: { d: string }) => <svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.300" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
const T: Record<string, string> = { can: 'M4 21L18 4M18 4c3 3 2 7 1 10M19 14a2 2 0 1 1-2 2M7 17l3 2', sung: 'M3 8h17v4h-9l-1 3H7l-1 5H3zM11 12v2', hoacai: 'M2 9h20M2 12h13M15 9v3M2 9v6l5 1 3-4', tieulien: 'M2 8h15v4H2zM17 10h5M6 12l-1 6h3l1-6M12 12v5', ngam: 'M2 12h20M2 12v4l5-1M8 7h7v3H8zM11 12v4', lao: 'M3 21L19 5M19 5h-6M19 5v6M6 14l4 4', dao: 'M14 3l4 4L9 16l-4-1-1-3zM8 16l-4 5', tay: 'M6 12V9a2 2 0 0 1 4 0a2 2 0 0 1 4 0a2 2 0 0 1 4 0v5a6 6 0 0 1-12 1zM10 9v3M14 9v3' }
const I = { fire: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 .1 0', zoom: 'M10.500 4a6.500 6.500 0 1 0 .1 0M15.500 15.500L21 21', load: 'M20 12a8 8 0 1 1-3-6M20 3v5h-5', bomb: 'M10 9h4v11h-4zM12 9V6c0-2 3-1 4-3M5 5l2 2M19 9l-2 0', cast: 'M4 20L17 5M17 5c3 3 2 6 2 8M19 13v5', drop: 'M12 3v11M7 10l5 5 5-5M5 20h14', hand: 'M7 12V6a1.500 1.500 0 0 1 3 0v5V4a1.500 1.500 0 0 1 3 0v7V6a1.500 1.500 0 0 1 3 0v8c0 5-2 7-5 7s-5-2-7-6l-1-2c1-1 2-1 3 0z' }
const USE: Record<string, string> = { nhat: 'Nhặt cá', so: 'Nhặt sò', doi: 'Đổi con khác', nau: 'Bỏ nồi', khuay: 'Khuấy', muc: 'Múc món', ban: 'Bán hết', cuu: 'Giữ để cứu', goi: 'Gọi trùm', vat: 'Nhặt vật trùm', nop: 'Nộp Ông Tư', di: 'Nhổ neo' }

function Fire({ set, name, pic, hot }: { set(d: boolean): void; name: string; pic: string; hot: boolean }) {
  const at = useSlot('fire'), [on, setOn] = useState(false), o = useRef<{ id: number; x: number; y: number } | null>(null); if (!at) return null
  const up = (e: React.PointerEvent) => { if (o.current?.id !== e.pointerId) return; o.current = null; setOn(false); set(false) }
  return <div role="button" aria-label={tr(name)} className={`pad-btn round pad-item an-main ${hot ? 'an-hot' : ''} ${on ? 'is-down' : ''} ${at.edit?.sel ? 'is-sel' : ''}`} style={at.style} {...(at.edit ? at.edit.on : { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (o.current) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } setOn(true); buzz(10); set(true) }, onPointerMove: (e: React.PointerEvent) => { const c = o.current; if (c?.id !== e.pointerId) return; pad.turn(e.clientX - c.x, e.clientY - c.y, 1.2); c.x = e.clientX; c.y = e.clientY }, onPointerUp: up, onPointerCancel: up, onLostPointerCapture: up })}><div className="pad-face"><Pic d={pic} /><small>{tr(name)}</small></div></div>
}
export default function AnglerPad({ send, hud: h, me }: ControllerProps<any>) {
  const inp = useInput({ mx: 0, my: 0, y: 0, p: 0, sp: -1, f: false, z: false, u: false, j: 0, tl: FIST, r: 0, b: 0, buy: 0, w: 0, g: 0, gc: 0, h: 0, hc: 0 }, send), [, tick] = useState(0), redraw = () => tick((n) => n + 1), [gear, setGear] = useState(false), [shop, setShop] = useState(false); pad.hud = h
  useEffect(() => { pad.on = true; let id = 0; const f = () => { id = requestAnimationFrame(f); const c = inp.cur, w = { y: Math.round(pad.yaw * 1e4) / 1e4, p: Math.round(pad.pitch * 1e4) / 1e4, sp: pad.sp, f: pad.f, z: pad.zoom }; if ((Object.keys(w) as (keyof typeof w)[]).some((k) => w[k] !== c[k])) inp.set(w, w.f !== c.f) }; id = requestAnimationFrame(f); return () => { cancelAnimationFrame(id); pad.on = pad.f = pad.zoom = false; pad.mx = pad.my = 0; pad.hud = null } }, [])
  const idle = !h || h.ph === 'over', down = !idle && h.dn > 0, zoomable = !idle && !!TOOLS[h.tl].zoom
  useEffect(() => { if (idle || down) { pad.f = pad.zoom = false; pad.mx = pad.my = 0; inp.set({ mx: 0, my: 0, u: false }) } }, [idle, down]); useEffect(() => { if (!h?.shop) setShop(false) }, [h?.shop]); useEffect(() => { if (!zoomable) pad.zoom = false }, [zoomable])
  // Nút Dùng biến mất lúc còn đè thì coi như đã thả, không thì lần bấm sau không ăn
  const using = !!h?.use && h.use !== 'thu'; useEffect(() => { if (!using) inp.set({ u: false }, true) }, [using])
  const tap = (k: 'r' | 'b') => (d: boolean) => { if (d) inp.set({ [k]: inp.cur[k] + 1 }, true) }, last = useRef(new Map<number, { x: number; y: number }>())
  const touch = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } last.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }, onPointerMove: (e: React.PointerEvent<HTMLElement>) => { const o = last.current.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; pad.turn(dx, dy, 1 + Math.min(0.7, Math.hypot(dx, dy) * 0.022)); o.x = e.clientX; o.y = e.clientY }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { last.current.delete(e.pointerId) }, onPointerCancel: (e: React.PointerEvent<HTMLElement>) => { last.current.delete(e.pointerId) } }
  const btn = (slot: string, name: string, pic: string, on: (d: boolean) => void, o: { off?: boolean; cls?: string; txt?: string } = {}) => <PadButton slot={slot} label={tr(name)} className={o.cls ?? ''} disabled={o.off} onChange={on}><div className="pad-face"><Pic d={pic} /><small>{o.txt ?? tr(name)}</small></div></PadButton>
  const rod = !idle && h.tl === 0, hand = !idle && !!TOOLS[h.tl].hand, act = !rod ? (hand ? (h.tl === FIST ? 'Đấm' : 'Chém') : 'Bắn') : h.hg ? 'Thả cá' : h.line ? 'Kéo' : h.bob === 2 ? 'Giật' : h.bob >= 0 ? 'Thu dây' : 'Quăng'
  return (
    <PadArea id="angler" slots={SLOTS} className={`an ${idle || down ? 'watch' : ''}`} style={{ ['--c' as any]: me.color }}>
      <div className="an-look" aria-label={tr('Nhìn quanh')} {...touch} />
      {!idle && !down && <>
        <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { pad.mx = r2(x); pad.my = r2(y); inp.set({ mx: pad.mx, my: pad.my }, !x && !y) }} />
        <Fire set={(d) => { pad.f = d }} name={act} pic={rod ? (h.hg ? I.drop : I.cast) : hand ? T[TOOLS[h.tl].id] : I.fire} hot={h.bob === 2 || !!h.hg} />
        {h.use && h.use !== 'thu' && btn('use', USE[h.use], I.hand, (d) => inp.set({ u: d }, true), { cls: 'an-use' })}
        <PadButton slot="jump" icon="jump" label={tr('Nhảy')} onChange={(d) => { if (d) { pad.j = 1; inp.set({ j: inp.cur.j + 1 }, true) } }}>{tr('Nhảy')}</PadButton>
        {zoomable && btn('zoom', 'Ngắm', I.zoom, (d) => { if (d) { pad.zoom = !pad.zoom; redraw() } }, { cls: pad.zoom ? 'an-on' : '' })}
        {!rod && !hand && btn('load', 'Nạp đạn', I.load, tap('r'), { off: h.ld > 0 })}
        {h.bk >= 0 && btn('bomb', 'Pháo cá', I.bomb, tap('b'), { off: h.bk > 0, txt: h.bk > 0 ? String(h.bk) : undefined })}
        <div className="an-tools">{[FIST, ...h.gear].map((i: number) => <button key={i} aria-label={tr(TOOLS[i].name)} className={h.tl === i ? 'on' : ''} onClick={() => { buzz(8); inp.set({ tl: i }, true) }}><Pic d={T[TOOLS[i].id]} /></button>)}{Array.from({ length: Math.max(0, h.cap - h.gear.length) }, (_, i) => <i key={'o' + i} aria-hidden />)}</div>
        {h.luck > 0 && !shop && <div className="an-bet">{([['Đỏ', 'do'], ['Đen', 'den'], ['Xanh', 'xanh']] as const).map(([t, c], i) => <button key={c} className={c} onClick={() => { buzz(20); inp.set({ gc: i, g: inp.cur.g + 1 }, true) }}><b>{tr(t)}</b><small>x{i === 2 ? 14 : 2}</small></button>)}</div>}
        {h.bag.length > 1 && <div className="an-hold">{h.bag.map((b: any, i: number) => <button key={i} className={h.hd === i ? 'on' : ''} aria-label={tr('Cầm con {0}', i + 1)} onClick={() => { buzz(8); inp.set({ h: i, hc: inp.cur.hc + 1 }, true) }}>{i + 1}</button>)}</div>}
        {h.shop && !shop && <button className="an-open" onClick={() => setShop(true)}>{tr('Mua đồ')}</button>}
        {shop && <div className="an-shop"><header><b>{tr('Quầy cá')}</b><span>{money(h.cash)}</span><small>{tr('Ô đeo {0}/{1}', h.gear.length, h.cap)}</small><button aria-label={tr('Đóng')} onClick={() => setShop(false)}>✕</button></header><div>{SHELF.map((id) => { const i = WNO[id], w = WARES[i], c = h.cost[i], max = !c, sell = max && !!w.tool, lock = !max && h.lock[i]; return <button key={w.id} className={max ? 'max' : ''} disabled={sell ? false : max || lock || h.cash < c} onClick={() => { buzz(12); inp.set({ w: i + (sell ? 100 : 0), buy: inp.cur.buy + 1 }, true) }}><b>{tr(w.name)}</b><small>{tr(w.what)}</small><i>{w.cost.length > 1 ? w.cost.map((_, k) => <u key={k} className={k < h.lv[i] ? 'on' : ''} />) : null}</i><em>{sell ? tr('Bán lại {0}', money(w.cost[0] * 0.4)) : max ? tr('Đủ rồi') : lock ? tr('Đảo sau') : money(c)}</em></button> })}</div></div>}
      </>}
      {!idle && <button className="an-gear" aria-label={tr('Chỉnh tốc độ xoay')} onClick={() => setGear(!gear)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3.500" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></svg></button>}
      {gear && <div className="an-set"><p><span>{tr('Tốc độ xoay')}</span><button aria-label={tr('Chậm hơn')} onClick={() => { pad.sens = Math.max(1, pad.sens - 1); pad.save(); redraw() }}>−</button><b>{pad.sens}</b><button aria-label={tr('Nhanh hơn')} onClick={() => { pad.sens = Math.min(10, pad.sens + 1); pad.save(); redraw() }}>+</button></p><button onClick={() => setGear(false)}>{tr('Xong')}</button></div>}
    </PadArea>
  )
}
