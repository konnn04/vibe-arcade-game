import { sfx } from '@arcade/sdk/audio'
import { mesh, paint, tint, type Particles, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import { parts } from './models'
import type { Item } from './sim'

/** Mọi toạ độ ở đây tính theo ghế: +z hướng vào giữa bàn, +x là phía tay trái người ngồi, y = 1 là mặt bàn. */
export const TOP = 1.0, RED = '#e8352a', BLUE = '#2f8cff'
export type V = THREE.Vector3
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const { min, max, sin, cos, PI } = Math
export const ease = (a: number, b: number, t: number) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
/** Nội suy qua các mốc [giây, x, y, z]. */
export function at(t: number, ...k: [number, number, number, number][]) {
  let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++
  const a = k[i], b = k[i + 1] ?? a, q = b === a ? 0 : ease(a[0], b[0], t); return v3(a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, a[3] + (b[3] - a[3]) * q)
}
const E = new THREE.Euler(), M = new THREE.Matrix4()
const turn = (o: THREE.Object3D, x: number, y: number, z: number) => o.quaternion.setFromEuler(E.set(x, y, z, 'YXZ'))
/** Đặt hướng: +z của vật theo fwd, +y gần up nhất. */
export const face = (o: THREE.Object3D, fwd: V, up = v3(0, 1, 0)) => { const z = fwd.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); o.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)) }

const steel = paint({ roughness: 0.3, metalness: 0.75 }), plain = paint({ roughness: 0.5, metalness: 0.08 }), pane = new THREE.MeshPhysicalMaterial({ color: '#cfeeff', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false })
const col = new Map<string, THREE.BufferGeometry>()
const g = (n: string, c = '#ffffff') => { const k = n + c; let o = col.get(k); if (!o) col.set(k, (o = tint(parts[n], c))); return o }
const part = (n: string, c?: string, m: THREE.Material = plain) => mesh(g(n, c), m)
export const shell = (live: boolean) => part('shell', live ? RED : BLUE)

/** Súng: thân, ốp lùa, khúc nòng. Gốc ở tay nắm, nòng theo +z. */
export class Gun {
  root = new THREE.Group(); pump = part('pump'); tip = part('tip', undefined, steel); cut = part('cut', undefined, steel); private k = 9
  constructor() { this.root.add(part('body', undefined, gunM), this.pump, this.tip, this.cut); this.tip.position.set(0, 0.076, 0.64); this.cut.position.set(0, 0.076, 0.64); this.cut.visible = false }
  get muzzle() { return this.tip.visible ? 0.94 : 0.65 }
  /** Kéo ốp ra sau rồi đẩy lên. */
  rack(loud = 1) { this.k = 0; sfx('rack', loud) }
  update(dt: number, hold = 0) { this.k += dt; this.pump.position.set(0, 0.034, 0.36 - 0.12 * max(hold, this.k < 0.42 ? sin(min(1, this.k / 0.42) * PI) : 0)) }
  /** Điểm trên súng, tính ra toạ độ của cha. */
  on(x: number, y: number, z: number) { return v3(x, y, z).applyQuaternion(this.root.quaternion).add(this.root.position) }
  get fore() { return this.on(0, 0.01, this.pump.position.z) }
}
const gunM = paint({ roughness: 0.38, metalness: 0.45 })

/** Còng trên hai cổ tay cùng dây xích chùng ở giữa. */
export class Cuffs {
  rings = [part('ring', undefined, steel), part('ring', undefined, steel)]; links = Array.from({ length: 7 }, () => part('link', undefined, steel)); root = new THREE.Group()
  constructor() { this.root.add(...this.rings, ...this.links) }
  /** Mắt xích treo giữa hai điểm, càng gần nhau càng võng. */
  chain(a: V, b: V, scale = 1) {
    const n = this.links.length, d = a.distanceTo(b), sag = Math.sqrt(max(0.0004, (0.036 * scale * (n + 1)) ** 2 - d * d)) * 0.42, p = (k: number) => a.clone().lerp(b, k).setY(a.y + (b.y - a.y) * k - sag * 4 * k * (1 - k))
    this.links.forEach((l, i) => { const k = (i + 1) / (n + 1); l.position.copy(p(k)); l.scale.setScalar(scale); face(l, p(k + 0.02).sub(p(k - 0.02)), i % 2 ? v3(0, 1, 0) : v3(1, 0.01, 0)) })
  }
}

