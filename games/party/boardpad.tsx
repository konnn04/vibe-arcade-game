import { tr } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import type { Btn, Pad } from './core'

const HEART = <svg viewBox="0 0 24 24"><path d="M12 21C3 14 2 9 4 6c2-3 6-3 8 0 2-3 6-3 8 0 2 3 1 8-8 15z" fill="#ff5a4a" stroke="#4a0e18" strokeWidth="1.6" /></svg>
const COIN = <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc12e" stroke="#7a4a08" strokeWidth="1.8" /><rect x="9" y="9" width="6" height="6" fill="#7a4a08" /></svg>
const CUP = <svg viewBox="0 0 24 24"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2c0 4 2 6 5 6M18 5h4c0 4-2 6-5 6M12 15v4M7 21h10" fill="#ffd23f" stroke="#7a4a08" strokeWidth="1.8" strokeLinejoin="round" /></svg>
const MAP = <svg viewBox="0 0 24 24"><path d="M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15M16 6v15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
/** Xúc xắc ba mặt, vẽ giống viên trên TV. */
const DIE = <svg className="hb-die" viewBox="0 0 100 100"><g stroke="#ffd23f" strokeWidth="3" strokeLinejoin="round"><path d="M50 6l40 21-40 21-40-21z" fill="#ff6a5a" /><path d="M10 27l40 21v46L10 72z" fill="#d8382e" /><path d="M90 27L50 48v46l40-22z" fill="#a81e2a" /></g><g fill="#fff6dc" fontWeight="800" fontFamily="'Baloo 2', sans-serif" textAnchor="middle"><text transform="matrix(.87 .46 0 1 30 72)" fontSize="34">7</text><text transform="matrix(.87 -.46 0 1 70 72)" fontSize="34">4</text><text transform="matrix(.8 .42 -.8 .42 50 37)" fontSize="30">9</text></g></svg>

/** Thanh trên cùng: chừa khoảng giữa cho nút dừng và toàn màn hình của máy. */
export function BoardBar({ b }: { b: NonNullable<Pad['board']> }) {
  return <header className="hb-bar">
    <div><span className={'hb-hp' + (b.hp <= 10 ? ' low' : '')}>{HEART}<b>{b.hp}</b><u><s style={{ width: (b.hp / 30) * 100 + '%' }} /></u></span></div>
    <div className="r"><span>{COIN}<b>{b.coins}</b></span><span>{CUP}<b>{b.cups}</b></span></div>
  </header>
}
const WAY = '→↘↓↙←↖↑↗'
const Way = ({ k }: { k: number }) => <svg className="way" viewBox="0 0 48 48" style={{ rotate: k * 45 + 'deg' }}><path d="M6 24h32M25 10l14 14-14 14" fill="none" stroke="#c8301e" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg>
function Bag({ items, pick }: { items: Btn[]; pick?: (i: number) => void }) {
  return <ul className="hb-bag">{items.map((it, i) => <li key={i}><button disabled={!pick || it.off} className={pick ? '' : 'look'} onPointerUp={() => { if (pick && !it.off) { pick(i); buzz(15) } }}><em>{it.big}</em><span><b>{tr(it.t)}</b><small>{tr(it.sub ?? '')}</small></span></button></li>)}</ul>
}

export function BoardPadView({ pad, pick }: { pad: Pad; pick: (i: number) => void }) {
  const b = pad.board!, items = pad.items ?? []
  const goal = b.near > 0 && <p className="hb-goal">{b.coins >= b.cost ? tr('Đủ xu mở rương rồi, còn {0} ô', b.near) : tr('Rương cách {0} ô, còn thiếu {1} xu', b.near, b.cost - b.coins)}</p>
  if (b.k === 'menu') return <div className="hb-menu">
    <section className="hb-go"><button className="hb-roll" onPointerDown={() => { pick(0); buzz(30) }}>{DIE}<b>{tr('Đổ xúc xắc')}</b></button><button className="hb-map" onPointerDown={() => pick(1)}>{MAP}{tr('Xem cả bàn')}</button></section>
    <section className="hb-side">{goal}<h4>{tr(pad.hint ?? '')}</h4><Bag items={items.slice(2)} pick={(i) => pick(i + 2)} /></section>
  </div>
  if (b.k === 'open') return <div className="hb-open"><p>{tr(pad.hint ?? '')}</p><button disabled={items[0].off} onPointerDown={() => { pick(0); buzz(20) }}>{tr(items[0].t)}</button></div>
  if (b.k === 'ask') return <div className="hb-ask"><h4>{tr(pad.hint ?? '')}</h4><div className={items.length > 6 ? 'many' : items.length > 3 ? 'some' : 'few'}>{items.map((it, i) => <button key={i} disabled={it.off} className={it.on ? 'on' : ''} style={it.c ? { ['--c' as any]: it.c } : undefined} data-c={it.c ? 1 : undefined} onPointerUp={() => { if (!it.off) { pick(i); buzz(15) } }}>{it.big && (WAY.includes(it.big) ? <Way k={WAY.indexOf(it.big)} /> : <em>{it.big}</em>)}<b>{tr(it.t)}</b>{it.sub && <small>{tr(it.sub)}</small>}</button>)}</div></div>
  return <div className="hb-wait">
    <section className="hb-now" style={{ ['--c' as any]: b.cur?.c ?? '#ffc12e' }}>
      <small>{tr('Vòng {0}/{1}', b.round, b.rounds)}</small>
      <p>{tr(b.now)}</p>
      <strong>{tr(pad.hint ?? '')}</strong>
      <ol>{b.ord.map((o, i) => <li key={i} className={['', 'on', 'past'][o.s]} style={{ ['--c' as any]: o.c }}>{o.n}</li>)}</ol>
    </section>
    <section className="hb-side">{goal}<h4>{pad.bag?.length ? tr('Túi đồ của bạn') : tr('Túi trống. Dừng ở ô hộp quà xanh để nhặt đồ')}</h4><Bag items={pad.bag ?? []} /></section>
  </div>
}
