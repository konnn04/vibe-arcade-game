import { usePaperDetail } from './detail'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getLang, tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import { dropBook, keepBook, loadBooks, saveBook, type Book } from './album'
import './controller.css'
import { hashOps, paint, S, type Op } from './ink'
import { EMOJI, MAX_GUESS, MAX_TEXT, MAX_WORD, modeOf, type Kind, type ModeId } from './modes'
import { DrawPad } from './pad'

interface Task { k: string; kind: Kind; step: number; steps: number; done: boolean; blind: boolean; idea?: Text; text?: string; see?: string; base?: string; onion?: string; prompt?: Text; got?: [number, number]; roll?: boolean; peek?: number }
interface Hud {
  g: string; mode: ModeId; phase: string; lead: boolean; me: number; left: number; total: number; pics: Record<string, Op[]>; words?: string[]; team?: number
  task?: Task
  show?: { c: string; a: number; n: number; owner: number; by: number; canHeart: boolean; hearted: boolean; pic: boolean; auto: boolean; ready: boolean; last: boolean }
  vote?: { k: number; my: number; list: { id: number; text?: Text; mine: boolean }[] }
  turns?: { actor: number; theme: Text; k: string; next: number; base?: string; got?: [number, number] }
  guess?: { phase: 'pick' | 'draw' | 'reveal'; drawers: number[]; role: 'draw' | 'guess' | 'watch'; k: string; words?: { w: Text; level: number }[]; first?: boolean; word?: Text; got?: [number, number]; mask: [string, string] | null; cat: string; said: string; result: 'no' | 'near' | 'hit' | null; hit: boolean; reveal: Text | null; team: number }
  spy?: { phase: string; turn: number; lap: number; round: number; rounds: number; cat: string; fake: boolean; word: Text | null; k: string; spy: number; base?: string; got?: [number, number]; color?: string; vote?: { k: number; my: number }; choices?: Text[] }
  albums?: { owner: number }[]
  album?: { i: number; owner: number; mode: ModeId; g: string; items: { by: number; text?: Text; pic?: string }[] }
}
type Send = (d: object) => void
const say = (t: Text | null | undefined) => (t == null ? '' : typeof t === 'string' ? t : tr(t))
const store = (k: string, v?: unknown) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) ?? 'null'); localStorage.setItem(k, JSON.stringify(v)) } catch { /* ẩn danh hoặc đầy */ } return null }

/** Tranh host gửi xuống: nhớ lại, báo đã nhận, thiếu thì xin. */
function usePics(h: Hud | null, send: Send) {
  const cache = useRef(new Map<string, Op[]>()), asked = useRef(new Map<string, number>())
  for (const [k, v] of Object.entries(h?.pics ?? {})) if (!k.startsWith('mine:')) { const old = cache.current.get(k); if (!old || old.length !== v.length || hashOps(old) !== hashOps(v)) cache.current.set(k, v) }
  useEffect(() => { for (const k of Object.keys(h?.pics ?? {})) send({ a: 'have', p: k }) }, [h])
  return (k: string | undefined): Op[] | undefined => {
    if (!k) return undefined
    const v = cache.current.get(k)
    if (!v && !(h?.pics && k in h.pics) && Date.now() - (asked.current.get(k) ?? 0) > 1500) { asked.current.set(k, Date.now()); send({ a: 'need', p: k }) }
    return v
  }
}

