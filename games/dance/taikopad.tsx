import { useEffect, useMemo, useRef } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { loadEffects, unlockAudio } from '@arcade/sdk/audio'
import { buzz, useInput } from '@arcade/sdk/controls'
import bank from '../band/bank.json'
import type { Hud } from './controller'
import { drawDrums } from './drums'
import { setup } from './sim'
import { padChart } from './songs'
import { DanceStatus } from './status'
import './taiko.css'

// Mẫu trống hội CC0 đã có trong Ban Nhạc Xóm (band/assets/CREDITS.md).
const samples = ['tam_h', 'vanh_h'].map((id) => bank.hoi.find(([key]) => key === id)!)
const file = new URL('../band/assets/hoi.mp3', import.meta.url).href

export default function TaikoPad({ send, options, hud: h, paused }: ControllerProps<Hud>) {
  const cfg = useMemo(() => setup(options), [options])
  const notes = useMemo(() => padChart(cfg.song, cfg.lvl, cfg.mode === 'crew' ? h?.n ?? 1 : 0, 'taiko'), [cfg, h?.n])
  const inp = useInput({ c: [0, 0], m: 0 }, send), held = useRef(new Map<number, number>())
  const track = useRef<HTMLCanvasElement>(null), latest = useRef(h), frozen = useRef(paused)
  const sound = useRef<Awaited<ReturnType<typeof loadEffects>>>(undefined)
  const sync = useRef({ at: 0, offset: NaN })
  latest.current = h
  frozen.current = paused
  useEffect(() => { void loadEffects(file).then((play) => { sound.current = play }).catch(() => {}) }, [])
  useEffect(() => {
    if (!h) return
    const now = performance.now() / 1000, target = h.t - now, clock = sync.current
    if (!Number.isFinite(clock.offset) || Math.abs(target - clock.offset) > 0.4 || target > clock.offset) clock.offset = target
    else clock.offset += (target - clock.offset) * 0.06
    clock.at = now
  }, [h?.t])
  useEffect(() => {
    let id = 0, last = -3.2
    const render = () => {
      const hud = latest.current, now = performance.now() / 1000
      if (hud && frozen.current) last = hud.t
      else if (hud?.phase === 'play' && now - sync.current.at < 1.2) last = now + sync.current.offset
      drawDrums(track.current!, notes, cfg, last, hud?.i)
      id = requestAnimationFrame(render)
    }
    id = requestAnimationFrame(render)
    return () => cancelAnimationFrame(id)
  }, [cfg, notes])
  const put = () => {
    let m = 0
    held.current.forEach((l) => { m |= 1 << l })
    inp.set({ c: [...inp.cur.c], m }, true)
  }
  const press = (e: React.PointerEvent<HTMLButtonElement>, l: number) => {
    if (paused || held.current.has(e.pointerId)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current.set(e.pointerId, l)
    inp.cur.c[l]++
    put()
    buzz(10)
    unlockAudio()
    const [, offset, duration] = samples[l]
    sound.current?.(Number(offset), Number(duration), 0.6)
  }
  const lift = (e: React.PointerEvent) => { if (held.current.delete(e.pointerId)) put() }
  const grade = useRef({ total: 0, text: '', counts: [0, 0, 0, 0] })
  if (h) {
    const j = h.h.findIndex((v, i) => v > grade.current.counts[i])
    if (j >= 0) grade.current = { total: grade.current.total + 1, text: tr(['Tuyệt!', 'Giỏi', 'Được', 'Hụt'][j]), counts: [...h.h] }
  }
  return <div className="pad da-pad da-taiko">
    <canvas ref={track} aria-label={tr('Trống Taiko')} />
    <div className="da-kit">
      {[0, 1].map((side) => <div className="da-drum" key={side}>
        {[1, 0].map((l) => <button key={l} className={l ? 'da-rim' : 'da-head'}
          onPointerDown={(e) => press(e, l)} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
          <i aria-hidden />{l ? tr('Vành trống') : tr('Mặt trống')}
        </button>)}
      </div>)}
      <strong key={grade.current.total}>{grade.current.text}</strong>
    </div>
    <DanceStatus h={h} tip={tr('Đỏ gõ mặt, xanh gõ vành. Hai nốt cùng lúc thì gõ cả hai.')} />
  </div>
}
