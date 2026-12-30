import * as T from 'three'
import { Builder, tint, type Hero, type Pose } from '@arcade/kit3d'
import { stuff } from './models'

/** Xe trên đảo: Jeep mui trần và xe máy, có bánh lăn, tay lái xoay và chỗ ngồi đúng ghế. */
const pi = Math.PI, dark = '#20252f', metal = '#8d97a6'
const solid = new T.MeshLambertMaterial({ vertexColors: true }), glass = new T.MeshBasicMaterial({ color: '#bfe8f5', transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide })
/** Tách một mẫu thành nhiều phần theo vị trí từng tam giác. */
function split(src: T.BufferGeometry, n: number, which: (x: number, y: number, z: number) => number) {
  const g = src.index ? src.toNonIndexed() : src, names = ['position', 'normal', 'color'], out = Array.from({ length: n }, () => names.map(() => [] as number[])), p = g.getAttribute('position')
  for (let i = 0; i < p.count; i += 3) {
    const k = which((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)
    names.forEach((name, a) => { const q = g.getAttribute(name); for (let j = i; j < i + 3; j++) out[k][a].push(q.getX(j), q.getY(j), q.getZ(j)) })
  }
  return out.map((l) => { const q = new T.BufferGeometry(); names.forEach((name, a) => q.setAttribute(name, new T.Float32BufferAttribute(l[a], 3))); return q })
}
const wheelGeo = () => {
  const b = new Builder().cyl(.4, .4, .26, '#1d2028', [0, 0, 0], [0, 0, pi / 2], 18).cyl(.22, .22, .28, metal, [0, 0, 0], [0, 0, pi / 2], 12).cyl(.07, .07, .3, dark, [0, 0, 0], [0, 0, pi / 2], 8)
  for (let i = 0; i < 9; i++) { const a = i / 9 * pi * 2; b.box(.27, .07, .1, '#2c313c', [0, Math.cos(a) * .4, Math.sin(a) * .4], [a, 0, 0]) }
  for (let i = 0; i < 5; i++) { const a = i / 5 * pi * 2; b.box(.29, .1, .04, '#5d6675', [0, Math.cos(a) * .13, Math.sin(a) * .13], [a, 0, 0]) }
  return b.build()
}
function jeepGeo(c: string) {
  const d = '#' + new T.Color(c).multiplyScalar(.72).getHexString(), b = new Builder()
  b.box(1.3, .16, 3.3, dark, [0, .52, -.05]).bevel(1.62, .2, 1.95, .05, c, [0, .62, -.7])
  // Thành xe thấp, hở cửa hai bên ghế trước
  for (const s of [-1, 1]) b.bevel(.1, .42, .95, .04, c, [.78 * s, .9, -1.25]).bevel(.1, .2, .75, .04, c, [.78 * s, .78, -.42]).bevel(.36, .1, .95, .04, d, [.82 * s, .94, 1.12]).bevel(.36, .1, .95, .04, d, [.82 * s, .94, -1.2]).box(.1, .36, .12, d, [.92 * s, .78, 1.55])
  b.bevel(1.6, .44, .1, .04, c, [0, .9, -1.7]).bevel(1.24, .36, 1.2, .08, c, [0, .92, 1.0]).box(1.24, .5, .12, c, [0, .98, .42]).bevel(1.3, .46, .12, .04, d, [0, .88, 1.62])
  for (let i = -3; i <= 3; i++) b.box(.07, .32, .04, dark, [i * .12, .9, 1.69])
  for (const s of [-1, 1]) b.cyl(.12, .12, .06, '#fff3c0', [.5 * s, .93, 1.7], [pi / 2, 0, 0], 14).cyl(.145, .145, .04, metal, [.5 * s, .93, 1.68], [pi / 2, 0, 0], 14).box(.16, .1, .05, '#e0342a', [.62 * s, .86, -1.77])
  b.box(1.7, .14, .16, metal, [0, .55, 1.82]).box(1.6, .12, .14, metal, [0, .55, -1.86]).cyl(.36, .36, .22, '#1d2028', [0, 1.02, -1.88], [pi / 2, 0, 0], 16).cyl(.18, .18, .24, metal, [0, 1.02, -1.89], [pi / 2, 0, 0], 12)
  // Khung kính, khung chống lật
  for (const s of [-1, 1]) b.box(.07, .62, .07, dark, [.68 * s, 1.5, .4], [-.16, 0, 0]).cyl(.045, .045, 1.02, dark, [.7 * s, 1.42, -.92], undefined, 8)
  b.box(1.43, .07, .07, dark, [0, 1.8, .35]).box(1.43, .06, .07, dark, [0, 1.22, .45]).cyl(.045, .045, 1.44, dark, [0, 1.93, -.92], [0, 0, pi / 2], 8)
  for (const s of [-1, 1]) b.bevel(.56, .16, .56, .05, '#5a4636', [.38 * s, .8, -.28]).bevel(.56, .56, .13, .05, '#5a4636', [.38 * s, 1.08, -.62], [-.12, 0, 0])
  b.bevel(1.3, .14, .42, .05, '#5a4636', [0, .84, -1.38]).box(.05, .3, .05, dark, [0, .86, .12], [.3, 0, 0]).ball(.045, '#e8e4d8', [0, 1.02, .07])
  for (const x of [.28, .46]) b.box(.09, .1, .03, metal, [x, .72, .3], [-.5, 0, 0])
  return b.build()
}
export interface Rider { hero: Hero; group: T.Object3D }
export function garage(scene: T.Scene, count: number, shadow: boolean) {
  const wheel = wheelGeo(), helm = new Builder().torus(.18, .024, dark).box(.34, .03, .03, metal).box(.03, .17, .03, metal, [0, -.085, 0]).cyl(.05, .05, .05, dark, [0, 0, 0], [pi / 2, 0, 0], 10).build(), pane = new T.PlaneGeometry(1.3, .5)
  const paints = ['#4f7a5a', '#c9803a', '#3f7fae'], jeeps = paints.map(jeepGeo)
  // Xe máy: thân, cụm cổ lái, bánh trước, bánh sau
  const bikes = ['#d8342a', '#2f7fd0', '#f0b52e'].map((c) => split(tint(stuff.xemay, c), 4, (x, y, z) => Math.hypot(y - .25, z - .6) < .262 && Math.abs(x) < .052 ? 2 : Math.hypot(y - .25, z + .6) < .262 && Math.abs(x) < .052 ? 3 : z > .27 ? 1 : 0))
  for (const l of bikes) { l[2].translate(0, -.25, -.6); l[3].translate(0, -.25, .6); l[1].translate(0, -.25, -.6) }
  const mesh = (g: T.BufferGeometry, home: T.Object3D, m: T.Material = solid) => { const o = new T.Mesh(g, m); o.castShadow = shadow && m === solid; home.add(o); return o }
  const list = Array.from({ length: count }, (_, i) => {
    const bike = i % 2 === 1, root = new T.Group(), lean = new T.Group(), helmAt = new T.Group(), turn = new T.Group(), spin: T.Object3D[] = [], front: T.Object3D[] = []
    root.rotation.order = 'YXZ'; root.add(lean); scene.add(root); root.visible = false
    if (bike) {
      const [body, fork, w0, w1] = bikes[(i >> 1) % 3], K = 1.22, at = new T.Group(); at.scale.setScalar(K); lean.add(at); mesh(body, at)
      // Cổ lái nghiêng theo càng trước
      helmAt.position.set(0, .25, .6); helmAt.rotation.x = -.26; at.add(helmAt); helmAt.add(turn); const flat = new T.Group(); flat.rotation.x = .26; turn.add(flat); mesh(fork, flat); const f = mesh(w0, flat), r = mesh(w1, at); r.position.set(0, .25, -.6); spin.push(f, r)
    } else {
      mesh(jeeps[(i >> 1) % 3], lean); const p = mesh(pane, lean, glass); p.position.set(0, 1.5, .4); p.rotation.x = -.16
      helmAt.position.set(.38, 1.2, .14); helmAt.rotation.x = -.62; lean.add(helmAt); helmAt.add(turn); mesh(helm, turn)
      for (const [x, z] of [[-.78, 1.12], [.78, 1.12], [-.78, -1.2], [.78, -1.2]]) { const h = new T.Group(); h.position.set(x, .4, z); root.add(h); if (z > 0) front.push(h); spin.push(mesh(wheel, h)) }
    }
    return { bike, root, lean, turn, spin, front, roll: 0, w: 0, pitch: 0, x: 0, z: 0, tilt: 0 }
  })
  const grip = new T.Vector3()
  const soot = new T.MeshLambertMaterial({ color: '#2a2624' }), bare = new Set<number>()
  return {
    list,
    /** Cháy rụi: cả xe thành khung đen, xẹp bánh, nghiêng một bên. */
    char(i: number) {
      if (bare.has(i)) return
      bare.add(i); const o = list[i]; o.lean.traverse((m) => { if (m instanceof T.Mesh) { if (m.material === glass) m.visible = false; else m.material = soot } }); for (const q of o.spin) (q as T.Mesh).material = soot
      o.lean.rotation.z = o.bike ? 1.25 : .1; o.lean.position.y = o.bike ? .12 : -.14
    },
    /** Đặt xe lên mặt đường, nghiêng khi cua, chúi khi thắng, bánh lăn đúng quãng đường. */
    place(i: number, x: number, y: number, z: number, a: number, w: number, s: number, slope: number, bank: number, dt: number) {
      const o = list[i], e = Math.min(1, dt * 9), far = Math.hypot(x - o.x, z - o.z), go = far > 6 ? 0 : (x - o.x) * Math.sin(a) + (z - o.z) * Math.cos(a)
      o.x = x; o.z = z; o.w += (w - o.w) * e; o.tilt += (slope - o.tilt) * e; o.roll += go / (o.bike ? .305 : .4)
      o.root.position.set(x, y, z); o.root.rotation.set(o.tilt, a, bank * (o.bike ? 0 : 1))
      const fast = Math.min(1, Math.abs(s) / 12); o.lean.rotation.z = o.w * fast * (o.bike ? -.42 : .07); o.lean.position.y = o.bike ? 0 : Math.sin(o.roll * 2.3) * .012 * fast
      o.turn.rotation.set(0, 0, 0); if (o.bike) o.turn.rotation.y = o.w * .5 * (1 - fast * .55); else o.turn.rotation.z = -o.w * 1.7
      for (const q of o.spin) q.rotation.x = o.roll; for (const q of o.front) q.rotation.y = o.w * .5
    },
    /** Người lái: hông trên yên, mặt theo hướng xe, đầu ngoái theo hướng nhìn, hai tay bám tay lái. */
    drive(i: number, r: Rider, yaw: number, pitch: number, dt: number) {
      const o = list[i], fast = Math.min(1, Math.abs(o.w)), look = Math.max(-1.1, Math.min(1.1, yaw))
      r.group.position.copy(o.root.position); r.group.quaternion.copy(o.root.quaternion); r.hero.root.rotation.set(0, 0, o.lean.rotation.z)
      const pose: Pose = o.bike ? { b: [.3, 0, 0, 0], h: [-.24 - pitch * .5, look, 0], l: [-1.2, .2, -.5], r: [-1.2, .2, -.5], ll: [-1.02, .34, .92], rl: [-1.02, .34, .92] } : { b: [-.06, 0, -o.w * .05 * fast, 0], h: [.02 - pitch * .5, look, 0], l: [-1.2, .2, -.6], r: [-1.2, .2, -.6], ll: [-1.42, .1, 1.0], rl: [-1.36, .1, .85] }
      if (o.bike) r.hero.root.position.set(0, .56, -.22).applyAxisAngle(FORWARD, o.lean.rotation.z); else r.hero.root.position.set(.38, .46, -.26)
      r.hero.set(pose, dt, 14); o.root.updateMatrixWorld(true); r.group.updateMatrixWorld(true)
      for (const s of [0, 1] as const) {
        const q = s ? -1 : 1
        if (o.bike) grip.set(q * .27, .75, -.255); else grip.set(q * .165, .06, 0)
        r.hero.reach(s, o.bike ? o.turn.children[0].localToWorld(grip) : o.turn.localToWorld(grip), 1, .35)
      }
    },
  }
}
const FORWARD = new T.Vector3(0, 0, 1)
