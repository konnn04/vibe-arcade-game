import { AMMO, AMMOS, ARMOR, DRINK, FOG, has, KIT, MOLO, PACK, PAN, PLATE, SIGHT } from './items'
import { lootShape } from './arms'
import type { Pile } from './sim'
import { GUNS } from './guns'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Builder, canvasTex, scatter, tint, swayGrass, waterLight } from '@arcade/kit3d'
import { getGfx, rng } from '@arcade/sdk'
import { boats, mapId, sandy, drops, STALLS, COVER, shelters, dropY, fences, gap, ground, houses, poles, roads, rocks, stations, trees, turn, yacht, CELLS, SPAN, LAKE, UNIT, type House, type Point } from './island'
import { BAMBOO, FL, MODELS, type Kind } from './plans'
import { gear, green, stuff } from './models'
import { paper } from './paper'
import { ammoShape, boxShape, canShape, gunMesh, gunShape, packShape, plateShape, shipModel, stationShape, vestShape } from './craft'

const pi = Math.PI, ink = '#202941', white = '#fff7dd', gold = '#ffc344', tileC = '#b9543c'
type V3 = [number, number, number]
const material = () => new T.MeshLambertMaterial({ vertexColors: true })
const solid = material()
const object = (b: Builder) => { const m = new T.Mesh(b.build(), solid); m.castShadow = m.receiveShadow = true; return m }

