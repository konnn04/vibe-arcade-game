import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Ico } from './Ico'
import { createPortal } from 'react-dom'
import { tr, type GameOption, type SetCheck } from '@arcade/sdk'
import type { RoomState } from './net'
import { clipOf, coverOf, gameById, helpOf, known, learn, picOf } from './registry'

/** Mũi tên báo ô này bấm vào sẽ mở bảng chọn. */
const Caret = () => <svg className="gs-caret" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 5.500 8 10.500 13 5.500" /></svg>
type Nav = (a: string, v?: unknown) => void
const ON = ['on', '1'], OFF = ['off', '0']
/** Hai lựa chọn bật và tắt thì chạm là đổi, khỏi mở bảng. */
const isSwitch = (o: GameOption) => o.choices.length === 2 && o.choices.some((c) => ON.includes(c.value)) && o.choices.some((c) => OFF.includes(c.value))
const isOn = (st: RoomState, o: GameOption) => ON.includes(st.options[o.id])
const flip = (st: RoomState, o: GameOption) => ({ id: o.id, value: o.choices.find((c) => c.value !== st.options[o.id])!.value })
/** Mục quan trọng nhất, hiện thành thẻ lớn. */
export const mainOf = (l: GameOption[]) => l.find((o) => o.id === 'mode') ?? l[0]
const now = (st: RoomState, o: GameOption) => o.choices.find((c) => c.value === st.options[o.id]) ?? o.choices[0]

function Sheet({ title, note, close, children }: { title: string; note?: string; close(): void; children: ReactNode }) {
  // Trên TV bảng phải nằm ngoài khung menu, vì khung đó cuộn và cắt mất phần tràn
  const [host, setHost] = useState<Element | null | undefined>(), body = (
    <div className="gs-sheet" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="gs-sheet-in" role="dialog" aria-label={title}>
        <header><div><h2>{title}</h2>{note && <p>{note}</p>}</div><button onClick={close}>{tr('Đóng')}</button></header>
        <div className="gs-sheet-body">{children}</div>
      </div>
    </div>
  )
  if (host === undefined) return <i hidden ref={(e) => { if (e) setHost(e.closest('.screen')) }} />
  return host ? createPortal(body, host) : body
}

/** Clip chơi thử, lặp lại và không tiếng. Chưa có clip hoặc không phát được thì hiện ảnh bìa. */
export function Clip({ id }: { id: string }) {
  const src = clipOf(id), [bad, setBad] = useState(false)
  return src && !bad ? <video className="gs-clip" key={id} src={src} poster={coverOf(id)} autoPlay muted loop playsInline disablePictureInPicture onError={() => setBad(true)} aria-hidden /> : <img className="gs-clip" src={coverOf(id)} alt="" />
}
/** Giới thiệu một game trước khi vào: xem clip, đọc luật nhanh rồi mới chọn. */
export function IntroSheet({ id, players, close, play, label = 'Chơi', icon = 'start' }: { id: string; players: number; close(): void; play?(): void; label?: string; icon?: Parameters<typeof Ico>[0]['n'] }) {
  const g = gameById(id)!
  return (
    <Sheet title={tr(g.title)} note={tr(g.tagline)} close={close}>
      <div className="gs-intro" style={{ ['--accent' as any]: g.accent }}>
        <Clip id={id} />
        <p>{tr('Người đóng góp')} · {g.contributors.map(c => c.startsWith('ai:') ? '✦ ' + c.slice(3) + ' (AI)' : '@' + c).join(' · ')}</p>
        <ul className="howto">{g.howto.slice(0, 5).map((x) => <li key={x}>{tr(x)}</li>)}</ul>
        <div className="row"><button className="big" disabled={!play} onClick={play}><Ico n={icon} />{tr(label)}</button><GuideButton id={id} /><small>{tr('Tối đa {0} người', players)}</small></div>
      </div>
    </Sheet>
  )
}
/** Nút nạp tệp của người chơi thành một lựa chọn mới. */
function AddOwn({ add, done }: { add: NonNullable<GameOption['add']>; done(v: string): void }) {
  const f = useRef<HTMLInputElement>(null), [say, setSay] = useState(''), [busy, setBusy] = useState(false)
  return <div className="gs-add"><button disabled={busy} onClick={() => f.current?.click()}><b>+</b> {tr(add.label)}</button><p role="status">{say || tr(add.note)}</p>
    <input ref={f} type="file" accept={add.accept} hidden onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; setBusy(true); add.run(x, (t) => setSay(tr(t))).then(done, (er) => setSay(tr(er instanceof Error && er.message ? er.message : 'Có lỗi xảy ra.'))).finally(() => setBusy(false)) }} /></div>
}
/** Hướng dẫn đầy đủ: luật nhanh, từng phần của game và ý nghĩa mọi chế độ. */
export function GuideSheet({ id, close }: { id: string; close(): void }) {
  const g = gameById(id)!, h = helpOf(id), main = mainOf(g.options), modes = main?.choices.filter((c) => h.opts[main.id]?.[c.value]) ?? []
  return (
    <Sheet title={tr('Cách chơi {0}', tr(g.title))} close={close}>
      <div className="gs-guide">
        <Clip id={id} />
        {!h.guide.length && <section><ul className="howto">{g.howto.map((x) => <li key={x}>{tr(x)}</li>)}</ul></section>}
        {h.guide.map((s) => <section key={s.title}><h3>{tr(s.title)}</h3><ul>{s.lines.map((l) => <li key={l}>{tr(l)}</li>)}</ul></section>)}
        {modes.length > 1 && <section><h3>{tr(main.label)}</h3><dl>{modes.map((c) => <div key={c.value}><dt>{tr(c.label)}</dt><dd>{tr(h.opts[main.id][c.value])}</dd></div>)}</dl></section>}
      </div>
    </Sheet>
  )
}
export function GuideButton({ id }: { id: string }) {
  const [on, set] = useState(false)
  return <><button className="k-help" onClick={() => set(true)}><Ico n="help" />{tr('Cách chơi')}</button>{on && <GuideSheet id={id} close={() => set(false)} />}</>
}

