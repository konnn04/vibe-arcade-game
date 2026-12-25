import { tr } from '@arcade/sdk'
import type { RoomState } from './net'
import { coverOf, gameById, games } from './registry'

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

/** Bảng chọn game dùng chung cho TV và điện thoại trưởng phòng. */
export function GamePicker({ st, nav }: { st: RoomState; nav: Nav }) {
  return (
    <div className="picker" role="radiogroup" aria-label={tr('Chọn game')}>
      {games.map((g) => (
        <button key={g.id} role="radio" aria-checked={st.game === g.id} className="cover" style={{ ['--accent' as any]: g.accent }} onClick={() => nav('game', g.id)}>
          <img src={coverOf(g.id)} alt="" />
          <b>{tr(g.title)}</b><span>{tr(g.tagline)}</span>
        </button>
      ))}
    </div>
  )
}
export function OptionRows({ st, nav }: { st: RoomState; nav: Nav }) {
  const g = gameById(st.game)!
  return (
    <div className="opts">
      {g.options.map((o) => (
        <div className="opt" key={o.id}>
          <span>{tr(o.label)}</span>
          <div className="seg">
            {o.choices.map((c) => <button key={c.value} aria-pressed={st.options[o.id] === c.value} onClick={() => nav('option', { id: o.id, value: c.value })}>{tr(c.label)}</button>)}
          </div>
        </div>
      ))}
      <div className="opt">
        <span>{tr('Thêm máy chơi cùng')}</span>
        <div className="seg stepper">
          <button aria-label={tr('Bớt máy')} onClick={() => nav('bots', st.bots - 1)}>−</button><output>{st.bots}</output><button aria-label={tr('Thêm máy')} onClick={() => nav('bots', st.bots + 1)}>+</button>
        </div>
      </div>
    </div>
  )
}
export function Ranking({ st, me }: { st: RoomState; me?: string }) {
  return (
    <ol className="ranking">
      {st.result?.rows.map((r) => (
        <li key={r.id} className={r.id === me ? 'mine' : ''}><i>{r.rank}</i><em style={{ background: r.color }} /><b>{r.name}</b><span>{tr(r.detail)}</span></li>
      ))}
    </ol>
  )
}
