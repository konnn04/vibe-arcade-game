import { useEffect, useRef, useState } from 'react'
import type { GameView, ScreenModule } from '@arcade/sdk'
import { tr } from '@arcade/sdk'
import type { Net, RoomState } from './net'
import { loadScreen } from './registry'

interface Snap { tm: number; s: any }

/** Vẽ game từ ảnh chụp trạng thái: dùng cho màn hình phụ và hình trên điện thoại. */
export function RemoteStage({ net, st, mode, focus, onReady }: { net: Net; st: RoomState; mode: 'tv' | 'phone' | 'spectate'; focus?: string; onReady?: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const phase = useRef(st.phase)
  phase.current = st.phase
  const [err, setErr] = useState('')
  useEffect(() => {
    let dead = false
    let raf = 0
    let view: GameView | null = null
    const buf: Snap[] = []
    let offset = Infinity
    const prev = net.onMsg
    net.onMsg = (from, d) => {
      if (d?.k !== 'snap') return prev(from, d)
      if (d.r !== st.round) return
      const o = performance.now() - d.tm
      // Theo độ trễ nhỏ nhất, nhích dần để chịu được lệch đồng hồ.
      offset = o < offset || Math.abs(o - offset) > 1000 ? o : offset + (o - offset) * 0.01
      buf.push({ tm: d.tm, s: d.s })
      if (buf.length > 30) buf.shift()
    }
    loadScreen(st.game!).then((mod: ScreenModule) => {
      if (dead || !el.current) return
      const v = mod.createView(el.current, { players: st.players, options: st.options, mode, focus })
      view = v
      onReady?.()
      let last = 0
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
        last = now
        if (!buf.length) return
        const t = now - offset - 55
        while (buf.length > 2 && buf[1].tm <= t) buf.shift()
        const [a, b] = buf
        const s = !b ? a.s : t <= a.tm ? a.s : t >= b.tm ? b.s : mod.interpolate(a.s, b.s, (t - a.tm) / (b.tm - a.tm))
        v.render(s, phase.current === 'paused' ? 0 : dt)
      }
      raf = requestAnimationFrame(frame)
    }).catch((e) => { console.error(e); setErr('Máy này không chạy được đồ hoạ 3D.'); onReady?.() })
    const rs = () => view?.resize()
    window.addEventListener('resize', rs)
    return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener('resize', rs); view?.dispose(); net.onMsg = prev; el.current?.replaceChildren() }
  }, [st.round, st.game, mode, focus])
  return <><div className="stage" ref={el} />{err && <p className="stage-err">{tr(err)}</p>}</>
}
