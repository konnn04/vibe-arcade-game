/** Va chạm, tầm mắt và tìm đường trên lưới. Dùng chung cho máy chính, máy chơi và hình trên điện thoại. */
import { BUSH, FLOOR, H, WALL, W, type GameMap } from './maps'
import { R } from './kit'

export class Grid {
  /** Ô cửa đang đóng. */
  shut = new Set<number>()
  constructor(public map: GameMap) {}
  at(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= W || j >= H) return WALL; return this.shut.has(j * W + i) ? WALL : this.map.grid[j * W + i] }
  solid(x: number, y: number) { const t = this.at(x, y); return t !== FLOOR && t !== BUSH }
  /** Vòng tròn bán kính R có chạm ô cứng không. */
  hit(x: number, y: number, r = R) { return this.solid(x - r, y - r) || this.solid(x + r, y - r) || this.solid(x - r, y + r) || this.solid(x + r, y + r) }
  walk(p: { x: number; y: number }, mx: number, my: number, spd: number, dt: number) {
    const l = Math.hypot(mx, my); if (l < 0.01) return 0
    const k = (Math.min(1, l) / l) * spd * dt, dx = mx * k, dy = my * k
    // Đụng góc thì trượt nhẹ cho khỏi kẹt ở cửa hẹp
    const slide = (ax: 'x' | 'y', d: number) => {
      if (!d) return
      const x = ax === 'x' ? p.x + d : p.x, y = ax === 'y' ? p.y + d : p.y
      if (!this.hit(x, y)) { p.x = x; p.y = y; return }
      for (const o of [0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) {
        const X = ax === 'y' ? x + o : x, Y = ax === 'x' ? y + o : y
        if (!this.hit(X, Y)) { if (ax === 'x') p.y += Math.sign(o) * Math.abs(d) * 0.6; else p.x += Math.sign(o) * Math.abs(d) * 0.6; return }
      }
    }
    slide('x', dx); slide('y', dy)
    return Math.min(1, l) * spd
  }
  /** Đi theo một tia tới khi gặp ô che mắt, trả về quãng đường. */
  ray(x: number, y: number, dx: number, dy: number, max: number) {
    let i = Math.floor(x), j = Math.floor(y)
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, tx = Math.abs(1 / (dx || 1e-9)), ty = Math.abs(1 / (dy || 1e-9))
    let nx = (dx > 0 ? i + 1 - x : x - i) * tx, ny = (dy > 0 ? j + 1 - y : y - j) * ty
    for (;;) {
      let t: number
      if (nx < ny) { t = nx; nx += tx; i += sx } else { t = ny; ny += ty; j += sy }
      if (t >= max) return max
      if (this.at(i + 0.5, j + 0.5) === WALL) return t
    }
  }
  sees(ax: number, ay: number, bx: number, by: number) { const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); return d < 0.05 || this.ray(ax, ay, dx / d, dy / d, d) >= d - 1e-6 }
  /** Đi thẳng được từ a tới b mà không vướng. */
  clear(ax: number, ay: number, bx: number, by: number) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.25); for (let k = 1; k <= n; k++) if (this.hit(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, R + 0.02)) return false; return true }
  /** A* tám hướng, không cắt góc. Trả về các điểm cần đi qua (đã nắn thẳng), rỗng nếu không tới được. */
  path(ax: number, ay: number, bx: number, by: number): [number, number][] {
    const s = Math.floor(ay) * W + Math.floor(ax), g = Math.floor(by) * W + Math.floor(bx), N = W * H
    if (s === g) return [[bx, by]]
    const cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), heap: [number, number][] = [[0, s]]; cost[s] = 0
    const open = (i: number, j: number) => { const t = this.at(i + 0.5, j + 0.5); return t === FLOOR || t === BUSH }
    const push = (f: number, n: number) => { heap.push([f, n]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p } }
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let c = 0; for (;;) { let l = c * 2 + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[c][0] <= heap[l][0]) break; [heap[c], heap[l]] = [heap[l], heap[c]]; c = l } } return top }
    while (heap.length) {
      const [, n] = pop(); if (n === g) break
      const x = n % W, y = (n / W) | 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const i = x + dx, j = y + dy
        if (!open(i, j) || (dx && dy && (!open(x + dx, y) || !open(x, y + dy)))) continue
        const m = j * W + i, c = cost[n] + (dx && dy ? 1.414 : 1)
        if (c < cost[m]) { cost[m] = c; from[m] = n; push(c + Math.hypot(i - (g % W), j - ((g / W) | 0)), m) }
      }
    }
    if (from[g] < 0) return []
    const cells: [number, number][] = []
    for (let n = g; n !== s; n = from[n]) cells.push([(n % W) + 0.5, ((n / W) | 0) + 0.5])
    cells.reverse(); cells[cells.length - 1] = [bx, by]
    const out: [number, number][] = []; let px = ax, py = ay
    for (let k = 0; k < cells.length; k++) if (k + 1 === cells.length || !this.clear(px, py, cells[k + 1][0], cells[k + 1][1])) { out.push(cells[k]); [px, py] = cells[k] }
    return out
  }
}
