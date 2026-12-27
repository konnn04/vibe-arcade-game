import { damp, tr } from '@arcade/sdk'
import { canvasTex, mesh, paint, tint } from '@arcade/kit3d'
import * as THREE from 'three'
import { bomb, disc, dishBack, dishCard, pic, pokerCard, symbol, TINT } from './faces'
import { parts } from './models'
import { CELLS, DISH, FATE, timCell } from './rules'

/** Toạ độ theo ghế: +z hướng vào giữa bàn, +x là phía tay trái người ngồi, y = TOP là mặt bàn. */
export const TOP = 1.0
export type V = THREE.Vector3
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const { min, max, PI } = Math
export const ease = (a: number, b: number, t: number) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
/** Nội suy qua các mốc [giây, điểm]. */
export function path(t: number, ...k: [number, V][]) { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[i + 1] ?? a; return a[1].clone().lerp(b[1], a === b ? 0 : ease(a[0], b[0], t)) }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler()
/** Hướng có +z theo fwd, +y gần up nhất. */
export const aimQ = (fwd: V, up = v3(0, 1, 0)) => { const z = fwd.clone().normalize(), x = up.clone().cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(x, z.clone().cross(x), z)) }
export const eul = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(E.set(x, y, z, 'YXZ'))
const memo = new Map<string, THREE.BufferGeometry>()
export const part = (n: string, c = '#ffffff') => { let g = memo.get(n + c); if (!g) memo.set(n + c, (g = tint(parts[n], c))); return g }
export const forget = () => memo.clear()
export const mats = () => ({ metal: paint({ roughness: 0.32, metalness: 0.5 }), plain: paint({ roughness: 0.55 }), gloss: paint({ roughness: 0.28 }) })
export type Mats = ReturnType<typeof mats>

/** Súng bông. Gốc ở tay nắm, nòng theo +z. */
export class Gun {
  root = new THREE.Group(); drum: THREE.Mesh; hammer: THREE.Mesh; cork: THREE.Mesh; spin = 0; roll = 0; cock = 0; kick = 0
  static MUZZLE = v3(0, 0.085, 0.33)
  constructor(m: Mats) {
    this.drum = mesh(part('drum'), m.metal); this.drum.position.set(0, 0.085, 0.07); this.hammer = mesh(part('hammer'), m.metal); this.hammer.position.set(0, 0.115, -0.012); this.cork = mesh(part('cork'), m.plain); this.cork.position.set(0, 0.085, 0.3)
    this.root.add(mesh(part('gun'), m.gloss), this.drum, this.hammer, this.cork); this.root.scale.setScalar(1.4)
  }
  update(dt: number) { this.roll += this.spin * dt; this.spin = damp(this.spin, 0, 2.2, dt); if (this.spin < 0.6 && this.spin > 0) { this.spin = 0; this.roll = Math.round(this.roll / (PI / 3)) * (PI / 3) } this.drum.rotation.z = this.roll; this.hammer.rotation.x = -this.cock * 0.7; this.kick = damp(this.kick, 0, 9, dt) }
  tip() { return this.root.localToWorld(Gun.MUZZLE.clone()) }
}