/** Đồ nghề nằm trên bàn. Cùng mẫu với món cầm trên tay. */
export function itemMesh(k: Item) {
  const o = new THREE.Group(), add = (n: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, m?: THREE.Material) => { const q = part(n, undefined, m); q.position.set(x, y, z); turn(q, rx, ry, rz); o.add(q); return q }
  switch (k) {
    case 'glass': { add('glass', 0, 0.02, 0.05, 0, PI, 0, steel); const p = new THREE.Mesh(new THREE.CircleGeometry(0.074, 28).rotateX(-PI / 2), pane); p.position.set(0, 0.02, 0.05); o.add(p); break }
    case 'patch': add('roll', 0, 0.065, 0); break
    case 'soda': add('can', 0, 0, 0); add('tab', 0, 0.191, 0); break
    case 'saw': add('saw', 0, 0.025, 0, 0, 0, PI / 2); break
    case 'cuffs': { const c = new Cuffs(); c.rings[0].position.set(-0.1, 0.014, 0); c.rings[1].position.set(0.1, 0.014, 0.02); c.rings[1].rotation.y = PI; c.chain(v3(-0.1, 0.02, -0.085), v3(0.1, 0.02, -0.07)); c.links.forEach((l) => (l.position.y = 0.012)); o.add(c.root); break }
    case 'flip': add('flip', 0, 0, 0); add('lever', 0, 0.07, 0, 0, 0, 0.5); break
    case 'phone': add('base', 0, 0.012, 0.05); add('lid', 0, 0.034, 0.05, 0, PI, PI); break
    case 'pill': add('jar', 0, 0, 0); add('cap', 0, 0.104, 0); break
    case 'steal': add('glove', 0, 0, 0, 0, PI, 0)
  }
  return o
}

/** Lúc hiệu ứng thật sự xảy ra, để máu và băng gạc đổi đúng nhịp. */
export const HIT: Partial<Record<Item, number>> = { patch: 2.9, pill: 2.8, steal: 1.9, cuffs: 1.5 }

/** Những gì một cảnh dùng đồ trả về cho người ngồi. */
export interface Frame { pose?: Pose; L?: V; R?: V; /** Súng rời bàn: vị trí và hướng. */ gun?: { p: V; f: V; up?: V }; pump?: number; /** Máy quay, theo ghế. */ eye?: V; look?: V }
export interface Scene { t: number; dt: number; tool: Tools; gun: Gun; fx: Particles; world: (p: V) => V; luck: boolean | null; got: Item | null; /** Người bị nhắm tới, theo ghế của người dùng. */ foe: V; once: (at: number, f: () => void) => void; wind: (k: number) => void; eject: () => void; dropTip: () => void }

const TABLE_POSE = { ll: [-1.45, 0.14, 1.35], rl: [-1.45, 0.14, 1.35], l: [-1, 0.12, -0.75], r: [-1, 0.12, -0.75] } as Pose
const P = (b: [number, number, number], h: [number, number, number]): Pose => ({ ...TABLE_POSE, b: [...b, -0.34], h })

