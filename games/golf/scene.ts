/** Dựng cảnh một lỗ: sân, thành, nước, vật cản chuyển động và cảnh quanh. Toạ độ luật (x, y, z) thành three (x, z, -y). */
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import { rng } from '@arcade/sdk'
import * as THREE from 'three'
import { CELL, CUP, WALL, type Hole, type Obj } from './geo'
import { geo } from './models'
import { boatAt, cannonAim, gateUp, slideAt, walkerAt } from './physics'

const { sin, cos, min, max, hypot, PI, floor, atan2 } = Math
export interface Theme {
  sky: [string, string, string]; grass: [string, string]; rail: [string, string]; side: string; under: string; base: number
  water: boolean; sun: string; si: number; hi: number; hg: string; night?: boolean; wood: [string, string]
  /** Cảnh rải quanh sân: tên mẫu, mật độ, cao hay thấp. */
  decor: [name: string, w: number, tall: boolean, scale: number][]
}
export const THEMES: Record<string, Theme> = {
  river: { sky: ['#4aa8e4', '#bfe6f4', '#eaf6e4'], grass: ['#57b24a', '#4ea642'], wood: ['#c08a52', '#ac7a46'], rail: ['#8a5a34', '#e8c88a'], side: '#7a5232', under: '#3f9a9a', base: -0.55, water: true, sun: '#fff1d8', si: 2.4, hi: 1.2, hg: '#7aa870', decor: [['palm', 5, true, 1], ['palm2', 4, true, 1], ['banana', 5, true, 1], ['stilt', 1.4, true, 1.1], ['stilt2', 1.2, true, 1.1], ['ghe', 1.6, false, 1], ['lotusPad', 9, false, 1], ['duck', 1, false, 1]] },
  hills: { sky: ['#5c9ee0', '#c8dcf0', '#f4ead8'], grass: ['#6cbc48', '#5fae3e'], wood: ['#b89060', '#a67e52'], rail: ['#8a8078', '#ded6c4'], side: '#9a6a42', under: '#5f9a48', base: -1.3, water: false, sun: '#fff0d0', si: 2.6, hi: 1.15, hg: '#88a060', decor: [['tea', 34, false, 1.2], ['pine', 8, true, 1.3], ['rock', 4, false, 1.4], ['mill', 0.4, true, 1.2], ['stilt', 0.5, true, 1]] },
  town: { sky: ['#30447a', '#c87a8a', '#ffc890'], grass: ['#b8a890', '#aa9a84'], wood: ['#c87a52', '#b46a46'], rail: ['#8a3a2a', '#e8b070'], side: '#8a6a58', under: '#54485a', base: -2.2, water: false, sun: '#ffd0a0', si: 2.3, hi: 1.15, hg: '#8a6a78', decor: [['house', 6, true, 1.15], ['house2', 4, true, 1.15], ['jar', 3, false, 1], ['chimney', 2, false, 1], ['lantern', 3, false, 1.2], ['mai', 1, true, 0.9], ['cat', 0.8, false, 1]] },
  fair: { sky: ['#0a0a2a', '#2a1a50', '#6a2a5a'], grass: ['#44c896', '#3ab88a'], wood: ['#e0684a', '#cc5a40'], rail: ['#d8402e', '#ffd04a'], side: '#8a3a62', under: '#3c2c5c', base: -0.8, water: false, sun: '#ffe0c8', si: 2, hi: 2.1, hg: '#b06a7a', night: true, decor: [['stall', 4, true, 1.1], ['mai', 3, true, 1], ['lantern', 9, false, 1.6], ['drum', 1.5, false, 1.1], ['candy', 2, false, 1.6], ['jar', 1, false, 1], ['lion', 0.4, false, 1]] },
}
export const v3 = (x: number, y: number, z: number, out = new THREE.Vector3()) => out.set(x, z, -y)
/** Góc hướng của luật (0 là tới trước) thành góc quay quanh trục đứng của mẫu có mặt trước +Z. */
export const yawOf = (a: number) => PI - a

export interface Built { g: THREE.Group; update(t: number, dt: number): void; bump(i: number): void; flag: THREE.Group }