/** Bức đang vẽ: tự lưu trong máy, gửi phần thay đổi sau mỗi nét, lệch thì gửi lại cả bức. */
function useDoc(k: string, got: [number, number] | undefined, send: Send, h: Hud) {
  const saved = () => { const d = store('draw-doc'); return d?.k === k && Array.isArray(d.ops) ? (d.ops as Op[]) : null }
  const [ops, setOps] = useState<Op[]>(() => saved() ?? [])
  const sent = useRef<Op[]>([]), now = useRef(ops), asked = useRef(false), off = useRef(0)
  now.current = ops
  const push = (next: Op[]) => {
    let p = 0
    while (p < next.length && p < sent.current.length && next[p] === sent.current[p]) p++
    if (p === next.length && p === sent.current.length) return
    send({ a: 'ink', k, from: p, ops: next.slice(p) }); sent.current = next; off.current = Date.now()
  }
  const change = (next: Op[]) => { setOps(next); store('draw-doc', { k, ops: next }); push(next) }
  // Máy mới hoặc mất bộ nhớ: lấy lại phần đã gửi lên màn hình chính
  const mine = h.pics?.['mine:' + k]
  useEffect(() => { if (mine && !now.current.length) { sent.current = mine; setOps(mine) } }, [mine])
  useEffect(() => {
    if (!got) return
    if (got[0] && !now.current.length && !saved() && !asked.current) { asked.current = true; send({ a: 'need', p: 'mine:' + k }); return }
    const same = got[0] === now.current.length && got[1] === hashOps(now.current)
    if (!same && (now.current.length || saved()) && Date.now() - off.current > 1200) { sent.current = []; send({ a: 'ink', k, from: 0, ops: now.current }); sent.current = now.current; off.current = Date.now() }
  }, [h])
  return [ops, change] as const
}

const Clock = ({ left }: { left: number }) => <b className={`dw-clock ${left <= 10 ? 'low' : ''}`}>{left}</b>
function Pic({ ops, className }: { ops?: Op[]; className?: string }) {
  return <canvas className={`dw-pic ${className ?? ''}`} width={S} height={S} ref={(c) => { if (c && ops) paint(c.getContext('2d', { willReadFrequently: true })!, ops) }} />
}
const Reacts = ({ send }: { send: Send }) => <div className="dw-reacts">{EMOJI.map((e, i) => <button key={e} aria-label={e} onClick={() => { buzz(12); send({ a: 'react', v: i }) }}>{e}</button>)}</div>
const Screen = ({ title, sub, children, foot }: { title: ReactNode; sub?: ReactNode; children?: ReactNode; foot?: ReactNode }) => <div data-detail={usePaperDetail() || undefined} className="dw dw-page"><header><h2>{title}</h2>{sub && <p>{sub}</p>}</header><div className="dw-body">{children}</div>{foot && <footer>{foot}</footer>}</div>

/** Ô gõ chữ không can thiệp vào giá trị khi đang gõ, để bộ gõ tiếng Việt không vỡ chữ. */
function TextBox({ first, max, onDraft, onEnter, disabled, placeholder, rows = 3 }: { first: string; max: number; onDraft(t: string): void; onEnter?(t: string): void; disabled?: boolean; placeholder: string; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null), [n, setN] = useState(first.length), timer = useRef(0)
  const value = () => ref.current?.value ?? ''
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <label className="dw-text">
      <textarea ref={ref} rows={rows} defaultValue={first} maxLength={max * 2} disabled={disabled} placeholder={placeholder} enterKeyHint="done" autoComplete="off"
        onInput={() => { setN([...value().normalize('NFC')].length); clearTimeout(timer.current); timer.current = window.setTimeout(() => onDraft(value()), 350) }}
        onBlur={() => onDraft(value())}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter?.(value()); e.currentTarget.blur() } }} />
      <small className={n > max ? 'over' : ''}>{n}/{max}</small>
    </label>
  )
}

const ASK: Record<Kind, string> = { write: 'Viết một câu thật lạ', draw: 'Vẽ câu này', describe: 'Trong tranh là cái gì?', redraw: 'Vẽ lại bức này', frame: 'Vẽ khung hình kế tiếp', add: 'Vẽ thêm cho kịch tính', patch: 'Vá lại mảng bị mất', title: 'Đặt tên cho bức này', panel: 'Viết tiếp chuyện rồi vẽ' }

