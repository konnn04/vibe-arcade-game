import { useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, useInput, useTilt } from '@arcade/sdk/controls'
import './controller.css'
import { ICON, ITEM_NAME } from './icons'
import type { Item } from './sim'

interface Hud { rank: number; of: number; lap: number; laps: number; item: Item | null; n: number; roll: boolean; ch: number; fin: boolean; hit: boolean; count: number }
const Arrow = ({ flip }: { flip?: boolean }) => <svg viewBox="0 0 40 40" style={flip ? { transform: 'scaleX(-1)' } : undefined}><path d="M27 5L10 20l17 15z" fill="currentColor" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" /></svg>

export default function KartPad({ send, hud, caps }: ControllerProps<Hud>) {
  const [tilt, setTilt] = useState(caps.gyro)
  const inp = useInput({ s: 0, b: 0, d: 0, u: 0 }, send)
  const side = useRef({ l: 0, r: 0 })
  const wheel = useRef<SVGSVGElement>(null)
  useTilt(tilt, (v) => {
    const a = Math.abs(v) < 0.05 ? 0 : v
    inp.set({ s: Math.round(a * 100) / 100 })
    if (wheel.current) wheel.current.style.transform = `rotate(${v * 75}deg)`
  })
  const turn = (k: 'l' | 'r', on: boolean) => { side.current[k] = on ? 1 : 0; inp.set({ s: side.current.r - side.current.l }, true) }
  const msg = hud?.fin ? tr('Hạng {0}', hud.rank) : hud?.hit ? tr('Bị trúng!') : hud && hud.count > 0 && hud.count <= 3 ? String(hud.count) : ''
  return (
    <div className="pad kc">
      <div className="kc-left">
        <div className="kc-info"><i /><b>{hud?.rank ?? '-'}</b><span>/{hud?.of ?? '-'}<br />{tr('Vòng {0}/{1}', hud?.lap ?? 1, hud?.laps ?? 3)}</span></div>
        {tilt
          ? <div className="kc-wheel"><svg ref={wheel} viewBox="0 0 200 200" aria-label={tr('Nghiêng điện thoại để lái')}><circle cx="100" cy="100" r="78" fill="none" stroke="#1b1530" strokeWidth="30" /><circle cx="100" cy="100" r="78" fill="none" stroke="#fff4dc" strokeWidth="18" /><path d="M24 100h152M100 100v76" stroke="#1b1530" strokeWidth="18" /><circle cx="100" cy="100" r="24" fill="#ffb61e" stroke="#1b1530" strokeWidth="6" /><path d="M88 22h24" stroke="#ffb61e" strokeWidth="18" /></svg></div>
          : <div className="kc-touch"><PadButton label={tr('Rẽ trái')} onChange={(d) => turn('l', d)}><Arrow /></PadButton><PadButton label={tr('Rẽ phải')} onChange={(d) => turn('r', d)}><Arrow flip /></PadButton></div>}
      </div>
      <div className="kc-right">
        {caps.gyro && <button className="kc-mode" onClick={() => { setTilt(!tilt); side.current = { l: 0, r: 0 }; inp.set({ s: 0 }, true) }}>{tr(tilt ? 'Lái bằng nút' : 'Lái bằng nghiêng')}</button>}
        <PadButton className="kc-item" label={tr('Dùng vật phẩm')} disabled={!hud?.item} onChange={(d) => d && inp.set({ u: inp.cur.u + 1 }, true)}>
          {hud?.item ? <><div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ICON[hud.item] }} /><span>{tr(ITEM_NAME[hud.item])}{hud.n > 1 ? ` ×${hud.n}` : ''}</span></> : <span>{tr(hud?.roll ? 'Đang quay…' : 'Vật phẩm')}</span>}
        </PadButton>
        <PadButton className="kc-brake" label={tr('Phanh')} onChange={(d) => inp.set({ b: d ? 1 : 0 }, true)}>{tr('Phanh')}</PadButton>
        <PadButton className={`kc-drift c${hud?.ch ?? 0}`} label={tr('Trượt')} onChange={(d) => inp.set({ d: d ? 1 : 0 }, true)}><div>{tr('Trượt')}<small>{tr(hud?.ch ? 'Thả ra để bứt tốc' : 'Giữ khi vào cua')}</small></div></PadButton>
      </div>
      {msg && <div className="kc-msg">{msg}</div>}
    </div>
  )
}
