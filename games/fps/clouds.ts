import * as THREE from 'three'
import { Builder, canvasTex, tint, type Particles } from '@arcade/kit3d'
import { sfx } from '@arcade/sdk/audio'
import { FIRE, LASTS, reach, SMOKE, type Field, type Lob } from './bombs'

const PUFF = 26, FLAME = 34, { sin, cos, sqrt, min, max, hypot } = Math
/** Số ngẫu nhiên cố định theo thứ tự, để cụm khói không nhảy chỗ giữa các khung hình. */
const seed = (n: number) => { const v = sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }
/** Vẽ lửa, khói và những quả bom đang bay. Mỗi loại đúng một lần vẽ. */
export class Clouds {
  private smoke: THREE.InstancedMesh; private flame: THREE.InstancedMesh; private scorch: THREE.InstancedMesh; private lobs: THREE.Mesh[][]
  private D = new THREE.Object3D(); private C = new THREE.Color(); private light = new THREE.PointLight('#ff8a30', 0, 14, 1.6); private roar = 0; private pale = new THREE.Color('#e9edf0')
  /** Mắt đang chìm trong khói bao nhiêu, 0 tới 1. */ blind = 0
  constructor(scene: THREE.Scene, private fx: Particles, shapes: THREE.BufferGeometry[], private big = 1, private phone = false) {
    const soft = canvasTex(128, 128, (g) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = sqrt(i / 26) * 34, x = 64 + cos(a) * r, y = 64 + sin(a) * r, q = g.createRadialGradient(x, y, 0, x, y, 30); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) } })
    const tongue = canvasTex(64, 128, (g) => { const shape = (w: number, h: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(32, 122 - h); g.bezierCurveTo(32 + w * .5, 122 - h * .6, 32 + w, 122 - h * .4, 32 + w * .8, 112); g.quadraticCurveTo(32, 130, 32 - w * .8, 112); g.bezierCurveTo(32 - w * 1.1, 122 - h * .4, 32 - w * .2, 122 - h * .55, 32, 122 - h); g.fill() }; g.filter = 'blur(2px)'; shape(26, 112, '#ff5a1c'); shape(18, 82, '#ff9a24'); shape(11, 52, '#ffe07a') })
    const burnt = canvasTex(128, 128, (g) => { for (let i = 0; i < 40; i++) { const a = i * 2.4, r = sqrt(i / 40) * 44; const x = 64 + cos(a) * r, y = 64 + sin(a) * r, q = g.createRadialGradient(x, y, 0, x, y, 18); q.addColorStop(0, 'rgba(24,14,10,.4)'); q.addColorStop(1, 'rgba(24,14,10,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) } })
    const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, order: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.renderOrder = order; o.count = 0; scene.add(o); return o }
    this.smoke = many(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }), PUFF * 8, 7)
    this.flame = many(new THREE.PlaneGeometry(1, 1.7).translate(0, .8, 0), new THREE.MeshBasicMaterial({ map: tongue, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), FLAME * 8, 6)
    this.scorch = many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: burnt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 8, 1)
    for (let i = 0; i < this.smoke.instanceMatrix.count; i++) this.smoke.setColorAt(i, this.C.set('#fff'))
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); this.lobs = shapes.map((g) => Array.from({ length: 5 }, () => { const m = new THREE.Mesh(g, mat); m.visible = false; m.scale.setScalar(1.5); scene.add(m); return m })); if (!phone) scene.add(this.light)
  }
  update(fields: readonly Field[], lobs: readonly Lob[], now: number, dt: number, cam: THREE.Camera) {
    const { D, C } = this, eye = cam.position; let ns = 0, nf = 0, nb = 0, blind = 0, close = 1e9, lit: Field | undefined, hot = 0
    const list = [...fields].sort((a, b) => hypot(b.x - eye.x, b.z - eye.z) - hypot(a.x - eye.x, a.z - eye.z)).slice(-8)
    for (const f of list) {
      const r = reach(f, now, this.big), d = hypot(f.x - eye.x, f.y + 1 - eye.y, f.z - eye.z); if (r <= 0) continue
      const near = max(0, 1 - d / (18 * this.big)) ** 1.5
      if (f.k === SMOKE) {
        blind = max(blind, min(1, (r * .95 - hypot(f.x - eye.x, f.y + r * .35 - eye.y, f.z - eye.z)) / 1.1))
        const fade = min(1, (LASTS[SMOKE] - now + f.t) / 2.5)
        for (let i = 0; i < PUFF; i++) {
          const a = i * 2.4 + now * (.05 + seed(i) * .09), u = sqrt((i + .5) / PUFF), h = seed(i + 31), w = r * u * .78 * sqrt(1 - h * h * .6), s = r * (.95 + seed(i + 7) * .45)
          D.position.set(f.x + cos(a) * w, f.y + .25 + h * r * .95 + sin(now * .7 + i) * .12, f.z + sin(a) * w); D.quaternion.copy(cam.quaternion); D.rotateZ(i + now * (seed(i + 3) - .5) * .25); D.scale.setScalar(s * (.6 + .4 * fade)); D.updateMatrix()
          this.smoke.setMatrixAt(ns, D.matrix); this.smoke.setColorAt(ns++, C.set('#a4acb3').lerp(this.pale, h * .75 + seed(i + 11) * .25))
        }
      } else {
        hot = max(hot, near); if (d < close) { close = d; lit = f }
        D.position.set(f.x, f.y + .03, f.z); D.rotation.set(0, f.id, 0); D.scale.setScalar(r * 1.15); D.updateMatrix(); this.scorch.setMatrixAt(nb++, D.matrix)
        const face = Math.atan2(eye.x - f.x, eye.z - f.z)
        for (let i = 0; i < FLAME; i++) {
          const a = i * 2.4 + f.id, u = sqrt((i + .5) / FLAME), beat = .72 + .28 * sin(now * (9 + seed(i) * 7) + i * 1.7), s = (.62 + seed(i + 5) * .6) * (1.2 - u * .55) * beat * min(1, r)
          D.position.set(f.x + cos(a) * r * u * .95, f.y, f.z + sin(a) * r * u * .95); D.rotation.set(0, face + sin(now * 5 + i) * .25, sin(now * 7 + i * 2) * .1); D.scale.set(s * (i % 2 ? 1 : -1), s * (1 + .3 * sin(now * 11 + i * 3)), 1); D.updateMatrix(); this.flame.setMatrixAt(nf++, D.matrix)
        }
        if (dt > 0 && d < 70 && Math.random() < dt * (this.phone ? 9 : 18)) { const a = Math.random() * 7, w = Math.random() * r * .8, x = f.x + cos(a) * w, z = f.z + sin(a) * w; this.fx.emit({ x, y: f.y + .8, z, n: 1, vy: 2.4, spread: .6, color: '#ffc45a', size: .1, life: .9, glow: 1 }); if (Math.random() < .4) this.fx.emit({ x, y: f.y + 1.4, z, n: 1, vy: 1.6, spread: .4, color: '#3a3438', size: .7, grow: 1.4, life: 1.4 }) }
      }
    }
    for (const [o, n] of [[this.smoke, ns], [this.flame, nf], [this.scorch, nb]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true }
    if (ns) this.smoke.instanceColor!.needsUpdate = true
    this.blind += (max(0, blind) - this.blind) * min(1, dt * 9)
    this.light.intensity = lit ? (26 + sin(now * 19) * 5 + sin(now * 31) * 4) * min(1, reach(lit, now, this.big)) : 0; if (lit) this.light.position.set(lit.x, lit.y + 1.3, lit.z)
    // Lửa cháy phừng phừng: chồng nhiều bản thu ngắn lệch nhịp
    if (hot > .02 && (this.roar -= dt) <= 0) { this.roar = .22 + Math.random() * .16; sfx('flame', hot * .55) }
    this.lobs.forEach((l, k) => { const q = lobs.filter((o) => o.k === k); l.forEach((m, i) => { const o = q[i]; m.visible = !!o; if (!o) return; m.position.set(o.x, o.y, o.z); m.rotation.set(now * 9 + i, 0, now * 6); if (dt > 0 && hypot(o.x - eye.x, o.y - eye.y, o.z - eye.z) > 2.6) this.fx.emit(k === FIRE ? { x: o.x, y: o.y + .1, z: o.z, n: 1, spread: .3, color: '#ffa83a', size: .22, life: .3, glow: .9 } : { x: o.x, y: o.y, z: o.z, n: 1, spread: .2, color: '#d4d9dd', size: .2, grow: .6, life: .5 }) }) })
  }
  /** Tia lửa và mảnh chai lúc vỡ, bụi khói lúc lon xì. */
  burst(k: number, x: number, y: number, z: number, vol = 1) {
    if (k === FIRE) { sfx('glass', vol); sfx('fire', vol * .9) } else { sfx('can', vol); sfx('launch', vol * .35) }
    if (k === FIRE) { this.fx.emit({ x, y: y + .3, z, n: 22, spread: 6, vy: 3, color: '#ffb03a', size: .4, life: .5, glow: .9, drag: 2, gravity: 5 }); this.fx.emit({ x, y: y + .2, z, n: 10, spread: 5, vy: 3, color: '#b8e0a0', size: .1, life: .7, gravity: 11 }) } else this.fx.emit({ x, y: y + .3, z, n: 16, spread: 3.4, vy: 1, color: '#dfe4e8', size: .9, grow: 2, life: 1.1, drag: 2 })
  }
}
/** Đồ hoạ dựng tạm khi thiếu mẫu Blender. */
export const flask = (g: THREE.BufferGeometry | undefined, color: string) => g ? tint(g, color) : new Builder().cyl(.05, .06, .2, color, [0, 0, 0]).build()
