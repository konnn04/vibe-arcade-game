import type { Box } from '../fps/world'

/**
 * Khung của từng kiểu nhà, theo ảnh thật ở Hà Nội, Sài Gòn, Hội An. Mặt tiền quay về +z, gốc nằm giữa nền.
 * Hộp m='go' chỉ chắn người, scenery.ts vẽ phần đó đẹp hơn (mái ngói, trụ tròn…).
 */
export type Kind = 'ong' | 'chungcu' | 'ngoi' | 'hoian' | 'sapa' | 'be' | 'go' | 'rua' | 'ngocson' | 'thehuc' | 'cotco' | 'khue' | 'vanmieu' | 'motcot' | 'benthanh' | 'ducba' | 'buudien' | 'bitexco' | 'landmark' | 'longbien' | 'bason' | 'chuacau' | 'cham' | 'rong' | 'haidang'
type P3 = [number, number, number]
export interface Plan { w: number; d: number; boxes: Box[]; stops: P3[]; loot: P3[]; solid?: boolean }
export const FL = 3.6
class Make {
  boxes: Box[] = []
  /** x, z là tâm; y là đáy. */
  b(x: number, y: number, z: number, w: number, h: number, d: number, c: string, hide = false) { this.boxes.push({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, m: hide ? 'go' : '', c }); return this }
  /** Vách dọc theo x có các ô hở [tâm, rộng, đáy, đỉnh]. */
  wallX(z: number, x0: number, x1: number, y: number, h: number, c: string, holes: P4[] = [], t = .3) { this.wall(x0, x1, y, h, holes, (a, e, lo, hi) => this.b((a + e) / 2, lo, z, e - a, hi - lo, t, c)); return this }
  wallZ(x: number, z0: number, z1: number, y: number, h: number, c: string, holes: P4[] = [], t = .3) { this.wall(z0, z1, y, h, holes, (a, e, lo, hi) => this.b(x, lo, (a + e) / 2, t, hi - lo, e - a, c)); return this }
  private wall(a: number, e: number, y: number, h: number, holes: P4[], put: (a: number, e: number, lo: number, hi: number) => void) {
    let at = a
    for (const [c, w, lo, hi] of [...holes].sort((p, q) => p[0] - q[0])) {
      if (c - w / 2 > at + .01) put(at, c - w / 2, y, y + h)
      if (lo > .01) put(c - w / 2, c + w / 2, y, y + lo)
      if (hi < h - .01) put(c - w / 2, c + w / 2, y + hi, y + h)
      at = c + w / 2
    }
    if (e > at + .01) put(at, e, y, y + h)
  }
  /** Bậc thềm đi lên theo -z, bắt đầu ở mặt trước z. */
  steps(x: number, z: number, w: number, n: number, y: number, c: string, rise = .42, run = .5) { for (let i = 0; i < n; i++) this.b(x, y, z + (n - i - .5) * run, w, rise * (i + 1), run, c); return this }
  /** Cầu thang đi bộ thật: bắt đầu ở (x, z) trên sàn y, lên cao H theo hướng dx, dz; trả về ô phải khoét ở sàn trên. */
  stair(x: number, y: number, z: number, H: number, dx: number, dz: number, w: number, c: string): Hole {
    const n = Math.ceil(H / .46), run = .5, L = (n - 1) * run
    for (let i = 0; i < n - 1; i++) { const at = (i + .5) * run; this.b(x + dx * at, y + H * (i + 1) / n - .34, z + dz * at, dx ? run + .03 : w, .34, dx ? w : run + .03, c) }
    // Lan can quanh lỗ sàn, chừa đầu trên để bước ra
    const s = Math.sign(dx ? -z : -x) || 1, m = L / 2
    if (dx) this.b(x + dx * m, y + H, z + s * (w / 2 + .05), L, .95, .08, dark); else this.b(x + s * (w / 2 + .05), y + H, z + dz * m, .08, .95, L, dark)
    return dx ? [Math.min(x, x + dx * L), Math.max(x, x + dx * L), z - w / 2, z + w / 2] : [x - w / 2, x + w / 2, Math.min(z, z + dz * L), Math.max(z, z + dz * L)]
  }
  /** Tấm sàn khoét một ô cho cầu thang. */
  slab(x: number, y: number, z: number, w: number, h: number, d: number, c: string, o?: Hole) {
    if (!o) return this.b(x, y, z, w, h, d, c)
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, [a, e, f, g] = o
    const put = (p: number, q: number, r: number, s: number) => { if (q - p > .02 && s - r > .02) this.b((p + q) / 2, y, (r + s) / 2, q - p, h, s - r, c) }
    put(x0, x1, z0, f); put(x0, x1, g, z1); put(x0, a, f, g); put(e, x1, f, g); return this
  }
}
type Hole = [x0: number, x1: number, z0: number, z1: number]
type P4 = [number, number, number, number]
const cream = '#fbf3dc', stone = '#bdb6a8', tile = '#b4503a', dark = '#3d4a58'
/** Mái dốc đi được: vài lớp hộp ẩn nhỏ dần, mỗi lớp không cao quá một bước chân. */
function roof(k: Make, w: number, d: number, y: number, h: number, along: 'x' | 'z' | 'hip' = 'hip', x = 0, z = 0) {
  const n = Math.max(2, Math.ceil(h / .5))
  for (let i = 0; i < n; i++) { const u = 1 - i / n; k.b(x, y + h * i / n, z, along === 'x' ? w : Math.max(w * u, w - d * (1 - u)), h / n, along === 'z' ? d : Math.max(d * u, d - w * (1 - u)), tile, true) }
}

