import { useState } from 'react'
import { tr, type Kind } from '@arcade/sdk'
import { Attract } from './Arcade'
import { Ico } from './Ico'
import type { RoomState } from './net'
import { coverOf, defaults, games } from './registry'
import { findGames, KINDS } from './search'
import { GuideButton, IntroSheet } from './Settings'

export const ERRORS: Record<string, string> = {
  no_room: 'Không tìm thấy phòng này. Kiểm tra lại mã trên màn hình.',
  full_player: 'Phòng đã đủ 8 người chơi.',
  full_screen: 'Phòng đã đủ 2 màn hình.',
  too_many_rooms: 'Máy chủ đang có quá nhiều phòng.',
  replaced: 'Thiết bị này vừa mở phòng ở một thẻ khác.',
  kicked: 'Bạn đã được mời ra khỏi phòng.',
  left: 'Bạn đã rời phòng.',
}
type Nav = (a: string, v?: unknown) => void

/** Danh sách game. Bấm vào thì xem giới thiệu trước, thiết lập nằm trong menu của game đó. */
export function GameList({ nav, disabled, peek }: { nav: Nav; disabled?: boolean; /** Có thì đặt máy khoe game lên đầu (chỉ trên TV). */ peek?: string }) {
  const [text, setText] = useState(''), [kind, setKind] = useState<Kind | ''>(''), [look, setLook] = useState(''), list = findGames(games, text, kind, tr)
  const most = (id: string) => { const g = games.find((x) => x.id === id)!; return Math.max(g.maxPlayers(defaults(g)), ...g.options.flatMap((o) => o.choices.map((c) => g.maxPlayers({ ...defaults(g), [o.id]: c.value })))) }
  return (<>
    {look && <IntroSheet id={look} players={most(look)} close={() => setLook('')} play={disabled ? undefined : () => { setLook(''); nav('game', look) }} />}
    {peek !== undefined && <Attract peek={peek} open={setLook} />}
    <div className="finder">
      <input type="search" value={text} placeholder={tr('Tìm game')} aria-label={tr('Tìm game')} autoComplete="off" enterKeyHint="search" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <div className="kinds"><button aria-pressed={!kind} onClick={() => setKind('')}>{tr('Tất cả')}</button>{KINDS.map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)}>{tr(t)}</button>)}</div>
    </div>
    {!list.length && <p className="none">{tr('Không có game nào khớp.')} <button onClick={() => { setText(''); setKind('') }}>{tr('Xem tất cả')}</button></p>}
    <div className="picker" aria-label={tr('Chọn game')}>
      {list.map((g) => (
        <button key={g.id} data-id={g.id} className="cover" disabled={disabled} style={{ ['--accent' as any]: g.accent }} onClick={() => { setLook(g.id); nav('peek', g.id) }}>
          <img src={coverOf(g.id)} alt="" />
          <b>{tr(g.title)}</b><span>{tr(g.tagline)}</span><small>{tr('Tối đa {0} người', most(g.id))}</small>
        </button>
      ))}
    </div>
  </>)
}
export function Ranking({ st, me }: { st: RoomState; me?: string }) {
  // Cùng đội hoặc không xếp hạng thì ai cũng hạng 1, hiện số chỉ gây rối
  const rows = st.result?.rows ?? [], flat = rows.length > 1 && rows.every((r) => r.rank === rows[0].rank)
  return (
    <ol className={flat ? 'ranking flat' : 'ranking'}>
      {rows.map((r) => (
        <li key={r.id} className={r.id === me ? 'mine' : ''}>{!flat && <i>{r.rank}</i>}<em style={{ background: r.color }} /><b>{r.name}</b><span>{tr(r.detail)}</span></li>
      ))}
    </ol>
  )
}
/** Nút sau trận, giống nhau trên TV và điện thoại trưởng phòng. */
export function AfterMatch({ st, nav }: { st: RoomState; nav: Nav }) {
  const next = st.result?.next
  return (
    <div className="acts">
      {next && <button className="big" onClick={() => nav('next')}><Ico n="next" />{tr(st.result?.nextText ?? 'Màn tiếp theo')}</button>}
      <button className={next ? 'k-again' : 'big'} onClick={() => nav('start')}><Ico n="again" />{tr('Chơi lại')}</button>
      <button className="k-menu" onClick={() => nav('menu')}><Ico n="menu" />{tr('Menu game')}</button>
      <button className="k-swap" onClick={() => nav('lobby')}><Ico n="swap" />{tr('Đổi game')}</button>
    </div>
  )
}
export function PauseMenu({ nav, id }: { nav: Nav; id?: string }) {
  return (
    <div className="acts">
      <button className="big" onClick={() => nav('resume')}><Ico n="play" />{tr('Chơi tiếp')}</button>
      <button className="k-again" onClick={() => nav('restart')}><Ico n="again" />{tr('Chơi lại từ đầu')}</button>
      {id && <GuideButton id={id} />}
      <button className="k-menu" onClick={() => nav('menu')}><Ico n="menu" />{tr('Menu game')}</button>
      <button className="k-swap" onClick={() => nav('lobby')}><Ico n="swap" />{tr('Đổi game')}</button>
    </div>
  )
}
