export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Tiệm cận mượt, không phụ thuộc tốc độ khung hình. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt))
export const wrapAngle = (a: number) => {
  a = (a + Math.PI) % (Math.PI * 2)
  return a < 0 ? a + Math.PI : a - Math.PI
}
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t
export const round = (v: number, p = 100) => Math.round(v * p) / p

export type Rng = () => number
export function rng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)]
export function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** Nội suy danh sách thực thể có id. Thực thể mới xuất hiện thì lấy nguyên. */
export function lerpList<T extends { id: string | number }>(a: T[], b: T[], t: number, keys: (keyof T)[], angles: (keyof T)[] = []): T[] {
  const prev = new Map(a.map((e) => [e.id, e]))
  return b.map((e) => {
    const p = prev.get(e.id)
    if (!p) return e
    const o: any = { ...e }
    // Dịch chuyển xa (hồi sinh) thì nhảy thẳng, không trượt qua bản đồ.
    if (keys.some((k) => Math.abs((e[k] as number) - (p[k] as number)) > 12)) return e
    for (const k of keys) o[k] = lerp(p[k] as number, e[k] as number, t)
    for (const k of angles) o[k] = lerpAngle(p[k] as number, e[k] as number, t)
    return o
  })
}

export interface GameEvent { i: number; k: string; x?: number; y?: number; z?: number; a?: any; b?: any }
/** Sự kiện một lần (nổ, bắn...) nằm trong state để mọi màn hình đều thấy. */
export class EventLog {
  list: GameEvent[] = []
  private n = 0
  push(k: string, e: Omit<GameEvent, 'i' | 'k'> = {}) {
    this.list.push({ i: ++this.n, k, ...e })
    if (this.list.length > 48) this.list.shift()
  }
}
export class EventReader {
  private seen = -1
  read(list: GameEvent[], fn: (e: GameEvent) => void) {
    const last = list.length ? list[list.length - 1].i : 0
    if (this.seen < 0) { this.seen = last > 6 ? last : 0 }
    // Ghi nhận trước khi xử lý: một sự kiện bị lỗi thì mất đúng nó, không lặp lại mỗi khung hình
    for (const e of list) if (e.i > this.seen) { this.seen = e.i; fn(e) }
    this.seen = Math.max(this.seen, last)
  }
}
