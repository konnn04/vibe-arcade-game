import { useEffect, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useGyroAim, useInput } from '@arcade/sdk/controls'
import { Ico, MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { Bomb, GUNICON } from './icons'
import { GUNS, MAIN, PISTOL, PRICE, TOAD } from './kit'
import { useLean } from './lean'
import { Toss } from './toss'
import { pad, XHAIR, XKIND, XSIZE } from './look'

interface Hud { cash: number; buy: boolean; round: number; bomb: boolean; action: string; site: number; progress: number; ph: string; hp: number; w: number; main: number; next: number; mag: number; max: number; rl: boolean; toad: number; nade: number; burn: number; fog: number; st: number; wait: number; pick: boolean }
/** Xếp theo thói quen của game bắn súng trên điện thoại; người chơi vẫn dời được. */
const LAY: Slots = { move: { ...MOVE, x: 36, y: 33 }, fire: { side: 'r', x: 39.5, y: 35.5, s: 33 }, aim: { side: 'r', x: 13, y: 63, s: 20 }, jump: { side: 'r', x: 12, y: 40, s: 20 }, low: { side: 'r', x: 13, y: 16, s: 19 }, load: { side: 'r', x: 35, y: 9.5, s: 16 }, nade: { side: 'r', x: 36, y: 64, s: 18 }, fire2: { side: 'l', x: 11, y: 63, s: 18 } }
const r2 = (v: number) => Math.round(v * 100) / 100

/** Kéo ngón tay trên này là xoay góc nhìn; onDown báo giữ hay thả. */
function useDrag(onDown?: (d: boolean) => void) {
  const o = useRef<{ id: number; x: number; y: number } | null>(null), up = (id: number) => { if (o.current?.id !== id) return; o.current = null; onDown?.(false) }
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (o.current) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } onDown?.(true) },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => { const c = o.current; if (!c || c.id !== e.pointerId) return; const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY; const l = Math.hypot(dx, dy); pad.turn(dx, dy, 1 + Math.min(0.7, l * 0.022)) },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => up(e.pointerId), onPointerCancel: (e: React.PointerEvent<HTMLElement>) => up(e.pointerId), onLostPointerCapture: (e: React.PointerEvent<HTMLElement>) => up(e.pointerId),
  }
}
function Fire({ slot, set, big }: { slot: string; set(d: boolean): void; big?: boolean }) {
  const at = useSlot(slot), [on, setOn] = useState(false), drag = useDrag((d) => { setOn(d); if (d) buzz(10); set(d) }); if (!at) return null
  return <div role="button" aria-label={tr(big ? 'Bắn' : 'Bắn tay trái')} className={`pad-btn round pad-item fc-fire ${big ? 'big' : ''} ${on ? 'is-down' : ''} ${at.edit?.sel ? 'is-sel' : ''}`} style={at.style} {...(at.edit ? at.edit.on : drag)}><svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M9 21h6v-9c0-4-1.500-7-3-9-1.500 2-3 5-3 9zM8.500 22h7v1.500h-7z" /></svg></div>
}
const GunPic = ({ w }: { w: number }) => pad.pics[w] ? <img src={pad.pics[w]} alt="" draggable={false} /> : <svg viewBox="0 0 24 18" fill="currentColor" aria-hidden><path d={GUNICON[w]} /></svg>

/** Bốn chỉ số để so súng, quy về 0..1. */
const statsOf = (w: number): [string, number][] => { const g = GUNS[w]; return [['Lực bắn', Math.min(1, (g.dmg * g.pel) / 100)], ['Tốc độ bắn', Math.min(1, (g.burst ? g.burst / (g.rest! + (g.burst - 1) / g.rate) : g.rate) / 11)], ['Tầm xa', Math.min(1, g.far / 40)], ['Chạy nhanh', (g.walk - 0.8) / 0.28]] }

