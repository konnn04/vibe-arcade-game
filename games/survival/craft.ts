import * as T from 'three'
import { Builder, tint } from '@arcade/kit3d'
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
  for (const x of [-6,-3]) for(const side of [-1,1]) {
    b.box(1.9,1.4,1.8,'#927250',[x,.7,side*2.27])
    for(const d of [-.5,.5]) b.box(.14,1.46,1.85,ink,[x+d,.7,side*2.27])
  }
  return object(b)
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
