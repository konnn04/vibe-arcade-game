import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'

interface Hud { pts: number; ammo: number; net: number; spear: number; bait: number; ult: number; stun: boolean; combo: number; gold: boolean; team: number; rank: number }
const LAY = { move: MOVE, fire: GUN.fire, net: GUN.a, spear: GUN.b, bait: GUN.c, ult: GUN.d }, r2 = (v: number) => Math.round(v * 50) / 50
export default function FishPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ ax: 0, ay: 0, f: 0, w: 0, s: 0, b: 0, u: 0 }, send), c = h?.team === 0 ? '#ff4b3e' : h?.team === 1 ? '#2f8bff' : me.color, tap = (k: 'w' | 's' | 'b' | 'u') => (d: boolean) => { if (d) inp.set({ [k]: inp.cur[k] + 1 } as any, true) }
  return (
    <PadArea id="fish" slots={LAY} className="fp" style={{ ['--c' as any]: c }}>
      <div className="fp-top"><b>{h?.pts ?? 0}</b><span>{h ? tr('Hạng {0}', h.rank) : ''}{h && h.combo > 1 ? ` · ×${h.combo}` : ''}{h?.gold ? ` · ${tr('Điểm ×1,5')}` : ''}</span><i><u style={{ width: `${((h?.ammo ?? 60) / 60) * 100}%` }} /></i></div>
      <Stick slot="move" label={tr('Xoay nòng')} onMove={(x, y) => inp.set({ ax: r2(x), ay: r2(y) }, !x && !y)}>{tr('Ngắm')}</Stick>
      <AimButton slot="fire" icon="aim" className="fp-f" label={tr('Bắn')} onAim={(x, y, d) => inp.set(x || y ? { ax: r2(x), ay: r2(y), f: d ? 1 : 0 } : { f: d ? 1 : 0 }, d !== !!inp.cur.f)}>{tr('Bắn')}</AimButton>
      <PadButton slot="net" icon="toss" className="fp-n" label={tr('Cỡ lưới')} onChange={tap('w')}>{tr(['Lưới nhỏ', 'Lưới vừa', 'Lưới to'][h?.net ?? 0])}</PadButton>
      <PadButton slot="spear" icon="knife" className="fp-s" label={tr('Xiên')} disabled={!!h?.spear} onChange={tap('s')}>{h?.spear ? h.spear : tr('Xiên')}</PadButton>
      <PadButton slot="bait" icon="mine" className="fp-m" label={tr('Mồi')} disabled={!!h?.bait} onChange={tap('b')}>{h?.bait ? h.bait : tr('Mồi')}</PadButton>
      <PadButton slot="ult" icon="bolt" className={`fp-u ${h && h.ult >= 1 ? 'hot' : ''}`} label={tr('Sấm')} disabled={!h || h.ult < 1} onChange={tap('u')}>{h && h.ult < 1 ? `${Math.floor(h.ult * 100)}%` : tr('Sấm')}</PadButton>
      {h?.stun && <div className="fp-out">{tr('Choáng! Chờ một chút')}</div>}
    </PadArea>
  )
}
