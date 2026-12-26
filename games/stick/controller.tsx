import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { GUNS, type Wp } from './maps'

interface Hud { hp: number; max: number; w: Wp; ammo: number; sh: number; alive: boolean; wins: number; need: number; kills: number; tower: boolean; team: number }
const LAY = { move: MOVE, fire: { ...GUN.fire, s: 43 }, jump: { ...GUN.a, s: 27 }, block: { ...GUN.c, x: 68, y: 36, s: 27 }, toss: { ...GUN.b, x: 47, y: 69 } }
const r2 = (v: number) => Math.round(v * 20) / 20
export default function StickPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, fire: false, g: false, j: 0, t: 0 }, send), w = h?.w ?? 'fist', c = h?.team === 0 ? '#ff4b3e' : h?.team === 1 ? '#2f8bff' : me.color
  return (
    <PadArea id="stick" slots={LAY} className="sk" style={{ ['--c' as any]: c }}>
      <div className="sk-top"><i><u style={{ width: `${((h?.hp ?? 100) / (h?.max ?? 100)) * 100}%` }} /></i><i className="sh"><u style={{ width: `${(h?.sh ?? 1) * 100}%` }} /></i><b>{tr(GUNS[w].name)}{h?.ammo ? ` ×${h.ammo}` : ''}</b><span>{h ? tr(h.tower ? 'Tầng {0}/{1} · hạ {2}' : 'Thắng {0}/{1} · hạ {2}', h.wins, h.need, h.kills) : ''}</span></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <AimButton slot="fire" icon={GUNS[w].melee ? 'fist' : 'aim'} label={tr('Đánh')} onAim={(x, y, on) => inp.set({ ax: r2(x), ay: r2(y), fire: on }, true)}>{tr(GUNS[w].melee ? 'Đánh' : 'Bắn')}</AimButton>
      <PadButton slot="jump" icon="jump" className="sk-j" label={tr('Nhảy')} onChange={(d) => d && inp.set({ j: inp.cur.j + 1 }, true)}>{tr('Nhảy')}</PadButton>
      <PadButton slot="block" icon="shield" className="sk-g" label={tr('Khiên')} onChange={(d) => inp.set({ g: d }, true)}>{tr('Khiên')}</PadButton>
      <PadButton slot="toss" icon="toss" className="sk-t" label={tr('Ném')} disabled={w === 'fist'} onChange={(d) => d && inp.set({ t: inp.cur.t + 1 }, true)}>{tr('Ném')}</PadButton>
      {h && !h.alive && <div className="sk-out">{tr(h.tower ? 'Đã gục, chờ đồng đội' : 'Đã gục, chờ ván sau')}</div>}
    </PadArea>
  )
}
