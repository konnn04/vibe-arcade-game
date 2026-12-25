import * as THREE from 'three'

export interface Emit {
  x: number; y: number; z: number
  vx?: number; vy?: number; vz?: number
  /** Độ toả ngẫu nhiên của vận tốc. */
  spread?: number
  color: THREE.ColorRepresentation
  size?: number
  grow?: number
  life?: number
  gravity?: number
  drag?: number
  /** 1 = phát sáng cộng màu, 0 = khói/bụi đặc. */
  glow?: number
  n?: number
}

/** Một hồ hạt dùng chung, một lần vẽ cho mọi loại hạt. */
export class Particles {
  points: THREE.Points
  private pos: Float32Array
  private col: Float32Array
  private dat: Float32Array
  private vel: Float32Array
  private ext: Float32Array // life, maxLife, gravity, drag
  private siz: Float32Array // size, grow
  private head = 0
  private tmp = new THREE.Color()
  constructor(private max = 1400) {
    this.pos = new Float32Array(max * 3)
    this.col = new Float32Array(max * 3)
    this.dat = new Float32Array(max * 3) // size, alpha, glow
    this.vel = new Float32Array(max * 3)
    this.ext = new Float32Array(max * 4)
    this.siz = new Float32Array(max * 2)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 3).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { h: { value: 600 } },
      vertexShader: `attribute vec3 tint; attribute vec3 dat; varying vec3 vC; varying vec2 vD; uniform float h;
        void main(){ vC=tint; vD=dat.yz; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p;
        gl_PointSize = dat.y<=0. ? 0. : clamp(dat.x*h*projectionMatrix[1][1]*.5/max(.1,-p.z), 0., 420.); }`,
      fragmentShader: `varying vec3 vC; varying vec2 vD;
        void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.25,d)*vD.x; if(a<.01) discard;
        gl_FragColor=vec4(vC*a*(1.+vD.y*.8), a*(1.-vD.y)); 
        #include <colorspace_fragment>
        }`,
    })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 5
    const v = new THREE.Vector4()
    this.points.onBeforeRender = (r) => { r.getCurrentViewport(v); m.uniforms.h.value = v.w; m.uniformsNeedUpdate = true }
  }
  emit(e: Emit) {
    this.tmp.set(e.color)
    const s = e.spread ?? 0
    for (let k = 0; k < (e.n ?? 1); k++) {
      const i = this.head
      this.head = (i + 1) % this.max
      const r = () => (Math.random() - 0.5) * 2 * s
      this.pos.set([e.x, e.y, e.z], i * 3)
      this.vel.set([(e.vx ?? 0) + r(), (e.vy ?? 0) + r(), (e.vz ?? 0) + r()], i * 3)
      this.col.set([this.tmp.r, this.tmp.g, this.tmp.b], i * 3)
      const life = (e.life ?? 0.6) * (0.7 + Math.random() * 0.6)
      this.ext.set([life, life, e.gravity ?? 0, e.drag ?? 1], i * 4)
      this.siz.set([(e.size ?? 0.4) * (0.7 + Math.random() * 0.6), e.grow ?? 0], i * 2)
      this.dat[i * 3 + 2] = e.glow ?? 0
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.max; i++) {
      const j = i * 4
      if (this.ext[j] <= 0) { this.dat[i * 3 + 1] = 0; continue }
      this.ext[j] -= dt
      const k = i * 3
      const d = Math.exp(-this.ext[j + 3] * dt)
      this.vel[k] *= d
      this.vel[k + 1] = this.vel[k + 1] * d - this.ext[j + 2] * dt
      this.vel[k + 2] *= d
      this.pos[k] += this.vel[k] * dt
      this.pos[k + 1] += this.vel[k + 1] * dt
      this.pos[k + 2] += this.vel[k + 2] * dt
      const q = Math.max(0, this.ext[j] / this.ext[j + 1])
      this.dat[k] = this.siz[i * 2] + this.siz[i * 2 + 1] * (1 - q)
      this.dat[k + 1] = q > 0 ? Math.min(1, q * 1.8) : 0
    }
    const a = this.points.geometry.attributes
    a.position.needsUpdate = a.tint.needsUpdate = a.dat.needsUpdate = true
  }
  boom(x: number, y: number, z: number, s = 1) {
    this.emit({ x, y, z, n: 26, spread: 9 * s, color: '#ffb03a', size: 1.1 * s, life: 0.45, glow: 0.9, drag: 4 })
    this.emit({ x, y, z, n: 14, spread: 5 * s, vy: 3, color: '#ff5a2a', size: 1.6 * s, life: 0.6, glow: 0.7, drag: 3 })
    this.emit({ x, y, z, n: 16, spread: 3 * s, vy: 2.5, color: '#4a4450', size: 1.4 * s, grow: 2.4 * s, life: 1.3, drag: 2 })
    this.emit({ x, y, z, n: 18, spread: 13 * s, vy: 5, color: '#ffe9a8', size: 0.2 * s, life: 0.8, glow: 1, gravity: 16, drag: 0.6 })
  }
}
