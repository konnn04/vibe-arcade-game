import { clamp, rng } from '@arcade/sdk'

/** r tính bằng radian quanh tâm theo trục Y của three.js. m rỗng bọc quanh đồ trang trí. */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; m: Mat; c: string; r?: number }
export type Mat = '' | 'vua' | 'gach' | 'go' | 'ton' | 'be' | 'dat' | 'lat' | 'thung'
export interface Prop { k: string; x: number; y: number; z: number; r: number; s: number; width?: number; c?: string }
export interface Item { k: 'med' | 'nade' | 'coc'; x: number; y: number; z: number }
export interface Zone { x: number; y: number; z: number; r: number }
export interface GameMap { name: string; W: number; H: number; box: Box[]; prop: Prop[]; item: Item[]; zone: Zone[]; sites: [Zone, Zone]; spawn: [number, number][]; spawn1?: [number, number][]; look: 'cho' | 'cang' | 'pho' | 'gom'; water?: number }

export function starts(m: GameMap, side: number): [number, number][] {
  return side === 0 ? m.spawn : m.spawn1 ?? m.spawn.map(([x, z]) => [-x, -z])
}
const sites = (x: number, z: number, r = 2.2): [Zone, Zone] => [{ x, z, y: 0, r }, { x: -x, z: -z, y: 0, r }]

export const R = 0.34, TALL = 1.7, LOW = 1.15, EYE = 1.42, EYELOW = 0.92, EYELIE = 0.44, STEP = 0.52, G = 20, JUMP = 7.3
class Make {
  box: Box[] = []; prop: Prop[] = []; item: Item[] = []
  b(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: Mat, c = '#ffffff', r = 0) { this.box.push({ x0, x1, y0, y1, z0, z1, m, c, r }); return this }
  /** Đặt cả hai bên, quay nửa vòng quanh tâm, để hai đội luôn ngang nhau. */
  t(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: Mat, c = '#ffffff', c2 = c, r = 0) { return this.b(x0, x1, z0, z1, y0, y1, m, c, r).b(-x1, -x0, -z1, -z0, y0, y1, m, c2, r) }
  p(k: string, x: number, z: number, o: { y?: number; r?: number; s?: number; c?: string; hit?: [number, number, number] } = {}) { const y = o.y ?? 0; this.prop.push({ k, x, y, z, r: o.r ?? 0, s: o.s ?? 1, c: o.c }); if (o.hit) { const [w, h, d] = o.hit; this.b(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + h, '', '#ffffff', (o.r ?? 0) % Math.PI) } return this }
  pp(k: string, x: number, z: number, o: { y?: number; r?: number; s?: number; c?: string; c2?: string; hit?: [number, number, number] } = {}) { return this.p(k, x, z, o).p(k, -x, -z, { ...o, r: (o.r ?? 0) + Math.PI, c: o.c2 ?? o.c }) }
  /** Cầu thang: n bậc, đi lên theo hướng dx, dz. */
  stair(x: number, z: number, dx: number, dz: number, w: number, n: number, rise: number, run: number, y: number, m: Mat, c: string) { for (let i = 0; i < n; i++) { const a = i * run, e = a + run, u = w / 2; const X = dx ? [x + dx * a, x + dx * e] : [x - u, x + u], Z = dz ? [z + dz * a, z + dz * e] : [z - u, z + u]; this.t(Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), y, y + rise * (i + 1), m, c) } return this }
  i(k: Item['k'], x: number, z: number, y = 0) { this.item.push({ k, x, y, z }, { k, x: -x, y, z: -z }); return this }
}
const edge = (k: Make, W: number, H: number, h: number, m: Mat, c: string) => k.b(-W - 1, W + 1, -H - 1, -H, -2, h, m, c).b(-W - 1, W + 1, H, H + 1, -2, h, m, c).b(-W - 1, -W, -H, H, -2, h, m, c).b(W, W + 1, -H, H, -2, h, m, c)

