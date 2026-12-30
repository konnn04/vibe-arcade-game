import { Hero, pets, petNo, POSES } from '@arcade/kit3d'
import * as THREE from 'three'
import { DAB, decode, FILL, SC, STANCE, WHITE, type Dab } from './kit'

const CELL = 0.02, { ceil, floor, max, min, hypot } = Math, V = new THREE.Vector3(), D = {} as Dab
/** Khối bao thân ở tư thế dựng của từng con thú. */
const bound = new Map<number, { lo: THREE.Vector3; n: [number, number, number] }>()
const boundOf = (slot: number) => { const k = petNo(slot); let b = bound.get(k); if (!b) { const q = new THREE.Box3().setFromBufferAttribute(pets[k].geo.attributes.position as THREE.BufferAttribute).expandByScalar(0.03), s = q.getSize(V); bound.set(k, (b = { lo: q.min.clone(), n: [ceil(s.x / CELL), ceil(s.y / CELL), ceil(s.z / CELL)] })) } return b }

/** Con thú khoác lớp sơn. Sơn nằm trong một khối ô nhỏ ở tư thế dựng, nên nét vẽ dính vào thân và đi theo mọi dáng. */
export class Painted {
  hero: Hero; root = new THREE.Group(); private tilt = new THREE.Group(); private data: Uint8Array; private tex: THREE.Data3DTexture; private b: ReturnType<typeof boundOf>; private done = ''; private skin!: THREE.SkinnedMesh; private face: THREE.Object3D | null = null; private still: THREE.Object3D[] = []; private solid: THREE.Mesh | null = null; private solidKey = ''; count = 0; x = 0; y = 0; z = 0; yaw = 0; run = 0
  constructor(public slot: number, color: string, shadow: boolean) {
    this.hero = new Hero(slot, color, { shadow }); this.b = boundOf(slot); const [a, c, d] = this.b.n; this.data = new Uint8Array(a * c * d * 4); this.tex = new THREE.Data3DTexture(this.data, a, c, d); this.tex.format = THREE.RGBAFormat; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.wipe()
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }), U = { uPaint: { value: this.tex }, uLo: { value: this.b.lo }, uSz: { value: new THREE.Vector3(a, c, d).multiplyScalar(CELL) }, uShow: { value: 1 } }; this.show = U.uShow
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler3D uPaint; uniform vec3 uLo, uSz; varying vec3 vRest;').replace('#include <map_fragment>', 'vec4 pv = texture(uPaint, (vRest - uLo) / uSz); diffuseColor.rgb = pow(pv.rgb, vec3(2.2));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.12, pv.a);') }
    m.customProgramCacheKey = () => 'camo-paint'; this.mat = m
    this.hero.root.traverse((o: any) => { if (o.isSkinnedMesh) { this.skin = o; o.material = m; o.layers.enable(1) } if (/^(ear|tail)/.test(o.name)) this.still.push(o) }); this.face = this.hero.head.children.find((o) => (o as THREE.Group).isGroup && o.children.some((c: any) => c.material === pets[petNo(slot)].eyeM)) ?? null
    this.root.add(this.tilt); this.tilt.add(this.hero.root); this.root.scale.setScalar(SC); this.root.rotation.order = 'YXZ'
  }
  mat: THREE.MeshStandardMaterial; show: { value: number }
  private wipe() { const d = this.data; for (let i = 0; i < d.length; i += 4) { d[i] = WHITE >> 16; d[i + 1] = (WHITE >> 8) & 255; d[i + 2] = WHITE & 255; d[i + 3] = 0 } this.tex.needsUpdate = true; this.count = 0 }
  /** Vẽ tới đúng danh sách nét này. upto: chỉ vẽ một phần, để chiếu lại lúc tô. */
  paint(s: string, upto = 1e9) {
    const n = min(s.length / DAB, upto); if (s === this.done && n === this.count) return
    if (this.count > n || (this.count && !(s.length >= this.count * DAB && s.startsWith(this.done.slice(0, this.count * DAB))))) this.wipe()
    // Có đổ màu cả người thì bỏ qua mọi nét trước đó
    let i = this.count; for (let k = n - 1; k > i; k--) if (decode(s, k * DAB, D).r >= FILL - 0.005) { i = k; break }
    if (i === n) { this.done = s; return } for (; i < n; i++) this.dab(decode(s, i * DAB, D)); this.count = n; this.done = s; this.tex.needsUpdate = true
  }
  private dab(p: Dab) {
    const { lo, n: [nx, ny, nz] } = this.b, d = this.data, R = p.c >> 16, G = (p.c >> 8) & 255, B = p.c & 255, g = p.g * 255; if (p.r >= FILL - 0.005) { for (let i = 0; i < d.length; i += 4) { d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = g } return }
    const cx = (p.x - lo.x) / CELL, cy = (p.y - lo.y) / CELL, cz = (p.z - lo.z) / CELL, r = p.r / CELL
    for (let z = max(0, floor(cz - r)); z <= min(nz - 1, ceil(cz + r)); z++) for (let y = max(0, floor(cy - r)); y <= min(ny - 1, ceil(cy + r)); y++) for (let x = max(0, floor(cx - r)); x <= min(nx - 1, ceil(cx + r)); x++) {
      const l = hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz); if (l > r) continue; if (p.dot && ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791) ^ floor(cx * 7)) % 5 > 0) continue
      const w = min(1, (r - l) * 0.8 + 0.25), i = (z * ny + y) * nx * 4 + x * 4; d[i] += (R - d[i]) * w; d[i + 1] += (G - d[i + 1]) * w; d[i + 2] += (B - d[i + 2]) * w; d[i + 3] += (g - d[i + 3]) * w
    }
  }
  /** Đặt vào chỗ nép với một dáng. */
  nest(x: number, y: number, z: number, yaw: number, ps: number, dt: number, fast = 14, go = 0) { const P = STANCE[ps] ?? STANCE[0], t = this.run; this.root.position.set(x, y + Math.abs(Math.sin(t)) * 0.07 * go, z); this.root.rotation.set(0, yaw, Math.sin(t) * 0.12 * go); this.tilt.rotation.set(P.rx, 0, P.rz); this.tilt.position.set(P.dx ?? 0, P.dy, P.dz); let pose = P.pose; if (go && (ps === 0 || ps === 6)) { const r = POSES.run(t, go * 0.8); pose = { ...pose, ll: r.ll, rl: r.rl } } this.hero.set(pose, dt, fast); for (const o of this.still) o.rotation.set(0, 0, 0); if (this.face) this.face.visible = false }
  free() { this.root.rotation.z = 0; this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0); if (this.face) this.face.visible = true }
  set eyes(on: boolean) { if (this.face) this.face.visible = on }
  /** Tia chạm thân ở đâu, trả về điểm ở tư thế dựng. Thân được nướng thành khối đứng yên cho nhanh. */
  hit(ray: THREE.Raycaster, key: string): { p: THREE.Vector3; at: THREE.Vector3; d: number } | null {
    const g = this.skin.geometry, P = g.attributes.position as THREE.BufferAttribute; if (!this.solid || key !== this.solidKey) { this.solidKey = key; this.root.updateMatrixWorld(true); const v = new THREE.Vector3(), out = new Float32Array(P.count * 3); this.skin.skeleton.update(); for (let i = 0; i < P.count; i++) { this.skin.getVertexPosition(i, v).applyMatrix4(this.skin.matrixWorld); out.set([v.x, v.y, v.z], i * 3) } this.solid?.geometry.dispose(); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(out, 3)); q.setIndex(g.index); this.solid = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ side: THREE.FrontSide })) }
    const h = ray.intersectObject(this.solid, false)[0]; if (!h?.face) return null; const S = this.solid.geometry.attributes.position as THREE.BufferAttribute, { a, b, c } = h.face, T = new THREE.Triangle().setFromAttributeAndIndices(S, a, b, c), w = T.getBarycoord(h.point, new THREE.Vector3())!; const p = new THREE.Vector3().addScaledVector(V.fromBufferAttribute(P, a), w.x).addScaledVector(V.fromBufferAttribute(P, b), w.y).addScaledVector(V.fromBufferAttribute(P, c), w.z); return { p, at: h.point.clone(), d: h.distance }
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.solid?.geometry.dispose() }
}

