import { useEffect, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { useCmd } from '@arcade/cards/hand'
import './controller.css'
import { path } from './rules'

interface Hud { n: number; b: number[]; d: number; ink: string[]; mode: string; mine: boolean; who: string; foe: boolean; last: number; line: number[] | null; phase: string; r: number; left: number; undo: number; hints: number; hint: number; moves: number; score: number[]; need: number; len: number; old: number; star: number; win: number }
const Mark = ({ k, c, x, y, o = 1 }: { k: number; c: string; x: number; y: number; o?: number }) => <path d={path(k, x + 0.5, y + 0.5)} stroke={c} opacity={o} />
export default function CaroPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const cmd = useCmd(send), [g, setG] = useState(-1), [quit, setQuit] = useState(false), flash = h?.mode === 'flash'
  useEffect(() => { if (!flash) { setG(-1); setQuit(false) } }, [h?.r, flash])
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const { n } = h, put = (c: number) => { cmd({ a: 'put', v: c, r: h.r }); setG(-1); navigator.vibrate?.(12) }
  const tap = (c: number) => { if (h.b[c]) return setG(-1); if (flash || c === g) put(c); else setG(c) }, own = h.mode === 'free' || flash, over = h.phase === 'over' || h.phase === 'point'
  const say = over ? (h.win < 0 ? tr('Bày lại') : tr(h.win === h.d ? 'Bạn thắng!' : 'Bạn thua')) : flash ? tr(h.mine ? 'Đánh đi!' : 'Chờ mực khô…') : h.mode === 'quiz' ? tr('Thắng trong {0} nước', h.moves) : h.mine ? tr(g >= 0 ? 'Chạm lần nữa để đánh' : 'Tới lượt bạn') : tr('Lượt của {0}', h.who)
  return (
    <div className={`pad cp cr ${h.mine ? 'mine' : ''}`} style={{ ['--bg' as any]: '#1f3f86' }}>
      <header><b>{me.name}</b><span>{own ? tr('{0} điểm', h.score[h.d]) : h.score.join(' - ')}{h.left >= 0 ? ` · ${h.left}` : ''}</span></header>
      <h2><svg viewBox="0 0 1 1" className="cr-me"><Mark k={h.d} c={h.ink[h.d]} x={0} y={0} /></svg>{say}</h2>
      <svg className="cr-b" viewBox={`0 0 ${n} ${n}`} onPointerDown={(e) => { if (!h.mine) return; const r = e.currentTarget.getBoundingClientRect(), s = Math.min(r.width, r.height), x = Math.floor(((e.clientX - r.left - (r.width - s) / 2) / s) * n), y = Math.floor(((e.clientY - r.top - (r.height - s) / 2) / s) * n); if (x >= 0 && y >= 0 && x < n && y < n) tap(y * n + x) }}>
        <rect width={n} height={n} fill="#fffaf0" /><path d={Array.from({ length: n + 1 }, (_, i) => `M${i} 0V${n}M0 ${i}H${n}`).join('')} stroke="#7fa4dc" strokeWidth=".035" />
        {h.last >= 0 && !flash && <rect x={h.last % n} y={Math.floor(h.last / n)} width="1" height="1" fill="#ffd968" />}{h.line?.map((c) => <rect key={c} x={c % n} y={Math.floor(c / n)} width="1" height="1" fill="#ffc83a" />)}
        {h.star >= 0 && <text x={(h.star % n) + 0.5} y={Math.floor(h.star / n) + 0.82} fontSize=".95" textAnchor="middle" fill="#f0a000">★</text>}{h.hint >= 0 && <circle cx={(h.hint % n) + 0.5} cy={Math.floor(h.hint / n) + 0.5} r=".42" fill="none" stroke="#1fae52" strokeWidth=".12" />}
        <g className="ink">{h.b.map((v, c) => v > 0 && <Mark key={c} k={v - 1} c={h.ink[v - 1]} x={c % n} y={Math.floor(c / n)} o={c === h.old ? 0.35 : 1} />)}{g >= 0 && h.mine && <><rect x={g % n} y={Math.floor(g / n)} width="1" height="1" fill={h.ink[h.d]} opacity=".18" /><Mark k={h.d} c={h.ink[h.d]} x={g % n} y={Math.floor(g / n)} o={0.55} /></>}</g>
      </svg>
      {quit ? <div className="cr-a"><b>{tr('Thật sự xin thua?')}</b><button onClick={() => { cmd({ a: 'give' }); setQuit(false) }}>{tr('Đồng ý')}</button><button onClick={() => setQuit(false)}>{tr('Không')}</button></div>
        : flash ? <p className="sub">{tr('Bốn ô thẳng hàng ăn điểm. Nét mờ là nét sắp mất.')}</p> : <div className="cr-a">
          <button className="go" disabled={g < 0 || !h.mine} onClick={() => put(g)}>{tr('Đánh')}</button>{h.hints > 0 && <button disabled={!h.mine} onClick={() => cmd({ a: 'hint', r: h.r })}>{tr('Gợi ý')} ({h.hints})</button>}{h.undo > 0 && <button disabled={!h.mine} onClick={() => cmd({ a: 'undo', r: h.r })}>{tr('Đi lại')} ({h.undo})</button>}
          {(h.mode === 'duel' || h.mode === 'ladder') && <button disabled={over} onClick={() => setQuit(true)}>{tr('Xin thua')}</button>}</div>}
    </div>
  )
}