/** Khối chóp cụt bốn mặt, dùng cho mái. */
function frustum(w0: number, d0: number, w1: number, d1: number, h: number) {
  // Bốn góc bo tròn để mái nhìn mềm
  const N = 4, ring = (w: number, d: number, y: number) => { const r = Math.min(.55, w * .3, d * .3), o: number[][] = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k < N; k++) { const a = (a0 + k / (N - 1)) * pi / 2; o.push([sx * (w / 2 - r) + Math.cos(a) * r, y, sz * (d / 2 - r) + Math.sin(a) * r]) } return o }
  const a = ring(w0, d0, 0), b = ring(w1, d1, h), p: number[] = [], n = a.length
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; p.push(...a[j], ...a[i], ...b[i], ...a[j], ...b[i], ...b[j]); if (i > 1) p.push(...b[0], ...b[i], ...b[i - 1], ...a[0], ...a[i - 1], ...a[i]) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g
}
/** Hộp bo tròn mọi cạnh, cho tường, cột, mái hiên. */
class Soft extends Builder {
  override box(w: number, h: number, d: number, c: T.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) {
    const m = Math.min(w, h, d); if (m < .17 || w * h * d < .1) return super.box(w, h, d, c, at, rot)
    return this.add(new RoundedBoxGeometry(w, h, d, 1, m < .6 ? .045 : Math.min(.26, m * .42)), c, { at, rot })
  }
}
const dim = (c: string, k: number) => '#' + new T.Color(c).multiplyScalar(k).getHexString()
/** Mái ngói xếp lớp. curl > 0 thì đầu đao cong lên như đình chùa. */
function tiles(b: Builder, w: number, d: number, y: number, h: number, along: 'x' | 'z' | 'hip' = 'hip', c = tileC, curl = 0, x = 0, z = 0) {
  const n = Math.max(3, Math.round(h * 1.6)), W = (u: number) => (along === 'x' ? w : Math.max(w - (along === 'z' ? w : Math.min(w, d)) * u, .12)), D = (u: number) => (along === 'z' ? d : Math.max(d - (along === 'x' ? d : Math.min(w, d)) * u, .12))
  const bend = (u: number) => (curl ? u ** 1.45 : u)
  for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; b.add(frustum(W(u), D(u), W(v), D(v), h * (bend(v) - bend(u)) + .05), dim(c, i % 2 ? .92 : 1.06), { at: [x, y + h * bend(u) + (i ? .06 : 0), z] }) }
  const rw = along === 'x' ? w : along === 'z' ? .3 : Math.max(w - d, .3), rd = along === 'z' ? d : along === 'x' ? .3 : Math.max(d - w, .3)
  b.box(rw + .1, .22, rd + .1, dim(c, .72), [x, y + h + .1, z])
  if (curl) for (const s of [-1, 1]) for (const t of [-1, 1]) b.add(new T.ConeGeometry(.16, 1.3 * curl, 5), dim(c, .75), { at: [x + s * w / 2, y + .35 * curl, z + t * d / 2], rot: [t * .75, 0, -s * .75] })
}
const SHUT = ['#2f7d6a', '#3f8fb0', '#8a4a30', '#5a7f3a', '#c9563a', '#e9e2cf']
const seed = (h: House) => Math.abs(Math.round(h.x * 7 + h.z * 13)) % 3
function rail(b: Builder, w: number, x: number, y: number, z: number, c: string) { b.box(w, .07, .07, c, [x, y + .9, z]).box(w, .06, .06, c, [x, y + .1, z]); for (let i = 0; i <= w / .32; i++) b.box(.035, .85, .035, c, [x - w / 2 + i * .32, y + .48, z]) }
function plant(b: Builder, x: number, y: number, z: number, s = 1) { b.cyl(.2 * s, .14 * s, .3 * s, '#a8583a', [x, y + .15 * s, z], undefined, 6).ball(.3 * s, '#4f9a45', [x, y + .5 * s, z], [1, .8, 1], 5).ball(.2 * s, '#79bb52', [x + .16 * s, y + .62 * s, z], undefined, 5) }
/** Hoa văn, ban công, cửa chớp… vẽ thêm quanh khung nhà. Không chắn đường. */
const DECOR: Partial<Record<Kind, (b: Builder, h: House, v: number) => void>> = {
  ong(b, h, v) {
    const n = h.levels, sh = SHUT[(v + n + h.color.charCodeAt(2)) % 6], cream = '#fbf3dc'
    for (let l = 1; l < n; l++) {
      const y = .12 + l * FL
      rail(b, 5, 0, y, 7.16, v === 1 ? '#f2ead6' : '#33404a')
      for (const s of [-1, 1]) { b.box(.7, 2.4, .08, sh, [s * 1.72, y + 1.25, 6.06]); for (let k = 0; k < 6; k++) b.box(.6, .05, .1, dim(sh, .7), [s * 1.72, y + .35 + k * .36, 6.08]); b.box(.12, 2.7, .1, cream, [s * 1.32, y + 1.35, 6.04]); b.box(.07, .9, 1.2, '#33404a', [s * 2.42, y + .46, 6.6]) }
      b.box(5.3, .22, .34, cream, [0, y + FL - .3, 6.05]).box(2.9, .16, .16, cream, [0, y + 2.68, 6.08])
      if ((l + v) % 2) { b.box(.95, .62, .42, '#eceff0', [1.75, y + 2.98, 6.2]).cyl(.22, .22, .03, '#79828a', [1.65, y + 2.98, 6.42], [pi / 2, 0, 0], 10) } else plant(b, -1.9, y, 6.75), plant(b, 1.7, y, 6.8, .8)
      for (const s of [-1, 1]) b.box(.62, 1.5, .08, sh, [s * 1.18, y + 1.72, -6.05])
    }
    // Tầng trệt: cửa cuốn, mái hiên bạt
    b.box(4.4, .5, .34, '#a8b0b6', [0, 3.05, 6.05]); const a = ['#d94b3a', '#2f8f7a', '#e2a02c'][v]
    for (let i = 0; i < 8; i++) b.box(.6, .06, 1.7, i % 2 ? '#fbf3dc' : a, [-2.1 + i * .6, 2.72, 6.75], [.32, 0, 0]).box(.6, .24, .05, i % 2 ? '#fbf3dc' : a, [-2.1 + i * .6, 2.33, 7.55])
    b.box(1.1, .85, .6, '#9a6a42', [-1.7, .55, 3.6]).box(1.2, .08, .7, '#d9b27a', [-1.7, 1, 3.6]).box(.4, 2, 2.4, '#8a5f3e', [-2.25, 1.12, .6]); for (let i = 0; i < 3; i++) b.box(.36, .3, 2, ['#ffcf5a', '#6ec1d8', '#ef8a6a'][i], [-2.1, .75 + i * .6, .6])
    const top = .12 + n * FL
    b.box(2.6, .5, .3, cream, [0, top + .95, 5.86]).cyl(.75, .75, .28, cream, [0, top + 1.2, 5.86], [pi / 2, 0, 0], 14).cyl(.4, .4, .32, h.color, [0, top + 1.25, 5.88], [pi / 2, 0, 0], 12)
    for (const s of [-1, 1]) b.box(.4, 1.1, .4, cream, [s * 2.4, top + .55, 5.86]).ball(.24, cream, [s * 2.4, top + 1.25, 5.86], undefined, 7)
    b.cyl(.62, .62, 1.7, '#d6dde2', [-1.2, top + 3.05, -4.4], [0, 0, pi / 2], 12).box(1.5, .12, .9, '#5c6468', [-1.2, top + 2.36, -4.4]); if (v) plant(b, 1.9, top, 4.9, 1.3); if (v === 2) b.box(4.6, .08, 5, '#6f9aa8', [0, top + 2.5, 1.4], [.06, 0, 0]).box(.1, 2.5, .1, ink, [-2.1, top + 1.25, 3.7]).box(.1, 2.5, .1, ink, [2.1, top + 1.25, 3.7])
  },
  chungcu(b, h, v) {
    const cream = '#fbf3dc', cage = ['#5a7a8a', '#8a9a5a', '#a86a4a']
    for (let l = 0; l < h.levels; l++) for (const s of [-1, 1]) {
      const y = .15 + l * FL
      for (const x of [-4, 4]) { b.box(2.5, .12, .16, cream, [x, y + 2.56, s * 5.56]).box(2.5, .12, .2, cream, [x, y + .86, s * 5.58]).box(.08, 1.6, .08, cream, [x, y + 1.7, s * 5.4]) }
      if (l) { rail(b, 12.4, 0, y, s * 6.5, '#46545c'); const x = ((l + v + (s > 0 ? 0 : 1)) % 3 - 1) * 4; b.box(3.2, .08, 1.3, cage[(l + v) % 3], [x, y + 2.7, s * 6.15], [s * .2, 0, 0]); for (let i = 0; i < 4; i++) b.box(.5, .75, .04, ['#ef6a5a', '#fff', '#5ab0d8', '#ffd05a'][i], [x - 1 + i * .66, y + 1.9, s * 6.42]); b.box(2.6, .02, .02, ink, [x, y + 2.3, s * 6.42]); plant(b, -5.6, y, s * 6.2) }
      if ((l + v) % 2) b.box(.95, .62, .42, '#eceff0', [2, y + 2.95, s * 5.75])
    }
    const top = .15 + h.levels * FL; for (const x of [-3, -1.2]) b.cyl(.7, .7, 1.7, '#d6dde2', [x, top + .85, -3.2], undefined, 12); b.cyl(.04, .05, 4, ink, [4.4, top + 4, -2], undefined, 5).box(1.3, .05, .05, ink, [4.4, top + 5.4, -2]).box(1, .05, .05, ink, [4.4, top + 5, -2]); b.box(4.6, .3, 1.6, cream, [0, 3, 6.1])
  },
  ngoi(b, _h, v) { tiles(b, 12.2, 10.2, 3.25, 2.7, 'hip', v ? tileC : '#a85a40', 0, 0, .2); for (const x of [-3, 3]) for (const s of [-1, 1]) b.box(.7, 1.45, .08, SHUT[v], [x + s * 1.12, 1.7, 2.2]); for (const s of [-1, 1]) b.box(.95, 2.3, .08, '#8a5a36', [s * 1.4, 1.3, 2.35], [0, -s * .5, 0]); plant(b, -4, .15, 4.6, 1.5); plant(b, 4, .15, 4.6, 1.5); b.cyl(.6, .75, 1.3, '#8a5a40', [5.9, .5, 1.6], undefined, 10); b.box(2.2, .1, .5, '#a8764a', [-3, .55, 3.5]) },
  hoian(b, h, v) {
    const top = .12 + h.levels * 3.4, wood = '#6f4328'
    tiles(b, 8.4, 10.9, top + .02, 2.2, 'x', '#8f5a44')
    for (const [x, z] of [[0, 5.05]]) { for (let i = 0; i < 3; i++) b.add(frustum(8.1, 1.7 - i * .4, 8.1, 1.3 - i * .4, .24), dim('#8f5a44', i % 2 ? .9 : 1.08), { at: [x, 2.95 + i * .2, z + .55 - i * .2] }) }
    if (h.levels > 1) { rail(b, 7.4, 0, 3.52, 5.4, wood); b.box(7.8, .16, 1, wood, [0, 3.44, 5.1]); for (const x of [-2.2, 2.2]) for (const s of [-1, 1]) b.box(.62, 2, .07, '#2f7d6a', [x + s * .94, 5, 4.6]) }
    for (const x of [-3.6, -1.25, 1.25, 3.6]) b.box(.2, 2.9, .2, wood, [x, 1.5, 5.3]); for (const x of [-2.3, 2.3]) b.box(2, .12, .2, wood, [x, .9, 4.98]).box(2, .12, .2, wood, [x, 2.66, 4.98])
    const c = ['#ff4f3a', '#ffb52e', '#e94fa0', '#4fb8e0', '#7fce52']; for (let i = 0; i < 4; i++) { const x = -3 + i * 2; b.ball(.3, c[(i + v) % 5], [x, 2.35, 5.75], [1, .82, 1], 8).cyl(.05, .05, .25, gold, [x, 2.02, 5.75], undefined, 5).cyl(.012, .012, .5, ink, [x, 2.7, 5.75], undefined, 3) }
    plant(b, -3.5, .12, 5.8, 1.3); b.ball(.8, '#e24f9a', [3.1, top - .2, 5.2], [1.4, .7, .6], 7).ball(.6, '#f27ab8', [2.2, top - .5, 5.3], [1.2, .8, .6], 6)
  },
  sapa(b) { tiles(b, 11.6, 10, 4.62, 3.6, 'hip', '#8c6a48'); rail(b, 3.4, -3.1, 2.15, 4, '#6a4428'); rail(b, 3.4, 3.1, 2.15, 4, '#6a4428'); for (const [x, c] of [[-3, '#d9452e'], [-2.2, '#3a5fb0'], [-1.4, '#e8b03a']] as const) b.box(.6, 1.2, .05, c, [x, 3.3, 2.42]); for (let i = 0; i < 5; i++) b.cyl(.09, .06, .5, gold, [2 + i * .3, 4.1, 3.9], undefined, 5) },
  be(b, _h, v) { tiles(b, 7.6, 6.2, 2.86, 1.5, 'x', ['#3f8fb0', '#c8583c', '#7a9aa8'][v], 0, 0, -1.3); for (const x of [-5.4, 5.4]) b.cyl(.35, .35, .5, '#2f79c0', [x, .6, 4], [pi / 2, 0, 0], 8); b.box(2.6, .5, 2, '#3a7f8f', [3.6, .5, 3.6]).box(2.2, .08, 1.6, '#9ad8d0', [3.6, .75, 3.6]); b.cyl(.05, .05, 4, ink, [-5, 2.2, -4], undefined, 5).box(1.2, .75, .04, '#da251d', [-4.4, 3.7, -4]).cyl(.2, .2, .06, '#ffde00', [-4.4, 3.7, -4], [pi / 2, 0, 0], 5) },
  rua(b) { const g = '#8a857a'; tiles(b, 11.6, 9.8, 4.3, .35, 'hip', g, .7); tiles(b, 9.2, 7.6, 7.55, .35, 'hip', g, .6); tiles(b, 6, 5.2, 10.1, 2, 'hip', '#7c776c', 1.2); b.ball(.3, gold, [0, 12.6, 0], undefined, 7).box(1.4, .5, .14, '#5e594f', [0, 9.3, 1.85]) },
  ngocson(b) { tiles(b, 12.6, 10.6, 3.85, 3, 'hip', '#a8583c', 1.4); b.ball(.35, gold, [0, 7.3, 0], undefined, 8); for (const s of [-1, 1]) b.add(new T.TorusGeometry(.8, .14, 5, 10, 2.4), '#3f8a6a', { at: [s * 1.5, 6.95, 0], rot: [0, s < 0 ? pi : 0, .4] }); b.box(3, .7, .1, '#8a1f18', [0, 3.4, 2.02]).box(2.4, .4, .12, gold, [0, 3.4, 2.05]); plant(b, -4, .5, 4, 1.6); plant(b, 4, .5, 4, 1.6) },
  thehuc(b) { for (let i = 0; i <= 10; i++) { const z = -10 + i * 2, y = 1.7 * (1 - (z / 10) ** 2); for (const s of [-1, 1]) b.box(.18, 1.35, .18, '#d42c1a', [s * 1.42, y + .75, z]).ball(.13, gold, [s * 1.42, y + 1.5, z], undefined, 5).cyl(.13, .13, 3.4, '#a8241a', [s * 1.2, y - 1.8, z], undefined, 6); if (i < 10) { const y2 = 1.7 * (1 - ((z + 2) / 10) ** 2), a = Math.atan2(y - y2, 2); for (const s of [-1, 1]) for (const q of [.55, 1.15]) b.box(.09, .1, 2.05, '#e8402a', [s * 1.42, (y + y2) / 2 + q, z + 1], [a, 0, 0]) } } },
  cotco(b) {
    const y = 11.2; b.add(new T.CylinderGeometry(2.1, 3.1, 17, 8), '#b06a4c', { at: [0, y + 8.5, 0], rot: [0, pi / 8, 0] }); for (let i = 1; i < 6; i++) b.add(new T.CylinderGeometry(3.12 - i * .17, 3.16 - i * .17, .25, 8), '#d9b590', { at: [0, y + i * 2.9, 0], rot: [0, pi / 8, 0] })
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * pi / 2; b.cyl(.4, .4, .3, '#3c2620', [Math.sin(a) * (2.85 - j * .2), y + 2.6 + j * 3.6, Math.cos(a) * (2.85 - j * .2)], [pi / 2, 0, -a], 6) }
    tiles(b, 7.4, 7.4, y + 20.5, .9, 'hip', '#9a4a34'); b.cyl(.09, .13, 9, '#e9e4d8', [0, y + 25.5, 0], undefined, 7)
    for (const [w, h0, h1] of [[36, -.3, 2.8], [24, 2.8, 6.4], [13, 6.4, 11.2]]) { b.box(w + .5, .35, w + .5, '#d2a182', [0, h1 - .15, 0]); for (let i = 1; i < (h1 - h0) / .9; i++) b.box(w + .06, .06, w + .06, '#8a4a34', [0, h0 + i * .9, 0]) }
  },
  cham(b, h) {
    const l = h.levels, s = 3 + l * .55, H = 4.2 + l * 1.3, c = '#9c4f33', hi = '#cf8a62'
    // Trụ áp tường, cửa giả và chóp nhọn ở bốn góc mỗi tầng mái
    for (const a of [0, 1, 2, 3]) for (const q of [-1, 0, 1]) { if (!a && !q) continue; const [x, z] = turn(a, q * (s - .3), s + .5); b.box(a % 2 ? .22 : .7, H, a % 2 ? .7 : .22, q ? c : hi, [x, .5 + H / 2, z]) }
    let y = .5 + H, w = s * 2 + 1.5
    for (let i = 0; i < 2 + l; i++) { for (const q of [-1, 1]) for (const t of [-1, 1]) b.cone(.42, 1.7, hi, [q * w * .44, y + 1.3, t * w * .44], undefined, 5); for (const a of [0, 1, 2, 3]) { const [x, z] = turn(a, 0, w * .4 + .12); b.box(a % 2 ? .3 : w * .3, 1.1, a % 2 ? w * .3 : .3, hi, [x, y + 1.05, z]) } y += 1.8 + l * .16; w *= .8 }
    b.cone(w * .55, 2.4, c, [0, y + 1.1, 0], undefined, 8).ball(.3, hi, [0, y + 2.3, 0], undefined, 7)
    b.cone(1.5, 1.6, hi, [0, 5.3, s + .7], [0, pi / 4, 0], 4)
    for (let i = 0; i < 9; i++) b.ball(.35 + (i % 3) * .15, ['#5f9a48', '#78b255'][i % 2], [Math.sin(i * 2.4) * (s + 1), .55, Math.cos(i * 2.4 + 2) * (s + 1) * (Math.cos(i * 2.4 + 2) > 0 ? -1 : 1)], [1, .7, 1], 7)
  },
  rong(b) {
    tiles(b, 17.4, 10.4, 4.7, 11.2, 'x', '#b08a4c'); for (const s of [-1, 1]) { b.box(.3, 1.5, .3, '#7a4a2c', [s * 8.2, 16.4, 0], [0, 0, -s * .5]).box(.3, 1.5, .3, '#7a4a2c', [s * 7.4, 16.4, 0], [0, 0, s * .5]); for (let i = 0; i < 5; i++) b.box(.1, .5, 2.2 - i * .4, ['#c23a2c', '#f2e6c8'][i % 2], [s * 8.75, 6.5 + i * 1.9, 0]) }
    for (let i = 0; i < 9; i++) b.box(1, .5, .12, ['#c23a2c', '#2b2b33', '#f2e6c8'][i % 3], [-4 + i, 15.4, .25]); rail(b, 5.6, -4.9, 2.4, 4.2, '#6a4428'); rail(b, 5.6, 4.9, 2.4, 4.2, '#6a4428')
    // Cây nêu và cồng chiêng trước sân
    b.cyl(.1, .16, 9, '#8a5a34', [-7.4, 4.4, 5.6], undefined, 7); for (let i = 0; i < 4; i++) b.torus(.35 - i * .05, .07, ['#c23a2c', '#ffc344'][i % 2], [-7.4, 5 + i * 1.1, 5.6], [pi / 2, 0, 0]); for (let i = 0; i < 4; i++) b.cyl(.34 + i * .06, .34 + i * .06, .1, '#c99a3a', [2.4 + i * 1.1, 3.6, 3.62], [pi / 2, 0, 0], 12)
  },
  haidang(b) {
    for (let i = 0; i < 7; i++) b.cyl(2.5 - (i + 1) * .13, 2.5 - i * .13, 22 / 7, i % 2 ? '#d8402f' : '#f7f1e2', [0, .3 + (i + .5) * 22 / 7, -1.6], undefined, 18)
    b.cyl(3.9, 2, 1, '#e8dfca', [0, 21.8, -1.6], undefined, 18); for (const a of [0, 1, 2, 3]) { const [x, z] = turn(a, 0, 3.6); if (a % 2) for (let i = 0; i < 12; i++) b.box(.06, .9, .06, '#c23a2c', [x, 23.15, z - 1.6 - 3.5 + i * .64]); else rail(b, 7.2, x, 22.7, z - 1.6, '#c23a2c') }
    b.cyl(1.25, 1.25, 2.6, '#ffe48a', [0, 24, -1.6], undefined, 14).cyl(.12, .12, 2.6, '#33404a', [1.25, 24, -1.6]).cyl(.12, .12, 2.6, '#33404a', [-1.25, 24, -1.6]).ball(1.55, '#d8402f', [0, 25.3, -1.6], [1, .75, 1], 14).cone(.2, 1.1, '#33404a', [0, 26.9, -1.6], undefined, 6)
    b.box(14.8, .5, .3, '#d8402f', [0, 4, 5.3]).box(14.8, .5, .3, '#d8402f', [0, 4, -5.3]); plant(b, 5.6, .3, 6, 1.5); plant(b, -5.6, .3, 6, 1.5)
  },
  khue(b) { const c = '#a8452e'; tiles(b, 8.8, 8.8, 7.7, 1.3, 'hip', c, 1.3); b.box(4.6, .9, 4.6, '#b8402c', [0, 9.3, 0]); tiles(b, 6.2, 6.2, 9.7, 1.9, 'hip', c, 1.3); b.ball(.35, gold, [0, 11.9, 0], undefined, 8); for (const s of [-1, 1]) for (const t of [0, 1]) { const at = (r: number): V3 => (t ? [s * r, 6.4, 0] : [0, 6.4, s * r]), rot: V3 = t ? [0, pi / 2, 0] : [0, 0, 0]; b.torus(.95, .14, gold, at(2.78), rot); for (let k = 0; k < 8; k++) { const a = k * pi / 4, p = at(2.76); b.box(.09, .9, .05, '#e8a03a', t ? [p[0], p[1] + Math.cos(a) * .5, Math.sin(a) * .5] : [Math.sin(a) * .5, p[1] + Math.cos(a) * .5, p[2]], t ? [a, 0, 0] : [0, 0, -a]) } } for (const s of [-1, 1]) for (const t of [-1, 1]) { rail(b, 1.9, s * 2.1, 5.1, t * 3.5, '#8a2f20') } },
  vanmieu(b) { for (const z of [-9, 9]) for (const s of [-1, 1]) b.box(1.1, 3.4, 1.1, '#e3cfa2', [s * 3, 1.3, z]).ball(.5, '#b86a48', [s * 3, 3.3, z], [1, .8, 1], 7); for (const z of [-9, 9]) b.box(36, .2, .9, '#a8583c', [0, 2.25, z]); for (const x of [-18, 18]) b.box(.9, .2, 18, '#a8583c', [x, 2.25, 0]); for (const s of [-1, 1]) { b.box(3.4, .2, 16.4, '#8a4a34', [s * 11.5, 3.2, 0]); tiles(b, 4.4, 17.4, 3.3, 1.2, 'z', '#a8583c', 0, s * 11.5, 0); for (const z of [-7.8, 0, 7.8]) for (const q of [-1.5, 1.5]) b.box(.22, 3.6, .22, '#9a3a28', [s * 11.5 + q, 1.4, z]) } for (let i = 0; i < 9; i++) b.cyl(.55, .55, .05, '#5fae5a', [(i * 37 % 10) - 5, .6, (i * 23 % 7) - 3], undefined, 8); for (let i = 0; i < 4; i++) b.ball(.24, '#f59ac0', [(i * 29 % 9) - 4, .75, (i * 13 % 6) - 3], undefined, 6) },
  motcot(b) { b.cyl(.62, .75, 3.3, '#d6cfbf', [0, 2, 0], undefined, 12); for (let i = 0; i < 8; i++) { const a = i * pi / 4; b.box(.22, .26, 2.6, '#8a4a2c', [Math.sin(a) * 1.35, 3, Math.cos(a) * 1.35], [-.75, a, 0]) } tiles(b, 7.2, 7.2, 6, 2.2, 'hip', '#a8523a', 1.6); b.ball(.3, gold, [0, 8.6, 0], undefined, 8); for (const s of [-1, 1]) rail(b, 1.6, s * 1.9, 3.95, 2.7, '#8a2f20'); for (let i = 0; i < 12; i++) b.cyl(.5, .5, .05, '#5fae5a', [(i * 37 % 12) - 6, .6, (i * 53 % 12) - 6], undefined, 8) },
  benthanh(b) {
    const c = '#f3e6c6', z = 15.5; tiles(b, 47.6, 31.6, 5.3, 4.4, 'hip', '#b8503a'); tiles(b, 24, 10, 8.6, 2.6, 'hip', '#a8462f'); tiles(b, 10.6, 7.2, 16.3, 1.6, 'hip', '#b8503a')
    b.cyl(1.7, 1.7, .3, '#8a4a34', [0, 10.4, z + 2.75], [pi / 2, 0, 0], 28).box(9.2, .3, 3.8, '#fff7e4', [0, 8.2, z + 1.2]).box(9.2, .3, 3.8, '#fff7e4', [0, 5.2, z + 1.2])
    for (let x = -21; x <= 21; x += 4.5) if (Math.abs(x) > 5) { b.box(.5, 5, .5, '#fff7e4', [x + 2.2, 2.6, 15.1]); b.add(new T.TorusGeometry(1.3, .16, 5, 10, pi), '#fff7e4', { at: [x, 2.7, 15.2] }) }
    for (const s of [-1, 1]) { b.cyl(.05, .06, 5, white, [s * 4.2, 18, 13.4], undefined, 5).box(1.6, 1, .04, '#da251d', [s * 4.2 + .8, 20, 13.4]).cyl(.26, .26, .06, '#ffde00', [s * 4.2 + .8, 20, 13.4], [pi / 2, 0, 0], 5) }
    const f = ['#ff6a4a', '#ffc23a', '#7fce52', '#e94fa0', '#4fb8e0', '#ffe9a8']; for (const x of [-15, -7.5, 7.5, 15]) for (const q of [-8, 0, 8]) { for (let i = 0; i < 8; i++) b.ball(.34, f[(i + Math.abs(x | 0)) % 6], [x - 1.7 + (i % 4) * 1.1, 1.28, q + (i > 3 ? .4 : -.4)], [1.2, .7, 1], 6); b.box(4.8, .06, 2.4, f[(Math.abs(x | 0) + q + 8) % 6], [x, 3, q], [.12, 0, 0]); for (const s of [-1, 1]) b.box(.08, 2.9, .08, ink, [x + s * 2.2, 1.5, q]) }
    b.box(8, .1, .3, c, [0, 4.4, z + 2.9])
  },
  ducba(b, h) {
    const c = h.color, w = '#f1e2c4'; tiles(b, 17.8, 38.6, 9.4, 5.4, 'z', '#7a5a50', 0, 0, -1.5)
    b.add(frustum(8.4, .6, .2, .6, 4), c, { at: [0, 13.2, 18.4] }).torus(1.6, .22, w, [0, 9.6, 18.8]).cyl(1.5, 1.5, .1, '#5a86b0', [0, 9.6, 18.72], [pi / 2, 0, 0], 20); for (let i = 0; i < 6; i++) b.box(.09, 3, .14, w, [0, 9.6, 18.8], [0, 0, i * pi / 6]); b.box(8.6, .3, .5, w, [0, 6.6, 18.8]).box(8.6, .3, .5, w, [0, 12.9, 18.7])
    for (const s of [-1, 1]) { const x = s * 6.6; for (const y of [4.8, 10.5, 15, 19.6]) b.box(5.7, .32, 5.7, w, [x, y, 18.9]); for (const y of [7.6, 12.6]) for (const q of [-1, 1]) { b.box(.95, 3, .1, '#5e3024', [x + q * 1.1, y, 21.6]).add(new T.CylinderGeometry(.48, .48, .1, 10), '#5e3024', { at: [x + q * 1.1, y + 1.5, 21.6], rot: [pi / 2, 0, 0] }).box(.1, 3, .95, '#5e3024', [x + s * 2.68, y, 18.9 + q * 1.1]) } b.add(new T.ConeGeometry(3.3, 13, 8), '#e6e3dc', { at: [x, 31.6, 18.9], rot: [0, pi / 8, 0] }).box(.14, 1.8, .14, gold, [x, 38.9, 18.9]).box(.9, .14, .14, gold, [x, 39.2, 18.9]); for (const q of [-1, 1]) for (const r of [-1, 1]) b.cone(.42, 2.4, '#e6e3dc', [x + q * 2.3, 26, 18.9 + r * 2.3], undefined, 5); b.ball(.8, '#8a6a3a', [x, 22, 18.9], [1, 1.1, 1], 8) }
    for (const s of [-1, 1]) for (const z of [-15, -9, -3, 3, 9]) { b.add(new T.TorusGeometry(.9, .16, 5, 9, pi), w, { at: [s * 8.3, 6.5, z], rot: [0, pi / 2, 0] }).box(.1, 4.2, 1.4, '#6fa4cc', [s * 8, 4.4, z]).box(1, 7.4, .9, dim(c, .85), [s * 8.5, 3.9, z + 3]) }
    b.cyl(1.1, 1.5, 2.6, '#c9bfae', [0, 1.2, 27.5], undefined, 10).cyl(.4, .75, 2.6, '#f6f1e6', [0, 3.8, 27.5], undefined, 8).ball(.36, '#f6f1e6', [0, 5.4, 27.5], undefined, 8)
  },
  buudien(b, h) {
    const w = '#fff7e2', sh = '#3f7f72', z = 8.9; for (const x of [-21, -16.5, -12, -7.5, 7.5, 12, 16.5, 21]) for (const s of [-1, 1]) { b.add(new T.TorusGeometry(1.1, .2, 5, 10, pi), w, { at: [x, 4, s * z] }).add(new T.CircleGeometry(.95, 10, 0, pi), sh, { at: [x, 4, s * (z - .02)], rot: [0, s < 0 ? pi : 0, 0] }); for (const q of [-1, 1]) b.box(.62, 2.7, .1, sh, [x + q * 1.35, 2.6, s * z]); b.box(1.7, 2.3, .14, sh, [x, 7.6, s * (z - .1)]).box(2.1, .22, .4, w, [x, 8.9, s * z]).box(2.1, .18, .4, w, [x, 6.3, s * z]).box(.5, 9.8, .3, w, [x + 2.25, 5.2, s * z]) }
    b.box(51.6, .4, 1, w, [0, 5.5, 8.9]).box(51.8, .5, 1.1, w, [0, 10.4, 8.9]).box(51.8, .5, 1.1, w, [0, 10.4, -8.9]).add(new T.TorusGeometry(2.8, .4, 6, 16, pi), w, { at: [0, 5.2, 9.3] }).cyl(1.15, 1.15, .2, w, [0, 11.9, 9.2], [pi / 2, 0, 0], 22).box(13.6, .5, 4.2, w, [0, 13.9, 7.4]).box(5, 1.2, .5, h.color, [0, 14.6, 8.6]); b.cyl(.06, .08, 6, '#e9e4d8', [0, 17, 7.4], undefined, 6)
    for (let x = -20; x <= 20; x += 8) b.add(new T.TorusGeometry(7.6, .16, 5, 14, pi), '#4f8a72', { at: [x, 3.2, 0], rot: [0, pi / 2, 0], scale: [1, .88, 1] })
  },
  longbien(b) { const c = '#96523a', s4 = 4.8; for (const s of [-1, 1]) { const top = (z: number) => 5.2 + 3 * Math.max(0, Math.cos((((z + 30) % 20) - 10) / 10 * pi / 2)); for (let z = -30; z < 30; z += 5) { const y0 = top(z), y1 = top(z + 5 - .001); b.box(.34, .34, Math.hypot(5, y1 - y0) + .1, c, [s * s4, (y0 + y1) / 2, z + 2.5], [-Math.atan2(y1 - y0, 5), 0, 0]); const u = (z + 30) / 5 % 2 ? 1 : -1, H = u > 0 ? y0 : y1; b.box(.2, Math.hypot(5, H), .2, dim(c, .85), [s * s4, H / 2 + .15, z + 2.5], [-u * Math.atan2(5, H), 0, 0]) } for (let z = -30; z <= 30; z += 10) b.box(.4, top(z), .5, c, [s * s4, top(z) / 2, z]); b.box(.3, .3, 61, c, [s * s4, 1.05, 0]).box(.4, .7, 61, dim(c, .7), [s * s4, -.3, 0]) } for (let z = -30; z <= 30; z += 10) b.box(9.8, .3, .3, c, [0, 5.4, z]).box(9.8, .6, 2.8, '#c9b893', [0, -1, z]); for (const x of [-1.2, 1.2]) b.box(.12, .06, 61, '#5c5450', [x, .18, 0]); for (let z = -30; z < 30; z += 1.2) b.box(3.2, .03, .3, '#4f4038', [0, .16, z]) },
  bason(b) { const w = '#f4efe2'; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const u = i / 12, v = (i + 1) / 12, at = (t: number): V3 => [s * 5.1 * (1 - t * t), 36 * t, -21 + 17 * t * t], p = at(u), q = at(v), m = new T.Vector3(...q).sub(new T.Vector3(...p)), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), m.clone().normalize())); b.add(new T.CylinderGeometry(.75 - u * .4, .8 - u * .4, m.length() + .1, 7), w, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], rot: [e.x, e.y, e.z] }); if (i > 2) for (const r of [28 - (11 - i) * 5.2, -30 + (11 - i) * .8]) { const c = new T.Vector3(s * 5, .9, r).sub(new T.Vector3(...q)), f = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), c.clone().normalize())); b.add(new T.CylinderGeometry(.05, .05, c.length(), 4), '#fbf7ea', { at: [(q[0] + s * 5) / 2, (q[1] + .9) / 2, (q[2] + r) / 2], rot: [f.x, f.y, f.z] }) } } for (const s of [-1, 1]) { b.box(.16, .14, 61, w, [s * 5.35, 1, 0]).box(.12, .1, 61, w, [s * 5.35, .55, 0]); for (let z = -30; z <= 30; z += 2.5) b.box(.12, .95, .12, w, [s * 5.35, .5, z]) } for (let z = -28; z < 30; z += 6) b.box(.3, .03, 3, gold, [0, .17, z]) },
  go(b, h) { for (const s of [-1, 1]) { b.box(.14, .12, h.r % 2 ? h.w - 1 : h.d - 1, '#7a5232', [s * 2.55, 1.05, 0]); const L = (h.r % 2 ? h.w : h.d) - 1; for (let z = -L / 2; z <= L / 2; z += 2.2) b.box(.16, 1.05, .16, '#8a5f3a', [s * 2.55, .6, z]).cyl(.16, .16, 5, '#6a4830', [s * 2.2, -2.8, z], undefined, 6) } },
  chuacau(b) { tiles(b, 20.6, 7.6, 3.3, 2.1, 'x', '#7d5f58', 1.3); tiles(b, 7.4, 8.6, 4.4, 2.3, 'hip', '#8a6458', 1.6); b.ball(.4, gold, [0, 7, 0], undefined, 8); for (const s of [-1, 1]) { b.box(20, .14, .2, '#c8553c', [0, 3, s * 3]); for (let i = 0; i < 9; i++) b.ball(.27, ['#ff4f3a', '#ffb52e', '#e94fa0'][i % 3], [-8 + i * 2, 2.6, s * 3.2], [1, .85, 1], 7) } b.box(3, .6, .12, '#8a1f18', [0, 3.4, 3.7]) },
}

