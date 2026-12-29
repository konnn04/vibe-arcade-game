import { useEffect, useMemo, useRef } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { loadEffects, unlockAudio } from '@arcade/sdk/audio'
import { buzz, useInput } from '@arcade/sdk/controls'
import bank from '../band/bank.json'
import { useSongClock } from './clock'
import type { Hud } from './controller'
import { drum, DrumField, KATC, pen } from './drums'
import { setup } from './sim'
import { padChart } from './songs'
import { DanceStatus } from './status'
import { KAT } from './taiko'
import './taiko.css'

// Mẫu trống hội CC0 đã có trong Ban Nhạc Xóm (band/assets/CREDITS.md).
const samples = ['tam_h', 'vanh_h'].map((id) => bank.hoi.find(([key]) => key === id)!)
const file = new URL('../band/assets/hoi.mp3', import.meta.url).href

/** Một trống lớn kiểu osu!taiko: trong là mặt đỏ, mọi chỗ ngoài mặt trống là vành xanh, chia trái phải. */
export default function TaikoPad({ send, options, hud: h, paused }: ControllerProps<Hud>) {
  const cfg = useMemo(() => setup(options), [options])
  const notes = useMemo(() => padChart(cfg.song, cfg.lvl, cfg.mode === 'crew' ? h?.n ?? 1 : 0, 'taiko'), [cfg, h?.n])
  const field = useMemo(() => new DrumField(notes, cfg, h?.i), [notes, cfg, h?.i])
  const inp = useInput({ c: [0, 0, 0, 0], m: 0, t: -9 }, send), held = useRef(new Map<number, number>())
  const view = useRef<HTMLCanvasElement>(null), latest = useRef(h), spot = useRef({ x: 0, y: 0, r: 1 })
  const sound = useRef<Awaited<ReturnType<typeof loadEffects>>>(undefined), clock = useSongClock(h, paused)
  latest.current = h
  if (h) field.combo = h.combo
  useEffect(() => { void loadEffects(file).then((play) => { sound.current = play }).catch(() => {}) }, [])
  useEffect(() => {
    let id = 0
    const render = () => {
      id = requestAnimationFrame(render)
      const { g, w, h: H } = pen(view.current!), t = clock(), hud = latest.current
      if (!w || !H) return
      if (hud?.phase === 'play') field.late(t, hud.off)
      const top = Math.max(54, H * .15), lane = H * .3, y = H * 1.02, r = Math.min(H * .47, w * .3), k = field.zone.map((z) => 1 - (t - z) / .16)
      spot.current = { x: w / 2, y, r: r * .8 }
      // Hai bên là vành xanh, gõ đâu cũng được
      const lit = (z: number, x: number) => { g.globalAlpha = .13 + Math.max(0, k[z]) * .4; g.fillStyle = KATC; g.fillRect(x, top + lane + 8, w / 2 - 2, H); g.globalAlpha = 1 }
      lit(1, 0); lit(3, w / 2 + 2)
      drum(g, w / 2, y, r, k)
      g.font = `800 ${Math.max(13, H * .05)}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
      for (const s of [-1, 1]) { g.fillStyle = '#d6f1ff'; g.fillText(tr('Vành trống'), w / 2 + s * (r + (w / 2 - r) / 2), H * .8); g.fillStyle = '#a52a18'; g.fillText(tr('Mặt trống'), w / 2 + s * r * .37, H * .93) }
      field.draw(g, 0, top, w, lane, t)
    }
    id = requestAnimationFrame(render)
    return () => cancelAnimationFrame(id)
  }, [field])
  const press = (e: React.PointerEvent<HTMLElement>) => {
    if (paused || held.current.has(e.pointerId)) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ }
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, q = spot.current
    if (y < b.height * .4) return
    const right = x > q.x, z = (right ? 2 : 0) + (Math.hypot(x - q.x, y - q.y) > q.r ? 1 : 0), t = clock()
    held.current.set(e.pointerId, z); inp.cur.c = inp.cur.c.map((v, i) => (i === z ? v + 1 : v))
    let m = 0; held.current.forEach((l) => { m |= 1 << l }); inp.set({ m, t }, true)
    field.tap(z, t, latest.current?.off); buzz(10); unlockAudio()
    const [, offset, duration] = samples[KAT(z)]
    sound.current?.(Number(offset), Number(duration), 0.6)
  }
  const lift = (e: React.PointerEvent) => { if (!held.current.delete(e.pointerId)) return; let m = 0; held.current.forEach((l) => { m |= 1 << l }); inp.set({ m }, true) }
  return <div className="pad da-pad da-taiko" onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
    <canvas ref={view} aria-label={tr('Trống Taiko')} />
    <DanceStatus h={h} tip={tr('Đỏ gõ giữa trống, xanh gõ ngoài vành. Nốt to gõ hai tay, nốt vàng gõ liên tục.')} />
  </div>
}
