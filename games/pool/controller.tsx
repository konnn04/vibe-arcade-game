import { useRef, useState, type PointerEvent } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import './controller.css'
import { groupOf, type Mode, type PoolGame } from './sim'

interface Hud { mine: boolean; phase: PoolGame['phase']; mode: Mode; hand: boolean; group: number; left: number[]; frames: number[]; team: number; turn: string; time: number; need: number; note: Text; score: number[]; quiz: PoolGame['quiz'] }
interface In { a: number; n: number; sp: number; pw: number; sx: number; sy: number; px: number; pz: number; top: boolean }
const COL = ['#fbf6ea', '#f2b51d', '#1f5fd6', '#e0342b', '#6a2fa0', '#f07a1c', '#14804a', '#8f2222', '#1b1726']

/** Theo dõi một ngón trên một ô, trả về độ dời giữa hai lần chạm. */
function drag(move: (dx: number, dy: number, e: PointerEvent) => void, up?: (e: PointerEvent) => void, down?: (e: PointerEvent) => void) {
  let last: [number, number] | null = null
  const end = (e: PointerEvent) => { if (last) up?.(e); last = null }
  return {
    onPointerDown: (e: PointerEvent) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId) } catch { /* ngón đã nhấc */ } last = [e.clientX, e.clientY]; down?.(e) },
    onPointerMove: (e: PointerEvent) => { if (!last) return; const [x, y] = last; last = [e.clientX, e.clientY]; move(e.clientX - x, e.clientY - y, e) },
    onPointerUp: end, onPointerCancel: end,
  }
}

function spinText([x, y]: [number, number]) {
  if (Math.hypot(x, y) < 0.14) return tr('Giữa bi: đi thẳng')
  const a: string[] = []
  if (Math.abs(y) >= 0.3) a.push(y < 0 ? tr('kéo lùi') : tr('đi tiếp'))
  if (Math.abs(x) >= 0.3) a.push(x < 0 ? tr('xoáy trái') : tr('xoáy phải'))
  return a.join(', ') || tr('xoáy nhẹ')
}