function market(): GameMap {
  const k = new Make(), W = 22.4, H = 15.2; edge(k, W, H, 5, 'vua', '#e8c98a'); k.b(-W, W, -H, H, -1, 0, 'dat', '#d9b07a')
  // Đình chợ ở giữa
  k.b(-4, 4, -3, 3, 0, 0.8, 'lat', '#c9b49a'); k.t(-1.5, 1.5, 3, 3.6, 0, 0.4, 'lat', '#b8a288'); k.t(-4.6, -4, -1.4, 1.4, 0, 0.4, 'lat', '#b8a288')
  for (const x of [-3.5, 3.1]) for (const z of [-2.6, 2.2]) k.b(x, x + 0.4, z, z + 0.4, 0.8, 3.7, 'go', '#a8402e')
  k.b(-4.8, 4.8, -3.8, 3.8, 3.7, 3.85, 'go', '#7a4a30', 0.08); k.b(-1.1, 1.1, -0.35, 0.35, 0.8, 1.95, 'gach', '#c8705a'); k.p('mai', 0, 0, { y: 3.85, r: 0.08 })
  // Nhà có sân thượng
  const c = '#8fc7b8', c2 = '#e79a7c', w = (a: number, b: number, d: number, e: number, f: number, g: number) => k.t(a, b, d, e, f, g, 'vua', c, c2)
  w(-19, -18.7, -14, -6, 0, 3); w(-18.7, -11, -14, -13.7, 0, 3); w(-11.3, -11, -13.7, -11.6, 0, 3); w(-11.3, -11, -9.6, -8.6, 0, 3); w(-11.3, -11, -8.6, -7.2, 0, 1); w(-11.3, -11, -8.6, -7.2, 2.1, 3); w(-11.3, -11, -11.6, -9.6, 2.4, 3); w(-11.3, -11, -7.2, -6, 0, 3)
  w(-18.7, -18.4, -6.3, -6, 0, 3); w(-16.6, -11.3, -6.3, -6, 0, 3); w(-18.4, -16.6, -6.3, -6, 2.4, 3); k.t(-19, -11, -14, -6, 3, 3.2, 'be', '#cfc6b4')
  w(-19, -11, -14, -13.75, 3.2, 4.2); w(-19, -18.75, -13.75, -6, 3.2, 4.2); w(-11.25, -11, -13.75, -8, 3.2, 4.2); w(-15.9, -11, -6.25, -6, 3.2, 4.2)
  k.stair(-11.2, -5.3, -1, 0, 1.4, 8, 0.4, 0.6, 0, 'be', '#b8b0a2'); k.t(-18.2, -16, -6, -4.6, 3, 3.2, 'be', '#b8b0a2'); k.t(-18.2, -18, -4.8, -4.6, 0, 3, 'go', '#7a4a30')
  k.t(-15.4, -14.2, -11, -9.8, 3.2, 4.4, 'thung', '#d8a05a'); k.pp('chau', -12, -13, { y: 3.2, s: 1.1 })
  k.t(-16.6, -15, -11.4, -10.6, 0, 1, 'go', '#b07a48'); k.i('med', -14, -8.4).i('nade', -13, -10, 3.2)
  // Sạp hàng
  const sap = (x: number, z: number, r: number, a: string, b: string) => { k.t(x - 1.3, x + 1.3, z - 0.55, z + 0.55, 0, 1, 'go', '#b8824c', undefined, r); k.pp('sap', x, z, { r, c: a, c2: b }) }
  sap(-7, 9, -0.38, '#ff5a4a', '#2f9cff'); sap(-2, -8.6, 0.28, '#ffb61e', '#22b573'); sap(4.6, -11.6, 1.24, '#22b573', '#ffb61e'); sap(-13.4, 0.6, 1.94, '#2f9cff', '#ff5a4a'); sap(-1.4, 11.6, -0.28, '#c25bff', '#ff8a3a')
  k.t(-9.6, -9.2, 2, 7, 0, 2.5, 'gach', '#c8705a', undefined, -0.37); k.t(-15.5, -12, 4.6, 5, 0, 1.2, 'gach', '#c8705a'); k.t(-7.4, -4.4, 5.6, 6, 0, 1.2, 'gach', '#d08a6a')
  k.t(-14.6, -13.4, 9.4, 10.6, 0, 1.2, 'thung', '#d8a05a').t(-13.4, -12.2, 9.6, 10.8, 0, 1.2, 'thung', '#c89048').t(-14.1, -12.9, 9.6, 10.8, 1.2, 2.4, 'thung', '#e0ac68', undefined, 0.37).t(8, 9.1, -4, -2.9, 0, 1.1, 'thung', '#d8a05a')
  k.pp('lam', -7.8, -3.4, { r: -0.43, c: '#2f9c8c', c2: '#e8a020', hit: [1.7, 1.9, 3.1] }).pp('bao', -10.2, -2, { hit: [1.5, 0.9, 1.1] }).pp('cay', -19.5, 0.2, { s: 1.15, hit: [0.7, 3, 0.7] }).pp('chau', -9.4, 13.6, { s: 1.2 }).pp('ghe', -5.2, 12.8).pp('ghe', -17.6, 8.2, { r: 1 }).pp('lu', 1.6, 13.6, { hit: [1.8, 0.9, 0.9] }).pp('chuoi', -21, 13.6, { s: 1.2 }).pp('chuoi', -20.8, -3, { r: 2 }).pp('den', -4.4, 3.6, { y: 3.55 }).pp('den', -4.4, -3.6, { y: 3.55 })
  k.t(-10.45, -7.7, 6.65, 7.05, 0, 1.45, 'gach', '#b75941', undefined, -0.36)
    .t(-16.9, -14.1, 0.8, 3.1, 0, 0.44, 'lat', '#c4a381', undefined, 0.32)
    .t(-16.6, -15.5, 1.6, 2.6, 0.44, 1.5, 'thung', '#e4b472', undefined, -0.2)
    .t(-22.7, -18.3, -14, -13.6, 0, 3.2, 'vua', '#e29b59', '#61aca1', 0.78)
  k.i('med', -2.4, 7.4).i('nade', -20.6, 6)
  return { name: 'Chợ Làng', W, H, box: k.box, prop: k.prop, item: [...k.item, { k: 'coc', x: 2.6, y: 0.8, z: 0 }], zone: [{ x: 0, y: 0.8, z: 0, r: 4 }, { x: 0, y: 0, z: 10.4, r: 3.4 }, { x: 0, y: 0, z: -10.4, r: 3.4 }], spawn: [[-20, 3], [-20, 6], [-20, 9], [-18, 11], [-18, 5], [-17, 13], [-20, 12.4], [-16.4, 7.4]], sites: sites(-6, -9.5), look: 'cho' }
}

