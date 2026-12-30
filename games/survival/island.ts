import { AMMO, FOG, MOLO, PACK, PLATE, ARMOR, DRINK, FEED, has, KIT, PAN, SIGHT } from './items'
import { clamp, lerp, rng } from '@arcade/sdk'
import { World, type Box, type GameMap } from '../fps/world'
import { MODELS, type Kind, type Plan } from './plans'

/** Đảo Mắt Bão là Việt Nam thu nhỏ: bắc là -z, Hà Nội ở trên, Sài Gòn ở dưới, sông chảy ngang giữa. */
export interface Point { x: number; z: number }
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const yacht = { x: 472, z: 112 }
export const RADIUS = 390, FLOOR = 3.6
export const shore = (x: number, z: number) => RADIUS + 17 * Math.sin(x * .031 + z * .014) + 9 * Math.sin(z * .062)

export interface Area extends Point { name: string; r: number }
export const AREAS: Area[] = []
/** Đường phố rải nhựa, đường quê là đất. Dùng để vẽ nền, đặt xe và chọn chỗ đáp cho máy. */
export interface Road { p: [number, number][]; w: number; town: boolean }
const road = (w: number, town: boolean, ...p: [number, number][]): Road => ({ p, w, town })
export const roads: Road[] = []
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const river = (x: number) => -42 - 17 * Math.sin(x / 70), creek = (z: number) => 36 + 20 * Math.sin(z / 70)
export type MapId = 'dao' | 'gio'
let current: MapId | '' = ''
export const mapId = () => current
/** Khoảng cách tới mép chữ nhật, âm là nằm trong. */
const rect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => Math.max(x0 - x, x - x1, z0 - z, z - z1)
type Flat = [number, number, number, number, number, number]
const FLAT: Flat[] = []
export const LAKE = { x: -61, z: -215, a: 31, b: 45 }, ISLE = { x: -58, z: -204, r: 10 }, NGOC = { x: -60, z: -240, r: 9 }
const plots: { x: number; z: number; r: number; y: number }[] = []
/** Cồn cát Mũi Né: sóng cát thoai thoải, sống cồn nhọn về phía khuất gió. */
const DUNE = { x: 214, z: 206, r: 104 }
export let sandy = (_x: number, _z: number) => false
function relief(x: number, z: number) {
  const bump = (cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s))
  let h = 5.6 + 2 * Math.sin(x / 37) + 2 * Math.cos(z / 43) + 1.2 * Math.sin((x - z) / 21) + 10 * bump(-246, -46, 48) + 9 * bump(-60, 200, 30) + 12 * bump(-290, 40, 30) + 8 * bump(196, 0, 26) + 8 * bump(-20, 262, 34)
  const w = (x * .8 + z * .6) / 34 + .7 * Math.sin((z * .8 - x * .6) / 41), t = w - Math.floor(w), dune = 3.4 + 11 * (t < .72 ? smooth(0, .72, t) : 1 - smooth(.72, 1, t)) * (.6 + .4 * Math.sin((x * .6 - z * .8) / 27))
  return lerp(dune, h, smooth(DUNE.r - 34, DUNE.r, dist(DUNE, { x, z })))
}
function raw(x: number, z: number) {
  const bump = (cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s)), first = current === 'dao'
  let h = !first ? relief(x, z) : 5.4 + 2.1 * Math.sin(x / 41) + 1.8 * Math.cos(z / 47) + 1.3 * Math.sin((x + z) / 23) + 13 * bump(-95, 28, 26) + 11 * bump(48, 62, 25) + 9 * bump(178, -96, 24)
  const mount = !first ? 0 : 40 * bump(-216, -92, 47) + 12 * bump(-262, -40, 26)
  if (mount > 2) { // Ruộng bậc thang
    const step = 3.4, m = mount + 1.4 * Math.sin(x / 13) * Math.cos(z / 15), k = Math.floor(m / step)
    h = lerp(h, h * .3 + (k + smooth(.62, 1, m / step - k)) * step, smooth(2, 8, mount))
  }
  for (const [x0, x1, z0, z1, y, e] of FLAT) h = lerp(y, h, smooth(0, e, rect(x, z, x0, x1, z0, z1)))
  for (const p of plots) h = lerp(p.y, h, smooth(p.r, p.r + 8, Math.hypot(x - p.x, z - p.z)))
  const dig = (d: number, half: number, deep: number, bank = 8) => { h = lerp(deep, h, smooth(half, half + bank, d)) }
  dig(first ? Math.abs(z - river(x)) : Math.abs(x - creek(z)), 13, -3.4, 10)
  dig((Math.hypot((x - LAKE.x) / LAKE.a, (z - LAKE.z) / LAKE.b) - 1) * LAKE.a + 6, 0, -2.4, 6)
  for (const i of [ISLE, NGOC]) h = Math.max(h, 1.5 - smooth(i.r - 4, i.r + 4, Math.hypot(x - i.x, z - i.z)) * 6)
  if (first) {
    dig(rect(x, z, -420, -120, 164, 176), 0, -2); dig(rect(x, z, -214, -204, 170, 420), 0, -2)
    dig(rect(x, z, 163, 173, -40, 62), 0, -2, 5)
  }
  return Math.max(-5, Math.min(h, (shore(x, z) - Math.hypot(x, z)) * .27))
}
/** Độ cao tính sẵn trên lưới đúng bằng lưới vẽ, nên chân luôn chạm đất và tra rất nhanh. */
export const CELLS = 240, SPAN = 900, UNIT = SPAN / CELLS
const heights = new Float32Array((CELLS + 1) ** 2)
export function ground(x: number, z: number) {
  const u = (x + SPAN / 2) / UNIT, v = (z + SPAN / 2) / UNIT
  if (!(u >= 0 && v >= 0 && u < CELLS && v < CELLS)) return -5
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (CELLS + 1) + i, n = CELLS + 1
  // Mỗi ô chia thành hai tam giác theo đường chéo của PlaneGeometry
  return a + b <= 1 ? heights[k] + (heights[k + 1] - heights[k]) * a + (heights[k + n] - heights[k]) * b
    : heights[k + n + 1] + (heights[k + n] - heights[k + n + 1]) * (1 - a) + (heights[k + 1] - heights[k + n + 1]) * (1 - b)
}
export const land = (x: number, z: number) => Math.max(-.6, ground(x, z))

