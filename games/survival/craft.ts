import * as T from 'three'
import { Builder, furOf, tint } from '@arcade/kit3d'
import { GUNS } from '../fps/kit'
import { gear, kit } from './models'
import { yacht } from './island'

/** Máy bay, khoang, du thuyền, dù và súng. */
const pi = Math.PI, ink = '#202941', white = '#fff7dd', red = '#ff5536', gold = '#ffc344'
export const material = () => new T.MeshLambertMaterial({ vertexColors: true })
const paint = material(), object = (b: Builder) => new T.Mesh(b.build(), paint)
export function planeModel() {
  const o = new T.Mesh(tint(kit.maybay), paint), g = tint(kit.quat)
  for (const side of [-1, 1]) for (const y of [6.2, 12.2]) { const p = new T.Mesh(g, paint); p.position.set(4.65, 1.75 + y * .05, side * y); p.onBeforeRender = () => { p.rotation.x = performance.now() * .021 * side + y }; o.add(p) }
  return o
}
export function cabinModel() {
  const b = new Builder()
  b.box(20,.25,7,'#3e485b',[0,-.12,0]).box(20,.2,7,ink,[0,4.4,0])
  for (const side of [-1,1]) {
    b.box(20,5,.2,'#273650',[0,2,side*3.42])
    b.box(20,.76,1,'#bf543d',[0,.42,side*2.7])
    b.box(20,.16,.2,gold,[0,.02,side*1.74])
    b.box(20,.13,.24,'#fff6ba',[0,4.25,side*1.6])
    for (let i=-9;i<10;i+=2) {
      b.box(.28,4.2,.28,'#536781',[i,2.15,side*3.22])
      b.box(.3,1.1,.28,red,[i,1.5,side*3.07])
      b.box(.3,.22,6.5,'#526076',[i,4.2,0])
      b.box(1.3,.07,.24,gold,[i,.04,side*.52],[0,side*.62,0])
    }
  }
  for (const side of [-1,1]) { b.box(1.5,1.2,1.2,'#927250',[8.4,.6,side*2.6]); for(const d of [-.4,.4]) b.box(.14,1.26,1.25,ink,[8.4+d,.6,side*2.6]) }
  b.box(.2,5,7,'#273650',[10,2,0]).box(.12,2.3,1.5,'#3b4a63',[9.86,1.2,0]).box(.1,.5,.9,'#8fd8ef',[9.8,1.75,0])
  return new T.Mesh(b.build(),material())
}
export function shipModel() {
  const b = new Builder()
  b.ball(1,ink,[0,.6,0],[16,6.4,59],24).box(25,4.2,84,white,[0,5,0])
  for (let i=0;i<4;i++){
    const w = 23-i*3, d=71-i*11
    b.box(w,3.9,d,'#163353',[0,8+4.1*i,-i*2]).box(w+2,1.5,d+4,white,[0,10+4.1*i,-i*2])
    for(let j=-d/2;j<d/2;j+=5) b.box(w+.2,2.5,.44,gold,[0,8+4.1*i,j-i*2])
  }
  b.cyl(1,1.6,13,ink,[0,29,-10]).ball(3,white,[0,36,-10]).box(9,4,6,red,[4,31,-10])
  for (const x of [-7,7]) for(const z of [-30,27]) b.cyl(2,3,9,'#546167',[x,15,z])
  const ship=object(b)
  ship.position.set(yacht.x,0,yacht.z);ship.rotation.y=-.43
  return ship
}
export function parachute() {
  const b=new Builder()
  for(let j=-3;j<=3;j++) {
    b.ball(1,j%2 ? '#ff7648' : '#fff0ab',[j*.94,5.7-.105*j*j,0],[.8,.53,1.75],8)
  }
  for(const i of [-1,1]) for(const j of [-1,1]) b.cyl(.026,.026,4.4,ink,[i*1.72,3,j*.54],[j*.27,0,-i*.62],5)
  return object(b)
}
const gunGeo = new Map<string, T.BufferGeometry>(), gunMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .1 })
export function gunShape(g: number, color = '#ff8a3a') { const k = g + color; let q = gunGeo.get(k); if (!q) gunGeo.set(k, (q = tint(gear[GUNS[g].geo], color))); return q }
export const gunMesh = (g: number, color?: string) => new T.Mesh(gunShape(g, color), gunMat)
/** Thùng tiếp tế, sơn cờ, có dây chằng. */
export function crateModel() {
  const m = new T.Mesh(tint(kit.thung), paint); m.castShadow = true; return m
}

