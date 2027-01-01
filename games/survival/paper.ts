import { getGfx, rng } from '@arcade/sdk'
import { gap, ground, houses, mapId, NGOC, ISLE, sandy, roads, SPAN, trees } from './island'

/** Tấm nền vẽ sẵn của cả đảo: vừa trải lên mặt đất, vừa làm bản đồ trên HUD. */
const PX = getGfx().lite ? 1024 : 2048
let sheet: HTMLCanvasElement | null = null, drawn = ''
export function paper() {
  if (sheet && drawn === mapId()) return sheet
  drawn = mapId(); const home = drawn === 'dao'
  const c = (sheet = document.createElement('canvas')), k = PX / SPAN, rand = rng(77)
  c.width = c.height = PX
  const g = c.getContext('2d')!
  // Lớp đất, cỏ, cát theo độ cao
  const n = getGfx().lite ? 450 : 900, low = document.createElement('canvas'); low.width = low.height = n
  const l = low.getContext('2d')!, im = l.createImageData(n, n), step = SPAN / n
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)))
  const grass = home ? [122, 168, 74] : [146, 170, 72], lush = home ? [84, 142, 66] : [98, 146, 62], dry = home ? [172, 178, 92] : [206, 184, 98], red = [178, 104, 66], sand = [238, 214, 154], bed = [150, 150, 104], rock = [142, 126, 104], rice = [168, 196, 72], gold = [222, 196, 84]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) * step - SPAN / 2, z = (j + .5) * step - SPAN / 2, h = ground(x, z), slope = Math.hypot(ground(x + 2, z) - h, ground(x, z + 2) - h) / 2
    const noise = .5 + .25 * Math.sin(x / 19 + Math.sin(z / 13)) + .25 * Math.sin(z / 23 + Math.cos(x / 17))
    let q = noise < .5 ? mix(lush, grass, noise * 2) : mix(grass, dry, noise * 2 - 1)
    const hill = Math.hypot(x + 216, z + 92)
    if (!home) {
      if (Math.hypot(x + 240, z + 48) < 96) q = mix(q, red, Math.max(0, noise * 1.5 - .55) * Math.min(1, (96 - Math.hypot(x + 240, z + 48)) / 26))
      // Đồi chè xếp hàng quanh Đà Lạt
      const tea = Math.max(Math.hypot((x + 262) / 1.2, z - 70), 0), t2 = Math.hypot(x + 118, z - 196); if (Math.min(tea, t2) < 36 && slope < .7) q = Math.sin(h * 3.4 + x * .5) > .1 ? [70, 128, 58] : [120, 150, 76]
      if (sandy(x, z) && h > 0) q = mix([236, 178, 108], [250, 214, 150], noise * .8 + slope * .5 + .12 * Math.sin(h * 9 + x * .4))
    } else if (hill < 104 && h > 5) { const b = h / 2.3, k = b % 1; q = slope > 1.25 ? mix(lush, rock, .5) : k < .3 ? mix(lush, [92, 74, 44], .35 + .3 * noise) : mix(Math.floor(b) % 3 ? rice : lush, gold, noise * .8) }
    if ((!home || hill >= 104 || h <= 5) && slope > .55 && !sandy(x, z)) q = mix(q, rock, (slope - .55) * 2.2)
    if (h < 1.9) q = mix(q, sand, (1.9 - h) * 1.6)
    if (h < .2) q = mix(sand, bed, (.2 - h) * .7)
    const o = (j * n + i) * 4, v = .95 + rand() * .1
    for (let a = 0; a < 3; a++) im.data[o + a] = q[a] * v
    im.data[o + 3] = 255
  }
  l.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, PX, PX)
  g.setTransform(k, 0, 0, k, PX / 2, PX / 2)
  const R = (c: string, x: number, z: number, w: number, d: number) => { g.fillStyle = c; g.fillRect(x - w / 2, z - d / 2, w, d) }
  // Ruộng lúa Miền Tây
  if (home) for (let x = -300; x < -118; x += 15) for (let z = 98; z < 246; z += 11) {
    const X = x + 7, Z = z + 5
    if ([[0, 0], [6, 0], [-6, 0], [0, 4], [0, -4]].some(([a, b]) => ground(X + a, Z + b) < 1.7 || roads.some((r) => gap(r, X + a, Z + b) < 1)) || houses.some((h) => Math.abs(h.x - X) < h.w / 2 + 8 && Math.abs(h.z - Z) < h.d / 2 + 6)) continue
    R('#8a7a48', X, Z, 14.6, 10.6); R(['#a9c94c', '#8fbe50', '#c9cf5a', '#e0c65c', '#7fb4a0', '#9cc54e'][Math.floor(rand() * 6)], X, Z, 13.4, 9.4)
    g.fillStyle = '#3f6a2a44'; for (let a = -6; a < 6; a += 1.1) g.fillRect(X + a, Z - 4.5, .35, 9)
  }
  // Nền gạch của khu phố rồi tới vỉa hè, lòng đường
  g.lineJoin = 'round'; g.lineCap = 'round'
  const line = (r: (typeof roads)[0], w: number, c: string, dash: number[] = [], cap: CanvasLineCap = 'round') => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.setLineDash(dash); g.beginPath(); r.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); g.setLineDash([]) }
  const town = roads.filter((r) => r.town), dirt = roads.filter((r) => !r.town)
  for (const h of houses) if (['ong', 'hoian', 'chungcu'].includes(h.kind)) R('#c6b69c', h.x, h.z, h.w + 7, h.d + 7)
  if (home) { R('#d9c7a2', 24, 178, 62, 40); R('#dcc9a6', 100, 184, 58, 34); R('#ccc3b4', 102, 244, 64, 54); R('#c9a57e', 26, -226, 42, 44); R('#cfb48e', 91, -278, 42, 46); R('#d6c39c', -135, -192, 19, 19) }
  else for (const h of houses) if (['cotco', 'khue', 'vanmieu', 'motcot', 'ducba', 'buudien', 'cham', 'rong', 'haidang'].includes(h.kind)) R(h.kind === 'cham' ? '#c79a72' : h.kind === 'rong' ? '#b9825a' : '#d6c39c', h.x, h.z, h.w + 8, h.d + 8)
  g.strokeStyle = '#8b755633'; g.lineWidth = .25; g.beginPath()
  for (const [x, z, w, d] of home ? [[24, 178, 62, 40], [100, 184, 58, 34], [102, 244, 64, 54]] : []) { for (let a = -w / 2; a <= w / 2; a += 2) { g.moveTo(x + a, z - d / 2); g.lineTo(x + a, z + d / 2) } for (let a = -d / 2; a <= d / 2; a += 2) { g.moveTo(x - w / 2, z + a); g.lineTo(x + w / 2, z + a) } } g.stroke()
  for (const r of dirt) { line(r, r.w + 1.6, '#8f7a4c99'); line(r, r.w, home ? '#c09a66' : '#bd7a4e'); line(r, r.w * .55, home ? '#cfae7c' : '#cf9263'); line(r, r.w * .2, '#b3a05c') }
  for (const r of town) line(r, r.w + 5.4, '#a8977c', [], 'square')
  for (const r of town) line(r, r.w + 4.8, '#dccdb2', [], 'square')
  for (const r of town) line(r, r.w + .7, '#efe6d2', [], 'square')
  for (const r of town) line(r, r.w, '#6a6b70', [], 'square')
  for (const r of town) if (r.w > 6.5) line(r, .32, '#f3e3a4', [3, 3.4], 'butt')
  // Vạch qua đường ở các ngã tư
  for (const r of town) if (r.w > 6.5) for (const o of town) if (o !== r && o.w > 6.5) {
    const v = r.p[0][0] === r.p[1][0], w = o.p[0][0] === o.p[1][0]; if (v === w) continue
    const [V, H] = v ? [r, o] : [o, r], x = V.p[0][0], z = H.p[0][1], z0 = Math.min(V.p[0][1], V.p[1][1]), z1 = Math.max(V.p[0][1], V.p[1][1]), x0 = Math.min(H.p[0][0], H.p[1][0]), x1 = Math.max(H.p[0][0], H.p[1][0])
    if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) continue
    if (v) for (const s of [-1, 1]) { const Z = z + s * (H.w / 2 + 3); if (Z > z0 && Z < z1) for (let a = -V.w / 2 + .8; a < V.w / 2 - .4; a += 1.3) R('#f2efe6', x + a, Z, .7, 2.6) }
    else for (const s of [-1, 1]) { const X = x + s * (V.w / 2 + 3); if (X > x0 && X < x1) for (let a = -H.w / 2 + .8; a < H.w / 2 - .4; a += 1.3) R('#f2efe6', X, z + a, 2.6, .7) }
  }
  // Bóng đất dưới chân nhà và gốc cây
  g.save(); g.shadowColor = 'rgba(38,26,30,.75)'; g.shadowBlur = 9
  for (const h of houses) if (!['longbien', 'bason', 'go', 'thehuc', 'chuacau', 'be', 'vanmieu'].includes(h.kind)) R('#8d8272', h.x, h.z, h.w - 1, h.d - 1)
  g.restore()
  g.fillStyle = '#2b3a2230'; for (const t of trees) { g.beginPath(); g.arc(t.x, t.z, 1.7 * t.s, 0, 7); g.fill() }
  for (const i of [NGOC, ISLE]) { g.strokeStyle = '#cfc6ae'; g.lineWidth = .7; g.beginPath(); g.arc(i.x, i.z, i.r - 2.4, 0, 7); g.stroke() }
  return c
}
/** Bản đồ cho HUD: thêm nước và mái nhà lên trên tấm nền. */
export function chartMap() {
  const n = 900, c = document.createElement('canvas'); c.width = c.height = n
  const g = c.getContext('2d')!, im = g.createImageData(n / 2, n / 2)
  g.drawImage(paper(), 0, 0, n, n)
  for (let j = 0; j < n / 2; j++) for (let i = 0; i < n / 2; i++) { const h = ground(i * 2 - 449, j * 2 - 449), o = (j * n / 2 + i) * 4; if (h < 0) { const d = Math.min(1, -h / 4); im.data.set([74 - 45 * d, 178 - 50 * d, 190 - 28 * d, 255], o) } }
  const w = document.createElement('canvas'); w.width = w.height = n / 2; w.getContext('2d')!.putImageData(im, 0, 0); g.drawImage(w, 0, 0, n, n)
  g.translate(450, 450)
  for (const h of houses) {
    g.fillStyle = h.solid ? '#fff2c4' : ['ngoi', 'hoian', 'sapa'].includes(h.kind) ? '#c8583c' : h.color; g.strokeStyle = '#3a2c2c'; g.lineWidth = h.solid ? 1.2 : .7
    const [w0, d0] = h.kind === 'vanmieu' ? [6, 6] : [h.w, h.d]; g.fillRect(h.x - w0 / 2, h.z - d0 / 2, w0, d0); g.strokeRect(h.x - w0 / 2, h.z - d0 / 2, w0, d0)
  }
  return c
}
