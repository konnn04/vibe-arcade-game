import { useEffect, useRef, useState } from 'react'
import { tr } from '@arcade/sdk'
import { buzz, PadButton } from '@arcade/sdk/controls'
import { useSlot } from '@arcade/sdk/layout'
import { BOMBICON } from '../fps/icons'
import { GUNICON, GUNS, PISTOL } from './guns'
import { pad, XHAIR, XKIND, XSIZE } from '../fps/look'
import { AMMO, AMMOS, ARMOR, DRINK, FEED, FOG, KIT, MELEE, MOLO, nameOf, PACK, PAN, PARTS, PLATE, SIGHT, SLOTS, TILE } from './items'
import { HANDICON } from './arms'
import { opt, saveOpt } from './look'
import type { Hud, Near } from './sim'

const PATH: Record<string, string> = {
  kit: 'M8 5V3.500A2 2 0 0 1 10 1.500h4a2 2 0 0 1 2 2V5h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2.200 0h3.600V3.700h-3.600zM10.500 9v2.500H8v3h2.500V17h3v-2.500H16v-3h-2.500V9z',
  drink: 'M7.500 1.500h9L18 4v16l-1.500 2.500h-9L6 20V4zM13 7l-4.500 6h3L11 17.500l4.500-6.200h-3z',
  armor: 'M7 2l2 1.500c.8 1.600 5.200 1.600 6 0L17 2l3.500 2v6.500l-1.700 1.700.7 8.800-7.500 2-7.500-2 .7-8.800-1.700-1.700V4z',
  plate: 'M6 2h12l3 4v10l-6.500 6h-5L3 16V6zm1 2.500L5.500 7v8l5 4.500h3l5-4.500V7L17 4.500zM8 8h8v2.200H8zm0 4h8v2.200H8z',
  pack: 'M8.500 4.500a3.500 3.500 0 0 1 7 0A5.500 5.500 0 0 1 19.500 10v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V10a5.500 5.500 0 0 1 4-5.500zm2-.4h3a1.500 1.500 0 0 0-3 0zM8 9v2h8V9zm-.5 5v5h9v-5h-3v1.500h-3V14z',
  ammo: 'M5 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM2.500 11.500h5v9h-5zM12 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM9.500 11.500h5v9h-5zM19 3.500c1.600 1.300 2.500 3 2.500 5V10h-5V8.500c0-2 .9-3.700 2.500-5zM16.500 11.500h5v9h-5z',
}
const tint = (t: number) => t < ARMOR ? '#fff1cf' : t === ARMOR || t === PLATE ? '#7cc8ff' : t === KIT ? '#7dffb9' : t === DRINK ? '#6ff1ff' : t === PACK ? '#cbe886' : t === MOLO ? '#ffa45c' : t === FOG ? '#d5dde4' : t >= SIGHT ? '#ffb3e4' : t >= PAN ? '#f0bd86' : AMMOS[t - AMMO].color
export const Item = ({ t }: { t: number }) => t < ARMOR
  ? <svg className="sb-ico" viewBox="0 0 24 18" fill={tint(t)} aria-hidden><path d={GUNICON[t]} /></svg>
  : t >= PAN ? <svg className="sb-ico" viewBox="0 0 24 18" fill={tint(t)} aria-hidden><path fillRule="evenodd" d={HANDICON[t - PAN + 1]} /></svg>
  : <svg className="sb-ico" viewBox="0 0 24 24" fill={tint(t)} aria-hidden><path fillRule="evenodd" d={t >= MOLO ? BOMBICON[t - MOLO] : PATH[t === ARMOR ? 'armor' : t === PLATE ? 'plate' : t === KIT ? 'kit' : t === DRINK ? 'drink' : t === PACK ? 'pack' : 'ammo']} /></svg>
/** Còn khẩu nào chưa gắn phụ kiện loại này không. */
const lacks = (h: Hud, t: number) => !(h.at & 1 << t - SIGHT) || h.alt >= 0 && !(h.altAt & 1 << t - SIGHT)
/**
 * Một nút cho thuốc, nước và túi đồ: chạm mở ba ô để chọn, giữ thì dùng ngay món đang cần.
 * Đang dùng dở thì chạm để ngừng.
 */
