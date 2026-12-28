import { useEffect, useState, type ReactNode } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import './controller.css'
import { ICONS } from './icons'
import { ACH, CHATS, ROLES, SAYS, type Role, type Say } from './rules'
import type { Phase, Rec } from './sim'

interface S { n: string; npc: boolean; c: string; a: boolean; r: Role | null; mayor: boolean }
interface Hud {
  ph: Phase; k: number; time: number; day: number; me: number; alive: boolean; role: Role; first?: Role; seats: S[]; deck: Role[]; mates: number[]; lover: number
  letters: { d: number; text: Text }[]; notes: number[]; line: Text; sub: Text; charmed: number[]; seen: [number, boolean][]
  night?: { step: 1 | 2; p: number[]; m: number; ok: boolean; ask: Text; modes: Text[]; dots: number[] }
  chat?: { by: number; k: number; t: number }[]; done: boolean; accused: number; open: boolean; picked: number
  canMayor: boolean; shoot?: number; dying: boolean; more: number; skip: number; need: number; extra: boolean
  all?: Role[]; secret?: Rec[]; feats?: string[]
}
type Tab = 'act' | 'say' | 'note' | 'help'
const NOTES = ['', 'Nghi sói', 'Tin được', 'Có phép']
const Icon = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[k] ?? ICONS.non} /></svg>

