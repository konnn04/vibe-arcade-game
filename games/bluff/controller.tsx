import { useEffect, useState, type ReactNode } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { nameOf } from '@arcade/cards'
import { CardFace, Hand, useCmd } from '@arcade/cards/hand'
import './controller.css'
import { bomb, disc, dishCard, pic, pokerCard, symbol, TINT } from './faces'
import { BIA, DISH, isCards, isDice, isTrue, isWild, LINES, OT, PLAYS, type Play } from './rules'

interface Hud {
  play: Play; phase: string; mine: boolean; ask: 'aim' | 'say' | 'bet' | null; key: number; turn: string; time: number; round: number; alive: boolean; hp: number; max: number; act: string | null; i: number; win: string; title: Text
  left: number; size: number; bul: number; cups: number; maxCups: number; pts: number; table: number; hand: number[]
  must?: boolean; can?: boolean; pot?: boolean; last?: { by: string; n: number } | null
  dice?: number[]; bid?: { by: string; n: number; f: number } | null; total?: number
  board?: number[]; bet?: number; fold?: boolean; allin?: boolean; coward?: boolean; swap?: { i: number; opts: number[] } | null; noswap?: boolean; noall?: boolean; name?: string
  reel?: number[]; again?: boolean; claim?: { by: string; n: number; peek: number } | null; tim?: number
  tip?: number[] | null; boast?: number; door?: number; cells?: boolean[]
  seats: { id: string; alive: boolean; n: number; pts: number; cups: number; bet: number; fold: boolean; boast: number }[]
}
const dishes = dishCard((i) => tr(DISH[i]))
const PIPS: Record<number, number[]> = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }
const Die = ({ f, hot }: { f: number; hot?: boolean }) => <span className={`die ${f === 1 ? 'one' : ''} ${hot ? 'hot' : ''}`}>{PIPS[f].map((p) => <s key={p} style={{ gridArea: `${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}` }} />)}</span>
function Pic({ draw, k, size = 96 }: { draw(g: CanvasRenderingContext2D): void; k: string; size?: number }) { return <canvas key={k} width={size} height={size} ref={(c) => { const g = c?.getContext('2d'); if (g) { g.clearRect(0, 0, size, size); draw(g) } }} /> }
const Dish = ({ i }: { i: number }) => <Pic k={'d' + i} draw={(g) => pic(g, i, 48, 48, 41)} />
const Sym = ({ i }: { i: number }) => <Pic k={'s' + i} draw={(g) => symbol(g, i, 48, 48, 38)} />

