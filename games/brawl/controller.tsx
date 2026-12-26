import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { GUNS, type Wp } from './maps'

interface Hud { phase: string; mode: string; hp: number; alive: boolean; w: Wp; am: number; wins: number; need: number; kills: number; wave: number }
const LAY = { move: MOVE, fire: GUN.fire, jump: GUN.a, toss: GUN.b, dash: GUN.c }
const r2 = (v: number) => Math.round(v * 20) / 20
export default function BrawlPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, j: 0, d: 0, t: 0, fire: false }, send)
  const tap = (k: 'j' | 'd' | 't') => (on: boolean) => on && inp.set({ [k]: inp.cur[k] + 1 }, true)
  const w = h?.w ?? 'fist'
  return (
    <PadArea id="brawl" slots={LAY} className="bc" style={{ ['--c' as any]: me.color }}>
      <div className="bc-top"><span className="hp"><i style={{ width: `${Math.min(100, h?.hp ?? 100)}%` }} /></span><b>{tr(GUNS[w].name)}{h?.am ? ` ×${h.am}` : ''}</b><small>{h ? (h.mode === 'waves' ? tr('Đợt {0} · hạ {1}', h.wave, h.kills) : tr('Thắng {0}/{1} · hạ {2}', h.wins, h.need, h.kills)) : ''}</small></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Di chuyển')}</Stick>
      <AimButton slot="fire" icon={GUNS[w].melee ? 'fist' : 'aim'} label={tr('Đánh')} onAim={(x, y, on) => inp.set({ ax: r2(x), ay: r2(y), fire: on }, true)}>{tr(GUNS[w].melee ? 'Đánh' : 'Bắn')}</AimButton>
      <PadButton slot="jump" icon="jump" className="bc-j" label={tr('Nhảy')} onChange={tap('j')}>{tr('Nhảy')}</PadButton>
      <PadButton slot="dash" icon="dash" className="bc-d" label={tr('Lướt')} onChange={tap('d')}>{tr('Lướt')}</PadButton>
      <PadButton slot="toss" icon="toss" className="bc-t" label={tr('Ném đồ')} disabled={w === 'fist'} onChange={tap('t')}>{tr('Ném')}</PadButton>
      {h && !h.alive && h.phase === 'play' && <div className="bc-out"><b>{tr('Văng mất rồi!')}</b>{tr(h.mode === 'waves' ? 'Đồng đội qua đợt này là bạn trở lại' : 'Chờ ván sau')}</div>}
    </PadArea>
  )
}
