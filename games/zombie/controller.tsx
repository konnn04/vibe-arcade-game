import { useRef, useState } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useGyroAim, useInput } from '@arcade/sdk/controls'
import { GUN as AT, MOVE, PadArea } from '@arcade/sdk/layout'
import './controller.css'
import { PERK_IDS, PERKS, type Perk } from './perks'

const GUN = { pistol: 'Súng lục', smg: 'Tiểu liên', shotgun: 'Súng săn', rocket: 'Phóng lựu', rifle: 'Súng trường', flame: 'Súng phun lửa' }
interface Hud { pick: { seq: number; left: number; offers: { k: Perk; n: number }[] } | null; perks: Partial<Record<Perk, number>>; goal: Text | null; hp: number; st: 'up' | 'down' | 'dead'; wep: keyof typeof GUN; ammo: number; nades: number; kills: number; wave: number; waves: number; phase: string; rev: number; bleed: number }
const LAY = { move: MOVE, fire: AT.fire, nade: AT.b }
const r2 = (v: number) => Math.round(v * 100) / 100

export default function ZombiePad({ send, hud, options, caps }: ControllerProps<Hud>) {
  const tps = options.cam !== 'shared'
  const glass = options.cam === 'phone'
  const [gyro, setGyro] = useState(false)
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, f: 0, n: 0, gy: 0, gp: 0, u: '' }, send)
  const acc = useRef({ y: 0, p: 0 })
  useGyroAim(gyro && tps, (y, p) => { acc.current.y += y * 1.5; acc.current.p += p * 1.3; inp.set({ gy: Math.round(acc.current.y * 1e4) / 1e4, gp: Math.round(acc.current.p * 1e4) / 1e4 }) })
  return (
    <PadArea id={tps ? 'zombie' : 'zombie-top'} slots={LAY} className={`zc ${glass ? 'glass' : ''}`}>
      <div className="zc-info">
        <div className={`zc-hp ${(hud?.hp ?? 100) < 35 ? 'low' : ''}`}><i style={{ width: `${hud?.hp ?? 100}%` }} /></div>
        {tr(GUN[hud?.wep ?? 'pistol'])} {!hud || hud.wep === 'pistol' ? '∞' : hud.ammo} · {tr('{0} hạ', hud?.kills ?? 0)}
        {hud?.goal && !glass && <p className="zc-goal">{tr(hud.goal)}</p>}
      </div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      {tps && <Stick className="zc-look" label={tr('Ngắm')} onMove={(x, y) => inp.set({ ax: r2(x), ay: r2(y) }, !x && !y)}>{tr('Vuốt chỗ trống để nhìn quanh')}</Stick>}
      <AimButton slot="fire" icon="aim" label={tr('Bắn')} onAim={(x, y, on) => inp.set({ ax: r2(tps ? x * 0.7 : x), ay: r2(tps ? y * 0.7 : y), f: on ? 1 : 0 }, true)}>{tr('Bắn')}</AimButton>
      <PadButton slot="nade" icon="nade" className="zc-nade" label={tr('Lựu đạn')} disabled={!hud?.nades} onChange={(d) => d && inp.set({ n: inp.cur.n + 1 }, true)}>×{hud?.nades ?? 0}</PadButton>
      {tps && caps.gyro && <button className="zc-gyro" aria-pressed={gyro} onClick={() => setGyro(!gyro)}>{tr(gyro ? 'Tắt ngắm nghiêng' : 'Ngắm bằng nghiêng')}</button>}
      {hud?.pick && <div className="zc-pick">
        <header><h2>{tr('Chọn một kỹ năng')}</h2><span>{tr('{0} giây', Math.max(0, hud.pick.left))}</span></header>
        <div>{hud.pick.offers.map(({ k, n }) => <button key={k} onClick={() => inp.set({ u: `${hud.pick!.seq}:${k}`, mx: 0, my: 0, ax: 0, ay: 0 }, true)}><b>{tr(PERKS[k].name)}</b><small>{tr(PERKS[k].note)}</small><i>{Array.from({ length: PERKS[k].max }, (_, i) => <u key={i} className={i < n ? 'on' : i === n ? 'new' : ''} />)}</i></button>)}</div>
        <footer>{PERK_IDS.filter((k) => hud.perks[k]).map((k) => <span key={k}>{tr(PERKS[k].name)}{hud.perks[k]! > 1 ? ` ×${hud.perks[k]}` : ''}</span>)}</footer>
      </div>}
      {hud?.st === 'down' && <div className="zc-down"><b>{tr('Bạn đã gục!')}</b>{hud.rev > 0 ? tr('Đang được cứu…') : tr('Gọi đồng đội tới cứu, còn {0} giây', hud.bleed)}</div>}
      {hud?.st === 'dead' && <div className="zc-down"><b>{tr('Chờ đợt sau')}</b>{tr('Đồng đội qua đợt này là bạn hồi sinh.')}</div>}
    </PadArea>
  )
}
