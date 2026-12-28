/** Nét vẽ dạng vector, mã hoá gọn, vẽ lại giống hệt nhau trên điện thoại và TV. */
export const S = 800
/** Cỡ bút theo đơn vị giấy. */
export const SIZES = [4, 9, 18, 34, 64]
/** p: bút, e: tẩy, f: đổ màu, l: thẳng, r/R: khung/khối chữ nhật, o/O: viền/khối bầu dục, c: xoá trắng. */
export type Tool = 'p' | 'e' | 'f' | 'l' | 'r' | 'R' | 'o' | 'O' | 'c'
/** Một nét: công cụ(1) + màu hex(6) + cỡ(1) + toạ độ. */
export type Op = string
export const MAX_OP = 8000, MAX_OPS = 700, MAX_INK = 60_000
export const WHITE = '#ffffff'

const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const IX: Record<string, number> = {}
for (let i = 0; i < 64; i++) IX[AB[i]] = i
const fit = (v: number) => (v < 0 ? 0 : v > S - 1 ? S - 1 : Math.round(v)) || 0
const two = (v: number) => AB[v >> 6] + AB[v & 63]

/** pts: [x0,y0,x1,y1,...]. Điểm đầu ghi tuyệt đối, sau đó ghi độ lệch; lệch xa thì ghi lại tuyệt đối sau ký tự thoát. */
export function encode(t: Tool, color: string, size: number, pts: number[]): Op {
  let out = t + color.slice(1).toLowerCase() + size, px = 0, py = 0
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const x = fit(pts[i]), y = fit(pts[i + 1]), dx = x - px, dy = y - py
    if (!i) out += two(x) + two(y)
    else if (!dx && !dy) continue
    else if (Math.abs(dx) <= 31 && Math.abs(dy) <= 31) out += AB[dx + 32] + AB[dy + 32]
    else out += 'A' + two(x) + two(y)
    px = x; py = y
    if (out.length > MAX_OP - 10) break
  }
  return out
}
export interface Stroke { t: Tool; c: string; w: number; p: number[] }
export function decode(op: Op): Stroke {
  const p: number[] = []
  let i = 8, x = 0, y = 0
  const num = () => { const v = IX[op[i]] * 64 + IX[op[i + 1]]; i += 2; return v }
  while (i < op.length) {
    if (!p.length) { x = num(); y = num() }
    else if (op[i] === 'A') { i++; x = num(); y = num() }
    else { x += IX[op[i]] - 32; y += IX[op[i + 1]] - 32; i += 2 }
    if (!(x >= 0 && y >= 0)) break
    p.push(fit(x), fit(y))
  }
  return { t: op[0] as Tool, c: '#' + op.slice(1, 7), w: SIZES[Number(op[7])] ?? SIZES[1], p }
}
const SHAPE = /^[peflrRoOc][0-9a-f]{6}[0-4][A-Za-z0-9+/]*$/
export const isOp = (x: unknown): x is Op => typeof x === 'string' && x.length <= MAX_OP && SHAPE.test(x)
/** Lọc dữ liệu lạ, chặn trần số nét và tổng dung lượng. */
export function cleanOps(x: unknown, room = MAX_INK, count = MAX_OPS): Op[] {
  const out: Op[] = []
  if (!Array.isArray(x)) return out
  for (const o of x) {
    if (!isOp(o)) continue
    if (out.length >= count || (room -= o.length) < 0) break
    out.push(o)
  }
  return out
}
export const inkSize = (ops: Op[]) => ops.reduce((s, o) => s + o.length, 0)
/** Dấu vân tay ngắn để máy gửi biết màn hình chính đã nhận đúng. */
export function hashOps(ops: Op[]): number {
  let h = 2166136261
  for (const o of ops) { for (let i = 0; i < o.length; i++) h = Math.imul(h ^ o.charCodeAt(i), 16777619); h = Math.imul(h ^ 124, 16777619) }
  return h >>> 0
}
/** Bỏ bớt điểm thừa trên đường gần thẳng (Ramer-Douglas-Peucker). */
export function simplify(p: number[], eps = 1.1): number[] {
  const n = p.length / 2
  if (n < 3) return p
  const keep = new Uint8Array(n), stack: [number, number][] = [[0, n - 1]]
  keep[0] = keep[n - 1] = 1
  while (stack.length) {
    const [a, b] = stack.pop()!, ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, len = Math.hypot(dx, dy)
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) {
      const d = len ? Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / len : Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay)
      if (d > far) { far = d; at = i }
    }
    if (far > eps) { keep[at] = 1; stack.push([a, at], [at, b]) }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1])
  return out
}

