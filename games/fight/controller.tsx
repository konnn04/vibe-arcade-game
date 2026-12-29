import { useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { COMBOS, FIGHTERS, INPUT, SKINS, titleOf, type MoveId } from './moves'

interface Hud {
  phase: string; mode: string; c: number; ok: boolean; t: number; on: boolean; hp: number; layers: number; en: number; gm: number; stun: boolean; wins: number; goal: number; wait: number; floor: number; out: boolean
  sk: number; xp: number[]; picked: number; need: number; side: number; team: { c: number; hp: number; mine: boolean; on: boolean }[] | null; tag: number; as: number
  dummy: string; done: number[] | null; seq: MoveId[] | null; dmg: number; others: boolean
}
const LAY = { move: MOVE, l: FACE.left, h: FACE.down, g: FACE.right, s: FACE.up, t: { side: 'r', x: 86, y: 16, s: 19 }, duck: { side: 'r', x: 64, y: 12, s: 19 }, jump: { side: 'r', x: 64, y: 68, s: 20 } } satisfies Slots
const r2 = (v: number) => Math.round(v * 20) / 20
const DUMMY: [string, string][] = [['stand', 'Đứng yên'], ['crouch', 'Ngồi'], ['block', 'Đỡ đòn'], ['attack', 'Đánh trả'], ['jump', 'Nhảy'], ['bot', 'Đấu thật']]
const stepName = (c: number, id: MoveId) => tr(id === 'a' || id === 'b' || id === 'c' || id === 'sup' ? FIGHTERS[c].moves[id].name! : INPUT[id])

/** Bảng chiêu của con đang cầm. */
function Moves({ c, done, team, close }: { c: number; done: number[] | null; team: boolean; close(): void }) {
  const F = FIGHTERS[c]
  const rows: [string, string, string?][] = [
    ['Chiêu', F.moves.a.name!, F.moves.a.hold ? 'giữ để gồng' : ''], ['Tiến + Chiêu', F.moves.b.name!], ['Lùi + Chiêu', F.moves.c.name!], ['Xuống + Chiêu', F.moves.sup.name!, 'đầy nộ'],
    ['Đỡ + Chiêu', 'Chiêu cường hoá', 'nửa thanh nộ'], ['Chiêu lúc bị đánh', 'Thoát đòn', 'nửa thanh nộ'],
    ['Đấm ba lần', 'Đấm liền, cái cuối hất tung'], ['Đá', 'Đá mạnh'], ['Xuống + Đá', 'Quét chân', 'ngồi đỡ mới chặn'], ['Tiến + Đá', 'Bổ xuống', 'đứng đỡ mới chặn'], ['Đỡ + Đấm', 'Vật', 'bấm vật đúng lúc để thoát'],
    ['Đỡ đúng lúc', 'Đỡ chuẩn', 'không mòn thế đỡ'], ['Gạt hai lần', 'Lướt tới, lùi nhanh'], ['Gạt ngang khi đang ngã', 'Lăn dậy'],
    ...(team ? ([['Đổi', 'Đồng đội vào sân kèm cú đá'], ['Xuống + Đổi', 'Gọi đồng đội hỗ trợ']] as [string, string][]) : []),
  ]
  return (
    <div className="fc-sheet">
      <header><b>{tr(F.name)}</b><button onClick={close}>{tr('Đóng')}</button></header>
      <div className="fc-scroll">
        <p className="trait"><b>{tr(F.tname)}</b> {tr(F.tdesc)}</p>
        <dl>{rows.map(([k, v, note]) => <div key={k}><dt>{tr(k)}</dt><dd>{tr(v)}{note ? <small> ({tr(note)})</small> : null}</dd></div>)}</dl>
        <h3>{tr('Thử thách liên hoàn')}</h3>
        <ol>{COMBOS[c].map((list, k) => <li key={k} className={done?.includes(k) ? 'ok' : ''}>{list.map((id) => stepName(c, id)).join(' → ')}</li>)}</ol>
      </div>
    </div>
  )
}

export default function FightPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, g: false, sh: false, ax: 0, ay: 0, l: 0, h: 0, s: 0, t: 0, c: undefined as number | undefined, sk: undefined as number | undefined, ok: false, n: 0, cmd: '', cn: 0 }, send)
  const [sheet, setSheet] = useState<'' | 'moves' | 'train'>('')
  // Hướng của đòn chốt ngay lúc bấm: cần vừa thả ra chưa tới 0,13 giây vẫn tính là còn gạt
  const aim = useRef({ x: 0, y: 0, tx: 0, ty: 0 }), dir = () => { const a = aim.current, t = performance.now(), { mx, my } = inp.cur; return { ax: Math.abs(mx) > 0.45 || t - a.tx > 130 ? mx : a.x, ay: Math.abs(my) > 0.5 || t - a.ty > 130 ? my : a.y } }
  const tap = (k: 'l' | 'h' | 's' | 't') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1, ...dir() }, true)
  const cmd = (c: string) => { buzz(20); inp.set({ cmd: c, cn: (inp.cur.cn || Math.floor(Math.random() * 1e6)) + 1 }, true) }
  // Cần gạt và hai nút nhảy, ngồi cùng điều khiển một trục
  const v = useRef({ y: 0, up: false, dn: false }), axis = (p: Partial<typeof v.current>) => { if (Math.abs(inp.cur.my) > 0.5) Object.assign(aim.current, { y: inp.cur.my, ty: performance.now() }); Object.assign(v.current, p); inp.set({ my: v.current.up ? -1 : v.current.dn ? 1 : v.current.y }, true) }
  if (h?.phase === 'pick') {
    const F = FIGHTERS[h.c], bar = (v: number, a: number, b: number) => <i><u style={{ width: `${Math.round(clampPct((v - a) / (b - a)))}%` }} /></i>, team = h.mode === 'team'
    return (
      <div className="pad fc-pick" style={{ ['--c' as any]: me.color }}>
        <div className="fc-grid">{FIGHTERS.map((f, i) => <button key={i} disabled={h.ok} aria-pressed={h.c === i} onClick={() => { buzz(12); inp.set({ c: i, sk: 0 }, true) }}>{tr(f.name)}</button>)}</div>
        <div className="fc-info">
          <div><b>{tr(F.name)}</b> <small>{tr(titleOf(h.xp[h.c]))}</small><p>{tr(F.style)}</p></div>
          <dl><dt>{tr('Máu')}</dt><dd>{bar(F.hp, 90, 112)}</dd><dt>{tr('Tốc độ')}</dt><dd>{bar(F.sp, 4.4, 6.6)}</dd><dt>{tr('Sức mạnh')}</dt><dd>{bar(F.pow, 0.94, 1.12)}</dd></dl>
          <p className="mv"><b>{tr(F.tname)}:</b> {tr(F.tdesc)}</p>
          <p className="mv">{[F.moves.a, F.moves.b, F.moves.c, F.moves.sup].map((m) => tr(m.name!)).join(' · ')}</p>
          <div className="fc-skin">{SKINS.map(([need, name, col], i) => <button key={i} aria-label={tr(name)} aria-pressed={h.sk === i} disabled={h.ok || h.xp[h.c] < need} style={{ background: col || me.color }} onClick={() => { buzz(10); inp.set({ c: h.c, sk: i }, true) }}>{h.xp[h.c] < need ? need : ''}</button>)}</div>
          <button className="big" disabled={h.ok} onClick={() => { buzz(30); inp.set(team ? { c: h.c, n: h.picked + 1 } : { ok: true }, true) }}>{h.ok ? tr('Đợi mọi người…') : team ? tr('Lấy con {0}/{1} ({2})', h.picked + 1, h.need, h.t) : tr('Chọn ({0})', h.t)}</button></div>
      </div>
    )
  }
  const full = (h?.en ?? 0) >= 100, train = h?.mode === 'train', team = h?.mode === 'team', free = !!h?.stun && (h?.en ?? 0) >= 50
  const benched = team && h && !h.on && h.phase !== 'over' && h.team?.some((m) => m.mine && m.hp > 0)
  const idle = h && !h.on && !benched
  return (
    <PadArea id="fight" slots={LAY} className="fc" style={{ ['--c' as any]: me.color }}>
      <div className="fc-top"><span className="hp" style={{ backgroundSize: 100 / (h?.layers ?? 1) + '% 100%' }}><i style={{ width: `${h?.hp ?? 100}%` }} /></span><span className={`en ${full ? 'full' : ''}`}><i style={{ width: `${h?.en ?? 0}%` }} /></span><b>{h ? (h.mode === 'tower' ? tr('Tầng {0}', h.floor) : train ? tr('Luyện tập') : team ? tr('Đấu đội') : tr('Thắng {0}/{1}', h.wins, h.goal)) : ''}</b></div>
      {h && <div className="fc-tools">
        <button onClick={() => { buzz(10); setSheet('moves') }}>{tr('Bảng chiêu')}</button>
        {train && h.on && <button onClick={() => { buzz(10); setSheet('train') }}>{tr('Hình nộm')}</button>}
      </div>}
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { if (Math.abs(inp.cur.mx) > 0.45) Object.assign(aim.current, { x: inp.cur.mx, tx: performance.now() }); inp.set({ mx: r2(x) }); axis({ y: r2(y) }) }}>{tr('Lên: nhảy · Xuống: ngồi')}</Stick>
      <PadButton slot="duck" icon="dash" className="fc-dn" label={tr('Ngồi')} onChange={(d) => axis({ dn: d })}>{tr('Ngồi')}</PadButton>
      <PadButton slot="jump" icon="jump" className="fc-up" label={tr('Nhảy')} onChange={(d) => axis({ up: d })}>{tr('Nhảy')}</PadButton>
      <PadButton slot="g" icon="shield" className={`fc-g ${(h?.gm ?? 100) < 40 ? 'low' : ''}`} label={tr('Đỡ')} onChange={(d) => inp.set({ g: d }, true)}>{tr('Đỡ')}</PadButton>
      <PadButton slot="l" icon="fist" className="fc-l" label={tr('Đấm')} onChange={tap('l')}>{tr('Đấm')}</PadButton>
      <PadButton slot="h" icon="kick" className="fc-h" label={tr('Đá')} onChange={tap('h')}>{tr('Đá')}</PadButton>
      <PadButton slot="s" icon="star" className={`fc-s ${full || free ? 'full' : ''}`} label={tr('Chiêu')} disabled={(h?.en ?? 0) < 25} onChange={(d) => inp.set(d ? { s: inp.cur.s + 1, sh: true, ...dir() } : { sh: false }, true)}>{free ? tr('Thoát!') : full ? tr('Nộ!') : tr('Chiêu')}</PadButton>
      {team && <PadButton slot="t" icon="toss" className={`fc-t ${h!.tag ? 'cool' : ''}`} label={tr('Đổi')} onChange={tap('t')}>{h!.tag ? String(h!.tag) : tr('Đổi')}</PadButton>}
      {benched && <div className="fc-bench">
        <b>{tr('Đang ngồi ngoài')}</b>
        <ul>{h.team!.map((m, i) => <li key={i} className={`${m.on ? 'on' : ''} ${m.mine ? 'mine' : ''}`}><span>{tr(FIGHTERS[m.c].name)}</span><i><u style={{ width: `${m.hp}%` }} /></i></li>)}</ul>
        <div><button disabled={h.tag > 0} onPointerDown={() => { buzz(20); tap('t')(true) }}>{tr('Vào sân')}{h.tag > 0 ? ` ${h.tag}` : ''}</button>
          <button disabled={h.as > 0} onPointerDown={() => { buzz(20); tap('l')(true) }}>{tr('Hỗ trợ')}{h.as > 0 ? ` ${h.as}` : ''}</button></div>
      </div>}
      {idle && h.phase !== 'over' && <div className="fc-wait"><b>{h.out ? tr('Bạn đã bị hạ') : team ? tr('Thú của bạn đã gục') : h.wait <= 1 ? tr('Trận sau tới bạn') : tr('Còn {0} người trước bạn', h.wait - 1)}</b>{tr(h.out || team ? 'Cổ vũ đồng đội nào' : 'Xem màn hình để học chiêu đối thủ')}</div>}
      {h && sheet === 'moves' && <Moves c={h.c} done={h.done} team={team} close={() => setSheet('')} />}
      {h && train && sheet === 'train' && <div className="fc-sheet">
        <header><b>{tr('Hình nộm')}</b><button onClick={() => setSheet('')}>{tr('Đóng')}</button></header>
        <div className="fc-scroll">
          <div className="row">{DUMMY.map(([k, name]) => <button key={k} aria-pressed={h.dummy === k} onClick={() => { cmd('dummy:' + k); setSheet('') }}>{tr(name)}</button>)}</div>
          <h3>{tr('Đổi thú')}</h3>
          <div className="row">{FIGHTERS.map((f, i) => <button key={i} aria-pressed={h.c === i} onClick={() => { cmd('c:' + i); setSheet('') }}>{tr(f.name)}</button>)}</div>
          <div className="row end"><button onClick={() => { cmd('reset'); setSheet('') }}>{tr('Đặt lại')}</button>{h.others && <button onClick={() => { cmd('pass'); setSheet('') }}>{tr('Nhường lượt')}</button>}<button className="big" onClick={() => { cmd('end'); setSheet('') }}>{tr('Xong buổi tập')}</button></div>
        </div>
      </div>}
    </PadArea>
  )
}
const clampPct = (k: number) => Math.max(5, Math.min(100, k * 80 + 20))