function tube(levels: number, c: string): Plan {
  const k = new Make(), w = 5.3, d = 12, s = w / 2 - .14, loot: P3[] = []
  k.b(0, -2, 0, w, 2.12, d + .5, stone)
  for (let l = 0; l < levels; l++) {
    const y = .12 + l * FL
    k.b(-s, y, 0, .28, FL, d, c).b(s, y, 0, .28, FL, d, c)
    k.wallX(-5.86, -s, s, y, FL, c, [[0, 1.7, l ? .95 : 0, 2.5]])
    if (l) {
      k.wallX(5.86, -s, s, y, FL, c, [[0, 2.7, 0, 2.6]])
      k.b(0, y - .24, 6.6, w - .2, .24, 1.3, cream).b(0, y, 7.16, w - .2, .92, .1, dark, true)
      for (const i of [-1, 1]) k.b(i * (s - .1), y, 6.55, .1, .92, 1.2, dark, true)
      loot.push([-.9, y, -.5])
    } else k.wallX(5.86, -s, s, y, FL, c, [[0, w - 1.1, 0, 2.9]])
    k.slab(0, y + FL - .22, 0, w - .3, .22, d - .3, '#8f8a80', k.stair(1.78, y, 2, FL, 0, -1, 1.18, '#c9a06a'))
  }
  loot.unshift([-.9, .12, 1.5])
  const top = .12 + levels * FL
  k.b(1.78, top, 2.05, 1.26, .95, .08, dark).b(0, top, 5.86, w, .7, .25, cream).b(0, top, -5.86, w, .7, .25, c).b(-1.2, top, -4.4, 2.2, 2.3, 2.4, c)
  return { w, d: 14, boxes: k.boxes, stops: [], loot }
}
function flats(levels: number, c: string): Plan {
  const k = new Make(), loot: P3[] = []
  k.b(0, -2, 0, 14.6, 2.15, 11.6, stone)
  for (let l = 0; l < levels; l++) {
    const y = .15 + l * FL
    for (const s of [-1, 1]) {
      k.wallZ(s * 6.85, -5.5, 5.5, y, FL, c, [[0, 1.6, 1, 2.5]])
      k.wallX(s * 5.35, -6.85, 6.85, y, FL, c, [[-4, 2.2, .9, 2.5], [0, 2.6, l ? .95 : 0, 2.6], [4, 2.2, .9, 2.5]])
      if (l) k.b(0, y - .2, s * 6, 12.6, .2, 1.1, cream)
    }
    k.slab(0, y + FL - .22, 0, 13.7, .22, 10.7, '#8f8a80', k.stair(-6.05, y, 2.4, FL, 0, -1, 1.25, '#c9a06a')); loot.push([3, y, 0])
  }
  const top = .15 + levels * FL
  for (const s of [-1, 1]) k.b(0, top, s * 5.4, 14, .75, .25, cream).b(s * 6.9, top, 0, .25, .75, 11, cream)
  k.b(-6.05, top, 2.45, 1.3, .95, .08, dark).b(3, top, -2, 4, 2.6, 3.4, c)
  return { w: 14.6, d: 13, boxes: k.boxes, stops: [], loot }
}
function rural(_: number, c: string): Plan {
  const k = new Make()
  k.b(0, -2, 0, 11.4, 2.15, 9.4, stone).steps(0, 4.7, 3, 1, -.02, stone, .1)
  k.wallX(-3.3, -5, 5, .15, 3, c, [[-3, 1.4, .9, 2.2], [3, 1.4, 0, 2.3]]).wallX(2, -5, 5, .15, 3, c, [[-3, 1.5, .8, 2.2], [0, 2, 0, 2.4], [3, 1.5, .8, 2.2]])
  k.wallZ(-4.85, -3.3, 2, .15, 3, c, [[-.6, 1.3, .9, 2.2]]).wallZ(4.85, -3.3, 2, .15, 3, c, [[-.6, 1.3, .9, 2.2]])
  for (const x of [-4.8, -1.7, 1.7, 4.8]) k.b(x, .15, 4.1, .3, 3, .3, cream)
  k.b(0, 3.15, .2, 11.6, .15, 9.6, '#9a6a45'); roof(k, 11.6, 9.6, 3.3, 2.5, 'hip', 0, .2)
  return { w: 11.6, d: 10, boxes: k.boxes, stops: [], loot: [[-2.5, .15, -1], [3, .15, 3.2]] }
}
function oldTown(levels: number, c: string): Plan {
  const k = new Make(), w = 7.9, d = 10, s = 3.8, loot: P3[] = []
  k.b(0, -2, 0, w, 2.12, d + .4, stone)
  for (let l = 0; l < levels; l++) {
    const y = .12 + l * 3.4
    k.b(-s, y, 0, .28, 3.4, d - .3, c).b(s, y, 0, .28, 3.4, d - .3, c)
    k.wallX(-4.8, -s, s, y, 3.4, c, [[0, 1.6, l ? .9 : 0, 2.4]]).wallX(l ? 4.4 : 4.8, -s, s, y, 3.4, c, l ? [[-2.2, 1.2, .5, 2.5], [0, 1.4, .1, 2.5], [2.2, 1.2, .5, 2.5]] : [[-2.3, 1.7, .8, 2.5], [0, 1.9, 0, 2.6], [2.3, 1.7, .8, 2.5]])
    k.slab(0, y + 3.18, 0, w, .22, d, '#7a5236', l + 1 < levels ? k.stair(3.05, y, 1.8, 3.4, 0, -1, 1.2, '#9a6a45') : undefined); loot.push([-1.8, y, 0])
  }
  roof(k, w + .6, d + .8, .12 + levels * 3.4, 2, 'x')
  return { w: w + .2, d: 11, boxes: k.boxes, stops: [], loot }
}
function stilt(_: number, c: string): Plan {
  const k = new Make()
  for (const x of [-4, 0, 4]) for (const z of [-3, 3]) k.b(x, -2.5, z, .35, 4.6, .35, '#5c3f2a')
  k.b(0, 1.9, 0, 10, .25, 8.4, c).steps(0, 4.2, 2.4, 5, -.1, c, .44)
  k.wallX(-3.2, -4.4, 4.4, 2.15, 2.5, '#a8764a', [[2.4, 1.3, .8, 1.9]]).wallX(2.2, -4.4, 4.4, 2.15, 2.5, '#a8764a', [[-2.5, 1.3, .8, 1.9], [0, 1.8, 0, 2.1]]).wallZ(-4.3, -3.2, 2.2, 2.15, 2.5, '#a8764a').wallZ(4.3, -3.2, 2.2, 2.15, 2.5, '#a8764a', [[-.4, 1.3, .8, 1.9]])
  roof(k, 11, 9.4, 4.65, 3.4)
  return { w: 11, d: 12, boxes: k.boxes, stops: [], loot: [[-2, 2.15, -1], [2.5, 2.15, 3.3], [0, .1, -.5]] }
}
/** Bè nổi làng chài Hạ Long: sàn trên phao xanh, một căn chòi. */
function raft(_: number, c: string): Plan {
  const k = new Make()
  k.b(0, 0, 0, 13, .35, 11, '#a87b4d').b(-4.6, -.5, 0, 1.4, .5, 10, '#2f79c0').b(4.6, -.5, 0, 1.4, .5, 10, '#2f79c0')
  for (const s of [-1, 1]) k.b(0, -.4, s * 5.8, 5, .4, .9, '#8a6340')
  k.wallX(-3.6, -3, 3, .35, 2.5, c, [[0, 1.2, .9, 1.9]]).wallX(1, -3, 3, .35, 2.5, c, [[0, 1.7, 0, 2.1]]).wallZ(-3, -3.6, 1, .35, 2.5, c).wallZ(3, -3.6, 1, .35, 2.5, c, [[-1.3, 1.2, .9, 1.9]])
  roof(k, 7.4, 6, 2.85, 1.5, 'x', 0, -1.3)
  return { w: 13, d: 11, boxes: k.boxes, stops: [], loot: [[0, .35, -1.5], [4.6, .35, 3]] }
}
/** Mặt cầu dọc theo z. Thành cầu thấp để còn nhảy qua. */
function bridge(length: number, w: number, c: string, rail: string, h = .95): Plan {
  const k = new Make()
  k.b(0, -.7, 0, w, .85, length, c)
  for (const s of [-1, 1]) k.b(s * (w / 2 - .15), .15, 0, .22, h, length - 1, rail, true)
  return { w, d: length, boxes: k.boxes, stops: [], loot: [[0, .15, 3]], solid: true }
}
function longbien(): Plan {
  const p = bridge(62, 10, '#6b5a50', '#7a4334'), k = new Make()
  for (const s of [-1, 1]) for (let z = -30; z <= 30; z += 10) k.b(s * 4.8, .15, z, .4, 5.2, .5, '#8a4a34', true)
  for (const z of [-10, 10]) k.b(0, -8, z, 9, 7.3, 2.6, '#b8a88c')
  return { ...p, boxes: [...p.boxes, ...k.boxes], loot: [[0, .15, -18], [2, .15, 14]] }
}
function bason(): Plan {
  const p = bridge(62, 11, '#8d939b', '#dfe4e8'), k = new Make()
  k.b(0, -8, -20, 6, 7.3, 4, '#c9c4b8').b(-5.1, .15, -21, 1, 9, 2.6, '#f2ede0', true).b(5.1, .15, -21, 1, 9, 2.6, '#f2ede0', true)
  return { ...p, boxes: [...p.boxes, ...k.boxes], loot: [[0, .15, 0], [-2, .15, 20]] }
}
/** Cầu Thê Húc cong vồng, sơn đỏ. */
function thehuc(): Plan {
  const k = new Make(), n = 19
  for (let i = 0; i < n; i++) { const z = (i + .5) / n * 20 - 10, y = 1.7 * (1 - (z / 10) ** 2); k.b(0, y - .25, z, 3, .45, 20 / n, '#c8321f'); for (const s of [-1, 1]) k.b(s * 1.4, y + .2, z, .14, .8, 20 / n, '#e23a22', true) }
  return { w: 3, d: 20, boxes: k.boxes, stops: [], loot: [], solid: true }
}
/** Tháp Chăm Mỹ Sơn: lòng tháp rỗng, cửa vòm nhô ra, mái giật cấp nhỏ dần. */
function cham(levels: number, c: string): Plan {
  const k = new Make(), s = 3 + levels * .55, H = 4.2 + levels * 1.3
  k.b(0, -2, 0, s * 2 + 3, 2.5, s * 2 + 3, '#a0866c').steps(0, s + 1.5, 3, 1, 0, '#a0866c', .26)
  k.wallX(s, -s, s, .5, H, c, [[0, 1.8, 0, 2.8]], .9).wallX(-s, -s, s, .5, H, c, [], .9).wallZ(-s, -s, s, .5, H, c, [[0, 1.2, 1.1, 2.6]], .9).wallZ(s, -s, s, .5, H, c, [[0, 1.2, 1.1, 2.6]], .9)
  for (const q of [-1, 1]) k.b(q * 1.35, .5, s + .7, .8, 3.4, 1.1, c)
  k.b(0, 3.9, s + .7, 3.6, .7, 1.2, c)
  let y = .5 + H, w = s * 2 + 1.5
  for (let i = 0; i < 2 + levels; i++) { k.b(0, y, 0, w, .5, w, '#c98058'); y += .5; w *= .8; k.b(0, y, 0, w, 1.3 + levels * .16, w, c); y += 1.3 + levels * .16 }
  return { w: s * 2 + 3, d: s * 2 + 3, boxes: k.boxes, stops: [], loot: [[-1.4, .5, -1], [1.4, .5, -1.4]], solid: true }
}
/** Nhà rông: sàn cao, mái tranh vút như lưỡi rìu. */
function rong(_: number, c: string): Plan {
  const k = new Make()
  for (const x of [-6.4, -2.2, 2.2, 6.4]) for (const z of [-3.2, 3.2]) k.b(x, -2.5, z, .45, 4.8, .45, '#5c3f2a')
  k.b(0, 2.1, 0, 16, .3, 9, c).steps(0, 4.5, 3, 5, -.1, c, .48)
  k.wallX(-3.4, -7, 7, 2.4, 2.4, '#b98a52', [[-4, 1.4, .9, 1.9], [4, 1.4, .9, 1.9]]).wallX(3.4, -7, 7, 2.4, 2.4, '#b98a52', [[-4.4, 1.6, .9, 1.9], [0, 2.4, 0, 2.2], [4.4, 1.6, .9, 1.9]]).wallZ(-7, -3.4, 3.4, 2.4, 2.4, '#b98a52', [[0, 1.4, .9, 1.9]]).wallZ(7, -3.4, 3.4, 2.4, 2.4, '#b98a52', [[0, 1.4, .9, 1.9]])
  roof(k, 17, 10, 4.8, 11, 'x')
  return { w: 17, d: 13, boxes: k.boxes, stops: [], loot: [[-5, 2.4, 0], [0, 2.4, -1.5], [5, 2.4, .5], [0, 0, -1]], solid: true }
}
/** Hải đăng Kê Gà: leo thang trong lòng tháp lên ban công ngắm cả vùng cát. */
function haidang(_: number, c: string): Plan {
  const k = new Make()
  k.b(0, -2, 0, 17, 2.3, 15, stone).steps(0, 7.5, 4, 1, -.05, stone, .3)
  k.wallX(5, -7, 7, .3, 3.2, c, [[-4.4, 1.6, .9, 2.3], [0, 2.2, 0, 2.6], [4.4, 1.6, .9, 2.3]]).wallX(-5, -7, 7, .3, 3.2, c, [[4.4, 1.6, .9, 2.3], [-4.4, 1.6, .9, 2.3]]).wallZ(-7, -5, 5, .3, 3.2, c, [[2.4, 1.6, 0, 2.4]]).wallZ(7, -5, 5, .3, 3.2, c, [[2.4, 1.6, .9, 2.3]])
  k.slab(0, 3.5, 0, 14.6, .3, 10.6, '#b9b2a2', k.stair(6.15, .3, .9, 3.5, 0, -1, 1.25, '#c9a06a')).b(6.15, 3.8, .95, 1.3, .95, .08, dark).b(0, .3, -1.6, 4.4, 22, 4.4, c, true).b(0, 22.3, -1.6, 7.4, .4, 7.4, '#d8d2c2')
  for (const s of [-1, 1]) k.b(s * 3.6, 22.7, -1.6, .15, .9, 7.3, '#c23a2c', true).b(0, 22.7, -1.6 + s * 3.6, 7.3, .9, .15, '#c23a2c', true)
  k.b(0, 22.7, -1.6, 2.6, 3.6, 2.6, '#ffe9a8', true)
  return { w: 17, d: 15, boxes: k.boxes, stops: [[-4.4, 3.8, -2.6], [-2.6, 22.7, 1]], loot: [[4.6, .3, 2.6], [-4.6, .3, 2.8], [5, 3.8, 2], [2.6, 22.7, 1], [2.6, 22.7, -4]], solid: true }
}
function chuacau(): Plan {
  const k = new Make()
  k.b(0, -1.6, 0, 20, 1.75, 6.4, '#9a8a78').b(0, -2.2, 0, 4, .6, 6.4, '#8a7a68')
  for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) for (const s of [-1, 1]) k.b(x, .15, s * 2.7, .36, 3, .36, '#a8402e')
  for (const s of [-1, 1]) k.b(s * 5.6, .15, -2.8, 7.4, .9, .2, '#8a4a34').b(0, .15, s * 2.9, 5, .9, .15, '#8a4a34')
  k.b(0, 3.15, 0, 20, .2, 6.8, '#8a4a34'); roof(k, 21, 7.6, 3.35, 2, 'x')
  return { w: 20, d: 6.4, boxes: k.boxes, stops: [], loot: [[-6, .15, 0], [6, .15, 0]], solid: true }
}
function rua(): Plan {
  const k = new Make(), c = '#c4beb0'
  k.b(0, -1.5, 0, 12, 1.7, 10, '#a8a294').steps(0, 5, 3, 1, -.1, '#a8a294', .2)
  k.wallX(4, -5, 5, .2, 4, c, [[-3, 1.8, 0, 2.9], [0, 1.8, 0, 2.9], [3, 1.8, 0, 2.9]], .6).wallX(-4, -5, 5, .2, 4, c, [[-3, 1.8, 0, 2.9], [0, 1.8, 0, 2.9], [3, 1.8, 0, 2.9]], .6)
  k.wallZ(-4.7, -3.7, 3.7, .2, 4, c, [[0, 1.8, 0, 2.9]], .6).wallZ(4.7, -3.7, 3.7, .2, 4, c, [[0, 1.8, 0, 2.9]], .6)
  k.b(0, 4.2, 0, 10.6, .3, 8.8, '#d3cdbf')
  k.wallX(2.9, -3.8, 3.8, 4.5, 3, c, [[-2, 1.3, 0, 2.2], [1.6, 1.3, 0, 2.2]], .4).wallX(-2.9, -3.8, 3.8, 4.5, 3, c, [[0, 1.4, 0, 2.2]], .4).wallZ(-3.7, -2.7, 2.7, 4.5, 3, c, [[0, 1.3, 0, 2.2]], .4).wallZ(3.7, -2.7, 2.7, 4.5, 3, c, [[0, 1.3, 0, 2.2]], .4)
  k.b(0, 7.5, 0, 8.4, .3, 6.8, '#d3cdbf').b(0, 7.8, 0, 4.4, 2.4, 3.6, c); roof(k, 6, 5, 10.2, 1.8)
  return { w: 12, d: 10, boxes: k.boxes, stops: [[-1.6, .2, -2.2], [2.5, 4.5, 1.6], [3.4, 7.8, 2.6]], loot: [[0, .2, 0], [-2, 4.5, 0], [-3.2, 7.8, 2.4]], solid: true }
}
function temple(w: number, d: number, c: string): Plan {
  const k = new Make()
  k.b(0, -2, 0, w + 2, 2.5, d + 2, stone).steps(0, d / 2 + 1, 4, 1, -.1, stone, .42)
  k.wallX(-d / 2, -w / 2, w / 2, .5, 3.4, c, [[0, 1.8, 0, 2.5]]).wallX(d / 2 - 1.6, -w / 2, w / 2, .5, 3.4, c, [[-w * .3, 1.6, 0, 2.6], [0, 2.2, 0, 2.6], [w * .3, 1.6, 0, 2.6]]).wallZ(-w / 2, -d / 2, d / 2 - 1.6, .5, 3.4, '#e8cf9a').wallZ(w / 2, -d / 2, d / 2 - 1.6, .5, 3.4, '#e8cf9a')
  for (let i = 0; i < 4; i++) k.b((i / 3 - .5) * w, .5, d / 2 + .4, .4, 3.4, .4, '#a02c20')
  roof(k, w + 3, d + 3, 3.9, 3)
  return { w: w + 2, d: d + 2, boxes: k.boxes, stops: [], loot: [[0, .5, 0], [w * .3, .5, -1]], solid: true }
}
function khue(): Plan {
  const k = new Make(), c = '#f3ead6'
  k.b(0, -2, 0, 10, 2.5, 10, '#b98a62').steps(0, 5, 4, 1, -.1, '#b98a62', .42)
  for (const x of [-2.7, 2.7]) for (const z of [-2.7, 2.7]) k.b(x, .5, z, 1.1, 4.2, 1.1, c)
  k.b(0, 4.7, 0, 7.2, .4, 7.2, '#a83a28')
  for (const s of [-1, 1]) k.wallX(s * 2.6, -2.6, 2.6, 5.1, 2.6, '#b8402c', [[0, 1.8, .4, 2.1]], .25).wallZ(s * 2.6, -2.6, 2.6, 5.1, 2.6, '#b8402c', [[0, 1.8, .4, 2.1]], .25)
  roof(k, 8, 8, 7.7, 2.6)
  return { w: 10, d: 10, boxes: k.boxes, stops: [[1.3, .5, -1.2], [1.3, 5.1, -1.2]], loot: [[0, .5, 0], [-1.2, 5.1, .8]], solid: true }
}
/** Sân Văn Miếu: tường gạch có cổng, bia đá để nấp, giếng Thiên Quang ở giữa. */
function vanmieu(): Plan {
  const k = new Make(), c = '#c98d5c'
  k.wallX(9, -18, 18, -.4, 2.6, c, [[0, 5, 0, 9]], .5).wallX(-9, -18, 18, -.4, 2.6, c, [[0, 4, 0, 9]], .5).wallZ(-18, -9, 9, -.4, 2.6, c, [[0, 3, 0, 9]], .5).wallZ(18, -9, 9, -.4, 2.6, c, [[0, 3, 0, 9]], .5)
  k.b(0, -.4, 0, 12, .85, 9, '#d8c9a8').b(0, .45, 0, 11, .12, 8, '#4f9c86')
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) k.b(s * 11.5, -.3, i * 3, 1.6, .7, 1.3, '#8d8678').b(s * 11.5, .4, i * 3, .4, 1.7, 1.1, '#a9a294')
  return { w: 36, d: 18, boxes: k.boxes, stops: [], loot: [[-15, 0, 5], [15, 0, -5]], solid: true }
}
/** Cột cờ: ba tầng đế gạch, thân tám cạnh, lầu vọng canh. */
function cotco(): Plan {
  const k = new Make(), c = '#a86248', T: [number, number][] = [[36, 3.1], [24, 3.6], [13, 4.8]]
  let y = -.3
  for (const [w, h] of T) { k.b(0, y - (y < 0 ? 2 : 0), 0, w, h + (y < 0 ? 2 : 0), w, c); const n = Math.ceil(h / .42); for (let i = 0; i < n; i++) k.b(0, y, w / 2 + (n - i - .5) * .5, 3.4, h * (i + 1) / n, .5, '#c08a68'); y += h
    for (const s of [-1, 1]) k.b(s * (w / 2 - .2), y, 0, .35, .8, w, '#b9755a').b(s * (w / 4 + 1), y, w / 2 - .2, w / 2 - 2.4, .8, .35, '#b9755a').b(0, y, -w / 2 + .2, w * (s > 0 ? 1 : 0) + .1, .8, .35, '#b9755a') }
  k.b(0, y, 0, 4.4, 17, 4.4, c, true).b(0, y + 17, 0, 7, .4, 7, '#c9a27e')
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) k.b(x, y + 17.4, z, .5, 2.8, .5, c)
  k.b(0, y + 20.2, 0, 6.6, .4, 6.6, '#8a4a34')
  return { w: 36, d: 36, boxes: k.boxes, stops: [[-4, y, -3.5], [-1.6, y + 17.4, -1.6], [2.4, y + 20.6, 2.4]], loot: [[14, 2.8, 10], [-9, 6.4, 5], [1.5, y + 17.4, 1.5], [4.5, y, 4.5]], solid: true }
}
function motcot(): Plan {
  const k = new Make()
  k.b(0, -.3, 0, 15, .75, 15, '#c9bd9e').b(0, .45, 0, 13, .12, 13, '#4f9c86').b(0, .4, 0, 1.3, 3.2, 1.3, '#d6cfbf', true).b(0, 3.6, 0, 5.6, .35, 5.6, '#7d3f2c')
  k.wallX(-1.8, -1.9, 1.9, 3.95, 2, '#a5482f', [], .2).wallZ(-1.9, -1.8, 1.8, 3.95, 2, '#a5482f', [], .2).wallZ(1.9, -1.8, 1.8, 3.95, 2, '#a5482f', [], .2)
  k.steps(0, 2.8, 1.8, 8, .4, '#c9bd9e', .44, .5); roof(k, 6.6, 6.6, 6, 2)
  return { w: 15, d: 15, boxes: k.boxes, stops: [], loot: [[0, 3.95, -.5]], solid: true }
}
/** Chợ Bến Thành: tháp đồng hồ ba tầng giữa mặt tiền, bốn cửa, nhiều dãy sạp. */
function benthanh(): Plan {
  const k = new Make(), c = '#f3e6c6', W = 23, D = 15, loot: P3[] = [[0, .1, 0], [-16, .1, 4], [16, .1, -4]]
  k.b(0, -2, 0, 47, 2.1, 31, stone)
  const arch: P4[] = [-19, -14.5, -10, 10, 14.5, 19].map((x) => [x, 2.6, 1, 3.6])
  k.wallX(D, -W, W, .1, 5, c, [...arch, [0, 5, 0, 4.2]]).wallX(-D, -W, W, .1, 5, c, [...arch, [0, 5, 0, 4]])
  k.wallZ(-W, -D, D, .1, 5, c, [[-9, 2.6, 1, 3.6], [0, 5, 0, 4], [9, 2.6, 1, 3.6]]).wallZ(W, -D, D, .1, 5, c, [[-9, 2.6, 1, 3.6], [0, 5, 0, 4], [9, 2.6, 1, 3.6]])
  k.b(0, 5.1, 0, 47.4, .25, 31.4, '#e8d8b4'); roof(k, 46, 30, 5.35, 4)
  for (const s of [-1, 1]) k.b(s * 3.6, .1, D + 1.6, 1.6, 12.4, 3.4, c)
  k.b(0, 5, D + 1.6, 8.8, 7.5, 3.4, c).b(0, 12.5, D + .6, 9.6, .4, 6.2, '#e8d8b4').b(0, 9.4, D - 1.4, 8.8, 3.1, 2.8, c)
  for (const x of [-3.6, 3.6]) for (const z of [-1.6, 2.6]) k.b(x, 12.9, D + z, .8, 3, .8, c)
  k.b(0, 15.9, D + .5, 9.4, .4, 6, '#e8d8b4')
  for (const x of [-15, -7.5, 7.5, 15]) for (const z of [-8, 0, 8]) { k.b(x, .1, z, 4.6, 1, 1.8, ['#c98548', '#b9743c', '#d29a5a'][Math.abs(x + z) % 3 | 0]); if (z) loot.push([x + 3.3, .1, z]) }
  return { w: 47, d: 38, boxes: k.boxes, stops: [[-2, .1, 12.6], [2.4, 12.9, D + 1], [2.6, 16.3, D + 1]], loot: [...loot.slice(0, 7), [-1.5, 12.9, D], [0, 16.3, D]], solid: true }
}
/** Nhà thờ Đức Bà: gạch đỏ, hai tháp chuông, chóp trắng. */
function ducba(_: number, c: string): Plan {
  const k = new Make(), W = 8, z0 = -20, z1 = 17, side: P4[] = [-15, -9, -3, 3, 9].map((z) => [z, 1.6, 2, 6.4])
  k.b(0, -2, 0, 21, 2.2, 45, stone).steps(0, 22.5, 14, 1, -.2, stone, .25)
  k.wallZ(-W, z0, z1, .2, 9, c, side, .5).wallZ(W, z0, z1, .2, 9, c, side, .5).wallX(z0, -W, W, .2, 9, c, [[0, 2.4, 0, 3.4]], .5)
  k.wallX(18.4, -4.2, 4.2, .2, 13, c, [[0, 3, 0, 5]], .6).b(0, 9.2, -1.5, 16.6, .3, 38, '#8e4630'); roof(k, 17, 38, 9.5, 5, 'z', 0, -1.5)
  for (const s of [-1, 1]) {
    const x = s * 6.6
    k.wallX(21.4, x - 2.6, x + 2.6, .2, 4.4, c, [[x, 2, 0, 3.4]], .5).wallX(16.4, x - 2.6, x + 2.6, .2, 4.4, c, [[x, 1.8, 0, 3]], .5).b(x - 2.4, .2, 18.9, .5, 4.4, 5, c).b(x + 2.4, .2, 18.9, .5, 4.4, 5, c)
    k.b(x, 4.6, 18.9, 5.3, 15.4, 5.3, c); for (const a of [-2.2, 2.2]) for (const b of [-2.2, 2.2]) k.b(x + a, 20, 18.9 + b, .8, 4.6, .8, c)
    k.b(x, 24.6, 18.9, 5.6, .5, 5.6, cream)
  }
  for (let z = -12; z <= 10; z += 3.6) for (const s of [-1, 1]) k.b(s * 3.6, .2, z, 4, .9, .6, '#8a5a36')
  return { w: 21, d: 45, boxes: k.boxes, stops: [[-6.6, .2, 19], [-6.6, 20, 19]], loot: [[0, .2, -17], [0, .2, 4], [6.6, .2, 18.6], [-5.6, 20, 18], [6.6, 20, 18.6]], solid: true }
}
/** Bưu điện trung tâm: tường vàng, cửa vòm trắng xanh, sảnh vòm sắt. */
function buudien(_: number, c: string): Plan {
  const k = new Make(), W = 25, D = 8.6, up = [-21, -16.5, -12, -7.5, 7.5, 12, 16.5, 21].map((x): P4 => [x, 1.9, 1, 3.8]), loot: P3[] = [[-20, .3, 0], [-10, .3, -5], [0, .3, 0], [12, .3, -5], [20, .3, 2]]
  k.b(0, -2, 0, 52, 2.3, 18.6, stone).steps(0, 9.3, 9, 1, -.1, stone, .4)
  k.wallX(D, -W, W, .3, 10, c, [...up, [0, 5.4, 0, 6]], .5).wallX(-D, -W, W, .3, 10, c, [...up, [0, 3, 0, 3.6]], .5)
  k.wallZ(-W, -D, D, .3, 10, c, [[0, 3, 0, 3.6]], .5).wallZ(W, -D, D, .3, 10, c, [[0, 3, 0, 3.6]], .5)
  k.slab(0, 10.3, 0, 51, .4, 18.2, cream, k.stair(22.4, .3, -7.5, 10.4, -1, 0, 1.4, '#c9a06a')).b(22.45, 10.7, -7.5, .08, .95, 1.5, dark)
  for (const s of [-1, 1]) k.b(0, 10.7, s * 8.9, 51, .9, .3, cream).b(s * 25.3, 10.7, 0, .3, .9, 18, cream).b(s * 5.4, .3, 8.9, 2.2, 13, 1.4, c)
  k.b(0, 10.7, 7.4, 13, 3.2, 3.4, c)
  for (const x of [-15, -5, 5, 15]) k.b(x, .3, -2, 5.4, 1.1, 1, '#7a4a30')
  return { w: 52, d: 18.6, boxes: k.boxes, stops: [], loot: [...loot, [-12, 10.7, 0], [10, 10.7, 2]], solid: true }
}
/** Tháp cánh sen với sân bay trực thăng nhô ra lưng chừng. */
function bitexco(): Plan {
  const k = new Make(), c = '#5f9fc4'
  k.b(0, -2, 0, 26, 2.15, 22, '#a9adb2')
  k.wallX(8, -10, 10, .15, 5, c, [[0, 5, 0, 3.6]], .3).wallX(-8, -10, 10, .15, 5, c, [[-5, 3, 0, 3.4]], .3).wallZ(-10, -8, 8, .15, 5, c, [[0, 3, 0, 3.4]], .3).wallZ(10, -8, 8, .15, 5, c, [], .3)
  k.b(-4, .15, -2, 4, 5, 4, '#8a9098'); k.b(0, 5.15, 0, 20, 25, 16, c, true).b(0, 30.15, 0, 18, 26, 14, c, true).b(0, 56.15, 0, 14, 20, 10.5, c, true)
  k.b(0, 48, 13, 15, .7, 15, '#c8ced4', true)
  return { w: 26, d: 24, boxes: k.boxes, stops: [[6, .15, 5], [0, 48.7, 13], [0, 76.15, 0]], loot: [[-6, .15, 5], [4, .15, -4], [3, 48.7, 15], [-3, 48.7, 11]], solid: true }
}
/** Tháp 81 tầng: bó ống vuông cao thấp như bó tre. */
export const BAMBOO: P4[] = [[0, 0, 7, 104], [-6, 0, 5.6, 84], [6, 0, 5.6, 92], [0, -6, 5.6, 78], [0, 6, 5.6, 88], [-6, -6, 5.4, 52], [6, 6, 5.4, 60], [-6, 6, 5.4, 44], [6, -6, 5.4, 66]]
function landmark(): Plan {
  const k = new Make(), c = '#7fb2cf', H = 9.2
  k.b(0, -2, 0, 26, 2.15, 26, '#a9adb2')
  k.wallX(H, -H, H, .15, 5, c, [[0, 5, 0, 3.6]]).wallX(-H, -H, H, .15, 5, c, [[0, 3, 0, 3.4]]).wallZ(-H, -H, H, .15, 5, c, [[0, 3, 0, 3.4]]).wallZ(H, -H, H, .15, 5, c, [[0, 3, 0, 3.4]])
  k.b(0, 5.15, 0, 18.6, .4, 18.6, '#8a9098')
  for (const [x, z, w, h] of BAMBOO) k.b(x, 5.5, z, w, h - 5.5, w, c, true)
  for (const s of [-1, 1]) k.b(s * 4, .15, -2, 1.6, 5, 1.6, '#d8dce0')
  return { w: 26, d: 26, boxes: k.boxes, stops: [[7, .15, 6], [-6, 44, 6], [0, 88, 6]], loot: [[-6, .15, 5], [5, .15, -6], [-5, 44, 5], [-6, 52, -6], [1, 88, 7]], solid: true }
}
export const MODELS: Record<Kind, (levels: number, color: string) => Plan> = {
  ong: tube, chungcu: flats, ngoi: rural, hoian: oldTown, sapa: stilt, be: raft, go: (l, c) => bridge(16 + l * 17, 5.4, c, c), rua, ngocson: () => temple(9, 7, '#c8452f'), thehuc, cotco, khue, vanmieu, motcot, benthanh, ducba, buudien, bitexco, landmark, longbien, bason, chuacau, cham, rong, haidang,
}
