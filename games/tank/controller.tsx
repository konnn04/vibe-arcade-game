import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import './controller.css'
import { KIND, type Buff, type Mode } from './sim'

const BUFF: Record<Buff, string> = { tri: 'Ba nòng', rico: 'Đạn dội', rocket: 'Tên lửa', shield: 'Khiên', speed: 'Tăng tốc', mine: 'Thêm mìn', heal: 'Hồi máu' }
interface Hud { hp: number; max: number; mines: number; b: Buff | ''; phase: string; round: number; kills: number; wins: number; need: number; mode: Mode; lives: number; left: number }
const r2 = (v: number) => Math.round(v * 100) / 100

export default function TankPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, n: 0 }, send)
  const max = h?.max ?? KIND.hero.hp
  return (
    <div className="pad tc" style={{ ['--c' as any]: me.color }}>
      <div className="tc-info">
        <span className="hp" aria-label={tr('{0} máu', h?.hp ?? max)}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < (h?.hp ?? max) ? '' : 'off'} />)}</span>
        <p>{h ? (h.mode === 'coop' ? tr('Ải {0} · hạ {1}', h.round, h.kills) : tr('Thắng {0}/{1} · hạ {2}', h.wins, h.need, h.kills)) : ''}</p>
        {h?.b && <b>{tr(BUFF[h.b])}</b>}
      </div>
      <Stick className="tc-move" label={tr('Lái xe')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Lái xe')}</Stick>
      <Stick className="tc-aim" label={tr('Ngắm bắn')} onMove={(x, y) => inp.set({ ax: r2(x), ay: r2(y) }, !x && !y)}>{tr('Ngắm, kéo hết cỡ để bắn')}</Stick>
      <PadButton className="tc-mine round" label={tr('Đặt mìn')} disabled={!h?.mines} onChange={(d) => d && inp.set({ n: inp.cur.n + 1 }, true)}>{tr('Mìn')}<br />×{h?.mines ?? 0}</PadButton>
      {h && h.hp <= 0 && h.phase === 'play' && <div className="tc-out"><b>{tr('Xe bạn đã nổ')}</b>{tr(h.mode === 'coop' ? 'Đồng đội qua ải là bạn trở lại' : 'Chờ ván sau')}</div>}
    </div>
  )
}
