import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'

interface Hud { n: number; r: number; s: number; kick: boolean; kim: number; khien: number; bub: number; alive: boolean; coop: boolean; team: number; wins: number; need: number; lives: number; kills: number }
const LAY = { move: MOVE, bomb: { ...GUN.fire, s: 46 }, pin: { ...GUN.c, x: 70, y: 42, s: 27 } }, r2 = (v: number) => Math.round(v * 10) / 10
export default function BombPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, b: 0, k: 0 }, send), c = h?.team === 0 ? '#ff4b3e' : h?.team === 1 ? '#2f8bff' : me.color
  return (
    <PadArea id="bomb" slots={LAY} className="bo" style={{ ['--c' as any]: c }}>
      <div className="bo-top"><b>{h ? tr('Bom {0} · Tầm {1} · Chạy {2}', h.n, h.r, h.s) : ''}</b><span>{h ? (h.coop ? tr('Ải {0}/{1} · {2} mạng', h.wins, h.need, Math.max(0, h.lives)) : tr('Thắng {0}/{1}', h.wins, h.need)) : ''}</span>{h && (h.kick || h.khien > 0) && <span>{[h.kick && tr('Giày đá'), h.khien > 0 && `${tr('Áo phao')} ×${h.khien}`].filter(Boolean).join(' · ')}</span>}</div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Đi')}</Stick>
      <PadButton slot="bomb" icon="nade" className="bo-b" label={tr('Đặt bom')} onChange={(d) => d && inp.set({ b: inp.cur.b + 1 }, true)}>{tr('Đặt bom')}</PadButton>
      <PadButton slot="pin" icon="knife" className={`bo-k ${h?.bub && h.kim ? 'hot' : ''}`} label={tr('Kim')} disabled={!!h && !h.kim} onChange={(d) => d && inp.set({ k: inp.cur.k + 1 }, true)}>{tr('Kim')} ×{h?.kim ?? 1}</PadButton>
      {h && (h.bub > 0 || !h.alive) && <div className="bo-out">{h.alive ? <><b>{tr('Mắc bong bóng! Còn {0} giây', h.bub)}</b>{tr(h.kim ? 'Bấm Kim để thoát' : h.coop || h.team >= 0 ? 'Chờ đồng đội tới chạm' : '')}</> : tr(h.coop ? 'Sắp trở lại' : 'Đã bị loại, chờ ván sau')}</div>}
    </PadArea>
  )
}
