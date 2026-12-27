/** Cảnh quán rượu, lá bài và chip 3D. view.ts chỉ việc nói cái gì nằm ở đâu. */
import { damp, tr } from '@arcade/sdk'
import { Builder, canvasTex, loadParts, mesh, paint, tint } from '@arcade/kit3d'
import { drawCard52 } from '@arcade/cards'
import { drawBack, FONT } from '@arcade/cards'
import * as THREE from 'three'
import url from './assets/kit.glb?url'

export const parts = await loadParts(url)
export const TOP = 1.0
/** Bán kính bàn: ngang, sâu. */
export const A = 3.05, B = 2.2
const vc = () => paint({ roughness: 0.55 })

/** Phòng, bàn, đồ đạc. Trả về đèn chùm để đung đưa. */
export function saloon(scene: THREE.Scene) {
  scene.background = new THREE.Color('#1c0f0c'); scene.fog = new THREE.Fog('#1c0f0c', 13, 27)
  scene.add(new THREE.HemisphereLight('#ffd9b0', '#3a1c16', 1.25))
  const sun = new THREE.SpotLight('#ffdca8', 130, 17, 0.92, 0.65, 1.6)
  sun.position.set(0.6, 6.6, 1.2); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.02
  scene.add(sun, sun.target)
  for (const [x, z, c] of [[-7, -3, '#ff8a4a'], [7, -2, '#5a7aff'], [0, -6, '#ffb060']] as const) { const p = new THREE.PointLight(c, 24, 12, 1.5); p.position.set(x, 3, z); scene.add(p) }
  const wood = canvasTex(512, 512, (g) => {
    for (let i = 0; i < 8; i++) for (let j = -1; j < 2; j++) { const x = j * 320 + ((i * 137) % 320); g.fillStyle = ['#5c3520', '#663b23', '#55301d', '#6e4228'][(i * 3 + j + 4) % 4]; g.fillRect(x, i * 64, 318, 62); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x, i * 64 + 8 + k * 11); g.bezierCurveTo(x + 100, i * 64 + 4 + k * 12, x + 200, i * 64 + 16 + k * 10, x + 318, i * 64 + 8 + k * 11); g.stroke() } g.fillStyle = '#2a160c'; g.fillRect(x + 8, i * 64 + 28, 5, 5); g.fillRect(x + 305, i * 64 + 28, 5, 5) }
  }, true)
  wood.repeat.set(5, 5)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 })); floor.receiveShadow = true
  scene.add(floor)
  const r = new Builder()
  for (let i = -20; i <= 20; i++) r.box(0.66, 5.6, 0.2, ['#5a2f22', '#66372a', '#532a1f'][(i + 60) % 3], [i * 0.67, 2.8, -7.2])
  r.box(28, 0.18, 0.5, '#a8733f', [0, 1.5, -7]).box(28, 0.25, 0.4, '#3a2016', [0, 5.6, -7.1])
  for (const s of [-1, 1]) { r.box(0.3, 6, 22, '#452419', [s * 11, 3, 0]); for (let k = -2; k <= 2; k++) r.box(0.45, 6, 0.45, '#3a2016', [s * 10.7, 3, k * 3.4]) }
  // Quầy rượu và kệ chai
  r.bevel(6.6, 1.25, 0.9, 0.06, '#6a3a22', [0, 0.65, -5.9]).bevel(6.9, 0.14, 1.1, 0.05, '#a8673a', [0, 1.33, -5.9]).box(6.2, 0.1, 0.06, '#d9a63a', [0, 0.35, -5.42])
  for (let i = -3; i <= 3; i++) r.bevel(0.7, 0.8, 0.08, 0.02, '#83502e', [i * 0.9, 0.72, -5.43])
  for (const y of [2.05, 2.75]) r.box(5.4, 0.1, 0.45, '#7a4a2a', [0, y, -6.95])
  // Cửa lật phía phải, ngoài trời hoàng hôn
  const dusk = canvasTex(128, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2a1c4a'); gr.addColorStop(0.55, '#c8486a'); gr.addColorStop(0.8, '#ffb04a'); gr.addColorStop(1, '#5a2a22'); g.fillStyle = gr; g.fillRect(0, 0, 128, 256); g.fillStyle = '#3a1820'; g.beginPath(); g.moveTo(0, 220); g.lineTo(30, 190); g.lineTo(55, 215); g.lineTo(90, 170); g.lineTo(128, 210); g.lineTo(128, 256); g.lineTo(0, 256); g.fill() })
  for (const x of [-6.3, 6.3]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.9), new THREE.MeshBasicMaterial({ map: dusk, toneMapped: false, fog: false })); win.position.set(x, 2, -7.07); scene.add(win)
    r.box(2.1, 0.16, 0.2, '#3a2016', [x, 3.5, -7]).box(0.16, 3, 0.2, '#3a2016', [x - 1.02, 2, -7]).box(0.16, 3, 0.2, '#3a2016', [x + 1.02, 2, -7]).box(2.1, 0.16, 0.2, '#3a2016', [x, 0.55, -7])
    for (const s of [-1, 1]) { r.bevel(0.82, 1.15, 0.09, 0.03, '#8a5230', [x + s * 0.48, 1.45, -6.86], [0, s * 0.22, 0]); for (let k = 0; k < 5; k++) r.box(0.66, 0.06, 0.05, '#5a3320', [x + s * 0.48, 1.05 + k * 0.2, -6.79], [0, s * 0.22, 0]) }
  }
  scene.add(mesh(r.build(), paint({ roughness: 0.82 })))
  const sign = canvasTex(1024, 256, (g) => {
    g.fillStyle = '#2a140c'; g.beginPath(); g.roundRect(6, 6, 1012, 244, 30); g.fill(); g.strokeStyle = '#d9a63a'; g.lineWidth = 12; g.stroke(); g.lineWidth = 3; g.strokeRect(34, 34, 956, 188)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 24; g.fillStyle = '#ffd98a'; g.font = `800 124px ${FONT}`; g.fillText('POKER', 512, 112, 700); g.font = `700 46px ${FONT}`; g.fillText(tr('Quán Ba Lá Bài'), 512, 196, 700)
  })
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, fog: false })); sm.position.set(0, 3.75, -6.9); scene.add(sm)
  const m = vc(), put = (name: string, x: number, y: number, z: number, ry = 0, s = 1, shadow = true, c?: string) => { const o = mesh(c ? tint(parts[name], c) : tint(parts[name]), m, shadow); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o); return o }
  put('table', 0, 0, 0)
  put('piano', -8.3, 0, -3.6, 0.9)
  put('barrel', 7.6, 0, -4.6, 0, 1.1, false); put('barrel', 8.7, 0, -3.5, 1, 0.95, false); put('barrel', 8, 1.2, -4.1, 2, 0.8, false)
  put('cactus', 4.6, 0, -6.2, 0, 1.3, false); put('cactus', -4.6, 0, -6.2, 2, 1.1, false)
  const colors = ['#3f8a68', '#c79a3a', '#8f2438', '#5a6bb0']
  colors.forEach((c, k) => {
    const list: [number, number][] = []
    for (let row = 0; row < 2; row++) for (let i = 0; i < 17; i++) if ((i * 3 + row) % 4 === k) list.push([-2.45 + i * 0.3, 2.1 + row * 0.7])
    const im = new THREE.InstancedMesh(tint(parts.bottle, c), m, list.length), d = new THREE.Object3D()
    list.forEach(([x, y], i) => { d.position.set(x, y, -6.9); d.updateMatrix(); im.setMatrixAt(i, d.matrix) })
    scene.add(im)
  })
  for (const x of [-2.6, -1.9, 1.4, 2.7]) put('mug', x, 1.4, -5.75, x, 1.2, false)
  const felt = canvasTex(1536, 1108, (g) => {
    const gr = g.createRadialGradient(768, 554, 60, 768, 554, 800); gr.addColorStop(0, '#2a8a62'); gr.addColorStop(1, '#155040')
    g.fillStyle = gr; g.fillRect(0, 0, 1536, 1108)
    for (let i = 0; i < 24000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.06)'; g.fillRect(Math.random() * 1536, Math.random() * 1108, 2, 2) }
    g.strokeStyle = 'rgba(255,220,150,.5)'; g.lineWidth = 5; g.beginPath(); g.ellipse(768, 554, 650, 450, 0, 0, 7); g.stroke()
    g.fillStyle = 'rgba(255,230,170,.14)'; g.textAlign = 'center'; g.font = `800 54px ${FONT}`; g.fillText('♠ ♥  POKER  ♣ ♦', 768, 790)
  })
  const fm = new THREE.Mesh(new THREE.CircleGeometry(1, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.96 }))
  fm.scale.set(A * 0.955, 1, B * 0.955); fm.position.y = TOP - 0.01; fm.receiveShadow = true; scene.add(fm)
  const lamp = put('lamp', 0, 7.1, -1.6, 0, 1, false)
  return { lamp, sun }
}

