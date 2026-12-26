import { useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { useCmd } from '@arcade/cards/hand'
import './controller.css'
import { SPELLS, type Spell } from './sim'
interface Hud { phase: string; mine: boolean; turn: string; die: number; time: number; h: number[]; L: number; can: { h: number; to: number; kick: boolean }[]; cards: Spell[]; ok: boolean[]; kicks: number; r: number; win: boolean; magic: boolean; pick: boolean }
export default function LudoPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const cmd = useCmd(send), [ask, setAsk] = useState(false)
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const where = (p: number) => (p < 0 ? tr('trong sân') : p >= h.L ? tr('bậc {0}', p - h.L + 1) : tr('ô {0}/{1}', p + 1, h.L)), roll = h.mine && h.phase === 'roll', over = h.phase === 'end' || h.phase === 'over'
  return (
    <div className={`pad cp lp ${h.mine && !over ? 'mine' : ''}`} style={{ ['--bg' as any]: '#8a4a2c', ['--c' as any]: me.color }}>
      <header><b>{me.name}</b><span>{tr('đá {0}', h.kicks)}</span></header>
      <h2>{over ? (h.win ? tr('Bạn thắng!') : tr('Hết ván')) : h.mine ? (h.phase === 'pick' ? tr('Đổ được {0}, chọn ngựa', h.die) : h.phase === 'roll' ? tr('Tới lượt bạn') : tr('Đổ được {0}', h.die)) : tr('Lượt của {0}', h.turn)}</h2>
      <p className="sub">{h.mine && h.time > 0 ? tr('Còn {0} giây', h.time) : ''}</p>
      <div className="lp-h">{h.h.map((p, i) => { const c = h.can.find((q) => q.h === i); return <button key={i} disabled={!c} className={c ? 'go' : ''} onClick={() => cmd({ a: 'go', v: i, r: h.r })}><b>{tr('Ngựa {0}', i + 1)}</b><span>{where(p)}</span><i style={{ width: `${Math.max(0, ((p + 1) / (h.L + 6)) * 100)}%` }} />{c && <em>{c.kick ? tr('Đá!') : c.to >= h.L ? tr('Lên {0}', where(c.to)) : p < 0 ? tr('Ra quân') : tr('Đi {0} ô', h.die)}</em>}</button> })}</div>
      {ask ? <div className="lp-n"><p>{tr('Chọn mặt xúc xắc')}</p>{[1, 2, 3, 4, 5, 6].map((v) => <button key={v} onClick={() => { cmd({ a: 'use', c: 'pick', v, r: h.r }); setAsk(false) }}>{v}</button>)}</div>
        : h.magic && <div className="lp-c">{h.cards.length ? h.cards.map((c, i) => <button key={i} disabled={!h.ok[i]} onClick={() => (c === 'pick' ? setAsk(true) : cmd({ a: 'use', c, r: h.r }))}><b>{tr(SPELLS[c][0])}</b><span>{tr(SPELLS[c][1])}</span></button>) : <p>{tr('Dừng ở ô sao để nhặt thẻ phép')}</p>}</div>}
      <button className="lp-roll" disabled={!roll} onClick={() => { setAsk(false); cmd({ a: 'roll', r: h.r }) }}>{tr('Đổ xúc xắc')}</button>
    </div>
  )
}
