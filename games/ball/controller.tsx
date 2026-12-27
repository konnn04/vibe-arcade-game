import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'

interface Hud { ball: boolean; team: boolean; t: number; col: string; score: [number, number]; left: number; gold: boolean; wind: number; heat: number; pen: number; phase: string; st: boolean; aim: [number, number] | null; ch: number }
const LAY = { move: MOVE, shoot: { ...FACE.right, s: 37, x: 21, y: 55 }, pass: { ...FACE.down, s: 35, x: 38, y: 22 }, run: { ...FACE.left, s: 26, x: 66, y: 48 } }, r2 = (v: number) => Math.round(v * 20) / 20
export default function BallPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, p: 0, s: 0, r: 0 }, send), c = h?.col ?? me.color, pen = h?.pen ?? -1, ball = !!h?.ball
  return (
    <PadArea id="ball" slots={LAY} className="bp" style={{ ['--c' as any]: c }}>
      <div className="bp-top"><b>{h ? `${h.score[0]} : ${h.score[1]}` : ''}</b>{h && pen < 0 && <span>{h.gold ? tr('Bàn thắng vàng') : `${Math.floor(h.left / 60)}:${String(h.left % 60).padStart(2, '0')}`}</span>}</div>
      {pen < 0 && <div className="bp-bars"><i style={{ ['--v' as any]: (h?.wind ?? 10) * 10 + '%' }}>{tr('Sức')}</i><i className={`hot ${h && h.heat >= 10 ? 'full' : ''}`} style={{ ['--v' as any]: (h?.heat ?? 0) * 10 + '%' }}>{tr(h && h.heat >= 10 ? 'Sút lửa!' : 'Lửa')}</i></div>}
      <Stick slot="move" label={tr(pen > 0 ? 'Chọn góc' : 'Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr(pen > 0 ? 'Góc' : 'Đi')}</Stick>
      {pen !== 2 && pen !== 0 && <PadButton slot="shoot" icon={ball || pen === 1 ? 'kick' : 'dash'} className="bp-s" label={tr('Sút hoặc xoạc')} onChange={(d) => inp.set({ s: d ? 1 : 0 }, true)}>{tr(ball || pen === 1 ? 'Sút' : 'Xoạc')}</PadButton>}
      {pen < 0 && <PadButton slot="pass" icon={ball ? 'toss' : 'hand'} className="bp-p" label={tr('Chuyền hoặc gọi bóng')} onChange={(d) => inp.set({ p: d ? 1 : 0 }, true)}>{tr(ball ? 'Chuyền' : h?.team ? 'Gọi bóng' : 'Đánh đầu')}</PadButton>}
      {pen < 0 && <PadButton slot="run" icon="bolt" className="bp-r" label={tr('Chạy nhanh')} onChange={(d) => inp.set({ r: d ? 1 : 0 }, true)}>{tr('Chạy')}</PadButton>}
      {pen > 0 && <div className="bp-goal"><b>{tr(pen === 1 ? 'Gạt chọn góc, giữ Sút lấy lực rồi thả' : 'Bạn bắt gôn: gạt hướng sẽ đổ người')}</b><div><u style={{ left: `${50 + (h!.aim?.[0] ?? 0) * 4.4}%`, bottom: `${10 + (h!.aim?.[1] ?? 0) * 7}%` }} /></div>{pen === 1 && <i style={{ ['--v' as any]: h!.ch * 10 + '%' }} />}</div>}
      {pen === 0 && <div className="bp-goal"><b>{tr('Chờ tới lượt bạn')}</b></div>}
      {h?.st && <div className="bp-out">{tr('Té rồi!')}</div>}
    </PadArea>
  )
}