export default function WolfPad({ send, hud: h }: ControllerProps<Hud>) {
  const [tab, setTab] = useState<Tab>('act'), [peek, setPeek] = useState(false), [ask, setAsk] = useState<Say | null>(null), [chat, setChat] = useState<number | null>(null)
  const [p, setP] = useState<number[]>([]), [m, setM] = useState(0), [ok, setOk] = useState(false)
  // Lượt mới thì chọn lại từ đầu; vào lại giữa chừng thì lấy đúng lựa chọn đã gửi
  useEffect(() => { setP(h?.night ? h.night.p.filter((x) => x >= 0) : []); setM(h?.night?.m ?? 0); setOk(h?.night?.ok ?? false); setAsk(null); setChat(null) }, [h?.k])
  useEffect(() => { setTab('act'); setPeek(false) }, [h?.ph])
  if (!h) return <div className="wp"><p className="mid">{tr('Đang vào làng…')}</p></div>
  const nm = (i: number) => { const s = h.seats[i]; return s ? (s.npc ? tr(s.n) : s.n) : '?' }
  const cmd = (o: object) => { buzz(8); send({ ...o, k: h.k }) }
  const night = h.ph === 'n1' || h.ph === 'n2', role = ROLES[h.role], me = h.seats[h.me]
  const need = h.night?.step === 1 ? 2 : 1
  const push = (np: number[], nmode: number, done: boolean) => { setP(np); setM(nmode); setOk(done); cmd({ a: 'night', p: np, m: nmode, ok: done }) }
  const tapName = (i: number) => push(need === 1 ? [i] : p.includes(i) ? p.filter((x) => x !== i) : [...p, i].slice(-2), m, false)

  /** Lưới tên dùng chung. */
  const grid = (on: (i: number) => void, o: { ok?: (i: number) => boolean; sel?: (i: number) => number; dots?: number[]; tag?: (i: number) => ReactNode } = {}) => (
    <div className={`grid ${h.seats.length > 10 ? 'many' : ''}`}>
      {h.seats.map((s, i) => {
        if (o.ok && !o.ok(i)) return null
        const n = o.sel?.(i) ?? 0
        return <button key={i} className={`who ${n ? 'on' : ''} ${s.a ? '' : 'gone'}`} style={{ ['--c' as any]: s.c }} onClick={() => on(i)}>
          <b>{nm(i)}{i === h.me ? ' •' : ''}</b>{n > 0 && need === 2 && night && <i>{n}</i>}{o.tag?.(i)}
          {!!o.dots?.[i] && <em>{'•'.repeat(Math.min(3, o.dots[i]))}</em>}
        </button>
      })}
    </div>
  )

  const phase = h.ph === 'intro' ? tr('Chia bài') : night || h.ph === 'dusk' ? tr('Đêm {0}', h.day) : h.ph === 'recap' || h.ph === 'over' ? tr('Hết ván') : tr('Ngày {0}', h.day)
  const canSay = (h.alive && ['dawn', 'talk', 'defend', 'name', 'verdict'].includes(h.ph)) || (h.ph === 'words' && h.dying)

  const sayPanel = () => {
    if (!canSay) return <p className="mid">{tr(h.alive ? 'Chưa phải lúc nói.' : 'Người đã khuất không được nói.')}</p>
    if (ask) {
      const d = SAYS[ask] as { text: string; t?: boolean; r?: boolean }
      return <>
        <p className="ask">{tr(d.text, '…')}</p>
        {d.r ? <div className="grid">{[...new Set(h.deck)].map((r) => <button key={r} className="who" onClick={() => { cmd({ a: 'say', s: ask, r }); setAsk(null) }}><b>{tr(ROLES[r].name)}</b></button>)}</div>
          : grid((i) => { cmd({ a: 'say', s: ask, t: i }); setAsk(null) }, { ok: (i) => i !== h.me })}
        <button className="ghost" onClick={() => setAsk(null)}>{tr('Thôi')}</button>
      </>
    }
    return <div className="says">{(Object.keys(SAYS) as Say[]).map((k) => { const d = SAYS[k] as { text: string; t?: boolean; r?: boolean }; return <button key={k} className={k === 'soi' || k === 'sach' || k === 'role' ? 'claim' : ''} onClick={() => (d.t || d.r ? setAsk(k) : cmd({ a: 'say', s: k }))}>{tr(d.text, '…')}</button> })}</div>
  }

  const actPanel = () => {
    if (h.ph === 'intro') return <><p className="ask">{tr('Giữ thẻ phía trên để xem vai. Đừng cho ai thấy!')}</p><button className="big" disabled={h.done} onClick={() => cmd({ a: 'ready' })}>{tr(h.done ? 'Đang chờ người khác…' : 'Đã xem xong')}</button></>
    if (night && h.night) {
      const slot = (k: number) => <span className={p[k] !== undefined ? 'full' : ''}>{need === 2 && <i>{k + 1}</i>}{p[k] !== undefined ? nm(p[k]) : tr('Chọn một người')}</span>
      return <>
        <div className="slots">{slot(0)}{need === 2 && slot(1)}</div>
        {grid(tapName, { sel: (i) => p.indexOf(i) + 1, dots: h.night.dots })}
        <div className="foot">
        <div className="modes">{h.night.modes.map((_, i) => <button key={i} aria-pressed={m === i} onClick={() => push(p, i, false)}>{tr('Cách {0}', i + 1)}</button>)}</div>
        <div className="row"><button onClick={() => setChat(-1)}>{tr('Nhắn')}</button><button className="big" onClick={() => push(p, m, !ok)}>{tr(ok ? 'Đã xong · sửa lại' : 'Xong')}</button></div>
        </div>
        {chat !== null && <div className="sheet">
          {chat < 0 ? <div className="says">{CHATS.map((c, i) => <button key={c} onClick={() => { if (c.includes('{0}')) setChat(i); else { cmd({ a: 'chat', v: i }); setChat(null) } }}>{tr(c, '…')}</button>)}</div>
            : <><p className="ask">{tr(CHATS[chat], '…')}</p>{grid((i) => { cmd({ a: 'chat', v: chat, t: i }); setChat(null) }, { ok: (i) => h.seats[i].a })}</>}
          <button className="ghost" onClick={() => setChat(null)}>{tr('Thôi')}</button>
        </div>}
      </>
    }
    if (h.ph === 'words' && h.dying) return <>
      {h.shoot !== undefined && <><p className="ask">{tr('Bạn là Thợ Săn: chọn người để bắn theo.')}</p>{grid((i) => cmd({ a: 'shoot', v: i }), { ok: (i) => h.seats[i].a, sel: (i) => (h.shoot === i ? 1 : 0) })}</>}
      {h.shoot === undefined && <p className="ask">{tr('Lời cuối của bạn:')}</p>}
      {h.shoot === undefined && sayPanel()}
      <button className="big" disabled={h.done} onClick={() => cmd({ a: 'ready' })}>{tr('Xong')}</button>
    </>
    if (!h.alive && h.ph !== 'recap' && h.ph !== 'over') return <div className="dead">
      <p className="ask">{tr('Bạn đã khuất. Xem cho vui, đừng mách người sống!')}</p>
      {h.all && <Hold label={tr('Giữ để xem hết vai')}>
        <ul>{h.all.map((r, i) => <li key={i} className={h.seats[i].a ? '' : 'gone'}><i style={{ background: h.seats[i].c }} />{nm(i)}<b className={ROLES[r].camp}>{tr(ROLES[r].name)}</b></li>)}</ul>
        {h.secret?.map((r, i) => <p key={i}>{tr(r.night ? 'Đêm {0}' : 'Ngày {0}', r.d)}: {tr(r.text)}</p>)}
      </Hold>}
    </div>
    if (h.ph === 'name') return <><p className="ask">{tr('Đưa ai ra xử?')}</p>{grid((i) => cmd({ a: 'vote', v: i }), { ok: (i) => h.seats[i].a && i !== h.me, sel: (i) => (h.picked === i ? 1 : 0) })}<button className={h.done && h.picked < 0 ? 'big' : ''} onClick={() => cmd({ a: 'vote', v: -1 })}>{tr('Bỏ qua, không đề cử ai')}</button></>
    if (h.ph === 'verdict') return h.accused === h.me ? <p className="mid">{tr('Làng đang quyết số phận bạn…')}</p>
      : <><p className="ask">{tr('Số phận của {0}', nm(h.accused))}</p><div className="judge"><button className={`up ${h.picked === 1 ? 'on' : ''}`} onClick={() => cmd({ a: 'judge', v: 1 })}>{tr('Treo')}</button><button className={`down ${h.picked === 0 ? 'on' : ''}`} onClick={() => cmd({ a: 'judge', v: 0 })}>{tr('Tha')}</button></div><p className="small">{tr(h.open ? 'Phiếu công khai trên màn hình' : 'Phiếu kín')}</p></>
    if (h.ph === 'defend') return h.accused === h.me ? <><p className="ask">{tr('Bạn bị đưa ra xử. Nói gì đi!')}</p>{sayPanel()}<button onClick={() => cmd({ a: 'skip' })}>{tr('Tôi nói xong rồi')}</button></> : <><p className="ask">{tr('Nghe {0} biện hộ', nm(h.accused))}</p>{sayPanel()}</>
    if (h.ph === 'talk') return <>
      <p className="ask">{tr('Cãi nhau ngoài đời, hoặc bấm câu để đưa lên màn hình.')}</p>
      {sayPanel()}
      {!ask && <div className="row"><button onClick={() => cmd({ a: 'skip' })}>{tr('Bầu ngay')}{h.skip > 0 ? ` ${h.skip}/${h.need}` : ''}</button><button disabled={h.extra} onClick={() => cmd({ a: 'more' })}>{tr('Thêm giờ')}{h.more > 0 && !h.extra ? ` ${h.more}/${h.need}` : ''}</button></div>}
    </>
    if (h.ph === 'recap' || h.ph === 'over') return <>
      <p className="ask">{tr(h.line)}</p>
      {!!h.feats?.length && <ul className="feats">{h.feats.map((f) => { const a = ACH.find((x) => x.id === f)!; return <li key={f}><b>{tr(a.name)}</b><span>{tr(a.desc)}</span></li> })}</ul>}
      {h.ph === 'recap' && <button className="big" onClick={() => cmd({ a: 'skip' })}>{tr('Xem điểm')}</button>}
    </>
    return <><p className="mid">{tr(h.line)}</p>{h.sub && <p className="small">{tr(h.sub)}</p>}</>
  }

  return (
    <div className={`wp ${night || h.ph === 'dusk' ? 'night' : ''}`} style={{ ['--c' as any]: me.c }}>
      <header><i /><b>{nm(h.me)}</b><span>{phase}{!h.alive && ' · ' + tr('đã khuất')}</span><em className={h.time <= 5 ? 'low' : ''}>{h.ph === 'over' || h.ph === 'recap' ? '' : h.time}</em></header>
      <div className="cardrow">
        <button className="hold" onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } setPeek(true) }} onPointerUp={() => setPeek(false)} onPointerCancel={() => setPeek(false)} onLostPointerCapture={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()}>{tr('Giữ để xem thẻ và thư')}</button>
        {h.canMayor && !night && <button className="seal" onClick={() => cmd({ a: 'mayor' })}>{tr('Đóng triện')}</button>}
      </div>
      <main key={tab}>
        {tab === 'act' && actPanel()}
        {tab === 'say' && sayPanel()}
        {tab === 'note' && <><p className="small">{tr('Chạm vào tên để đổi ghi chú. Chỉ mình bạn thấy.')}</p>{grid((i) => send({ a: 'note', t: i, v: (h.notes[i] + 1) % 4 }), { ok: (i) => i !== h.me, tag: (i) => <small className={'n' + h.notes[i]}>{h.seats[i].r ? tr(ROLES[h.seats[i].r!].name) : h.notes[i] ? tr(NOTES[h.notes[i]]) : '—'}</small> })}</>}
        {tab === 'help' && <div className="help">
          <h3>{tr('Cách chơi')}</h3>
          <p>{tr('Mỗi người một vai bí mật. Đêm, ai cũng chọn trên điện thoại rồi bấm Xong: người có phép thì làm phép, người khác chọn cho có, nên nhìn tay nhau không đoán được.')}</p>
          <p>{tr('Sáng, làng nghe ai mất, bàn cãi, đề cử một người, nghe biện hộ rồi bỏ phiếu treo hay tha. Làng thắng khi hết sói. Sói thắng khi đông bằng số còn lại.')}</p>
          <p>{tr('Muốn biết vai mình làm gì thì giữ thẻ. Trong đó có ý nghĩa của Cách 1, 2, 3.')}</p>
          <h3>{tr('Vai trong ván này')}</h3>
          {[...new Set(h.deck)].map((r) => <div key={r} className="rl"><span className={ROLES[r].camp}><Icon k={ROLES[r].icon} /></span><p><b>{tr(ROLES[r].name)}</b> ×{h.deck.filter((x) => x === r).length}<br />{tr(ROLES[r].desc)}</p></div>)}
        </div>}
      </main>
      <nav>{([['act', 'Hành động'], ['say', 'Nói'], ['note', 'Sổ'], ['help', 'Luật']] as [Tab, string][]).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setAsk(null) }}>{tr(t)}</button>)}</nav>
      {peek && <div className="peek">
        <div className={'face ' + role.camp}><Icon k={role.icon} /><h2>{tr(role.name)}</h2><small>{tr(role.camp === 'lang' ? 'Phe dân làng' : role.camp === 'soi' ? 'Phe sói' : 'Đánh một mình')}</small></div>
        {h.night && <div className="box tonight"><b>{tr('Đêm nay')}</b><p>{tr(h.night.ask)}</p>{h.night.modes.map((x, i) => <p key={i}><i>{tr('Cách {0}', i + 1)}</i> {tr(x)}</p>)}</div>}
        {!!h.letters.length && <div className="box"><b>{tr('Thư đêm')}</b>{h.letters.slice(-3).reverse().map((l, i) => <p key={i}><i>{tr('Đêm {0}', l.d)}</i> {tr(l.text)}</p>)}</div>}
        {!!h.mates.length && <div className="box"><b>{tr('Bầy sói')}</b><p>{h.mates.map((i) => `${nm(i)}${h.seats[i].a ? '' : ' †'}`).join(', ')}</p></div>}
        {!!h.chat?.length && <div className="box"><b>{tr('Tin nhắn đêm')}</b>{h.chat.map((c, i) => <p key={i}><i>{nm(c.by)}</i> {tr(CHATS[c.k], c.t >= 0 ? nm(c.t) : '…')}</p>)}</div>}
        {h.lover >= 0 && <div className="box"><b>{tr('Người yêu')}</b><p>{nm(h.lover)}</p></div>}
        {!!h.seen.length && <div className="box"><b>{tr('Đã biết')}</b><p>{h.seen.map(([i, w]) => `${nm(i)}: ${tr(w ? 'sói' : 'không phải sói')}`).join(' · ')}</p></div>}
        {!!h.charmed.length && <div className="box"><b>{tr('Đã mê sáo')}</b><p>{h.charmed.map(nm).join(', ')}</p></div>}
        <p className="desc">{tr(role.desc)}</p>
      </div>}
    </div>
  )
}
function Hold({ label, children }: { label: string; children: ReactNode }) {
  const [on, set] = useState(false)
  return <>
    <button className="hold wide" onPointerDown={() => set(true)} onPointerUp={() => set(false)} onPointerCancel={() => set(false)} onPointerLeave={() => set(false)} onContextMenu={(e) => e.preventDefault()}>{label}</button>
    {on && <div className="shown">{children}</div>}
  </>
}