export function buildScene(scene: THREE.Scene, h: Hole, theme: string, seed: number, yaw: number): Built {
  const T = THEMES[theme] ?? THEMES.river, g = new THREE.Group(), M = paint({ roughness: 0.78 }), anim: ((t: number, dt: number) => void)[] = [], bumps = new Map<number, number>()
  const d = h.def, col = new THREE.Color()
  // Sân: các ô lưới cắt theo viền
  const pos: number[] = [], clr: number[] = [], nor: number[] = []
  const tri = (a: number[], b: number[], c: number[], color: string, k = 1) => {
    col.set(color).multiplyScalar(k)
    const A = v3(a[0], a[1], a[2]), B = v3(b[0], b[1], b[2]), C = v3(c[0], c[1], c[2]), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize()
    for (const p of [A, B, C]) { pos.push(p.x, p.y, p.z); clr.push(col.r, col.g, col.b); nor.push(n.x, n.y, n.z) }
  }
  const narrow = (x: number, y: number) => { let wood = false; for (const s of d.f) if (!s.cut && s.k === 'path' && s.w < 1.3) { for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], ex = b[0] - a[0], ey = b[1] - a[1], k = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); if (hypot(x - a[0] - ex * k, y - a[1] - ey * k) < s.w / 2) { wood = true; break } } } else if (!s.cut && wood) { const q = s.k === 'disc' ? hypot(x - s.x, y - s.y) - s.r : s.k === 'box' ? max(Math.abs(x - s.x) - s.w / 2, Math.abs(y - s.y) - s.d / 2) : 1; if (q < 0) wood = false; else if (s.k === 'path') { for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], ex = b[0] - a[0], ey = b[1] - a[1], k = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); if (hypot(x - a[0] - ex * k, y - a[1] - ey * k) < s.w / 2) wood = false } } } return wood }
  const colorAt = (x: number, y: number, z: number): string => {
    if (h.zone(x, y, 'water')) return '#3aa8c8'
    if (h.zone(x, y, 'boost')) { const q = h.zone(x, y, 'boost')!; return (((x * q.dx! + y * q.dy!) / hypot(q.dx!, q.dy!)) * 2.5 + Math.abs(x - d.tee[0]) * 1.5) % 1 < 0.5 ? '#ffb020' : '#ff7a1a' }
    if (h.zone(x, y, 'sand')) return (floor(x * 8) + floor(y * 8)) % 3 ? '#ecd28a' : '#e2c478'
    if (h.zone(x, y, 'mud')) return '#6e4a30'
    if (h.zone(x, y, 'ice')) return (floor((x + y) * 1.4) & 1) ? '#c4eafc' : '#d8f4ff'
    if (h.zone(x, y, 'flow')) return theme === 'fair' ? '#4a4466' : '#3f93b8'
    const c = (floor(x * 1.25 + 100) + floor(y * 1.25 + 100)) & 1
    if (narrow(x, y)) return T.wood[floor((x + y) * 3.3 + 200) & 1]
    // Cao thì sáng hơn một chút cho dễ đọc địa hình
    col.set(T.grass[c]).multiplyScalar(1 + max(-0.12, min(0.22, z * 0.16)))
    return '#' + col.getHexString()
  }
  const W = h.nx + 1, edges: number[][][] = []
  for (let j = 0; j < h.ny; j++) for (let i = 0; i < h.nx; i++) {
    const vals = [h.sdfv[j * W + i], h.sdfv[j * W + i + 1], h.sdfv[(j + 1) * W + i + 1], h.sdfv[(j + 1) * W + i]]
    if (vals.every((v) => v > 0)) continue
    const x = h.x0 + i * CELL, y = h.y0 + j * CELL, at = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL]]
    const poly: number[][] = [], cross: number[][] = []
    const ins = (px: number, py: number, qx: number, qy: number) => [px, py, h.height(px + (qx - px) * 0.02, py + (qy - py) * 0.02)]
    for (let k = 0; k < 4; k++) {
      const a = vals[k], b = vals[(k + 1) % 4], p = at[k], q = at[(k + 1) % 4]
      if (a < 0) poly.push(ins(p[0], p[1], x + CELL / 2, y + CELL / 2))
      if (a < 0 !== b < 0) { const t = a / (a - b), m = ins(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, x + CELL / 2, y + CELL / 2); poly.push(m); cross.push(m) }
    }
    if (poly.length < 3) continue
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, cz = h.height(cx, cy), c = colorAt(cx, cy, cz)
    for (let k = 1; k + 1 < poly.length; k++) tri(poly[0], poly[k], poly[k + 1], c)
    for (let k = 0; k + 1 < cross.length; k += 2) edges.push([cross[k], cross[k + 1], [cx, cy, cz]])
  }
  // Vách bên dưới viền sân
  for (const [a, b, c] of edges) {
    let p = a, q = b
    // Cho mặt vách quay ra ngoài
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [p, q] = [b, a]
    const low = T.base - (T.water ? 0.3 : 0)
    tri(p, [p[0], p[1], low], [q[0], q[1], low], T.side); tri(p, [q[0], q[1], low], q, T.side)
    tri([p[0], p[1], p[2] - 0.01], [p[0], p[1], p[2] - 0.12], [q[0], q[1], q[2] - 0.12], T.side, 1.5); tri([p[0], p[1], p[2] - 0.01], [q[0], q[1], q[2] - 0.12], [q[0], q[1], q[2] - 0.01], T.side, 1.5)
  }
  const ground = new THREE.BufferGeometry()
  ground.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ground.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3)); ground.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }))
  gm.receiveShadow = true; g.add(gm)
  // Thành: một khúc hộp cho mỗi đoạn viền, có nắp sáng màu
  const rb = new Builder().box(1, WALL * 0.72, 0.13, T.rail[0], [0, WALL * 0.3, 0]).box(1, 0.07, 0.17, T.rail[1], [0, WALL * 0.7, 0]).build()
  const rails = new THREE.InstancedMesh(rb, M, max(1, h.segs.length)), o3 = new THREE.Object3D()
  rails.count = h.segs.length
  h.segs.forEach((s, i) => {
    const l = hypot(s.x2 - s.x1, s.y2 - s.y1), out = s.post ? 0 : 0.055
    v3((s.x1 + s.x2) / 2 - s.nx * out, (s.y1 + s.y2) / 2 - s.ny * out, s.z, o3.position)
    o3.rotation.set(0, atan2(s.y2 - s.y1, s.x2 - s.x1), 0); o3.scale.set(l + (s.post ? 0.12 : 0.05), 1, s.post ? 1.4 : 1); o3.updateMatrix(); rails.setMatrixAt(i, o3.matrix)
  })
  rails.castShadow = rails.receiveShadow = true; g.add(rails)
  // Cột đèn nhỏ trên thành ở hội chợ
  if (T.night) {
    const lamps = h.segs.filter((_, i) => !(i % 11)).map((s) => ({ x: s.x1 - s.nx * 0.06, y: s.z + 0.32, z: -(s.y1 - s.ny * 0.06) }))
    for (const [c, k] of [['#ffd04a', 0], ['#ff5a8a', 1], ['#4ae0ff', 2]] as const) g.add(scatter(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), lamps.filter((_, i) => i % 3 === k), false))
  }

  // Mặt nước hoặc đất bên dưới
  const size = 90, mx = (h.x0 + h.x1) / 2, my = (h.y0 + h.y1) / 2
  const floorTex = canvasTex(256, 256, (c) => {
    const r = rng(5)
    c.fillStyle = T.under; c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 260; i++) {
      const x = r() * 256, y = r() * 256
      c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,20,40,.1)'
      if (T.water) c.fillRect(x, y, 10 + r() * 30, 1.6)
      else if (theme === 'town') c.fillRect(floor(x / 32) * 32 + 1, floor(y / 24) * 24 + 1, 29, 21)
      else { c.beginPath(); c.arc(x, y, 2 + r() * 9, 0, 7); c.fill() }
    }
  }, true)
  floorTex.repeat.set(14, 14)
  const under = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: T.water ? 0.35 : 0.95, metalness: T.water ? 0.1 : 0 }))
  v3(mx, my, T.base, under.position); under.receiveShadow = true; g.add(under)
  if (T.water) anim.push((t) => floorTex.offset.set(sin(t * 0.3) * 0.02 + t * 0.006, t * 0.004))

  // Mũi tên chỉ dòng chảy và gió
  const arrowTex = canvasTex(64, 64, (c) => { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(18, 40); c.lineTo(32, 22); c.lineTo(46, 40); c.stroke() })
  for (const z of d.z ?? []) {
    if (z.k !== 'flow' && z.k !== 'wind' && z.k !== 'boost' && z.k !== 'jump') continue
    const s = z.s, cx = s.k === 'path' ? s.p[0][0] : s.x, cy = s.k === 'path' ? s.p[0][1] : s.y, w = s.k === 'box' ? s.w : s.k === 'disc' ? s.r * 1.6 : 2, dp = s.k === 'box' ? s.d : s.k === 'disc' ? s.r * 1.6 : 2
    const vx = z.k === 'jump' ? 0 : z.dx ?? 0, vy = z.k === 'jump' ? 1 : z.dy ?? 0, l = hypot(vx, vy) || 1, list: THREE.Mesh[] = []
    const am = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false, opacity: z.k === 'wind' ? 0.55 : 0.8 })
    for (let i = 0; i < max(2, floor(w / 1.2)); i++) for (let j = 0; j < max(1, floor(dp / 1.2)); j++) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55).rotateX(-PI / 2), am)
      q.userData = { x: cx - w / 2 + ((i + 0.5) * w) / max(2, floor(w / 1.2)), y: cy - dp / 2 + ((j + 0.5) * dp) / max(1, floor(dp / 1.2)) }
      q.rotation.y = -atan2(vx, vy); g.add(q); list.push(q)
    }
    anim.push((t) => {
      const k = (t * (z.k === 'boost' ? 2 : l * 0.6)) % 1.2
      for (const q of list) {
        let x = q.userData.x + (vx / l) * (k - 0.6), y = q.userData.y + (vy / l) * (k - 0.6)
        q.visible = z.k === 'wind' || h.sdf(x, y) < -0.1
        v3(x, y, h.height(x, y) + (z.k === 'wind' ? 0.5 : 0.03), q.position)
      }
    })
  }

  // Bệ phát bóng và lỗ
  const tee = mesh(new Builder().box(1.6, 0.03, 0.9, '#2a6a4a').box(0.12, 0.08, 0.12, '#ffffff', [-0.72, 0.05, 0]).box(0.12, 0.08, 0.12, '#ffffff', [0.72, 0.05, 0]).build(), M)
  v3(d.tee[0], d.tee[1] - 0.15, h.teeH + 0.012, tee.position); g.add(tee)
  const cup = new THREE.Group()
  const hole = new THREE.Mesh(new THREE.CircleGeometry(CUP * 0.92, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0810' }))
  hole.position.y = 0.022
  const rim = new THREE.Mesh(new THREE.RingGeometry(CUP * 0.9, CUP * 1.12, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }))
  rim.position.y = 0.024
  cup.add(hole, rim)
  for (const q of [hole, rim]) { const m = q.material as THREE.MeshBasicMaterial; m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3 }
  const flag = new THREE.Group()
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), new THREE.MeshStandardMaterial({ color: '#f4ecd8', transparent: true }))
  pole.position.y = 0.85
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.42, 6, 1), new THREE.MeshBasicMaterial({ color: '#ff3a30', side: THREE.DoubleSide, transparent: true, toneMapped: false }))
  cloth.position.set(0.35, 1.47, 0)
  flag.add(pole, cloth); cup.add(flag)
  v3(d.cup[0], d.cup[1], h.cupH, cup.position); g.add(cup)
  anim.push((t) => { const p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin(t * 5 + p.getX(i) * 8) * 0.06 * (p.getX(i) + 0.33)); p.needsUpdate = true })

  // Vật cản
  const put = (name: string, x: number, y: number, z = h.height(x, y), s = 1) => { const q = mesh(geo(name, '#e8503a'), M); v3(x, y, z, q.position); q.scale.setScalar(s); g.add(q); return q }
  d.o?.forEach((o: Obj, idx) => {
    if (o.k === 'bumper') {
      const look = o.look ?? 'drum', wide: Record<string, number> = { drum: 0.4, melon: 0.34, jar: 0.31, pot: 0.36, candy: 0.3, ice: 0.32, tea: 0.33 }, s = o.r / (wide[look] ?? 0.35), q = put(look, o.x, o.y, undefined, s)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(o.r + 0.02, 0.035, 6, 28).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe04a', toneMapped: false }))
      v3(o.x, o.y, h.height(o.x, o.y) + 0.08, ring.position); g.add(ring)
      anim.push((_t, dt) => { const k = max(0, (bumps.get(idx) ?? 0) - dt * 4); bumps.set(idx, k); q.scale.set(s * (1 + k * 0.3), s * (1 - k * 0.15), s * (1 + k * 0.3)); ring.scale.setScalar(1 + k * 0.4) })
    } else if (o.k === 'post') {
      const look = o.look ?? 'stump'
      if (look === 'hub') { put('drum', o.x, o.y, undefined, o.r / 0.4); put('candy', o.x, o.y, h.height(o.x, o.y) + 0.7, 2) }
      else if (look === 'palm') { put('stump', o.x, o.y, undefined, 1).scale.set(o.r / 0.1, 1, o.r / 0.1); put('tea', o.x, o.y, h.height(o.x, o.y) + 0.62, 1) }
      else { const wide: Record<string, number> = { rock: 0.3, tea: 0.33, jar: 0.31, chimney: 0.25, candy: 0.26, ice: 0.3, log: 0.3, lantern: 0.22, stump: 0.1 }; const q = put(look, o.x, o.y, undefined, o.r / (wide[look] ?? 0.3)); if (look === 'stump') q.scale.y = 0.85 }
    } else if (o.k === 'spin') {
      const z = h.height(o.x, o.y), arms = new THREE.Group(), b = new Builder()
      for (let j = 0; j < o.n; j++) { const a = (j / o.n) * PI * 2; b.box(0.19, 0.24, o.len, j % 2 ? '#ffd04a' : '#e0402e', [(sin(a) * o.len) / 2, 0.16, (-cos(a) * o.len) / 2], [0, -a, 0]) }
      b.cyl(0.18, 0.22, 0.42, '#7a5030', [0, 0.2, 0])
      arms.add(mesh(b.build(), M)); v3(o.x, o.y, z, arms.position); g.add(arms)
      let blades: THREE.Mesh | null = null
      if (o.look === 'mill') {
        // Cối xay đứng bên mép sân, cánh quay theo cùng nhịp với thanh chắn
        const bx = o.x - (o.len + 1.1)
        put('mill', bx, o.y, min(z, 0), 1.1)
        blades = mesh(geo('blades'), M); v3(bx, o.y, min(z, 0) + 1.8, blades.position); blades.position.z += 0.62; g.add(blades)
      }
      anim.push((t) => { arms.rotation.y = -((o.ph ?? 0) + o.v * t); if (blades) blades.rotation.z = -o.v * t })
    } else if (o.k === 'slide') {
      const b = new Builder().bevel(0.28, 0.34, o.len, 0.05, o.look === 'cart' ? '#3a8ab0' : '#e0402e', [0, 0.2, 0]).box(0.32, 0.07, o.len + 0.04, '#ffd04a', [0, 0.4, 0])
      const q = new THREE.Group(); q.add(mesh(b.build(), M))
      for (const s of [-0.3, 0.3]) { const p = mesh(geo(o.look === 'cart' ? 'jar' : 'lantern'), M); p.position.set(0, 0.42, s * o.len); p.scale.setScalar(o.look === 'cart' ? 0.55 : 0.7); q.add(p) }
      q.rotation.y = -o.a; g.add(q)
      anim.push((t) => { const [x, y] = slideAt(o, t); v3(x, y, h.height(x, y), q.position) })
    } else if (o.k === 'gate') {
      const l = hypot(o.x2 - o.x1, o.y2 - o.y1), z = h.height(o.x1, o.y1), b = new Builder()
      for (let i = 0; i < floor(l / 0.2); i++) b.box(0.07, 0.46, 0.07, i % 2 ? '#c8ccd8' : '#8a8ea0', [-l / 2 + 0.12 + i * 0.2, 0.23, 0])
      b.box(l, 0.08, 0.11, '#e0402e', [0, 0.46, 0])
      const q = mesh(b.build(), M), a = atan2(o.y2 - o.y1, o.x2 - o.x1)
      v3((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, z, q.position); q.rotation.y = a; g.add(q)
      for (const [x, y] of [[o.x1, o.y1], [o.x2, o.y2]]) put('stump', x, y, undefined, 0.8)
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#2adf6a', toneMapped: false }))
      v3(o.x1, o.y1, z + 0.75, lamp.position); g.add(lamp)
      anim.push((t, dt) => {
        const up = gateUp(o, t), soon = !up && gateUp(o, t + 0.7)
        q.position.y += ((up ? z : z - 0.5) - q.position.y) * min(1, dt * 14)
        ;(lamp.material as THREE.MeshBasicMaterial).color.set(up ? '#ff3a2a' : soon ? '#ffc01a' : '#2adf6a')
      })
    } else if (o.k === 'walker') {
      const q = put(o.look, 0, 0, 0, o.look === 'lion' ? o.r / 0.6 : o.look === 'bike' ? 1 : o.r / 0.28)
      anim.push((t) => { const [x, y, a] = walkerAt(o, t); v3(x, y, h.height(x, y) + (o.look === 'bike' ? 0 : Math.abs(sin(t * 9 + idx)) * 0.06), q.position); q.rotation.y = yawOf(a) + (o.look === 'duck' ? sin(t * 9) * 0.12 : 0) })
    } else if (o.k === 'boat') {
      const q = new THREE.Group(), m = mesh(geo('sampan'), M), along = Math.abs(o.x2 - o.x1) > Math.abs(o.y2 - o.y1)
      m.scale.set((along ? o.d : o.w) / 1.1, 1, (along ? o.w : o.d) / 1.7); m.rotation.y = along ? PI / 2 : 0; q.add(m); g.add(q)
      if (o.look === 'fruit') for (const s of [-1, 1]) { const f = mesh(geo('melon'), M); f.scale.setScalar(0.5); f.position.set(along ? 0 : s * (o.w / 2 - 0.1), 0.02, along ? s * (o.d / 2 - 0.1) : 0); q.add(f) }
      anim.push((t) => { const [x, y] = boatAt(o, t); v3(x, y, o.h, q.position); q.rotation.z = sin(t * 2 + idx) * 0.012 })
    } else if (o.k === 'pipe') {
      const hue = ['#22b070', '#e0503a', '#3a8ae0'][idx % 3]
      for (const [x, y, a, out] of [[o.x, o.y, 0, 0], [o.ox, o.oy, o.dir, 1]] as const) {
        const z = h.height(x, y), b = new Builder().torus(0.3, 0.09, hue, [0, 0.27, 0]).torus(0.3, 0.05, '#ffd04a', [0, 0.27, 0.14]).cyl(0.34, 0.34, 0.45, hue, [0, 0.27, -0.28], [PI / 2, 0, 0], 16).add(new THREE.CircleGeometry(0.27, 20), '#100c18', { at: [0, 0.27, 0.02] })
        const q = mesh(b.build(), M); v3(x, y, z, q.position); q.rotation.y = out ? yawOf(a) : 0; g.add(q)
        const mark = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.48, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: hue, toneMapped: false, transparent: true, opacity: 0.8 }))
        v3(x, y, z + 0.03, mark.position); g.add(mark)
      }
    } else if (o.k === 'loop') {
      const z = h.height(o.x, o.y), q = new THREE.Group(), b = new Builder()
      // Đường ray tròn đứng, hơi lệch hai đầu cho ra hình xoắn
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * PI * 2, x = (i / 40 - 0.5) * 0.5
        b.box(0.55, 0.07, (PI * 2 * o.r) / 36, i % 2 ? '#ffd04a' : '#e0402e', [x, o.r - cos(a) * (o.r + 0.03), -sin(a) * (o.r + 0.03)], [a, 0, 0])
      }
      for (const s of [-1, 1]) b.cyl(0.07, 0.09, o.r * 1.1, '#c8ccd8', [s * 0.62, o.r * 0.55, 0])
      q.add(mesh(b.build(), M)); v3(o.x, o.y, z, q.position); q.rotation.y = -o.dir; g.add(q)
    } else if (o.k === 'cannon') {
      const q = put('cannon', o.x, o.y, undefined, 1.1)
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd04a', toneMapped: false, transparent: true, opacity: 0.8 }))
      const aim = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a2a', toneMapped: false, transparent: true, opacity: 0.6 }))
      v3(o.x, o.y, h.height(o.x, o.y) + 0.03, ring.position); g.add(ring, aim)
      anim.push((t) => { const a = cannonAim(o, t + 0.9), L = hypot(o.tx - o.x, o.ty - o.y), x = o.x + sin(a) * L, y = o.y + cos(a) * L; q.rotation.y = yawOf(a); v3(x, y, h.height(x, y) + 0.04, aim.position) })
    }
  })

  // Cảnh quanh sân
  const glowing = paint({ roughness: 0.6, emissive: '#5a2414', emissiveIntensity: 0.9 })
  const r = rng(seed), lists = new Map<string, { x: number; y: number; z: number; s: number; r: number }[]>()
  const total = T.decor.reduce((s, q) => s + q[1], 0), pick = () => { let k = r() * total; for (const q of T.decor) if ((k -= q[1]) <= 0) return q; return T.decor[0] }
  const taken: [number, number, number][] = []
  const lanes: number[][] = (d.o ?? []).flatMap((o) => (o.k === 'boat' ? [[o.x1, o.y1, o.x2, o.y2]] : o.k === 'cannon' ? [[o.x, o.y, o.tx, o.ty]] : []))
  for (let i = 0; i < 1100 && taken.length < 190; i++) {
    const [name, , tall, sc] = pick()
    const x = h.x0 - 13 + r() * (h.x1 - h.x0 + 26), y = h.y0 - 9 + r() * (h.y1 - h.y0 + 20), big = tall ? (name.startsWith('house') || name.startsWith('stilt') ? 2.2 : 1.7) : 0.7
    const clear = h.sdf(x, y)
    if (clear < big || taken.some((q) => hypot(q[0] - x, q[1] - y) < q[2] + big * 0.5)) continue
    // Đồ cao không đứng trong khung sân, phía người xem thì lùi xa hẳn để khỏi che
    if (tall && x > h.x0 - 1 && x < h.x1 + 1 && y > h.y0 - 1 && y < h.y1 + 1) continue
    const fx0 = sin(yaw), fy0 = cos(yaw), along = (x - (h.x0 + h.x1) / 2) * fx0 + (y - (h.y0 + h.y1) / 2) * fy0
    const half = (Math.abs(fx0) * (h.x1 - h.x0) + Math.abs(fy0) * (h.y1 - h.y0)) / 2
    if (tall && along < -half * 0.5 && clear < 6) continue
    // Chừa lối xuồng chạy và đường đạn pháo
    if (lanes.some(([ax, ay, bx, by]) => { const ex = bx - ax, ey = by - ay, k = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return hypot(x - ax - ex * k, y - ay - ey * k) < (tall ? 3.2 : 2) })) continue
    taken.push([x, y, big * 0.5])
    let l = lists.get(name); if (!l) lists.set(name, (l = []))
    l.push({ x, y: T.base + (name === 'ghe' ? 0 : name === 'duck' ? -0.08 : 0), z: -y, s: sc * (0.85 + r() * 0.3), r: name.startsWith('house') || name.startsWith('stilt') || name === 'stall' ? (r() - 0.5) * 0.3 : r() * PI * 2 })
  }
  for (const [name, list] of lists) {
    if (name === 'lotusPad') {
      const pad = new Builder().cyl(0.36, 0.36, 0.03, '#3f9a4a', [0, 0.02, 0], undefined, 14).build()
      g.add(scatter(pad, M, list.map((p) => ({ ...p, y: T.base })), false))
      g.add(scatter(new Builder().cone(0.11, 0.18, '#ff9ac0', [0, 0.11, 0]).cone(0.05, 0.2, '#ffe04a', [0, 0.13, 0]).build(), M, list.filter((_, i) => !(i % 3)).map((p) => ({ ...p, y: T.base })), false))
      continue
    }
    // Phố cổ: đồ nhỏ nằm trên mái bằng của các căn nhà thấp chứ không lơ lửng giữa đường
    if (theme === 'town' && !name.startsWith('house') && name !== 'mai') {
      const up = -T.base * 0.45
      ;[['#f0c878', '#a8543a'], ['#d8a090', '#8a4434'], ['#a8c0b0', '#9a6040']].forEach(([wall, roof], c) => {
        const block = new Builder().box(1.5, up, 1.3, wall, [0, up / 2, 0]).box(1.66, 0.14, 1.46, roof, [0, up + 0.02, 0]).box(0.3, 0.36, 0.03, '#2f6a5a', [-0.35, up * 0.55, 0.66]).box(0.3, 0.36, 0.03, '#2f6a5a', [0.35, up * 0.55, 0.66]).build()
        const mine = list.filter((_, i) => i % 3 === c)
        g.add(scatter(block, M, mine.map((p) => ({ x: p.x, y: T.base, z: p.z, r: (p.r % 0.3) - 0.15 }))))
      })
      g.add(scatter(geo(name), M, list.map((p) => ({ ...p, y: T.base + up + 0.09 }))))
      continue
    }
    g.add(scatter(geo(name), T.night ? glowing : M, list))
  }
  if (T.night) {
    // Vũng sáng ấm dưới đèn lồng và gian hàng, dây đèn giăng phía sau sân
    const halo = canvasTex(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,180,80,.32)'); q.addColorStop(1, 'rgba(255,110,50,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64) })
    g.add(scatter(new THREE.PlaneGeometry(3, 3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [...(lists.get('lantern') ?? []), ...(lists.get('stall') ?? [])].map((p) => ({ ...p, y: T.base + 0.03 })), false))
    const bulbs: { x: number; y: number; z: number }[] = []
    const fx0 = sin(yaw), fy0 = cos(yaw), cx = (h.x0 + h.x1) / 2, cy = (h.y0 + h.y1) / 2
    const deep = (Math.abs(fx0) * (h.x1 - h.x0) + Math.abs(fy0) * (h.y1 - h.y0)) / 2, wide = (Math.abs(fy0) * (h.x1 - h.x0) + Math.abs(fx0) * (h.y1 - h.y0)) / 2
    for (const back of [1.6, 4.4]) for (let i = 0; i <= 60; i++) {
      const u = -wide - 4 + (i / 60) * (wide + 4) * 2, x = cx + fx0 * (deep + back) + fy0 * u, y = cy + fy0 * (deep + back) - fx0 * u
      bulbs.push({ x, y: 1.9 - Math.abs(sin((i / 60) * PI * 6)) * 0.5, z: -y })
    }
    for (const [c, k] of [['#ffd04a', 0], ['#ff5a8a', 1], ['#4ae0ff', 2]] as const) g.add(scatter(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), bulbs.filter((_, i) => i % 3 === k), false))
  }
  // Trời, núi xa, đom đóm
  const dome = sky(...T.sky, T.night)
  g.add(dome)
  if (theme === 'hills') { const mount = new Builder(); for (let i = 0; i < 14; i++) { const x = mx - 60 + i * 9 + r() * 5, hh = 8 + r() * 12; mount.cone(hh * 1.1, hh, i % 2 ? '#4a8a6a' : '#5a9a78', [x, hh / 2 - 3, -(h.y1 + 30 + r() * 10)], undefined, 7) } g.add(mesh(mount.build(), M, false)) }
  if (T.night) {
    const n = 60, p = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) v3(h.x0 - 4 + r() * (h.x1 - h.x0 + 8), h.y0 - 4 + r() * (h.y1 - h.y0 + 8), 1 + r() * 3, new THREE.Vector3()).toArray(p, i * 3)
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffe68a', size: 0.09, toneMapped: false }))
    g.add(flies); anim.push((t) => { flies.position.y = sin(t * 0.8) * 0.25 })
  }
  scene.add(g)
  return { g, flag, update: (t, dt) => { for (const f of anim) f(t, dt) }, bump: (i) => bumps.set(i, 1) }
}
