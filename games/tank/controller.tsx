import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { KIND, type Buff, type Mode } from './sim'
import { UPS, UP_IDS, type Up } from './campaign'

const BUFF: Record<Buff, string> = { tri: 'Ba nòng', rico: 'Đạn dội', rocket: 'Tên lửa', shield: 'Khiên', speed: 'Tăng tốc', mine: 'Thêm mìn', heal: 'Hồi máu' }
interface Hud { shop: { seq: number; left: number; offers: { k: Up; n: number }[] } | null; ups: Partial<Record<Up, number>>; hp: number; max: number; mines: number; b: Buff | ''; phase: string; round: number; kills: number; wins: number; need: number; mode: Mode; lives: number; left: number }
const LAY = { move: MOVE, fire: { ...GUN.fire, s: 44 }, mine: { ...GUN.c, y: 52, s: 24 } }
const r2 = (v: number) => Math.round(v * 100) / 100

export default function TankPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput<{ mx: number; my: number; ax: number; ay: number; f: number; n: number; u: string }>({ mx: 0, my: 0, ax: 0, ay: 0, f: 0, n: 0, u: '' }, send)
  const max = h?.max ?? KIND.hero.hp
  const own = UP_IDS.filter((k) => h?.ups[k])
  if (h?.shop) return (
    <div className="pad tc-shop">
      <header><h2>{h.shop.offers.length ? tr('Chọn một nâng cấp') : tr('Chờ đồng đội chọn')}</h2><span>{tr('{0} giây', Math.max(0, h.shop.left))}</span></header>
      <div className="ups">{h.shop.offers.map(({ k, n }) => <button key={k} onClick={() => inp.set({ u: `${h.shop!.seq}:${k}` }, true)}><b>{tr(UPS[k].name)}</b><small>{tr(UPS[k].note)}</small><i>{Array.from({ length: UPS[k].max }, (_, i) => <u key={i} className={i < n ? 'on' : i === n ? 'new' : ''} />)}</i></button>)}</div>
      <footer>{own.length ? own.map((k) => <span key={k}>{tr(UPS[k].name)}{h.ups[k]! > 1 ? ` ×${h.ups[k]}` : ''}</span>) : tr('Chưa có nâng cấp nào')}</footer>
    </div>
  )
  return (
    <PadArea id="tank" slots={LAY} className="tc" style={{ ['--c' as any]: me.color }}>
      <div className="tc-info">
        <span className="hp" aria-label={tr('{0} máu', h?.hp ?? max)}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < (h?.hp ?? max) ? '' : 'off'} />)}</span>
        <p>{h ? (h.mode === 'coop' ? tr('Ải {0} · hạ {1}', h.round, h.kills) : tr('Thắng {0}/{1} · hạ {2}', h.wins, h.need, h.kills)) : ''}</p>
        {h?.b && <b>{tr(BUFF[h.b])}</b>}
      </div>
      <Stick slot="move" label={tr('Lái xe')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Lái xe')}</Stick>
      <AimButton slot="fire" icon="aim" label={tr('Ngắm bắn')} onAim={(x, y, on) => inp.set({ ax: r2(x), ay: r2(y), f: on ? 1 : 0 }, true)}>{tr('Bắn')}</AimButton>
      <PadButton slot="mine" icon="mine" className="tc-mine" label={tr('Đặt mìn')} disabled={!h?.mines} onChange={(d) => d && inp.set({ n: inp.cur.n + 1 }, true)}>{tr('Mìn')} ×{h?.mines ?? 0}</PadButton>
      {h && h.hp <= 0 && h.phase === 'play' && <div className="tc-out"><b>{tr('Xe bạn đã nổ')}</b>{tr(h.mode === 'coop' ? 'Đồng đội qua ải là bạn trở lại' : 'Chờ ván sau')}</div>}
    </PadArea>
  )
}
