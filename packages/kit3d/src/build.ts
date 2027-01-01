import { getGfx } from '@arcade/sdk'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as THREE from 'three'

type V3 = [number, number, number]
interface Place { at?: V3; rot?: V3; scale?: V3 | number }

/** Khối bo cạnh mẫu: pháp tuyến và góc phần tám của từng đỉnh, mọi cỡ hộp đều suy ra từ đây. */
let round: { n: Float32Array; s: Float32Array } | null = null
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color()

/** Ghép nhiều khối có màu thành một geometry duy nhất, để mỗi mẫu chỉ tốn một lần vẽ. */
export class Builder {
  // Ghi thẳng vào mảng số: dựng cả hòn đảo có hàng chục nghìn khối, tạo geometry cho từng khối thì TV đứng mấy phút
  private pos: Float32Array[] = []
  private nor: Float32Array[] = []
  private col: Float32Array[] = []
  private put(p: Float32Array, n: Float32Array, color: THREE.ColorRepresentation, at?: V3, rot?: V3, scale?: V3 | number) {
    const s = typeof scale === 'number' ? [scale, scale, scale] : (scale ?? [1, 1, 1])
    M.compose(P.set(...(at ?? [0, 0, 0])), Q.setFromEuler(E.set(...(rot ?? [0, 0, 0]))), S.set(s[0], s[1], s[2])); N.getNormalMatrix(M); C.set(color)
    const e = M.elements, k = N.elements, c = new Float32Array(p.length), r = C.r, g = C.g, b = C.b
    for (let i = 0; i < p.length; i += 3) {
      let x = p[i], y = p[i + 1], z = p[i + 2]
      p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
      x = n[i]; y = n[i + 1]; z = n[i + 2]
      const a = k[0] * x + k[3] * y + k[6] * z, d = k[1] * x + k[4] * y + k[7] * z, f = k[2] * x + k[5] * y + k[8] * z, l = Math.sqrt(a * a + d * d + f * f) || 1
      n[i] = a / l; n[i + 1] = d / l; n[i + 2] = f / l
      c[i] = r; c[i + 1] = g; c[i + 2] = b
    }
    this.pos.push(p); this.nor.push(n); this.col.push(c)
    return this
  }
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}) {
    const a = g.attributes.position, b = g.attributes.normal, ix = g.index, m = ix ? ix.count : a.count, x = new Float32Array(m * 3), n = new Float32Array(m * 3)
    for (let i = 0, j = 0; i < m; i++, j += 3) { const v = ix ? ix.getX(i) : i; x[j] = a.getX(v); x[j + 1] = a.getY(v); x[j + 2] = a.getZ(v); n[j] = b.getX(v); n[j + 1] = b.getY(v); n[j + 2] = b.getZ(v) }
    g.dispose()
    return this.put(x, n, color, p.at, p.rot, p.scale)
  }
  /** Hộp bo cạnh bán kính r. Mức đồ hoạ thấp thì là hộp thường, ít hơn 9 lần số tam giác. */
  soft(w: number, h: number, d: number, r: number, c: THREE.ColorRepresentation, at?: V3, rot?: V3) {
    if (getGfx().lite) return this.add(new THREE.BoxGeometry(w, h, d), c, { at, rot })
    if (!round) { const g = new RoundedBoxGeometry(2, 2, 2, 1, 0.5), p = g.attributes.position.array as Float32Array; round = { n: Float32Array.from(g.attributes.normal.array), s: Float32Array.from(p, Math.sign) }; g.dispose() }
    r = Math.min(r, w / 2, h / 2, d / 2)
    const { n, s } = round, p = new Float32Array(n.length), x = w / 2 - r, y = h / 2 - r, z = d / 2 - r
    for (let i = 0; i < p.length; i += 3) { p[i] = x * s[i] + n[i] * r; p[i + 1] = y * s[i + 1] + n[i + 1] * r; p[i + 2] = z * s[i + 2] + n[i + 2] * r }
    return this.put(p, n.slice(), c, at, rot)
  }
  box(w: number, h: number, d: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) {
    // Only bevel substantial props. Leave thin trim, floor tiles and distant
    // scenery inexpensive, and keep the original outer dimensions.
    const min = Math.min(w, h, d), max = Math.max(w, h, d)
    const bevel = getGfx().detail && min >= .15 && max <= 12 && max < min * 12 && w*h*d >= .06
    return bevel ? this.soft(w, h, d, Math.min(.08, .1*min, .025*max), c, at, rot) : this.add(new THREE.BoxGeometry(w, h, d), c, { at, rot })
  }
  /** Hộp vát cạnh, bắt sáng đẹp hơn hộp thường. */
  bevel(w: number, h: number, d: number, r: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) {
    if (getGfx().lite) return this.add(new THREE.BoxGeometry(w, h, d), c, { at, rot })
    const s = new THREE.Shape()
    const x = w / 2 - r
    const y = h / 2 - r
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 })
    g.translate(0, 0, -(d - 2 * r) / 2)
    return this.add(g, c, { at, rot })
  }
  cyl(r1: number, r2: number, h: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3, seg = 14) { if (getGfx().lite && seg > 10) seg = Math.max(8, seg >> 1); return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, { at, rot }) }
  cone(r: number, h: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3, seg = 10) { return this.add(new THREE.ConeGeometry(r, h, seg), c, { at, rot }) }
  ball(r: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], scale?: V3, seg = 16) { if (getGfx().lite && seg > 8) seg = Math.max(8, seg >> 1); return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), c, { at, scale }) }
  torus(r: number, t: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) { return this.add(new THREE.TorusGeometry(r, t, getGfx().lite ? 5 : 8, getGfx().lite ? 14 : 20), c, { at, rot }) }
  build() {
    const g = new THREE.BufferGeometry(), all = (l: Float32Array[]) => { let n = 0; for (const a of l) n += a.length; const o = new Float32Array(n); n = 0; for (const a of l) { o.set(a, n); n += a.length } return new THREE.BufferAttribute(o, 3) }
    g.setAttribute('position', all(this.pos)); g.setAttribute('normal', all(this.nor)); g.setAttribute('color', all(this.col))
    this.pos = []; this.nor = []; this.col = []
    return g
  }
}
export const paint = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, ...o })

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
  const o = new THREE.Mesh(g, m)
  o.castShadow = shadow
  o.receiveShadow = shadow
  return o
}
/** Đặt hàng loạt bản sao của một mẫu. */
export function scatter(g: THREE.BufferGeometry, m: THREE.Material, list: { x: number; y: number; z: number; s?: number; r?: number }[], shadow = true) {
  const im = new THREE.InstancedMesh(g, m, Math.max(list.length, 1))
  im.count = list.length
  const d = new THREE.Object3D()
  list.forEach((p, i) => {
    d.position.set(p.x, p.y, p.z)
    d.rotation.set(0, p.r ?? 0, 0)
    d.scale.setScalar(p.s ?? 1)
    d.updateMatrix()
    im.setMatrixAt(i, d.matrix)
  })
  im.castShadow = im.receiveShadow = shadow
  im.computeBoundingSphere()
  return im
}
let blobTex: THREE.Texture | null = null
/** Bóng tròn giả dưới chân vật di chuyển, rẻ hơn bóng thật khi chia màn hình. */
export function blobShadow(r: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31)
  gr.addColorStop(0, 'rgba(0,0,0,.6)')
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 64)
  blobTex = new THREE.CanvasTexture(c)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  m.renderOrder = 1
  return m
}
