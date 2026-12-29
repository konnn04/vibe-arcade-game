import { useEffect, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput, useTilt } from '@arcade/sdk/controls'
import { BoardBar, BoardPadView } from './boardpad'
import { icon } from './icons'
import type { Btn, Dot, Pad } from './core'
import { HATS, type Hud } from './sim'
import './controller.css'

const r2 = (v: number) => Math.round(v * 50) / 50
const at = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const }
const capture = (e: React.PointerEvent) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } }

/** Hình vẽ riêng từng người: chấm, vòng, chữ, đường. Toạ độ 0..1. */
function Draw({ list }: { list: Dot[] }) {
  return <svg className="hl-draw" viewBox="0 0 100 100" preserveAspectRatio="none">{list.filter((d) => d.k === 'line').map((d, i) => <line key={'l' + i} x1={d.x * 100} y1={d.y * 100} x2={d.x2! * 100} y2={d.y2! * 100} stroke={d.c} />)}</svg>
}
function Marks({ list, k = 1 }: { list: Dot[]; k?: number }) {
  return <>{list.filter((d) => d.k !== 'line').map((d, i) => { const s = `min(${(d.s ?? 0.05) * 100 * k}cqmin, 82cqmin)`
    return <i key={i} className={'hl-' + d.k} style={{ left: d.x * 100 + '%', top: d.y * 100 + '%', ...(d.k === 'text' ? { fontSize: s, color: d.c } : { width: `calc(${s} * 2)`, height: `calc(${s} * 2)`, [d.k === 'ring' ? 'borderColor' : 'background']: d.c }) }}>{d.k === 'text' ? tr(d.t ?? '') : ''}</i> })}</>
}

