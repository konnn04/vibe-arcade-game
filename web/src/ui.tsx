import { useEffect, useRef, useState } from 'react'
import { tr, type Kind } from '@arcade/sdk'
import { Attract } from './Arcade'
import { Ico } from './Ico'
import { PetPic } from './Look'
import type { Member, RoomState } from './net'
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

const most = (id: string) => { const g = games.find((x) => x.id === id)!; return Math.max(g.maxPlayers(defaults(g)), ...g.options.flatMap((o) => o.choices.map((c) => g.maxPlayers({ ...defaults(g), [o.id]: c.value })))) }
/** Ai đang xin chơi game nào, gom theo game, game nhiều người xin đứng trước. */
export function Wants({ st, members, open, drop }: { st: RoomState; members: Member[]; open?(id: string): void; drop?(id: string): void }) {
  const by = new Map<string, Member[]>()
  for (const [who, id] of Object.entries(st.wants ?? {})) { const m = members.find((x) => x.id === who && x.online); if (m && games.some((g) => g.id === id)) by.set(id, [...(by.get(id) ?? []), m]) }
  if (!by.size) return null
  return <div className="wants" role="status">{[...by].sort((a, b) => b[1].length - a[1].length).map(([id, who]) => { const g = games.find((x) => x.id === id)!; return (
    <div key={id} className="want" style={{ ['--accent' as any]: g.accent }}>
      <button disabled={!open} onClick={() => open?.(id)}><img src={coverOf(id)} alt="" /><span><small>{tr('{0} muốn chơi', who.map((m) => m.name || `P${m.slot + 1}`).join(', '))}</small><b>{tr(g.title)}</b></span></button>
      {drop && <button className="w-x" aria-label={tr('Bỏ yêu cầu {0}', tr(g.title))} onClick={() => drop(id)}>×</button>}
    </div>) })}</div>
}
/**
 * Chọn game. Mở ra chỉ thấy game chơi gần đây và chơi nhiều, bấm Xem tất cả mới sổ hết.
 * tv: màn hình lớn, chiếu theo game điện thoại đang xem. want: người không phải trưởng phòng thì gửi yêu cầu thay vì mở game.
 */
