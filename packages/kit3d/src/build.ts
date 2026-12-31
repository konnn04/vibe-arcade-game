import { getGfx } from '@arcade/sdk'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type V3 = [number, number, number]
interface Place { at?: V3; rot?: V3; scale?: V3 | number }

/** Ghép nhiều khối có màu thành một geometry duy nhất, để mỗi mẫu chỉ tốn một lần vẽ. */
export class Builder {
  private parts: THREE.BufferGeometry[] = []
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}) {
    let n = g.index ? g.toNonIndexed() : g.clone()
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k)
    const s = typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : (p.scale ?? [1, 1, 1])
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(p.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(s[0], s[1], s[2]))
    n = n.applyMatrix4(m)
    const c = new THREE.Color(color)
    const a = new Float32Array(n.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3))
    this.parts.push(n)
    g.dispose()
    return this
  }
  box(w: number, h: number, d: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) {
    // Only bevel substantial props. Leave thin trim, floor tiles and distant
    // scenery inexpensive, and keep the original outer dimensions.
    const min = Math.min(w, h, d), max = Math.max(w, h, d)
    const bevel = getGfx().detail && min >= .15 && max <= 12 && max < min * 12 && w*h*d >= .06
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 1, Math.min(.08, .1*min, .025*max)) : new THREE.BoxGeometry(w, h, d)
    return this.add(geo, c, { at, rot })
  }
  /** Hộp vát cạnh, bắt sáng đẹp hơn hộp thường. */
  bevel(w: number, h: number, d: number, r: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) {
    const s = new THREE.Shape()
    const x = w / 2 - r
    const y = h / 2 - r
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 })
    g.translate(0, 0, -(d - 2 * r) / 2)
    return this.add(g, c, { at, rot })
  }
  cyl(r1: number, r2: number, h: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3, seg = 14) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, { at, rot }) }
  cone(r: number, h: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3, seg = 10) { return this.add(new THREE.ConeGeometry(r, h, seg), c, { at, rot }) }
  ball(r: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], scale?: V3, seg = 16) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), c, { at, scale }) }
  torus(r: number, t: number, c: THREE.ColorRepresentation, at: V3 = [0, 0, 0], rot?: V3) { return this.add(new THREE.TorusGeometry(r, t, 8, 20), c, { at, rot }) }
  build() {
    const g = mergeGeometries(this.parts)!
    this.parts.forEach((p) => p.dispose())
    this.parts = []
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