function harbor(): GameMap {
  const k = new Make(), W = 24, H = 15.2; edge(k, W, H, 5.2, 'be', '#8b93a0'); k.b(-W, W, -H, H, -1, 0, 'be', '#9aa0a6')
  const L = 6, D = 2.4, T = 2.6, box = (x: number, z: number, a: number, c: string, c2: string, y = 0) => { const p = a ? [D / 2, L / 2] : [L / 2, D / 2]; k.t(x - p[0], x + p[0], z - p[1], z + p[1], y, y + T, 'ton', c, c2, x === -9.6 ? 0 : x === -13.6 ? -0.26 : x === -16 ? 0.43 : x > 0 ? -0.32 : 0.18) }
  // Thùng rỗng ở giữa: chui qua được, đi trên nóc cũng được
  k.b(-3.4, 3.4, -1.6, -1.45, 0, T - 0.15, 'ton', '#e8a020').b(-3.4, 3.4, 1.45, 1.6, 0, T - 0.15, 'ton', '#e8a020').b(-3.4, 3.4, -1.6, 1.6, T - 0.15, T, 'ton', '#d08a18').b(-0.6, 0.6, -0.5, 0.5, T, T + 1.1, 'thung', '#d8a05a')
  box(-9.6, 0, 1, '#d8452f', '#2f6fc8'); k.t(-8.4, -3.4, -0.75, 0.75, T - 0.15, T, 'go', '#b8824c'); k.stair(-11.5, 4.2, 0, -1, 1.4, 6, T / 6, 0.6, 0, 'ton', '#6a7480')
  k.t(-12.2, -10.8, -2.4, 0.6, T - 0.15, T, 'ton', '#6a7480').t(-12.2, -12.05, -2.4, -2.2, 0, T - 0.15, 'ton', '#6a7480')
  box(-3.4, -8.4, 0, '#22a585', '#c8582f'); box(-3.4, -8.4, 0, '#2f6fc8', '#e8a020', T); box(-13.6, 9.6, 0, '#c8582f', '#22a585'); box(-13.6, 9.6, 0, '#e4e0d4', '#d8452f', T); box(-16, -7.6, 1, '#e8a020', '#8a5ac8'); box(5.4, -12.2, 0, '#8a5ac8', '#22a585')
  k.t(-9.6, -6.6, -12.6, -12.2, 0, 1.15, 'be', '#d8d4c8').t(-6.6, -3.6, 5, 5.4, 0, 1.15, 'be', '#d8d4c8').t(-18.4, -18, -1.6, 1.6, 0, 1.15, 'be', '#d8d4c8').t(-7.2, -6.8, 8.6, 11.4, 0, 1.15, 'be', '#d8d4c8').t(0.6, 1, -6.2, -4, 0, 1.15, 'be', '#d8d4c8')
  k.t(-14.4, -13.2, -3.4, -2.2, 0, 1.2, 'thung', '#d8a05a').t(-1.2, 0, 11, 12.2, 0, 1.2, 'thung', '#c89048').t(0, 1.2, 11.2, 12.4, 0, 1.2, 'thung', '#d8a05a').t(-0.6, 0.6, 11.1, 12.3, 1.2, 2.4, 'thung', '#e0ac68', undefined, 0.37).t(-20.6, -19.4, -12, -10.8, 0, 1.2, 'thung', '#d8a05a')
  k.pp('nang', -5.4, 2.9, { r: 1.25, c: '#ffb61e', hit: [1.3, 1.9, 2.5] }).pp('phuy', -16.6, 5.4, { c: '#2f7fd8', c2: '#e85a3a', hit: [1.6, 1.05, 0.8] }).pp('phuy', -11.4, -6.4, { r: 1.571, c: '#e85a3a', c2: '#2f7fd8', hit: [1.6, 1.05, 0.8] }).pp('lop', -20.4, 9, { hit: [1, 1.1, 1] }).pp('lop', 3.2, -7.6, { hit: [1, 1.1, 1] }).pp('cau', -21, -13.2, { s: 1 }).pp('tru', -22.6, -5).pp('tru', -10, 14.2)
  k.t(-22, -18, 10.8, 11.3, 0, 2.7, 'ton', '#279490', '#da6531', -0.74)
    .t(-21.2, -18.2, 12.3, 14, 0, 0.45, 'be', '#c6c1af', undefined, -0.25)
    .t(-20.4, -19, 12.5, 13.8, 0.45, 1.6, 'thung', '#d89d4a', undefined, 0.26)
    .t(-9.6, -6.6, -6.2, -5.8, 0, 2.1, 'be', '#dfddd0', undefined, 0.64)
  k.i('med', -6, -5.6).i('med', -15.4, 12.6).i('nade', -9.6, 1.8, T).i('nade', -11, -10)
  return { name: 'Bến Container', W, H, box: k.box, prop: k.prop, item: [...k.item, { k: 'coc', x: 0, y: 0, z: 0 }], zone: [{ x: 0, y: 0, z: 0, r: 4 }, { x: 3.2, y: 0, z: -9.8, r: 3.4 }, { x: -3.2, y: 0, z: 9.8, r: 3.4 }], spawn: [[-22, -2], [-22, 1], [-22, 4], [-20, 3], [-20, -3.4], [-22, 7], [-20, 6], [-22, -8]], sites: sites(5.6, -7.8), look: 'cang' }
}

