import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea } from '@arcade/sdk/layout'
import { useRef, useState } from 'react'
import './controller.css'
import { SPECIAL } from './data'

interface Hud { bench: number; sport: 'bad' | 'pic' | 'vol'; t: number; col: string; sc: [number, number]; phase: string; srv: boolean; tc: number; near: boolean; own: boolean; en: number; arm: boolean; slot: number; as: boolean; tr: [number, number, number] | null; fast: boolean }
type B = 'a' | 'b' | 'c' | 'd'
const LAY = { move: MOVE, b: { side: 'r', x: 20, y: 47, s: 35 }, a: { side: 'r', x: 55, y: 20, s: 32 }, c: { side: 'r', x: 89, y: 18, s: 26 }, d: { side: 'r', x: 58, y: 58, s: 27 }, e: { side: 'r', x: 26, y: 84, s: 25 }, as: { side: 'l', x: 15, y: 87, s: 20 } } as const, r2 = (v: number) => Math.round(v * 20) / 20
/** Tên và hình trên nút theo môn và tình huống. */
function names(h: Hud | null): Record<B, [string, string]> {
  const s = h?.sport ?? 'bad', v = !!h?.srv
  if (s === 'bad') return v ? { a: ['Giao cao', 'toss'], b: ['Giao cao', 'toss'], c: ['Giao ngắn', 'hand'], d: ['Giao nhanh', 'dash'] } : { a: ['Phông', 'toss'], b: ['Đập', 'bolt'], c: ['Bỏ nhỏ', 'hand'], d: ['Tạt', 'dash'] }
  if (s === 'pic') return v ? { a: ['Giao sâu', 'dash'], b: ['Giao sâu', 'dash'], c: ['Giao bổng', 'toss'], d: ['Giao bổng', 'toss'] } : { a: ['Drive', 'dash'], b: ['Đập', 'bolt'], c: ['Dink', 'hand'], d: ['Lob', 'toss'] }
  if (v) return { a: ['Giao bay', 'toss'], b: ['Nhảy giao', 'bolt'], c: ['Giao bay', 'toss'], d: ['Giao bay', 'toss'] }
  return { a: [h?.tc === 1 ? 'Chuyền' : h?.tc === 2 ? 'Đẩy sâu' : 'Đỡ', 'hand'], b: ['Đập', 'bolt'], c: ['Bỏ nhỏ', 'toss'], d: [h?.tc === -1 && h.near ? 'Chắn' : 'Nhào', h?.tc === -1 && h.near ? 'shield' : 'dash'] }
}
export default function NetPad({ send, hud: h, me, options }: ControllerProps<Hud>) {
  const [as, setAs] = useState(options.help !== 'off'), inp = useInput({ x: 0, y: 0, b: '', e: 0, as }, send), held = useRef<B[]>([]), N = names(h), press = (k: B) => (d: boolean) => { held.current = held.current.filter((q) => q !== k); if (d) held.current.push(k); inp.set({ b: held.current[held.current.length - 1] ?? '' }, true) }
  if (h && h.bench > 0) return <div className="pad np np-bench" style={{ ['--c' as any]: h.col }}><b>{h.sc[0]} : {h.sc[1]}</b><p>{tr('Bạn đang nghỉ, chờ thay người')}</p><p>{tr('Thứ tự vào sân: {0}', h.bench)}</p></div>
  const sp = SPECIAL[(h?.slot ?? me.slot) % 8], full = (h?.en ?? 0) >= 20, say = !h ? '' : h.srv ? 'Bạn giao! Giữ nút, thả ở vùng vàng' : h.phase === 'rally' && h.own ? 'Bóng của bạn!' : ''
  return (
    <PadArea id="net" slots={LAY as any} className="np" style={{ ['--c' as any]: h?.col ?? me.color }}>
      <div className="np-top"><b>{h ? (h.tr ? h.tr[0] : `${h.sc[0]} : ${h.sc[1]}`) : ''}</b><span className={say ? 'on' : ''}>{tr(say || (h?.fast ? 'Đang bứt tốc!' : h?.arm ? 'Chiêu đã sẵn, đánh cú kế tiếp!' : ''))}</span></div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ x: r2(x), y: r2(y) }, !x && !y)}>{tr('Đi và chọn góc')}</Stick>
      {(['a', 'b', 'c', 'd'] as B[]).map((k) => <PadButton key={k} slot={k} icon={N[k][1]} className={'np-' + k} label={{ a: 'A', b: 'B', c: 'C', d: 'D' }[k]} onChange={press(k)}>{tr(N[k][0])}</PadButton>)}
      <PadButton slot="e" icon="star" className={`np-e ${full ? 'full' : ''} ${h?.arm ? 'arm' : ''}`} style={{ ['--v' as any]: (h?.en ?? 0) * 5 + '%' }} label={tr('Chiêu')} onChange={(d) => inp.set({ e: d ? 1 : 0 }, true)}>{tr(full || h?.arm ? sp.n : 'Chiêu')}</PadButton>
      <PadButton slot="as" className={`np-as ${as ? 'on' : ''}`} label={tr('Tự chạy')} onChange={(d) => { if (d) { setAs(!as); inp.set({ as: !as }, true) } }}>{tr('Tự chạy')}<br />{tr(as ? 'Bật' : 'Tắt')}</PadButton>
    </PadArea>
  )
}