export const W = 0.44, H = 0.62
export interface CardAt { id: string; /** -1: chỉ thấy lưng. */ face: number; p: THREE.Vector3; yaw: number; /** Dựng đứng trên tay (tilt), không thì nằm trên bàn. */ stand?: boolean; up?: boolean; s?: number; roll?: number; dim?: boolean; glow?: boolean; wait?: number }
interface Card { g: THREE.Group; front: THREE.MeshBasicMaterial; back: THREE.MeshBasicMaterial; face: number; want: CardAt; wait: number; gone: number; lit: number; glow: THREE.Mesh }

/** Mỗi lá là hai mặt phẳng; mặt trước chỉ được gắn hình khi bàn thật sự được biết lá đó. */
export class Cards {
  private geo = new THREE.PlaneGeometry(W, H)
  private backGeo = new THREE.PlaneGeometry(W, H).rotateY(Math.PI)
  private glowGeo = new THREE.PlaneGeometry(W * 1.2, H * 1.14)
  private tex = new Map<number, THREE.CanvasTexture>()
  private live = new Map<string, Card>()
  private dead: Card[] = []
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private v = new THREE.Vector3()
  muck = new THREE.Vector3(1.15, TOP + 0.03, -0.82)
  from = new THREE.Vector3(-1.15, TOP + 0.12, -0.82)
  constructor(private scene: THREE.Scene, private onDeal: () => void) {
    document.fonts?.load(`800 60px 'Baloo 2'`).then(() => { for (const [c, t] of this.tex) { this.draw(t.image as HTMLCanvasElement, c); t.needsUpdate = true } }).catch(() => {})
  }
  private draw(cv: HTMLCanvasElement, code: number) {
    const g = cv.getContext('2d')!
    g.clearRect(0, 0, cv.width, cv.height); g.save(); g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, 20); g.clip()
    if (code < 0) drawBack(g, cv.width, cv.height, '#5a1626', '#d9a63a'); else drawCard52(g, cv.width, cv.height, code)
    g.restore()
  }
  private texture(code: number) {
    let t = this.tex.get(code)
    if (!t) {
      const cv = document.createElement('canvas'); cv.width = 192; cv.height = 272
      this.draw(cv, code)
      t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
      this.tex.set(code, t)
    }
    return t
  }
  private make(c: CardAt): Card {
    const mat = (code: number) => new THREE.MeshBasicMaterial({ map: this.texture(code), alphaTest: 0.5, toneMapped: false, fog: false })
    const front = mat(c.face), back = mat(-1), g = new THREE.Group(), glow = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, fog: false }))
    glow.position.z = -0.002; glow.visible = false
    const f = new THREE.Mesh(this.geo, front), b = new THREE.Mesh(this.backGeo, back)
    f.position.z = 0.002; b.position.z = -0.004; f.castShadow = true
    g.add(f, b, glow); this.scene.add(g)
    g.position.copy(this.from); g.rotation.x = Math.PI / 2; g.scale.setScalar(0.6)
    return { g, front, back, face: c.face, want: c, wait: c.wait ?? 0, gone: 0, lit: 1, glow }
  }
  update(list: CardAt[], dt: number) {
    const want = new Set(list.map((c) => c.id))
    for (const [id, c] of this.live) if (!want.has(id)) { this.live.delete(id); this.dead.push(c) }
    for (const at of list) {
      let c = this.live.get(at.id)
      if (!c) this.live.set(at.id, (c = this.make(at)))
      c.want = at
      if (at.face >= 0 && at.face !== c.face) { c.face = at.face; c.front.map = this.texture(at.face) }
      if (c.wait > 0) { c.wait -= dt; c.g.visible = false; if (c.wait <= 0) this.onDeal(); else continue }
      c.g.visible = true
      const g = c.g, far = Math.hypot(at.p.x - g.position.x, at.p.z - g.position.z), k = 1 - Math.exp(-10 * dt)
      g.position.x += (at.p.x - g.position.x) * k; g.position.z += (at.p.z - g.position.z) * k
      if (at.stand) this.q.setFromEuler(this.e.set(-0.25, at.yaw, at.roll ?? 0, 'YXZ'))
      else this.q.setFromEuler(this.e.set(at.up ? -Math.PI / 2 : Math.PI / 2, at.up ? at.yaw : -at.yaw, at.roll ?? 0, 'YXZ'))
      g.quaternion.slerp(this.q, 1 - Math.exp(-9 * dt))
      // Lúc đang lật thì nhấc lá lên cho khỏi cắm xuống mặt bàn
      const tipping = at.stand ? 0 : 1 - Math.abs(this.v.set(0, 0, 1).applyQuaternion(g.quaternion).y)
      g.position.y = damp(g.position.y, at.p.y + Math.min(1, far) * 0.45 + tipping * H * 0.5 * (at.s ?? 1), 16, dt)
      g.scale.setScalar(damp(g.scale.x, at.s ?? 1, 10, dt))
      c.lit = damp(c.lit, at.dim ? 0.42 : 1, 9, dt); c.front.color.setScalar(c.lit); c.back.color.setScalar(c.lit)
      c.glow.visible = !!at.glow
    }
    for (let i = this.dead.length - 1; i >= 0; i--) {
      const c = this.dead[i], g = c.g
      c.gone += dt; c.glow.visible = false; g.visible = true
      g.position.x = damp(g.position.x, this.muck.x, 6, dt); g.position.z = damp(g.position.z, this.muck.z, 6, dt); g.position.y = damp(g.position.y, this.muck.y + 0.1 * Math.max(0, 0.6 - c.gone), 8, dt)
      g.quaternion.slerp(this.q.setFromEuler(this.e.set(Math.PI / 2, c.gone * 3, 0, 'YXZ')), 1 - Math.exp(-7 * dt))
      g.scale.multiplyScalar(Math.exp(-1.6 * dt))
      if (c.gone > 0.85) { this.scene.remove(g); c.front.dispose(); c.back.dispose(); (c.glow.material as THREE.Material).dispose(); this.dead.splice(i, 1) }
    }
  }
}