/** Một chặng chuyền tay: viết, hoặc vẽ, hoặc cả hai. */
function Work({ h, send, pic }: { h: Hud; send: Send; pic(k?: string): Op[] | undefined }) {
  const t = h.task!, textual = t.kind === 'write' || t.kind === 'describe' || t.kind === 'title'
  const draft = useRef<string>((() => { const d = store('draw-text'); return d?.k === t.k ? d.t : t.text ?? '' })())
  const [, bump] = useState(0), [page, setPage] = useState<'text' | 'draw'>(t.kind === 'panel' ? 'text' : textual ? 'text' : 'draw'), [zoom, setZoom] = useState(false), [first, setFirst] = useState(draft.current), [seq, setSeq] = useState(0)
  const [ops, change] = useDoc(t.k, t.got, send, h)
  const text = (v: string, done?: boolean) => { draft.current = v; store('draw-text', { k: t.k, t: v }); send({ a: 'text', k: t.k, t: v, ...(done !== undefined && { done }) }); bump((x) => x + 1) }
  // Nối lại mạng giữa chừng thì gửi lại bản nháp
  useEffect(() => { if (draft.current && t.text !== undefined && !t.text && !t.done) send({ a: 'text', k: t.k, t: draft.current }) }, [t.text === ''])
  const done = (v: boolean) => { buzz(v ? [20, 30, 40] : 10); if (textual) text(draft.current, v); else { if (t.kind === 'panel') text(draft.current); send({ a: 'done', k: t.k, v }) } }
  const see = pic(t.see), base = pic(t.base), onion = pic(t.onion)
  const step = t.steps > 1 ? tr('Chặng {0}/{1}', t.step + 1, t.steps) : tr('Một bức duy nhất')
  const btn = t.done ? <button className="dw-go again" onClick={() => done(false)}>{tr('Sửa lại')}</button> : <button className="dw-go" disabled={textual && !draft.current.trim()} onClick={() => done(true)}>{tr('Xong')}</button>

  if (textual || page === 'text') return (
    <Screen title={<><Clock left={h.left} />{tr(ASK[t.kind])}</>} sub={step} foot={t.kind === 'panel' ? <button className="dw-go" disabled={!draft.current.trim()} onClick={() => { text(draft.current); setPage('draw') }}>{tr('Giờ thì vẽ minh hoạ')}</button> : t.done ? <><p className="dw-ok">{tr('Đã nộp. Chờ mọi người…')}</p>{btn}</> : btn}>
      {t.kind === 'panel' && <p className="dw-prompt">{say(t.prompt)}</p>}
      {t.see && <button className={`dw-see ${zoom ? 'big' : ''}`} aria-label={tr('Phóng to tranh')} onClick={() => setZoom(!zoom)}><Pic key={t.see} ops={see} /></button>}
      <TextBox key={t.k + seq} first={first} max={MAX_TEXT} disabled={t.done} placeholder={t.kind === 'write' ? tr('Ví dụ: Con mèo đòi tăng lương') : t.kind === 'panel' ? tr('Rồi chuyện gì xảy ra?') : tr('Gõ vào đây…')} onDraft={(v) => text(v)} onEnter={(v) => { if (t.kind !== 'panel' && v.trim()) { text(v, true); buzz(30) } }} />
      {!t.done && t.idea !== undefined && t.kind !== 'describe' && <div className="dw-idea"><span>{say(t.idea)}</span><button onClick={() => { const v = say(t.idea); setFirst(v); setSeq(seq + 1); text(v) }}>{tr('Dùng')}</button><button onClick={() => send({ a: 'idea', k: t.k })}>{tr('Câu khác')}</button></div>}
    </Screen>
  )

  // Chép trí nhớ: còn giờ ngó thì chỉ cho ngó
  if (t.peek) return <Screen title={<><Clock left={h.left} />{tr('Nhìn cho kỹ: {0} giây', t.peek)}</>} sub={tr('Tranh sẽ biến mất, rồi bạn vẽ lại')}><Pic key={t.see} ops={see} className="peek" /></Screen>

  const prompt = t.kind === 'panel' ? draft.current : say(t.prompt)
  const head = <>
    <Clock left={h.left} />
    {see && <button className="dw-thumb" aria-label={tr('Phóng to tranh')} onClick={() => setZoom(!zoom)}><Pic key={t.see} ops={see} /></button>}
    <span><small>{tr(ASK[t.kind])}</small><b>{prompt}</b></span>
    {t.roll && !t.done && <button onClick={() => send({ a: 'idea', k: t.k })}>{tr('Câu khác')}</button>}
    {t.kind === 'panel' && <button onClick={() => { setFirst(draft.current); setPage('text') }}>{tr('Sửa chữ')}</button>}
    {t.kind === 'frame' && onion && !ops.length && <button onClick={() => change([...onion.slice(-600)])}>{tr('Chép khung trước')}</button>}
  </>
  return (
    <>
      <DrawPad ops={ops} onChange={change} base={base} onion={onion} blind={t.blind} locked={t.done} head={head} done={btn} />
      {t.done && <p className="dw-toast">{tr('Đã nộp. Chờ mọi người…')}</p>}
      {zoom && see && <button className="dw-zoom" onClick={() => setZoom(false)}><Pic ops={see} /></button>}
    </>
  )
}

