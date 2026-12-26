import { tr, type ControllerProps } from '@arcade/sdk'
import { CardFace, Hand as Cards, useCmd } from '@arcade/cards/hand'
import { HAND_NAME, MIN_DEALER, MIN_PLAYER, TRICKS, type Hand, type Trick } from './rules'
import { BETS, type Phase } from './sim'

interface Hud { phase: Phase; boss: boolean; dealer: string; hand: number[]; total: number; kind: Hand; pts: number; bet: number; ready: boolean; done: boolean; tricks: Trick[]; peek: number; guard: boolean; twice: boolean; open: boolean; gain: number; round: number; rounds: number; time: number; seats: { id: string; n: number; open: boolean; gain: number; bet: number }[] }

export default function XDPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const cmd = useCmd(send)
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const P = (id: string) => players.find((p) => p.id === id)!
  const draw = h.phase === 'draw' && !h.boss && !h.done, rule = h.phase === 'dealer' && h.boss && h.total <= 21 && h.hand.length < 5, min = h.boss ? MIN_DEALER : MIN_PLAYER, old = h.total >= min
  const title = h.open && h.phase !== 'over' ? (h.gain > 0 ? tr('Bạn ăn {0} điểm', h.gain) : h.gain < 0 ? tr('Bạn thua {0} điểm', -h.gain) : tr('Hoà')) : h.phase === 'bet' ? (h.boss ? tr('Bạn làm cái') : h.ready ? tr('Đã đặt {0} điểm', h.bet) : tr('Đặt bao nhiêu điểm?')) : h.phase === 'deal' ? tr('Chia bài') : draw ? tr('Rút hay dằn?') : rule ? tr('Rút, hoặc xét từng nhà') : h.phase === 'over' ? tr('Hết ván') : h.boss ? tr('Chờ các nhà con rút') : tr('Chờ nhà cái xét bài')
  const foes = h.seats.filter((s) => s.id !== me.id && !s.open)
  return (
    <div className={`pad cp ${draw || rule || (h.phase === 'bet' && !h.ready) ? 'mine' : ''}`} style={{ ['--bg' as any]: '#6a2030' }}>
      <header><b>{me.name}</b><span>{tr('{0} điểm', h.pts)}</span></header>
      <h2>{title}</h2>
      <p className="sub">{h.time ? tr('{0} giây', h.time) + ' · ' : ''}{tr('Vòng {0}/{1}', h.round, h.rounds)}</p>
      {h.phase === 'bet' && !h.boss && <div className="acts">{BETS.map((v) => <button key={v} className={h.ready && h.bet === v ? 'main' : ''} onClick={() => cmd({ a: 'bet', v })}>{v}</button>)}</div>}
      {h.hand.length > 0 && <>
        <Cards cards={h.hand} cols={h.hand.length < 4 ? 3 : 5} />
        <h2>{h.kind !== 'plain' ? tr(HAND_NAME[h.kind]) + (h.kind === 'bust' ? ` (${h.total})` : '') : tr('{0} nút', h.total)}</h2>
      </>}
      {h.peek >= 0 && !h.open && <div className="mid"><span>{tr('Lá bạn sắp rút')}</span><CardFace code={h.peek} /></div>}
      {(h.guard || h.twice) && !h.open && <p className="sub">{[h.guard && tr('Đang có bùa đỡ'), h.twice && tr('Đã gấp đôi')].filter(Boolean).join(' · ')}</p>}
      {(h.boss ? h.phase === 'dealer' : h.phase === 'draw') && !h.open && h.tricks.length > 0 && <div className="acts tricks">{[...new Set(h.tricks)].map((k) => <button key={k} disabled={(h.boss && (k === 'shield' || k === 'double')) || (k === 'shield' && h.guard) || (k === 'double' && (h.twice || h.done)) || (k === 'peek' && (h.peek >= 0 || h.total >= 21)) || (k === 'swap' && h.hand.length < 3 && h.total >= 21)} onClick={() => cmd({ a: 'trick', v: k })}>{tr(TRICKS[k].name)}{h.tricks.filter((x) => x === k).length > 1 ? ` ×${h.tricks.filter((x) => x === k).length}` : ''}<small>{tr(TRICKS[k].use)}</small></button>)}</div>}
      {(draw || rule) && <><p className="sub">{old ? '' : tr(h.boss ? 'Nhà cái phải đủ {0} nút mới được xét' : 'Phải đủ {0} nút mới được dằn', min)}</p>
        <div className="acts"><button className={old ? '' : 'main'} disabled={h.total >= 21} onClick={() => cmd({ a: 'hit', r: h.hand.length })}>{tr('Rút thêm')}</button>
          {draw ? <button className={old ? 'main' : ''} disabled={!old} onClick={() => cmd({ a: 'stand' })}>{tr('Dằn')}</button> : <button className={old ? 'main' : ''} disabled={!old} onClick={() => cmd({ a: 'all' })}>{tr('Xét hết')}</button>}</div></>}
      {rule && <div className="foes">{foes.map((s) => <button key={s.id} disabled={!old} style={{ ['--c' as any]: P(s.id).color }} onClick={() => cmd({ a: 'open', to: s.id })}>{tr('Xét {0}', P(s.id).name)}<small>{tr('{0} lá, đặt {1}', s.n, s.bet)}</small></button>)}</div>}
    </div>
  )
}
