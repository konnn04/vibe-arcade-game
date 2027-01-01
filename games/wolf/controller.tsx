import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { buzz } from '@arcade/sdk/controls'
import { Notice } from '@arcade/sdk/notice'
import './controller.css'
import { backArt, graveArt, roleArt, teamArt } from './art'
import { ICONS, type Ic } from './icons'
import { petBg } from './pet'
import { ACH, CHATS, ROLES, SAYS, type Camp, type Role, type Say } from './rules'
import type { Letter, Phase, Rec, Task } from './sim'

interface S { n: string; npc: boolean; c: string; p: number; a: boolean; r: Role | null; mayor: boolean }
interface Hud {
  ph: Phase; k: number; time: number; dur: number; day: number; me: number; alive: boolean; role: Role; first?: Role; seats: S[]; deck: Role[]; mates: number[]; lover: number
  letters: Letter[]; notes: number[]; line: Text; sub: Text; charmed: number[]; seen: [number, boolean][]
  night?: { step: 1 | 2; p: number[]; m: number; ok: boolean; task: Task; pals?: { by: number; t: number; ok: boolean }[] }
  chat?: { by: number; k: number; t: number }[]; done: boolean; ready: number; total: number; tally: [number, number]; spared: boolean; asked: boolean; fallen: number[]; accused: number; open: boolean; picked: number; picks?: number[]; said: (Role | null)[]
  canMayor: boolean; shoot?: number; dying: boolean; more: number; skip: number; need: number; extra: boolean
  death?: { d: number; night: boolean; why: Text } | null; bet?: { t: number; on: 'night' | 'day' | null; won: boolean | null; hits: number }; win?: { team: Camp | 'yeu' | 'hoa'; who: number[] }
  all?: Role[]; secret?: Rec[]; feats?: string[]
}
type Def = { text: string; t?: boolean; r?: boolean }
type Open = null | 'say' | 'book' | 'roles' | 'me' | { who: number }
/** Nút chính ở đáy màn hình: lúc nào cũng một chỗ, chữ nói rõ bấm thì chuyện gì xảy ra. */
interface Main { text: string; go?: () => void; done?: boolean; icon?: Ic }

const NOTES = ['Chưa ghi', 'Nghi sói', 'Tin được', 'Có phép'], SIDE = { lang: 'Phe dân làng', soi: 'Phe sói', rieng: 'Đánh một mình' }
const PHASE: Record<Phase, string> = { guide: 'Hướng dẫn', intro: 'Nhận vai', dusk: 'Trời tối', n1: 'Chọn người', n2: 'Chọn lần hai', dawn: 'Trời sáng', words: 'Lời cuối', talk: 'Bàn cãi', name: 'Đề cử', defend: 'Biện hộ', verdict: 'Bỏ phiếu', sentence: 'Kết quả', recap: 'Hết ván', over: 'Hết ván' }
const saved = (): string[] => { try { const v = JSON.parse(localStorage.getItem('wolf-ach') ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }

const Ico = ({ k }: { k: Ic }) => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[k]} /></svg>
const Art = ({ html }: { html: string }) => <span className="pic" dangerouslySetInnerHTML={{ __html: html }} />
const Pet = ({ s }: { s: S }) => <span className={`pt ${s.a ? '' : 'rip'}`} style={{ ['--c' as any]: s.c }}><i style={petBg(s.p, s.c)} /></span>
/** Chữ viết hoa trong câu dặn được tô nổi. */
const Ask = ({ children }: { children: string }) => <h2 className="ask">{children.split(/(\p{Lu}{2,}(?:[ ]\p{Lu}+(?!\p{Ll}))*)/u).map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x))}</h2>

function Sheet({ title, close, children }: { title: string; close(): void; children: ReactNode }) {
  return <div className="sh" role="dialog" aria-label={title}><header><h2>{title}</h2><button onClick={close}>{tr('Đóng')}</button></header><div className="sh-in">{children}</div></div>
}
/** Lá bài úp, chạm để lật. */
function Flip({ up, turn, hint, children }: { up: boolean; turn(): void; hint: string; children: ReactNode }) {
  return <div className={`flip ${up ? 'up' : ''}`}><div className="flip-in"><button className="flip-back" disabled={up} onClick={() => { sfx('card'); buzz(20); turn() }}><Art html={backArt()} /><b>{hint}</b></button><div className="flip-front" aria-hidden={!up}>{up && children}</div></div></div>
}