/** Bộ đồ cầm tay của người đang tới lượt, tính theo ghế. */
export class Tools {
  root = new THREE.Group(); private all: Record<string, THREE.Object3D> = {}
  glass = this.put('glass', part('glass', undefined, steel)); roll = this.put('roll', part('roll')); can = this.put('can', part('can', undefined, steel)); tab = part('tab', undefined, steel)
  saw = this.put('saw', part('saw', undefined, steel)); box = this.put('box', part('flip')); lever = part('lever', undefined, steel); base = this.put('base', part('base')); lid = part('lid')
  jar = this.put('jar', part('jar')); cap = this.put('cap', part('cap')); pill = this.put('pill', part('pill')); glove = this.put('glove', part('glove')); cuffs = new Cuffs(); spring: THREE.Mesh; loot = this.put('loot', new THREE.Group()); ribbon: THREE.Mesh; glint: THREE.Mesh
  private put<T extends THREE.Object3D>(n: string, o: T) { this.all[n] = o; this.root.add(o); return o }
  constructor() {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.074, 28).rotateX(-PI / 2), pane); this.glass.add(lens)
    this.glint = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.12).rotateX(-PI / 2).translate(0, 0.008, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); this.glass.add(this.glint)
    this.can.add(this.tab); this.tab.position.set(0, 0.191, 0); this.box.add(this.lever); this.lever.position.y = 0.07; this.base.add(this.lid); this.lid.position.y = 0.012
    this.put('cuffs', this.cuffs.root)
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 160 }, (_, i) => v3(cos(i * 0.62) * 0.028, sin(i * 0.62) * 0.028, i / 159)))
    this.spring = this.put('spring', mesh(new THREE.TubeGeometry(coil, 320, 0.0055, 5), new THREE.MeshStandardMaterial({ color: '#c8cede', metalness: 0.7, roughness: 0.3 })))
    this.ribbon = this.put('ribbon', new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)).setIndex([0, 1, 2, 2, 1, 3]), new THREE.MeshStandardMaterial({ color: '#f4ecd9', side: THREE.DoubleSide, roughness: 0.95 }))); this.ribbon.frustumCulled = false
    for (const [o, k] of [[this.glass, 1.5], [this.roll, 1.75], [this.can, 1.5], [this.saw, 1.15], [this.box, 1.65], [this.base, 1.8], [this.jar, 1.75], [this.cap, 1.75], [this.pill, 2.3], [this.glove, 1.9], [this.loot, 1.5]] as [THREE.Object3D, number][]) o.scale.setScalar(k)
    for (const r of this.cuffs.rings) r.scale.setScalar(1.4)
    this.show()
  }
  show(...n: string[]) { for (const k in this.all) this.all[k].visible = n.includes(k) }
  /** Nối dải vải giữa cuộn băng và cánh tay. */
  tape(a: V, b: V, side: V) { const p = this.ribbon.geometry.attributes.position as THREE.BufferAttribute, s = side.clone().normalize().multiplyScalar(0.06); [a.clone().sub(s), a.clone().add(s), b.clone().sub(s), b.clone().add(s)].forEach((q, i) => p.setXYZ(i, q.x, q.y, q.z)); p.needsUpdate = true; this.ribbon.geometry.computeVertexNormals() }
}
const puff = (s: Scene, p: V, color: string, n: number, o: object = {}) => { const w = s.world(p); s.fx.emit({ x: w.x, y: w.y, z: w.z, n, spread: 1, vy: 1, color, size: 0.1, life: 0.7, ...o }) }

