import type { Sport } from './data'

/** Bảng điểm và lượt giao đúng luật từng môn. Không biết gì về bóng hay người, nên thử riêng được. */
export interface Rule { sport: Sport; per: number; to: number; cap: number; best: number; /** Pickleball: chỉ bên giao mới ăn điểm. */ side: boolean; /** Ván quyết định ngắn hơn. */ last?: number }
export type Won = 'point' | 'side' | 'second' | 'set' | 'match'
export function ruleOf(sport: Sport, per: number, len: string, score: string): Rule {
  const T = { bad: { short: [7, 10, 1], mid: [15, 21, 1], full: [21, 30, 3] }, pic: { short: [7, 99, 1], mid: [11, 99, 1], full: [11, 99, 3] }, vol: { short: [10, 99, 1], mid: [15, 99, 1], full: [25, 99, 3] } }[sport]
  const [to, cap, best] = T[len as 'mid'] ?? T.short
  return { sport, per, to, cap, best, side: sport === 'pic' && score !== 'rally', ...(sport === 'vol' && best > 1 && { last: 15 }) }
}
export class Board {
  sc: [number, number] = [0, 0]; sets: [number, number] = [0, 0]; log: [number, number][] = []
  /** Đội giao, người giao (thứ tự trong đội), lượt giao thứ mấy. */
  t = 0; i = 0; n = 2
  /** Ai đang đứng ô phải của mỗi đội (đánh đôi). */
  right: [number, number] = [0, 0]
  private rot: [number, number] = [0, 0]
  constructor(public r: Rule, first = 0) { this.open(first) }
  private get dbl() { return this.r.sport !== 'vol' && this.r.per > 1 }
  get to() { return this.r.last && this.r.best > 1 && this.sets[0] === this.sets[1] && this.sets[0] === (this.r.best - 1) / 2 ? this.r.last : this.r.to }
  /** Ô giao: 1 là ô phải, -1 là ô trái, theo hướng nhìn của người giao. */
  get box(): 1 | -1 { return this.r.sport === 'pic' && this.r.side && this.dbl ? (this.right[this.t] === this.i ? 1 : -1) : this.sc[this.t] % 2 ? -1 : 1 }
  /** Người đỡ giao: đứng ô chéo. */
  get recv() { const o = 1 - this.t; return !this.dbl ? 0 : this.box === 1 ? this.right[o] : 1 - this.right[o] }
  private open(t: number) { this.sc = [0, 0]; this.right = [0, 0]; this.t = t; this.i = this.r.sport === 'vol' ? this.rot[t] % this.r.per : 0; this.n = 2 }
  private byParity() { this.i = !this.dbl ? 0 : this.sc[this.t] % 2 ? 1 - this.right[this.t] : this.right[this.t] }
  private done(t: number) { const a = this.sc[t], b = this.sc[1 - t]; return (a >= this.to && a - b >= 2) || a >= this.r.cap }
  /** Còn một điểm nữa là thắng ván: đội nào. */
  get point() { for (const t of [0, 1]) { const a = this.sc[t] + 1, b = this.sc[1 - t]; if (((a >= this.to && a - b >= 2) || a >= this.r.cap) && (this.r.sport !== 'pic' || this.t === t)) return t } return -1 }
  get matchPoint() { const t = this.point; return t >= 0 && this.sets[t] + 1 >= (this.r.best + 1) / 2 ? t : -1 }
  /** Đội t thắng pha bóng. */
  win(t: number): Won {
    const mine = t === this.t
    if (this.r.side && !mine) {
      if (this.dbl && this.n === 1) { this.n = 2; this.i = 1 - this.i; return 'second' }
      this.t = t; this.n = this.dbl ? 1 : 2; this.i = this.dbl ? this.right[t] : 0; return 'side'
    }
    // Pickleball tính điểm liên tục: điểm kết thúc ván phải do bên đang giao ghi
    if (this.r.sport === 'pic' && !mine && this.point !== t) { this.sc[t]++; if (this.done(t)) this.sc[t]--; this.t = t; this.byParity(); return 'side' }
    this.sc[t]++
    if (this.done(t)) {
      this.log.push([...this.sc]); this.sets[t]++
      if (this.sets[t] >= (this.r.best + 1) / 2) return 'match'
      this.open(t); return 'set'
    }
    if (mine) { if (this.dbl) this.right[t] ^= 1; return 'point' }
    this.t = t
    if (this.r.sport === 'vol') { this.rot[t]++; this.i = this.rot[t] % this.r.per } else this.byParity()
    return 'side'
  }
}
