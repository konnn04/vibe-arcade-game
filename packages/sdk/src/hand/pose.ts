/** Một điểm trên bàn tay. Ảnh: 0..1 theo khung hình; thế giới: mét, gốc ở giữa bàn tay. */
export interface Mark { x: number; y: number; z: number }
const d3 = (a: Mark, b: Mark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** Vùng trong khung cam ứng với cả màn hình TV, luôn 16:9 và chừa mép để tay không ra khỏi hình. */
export function zone(W: number, H: number) { const w = Math.min(W * 0.8, H * 0.72 * (16 / 9)), h = (w * 9) / 16; return { x: 0.5, y: 0.46, w: w / W, h: h / H } }
/** Điểm trên ảnh cam (chưa lật) ra toạ độ màn hình -1..1, lật gương: tay đưa sang phải thì tâm sang phải. */
export function toScreen(p: { x: number; y: number }, W: number, H: number): [number, number] { const z = zone(W, H); return [(1 - p.x - z.x) / (z.w / 2), (z.y - p.y) / (z.h / 2)] }

const long = (w: Mark[], tip: number, pip: number) => d3(w[tip], w[0]) / (d3(w[pip], w[0]) || 1) > 1.1
export type Pose = 'gun' | 'open' | 'fist' | 'other'
/** Tay hình khẩu súng: ngón trỏ duỗi, ngón giữa và áp út gập. Xoè cả bàn là nạp đạn. */
export function pose(w: Mark[]): Pose {
  const [i, m, r, p] = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([a, b]) => long(w, a, b))
  return m && r && p ? (i ? 'open' : 'other') : !m && !r ? (i ? 'gun' : 'fist') : 'other'
}
/** Đầu ngón cái cách đốt giữa của ngón giữa bao xa, tính theo bề dài lòng bàn tay: dựng chừng 0.8, gập chừng 0.4. */
export const thumb = (w: Mark[]) => d3(w[4], w[10]) / (d3(w[0], w[9]) || 1)

/** Cò súng bằng ngón cái: dựng lên là lên đạn, gập xuống là bắn. Mốc dựng tự học theo từng bàn tay. */
export class Trigger {
  private top = 0.75; private armed = false; down = false
  /** true đúng lúc vừa bóp. */
  step(v: number, dt: number) {
    this.top = Math.min(1.1, Math.max(0.6, v, this.top - dt * 0.05))
    if (this.armed && v < this.top * 0.68) { this.armed = false; this.down = true; return true }
    if (v > this.top * 0.82) { this.armed = true; this.down = false }
    return false
  }
  reset() { this.armed = false; this.down = false }
}
/** Lọc One Euro: đứng yên thì hết rung, vung nhanh thì bám sát. */
export class Smooth {
  private v: number | null = null; private s = 0
  constructor(private low = 1.4, private beta = 1.2) {}
  step(x: number, dt: number) {
    if (this.v === null || dt > 0.4) { this.v = x; this.s = 0; return x }
    const k = (hz: number) => { const r = 2 * Math.PI * hz * dt; return r / (r + 1) }
    this.s += ((x - this.v) / dt - this.s) * k(1.5); return (this.v += (x - this.v) * k(this.low + this.beta * Math.abs(this.s)))
  }
  reset() { this.v = null }
}
/** Vung tay thành nhát chém: chậm là rê, nhanh là chém. Mất dấu một thoáng vì nhoè thì vẫn nối liền nhát. */
export class Swing {
  private l: { x: number; y: number; t: number } | null = null; on = false
  /** t tính bằng giây. Trả về các điểm cần gửi; 'up' là kết thúc nhát. */
  step(x: number, y: number, t: number): { pts: [number, number][]; up: boolean } {
    const l = this.l; this.l = { x, y, t }; if (!l || t - l.t > 0.22) { const up = this.on; this.on = false; return { pts: [], up } }
    const v = Math.hypot((x - l.x) * 1.78, y - l.y) / Math.max(0.008, t - l.t)
    if (this.on) { if (v < 0.9) { this.on = false; return { pts: [[x, y]], up: true } } return { pts: [[x, y]], up: false } }
    if (v > 1.9) { this.on = true; return { pts: [[l.x, l.y], [x, y]], up: false } }
    return { pts: [], up: false }
  }
  /** Không thấy tay. true là vừa hết nhát. */
  lost(t: number) { if (this.l && t - this.l.t > 0.22) { this.l = null; const up = this.on; this.on = false; return up } return false }
}