export default function PartyPad({ send, hud: h, me, caps }: ControllerProps<Hud>) {
  const inp = useInput({ x: 0, y: 0, a: 0, b: 0, h: false, s: [0, 0] as [number, number], p: [0, -1] as [number, number], d: [0.5, 0.5, 0] as [number, number, number], k: 0, rd: 0, hat: undefined as number | undefined }, send)
  const pad: Pad = h?.pad ?? { ui: 'wait' }, ui = pad.ui, [hats, setHats] = useState(false), [tiltV, setTilt] = useState(0), [hit, setHit] = useState(0)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null), slider = useRef<number | null>(null)
  // Đổi trò thì thả hết nút đang giữ
  useEffect(() => { inp.set({ x: 0, y: 0, h: false, d: [0.5, 0.5, 0] }, true); setTilt(0) }, [h?.key])
  const press = (k: 'a' | 'b') => (d: boolean) => d && inp.set({ [k]: inp.cur[k] + 1 } as any, true)
  const tiltOn = ui === 'tilt' && caps.gyro
  useTilt(tiltOn, (v) => { if (slider.current !== null) return; const q = Math.round(v * 20) / 20; setTilt(q); inp.set({ x: q }) })
  // Lắc: đếm mỗi lần gia tốc vọt lên, máy không có cảm biến thì gõ nút
  useEffect(() => {
    if (ui !== 'shake') return
    let high = false
    const f = (e: DeviceMotionEvent) => { const a = e.acceleration?.x != null ? e.acceleration : null, g = a ?? e.accelerationIncludingGravity; if (!g) return; const m = Math.hypot(g.x ?? 0, g.y ?? 0, g.z ?? 0) - (a ? 0 : 9.8); if (!high && m > 7) { high = true; inp.set({ k: inp.cur.k + 1 }, true) } else if (high && m < 3) high = false }
    window.addEventListener('devicemotion', f)
    return () => window.removeEventListener('devicemotion', f)
  }, [ui])
  const askMotion = () => { const M = (window as any).DeviceMotionEvent; M?.requestPermission?.().catch(() => {}) }

  const intro = h?.phase === 'intro', draw = pad.draw ?? []
  const meter = pad.meter !== undefined && <div className="hl-meter">{pad.zone && <u style={{ left: pad.zone[0] * 100 + '%', width: (pad.zone[1] - pad.zone[0]) * 100 + '%' }} />}<i style={{ left: Math.max(0, Math.min(1, pad.meter)) * 100 + '%' }} /></div>
  const items: Btn[] = pad.items ?? [], cols = pad.cols ?? Math.max(1, items.length)
  return (
    <div className={`hl hlm-${ui}${pad.board ? ' hb' : ''}`} style={{ ['--c' as any]: me.color }}>
      {pad.board ? <BoardBar b={pad.board} /> : <header className="hl-top">
        <span className="hl-title">{h?.name ? tr(h.name) : me.name}</span>
        {h?.lives !== undefined && <span className="hl-lives">{'♥'.repeat(h.lives)} · {h.score}</span>}
        {h?.phase === 'play' && <span className="hl-score">{h.score}</span>}
        {intro && <button className="hl-hat" onClick={() => setHats(!hats)}>{hats ? tr('Đóng') : tr('Mũ hội')}</button>}
        {intro && <button className={'hl-ready' + (h.ready ? ' on' : '')} disabled={h.ready} onClick={() => { inp.set({ rd: inp.cur.rd + 1 }, true); buzz(30) }}>{h.ready ? tr('Đã sẵn sàng') : tr('Sẵn sàng')}</button>}
      </header>}
      {(!pad.board || ui === 'stick') && (pad.big || pad.hint || h?.rule || h?.goal) && <div className="hl-info">
        {pad.big !== undefined && pad.big !== '' && <b>{tr(pad.big)}</b>}
        {(h?.rule || pad.hint) && <p>{h?.rule ? tr(h.rule) : tr(pad.hint!)}</p>}
        {h?.rule && pad.hint && <p className="sub">{tr(pad.hint)}</p>}
      </div>}
      {meter}
      <main className="hl-main">
        {ui === 'stick' && <>
          <div className="hl-stick"><Stick label={tr('Di chuyển')} onMove={(x, y) => inp.set({ x: r2(x), y: r2(y) }, !x && !y)}>{tr(pad.st ?? 'Gạt để đi')}</Stick></div>
          {draw.length > 0 && <div className="hl-map"><Draw list={draw} /><Marks list={draw} /></div>}
          {pad.a && <PadButton className="hl-act" label={tr(pad.a)} onChange={press('a')}>{tr(pad.a)}</PadButton>}
        </>}
        {ui === 'tap' && <PadButton className="hl-big" label={tr(pad.a ?? 'Bấm')} onChange={(d) => { press('a')(d); inp.set({ h: d }, true) }}>{tr(pad.a ?? 'Bấm')}</PadButton>}
        {ui === 'two' && <>{draw.length > 0 && <div className="hl-strip"><Marks list={draw} k={2.8} /></div>}<PadButton className="hl-half l" label={tr(pad.a ?? '')} onChange={press('a')}>{tr(pad.a ?? '')}</PadButton><PadButton className="hl-half r" label={tr(pad.b ?? '')} onChange={press('b')}>{tr(pad.b ?? '')}</PadButton></>}
        {ui === 'swipe' && <div className="hl-swipe" onPointerDown={(e) => { capture(e); swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY } }}
          onPointerMove={(e) => { const c = swipe.current; if (!c || c.id !== e.pointerId) return; const dx = e.clientX - c.x, dy = e.clientY - c.y; if (Math.hypot(dx, dy) < 40) return; swipe.current = null; const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; inp.set({ s: [inp.cur.s[0] + 1, dir] }, true); buzz(15) }}
          onPointerUp={() => (swipe.current = null)} dangerouslySetInnerHTML={{ __html: icon('swipe') }} />}
        {pad.board && ui !== 'stick' && <BoardPadView pad={pad} pick={(i) => inp.set({ p: [inp.cur.p[0] + 1, i] }, true)} />}
        {ui === 'pick' && !pad.board && <>
          {draw.length > 0 && <div className="hl-strip"><Marks list={draw} k={2.8} /></div>}
          <div className="hl-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{items.map((it, i) => <button key={i} disabled={it.off} className={(it.on ? 'on ' : '') + (it.big ? 'tall ' : '') + (tr(it.t).length <= 3 ? 'short' : '')} style={it.c ? { background: it.c } : undefined} onPointerDown={() => { if (it.off) return; inp.set({ p: [inp.cur.p[0] + 1, i] }, true); buzz(15) }}>{it.big && <em>{it.big}</em>}<span>{tr(it.t)}</span>{it.sub && <small>{tr(it.sub)}</small>}</button>)}</div>
        </>}
        {ui === 'drag' && <div className="hl-canvas" onPointerDown={(e) => { capture(e); const [x, y] = at(e); inp.set({ d: [x, y, 1] }, true) }}
          onPointerMove={(e) => { if (!inp.cur.d[2]) return; const [x, y] = at(e); inp.set({ d: [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y)), 1] }) }}
          onPointerUp={() => inp.set({ d: [inp.cur.d[0], inp.cur.d[1], 0] }, true)} onPointerCancel={() => inp.set({ d: [inp.cur.d[0], inp.cur.d[1], 0] }, true)}><Draw list={draw} /><Marks list={draw} /></div>}
        {ui === 'tilt' && <div className="hl-tilt">
          {draw.length > 0 && <div className="hl-strip"><Marks list={draw} k={2.8} /></div>}
          <div className="hl-slider" onPointerDown={(e) => { capture(e); slider.current = e.pointerId; const v = Math.max(-1, Math.min(1, (at(e)[0] - 0.5) * 2.4)); setTilt(v); inp.set({ x: r2(v) }, true) }}
            onPointerMove={(e) => { if (slider.current !== e.pointerId) return; const v = Math.max(-1, Math.min(1, (at(e)[0] - 0.5) * 2.4)); setTilt(v); inp.set({ x: r2(v) }) }}
            onPointerUp={() => { slider.current = null; setTilt(0); inp.set({ x: 0 }, true) }} onPointerCancel={() => { slider.current = null; inp.set({ x: 0 }, true) }}><i style={{ left: 50 + tiltV * 42 + '%' }} /></div>
          <small>{caps.gyro ? tr('Nghiêng máy, hoặc kéo nút tròn') : tr('Kéo nút tròn sang hai bên')}</small>
        </div>}
        {ui === 'shake' && <button className={'hl-shake' + (hit % 2 ? ' k' : '')} onPointerDown={() => { askMotion(); setHit(hit + 1); inp.set({ k: inp.cur.k + 1 }, true); buzz(10) }}><span dangerouslySetInnerHTML={{ __html: icon('shake') }} />{tr('Lắc máy, hoặc gõ liên tục')}</button>}
        {ui === 'wait' && draw.length > 0 && <div className="hl-strip"><Marks list={draw} k={2.8} /></div>}
        {ui === 'wait' && !pad.board && !!pad.bag?.length && <ul className="hl-bag">{pad.bag.map((b, i) => <li key={i}><em>{b.big}</em><p><b>{tr(b.t)}</b>{b.sub && <small>{tr(b.sub)}</small>}</p></li>)}</ul>}
      </main>
      {intro && hats && <div className="hl-hats"><p>{tr('Đã thắng {0} trò', h.wins)}</p><div>{HATS.map((x, i) => <button key={i} disabled={h.wins < x.need} className={h.hat === i ? 'on' : ''} onClick={() => { inp.set({ hat: i }, true); setHats(false) }}>{tr(x.n)}{h.wins < x.need && <small>{tr('thắng {0} trò', x.need)}</small>}</button>)}</div></div>}
    </div>
  )
}
