import { useState } from 'react'
import { tr } from '@arcade/sdk'
import { Ico } from './Ico'
import { PetPic } from './Look'
import { COLORS, type Member, type RoomState } from './net'
import { gameById } from './registry'
import { planOf, TEAMS } from './teams'

type Send = (d: { k: 'side'; do: 'join' | 'swap' | 'yes' | 'no' | 'mix' | 'move'; id?: string; to?: string; t?: number }) => void
/**
 * Bảng xếp đội. Điện thoại: bấm cột để sang đội đó, bấm một người đội khác để xin đổi chỗ.
 * Màn hình chính (host): bấm một người rồi bấm đội hoặc người muốn đổi.
 */
export function TeamBoard({ st, members, me, host, leader, send }: { st: RoomState; members: Member[]; me?: string; host?: boolean; leader?: boolean; send: Send }) {
  const plan = planOf(gameById(st.game), st.options), s = st.sides, [held, hold] = useState('')
  if (!plan || !s) return null
  const name = (id: string) => { const m = members.find((q) => q.id === id); return m ? m.name || `P${m.slot + 1}` : '?' }
  const ask = me ? st.asks?.[me] : undefined, sent = me ? Object.entries(st.asks ?? {}).find(([, from]) => from === me)?.[0] : undefined, pick = held in s ? held : ''
  const tap = (id: string) => {
    if (host) { if (!pick) hold(id); else { hold(''); if (pick !== id) send({ k: 'side', do: 'move', id: pick, to: id }) } }
    else if (me && id !== me && s[id] !== s[me]) send({ k: 'side', do: 'swap', to: id })
  }
  const go = (t: number) => { if (host) { if (pick) { hold(''); send({ k: 'side', do: 'move', id: pick, t }) } } else send({ k: 'side', do: 'join', t }) }
  return (
    <section className="teams">
      <header><h2>{tr('Xếp đội')}</h2>{(host || leader) && <button className="quiet" onClick={() => send({ k: 'side', do: 'mix' })}><Ico n="swap" />{tr('Trộn đội')}</button>}</header>
      {ask && ask in s && <div className="tm-ask" role="alert"><p>{tr('{0} muốn đổi chỗ với bạn', name(ask))}</p><button className="big" onClick={() => send({ k: 'side', do: 'yes' })}>{tr('Đồng ý')}</button><button onClick={() => send({ k: 'side', do: 'no' })}>{tr('Thôi')}</button></div>}
      <div className="tm-cols" style={plan.n === 4 ? { gridTemplateColumns: '1fr 1fr' } : undefined}>{Array.from({ length: plan.n }, (_, t) => {
        const ids = Object.keys(s).filter((id) => s[id] === t), full = ids.length >= plan.size, mine = !!me && s[me] === t
        return <div key={t} className={mine ? 'tm-col mine' : 'tm-col'} style={{ ['--t' as any]: TEAMS[t][1] }}>
          <h3>{tr(TEAMS[t][0])}<small>{ids.length}/{plan.size}</small></h3>
          {ids.map((id) => <button key={id} className={id === me ? 'tm-who me' : 'tm-who'} aria-pressed={pick === id || sent === id} disabled={!host && (id === me || mine)} style={{ ['--c' as any]: COLORS[st.looks[id]?.c ?? 0] }} onClick={() => tap(id)}>
            {st.looks[id] && <PetPic look={st.looks[id]} />}<b>{name(id)}</b>{!host && id !== me && !mine && <small>{tr(sent === id ? 'Đang chờ' : 'Đổi chỗ')}</small>}</button>)}
          {!full && !mine && (!host || pick && s[pick] !== t) && <button className="tm-in" onClick={() => go(t)}>{tr(host ? 'Chuyển sang đây' : 'Vào đội này')}</button>}
        </div>
      })}</div>
      {host && Object.keys(s).length > 0 && <p className="hint">{pick ? tr('Chọn đội hoặc người để đổi chỗ với {0}', name(pick)) : tr('Bấm một người để chuyển đội, hoặc tự chọn trên điện thoại')}</p>}
    </section>
  )
}