export function Quick({ h, use, open }: { h: Hud; use(k: 'heal' | 'drink'): void; open(): void }) {
  const at = useSlot('bag'), [show, setShow] = useState(false), timer = useRef(0), held = useRef(false), busy = h.using === 'kit' || h.using === 'drink'
  const best = h.kits && h.hp < 75 ? 'heal' : h.drinks && h.boost < 6 ? 'drink' : h.kits && h.hp < 100 ? 'heal' : null
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { if (!show) return; const t = window.setTimeout(() => setShow(false), 3500); return () => clearTimeout(t) }, [show])
  const press = (d: boolean) => {
    clearTimeout(timer.current)
    if (d) { held.current = false; if (busy) { held.current = true; setShow(false); use(h.using === 'kit' ? 'heal' : 'drink') } else timer.current = window.setTimeout(() => { held.current = true; if (best) { buzz(16); setShow(false); use(best) } else setShow(true) }, 340) }
    else if (!held.current) setShow(!show)
  }
  const need = !busy && !!h.kits && h.hp < 50, pick = (fn: () => void) => () => { buzz(12); setShow(false); fn() }
  return <>
    <PadButton slot="bag" className={'round sr-quick' + (show || h.load > h.room * .9 ? ' sr-gold' : need ? ' need' : '')} label={tr(busy ? 'Ngừng' : 'Thuốc, nước, túi đồ')} onChange={press}>
      <svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d={PATH[busy ? h.using : need ? 'kit' : 'pack']} /></svg>
      {busy ? <svg className="sr-ring" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="18.500" pathLength="100" strokeDasharray={`${h.progress * 100} 100`} /></svg> : h.kits + h.drinks > 0 && <i className="sr-two">{h.kits > 0 && <b style={{ background: '#18b887' }}>{h.kits}</b>}{h.drinks > 0 && <b style={{ background: '#1494a8' }}>{h.drinks}</b>}</i>}
    </PadButton>
    {show && at && !at.edit && <div className="sr-fan" style={{ left: Math.max(118, Math.min(at.W - 118, at.x)), top: at.y - at.d / 2 - 8 }}>
      <button disabled={!h.kits || h.hp >= 100} aria-label={tr('Dùng hộp cứu thương')} onClick={pick(() => use('heal'))}><Item t={KIT} /><span>{tr('Cứu thương')}</span><b>{h.kits}</b></button>
      <button disabled={!h.drinks} aria-label={tr('Uống nước tăng lực')} onClick={pick(() => use('drink'))}><Item t={DRINK} /><span>{tr('Uống nước')}</span><b>{h.drinks}</b></button>
      <button aria-label={tr('Mở túi đồ')} onClick={pick(open)}><Item t={PACK} /><span>{tr('Túi đồ')}</span></button>
    </div>}
  </>
}
/** Ba ô vũ khí: hai súng và ô phụ (tay không hoặc đồ đánh gần). */
export function Weapons({ h, act }: { h: Hud; act: Do }) {
  const one = h.flip ? h.alt : h.g, two = h.flip ? h.g : h.alt, now = h.fist ? 2 : +h.flip
  const gun = (g: number, k: number) => { const on = now === k; return <button key={k} className={on ? 'on' : ''} disabled={g < 0} aria-pressed={on} aria-label={g < 0 ? tr('Ô súng trống') : tr(GUNS[g].name)} onPointerDown={() => { if (!on) { buzz(10); act('hold ' + k) } }}>
    {g >= 0 && <svg viewBox="0 0 24 18" fill="currentColor" aria-hidden><path d={GUNICON[g]} /></svg>}{on && <span><b className={h.mag ? '' : 'dry'}>{h.mag}</b><i style={{ color: AMMOS[FEED[g]].color }}>{h.ammo}</i></span>}
  </button> }
  return <div className="sr-arms">{one >= 0 && gun(one, 0)}{two >= 0 && gun(two, 1)}<button className={now === 2 ? 'on' : ''} aria-pressed={now === 2} aria-label={tr(MELEE[h.mel].name)} onPointerDown={() => { buzz(10); act('hold ' + (now === 2 ? +h.flip : 2)) }}><svg viewBox="0 0 24 18" fill="currentColor" aria-hidden><path fillRule="evenodd" d={HANDICON[h.mel]} /></svg></button></div>
}
const title = (t: number) => tr(t < ARMOR ? GUNS[t].name : nameOf(t))
type Do = (cmd: string) => void

