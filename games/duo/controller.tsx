import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { CHAPTERS } from './levels'

interface Hud { role: 0 | 1; ch: number; level: number; stars: number; max: number; near: boolean; out: boolean; phase: string; tip: string }
const LAY = { move: MOVE, jump: { ...FACE.down, s: 32 }, act: { ...FACE.left, s: 30 }, call: { ...FACE.up, s: 22 } }
const r2 = (v: number) => Math.round(v * 100) / 100

export default function DuoPad({ send, hud: h }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, j: 0, a: 0, e: 0 }, send)
  const c = CHAPTERS[h?.ch ?? 0], role = h?.role ?? 0
  return (
    <PadArea id="duo" slots={LAY} className={`du r${role} ${h?.ch === 4 ? 'temple' : ''}`}>
      <div className="du-info"><b>{tr(role ? c.b : c.a)}</b><p>{tr(role ? c.hb : c.ha)}</p></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton slot="act" icon="bolt" className="du-act" label={tr('Khả năng')} onChange={(d) => inp.set({ a: d ? 1 : 0 }, true)}>{h?.near ? tr('Gạt cần') : tr(role ? c.b : c.a)}</PadButton>
      <PadButton slot="jump" icon="jump" className="du-jump" label={tr('Nhảy')} onChange={(d) => d && inp.set({ j: inp.cur.j + 1 }, true)}>{tr('Nhảy')}</PadButton>
      <PadButton slot="call" icon="bell" className="du-call" label={tr('Gọi bạn')} onChange={(d) => d && inp.set({ e: inp.cur.e + 1 }, true)}>{tr('Gọi bạn')}</PadButton>
      {h?.out && <div className="du-out"><b>{tr('Ối!')}</b>{tr('Quay lại điểm lưu…')}</div>}
    </PadArea>
  )
}
