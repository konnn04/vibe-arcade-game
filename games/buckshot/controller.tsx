import { useEffect, useRef, useState } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import './controller.css'
import { ICON } from './icons'
import { ITEMS, type Item, type Phase } from './sim'

interface Hud { mine: boolean; phase: Phase; turn: string; hp: number; max: number; items: Item[]; alive: boolean; cuffed: boolean; note: Text; live: number | null; blank: number | null; left: number; saw: boolean; time: number; key: number; seats: { id: string; hp: number; alive: boolean; cuffed: boolean; n: number; mate: boolean }[] }
interface Cmd { n: number; a: string; r: number; to?: string; i?: Item }

export default function BuckPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const inp = useInput<Cmd>({ n: 0, a: '', r: 0 }, send)
  const n = useRef(0)
  const [pick, setPick] = useState<Item | null>(null)
  useEffect(() => setPick(null), [h?.key, h?.mine, h?.items.length])
  if (!h) return <div className="pad bc"><h2>{tr('Đang vào bàn…')}</h2></div>
  const P = (id: string) => players.find((p) => p.id === id)!
  const go = (c: Partial<Cmd>) => { buzz(25); setPick(null); inp.set({ to: undefined, i: undefined, ...c, n: ++n.current, r: h.key }, true) }
  const title = !h.alive ? tr('Bạn đã thua') : h.phase === 'load' ? tr('Nhớ số đạn này') : h.phase === 'deal' ? tr('Nhận đồ nghề') : h.phase === 'over' ? tr('Hết ván') : h.mine ? tr('Tới lượt bạn') : h.turn === me.id ? tr('Xem màn hình…') : tr('Lượt của {0}', P(h.turn).name)
  const foes = h.seats.filter((s) => s.alive && s.id !== me.id)
  return (
    <div className={`pad bc ${h.mine ? 'mine' : ''}`}>
      <header><b>{me.name}</b><span className="hp" aria-label={tr('{0} mạng', h.hp)}>{Array.from({ length: h.max }, (_, i) => <i key={i} className={i < h.hp ? '' : 'off'} />)}</span></header>
      <h2>{title}</h2>
      <p className="sub timer">{h.mine ? tr('Còn {0} viên · {1} giây', h.left, h.time) : h.cuffed ? tr('Bạn đang bị còng, mất lượt kế tiếp') : ''}</p>
      {h.live !== null && <div className="load"><span className="r"><b>{h.live}</b>{tr('đạn thật')}</span><span className="b"><b>{h.blank}</b>{tr('đạn giả (số)').replace(' (số)', '')}</span></div>}
      {h.note && h.alive && <div className="note">{tr(h.note)}<small>{tr('Chỉ bạn thấy dòng này')}</small></div>}
      {h.mine && !pick && <div className="foes">
        {foes.map((s) => <button key={s.id} className={foes.length > 4 ? 'many' : ''} style={{ ['--c' as any]: P(s.id).color }} onClick={() => go({ a: 'shoot', to: s.id })}>{tr('Bắn {0}', P(s.id).name)}<small>{tr('{0} mạng', s.hp)}{s.cuffed ? ', ' + tr('bị còng') : ''}{s.mate ? ', ' + tr('đồng đội') : ''}</small></button>)}
        <button className="me" onClick={() => go({ a: 'shoot', to: me.id })}>{tr('Tự bắn mình')}<small>{tr('Đạn giả thì được đi tiếp')}</small></button>
      </div>}
      {h.mine && pick && <div className="ask">
        <h2 style={{ marginTop: 0 }}>{tr(ITEMS[pick].name)}</h2><p>{tr(ITEMS[pick].use)}</p>
        {pick === 'steal' ? (foes.some((s) => s.n) ? <div className="foes">{foes.filter((s) => s.n).map((s) => <button key={s.id} style={{ ['--c' as any]: P(s.id).color }} onClick={() => go({ a: 'item', i: pick, to: s.id })}>{P(s.id).name}<small>{tr('{0} món', s.n)}</small></button>)}</div> : <p><b>{tr('Chưa ai có đồ để lấy')}</b></p>)
          : pick === 'cuffs' ? <div className="foes">{foes.filter((s) => !s.cuffed).map((s) => <button key={s.id} style={{ ['--c' as any]: P(s.id).color }} onClick={() => go({ a: 'item', i: pick, to: s.id })}>{tr('Còng {0}', P(s.id).name)}</button>)}</div>
          : (pick === 'patch' && h.hp >= h.max) || (pick === 'saw' && h.saw) ? <p><b>{tr(pick === 'saw' ? 'Súng đã cưa rồi' : 'Bạn đang đầy mạng')}</b></p>
          : <button className="big" onClick={() => go({ a: 'item', i: pick })}>{tr('Dùng')}</button>}
        <button onClick={() => setPick(null)}>{tr('Thôi')}</button>
      </div>}
      {h.items.length > 0 && <div className="items">{h.items.map((it, i) => <button key={i} disabled={!h.mine} aria-pressed={pick === it} onClick={() => setPick(it)}><div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ICON[it] }} />{tr(ITEMS[it].name)}</button>)}</div>}
    </div>
  )
}
