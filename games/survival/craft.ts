import * as T from 'three'
import { Builder, furOf, tint } from '@arcade/kit3d'
import { GUNS } from '../fps/kit'
import { gear } from './models'
import { yacht } from './island'

/** Máy bay, khoang, du thuyền, dù và súng. */
const pi = Math.PI, ink = '#202941', white = '#fff7dd', red = '#ff5536', gold = '#ffc344'
export const material = () => new T.MeshLambertMaterial({ vertexColors: true })
const paint = material(), object = (b: Builder) => new T.Mesh(b.build(), paint)
export function planeModel() {
  const b = new Builder()
  b.cyl(2.9,2.9,23,white,[0,0,0],[0,0,-pi/2],16)
  b.ball(2.88,white,[11.4,0,0],[1.55,1,1]).ball(2.54,ink,[12.3,.65,0],[1.42,.8,1.09])
  b.cyl(2.9,1.1,9,'#194c65',[-16,.7,0],[0,0,-pi/2+.13])
  b.box(3,6,.64,red,[-18,4,0],[0,0,.45]).box(3,.45,13,'#264565',[-18,4.5,0])
  for(const side of [-1,1]){
    b.box(5,.62,18,'#179a99',[0,.7,10*side],[0,-side*.21,0])
    b.box(5,.74,2,gold,[-1.7,.7,18*side],[0,-side*.21,0])
    for (const z of [6,12]) {
      b.cyl(1.2,1.2,5,ink,[1,-.42,z*side],[0,0,pi/2])
      b.cyl(1.24,1.24,.72,red,[3.1,-.42,z*side],[0,0,pi/2])
    }
    for(let i=-9;i<=9;i+=2) b.box(.82,.74,.14,ink,[i,.62,2.84*side])
  }
  return object(b)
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
  const b = new Builder().bevel(1.9, 1.5, 1.9, .12, '#d8342a', [0, .8, 0]).box(.3, 1.56, 1.98, gold, [0, .8, 0]).box(1.98, 1.56, .3, gold, [0, .8, 0]).box(2.02, .2, 2.02, '#5a3a26', [0, .1, 0]).cyl(.42, .42, .08, white, [0, 1.6, 0], undefined, 16)
  const m = object(b); m.castShadow = true; return m
}

/** Tay trái đỡ ở đâu, đầu nòng ở đâu trên từng khẩu (mét, dọc theo nòng). */
export const HOLD = [.24, .36, .36, .36, .3, .03, .18, .36, .2, .31, .03], TIP = [.42, .72, .65, 1, .76, .24, .42, .79, .45, .53, .36]
function limb(b: Builder, p: number[], q: number[], r1: number, r2: number, c: T.ColorRepresentation) {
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
  return new Builder().bevel(1.15, .5, .66, .06, '#8d95a3', [0, .27, 0]).box(1.2, .1, .72, '#c9ced8', [0, .55, 0]).box(.16, .56, .74, '#ffffff', [-.34, .3, 0]).box(.16, .56, .74, '#ffffff', [.34, .3, 0]).box(.24, .12, .05, '#2b313c', [0, .42, .35]).box(.1, .05, .06, '#9dffd0', [0, .42, .36]).cyl(.03, .03, .34, '#2b313c', [0, .64, 0], [0, 0, pi / 2], 6).build()
}
/** Ba lô, nằm dưới đất hay đeo trên lưng. */
export const packShape = (c = '#6d7f4a') => new Builder().bevel(.5, .62, .26, .08, c, [0, .33, 0]).bevel(.38, .26, .12, .05, '#8b9c62', [0, .2, .17]).box(.52, .07, .28, '#3a4230', [0, .5, 0]).box(.07, .5, .04, '#3a4230', [-.15, .34, -.15]).box(.07, .5, .04, '#3a4230', [.15, .34, -.15]).cyl(.08, .08, .5, '#c9b98a', [0, .68, 0], [0, 0, pi / 2], 10).build()
/** Hộp đạn, màu theo cỡ. */
export function ammoShape(k: number, c: string) {
  const b = new Builder().bevel(.56, .32, .32, .04, dimmed(c, .75), [0, .17, 0]).box(.6, .06, .36, c, [0, .35, 0]).box(.5, .12, .34, '#fff3d0', [0, .19, 0])
  for (let i = 0; i < 4; i++) { const x = -.18 + i * .12, r = k === 2 ? .045 : k === 3 ? .035 : .028, h = k === 3 ? .24 : .16; b.cyl(r, r, h, k === 2 ? '#d8402e' : '#d9a441', [x, .38 + h / 2, 0], undefined, 7).cone(r, .07, k === 2 ? '#d9a441' : '#b86a3a', [x, .41 + h, 0], undefined, 7) }
  return b.build()
}
const dimmed = (c: string, k: number) => '#' + new T.Color(c).multiplyScalar(k).getHexString()
/** Lon nước tăng lực. */
export const canShape = () => new Builder().cyl(.13, .13, .4, '#22c7d6', [0, .24, 0], undefined, 14).cyl(.1, .13, .05, '#dfe6ee', [0, .465, 0], undefined, 14).cyl(.13, .1, .04, '#dfe6ee', [0, .03, 0], undefined, 14).cyl(.133, .133, .12, '#ffd23e', [0, .24, 0], undefined, 14).box(.06, .2, .02, '#ff5536', [0, .25, .13], [0, 0, .5]).build()
/** Bàn tay đưa lon nước hay túi thuốc lên trước mặt. */
export function offer(color: string) {
  const { fur, cloth } = furOf(color), b = new Builder().ball(.065, fur, [.05, -.07, -.05], [1.1, 1.15, .8])
  for (const k of [-.045, 0, .045]) b.ball(.022, fur, [-.055, k - .07, .0], [1.3, 1, 1])
  b.ball(.024, fur, [.055, -.03, .045], [.9, 1.5, .9])
  limb(b, [.07, -.12, -.04], [.17, -.34, .06], .045, .06, fur); limb(b, [.16, -.31, .05], [.3, -.64, .2], .07, .1, cloth)
  return new T.Mesh(b.build(), sleeve)
}