function town(): GameMap {
  const k = new Make(), W = 23.2, H = 15.2, B = -1.4; edge(k, W, H, 6, 'vua', '#c9a24e'); k.t(-W, -3, -H, H, -2, 0, 'lat', '#a89a8c').b(-3, 3, -H, H, -2, B, 'dat', '#5a6a5a')
  // Cầu ngói giữa kênh, hai cầu ván hai đầu, bậc lên bờ
  k.b(-3.4, 3.4, -1.9, 1.9, 0.5, 0.8, 'go', '#9a5a38').t(-4.2, -3.4, -1.9, 1.9, 0, 0.4, 'be', '#b8b0a2').t(-3.4, -2.9, -1.9, 1.9, 0, 0.5, 'be', '#b8b0a2')
  for (const x of [-3, 2.7]) for (const z of [-1.9, 1.6]) k.b(x, x + 0.3, z, z + 0.3, 0.8, 3.4, 'go', '#8a3a2a')
  k.t(-3, 3, 1.65, 1.8, 0.8, 1.7, 'go', '#8a3a2a').b(-3.8, 3.8, -2.5, 2.5, 3.4, 3.55, 'go', '#6a3a28').p('mai', 0, 0, { y: 3.55, s: 0.8, c: '#c8583a' }); k.t(-3.4, 3.4, 10.2, 11.9, -0.18, 0.02, 'go', '#a87448')
  for (let i = 0; i < 3; i++) k.t(-3, -1.7, 4 + i * 0.7, 4.7 + i * 0.7, B, B + 0.38 * (i + 1), 'be', '#9a948a')
  k.t(-3, -1.7, 6.1, 7.4, B, -0.2, 'be', '#9a948a')
  // Nhà phố hai tầng, ban công nhìn ra kênh
  const c = '#e8b84a', c2 = '#7fb0a0', w = (a: number, b: number, d: number, e: number, f: number, g: number) => k.t(a, b, d, e, f, g, 'vua', c, c2)
  w(-13, -12.7, -14.6, -11.6, 0, 6); w(-13, -12.7, -11.6, -9.4, 2.4, 6); w(-13, -12.7, -9.4, -7, 0, 6); w(-12.7, -6, -14.6, -14.3, 0, 6)
  w(-6.3, -6, -14.3, -12.6, 0, 3); w(-6.3, -6, -12.6, -9, 2.4, 3); w(-6.3, -6, -9, -7, 0, 3); w(-12.7, -6.3, -7.3, -7, 0, 3)
  // Sàn lầu chừa ô cầu thang
  k.t(-13, -6, -12.7, -7, 3, 3.2, 'go', '#8a5a3c').t(-13, -12.4, -14.6, -12.7, 3, 3.2, 'go', '#8a5a3c').t(-7, -6, -14.6, -12.7, 3, 3.2, 'go', '#8a5a3c').stair(-11.6, -13.5, 1, 0, 1.6, 8, 0.4, 0.58, 0, 'go', '#9a6a44')
  w(-6.3, -6, -14.3, -12.4, 3.2, 6); w(-6.3, -6, -12.4, -10.6, 5.4, 6); w(-6.3, -6, -10.6, -9.6, 3.2, 6); w(-6.3, -6, -9.6, -8, 3.2, 4.2); w(-6.3, -6, -9.6, -8, 5.4, 6); w(-6.3, -6, -8, -7, 3.2, 6)
  w(-12.7, -11, -7.3, -7, 3.2, 6); w(-11, -8, -7.3, -7, 3.2, 4.2); w(-11, -8, -7.3, -7, 5.4, 6); w(-8, -6.3, -7.3, -7, 3.2, 6)
  k.t(-6, -4.6, -13, -8, 3, 3.2, 'go', '#8a5a3c').t(-4.75, -4.6, -13, -8, 3.2, 4.1, 'go', '#8a3a2a').t(-6, -4.75, -13, -12.85, 3.2, 4.1, 'go', '#8a3a2a').t(-4.8, -4.6, -13, -12.8, 0, 3, 'go', '#8a3a2a').t(-4.8, -4.6, -8.2, -8, 0, 3, 'go', '#8a3a2a').t(-13.4, -5.4, -15, -6.4, 6, 6.15, 'go', '#6a3a28'); k.pp('mai', -9.4, -10.7, { y: 6.15, s: 0.86, c: '#b8503a' })
  // Dãy nhà chắn giữa, ngõ hai bên
  k.t(-14.6, -8.4, 3, 8.4, 0, 5, 'vua', '#d88a5a', '#d8c070', -0.22); k.pp('mai', -11.5, 5.7, { y: 5, r: -0.22, s: 0.72, c: '#b8503a' })
  k.t(-7.4, -7, -4.4, -1.6, 0, 1.2, 'gach', '#b8604a').t(-17.6, -17.2, -3.4, 0.6, 0, 2.4, 'gach', '#b8604a', undefined, 0.41).t(-6.4, -5, 8.6, 9, 0, 1.2, 'gach', '#b8604a').t(-18.6, -16.4, 9.4, 9.8, 0, 1.2, 'gach', '#b8604a')
  k.t(-10.2, -9, -9.6, -8.4, 0, 1.2, 'thung', '#c89048').t(-11.4, -10.2, -2.6, -1.4, 0, 1.2, 'thung', '#d8a05a').t(-10.9, -9.7, -9.4, -8.2, 3.2, 4.3, 'thung', '#c89048').t(-13.4, -12.2, 12.2, 13.4, 0, 1.2, 'thung', '#d8a05a')
  k.pp('xich', -13.4, -4.4, { r: 1.2, c: '#2f7fd8', c2: '#d8452f', hit: [1.5, 1.3, 2.4] }).pp('lu', -4.6, 5.5, { y: 0.42, r: 1.571, hit: [1.8, 0.9, 0.9] }).pp('chau', -7.4, 9.2).pp('chau', -7.9, 2.5, { s: 1.1 }).pp('ghe', -18.6, -8).pp('ghe', -5.6, 13).pp('cay', -19.4, 4.4, { hit: [0.7, 3, 0.7] }).pp('thuyen', 0.9, 7.4, { y: B + 0.24, r: 0.1, hit: [1.2, 0.9, 3.6] })
  for (const [x, z, y] of [[-5.3, -12.2, 2.75], [-5.3, -8.8, 2.75], [-3.7, 2.4, 3.15], [-3.7, -2.4, 3.15], [-8.2, 5.7, 3.4], [-14.8, 5.7, 3.4], [-13.2, -8.4, 2.9], [-5.3, -10.5, 5.6]]) k.pp('den', x, z, { y, c: (x * 10) & 1 ? '#ffb61e' : '#ff5a3a' })
  k.t(-17.1, -14.4, -3.9, -3.6, 0, 1.6, 'gach', '#bc6550', undefined, 0.42)
    .t(-5.6, -3.2, 4, 7.4, 0, 0.42, 'lat', '#cfb395', undefined, -0.1)
    .t(-14.4, -13.2, 11.6, 12.8, 0, 1.2, 'thung', '#c99058', undefined, -0.21)
    .t(-13.9, -12.7, 12, 13.2, 1.2, 2.4, 'thung', '#dfab62', undefined, 0.29)
    .t(-23.6, -18.6, -13.8, -13.3, 0, 4.5, 'vua', '#bf7345', '#e2c577', 0.78)
  k.i('med', -9.2, -11.4, 3.2).i('med', -15.8, 5.6).i('nade', -9.4, 11).i('nade', -2.2, -3.4, B)
  return { name: 'Phố Đèn Lồng', W, H, box: k.box, prop: k.prop, item: [...k.item, { k: 'coc', x: 0, y: B, z: 0 }], zone: [{ x: 0, y: 0.8, z: 0, r: 4 }, { x: -9.4, y: 0, z: -10.6, r: 3.4 }, { x: 9.4, y: 0, z: 10.6, r: 3.4 }], spawn: [[-21, -3], [-21, 0], [-21, 3], [-19, 1], [-21, 6.6], [-21, -6], [-21, 9], [-19.6, -5]], sites: sites(5.8, -10.8), look: 'pho', water: B + 0.3 }
}

