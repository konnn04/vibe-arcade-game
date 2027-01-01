/** Máy tính cú đánh: thử nhiều hướng và lực bằng chính vật lý của trò chơi, chọn chỗ dừng gần lỗ nhất theo đường đi. Làm dần từng ít một để không khựng hình. */
import type { Hole } from './geo'
import { plain, shoot, simulate, STEP, type Ball, type Mods } from './physics'

export interface Shot { a: number; p: number; score: number; holed: boolean; x: number; y: number }
export const LEVELS = {
  easy: { na: 30, np: 4, da: 0.075, dp: 0.11, pick: 4 },
  mid: { na: 40, np: 5, da: 0.03, dp: 0.055, pick: 2 },
  hard: { na: 52, np: 7, da: 0.008, dp: 0.016, pick: 1 },
} as const
export type Level = keyof typeof LEVELS

export class Planner {
  done = false
  list: Shot[] = []
  private queue: [number, number][] = []
  private i = 0
  private stage = 0
  constructor(private h: Hole, private from: Ball, private t: number, private level: Level, private mods: Mods = plain(), private want: [number, number][] = []) {
    const L = LEVELS[level], to = Math.atan2(h.def.cup[0] - from.x, h.def.cup[1] - from.y)
    for (let k = 0; k < L.na; k++) for (let j = 0; j < L.np; j++) this.queue.push([to + (k / L.na) * Math.PI * 2, 0.1 + (0.9 * (j + (k % 2) * 0.5)) / (L.np - 0.5)])
  }
  private trial(a: number, p: number): number {
    const b: Ball = { ...this.from, mod: { ...this.mods }, hold: null }
    shoot(b, a, p)
    let n = 0, got = 0
    const hit = new Set<number>()
    simulate(this.h, b, this.t, 18, (q) => {
      n++
      if (this.want.length && !(n & 7)) this.want.forEach((s, i) => { if (!hit.has(i) && Math.hypot(q.x - s[0], q.y - s[1]) < 0.55) { hit.add(i); got++ } })
    })
    const holed = b.st === 2, out = b.st === 4
    const score = holed ? -100 + n * STEP * 0.01 - got * 3 : out ? 500 : this.h.way(b.x, b.y) - got * 2.5 + (this.h.zone(b.x, b.y, 'sand') || this.h.zone(b.x, b.y, 'mud') ? 0.8 : 0) + (b.st === 1 || b.st === 3 ? 2 : 0)
    this.list.push({ a, p, score, holed, x: b.x, y: b.y })
    return n + 40
  }
  /** Vật cản đã đi chỗ khác so với lúc tính: thử lại mấy cú tốt nhất theo giờ mới, rẻ hơn tính lại cả. */
  retimed = false
  retime(t: number) {
    this.t = t; this.retimed = true; this.done = false; this.stage = 1; this.i = 0
    this.queue = this.list.slice(0, 10).map((s) => [s.a, s.p])
    this.list = []
  }
  /** Chạy tối đa budget bước vật lý. Trả về số bước đã dùng. */
  work(budget: number): number {
    let used = 0
    while (used < budget && !this.done) {
      if (this.i >= this.queue.length) {
        this.list.sort((a, b) => a.score - b.score)
        if (this.stage++ >= 1) { this.done = true; break }
        // Vòng hai: chỉnh quanh những cú tốt nhất
        for (const s of this.list.slice(0, this.level === 'easy' ? 3 : 6)) for (const [da, dp] of [[0.035, 0], [-0.035, 0], [0, 0.035], [0, -0.035], [0.017, 0.017], [-0.017, -0.017], [0.07, 0], [-0.07, 0]]) this.queue.push([s.a + da, Math.max(0.02, Math.min(1, s.p + dp))])
        continue
      }
      const [a, p] = this.queue[this.i++]
      used += this.trial(a, p)
    }
    return used
  }
}
/** Cú chọn đánh, kèm sai số tay người. */
export function choose(list: Shot[], level: Level, r: () => number): Shot {
  const L = LEVELS[level], gauss = () => (r() + r() + r() - 1.5) / 0.87
  // Máy yếu đôi khi không nhìn ra cú hay nhất
  const k = L.pick > 1 && r() < (level === 'easy' ? 0.5 : 0.3) ? Math.floor(r() * L.pick * 2) : 0
  const best = list[Math.min(k, list.length - 1)]
  return { ...best, a: best.a + gauss() * L.da, p: Math.max(0.03, Math.min(1, best.p * (1 + gauss() * L.dp))) }
}
