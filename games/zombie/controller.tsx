import { useRef, useState } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { AimButton, PadButton, Stick, useGyroAim, useInput } from '@arcade/sdk/controls'
import { GUN as AT, Ico, MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import { Toss } from '../fps/toss'
import { Bomb, GUNICON } from '../fps/icons'
import './controller.css'
import { ARMS, BOMBS, FLAME, PISTOL } from './guns'
import { PERK_IDS, PERKS, type Perk } from './perks'

interface Hud { pick: { seq: number; left: number; offers: { k: Perk; n: number }[] } | null; perks: Partial<Record<Perk, number>>; goal: Text | null; hp: number; st: 'up' | 'down' | 'dead'; g: number; mag: number; cap: number; res: number; alt: number; load: number; b: number[]; kit: number; heal: number; near: number; kills: number; phase: string; rev: number; bleed: number; pin: boolean }
const LAY = { move: MOVE, fire: AT.fire, nade: AT.b, load: AT.c, shove: AT.a, swap: AT.d, heal: { side: 'r', x: 86, y: 30, s: 19 }, take: { side: 'r', x: 62, y: 72, s: 21 } } satisfies Slots
const GunIco = ({ g }: { g: number }) => <svg className="pad-ico" viewBox="0 0 24 18" fill="currentColor" aria-hidden><path d={g === FLAME ? 'M2 9h13v3H2zM5 12h5v5H5zM16 11c1-4 3-4 3-8 4 4 5 8 2 11-3 1-5-1-5-3z' : GUNICON[g]} /></svg>
const r2 = (v: number) => Math.round(v * 100) / 100

export default function ZombiePad({ send, hud, options, caps }: ControllerProps<Hud>) {
  const tps = options.cam !== 'shared'
  const glass = options.cam === 'phone'
  const [gyro, setGyro] = useState(false)
  const inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, f: 0, n: 0, k: 0, r: 0, s: 0, h: 0, e: 0, p: 0, gy: 0, gp: 0, u: '' }, send)
  const acc = useRef({ y: 0, p: 0 })
  useGyroAim(gyro && tps, (y, p) => { acc.current.y += y * 1.5; acc.current.p += p * 1.3; inp.set({ gy: Math.round(acc.current.y * 1e4) / 1e4, gp: Math.round(acc.current.p * 1e4) / 1e4 }) })
  const tap = (k: 'r' | 's' | 'h' | 'e' | 'p') => (d: boolean) => { if (d) inp.set({ [k]: inp.cur[k] + 1 }, true) }
  const g = hud?.g ?? PISTOL
  return (
    <PadArea id={tps ? 'zombie' : 'zombie-top'} slots={LAY} className={`zc ${glass ? 'glass' : ''}`}>
      <div className="zc-info">
        <div className={`zc-hp ${(hud?.hp ?? 100) < 35 ? 'low' : ''}`}><i style={{ width: `${hud?.hp ?? 100}%` }} /></div>
        <div className="zc-gun"><GunIco g={g} /><b>{hud?.mag ?? 0}</b><small>/{g === PISTOL ? '∞' : hud?.res ?? 0}</small><span>{tr(ARMS[g].name)}</span></div>
        {hud?.goal && !glass && <p className="zc-goal">{tr(hud.goal)}</p>}
      </div>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      {tps && <Stick className="zc-look" label={tr('Ngắm')} onMove={(x, y) => inp.set({ ax: r2(x), ay: r2(y) }, !x && !y)}>{tr('Vuốt chỗ trống để nhìn quanh')}</Stick>}
      <AimButton slot="fire" icon="aim" label={tr('Bắn')} onAim={(x, y, on) => inp.set({ ax: r2(tps ? x * 0.7 : x), ay: r2(tps ? y * 0.7 : y), f: on ? 1 : 0 }, true)}>{tr('Bắn')}</AimButton>
      <Toss slot="nade" onThrow={(k) => inp.set({ k, n: inp.cur.n + 1 }, true)} items={[{ name: tr(BOMBS[0]), n: hud?.b[0] ?? 0, icon: <Ico n="nade" />, hue: '#5f8a3a' }, { name: tr(BOMBS[1]), n: hud?.b[1] ?? 0, icon: <Bomb k={0} />, hue: '#e0521c' }, { name: tr(BOMBS[2]), n: hud?.b[2] ?? 0, icon: <Bomb k={1} />, hue: '#66727e' }]} />
      <PadButton slot="shove" icon="hand" label={tr('Xô')} onChange={tap('p')}>{tr('Xô')}</PadButton>
      <PadButton slot="load" className="zc-load" label={tr('Nạp đạn')} disabled={!hud || hud.mag >= hud.cap || (g !== PISTOL && !hud.res)} onChange={tap('r')}><span className="zc-ico"><svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500" /></svg></span>{hud && hud.load > 0 && hud.load < 1 && <i className="zc-fill" style={{ height: hud.load * 100 + '%' }} />}</PadButton>
      {hud && hud.alt >= 0 && <PadButton slot="swap" label={tr('Đổi súng')} onChange={tap('s')}><span className="zc-ico"><GunIco g={hud.alt} /></span></PadButton>}
      {hud && hud.kit > 0 && <PadButton slot="heal" className="zc-heal" label={tr('Băng bó')} disabled={hud.hp >= 95 && !hud.heal} onChange={tap('h')}><span className="zc-ico"><svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" /></svg></span><em>{hud.kit}</em>{hud.heal > 0 && <i className="zc-fill" style={{ height: hud.heal * 100 + '%' }} />}</PadButton>}
      {hud && hud.near >= 0 && <PadButton slot="take" className="zc-take" label={tr('Lấy {0}', tr(ARMS[hud.near].name))} onChange={tap('e')}><span className="zc-ico"><GunIco g={hud.near} /></span><small>{tr('Lấy')}</small></PadButton>}
      {tps && caps.gyro && <button className="zc-gyro" aria-pressed={gyro} onClick={() => setGyro(!gyro)}>{tr(gyro ? 'Tắt ngắm nghiêng' : 'Ngắm bằng nghiêng')}</button>}
      {hud?.pick && <div className="zc-pick">
        <header><h2>{tr('Chọn một kỹ năng')}</h2><span>{tr('{0} giây', Math.max(0, hud.pick.left))}</span></header>
        <div>{hud.pick.offers.map(({ k, n }) => <button key={k} onClick={() => inp.set({ u: `${hud.pick!.seq}:${k}`, mx: 0, my: 0, ax: 0, ay: 0 }, true)}><b>{tr(PERKS[k].name)}</b><small>{tr(PERKS[k].note)}</small><i>{Array.from({ length: PERKS[k].max }, (_, i) => <u key={i} className={i < n ? 'on' : i === n ? 'new' : ''} />)}</i></button>)}</div>
        <footer>{PERK_IDS.filter((k) => hud.perks[k]).map((k) => <span key={k}>{tr(PERKS[k].name)}{hud.perks[k]! > 1 ? ` ×${hud.perks[k]}` : ''}</span>)}</footer>
      </div>}
      {hud?.pin && hud.st === 'up' && <div className="zc-down"><b>{tr('Bị vồ!')}</b>{tr('Gọi đồng đội bắn nó, chơi một mình thì bấm Xô liên tục')}</div>}
      {hud?.st === 'down' && <div className="zc-down"><b>{tr('Bạn đã gục!')}</b>{hud.rev > 0 ? tr('Đang được cứu…') : tr('Gọi đồng đội tới cứu, còn {0} giây', hud.bleed)}</div>}
      {hud?.st === 'dead' && <div className="zc-down"><b>{tr('Chờ hồi sinh')}</b>{tr('Đồng đội xong việc đang làm là bạn đứng dậy.')}</div>}
    </PadArea>
  )
}
