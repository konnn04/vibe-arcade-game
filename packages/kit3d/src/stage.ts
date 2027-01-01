import { rng, getGfx, onGfx, Pace, type Gfx } from '@arcade/sdk'
import * as THREE from 'three'
import { SceneDetail } from './detail'
import { cheapLight, skyLight, Slim } from './lite'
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
  /** Khoảng cách tới điểm cần nét trong cảnh phim; 0 là nét cả khung. Game đặt lại mỗi khung hình. */
  focus = 0
  /** Hướng về phía mặt trời, lấy từ đèn đổ bóng của cảnh. */
  private sun: THREE.Vector3 | null = null
  private dpr: number
  private maxDpr: number
  private baseDpr: number
  private g: Gfx = getGfx()
  private detail = this.g.detail ? new SceneDetail() : null
  private post: Post | null = null
  private shT = 0
  private off = onGfx(() => this.retune())
  /** Mức phóng giao diện đang dùng. */
  zoom = 1
  /** Game tự lo tầm nhìn xa thì tắt, để sương không bị đẩy hai lần. */
  reach = true
  /** Vẽ lại bóng đổ mỗi mấy khung hình. Điện thoại để 3 cho nhẹ, bóng người vẫn chạy theo. */
  beat = 1
  private lag = 1
  private thin = false
  private warm = false
  private slim = this.g.lite ? new Slim() : null
  private tick = 0
  private slow = 0
  private fast = 0

  constructor(public el: HTMLElement, o: { maxDpr?: number; shadows?: boolean } = {}) {
    markGloss(this.g.mirror); cheapLight(this.g.lite)
    this.renderer = new THREE.WebGLRenderer({ antialias: this.g.aa === 'msaa' && !this.g.mirror, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    // Hỏi lỗi shader bắt máy chờ biên dịch xong từng cái một, chỉ cần khi phát triển
    this.renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('dev')
    this.renderer.shadowMap.enabled = (o.shadows ?? true) && !(this.g.lite && !this.g.shadow)
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.baseDpr = Math.min(devicePixelRatio || 1, this.g.lite ? 1 : o.maxDpr ?? 1.5)
    this.dpr = this.maxDpr = Math.min(3, this.baseDpr * this.g.scale)
    this.hud.className = 'g-hud'
    Object.assign(this.hud.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' })
    // Máy hết bộ nhớ đồ hoạ thì trình duyệt giật mất cảnh: có lại thì dựng cảnh mới, tránh mặt bàn đen thui
    this.renderer.domElement.addEventListener('webglcontextrestored', () => { if (!this.gone) dispatchEvent(new Event('gl-back')) })
    el.append(this.renderer.domElement, this.hud)
    // scripts/covers.mjs mượn cảnh để chụp ảnh bìa với góc máy riêng
    if (new URLSearchParams(location.search).has('dev')) (window as any).__stage = this
    this.resize()
  }
  resize() {
    // W, H là cỡ khung giao diện: phóng to 130% thì khung hẹp lại 1,3 lần, nên tên bay theo người vẫn đúng chỗ
    const z = this.zoom = typeof CSS !== 'undefined' && CSS.supports?.('zoom', '1.2') ? this.g.ui : 1, w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight
    this.W = w / z
    this.H = h / z
    this.hud.style.zoom = String(z)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(w, h)
  }
  /** Người chơi vừa đổi cài đặt đồ hoạ. */
  private retune() {
    const prev = this.g
    this.g = getGfx()
    const uiChanged = prev.ui !== this.g.ui
    if (uiChanged) queueMicrotask(() => dispatchEvent(new Event('resize')))
    // Preserve the adaptive resolution when toggling the meter or brightness.
    const quality = prev.scale !== this.g.scale || prev.adapt !== this.g.adapt || prev.shadow !== this.g.shadow
    if (quality) {
      this.dpr = this.maxDpr = Math.min(3, this.baseDpr * this.g.scale)
      this.slow = this.fast = this.shT = 0
      this.lag = 1
      this.scene.traverse((o: any) => { const u = o.userData.sh; if (u?.weak) { u.weak = false; o.shadow.intensity = u.i ?? 1; o.shadow.autoUpdate = true } })
    }
    if (quality || uiChanged) this.resize()
  }
  /** Chỉnh bóng đổ theo cài đặt. Đèn có thể được dựng lại giữa trận nên cứ một giây rà một lần. */
  private shade(dt: number) {
    if ((this.shT -= dt) > 0) return
    this.shT = 1; const lv = this.g.shadow; let sun: any = null
    this.scene.traverse((o: any) => {
      this.detail?.visit(o)
      if (o.isDirectionalLight && !sun) sun = o
      if (!o.isLight || !o.shadow || (!o.castShadow && !o.userData.sh)) return
      const u = (o.userData.sh ??= { w: o.shadow.mapSize.x, h: o.shadow.mapSize.y }), k = lv === 1 ? 0.5 : lv === 3 ? 2 : lv === 4 ? 3 : 1* (this.lag > 1 ? 0.5 : 1), w = Math.min(lv === 4 ? 6144 : 4096, this.renderer.capabilities.maxTextureSize, u.w * k), h = Math.min(lv === 4 ? 8192 : 4096, this.renderer.capabilities.maxTextureSize, u.h * k)
      if (o.castShadow !== lv > 0 && !u.weak) { o.castShadow = lv > 0; this.renderer.shadowMap.needsUpdate = true }
      if (lv && o.shadow.mapSize.x !== w) { o.shadow.mapSize.set(w, h); o.shadow.map?.dispose(); o.shadow.map = null; this.renderer.shadowMap.needsUpdate = true }
      o.shadow.radius = lv === 4 ? 3.4 : 1
    })
    if (sun) (this.sun ??= new THREE.Vector3()).subVectors(sun.position, sun.target.position).normalize(); else this.sun = null
  }
  /** Tự hạ độ phân giải khi máy yếu, nâng lại khi máy rảnh. */
  private adapt(dt: number) {
    if (dt <= 0 || !this.g.adapt) return
    // Khoá 30 hình thì mỗi khung dài là đúng ý người chơi, không phải máy yếu
    if (dt > (this.g.fps ? Math.max(1 / 42, 1.35 / this.g.fps) : 1 / 42)) { this.slow += dt; this.fast = 0 } else { this.fast += dt; this.slow = Math.max(0, this.slow - dt * 0.5) }
    // Nghẽn vì mã chạy chứ không vì điểm ảnh thì hạ độ phân giải chỉ làm mờ hình
    const least = this.g.lite ? 0.45 : 0.6, busy = Pace.cost > dt * 650
    if (this.slow > 1.5 && !busy && this.dpr > least) { this.dpr = Math.max(least, this.dpr * 0.8); this.slow = 0; this.resize() }
    // Đã hạ hết cỡ mà vẫn chậm thì vẽ bóng thưa và thô hơn; vẫn chậm nữa mới bỏ hẳn
    if (this.slow > 3 && this.lag < 4) { this.slow = 0; this.lag *= 2; this.shT = 0 }
    // Bỏ bóng bằng độ đậm 0 chứ không tắt castShadow: tắt thì mọi chất liệu phải biên dịch lại, máy yếu đứng hình cả chục giây
    if (this.slow > 3) { this.slow = 0; this.scene.traverse((o: any) => { if (o.isLight && o.castShadow) { const u = (o.userData.sh ??= { w: o.shadow.mapSize.x, h: o.shadow.mapSize.y }); if (!u.weak) u.i = o.shadow.intensity; u.weak = true; o.shadow.intensity = 0; o.shadow.autoUpdate = o.shadow.needsUpdate = false } }) }
    if (this.fast > 20 && this.dpr < this.maxDpr) { this.dpr = Math.min(this.maxDpr, this.dpr * 1.12); this.fast = 0; this.resize() }
  }
  render(cams: THREE.PerspectiveCamera[], rects: Rect[], dt: number, before?: (i: number) => void) {
    const f = this.scene.fog as (THREE.Fog & THREE.FogExp2) | null, k = this.reach ? Math.max(1, this.g.far) : 1, z = this.zoom
    if (z !== 1) rects = rects.map((v) => ({ ...v, x: v.x * z, y: v.y * z, w: v.w * z, h: v.h * z }))
    if (!f || k === 1) return this.paint(cams, rects, dt, before)
    // Nhìn xa hơn: đẩy sương lùi ra đúng trong lúc vẽ, vì vài game tự đổi sương mỗi khung hình
    const { near, far, density } = f
    if (density !== undefined) f.density = density / k; else { f.near = near * k; f.far = far * k }
    this.paint(cams, rects, dt, before)
    if (density !== undefined) f.density = density; else { f.near = near; f.far = far }
  }
  private paint(cams: THREE.PerspectiveCamera[], rects: Rect[], dt: number, before?: (i: number) => void) {
    const r = this.renderer, W = this.W * this.zoom, H = this.H * this.zoom
    this.adapt(dt); this.shade(dt || 0.016)
    const sm = r.shadowMap, every = (this.g.detail ? 1 : this.beat) * this.lag
    if (every > 1 && (sm.autoUpdate || this.thin)) { this.thin = true; sm.autoUpdate = false; if (this.tick++ % every === 0) sm.needsUpdate = true } else if (this.thin) { this.thin = false; sm.autoUpdate = true }
    const lensZoom = this.fit ? Math.min(1, (this.W / this.H / this.fit) ** 0.85) : 1
    const lens = (i: number) => {
      const c = cams[i], v = rects[i], asp = v.w / v.h
      if (Math.abs(c.aspect - asp) > 1e-3) c.aspect = asp
      if (this.fit) c.zoom = lensZoom
      c.updateProjectionMatrix()
    }
    this.slim?.step(this.scene)
    // Biên dịch sẵn cả những thứ đang ẩn, để lúc nổ súng hay mở cảnh mới không khựng
    if (!this.warm) { this.warm = true; r.compile(this.scene, cams[0]) }
    if (wantsPost(this.g)) { cams.forEach((_, i) => lens(i)); (this.post ??= new Post(r)).render(this.scene, cams, rects, W, H, dt, this.g, this.g.aa === 'msaa' ? 4 : 0, before, this.sun, this.focus); return }
    if (this.post) { this.post.dispose(); this.post = null; r.setRenderTarget(null) }
    r.setScissorTest(cams.length > 1)
    cams.forEach((c, i) => {
      before?.(i); lens(i)
      const v = rects[i]
      const y = H - v.y - v.h
      r.setViewport(v.x, y, v.w, v.h)
      r.setScissor(v.x, y, v.w, v.h)
      r.render(this.scene, c)
    })
  }
  private env: THREE.WebGLRenderTarget | null = null
  private gone = false
  /** Đèn trời thay ảnh phản chiếu ở mức đồ hoạ thấp. */
  glow: THREE.HemisphereLight | null = null
  /** Chiếu cùng ánh trời cho cảnh phụ, như tay cầm súng trước ống kính. */
  lend(s: THREE.Scene, k = 0.5) {
    s.environment = this.scene.environment; s.environmentIntensity = k
    if (this.glow && s.userData.glow !== this.glow) { s.userData.glow = this.glow; s.add(this.glow.clone()) }
  }
  /** Phản chiếu bầu trời lên mọi chất liệu, nhờ vậy sơn, kính, kim loại có khối hơn. */
  ambient(top: string, mid: string, low: string, ground: string, k = 0.5) {
    if (this.g.lite) { if (this.glow) this.scene.remove(this.glow); this.scene.add((this.glow = skyLight(top, mid, low, ground, k))); return }
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), dome = sky(top, mid, low)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ground }))
    floor.position.y = -40
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(70, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 5), toneMapped: false }))
    lamp.position.set(-260, 420, 220)
    s.add(dome, floor, lamp)
    // A broad cool window opposite the warm key reads as a band on curved metal.
    const strip = this.detail ? new THREE.Mesh(new THREE.PlaneGeometry(360, 74),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 2.6, 3.3), toneMapped: false })) : null
    if (strip) {
      strip.position.set(310, 100, -210)
      strip.lookAt(0, 0, 0)
      s.add(strip)
    }
    this.env?.dispose()
    this.env = pm.fromScene(s, 0.02, 1, 1000)
    this.scene.environment = this.env.texture
    this.scene.environmentIntensity = k
    pm.dispose()
    strip?.geometry.dispose(); strip?.material.dispose()
    for (const m of [dome, floor, lamp]) { m.geometry.dispose(); const q = m.material as THREE.MeshBasicMaterial; q.map?.dispose(); q.dispose() }
  }
  dispose() {
    this.off(); this.detail?.dispose(); this.post?.dispose()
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
    this.gone = true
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
  t.anisotropy = getGfx().lite ? 1 : 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export function sky(top: string, mid: string, bottom: string, stars = false) {
  const rich = getGfx().detail
  const tex = canvasTex(rich ? 2048 : stars ? 1024 : 16, rich ? 1024 : 512, (g) => {
    if (rich) g.scale(2, 2)
    const gr = g.createLinearGradient(0, 0, 0, 512)
    gr.addColorStop(0, top)
    gr.addColorStop(0.42, mid)
    gr.addColorStop(0.52, bottom)
    gr.addColorStop(1, bottom)
    g.fillStyle = gr
    g.fillRect(0, 0, g.canvas.width, 512)
    if (rich) {
      // Seamless banks of layered clouds or a band of stars. No global RNG
      // so the gameplay and other procedural scenery don't depend on quality.
      const random = rng(3318)
      const light = new THREE.Color(mid)
      if (stars) {
        for (let i = 0; i < 1550; i++) {
          const x = random()*1024, y = 10 + random()*210, size = .24 + random() ** 5 * .82
          g.globalAlpha = (.24 + random()*.72) * Math.min(1,(222-y)/55)
          g.fillStyle = i%5 ? '#d9efff' : '#ffe1a2'
          g.beginPath(); g.arc(x,y,size,0,Math.PI*2); g.fill()
          if (size > .99) {
            g.globalAlpha *= .45
            g.fillRect(x-.3,y-2.8,.6,5.6); g.fillRect(x-2.8,y-.3,5.6,.6)
          }
        }
      } else {
        const lit = '#' + light.clone().lerp(new THREE.Color(bottom),.44).lerp(new THREE.Color('#fffaee'),.42).getHexString()
        for (let i=0; i<40; i++) {
          const x=random()*1024, y=130+random()*115, w=(12+random()*50)*(1.6-y/230)
          const clouds = Array.from({length:13},(_,j)=>{
            const k = j/6-1
            return { x:x+k*w, y:y+random()*w*.05, h:w*(.07+random()*.22)*(1-.65*k*k) }
          })
          const ramp = g.createLinearGradient(0,y-w*.3,0,y+w*.05)
          ramp.addColorStop(0,lit); ramp.addColorStop(.75,bottom); ramp.addColorStop(1,mid)
          g.globalAlpha=.28+random()*.42; g.fillStyle=ramp
          for (const offset of [-1024,0,1024]) {
            g.beginPath()
            for (const c of clouds) {
              g.moveTo(c.x+offset+2*c.h,c.y)
              g.ellipse(c.x+offset,c.y,2*c.h,c.h,0,Math.PI,2*Math.PI)
            }
            g.fill()
          }
        }
      }
      g.globalAlpha=1
    } else if (stars) for (let i = 0; i < 420; i++) {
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
  const resolution = getGfx().detail ? 2 : 1
  const t = canvasTex(256*resolution, 64*resolution, (g) => {
    g.scale(resolution, resolution)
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