const cv = new Map<HTMLCanvasElement, ImageData>(), C = new THREE.Color(), UV = new THREE.Vector2()
/** Màu gốc của bề mặt tại chỗ tia chạm, chưa tính nắng hay bóng, để tô lên người thì ăn nắng y như tường. */
export function albedo(h: THREE.Intersection): number | null {
  const o = h.object as THREE.Mesh, m = o.material as THREE.MeshStandardMaterial; if (!h.face || !m.color) return null; C.copy(m.color); const q = o.geometry.attributes.color as THREE.BufferAttribute | undefined
  if (q && m.vertexColors) { const P = o.geometry.attributes.position as THREE.BufferAttribute, T = new THREE.Triangle().setFromAttributeAndIndices(P, h.face.a, h.face.b, h.face.c), M = o.matrixWorld.clone(); if ((o as any).isInstancedMesh && h.instanceId !== undefined) { const I = new THREE.Matrix4(); (o as THREE.InstancedMesh).getMatrixAt(h.instanceId, I); M.multiply(I) } const w = T.getBarycoord(h.point.clone().applyMatrix4(M.invert()), new THREE.Vector3()); if (w) { C.r *= q.getX(h.face.a) * w.x + q.getX(h.face.b) * w.y + q.getX(h.face.c) * w.z; C.g *= q.getY(h.face.a) * w.x + q.getY(h.face.b) * w.y + q.getY(h.face.c) * w.z; C.b *= q.getZ(h.face.a) * w.x + q.getZ(h.face.b) * w.y + q.getZ(h.face.c) * w.z } }
  const img = m.map?.image as HTMLCanvasElement | undefined; if (img && h.uv && typeof img.getContext === 'function') { let d = cv.get(img); if (!d) cv.set(img, (d = img.getContext('2d')!.getImageData(0, 0, img.width, img.height))); m.map!.transformUv(UV.copy(h.uv)); let r = 0, g = 0, b = 0; const X = floor(UV.x * d.width), Y = floor(UV.y * d.height); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (((Y + j) % d.height + d.height) % d.height * d.width + ((X + i) % d.width + d.width) % d.width) * 4; r += d.data[k]; g += d.data[k + 1]; b += d.data[k + 2] } const T = new THREE.Color().setRGB(r / 2295, g / 2295, b / 2295, THREE.SRGBColorSpace); C.multiply(T) }
  C.r = min(1, C.r); C.g = min(1, C.g); C.b = min(1, C.b); return C.getHex(THREE.SRGBColorSpace)
}