/* ---------- Vẽ ---------- */
type G = CanvasRenderingContext2D
function setup(g: G, s: Stroke) {
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = s.w
  g.strokeStyle = g.fillStyle = s.t === 'e' ? WHITE : s.c
}
/** Vẽ đoạn từ điểm thứ from tới điểm to (đếm theo điểm) của một nét bút, làm mượt qua trung điểm. */
export function penPart(g: G, s: Stroke, from: number, to: number) {
  const p = s.p, n = p.length / 2
  if (!n) return
  setup(g, s)
  if (n === 1) { g.beginPath(); g.arc(p[0], p[1], s.w / 2, 0, 7); g.fill(); return }
  const mx = (i: number) => (p[i * 2] + p[i * 2 + 2]) / 2, my = (i: number) => (p[i * 2 + 1] + p[i * 2 + 3]) / 2
  g.beginPath()
  const a = Math.max(0, from), b = Math.min(n, to)
  if (a <= 0) { g.moveTo(p[0], p[1]); g.lineTo(mx(0), my(0)) } else g.moveTo(mx(a - 1), my(a - 1))
  for (let i = Math.max(1, a); i < b - 1; i++) g.quadraticCurveTo(p[i * 2], p[i * 2 + 1], mx(i), my(i))
  if (b >= n) g.lineTo(p[n * 2 - 2], p[n * 2 - 1])
  g.stroke()
}
export function paintStroke(g: G, s: Stroke) {
  const p = s.p
  if (s.t === 'c') { g.fillStyle = WHITE; g.fillRect(0, 0, S, S); return }
  if (s.t === 'p' || s.t === 'e') { penPart(g, s, 0, p.length / 2); return }
  if (p.length < 2) return
  if (s.t === 'f') { flood(g, p[0], p[1], s.c); return }
  setup(g, s)
  const x0 = p[0], y0 = p[1], x1 = p[p.length - 2], y1 = p[p.length - 1]
  g.beginPath()
  if (s.t === 'l') { g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
  else if (s.t === 'r') g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) || 1, Math.abs(y1 - y0) || 1)
  else if (s.t === 'R') g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
  else { g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2 || 1, Math.abs(y1 - y0) / 2 || 1, 0, 0, 7); if (s.t === 'O') g.fill(); else g.stroke() }
}
export const blank = (g: G) => { g.fillStyle = WHITE; g.fillRect(0, 0, S, S) }
export function paint(g: G, ops: Op[]) { blank(g); for (const o of ops) paintStroke(g, decode(o)) }

/** Đổ màu theo vùng trên ảnh RGBA, lan thêm một điểm ảnh ra viền khử răng cưa để không còn khe trắng. */
export function floodData(d: Uint8ClampedArray, W: number, H: number, x: number, y: number, r: number, gr: number, b: number, tol = 96) {
  x = Math.max(0, Math.min(W - 1, x | 0)); y = Math.max(0, Math.min(H - 1, y | 0))
  const at = (y * W + x) * 4, sr = d[at], sg = d[at + 1], sb = d[at + 2]
  const like = (i: number) => Math.abs(d[i * 4] - sr) + Math.abs(d[i * 4 + 1] - sg) + Math.abs(d[i * 4 + 2] - sb) <= tol
  const mask = new Uint8Array(W * H), stack = [y * W + x]
  while (stack.length) {
    let i = stack.pop()!
    if (mask[i] || !like(i)) continue
    const row = i - (i % W), end = row + W
    while (i > row && !mask[i - 1] && like(i - 1)) i--
    let up = false, down = false
    for (; i < end && !mask[i] && like(i); i++) {
      mask[i] = 1
      if (i >= W) { const u = !mask[i - W] && like(i - W); if (u && !up) stack.push(i - W); up = u }
      if (i + W < W * H) { const v = !mask[i + W] && like(i + W); if (v && !down) stack.push(i + W); down = v }
    }
  }
  const put = (i: number) => { const k = i * 4; d[k] = r; d[k + 1] = gr; d[k + 2] = b; d[k + 3] = 255 }
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== 1) continue
    put(i)
    const cx = i % W
    for (const j of [cx ? i - 1 : -1, cx < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < mask.length && !mask[j]) { mask[j] = 2; put(j) }
  }
}
function flood(g: G, x: number, y: number, color: string) {
  const img = g.getImageData(0, 0, S, S), n = parseInt(color.slice(1), 16)
  floodData(img.data, S, S, x, y, n >> 16, (n >> 8) & 255, n & 255)
  g.putImageData(img, 0, 0)
}

/** Vẽ lại từng nét theo tiến độ: chỉ vẽ thêm phần mới nên mượt. */
const cost = (s: Stroke) => (s.t === 'p' || s.t === 'e' ? Math.max(2, s.p.length / 2) : s.t === 'f' || s.t === 'c' ? 6 : 10)
export class Replay {
  private list: Stroke[]
  private i = 0
  private j = 0
  private used = 0
  total: number
  constructor(private g: G, ops: Op[], base: Op[] = []) {
    this.list = ops.map(decode)
    this.total = this.list.reduce((s, o) => s + cost(o), 0)
    paint(g, base)
  }
  /** u: số đơn vị đã đi qua kể từ đầu. */
  to(u: number) {
    while (this.i < this.list.length) {
      const s = this.list[this.i], c = cost(s)
      if (u >= this.used + c) {
        if (s.t === 'p' || s.t === 'e') penPart(this.g, s, this.j, s.p.length / 2); else paintStroke(this.g, s)
        this.used += c; this.i++; this.j = 0
      } else {
        const k = Math.floor(u - this.used)
        if ((s.t === 'p' || s.t === 'e') && k > this.j + 1) { penPart(this.g, s, this.j, k); this.j = k - 1 }
        break
      }
    }
    return this.i >= this.list.length
  }
}
/** Thời gian diễn lại một bức, giây. */
export const replayTime = (ops: Op[]) => Math.max(1.6, Math.min(7.5, ops.reduce((s, o) => s + o.length, 0) / 420))

export const makeCanvas = (n = S): [HTMLCanvasElement, G] => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d', { willReadFrequently: true })!] }
/** Bức vẽ thu nhỏ để bày phòng tranh hay in album. */
export function thumb(ops: Op[], n: number): HTMLCanvasElement {
  const [big, g] = makeCanvas()
  paint(g, ops)
  if (n === S) return big
  const [c, k] = makeCanvas(n)
  k.imageSmoothingQuality = 'high'
  k.drawImage(big, 0, 0, n, n)
  return c
}
