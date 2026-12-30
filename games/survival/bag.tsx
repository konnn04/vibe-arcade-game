import { useState } from 'react'
import { tr } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import { BOMBICON, GUNICON } from '../fps/icons'
import { GUNS, PISTOL } from '../fps/kit'
import { pad, XHAIR, XKIND, XSIZE } from '../fps/look'
import { AMMO, AMMOS, ARMOR, DRINK, FEED, FOG, KIT, MOLO, nameOf, PACK } from './items'
import { opt, saveOpt } from './look'
import type { Hud, Near } from './sim'

const PATH: Record<string, string> = {
  kit: 'M8 5V3.500A2 2 0 0 1 10 1.500h4a2 2 0 0 1 2 2V5h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2.200 0h3.600V3.700h-3.600zM10.500 9v2.500H8v3h2.500V17h3v-2.500H16v-3h-2.500V9z',
  drink: 'M7.500 1.500h9L18 4v16l-1.500 2.500h-9L6 20V4zM13 7l-4.500 6h3L11 17.500l4.500-6.200h-3z',
  armor: 'M7 2l2 1.500c.8 1.600 5.200 1.600 6 0L17 2l3.500 2v6.500l-1.700 1.700.7 8.800-7.500 2-7.500-2 .7-8.800-1.700-1.700V4z',
  pack: 'M8.500 4.500a3.500 3.500 0 0 1 7 0A5.500 5.500 0 0 1 19.500 10v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V10a5.500 5.500 0 0 1 4-5.500zm2-.4h3a1.500 1.500 0 0 0-3 0zM8 9v2h8V9zm-.5 5v5h9v-5h-3v1.500h-3V14z',
  ammo: 'M5 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM2.500 11.500h5v9h-5zM12 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM9.500 11.500h5v9h-5zM19 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM16.500 11.500h5v9h-5z',
}
const tint = (t: number) => t < ARMOR ? '#fff1cf' : t === ARMOR ? '#7cc8ff' : t === KIT ? '#7dffb9' : t === DRINK ? '#6ff1ff' : t === PACK ? '#cbe886' : t === MOLO ? '#ffa45c' : t === FOG ? '#d5dde4' : AMMOS[t - AMMO].color
export const Item = ({ t }: { t: number }) => t < ARMOR
  ? <svg className="sb-ico" viewBox="0 0 24 18" fill={tint(t)} aria-hidden><path d={GUNICON[t]} /></svg>
  : <svg className="sb-ico" viewBox="0 0 24 24" fill={tint(t)} aria-hidden><path fillRule="evenodd" d={t >= MOLO ? BOMBICON[t - MOLO] : PATH[t === ARMOR ? 'armor' : t === KIT ? 'kit' : t === DRINK ? 'drink' : t === PACK ? 'pack' : 'ammo']} /></svg>
export const BagIcon = () => <svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d={PATH.pack} /></svg>
const title = (t: number) => tr(t < ARMOR ? GUNS[t].name : nameOf(t))
type Do = (cmd: string) => void