/** Vẽ trực tiếp lên TV: tường chung, đoán nhanh, hoạ sĩ giả. */
function Live({ h, send, k, got, base, one, head }: { h: Hud; send: Send; k: string; got?: [number, number]; base?: Op[]; one?: string; head: ReactNode }) {
  const [ops, change] = useDoc(k, got, send, h)
  return <DrawPad ops={ops} onChange={change} base={base} one={one} head={head} live={(op) => send({ a: 'live', k, op })}
    done={<button className="dw-go" disabled={!!one && !ops.length} onClick={() => { buzz(20); send({ a: 'done', k, v: true }) }}>{tr('Xong')}</button>} />
}

function Words({ words, send }: { words: string[]; send: Send }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLInputElement>(null)
  const add = () => { const v = ref.current?.value.trim(); if (v) { send({ a: 'word', add: v }); ref.current!.value = '' } }
  if (!open) return <button className="dw-soft" onClick={() => { setOpen(true); send({ a: 'hold' }) }}>{tr('Từ của nhóm ({0})', words.length)}</button>
  return (
    <div className="dw-words">
      <p>{tr('Tên bạn bè, chuyện nội bộ… sẽ lẫn vào đề và từ đoán')}</p>
      <form onSubmit={(e) => { e.preventDefault(); add() }}><input ref={ref} maxLength={MAX_WORD} autoComplete="off" placeholder={tr('Ví dụ: Dép của Tí')} /><button>{tr('Thêm')}</button></form>
      <ul>{words.map((w) => <li key={w}>{w}<button aria-label={tr('Bỏ {0}', w)} onClick={() => send({ a: 'word', del: w })}>×</button></li>)}</ul>
      <button className="dw-soft" onClick={() => setOpen(false)}>{tr('Đóng')}</button>
    </div>
  )
}