export default function FpsPad({ send, hud: h, caps, me }: ControllerProps<Hud>) {
  const inp = useInput({ use: false, mx: 0, my: 0, y: 0, p: 0, sp: -1, f: false, a: false, c: false, ln: 0, j: 0, r: 0, g: 0, w: 0, b: 0, s: 0, buyRound: 0, m: undefined as number | undefined }, send)
  const press = useRef([false, false]), hud = useRef(h), manual = useRef(false), hs = useRef({ t: 0, use: false, on: false, at: 0, n: 0 }), [gear, setGear] = useState(false), [gyro, setGyro] = useState(false), [low, setLow] = useState(false), [aim, setAim] = useState(false), [, redraw] = useState(0), look = useDrag()
  useGyroAim(gyro, (y, p) => { pad.turn(-y * 520 / pad.sens, -p * 560 / pad.sens) })
  const lean = useRef(() => {})
  hud.current = h
  const wants = () => { const g = GUNS[hud.current?.w ?? 1]; return !manual.current && hud.current?.w !== TOAD && (pad.hold === 2 || (pad.hold === 1 && !!g.scope)) }
  const tilt = useLean(() => manual.current || (hs.current.use && hs.current.on), (v) => { if (!v && hs.current.use && hs.current.on) { shut(); hs.current.use = true; hs.current.t = Infinity } setAim(v); manual.current = v; pad.a = v; inp.set({ a: v }, true) }, (v) => { pad.ln = v; inp.set({ ln: v }, true) })
  lean.current = tilt.reset
  const shut = () => { const q = hs.current; q.use = q.on = false; q.at = 0 }
  /** Giữ nút Bắn: chạm nhanh thì bắn thường, giữ thì mở ngắm rồi thả ra mới bắn. Súng liên thanh thì vừa ngắm vừa bắn. */
  const trigger = (i: number, d: boolean) => {
    const was = press.current[0] || press.current[1], q = hs.current; press.current[i] = d; const now = press.current[0] || press.current[1]
    if (now && !was) { const on = q.on; q.use = wants(); q.on = on && q.use; q.t = performance.now(); q.at = 0 }
    else if (!now && was && q.use) { if (q.t === Infinity || (q.on && GUNS[hud.current?.w ?? 1].auto)) shut(); else { q.at = performance.now(); q.n = pad.n } }
  }
  useEffect(() => { pad.on = true; let id = 0; const f = () => { id = requestAnimationFrame(f); const c = inp.cur, y = Math.round(pad.yaw * 1e4) / 1e4, p = Math.round(pad.pitch * 1e4) / 1e4, T = performance.now(), q = hs.current, down = press.current[0] || press.current[1], gun = GUNS[hud.current?.w ?? 1]; if (q.use && down && !q.on && T - q.t > 170 && pad.can) { q.on = true; buzz(8) } const pulse = q.at > 0 && (T - q.at < 90 || (pad.n === q.n && pad.can && T - q.at < 450)); if (q.at && !pulse) shut(); const a = manual.current || q.on; if (a !== pad.a) { pad.a = a; inp.set({ a }, true) } if (!a && pad.ln) lean.current(); const fire = pulse || (down && (!q.use || (q.on && gun.auto))) || (pad.auto && pad.hot && pad.can); pad.f = fire; if (fire !== c.f) inp.set({ f: fire, y, p, sp: pad.sp }, true); else if (y !== c.y || p !== c.p || pad.sp !== c.sp) inp.set({ y, p, sp: pad.sp }) }; f(); return () => { cancelAnimationFrame(id); pad.on = false; pad.f = pad.a = pad.c = false; pad.mx = pad.my = 0 } }, [])
  pad.can = !!h && h.mag > 0 && !h.rl && h.st === 0
  // Vào lại sân thì đứng thẳng, bỏ ngắm
  useEffect(() => { if (h?.st) { setLow(false); setAim(false); manual.current = false; shut(); pad.c = pad.a = false; inp.set({ a: false, c: false }); tilt.reset() } }, [h?.st])
  const tap = (k: 'r' | 'g' | 'w' | 'b' | 's') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 }, true), num = (k: string, v: number, lo: number, hi: number) => { (pad as any)[k] = Math.min(hi, Math.max(lo, v)); pad.save(); redraw((n) => n + 1) }
  useEffect(() => { if (!h?.action && inp.cur.use) inp.set({ use: false }, true) }, [h?.action])
  const action = h?.action && tr(h.action === 'plant' ? 'Giữ để đặt {0}' : 'Giữ để gỡ {0}', 'AB'[h.site])
  // Lúc vừa bị hạ thì chừa màn hình cho đoạn phim, bấm nút mới mở bảng chọn súng
  const [arm, setArm] = useState(false), dead = !!h && h.st === 1 && !h.bomb && h.ph !== 'ready'
  useEffect(() => { if (!dead) setArm(false) }, [dead])
  const choose = h && h.pick && (dead ? arm : h.ph === 'ready')
  const canSwap = h && (h.main !== PISTOL || h.toad > 0)

  return (
    <PadArea id="fps" slots={LAY} className={`fc ${choose || h?.st ? 'choose' : ''}`} style={{ ['--c' as any]: me.color }}>
      <div className="fc-look" aria-label={tr('Nhìn quanh')} {...look} />
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { pad.mx = r2(x); pad.my = r2(y); inp.set({ mx: pad.mx, my: pad.my }, !x && !y) }} />
      <Fire slot="fire" big set={(d) => { trigger(0, d) }} />
      <Fire slot="fire2" set={(d) => { trigger(1, d) }} />
      <PadButton slot="aim" icon="aim" className={`pad-lean ${aim ? 'fc-on' : ''} ${['is-l', '', 'is-r'][tilt.ln + 1]}`} label={tr('Ngắm')} onChange={tilt.down} onDrag={tilt.drag}>{tr('Ngắm')}</PadButton>
      <PadButton slot="jump" icon="jump" label={tr('Nhảy')} onChange={(d) => { if (!d) return; pad.j = 1; if (low) { setLow(false); pad.c = false } inp.set({ j: inp.cur.j + 1, c: false }, true) }}>{tr('Nhảy')}</PadButton>
      <PadButton slot="low" icon="shield" className={low ? 'fc-on' : ''} label={tr('Ngồi')} onChange={(d) => { if (!d) return; const v = !low; setLow(v); pad.c = v; inp.set({ c: v }, true) }}>{tr('Ngồi')}</PadButton>
      <PadButton slot="load" className={h && h.mag <= h.max * 0.25 && !h.rl ? 'fc-low' : ''} label={tr('Nạp đạn')} onChange={tap('r')}><svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" aria-hidden><path d="M19 8a8 8 0 1 0 1 6M20 3v6h-6" /></svg></PadButton>
      <Toss slot="nade" onThrow={(k) => tap((['g', 'b', 's'] as const)[k])(true)} items={[{ name: tr('Bom sơn'), n: h?.nade ?? 0, icon: <Ico n="nade" />, hue: '#ffd23f' }, { name: tr('Bom lửa'), n: h?.burn ?? 0, icon: <Bomb k={0} />, hue: '#ff9a4a' }, { name: tr('Bom khói'), n: h?.fog ?? 0, icon: <Bomb k={1} />, hue: '#dfe7ee' }]} />
      {h && action && <PadButton className="fc-action" label={action} onChange={use => inp.set({ use }, true)}>
        <span>{action}</span><i><u style={{ width: Math.round(h.progress * 100) + '%' }} /></i>
      </PadButton>}
      {h && !choose && h.st === 0 && <button className="fc-gun" aria-label={tr('Đổi súng')} disabled={!canSwap} onPointerDown={() => { if (canSwap) { buzz(10); tap('w')(true) } }}>
        <span className={h.hp < 35 ? 'low' : ''}>+ {h.hp}<i style={{ width: h.hp + '%' }} /></span>
        <GunPic w={h.w} /><b>{h.rl ? '…' : h.mag}<small>/{h.max}</small></b>{canSwap && <small>⇄</small>}
      </button>}
      <button className="fc-gear" aria-label={tr('Chỉnh cách ngắm')} onClick={() => setGear(!gear)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3.500" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></svg></button>
      {gear && <div className="fc-set"><p><span>{tr('Tốc độ xoay')}</span><button aria-label={tr('Chậm hơn')} onClick={() => num('sens', pad.sens - 1, 1, 10)}>−</button><b>{pad.sens}</b><button aria-label={tr('Nhanh hơn')} onClick={() => num('sens', pad.sens + 1, 1, 10)}>+</button></p>
        <button aria-pressed={pad.auto} onClick={() => { pad.auto = !pad.auto; pad.save(); redraw((n) => n + 1) }}>{tr(pad.auto ? 'Tự bắn khi đúng tâm: bật' : 'Tự bắn khi đúng tâm: tắt')}</button>
        <div className="fc-h"><span>{tr('Giữ nút Bắn để mở ngắm, thả ra thì bắn')}</span>{['Tắt', 'Súng có ống ngắm', 'Mọi súng'].map((n, i) => <button key={n} aria-pressed={pad.hold === i} onClick={() => num('hold', i, 0, 2)}>{tr(n)}</button>)}</div>
        <div className="fc-x"><i className={`fc-xp k-${pad.xs}`} style={{ ['--k' as any]: pad.xk, ['--x' as any]: XHAIR[pad.xc] }} aria-hidden><i /><i /><i /><i /><u /></i>
          <div><span>{tr('Kiểu tâm')}</span>{XKIND.map((k, i) => <button key={k} aria-pressed={pad.xs === k} onClick={() => { pad.xs = k; pad.save(); redraw((n) => n + 1) }}>{tr(['Chữ thập', 'Chấm', 'Vòng'][i])}</button>)}</div>
          <div><span>{tr('Cỡ tâm')}</span>{XSIZE.map((k, i) => <button key={k} aria-pressed={pad.xk === k} onClick={() => num('xk', k, 0.7, 1.6)}>{tr(['Nhỏ', 'Vừa', 'Lớn'][i])}</button>)}</div>
          <div><span>{tr('Màu tâm')}</span>{XHAIR.map((c, i) => <button key={c} className="fc-dot" aria-label={tr('Màu tâm {0}', i + 1)} aria-pressed={pad.xc === i} style={{ background: c }} onClick={() => num('xc', i, 0, 4)} />)}</div></div>
        {caps.gyro && <button aria-pressed={gyro} onClick={() => setGyro(!gyro)}>{tr(gyro ? 'Ngắm bằng nghiêng máy: bật' : 'Ngắm bằng nghiêng máy: tắt')}</button>}
        <button onClick={() => setGear(false)}>{tr('Xong')}</button></div>}
      {choose && !gear && <div className={h.buy ? 'fc-pick shop' : 'fc-pick'}>
        <h2>{h.buy ? tr('Mua súng') : h.st ? tr('Vào lại sau {0}', Math.max(0, h.wait)) : tr('Chọn súng')} {!h.st && <time>{h.wait}s</time>}
          {h.buy && <><strong>{tr('Còn {0} xu', h.cash)}</strong><small>{tr('Đổi súng được hoàn xu')}</small></>}
        </h2>
        <div>{(h.buy ? [PISTOL, ...MAIN] : MAIN).map(w => <button key={w} aria-pressed={h.next === w}
          disabled={h.buy && PRICE[w] > h.cash + PRICE[h.next]}
          onClick={() => { buzz(12); inp.set({ m: w, buyRound: h.round }, true) }}>
          <GunPic w={w} /><b>{tr(GUNS[w].name)}</b>{h.buy && <small>{PRICE[w] || tr('Miễn phí')}</small>}
        </button>)}</div><p>{tr(GUNS[h.next].note)}</p><ul>{statsOf(h.next).map(([n, v]) => <li key={n}><span>{tr(n)}</span><i><u style={{ width: `${Math.round(v * 100)}%` }} /></i></li>)}</ul></div>}
      {dead && !choose && <div className="fc-back"><b>{tr('Vào lại sau {0}', Math.max(0, h.wait))}</b>{h.pick && <button onClick={() => { buzz(10); setArm(true) }}>{tr('Đổi súng')}</button>}</div>}
    </PadArea>
  )
}
