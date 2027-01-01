import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { GameView, ScreenModule } from '@arcade/sdk'
import { getGfx, gfxBuild, onGfx, Pace, tr } from '@arcade/sdk'
import type { Net, RoomState } from './net'
import { Playout } from './playout'
import { shown } from './Toss'
import { loadScreen } from './registry'

/** Vẽ game từ ảnh chụp trạng thái: dùng cho màn hình phụ và hình trên điện thoại. */
export function RemoteStage({ net, st, mode, focus, onReady, onError }: { net: Net; st: RoomState; mode: 'tv' | 'phone' | 'spectate'; focus?: string; onReady?: () => void; onError?: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const phase = useRef(st.phase)
  phase.current = st.phase
  const build = useSyncExternalStore(onGfx, () => gfxBuild(getGfx()))
  const [err, setErr] = useState('')
  useEffect(() => {
    let dead = false
    let raf = 0
    let view: GameView | null = null
    const q = new Playout(), cap = new Pace(), unwatch = net.watch()
    // Số đo cho phần kiểm tra tự động
    if (new URLSearchParams(location.search).has('dev')) (window as any).__play = { q, net }
    const prev = net.onMsg
    net.onMsg = (from, d) => {
      if (d?.k !== 'snap') return prev(from, d)
      if (d.r !== st.round) return
      q.push(d.tm, d.s, performance.now())
    }
    loadScreen(st.game!).then((mod: ScreenModule) => {
      if (dead || !el.current) return
      const v = mod.createView(el.current, { players: st.players, options: st.options, mode, focus })
      view = shown.v = v
      onReady?.()
      let last = 0
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
        last = now
        const d = cap.go(now, dt)
        if (d < 0) return
        const p = q.at(now)
        if (!p) return
        v.render(p.a === p.b ? p.b.s : mod.interpolate(p.a.s, p.b.s, phase.current === 'playing' ? p.k : Math.min(p.k, 1)), phase.current === 'paused' ? 0 : d)
      }
      raf = requestAnimationFrame(frame)
    }).catch((e) => { if (dead) return; if (onError) { onError(); onReady?.(); return }; console.error(e); setErr('Máy này không chạy được đồ hoạ 3D.'); onReady?.() })
    const rs = () => view?.resize()
    window.addEventListener('resize', rs)
    return () => { dead = true; unwatch(); cancelAnimationFrame(raf); window.removeEventListener('resize', rs); view?.dispose(); if (shown.v === view) shown.v = null; net.onMsg = prev; el.current?.replaceChildren() }
  }, [st.round, st.game, mode, focus, build])
  return <><div className="stage" ref={el} />{err && <p className="stage-err">{tr(err)}</p>}</>
}
