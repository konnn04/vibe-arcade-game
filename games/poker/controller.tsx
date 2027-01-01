import { useEffect, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import { CardFace, useCmd } from '@arcade/cards/hand'
import { drawBack } from '@arcade/cards'
import './controller.css'
import { EMOTES } from './rules'
import type { Phase } from './sim'
import type { Variant } from './rules'

interface Hud {
  phase: Phase; mine: boolean; turn: string; time: number; r: number; variant: Variant; hand: number; hands: number; hole: number[]; name: string; used: number[]; board: number[]
  stack: number; bet: number; call: number; pot: number; cur: number; min: number; max: number; raise: boolean; allinOk: boolean; bb: number; sb: number; ante: number
  folded: boolean; out: boolean; allin: boolean; pos: string; rebuy: boolean; want: boolean; show: boolean; shown: boolean; won: number; pre: boolean; bank: number
}
const num = (v: number) => v.toLocaleString('de-DE')
const back = (g: CanvasRenderingContext2D, w: number, h: number) => drawBack(g, w, h, '#5a1626', '#d9a63a')

export default function PokerPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const cmd = useCmd(send)
  const [peek, setPeek] = useState(false)
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState(0)
  const [sure, setSure] = useState<null | 'raise' | 'call'>(null)
  const [talk, setTalk] = useState(false)
  useEffect(() => { setSure(null); setTo(0) }, [h?.r])
  useEffect(() => { setPeek(false) }, [h?.hand])
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const nm = (id: string) => players.find((p) => p.id === id)?.name ?? ''
  const see = open || peek
  const value = Math.max(h.min, Math.min(h.max, to || h.min))
  // Tố theo tỉ lệ pot: theo cho đủ rồi mới cộng thêm phần của pot
  const bySize = (f: number) => Math.round(h.cur + (h.pot + h.call) * f)
  const clampTo = (v: number) => Math.max(h.min, Math.min(h.max, v))
  const isAll = h.allinOk && value >= h.max
  const callAll = h.call > 0 && h.call >= h.stack
  const verb = h.cur === 0 ? tr('Đặt') : tr('Tố lên')
  const act = (a: string, v?: number) => { setSure(null); cmd({ a, v, r: h.r }) }
  const odds = h.call > 0 ? Math.round((h.call / (h.pot + h.call)) * 100) : 0
  const title = h.phase === 'over' ? tr('Hết ván') : h.out ? tr('Bạn đã hết chip') : h.won > 0 ? tr('Bạn ăn {0} chip!', num(h.won)) : h.folded ? tr('Bạn đã bỏ bài') : h.allin ? tr('Bạn đã tất tay') : h.mine ? tr('Tới lượt bạn') : h.turn ? tr('Lượt của {0}', nm(h.turn)) : h.phase === 'deal' ? tr('Chia bài') : tr('Xem màn hình…')
  const posName = h.pos === 'D' ? tr('Nút dealer') : h.pos === 'SB' ? tr('Mù nhỏ') : h.pos === 'BB' ? tr('Mù lớn') : ''
  return (
    <div className={`pad cp pk ${h.mine ? 'mine' : ''}`}>
      <header><b>{me.name}{posName && <i className={'pos ' + h.pos}>{h.pos}</i>}</b><span className="st">{num(h.stack)}</span></header>
      <h3>{title}{h.mine && <em className={h.time <= 5 ? 'low' : ''}>{h.time}</em>}</h3>
      <div className="info">
        <span><small>{tr('Cần theo')}</small><b>{num(h.call)}</b></span>
        <span><small>{tr('Pot')}</small><b>{num(h.pot)}</b></span>
        <span>{odds && h.mine ? <><small>{tr('Cần thắng hơn')}</small><b>{odds}%</b></> : <><small>{h.variant === 'short' ? tr('Ante') : tr('Mù')}</small><b>{h.variant === 'short' ? num(h.ante) : `${num(h.sb)}/${num(h.bb)}`}</b></>}</span>
      </div>
      <div className="board" aria-label={tr('Bài chung')}>{Array.from({ length: 5 }, (_, i) => h.board[i] === undefined ? <i key={i} /> : <span key={i} className={see && h.used.includes(h.board[i]) ? 'used' : ''}><CardFace code={h.board[i]} /></span>)}</div>
      <div className="hole" data-n={h.hole.length} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } buzz(8); setPeek(true) }} onPointerUp={() => setPeek(false)} onPointerCancel={() => setPeek(false)} onLostPointerCapture={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()} role="button" aria-label={tr('Chạm giữ để xem bài')}>
        {h.hole.map((c, i) => <span key={h.hand + ':' + i} className={`c ${see && h.used.includes(c) ? 'used' : ''} ${h.folded ? 'dead' : ''}`}>{see ? <CardFace code={c} /> : <CardFace code={c} draw={back} />}</span>)}
        {!h.hole.length && <p>{h.out ? tr('Không có bài') : tr('Bài đã bỏ')}</p>}
      </div>
      <p className="nm">{see ? (h.name ? tr(h.name) : h.hole.length ? tr('Chưa thành bộ') : '') : h.hole.length ? tr('Chạm giữ để hé xem') : ''}
        {h.hole.length > 0 && <button className={'eye ' + (open ? 'on' : '')} onClick={() => setOpen(!open)}>{open ? tr('Che bài') : tr('Để ngửa')}</button>}<button className={'eye ' + (talk ? 'on' : '')} onClick={() => setTalk(!talk)}>{talk ? tr('Đóng') : tr('Nói')}</button></p>
      <div className="low">
        {talk ? <div className="emotes">{EMOTES.map((e, i) => <button key={e} onClick={() => { cmd({ a: 'emote', v: i }); setTalk(false) }}>{tr(e)}</button>)}</div>
          : sure ? <>
            <p className="ask">{tr('Tất tay {0} chip?', num(h.stack))}</p>
            <div className="acts"><button onClick={() => setSure(null)}>{tr('Khoan đã')}</button><button className="allin" onClick={() => act(sure, h.max)}>{tr('TẤT TAY')}</button></div>
          </> : h.mine ? <>
            {h.raise ? <div className="raise">
              <div className="quick">
                <button onClick={() => setTo(h.min)}>{tr('Tối thiểu')}</button>
                <button onClick={() => setTo(clampTo(bySize(0.5)))}>1/2 pot</button>
                <button onClick={() => setTo(clampTo(bySize(1)))}>Pot</button>
                <button onClick={() => setTo(h.max)}>{h.allinOk ? tr('Tất tay') : tr('Tối đa')}</button>
              </div>
              <div className="slide">
                <button aria-label="-" onClick={() => setTo(clampTo(value - h.bb))}>−</button>
                <input type="range" min={h.min} max={h.max} step={1} value={value} onChange={(e) => { const v = Number(e.target.value), step = Math.max(1, h.bb / 2); setTo(clampTo(v >= h.max - step / 2 ? h.max : Math.round(v / step) * step)) }} />
                <button aria-label="+" onClick={() => setTo(clampTo(value + h.bb))}>+</button>
              </div>
            </div> : <p className="note">{h.call > 0 && !callAll ? tr('Không tố thêm được: chỉ theo hoặc bỏ') : ''}</p>}
            <div className="acts">
              <button className="fold" onClick={() => act('fold')}>{tr('Bỏ')}</button>
              {h.call > 0 ? <button className="call" onClick={() => (callAll ? setSure('call') : act('call'))}>{callAll ? tr('Theo hết') : tr('Theo')}<small>{num(h.call)}</small></button> : <button className="call" onClick={() => act('check')}>{tr('Xem')}</button>}
              {h.raise && <button className={isAll ? 'allin' : 'up'} onClick={() => (isAll ? setSure('raise') : act('raise', value))}>{isAll ? tr('Tất tay') : verb}<small>{num(value)}</small></button>}
            </div>
            {h.bank > 0 && <button className="bank" onClick={() => cmd({ a: 'time', r: h.r })}>{tr('Thêm 30 giây ({0})', h.bank)}</button>}
          </> : <div className="wait">
            {h.rebuy && <button className="big" disabled={h.want} onClick={() => cmd({ a: 'rebuy' })}>{h.want ? tr('Ván sau bạn vào lại') : tr('Mua lại chip')}</button>}
            {h.show && <button className="big" onClick={() => cmd({ a: 'show' })}>{tr('Khoe bài')}</button>}
            {!h.folded && !h.out && !h.allin && (h.phase === 'bet' || h.phase === 'deal' || h.phase === 'gather' || h.phase === 'board') && <button className={'big pre ' + (h.pre ? 'on' : '')} onClick={() => cmd({ a: 'pre' })}>{h.pre ? '✓ ' : ''}{tr('Chọn trước: Xem hoặc Bỏ')}</button>}
          </div>}
      </div>
    </div>
  )
}