function pottery(): GameMap {
  const k = new Make(), W = 28, H = 18.4
  edge(k, W, H, 5, 'vua', '#edbc77').b(-W, W, -H, H, -1, 0, 'lat', '#d4aa80')
  const house = (x: number, z: number, h: number, s: number, r: number, c: string) => {
    k.b(x - 4.15 * s, x + 4.15 * s, z - 3.3 * s, z + 3.3 * s, 0, h, 'vua', c, r)
      .p('mai', x, z, { y: h, s, r, c: h > 5 ? '#99442d' : '#426e71' })
    for (const d of [-1, 1]) {
      const u = 3.38 * s * d
      k.p('den', x + u * Math.sin(r), z + u * Math.cos(r), { y: 2.8, c: '#ef5534' })
    }
  }
  // Ngã ba từ lò nung, hai ngõ sau xưởng dẫn ra sân phơi và bến xe.
  house(-16, -1, 5.7, 1.16, 0.17, '#df8654')
  house(-9, -10, 4.6, 1, -0.32, '#67b6aa')
  house(-11, 10.2, 5.4, 1.18, 0.21, '#f5bf68')
  house(1.6, -5.6, 6, 0.94, -0.2, '#f3bb57')
  house(0.8, 6, 4.7, 1.06, 0.23, '#e89569')
  house(15.5, 0.7, 5.6, 0.96, -0.15, '#71b8ad')
  k.b(-7, -6.45, -4.8, 2.1, 0, 2.9, 'gach', '#ad6047', -0.45)
    .b(6.6, 7.15, -1.5, 5.4, 0, 3.3, 'vua', '#e5ab66', -0.56)
    .b(-2.5, -2, -18.6, -12.1, 0, 3.8, 'gach', '#c97751', 0.34)
    .b(-4.5, -4, 12.6, 18.8, 0, 3.8, 'vua', '#e6a960', -0.41)
    .b(4, 8.3, -11.9, -11.4, 0, 2, 'gach', '#be6648', -0.42)
    .b(5.2, 5.7, 9.2, 14.2, 0, 2.5, 'gach', '#ce7352', -0.5)
    .b(14.2, 14.7, -15, -9.4, 0, 2.2, 'vua', '#eaaf64', -0.47)
    .b(13.2, 17, 8.3, 8.8, 0, 2, 'gach', '#c06f4a', 0.45)
  // Gác phơi nhìn xuống A. Có thể leo từ hai thùng gỗ hoặc lên theo bậc sau.
  k.b(6, 12, -18.4, -15, 0, 2.7, 'be', '#d8c2a0').b(6, 8.8, -15.3, -15, 2.7, 3.65, 'gach', '#ab593e')
  for (let i = 0; i < 6; i++) k.b(15.6 - (i + 1) * 0.6, 15.6 - i * 0.6, -18.1, -16.1, 0, (i + 1) * 0.45, 'lat', '#cfa778')
  const crate = (x: number, z: number, r: number, y = 0) => k.b(x - 0.76, x + 0.76, z - 0.76, z + 0.76, y, y + 1.02, 'thung', '#dba260', r)
  crate(4, -14.3, 0.22); crate(5.4, -15.1, -0.13); crate(5.4, -15.1, 0.15, 1.02)
  crate(11.9, -9, 0.2); crate(7.9, 13.8, 0.2); crate(9.5, 14, 0.08); crate(9, 14, -0.21, 1.02)
  crate(-9, 2, -0.37); crate(3, 0.9, 0.24); crate(3, 0.9, -0.09, 1.02)
  k.p('lam', 15, 13, { r: 0.85, c: '#238684', hit: [1.7, 1.9, 3.1] })
    .p('xich', -17, -9, { r: -0.8, c: '#b14432', hit: [1.5, 1.3, 2.4] })
  for (const [x, z, r] of [[-20, 7, 0.6], [-4, -9, 1.4], [6.6, -5, 0.7], [11.7, 8, 0.35], [19.8, -4, 1.3], [-1, 12.4, 0.6]]) {
    k.p('lu', x, z, { r, hit: [1.8, 0.9, 0.9] }).p('chau', x, z + 1.5, { s: 1.2 })
  }
  for (const [x, z] of [[-22, -14], [-16, 14], [1, -15], [18, -12], [21, 12], [-3, 5]]) k.p('cay', x, z, { s: 1.25, hit: [0.7, 3, 0.7] })
  const sites: [Zone, Zone] = [{ x: 10, z: -11.8, y: 0, r: 2.35 }, { x: 9.8, z: 11, y: 0, r: 2.25 }]
  return { name: 'Xóm Lò Gốm', W, H, box: k.box, prop: k.prop, look: 'gom', sites,
    zone: [{ x: 0, z: 0, y: 0, r: 3 }, ...sites],
    item: [{ k: 'coc', x: 0, z: 0, y: 0 }, { k: 'med', x: -12, z: 5, y: 0 }, { k: 'med', x: 16, z: -6, y: 0 }, { k: 'nade', x: 10, z: -17, y: 2.7 }],
    spawn: [[-22, -5], [-19, -6], [-22, -2], [-23, 0], [-22, 2], [-22, 4], [-21, 5], [-18, 5]],
    spawn1: [[22, -3], [24, -3], [22, -1], [24, -1], [22, 1], [24, 1], [22, 3], [24, 3]] }
}
// Nới cả hai trục ngang (diện tích ×3,24). Giữ chiều cao bậc, chỗ núp và tầm nhảy.
const SCALE = 1.8
export const RIVER_HALF = 3 * SCALE
function expand(m: GameMap): GameMap {
  const at = <T extends { x: number; z: number }>(p: T) => ({ ...p, x: p.x * SCALE, z: p.z * SCALE })
  const spawn = ([x, z]: [number, number]): [number, number] => [x * SCALE, z * SCALE]
  const zone = (p: Zone) => ({ ...at(p), r: p.r * 1.3 })
  return { ...m, W: m.W * SCALE, H: m.H * SCALE,
    box: m.box.map(b => ({ ...b, x0: b.x0 * SCALE, x1: b.x1 * SCALE, z0: b.z0 * SCALE, z1: b.z1 * SCALE })),
    prop: m.prop.map(p => ({ ...at(p), width: p.k === 'den' ? p.s : p.s * SCALE })),
    item: m.item.map(at), spawn: m.spawn.map(spawn), spawn1: m.spawn1?.map(spawn),
    zone: m.zone.map(zone), sites: [zone(m.sites[0]), zone(m.sites[1])] }
}
/**
 * Nới sân xong thì đất trống nhiều, nên rải thêm chỗ nấp đúng cỡ người: tìm vòng tròn trống lớn nhất,
 * đặt một món vào giữa, lặp lại tới khi không còn khoảng nào quá rộng. Ba sân đầu đặt đối xứng cho công bằng.
 */