export const DENOMS: [number, string][] = [[1, '#e9e4da'], [5, '#d8362f'], [25, '#23924a'], [100, '#32303c'], [500, '#7b47d6'], [1000, '#eeae1e'], [5000, '#e2661e'], [25000, '#2a7ad0']]
/** Đổi số tiền ra chip, cố ý giữ lại chút mệnh giá nhỏ để chồng chip nhìn dày. */
export function breakdown(v: number): number[] {
  const out = DENOMS.map(() => 0)
  for (let d = DENOMS.length - 1; d >= 0; d--) {
    const k = Math.max(0, Math.floor(v / DENOMS[d][0]) - (d ? 1 : 0))
    out[d] = k; v -= k * DENOMS[d][0]
  }
  return out
}
/** Chỗ các cột trong một cụm. */
const COL: [number, number][] = [[0, 0], [0.21, 0.02], [-0.21, 0.02], [0.1, 0.2], [-0.11, 0.2], [0.11, -0.18], [-0.1, -0.18], [0.31, 0.2]]
export class Chips {
  private im: THREE.InstancedMesh[]
  private n: number[]
  private d = new THREE.Object3D()
  constructor(scene: THREE.Scene) {
    const m = paint({ roughness: 0.4, metalness: 0.08 })
    this.im = DENOMS.map(([, c]) => { const im = new THREE.InstancedMesh(tint(parts.chip, c), m, 420); im.frustumCulled = false; im.receiveShadow = im.castShadow = true; scene.add(im); return im })
    this.n = DENOMS.map(() => 0)
  }
  begin() { this.n.fill(0) }
  /** Một cụm chip trị giá v tại (x, y, z). loose > 0 là đang bị đẩy, chồng xô lệch. */
  pile(v: number, x: number, y: number, z: number, loose = 0) {
    if (v <= 0) return
    let col = 0
    const b = breakdown(Math.round(v))
    for (let d = DENOMS.length - 1; d >= 0; d--) {
      let k = b[d]
      while (k > 0 && col < COL.length) {
        const h = Math.min(12, k); k -= h
        const [cx, cz] = COL[col++]
        for (let i = 0; i < h && this.n[d] < 420; i++) {
          const j = Math.sin((col * 17 + i) * 12.9898)
          this.d.position.set(x + cx + j * (0.006 + loose * 0.05), y + 0.018 + i * 0.033, z + cz + Math.cos(i * 7 + col) * (0.006 + loose * 0.05))
          this.d.rotation.y = j * 3
          this.d.updateMatrix(); this.im[d].setMatrixAt(this.n[d]++, this.d.matrix)
        }
      }
    }
  }
  end() { this.im.forEach((im, d) => { im.count = this.n[d]; im.instanceMatrix.needsUpdate = true }) }
}
