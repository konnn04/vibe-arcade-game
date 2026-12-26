import { useEffect, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { useCmd } from '@arcade/cards/hand'
import './controller.css'
import { HAN, kind, VIET } from './names'

interface Hud { b: number[]; d: number; mine: boolean; L: number[]; who: string; foe: boolean; last: [number, number] | null; check: boolean; c: [number, number]; phase: string; r: number; undo: number; hints: number; hint: number; ask: number; up: boolean; quiz: number; took: number; win: number; lad: boolean }
const clock = (c: number) => `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`
export default function XqPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const cmd = useCmd(send), [sel, setSel] = useState(-1), [quit, setQuit] = useState(false), [han, setHan] = useState(() => { try { return localStorage.getItem('xq-han') !== '0' } catch { return true } })
  useEffect(() => { setSel(-1); setQuit(false) }, [h?.r])
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  // Bên Đen nhìn bàn từ phía mình
  const flip = h.d === 1, px = (s: number) => (flip ? 8 - (s % 9) : s % 9) + 0.6, py = (s: number) => (flip ? 9 - Math.floor(s / 9) : Math.floor(s / 9)) + 0.6, to = h.L.filter((m) => Math.floor(m / 90) === sel).map((m) => m % 90), can = new Set(h.L.map((m) => Math.floor(m / 90)))
  const tap = (s: number) => { if (to.includes(s)) { cmd({ a: 'mv', v: sel * 90 + s, r: h.r }); setSel(-1) } else setSel(can.has(s) && s !== sel ? s : -1) }, over = h.phase === 'over', king = h.check ? h.b.indexOf(h.mine ? (h.d ? -1 : 1) : h.foe ? (h.d ? 1 : -1) : h.d ? -1 : 1) : -1, hf = h.hint >= 0 ? Math.floor(h.hint / 90) : -1, ht = h.hint >= 0 ? h.hint % 90 : -1
  return (
    <div className={`pad cp xp ${h.mine ? 'mine' : ''}`} style={{ ['--bg' as any]: h.d ? '#2c4a3e' : '#8a2f22' }}>
      <header><b>{me.name}</b><span>{h.c[0] < 0 ? tr(h.d ? 'Bên Đen' : 'Bên Đỏ') : `${clock(h.c[h.d])} · ${clock(h.c[1 - h.d])}`}</span></header>
      <h2>{over ? tr(h.win === 2 ? 'Hoà cờ' : h.win === h.d ? 'Bạn thắng!' : 'Bạn thua') : h.mine ? tr(h.check ? 'Đang bị chiếu!' : 'Tới lượt bạn') : tr('Lượt của {0}', h.who)}</h2>
      {(h.quiz > 0 || (h.up && h.took !== 0)) && <p className="sub">{h.quiz ? tr('Chiếu hết trong {0} nước', h.quiz) : tr('Bạn vừa ăn: {0}', tr(VIET[kind(h.took)]))}</p>}
      <svg className="xp-b" viewBox="0 0 9.2 10.2">
        <rect width="9.2" height="10.2" rx=".25" fill="#ecc483" /><g stroke="#6a3414" strokeWidth=".035" fill="none">{Array.from({ length: 10 }, (_, y) => <path key={y} d={`M.6 ${y + 0.6}h8`} />)}{Array.from({ length: 9 }, (_, x) => <path key={x} d={x % 8 ? `M${x + 0.6} .6v4m0 1v4` : `M${x + 0.6} .6v9`} />)}<path d="M3.6 .6l2 2m0-2l-2 2M3.6 7.6l2 2m0-2l-2 2" /></g>
        {h.last && h.last.map((s, i) => <rect key={i} x={px(s) - 0.47} y={py(s) - 0.47} width=".94" height=".94" rx=".2" fill={i ? '#ffb02a' : '#3a8ad0'} opacity=".5" />)}
        {king >= 0 && <circle cx={px(king)} cy={py(king)} r=".56" fill="#ff2a1a" opacity=".6" />}
        {h.b.map((c, s) => { if (!c) return null; const k = kind(c), d = c > 0 ? 0 : 1, ink = d ? '#1f2a24' : '#c8261a', x = px(s), y = py(s); return <g key={s}><circle cx={x} cy={y + 0.05} r=".43" fill="#8a5a2a" /><circle cx={x} cy={y} r=".43" fill={k ? '#fbe4b8' : d ? '#2c4a3e' : '#b8321f'} stroke={s === sel ? '#1f8f4a' : k ? ink : '#ffd88a'} strokeWidth={s === sel ? 0.11 : 0.04} />{k ? <text x={x} y={y} dy={han ? '.21' : '.1'} fontSize={han ? 0.58 : 0.27} fill={ink} textAnchor="middle" className={han ? 'han' : ''}>{han ? HAN[d][k] : tr(VIET[k]).slice(0, 7)}</text> : <path d={`M${x} ${y - 0.22}l.2 .22l-.2 .22l-.2 -.22z`} fill="#ffd88a" />}</g> })}
        {[hf, ht].map((s, i) => s >= 0 && <circle key={i} cx={px(s)} cy={py(s)} r=".5" fill="none" stroke="#1fae52" strokeWidth=".09" />)}
        {to.map((s) => <circle key={s} cx={px(s)} cy={py(s)} r={h.b[s] ? 0.47 : 0.16} fill={h.b[s] ? 'none' : '#1f8f4a'} stroke="#1f8f4a" strokeWidth=".1" />)}
        {h.mine && Array.from({ length: 90 }, (_, s) => <rect key={s} x={px(s) - 0.5} y={py(s) - 0.5} width="1" height="1" fill="transparent" onPointerDown={() => tap(s)} data-s={s} />)}
      </svg>
      {h.ask === 2 ? <div className="xp-a"><b>{tr('Bên kia xin hoà')}</b><button onClick={() => cmd({ a: 'draw' })}>{tr('Đồng ý')}</button><button onClick={() => cmd({ a: 'no' })}>{tr('Không')}</button></div>
        : quit ? <div className="xp-a"><b>{tr('Thật sự xin thua?')}</b><button onClick={() => cmd({ a: 'give' })}>{tr('Đồng ý')}</button><button onClick={() => setQuit(false)}>{tr('Không')}</button></div>
        : <div className="xp-a">{h.ask === 1 && <b>{tr('Đang chờ bên kia trả lời')}</b>}
          {h.hints > 0 && <button disabled={!h.mine} onClick={() => cmd({ a: 'hint', r: h.r })}>{tr('Gợi ý')} ({h.hints})</button>}{h.undo > 0 && <button disabled={!h.mine} onClick={() => cmd({ a: 'undo' })}>{tr('Đi lại')} ({h.undo})</button>}
          {!h.quiz && !h.lad && <button disabled={h.ask === 1 || h.phase !== 'play'} onClick={() => cmd({ a: 'draw' })}>{tr('Xin hoà')}</button>}{!h.quiz && <button disabled={over} onClick={() => setQuit(true)}>{tr('Xin thua')}</button>}
          <button onClick={() => { setHan(!han); try { localStorage.setItem('xq-han', han ? '0' : '1') } catch { /* không lưu được thì thôi */ } }}>{tr(han ? 'Chữ Việt' : 'Chữ Hán')}</button></div>}
    </div>
  )
}
