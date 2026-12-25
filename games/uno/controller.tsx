import { useEffect, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { CardFace, Hand, useCmd } from '@arcade/cards/hand'
import { drawUno } from './faces'
import './controller.css'
import { COLOR_NAME, COLORS, colorOf, FOUR, REV, SKIP, TWO, valOf, WILD } from './rules'
import type { Phase } from './sim'

interface Hud { phase: Phase; turn: string; mine: boolean; forced: boolean; hand: number[]; color: number; top: number; pend: number; got: number; time: number; r: number; win: boolean; ok: number[]; uno: boolean; risk: string; seats: { id: string; n: number }[] }
const nameOf = (c: number) => (c === WILD ? tr('Đổi màu') : c === FOUR ? tr('Đổi màu, cộng 4') : `${tr(COLOR_NAME[colorOf(c)])} ${valOf(c) === SKIP ? tr('cấm lượt') : valOf(c) === REV ? tr('đổi chiều') : valOf(c) === TWO ? '+2' : valOf(c)}`)

export default function UnoPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const cmd = useCmd(send)
  const [wild, setWild] = useState(-1)
  useEffect(() => setWild(-1), [h?.r, h?.mine])
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const nm = (id: string) => players.find((p) => p.id === id)?.name ?? ''
  const play = (c: number) => (c >= 52 ? setWild(c) : cmd({ a: 'play', c, r: h.r }))
  const title = h.phase === 'over' ? (h.win ? tr('Bạn thắng!') : tr('Hết ván')) : h.phase === 'deal' ? tr('Chia bài') : h.forced ? tr('Bạn bị phạt {0} lá', h.pend) : h.got >= 0 ? tr('Rút được lá đánh được') : h.mine ? tr('Tới lượt bạn') : h.turn === me.id ? tr('Xem màn hình…') : tr('Lượt của {0}', nm(h.turn))
  return (
    <div className={`pad cp ${h.mine ? 'mine' : ''}`} style={{ ['--bg' as any]: '#26366a' }}>
      <header><b>{me.name}</b><span>{tr('{0} lá', h.hand.length)}</span></header>
      <h2>{title}</h2>
      <p className="sub">{h.mine ? (h.pend ? tr('Chồng thêm lá phạt, hoặc rút {0} lá', h.pend) + ' · ' : '') + tr('{0} giây', h.time) : ''}</p>
      <div className="mid"><CardFace code={h.top} draw={drawUno} /><span className="now" style={{ background: COLORS[h.color] }}>{tr('Màu {0}', tr(COLOR_NAME[h.color]))}</span></div>
      {h.uno && <button className="shout" onClick={() => cmd({ a: 'uno' })}>{tr('Hô UNO!')}</button>}
      {h.risk && <button className="shout grab" onClick={() => cmd({ a: 'catch' })}>{tr('Bắt {0} quên hô!', nm(h.risk))}</button>}
      {wild >= 0 && h.mine ? <div className="pickc"><h2>{tr('Chọn màu')}</h2>{COLORS.map((c, i) => <button key={c} style={{ background: c }} onClick={() => cmd({ a: 'play', c: wild, col: i, r: h.r })}>{tr(COLOR_NAME[i])}</button>)}<button className="no" onClick={() => setWild(-1)}>{tr('Thôi')}</button></div>
        : <Hand cards={h.hand} draw={drawUno} name={nameOf} tap={h.mine ? play : undefined} off={h.mine ? (c) => !h.ok.includes(c) : undefined} />}
      {wild < 0 && h.phase !== 'over' && <div className="acts">{h.got >= 0 ? <button onClick={() => cmd({ a: 'pass', r: h.r })}>{tr('Giữ lại, qua lượt')}</button> : <button className={h.mine && !h.ok.length ? 'main' : ''} disabled={!h.mine} onClick={() => cmd({ a: 'draw', r: h.r })}>{h.pend ? tr('Rút {0} lá phạt', h.pend) : tr('Rút một lá')}</button>}</div>}
    </div>
  )
}