/** Cuối buổi: lưu cuốn sổ thành ảnh, xem kho tranh đã giữ trong máy. */
function Keep({ h, send, name }: { h: Hud; send: Send; name(i: number): string }) {
  const pics = usePics(h, send)
  const [shelf, setShelf] = useState(false), [wait, setWait] = useState(-1), [, bump] = useState(0), pending = useRef<Book | null>(null)
  const a = h.album
  useEffect(() => {
    if (!a || a.i !== wait) return
    const pages = a.items.map((it) => ({ by: name(it.by), ...(it.text !== undefined && { text: say(it.text) }), ...(it.pic && { ops: pics(it.pic) }) }))
    if (a.items.some((it, k) => it.pic && !pages[k].ops)) return
    const b: Book = { id: a.g + '-' + a.i, at: Date.now(), title: a.owner >= 0 ? tr('Cuốn của {0}', name(a.owner)) : tr(modeOf(a.mode).name), film: a.mode === 'phim', pages }
    pending.current = b; keepBook(b); saveBook(b); setWait(-1)
  }, [h, wait])
  return (
    <>
      <div className="dw-albums">{h.albums?.map((x, i) => <button key={i} disabled={wait === i} onClick={() => { setWait(i); send({ a: 'want', v: i }) }}>{x.owner >= 0 ? tr('Lưu cuốn của {0}', name(x.owner)) : tr('Lưu bức tường')}</button>)}</div>
      <button className="dw-soft" onClick={() => setShelf(!shelf)}>{tr('Kho tranh của bạn')}</button>
      {shelf && <ul className="dw-shelf">{loadBooks().map((b) => <li key={b.id}><span>{b.title}<small>{new Date(b.at).toLocaleDateString(getLang() === 'en' ? 'en' : 'vi')}</small></span><button onClick={() => saveBook(b)}>{tr('Tải')}</button><button aria-label={tr('Bỏ {0}', b.title)} onClick={() => { dropBook(b.id); bump((v) => v + 1) }}>×</button></li>)}</ul>}
    </>
  )
}