/** Mặt kính nhà cao tầng. */
const glass = () => canvasTex(128, 128, (g) => { g.fillStyle = '#2f5f7e'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = [['#7fc0dc', '#4f93b8'], ['#a5dcec', '#5fa8c8'], ['#68aed0', '#3f7fa4']][(i * 3 + j * 5) % 3], r = g.createLinearGradient(0, j * 32, 0, j * 32 + 28); r.addColorStop(0, v[0]); r.addColorStop(1, v[1]); g.fillStyle = r; g.fillRect(i * 32 + 2, j * 32 + 3, 28, 26) } }, true)
function tower(kind: Kind) {
  const g = new T.Group(), tex = glass(), m = new T.MeshPhongMaterial({ map: tex, shininess: 90, specular: '#8fb4c8', side: T.DoubleSide }), b = new Builder()
  if (kind === 'bitexco') {
    const seg = 36, rows = 26, P: number[] = [], U: number[] = [], I: number[] = []
    for (let j = 0; j <= rows; j++) { const t = j / rows, w = 10.2 + 1.4 * Math.sin(t * 2.2) - 4.6 * t ** 2.4, d = 8 + .8 * Math.sin(t * 2.2) - 3.4 * t ** 2.2; for (let i = 0; i <= seg; i++) { const a = i / seg * pi * 2, s = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .72, q = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .72; P.push(w * s, 5.2 + 71 * t + (j === rows ? 7 * (.5 + .5 * Math.cos(a)) : 0), d * q); U.push(i / seg * 5, t * 7) } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const k = j * (seg + 1) + i; I.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2) }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); g.add(new T.Mesh(q, m))
    b.add(new T.CylinderGeometry(7.6, 5.6, 1.1, 30), '#dfe6ea', { at: [0, 48.1, 13] }).add(new T.CylinderGeometry(6.6, 6.6, .06, 30), '#5f6a72', { at: [0, 48.69, 13] }).torus(5.2, .14, '#fff', [0, 48.7, 13], [pi / 2, 0, 0]).box(.7, .06, 4.4, '#fff', [-1.5, 48.74, 13]).box(.7, .06, 4.4, '#fff', [1.5, 48.74, 13]).box(2.6, .06, .7, '#fff', [0, 48.74, 13]).box(3, 1.2, 8, '#b8c4cc', [0, 47.3, 7]).box(20.6, .5, 16.6, '#dfe6ea', [0, 5.3, 0]).box(9, .3, 4, '#dfe6ea', [0, 4.2, 9.6]).cyl(.12, .2, 12, '#dfe6ea', [0, 82, 0], undefined, 6)
  } else {
    const list: T.BufferGeometry[] = []
    for (const [x, z, w, h] of BAMBOO) { const q = new T.BoxGeometry(w, h - 5.5, w), uv = q.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 7, uv.getY(i) * (h - 5.5) / 10); q.translate(x, (h + 5.5) / 2, z); list.push(q); b.box(w + .3, .5, w + .3, '#e8eef2', [x, h + .02 - .22, z]); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(.3, h - 5.5, .3, '#e8eef2', [x + s * w / 2, (h + 5.5) / 2, z + t * w / 2]) }
    for (const q of list) g.add(new T.Mesh(q, m))
    b.add(new T.CylinderGeometry(.6, 2.6, 12, 4), '#c8dce6', { at: [0, 110, 0], rot: [0, pi / 4, 0] }).cyl(.1, .4, 16, '#eef4f8', [0, 123, 0], undefined, 6).box(20, .5, 20, '#dfe6ea', [0, 5.5, 0]).box(9, .3, 4, '#dfe6ea', [0, 4.2, 11])
  }
  const [lw, ld] = kind === 'bitexco' ? [20, 16] : [18.4, 18.4]
  for (const s of [-1, 1]) { for (let x = -lw / 2; x <= lw / 2; x += lw / 8) if (Math.abs(x) > 2.6) b.box(.14, 4.9, .14, '#dfe8ee', [x, 2.6, s * (ld / 2 + .18)]); for (let z = -ld / 2; z <= ld / 2; z += ld / 8) if (Math.abs(z) > 1.6) b.box(.14, 4.9, .14, '#dfe8ee', [s * (lw / 2 + .18), 2.6, z]); b.box(lw + .4, .16, .2, '#dfe8ee', [0, 3.9, s * (ld / 2 + .18)]).box(.2, .16, ld + .4, '#dfe8ee', [s * (lw / 2 + .18), 3.9, 0]) }
  g.add(object(b)); g.traverse((o) => { o.castShadow = true }); return g
}
const SIGNS = ['PHỞ GIA TRUYỀN', 'BÚN CHẢ', 'CÀ PHÊ', 'BÁNH MÌ', 'CƠM TẤM', 'TẠP HÓA', 'SỬA XE MÁY', 'CẮT TÓC', 'BIA HƠI', 'THUỐC TÂY', 'TIỆM VÀNG', 'NHÀ SÁCH', 'MAY ĐO', 'GIÀY DÉP', 'HOA TƯƠI', 'PHOTOCOPY', 'ĐIỆN NƯỚC', 'TRÀ SỮA', 'HẢI SẢN', 'ỐC ĐÊM', 'CHÈ BA MÀU', 'BÚN BÒ HUẾ', 'TRÀ ĐÁ', 'XÔI CHÈ']
/** Biển hiệu cả phố nằm chung một ảnh, chung một lần vẽ. */
function signs() {
  const tex = canvasTex(1024, 1024, (g) => {
    const C = [['#c8281e', '#fff3c4'], ['#f7d23e', '#b3201a'], ['#1f5fa8', '#fff'], ['#1f7a4a', '#fff6d0'], ['#fdf6e4', '#c0281e'], ['#6a2a7a', '#ffe27a']]
    g.textAlign = 'center'; g.textBaseline = 'middle'
    SIGNS.forEach((s, i) => { const x = i % 4 * 256, y = (i >> 2) * 128, [a, b] = C[(i * 5) % 6]; g.fillStyle = a; g.fillRect(x, y, 256, 128); g.strokeStyle = b; g.lineWidth = 5; g.strokeRect(x + 7, y + 7, 242, 114); g.fillStyle = b; g.font = "800 60px 'Baloo 2', sans-serif"; g.fillText(s, x + 128, y + 62, 222); g.font = "700 17px 'Baloo 2', sans-serif"; g.fillText('SINCE 19' + (54 + i * 7 % 44) + '  ★  SỐ ' + (3 + i * 17 % 90), x + 128, y + 104, 220) })
    const big = (s: string, y: number, a: string, b: string) => { g.fillStyle = a; g.fillRect(0, y, 768, 80); g.fillStyle = b; g.font = "800 62px 'Baloo 2', sans-serif"; g.fillText(s, 384, y + 44, 740) }
    big('CHỢ BẾN THÀNH', 768, '#f3e6c6', '#7a3a24'); big('BƯU ĐIỆN SÀI GÒN', 850, '#eebf45', '#7a3a24'); big('CHÙA CẦU · HỘI AN', 932, '#8a1f18', '#ffd76a')
    g.save(); g.translate(896, 896); g.fillStyle = '#fffbe9'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#3a2c28'; g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * pi / 6); g.fillStyle = '#3a2c28'; g.fillRect(-4, -108, 8, 22); g.restore() } g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-44, -38); g.moveTo(0, 0); g.lineTo(26, -78); g.stroke(); g.restore()
  })
  const P: number[] = [], N: number[] = [], U: number[] = [], from = new Map<number, number>()
  const quad = (h: House, i: number, y: number, z: number, w: number, d: number, [u0, v0, u1, v1]: number[]) => {
    from.set(i, P.length / 3); const n = turn(h.r, 0, 1)
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [X, Z] = turn(h.r, (a - .5) * w, z); P.push(h.x + X, h.y + y + (b - .5) * d, h.z + Z); N.push(n[0], 0, n[1]); U.push((u0 + (u1 - u0) * a) / 1024, 1 - (v0 + (v1 - v0) * (1 - b)) / 1024) }
  }
  houses.forEach((h, i) => {
    if (h.kind === 'ong') { const k = (i * 7 + 3) % 24, x = k % 4 * 256, y = (k >> 2) * 128; quad(h, i, 3.42, 6.32, 4.6, .95, [x, y, x + 256, y + 128]) }
    if (h.kind === 'benthanh') { quad(h, i, 8.95, 18.95, 8, .85, [0, 768, 768, 848]); quad(h, i, 10.4, 18.42, 2.9, 2.9, [768, 768, 1024, 1024]) }
    if (h.kind === 'buudien') { quad(h, i, 9.2, 9.75, 9, .95, [0, 850, 768, 930]); quad(h, i, 11.9, 9.35, 2, 2, [768, 768, 1024, 1024]) }
    if (h.kind === 'chuacau') quad(h, i, 3.4, 3.78, 3, .6, [0, 932, 768, 1012])
  })
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2))
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: .22 })); m.frustumCulled = false
  return { m, drop(i: number) { const k = from.get(i); if (k === undefined) return; const p = g.getAttribute('position') as T.BufferAttribute; for (let j = 0; j < 6; j++) p.setY(k + j, -90); p.needsUpdate = true } }
}
/** Ảnh nhiễu dùng chung cho đất, nước, mây: tra ảnh rẻ hơn tính trong shader nhiều lần trên điện thoại. */
let grainTex: T.DataTexture | null = null
function grain() {
  if (grainTex) return grainTex
  const L = 64, n = 256, rand = rng(9), v = Array.from({ length: L * L }, rand), d = new Uint8Array(n * n * 4), at = (i: number, j: number) => v[(j % L) * L + (i % L)]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / 4, y = j / 4, a = x | 0, b = y | 0; let u = x - a, w = y - b; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); d.fill(255 * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - w) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * w), (j * n + i) * 4, (j * n + i) * 4 + 4) }
  grainTex = new T.DataTexture(d, n, n); grainTex.wrapS = grainTex.wrapT = T.RepeatWrapping; grainTex.magFilter = T.LinearFilter; grainTex.minFilter = T.LinearMipmapLinearFilter; grainTex.generateMipmaps = true; grainTex.needsUpdate = true
  return grainTex
}
const NOISE = 'uniform sampler2D nz; float n(vec2 p){return texture2D(nz,p/64.).r;}'
/** Mặt đất chia ô để máy yếu khỏi vẽ phần khuất. */
function hill() {
  const g = new T.Group(), tex = new T.CanvasTexture(paper()); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8
  const mat = new T.MeshLambertMaterial({ map: tex })
  mat.onBeforeCompile = (s) => {
    s.uniforms.nz = { value: grain() }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 q=vMapUv*900.; diffuseColor.rgb*=.8+.2*n(q*.35)+.14*n(q*2.3)+.1*n(q*9.); }`)
  }
  const n = 6, m = CELLS / n
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const P: number[] = [], U: number[] = [], N: number[] = [], I: number[] = [], v = new T.Vector3()
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = (a * m + i) * UNIT - SPAN / 2, z = (b * m + j) * UNIT - SPAN / 2; P.push(x, ground(Math.min(x, SPAN / 2 - .01), Math.min(z, SPAN / 2 - .01)), z); U.push(x / SPAN + .5, .5 - z / SPAN); v.set(ground(x - 2, z) - ground(x + 2, z), 4, ground(x, z - 2) - ground(x, z + 2)).normalize(); N.push(v.x, v.y, v.z); if (i < m && j < m) { const k = j * (m + 1) + i; I.push(k, k + m + 1, k + 1, k + m + 1, k + m + 2, k + 1) } }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I)
    const o = new T.Mesh(q, mat); o.receiveShadow = true; g.add(o)
  }
  return g
}
function ocean() {
  const n = 256, d = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = Math.max(0, Math.min(255, -ground((i + .5) / n * SPAN - SPAN / 2, (j + .5) / n * SPAN - SPAN / 2) * 51))
  const deep = new T.DataTexture(d, n, n, T.RedFormat); deep.magFilter = deep.minFilter = T.LinearFilter; deep.needsUpdate = true
  const m = new T.ShaderMaterial({ fog: true, transparent: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), t: { value: 0 }, deep: { value: deep }, nz: { value: grain() } },
    vertexShader: `varying vec3 w; varying float vFogDepth; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 mvPosition=viewMatrix*p; vFogDepth=-mvPosition.z; gl_Position=projectionMatrix*mvPosition; }`,
    fragmentShader: `uniform float t; uniform sampler2D deep; varying vec3 w; varying float vFogDepth; uniform vec3 fogColor; uniform float fogDensity;
    ${NOISE}
    void main(){
      vec2 u=w.xz/${SPAN.toFixed(1)}+.5; float d=max(abs(u.x-.5),abs(u.y-.5))<.5?texture2D(deep,u).r:1.;
      float far=clamp(vFogDepth/160.,0.,1.);
      float a=n(w.xz*.5+vec2(t*.5,t*.22)),b=n(w.xz*1.4-vec2(t*.4,-t*.6)),k=(a+b*.6)/1.6;
      vec3 V=normalize(cameraPosition-w); float fr=pow(1.-clamp(V.y,0.,1.),3.);
      vec3 c=mix(vec3(.24,.68,.64),vec3(.02,.24,.40),smoothstep(0.,.85,d));
      c=mix(c,vec3(.50,.76,.90),fr*.62); c+=(k-.5)*.16*(1.-far*.7);
      c+=vec3(1.,.93,.75)*smoothstep(.74,.9,k)*(1.-far)*.5;
      float edge=smoothstep(.16,.0,d+.05*sin(t*.9+a*6.)); c=mix(c,vec3(.95,.98,.94),edge*.55*smoothstep(.35,.6,b+.2));
      ${waterLight('w', 'vec3(-58.,62.,50.)', '1.-d', '1.-smoothstep(.01,.24,d+.04*sin(a*8.+t))')}
      gl_FragColor=vec4(c,mix(.62,.97,smoothstep(0.,.4,d)+fr*.4));
      float f=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,f); gl_FragColor.a=mix(min(gl_FragColor.a,1.),1.,f);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })
  const o = new T.Mesh(new T.PlaneGeometry(3400, 3400, 24, 24).rotateX(-pi / 2), m); o.renderOrder = -1
  return o
}
/** Núi đá vôi Hạ Long: vách xám, đầu phủ cây. */
function karst(k: number) {
  const g = new T.IcosahedronGeometry(1, 5), p = g.getAttribute('position'), n = (x: number, y: number, z: number) => Math.sin(x * 2.7 + k) * Math.cos(z * 3.1 + k * 2) * .5 + Math.sin(x * 6.3 + y * 1.7 + k) * Math.sin(z * 5.7 - k) * .3 + Math.sin(x * 13 + z * 11 + k) * .12
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = 1 + .3 * n(x, y, z), u = Math.max(0, y), r = (1 - u * u * .35) * s; p.setXYZ(i, x * r, (y > 0 ? 1 - (1 - y) ** 2.4 : y * .2) * (1 + .22 * n(x * .8, 0, z * .8)), z * r) }
  g.computeVertexNormals(); const N = g.getAttribute('normal'), c = new Float32Array(p.count * 3), a = new T.Color(), rand = rng(k + 5)
  for (let i = 0; i < p.count; i += 3) { const up = (N.getY(i) + N.getY(i + 1) + N.getY(i + 2)) / 3, y = p.getY(i); a.set(up > .5 || (up > .2 && y > .5) ? ['#3f7f45', '#57964a', '#2f6e40'][Math.floor(rand() * 3)] : ['#a7a899', '#8f9186', '#bdb9a6', '#7f8a72'][Math.floor(rand() * 4)]); if (y < .06) a.set('#5d5a4c'); for (let j = 0; j < 3; j++) a.toArray(c, (i + j) * 3) }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g
}

