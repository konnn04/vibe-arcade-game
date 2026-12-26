import { useEffect, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, useInput, useTilt } from '@arcade/sdk/controls'
import { PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { ICON, ITEM_NAME } from './icons'
import type { Item } from './sim'
import { CAR_IDS, CARS, type Car } from './tour'

interface Hud { pick: number; sure: boolean; car: Car; rank: number; of: number; lap: number; laps: number; item: Item | null; n: number; roll: boolean; ch: number; fin: boolean; hit: boolean; count: number }
const LAY = { left: { side: 'l', x: 20, y: 32, s: 34 }, right: { side: 'l', x: 58, y: 32, s: 34 }, drift: { side: 'r', x: 26, y: 30, s: 42 }, brake: { side: 'r', x: 66, y: 18, s: 26 }, item: { side: 'r', x: 20, y: 73, s: 32 } } satisfies Slots
const Arrow = ({ flip }: { flip?: boolean }) => <svg viewBox="0 0 40 40" style={flip ? { transform: 'scaleX(-1)' } : undefined}><path d="M27 5L10 20l17 15z" fill="currentColor" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" /></svg>

export default function KartPad({ send, hud, caps }: ControllerProps<Hud>) {
  const [tilt, setTilt] = useState(caps.gyro)
  const inp = useInput<{ s: number; b: number; d: number; u: number; c?: Car; ok?: number }>({ s: 0, b: 0, d: 0, u: 0 }, send)
  // Nhớ xe đã chọn lần trước, tới chặng sau chỉ cần bấm Xong
  const [car, setCar] = useState<Car>(() => { try { const c = localStorage.getItem('kart-car') as Car; return CAR_IDS.includes(c) ? c : 'even' } catch { return 'even' } })
  const choose = (c: Car) => { setCar(c); try { localStorage.setItem('kart-car', c) } catch { /* chế độ riêng tư */ } inp.set({ c }, true) }
  const picking = !!hud && hud.pick > 0 && !hud.sure
  useEffect(() => { if (picking) inp.set({ c: car }, true) }, [picking])
  const side = useRef({ l: 0, r: 0 })
  const wheel = useRef<SVGSVGElement>(null)
  useTilt(tilt, (v) => {
    const a = Math.abs(v) < 0.05 ? 0 : v
    inp.set({ s: Math.round(a * 100) / 100 })
    if (wheel.current) wheel.current.style.transform = `rotate(${v * 75}deg)`
  })
  const turn = (k: 'l' | 'r', on: boolean) => { side.current[k] = on ? 1 : 0; inp.set({ s: side.current.r - side.current.l }, true) }
  const msg = hud && hud.pick > 0 ? tr('Chờ mọi người chọn xe') : hud?.fin ? tr('Hạng {0}', hud.rank) : hud?.hit ? tr('Bị trúng!') : hud && hud.count > 0 && hud.count <= 3 ? String(hud.count) : ''
  if (picking) return (
    <div className="pad kc-pick">
      <header><h2>{tr('Chọn xe')}</h2><span>{tr('{0} giây', hud.pick)}</span></header>
      <div className="cars">{CAR_IDS.map((c) => <button key={c} aria-pressed={car === c} onClick={() => choose(c)}><b>{tr(CARS[c].name)}</b><small>{tr(CARS[c].note)}</small><i>{([['top', 0.97, 0.07], ['acc', 0.6, 0.8], ['turn', 0.88, 0.26], ['charge', 0.8, 0.7]] as const).map(([k, a, b]) => <u key={k}><em style={{ width: `${Math.min(100, 20 + ((CARS[c][k] - a) / b) * 80)}%` }} />{tr({ top: 'Tốc độ', acc: 'Sức vọt', turn: 'Lái', charge: 'Trượt' }[k])}</u>)}</i></button>)}</div>
      <button className="go" onClick={() => inp.set({ c: car, ok: 1 }, true)}>{tr('Xong')}</button>
    </div>
  )
  return (
    <PadArea id="kart" slots={LAY} className="kc">
      <div className="kc-info"><i /><b>{hud?.rank ?? '-'}</b><span>/{hud?.of ?? '-'}<br />{tr('Vòng {0}/{1}', hud?.lap ?? 1, hud?.laps ?? 3)}</span></div>
        {tilt
          ? <div className="kc-wheel"><svg ref={wheel} viewBox="0 0 200 200" aria-label={tr('Nghiêng điện thoại để lái')}><circle cx="100" cy="100" r="78" fill="none" stroke="#1b1530" strokeWidth="30" /><circle cx="100" cy="100" r="78" fill="none" stroke="#fff4dc" strokeWidth="18" /><path d="M24 100h152M100 100v76" stroke="#1b1530" strokeWidth="18" /><circle cx="100" cy="100" r="24" fill="#ffb61e" stroke="#1b1530" strokeWidth="6" /><path d="M88 22h24" stroke="#ffb61e" strokeWidth="18" /></svg></div>
          : <><PadButton slot="left" className="kc-arr" label={tr('Rẽ trái')} onChange={(d) => turn('l', d)}><Arrow /></PadButton><PadButton slot="right" className="kc-arr" label={tr('Rẽ phải')} onChange={(d) => turn('r', d)}><Arrow flip /></PadButton></>}
        {caps.gyro && <button className="kc-mode" onClick={() => { setTilt(!tilt); side.current = { l: 0, r: 0 }; inp.set({ s: 0 }, true) }}>{tr(tilt ? 'Lái bằng nút' : 'Lái bằng nghiêng')}</button>}
        <PadButton slot="item" className="kc-item" label={tr('Dùng vật phẩm')} disabled={!hud?.item} onChange={(d) => d && inp.set({ u: inp.cur.u + 1 }, true)}>
          {hud?.item ? <><div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ICON[hud.item] }} /><span>{tr(ITEM_NAME[hud.item])}{hud.n > 1 ? ` ×${hud.n}` : ''}</span></> : <span>{tr(hud?.roll ? 'Đang quay…' : 'Vật phẩm')}</span>}
        </PadButton>
        <PadButton slot="brake" className="kc-brake" label={tr('Phanh')} onChange={(d) => inp.set({ b: d ? 1 : 0 }, true)}>{tr('Phanh')}</PadButton>
        <PadButton slot="drift" className={`kc-drift c${hud?.ch ?? 0}`} label={tr('Trượt')} onChange={(d) => inp.set({ d: d ? 1 : 0 }, true)}><div>{tr('Trượt')}<small>{tr(hud?.ch ? 'Thả ra để bứt tốc' : 'Giữ khi vào cua')}</small></div></PadButton>
      {msg && <div className="kc-msg">{msg}</div>}
    </PadArea>
  )
}