function shelter(m: GameMap): GameMap {
  const both = !m.spawn1, box = [...m.box], prop = [...m.prop], ROOM = m.look === 'gom' ? 4 : 3.6, r = rng(m.name.length * 97 + m.W), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
  const away = (b: Box, x: number, z: number) => {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, c = Math.cos(b.r ?? 0), s = Math.sin(b.r ?? 0), u = (x - cx) * c - (z - cz) * s, v = (x - cx) * s + (z - cz) * c
    return Math.hypot(Math.max(0, Math.abs(u) - (b.x1 - b.x0) / 2), Math.max(0, Math.abs(v) - (b.z1 - b.z0) / 2))
  }
  const ground = m.box.filter((b) => b.y1 === 0), keep: [number, number, number][] = [...starts(m, 0), ...starts(m, 1)].map(([x, z]) => [x, z, 1.2] as [number, number, number])
  for (const p of m.item) if (p.y < 0.5) keep.push([p.x, p.z, 0.2])
  for (const p of [...m.sites, ...m.zone]) if (p.y < 0.5) keep.push([p.x, p.z, 0.2])
  let spots: [number, number, number][] = []
  for (let x = both ? 0.6 : -m.W + 1; x < m.W - 1; x += 1.1) for (let z = -m.H + 1; z < m.H - 1; z += 1.1) if (ground.some((b) => away(b, x, z) === 0 && Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z) > 1.5)) spots.push([x, z, 0])
  const solid = (b: Box) => b.y1 > 0.05 && b.y0 < 2.6
  // Mỗi chỗ nhớ khoảng trống quanh nó, đặt thêm món nào thì chỉ xét món đó: bốn sân tính xong ngay khi nạp game
  for (const p of spots) { p[2] = both ? Math.hypot(p[0], p[1]) : 99; for (const [a, b, c] of keep) p[2] = Math.min(p[2], Math.hypot(p[0] - a, p[1] - b) - c) }
  let seen = 0
  const squeeze = () => {
    const fresh = box.slice(seen).filter(solid); seen = box.length
    spots = spots.filter((p) => { for (const b of fresh) { if (p[2] <= ROOM) return false; p[2] = Math.min(p[2], away(b, p[0], p[1])) } return p[2] > ROOM })
  }
  const wall: [Mat, string] = m.look === 'cang' ? ['be', '#c9c4b8'] : m.look === 'gom' ? ['gach', '#c46d4c'] : m.look === 'pho' ? ['gach', '#a85a48'] : ['vua', '#e6c48a']
  for (let n = 0; n < 60; n++) {
    squeeze()
    let best = ROOM, at: [number, number, number] | null = null
    for (const p of spots) if (p[2] > best) { best = p[2]; at = p }
    if (!at) break
    const [x, z] = at, turn = pick([0, Math.PI / 2, 0.35, -0.4, 1.1]), kind = n % 5
    for (const s of both ? [1, -1] : [1]) {
      const X = x * s, Z = z * s, c = Math.cos(turn), k = Math.sin(turn)
      const put = (u: number, v: number, w: number, h: number, d: number, y: number, mat: Mat, col: string, a = 0) => { const px = X + s * (u * c + v * k), pz = Z + s * (v * c - u * k); box.push({ x0: px - w / 2, x1: px + w / 2, z0: pz - d / 2, z1: pz + d / 2, y0: y, y1: y + h, m: mat, c: col, r: turn + a }) }
      if (kind === 0) { put(0, 0, 1.3, 1.3, 1.3, 0, 'thung', '#d8a05a', 0.06); put(1.25, 0.2, 0.95, 0.95, 0.95, 0, 'thung', '#c08a4c', -0.2); if (best > 5) put(0.1, 0, 0.95, 0.95, 0.95, 1.3, 'thung', '#e2b36c', 0.3) }
      else if (kind === 1) { put(0, 0, 3.2, 1.12, 0.42, 0, wall[0], wall[1]); put(1.5, 0.75, 0.42, 1.12, 1.2, 0, wall[0], wall[1]) }
      else if (kind === 2) { put(0, 0, 2.3, 2.3, 0.5, 0, wall[0], wall[1]); put(-1.5, 0.1, 0.8, 1.1, 0.8, 0, 'thung', '#cf9450', 0.15) }
      else if (kind === 3) { for (const u of [-0.85, 0, 0.85]) put(u, u ? 0.12 : 0, 0.82, 1.05, 0.82, 0, 'ton', pick(['#2f7fd8', '#e85a3a', '#e8a020']), u * 0.2) }
      else { put(0, 0, 2.6, 0.62, 0.9, 0, 'go', '#b8824c'); put(0, 0, 2.2, 0.55, 0.7, 0.62, 'go', '#cc985c', 0.05) }
    }
  }
  return { ...m, box, prop }
}
export const MAPS: GameMap[] = [market(), harbor(), town(), pottery()].map(expand).map(shelter)