/**
 * Thiết lập trận: chế độ là thẻ lớn có lời giải thích, mục còn lại là ô gọn, chạm vào mới mở bảng chọn.
 * Không có nav (người không phải trưởng phòng) thì chỉ xem.
 */
/** Thước đo: bộ thiết lập này nghiêng về phe nào, gồm những lá gì, nên sửa gì. */
const CheckCard = ({ c }: { c: SetCheck }) => <div className={'gs-check ' + c.tone} role="status">
  <p className="ck-t"><b>{tr(c.title)}</b><em>{tr(c.verdict)}</em></p>
  <div className="ck-bar" aria-hidden><span>{tr(c.left)}</span><i><u style={{ left: `${50 + c.lean * 48}%` }} /></i><span>{tr(c.right)}</span></div>
  {c.cards.length > 0 && <p className="ck-c">{c.cards.map((x) => <span key={x.name} style={{ background: x.hue }}>{tr(x.name)}{x.n > 1 && ` ×${x.n}`}</span>)}</p>}
  {c.notes.map((x, i) => <p key={i} className="ck-n">{tr(x)}</p>)}
</div>
export function OptionRows({ st, nav }: { st: RoomState; nav?: Nav }) {
  const g = gameById(st.game)!, h = helpOf(g.id), [open, setOpen] = useState(''), [, again] = useState(0), ok = known(g, st.options)
  useEffect(() => { if (!ok) void learn(g.id)?.then(() => again((n) => n + 1)) }, [ok, g.id, st.options])
  const [removing, setRemoving] = useState(false)
  useEffect(() => { if (st.catalog && g.boot) void learn(g.id)?.then(() => again(n => n + 1)) }, [st.catalog, g.id])
  const remove = async (o: GameOption, id: string, title: string) => {
    if (!nav || !o.add?.remove || removing || !confirm(tr('Xóa bài “{0}” khỏi máy chủ?', title))) return
    setRemoving(true)
    try {
      await o.add.remove(id)
      nav('refresh', o.id)
    } catch { alert(tr('Không xóa được bài nhạc.')) }
    finally { setRemoving(false) }
  }
  const shown = g.options.filter((o) => !o.when || o.when(st.options)), main = mainOf(shown), rest = shown.filter((o) => o !== main)
  const about = (o: GameOption, v?: string) => { const t = v === undefined ? o.desc ?? h.opts[o.id]?._ : o.choices.find((c) => c.value === v)?.desc ?? h.opts[o.id]?.[v]; return t ? tr(t) : '' }
  const groups = [...new Set(rest.map((o) => o.group).filter(Boolean))] as string[], cast = g.cast?.(st.options)
  const pick = (o: GameOption, value: string) => { setOpen(''); if (value !== st.options[o.id]) nav?.('option', { id: o.id, value }) }
  const tile = (o: GameOption) => {
    const c = now(st, o), pic = picOf(g.id, o.id, c.value)
    if (isSwitch(o)) return <button key={o.id} className="gs-tile gs-sw" disabled={!nav} aria-pressed={isOn(st, o)} title={about(o)} onClick={() => nav?.('option', flip(st, o))}><span>{tr(o.label)}</span><b>{tr(c.label)}</b><i /></button>
    return <button key={o.id} className={o.add ? 'gs-tile gs-pop song' : pic ? 'gs-tile gs-pop gs-haspic' : 'gs-tile gs-pop'} disabled={!nav} aria-haspopup="dialog" onClick={() => setOpen(o.id)}>{pic && <img src={pic} alt="" />}<span>{tr(o.label)}</span><b>{tr(c.label)}</b>{nav && <Caret />}</button>
  }
  const check = g.check?.(st.options, Math.max(1, Object.keys(st.looks).length) + st.bots)
  const seenGroup = new Set<string>()
  const chosen = shown.find((o) => o.id === open), group = open.startsWith('g:') ? rest.filter((o) => o.group === open.slice(2)) : []
  return (
    <div className="gs-opts">
      {main && <button className="gs-modecard" disabled={!nav} onClick={() => setOpen(main.id)}>
        {picOf(g.id, main.id, now(st, main).value) && <img src={picOf(g.id, main.id, now(st, main).value)} alt="" />}
        <span>{tr(main.label)}</span><b>{tr(now(st, main).label)}</b>{about(main, now(st, main).value) && <p>{about(main, now(st, main).value)}</p>}
        {nav && main.choices.length > 1 && <em>{tr('Đổi')}<Caret /></em>}
      </button>}
      {check && <CheckCard c={check} />}
      <div className="gs-tiles">
        {rest.map((o) => {
          if (!o.group) return tile(o)
          if (seenGroup.has(o.group)) return null
          seenGroup.add(o.group)
          const all = rest.filter((x) => x.group === o.group)
          return <button key={'g:' + o.group} className="gs-tile gs-pop" aria-haspopup="dialog" onClick={() => setOpen('g:' + o.group)}><span>{tr(o.group)}</span><b>{tr('Đang bật {0} trên {1}', all.filter((x) => isOn(st, x)).length, all.length)}</b><Caret /></button>
        })}
        {cast?.length === 0 ? null : cast ? <div className="gs-tile gs-flat"><span>{tr('Đối thủ')}</span><b>{cast.map((n) => tr(n)).join(', ')}</b></div> : <div className="gs-tile gs-flat gs-step"><span>{tr('Máy chơi cùng')}</span><b>{st.bots}</b>
          {nav && <><button aria-label={tr('Bớt máy')} disabled={st.bots < 1} onClick={() => nav('bots', st.bots - 1)}>−</button><button aria-label={tr('Thêm máy')} onClick={() => nav('bots', st.bots + 1)}>+</button></>}</div>}
      </div>
      {groups.length > 0 && group.length > 0 && <Sheet title={tr(open.slice(2))} close={() => setOpen('')}>
        {check && <CheckCard c={check} />}
        <div className="gs-picks">{group.map((o) => <button key={o.id} disabled={!nav} aria-pressed={isOn(st, o)} className="gs-pick gs-sw" onClick={() => nav?.('option', flip(st, o))}>{o.art && <span className="gs-art" dangerouslySetInnerHTML={{ __html: o.art }} />}<b>{tr(o.label)}</b><i />{about(o) && <p>{about(o)}</p>}</button>)}</div>
      </Sheet>}
      {chosen && <Sheet title={tr(chosen.label)} note={about(chosen)} close={() => setOpen('')}>
        {chosen.add && nav && <AddOwn add={chosen.add} done={(value) => { setOpen(''); nav('option', { id: chosen.id, value }) }} />}
        <div className={chosen.add ? 'gs-picks songs' : chosen.choices.some((c) => picOf(g.id, chosen.id, c.value)) ? 'gs-picks pics' : chosen.choices.length > 6 && !chosen.choices.some((c) => about(chosen, c.value)) ? 'gs-picks gs-tight' : 'gs-picks'}>
          {chosen.choices.map((c, i) => {
            const off = c.locked?.(st.save), pic = picOf(g.id, chosen.id, c.value), mark = c.mark?.(st.save), num = String(i + 1)
            const button = <button key={c.value} className={chosen.add ? 'gs-pick song' : 'gs-pick'} disabled={off} aria-pressed={st.options[chosen.id] === c.value} onClick={() => pick(chosen, c.value)}>
              {pic && <img src={pic} alt="" loading="lazy" />}
              <b>{chosen.choices.length > 9 && c.label !== num && <u>{num}</u>}{tr(c.label)}</b>{off ? <small>{tr('Chưa mở')}</small> : mark && <small>{mark}</small>}{about(chosen, c.value) && <p>{about(chosen, c.value)}</p>}
            </button>
            return nav && chosen.add?.remove && c.value.startsWith('u-') ? <div className="gs-own" key={c.value}>
              {button}<button disabled={removing} className="gs-remove" onClick={() => void remove(chosen, c.value, c.label)}>{tr('Xóa bài')}</button>
            </div> : button
          })}
        </div>
      </Sheet>}
    </div>
  )
}
