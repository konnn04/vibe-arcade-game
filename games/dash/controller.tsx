import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
interface Hud { phase: string; t: number; map: string; hint: string; mode: string; round: number; rounds: number; fin: boolean; out: boolean; rk: number; score: number; pt: number; got: number; egg: number; kite: boolean; ghost: boolean; place: number }
const LAY = { move: MOVE, jump: { ...FACE.down, s: 32 }, dive: FACE.left, grab: FACE.right }
const r2 = (v: number) => Math.round(v * 20) / 20
export default function DashPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, j: 0, d: 0, h: false }, send), tap = (k: 'j' | 'd') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 }, true)
  const big = !h ? '' : h.phase === 'intro' ? tr(h.map) : h.phase === 'end' || h.phase === 'board' ? (h.ghost ? tr('Bạn chạy cho vui, không tính hạng') : tr('Hạng {0}', h.rk)) : h.out ? tr('Bạn đã rơi xuống nước') : h.fin ? tr('Tới đích!') : ''
  return (
    <PadArea id="dash" slots={LAY} className="dp" style={{ ['--c' as any]: me.color }}>
      <div className="dp-top"><b>{h?.place ? tr('Hạng {0}', h.place) : h && (h.mode === 'egg' || h.mode === 'kite') ? tr('{0} điểm', h.got) : ''}</b><p>{h ? (h.egg ? tr('Mang trứng về ổ màu của bạn') : h.kite ? tr('Đang giữ diều, chạy đi!') : tr(h.hint)) : ''}</p></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton slot="jump" icon="jump" className="dp-j" label={tr('Nhảy')} onChange={tap('j')}>{tr('Nhảy')}</PadButton>
      <PadButton slot="dive" icon="dash" className="dp-d" label={tr('Bổ nhào')} onChange={tap('d')}>{tr('Bổ nhào')}</PadButton>
      <PadButton slot="grab" icon="hand" className="dp-h" label={tr('Nắm')} onChange={(d) => inp.set({ h: d }, true)}>{tr('Nắm')}</PadButton>
      {big && <div className="dp-out"><b>{big}</b><span>{h!.phase === 'intro' ? tr(h!.hint) : h!.phase === 'board' && !h!.ghost && h!.pt ? tr('+{0} điểm, tổng {1}', h!.pt, h!.score) : ''}</span></div>}
    </PadArea>
  )
}