export default function PoolPad({ send, hud: h, me, players }: ControllerProps<Hud>) {
  const inp = useInput<In>({ a: 0, n: 0, sp: 0, pw: 0, sx: 0, sy: 0, px: 0, pz: 0, top: false }, send)
  const v = useRef<In>({ a: 0, n: 0, sp: 0, pw: 0, sx: 0, sy: 0, px: 0, pz: 0, top: false })
  const [spin, setSpin] = useState<[number, number]>([0, 0])
  const [pow, setPow] = useState(0)
  const [top, setTop] = useState(false)
  const [place, setPlace] = useState(true)
  const [spinOpen, setSpinOpen] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const h1 = useRef<any>(null), h2 = useRef<any>(null)
  const put = (o: Partial<In>, now = false) => { Object.assign(v.current, o); inp.set(o, now) }
  const placing = !!h?.hand && place
  const mode = useRef(placing); mode.current = placing

  h1.current ??= drag((dx, dy) => {
    if (mode.current) { put({ px: v.current.px + dx * 0.0022, pz: v.current.pz + dy * 0.0022 }); return }
    // Vuốt chậm thì quay rất nhẹ, vuốt nhanh thì quay nhanh.
    const d = Math.abs(dx) > Math.abs(dy) * 0.4 ? dx : 0
    put({ a: v.current.a - d * (0.0007 + Math.min(0.007, Math.abs(d) * 0.00065)) })
  })
  h2.current ??= drag((_x, _y, e) => {
    const r = bar.current!.getBoundingClientRect()
    const p = Math.max(0, Math.min(1, (e.clientY - r.top - 26) / (r.height - 52)))
    if (Math.floor(p * 10) !== Math.floor(v.current.pw * 10)) buzz(6)
    setPow(p); put({ pw: p })
  }, () => {
    const p = v.current.pw
    setPow(0)
    // Kéo rồi đẩy ngược về đầu thanh là huỷ.
    if (p > 0.03) { buzz(40); put({ sp: p, n: v.current.n + 1, pw: 0 }, true); put({ sx: 0, sy: 0 }); setSpin([0, 0]) } else put({ pw: 0 })
  })
  if (!h) return <div className="pad pp"><h2>{tr('Đang vào bàn…')}</h2></div>
  const turn = players.find((p) => p.id === h.turn)
  const can = h.mine && h.phase === 'aim'
  const setS = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2
    x /= 0.72; y /= 0.72
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l }
    if (l < 0.14) x = y = 0
    setSpin([x, y]); put({ sx: x, sy: y })
  }
  const g = h.group
  return (
    <div className={`pad pp ${can ? 'mine' : ''}`}>
      <header><b>{me.name}</b><span>{h.quiz ? tr('Cú {0}/{1}', Math.min(h.quiz.used + 1, h.quiz.max), h.quiz.max) + ' ' + '★'.repeat(h.quiz.stars) : h.mode === 'carom' ? tr('{0}/{1} điểm', h.frames[h.team], h.need) : h.need > 1 ? tr('{0}/{1} ván', h.frames[h.team], h.need) : ''}</span></header>
      <h2>{can ? (placing ? tr('Đặt bi cái') : tr('Tới lượt bạn')) : h.mine ? tr('Xem màn hình…') : h.phase === 'over' ? tr('Hết ván') : tr('Lượt của {0}', turn?.name ?? '')}</h2>
      <p className="sub">{can ? tr('Còn {0} giây', h.time) : h.note ? tr(h.note) : ''}</p>
      {h.mode !== 'carom' && <div className="mybals">{h.left.length ? h.left.map((n) => <i key={n} className={n > 8 ? 'st' : ''} style={{ ['--c' as any]: COL[n > 8 ? n - 8 : n] }}>{n}</i>) : !h.quiz && <span>{tr('Chưa chia bi: ăn bi nào nhận nhóm đó')}</span>}{h.mode === '8' && g > 0 && <span>{groupOf(h.left[0] ?? 8) === 0 ? tr('Chỉ còn bi 8') : g === 1 ? tr('Bi trơn') : tr('Bi khoang')}</span>}</div>}
      <div className="pp-main">
        <div className={`pp-pad ${placing && can ? 'place' : ''}`} {...h1.current}>
          <svg viewBox="0 0 120 40" aria-hidden="true"><path d="M8 20h104M8 20l12-10M8 20l12 10M112 20l-12-10M112 20l-12 10" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />{placing && can && <path d="M60 2v36M60 2l-8 8M60 2l8 8M60 38l-8-8M60 38l8-8" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}</svg>
          <span>{placing && can ? tr('Kéo để dời bi cái') : tr('Vuốt để ngắm')}</span>
        </div>
        <div className="pp-bar" ref={bar} {...h2.current} aria-label={tr('Lực đánh')} role="slider" aria-valuenow={Math.round(pow * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ height: `${pow * 100}%` }} /><b style={{ top: `calc(26px + (100% - 52px) * ${pow})` }} /><span>{pow > 0.03 ? Math.round(pow * 100) + '%' : tr('Kéo')}</span>
        </div>
      </div>
      <div className="pp-row">
        <button className="ball" aria-label={tr('Chọn điểm đánh')} onClick={() => setSpinOpen(true)}><i style={{ left: `${50 + spin[0] * 34}%`, top: `${50 - spin[1] * 34}%` }} /></button>
        <button aria-pressed={top} onClick={() => { setTop(!top); put({ top: !top }, true) }}>{top ? tr('Nhìn sau gậy') : tr('Nhìn từ trên')}</button>
        {h.hand && <button aria-pressed={!place} onClick={() => setPlace(!place)}>{place ? tr('Đặt xong, ngắm') : tr('Dời bi cái')}</button>}
      </div>
      {spinOpen && <div className="pp-spin">
        <h2>{tr('Điểm đánh vào bi cái')}</h2>
        <div className="big" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setS(e) }} onPointerMove={(e) => { if (e.buttons || e.pressure) setS(e) }}><i style={{ left: `${50 + spin[0] * 36}%`, top: `${50 - spin[1] * 36}%` }} /></div>
        <p>{spinText(spin)}</p>
        <div className="pp-row"><button onClick={() => { setSpin([0, 0]); put({ sx: 0, sy: 0 }) }}>{tr('Về giữa')}</button><button className="ok" onClick={() => setSpinOpen(false)}>{tr('Xong')}</button></div>
      </div>}
    </div>
  )
}
