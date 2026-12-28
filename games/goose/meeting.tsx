/** Buổi họp trên điện thoại: cùng một bố cục từ lúc khai tới lúc đuổi. Thẻ từng con ở giữa, nút ở dưới, đồng hồ góc phải. */
import { useEffect, useState, type ReactNode } from 'react'
import { tr, type Text } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { kickOut, splash } from './art'
import { ROLES } from './kit'
import { MAPS } from './maps'
import { Bird, Ic, Sheet, type Cmd, type Man } from './panels'
import type { Claim } from './sim'
import { claimText } from './words'

const Html = ({ t, c }: { t: string; c: string }) => <div className={c} dangerouslySetInnerHTML={{ __html: t }} />
export function Meeting({ h, map, men, cmd }: { h: any; map: number; men: Man[]; cmd: Cmd }) {
  const m = h.meet, M = MAPS[map], [sel, setSel] = useState(-1), [ask, setAsk] = useState<'' | 'room' | 'seen' | 'role' | 'phan' | 'note'>('')
  useEffect(() => { setSel(-1); setAsk('') }, [m.sub, m.no])
  const over = m.sub === 'result' || h.ph === 'eject'
  useEffect(() => { if (m.sub === 'alarm') sfx('bell', 0.8); else if (m.sub === 'vote') sfx('go', 0.5) }, [m.sub])
  useEffect(() => { if (h.ph !== 'eject') return; const t = [setTimeout(() => sfx('swish', 0.6), 300), setTimeout(() => sfx('splash', 0.6), 2300)]; return () => t.forEach(clearTimeout) }, [h.ph])
  const name = (i: number) => men[i]?.name ?? '', mini = (i: number) => ({ name: name(i), col: men[i]?.color ?? '#fff', hat: men[i]?.hat ?? 0 })
  if (m.sub === 'alarm') return <Html c="gk-alarm" t={splash(mini(m.by), m.body >= 0 ? mini(m.body) : null, m.by === m.body, m.room)} />
  if (h.ph === 'eject') return <div className="gk-scene" dangerouslySetInnerHTML={{ __html: kickOut(M.id, { col: men[m.out]?.color ?? '#fff', hat: men[m.out]?.hat ?? 0 }, men.filter((w, i) => !w.out && i !== m.out).map((w) => ({ col: w.color, hat: w.hat })), tr(m.why)) }} />

  const said: Claim[] = m.said, last = (i: number) => said.filter((c) => c.i === i).slice(-1)[0], can = h.alive && !over, talk = m.sub === 'talk', voted = m.voted !== null
  const claim = (k: number, a = -1, r = -1) => { cmd('claim', k, a, r); sfx('click'); setAsk(''); setSel(-1) }
  const pick = (i: number) => { if (!can || men[i].out || (talk && (i === h.i || m.mute || m.claims < 1)) || (!talk && voted)) return; sfx('click', 0.7); setSel(sel === i ? -1 : i) }
  const what = m.body >= 0 ? tr('{0} gục ở {1}', name(m.body), tr(m.room)) : tr('{0} gọi họp làng', name(m.by))
  const say = over ? tr('Phiếu đang được đếm. Đông phiếu nhất thì bị đuổi, hoà thì thôi') : !h.alive ? tr('Bạn đã gục nên chỉ được xem. Đừng mách ai nhé') : talk ? (m.mute ? tr('Vịt khoá mỏ bạn: buổi này không khai trên máy được') : m.claims < 1 ? tr('Bạn khai đủ bốn câu rồi. Giờ thì cãi bằng miệng') : tr('Khai mình đã ở đâu, rồi chạm một con để nói về nó'))
    : voted ? (m.voted < 0 ? tr('Bạn đã bỏ qua. Chờ các con khác') : tr('Bạn đã bầu đuổi {0}. Chờ các con khác', name(m.voted))) : tr('Chạm con bạn nghi là vịt. Đông phiếu nhất thì bị đuổi khỏi làng')

  let acts: ReactNode = null
  if (over) acts = <p className="gk-why">{tr(m.why)}</p>
  else if (!can || (talk && m.mute)) acts = null
  else if (talk) acts = m.claims < 1 ? null : sel >= 0 ? <><button className="bad" onClick={() => claim(2, sel)}>{tr('Tôi nghi {0}', name(sel))}</button><button className="good" onClick={() => claim(3, sel)}>{tr('Tôi bênh {0}', name(sel))}</button><button onClick={() => setAsk('seen')}>{tr('Tôi thấy {0} ở…', name(sel))}</button><button className="good" onClick={() => claim(4, sel)}>{tr('Tôi đi cùng {0}', name(sel))}</button></>
    : <><button className="main" onClick={() => setAsk('room')}>{tr('Tôi ở…')}</button><button onClick={() => setAsk('role')}>{tr('Tôi là…')}</button><button onClick={() => claim(6)}>{tr('Chưa đủ chứng cứ')}</button></>
  else if (!voted) acts = <><button onClick={() => { cmd('vote', -1); sfx('chips', 0.6) }}>{tr('Bỏ qua')}<small>{tr('không đuổi ai')}</small></button>
    {m.uses > 0 && sel >= 0 && sel !== h.i && !h.mates?.includes(sel) && <button className="bad" onClick={() => setAsk('phan')}>{tr('Phán vai {0}', name(sel))}<small>{tr('đúng nó gục, sai bạn gục')}</small></button>}
    <button className="main vote" disabled={sel < 0} onClick={() => { cmd('vote', sel); sfx('chips', 0.6) }}>{sel < 0 ? tr('Chọn một con để đuổi') : tr('Đuổi {0}', name(sel))}<small>{tr(sel < 0 ? 'chạm vào thẻ phía trên' : 'bấm là chốt, không đổi được')}</small></button></>

  const choose = ask === 'note' ? <Sheet title={tr('Sổ tay của bạn')} close={() => setAsk('')}><ul className="gk-notes">{h.info.map(([n, t]: [number, Text]) => <li key={n}>{tr(t)}</li>)}</ul></Sheet>
    : ask && <Sheet title={ask === 'room' ? tr('Lúc đó bạn ở đâu?') : ask === 'seen' ? tr('Bạn thấy {0} ở đâu?', name(sel)) : ask === 'role' ? tr('Bạn xưng vai gì? Nói xạo cũng được') : tr('{0} là vai nào?', name(sel))} close={() => setAsk('')}>
      <div className="gk-grid">{ask === 'role' || ask === 'phan' ? ROLES.map((r, i) => (ask === 'role' ? r.id !== 'uyen' : r.id !== 'ngong' && r.team !== 'd') && <button key={r.id} className={'t' + r.team} onClick={() => { if (ask === 'phan') { cmd('phan', sel, i); setAsk('') } else claim(5, -1, i) }}>{tr(r.name)}</button>)
        : M.rooms.map((r, i) => <button key={r.name} style={{ borderLeft: `10px solid ${r.col}` }} onClick={() => (ask === 'seen' ? claim(1, sel, i) : claim(0, -1, i))}>{tr(r.name)}</button>)}</div></Sheet>
  return (
    <div className={`gk-meet ${m.sub}`}>
      <header>
        <div><b>{tr(talk ? 'Khai và cãi' : over ? 'Kiểm phiếu' : 'Bỏ phiếu')}</b><span>{what}</span></div>
        {h.info.length > 0 && !over && <button className="note" aria-label={tr('Sổ tay của bạn')} onClick={() => setAsk('note')}><Ic n="note" /></button>}
        {!over && <em className={m.t <= 5 ? 'low' : ''}>{m.t}</em>}
      </header>
      <p className="gk-say">{say}</p>
      <div className={`gk-men n${men.length > 6 ? 8 : 6}`}>{men.map((p, i) => {
        const c = last(i), got: [number, number][] = m.votes?.filter((v: number[]) => v[1] === i) ?? [], off = !!p.out, mute = m.muted.includes(i)
        return <button key={i} aria-pressed={sel === i} disabled={off} className={`${m.out === i && over ? 'gone' : ''} ${i === h.i ? 'self' : ''}`} style={{ ['--c' as any]: p.color }} onClick={() => pick(i)}>
          <Bird m={p} dead={off} mute={mute} />
          <span><b>{p.name}{i === h.i ? ` (${tr('bạn')})` : ''}</b>
            {off ? <small>{tr(m.found.includes(i) ? 'Mới gục' : p.out === 2 ? 'Đã bị đuổi' : 'Đã gục')}</small> : over ? <i className="gk-chips">{got.map((v, n) => <s key={n} style={{ background: v[0] < 0 ? '#8a8fa8' : men[v[0]].color, animationDelay: `${0.25 * m.votes.indexOf(v)}s` }} />)}{!got.length && <small>{tr('0 phiếu')}</small>}</i>
              : <small className={c ? 'k' + c.k : ''}>{!talk && m.in.includes(i) ? tr('Đã bỏ phiếu') : c ? claimText(c, name, M) : mute ? tr('Bị khoá mỏ') : talk ? tr('Chưa khai gì') : tr('Đang nghĩ…')}</small>}</span>
        </button> })}</div>
      {acts && <footer>{acts}</footer>}
      {choose}
    </div>
  )
}