/** Danh sách món quanh mình: chạm món nào lấy món đó. */
export function Around({ h, act, tall }: { h: Hud; act: Do; tall?: boolean }) {
  // Lúc đang chạy chỉ gợi ý món dùng được; mở túi mới thấy hết
  const mine = [h.g, h.alt], fits = (t: number) => t >= AMMO && t < PACK && mine.some((g) => g >= 0 && FEED[g] === t - AMMO)
  const list = tall ? h.near : h.near.filter(([, t, n]) => t < ARMOR ? !mine.includes(t) : t === ARMOR ? n > h.armor : t === PACK ? !h.pack : t < AMMO || t >= MOLO || fits(t))
  if (!list.length) return tall ? <p className="sb-none">{tr('Quanh đây không có gì')}</p> : null
  let last = -99
  return <div className={'sb-near' + (tall ? ' tall' : '')}>
    <button className="sb-all" onClick={() => { buzz(12); act('all') }}>{tr('Lấy đồ cần')}</button>
    <div className="sb-rows">{list.map((q: Near) => {
      const [id, t, n, who] = q, head = who !== last && who !== -1; last = who
      return [head && <small key={'h' + id}>{tr(who < -1 ? 'Thùng tiếp tế' : 'Hòm đồ')}</small>, <button key={id} className={fits(t) || t >= ARMOR && t < AMMO || t >= MOLO ? 'fit' : ''} aria-label={tr('Nhặt {0}', title(t))} onClick={() => { buzz(10); act('take ' + id) }}>
        <Item t={t} /><span>{title(t)}</span>{(t >= AMMO && t < PACK || t === ARMOR || n > 1 && t > ARMOR) && <b>{n}</b>}{t < ARMOR && <i style={{ background: AMMOS[FEED[t]].color }} />}
      </button>]
    })}</div>
  </div>
}
/** Túi đồ: bên trái là đồ quanh mình, bên phải là đồ đang mang. */
export function Bag({ h, act, use, close }: { h: Hud; act: Do; use(k: 'heal' | 'drink' | 'swap'): void; close(): void }) {
  const drop = (cmd: string) => { buzz(10); act('drop ' + cmd) }
  const guns: [string, number, number][] = [['g', h.g, h.mag], ['alt', h.alt, h.altMag]]
  return <div className="sb" role="dialog" aria-label={tr('Túi đồ')}>
    <header><h2>{tr('Túi đồ')}</h2><div className={'sb-load' + (h.load > h.room * .9 ? ' full' : '')}><i style={{ width: Math.min(100, h.load / h.room * 100) + '%' }} /><b>{h.load}/{h.room}</b></div><button className="sb-x" aria-label={tr('Đóng túi đồ')} onClick={close}>✕</button></header>
    <section><h3>{tr('Quanh đây')}</h3><Around h={h} act={act} tall /></section>
    <section><h3>{tr('Đang mang')}</h3><div className="sb-rows">
      {guns.map(([id, g, mag], k) => g >= 0 && <div key={id} className="sb-row gun"><Item t={g} /><span>{tr(GUNS[g].name)}<small style={{ color: AMMOS[FEED[g]].color }}>{mag} / {h.bag[FEED[g]]}</small></span>{k > 0 && <button onClick={() => { buzz(10); use('swap') }}>{tr('Cầm')}</button>}{g !== PISTOL && <button className="off" onClick={() => drop(id)}>{tr('Vứt')}</button>}</div>)}
      {h.kits > 0 && <div className="sb-row"><Item t={KIT} /><span>{tr('Hộp cứu thương')}</span><b>{h.kits}</b><button disabled={h.hp >= 100} onClick={() => { use('heal'); close() }}>{tr('Dùng')}</button><button className="off" onClick={() => drop('kit 1')}>{tr('Vứt')}</button></div>}
      {h.drinks > 0 && <div className="sb-row"><Item t={DRINK} /><span>{tr('Nước tăng lực')}</span><b>{h.drinks}</b><button onClick={() => { use('drink'); close() }}>{tr('Uống')}</button><button className="off" onClick={() => drop('drink 1')}>{tr('Vứt')}</button></div>}
      {h.bombs.map((n, k) => n > 0 && <div key={'m' + k} className="sb-row"><Item t={MOLO + k} /><span>{tr(nameOf(MOLO + k))}</span><b>{n}</b><button className="off" onClick={() => drop(k ? 'fog' : 'burn')}>{tr('Vứt')}</button></div>)}
      {h.bag.map((n, k) => n > 0 && <div key={k} className="sb-row"><Item t={AMMO + k} /><span>{tr(AMMOS[k].name)}</span><b>{n}</b><button className="off" onClick={() => drop(`a${k} ${AMMOS[k].pack}`)}>−{Math.min(n, AMMOS[k].pack)}</button><button className="off" onClick={() => drop(`a${k} 999`)}>{tr('Vứt hết')}</button></div>)}
      {h.armor > 0 && <div className="sb-row"><Item t={ARMOR} /><span>{tr('Giáp')}</span><b>{h.armor}</b><button className="off" onClick={() => drop('armor')}>{tr('Vứt')}</button></div>}
      {h.pack && <div className="sb-row"><Item t={PACK} /><span>{tr('Ba lô')}</span><b>+80</b><button className="off" onClick={() => drop('pack')}>{tr('Vứt')}</button></div>}
    </div></section>
  </div>
}
/** Hồng tâm người chơi tự chọn, dùng chung với Đấu Trường Sơn Màu. */
export const Cross = ({ hit, className = '' }: { hit?: boolean; className?: string }) => <div className={`sr-cross k-${pad.xs} ${hit ? 'hit' : ''} ${className}`} style={{ ['--k' as any]: pad.xk, ['--x' as any]: XHAIR[pad.xc] }}><i /><i /><i /><i /></div>