export const ACTS: Record<Item, (s: Scene) => Frame> = {
  /** Nhấc súng lên ngang mặt, hé khoá nòng, ghé kính lúp soi viên trong nòng. */
  glass({ t, tool, gun, once }) {
    tool.show('glass')
    const lift = ease(0.1, 0.7, t) - ease(2.7, 3.3, t), gp = at(t, [0.1, 0.1, TOP + 0.05, 1.15], [0.7, -0.02, 1.27, 0.84], [2.7, -0.02, 1.27, 0.84], [3.3, 0.1, TOP + 0.05, 1.15]), open = ease(0.9, 1.1, t) - ease(2.35, 2.5, t)
    once(0.9, () => sfx('mag', 0.8)); once(2.35, () => sfx('rack', 0.8)); once(1.7, () => sfx('glass', 0.5)); once(0.15, () => sfx('item', 0.5))
    const q = at(t, [0, -0.4, TOP + 0.04, 1.0], [0.8, -0.3, 1.42, 0.78], [1.3, 0.08, 1.52, 0.76], [2.3, 0.12, 1.5, 0.76], [2.9, -0.4, 1.2, 0.9], [3.4, -0.4, TOP + 0.04, 1.0]), wob = sin(t * 5) * 0.012
    tool.glass.position.copy(q).add(v3(wob, 0, 0)); const n = v3(0, 0.55, -0.83); face(tool.glass, v3(1, 0.35, 0.1), n)
    const gl = tool.glint; gl.position.x = -0.09 + ((t * 0.9) % 1) * 0.18; (gl.material as THREE.MeshBasicMaterial).opacity = t > 1.2 && t < 2.4 ? 0.75 * sin(((t * 0.9) % 1) * PI) : 0
    const k = ease(0.6, 1.2, t) - ease(2.4, 2.9, t)
    return { pose: P([0.1 + k * 0.22, -k * 0.12, 0], [0.12 + k * 0.2, k * 0.1, k * 0.14]), L: gun.fore, R: tool.glass.position.clone().add(v3(-0.33, -0.11, -0.03)), gun: { p: gp, f: v3(1, 0.05 * lift, 0.12) }, pump: open * 0.8, eye: v3(-1.15, 2.0, 2.35), look: v3(0.02, 1.5, 0.45) }
  },
  /** Quấn băng quanh cẳng tay trái, cắn đứt rồi vỗ chặt. */
  patch({ t, tool, once, wind, ...s }) {
    const arm = at(t, [0, 0.2, TOP + 0.1, 0.62], [0.6, 0.0, 1.3, 0.62], [2.8, 0.0, 1.3, 0.62], [3.5, 0.24, TOP + 0.08, 0.6]), mid = arm.clone().add(v3(0.1, -0.04, -0.17)), k = ease(0.7, 2.4, t), a = k * PI * 2 * 3.5 - 1, r = 0.2
    const orbit = mid.clone().add(v3(-0.02 + cos(a) * r * 0.35, sin(a) * r + 0.03, 0.3 + cos(a) * r * 0.6)), p = t < 0.7 ? at(t, [0, -0.3, TOP + 0.07, 1], [0.7, orbit.x, orbit.y, orbit.z]) : t < 2.45 ? orbit : at(t, [2.45, orbit.x, orbit.y, orbit.z], [2.75, -0.2, 1.42, 0.62], [3.3, -0.35, TOP + 0.07, 0.95])
    tool.show('roll', ...(t > 0.7 && t < 2.55 ? ['ribbon'] : [])); tool.roll.position.copy(p); turn(tool.roll, -a, 0.55, 0.2); tool.tape(p, mid.clone().add(v3(cos(a + 1.2) * 0.05, sin(a + 1.2) * 0.075, 0)), v3(0.5, 0.2, -0.85))
    wind(ease(0.7, 2.4, t))
    once(0.1, () => sfx('item', 0.5)); once(0.75, () => sfx('wrap')); once(1.6, () => sfx('wrap', 0.9)); once(2.5, () => sfx('tape')); once(2.85, () => { sfx('hit', 0.35); sfx('heal', 0.7); puff({ t, tool, once, wind, ...s }, v3(0, 1.4, 0.4), '#8af0a0', 22, { spread: 1.6, vy: 1.8, glow: 0.7, life: 1 }) })
    const bite = ease(2.35, 2.5, t) - ease(2.6, 2.8, t), pat = t > 2.8 && t < 3.2 ? Math.abs(sin((t - 2.8) * 16)) * 0.05 : 0
    return { pose: P([0.14 + bite * 0.12, 0.08, 0], [0.32 + bite * 0.15, 0.12, -0.1 - bite * 0.2]), L: arm, R: t < 2.75 ? p.clone().add(v3(-0.1, 0.02, -0.15)) : mid.clone().add(v3(-0.02, 0.06 + pat, 0.04)).lerp(v3(-0.25, TOP + 0.1, 0.62), ease(3.15, 3.5, t)), eye: v3(0.75, 1.95, 2.5), look: v3(0.02, 1.42, 0.4) }
  },
  /** Bật nắp, ngửa cổ tu, đập lon xuống bàn rồi lên nòng cho viên đạn văng ra. */
  soda({ t, tool, gun, once, eject, ...s }) {
    tool.show('can')
    const up = ease(1.0, 1.3, t) - ease(1.95, 2.15, t), p = at(t, [0, -0.32, TOP, 0.95], [0.5, -0.12, 1.24, 0.66], [0.95, -0.1, 1.28, 0.64], [1.3, -0.04, 1.62, 0.74], [1.95, -0.03, 1.66, 0.74], [2.25, -0.42, TOP, 0.85], [3.7, -0.42, TOP, 0.85])
    tool.can.position.copy(p); turn(tool.can, -up * 1.75, 0, 0); tool.tab.rotation.x = -ease(0.6, 0.75, t) * 1.5
    once(0.1, () => sfx('item', 0.5)); once(0.62, () => { sfx('can'); puff({ t, tool, gun, once, eject, ...s }, p.clone().add(v3(0, 0.3, 0)), '#ffffff', 16, { spread: 1.2, vy: 1.8, gravity: 5, size: 0.06 }) }); once(1.3, () => sfx('gulp')); once(1.7, () => sfx('gulp', 0.9)); once(2.22, () => sfx('metal', 0.5)); once(2.95, () => { gun.rack(); eject() })
    const k = ease(2.35, 2.75, t) - ease(3.3, 3.65, t), gp = v3(0.05, TOP + 0.05, 1.15).lerp(v3(-0.16, 1.32, 0.42), k)
    return { pose: P([0.06 - up * 0.2, 0.15 * k, 0], [0.1 - up * 0.5, -0.1 * k, 0]), L: t < 0.95 ? at(t, [0.3, 0.25, 1.2, 0.6], [0.6, -0.03, 1.6, 0.66], [0.95, 0.12, 1.32, 0.6]) : k > 0.05 ? gun.fore : v3(0.26, TOP + 0.08, 0.62), R: t < 2.3 ? p.clone().add(v3(-0.1, 0.13, -0.07).applyQuaternion(tool.can.quaternion)) : k > 0.05 ? gun.on(0, -0.01, 0.0) : v3(-0.26, TOP + 0.08, 0.6), gun: { p: gp, f: v3(1 - k * 0.55, 0.25 * k, 0.2 + k * 0.7) }, eye: v3(1.05, 2.0, 2.45), look: v3(-0.05, 1.48, 0.4) }
  },
  /** Ghì nòng xuống bàn, cưa tới lui cho đứt, nhấc lên thổi mạt sắt. */
  saw({ t, tool, gun, once, dropTip, ...s }) {
    const cutX = -0.17, work = t > 0.75 && t < 3.1, st = work ? sin((t - 0.75) * 12.5) * 0.095 * min(1, (3.1 - t) * 4) : 0, deep = ease(0.75, 3.1, t) * 0.05, jig = work ? sin(t * 40) * 0.004 : 0
    const lay = v3(cutX + 0.64, TOP + 0.05, 0.86 + jig), up = ease(3.35, 3.7, t) - ease(4.15, 4.45, t), gp = at(t, [0, 0.1, TOP + 0.05, 1.15], [0.45, lay.x, lay.y, lay.z], [3.35, lay.x, lay.y, lay.z]).lerp(v3(0.28, 1.36, 0.62), up)
    const p = at(t, [0, -0.34, TOP + 0.05, 1.0], [0.6, cutX, TOP + 0.25, 0.86], [0.75, cutX, TOP + 0.17, 0.86], [3.1, cutX, TOP + 0.17, 0.86], [3.35, -0.45, TOP + 0.08, 0.86], [4.5, -0.45, TOP + 0.04, 0.9]); p.z += st; p.y -= deep
    tool.show('saw'); tool.saw.position.copy(p); turn(tool.saw, st * 0.4, 0, ease(3.1, 3.4, t) * 1.4)
    once(0.1, () => sfx('metal', 0.4)); once(0.78, () => sfx('saw')); once(1.95, () => sfx('saw', 0.95)); once(3.12, () => { dropTip(); sfx('metal', 0.9) }); once(3.75, () => { sfx('swish', 0.5); puff({ t, tool, gun, once, dropTip, ...s }, v3(-0.28, 1.45, 0.62), '#cfd3de', 22, { spread: 1.1, size: 0.05, life: 0.8 }) })
    if (work && Math.random() < 0.55) puff({ t, tool, gun, once, dropTip, ...s }, v3(cutX, TOP + 0.13, 0.86 + st), Math.random() < 0.6 ? '#ffd98a' : '#c9cfdc', 2, { spread: 1.3, vy: 1.4, gravity: 7, size: 0.045, life: 0.4, glow: 0.9 })
    return { pose: P([0.24 - up * 0.2 + st * 0.5, st * 0.9 + 0.08, 0], [0.34 - up * 0.2, -0.22 * (1 - up) - up * 0.25, 0]), L: t < 3.35 ? gun.on(0, 0.08, 0.34) : gun.on(0, 0.0, 0.05), R: t < 3.4 ? p.clone().add(v3(0, 0.02, -0.17)) : gun.on(0, 0, 0.36).lerp(v3(-0.26, TOP + 0.08, 0.6), ease(4.15, 4.45, t)), gun: { p: gp, f: v3(-1, up * 0.12, 0.02) }, eye: v3(-0.95, 1.95, 2.35), look: v3(-0.05, 1.25, 0.6) }
  },
  /** Quay còng một vòng rồi ném qua bàn; hai vòng sập vào từng cổ tay. */
  cuffs({ t, tool, foe, once }) {
    const spin = ease(0.45, 1.0, t), hand = at(t, [0, -0.3, TOP + 0.05, 1.0], [0.4, -0.3, 1.45, 0.55], [0.85, -0.38, 1.6, 0.28], [1.05, -0.2, 1.62, 0.66], [1.6, -0.24, 1.2, 0.68], [2.4, -0.26, TOP + 0.08, 0.6]), fly = min(1, max(0, (t - 1.03) / 0.45)), c = tool.cuffs
    tool.show(...(t < 1.48 ? ['cuffs'] : []))
    if (t < 1.03) { const a = spin * PI * 4; c.rings[0].position.copy(hand); turn(c.rings[0], PI / 2, 0, 0); c.rings[1].position.copy(hand).add(v3(sin(a) * 0.12, -cos(a) * 0.26, 0)); turn(c.rings[1], PI / 2, 0, a) } else { const p = hand.clone().lerp(foe, fly).add(v3(0, sin(fly * PI) * 0.35, 0)); for (const i of [0, 1]) { c.rings[i].position.copy(p).add(v3(cos(fly * 14 + i * PI) * 0.12, sin(fly * 14 + i * PI) * 0.12, 0)); turn(c.rings[i], fly * 9 + i, fly * 7, 0) } }
    c.chain(c.rings[0].position, c.rings[1].position)
    once(0.1, () => sfx('cuff', 0.6)); once(0.6, () => sfx('swish', 0.6)); once(1.0, () => sfx('swish', 1)); once(1.48, () => sfx('cuff', 1.2)); once(1.85, () => sfx('cuff', 1.2)); once(2.3, () => sfx('metal', 0.4))
    const wind = ease(0.6, 0.9, t) - ease(0.95, 1.1, t), thr = ease(0.95, 1.1, t) - ease(1.5, 2, t), dir = Math.atan2(foe.x, foe.z)
    return { pose: P([-0.12 * wind + 0.24 * thr, dir * 0.4 - 0.4 * wind + 0.25 * thr, 0], [0.05, dir * 0.5, 0]), L: v3(0.26, TOP + 0.08, 0.62), R: hand, ...(t < 1.1 ? { eye: v3(1.1, 2.05, 2.3), look: v3(-0.1, 1.5, 0.4) } : { eye: foe.clone().setY(0).multiplyScalar(0.42).add(v3(foe.x > 0 ? -0.5 : 0.5, 2.25, 0)), look: foe.clone().setY(1.42) }) }
  },
  /** Kéo hộp lại gần, gạt cần; điện chạy sang súng. */
  flip({ t, tool, gun, once, ...s }) {
    const p = at(t, [0, -0.25, TOP, 1.05], [0.5, 0.04, TOP + 0.1, 0.84], [2.2, 0.04, TOP + 0.1, 0.84], [2.8, 0.1, TOP, 0.9]), k = ease(1.05, 1.17, t), hot = t > 1.15 && t < 2.1
    tool.show('box'); tool.box.position.copy(p).add(hot ? v3(sin(t * 70) * 0.006, 0, 0) : v3()); turn(tool.box, 0.3, 0.1, 0); tool.lever.rotation.z = 0.55 - 1.1 * k
    once(0.1, () => sfx('item', 0.5)); once(1.1, () => sfx('lock')); once(1.18, () => sfx('zap')); once(1.6, () => sfx('zap', 0.6)); once(2.1, () => sfx('mag', 0.6))
    if (hot && Math.random() < 0.7) { const q = Math.random(), z = p.clone().lerp(gun.on(0, 0.06, 0.12), q).add(v3((Math.random() - 0.5) * 0.12, sin(q * PI) * 0.22, 0)); puff({ t, tool, gun, once, ...s }, z, Math.random() < 0.5 ? RED : BLUE, 2, { spread: 0.5, vy: 0.3, size: 0.09, life: 0.3, glow: 1 }) }
    const j = hot ? sin(t * 60) * 0.012 : 0
    return { pose: P([0.16 - (hot ? 0.14 : 0), 0, j], [0.3 - (hot ? 0.3 : 0), 0, j * 2]), L: p.clone().add(v3(0.2, 0.04, -0.06)), R: t < 1.4 ? at(t, [0.3, -0.25, 1.2, 0.6], [0.95, -0.1, TOP + 0.4, 0.72], [1.17, 0.07, TOP + 0.4, 0.72], [1.4, -0.08, TOP + 0.46, 0.64]) : at(t, [1.4, -0.08, TOP + 0.46, 0.64], [2.0, -0.25, 1.35, 0.52], [2.7, -0.26, TOP + 0.08, 0.6]), gun: { p: v3(0.05, TOP + 0.05 + (hot ? 0.05 + sin(t * 30) * 0.012 : 0), 1.2), f: v3(1, 0, 0.1) }, eye: v3(0.9, 2.05, 2.55), look: v3(0, 1.3, 0.55) }
  },
  /** Lật nắp, áp lên tai, nghe rồi gập máy. */
  phone({ t, tool, once }) {
    const ear = ease(0.75, 1.15, t) - ease(2.8, 3.1, t), open = ease(0.45, 0.6, t) - ease(3.15, 3.28, t), p = at(t, [0, -0.3, TOP + 0.03, 1.0], [0.45, -0.16, 1.45, 0.74], [0.75, -0.16, 1.47, 0.72], [1.15, -0.5, 1.74, 0.36], [2.8, -0.5, 1.74, 0.36], [3.15, -0.16, 1.42, 0.74], [3.8, -0.3, TOP + 0.05, 0.85])
    tool.show('base'); tool.base.position.copy(p); face(tool.base, v3(0.0, -1 + ear * 0.35, 0.55 + ear * 0.2), v3(ear, 0.4 * (1 - ear), -1 + ear)); tool.lid.rotation.x = -PI * (1 - open) - 0.35 * open
    once(0.1, () => sfx('item', 0.5)); once(0.5, () => sfx('lock', 0.8)); for (const [i, q] of [1.25, 1.5, 1.68, 2.0, 2.2, 2.55].entries()) once(q, () => sfx('beep', 0.12 + (i % 2) * 0.08)); once(3.2, () => sfx('lock'))
    const nod = t > 1.2 && t < 2.8 ? sin(t * 6) * 0.05 : 0
    return { pose: P([0.05, 0.1 * ear, 0], [0.05 + nod, 0.25 * ear + (t > 2.2 ? -0.35 * ear : 0), -0.16 * ear]), L: v3(0.24, TOP + 0.08 + Math.abs(sin(t * 7)) * 0.02 * ear, 0.64), R: p.clone().add(v3(-0.08 - 0.02 * ear, -0.13, -0.09)), eye: v3(-1.0, 2.1, 2.45), look: v3(-0.08, 1.6, 0.3) }
  },
  /** Lắc lọ, vặn nắp, dốc một viên, ngửa cổ nuốt rồi chờ thuốc ngấm. */
  pill({ t, tool, luck, once, ...s }) {
    const shake = t > 0.4 && t < 0.95 ? sin(t * 48) * 0.035 : 0, off = ease(1.05, 1.35, t), jar = at(t, [0, 0.25, TOP, 1.0], [0.4, 0.16, 1.24, 0.68], [1.9, 0.16, 1.2, 0.7], [2.4, 0.38, TOP, 0.82]).add(v3(0, shake, 0)), gulp = ease(1.85, 2.0, t) - ease(2.3, 2.5, t), tense = ease(2.3, 2.5, t) - ease(2.8, 2.85, t), bad = luck === false && t > 2.8, good = luck === true && t > 2.8
    const cap = t < 1.05 ? jar.clone().add(v3(0, 0.182, 0)) : at(t, [1.05, 0.16, 1.42, 0.68], [1.35, -0.1, 1.5, 0.74], [1.6, -0.34, TOP, 0.85]), hand = at(t, [0.7, -0.26, 1.15, 0.6], [1.0, 0.1, 1.5, 0.64], [1.35, -0.14, 1.48, 0.66], [1.5, -0.02, 1.4, 0.66], [1.85, -0.03, 1.62, 0.58], [2.1, -0.05, 1.6, 0.58], [2.6, -0.27, TOP + 0.08, 0.6])
    tool.show('jar', 'cap', ...(t > 1.42 && t < 1.95 ? ['pill'] : [])); tool.jar.position.copy(jar); turn(tool.jar, 0, 0, (ease(1.35, 1.5, t) - ease(1.6, 1.8, t)) * 1.2); tool.cap.position.copy(cap); turn(tool.cap, 0, off * 7, 0); tool.pill.position.copy(hand).add(v3(0.03, 0.12, 0.09)); turn(tool.pill, 0, t * 3, 0.5)
    once(0.4, () => sfx('pills')); once(1.1, () => sfx('lock', 0.6)); once(1.45, () => sfx('pills', 0.35)); once(2.0, () => sfx('gulp')); once(2.4, () => sfx('heart')); once(2.8, () => { sfx(luck ? 'heal' : 'gasp'); if (!luck) sfx('down', 0.7); puff({ t, tool, luck, once, ...s }, v3(0, 1.6, 0.35), luck ? '#7af08a' : '#9a7ad0', 34, { spread: 2, vy: 1.6, size: 0.17, life: 1.1, glow: luck ? 0.7 : 0.1 }) })
    if (bad && Math.random() < 0.25) puff({ t, tool, luck, once, ...s }, v3(0, 1.62, 0.55), '#8a6ac8', 2, { spread: 0.7, vy: 0.9, size: 0.14, life: 0.8 })
    const cough = bad ? Math.abs(sin((t - 2.8) * 9)) * Math.exp(-(t - 2.8) * 1.2) : 0
    return { pose: P([0.05 - gulp * 0.2 + cough * 0.5 + tense * 0.1, 0, tense * sin(t * 45) * 0.02], [0.12 - gulp * 0.6 + cough * 0.5 - (good ? 0.2 : 0), tense * sin(t * 38) * 0.05, good ? sin(t * 8) * 0.15 : 0]), L: t < 2.35 ? jar.clone().add(v3(0.13, 0.05, -0.06)) : bad ? v3(0.05, 1.42, 0.5) : good ? v3(0.5, 1.75, 0.3) : v3(0.2, TOP + 0.08, 0.6), R: t < 2.4 ? hand : bad ? v3(-0.06, 1.3, 0.46) : good ? v3(-0.5, 1.75, 0.3) : hand, eye: v3(0.8, 2.0, 2.35), look: v3(0, 1.5, 0.35) }
  },
  /** Găng tay lò xo phóng qua bàn, túm một món rồi giật về. */
  steal({ t, tool, foe, got, once }) {
    const from = at(t, [0, -0.28, TOP + 0.05, 0.95], [0.5, -0.24, 1.38, 0.62], [3.2, -0.24, 1.34, 0.62]), goal = foe.clone().multiplyScalar(0.72).setY(TOP + 0.1), k = ease(0.8, 1.15, t) - ease(1.4, 1.85, t), tip = from.clone().add(v3(0, 0.02, 0.14)).lerp(goal, k).add(v3(0, sin(k * PI) * 0.25, 0)), d = tip.clone().sub(from), grab = t > 1.15
    tool.show('glove', 'spring', ...(grab && got ? ['loot'] : [])); tool.glove.position.copy(tip); face(tool.glove, d.clone().add(v3(0, -k * 0.4, 0))); tool.glove.rotateY(0); tool.spring.position.copy(from); face(tool.spring, d); tool.spring.scale.set(1.7, 1.7, max(0.05, d.length() - 0.05))
    if (grab && got && tool.loot.userData.k !== got) { tool.loot.clear(); tool.loot.add(itemMesh(got)); tool.loot.userData.k = got }
    const down = ease(2.2, 2.7, t); tool.loot.position.copy(tip).add(v3(0, -0.12, 0.05)).lerp(v3(0.18, TOP, 1.0), down)
    once(0.1, () => sfx('item', 0.5)); once(0.55, () => sfx('mag', 0.7)); once(0.8, () => { sfx('jump', 0.9); sfx('swish') }); once(1.15, () => sfx('hit', 0.5)); once(1.45, () => sfx('swish', 0.8)); once(1.85, () => sfx('item')); once(2.65, () => sfx('dish', 0.6))
    const kick = ease(0.78, 0.84, t) - ease(0.9, 1.2, t), dir = Math.atan2(foe.x, foe.z)
    return { pose: P([0.1 - kick * 0.2, dir * 0.45, 0], [0.05, dir * 0.4, good(t) * 0.12]), L: t > 1.8 ? tool.loot.position.clone().add(v3(0.04, 0.08, -0.02)) : v3(0.24, TOP + 0.08, 0.62), R: from.clone().add(v3(0, -0.02, 0)), ...(t < 0.95 || t > 1.7 ? { eye: v3(0.9, 2.15, 2.6), look: v3(0, 1.4, 0.5) } : { eye: v3(foe.x > 0 ? -0.75 : 0.75, 2.85, -0.55), look: goal.clone().lerp(from, 0.2) }) }
  },
}
const good = (t: number) => (t > 2 ? sin(t * 9) : 0)