const W = 0.62, H = 0.886, COLS = 10, CW = 160, CH = 229, BACK = 7, ROWS = 6, MAX = 130
export interface Want { id: string; /** -1 là chưa biết mặt. */ face: number; p: V; q: THREE.Quaternion; s: number; /** Chỗ xuất phát. */ from?: V; wait?: number; fast?: number; glow?: number; arc?: boolean }
interface Live { w: Want; face: number; p: V; q: THREE.Quaternion; s: number; wait: number; far: number; glow: number }
/** Mọi lá bài là một InstancedMesh, mặt lấy từ một tấm ảnh chung. Mặt trước theo +z của lá. */
export class Cards {
  im: THREE.InstancedMesh; private faces: THREE.InstancedBufferAttribute; private live = new Map<string, Live>(); private d = new THREE.Object3D(); private c = new THREE.Color(); landed: (id: string) => void = () => {}
  constructor() {
    const s = new THREE.Shape(), r = 0.05, x = W / 2, y = H / 2
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.005), P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), side = new Float32Array(P.count)
    for (let i = 0; i < P.count; i++) { const nz = N.getZ(i), u = P.getX(i) / W + 0.5; side[i] = nz < -0.5 ? 1 : 0; uv[i * 2] = Math.abs(nz) < 0.5 ? 0.5 : nz < 0 ? 1 - u : u; uv[i * 2 + 1] = Math.abs(nz) < 0.5 ? 0.02 : P.getY(i) / H + 0.5 }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); this.faces = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('face', this.faces)
    const cv = document.createElement('canvas'); cv.width = CW * COLS; cv.height = CH * ROWS; const dish = dishCard((i) => tr(DISH[i]))
    const draw = () => { const c = cv.getContext('2d')!; for (let i = 0; i < 60; i++) { c.save(); c.translate((i % COLS) * CW, Math.floor(i / COLS) * CH); c.beginPath(); c.rect(0, 0, CW, CH); c.clip(); if (i < BACK) dish(c, CW, CH, i); else if (i === BACK) dishBack(c, CW, CH); else pokerCard(c, CW, CH, i - 8); c.restore() } }
    draw(); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; document.fonts?.load("800 60px 'Baloo 2'").then(() => { draw(); tex.needsUpdate = true }).catch(() => {})
    const m = new THREE.MeshStandardMaterial({ map: tex, color: '#2c2c2c', emissive: '#dcdcdc', emissiveMap: tex, roughness: 0.95, envMapIntensity: 0.1, toneMapped: false }), cell = `vec2(${(1 / COLS).toFixed(6)}, ${(1 / ROWS).toFixed(6)})`
    m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 face; attribute float side;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvec2 fc = side > .5 ? vec2(${BACK}., 0.) : face; vMapUv = vec2(fc.x + uv.x, ${ROWS}. - 1. - fc.y + uv.y) * ${cell}; vEmissiveMapUv = vMapUv;`) }
    this.im = new THREE.InstancedMesh(g, m, MAX); this.im.setColorAt(0, new THREE.Color('#fff')); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false; this.im.count = 0
  }
  at(id: string) { return this.live.get(id)?.p }
  update(list: Want[], dt: number) {
    const keep = new Set(list.map((w) => w.id)); for (const id of this.live.keys()) if (!keep.has(id)) this.live.delete(id)
    let k = 0
    for (const w of list) {
      let l = this.live.get(w.id); if (!l) this.live.set(w.id, (l = { w, face: w.face, p: (w.from ?? w.p).clone(), q: w.q.clone(), s: w.s, wait: w.wait ?? 0, far: w.from ? 1 : 0, glow: 0 }))
      if (w.face >= 0) l.face = w.face; l.w = w; if (l.wait > 0) { l.wait -= dt; if (l.wait > 0) continue }
      const a = 1 - Math.exp(-(w.fast ?? 10) * dt), d = l.p.distanceTo(w.p); l.p.lerp(w.p, a); l.q.slerp(w.q, a); l.s = damp(l.s, w.s, 10, dt); l.glow = damp(l.glow, w.glow ?? 0, 8, dt)
      if (l.far && d < 0.06) { l.far = 0; this.landed(w.id) }
      if (k >= MAX) break
      const o = this.d; o.position.copy(l.p); if (w.arc) o.position.y += min(0.5, d * 0.45); o.quaternion.copy(l.q); o.scale.setScalar(l.s); o.updateMatrix(); this.im.setMatrixAt(k, o.matrix); const f = l.face < 0 ? BACK : l.face; this.faces.setXY(k, f % COLS, Math.floor(f / COLS)); this.im.setColorAt(k, l.glow < 0 ? this.c.setRGB(1 + l.glow * 0.5, 1 + l.glow * 0.5, 1 + l.glow * 0.5) : this.c.setRGB(1 + l.glow * 0.6, 1 + l.glow * 0.45, 1)); k++
    }
    this.im.count = k; this.im.instanceMatrix.needsUpdate = this.faces.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true
  }
}

const UP: Record<number, THREE.Quaternion> = { 1: eul(0, 0, 0), 6: eul(PI, 0, 0), 2: eul(-PI / 2, 0, 0), 5: eul(PI / 2, 0, 0), 3: eul(0, 0, PI / 2), 4: eul(0, 0, -PI / 2) }
/** Xúc xắc của cả bàn trong một lần vẽ. */
export class Dice {
  im: THREE.InstancedMesh; private d = new THREE.Object3D(); private c = new THREE.Color()
  constructor() { this.im = new THREE.InstancedMesh(part('die'), paint({ roughness: 0.35 }), 40); this.im.setColorAt(0, this.c.set('#fff')); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false; this.im.count = 0 }
  put(k: number, face: number, p: V, yaw: number, hot: number, dim: boolean) { const o = this.d; o.position.copy(p); o.quaternion.setFromAxisAngle(v3(0, 1, 0), yaw).multiply(UP[face]); o.scale.setScalar(1.35 + hot * 0.45); o.updateMatrix(); this.im.setMatrixAt(k, o.matrix); this.im.setColorAt(k, hot > 0.05 ? this.c.setRGB(1 + hot * 0.7, 1 + hot * 0.45, 0.55) : this.c.setScalar(dim ? 0.42 : 1)) }
  done(n: number) { this.im.count = n; this.im.instanceMatrix.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true }
}

/** Máy kéo để bàn: ba ô kín nhìn về người chơi, một ô mở cho cả bàn. */
export class Slot {
  root = new THREE.Group(); lever: THREE.Mesh; private cells: { t: THREE.Texture; at: number; want: number }[] = []; pull = 0; face = 0
  constructor(color: string, m: Mats, strip: THREE.Texture) {
    this.lever = mesh(part('lever'), m.metal); this.lever.position.set(-0.29, 0.24, 0); this.root.add(mesh(part('slot', color), m.gloss), this.lever)
    for (let k = 0; k < 4; k++) { const t = strip.clone(); t.needsUpdate = true; t.repeat.set(1, 1 / 6); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.128), new THREE.MeshBasicMaterial({ map: t, color: '#e8e0d0' })); if (k < 3) p.position.set((k - 1) * 0.14, 0.26, 0.1435); else { p.position.set(0, 0.5, -0.1095); p.rotation.y = PI } this.root.add(p); this.cells.push({ t, at: 5, want: 5 }) }
  }
  /** c: 5 là dấu hỏi, -1 là đang quay. */
  show(c: number[]) { c.forEach((x, k) => (this.cells[k].want = x)) }
  update(dt: number) { for (const [k, c] of this.cells.entries()) { if (c.want < 0) c.at = (c.at + dt * (17 - k * 2)) % 5; else { const d = c.want - c.at; c.at = Math.abs(d) < 0.02 ? c.want : c.at + d * (1 - Math.exp(-14 * dt)) } c.t.offset.y = 1 - (c.at + 1) / 6 } this.pull = damp(this.pull, 0, 5, dt); this.lever.rotation.x = this.pull * 1.25 }
}
export const strip = () => canvasTex(96, 576, (g) => { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff6e2' : '#ffeccb'; g.fillRect(0, i * 96, 96, 96); if (i < 5) symbol(g, i, 48, i * 96 + 48, 34); else { g.fillStyle = '#7a4526'; g.font = "800 74px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 48, i * 96 + 52) } } }, true)

/** Nón số phận (tám ô) hoặc Vòng Quay Lớn (mười hai ô). Mặt vòng nhìn theo +z, kim ở đỉnh. */
export class Wheel {
  root = new THREE.Group(); spin = new THREE.Group(); needle: THREE.Mesh; private tex: THREE.CanvasTexture; private g: CanvasRenderingContext2D; private key = ''; private tick = 0; flick = 0
  constructor(m: Mats, tall = true) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 768; this.g = cv.getContext('2d')!; this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8
    const f = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: '#6a6a6a', roughness: 0.6 })); f.position.z = 0.012
    const bk = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateY(PI), new THREE.MeshStandardMaterial({ color: '#8a5530', roughness: 0.7 })); bk.position.z = -0.01; this.spin.add(f, bk, mesh(part('hub'), m.metal), mesh(part('pegs'), m.plain)); this.spin.position.set(0, 1.4, 0.02); this.needle = mesh(part('needle'), m.gloss); this.needle.position.set(0, 2.5, 0.08); this.root.add(this.spin, this.needle); if (tall) this.root.add(mesh(part('stand'), m.plain))
  }
  fate(tim: number) { const k = 'f' + tim; if (k === this.key) return; this.key = k; this.paint(Array.from({ length: FATE }, (_, c) => (timCell(c, tim) ? { c: '#ffd9e0', draw: (g, x, y, r) => symbol(g, 0, x, y, r) } : { c: c % 2 ? '#3a2f5c' : '#4a3a70', draw: (g, x, y, r) => bomb(g, x, y, r) }))) }
  doors(cells: boolean[]) { const k = cells.map(Number).join(''); if (k === this.key || !cells.length) return; this.key = k; this.paint(cells.map((b, c) => ({ c: TINT[c % 4], draw: (g, x, y, r) => { pic(g, c % 4, x, y + (b ? r * 1.25 : 0), r * (b ? 0.8 : 1.25)); if (b) bomb(g, x, y - r * 0.8, r * 1.05) } }))) }
  private paint(c: Parameters<typeof disc>[2]) { disc(this.g, 768, c); this.tex.needsUpdate = true }
  /** Quay tới ô v lúc giây h; trả về true khi kim lướt qua một chốt. */
  turn(t: number, h: number, v: number, n = FATE) { const k = min(1, max(0, t / h)), e = 1 - (1 - k) ** 2.6, end = (v / n) * PI * 2 + Math.sin(v * 7.3) * (PI / n) * 0.55 + PI * 10, a = end * e; this.spin.rotation.z = a; const q = Math.floor(a / (PI / 12)), hit = q !== this.tick; this.tick = q; if (hit) this.flick = 1; return hit && k < 1 }
  update(dt: number) { this.flick = damp(this.flick, 0, 12, dt); this.needle.rotation.z = this.flick * 0.35 }
}
export { CELLS, Q }
