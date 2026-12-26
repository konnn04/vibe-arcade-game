import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { GUN, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { CLS, PERKS, type Perk } from './kit'

interface Hud { phase: string; c: number; ok: boolean; t: number; hp: number; max: number; sp: number; down: boolean; bub: boolean; hearts: number; saved: number; cages: number; kills: number; camp: number; offer: Perk[]; perks: Perk[] }
const LAY = { move: MOVE, fire: GUN.fire, jump: GUN.a, spec: GUN.b, knife: GUN.c }
const r2 = (v: number) => Math.round(v * 20) / 20
export default function RaidPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, fire: false, j: 0, s: 0, k: 0, c: undefined as number | undefined, ok: false, pk: undefined as number | undefined }, send)
  const tap = (k: 'j' | 's' | 'k') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 }, true), st = { ['--c' as any]: me.color }
  if (h?.phase === 'pick') { const C = CLS[h.c]; return (
    <div className="pad ra-sel" style={st}>
      <div className="ra-grid">{CLS.map((c, i) => <button key={i} disabled={h.ok} aria-pressed={h.c === i} onClick={() => { buzz(12); inp.set({ c: i }, true) }}>{tr(c.name)}</button>)}</div>
      <div className="ra-info"><b>{tr(C.name)}</b><p>{tr(C.desc)}</p><p>{tr('Chiêu')}: <strong>{tr(C.sp)}</strong>. {tr(C.spd)}</p><p>{tr('{0} tim', C.hp)}</p><button className="big" disabled={h.ok} onClick={() => { buzz(30); inp.set({ ok: true }, true) }}>{h.ok ? tr('Đợi mọi người…') : tr('Chọn ({0})', h.t)}</button></div>
    </div>) }
  if (h?.phase === 'camp') return (
    <div className="pad ra-camp" style={st}><h2>{h.ok ? tr('Đợi mọi người…') : tr('Chọn một món ({0})', h.t)}</h2>
      <div>{h.offer.map((k, i) => <button key={k} disabled={h.ok} onClick={() => { buzz(30); inp.set({ pk: h.camp * 10 + i }, true) }}><b>{tr(PERKS[k][0])}</b><span>{tr(PERKS[k][1])}</span></button>)}</div></div>)
  return (
    <PadArea id="raid" slots={LAY} className="rc" style={st}>
      <div className="rc-top"><span aria-label={tr('{0} tim', h?.hp ?? 0)}>{Array.from({ length: h?.max ?? 3 }, (_, i) => <i key={i} className={i < (h?.hp ?? 3) ? 'on' : ''} />)}</span><p>{h ? tr('Đội còn {0} tim · hạ {1}', h.hearts, h.kills) : ''}</p></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Đi và ngắm tám hướng')}</Stick>
      <AimButton slot="fire" icon={h && CLS[h.c].melee ? 'knife' : 'aim'} label={tr('Bắn')} onAim={(x, y, on) => inp.set({ ax: r2(x), ay: r2(y), fire: on }, true)}>{tr(h && CLS[h.c].melee ? 'Chém' : 'Bắn')}</AimButton>
      <PadButton slot="knife" icon="kick" className="rc-k" label={tr('Đá')} onChange={tap('k')}>{tr('Đá')}</PadButton>
      <PadButton slot="jump" icon="jump" className="rc-j" label={tr('Nhảy')} onChange={tap('j')}>{tr('Nhảy')}</PadButton>
      <PadButton slot="spec" icon="star" className="rc-s" label={tr('Chiêu')} disabled={!h?.sp} onChange={tap('s')}>{tr('Chiêu')} ×{h?.sp ?? 0}</PadButton>
      {(h?.down || h?.bub) && <div className="rc-out"><b>{tr(h.bub ? 'Bóng bay đang chở bạn về đội' : 'Bạn đã gục!')}</b>{!h.bub && tr('Gọi đồng đội tới đứng cạnh để cứu')}</div>}
    </PadArea>
  )
}
