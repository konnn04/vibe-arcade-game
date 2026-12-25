import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import './controller.css'
import { CHAPTERS } from './levels'

interface Hud { role: 0 | 1; ch: number; level: number; stars: number; max: number; out: boolean; phase: string; tip: string }
const r2 = (v: number) => Math.round(v * 100) / 100

export default function DuoPad({ send, hud: h }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, j: 0, a: 0, e: 0 }, send)
  const c = CHAPTERS[h?.ch ?? 0], role = h?.role ?? 0
  return (
    <div className={`pad du r${role}`}>
      <div className="du-info"><b>{tr(role ? c.b : c.a)}</b><p>{tr(role ? c.hb : c.ha)}</p></div>
      <Stick className="du-move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton className="du-act round" label={tr('Khả năng')} onChange={(d) => inp.set({ a: d ? 1 : 0 }, true)}>{tr(role ? c.b : c.a)}</PadButton>
      <PadButton className="du-jump round" label={tr('Nhảy')} onChange={(d) => d && inp.set({ j: inp.cur.j + 1 }, true)}>{tr('Nhảy')}</PadButton>
      <PadButton className="du-call" label={tr('Gọi bạn')} onChange={(d) => d && inp.set({ e: inp.cur.e + 1 }, true)}>{tr('Gọi bạn')}</PadButton>
      {h?.out && <div className="du-out"><b>{tr('Ối!')}</b>{tr('Quay lại điểm lưu…')}</div>}
    </div>
  )
}
