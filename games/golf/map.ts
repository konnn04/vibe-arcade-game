/** Bản đồ nhìn từ trên cho tay cầm: vẽ sân một lần, mỗi khung chỉ xoay và thêm bóng, vật cản, đường ngắm. */
import { BR, CUP, type Hole } from './geo'
import { boatAt, cannonAim, gateUp, makeBall, shoot, simulate, slideAt, walkerAt } from './physics'
import { FX } from './sim'

const S = 40
const { sin, cos, PI, hypot, atan2, min, max, floor } = Math
export function paintHole(h: Hole) {
  const c = document.createElement('canvas')
  c.width = Math.round((h.x1 - h.x0) * S); c.height = Math.round((h.y1 - h.y0) * S)
  const g = c.getContext('2d')!, X = (x: number) => (x - h.x0) * S, Y = (y: number) => (h.y1 - y) * S
  const step = 0.125
  for (let y = h.y0; y < h.y1; y += step) for (let x = h.x0; x < h.x1; x += step) {
    const cx = x + step / 2, cy = y + step / 2
    if (h.sdf(cx, cy) > 0.02) continue
    const z = h.height(cx, cy), check = (floor(cx + 100) + floor(cy + 100)) & 1
    let col = `hsl(112 ${check ? 44 : 40}% ${max(30, min(70, 45 + z * 15))}%)`
    if (h.zone(cx, cy, 'water')) col = '#3a9ac8'
    else if (h.zone(cx, cy, 'sand')) col = '#e8cf88'
    else if (h.zone(cx, cy, 'mud')) col = '#7a5638'
    else if (h.zone(cx, cy, 'ice')) col = '#cdeefc'
    else if (h.zone(cx, cy, 'boost')) col = '#ff9a1a'
    else if (h.zone(cx, cy, 'flow')) col = '#4a98c0'
    g.fillStyle = col
    g.fillRect(X(x), Y(y + step), step * S + 1, step * S + 1)
  }
  g.strokeStyle = '#fff4d8'; g.lineWidth = 6; g.lineCap = 'round'
  g.beginPath()
  for (const s of h.segs) { g.moveTo(X(s.x1), Y(s.y1)); g.lineTo(X(s.x2), Y(s.y2)) }
  g.stroke()
  // Chiều dòng chảy, gió
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5
  for (const z of h.def.z ?? []) {
    if (z.k !== 'flow' && z.k !== 'wind') continue
    const s = z.s
    if (s.k !== 'box') continue
    const a = atan2(z.dx ?? 0, z.dy ?? 0)
    for (let x = s.x - s.w / 2 + 0.8; x < s.x + s.w / 2; x += 1.6) {
      g.save(); g.translate(X(x), Y(s.y)); g.rotate(a); g.beginPath(); g.moveTo(-12, 8); g.lineTo(0, -8); g.lineTo(12, 8); g.stroke(); g.restore()
    }
  }
  return c
}
/** Hướng nên ngắm: thẳng lỗ nếu thoáng, không thì hướng đi được gần lỗ hơn. */
export function aimAt(h: Hole, x: number, y: number) {
  const [cx, cy] = h.def.cup, direct = atan2(cx - x, cy - y)
  const reach = (a: number, len: number) => { for (let d = 0.3; d <= len; d += 0.3) if (h.sdf(x + sin(a) * d, y + cos(a) * d) > 0) return d - 0.3; return len }
  const to = hypot(cx - x, cy - y)
  if (reach(direct, to) >= to - 0.4) return direct
  let best = direct, score = 1e9
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * PI * 2, d = reach(a, 5)
    if (d < 0.9) continue
    const w = h.way(x + sin(a) * d, y + cos(a) * d)
    if (w < score) { score = w; best = a }
  }
  return best
}
export interface MapView { a: number; p: number; over: boolean; zoom: number; t: number; aid: string; colors: string[]; me: number; can: boolean; balls: [number, number, number, number][]; box: [number, number][]; lan: [number, number][]; fx: number }
export function drawMap(g: CanvasRenderingContext2D, h: Hole, img: HTMLCanvasElement, v: MapView) {
  const W = g.canvas.width, H = g.canvas.height, me = v.balls[v.me], X = (x: number) => (x - h.x0) * S, Y = (y: number) => (h.y1 - y) * S
  g.clearRect(0, 0, W, H)
  g.save()
  if (v.over || !me) {
    // Sân dài trên khung ngang thì xoay ngang cho to
    const turn = (img.height > img.width) !== (H > W)
    const k = min(W / (turn ? img.height : img.width), H / (turn ? img.width : img.height)) * 0.96
    g.translate(W / 2, H / 2); g.scale(k, k); if (turn) g.rotate(PI / 2); g.translate(-img.width / 2, -img.height / 2)
  } else {
    const k = (min(W, H) / (8 * S)) * v.zoom
    g.translate(W / 2, H * 0.66); g.scale(k, k); g.rotate(-v.a); g.translate(-X(me[0]), -Y(me[1]))
  }
  g.drawImage(img, 0, 0)
  const dot = (x: number, y: number, r: number, fill: string, line?: string) => { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = 4; g.strokeStyle = line; g.stroke() } }
  const bar = (x1: number, y1: number, x2: number, y2: number, color: string, w = 0.2) => { g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.lineWidth = w * S; g.strokeStyle = color; g.lineCap = 'round'; g.stroke() }
  const [cx, cy] = h.def.cup
  dot(cx, cy, CUP, '#14101c', '#fff')
  bar(cx, cy, cx, cy + 0.9, '#fff', 0.07)
  g.fillStyle = '#ff3a30'; g.beginPath(); g.moveTo(X(cx), Y(cy + 0.9)); g.lineTo(X(cx + 0.6), Y(cy + 0.7)); g.lineTo(X(cx), Y(cy + 0.5)); g.fill()
  for (const o of h.def.o ?? []) {
    if (o.k === 'bumper') dot(o.x, o.y, o.r, '#ff5a3a', '#ffe04a')
    else if (o.k === 'post') dot(o.x, o.y, o.r, '#8a5a34', '#3a2414')
    else if (o.k === 'spin') { for (let j = 0; j < o.n; j++) { const a = (o.ph ?? 0) + o.v * v.t + (j / o.n) * PI * 2; bar(o.x, o.y, o.x + sin(a) * o.len, o.y + cos(a) * o.len, j % 2 ? '#ffd04a' : '#e0402e') } }
    else if (o.k === 'slide') { const [x, y] = slideAt(o, v.t), dx = (sin(o.a) * o.len) / 2, dy = (cos(o.a) * o.len) / 2; bar(x - dx, y - dy, x + dx, y + dy, '#e0402e', 0.28) }
    else if (o.k === 'gate') bar(o.x1, o.y1, o.x2, o.y2, gateUp(o, v.t) ? '#e0402e' : 'rgba(224,64,46,.22)')
    else if (o.k === 'walker') { const [x, y] = walkerAt(o, v.t); dot(x, y, o.r, o.look === 'duck' ? '#fff6e0' : o.look === 'lion' ? '#e0402e' : o.look === 'cat' ? '#e8963a' : '#3a6ac0', '#1b1530') }
    else if (o.k === 'boat') { const [x, y] = boatAt(o, v.t); g.fillStyle = '#a86a3a'; g.fillRect(X(x - o.w / 2), Y(y + o.d / 2), o.w * S, o.d * S) }
    else if (o.k === 'pipe') { dot(o.x, o.y, 0.36, '#14101c', '#22d080'); dot(o.ox, o.oy, 0.28, '#22d080', '#fff'); bar(o.ox, o.oy, o.ox + sin(o.dir) * 0.6, o.oy + cos(o.dir) * 0.6, '#22d080', 0.1) }
    else if (o.k === 'loop') { g.beginPath(); g.ellipse(X(o.x), Y(o.y), 0.5 * S, o.r * 0.7 * S, o.dir, 0, 7); g.lineWidth = 8; g.strokeStyle = '#ffd04a'; g.stroke() }
    else if (o.k === 'cannon') { const a = cannonAim(o, v.t + 0.9), L = hypot(o.tx - o.x, o.ty - o.y); dot(o.x, o.y, 0.45, '#2a2438', '#ffd04a'); bar(o.x, o.y, o.x + sin(a) * 0.8, o.y + cos(a) * 0.8, '#2a2438', 0.3); dot(o.x + sin(a) * L, o.y + cos(a) * L, 0.55, 'rgba(255,90,40,.35)', '#ff5a2a') }
  }
  for (const [x, y] of v.box) { g.fillStyle = '#ffc820'; g.fillRect(X(x) - 9, Y(y) - 9, 18, 18) }
  for (const [x, y] of v.lan) dot(x, y, 0.2, '#ff4a2a', '#ffd04a')
  v.balls.forEach((b, i) => { if (i !== v.me && !b[3]) dot(b[0], b[1], BR, v.colors[i], '#1b1530') })
  if (me && !me[3]) {
    if (v.can && v.aid !== 'off') {
      const b = makeBall(h, me[0], me[1]); b.z = me[2]
      b.mod.ghost = !!(v.fx & FX.ghost); b.mod.ice = !!(v.fx & FX.slip)
      shoot(b, v.a, v.p > 0.03 ? v.p : 0.42, v.fx & FX.rocket ? 1.4 : 1)
      const len = v.aid === 'short' ? 2 : v.p > 0.03 ? 2 + v.p * 6 : 3
      let gone = 0, next = 0.3, px = b.x, py = b.y
      simulate(h, b, v.t, 4, (q) => { gone += hypot(q.x - px, q.y - py); px = q.x; py = q.y; if (q.st === 3) return true; if (gone >= next) { dot(q.x, q.y, 0.075 * (1 - (gone / len) * 0.5), '#fff'); next += 0.3 } return gone > len })
    }
    if (v.can) bar(me[0], me[1], me[0] + sin(v.a) * (0.6 + v.p), me[1] + cos(v.a) * (0.6 + v.p), v.colors[v.me], 0.09)
    dot(me[0], me[1], BR * 1.25, v.colors[v.me], '#fff')
  }
  g.restore()
}
