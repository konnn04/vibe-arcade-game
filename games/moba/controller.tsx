import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clamp, tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { BAG, HEROES, ITEMS, TEAM } from './data'
import { svg } from './icons'
import { local, usePics } from './local'

interface Hud { ph: 'pick' | 'play' | 'over'; t: number; left: number; mine: number; ok: boolean; team: [Text, number, number][]; taken: number[]; h: number; lv: number; xp: number; gold: number; sk: number[]; up: number[]; cd: number[]; heal: number; items: number[]; next: number; rec: number; rs: number; win: number; st: boolean }
const LAY = { move: MOVE, atk: { side: 'r', x: 22, y: 21, s: 33 }, s1: { side: 'r', x: 53, y: 14, s: 23 }, s2: { side: 'r', x: 49, y: 42, s: 23 }, s3: { side: 'r', x: 20, y: 56, s: 24 }, heal: { side: 'r', x: 79, y: 31, s: 16 }, home: { side: 'r', x: 81, y: 11, s: 16 } } satisfies Slots
const r2 = (v: number) => Math.round(v * 100) / 100
const Icon = ({ n }: { n: string }) => <i className="mc-ico" dangerouslySetInnerHTML={{ __html: svg(n) }} />

/** Nút chiêu: chạm là tự ngắm, giữ rồi kéo để chọn hướng và độ xa, kéo vào dấu × để huỷ. */
function SkillBtn({ i, hud, cast, rank }: { i: number; hud: Hud; cast(x: number, y: number): void; rank(): void }) {
  const at = useSlot('s' + (i + 1)), o = useRef<{ id: number; x: number; y: number; far: boolean; ax: number; ay: number } | null>(null), [drag, setDrag] = useState<{ x: number; y: number; kill: boolean } | null>(null), K = HEROES[hud.h].sk[i], cd = hud.cd[i], off = !hud.sk[i]
  useEffect(() => () => { local.aim = null }, [])
  if (!at) return null
  const face = <><Icon n={K.ico} />{cd > 0 && !off && <b>{cd}</b>}<span>{Array.from({ length: i === 2 ? 2 : 4 }, (_, k) => <u key={k} className={k < hud.sk[i] ? 'on' : ''} />)}</span></>
  if (at.edit) return <div className={`mc-sk pad-item ${at.edit.sel ? 'is-sel' : ''}`} style={at.style} aria-label={tr(K.name)} {...at.edit.on}>{face}</div>
  const inX = (x: number, y: number) => { const b = document.querySelector('.mc-x')?.getBoundingClientRect(); return !!b && Math.hypot(x - b.left - b.width / 2, y - b.top - b.height / 2) < b.width * 0.75 }
  const end = (e: { pointerId: number; clientX: number; clientY: number }, ok: boolean) => { const c = o.current; if (!c || c.id !== e.pointerId) return; o.current = null; local.aim = null; setDrag(null); if (ok && !(c.far && inX(e.clientX, e.clientY))) cast(c.ax, c.ay) }
  return <>
    <div role="button" aria-label={tr(K.name)} className={`mc-sk pad-item ${off ? 'off' : cd ? 'cd' : 'rdy'} ${i === 2 ? 'ult' : ''} ${drag ? 'is-down' : ''}`} style={at.style}
      onPointerDown={(e) => { if (o.current || off) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false, ax: 0, ay: 0 }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } buzz(12); setDrag({ x: 0, y: 0, kill: false }); local.aim = { i, x: 0, y: 0 } }}
      onPointerMove={(e) => { const c = o.current; if (!c || c.id !== e.pointerId) return; const R = at.d * 0.95, dx = (e.clientX - c.x) / R, dy = (e.clientY - c.y) / R, l = Math.hypot(dx, dy); if (l > 0.18) c.far = true; if (!c.far) return; const k = Math.max(l, 1); c.ax = r2(dx / k); c.ay = r2(dy / k); local.aim = { i, x: c.ax, y: c.ay }; setDrag({ x: c.ax, y: c.ay, kill: inX(e.clientX, e.clientY) }) }}
      onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)} onLostPointerCapture={(e) => end(e, false)}>{face}</div>
    {drag && <div className="mc-dot" style={{ left: at.x + drag.x * at.d * 0.95, top: at.y + drag.y * at.d * 0.95 }} />}
    {drag && (drag.x || drag.y) ? <div className={`mc-x ${drag.kill ? 'on' : ''}`}>×</div> : null}
    {hud.up[i] ? <button className="mc-up" aria-label={tr('Nâng {0}', tr(K.name))} style={{ left: at.x - at.d * 0.55, top: at.y - at.d * 0.62 }} onPointerDown={(e) => { e.preventDefault(); buzz(15); rank() }}>+</button> : null}
  </>
}
function Pick({ hud, pick, lock }: { hud: Hud; pick(h: number): void; lock(): void }) {
  const pics = usePics(), [cur, setCur] = useState(() => hud.mine >= 0 ? hud.mine : HEROES.findIndex((_, i) => !hud.taken.includes(i))), h = cur >= 0 ? cur : hud.mine, D = h >= 0 ? HEROES[h] : null
  useEffect(() => { local.pick = h }, [h]); useEffect(() => { if (hud.mine < 0 && cur >= 0) pick(cur) }, []); useEffect(() => () => { local.pick = -1 }, [])
  return <div className="mc-pick" style={{ ['--t' as string]: TEAM[hud.t] }}>
    <header><h2>{tr(hud.ok ? 'Đợi mọi người chọn xong' : 'Chọn tướng')}</h2><b>{hud.left}</b></header>
    <div className="mc-grid">{HEROES.map((q, i) => <button key={i} aria-label={tr(q.name)} disabled={hud.ok || hud.taken.includes(i)} className={i === h ? 'on' : ''} onClick={() => { setCur(i); pick(i) }}><img alt="" src={pics[i] || undefined} /><small><b>{tr(q.name)}</b>{tr(q.role)}</small></button>)}</div>
    <div className="mc-info">{D ? <><h3>{tr(D.name)}</h3><p>{tr(D.note)}</p>{D.sk.map((k) => <div key={k.name}><Icon n={k.ico} /><span><b>{tr(k.name)}</b>{tr(k.note)}</span></div>)}<button className="big" disabled={hud.ok || hud.mine !== h} onClick={lock}>{tr(hud.ok ? 'Đã khoá' : hud.mine === h ? 'Chốt' : 'Tướng này có người chọn')}</button></> : <p>{tr('Chạm một tướng để xem chiêu. Hết giờ thì máy chọn giúp.')}</p>}</div>
    {hud.team.length > 0 && <footer>{hud.team.map(([n, k, ok], i) => <span key={i} className={ok ? 'ok' : ''}>{k >= 0 && pics[k] ? <img alt="" src={pics[k]} /> : <i />}{typeof n === 'string' ? n : tr(n)}</span>)}</footer>}
  </div>
}
function Shop({ hud, buy, close }: { hud: Hud; buy(i: number): void; close(): void }) {
  const full = hud.items.length >= BAG
  return <div className="mc-shop"><header><h2>{tr('Cửa hàng')}</h2><b><Icon n="coin" />{hud.gold}</b><button aria-label={tr('Đóng')} onClick={close}>×</button></header>
    <div>{ITEMS.map((q, i) => { const own = hud.items.includes(i); return <button key={i} disabled={own || full || hud.gold < q.cost} className={`${own ? 'own' : ''} ${i === hud.next ? 'hint' : ''}`} onClick={() => buy(i)}><Icon n={q.ico} /><b>{tr(q.name)}</b><small>{tr(q.note)}</small><em>{own ? tr('Đã có') : q.cost}</em></button> })}</div>
    <footer>{tr(full ? 'Túi đã đầy' : 'Túi còn {0} chỗ, đồ viền vàng hợp với tướng của bạn', BAG - hud.items.length)}</footer></div>
}
export default function MobaPad({ send, hud }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, f: 0, s: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r: [0, 0], b: [0, 0], k: 0, e: 0, p: -1, ok: 0 }, send), [shop, setShop] = useState(false), n = useRef(0), c = inp.cur
  const cast = (i: number, x: number, y: number) => { const s = c.s.map((q) => [...q]); s[i] = [++n.current, clamp(x, -1, 1), clamp(y, -1, 1)]; inp.set({ s }, true) }, play = hud?.ph === 'play'
  useEffect(() => { if (!play) setShop(false) }, [play])
  if (!hud) return <div className="pad mc" />
  if (hud.ph === 'pick') return <div className="pad mc"><Pick hud={hud} pick={(p) => inp.set({ p, ok: 0 }, true)} lock={() => inp.set({ p: hud.mine, ok: 1 }, true)} /></div>
  const next = hud.next >= 0 && hud.items.length < BAG && hud.gold >= ITEMS[hud.next].cost ? hud.next : -1, buy = (i: number) => { buzz(15); inp.set({ b: [++n.current, i] }, true) }
  const small = (slot: string, icon: string, name: string, cd: number, go: () => void, note?: ReactNode) => <PadButton slot={slot} className="mc-sm" label={name} disabled={cd > 0} onChange={(d) => d && go()}><Icon n={icon} />{cd > 0 ? <b>{cd}</b> : note}</PadButton>
  return (
    <PadArea id="moba" slots={LAY} className="mc">
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { local.mx = r2(x); local.my = r2(y); inp.set({ mx: local.mx, my: local.my }, !x && !y) }} />
      <PadButton slot="atk" className="mc-atk" label={tr('Tung đòn')} onChange={(d) => { local.f = d; inp.set({ f: d ? 1 : 0 }, true) }}><Icon n="sword" /></PadButton>
      {[0, 1, 2].map((i) => <SkillBtn key={i} i={i} hud={hud} cast={(x, y) => cast(i, x, y)} rank={() => inp.set({ r: [++n.current, i] }, true)} />)}
      {small('heal', 'heart', tr('Hồi sức'), hud.heal, () => inp.set({ e: ++n.current }, true))}
      {small('home', 'home', tr('Về làng'), 0, () => inp.set({ k: ++n.current }, true), hud.rec > 0 ? <b>{hud.rec}</b> : null)}
      <div className="mc-gold"><button aria-label={tr('Cửa hàng')} onClick={() => setShop(true)}><Icon n="coin" />{hud.gold}</button>{next >= 0 && !shop && <button className="mc-next" aria-label={tr('Mua {0}', tr(ITEMS[next].name))} onClick={() => buy(next)}><Icon n={ITEMS[next].ico} />{tr('Mua')}</button>}</div>
      <div className="mc-lv"><b>{hud.lv}</b><i><u style={{ width: `${hud.xp}%` }} /></i></div>
      {hud.rs > 0 && play && <div className="mc-dead"><b>{hud.rs}</b>{tr('Bạn đã gục, sắp hồi sinh ở làng. Tranh thủ mua đồ.')}</div>}
      {hud.ph === 'over' && <div className="mc-end" style={{ color: hud.win === hud.t ? '#ffd84a' : '#c8d0e8' }}>{tr(hud.win === hud.t ? 'Làng mình thắng!' : 'Thua mất rồi')}</div>}
      {shop && <Shop hud={hud} buy={buy} close={() => setShop(false)} />}
    </PadArea>
  )
}