export interface Stop extends Point { y: number }
export interface House extends Point {
  y: number; levels: number; r: number; w: number; d: number; kind: Kind; color: string; boxes: Box[]
  /** Các chỗ thang đưa tới, từ dưới lên. */ stops: Stop[]
  /** Công trình lớn không sập khi trúng tên lửa. */ solid: boolean
}
export interface Drop extends Point { y: number; type: number; house?: number }
export interface Tree extends Point { k: 'dua' | 'bang' | 'thong' | 'chuoi' | 'phuong' | 'tre' | 'dao'; s: number }
export interface Car extends Point { a: number }
export const houses: House[] = [], trees: Tree[] = [], stations: Point[] = [], cars: Car[] = [], drops: Drop[] = []
/** Chỗ đứng trống trên đường, để máy đáp và chạy tới. */
export const spots: Point[] = []
export const rocks: { x: number; z: number; r: number; h: number }[] = []
export const boats: (Point & { a: number; k: number })[] = []
/** Cột điện theo từng con phố, nối dây lần lượt. */
export const poles: (Point & { y: number })[][] = []
const fixed: Box[] = []
/** Một tấm hàng rào: chạy dọc trục z (r = 0) hay trục x (r = 1). k: 0 gỗ trắng, 1 tre, 2 giậu cây. */
export interface Fence extends Point { y: number; r: number; k: number; w: number }
export const fences: Fence[] = []
export const FENCE = 1.05
/** Chỗ nấp rải khắp đảo. k: 0 bao cát, 1 thùng gỗ, 2 dải bê tông, 3 tảng đá, 4 rơm cuộn, 5 mảng tường đổ. r = 1 là quay ngang. */
export interface Cover extends Point { y: number; k: number; r: number }
export const shelters: Cover[] = []
/** Rộng, cao, sâu của từng loại, khớp với khối va chạm. */
export const COVER: [number, number, number][] = [[2.8, 1.12, .8], [2.3, 1.35, 1.2], [3, 1.1, .62], [2.3, 1.55, 1.9], [1.7, 1.4, 1.5], [2.9, 2.15, .5]]
/** Sạp hàng quanh chợ: chỗ và hướng. */
export const STALLS: [number, number, number][] = []
/** Quay theo góc phần tư, trùng với rotation.y = r·90° của three.js. */
export function turn(r: number, x: number, z: number): [number, number] { return r === 1 ? [z, -x] : r === 2 ? [-x, -z] : r === 3 ? [-z, x] : [x, z] }
function put(kind: Kind, x: number, z: number, r = 0, color = '#f3dfb0', levels = 1, y = ground(x, z)) {
  const p: Plan = MODELS[kind](levels, color)
  const boxes = p.boxes.map((b) => {
    const [ax, az] = turn(r, b.x0, b.z0), [bx, bz] = turn(r, b.x1, b.z1)
    return { ...b, x0: x + Math.min(ax, bx), x1: x + Math.max(ax, bx), z0: z + Math.min(az, bz), z1: z + Math.max(az, bz), y0: b.y0 + y, y1: b.y1 + y }
  })
  const at = ([X, Y, Z]: [number, number, number]) => { const [dx, dz] = turn(r, X, Z); return { x: x + dx, y: y + Y, z: z + dz } }
  houses.push({ x, z, y, levels, r, w: r % 2 ? p.d : p.w, d: r % 2 ? p.w : p.d, kind, color, boxes, stops: p.stops.map(at), solid: !!p.solid })
  return p.loot.map((l) => ({ ...at(l), house: houses.length - 1 }))
}
/** Vàng, xanh cốm, hồng phai, kem của nhà phố Việt Nam. */
export const PAINT = ['#f0c65c', '#f4e3b8', '#8fc9b4', '#f0a58c', '#a9cbe0', '#e8b04a', '#f7efdc', '#c9d68c']
interface Layout { areas: Area[]; roads: Road[]; flat: Flat[]; rocks: typeof rocks; stalls: typeof STALLS; lake: typeof LAKE; isle: typeof ISLE; ngoc: typeof NGOC }
const HOME: Layout = {
  areas: [
  { name: 'Hà Nội', x: -45, z: -235, r: 125 }, { name: 'Sài Gòn', x: 60, z: 212, r: 130 }, { name: 'Hội An', x: 236, z: 18, r: 78 },
  { name: 'Sa Pa', x: -215, z: -92, r: 88 }, { name: 'Hạ Long', x: 236, z: -220, r: 88 }, { name: 'Miền Tây', x: -212, z: 172, r: 108 },
],
  roads: [
  road(9, true, [-16, -300], [-16, 280]), road(9, true, [110, -150], [110, 130]),
  // Hà Nội
  road(8, true, [-140, -300], [66, -300]), road(8, true, [-106, -330], [-106, -150]), road(8, true, [-106, -272], [-16, -272]), road(8, true, [-106, -158], [110, -158]), road(7, true, [66, -300], [66, -158]),
  // Sài Gòn
  road(10, true, [-46, 130], [172, 130]), road(10, true, [-46, 205], [172, 205]), road(9, true, [-16, 280], [140, 280]), road(10, true, [64, 130], [64, 280]), road(9, true, [140, 130], [140, 280]),
  // Hội An
  road(6, true, [110, 0], [302, 0]), road(6, true, [190, 30], [302, 30]), road(6, true, [302, 0], [302, 30]),
  // Đường quê
  road(5, false, [-106, -158], [-150, -128], [-160, -84], [-160, 20], [-172, 60], [-150, 98], [-130, 130], [-46, 130]),
  road(5, false, [-160, -72], [-205, -52], [-250, -66], [-272, -108]), road(5, false, [110, -158], [168, -196], [226, -206], [262, -176]),
  road(5, false, [-150, 98], [-215, 128], [-290, 132]), road(5, false, [-46, 205], [-110, 214], [-170, 206], [-262, 210]), road(5, false, [-172, 60], [-90, 66], [-16, 70]), road(5, false, [172, 130], [214, 96], [246, 30]),
],
  flat: [
  [-150, 114, -336, -146, 3.4, 26], [-52, 176, 118, 296, 3.4, 26], [152, 310, -14, 58, 3, 22], [-304, -112, 92, 246, 2.3, 24], [176, 276, -262, -168, 2.6, 22], [-30, -2, -150, 125, 3.5, 24], [98, 122, -150, 125, 3.5, 22], [-170, -150, -72, 14, 4.2, 14],
],
  rocks: [{ x: 254, z: -186, r: 9, h: 25 }, { x: 190, z: -262, r: 11, h: 31 }, { x: 278, z: -236, r: 8, h: 21 }],
  stalls: [[24, 196, 0], [34, 196, 0], [14, 196, .4], [2, 190, 1.5], [46, 190, 1.5], [-30, -300, 0], [40, -164, 0]],
  lake: { x: -61, z: -215, a: 31, b: 45 }, isle: { x: -58, z: -204, r: 10 }, ngoc: { x: -60, z: -240, r: 9 },
}
/** Đảo Nắng Gió: miền Trung và Tây Nguyên. Sông chảy dọc, Huế tây bắc, Đà Nẵng đông bắc, Đà Lạt tây nam, Mũi Né đông nam. */
const COAST: Layout = {
  areas: [
    { name: 'Huế', x: -90, z: -205, r: 118 }, { name: 'Đà Nẵng', x: 166, z: -186, r: 118 }, { name: 'Đà Lạt', x: -192, z: 146, r: 96 },
    { name: 'Mũi Né', x: 194, z: 206, r: 122 }, { name: 'Mỹ Sơn', x: -75, z: 14, r: 56 }, { name: 'Tây Nguyên', x: -240, z: -48, r: 74 },
  ],
  roads: [
    road(9, true, [-190, -150], [250, -150]),
    // Huế
    road(8, true, [-150, -272], [-150, -150]), road(8, true, [-150, -272], [-20, -272]), road(8, true, [-20, -272], [-20, -150]),
    // Đà Nẵng
    road(9, true, [90, -262], [90, -108]), road(9, true, [170, -240], [170, -108]), road(9, true, [90, -240], [250, -240]), road(10, true, [250, -240], [250, -150]),
    // Đà Lạt
    road(8, true, [-256, 140], [-138, 140]), road(8, true, [-195, 98], [-195, 192]),
    // Mũi Né
    road(8, true, [128, 130], [128, 296]),
    // Đường đất đỏ
    road(5, false, [-150, -150], [-172, -112], [-203, -52], [-222, 12], [-200, 74], [-195, 98]), road(5, false, [-138, 140], [-96, 134], [-60, 130], [128, 130]),
    road(5, false, [-20, -150], [-24, -60], [-20, 60], [-60, 130]), road(5, false, [170, -108], [164, -50], [150, 40], [128, 130]), road(5, false, [-22, 14], [-42, 17]), road(5, false, [128, 296], [70, 282]), road(5, false, [-60, 130], [-36, 214], [-60, 262]),
  ],
  flat: [
    [-204, 0, -302, -92, 3.4, 26], [58, 268, -282, -98, 3.4, 26], [-264, -126, 90, 198, 15, 54], [96, 162, 122, 306, 3.2, 20], [-114, -36, -22, 52, 6, 22], [-70, 136, 118, 142, 3.5, 22],
  ],
  // Ngũ Hành Sơn đứng ngay bên bờ biển
  rocks: [{ x: 284, z: -84, r: 13, h: 36 }, { x: 256, z: -58, r: 9, h: 25 }, { x: 304, z: -48, r: 10, h: 28 }, { x: 262, z: -100, r: 7, h: 17 }, { x: 292, z: -118, r: 8, h: 21 }],
  stalls: [[104, -160, 0], [118, -160, 0], [184, -160, 0], [-44, -160, 0], [-206, 134, 0], [136, 222, 1.5], [136, 230, 1.5], [136, 238, 1.5]],
  lake: { x: -91, z: -209, a: 31, b: 42 }, isle: { x: -88, z: -198, r: 10 }, ngoc: { x: -90, z: -232, r: 9 },
}
const UPLAND = [[-262, -30, 14], [-234, -86, 9], [-262, -74, 12], [-178, -40, 8], [-256, 6, 13], [-236, -46, 15, 17], [230, 228, 13, 18], [78, 40, 5], [104, -40, 5], [212, 40, 7], [-104, 212, 6], [40, 210, 5], [-130, -52, 6], [76, 306, 5], [-300, 60, 13]]
function coast(add: (...a: Parameters<typeof put>) => void, row: (kind: Kind, from: number, to: number, line: number, r: number, wide: number, lv: [number, number]) => void, pick: <T>(l: T[]) => T) {
  // Huế: Kỳ Đài, hồ Tịnh Tâm, cung điện, nhà vườn
  add('rua', ISLE.x, ISLE.z, 0, '#b9b3a4', 1, 1.4); add('ngocson', NGOC.x, NGOC.z, 1, '#c8452f', 1, 1.4); add('thehuc', NGOC.x + 17, NGOC.z, 1, '#d8301f', 1, 1.4)
  add('cotco', -90, -118, 2, '#a5563c'); add('vanmieu', -38, -234, 1, '#d9c7a0'); add('khue', -38, -190, 0, '#c23a28'); add('motcot', -172, -214, 1, '#8c4a34')
  row('hoian', -142, -28, -283.5, 0, 8.2, [1, 2]); row('ong', -262, -232, -162.5, 1, 5.5, [2, 3]); row('ong', -192, -164, -162.5, 1, 5.5, [2, 3]); row('ong', -68, -34, -137.5, 2, 5.5, [2, 4]); row('hoian', -142, -114, -139.5, 2, 8.2, [2, 2])
  // Đà Nẵng: dãy khách sạn ven biển, phố ống, cầu qua sông
  add('bason', creek(-150), -150, 1, '#e9e4d8', 1, 3.5)
  for (const [x, l] of [[106, 6], [126, 8], [148, 5], [186, 7], [208, 9], [232, 7]]) add('chungcu', x, -226, 2, pick(['#f4e3b8', '#a9cbe0', '#8fc9b4', '#f0a58c', '#f7efdc']), l)
  row('ong', 100, 160, -162.5, 0, 5.5, [3, 5]); row('ong', 180, 240, -162.5, 0, 5.5, [2, 5]); row('ong', 100, 160, -137.5, 2, 5.5, [2, 5]); row('ong', 180, 240, -137.5, 2, 5.5, [2, 4]); row('ong', -230, -180, 77.5, 1, 5.5, [2, 4])
  // Đà Lạt: nhà thờ Con Gà, ga xe lửa, biệt thự giữa rừng thông
  add('ducba', -166, 171, 2, '#e08a78'); add('buudien', -229, 122, 0, '#eebf45')
  for (const [x, z, r] of [[-176, 121, 0], [-156, 121, 0], [-216, 158, 2], [-238, 158, 2], [-216, 182, 1], [-240, 180, 0]]) add('ngoi', x, z, r, pick(['#f1dca6', '#c9d6e8', '#f0c8b4', '#dfe6c8']))
  // Mỹ Sơn: cụm tháp Chăm
  for (const [x, z, r, l] of [[-75, 8, 1, 3], [-99, -4, 1, 2], [-54, -8, 0, 2], [-95, 32, 1, 1], [-60, 34, 2, 1]]) add('cham', x, z, r, '#b5613f', l)
  // Buôn làng: nhà rông mái vút giữa vòng nhà sàn
  add('rong', -236, -46, 1, '#8a5a3a'); for (const [x, z, r] of [[-262, -30, 1], [-234, -86, 0], [-262, -74, 1], [-178, -40, 3], [-256, 6, 1]]) add('sapa', x, z, r, '#8a5a3a')
  // Mũi Né: xóm chài, bè nổi, hải đăng
  add('longbien', creek(130), 130, 1, '#8a4a34', 1, 3.5); add('haidang', 230, 228, 0, '#f4efe2')
  for (const [x, z, r] of [[111, 158, 1], [111, 184, 1], [111, 212, 1], [111, 244, 1], [145, 160, 3], [145, 188, 3], [145, 252, 3], [145, 280, 3]]) add('ngoi', x, z, r, pick(['#8fc4dd', '#f1dca6', '#f0a58c', '#9fcfc4']))
  for (const [x, z] of [[124, 392], [152, 384], [180, 374]]) add('be', x, z, 0, pick(['#3d9ad1', '#59b98a', '#e0744a']), 1, .1)
  for (const [x, z] of [[78, 40], [104, -40], [212, 40], [-104, 212], [40, 210], [-130, -52], [76, 306], [-300, 60]]) add('ngoi', x, z, pick([0, 1, 2, 3]), pick(PAINT))
}
function build() {
  const first = current === 'dao', random = rng(first ? 4161 : 733), pick = <T,>(l: T[]) => l[Math.floor(random() * l.length)]
  for (const [x, z, y, r = 13] of first ? [[-190, -40, 9], [-228, -28, 11], [-162, -110, 8], [-262, -84, 17], [-196, -128, 20], [-60, 92, 5], [196, 96, 5], [60, -96, 5], [-90, -70, 5], [176, -140, 5], [-290, -10, 5], [20, 98, 5]] as number[][] : UPLAND) plots.push({ x, z, r, y })
  for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) heights[j * (CELLS + 1) + i] = raw(i * UNIT - SPAN / 2, j * UNIT - SPAN / 2)

  const found: (Stop & { house: number })[] = []
  const add = (...a: Parameters<typeof put>) => { found.push(...put(...a)) }
  /** Dãy nhà ống sát vách, thỉnh thoảng chừa một con hẻm. */
  const row = (kind: Kind, from: number, to: number, line: number, r: number, wide: number, lv: [number, number]) => {
    let n = 0
    for (let c = from; c <= to; c += wide) {
      if (++n % 6 === 0) { c -= wide * .4; continue }
      const levels = lv[0] + Math.floor(random() * (lv[1] - lv[0] + 1)), color = kind === 'hoian' ? pick(['#efb93f', '#f2c75a', '#e6a93a']) : pick(PAINT)
      if (r % 2) add(kind, line, c, r, color, levels); else add(kind, c, line, r, color, levels)
    }
  }
  if (first) {
  // Hà Nội: phố cổ, Hồ Gươm, Văn Miếu, Cột cờ, chùa Một Cột
  row('ong', -132, -26, -312.5, 0, 5.5, [2, 4]); row('ong', -4, 56, -312.5, 0, 5.5, [2, 4]); row('ong', -98, -26, -286, 2, 5.5, [2, 3]); row('ong', -262, -172, -118.5, 1, 5.5, [2, 4])
  add('rua', ISLE.x, ISLE.z, 0, '#b9b3a4', 1, 1.4); add('ngocson', NGOC.x, NGOC.z, 1, '#c8452f', 1, 1.4); add('thehuc', -43, NGOC.z, 1, '#d8301f', 1, 1.4)
  add('cotco', 91, -278, 0, '#a5563c'); add('khue', 26, -214, 0, '#c23a28'); add('vanmieu', 26, -236, 0, '#d9c7a0'); add('motcot', -135, -192, 1, '#8c4a34')
  row('ong', 4, 56, -170.5, 0, 5.5, [2, 3]); add('chungcu', 40, -284, 0, '#f0c65c', 4)
  // Sài Gòn
  add('benthanh', 24, 168); add('ducba', 88, 170, 0, '#c2603f'); add('buudien', 122, 169, 3, '#eebf45'); add('bitexco', 86, 240, 2, '#5f9fc4'); add('landmark', 118, 250, 0, '#7fb2cf')
  row('ong', -4, 56, 217.5, 2, 5.5, [3, 5]); row('ong', -4, 56, 267.5, 0, 5.5, [2, 5]); row('ong', 138, 200, -28.5, 1, 5.5, [2, 4]); row('ong', 212, 274, -28.5, 1, 5.5, [2, 4]); row('ong', 138, 274, 152.5, 3, 5.5, [3, 5])
  add('chungcu', 10, 242, 0, '#f4e3b8', 5); add('chungcu', 40, 242, 0, '#8fc9b4', 6); add('chungcu', 20, 142, 2, '#f0a58c', 2)
  // Hai cây cầu lớn qua sông
  add('longbien', -16, river(-16), 0, '#8a4a34', 1, 3.5); add('bason', 110, river(110), 0, '#e9e4d8', 1, 3.5)
  // Hội An
  row('hoian', 182, 296, 9.5, 2, 8.2, [2, 2]); row('hoian', 194, 296, 20.5, 0, 8.2, [1, 2]); row('hoian', 194, 280, 39.5, 2, 8.2, [1, 2]); add('chuacau', 168, 0, 0, '#c8553c', 1, 2.9)
  // Miền Tây, Hạ Long, Sa Pa và xóm lẻ
  for (const [x, z, r] of [[-280, 154, 0], [-256, 153, 0], [-232, 154, 0], [-182, 153, 0], [-158, 154, 0], [-262, 192, 2], [-236, 190, 2], [-184, 191, 2], [-150, 192, 2], [-192, 224, 3], [-226, 232, 1]]) add('ngoi', x, z, r, pick(['#9fcfc4', '#f1dca6', '#b7d59a']))
  add('go', -134, 170, 0, '#9a6a42', 1, 2.2); add('go', -209, 208, 1, '#9a6a42', 1, 2.2); add('go', -160, river(-160), 0, '#b9b2a6', 2, 4.2)
  for (const [x, z, r] of [[206, -190, 0], [226, -186, 0], [214, -222, 2], [240, -222, 2], [262, -208, 3]]) add('ngoi', x, z, r, pick(['#8fc4dd', '#f1dca6', '#f0a58c']))
  for (const [x, z] of [[-190, -40], [-228, -28], [-162, -110], [-262, -84], [-196, -128]]) add('sapa', x, z, 0, '#8a5a3a')
  for (const [x, z] of [[-60, 92], [196, 96], [60, -96], [-90, -70], [176, -140], [-290, -10], [20, 98]]) add('ngoi', x, z, Math.floor(random() * 4), pick(PAINT))
  for (const [x, z] of [[286, -272], [262, -296], [306, -246]]) add('be', x, z, 0, pick(['#3d9ad1', '#59b98a', '#e0744a']), 1, .1)
  } else coast(add, row, pick)

  // Cứ mười món có ba bốn khẩu súng, còn lại là đạn, giáp, hộp cứu thương và nước tăng lực
  const item = () => { const q = random(); return q < .33 ? pick([0, 0, 1, 1, 8, 8, 11, 11, 12, 12, 2, 9, 4, 7, 10, 3, 13]) : q < .4 ? SIGHT + pick([0, 0, 1, 1, 2]) : q < .43 ? PAN + pick([0, 1, 2]) : q < .64 ? AMMO + pick([0, 1, 1, 2, 3]) : q < .68 ? ARMOR : q < .76 ? PLATE : q < .84 ? KIT : q < .9 ? DRINK : q < .94 ? PACK : q < .97 ? MOLO : FOG }
  for (const l of found) drops.push({ ...l, type: item() })
  for (const r of rocks) { r.h = Math.max(r.h, 1); for (const [k, u] of [[1, .45], [.74, .8], [.44, 1]]) fixed.push(box(r.x, ground(r.x, r.z) - 2, r.z, r.r * 1.5 * k, r.h * u + 2, r.r * 1.5 * k, '#8c9488')) }
  const free = (x: number, z: number, m: number) => ground(x, z) > .8 && !houses.some((h) => Math.abs(x - h.x) < h.w / 2 + m && Math.abs(z - h.z) < h.d / 2 + m) && !rocks.some((r) => dist(r, { x, z }) < r.r + m)
  for (const [x, z, r] of STALLS) if (free(x, z, .6)) fixed.push(box(x, ground(x, z), z, r > 1 ? 1.7 : 3, 1.3, r > 1 ? 3 : 1.7, '#b98a52'))
  // Rào quanh nhà vườn, chừa cổng trước cửa và mỗi bên một lối hở
  for (const h of houses) {
    const k = h.kind === 'sapa' ? 1 : !first && h.y > 12 && h.kind === 'ngoi' ? 2 : h.kind === 'ngoi' ? (houses.indexOf(h) % 3) : h.kind === 'be' ? 0 : -1; if (k < 0) continue
    const X = h.w / 2 + 3.4, Z = h.d / 2 + 3.4
    for (const [r, half, off] of [[0, Z, X], [0, Z, -X], [1, X, Z], [1, X, -Z]] as const) {
      const n = Math.max(2, Math.round(half * 2 / 2.3)), w = half * 2 / n, front = (r ? (off > 0 ? 0 : 2) : off > 0 ? 1 : 3) === h.r
      for (let i = 0; i < n; i++) {
        const u = -half + (i + .5) * w, x = h.x + (r ? u : off), z = h.z + (r ? off : u)
        if (front ? Math.abs(u) < w * .95 : i === (h.r * 3 + r + n) % n) continue
        const y = ground(x, z), e = r ? [ground(x - w / 2, z), ground(x + w / 2, z)] : [ground(x, z - w / 2), ground(x, z + w / 2)]
        if (y < 1 || Math.abs(e[0] - e[1]) > .7 || !free(x, z, .7) || roads.some((q) => gap(q, x, z) < .8)) continue
        fences.push({ x, z, y: Math.min(y, ...e), r, k, w })
      }
    }
  }
  const lane = (x: number, z: number) => Math.min(...roads.map((r) => gap(r, x, z)))
  let turnNo = 0
  for (const r of roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l
    for (let s = 7; s < l - 4; s += 13) {
      const n = ++turnNo, side = n % 2 ? 1 : -1, x = ax + ux * s, z = az + uz * s, o = r.w / 2 - 1.3
      if (!free(x, z, .8)) continue
      spots.push({ x, z })
      if (n % 5 === 0) cars.push({ x: x - uz * o * side, z: z + ux * o * side, a: Math.atan2(ux, uz) })
      if (n % 2 === 0) { const X = x + uz * (r.w / 2 + 1.6) * side, Z = z - ux * (r.w / 2 + 1.6) * side; if (free(X, Z, .7)) drops.push({ x: X, z: Z, y: ground(X, Z), type: item() }) }
      if (n % 27 === 5) { const X = x - uz * (r.w / 2 + 3) * side, Z = z + ux * (r.w / 2 + 3) * side; if (free(X, Z, 2.5)) { stations.push({ x: X, z: Z }); fixed.push(box(X, ground(X, Z) - .5, Z, 1.1, 2.7, 1.1, '#e8f0ea')) } }
    }
  }
  for (const r of roads) if (r.town) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, line: (Point & { y: number })[] = []
    for (let s = 9; s < l - 6; s += 27) { const x = ax + ux * s - uz * (r.w / 2 + .6), z = az + uz * s + ux * (r.w / 2 + .6); if (free(x, z, .35) && lane(x, z) > .3 && ground(x, z) > 2) { line.push({ x, z, y: ground(x, z) }); fixed.push(box(x, ground(x, z), z, .3, 7.4, .3, '#8a8680')) } else if (line.length) poles.push(line.splice(0)) }
    if (line.length) poles.push(line)
  }
  const tree = (x: number, z: number, k: Tree['k'], s = .85 + random() * .4) => { if (fences.some((f) => dist(f, { x, z }) < 1.7)) return; trees.push({ x, z, k, s }); fixed.push(box(x, ground(x, z) - 1, z, .6, 5.5, .6, '#795136')) }
  // Hàng cây vỉa hè
  for (const r of roads) if (r.town) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l
    for (let s = 12, n = 0; s < l - 8; s += 17, n++) { const o = (r.w / 2 + 1.7) * (n % 2 ? 1 : -1), x = ax + ux * s + uz * o, z = az + uz * s - ux * o; if (free(x, z, 1) && lane(x, z) > 1.2) tree(x, z, !first ? pick(x > 0 ? ['dua', 'dua', 'bang'] : z > 0 ? ['thong', 'dao'] : ['phuong', 'phuong', 'bang']) : az > 90 ? pick(['bang', 'phuong', 'dua']) : az > -40 ? 'dua' : pick(['bang', 'bang', 'phuong']), .8 + random() * .25) }
  }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = LAKE.x + Math.cos(a) * (LAKE.a + 5), z = LAKE.z + Math.sin(a) * (LAKE.b + 5); if (free(x, z, 2) && lane(x, z) > 1) tree(x, z, i % 3 ? 'bang' : 'phuong') }
  for (let i = 0; i < 1500; i++) {
    const x = random() * 760 - 380, z = random() * 760 - 380, y = ground(x, z)
    if (y < .9 || !free(x, z, 3) || lane(x, z) < 2.5 || trees.some((t) => dist(t, { x, z }) < 6)) continue
    const town = FLAT.slice(0, 3).some(([x0, x1, z0, z1]) => rect(x, z, x0, x1, z0, z1) < 0), paddy = first && rect(x, z, -304, -112, 92, 246) < 0, hill = first ? Math.hypot(x + 216, z + 92) < 88 : dist(AREAS[2], { x, z }) < 130
    if (town || (sandy(x, z) && random() < .86) || (paddy && random() < .8)) continue
    if (i % 7 === 0) drops.push({ x, z, y, type: item() })
    else if (trees.length < 640) tree(x, z, !first ? pick(hill ? ['thong', 'thong', 'thong', 'dao'] : sandy(x, z) || y < 3 || x > 120 ? ['dua', 'dua', 'dua', 'bang'] : x < -120 ? ['thong', 'bang', 'tre', 'phuong'] : ['bang', 'phuong', 'tre', 'chuoi', 'dua']) : hill ? pick(['thong', 'thong', 'dao']) : y < 3 ? pick(['dua', 'dua', 'tre']) : paddy ? pick(['chuoi', 'tre']) : z > 60 ? pick(['dua', 'chuoi', 'phuong', 'tre', 'bang']) : z < -60 ? pick(['bang', 'thong', 'phuong', 'dao', 'bang']) : pick(['bang', 'dua', 'phuong', 'tre', 'dao']))
  }
  if (!first) for (let i = 0; i < 26; i++) { const sea = i < 12, x = sea ? 96 + i * 11 : creek(-120 + (i - 12) * 24) + (i % 2 ? 5 : -5), z = sea ? 372 - (i % 3) * 9 : -120 + (i - 12) * 24; if (ground(x, z) < -.9 && !houses.some((h) => dist(h, { x, z }) < 12)) boats.push({ x, z, a: sea ? random() * 6 : random() * .5, k: sea ? 0 : 1 + (i % 2) }) }
  else for (let i = 0; i < 26; i++) { const west = i < 13, x = west ? -300 + i * 14 : 190 + (i - 13) * 10, z = west ? 170 + (i % 2 ? 3 : -3) : river(x) + 9 + (i % 3) * 2; if (ground(x, z) < -.9) boats.push({ x, z, a: 1.3 + random() * .5, k: west ? i % 2 : 2 }) }
}
/** Làm sau cùng và dùng bộ số riêng, nên không xê dịch nhà cửa, đồ nhặt đã có. */
function shelter() {
  const r = rng(907), near = (l: Point[], p: Point, d: number) => l.some((q) => Math.abs(q.x - p.x) < d && Math.abs(q.z - p.z) < d && dist(q, p) < d)
  const grid = new Map<number, Cover[]>(), cell = (v: number) => Math.floor(v / 16) + 40
  for (let i = 0; i < 9000 && shelters.length < 900; i++) {
    const x = r() * 740 - 370, z = r() * 740 - 370, y = ground(x, z), p = { x, z }, area = place(p)
    if (y < 1.1) continue
    const town = !!area && FLAT.some(([x0, x1, z0, z1]) => rect(x, z, x0, x1, z0, z1) < 0), space = town ? 9 : area ? 11.5 : 15.5
    const i0 = cell(x), j0 = cell(z); let busy = false
    for (let a = -1; a <= 1 && !busy; a++) for (let b = -1; b <= 1 && !busy; b++) busy = near(grid.get((i0 + a) * 99 + j0 + b) ?? [], p, space)
    if (busy || roads.some((q) => gap(q, x, z) < 2.1)) continue
    const k = town ? [0, 1, 2, 2, 5, 1][Math.floor(r() * 6)] : [3, 3, 0, 4, 5, 1, 4][Math.floor(r() * 7)], t = r() < .5 ? 1 : 0, [w, , d] = COVER[k], X = t ? d : w, Z = t ? w : d
    if (Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => Math.abs(ground(x + a * X / 2, z + b * Z / 2) - y))) > .5) continue
    if (houses.some((h) => Math.abs(x - h.x) < h.w / 2 + 3.1 && Math.abs(z - h.z) < h.d / 2 + 3.1) || rocks.some((q) => dist(q, p) < q.r + 3) || near(trees, p, 2.6) || near(fences, p, 3.4) || near(drops, p, 2.6) || near(stations, p, 4.5) || near(poles.flat(), p, 2.6) || STALLS.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue
    const c = { x, z, y: y - .12, k, r: t }; shelters.push(c); const g = i0 * 99 + j0, l = grid.get(g); l ? l.push(c) : grid.set(g, [c])
    fixed.push(box(x, y - .6, z, X, COVER[k][1] + .5, Z, ['#b7a271', '#c08a4c', '#c9c4b8', '#8c9488', '#d9b75a', '#c7a184'][k]))
  }
}
function box(x: number, y: number, z: number, w: number, h: number, d: number, c: string): Box {
  return { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, m: '', c }
}
/** Khoảng cách từ một điểm tới mép đường, âm là đang đứng trên đường. */
export function gap(r: Road, x: number, z: number) {
  let o = 1e9
  for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
    o = Math.min(o, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return o - r.w / 2
}
export const place = (p: Point) => AREAS.find((a) => dist(a, p) < a.r)

/** Đảo có vài nghìn khối nên tia ngắm chỉ xét các ô mà nó đi qua. Mọi khối đều thẳng trục. */
const CELL = 12, SIDE = 80
export class Island extends World {
  private cells: Box[][] = []
  /** Rào gãy thì hộp của nó chìm xuống, khỏi dựng lại cả lưới. */ pens: Box[] = []
  fell(i: number) { this.pens[i].y0 = this.pens[i].y1 = -999 }
  constructor(map: GameMap) {
    super(map)
    for (const b of map.box) for (let i = this.at(b.x0); i <= this.at(b.x1); i++) for (let j = this.at(b.z0); j <= this.at(b.z1); j++) (this.cells[i * SIDE + j] ??= []).push(b)
  }
  private at(v: number) { return clamp(Math.floor(v / CELL) + SIDE / 2, 0, SIDE - 1) }
  override ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) {
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9)
    let i = Math.floor(x / CELL), j = Math.floor(z / CELL), T = far, n = -1
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1
    let nextX = ((i + (dx > 0 ? 1 : 0)) * CELL - x) * ix, nextZ = ((j + (dz > 0 ? 1 : 0)) * CELL - z) * iz
    for (let from = 0; from < T;) {
      for (const b of this.cells[(i + SIDE / 2) * SIDE + j + SIDE / 2] ?? []) {
        const ax = (b.x0 - x) * ix, bx = (b.x1 - x) * ix, ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy, az = (b.z0 - z) * iz, bz = (b.z1 - z) * iz
        const nx = ax < bx ? ax : bx, ny = ay < by ? ay : by, nz = az < bz ? az : bz, a = nx > ny ? (nx > nz ? nx : nz) : ny > nz ? ny : nz
        if (a > 0 && a < T && a < Math.min(ax > bx ? ax : bx, ay > by ? ay : by, az > bz ? az : bz)) { T = a; n = a === nx ? (dx > 0 ? 1 : 0) : a === ny ? (dy > 0 ? 3 : 2) : dz > 0 ? 5 : 4 }
      }
      if (nextX < nextZ) { from = nextX; nextX += CELL * Math.abs(ix); i += si } else { from = nextZ; nextZ += CELL * Math.abs(iz); j += sj }
      if (Math.abs(i) >= SIDE / 2 || Math.abs(j) >= SIDE / 2) break
    }
    return { t: T, n, nx: n === 0 ? 1 : n === 1 ? -1 : 0, ny: n === 2 ? 1 : n === 3 ? -1 : 0, nz: n === 4 ? 1 : n === 5 ? -1 : 0 }
  }
}
/** The scenery and the simulation share the same layout. Rebuild the collision grid only on collapse. */
export function terrain(ruins: number[], broken = ''): Island {
  const site = { x: 0, z: 0, y: 0, r: 0 }
  const pens = fences.map((f) => box(f.x, f.y - .3, f.z, f.r ? f.w : .22, FENCE + .3, f.r ? .22 : f.w, '#d9c39a')), o = new Island({ name: '', W: 510, H: 510, look: 'cang', sites: [site, site], prop: [], spawn: [], item: [], zone: [], box: fixed.concat(pens, houses.flatMap((h, i) => ruins.includes(i) ? [] : h.boxes)) })
  o.pens = pens; if (broken) pens.forEach((_, i) => { if (has(broken, i)) o.fell(i) })
  return o
}
/** Hai hòn đảo dùng chung luật chơi. Dữ liệu nằm trong các mảng ở trên, đổi đảo thì đổ lại từ đầu. */
export function loadMap(id: string) {
  const next: MapId = id === 'gio' ? 'gio' : 'dao'
  if (next === current) return
  current = next
  for (const l of [AREAS, roads, FLAT, plots, houses, trees, stations, cars, drops, spots, rocks, boats, poles, fixed, fences, STALLS, shelters]) l.length = 0
  const first = next === 'dao', set = first ? HOME : COAST
  AREAS.push(...set.areas); roads.push(...set.roads); FLAT.push(...set.flat); rocks.push(...set.rocks.map((r) => ({ ...r }))); STALLS.push(...set.stalls)
  Object.assign(LAKE, set.lake); Object.assign(ISLE, set.isle); Object.assign(NGOC, set.ngoc)
  sandy = first ? () => false : (x, z) => dist(DUNE, { x, z }) < DUNE.r - 12
  build(); shelter()
  // Bỏ món đồ rơi trúng gốc cây hay cột điện
  const w = terrain([]), ok = drops.filter((d) => d.house !== undefined || !w.hit(d.x, d.y + .1, d.z, 1.5, .5))
  drops.splice(0, drops.length, ...ok)
  // Súng nằm cùng một hai hộp đạn đúng cỡ
  ok.forEach((d, i) => {
    if (d.type >= ARMOR) return
    for (let k = 0, n = 0; k < 8 && n < (i % 3 ? 1 : 2); k++) {
      const a = i * 2.4 + k * .8, q = { ...d, x: d.x + Math.sin(a) * .85, z: d.z + Math.cos(a) * .85, type: AMMO + FEED[d.type] }
      if (d.house === undefined) q.y = ground(q.x, q.z)
      if (w.hit(q.x, q.y + .1, q.z, 1.5, .4) || Math.abs(Math.max(ground(q.x, q.z), w.floor(q.x, q.y + .2, q.z)) - q.y) > .3) continue
      drops.push(q); n++; k += 2
    }
  })
}
loadMap('dao')
export function clear(w: World, a: Point & { y: number }, b: Point & { y: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y
  for (let i = 1; i < 8; i++) {
    const u = i / 8
    if (ground(a.x + dx * u, a.z + dz * u) > a.y + 1.35 + dy * u) return false
  }
  return w.sees(a.x, a.y + 1.35, a.z, b.x, b.y + 1.2, b.z)
}
/** Ngồi trong khoang tới lúc đèn xanh, tính bằng giây. */
export const INTRO = 11
/** Trực thăng rước đội thắng: bay tới, chờ, rồi cất cánh ở giây go (-1 là chưa). */
export interface Ride { t: number; x: number; y: number; z: number; a: number; go: number }
export const ARRIVE = 8, AWAY = 10
const ease = (a: number, b: number, t: number) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) }
/** Tư thế trực thăng ở mỗi thời điểm: mũi về +x, cửa hông về +z trong hệ của nó. */
export function lift(o: Ride, time: number) {
  const T = time - o.t, g = o.go < 0 ? 0 : Math.max(0, time - o.go), come = ease(0, 6, T), down = ease(4.4, ARRIVE, T), run = Math.max(0, g - 1.6)
  const x = -110 * (1 - come) + run * run * 1.5, z = -60 * (1 - come), y = (46 - 32 * come) * (1 - down) + (g < 4 ? g * g * .6 : 9.6 + (g - 4) * 4.8)
  const c = Math.cos(o.a), s = Math.sin(o.a)
  return { x: o.x + x * c + z * s, y: o.y + y, z: o.z - x * s + z * c, a: o.a - .5 * (1 - come), tilt: .16 * Math.sin(come * Math.PI) - Math.min(.17, run * .09) }
}
/** Chỗ ngồi thứ k ở cửa hông, trong hệ của trực thăng. */
export const bench = (k: number, n: number) => ({ x: (k - (n - 1) / 2) * .82 - .2, y: 1.1, z: .95 })
/** Máy bay mở cửa sau phim mở đầu, bay hết đảo trong FLY giây. */
export const FLY = 32, SPEED = 760 / FLY
export const route = (time: number) => ({ x: clamp((time - INTRO) / FLY, 0, 1) * 760 - 380, y: 175, z: 0 })
export function dropY(d: Drop, ruins: number[]) {
  return d.house !== undefined && ruins.includes(d.house) ? ground(d.x, d.z) : d.y
}
export const clock = (t: number) => Math.max(0, Math.ceil(t))