export default function DrawController({ send, hud: h, players }: ControllerProps<Hud>) {
  const pics = usePics(h, send)
  // Game này dựng dọc hay ngang đều vẽ được
  useEffect(() => { try { (screen.orientation as any)?.unlock?.() } catch { /* máy không khoá */ } }, [h?.phase])
  if (!h) return <Screen title={tr('Đang mở vở…')} />
  const name = (i: number) => (i < 0 ? tr('Cả nhà') : players[i]?.name ?? ['Robo', 'Chip', 'Pixel'][i - players.length] ?? '')
  const m = modeOf(h.mode), left = <Clock left={h.left} />
  if (h.phase === 'intro') return (
    <Screen title={tr(m.name)} sub={tr(m.desc)} foot={h.lead ? <button className="dw-go" onClick={() => send({ a: 'go' })}>{tr('Vào việc!')}</button> : <p className="dw-ok">{tr('Đợi trưởng phòng bấm vào việc')}</p>}>
      <ol className="dw-rules">{m.rules.map((r) => <li key={r}>{tr(r)}</li>)}</ol>
      {(h.team ?? -1) >= 0 && <p className="dw-prompt">{tr('Bạn ở đội {0}', h.team ? 'B' : 'A')}</p>}
      {h.lead && h.words && <Words words={h.words} send={send} />}
    </Screen>
  )
  if (h.phase === 'work' && h.task) return <Work key={h.task.k} h={h} send={send} pic={pics} />
  if (h.phase === 'show' && h.show) {
    const s = h.show, go = (a: string) => send({ a, c: s.c })
    return (
      <Screen title={tr('Nhìn lên TV!')} sub={tr('Cuốn của {0} · {1}/{2}', name(s.owner), s.a + 1, s.n)} foot={h.lead && <div className="dw-lead">
        <button className="dw-go" onClick={() => go('next')}>{s.last ? tr('Sang bảng vàng') : tr('Tiếp ▶')}</button>
        <div><button onClick={() => go('replay')}>{tr('Diễn lại')}</button><button onClick={() => go('skip')}>{tr('Bỏ qua cuốn')}</button><button aria-pressed={s.auto} onClick={() => go('auto')}>{tr('Tự chạy')}</button></div></div>}>
        {s.pic && <button className={`dw-heart ${s.hearted ? 'on' : ''}`} disabled={!s.canHeart} onClick={() => { buzz(25); send({ a: 'heart', c: s.c }) }}>{s.canHeart ? (s.hearted ? tr('♥ Đã thả tim') : tr('♡ Thả tim bức này')) : tr('Tranh của bạn đấy')}</button>}
        <Reacts send={send} />
      </Screen>
    )
  }
  if (h.phase === 'vote' && h.vote) {
    const v = h.vote
    return (
      <Screen title={<>{left}{v.list[0]?.text !== undefined ? tr('Bầu cái tên hay nhất') : tr('Bầu bức ưng nhất')}</>} sub={tr('Xem số trên TV. Không được bầu cho mình')}>
        <div className={`dw-votes ${v.list[0]?.text !== undefined ? 'long' : ''}`}>{v.list.map((e) => <button key={e.id} disabled={e.mine} aria-pressed={v.my === e.id} onClick={() => { buzz(20); send({ a: 'vote', k: v.k, v: e.id }) }}><b>{e.id + 1}</b>{e.text !== undefined && <span>{say(e.text)}</span>}{e.mine && <small>{tr('của bạn')}</small>}</button>)}</div>
      </Screen>
    )
  }
  if (h.phase === 'turns' && h.turns) {
    const t = h.turns
    if (t.actor === h.me) { const base = pics(t.base); return base ? <Live key={t.k} h={h} send={send} k={t.k} got={t.got} base={base} head={<>{left}<span><small>{tr('Tới lượt bạn, vẽ tiếp đi')}</small><b>{say(t.theme)}</b></span></>} /> : <Screen title={tr('Đang lấy giấy…')} /> }
    return <Screen title={<>{left}{tr('{0} đang vẽ', name(t.actor))}</>} sub={t.next > 0 ? tr('Còn {0} lượt nữa tới bạn', t.next) : tr('Xem TV và cổ vũ')}><p className="dw-prompt">{say(t.theme)}</p><Reacts send={send} /></Screen>
  }
  if (h.phase === 'guess' && h.guess) {
    const g = h.guess, who = g.drawers.map(name).join(' + ')
    if (g.phase === 'reveal') return <Screen title={tr('Đáp án')} sub={g.hit ? tr('Bạn đoán trúng!') : ''}><p className="dw-word">{say(g.reveal)}</p><Reacts send={send} /></Screen>
    if (g.role === 'draw') {
      if (g.phase === 'pick') return <Screen title={<>{left}{tr('Bạn vẽ! Chọn một từ')}</>} sub={g.first ? tr('Chỉ được vẽ, không viết chữ') : tr('Bạn cùng vẽ đang chọn')}><div className="dw-picks">{g.words?.map((w, i) => <button key={i} disabled={!g.first} onClick={() => send({ a: 'pick', k: g.k, v: i })}><b>{say(w.w)}</b><small>{tr(['Dễ', 'Vừa', 'Khó'][w.level - 1])}</small></button>)}</div></Screen>
      return <Live key={g.k} h={h} send={send} k={g.k} got={g.got} head={<>{left}<span><small>{tr('Vẽ từ này, TV đang chiếu')}</small><b>{say(g.word)}</b></span></>} />
    }
    const mask = g.mask?.[getLang() === 'en' ? 1 : 0] ?? ''
    if (g.phase === 'pick') return <Screen title={tr('{0} đang chọn từ…', who)} sub={tr('Chuẩn bị đoán')}><Reacts send={send} /></Screen>
    if (g.role === 'watch') return <Screen title={<>{left}{tr('Đội kia đang đoán')}</>} sub={tr('Ngồi im, đừng nhắc')}><Reacts send={send} /></Screen>
    return (
      <Screen title={<>{left}{tr('{0} đang vẽ', who)}</>} sub={tr('Chủ đề: {0}', tr(g.cat))}>
        <p className="dw-mask">{mask.split(' ').map((w, i) => <span key={i}>{w}</span>)}</p>
        {g.hit ? <p className="dw-word ok">{tr('Trúng rồi!')}</p> : <Guess key={g.k} send={send} />}
        {!g.hit && g.said && <p className={`dw-said ${g.result ?? ''}`}>{g.said}{g.result === 'near' ? ' · ' + tr('gần đúng rồi!') : g.result === 'no' ? ' · ' + tr('chưa phải') : ''}</p>}
        <Reacts send={send} />
      </Screen>
    )
  }
  if (h.phase === 'spy' && h.spy) {
    const s = h.spy, card = <div className={`dw-role ${s.fake ? 'fake' : ''}`}><small>{tr('Chủ đề: {0}', tr(s.cat))}</small><b>{s.fake ? (s.phase === 'reveal' ? say(s.word) : tr('Bạn là hoạ sĩ GIẢ')) : say(s.word)}</b><span>{s.fake ? tr('Vẽ như thể bạn biết, đừng để bị lộ') : tr('Vẽ đủ để đồng bọn tin, đừng lộ quá cho kẻ giả')}</span></div>
    if (s.phase === 'turns' && s.turn === h.me) { const base = pics(s.base); return base ? <Live key={s.k} h={h} send={send} k={s.k} got={s.got} base={base} one={s.color} head={<>{left}<span><small>{tr('Một nét duy nhất')}</small><b>{s.fake ? tr('Bạn là hoạ sĩ GIẢ') : say(s.word)}</b></span></>} /> : <Screen title={tr('Đang lấy giấy…')} /> }
    if (s.phase === 'vote') return <Screen title={<>{left}{tr('Ai là hoạ sĩ giả?')}</>} sub={s.fake ? tr('Bạn cũng bầu, đổ cho ai đó đi') : tr('Chọn kẻ khả nghi nhất')}><div className="dw-votes long">{Array.from({ length: Math.max(players.length, (s.vote?.my ?? 0) + 1) }, (_, i) => i).map((i) => <button key={i} disabled={i === h.me} aria-pressed={s.vote!.my === i} onClick={() => { buzz(20); send({ a: 'vote', k: s.vote!.k, v: i }) }}><span>{name(i)}</span></button>)}</div></Screen>
    if (s.phase === 'last' && s.fake) return <Screen title={<>{left}{tr('Bị lộ rồi! Từ đó là gì?')}</>} sub={tr('Đoán đúng là gỡ điểm')}><div className="dw-picks">{s.choices?.map((c, i) => <button key={i} onClick={() => send({ a: 'pick', v: i })}><b>{say(c)}</b></button>)}</div></Screen>
    return (
      <Screen title={s.phase === 'look' ? tr('Vai của bạn') : s.phase === 'turns' ? tr('{0} đang vẽ', name(s.turn)) : tr('Hoạ sĩ giả là {0}!', name(s.spy))} sub={tr('Ván {0}/{1}', s.round, s.rounds)}>
        {card}<Reacts send={send} />
      </Screen>
    )
  }
  if (h.phase === 'awards' || h.phase === 'over') return (
    <Screen title={tr('Bảng vàng')} sub={tr('Lưu lại kẻo mai quên')} foot={h.lead && <button className="dw-go" onClick={() => send({ a: 'finish' })}>{tr('Kết thúc')}</button>}>
      <Keep h={h} send={send} name={name} />
      <Reacts send={send} />
      {h.lead && h.words && <Words words={h.words} send={send} />}
    </Screen>
  )
  return <Screen title={tr('Nhìn lên TV!')} />
}

function Guess({ send }: { send: Send }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <form className="dw-guess" onSubmit={(e) => { e.preventDefault(); const v = ref.current!.value.trim(); if (v) { send({ a: 'guess', t: v }); ref.current!.value = ''; buzz(10) } }}>
      <input ref={ref} maxLength={MAX_GUESS * 2} autoComplete="off" enterKeyHint="send" placeholder={tr('Gõ đoán, không dấu cũng được')} />
      <button onPointerDown={(e) => e.preventDefault()}>{tr('Đoán')}</button>
    </form>
  )
}
