import { useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea } from '@arcade/sdk/layout'
import { FRUITS } from './arenas'
import { open, pack, parts, SLOTS } from './wardrobe'
import './controller.css'
interface Hud { phase: string; t: number; map: string; id: string; hint: string; mode: string; round: number; rounds: number; fin: boolean; out: boolean; rk: number; score: number; pt: number; got: number; egg: number; kite: boolean; ghost: boolean; place: number; show: boolean; final: boolean; tm: number; goals: number[] | null; car: number; combo: number; beat: number; call: number; target: string; wait: number; wr: number; xu: number; vm: number }
const LAY = { move: MOVE, jump: { ...FACE.down, s: 32 }, dive: FACE.left, grab: FACE.right }
const r2 = (v: number) => Math.round(v * 20) / 20
const tip = (h: Hud) => (h.egg ? tr('Mang trứng về ổ màu của bạn') : h.kite ? tr('Đang giữ diều, chạy đi!') : h.id === 'sau' && h.car ? tr('Bạn đang ôm sầu riêng, chuyền đi!') : h.id === 'nuoc' && h.car ? tr('Gánh được {0}/10, về lu đội mình', h.car) : h.id === 'cho' && h.call >= 0 ? tr('Về sạp {0}', tr(FRUITS[h.call].name)) : h.combo >= 4 && h.id === 'ngo' ? tr('Đủ nhịp, bấm Bứt tốc!') : h.combo ? tr('Đúng nhịp x{0}', h.combo) : tr(h.hint))
export default function DashPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, j: 0, d: 0, h: false, w: 0, wn: 0 }, send), tap = (k: 'j' | 'd') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 }, true)
  // Giữ lựa chọn vừa bấm, khỏi phải chờ màn hình chính báo lại mới bấm tiếp được
  const [closet, setCloset] = useState(false), [pick, setPick] = useState<number | null>(null)
  const fan = !!h && h.show && h.ghost && h.phase === 'run', team = h && h.mode === 'team' && h.tm >= 0 ? (h.tm ? tr('Đội Xanh') : tr('Đội Đỏ')) : ''
  const big = !h || fan ? '' : h.phase === 'intro' ? tr(h.map) : h.phase === 'end' || h.phase === 'board' ? (h.ghost ? (h.show ? tr('Bạn đang ngồi khán đài') : tr('Bạn chạy cho vui, không tính hạng')) : tr('Hạng {0}', h.rk)) : h.out ? tr('Bạn đã rơi xuống nước') : h.fin ? tr('Tới đích!') : ''
  const sub = !h ? '' : h.phase === 'intro' ? (h.ghost && h.show ? tr('Bạn ngồi khán đài: ném bóng nước, tung hoa cổ vũ') : (team ? team + '. ' : '') + tr(h.hint)) : h.phase === 'board' && !h.ghost && h.pt ? tr('+{0} điểm, tổng {1}', h.pt, h.score) : ''
  const head = !h ? '' : fan ? tr('Đang theo {0}', h.target) : h.place && !h.ghost ? tr('Hạng {0}', h.place) : h.goals ? `${tr('Đỏ {0}', h.goals[0])} - ${tr('Xanh {0}', h.goals[1])}` : h.mode === 'egg' || h.mode === 'kite' || h.mode === 'score' ? tr('{0} điểm', h.got) : team
  const wear = h ? parts(pick ?? h.wr) : []
  return (
    <PadArea id="dash" slots={LAY} className="dp" style={{ ['--c' as any]: me.color }}>
      {!!h?.beat && <i className="dp-beat" key={h.beat} />}
      <div className="dp-top"><b className={h && h.tm >= 0 && !fan ? 't' + h.tm : ''}>{head}</b><p>{!h ? '' : fan ? (h.wait ? tr('Chờ {0} giây để ném tiếp', h.wait) : tr('Đoán đúng nhà vô địch được thêm xu')) : tip(h)}</p></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton slot="jump" icon="jump" className="dp-j" label={tr('Nhảy')} onChange={tap('j')}>{fan ? tr('Ném nước') : h?.id === 'ngo' ? tr('Chèo') : tr('Nhảy')}</PadButton>
      <PadButton slot="dive" icon="dash" className="dp-d" label={tr('Bổ nhào')} onChange={tap('d')}>{fan ? tr('Đổi bạn') : h?.id === 'ngo' ? tr('Bứt tốc') : tr('Bổ nhào')}</PadButton>
      <PadButton slot="grab" icon="hand" className="dp-h" label={tr('Nắm')} onChange={(d) => inp.set({ h: d }, true)}>{fan ? tr('Tung hoa') : tr('Nắm')}</PadButton>
      {big && <div className="dp-out"><b>{big}</b><span>{sub}</span></div>}
      {h && <button className="dp-closet" onClick={() => setCloset(!closet)}>{closet ? tr('Đóng') : tr('Tủ đồ')}</button>}
      {h && closet && <div className="dp-ward"><p>{tr('{0} xu, {1} vương miện', h.xu, h.vm)}</p>
        {SLOTS.map((list, s) => <div key={s} className="dp-row">{list.map((it, i) => { const ok = open(it, h.xu, h.vm); return <button key={i} disabled={!ok} className={wear[s] === i ? 'on' : ''} onClick={() => { const w = pack(wear.map((v, k) => (k === s ? i : v))); setPick(w); inp.set({ w, wn: inp.cur.wn + 1 }, true) }}>{tr(it.name)}{!ok && <small>{it.vm ? tr('{0} vương miện', it.vm) : tr('{0} xu', it.xu!)}</small>}</button> })}</div>)}
      </div>}
    </PadArea>
  )
}