export function GameList({ nav, disabled, st, members, tv, want }: { nav: Nav; disabled?: boolean; st: RoomState; members: Member[]; tv?: boolean; want?: { mine?: string; send(id: string): void } }) {
  const [text, setText] = useState(''), [kind, setKind] = useState<Kind | ''>(''), [mine, setMine] = useState(''), [all, setAll] = useState(false), box = useRef<HTMLDivElement>(null)
  const look = tv ? st.peek ?? '' : mine, list = findGames(games, text, kind, tr), full = all || !!text || !!kind
  const open = (id: string) => { if (!tv) setMine(id); if (!want) nav('peek', id) }, close = () => { setMine(''); if (!want) nav('peek', '') }
  // Trưởng phòng cuộn tới đâu, TV chiếu game nằm giữa màn hình điện thoại tới đó
  useEffect(() => {
    if (tv || want || !full) return
    let t = 0, last = ''
    const f = () => { clearTimeout(t); t = window.setTimeout(() => {
      let id = '', best = 1e9
      box.current?.querySelectorAll<HTMLElement>('.picker .cover').forEach((e) => { const r = e.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2); if (d < best) { best = d; id = e.dataset.id! } })
      if (id && id !== last) { last = id; nav('aim', id) }
    }, 160) }
    addEventListener('scroll', f, true)
    return () => { clearTimeout(t); removeEventListener('scroll', f, true) }
  }, [tv, !want, full])
  useEffect(() => { if (tv && full && st.aim) box.current?.querySelector(`[data-id="${st.aim}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [st.aim])
  const cover = (g: (typeof games)[number]) => (
    <button key={g.id} data-id={g.id} className={'cover' + (tv && st.aim === g.id ? ' aimed' : '')} disabled={disabled} style={{ ['--accent' as any]: g.accent }} onClick={() => open(g.id)}>
      <img src={coverOf(g.id)} alt="" loading="lazy" />
      <b>{tr(g.title)}</b><span>{tr(g.tagline)}</span><small>{tr('Tối đa {0} người', most(g.id))}</small>
    </button>)
  const by = (ids: string[]) => ids.map((i) => games.find((g) => g.id === i)!).filter(Boolean), recent = by(st.plays?.recent ?? []), often = by(st.plays?.most ?? [])
  const fresh = games.filter((g) => !recent.includes(g) && !often.includes(g)).slice(0, 6)
  // TV ít chỗ: kệ gần đây thiếu thì lấy game lạ cho đủ hàng
  const rows = ([[tv && recent.length < 6 ? 'Gần đây và gợi ý' : 'Chơi gần đây', recent.length && tv ? [...recent, ...fresh].slice(0, 6) : recent], ['Chơi nhiều nhất', tv && often.length < 3 ? [] : often], ['Thử game khác', recent.length && tv ? [] : fresh]] as [string, typeof games][]).filter(([, l]) => l.length)
  const asked = look && want?.mine === look
  return (<div className={'glist' + (full ? ' full' : '')} ref={box}>
    {look && <IntroSheet id={look} players={most(look)} close={close} label={want ? (asked ? 'Bỏ yêu cầu' : 'Yêu cầu') : undefined} icon={want ? 'next' : undefined}
      play={disabled ? undefined : () => { if (want) { want.send(asked ? '' : look); setMine('') } else { setMine(''); nav('game', look) } }} />}
    {tv && !full && <Attract peek={st.aim} open={open} />}
    <Wants st={st} members={members} open={disabled || want ? undefined : open} drop={disabled || want ? undefined : (id) => nav('unwant', id)} />
    {full ? <>
      <div className="finder">
        <button className="f-back" onClick={() => { setAll(false); setText(''); setKind('') }}>{tr('Thu gọn')}</button>
        <input type="search" value={text} placeholder={tr('Tìm game')} aria-label={tr('Tìm game')} autoComplete="off" enterKeyHint="search" onChange={(e) => { setAll(true); setText(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        <div className="kinds"><button aria-pressed={!kind} onClick={() => setKind('')}>{tr('Tất cả')}</button>{KINDS.map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => { setAll(true); setKind(kind === k ? '' : k) }}>{tr(t)}</button>)}</div>
      </div>
      {!list.length && <p className="none">{tr('Không có game nào khớp.')} <button onClick={() => { setText(''); setKind('') }}>{tr('Xem tất cả')}</button></p>}
      <div className="picker" aria-label={tr('Chọn game')}>{list.map(cover)}</div>
    </> : <>
      <div className="shelves">{rows.map(([t, l]) => <section key={t} className="shelf"><h3>{tr(t)}</h3><div className="picker">{l.map(cover)}</div></section>)}</div>
      <button className="f-all" disabled={disabled} onClick={() => setAll(true)}>{tr('Xem tất cả {0} game', games.length)}</button>
    </>}
  </div>)
}
/** Từng người đã sẵn sàng hay chưa: xanh là rồi, cam là chưa. */
export function ReadyList({ st, members }: { st: RoomState; members: Member[] }) {
  const on = members.filter((m) => m.role === 'player' && m.online)
  if (on.length < 2) return null
  return <ul className="rlist" role="status">{on.map((m) => { const ok = !!st.rsvp?.includes(m.id); return <li key={m.id} className={ok ? 'ok' : ''}>{st.looks[m.id] && <PetPic look={st.looks[m.id]} />}<span><b>{m.name || `P${m.slot + 1}`}</b><small>{tr(ok ? 'Sẵn sàng' : 'Chưa sẵn sàng')}</small></span><i aria-hidden>{ok ? '✓' : '…'}</i></li> })}</ul>
}
/** Ai chưa bấm Sẵn sàng. */
export function readyText(st: RoomState, members: Member[]) {
  const on = members.filter((m) => m.role === 'player' && m.online), wait = on.filter((m) => !st.rsvp?.includes(m.id))
  if (on.length < 2 && !st.go) return ''
  if (!wait.length) return tr('Ai cũng sẵn sàng rồi')
  return st.go ? tr('Đang chờ {0} sẵn sàng', wait.map((m) => m.name || `P${m.slot + 1}`).join(', ')) : tr('{0}/{1} người sẵn sàng', on.length - wait.length, on.length)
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
