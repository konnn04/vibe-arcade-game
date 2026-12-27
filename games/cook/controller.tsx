import { tr, type ControllerProps } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { FACE, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { at, dishIco, icoOf } from './icon'
import { DISHES } from './maps'

interface Hud { gv: string; wv: string; h: { k: number; s: number; c: number[]; b: boolean } | null; ord: [number, number][]; score: number; foe: number; left: number; miss: number; team: number; st: number; phase: string }
const LAY = { move: MOVE, grab: { ...FACE.down, s: 38, x: 32, y: 24 }, work: { ...FACE.right, s: 33, x: 20, y: 62 }, dash: { ...FACE.left, s: 24, x: 64, y: 44 } }, r2 = (v: number) => Math.round(v * 20) / 20, Ck = ({ n, c = '' }: { n: number; c?: string }) => <i className={'ck ' + c} style={{ backgroundPosition: at(n) }} />
export default function CookPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, w: 0, g: 0, k: 0, d: 0 }, send), c = h?.team === 0 ? '#e8483a' : h?.team === 1 ? '#2f7fe8' : me.color
  return (
    <PadArea id="cook" slots={LAY} className="kp" style={{ ['--c' as any]: c }}>
      <div className="kp-top"><b>{h?.score ?? 0}{h && h.foe >= 0 ? ` : ${h.foe}` : ''}</b><span>{h ? (h.miss >= 0 ? tr('Còn {0} lần lỡ', h.miss) : `${Math.floor(h.left / 60)}:${String(h.left % 60).padStart(2, '0')}`) : ''}</span></div>
      <div className="kp-ord">{h?.ord.slice(0, 3).map(([d, v], i) => <div key={i} className={v < 3 ? 'low' : ''}><u style={{ ['--v' as any]: v * 10 + '%' }} /><Ck n={dishIco(d)} c="big" /><p>{DISHES[d].f.map((f) => <Ck key={f} n={f} />)}</p></div>)}</div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Đi')}</Stick>
      <PadButton slot="grab" icon="hand" className="kp-g" label={tr('Lấy hoặc đặt')} onChange={(d) => d && inp.set({ g: inp.cur.g + 1 }, true)}>{tr(h?.gv ?? 'Lấy')}</PadButton>
      <PadButton slot="work" icon="knife" className="kp-w" label={tr('Làm việc hoặc ném')} onChange={(d) => inp.set({ w: d ? 1 : 0, k: inp.cur.k + (d ? 1 : 0) }, true)}>{tr(h?.wv ?? 'Làm')}</PadButton>
      <PadButton slot="dash" icon="dash" className="kp-d" label={tr('Lướt')} onChange={(d) => d && inp.set({ d: inp.cur.d + 1 }, true)}>{tr('Lướt')}</PadButton>
      {h?.h && <div className={`kp-h ${h.h.b ? 'burn' : ''}`}><Ck n={icoOf(h.h.k)} c="big" />{h.h.c.length > 0 && <p>{h.h.c.map((k, i) => <Ck key={i} n={k} />)}</p>}</div>}
      {h && h.st > 0 && <div className="kp-out">{tr(h.st === 2 ? 'Rớt nước rồi, đang leo lên' : 'Choáng!')}</div>}
    </PadArea>
  )
}