export default function BluffPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const cmd = useCmd(send), [sel, setSel] = useState<number[]>([]), [num, setNum] = useState<[number, number]>([1, 2]), [soi, setSoi] = useState(-1), [side, setSide] = useState(false), [talk, setTalk] = useState(false)
  const key = h?.key ?? 0
  useEffect(() => { setSel([]); setSoi(-1); setSide(false); const b = h?.bid; if (h && isDice(h.play)) setNum(!b ? [Math.max(1, Math.round((h.total ?? 5) / 6)), 2] : b.f < 6 ? [b.n, b.f + 1] : [Math.min(h.total ?? 40, b.n + 1), 2]) }, [key])
  if (!h) return <div className="pad cp bp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const P = (id: string) => players.find((p) => p.id === id)?.name ?? '', col = (id: string) => players.find((p) => p.id === id)?.color, go = (a: string, o: object = {}) => cmd({ a, v: undefined, c: undefined, to: undefined, ...o, r: h.key }), info = PLAYS.find((p) => p.id === h.play)!, live = h.mine || !!h.ask
  const title = h.phase === 'over' ? (h.win === me.id ? tr('Bạn là trùm quán!') : tr('{0} thắng', P(h.win))) : !h.alive ? tr('Bạn gục rồi, cứ khịa tiếp đi') : h.ask === 'aim' ? tr('Bắn ai đây?') : h.ask === 'say' ? tr('Khoe cửa nào?') : h.ask === 'bet' ? tr('Đặt thật vào đâu?') : h.mine ? (h.must ? tr('Hết người để đẩy, phải bắt!') : h.claim ? tr('Tin hay bắt?') : tr('Tới lượt bạn')) : h.act === 'gun' || h.act === 'show' || h.act === 'fate' || h.act === 'drink' ? tr('Xem màn hình…') : h.phase === 'turn' ? tr('Lượt của {0}', P(h.turn)) : tr(info.name)
  const pick = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : isWild(h.play) || h.hand[i] === OT || s.some((x) => h.hand[x] === OT) ? [i] : s.length > 2 ? s : [...s, i]))
  const lie = sel.some((i) => h.hand[i] < 4 && !isTrue(h.hand[i], h.table)), status = isDice(h.play) ? <span className="pips">{Array.from({ length: h.maxCups }, (_, i) => <i key={i} className={i < h.cups ? 'cup' : 'no'} />)}</span> : h.play === 'may' || h.play === 'vong' ? <span>{tr('{0} điểm', h.pts)}</span> : h.play === 'to' ? <span>{tr('Đạn cược {0}/8', h.bet ?? 0)}</span> : <span className="pips" aria-label={tr('{0} viên trong {1} ngăn còn lại', h.bul, h.left)}>{Array.from({ length: h.size }, (_, i) => <i key={i} className={i < h.left ? '' : 'no'} />)}</span>
  let body: ReactNode = null, acts: ReactNode = null, sub: ReactNode = live ? tr('{0} giây', h.time) : h.phase === 'over' ? tr(h.title) : ''
  const foes = h.seats.map((s, i) => ({ ...s, i })).filter((s) => s.alive && s.id !== me.id)
  if (h.ask === 'aim') body = <div className="foes">{foes.map((s) => <button key={s.id} style={{ ['--c' as any]: col(s.id) }} onClick={() => go('aim', { v: s.i })}>{P(s.id)}</button>)}</div>
  else if (!h.alive || h.phase === 'over') body = null
  else if (isCards(h.play)) {
    body = <>
      <div className="dish" style={{ ['--c' as any]: TINT[Math.max(0, h.table)] }}><Dish i={Math.max(0, h.table)} /><span><small>{tr('Món của bàn')}</small><b>{tr(DISH[Math.max(0, h.table)])}</b></span>{h.last && <em>{tr('{0} nói: {1} {2}', P(h.last.by), h.last.n, tr(DISH[h.table]))}</em>}</div>
      <Hand cards={h.hand} draw={dishes} name={(c) => tr(DISH[c])} cols={h.hand.length > 5 ? 4 : Math.max(3, h.hand.length)} tap={h.mine && !h.must ? (_, i) => pick(i) : undefined} up={(_, i) => sel.includes(i)} />
      <p className="hint">{!h.hand.length ? tr('Hết bài, vòng này bạn an toàn') : h.mine && sel.length ? (h.hand[sel[0]] === OT ? tr('Lá Ớt phải đánh một mình. Bị bắt thì người khác lãnh đủ') : h.hand[sel[0]] === 4 ? tr(h.play === 'loandai' ? 'Đập Bàn: đánh ngửa, cả bàn nổ súng' : 'Đập Bàn: ai bắt thì cả bàn nổ súng') : h.hand[sel[0]] === 5 ? tr('Chủ Quán: ai bắt thì bạn được chọn người bắn') : lie ? tr('Đang nói xạo đó nha') : tr('Nói thật')) : h.table !== BIA && !isWild(h.play) ? tr('Bia thay được món của bàn') : ''}</p></>
    if (h.mine) acts = <>{h.can && <button className="red" onClick={() => go('call')}>{tr('NÓI XẠO!')}</button>}{h.pot && <button className="pot" onClick={() => go('pot')}>{tr('Mở Nồi Lẩu')}<small>{tr(h.play === 'dai' ? '4 lá cuối toàn thật thì họ bóp cò' : '4 lá cuối toàn xạo thì họ bóp cò')}</small></button>}{!h.must && <button className="main" disabled={!sel.length} onClick={() => go('play', { c: sel })}>{sel.length ? tr('Úp {0} lá', sel.length) : tr('Chọn bài')}</button>}</>
  } else if (isDice(h.play)) {
    const [n, f] = num, b = h.bid, ok = !b || n > b.n || (n === b.n && f > b.f)
    body = <><div className="mydice">{(h.dice ?? []).map((d, i) => <Die key={i} f={d} hot={h.mine && (d === f || (h.play === 'xxdo' && d === 1))} />)}</div>
      <p className="hint">{h.play === 'xxdo' ? tr('Mặt một thay mọi mặt · cả bàn {0} viên', h.total ?? 0) : tr('Cả bàn {0} viên', h.total ?? 0)}</p>
      {b ? <div className="bid"><small>{tr('{0} cược', P(b.by))}</small><b>{b.n} ×</b><Die f={b.f} /></div> : <div className="bid"><small>{tr('Chưa ai cược')}</small></div>}
      {h.mine && <div className="mk"><div className="cnt"><button aria-label={tr('Bớt')} onClick={() => setNum([Math.max(b ? b.n : 1, n - 1), f])}>−</button><b>{n}</b><button aria-label={tr('Thêm')} onClick={() => setNum([Math.min(h.total ?? 40, n + 1), f])}>+</button></div><div className="fc">{[1, 2, 3, 4, 5, 6].map((x) => <button key={x} aria-label={tr('Mặt {0}', x)} aria-pressed={x === f} onClick={() => setNum([n, x])}><Die f={x} /></button>)}</div></div>}</>
    if (h.mine) acts = <>{b && <button className="red" onClick={() => go('call')}>{tr('NÓI XẠO!')}</button>}{b && h.play === 'xxdo' && <button className="pot" onClick={() => go('exact')}>{tr('Đúng Y')}</button>}<button className="main" disabled={!ok} onClick={() => go('bid', { c: [n, f] })}>{ok ? tr('Cược') : tr('Phải cao hơn')}</button></>
  } else if (h.play === 'to') {
    body = <><div className="mid">{h.board!.map((c) => <CardFace key={c} code={c} draw={pokerCard} />)}{!h.board!.length && <p className="hint">{tr('Chưa lật bài chung')}</p>}</div>
      {h.swap ? <><p className="hint">{tr('Chọn lá thay cho {0}', nameOf(h.hand[h.swap.i]))}</p><Hand cards={h.swap.opts} draw={pokerCard} cols={4} tap={(_, i) => go('take', { v: i })} /></> : <><p className="hint">{side ? tr('Bấm lá muốn đổi') : h.fold ? tr('Bạn đã bỏ ván này') : h.name ? tr(h.name) : tr('Hai lá tẩy của bạn')}</p><Hand cards={h.hand} draw={pokerCard} cols={h.hand.length > 1 ? 3 : 2} tap={h.mine && side ? (_, i) => go('swap', { v: i }) : undefined} up={() => side} /></>}</>
    if (h.mine && !h.swap) acts = <div className="grid"><button className="main" onClick={() => go('stay')}>{h.allin ? tr('Theo tất tay') : tr('Theo')}<small>{h.allin ? tr('Lên 8 viên') : tr('Lên {0} viên', (h.bet ?? 0) + 1)}</small></button><button className="red" onClick={() => go('fold')}>{tr('Bỏ bài')}<small>{tr('Bóp cò với {0} viên', h.bet ?? 1)}</small></button><button className="pot" disabled={h.noswap} onClick={() => setSide(!side)}>{side ? tr('Thôi đổi') : tr('Đổi một lá')}</button><button className="dk" disabled={h.allin || h.noall} onClick={() => go('allin')}>{tr('Tất tay')}</button><button className="wide" disabled={!h.coward} onClick={() => go('coward')}>{h.coward ? tr('Chuồn êm, khỏi bóp cò (một lần)') : tr('Hết lượt chuồn')}</button></div>
  } else if (h.play === 'may') {
    const m = h.reel ?? [], c = h.claim, n = m.filter((x) => !x).length
    body = <>{c ? <><div className="bid"><small>{tr('{0} khoe', P(c.by))}</small><b>{c.n > 3 ? tr('ĐỘC ĐẮC!') : tr('{0} tim!', c.n)}</b></div><p className="hint">{tr('Ô mở của {0}', P(c.by))}</p><div className="reel"><span className="open"><Sym i={Math.max(0, c.peek)} /></span></div></> : <><div className="reel">{[0, 1, 2, 3].map((k) => <span key={k} className={k > 2 ? 'open' : ''}>{m.length ? <Sym i={m[k]} /> : <b>…</b>}</span>)}</div><p className="hint">{h.mine ? tr('Bạn có {0} tim. Ô viền vàng ai cũng thấy', n) : tr('Ô viền vàng ai cũng thấy')}</p></>}</>
    if (h.mine) acts = c ? <><button className="red" onClick={() => go('call')}>{tr('NÓI XẠO!')}</button><button className="main" onClick={() => go('trust')}>{tr('Tin')}<small>{tr('{0} được {1} điểm', P(c.by), c.n)}</small></button></> : <div className="grid three">{[1, 2, 3].map((k) => <button key={k} className={k <= n ? 'main' : 'pot'} onClick={() => go('claim', { v: k })}>{tr('{0} tim', k)}</button>)}<button className="red two" onClick={() => go('claim', { v: 4 })}>{tr('ĐỘC ĐẮC!')}</button><button onClick={() => go('pass')}>{tr('Qua')}</button><button className="wide" disabled={!h.again} onClick={() => go('again')}>{h.again ? tr('Kéo lại cả máy (một lần)') : tr('Hết lượt kéo lại')}</button></div>
  } else {
    const count = (d: number) => h.cells!.filter((b, c) => b && c % 4 === d).length
    body = <>{h.tip && <div className="note">{tr('Chủ quán rỉ tai: kim sẽ dừng ở {0} hoặc {1}', tr(DISH[h.tip[0]]), tr(DISH[h.tip[1]]))}<small>{tr('Chỉ bạn thấy dòng này')}</small></div>}
      {h.ask ? <div className="doors">{[0, 1, 2, 3].map((d) => <button key={d} style={{ ['--c' as any]: TINT[d] }} onClick={() => go('door', { v: d, to: soi })}><Dish i={d} /><b>{tr(DISH[d])}</b><small>{tr('{0} bom trong 3 ô', count(d))}</small></button>)}</div> : <div className="disc"><Pic k={'w' + h.round} size={420} draw={(g) => disc(g, 420, (h.cells ?? []).map((b, c) => ({ c: TINT[c % 4], draw: (g, x, y, r) => (b ? bomb(g, x, y, r * 1.5) : pic(g, c % 4, x, y, r * 1.3)) })))} /></div>}
      {h.ask === 'say' && <p className="hint">{tr('Cả quán nghe câu này. Chưa cần nói thật')}</p>}
      {h.ask === 'bet' && <><p className="hint">{tr('Bạn đã khoe {0}. Soi ai nói xạo? (không bắt buộc)', tr(DISH[h.boast ?? 0]))}</p><div className="soi">{foes.map((s) => <button key={s.id} aria-pressed={soi === s.i} style={{ ['--c' as any]: col(s.id) }} onClick={() => setSoi(soi === s.i ? -1 : s.i)}><Dish i={Math.max(0, s.boast)} />{P(s.id)}</button>)}</div></>}
      {!h.ask && (h.door ?? -1) >= 0 && <p className="hint">{tr('Bạn đặt lén {0}, khoe {1}', tr(DISH[h.door!]), tr(DISH[h.boast ?? 0]))}</p>}</>
  }
  return (
    <div className={`pad cp bp ${live ? 'mine' : ''} ${isDice(h.play) ? 'dc' : ''}`}>
      <header><b>{me.name}</b><span className="bp-hp" aria-label={tr('{0} mạng', h.hp)}>{Array.from({ length: h.max }, (_, i) => <i key={i} className={i < h.hp ? '' : 'off'}>♥</i>)}</span>{status}</header>
      <h2>{title}</h2><p className={`sub ${live && h.time <= 5 ? 'low' : ''}`}>{sub}</p>
      <div className="body">{body}</div>
      {acts && <div className="acts">{acts}</div>}
      <div className={`talk ${talk ? 'open' : ''}`}>{talk && <div>{LINES.map((l, i) => <button key={i} onClick={() => { cmd({ a: 'say', v: i }); setTalk(false) }}>{tr(l.t)}</button>)}</div>}<button className="tg" aria-expanded={talk} onClick={() => setTalk(!talk)}>{talk ? tr('Đóng') : tr('Khịa một câu')}</button></div>
    </div>
  )
}