export default function WolfPad({ send, hud: h }: ControllerProps<Hud>) {
  const [p, setP] = useState<number[]>([]), [m, setM] = useState(0), [ok, setOk] = useState(false)
  const [open, setOpen] = useState<Open>(null), [turned, setTurned] = useState(false), [veil, setVeil] = useState(false)
  const [seen, setSeen] = useState<Set<number> | null>(null), [read, setRead] = useState(0), [ach, setAch] = useState(saved), [saying, setSaying] = useState<Say | null>(null)
  const box = useRef<HTMLDivElement>(null), note = useRef<Notice | null>(null), was = useRef<Hud | null>(null), told = useRef(0)
  const nightly = !!h && ['dusk', 'n1', 'n2', 'intro', 'guide'].includes(h.ph)
  // Lượt mới thì chọn lại từ đầu; vào lại giữa chừng thì lấy đúng lựa chọn đã gửi
  useEffect(() => {
    if (!h) return
    setP(h.night ? h.night.p : h.ph === 'name' && h.picked >= 0 ? [h.picked] : h.shoot !== undefined && h.shoot >= 0 ? [h.shoot] : [])
    setM(h.night?.m ?? (h.ph === 'verdict' ? (h.picked < 0 ? -1 : 1 - h.picked) : 0)); setOk(h.night?.ok ?? h.done); setOpen(null); setSaying(null)
    // Đêm thì mở ra để chơi, ngày thì úp phần bí mật lại vì điện thoại hay để trên bàn
    if (h.alive) setVeil(!nightly)
    if (h.ph === 'n1' || h.ph === 'dusk') setTurned(true)
  }, [h?.k, h?.shoot === undefined, !h])
  useEffect(() => { if (h && !h.alive) setVeil(true) }, [h?.alive])
  // Chọn xong ban đêm thì tự che màn hình
  useEffect(() => { if (!h || !ok || !h.alive || !nightly) return; const t = setTimeout(() => setVeil(true), h.ph === 'intro' ? 2500 : 5000); return () => clearTimeout(t) }, [ok, h?.k])
  // Vào lại giữa ban ngày thì không bật lại tin cũ
  useEffect(() => { if (h && !seen) setSeen(new Set(h.ph === 'n2' ? h.letters.filter((l) => l.d < h.day).map((l) => l.i) : h.letters.map((l) => l.i))) }, [!h])
  useEffect(() => { if (box.current) { const x = new Notice(box.current, true); note.current = x; return () => { note.current = null; x.dispose() } } }, [])
  const won = !!h?.win?.who.includes(h.me)
  useEffect(() => {
    if (!h) return
    if (h.ph === 'recap') { sfx(won ? 'win' : 'lose'); if (h.feats?.length) { const all = [...new Set([...saved(), ...h.feats])]; try { localStorage.setItem('wolf-ach', JSON.stringify(all)) } catch { /* chế độ ẩn danh */ } setAch(all) } }
  }, [h?.ph])
  useEffect(() => { if (h && !h.alive && h.ph === 'words') sfx('down') }, [h?.alive])
  // Tin nhỏ: bầy sói đổi ý, có người đề cử mình
  useEffect(() => {
    const o = was.current, nt = note.current; was.current = h
    if (!h || !o || !nt || o.k !== h.k) return
    if (h.chat && o.chat && h.chat.length && JSON.stringify(h.chat) !== JSON.stringify(o.chat)) { const c = h.chat.at(-1)!; if (c.by !== h.me) nt.toast(`${nm(c.by)}: ${tr(CHATS[c.k], c.t >= 0 ? nm(c.t) : '')}`, { icon: ICONS.talk }) }
    if (h.picks) h.picks.forEach((t, i) => { if (t === h.me && o.picks?.[i] !== t && Date.now() - told.current > 1500) { told.current = Date.now(); nt.toast(tr('{0} vừa đề cử bạn!', nm(i)), { icon: ICONS.point, tone: 'bad' }); buzz(60) } })
    if (h.bet && o.bet && h.bet.hits > o.bet.hits) nt.toast(tr('Đoán trúng, thêm 1 điểm!'), { icon: ICONS.star, tone: 'gold' })
  }, [h])
  const nm = (i: number) => { const s = h?.seats[i]; return s ? (s.npc ? tr(s.n) : s.n) : '?' }
  const shell = (body: ReactNode, cls = '') => <div className={`wp ${cls}`}>{body}<div className="wp-nt" ref={box} /></div>
  if (!h) return shell(<div className="mid"><p>{tr('Đang vào làng…')}</p></div>)

  const night = h.ph === 'n1' || h.ph === 'n2', me = h.seats[h.me], role = ROLES[h.role], ended = h.ph === 'recap' || h.ph === 'over', ghost = !!h.bet, secret = !veil || ended
  const cmd = (o: object) => { buzz(8); send({ ...o, k: h.k }) }
  const list = (a: number[]) => a.map(nm).join(', ')
  const wait = Math.max(0, h.total - h.ready)

  /* ---------- Thẻ người ---------- */
  /** Những điều biết về một người: việc công khai luôn hiện, bí mật của mình chỉ hiện khi đang mở. */
  const tags = (i: number): [string, string][] => {
    const s = h.seats[i], o: [string, string][] = []
    if (ghost && secret && h.all) return [[tr(ROLES[h.all[i]].name), ROLES[h.all[i]].camp]]
    if (secret) {
      const k = h.seen.find((x) => x[0] === i)
      if (h.mates.includes(i)) o.push([tr('Cùng bầy'), 'soi']); else if (k) o.push([tr(k[1] ? 'Là sói' : 'Không sói'), k[1] ? 'soi' : 'lang'])
      if (h.lover === i) o.push([tr('Người yêu'), 'love'])
      if (h.charmed.includes(i)) o.push([tr('Đã mê'), 'rieng'])
      if (h.notes[i] && o.length < 2) o.push([tr(NOTES[h.notes[i]]), 'n' + h.notes[i]])
    }
    if (s.r) o.unshift([tr(ROLES[s.r].name), ROLES[s.r].camp]); else if (h.said[i] && !night) o.push([tr('Khai {0}', tr(ROLES[h.said[i]!].name)), 'said'])
    return o.slice(0, 2)
  }
  const card = (i: number, on: ((i: number) => void) | null, o: { sel?: number; ban?: Text; many?: boolean; mark?: ReactNode } = {}) => {
    const s = h.seats[i], off = o.ban ? tr(o.ban) : '', t = tags(i)
    return <button key={i} className={`pc ${o.sel ? 'on' : ''} ${off ? 'off' : ''} ${s.a ? '' : 'gone'}`} style={{ ['--c' as any]: s.c }} disabled={!on || !!off} aria-pressed={on ? !!o.sel : undefined} onClick={() => on?.(i)}>
      <Pet s={s} />{o.sel ? <u>{o.many ? o.sel : <Ico k="check" />}</u> : null}{o.mark}
      <b>{i === h.me ? tr('{0} (bạn)', nm(i)) : nm(i)}</b>{off ? <small>{off}</small> : t.map(([x, c]) => <small key={x} className={c}>{x}</small>)}
    </button>
  }
  const grid = (on: ((i: number) => void) | null, o: { ban?: Text[]; sel?: number[]; many?: boolean; mark?: (i: number) => ReactNode; only?: (i: number) => boolean } = {}) =>
    <div className={`grid ${h.seats.length > 9 ? 'many' : ''}`}>{h.seats.map((_, i) => (o.only && !o.only(i) ? null : card(i, on, { ban: o.ban?.[i], sel: (o.sel?.indexOf(i) ?? -1) + 1, many: o.many, mark: o.mark?.(i) })))}</div>
  const hero = (a: number[], extra?: ReactNode) => <div className="hero">{a.map((i) => <div key={i} style={{ ['--c' as any]: h.seats[i].c }}><Pet s={h.seats[i]} /><b>{nm(i)}</b>{tags(i).map(([x, c]) => <small key={x} className={c}>{x}</small>)}</div>)}{extra}</div>
  /** Hai hay ba cách làm: hình, tên, còn mấy lần, chọn rồi thì hậu quả. */
  const choices = (l: { label: string; note: string; icon: Ic; left?: number; off?: string; tone?: string }[], on: (i: number) => void) => <div className={`wmodes n${l.length}`}>{l.map((x, i) => <button key={i} className={x.tone} disabled={!!x.off} aria-pressed={m === i} onClick={() => on(i)}><Ico k={x.icon} /><b>{x.label}</b><small>{x.off || x.note}</small>{x.left !== undefined && !x.off && <i>{tr('Còn {0}', x.left)}</i>}</button>)}</div>

  /* ---------- Lời nói ---------- */
  const canSay = (h.alive && ['dawn', 'talk', 'defend', 'name', 'verdict'].includes(h.ph)) || (h.ph === 'words' && h.dying)
  const lines = (f: (d: Def) => boolean) => (Object.keys(SAYS) as Say[]).filter((k) => f(SAYS[k] as Def))
  const say = (o: object) => { cmd({ a: 'say', ...o }); setOpen(null); setSaying(null); note.current?.toast(tr('Đã nói. Câu này hiện trên màn hình.'), { icon: ICONS.talk, tone: 'good', ms: 1800 }) }
  const general = () => saying === 'role'
    ? <><p className="why">{tr('Bạn muốn nói mình là ai? Nói thật hay nói dối đều được.')}</p><div className="roles">{[...new Set(h.deck)].map((r) => <button key={r} onClick={() => say({ s: 'role', r })}><Art html={roleArt(r)} /><b>{tr(ROLES[r].name)}</b></button>)}</div></>
    : <div className="says"><button className="claim" onClick={() => setSaying('role')}>{tr('Tôi là {0}', '…')}</button>{lines((d) => !d.t && !d.r).map((k) => <button key={k} onClick={() => say({ s: k })}>{tr(SAYS[k].text)}</button>)}</div>
  const about = (i: number) => <div className="says">{lines((d) => !!d.t).map((k) => <button key={k} className={k === 'soi' ? 'cry' : k === 'sach' ? 'claim' : ''} onClick={() => say({ s: k, t: i })}>{tr(SAYS[k].text, nm(i))}</button>)}</div>

  /* ---------- Từng pha ---------- */
  let ask = '', why = '', body: ReactNode = null, main: Main | null = null, side: { text: string; go(): void; off?: boolean; icon: Ic }[] = [], status = ''
  const tv = (t: string, w: string, icon: Ic) => { ask = t; why = w; body = <div className="lookup"><Ico k={icon} /></div> }
  const skipText = (t: string) => `${t}${h.skip > 0 ? ` (${h.skip}/${h.need})` : ''}`
  const roleCard = (r: Role, more = true) => <div className={`rolecard ${ROLES[r].camp}`}><Art html={roleArt(r)} /><div><h3>{tr(ROLES[r].name)}</h3><span className="camp">{tr(SIDE[ROLES[r].camp])}</span></div>
    <p><b>{tr('Cách thắng')}</b>{tr(ROLES[r].goal)}</p><p><b>{tr('Phép của bạn')}</b>{tr(ROLES[r].desc)}</p>
    {more && h.mates.length > 0 && <p><b>{tr('Bầy của bạn')}</b><span className="crew">{h.mates.map((i) => <span key={i}><Pet s={h.seats[i]} />{nm(i)}</span>)}</span></p>}
    {more && h.lover >= 0 && <p><b>{tr('Người yêu của bạn')}</b><span className="crew"><span><Pet s={h.seats[h.lover]} />{nm(h.lover)}</span></span></p>}</div>

  if (h.ph === 'guide') {
    ask = tr('Xem hướng dẫn trên MÀN HÌNH.'); why = tr('Khoảng nửa phút. Ai cũng biết chơi rồi thì bấm bỏ qua.')
    body = <ol className="steps">{([['cards', 'Bạn nhận một vai bí mật.'], ['moon', 'Đêm: chọn một người theo lời dặn.'], ['talk', 'Ngày: bàn xem ai là sói.'], ['gavel', 'Bỏ phiếu treo người đáng ngờ.']] as [Ic, string][]).map(([k, t]) => <li key={k}><Ico k={k} />{tr(t)}</li>)}</ol>
    main = h.asked ? { text: skipText(tr('Chờ người khác')), done: true } : { text: skipText(tr('Bỏ qua hướng dẫn')), icon: 'skip', go: () => cmd({ a: 'skip' }) }
  } else if (h.ph === 'intro') {
    ask = tr(turned ? 'Đây là VAI CỦA BẠN. Nhớ kỹ nhé!' : 'Chạm lá bài để xem VAI CỦA BẠN.'); why = tr('Lấy tay che lại. Đừng cho ai thấy.')
    body = <Flip up={turned} turn={() => setTurned(true)} hint={tr('Chạm để lật')}>{roleCard(h.role)}</Flip>
    main = h.done || ok ? { text: tr('Sẵn sàng. Còn chờ {0} người', wait), done: true } : turned ? { text: tr('Tôi hiểu vai rồi'), icon: 'check', go: () => { setOk(true); cmd({ a: 'ready' }) } } : { text: tr('Lật bài trước đã') }
  } else if (h.ph === 'dusk') {
    ask = tr('Đêm xuống. CHE ĐIỆN THOẠI lại.'); why = tr('Tới lượt bạn thì điện thoại rung ba nhịp.'); body = h.alive ? roleCard(h.role) : null
  } else if (night && h.night?.task.k === 'sleep') {
    ask = tr(h.night.task.ask); why = tr(h.night.task.why); body = <><div className="zz" aria-hidden><Ico k="moon" /><i>z</i><i>z</i><i>z</i></div>{h.night.task.victim >= 0 && hero([h.night.task.victim])}</>
  } else if (night && h.night) {
    const { task: t, pals } = h.night, md = t.modes[m] ?? t.modes[0], sel = p.slice(0, md.need), full = sel.length >= md.need
    const push = (np: number[], nm: number, done: boolean) => { setP(np); setM(nm); setOk(done); cmd({ a: 'night', p: np, m: nm, ok: done }) }
    const go = tr(md.go, ...sel.map(nm), ...['…', '…']).replace('{0}', sel.length ? nm(sel[0]) : '…')
    ask = tr(t.ask); why = tr(t.why)
    body = <>
      {t.modes.length > 1 && choices(t.modes.map((x) => ({ label: tr(x.label), note: tr(x.note), icon: x.icon, left: x.left, off: x.off && tr(x.off) })), (i) => push(p.slice(0, t.modes[i].need), i, false))}
      {pals && pals.length > 0 && <div className="pals">{pals.map((x) => <span key={x.by}><Pet s={h.seats[x.by]} />{x.t >= 0 ? tr(x.ok ? '{0} đã chốt {1}' : '{0} đang chọn {1}', nm(x.by), nm(x.t)) : tr('{0} chưa chọn', nm(x.by))}</span>)}</div>}
      {md.need > 0 && grid((i) => push(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i].slice(-md.need), m, false), { ban: t.ban, sel, many: md.need > 1, mark: (i) => <>{i === t.victim && <mark>{tr('Bị cắn')}</mark>}{pals?.some((x) => x.t === i) && <span className="by">{pals.filter((x) => x.t === i).map((x) => <Pet key={x.by} s={h.seats[x.by]} />)}</span>}</> })}
      {md.need === 0 && t.victim >= 0 && hero([t.victim])}
    </>
    main = ok ? { text: tr('Đã nhận: {0}', go), done: true } : full ? { text: go, icon: md.icon, go: () => push(sel, m, true) } : { text: tr(md.need === 2 ? (sel.length ? 'Chọn thêm một người nữa' : 'Chọn hai người trước') : 'Chọn một người trước') }
    status = ok ? tr('Muốn đổi thì chọn lại.') : tr('Hết giờ thì lấy người đang chọn.')
  } else if (h.ph === 'dawn') tv(tr('Trời sáng. NHÌN LÊN MÀN HÌNH!'), tr('Xem đêm qua có ai gặp nạn không.'), 'sun')
  else if (h.ph === 'words' && h.dying) {
    if (h.shoot !== undefined) {
      const sel = p.slice(0, 1); ask = tr('Bạn đã chết! Chọn một người để BẮN THEO.'); why = tr('Bạn là Thợ Săn. Người bị bắn sẽ chết ngay. Hãy nhắm người bạn nghi là sói.')
      body = grid((i) => { setP([i]); setOk(false); cmd({ a: 'shoot', v: i, ok: false }) }, { ban: h.seats.map((s) => (s.a ? '' : 'Đã chết')), sel })
      main = ok ? { text: tr('Đã nhắm {0}', nm(sel[0])), done: true } : sel.length ? { text: tr('Bắn {0}', nm(sel[0])), icon: 'bow', go: () => { setOk(true); cmd({ a: 'shoot', v: sel[0] }) } } : { text: tr('Chọn một người trước') }
      side = [{ text: tr('Không bắn ai'), icon: 'cross', go: () => { setOk(true); cmd({ a: 'ready' }) } }]
    } else {
      ask = tr('BẠN ĐÃ CHẾT'); why = h.death ? tr(h.death.why) : ''
      body = <><div className="tomb"><Art html={graveArt()} /></div><p className="lab">{tr('Lời cuối của bạn: chọn một câu, câu đó hiện trên màn hình.')}</p>{general()}</>
      main = h.done || ok ? { text: tr('Đang chờ…'), done: true } : { text: tr('Tôi nói xong rồi'), icon: 'check', go: () => { setOk(true); cmd({ a: 'ready' }) } }
    }
  } else if (ended) {
    const w = h.win, t = w?.team ?? 'hoa'
    ask = tr(won ? 'BẠN THẮNG!' : t === 'hoa' ? 'HOÀ RỒI' : 'BẠN THUA'); why = tr(h.line)
    body = <><div className="hero end"><div><Art html={teamArt(t)} /></div><div><Art html={roleArt(h.role)} /><b>{tr('Bạn là {0}', tr(role.name))}</b></div></div>
      {!!h.feats?.length && <p className="lab">{tr('Thành tích mới trong ván này')}</p>}{!!h.feats?.length && feats(h.feats, false)}
      <p className="lab">{tr('Vai của mọi người')}</p>{h.all && <div className="who">{h.seats.map((s, i) => <span key={i} className={w?.who.includes(i) ? 'win' : ''}><Pet s={{ ...s, a: true }} /><b>{nm(i)}</b><small className={ROLES[h.all![i]].camp}>{tr(ROLES[h.all![i]].name)}</small></span>)}</div>}</>
    main = h.ph === 'recap' ? (h.asked ? { text: skipText(tr('Chờ người khác')), done: true } : { text: skipText(tr('Xem điểm')), icon: 'star', go: () => cmd({ a: 'skip' }) }) : null
  } else if (ghost && h.bet) {
    const b = h.bet, on = b.on, sel = p.slice(0, 1), put = (t: number) => { setP(t < 0 ? [] : [t]); setOk(true); cmd({ a: 'bet', v: t }) }, none = on === 'night' ? tr('Không ai chết') : tr('Không ai bị treo')
    ask = tr('Bạn là HỒN MA.'); why = tr(on === 'night' ? 'Đoán xem đêm nay ai chết. Trúng được 1 điểm.' : on === 'day' ? 'Đoán xem hôm nay làng treo ai. Trúng được 1 điểm.' : 'Ngồi xem làng xử nhau. Đừng mách người sống nhé!')
    body = <>{h.death && <div className="cause"><Art html={graveArt()} /><p><b>{tr('Vì sao bạn chết')}</b>{tr(h.death.why)}</p></div>}
      <p className="lab">{tr(secret ? 'Hồn ma thấy vai của mọi người.' : 'Bấm Mở ở góc trên để thấy vai của mọi người.')}</p>
      {grid(on ? (i) => { setP([i]); setOk(false) } : null, { sel: on && sel.length ? sel : on && b.t >= 0 ? [b.t] : [], ban: on ? h.seats.map((s) => (s.a ? '' : tags(h.seats.indexOf(s))[0]?.[0] ?? tr('Đã chết'))) : undefined })}</>
    main = !on ? { text: b.won === null ? tr('Chờ lượt đoán tiếp theo') : tr(b.won ? 'Bạn vừa đoán trúng!' : 'Lần trước đoán trật rồi') } : sel.length && !ok ? { text: tr('Đoán là {0}', nm(sel[0])), icon: 'star', go: () => put(sel[0]) } : b.t > -2 ? { text: tr('Đã nhận: {0}', b.t < 0 ? none : tr('Đoán là {0}', nm(b.t))), done: true } : { text: tr('Chọn một người trước') }
    side = [...(on ? [{ text: none, icon: 'cross' as Ic, go: () => put(-1) }] : []), ...(h.ph === 'talk' || h.ph === 'name' ? [{ text: tr('Hù cả làng'), icon: 'ghost' as Ic, go: () => { cmd({ a: 'boo' }); note.current?.toast(tr('Hồn bạn bay qua màn hình!'), { icon: ICONS.ghost, ms: 1500 }) } }] : [])]
    status = b.hits ? tr('Bạn đã đoán trúng {0} lần.', b.hits) : ''
  } else if (h.ph === 'words') {
    ask = h.fallen.length === 1 ? tr('{0} ĐÃ CHẾT.', nm(h.fallen[0])) : tr('{0} người ĐÃ CHẾT.', h.fallen.length); why = tr(h.sub || 'Nghe lời cuối của người vừa mất.')
    body = hero(h.fallen)
  } else if (h.ph === 'talk') {
    ask = tr('Bàn xem AI LÀ SÓI.'); why = tr('Nói chuyện với mọi người. Chạm vào một người để nói hoặc ghi chú về họ.')
    body = grid((i) => setOpen({ who: i }), {})
    main = h.asked ? { text: skipText(tr('Đã xin đề cử luôn')), done: true } : { text: skipText(tr('Bàn đủ rồi, đề cử luôn')), icon: 'skip', go: () => cmd({ a: 'skip' }) }
    status = tr('Đủ {0} người bấm thì sang bước đề cử.', h.need)
    side = [{ text: h.extra ? tr('Đã thêm giờ') : tr('Xin thêm 45 giây') + (h.more ? ` (${h.more}/${h.need})` : ''), icon: 'clock', off: h.extra, go: () => cmd({ a: 'more' }) }]
  } else if (h.ph === 'name') {
    const sel = p.slice(0, 1), vote = (t: number, sure: boolean) => { setP(t < 0 ? [] : [t]); setOk(sure); cmd({ a: 'vote', v: t, ok: sure }) }
    ask = tr('Chọn người để ĐƯA RA XỬ.'); why = tr('Ai bị nhiều người chọn nhất phải ra giữa sân, rồi làng bỏ phiếu treo hay tha.')
    body = grid((i) => vote(i, false), { ban: h.seats.map((s, i) => (!s.a ? 'Đã chết' : i === h.me ? 'Là bạn' : '')), sel, mark: (i) => { const v = h.picks?.flatMap((t, j) => (t === i ? [j] : [])) ?? []; const n = v.reduce((a, j) => a + (h.seats[j].mayor ? 2 : 1), 0); return v.length ? <mark>{h.seats.length > 9 ? n : tr('{0} phiếu', n)}</mark> : null } })
    main = ok ? { text: sel.length ? tr('Đã đề cử {0}', nm(sel[0])) : tr('Bạn không đề cử ai'), done: true } : sel.length ? { text: tr('Đề cử {0}', nm(sel[0])), icon: 'point', go: () => vote(sel[0], true) } : { text: tr('Chọn một người trước') }
    side = [{ text: tr('Không đề cử ai'), icon: 'cross', go: () => vote(-1, true) }]
    status = tr(ok && wait ? 'Chờ {0} người nữa. Muốn đổi thì chọn lại.' : '{1}/{2} người đã chọn.', wait, h.ready, h.total)
  } else if (h.ph === 'defend') {
    if (h.accused === h.me) { ask = tr('Bạn BỊ ĐƯA RA XỬ!'); why = tr('Nói cho mọi người tin bạn. Bấm một câu thì câu đó hiện trên màn hình.'); body = general(); main = h.done ? { text: tr('Đang chờ…'), done: true } : { text: tr('Tôi nói xong rồi'), icon: 'check', go: () => cmd({ a: 'skip' }) } }
    else { ask = tr('Nghe {0} BIỆN HỘ.', nm(h.accused)); why = tr('Lát nữa bạn sẽ bỏ phiếu treo hay tha người này.'); body = hero([h.accused]); main = { text: tr('Chờ {0} nói xong', nm(h.accused)) } }
  } else if (h.ph === 'verdict') {
    const a = nm(h.accused), judge = (v: number, sure: boolean) => { setM(v); setOk(sure); cmd({ a: 'judge', v: v === 0 ? 1 : 0, ok: sure }) }
    if (h.accused === h.me) { ask = tr('Làng đang quyết định TREO HAY THA bạn.'); why = tr('Bạn không bỏ phiếu lượt này, nhưng vẫn nói được.'); body = general() }
    else {
      // 0 là treo, 1 là tha, khớp thứ tự hai thẻ
      const v = m
      ask = tr('TREO hay THA {0}?', a); why = tr('Phiếu treo nhiều hơn phiếu tha thì {0} chết.', a)
      body = <>{hero([h.accused])}<div className="wmodes n2">{([['rope', 'Treo', tr('{0} chết', a), 'bad'], ['heart', 'Tha', tr('{0} được sống', a), 'good']] as [Ic, string, string, string][]).map(([k, t, n, c], i) => <button key={k} className={c} aria-pressed={v === i} onClick={() => judge(i, false)}><Ico k={k} /><b>{tr(t)}</b><small>{n}</small></button>)}</div></>
      main = v !== 0 && v !== 1 ? { text: tr('Chọn treo hay tha trước') } : ok ? { text: tr(v ? 'Đã bỏ phiếu tha {0}' : 'Đã bỏ phiếu treo {0}', a), done: true } : { text: tr(v ? 'Bỏ phiếu tha {0}' : 'Bỏ phiếu treo {0}', a), icon: v ? 'heart' : 'rope', go: () => judge(v, true) }
    }
    status = `${tr('{0}/{1} người đã bỏ phiếu.', h.ready, h.total)} ${tr(h.open ? 'Phiếu hiện trên màn hình.' : 'Phiếu kín.')}`
  } else if (h.ph === 'sentence') {
    if (h.accused < 0) { ask = tr('Hôm nay KHÔNG AI bị xử.'); why = tr(h.line); body = <div className="lookup"><Ico k="moon" /></div> }
    else if (h.time > h.dur * 0.45) tv(tr('Đang đếm phiếu. NHÌN LÊN MÀN HÌNH!'), tr('Treo hay tha {0}?', nm(h.accused)), 'gavel')
    else { ask = tr(h.spared ? '{0} được THA.' : '{0} bị TREO.', nm(h.accused)); why = tr('{0} phiếu treo, {1} phiếu tha.', h.tally[0], h.tally[1]); body = hero([h.accused]) }
  } else { ask = tr(h.line); why = tr(h.sub) }

  function feats(got: string[], all: boolean) {
    return <ul className="feats">{ACH.filter((a) => all || got.includes(a.id)).map((a) => <li key={a.id} className={got.includes(a.id) ? 'got' : ''}><Ico k={got.includes(a.id) ? 'star' : 'hide'} /><p><b>{tr(a.name)}</b>{tr(a.desc)}</p></li>)}</ul>
  }
  if (h.canMayor && secret && h.ph === 'talk') side = [...side, { text: tr('Đóng triện: phiếu tính hai'), icon: 'seal', go: () => cmd({ a: 'mayor' }) }]

  /* ---------- Tin riêng ---------- */
  const mail = seen && h.alive && !ended && h.ph !== 'dawn' ? h.letters.find((l) => l.d === h.day && !seen.has(l.i)) : undefined
  const chip = h.ph !== 'guide' && (h.ph !== 'intro' || h.done || ok), full = veil && h.alive && nightly && chip
  const low = h.time <= 5 && h.ph !== 'recap' && h.ph !== 'over'
  const when = h.ph === 'guide' || h.ph === 'intro' || ended ? tr(PHASE[h.ph]) : `${tr(h.ph === 'dusk' || night ? 'Đêm {0}' : 'Ngày {0}', h.day)} · ${tr(h.night?.task.k === 'sleep' ? 'Đang ngủ' : PHASE[h.ph])}`
  const talkOn = canSay || (night && h.alive && !!h.night?.pals)

  return shell(<>
    <header><Ico k={h.ph === 'dusk' || night ? 'moon' : h.ph === 'name' ? 'point' : h.ph === 'verdict' || h.ph === 'defend' || h.ph === 'sentence' ? 'gavel' : h.ph === 'talk' ? 'talk' : ended ? 'star' : h.ph === 'words' ? 'skull' : h.ph === 'intro' || h.ph === 'guide' ? 'cards' : 'sun'} /><b>{when}</b>{!ended && <em className={low ? 'low' : ''}>{Math.floor(h.time / 60)}:{String(h.time % 60).padStart(2, '0')}</em>}</header>
    <div className={`bar ${low ? 'low' : ''}`}><i style={{ width: `${ended ? 0 : Math.min(100, (h.time / (h.dur || 1)) * 100)}%` }} /></div>
    <div className="chiprow">
      {!chip ? <div className="chip"><Pet s={me} /><p><b>{nm(h.me)}</b><span>{tr('Vai của bạn: chưa xem')}</span></p></div>
        : <button className={`chip ${secret ? role.camp : ''}`} onClick={() => (secret ? setOpen('me') : setVeil(false))}><Art html={secret ? roleArt(h.role) : backArt()} /><p><b>{secret ? tr(role.name) : tr('Vai của bạn đang che')}</b><span>{secret ? tr(SIDE[role.camp]) + (h.alive ? '' : ' · ' + tr('đã chết')) : tr('Chạm để xem')}</span></p></button>}
      {chip && !ended && <button className="veilbtn" aria-pressed={veil} onClick={() => setVeil(!veil)}><Ico k={veil ? 'eye' : 'hide'} />{tr(veil ? 'Mở' : 'Che')}</button>}
    </div>
    <main>
      <Ask>{ask}</Ask>{why && <p className="why">{why}</p>}
      {body}
    </main>
    <footer>
      {side.length > 0 && <div className="side">{side.map((x) => <button key={x.text} disabled={x.off} onClick={x.go}><Ico k={x.icon} />{x.text}</button>)}</div>}
      {status && <p className="status">{status}</p>}
      {main && <button className={`go ${main.done ? 'done' : ''}`} disabled={!main.go} onClick={main.go}>{(main.done || main.icon) && <Ico k={main.done ? 'check' : main.icon!} />}<span>{main.text}</span></button>}
      <nav>
        <button disabled={!talkOn} onClick={() => { setSaying(null); setOpen('say') }}><Ico k="talk" />{tr(night && h.night?.pals ? 'Nhắn bầy' : 'Nói')}</button>
        <button onClick={() => setOpen('book')}><Ico k="book" />{tr('Sổ')}</button>
        <button onClick={() => setOpen('roles')}><Ico k="cards" />{tr('Các vai')}</button>
      </nav>
    </footer>

    {open === 'say' && <Sheet title={tr(night ? 'Nhắn cho bầy sói' : 'Nói gì với làng?')} close={() => { setOpen(null); setSaying(null) }}>
      {night ? <><p className="why">{tr('Chỉ sói trong bầy đọc được.')}</p>{!!h.chat?.length && <ul className="log">{h.chat.map((c, i) => <li key={i}><b>{nm(c.by)}</b>{tr(CHATS[c.k], c.t >= 0 ? nm(c.t) : '…')}</li>)}</ul>}
        <div className="says">{CHATS.map((c, v) => { const t = p[0] ?? -1, need = c.includes('{0}'); return need && t < 0 ? null : <button key={c} onClick={() => { cmd({ a: 'chat', v, t }); setOpen(null) }}>{tr(c, need ? nm(t) : '')}</button> })}</div>{p[0] === undefined && <p className="why">{tr('Chọn một người trên lưới trước thì sẽ có thêm câu nói về người đó.')}</p>}</>
        : <>{general()}{saying === null && <><p className="lab">{tr('Hoặc nói về một người')}</p>{grid((i) => setOpen({ who: i }), { only: (i) => i !== h.me && h.seats[i].a })}</>}</>}
    </Sheet>}
    {open && typeof open === 'object' && <Sheet title={nm(open.who)} close={() => setOpen(null)}>
      {hero([open.who])}
      {open.who !== h.me && <>{canSay && <><p className="lab">{tr('Nói với cả làng')}</p>{about(open.who)}</>}
        <p className="lab">{tr('Ghi riêng vào Sổ, chỉ bạn thấy')}</p><div className="marks">{NOTES.map((t, v) => <button key={t} aria-pressed={h.notes[open.who] === v} onClick={() => send({ a: 'note', t: open.who, v })}>{tr(t)}</button>)}</div></>}
      {open.who === h.me && <p className="why">{tr('Đây là bạn. Bấm nút Nói ở dưới để khai vai hoặc xin làng tha.')}</p>}
    </Sheet>}
    {open === 'me' && <Sheet title={tr('Vai của bạn')} close={() => setOpen(null)}>{roleCard(h.role)}{h.canMayor && !nightly && <button className="go" onClick={() => { cmd({ a: 'mayor' }); setOpen(null) }}><Ico k="seal" /><span>{tr('Đóng triện: phiếu tính hai')}</span></button>}</Sheet>}
    {open === 'book' && <Sheet title={tr('Sổ của bạn')} close={() => setOpen(null)}>
      <p className="lab">{tr('Tin bí mật đã nhận')}</p>
      {veil ? <button className="wide" onClick={() => setVeil(false)}><Ico k="eye" />{tr('Đang che. Chạm để mở')}</button> : h.letters.filter((l) => l.tone !== 'info' || l.who.length).length ? <ul className="log">{h.letters.filter((l) => l.tone !== 'info' || l.who.length).slice().reverse().map((l) => <li key={l.i} className={l.tone}><Ico k={l.k} /><p><b>{tr(l.morn ? 'Sáng {0}' : 'Đêm {0}', l.d)}</b>{tr(l.text)}</p></li>)}</ul> : <p className="why">{tr('Chưa có tin nào đáng nhớ.')}</p>}
      {ghost && !veil && !!h.secret?.length && <><p className="lab">{tr('Chuyện kín của làng, chỉ hồn ma biết')}</p><ul className="log">{h.secret.slice().reverse().map((r, i) => <li key={i}><p><b>{tr(r.night ? 'Đêm {0}' : 'Ngày {0}', r.d)}</b>{tr(r.text)}</p></li>)}</ul></>}
      {h.alive && !veil && <><p className="lab">{tr('Chạm một người để ghi: nghi sói, tin được, có phép')}</p>{grid((i) => send({ a: 'note', t: i, v: (h.notes[i] + 1) % 4 }), { only: (i) => i !== h.me })}</>}
      <p className="lab">{tr('Thành tích của bạn: {0}/{1}', ach.length, ACH.length)}</p>{feats(ach, true)}
    </Sheet>}
    {open === 'roles' && <Sheet title={tr('Các vai trong ván này')} close={() => setOpen(null)}>
      <p className="why">{tr('Ai cũng biết làng có những vai nào, nhưng không biết ai là vai gì.')}</p>
      {(['lang', 'soi', 'rieng'] as Camp[]).map((c) => { const l = [...new Set(h.deck)].filter((r) => ROLES[r].camp === c); return l.length > 0 && <section key={c}><h3 className={c}>{tr(SIDE[c])}<small>{tr(c === 'lang' ? 'Thắng khi treo hết sói' : c === 'soi' ? 'Thắng khi đông bằng phe còn lại' : 'Có cách thắng riêng')}</small></h3>{l.map((r) => <div key={r} className="rl"><Art html={roleArt(r)} /><p><b>{tr(ROLES[r].name)}{h.deck.filter((x) => x === r).length > 1 && ` ×${h.deck.filter((x) => x === r).length}`}</b>{c === 'rieng' && tr(ROLES[r].goal) + ' '}{tr(ROLES[r].desc)}</p></div>)}</section> })}
    </Sheet>}

    {mail && !full && <Mail key={mail.i} l={mail} seats={h.seats} nm={nm} open={read === mail.i} turn={() => setRead(mail.i)} close={() => setSeen(new Set([...seen!, mail.i]))} />}
    {full && <button className="cover" onClick={() => setVeil(false)}><Art html={backArt()} /><b>{tr('Màn hình đang che')}</b><span>{ok ? tr('Bạn đã xong. Còn chờ {0} người.', wait) : tr('Bạn chưa chọn xong!')}</span><i>{tr('Chạm để mở')}</i></button>}
  </>, `${h.ph === 'dusk' || night ? 'night' : ''} ${h.alive ? '' : 'dead'}`)
}

/** Tin riêng: ai cũng nhận cùng lúc, úp sẵn để kịp lấy tay che, chạm mới lật. */
function Mail({ l, seats, nm, open, turn, close }: { l: Letter; seats: S[]; nm(i: number): string; open: boolean; turn(): void; close(): void }) {
  return <div className="mail"><h2>{tr(l.morn ? 'Tin buổi sáng' : 'Tin trong đêm')}</h2>{!open && <p className="why">{tr('Ai cũng nhận một lá. Lấy tay che lại rồi lật xem.')}</p>}
    <Flip up={open} turn={turn} hint={tr('Chạm để lật')}><div className={`news ${l.tone}`}>
      <div className="news-pic">{l.role ? <Art html={roleArt(l.role)} /> : l.who.length ? l.who.map((i) => <span key={i}><Pet s={{ ...seats[i], a: true }} /><b>{nm(i)}</b></span>) : <span className="only"><Ico k={l.k} /></span>}</div>
      <h3><Ico k={l.k} />{tr(l.big)}</h3><p>{tr(l.text)}</p></div></Flip>
    <button className="go" disabled={!open} onClick={close}><span>{tr(open ? 'Đã hiểu' : 'Lật bài trước đã')}</span></button></div>
}