/** Đo độ ẩn: đứng ở ba góc thoáng cỡ tầm mắt thợ săn, chụp có người và không có người rồi so từng điểm ảnh. */
export class Judge {
  private rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(56, 56)); private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); private buf = [0, 1, 2].map(() => new Uint8Array(56 * 56 * 4)); private white = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  shot(r: THREE.WebGLRenderer, sc: THREE.Scene, who: THREE.Object3D, from: THREE.Vector3, at: THREE.Vector3): number {
    const c = this.cam, old = r.getRenderTarget(), bg = sc.background, auto = r.shadowMap.autoUpdate, shadow = r.shadowMap.needsUpdate, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); c.position.copy(from); c.lookAt(at); c.updateMatrixWorld(); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; c.layers.set(0)
    for (let k = 0; k < 3; k++) { who.visible = k !== 1; if (k === 2) { c.layers.set(1); sc.overrideMaterial = this.white; sc.background = null; r.setClearColor(0, 1) } r.setRenderTarget(this.rt[k]); r.clear(); r.render(sc, c); r.readRenderTargetPixels(this.rt[k], 0, 0, 56, 56, this.buf[k]) }
    sc.overrideMaterial = null; sc.background = bg; r.setClearColor(col, al); r.setRenderTarget(old); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = shadow; who.visible = true
    const [a, b, m] = this.buf; let n = 0, d = 0; for (let i = 0; i < m.length; i += 4) if (m[i] > 100) { n++; const q = (k: number) => Math.sqrt(a[i + k] / 255) - Math.sqrt(b[i + k] / 255); d += min(0.45, hypot(q(0), q(1), q(2)) / 1.4) } return n ? 100 * (1 - min(1, (d / n) * 2.1)) : 100
  }
  dispose() { for (const t of this.rt) t.dispose(); this.white.dispose() }
}
