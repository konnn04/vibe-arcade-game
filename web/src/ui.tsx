import { useState } from 'react'
import { tr, type Kind } from '@arcade/sdk'
import type { RoomState } from './net'
import { coverOf, defaults, gameById, games } from './registry'
import { findGames, KINDS } from './search'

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

/** Danh sách game. Bấm là vào game luôn, thiết lập nằm trong menu của game đó. */
export function GameList({ nav, disabled }: { nav: Nav; disabled?: boolean }) {
  const [text, setText] = useState(''), [kind, setKind] = useState<Kind | ''>(''), list = findGames(games, text, kind, tr)
  return (<>
    <div className="finder">
      <input type="search" value={text} placeholder={tr('Tìm game')} aria-label={tr('Tìm game')} autoComplete="off" enterKeyHint="search" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <div className="kinds"><button aria-pressed={!kind} onClick={() => setKind('')}>{tr('Tất cả')}</button>{KINDS.map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)}>{tr(t)}</button>)}</div>
    </div>
    {!list.length && <p className="none">{tr('Không có game nào khớp.')} <button onClick={() => { setText(''); setKind('') }}>{tr('Xem tất cả')}</button></p>}
    <div className="picker" aria-label={tr('Chọn game')}>
      {list.map((g) => {
        const most = Math.max(g.maxPlayers(defaults(g)), ...g.options.flatMap((o) => o.choices.map((c) => g.maxPlayers({ ...defaults(g), [o.id]: c.value }))))
        return (
          <button key={g.id} className="cover" disabled={disabled} style={{ ['--accent' as any]: g.accent }} onClick={() => nav('game', g.id)}>
            <img src={coverOf(g.id)} alt="" />
            <b>{tr(g.title)}</b><span>{tr(g.tagline)}</span><small>{tr('Tối đa {0} người', most)}</small>
          </button>
        )
      })}
    </div>
  </>)
}
/** Màn đang chọn phải nằm trong tầm nhìn khi danh sách dài. */
const seen = (e: HTMLElement | null) => { if (e && !e.dataset.seen) { e.dataset.seen = '1'; e.scrollIntoView({ block: 'nearest' }) } }
export function OptionRows({ st, nav }: { st: RoomState; nav?: Nav }) {
  const g = gameById(st.game)!
  return (
    <div className="opts">
      {g.options.filter((o) => !o.when || o.when(st.options)).map((o) => (
        <div className={o.choices.length > 6 ? 'opt long' : 'opt'} key={o.id}>
          <span>{tr(o.label)}</span>
          {nav ? <div className={o.choices.length > 6 ? 'levels' : 'seg'}>
            {o.choices.map((c, i) => { const off = c.locked?.(st.save); return <button key={c.value} disabled={off} aria-pressed={st.options[o.id] === c.value} ref={o.choices.length > 6 && st.options[o.id] === c.value ? seen : undefined} onClick={() => nav('option', { id: o.id, value: c.value })}>{o.choices.length > 6 && <i>{off ? '×' : i + 1}</i>}{tr(c.label)}{c.mark?.(st.save) && <small className="mark">{c.mark(st.save)}</small>}</button> })}
          </div> : <b>{tr(o.choices.find((c) => c.value === st.options[o.id])?.label ?? '')}</b>}
        </div>
      ))}
      {g.cast?.(st.options) ? <div className="opt"><span>{tr('Đối thủ')}</span><b>{g.cast(st.options)!.join(', ')}</b></div> : <div className="opt">
        <span>{tr('Thêm máy chơi cùng')}</span>
        {nav ? <div className="seg stepper">
          <button aria-label={tr('Bớt máy')} onClick={() => nav('bots', st.bots - 1)}>−</button><output>{st.bots}</output><button aria-label={tr('Thêm máy')} onClick={() => nav('bots', st.bots + 1)}>+</button>
        </div> : <b>{st.bots}</b>}
      </div>}
    </div>
  )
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
    <div className="row">
      {next && <button className="big" onClick={() => nav('next')}>{tr(st.result?.nextText ?? 'Màn tiếp theo')}</button>}
      <button className={next ? '' : 'big'} onClick={() => nav('start')}>{tr('Chơi lại')}</button>
      <button onClick={() => nav('menu')}>{tr('Menu game')}</button>
      <button onClick={() => nav('lobby')}>{tr('Đổi game')}</button>
    </div>
  )
}
export function PauseMenu({ nav }: { nav: Nav }) {
  return (
    <div className="row">
      <button className="big" onClick={() => nav('resume')}>{tr('Chơi tiếp')}</button>
      <button onClick={() => nav('restart')}>{tr('Chơi lại từ đầu')}</button>
      <button onClick={() => nav('menu')}>{tr('Menu game')}</button>
      <button onClick={() => nav('lobby')}>{tr('Đổi game')}</button>
    </div>
  )
}