/** Tay trái đỡ ở đâu, đầu nòng ở đâu trên từng khẩu (mét, dọc theo nòng). */
export const HOLD = [.24, .36, .36, .36, .3, .03, .18, .36, .2, .31, .03], TIP = [.42, .72, .65, 1, .76, .24, .42, .79, .45, .53, .36]
export function limb(b: Builder, p: number[], q: number[], r1: number, r2: number, c: T.ColorRepresentation) {
  const a = new T.Vector3(...p as [number, number, number]), e = new T.Vector3(...q as [number, number, number]), d = e.clone().sub(a), l = d.length(), u = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())), m = a.add(e).multiplyScalar(.5)
  b.cyl(r2, r1, l, c, [m.x, m.y, m.z], [u.x, u.y, u.z], 12)
}
const sleeve = new T.MeshLambertMaterial({ vertexColors: true })
/** Hai cẳng tay nhìn từ mắt mình: găng, tay áo, cầm đúng chỗ trên khẩu g. */
export function hands(g: number, color: string) {
  const { fur, cloth } = furOf(color), z = HOLD[g], short = g === 5 || g === 10, right = new Builder(), left = new Builder(), glove = '#2b2f3a'
  right.ball(.05, glove, [0, -.055, -.03], [.85, 1.15, 1]).ball(.022, fur, [.03, -.04, .03]); limb(right, [0, -.07, -.05], [-.1, -.2, -.28], .042, .055, fur); limb(right, [-.09, -.185, -.25], [-.22, -.36, -.62], .066, .09, cloth)
  if (short) { left.ball(.05, glove, [.03, -.08, -.01]); limb(left, [.04, -.09, -.03], [.15, -.22, -.26], .042, .055, fur); limb(left, [.14, -.2, -.23], [.29, -.37, -.56], .066, .09, cloth) }
  else { left.ball(.052, glove, [.012, -.012, z], [1, .8, 1.15]); for (const k of [-.03, 0, .03]) left.ball(.02, glove, [-.034, .02, z + k]); limb(left, [.03, -.03, z - .02], [.17, -.17, z - .28], .042, .055, fur); limb(left, [.155, -.155, z - .25], [.33, -.36, z - .6], .066, .09, cloth) }
  return [new T.Mesh(right.build(), sleeve), new T.Mesh(left.build(), sleeve)] as const
}
/** Người ở xa: vẫn ra dáng con thú đang cầm súng, một hình dùng cho cả trăm người. */
export function figure(armed: boolean) {
  const b = new Builder(), w = '#ffffff', d = '#5a5f6c', k = '#20242e'
  b.box(.2, .52, .24, d, [-.14, .26, armed ? .1 : 0]).box(.2, .52, .24, d, [.14, .26, armed ? -.12 : 0]).box(.56, .6, .38, w, [0, .78, 0]).ball(.38, w, [0, 1.38, 0], [1.05, .95, 1], 8).cone(.13, .3, w, [-.22, 1.75, 0], undefined, 5).cone(.13, .3, w, [.22, 1.75, 0], undefined, 5)
  if (armed) b.box(.42, .16, .16, w, [0, .98, .28]).box(.1, .15, .95, k, [-.1, 1.06, .56]).box(.09, .24, .12, k, [-.1, .92, .48]).box(.34, .4, .12, d, [0, .82, -.26])
  else b.box(.16, .5, .16, w, [-.42, .9, 0], [0, 0, -.7]).box(.16, .5, .16, w, [.42, .9, 0], [0, 0, .7])
  return b.build()
}
/** Áo giáp khoác ngoài, ai mặc giáp thì thấy. */
export const plate = (c: string) => new Builder().cyl(.225, .262, .3, '#39414f', [0, .17, 0], [0, 0, 0], 16).box(.26, .17, .06, '#4d586a', [0, .2, .235]).box(.1, .05, .03, c, [0, .23, .27]).box(.24, .24, .1, '#2b313c', [0, .18, -.26]).build()
/** Hòm đồ của người bị loại: thùng thép có nắp, đai màu người đó, đèn xanh. */
export function boxShape() {
  return tint(kit.hom)
}
/** Ba lô, nằm dưới đất hay đeo trên lưng. */
export const packShape = () => tint(kit.balo)
/** Hộp đạn, màu theo cỡ. */
export const ammoShape = (k: number) => tint(kit['dan' + k])
export const vestShape = () => tint(kit.giap)
/** Trạm hồi sinh. */
export const stationShape = () => tint(kit.tram)
/** Lon nước tăng lực. */
export const canShape = () => tint(kit.lon)
/** Bàn tay đưa lon nước hay túi thuốc lên trước mặt. */
export function offer(color: string) {
  const { fur, cloth } = furOf(color), b = new Builder().ball(.065, fur, [.05, -.07, -.05], [1.1, 1.15, .8])
  for (const k of [-.045, 0, .045]) b.ball(.022, fur, [-.055, k - .07, .0], [1.3, 1, 1])
  b.ball(.024, fur, [.055, -.03, .045], [.9, 1.5, .9])
  limb(b, [.07, -.12, -.04], [.17, -.34, .06], .045, .06, fur); limb(b, [.16, -.31, .05], [.3, -.64, .2], .07, .1, cloth)
  return new T.Mesh(b.build(), sleeve)
}
