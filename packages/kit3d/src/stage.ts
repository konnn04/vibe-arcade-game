import { getGfx, onGfx, type Gfx } from '@arcade/sdk'
import * as THREE from 'three'
import { markGloss, Post, wantsPost } from './post'

export interface Rect { x: number; y: number; w: number; h: number }

/** Chia màn hình cho n người, toạ độ tính từ góc trên trái. */
export function splitRects(n: number, W: number, H: number): Rect[] {
  if (n <= 1) return [{ x: 0, y: 0, w: W, h: H }]
  if (n === 2) return W >= H ? [0, 1].map((i) => ({ x: (i * W) / 2, y: 0, w: W / 2, h: H })) : [0, 1].map((i) => ({ x: 0, y: (i * H) / 2, w: W, h: H / 2 }))
  return Array.from({ length: Math.min(n, 4) }, (_, i) => ({ x: ((i % 2) * W) / 2, y: (Math.floor(i / 2) * H) / 2, w: W / 2, h: H / 2 }))
}

export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  /** Lớp HTML phủ lên trên canvas cho HUD. */
  hud = document.createElement('div')
  W = 1
  H = 1
  /** Tỉ lệ màn mà game dựng cảnh theo. Màn vuông hoặc hẹp hơn thì mở rộng góc nhìn để hai bên không bị cắt; 0 là game tự lo. */
  fit = 0
  private dpr: number
  private maxDpr: number
  private baseDpr: number
  private g: Gfx = getGfx()
  private post: Post | null = null
  private shT = 0
  private off = onGfx(() => this.retune())
  private slow = 0
  private fast = 0

  constructor(public el: HTMLElement, o: { maxDpr?: number; shadows?: boolean } = {}) {
    markGloss(this.g.mirror)
    this.renderer = new THREE.WebGLRenderer({ antialias: this.g.aa === 'msaa', powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = o.shadows ?? true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.baseDpr = Math.min(devicePixelRatio || 1, o.maxDpr ?? 1.5)
    this.dpr = this.maxDpr = Math.min(3, this.baseDpr * this.g.scale)
    this.hud.className = 'g-hud'
    Object.assign(this.hud.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' })
    el.append(this.renderer.domElement, this.hud)
    // scripts/covers.mjs mượn cảnh để chụp ảnh bìa với góc máy riêng
    if (new URLSearchParams(location.search).has('dev')) (window as any).__stage = this
    this.resize()
  }
  resize() {
    this.W = this.el.clientWidth || innerWidth
    this.H = this.el.clientHeight || innerHeight
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.W, this.H)
  }
  /** Người chơi vừa đổi cài đặt đồ hoạ. */
  private retune() { this.g = getGfx(); this.dpr = this.maxDpr = Math.min(3, this.baseDpr * this.g.scale); this.slow = this.fast = this.shT = 0; this.scene.traverse((o) => { if (o.userData.sh) o.userData.sh.weak = false }); this.resize() }
  /** Chỉnh bóng đổ theo cài đặt. Đèn có thể được dựng lại giữa trận nên cứ một giây rà một lần. */
  private shade(dt: number) {
    if ((this.shT -= dt) > 0) return
    this.shT = 1; const lv = this.g.shadow
    this.scene.traverse((o: any) => {
      if (!o.isLight || !o.shadow || (!o.castShadow && !o.userData.sh)) return
      const u = (o.userData.sh ??= { w: o.shadow.mapSize.x, h: o.shadow.mapSize.y }), k = lv === 1 ? 0.5 : lv === 3 ? 2 : 1, w = Math.min(4096, u.w * k), h = Math.min(4096, u.h * k)
      if (o.castShadow !== lv > 0 && !u.weak) { o.castShadow = lv > 0; this.renderer.shadowMap.needsUpdate = true }
      if (lv && o.shadow.mapSize.x !== w) { o.shadow.mapSize.set(w, h); o.shadow.map?.dispose(); o.shadow.map = null; this.renderer.shadowMap.needsUpdate = true }
    })
  }
  /** Tự hạ độ phân giải khi máy yếu, nâng lại khi máy rảnh. */
  private adapt(dt: number) {
    if (dt <= 0 || !this.g.adapt) return
    // Khoá 30 hình thì mỗi khung dài là đúng ý người chơi, không phải máy yếu
    if (dt > (this.g.fps ? Math.max(1 / 42, 1.35 / this.g.fps) : 1 / 42)) { this.slow += dt; this.fast = 0 } else { this.fast += dt; this.slow = Math.max(0, this.slow - dt * 0.5) }
    if (this.slow > 1.5 && this.dpr > 0.6) { this.dpr = Math.max(0.6, this.dpr * 0.8); this.slow = 0; this.resize() }
    // Đã hạ hết cỡ mà vẫn chậm thì bỏ bóng đổ, thứ tốn nhất trên điện thoại
    if (this.slow > 3) { this.slow = 0; this.scene.traverse((o: any) => { if (o.isLight && o.castShadow) { o.castShadow = false; o.userData.sh = { w: o.shadow.mapSize.x, h: o.shadow.mapSize.y, weak: true } } }) }
    if (this.fast > 20 && this.dpr < this.maxDpr) { this.dpr = Math.min(this.maxDpr, this.dpr * 1.12); this.fast = 0; this.resize() }
  }
  render(cams: THREE.PerspectiveCamera[], rects: Rect[], dt: number, before?: (i: number) => void) {
    const r = this.renderer
    this.adapt(dt); this.shade(dt || 0.016)
    const zoom = this.fit ? Math.min(1, (this.W / this.H / this.fit) ** 0.85) : 1
    const lens = (i: number) => {
      const c = cams[i], v = rects[i], asp = v.w / v.h
      if (Math.abs(c.aspect - asp) > 1e-3) c.aspect = asp
      if (this.fit) c.zoom = zoom
      c.updateProjectionMatrix()
    }
    if (wantsPost(this.g)) { cams.forEach((_, i) => lens(i)); (this.post ??= new Post(r)).render(this.scene, cams, rects, this.W, this.H, dt, this.g, this.g.aa === 'msaa' ? 4 : 0, before); return }
    if (this.post) { this.post.dispose(); this.post = null; r.setRenderTarget(null) }
    r.setScissorTest(cams.length > 1)
    cams.forEach((c, i) => {
      before?.(i); lens(i)
      const v = rects[i]
      const y = this.H - v.y - v.h
      r.setViewport(v.x, y, v.w, v.h)
      r.setScissor(v.x, y, v.w, v.h)
      r.render(this.scene, c)
    })
  }
  private env: THREE.WebGLRenderTarget | null = null
  /** Phản chiếu bầu trời lên mọi chất liệu, nhờ vậy sơn, kính, kim loại có khối hơn. */
  ambient(top: string, mid: string, low: string, ground: string, k = 0.5) {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), dome = sky(top, mid, low)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ground }))
    floor.position.y = -40
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(70, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 5), toneMapped: false }))
    lamp.position.set(-260, 420, 220)
    s.add(dome, floor, lamp)
    this.env?.dispose()
    this.env = pm.fromScene(s, 0.02, 1, 1000)
    this.scene.environment = this.env.texture
    this.scene.environmentIntensity = k
    pm.dispose()
    for (const m of [dome, floor, lamp]) { m.geometry.dispose(); const q = m.material as THREE.MeshBasicMaterial; q.map?.dispose(); q.dispose() }
  }
  dispose() {
    this.off(); this.post?.dispose()
    this.env?.dispose()
    this.scene.traverse((o: any) => {
      o.geometry?.dispose()
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose()
        m.dispose()
      }
      if (o.isInstancedMesh) o.dispose()
      if (o.shadow?.map) o.shadow.map.dispose()
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
    this.hud.remove()
  }
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export function sky(top: string, mid: string, bottom: string, stars = false) {
  const tex = canvasTex(stars ? 1024 : 16, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512)
    gr.addColorStop(0, top)
    gr.addColorStop(0.42, mid)
    gr.addColorStop(0.52, bottom)
    gr.addColorStop(1, bottom)
    g.fillStyle = gr
    g.fillRect(0, 0, g.canvas.width, 512)
    if (stars) for (let i = 0; i < 420; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`
      g.fillRect(Math.random() * 1024, Math.random() * 230, 1.4, 1.4)
    }
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }))
  m.renderOrder = -10
  // Trời luôn bọc quanh ống kính và nằm trong tầm nhìn xa, nếu không góc rộng sẽ lộ mảng đen
  m.onBeforeRender = (_r, _s, cam) => {
    const k = ((cam as THREE.PerspectiveCamera).far * 0.9) / 900, e = cam.matrixWorld.elements
    m.matrixWorld.makeScale(k, k, k).setPosition(e[12], e[13], e[14])
  }
  m.frustumCulled = false
  return m
}

/** Bảng tên luôn quay về camera. */
export function label(text: string, color: string, size = 1) {
  const t = canvasTex(256, 64, (g) => {
    g.font = "800 38px 'Baloo 2', sans-serif"
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 9
    g.lineJoin = 'round'
    g.strokeStyle = '#1b1530'
    g.strokeText(text, 128, 34, 244)
    g.fillStyle = color
    g.fillText(text, 128, 34, 244)
  })
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false, toneMapped: false }))
  s.scale.set(3.2 * size, 0.8 * size, 1)
  return s
}
