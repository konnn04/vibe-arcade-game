import { useEffect, useRef, useState } from 'react'
import { msg, tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import { Notice } from '@arcade/sdk/notice'
import './controller.css'
import './en'
import { def, shape } from './items'
import { GEAR } from './maps'

const SLOTS: Slots = { move: MOVE, grab: FACE.down, act: FACE.right, jump: FACE.up, flip: FACE.left }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const r2 = (v: number) => Math.round(v * 100) / 100

/** Điều cần để ý về món đang đứng gần. */
const notes = (it: any) => [it.plug ? tr('Đang cắm điện') : '', def(it.k).fr >= 0.5 ? tr('Dễ vỡ, đi từ từ') : '', it.hp >= 100 ? '' : tr('Còn {0}%', it.hp)].filter(Boolean).join(' · ')
/** Món đồ nhìn từ trên, chấm màu là người đang cầm, chấm viền trắng là bạn. */
function Plan({ item, players }: { item: any; players: ControllerProps['players'] }) {
  const s = shape(item.k, item.o), m = 0.3, c = def(item.k).col
  return (
    <svg className="mvp-plan" viewBox={`${-s.w / 2 - m} ${-s.d / 2 - m} ${s.w + m * 2} ${s.d + m * 2}`} aria-hidden>
      <g transform={`rotate(${(item.a * 180) / Math.PI})`}>
        {s.parts.map((p, i) => <rect key={i} x={p.x - p.w / 2} y={p.z - p.d / 2} width={p.w} height={p.d} rx={0.08} fill={c} />)}
        {item.grips.map((g: { p: number; x: number; z: number }) => <circle key={g.p} cx={g.x} cy={g.z} r={0.2} fill={players[g.p]?.color ?? '#fff'} stroke={g.p === item.me ? '#fff' : '#1b1530'} strokeWidth={g.p === item.me ? 0.1 : 0.05} />)}
      </g>
    </svg>
  )
}

export default function MoversPad({ send, hud: h, me, players }: ControllerProps<any>) {
  const inp = useInput({ mx: 0, my: 0, a: false, f: false, g: 0, ak: 0, j: 0, fk: 0, gr: 0 }, send)
  const [box, setBox] = useState<HTMLDivElement | null>(null), note = useRef<Notice | null>(null), was = useRef<any>(null)
  useEffect(() => { if (!box) return; note.current = new Notice(box, true); return () => { note.current?.dispose(); note.current = null } }, [box])
  useEffect(() => {
    const n = note.current, p = was.current; was.current = h; if (!n || !h) return
    const left = h.all - h.got
    if (h.phase === 'play') {
      if (h.mode === 'mini') n.goal(msg('{0} điểm', h.score), undefined, clock(h.left))
      else n.goal(msg(h.mode === 'movein' ? 'Còn {0} món phải bày' : 'Còn {0} món', left), h.got / (h.all || 1), h.mode === 'endless' || h.mode === 'duel' ? clock(h.left) : clock(h.time))
    } else if (h.phase === 'tie') n.goal('Ra xe buộc dây', h.tie)
    else n.goal(null)
    if (!p) return
    if (p.phase !== h.phase) {
      if (h.phase === 'play') { n.big('Bắt đầu!', 'Lại gần món đồ rồi bấm Cầm', { tone: 'gold' }); buzz(60) }
      else if (h.phase === 'tie') { n.big('Đủ đồ rồi!', 'Ra xe bấm Buộc dây', { tone: 'gold' }); buzz([40, 40, 40]) }
      else if (h.phase === 'drive') n.big('Xe lăn bánh!', 'Nhìn lên TV', { tone: 'good' })
      else if (h.phase === 'over') n.big('Xong chuyến này', 'Xem kết quả trên TV', { tone: 'info' })
    } else if (h.phase === 'play') {
      if (p.left > 30 && h.left <= 30 && h.mode !== 'mini') { n.big('Sắp hết giờ!', 'Món nhẹ khiêng trước', { tone: 'bad' }); buzz([60, 60, 60]) }
      if (h.got > p.got) n.toast(msg('Thêm một món lên xe, còn {0}', left), { tone: 'good' })
    }
    if (h.stun && !p.stun) buzz(120)
    if (h.hold && !p.hold) buzz(30)
  }, [h, box])
  const it = h?.item, short = it && it.have < it.need, holding = !!h?.hold
  const tap = (k: 'g' | 'j' | 'gr') => (d: boolean) => { if (d) inp.set({ [k]: inp.cur[k] + 1 }, true) }
  const act = (d: boolean) => inp.set(d ? { a: true, ak: inp.cur.ak + 1 } : { a: false }, true)
  const flip = (d: boolean) => inp.set(d ? { f: true, fk: inp.cur.fk + 1 } : { f: false }, true)
  const actText = h?.act ? tr(h.act) : holding ? tr(short ? 'Nặng quá' : 'Ném') : tr('Đập')
  return (
    <PadArea id="movers" slots={SLOTS} className="mvp" style={{ ['--c' as any]: me.color }}>
      <div ref={setBox} className="mvp-note" />
      {h && (h.phase === 'ready' || h.phase === 'play' || h.phase === 'tie') && (
        <div className={'mvp-card' + (it ? (short && holding ? ' short' : '') : ' none')}>
          {it ? <>
            <Plan item={it} players={players} />
            <div>
              <b>{tr(def(it.k).name)}</b>
              <span>{holding ? (short ? tr('Thiếu người: {0}/{1}, đang lê', Math.floor(it.have), it.need) : it.need > 1 ? tr('Đủ sức, cùng kéo một hướng') : tr('Đem ra xe tải')) : it.need > 1 ? tr('Cần {0} người', it.need) : tr('Một người khiêng được')}</span>
              <small>{notes(it)}</small>
            </div>
          </> : <div><b>{tr(h.phase === 'tie' ? 'Buộc dây cho chắc' : 'Tìm món có mũi tên vàng')}</b><span>{tr(h.phase === 'tie' ? 'Đứng cạnh thùng xe rồi bấm nhiều lần' : 'Lại gần rồi bấm Cầm')}</span></div>}
        </div>
      )}
      <Stick slot="move" label={tr(holding ? 'Kéo' : 'Đi')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)} />
      <PadButton slot="grab" icon="hand" label={tr(holding ? 'Thả' : 'Cầm')} onChange={tap('g')} className={it && !holding ? 'mvp-go' : ''}>{tr(holding ? 'Thả' : 'Cầm')}</PadButton>
      <PadButton slot="act" icon="bolt" label={actText} onChange={act} disabled={holding && !h?.act} className={h?.act === 'Rút phích' || h?.act === 'Buộc dây' ? 'mvp-go' : ''}>{actText}{h?.charge > 0 ? ` ${Math.round(h.charge * 100)}%` : ''}</PadButton>
      <PadButton slot="jump" icon="jump" label={tr('Nhảy')} onChange={tap('j')}>{tr('Nhảy')}</PadButton>
      <PadButton slot="flip" icon="dash" label={tr('Lật')} onChange={flip} disabled={!h?.flip}>{tr('Lật')}</PadButton>
      {h && h.kit > 0 && !holding && <button className="mvp-gear" onPointerDown={() => tap('gr')(true)}><b>{tr(GEAR[h.gear].name)}</b><small>{tr(GEAR[h.gear].tip)}</small></button>}
    </PadArea>
  )
}