const WHITE = new T.Color('#fff')
export function scenery(scene: T.Scene, phone: boolean) {
  const rand = rng(620), dummy = new T.Object3D(), low = mapId() === 'dao' ? 'vec3(.80,.90,.93)' : 'vec3(1.,.85,.66)'
  const dome = new T.Mesh(new T.SphereGeometry(1300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { nz: { value: grain() } }, vertexShader: 'varying vec3 v; void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v; ${NOISE}
    void main(){ vec3 d=normalize(v); float y=max(d.y,0.); vec3 c=mix(${low},vec3(.36,.66,.92),smoothstep(0.,.32,y)); c=mix(c,vec3(.12,.36,.76),smoothstep(.25,.95,y));
      vec3 s=normalize(vec3(-.58,.62,.5)); float g=max(dot(d,s),0.); c+=vec3(1.,.82,.52)*(pow(g,9.)*.22+pow(g,420.)*3.);
      if(d.y>.03){ vec2 p=d.xz/(d.y+.16)*1.6; float f=n(p*1.5)*.5+n(p*3.3)*.28+n(p*7.)*.14+n(p*15.)*.08; float k=smoothstep(.5,.74,f)*smoothstep(.03,.2,d.y); c=mix(c,mix(vec3(.80,.86,.92),vec3(1.,.99,.95),smoothstep(.52,.72,f)),k*.88); }
      gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
    }`.replace('1.); #include', '1.);\n#include') }))
  dome.renderOrder = -10; dome.frustumCulled = false
  const sea = ocean(); scene.add(dome, hill(), sea, new T.HemisphereLight(0xdcefff, 0xb09a70, 1.75))
  const sun = new T.DirectionalLight(mapId() === 'dao' ? 0xffe9c4 : 0xffd9a0, 3), aim = new T.Object3D(), RAY = new T.Vector3(-58, 62, 50); sun.target = aim; sun.castShadow = true; const M = phone ? 1024 : 2048; sun.shadow.mapSize.set(M, M); Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 260 }); sun.shadow.normalBias = .08; sun.shadow.bias = -.0006; scene.add(sun, aim)

  // Nhà: mẫu chi tiết cho nhà gần, khối đơn giản cho nhà xa
  const templates = new Map<string, T.BufferGeometry>()
  const detail = houses.map((h) => {
    const v = seed(h), key = [h.kind, h.levels, h.color, v].join()
    let o: T.Object3D
    if (h.kind === 'bitexco' || h.kind === 'landmark') { const b = new Builder(); for (const q of MODELS[h.kind](1, h.color).boxes) if (!q.m) b.box(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0, q.c, [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2]); o = tower(h.kind); o.add(object(b)) } else {
      if (!templates.has(key)) { const b = new Soft(); for (const q of MODELS[h.kind](h.levels, h.color).boxes) if (!q.m) b.box(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0, q.c, [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2]); DECOR[h.kind]?.(b, h, v); templates.set(key, shade(b.build())) }
      o = new T.Mesh(templates.get(key)!, solid); o.castShadow = o.receiveShadow = true
    }
    o.position.set(h.x, h.y, h.z); o.rotation.y = h.r * pi / 2; scene.add(o); return o
  })
  const tall = (h: House) => (h.kind === 'ong' || h.kind === 'chungcu' ? h.levels * FL + .8 : h.kind === 'hoian' ? h.levels * 3.4 : h.kind === 'sapa' ? 4.7 : 3.3), roofed = (h: House) => ['ngoi', 'hoian', 'sapa', 'be'].includes(h.kind)
  const winTex = canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6d7f86'; for (const x of [9, 37]) for (const y of [8, 38]) g.fillRect(x, y, 18, 18) })
  const far = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.MeshLambertMaterial({ map: winTex }), houses.length), cap = new T.InstancedMesh(frustum(1, 1, .5, .1, 1), new T.MeshLambertMaterial(), houses.length)
  houses.forEach((h, i) => { far.setColorAt(i, new T.Color(h.color)); cap.setColorAt(i, new T.Color(roofed(h) ? tileC : '#a59c90')) }); far.frustumCulled = cap.frustumCulled = false; scene.add(far, cap)
  const board = signs(); scene.add(board.m)
  const flag = new T.Mesh(new T.PlaneGeometry(6, 4, 14, 4).translate(3, 0, 0), new T.MeshLambertMaterial({ side: T.DoubleSide, map: canvasTex(192, 128, (g) => { g.fillStyle = '#da251d'; g.fillRect(0, 0, 192, 128); g.fillStyle = '#ffde00'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * pi / 5 - pi / 2, r = i % 2 ? 15 : 38; g.lineTo(96 + Math.cos(a) * r, 64 + Math.sin(a) * r) } g.fill() }) })), pole = houses.find((h) => h.kind === 'cotco')!
  flag.position.set(pole.x, pole.y + 39, pole.z); scene.add(flag); const flagP = flag.geometry.getAttribute('position') as T.BufferAttribute

  // Cây cối, chỉ vẽ quanh người xem
  const pools: { list: { m: T.Matrix4; x: number; z: number; i?: number }[]; o: T.InstancedMesh; far: number; from: number }[] = []
  const pool = (g: T.BufferGeometry, list: { x: number; y: number; z: number; s?: number; r?: number; h?: number }[], far: number, mat: T.Material = solid, shadow = true, from = 0) => { if (!list.length) return; const o = scatter(g, mat, list, shadow); o.frustumCulled = false; scene.add(o); pools.push({ o, far, from, list: list.map((p) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.r ?? 0, 0); dummy.scale.setScalar(p.s ?? 1); dummy.scale.y *= p.h ?? 1; dummy.updateMatrix(); return { m: dummy.matrix.clone(), x: p.x, z: p.z } }) }) }
  // Gần thì tán lá đầy đủ, xa đổi sang bản nhẹ cùng dáng
  const KINDS: Record<string, number> = { dua: 3, bang: 3, phuong: 2, thong: 3, chuoi: 2, tre: 2, dao: 2 }, CLOSE = getGfx().detail ? (phone ? 52 : 82) : phone ? 34 : 60
  for (const k in KINDS) for (let v = 0; v < KINDS[k]; v++) {
    const list = trees.filter((t, i) => t.k === k && (i * 7 + Math.floor(i / 3)) % KINDS[k] === v).map((t, i) => ({ x: t.x, y: ground(t.x, t.z) - .06, z: t.z, s: t.s * 1.12, h: .88 + (i * 37 % 10) * .03, r: i * 1.7 }))
    pool(tint(green[k + v]), list, CLOSE); pool(tint(green[k + v + '_x']), list, 200, solid, true, CLOSE)
  }
  // Đồ đạc vỉa hè: bàn ghế nhựa, sạp, xích lô, chậu cây, đống rơm
  const spot: Record<string, { x: number; y: number; z: number; r: number; s?: number }[]> = {}
  const free = (x: number, z: number, m = .6) => !houses.some((h) => Math.abs(h.x - x) < h.w / 2 + m && Math.abs(h.z - z) < h.d / 2 + m) && !trees.some((t) => Math.hypot(t.x - x, t.z - z) < .9)
  const lay = (k: string, x: number, z: number, r: number, s = 1) => { if (ground(x, z) > .6) (spot[k] ??= []).push({ x, y: ground(x, z), z, r, s }) }
  for (const h of houses) if (h.kind === 'ong' || h.kind === 'hoian') { const n = h.kind === 'ong' ? 7.9 : 6.2; for (const s of [-1, 1]) { const [dx, dz] = turn(h.r, s * 1.5, n), x = h.x + dx, z = h.z + dz, k = rand(); if (roads.every((r) => gap(r, x, z) > .5)) lay(k < .3 ? 'ban' : k < .5 ? 'chau' : k < .6 ? 'ghe' : k < .72 ? 'den' : 'none', x, z, h.r * pi / 2) } }
  for (const [x, z, r] of STALLS) if (free(x, z)) lay('sap', x, z, r)
  if (mapId() === 'dao') for (let i = 0; i < 26; i++) { const x = -298 + rand() * 180, z = 96 + rand() * 146; if (free(x, z, 3) && ground(x, z) > 1.8 && roads.every((r) => gap(r, x, z) > 2)) lay('rom', x, z, rand() * 6, 2) }
  const table = new Builder().cyl(.42, .42, .05, '#2f7fd0', [0, .55, 0], undefined, 10).cyl(.05, .28, .54, '#2468b0', [0, .27, 0], undefined, 6); for (let i = 0; i < 4; i++) { const a = i * pi / 2 + .5, x = Math.sin(a) * .85, z = Math.cos(a) * .85; table.box(.34, .06, .34, '#e0342a', [x, .34, z]); for (const p of [-1, 1]) table.box(.05, .34, .3, '#c02a22', [x + p * .13, .17, z]) } table.cyl(.13, .1, .1, white, [.1, .63, .1], undefined, 8).cyl(.1, .08, .16, '#c98a3a', [-.15, .66, -.1], undefined, 7)
  pool(table.build(), spot.ban ?? [], 90); pool(tint(gear.chau), spot.chau ?? [], 90); pool(tint(gear.ghe), spot.ghe ?? [], 90); pool(tint(gear.sap, '#ff6a4a'), spot.sap ?? [], 170); pool(tint(stuff.rom), spot.rom ?? [], 150); pool(tint(stuff.denlong, '#ff5a3a'), (spot.den ?? []).map((p) => ({ ...p, y: p.y + .02, s: 1.4 })), 90)
  // Hàng rào: gỗ sơn trắng, tre đan, giậu cây có hoa; mỗi tấm là một món riêng để gãy được
  const pens = [0, 1, 2].map((k) => {
    const b = new Builder()
    if (k === 0) { for (let i = 0; i < 6; i++) { const z = -1 + i * .4; b.bevel(.07, .82, .2, .03, '#fbf4e4', [0, .5, z]).cone(.13, .16, '#fbf4e4', [0, .98, z], undefined, 4) } for (const y of [.32, .72]) b.bevel(.06, .1, 2.3, .02, '#e8dcc2', [-.06, y, 0]) }
    else if (k === 1) { for (let i = 0; i < 9; i++) { const z = -1.06 + i * .265; b.cyl(.055, .06, 1 + (i * 37 % 5) * .035, ['#d2b264', '#c2a052', '#dcc07a'][i % 3], [0, .5, z], undefined, 7).cyl(.066, .066, .05, '#9c7c3a', [0, .4 + (i % 3) * .16, z], undefined, 7) } for (const y of [.3, .78]) b.cyl(.045, .045, 2.3, '#b08c46', [.07, y, 0], [pi / 2, 0, 0], 6) }
    else { for (let i = 0; i < 7; i++) { const z = -1 + i * .335; b.ball(.36, ['#5fa24a', '#6fb254', '#558f42'][i % 3], [Math.sin(i * 4) * .05, .42, z], [.85, 1.15, .8], 8).ball(.26, ['#7cc05e', '#6aae50'][i % 2], [Math.cos(i * 3) * .06, .76, z + .1], [.9, 1, 1], 7) } for (let i = 0; i < 8; i++) b.ball(.06, ['#ff7fa0', '#ffd45a', '#fff4f0'][i % 3], [(i % 2 ? 1 : -1) * .3, .4 + (i * 29 % 7) * .08, -1 + i * .28], undefined, 5) }
    const list = fences.flatMap((f, i) => f.k === k ? [{ x: f.x, y: f.y + .1, z: f.z, r: f.r ? pi / 2 : 0, i }] : []); pool(b.build(), list, 130)
    const q = pools.at(-1)!; q.list.forEach((e, n) => (e.i = list[n].i)); return Object.assign(q, { all: q.list })
  })
  // Chỗ nấp: mỗi loại một mẫu, nằm dọc trục x
  COVER.forEach(([w, h, d], k) => {
    const b = new Builder(), H = h + .02
    if (k === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < (j % 2 ? 4 : 5); i++) b.ball(.36, ['#c2ad7c', '#b29c69', '#cdb98a'][(i * 2 + j) % 3], [-w / 2 + .3 + (i + (j % 2) * .5) * .55, .16 + j * .27, (i % 2 - .5) * .05], [.95, .46, 1], 9)
    else if (k === 1) { b.bevel(1.2, 1.32, 1.16, .05, '#c9924f', [-.52, .66, 0]).bevel(1, .95, 1, .05, '#b67d3f', [.62, .47, .04]); for (const [x, q, t] of [[-.52, 1.2, 1.32], [.62, 1, .95]]) for (const s of [-1, 1]) { b.box(q + .02, .12, .05, '#8a5a2c', [x, .1, s * (q / 2 - .01)]).box(q + .02, .12, .05, '#8a5a2c', [x, t - .1, s * (q / 2 - .01)]).box(.12, t, .05, '#9a6836', [x - q / 2 + .08, t / 2, s * (q / 2)]).box(.12, t, .05, '#9a6836', [x + q / 2 - .08, t / 2, s * (q / 2)]) } }
    else if (k === 2) { b.bevel(w, .4, d, .05, '#bdb8ab', [0, .2, 0]).bevel(w - .05, H - .3, d * .5, .06, '#d2cdc0', [0, .3 + (H - .3) / 2, 0]); for (let i = 0; i < 5; i++) b.box(.3, .16, .02, i % 2 ? '#e8e2d2' : '#d8452e', [-1.1 + i * .55, .85, d * .25 + .005]).box(.3, .16, .02, i % 2 ? '#e8e2d2' : '#d8452e', [-1.1 + i * .55, .85, -d * .25 - .005]) }
    else if (k === 3) b.ball(.98, '#8f9488', [-.2, .62, 0], [1.05, .98, .95], 7).ball(.72, '#a3a79a', [.55, .45, .2], [1, 1, 1], 6).ball(.5, '#7f8579', [-.75, .3, .45], [1, .9, .8], 6).ball(.55, '#6f8f52', [-.25, 1.28, 0], [1.1, .3, 1], 7)
    else if (k === 4) { b.cyl(.72, .72, w, '#dcb95c', [0, .7, 0], [0, 0, pi / 2], 18).torus(.5, .05, '#b8923e', [w / 2, .7, 0], [0, pi / 2, 0]).torus(.28, .05, '#b8923e', [w / 2, .7, 0], [0, pi / 2, 0]).torus(.5, .05, '#b8923e', [-w / 2, .7, 0], [0, pi / 2, 0]); for (const x of [-.45, .45]) b.cyl(.735, .735, .07, '#a8803a', [x, .7, 0], [0, 0, pi / 2], 18) }
    else { for (let i = 0; i < 6; i++) { const t = [2.15, 2.15, 1.95, 1.6, 1.75, 1.2][i]; b.box(w / 6 + .01, t, d - .08, i % 2 ? '#d9b08a' : '#e2bd97', [-w / 2 + (i + .5) * w / 6, t / 2, 0]).box(w / 6, .1, d - .02, '#a85f45', [-w / 2 + (i + .5) * w / 6, t - .05, 0]) } b.box(w, .3, d, '#a89c8a', [0, .15, 0]).box(.5, .22, .4, '#b5664a', [1.2, .11, .5], [0, .5, 0]) }
    pool(b.build(), shelters.filter((c) => c.k === k).map((c) => ({ x: c.x, y: c.y, z: c.z, r: c.r ? pi / 2 : 0 })), 150)
  })
  // Cột điện và mớ dây quen thuộc
  const post = new Builder().cyl(.13, .19, 7.4, '#a8a49a', [0, 3.7, 0], undefined, 7).box(1.7, .12, .12, '#7a6a58', [0, 6.7, 0]).box(1.3, .1, .1, '#7a6a58', [0, 6.1, 0]).box(.5, .7, .3, '#8d949a', [0, 4.6, .25]).box(.07, .07, 1.5, '#7f868c', [0, 7.1, .8]).box(.24, .12, .6, '#fff3c0', [0, 7.05, 1.6]), W: number[] = []
  pool(post.build(), poles.flatMap((l) => l.map((p, i) => { const q = l[i + 1] ?? l[i - 1] ?? p; return { ...p, r: Math.atan2(q.x - p.x, q.z - p.z) } })), 170)
  for (const l of poles) for (let i = 1; i < l.length; i++) { const a = l[i - 1], c = l[i], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz); for (let k = 0; k < 6; k++) { const o = ((k % 3) - 1) * .7, h0 = k < 3 ? 6.75 : 6.15, sag = .5 + (k * 7 % 5) * .16, at = (u: number) => [a.x + dx * u - dz / d * o, a.y + (c.y - a.y) * u + h0 - sag * 4 * u * (1 - u), a.z + dz * u + dx / d * o]; for (let s = 0; s < 7; s++) W.push(...at(s / 7), ...at((s + 1) / 7)) } }
  const wire = new T.BufferGeometry(); wire.setAttribute('position', new T.Float32BufferAttribute(W, 3)); scene.add(new T.LineSegments(wire, new T.LineBasicMaterial({ color: '#23262c' })))
  // Núi đá Hạ Long quanh bờ đông bắc, thuyền, du thuyền
  const home = mapId() === 'dao', isles = Array.from({ length: home ? 30 : 0 }, (_, i) => { const a = -1.5 + i / 30 * 1.75 + rand() * .06, d = 452 + (i * 37 % 5) * 42 + rand() * 20; return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 15 + rand() * 20, h: 34 + rand() * 60 } }).filter((p) => Math.hypot(p.x - yacht.x, p.z - yacht.z) > 90)
  for (let k = 0; k < 3; k++) { const l = [...isles, ...rocks].filter((_, i) => i % 3 === k), o = new T.InstancedMesh(karst(k * 3 + 1), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), l.length); l.forEach((p, i) => { dummy.position.set(p.x, Math.max(-1, ground(p.x, p.z) - .5), p.z); dummy.rotation.set(0, i * 2.1, 0); dummy.scale.set(p.r, p.h, p.r * .85); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix) }); o.frustumCulled = false; scene.add(o) }
  const sail = new Builder().ball(1, '#6a4028', [0, .3, 0], [1.6, 1, 6], 12).box(2.4, 1.1, 5, '#8a5a36', [0, 1.6, -.6]).box(2.8, .16, 5.6, '#a8462f', [0, 2.3, -.6]); for (const [z, h] of [[2.4, 6.4], [-1.4, 8], [-4, 5]]) { sail.cyl(.07, .1, h + 1.6, '#5a3a26', [0, h / 2 + 1.4, z], undefined, 5); for (let i = 0; i < 6; i++) { const u = i / 6; sail.box(.07, h / 6 - .05, 3 * Math.sin(.6 + u * 1.9) + .3, dim('#e07a30', .88 + (i % 2) * .16), [0, 2.4 + (i + .5) * h / 6, z - .5]) } }
  const junks: { x: number; y: number; z: number; r: number; s: number }[] = [[395, -200], [372, -262], [430, -150], [330, -330], [446, -40], [250, -420], [415, 40]].map(([x, z], i) => ({ x, y: 0, z, r: i * 1.3, s: 1.35 })); if (home) pool(sail.build(), junks, 700)
  pool(tint(stuff.xuong), boats.filter((b) => b.k === 0).map((b) => ({ ...b, y: .15, r: b.a, s: 1.6 })), 200); pool(tint(stuff.ghe_lon), boats.filter((b) => b.k === 1).map((b) => ({ ...b, y: .6, r: b.a, s: 1.2 })), 240); pool(tint(gear.thuyen), boats.filter((b) => b.k === 2).map((b) => ({ ...b, y: .05, r: b.a, s: 1.3 })), 200)
  pool(new Builder().add(new T.CylinderGeometry(1.1, 1.1, .06, 9), '#5fae5a').ball(.3, '#f59ac0', [.3, .2, 0], undefined, 6).build(), Array.from({ length: 34 }, () => { const a = rand() * 7, d = .62 + rand() * .22; return { x: LAKE.x + Math.sin(a) * LAKE.a * d, y: .03, z: LAKE.z + Math.cos(a) * LAKE.b * d, s: .6 + rand() * .6 } }).filter((p) => ground(p.x, p.z) < -.4), 150)
  const ship = shipModel(); scene.add(ship)

  const booth = stationShape(), signsUp = stations.map((p, i) => { const m = new T.Mesh(booth, solid); m.position.set(p.x, ground(p.x, p.z) - .12, p.z); m.rotation.y = i * 1.9; m.castShadow = !phone; scene.add(m); return m })
  // Đồ nhặt: súng thật nằm nghiêng, túi thuốc, áo giáp, có vòng sáng dưới chân
  const kinds = [...new Set([...drops.map((d) => d.type), PAN, PAN + 1, PAN + 2, SIGHT, SIGHT + 1, SIGHT + 2])], lootMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .08 }), loot = new Map(kinds.map((k) => { const g = k >= PAN ? lootShape(k) : k === ARMOR ? vestShape() : k === PLATE ? plateShape().scale(1.1, 1.1, 1.1).translate(0, .2, 0) : k === KIT ? tint(gear.med) : k === DRINK ? canShape() : k === PACK ? packShape() : k === MOLO ? tint(gear.molo, '#d8452e') : k === FOG ? tint(gear.fog, '#5a8f6a') : k >= AMMO ? ammoShape(k - AMMO) : gunShape(k), o = new T.InstancedMesh(g, lootMat, drops.filter((d) => d.type === k).length); o.frustumCulled = false; scene.add(o); return [k, o] as const }))
  // Hòm đồ người bị loại và súng vứt xuống đất
  const box = new T.InstancedMesh(boxShape(), lootMat, 60), lamp = new T.InstancedMesh(new T.CylinderGeometry(.05, .3, 2.6, 8, 1, true).translate(0, 1.9, 0), new T.MeshBasicMaterial({ color: '#7dffc8', transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide }), 60), cast = Array.from({ length: 22 }, () => { const o = gunMesh(0); o.visible = false; o.scale.setScalar(1.35); scene.add(o); return o })
  for (const o of [box, lamp]) { o.frustumCulled = false; o.count = 0; scene.add(o) }
  function boxes(list: Pile[], p: Point, wide: boolean, tone: (i: number) => string) {
    let n = 0, m = 0
    for (const q of list) {
      const far = q.who === -1 ? 45 : 130; if (wide || Math.abs(q.x - p.x) > far || Math.abs(q.z - p.z) > far) continue
      dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(0, q.x * 3 + q.z, 0); dummy.scale.setScalar(1)
      if (q.who !== -1) { dummy.updateMatrix(); box.setMatrixAt(n, dummy.matrix); lamp.setMatrixAt(n, dummy.matrix); box.setColorAt(n++, col.set(q.who < 0 ? '#ffc344' : tone(q.who)).lerp(WHITE, .35)) }
      else if (m < cast.length && q.g >= 0) { const o = cast[m++]; o.visible = true; const gun = q.g < ARMOR || q.g >= PAN; o.geometry = q.g < ARMOR ? gunShape(q.g) : loot.get(q.g)!.geometry; o.position.set(q.x, q.y + (gun ? .3 : .06), q.z); o.rotation.set(gun ? -.12 : 0, q.x, gun ? .5 : 0) }
    }
    for (; m < cast.length; m++) cast[m].visible = false
    box.count = lamp.count = n; box.instanceMatrix.needsUpdate = lamp.instanceMatrix.needsUpdate = true; if (box.instanceColor) box.instanceColor.needsUpdate = true
  }
  const halo = new T.InstancedMesh(new T.RingGeometry(.52, .74, 22).rotateX(-pi / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false }), drops.length); halo.frustumCulled = false; scene.add(halo)
  // Thảm cỏ quanh chân: cỏ dày theo mảng, xen hoa, bụi cây, đá và nấm
  const wind = { value: 0 }, rich = getGfx().detail
  const herb = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); herb.onBeforeCompile = (s) => { if (rich) swayGrass(s, wind); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
  const lush = new Map<number, number>()
  const layer = (names: string[], many: number, R: number, step: number, bare: number, size: number, shadow = false) => ({ R, step, bare, size, key: step * 1e7, list: names.map((n) => { const g = tint(green[n]); if (n.startsWith('co')) { const N = g.getAttribute('normal'); for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * .25, 1, N.getZ(i) * .25) } const o = new T.InstancedMesh(g, n.startsWith('co') ? herb : solid, Math.ceil(many * (phone ? 1 : 2.2))); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = shadow; o.count = 0; scene.add(o); return o }) })
  const layers = [layer(['co0', 'co1'], phone ? 700 : 1700, phone ? 22 : 36, phone ? 1.12 : 1.02, .16, 1.15), layer(['co2', 'co3'], phone ? 70 : 170, phone ? 26 : 42, 3.3, .45, 1.1), layer(['bui0', 'da0', 'bui1', 'nam0', 'bui2'], phone ? 26 : 60, phone ? 48 : 80, 7.2, .42, 1, !phone)]
  const rough = (x: number, z: number) => .5 + .25 * Math.sin(x * .11 + Math.sin(z * .07) * 2) + .25 * Math.sin(z * .13 + Math.cos(x * .05) * 2)
  function meadow(p: Point) {
    for (const l of layers) {
      const { step } = l, R = l.R * Math.max(.5, Math.min(phone ? 1 : 1.5, reach)), count = l.list.map(() => 0)
      for (let i = Math.floor((p.x - R) / step); i <= (p.x + R) / step; i++) for (let j = Math.floor((p.z - R) / step); j <= (p.z + R) / step; j++) {
        const q = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, x = (i + q) * step, z = (j + (q * 7) % 1) * step, d = Math.hypot(x - p.x, z - p.z)
        if (d > R) continue
        const k = l.key + (i + 1000) * 2100 + j + 1000; let y = lush.get(k)
        if (y === undefined) { const m = l.step > 5 ? 2.4 : .9; y = ground(x, z); if (y < 1.95 || sandy(x, z) && q < .985 || q < l.bare * (1.7 - rough(x, z) * 1.4) || roads.some((r) => gap(r, x, z) < (r.town ? 3.2 : .5) + (l.step > 5 ? 1 : 0)) || !free(x, z, m) || l.step > 5 && (Math.abs(ground(x + 1, z) - y) > .5 || fences.some((f) => Math.hypot(f.x - x, f.z - z) < 1.6) || drops.some((f) => Math.hypot(f.x - x, f.z - z) < 1.2))) y = -99; lush.set(k, y) }
        if (y < 0) continue
        const v = Math.floor(q * 997) % l.list.length, o = l.list[v]; if (count[v] >= o.instanceMatrix.count) continue
        dummy.position.set(x, y - .02, z); dummy.rotation.set(0, q * 40, 0); dummy.scale.setScalar(l.size * (.7 + (q * 13 % 1) * .55 + rough(x, z) * .25) * Math.min(1, (R - d) / 5 + .05)); dummy.updateMatrix(); o.setMatrixAt(count[v]++, dummy.matrix)
      }
      l.list.forEach((o, v) => { o.count = count[v]; o.instanceMatrix.needsUpdate = true })
    }
  }
  const zero = new T.Matrix4().makeScale(0, 0, 0), near = houses.map(() => 2), col = new T.Color(); let reach = 1, clock = -1, lastWide = false, fallen = 0, cracked = ''
  /** Chọn những gì cần vẽ quanh người xem; vài lần mỗi giây là đủ. */
  function refresh(p: Point & { y: number }, wide: boolean, taken: string, ruins: number[], time: number, broken: string) {
    if (wide === lastWide && Math.abs(time - clock) < .3 && ruins.length === fallen && broken === cracked) return
    if (broken !== cracked) { cracked = broken; for (const q of pens) q.list = q.all.filter((e) => !has(broken, e.i!)) }
    clock = time; lastWide = wide
    const down = new Set(ruins); reach = getGfx().far
    if (ruins.length !== fallen) { fallen = ruins.length; ruins.forEach((i) => board.drop(i)) }
    houses.forEach((h, i) => {
      const d = Math.hypot(h.x - p.x, h.z - p.z), show = down.has(i) ? 0 : h.solid || d < (wide ? 230 : (phone ? 118 : 160) * reach) ? 1 : 2; detail[i].visible = show === 1
      if (near[i] === show && clock > 1) return
      near[i] = show; if (show === 2) { const H = tall(h); dummy.rotation.set(0, 0, 0); dummy.position.set(h.x, h.y, h.z); dummy.scale.set(h.w - .4, H, h.d - 1.6); dummy.updateMatrix(); far.setMatrixAt(i, dummy.matrix); dummy.position.y += H; dummy.scale.set(h.w + .3, roofed(h) ? 2.5 : .3, h.d - .8); dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix) } else { far.setMatrixAt(i, zero); cap.setMatrixAt(i, zero) }
    })
    far.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true
    for (const q of pools) { let n = 0; const r = q.far === CLOSE ? wide ? 0 : CLOSE : wide ? 900 : q.far * (phone ? .75 : 1) * reach, least = wide ? 0 : q.from; for (const e of q.list) { const d = Math.max(Math.abs(e.x - p.x), Math.abs(e.z - p.z)); if (d < r && d >= least) q.o.setMatrixAt(n++, e.m) } q.o.count = n; q.o.instanceMatrix.needsUpdate = true }
    const count = new Map(kinds.map((k) => [k, 0])); let n = 0
    const R = phone ? 30 : 38
    if (!wide) drops.forEach((d, i) => {
      if (has(taken, i) || Math.abs(d.x - p.x) > 62 || Math.abs(d.z - p.z) > 62) return
      const y = dropY(d, ruins), gun = d.type < ARMOR || d.type >= PAN && d.type < SIGHT, far = Math.hypot(d.x - p.x, d.z - p.z) > R || Math.abs(y - p.y) > 9, o = loot.get(d.type)!, k = count.get(d.type)!
      dummy.position.set(d.x, y + (gun ? .3 : d.type >= MOLO ? .27 : .06), d.z); dummy.rotation.set(gun ? -.12 : 0, i * 1.3, gun ? .5 : 0); dummy.scale.setScalar(gun ? 1.35 : d.type >= MOLO ? 2.1 : 1.15); dummy.updateMatrix(); if (!far) { o.setMatrixAt(k, dummy.matrix); count.set(d.type, k + 1) }
      dummy.position.y = y + .07; dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); halo.setMatrixAt(n, dummy.matrix); halo.setColorAt(n++, col.set(d.type === ARMOR ? '#4fb4ff' : d.type === KIT ? '#5dff9a' : d.type === DRINK ? '#3fe6f5' : d.type === PACK ? '#b7d86a' : d.type === MOLO ? '#ff8a3c' : d.type === FOG ? '#cfd8df' : d.type >= SIGHT ? '#ff9ade' : d.type >= PAN ? '#e8a25c' : d.type >= AMMO ? AMMOS[d.type - AMMO].color : [3, 4, 7].includes(d.type) ? '#d98aff' : '#ffd23e'))
    })
    loot.forEach((o, k) => { o.count = count.get(k)!; o.instanceMatrix.needsUpdate = true }); halo.count = n; halo.instanceMatrix.needsUpdate = true; if (halo.instanceColor) halo.instanceColor.needsUpdate = true
    if (!wide) meadow(p); for (const l of layers) for (const o of l.list) o.visible = !wide
  }
  const gas = new T.Mesh(new T.CylinderGeometry(1, 1, 130, 112, 1, true), new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    // Khói tính theo mét ngoài đời nên bo to hay nhỏ đều cuộn như nhau, và chỉ cao hơn mái nhà
    fragmentShader: `varying vec3 w; uniform float t;
    float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float puff(vec3 q){ vec3 i=floor(q),a=fract(q); a=a*a*(3.-2.*a); vec2 e=vec2(0.,1.);
      return mix(mix(mix(hash(i),hash(i+e.yxx),a.x),mix(hash(i+e.xyx),hash(i+e.yyx),a.x),a.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),a.x),mix(hash(i+e.xyy),hash(i+1.),a.x),a.y),a.z); }
    void main(){ vec3 q=w*vec3(.075,.1,.075)+vec3(t*.05,-t*.16,0.); float f=puff(q)*.65+puff(q*2.7+t*.08)*.35;
      float a=1.-smoothstep(4.,40.,w.y+(f-.5)*44.); gl_FragColor=vec4(mix(vec3(.36,.55,.12),vec3(.84,.94,.34),f),a*(.34+.4*f)); }`,
  }))
  gas.renderOrder = 4; scene.add(gas)
  const fumes = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ color: '#b9d345', transparent: true, opacity: .3, depthWrite: false, map: canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#fff8'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) }) }), 36); fumes.frustumCulled = false; scene.add(fumes)
  function frame(p: Point & { y: number }, cam: T.Vector3, time: number, wide: boolean) {
    wind.value = time
    dome.position.copy(cam); sea.material.uniforms.t.value = time; aim.position.set(p.x, p.y, p.z); const g = 116 / M * 4; aim.position.x = Math.round(aim.position.x / g) * g; aim.position.z = Math.round(aim.position.z / g) * g; sun.position.copy(aim.position).addScaledVector(RAY, 1.2); sun.shadow.autoUpdate = !wide
    arrows.position.y = Math.sin(time * 3) * .09
    for (let i = 0; i < flagP.count; i++) { const x = flagP.getX(i); flagP.setZ(i, Math.sin(x * 1.3 - time * 5) * .09 * x) } flagP.needsUpdate = true
  }
  // Chỗ dùng thang ở nhà cao: vòng sáng dưới chân và mũi tên lên xuống lơ lửng, đứng xa vẫn thấy
  const lifts = houses.flatMap((h, i) => h.stops.length > 1 ? h.stops.map((q, k) => ({ ...q, i, up: k + 1 < h.stops.length })) : []), arrow = new Builder(), GOLD = '#ffd23f'
  for (const s of [-1, 1]) arrow.cone(.17, .24, GOLD, [0, s * .3, 0], s > 0 ? undefined : [pi, 0, 0], 4).box(.11, .16, .11, GOLD, [0, s * .13, 0])
  const pad = new Builder().add(new T.TorusGeometry(.72, .05, 6, 28).rotateX(pi / 2), GOLD, { at: [0, .05, 0] }), glow = new T.MeshBasicMaterial({ vertexColors: true, fog: false }), pads = new T.InstancedMesh(pad.build(), glow, Math.max(1, lifts.length)), arrows = new T.InstancedMesh(arrow.build(), glow, Math.max(1, lifts.length))
  const beam = new T.InstancedMesh(new T.CylinderGeometry(.7, .7, 1.5, 24, 1, true).translate(0, .8, 0), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false }), Math.max(1, lifts.length))
  lifts.forEach((q, k) => { dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); pads.setMatrixAt(k, dummy.matrix); beam.setMatrixAt(k, dummy.matrix); dummy.position.y += 2.05; dummy.updateMatrix(); arrows.setMatrixAt(k, dummy.matrix) })
  for (const o of [pads, arrows, beam]) { o.count = lifts.length; o.frustumCulled = false; scene.add(o) }
  return { gas, fumes, signs: signsUp, refresh, frame, boxes }
}
/** Tối dần xuống chân tường, màu dịu lại và ngả ấm cho đỡ chói. */
function shade(g: T.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color')
  for (let i = 0; i < p.count; i++) { const k = (.74 + .26 * Math.min(1, Math.max(0, (p.getY(i) + .3) / 2.6))) * (n.getY(i) < -.5 ? .72 : 1); const R = c.getX(i), G = c.getY(i), B = c.getZ(i), L = R * .3 + G * .59 + B * .11, mild = (v: number, warm: number) => (v + (L * warm - v) * .17) * k * 1.03; c.setXYZ(i, mild(R, 1.3), mild(G, 1.12), mild(B, .9)) }
  return g
}
