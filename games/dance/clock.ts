import { useEffect, useRef } from 'react'
import type { Hud } from './controller'

/**
 * Giờ bài nhạc trên điện thoại. Gói tin tới sớm muộn khác nhau, nên lấy gói tới nhanh nhất trong ba giây gần đây làm chuẩn
 * và chỉnh từ từ: nốt không nhảy cóc mà cũng không chạy nhanh hơn nhạc.
 */
export class SongClock {
  private list: { o: number; at: number }[] = []
  private off = NaN
  private last = -3.2
  private tick = 0
  heard = -9
  hear(t: number, now: number) {
    this.heard = now
    this.list.push({ o: t - now, at: now })
    this.list = this.list.filter((q) => now - q.at < 3)
    // Ba gói liền cùng lệch xa một phía: giờ trận đã đổi thật (vừa tạm dừng, vừa nối lại)
    const near = this.list.slice(-3)
    if (Number.isNaN(this.off) || (near.length > 2 && near.every((q) => Math.abs(q.o - this.off) > 0.12))) { this.list = near; this.off = Math.max(...near.map((q) => q.o)) }
  }
  at(now: number) {
    const dt = Math.min(0.1, Math.max(0, now - this.tick)); this.tick = now
    if (Number.isNaN(this.off) || now - this.heard > 2.5) return this.last
    const d = Math.max(...this.list.map((q) => q.o)) - this.off
    this.off += Math.max(-0.03 * dt, Math.min(0.03 * dt, d))
    return (this.last = now + this.off)
  }
  hold(t: number) { this.last = t; this.off = NaN; this.list = [] }
}
export function useSongClock(h: Hud | null, paused?: boolean) {
  const c = useRef<SongClock>(undefined), live = useRef(true), hud = useRef(h)
  c.current ??= new SongClock(); hud.current = h; live.current = !paused && (!h || h.phase === 'play')
  useEffect(() => { if (h && live.current) c.current!.hear(h.t, performance.now() / 1000) }, [h?.t])
  useEffect(() => { if (paused && hud.current) c.current!.hold(hud.current.t) }, [paused])
  return useRef(() => c.current!.at(performance.now() / 1000)).current
}
