import { useEffect, useMemo, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { nameOf, rankOf } from '@arcade/cards'
import { CardFace, Hand, useCmd } from '@arcade/cards/hand'
import { beats, isBomb, kindOf, moves, plan } from './rules'
import type { Phase } from './sim'

interface Hud { phase: Phase; turn: string; mine: boolean; hand: number[]; on: { cards: number[]; id: string } | null; must: number; time: number; r: number; rank: number; cong: boolean; passed: boolean; pts: number | null; white: string; jump: boolean; north: boolean }

export default function TLPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const cmd = useCmd(send)
  const N = !!h?.north
  const [sel, setSel] = useState<number[]>([])
  const [tip, setTip] = useState(-1)
  const hand = h?.hand.join(), table = h?.on?.cards.join()
  useEffect(() => { setSel((s) => s.filter((c) => h?.hand.includes(c))); setTip(-1) }, [hand, table])
  /** Gợi ý: ưu tiên bộ có sẵn khi chia bài hợp lý, từ nhỏ tới lớn, để dành heo và hàng. */
  const tips = useMemo(() => {
    if (!h || (!h.mine && !h.jump)) return []
    const on = h.on && kindOf(h.on.cards, N), own = new Set(plan(h.hand, N).map((m) => [...m].sort((a, b) => a - b).join()))
    const cost = (m: number[]) => (own.has([...m].sort((a, b) => a - b).join()) ? 0 : 100) + (isBomb(kindOf(m, N)!) ? 200 : 0) + m[m.length - 1] - m.length * 2
    return moves(h.hand, on, N).filter((m) => h.must < 0 || m.includes(h.must)).filter((m) => h.mine || (kindOf(m, N)!.t === 'pairs' && m.length >= 8)).sort((a, b) => cost(a) - cost(b))
  }, [hand, table, h?.mine, h?.jump, h?.must])
  if (!h) return <div className="pad cp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const nm = (id: string) => players.find((p) => p.id === id)?.name ?? ''
  const k = kindOf(sel, N), on = h.on && kindOf(h.on.cards, N), fit = !!k && (!on || beats(k, on, N)) && (h.must < 0 || sel.includes(h.must)), can = fit && (h.mine || (h.jump && k!.t === 'pairs' && k!.n >= 8))
  const RANK = ['', tr('Nhất'), tr('Nhì'), tr('Ba'), tr('Bét')]
  const title = h.phase === 'over' ? (h.rank === 1 ? tr('Bạn thắng!') : tr('Hết ván')) : h.cong ? tr('Bạn bị cóng') : h.rank ? tr('Bạn về {0}', RANK[h.rank]) : h.phase === 'deal' ? tr('Chia bài') : h.mine ? tr('Tới lượt bạn') : h.turn === me.id ? tr('Xem màn hình…') : tr('Lượt của {0}', nm(h.turn))
  const why = !h.mine ? (h.jump ? tr('Bạn có bốn đôi thông, được chặt ngay') : h.passed ? tr('Bạn đã bỏ lượt, chờ vòng sau') : '') : sel.length && !fit ? tr(!k ? 'Các lá này không thành bộ' : h.must >= 0 && !sel.includes(h.must) ? 'Lượt đầu phải có {0}' : 'Chưa chặn được bài trên bàn', h.must >= 0 ? nameOf(h.must) : '') : tr('{0} giây', h.time)
  return (
    <div className={`pad cp ${h.mine ? 'mine' : ''}`} style={{ ['--bg' as any]: '#1a5a41' }}>
      <header><b>{me.name}</b><span>{h.pts !== null ? tr('{0} điểm', (h.pts > 0 ? '+' : '') + h.pts) : tr('{0} lá', h.hand.length)}</span></header>
      <h2>{title}</h2>
      <p className="sub">{why || (N ? tr('Miền Bắc: đôi cùng màu, sảnh cùng chất, chặn cùng chất') : '')}</p>
      <div className="mid">{h.on ? h.on.cards.map((c) => <CardFace key={c} code={c} />) : h.mine ? <span>{h.must >= 0 ? tr('Lượt đầu phải có {0}', nameOf(h.must)) : tr('Vòng mới, đánh gì cũng được')}</span> : null}</div>
      <Hand cards={h.hand} tap={h.phase === 'over' ? undefined : (c) => setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))} up={(c) => sel.includes(c)} />
      {!h.rank && !h.cong && h.phase !== 'over' && <div className="acts">
        <button disabled={!h.mine || !h.on} onClick={() => { setSel([]); cmd({ a: 'pass', r: h.r }) }}>{tr('Bỏ lượt')}</button>
        <button disabled={!tips.length} onClick={() => { const i = (tip + 1) % tips.length; setTip(i); setSel(tips[i]) }}>{tr('Gợi ý')}</button>
        <button className="main" disabled={!can} onClick={() => { cmd({ a: 'play', c: sel, r: h.r }); setSel([]) }}>{k && rankOf(k.top) >= 0 && on && isBomb(k) && !(on.t === k.t) ? tr('Chặt!') : tr('Đánh')}</button>
      </div>}
    </div>
  )
}