/** Danh sách món quanh mình: chạm món nào lấy món đó. */
export function Around({ h, act, tall }: { h: Hud; act: Do; tall?: boolean }) {
  // Lúc đang chạy chỉ gợi ý món dùng được; mở túi mới thấy hết
  const mine = [h.g, h.alt], fits = (t: number) => t >= AMMO && t < PACK && mine.some((g) => g >= 0 && FEED[g] === t - AMMO)
  const list = tall ? h.near : h.near.filter(([, t, n]) => t < ARMOR ? !mine.includes(t) : t === ARMOR ? n > h.slots : t >= SIGHT ? lacks(h, t) : t >= PAN ? h.mel !== t - PAN + 1 : t === PACK ? !h.pack : t < AMMO || t >= MOLO || fits(t))
  if (!list.length) return tall ? <p className="sb-none">{tr('Quanh đây không có gì')}</p> : null
  let last = -99
  return <div className={'sb-near' + (tall ? ' tall' : '')}>
    <button className="sb-all" onClick={() => { buzz(12); act('all') }}>{tr('Lấy đồ cần')}</button>
    <div className="sb-rows">{list.map((q: Near) => {
      const [id, t, n, who] = q, head = who !== last && who !== -1; last = who
      return [head && <small key={'h' + id}>{tr(who < -1 ? 'Thùng tiếp tế' : 'Hòm đồ')}</small>, <button key={id} className={fits(t) || t >= ARMOR && t < AMMO || t >= MOLO ? 'fit' : ''} aria-label={tr('Nhặt {0}', title(t))} onClick={() => { buzz(10); act('take ' + id) }}>
        <Item t={t} /><span>{title(t)}</span>{t === ARMOR ? <b>{tr('{0} ngăn', n)}</b> : (t >= AMMO && t < PACK || n > 1 && t > ARMOR) && <b>{n}</b>}{t < ARMOR && <i style={{ background: AMMOS[FEED[t]].color }} />}
      </button>]
    })}</div>
  </div>
}
/** Các ngăn giáp: ngăn nào còn bao nhiêu thì đầy bấy nhiêu. */
export const Tiles = ({ h }: { h: Hud }) => <i className="sr-tiles" aria-hidden>{Array.from({ length: h.slots }, (_, k) => <u key={k}><s style={{ width: Math.max(0, Math.min(1, h.armor / TILE - k)) * 100 + '%' }} /></u>)}</i>
/** Nút thay giáp: chạm để nhét mảnh giáp vào áo, đang nhét chạm lại để ngừng. */
export function Vest({ h, use }: { h: Hud; use(): void }) {
  const on = h.using === 'plate', gap = h.armor < h.slots * TILE - .5
  return <PadButton slot="vest" className={'round sr-vest' + (on ? ' sr-gold' : gap && h.plates ? h.armor < TILE ? ' need' : '' : ' sr-off')} label={tr(on ? 'Ngừng' : 'Thay giáp')} onChange={(d) => { if (d) { buzz(10); use() } }}>
    <svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d={PATH.plate} /></svg>
    {on && <svg className="sr-ring" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="18.500" pathLength="100" strokeDasharray={`${h.progress * 100} 100`} /></svg>}
    <i className="sr-two"><b style={{ background: h.plates ? '#2f7fd0' : '#6a7480' }}>{h.plates}</b></i>
  </PadButton>
}
/** Túi đồ: bên trái là đồ quanh mình, bên phải là đồ đang mang, xếp ô. Chạm một ô để hiện nút dùng hoặc vứt. */
export function Bag({ h, act, use, close }: { h: Hud; act: Do; use(k: 'heal' | 'drink' | 'plate'): void; close(): void }) {
  const [sel, pick] = useState('')
  const drop = (cmd: string) => { buzz(10); act('drop ' + cmd) }
  const guns: [string, number, number, number][] = [['g', h.g, h.mag, h.at], ['alt', h.alt, h.altMag, h.altAt]]
  /** id, loại, số lượng, chữ nút dùng, bấm dùng, lệnh vứt một phần, lệnh vứt hết. */
  type Cell = { id: string; t: number; n?: string | number; use?: string; go?: () => void; one?: [string, string]; all?: string }
  const cells = ([
    { id: 'plate', t: PLATE, n: h.plates, use: h.armor < h.slots * TILE - .5 ? 'Lắp' : undefined, go: () => { use('plate'); close() }, one: ['1', 'plate 1'], all: 'plate 99' },
    { id: 'kit', t: KIT, n: h.kits, use: h.hp < 100 ? 'Dùng' : undefined, go: () => { use('heal'); close() }, one: ['1', 'kit 1'], all: 'kit 99' },
    { id: 'drink', t: DRINK, n: h.drinks, use: 'Uống', go: () => { use('drink'); close() }, one: ['1', 'drink 1'], all: 'drink 99' },
    ...h.bombs.map((n, k) => ({ id: 'm' + k, t: MOLO + k, n, one: ['1', k ? 'fog' : 'burn'] as [string, string] })),
    ...h.bag.map((n, k) => ({ id: 'a' + k, t: AMMO + k, n, one: [String(Math.min(n, AMMOS[k].pack)), `a${k} ${AMMOS[k].pack}`] as [string, string], all: `a${k} 999` })),
    { id: 'mel', t: PAN + h.mel - 1, n: h.mel ? '' : 0, all: 'mel' },
    { id: 'armor', t: ARMOR, n: h.slots > SLOTS ? tr('{0} ngăn', h.slots) : 0, all: 'armor' },
    { id: 'pack', t: PACK, n: h.pack ? '+80' : 0, all: 'pack' },
  ] as Cell[]).filter((c) => c.n !== 0)
  const now = cells.find((c) => c.id === sel)
  return <div className="sb" role="dialog" aria-label={tr('Túi đồ')}>
    <header><h2>{tr('Túi đồ')}</h2><div className={'sb-load' + (h.load > h.room * .9 ? ' full' : '')}><i style={{ width: Math.min(100, h.load / h.room * 100) + '%' }} /><b>{h.load}/{h.room}</b></div><Tiles h={h} /><button className="sb-x" aria-label={tr('Đóng túi đồ')} onClick={close}>✕</button></header>
    <section><h3>{tr('Quanh đây')}</h3><Around h={h} act={act} tall /></section>
    <section><div className="sb-rows">
      <div className="sb-guns">{guns.map(([id, g, mag, at], k) => g < 0 ? <div key={id} className="sb-gun none">{tr('Ô súng trống')}</div> : <div key={id} className="sb-gun">
        <div className="top"><Item t={g} /><span>{tr(GUNS[g].name)}<small style={{ color: AMMOS[FEED[g]].color }}>{mag} / {h.bag[FEED[g]]}</small></span></div>
        <div className="sb-parts">{PARTS.map((n, i) => { const on = !!(at & 1 << i), move = on && (k ? !(h.at & 1 << i) : h.alt >= 0 && !(h.altAt & 1 << i)); return <button key={n} disabled={!on} className={on ? 'on' : ''} aria-label={on ? tr(move ? 'Chuyển {0} sang súng kia' : 'Tháo {0}', tr(n)) : tr('Chưa có {0}', tr(n))} onClick={() => { buzz(10); act(`mod ${id} ${i}`) }}><Item t={SIGHT + i} />{on && <em>{move ? '⇄' : '×'}</em>}</button> })}
          {k > 0 && <button className="go" onClick={() => { buzz(10); act('hold ' + +!h.flip) }}>{tr('Cầm')}</button>}{g !== PISTOL && <button className="off" onClick={() => drop(id)}>{tr('Vứt')}</button>}</div>
      </div>)}</div>
      <div className="sb-cells">{cells.map((c) => <button key={c.id} aria-pressed={sel === c.id} aria-label={title(c.t)} onClick={() => { buzz(8); pick(sel === c.id ? '' : c.id) }}><Item t={c.t} /><b>{c.n}</b><small>{title(c.t)}</small></button>)}</div>
    </div>
      <footer>{now ? <><b>{title(now.t)}</b>{now.use && <button onClick={() => { buzz(12); now.go!() }}>{tr(now.use)}</button>}{now.one && <button className="off" onClick={() => drop(now.one![1])}>{tr('Vứt')} {now.one[0]}</button>}{now.all && <button className="off" onClick={() => drop(now.all!)}>{tr(now.one ? 'Vứt hết' : 'Vứt')}</button>}</> : <span>{tr('Chạm một món để dùng hoặc vứt')}</span>}</footer>
    </section>
  </div>
}
/** Hồng tâm người chơi tự chọn, dùng chung với Đấu Trường Sơn Màu. */
export const Cross = ({ spread = 0, className = '' }: { /** Độ tản hiện tại: tâm nở ra đúng bằng vùng đạn có thể rơi vào. */ spread?: number; className?: string }) => <div className={`sr-cross k-${pad.xs} ${className}`} style={{ ['--k' as any]: pad.xk, ['--x' as any]: XHAIR[pad.xc], ['--g' as any]: (spread * 83).toFixed(1) + 'vh' }}><i /><i /><i /><i /></div>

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
      {tab === 3 && <>{pickRow('Nút Bắn', ['Bên phải', 'Cả hai bên', 'Bên trái'], opt.side, (i) => (opt.side = i))}{pickRow('Giữ Bắn để mở ngắm', ['Tắt', 'Súng có ống ngắm', 'Mọi súng'], pad.hold, (i) => (pad.hold = i))}{pickRow('Tự bắn khi đúng tâm', ['Tắt', 'Bật'], +pad.auto, (i) => (pad.auto = !!i))}{pickRow('Tự nhặt đồ', ['Tắt', 'Đạn đúng súng', 'Đạn và đồ dùng'], opt.grab, (i) => (opt.grab = i))}</>}
    </div>
  </div>
}
