import { useRef } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { FIGHTERS } from './moves'

interface Hud { phase: string; mode: string; c: number; ok: boolean; t: number; on: boolean; hp: number; en: number; wins: number; goal: number; wait: number; floor: number; out: boolean }
const LAY = { move: MOVE, l: FACE.left, h: FACE.down, g: FACE.right, s: FACE.up, duck: { side: 'r', x: 64, y: 12, s: 19 }, jump: { side: 'r', x: 64, y: 68, s: 20 } } satisfies Slots
const r2 = (v: number) => Math.round(v * 20) / 20
export default function FightPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, g: false, l: 0, h: 0, s: 0, c: undefined as number | undefined, ok: false }, send)
  const tap = (k: 'l' | 'h' | 's') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 }, true)
  // Cần gạt và hai nút nhảy, ngồi cùng điều khiển một trục
  const v = useRef({ y: 0, up: false, dn: false }), axis = (p: Partial<typeof v.current>) => { Object.assign(v.current, p); inp.set({ my: v.current.up ? -1 : v.current.dn ? 1 : v.current.y }, true) }
  if (h?.phase === 'pick') {
    const F = FIGHTERS[h.c], bar = (v: number, a: number, b: number) => <i><u style={{ width: `${Math.round(((v - a) / (b - a)) * 80 + 20)}%` }} /></i>
    return (
      <div className="pad fc-pick" style={{ ['--c' as any]: me.color }}>
        <div className="fc-grid">{FIGHTERS.map((f, i) => <button key={i} disabled={h.ok} aria-pressed={h.c === i} onClick={() => { buzz(12); inp.set({ c: i }, true) }}>{tr(f.name)}</button>)}</div>
        <div className="fc-info"><b>{tr(F.name)}</b><p>{tr(F.style)}</p>
          <dl><dt>{tr('Máu')}</dt><dd>{bar(F.hp, 90, 124)}</dd><dt>{tr('Tốc độ')}</dt><dd>{bar(F.sp, 4.4, 6.6)}</dd><dt>{tr('Sức mạnh')}</dt><dd>{bar(F.pow, 0.94, 1.2)}</dd></dl>
          <p className="mv">{tr('Chiêu')}: {tr(F.moves.a.name!)}<br />{tr('Tiến + Chiêu')}: {tr(F.moves.b.name!)}<br />{tr('Xuống + Chiêu (đầy nộ)')}: {tr(F.moves.sup.name!)}</p>
          <button className="big" disabled={h.ok} onClick={() => { buzz(30); inp.set({ ok: true }, true) }}>{h.ok ? tr('Đợi mọi người…') : tr('Chọn ({0})', h.t)}</button></div>
      </div>
    )
  }
  const idle = h && !h.on
  return (
    <PadArea id="fight" slots={LAY} className="fc" style={{ ['--c' as any]: me.color }}>
      <div className="fc-top"><span className="hp"><i style={{ width: `${h?.hp ?? 100}%` }} /></span><span className={`en ${(h?.en ?? 0) >= 100 ? 'full' : ''}`}><i style={{ width: `${h?.en ?? 0}%` }} /></span><b>{h ? (h.mode === 'tower' ? tr('Tầng {0}', h.floor) : tr('Thắng {0}/{1}', h.wins, h.goal)) : ''}</b></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { inp.set({ mx: r2(x) }); axis({ y: r2(y) }) }}>{tr('Lên: nhảy · Xuống: ngồi')}</Stick>
      <PadButton slot="duck" icon="dash" className="fc-dn" label={tr('Ngồi')} onChange={(d) => axis({ dn: d })}>{tr('Ngồi')}</PadButton>
      <PadButton slot="jump" icon="jump" className="fc-up" label={tr('Nhảy')} onChange={(d) => axis({ up: d })}>{tr('Nhảy')}</PadButton>
      <PadButton slot="g" icon="shield" className="fc-g" label={tr('Đỡ')} onChange={(d) => inp.set({ g: d }, true)}>{tr('Đỡ')}</PadButton>
      <PadButton slot="l" icon="fist" className="fc-l" label={tr('Đấm')} onChange={tap('l')}>{tr('Đấm')}</PadButton>
      <PadButton slot="h" icon="kick" className="fc-h" label={tr('Đá')} onChange={tap('h')}>{tr('Đá')}</PadButton>
      <PadButton slot="s" icon="star" className={`fc-s ${(h?.en ?? 0) >= 100 ? 'full' : ''}`} label={tr('Chiêu')} disabled={(h?.en ?? 0) < 25} onChange={tap('s')}>{(h?.en ?? 0) >= 100 ? tr('Nộ!') : tr('Chiêu')}</PadButton>
      {idle && h.phase !== 'over' && <div className="fc-wait"><b>{h.out ? tr('Bạn đã bị hạ') : h.wait <= 1 ? tr('Trận sau tới bạn') : tr('Còn {0} người trước bạn', h.wait - 1)}</b>{tr(h.out ? 'Cổ vũ đồng đội leo tiếp nào' : 'Xem màn hình để học chiêu đối thủ')}</div>}
    </PadArea>
  )
}