/** Chỉnh tâm ngắm, tốc độ xoay, nghiêng máy, cách bắn. Lưu trên điện thoại này. */
export function Setup({ gyro, close, redraw }: { gyro: boolean; close(): void; redraw(): void }) {
  const [tab, setTab] = useState(0)
  const set = (fn: () => void) => { fn(); pad.save(); saveOpt(); buzz(8); redraw() }
  const pickRow = (name: string, list: string[], now: number, put: (i: number) => void) => <div className="ss-row"><span>{tr(name)}</span><div>{list.map((n, i) => <button key={n} aria-pressed={now === i} onClick={() => set(() => put(i))}>{tr(n)}</button>)}</div></div>
  const slide = (name: string, v: number, put: (n: number) => void) => <label className="ss-row"><span>{tr(name)}</span><input type="range" min={1} max={10} step={1} value={v} onChange={(e) => { const n = Number(e.target.value); set(() => put(n)) }} /><b>{v}</b></label>
  const wantGyro = (i: number) => {
    opt.gyro = i
    // iPhone chỉ cho đọc cảm biến sau khi người dùng đồng ý ngay lúc chạm
    const D = (window as any).DeviceOrientationEvent; if (i && typeof D?.requestPermission === 'function') D.requestPermission().catch(() => {})
  }
  return <div className="sb ss" role="dialog" aria-label={tr('Cài đặt bắn súng')}>
    <header><nav>{['Tâm ngắm', 'Độ nhạy', 'Nghiêng máy', 'Cách bắn'].map((n, i) => <button key={n} aria-pressed={tab === i} onClick={() => setTab(i)}>{tr(n)}</button>)}</nav><button className="sb-x" aria-label={tr('Đóng cài đặt')} onClick={close}>✕</button></header>
    <div className="ss-body">
      {tab === 0 && <><div className="ss-view"><Cross /></div>
        {pickRow('Kiểu tâm', ['Chữ thập', 'Chấm', 'Vòng'], XKIND.indexOf(pad.xs), (i) => (pad.xs = XKIND[i]))}
        {pickRow('Cỡ tâm', ['Nhỏ', 'Vừa', 'Lớn'], XSIZE.indexOf(pad.xk), (i) => (pad.xk = XSIZE[i]))}
        <div className="ss-row"><span>{tr('Màu tâm')}</span><div>{XHAIR.map((c, i) => <button key={c} className="ss-dot" style={{ background: c }} aria-label={tr('Màu tâm {0}', i + 1)} aria-pressed={pad.xc === i} onClick={() => set(() => (pad.xc = i))} />)}</div></div></>}
      {tab === 1 && <>{slide('Tốc độ xoay', pad.sens, (n) => (pad.sens = n))}{slide('Khi đang ngắm', opt.ads, (n) => (opt.ads = n))}{pickRow('Vuốt lên thì', ['Nhìn lên', 'Nhìn xuống'], +opt.inv, (i) => (opt.inv = !!i))}{pickRow('Trợ ngắm', ['Tắt', 'Bật'], +opt.assist, (i) => (opt.assist = !!i))}</>}
      {tab === 2 && <>{gyro ? pickRow('Ngắm bằng nghiêng máy', ['Tắt', 'Khi đang ngắm', 'Luôn luôn'], opt.gyro, wantGyro) : <p className="sb-none">{tr('Trình duyệt này không cho đọc cảm biến nghiêng')}</p>}{gyro && slide('Độ nhạy nghiêng', opt.gk, (n) => (opt.gk = n))}</>}
      {tab === 3 && <>{pickRow('Giữ Bắn để mở ngắm', ['Tắt', 'Súng có ống ngắm', 'Mọi súng'], pad.hold, (i) => (pad.hold = i))}{pickRow('Tự bắn khi đúng tâm', ['Tắt', 'Bật'], +pad.auto, (i) => (pad.auto = !!i))}{pickRow('Tự nhặt đồ', ['Tắt', 'Đạn đúng súng', 'Đạn và đồ dùng'], opt.grab, (i) => (opt.grab = i))}</>}
    </div>
  </div>
}