const CELL = 4
interface Rotation { x: number; z: number; c: number; s: number }
type Collider = Box & { rot?: Rotation }
const localX = (r: Rotation, x: number, z: number) => r.x + (x - r.x) * r.c - (z - r.z) * r.s
const localZ = (r: Rotation, x: number, z: number) => r.z + (x - r.x) * r.s + (z - r.z) * r.c
function covers(b: Collider, x: number, z: number, radius: number) {
  const r = b.rot, u = r ? localX(r, x, z) : x, v = r ? localZ(r, x, z) : z
  return u + radius > b.x0 && u - radius < b.x1 && v + radius > b.z0 && v - radius < b.z1
}
// Cắt đoạn nối hai ô theo hai trục cục bộ của bậc thang.
function crosses(b: Collider, x: number, z: number, X: number, Z: number) {
  const r = b.rot, u = r ? localX(r, x, z) : x, v = r ? localZ(r, x, z) : z
  const du = (r ? localX(r, X, Z) : X) - u, dv = (r ? localZ(r, X, Z) : Z) - v
  const a = (b.x0 - 0.1 - u) / (du || 1e-9), c = (b.x1 + 0.1 - u) / (du || 1e-9)
  const d = (b.z0 - 0.1 - v) / (dv || 1e-9), e = (b.z1 + 0.1 - v) / (dv || 1e-9)
  return Math.max(0, Math.min(a, c), Math.min(d, e)) <= Math.min(1, Math.max(a, c), Math.max(d, e))
}
/** Nghiêng hết cỡ thì mắt lệch chừng này mét. */
export const LEAN = 0.46
export class World {
  private grid = new Map<number, Collider[]>()
  private straight: Box[] = []
  private angled: (Box & { rot: Rotation })[] = []
  box: Box[]
  constructor(public map: GameMap) {
    this.box = map.box
    for (const b of map.box) {
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, w = (b.x1 - b.x0) / 2, d = (b.z1 - b.z0) / 2
      let dx = w, dz = d, q: Collider = b
      if (b.r) {
        const c = Math.cos(b.r), s = Math.sin(b.r), a = { ...b, rot: { x, z, c, s } }
        dx = Math.abs(c) * w + Math.abs(s) * d; dz = Math.abs(s) * w + Math.abs(c) * d
        this.angled.push(a); q = a
      } else this.straight.push(b)
      for (let i = Math.floor((x - dx - 1) / CELL); i <= Math.floor((x + dx + 1) / CELL); i++)
        for (let j = Math.floor((z - dz - 1) / CELL); j <= Math.floor((z + dz + 1) / CELL); j++) {
          const k = i * 1000 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(q)
        }
    }
  }
  /** Nghiêng đầu: mắt lệch sang phải bao nhiêu (âm là trái), không chui vào tường. */
  lean(x: number, y: number, z: number, yaw: number, ln: number) {
    if (Math.abs(ln) < 0.02) return 0
    const s = Math.sign(ln); return s * Math.min(Math.abs(ln) * LEAN, Math.max(0, this.ray(x, y, z, -Math.cos(yaw) * s, 0, Math.sin(yaw) * s, LEAN + 0.2).t - 0.18))
  }
  near(x: number, z: number) { return this.grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? [] }
  /** Người đứng ở đây có chạm vật nào không; trả về vật chạm có đỉnh cao nhất. */
  hit(x: number, y: number, z: number, h: number, r = R): Collider | null { let o: Collider | null = null; for (const b of this.near(x, z)) if (covers(b, x, z, r) && y < b.y1 - 1e-4 && y + h > b.y0 + 1e-4 && (!o || b.y1 > o.y1)) o = b; return o }
  /** Mặt đứng được cao nhất không vượt quá y. */
  floor(x: number, y: number, z: number, r = R) { let o = -9; for (const b of this.near(x, z)) if (covers(b, x, z, r) && b.y1 <= y + 1e-3 && b.y1 > o) o = b.y1; return o }
  /** Tia chạm vật đầu tiên. n: mặt cục bộ ±x ±y ±z, nx/ny/nz là pháp tuyến ngoài trong sân. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) {
    let T = far, n = -1, rot: Rotation | undefined; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9)
    for (const b of this.straight) {
      const ax = (b.x0 - x) * ix, bx = (b.x1 - x) * ix, ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy, az = (b.z0 - z) * iz, bz = (b.z1 - z) * iz
      const nx = ax < bx ? ax : bx, ny = ay < by ? ay : by, nz = az < bz ? az : bz, a = nx > ny ? (nx > nz ? nx : nz) : ny > nz ? ny : nz, e = Math.min(ax > bx ? ax : bx, ay > by ? ay : by, az > bz ? az : bz)
      if (a > 0 && a < e && a < T) { T = a; n = a === nx ? (dx > 0 ? 1 : 0) : a === ny ? (dy > 0 ? 3 : 2) : dz > 0 ? 5 : 4 }
    }
    for (const b of this.angled) {
      const r = b.rot, u = localX(r, x, z), v = localZ(r, x, z)
      const du = dx * r.c - dz * r.s, dv = dx * r.s + dz * r.c
      const ax = (b.x0 - u) / (du || 1e-9), bx = (b.x1 - u) / (du || 1e-9)
      const ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy
      const az = (b.z0 - v) / (dv || 1e-9), bz = (b.z1 - v) / (dv || 1e-9)
      const a = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz))
      if (a > 0 && a < T && a < Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz))) {
        T = a; rot = r; n = a === ax ? 1 : a === bx ? 0 : a === ay ? 3 : a === by ? 2 : a === az ? 5 : 4
      }
    }
    const u = n === 0 ? 1 : n === 1 ? -1 : 0, v = n === 4 ? 1 : n === 5 ? -1 : 0
    return { t: T, n, nx: rot ? u * rot.c + v * rot.s : u, ny: n === 2 ? 1 : n === 3 ? -1 : 0, nz: rot ? v * rot.c - u * rot.s : v }
  }
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; return this.ray(ax, ay, az, dx / l, dy / l, dz / l, l).n < 0 }
}

export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; gr: boolean; h: number }
/** Một nhịp đi lại. Dùng chung cho luật chơi và cho điện thoại tự đoán trước vị trí của mình. */
export function walk(w: World, b: Body, mx: number, my: number, yaw: number, spd: number, jump: boolean, low: boolean, dt: number) {
  const l = Math.hypot(mx, my), k = l > 1 ? 1 / l : 1, s = Math.sin(yaw), c = Math.cos(yaw), tx = (s * -my - c * mx) * k * spd, tz = (c * -my + s * mx) * k * spd, a = 1 - Math.exp(-(b.gr ? 14 : 3.2) * dt)
  b.vx += (tx - b.vx) * a; b.vz += (tz - b.vz) * a
  if (low) b.h = LOW; else if (b.h < TALL && !w.hit(b.x, b.y + 0.02, b.z, TALL)) b.h = TALL
  if (jump && b.gr) { b.vy = JUMP; b.gr = false }
  // Bước ngắn để không xuyên vách mỏng. Khi chạm, bỏ thành phần vận tốc
  // hướng vào mặt chắn, rồi thử lại theo tiếp tuyến (kể cả ở góc hai vách).
  const count = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / R))
  for (let j = 0; j < count; j++) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const x = b.x + b.vx * dt / count, z = b.z + b.vz * dt / count
      const o = w.hit(x, b.y + 0.02, z, b.h - 0.02)
      if (!o) { b.x = x; b.z = z; break }
      if (o.y1 - b.y <= STEP && (b.gr || b.vy <= 1) && !w.hit(x, o.y1 + 0.02, z, b.h - 0.02)) {
        b.x = x; b.z = z; b.y = o.y1; b.gr = true; if (b.vy < 0) b.vy = 0; break
      }
      const r = o.rot, u = r ? localX(r, b.x, b.z) : b.x, v = r ? localZ(r, b.x, b.z) : b.z
      const alongX = Math.max(o.x0 - u, u - o.x1) > Math.max(o.z0 - v, v - o.z1)
      const nx = alongX ? r?.c ?? 1 : r?.s ?? 0, nz = alongX ? -(r?.s ?? 0) : r?.c ?? 1
      const dot = b.vx * nx + b.vz * nz
      b.vx -= dot * nx; b.vz -= dot * nz
    }
  }
  const f = w.floor(b.x, b.y + 0.03, b.z)
  if (b.gr && b.vy <= 0) { if (b.y - f <= STEP) { b.y = f; b.vy = 0; return } b.gr = false }
  b.vy -= G * dt; const ny = b.y + b.vy * dt
  if (b.vy <= 0) { if (ny <= f) { b.y = f; b.vy = 0; b.gr = true } else b.y = ny } else { const o = w.hit(b.x, ny, b.z, b.h); if (o) b.vy = 0; else b.y = ny }
}

/** Lưới đi lại nhiều tầng tự dựng từ các hộp. */
export class Nav {
  static S = 1.12
  x: number[] = []; y: number[] = []; z: number[] = []; to: number[][] = []; cost: number[][] = []; jump: Set<number> = new Set(); private at = new Map<number, number[]>(); private nx: number; main: number[] = []
  constructor(public w: World) {
    const S = Nav.S, m = w.map, nx = (this.nx = Math.ceil((m.W * 2) / S)), nz = Math.ceil((m.H * 2) / S)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -m.W + (i + 0.5) * S, z = -m.H + (j + 0.5) * S, l: number[] = [], tops = new Set<number>(); for (const b of w.near(x, z)) if (covers(b, x, z, 1e-7) && b.y1 < 4.6) tops.add(b.y1); for (const t of tops) if (![...tops].some((q) => q > t && q - t <= STEP) && !w.hit(x, t + STEP + 0.01, z, TALL - STEP + 0.05)) { l.push(this.x.length); this.x.push(x); this.y.push(t); this.z.push(z); this.to.push([]); this.cost.push([]) } this.at.set(i * 1000 + j, l) }
    const U = STEP + 0.01, T = TALL - STEP, ok = (a: number, b: number) => { const h = Math.max(this.y[a], this.y[b]) + U; return !w.hit((this.x[a] + this.x[b]) / 2, h, (this.z[a] + this.z[b]) / 2, T) && !w.hit(this.x[a], h, this.z[a], T) && !w.hit(this.x[b], h, this.z[b], T) }
    // Hai ô chênh nhau nhưng có bậc ở giữa thì cứ bước, khỏi nhảy
    const steps = (a: number, b: number) => { const lo = Math.min(this.y[a], this.y[b]), hi = Math.max(this.y[a], this.y[b]); return w.near(this.x[a], this.z[a]).some((q) => q.y1 > lo && q.y1 < hi && q.y1 - lo <= STEP && hi - q.y1 <= STEP && crosses(q, this.x[a], this.z[a], this.x[b], this.z[b])) }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const a of this.at.get(i * 1000 + j)!) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const b of this.at.get((i + di) * 1000 + j + dj) ?? []) {
      const dy = this.y[b] - this.y[a], diag = di && dj; if (dy > 1.22 || dy < -3.7 || !ok(a, b)) continue
      if (diag && (dy !== 0 || w.hit(this.x[a], this.y[a] + 0.02, this.z[b], TALL - 0.02) || w.hit(this.x[b], this.y[a] + 0.02, this.z[a], TALL - 0.02) || w.floor(this.x[a], this.y[a] + 0.1, this.z[b]) !== this.y[a] || w.floor(this.x[b], this.y[a] + 0.1, this.z[a]) !== this.y[a])) continue
      const hop = dy > STEP && !steps(a, b); this.to[a].push(b); this.cost[a].push((diag ? 1.414 : 1) * S + (hop ? 3 : dy < -STEP ? 0.6 : 0)); if (hop) this.jump.add(a * 100000 + b)
    }
    // Chỉ giữ những ô tới được từ chỗ xuất phát để chọn điểm đi dạo
    const seen = new Set<number>([this.near(...([m.spawn[0][0], 0, m.spawn[0][1]] as const))]); for (const a of seen) for (const b of this.to[a]) seen.add(b); this.main = [...seen]
  }
  near(x: number, y: number, z: number) { const S = Nav.S, m = this.w.map, i = Math.floor((x + m.W) / S), j = Math.floor((z + m.H) / S); let o = 0, bd = 1e9; for (let r = 0; r < 4 && bd > 1e8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const n of this.at.get((i + a) * 1000 + j + b) ?? []) { const d = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 3; if (d < bd) { bd = d; o = n } } return o }
  /** A*. avoid: phạt những ô gần chỗ nguy hiểm. */
  path(a: number, b: number, extra?: (n: number) => number): number[] {
    const g = new Map<number, number>([[a, 0]]), from = new Map<number, number>(), h = (n: number) => Math.hypot(this.x[n] - this.x[b], this.z[n] - this.z[b]) + Math.abs(this.y[n] - this.y[b]), Q: [number, number][] = [[h(a), a]], done = new Set<number>()
    const push = (f: number, n: number) => { let i = Q.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (Q[p][0] <= f) break; Q[i] = Q[p]; i = p } Q[i] = [f, n] }, pop = () => { const t = Q[0], e = Q.pop()!; if (Q.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[c][0] >= e[0]) break; Q[i] = Q[c]; i = c } Q[i] = e } return t }
    while (Q.length) { const [, n] = pop(); if (n === b) { const o = [b]; let c = b; while (c !== a) { c = from.get(c)!; o.push(c) } return o.reverse() } if (done.has(n)) continue; done.add(n); const G0 = g.get(n)!; for (let i = 0; i < this.to[n].length; i++) { const q = this.to[n][i], v = G0 + this.cost[n][i] + (extra ? extra(q) : 0); if (v < (g.get(q) ?? 1e9)) { g.set(q, v); from.set(q, n); push(v + h(q), q) } } }
    return []
  }
}
const worlds: (World | undefined)[] = [], navs: (Nav | undefined)[] = []
export const worldOf = (i: number) => (worlds[i] ??= new World(MAPS[i]))
export const navOf = (i: number) => (navs[i] ??= new Nav(worldOf(i)))
export const mapNo = (v: unknown) => clamp(Math.floor(Number(v)) || 0, 0, MAPS.length - 1)
