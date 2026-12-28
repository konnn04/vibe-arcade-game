/** Dựng bản đồ và các con bằng hình khối, ghép lại còn vài lần vẽ. Sương che chạy trong shader nên tường cũng tối theo. */
import { Builder, canvasTex, mesh, paint } from '@arcade/kit3d'
import * as THREE from 'three'
import { BUSH, H, LOW, W, WALL, WATER, roomAt, type GameMap } from './maps'

/** Mặt nạ tầm mắt: trắng là đang thấy. Mọi vật liệu của bản đồ dùng chung. */
export function fogMask(res = 8) {
  const c = document.createElement('canvas'); c.width = W * res; c.height = H * res
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
  const u = { uMask: { value: tex }, uDim: { value: 1 }, uSize: { value: new THREE.Vector2(W, H) } }
  const fog = <M extends THREE.Material>(m: M) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMapXZ;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 mp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nmp = instanceMatrix * mp;\n#endif\nvMapXZ = (modelMatrix * mp).xz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform float uDim; uniform vec2 uSize; varying vec2 vMapXZ;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat seen = texture2D(uMask, vMapXZ / uSize).r;\ngl_FragColor.rgb = mix(gl_FragColor.rgb * vec3(0.16, 0.17, 0.3), gl_FragColor.rgb * uDim, seen);')
    }
    m.customProgramCacheKey = () => 'goose-fog'
    return m
  }
  return { canvas: c, g, tex, res, u, fog }
}
export type Mask = ReturnType<typeof fogMask>

const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()

export function buildMap(M: GameMap, mask: Mask) {
  const group = new THREE.Group(), at = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? M.bg : M.grid[j * W + i])
  // Sàn vẽ lên một ảnh: ván, gạch, đất theo từng phòng
  const floor = canvasTex(W * 32, H * 32, (g) => {
    g.fillStyle = M.bg === WATER ? M.look.water : M.look.top; g.fillRect(0, 0, W * 32, H * 32)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = at(i, j), x = i * 32, y = j * 32, r = roomAt(M, i + 0.5, j + 0.5), base = r >= 0 ? M.rooms[r].col : M.look.path
      if (t === WATER) { g.fillStyle = M.look.water; g.fillRect(x, y, 32, 32); if (hash(i, j) < 0.22) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3; g.beginPath(); g.arc(x + 16, y + 20, 9, 3.6, 5.8); g.stroke() } continue }
      if (t === WALL) continue
      g.fillStyle = shade(base, 0.94 + hash(i, j) * 0.12); g.fillRect(x, y, 32, 32)
      g.strokeStyle = 'rgba(40,24,20,.22)'; g.lineWidth = 2
      if (M.id === 'song') { g.strokeRect(x, y, 32, 16); g.strokeRect(x, y + 16, 32, 16) } else if (r >= 0) g.strokeRect(x + 1, y + 1, 30, 30); else { g.fillStyle = 'rgba(40,24,20,.14)'; for (let k = 0; k < 4; k++) g.fillRect(x + hash(i + k, j) * 28, y + hash(i, j + k) * 28, 4, 3) }
    }
    if (M.waves) for (const [x, y, w, h] of M.waves) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4; g.setLineDash([10, 10]); g.strokeRect(x * 32 + 2, y * 32 + 2, w * 32 - 4, h * 32 - 4); g.setLineDash([]) }
    if (M.cartY !== undefined) { g.fillStyle = 'rgba(30,20,30,.25)'; for (let i = 1; i < W - 1; i++) { g.fillRect(i * 32, M.cartY * 32 + 2, 22, 4); g.fillRect(i * 32, M.cartY * 32 + 26, 22, 4) } }
    if (M.belt) { const [x, y, w, h] = M.belt; g.fillStyle = '#4a4650'; g.fillRect(x * 32, y * 32, w * 32, h * 32); g.strokeStyle = '#ffd23e'; g.lineWidth = 4; for (let i = 0; i < w * 2; i++) { g.beginPath(); g.moveTo(x * 32 + i * 16 + 2, y * 32 + 6); g.lineTo(x * 32 + i * 16 + 12, y * 32 + 16); g.lineTo(x * 32 + i * 16 + 2, y * 32 + 26); g.stroke() } }
    if (M.roller) { const [x, y, w, h] = M.roller; g.fillStyle = '#35303a'; g.fillRect(x * 32, y * 32, w * 32, h * 32); g.strokeStyle = '#ff5a3a'; g.lineWidth = 7; g.setLineDash([14, 10]); g.strokeRect(x * 32 + 3, y * 32 + 3, w * 32 - 6, h * 32 - 6); g.setLineDash([]) }
    // Đường tắt là miệng hầm, chỗ nấp là chiếc thúng
    for (const v of M.vents) { g.fillStyle = '#1b1530'; g.beginPath(); g.arc(v.x * 32, v.y * 32, 13, 0, 7); g.fill(); g.strokeStyle = M.id === 'song' ? '#9fe0ee' : '#8a8f9e'; g.lineWidth = 4; g.stroke(); for (const k of [-6, 0, 6]) { g.beginPath(); g.moveTo(v.x * 32 - 8, v.y * 32 + k); g.lineTo(v.x * 32 + 8, v.y * 32 + k); g.stroke() } }
  })
  floor.flipY = true
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mask.fog(new THREE.MeshStandardMaterial({ map: floor, roughness: 0.92 })))
  ground.position.set(W / 2, 0, H / 2); ground.receiveShadow = true; group.add(ground)

  const b = new Builder(), ink = '#2a1c28'
  const wallH = M.id === 'song' ? 0.62 : M.id === 'pho' ? 0.95 : 0.8
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const t = at(i, j), x = i + 0.5, z = j + 0.5, k = hash(i, j)
    if (t === WALL) {
      // Chỉ dựng tường ở chỗ sát lối đi, ruột khối thì là mái phẳng
      let edge = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(i + dx, j + dy) !== WALL) edge = true
      if (!edge) { if (M.id === 'tra' && k < 0.3) b.cone(0.55, 1 + k * 2, shade('#4f7a44', 0.9 + k), [x, 0.4, z], undefined, 6); else if (M.id === 'pho' && k < 0.16) b.box(0.9, 0.25, 0.9, shade(M.look.top, 0.85 + k), [x, wallH + 0.05, z]); continue }
      b.box(1, wallH, 1, shade(M.look.wall, 0.9 + k * 0.18), [x, wallH / 2, z]); b.box(1.04, 0.1, 1.04, shade(M.look.top, 0.9 + k * 0.2), [x, wallH + 0.05, z])
    } else if (t === LOW) {
      if (M.id === 'song') { b.cyl(0.36, 0.3, 0.55, shade('#c08a4a', 0.9 + k * 0.2), [x, 0.28, z], undefined, 9); b.torus(0.34, 0.03, ink, [x, 0.42, z], [Math.PI / 2, 0, 0]); b.ball(0.16, k < 0.5 ? '#6abf3a' : '#ff8a2a', [x, 0.6, z], undefined, 8) } else if (M.id === 'pho') { b.bevel(0.86, 0.52, 0.86, 0.06, shade('#9a5f3a', 0.85 + k * 0.3), [x, 0.27, z]); b.box(0.5, 0.06, 0.3, '#e8d6b0', [x, 0.56, z], [0, k * 3, 0]) } else { b.cyl(0.4, 0.34, 0.5, shade('#b0884a', 0.85 + k * 0.3), [x, 0.25, z], undefined, 10); b.ball(0.3, '#6f9a48', [x, 0.52, z], [1, 0.45, 1], 8) }
    } else if (t === BUSH) {
      const leaf = M.id === 'song' ? '#3f9a62' : M.id === 'pho' ? '#4f8a4a' : '#3f7a34'
      for (let n = 0; n < 3; n++) b.ball(0.24 + hash(i + n, j) * 0.1, shade(leaf, 0.85 + hash(i, j + n) * 0.35), [x + (hash(i + n, j + 1) - 0.5) * 0.5, 0.2, z + (hash(i + 1, j + n) - 0.5) * 0.5], [1, 0.8, 1], 8)
      if (M.id === 'song' && k < 0.3) b.ball(0.09, '#c89adf', [x, 0.46, z], undefined, 6)
    } else if (t === WATER && M.id === 'tra' && k < 0.18) b.ball(0.22, '#9aa0a8', [x, 0.02, z], [1.2, 0.5, 1], 7)
    // Mạn ghe, cầu ván có cọc ở chỗ giáp nước
    if (M.id === 'song' && t !== WATER && t !== WALL) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(i + dx, j + dz) === WATER) { b.box(dx ? 0.12 : 1, 0.16, dz ? 0.12 : 1, '#6a4428', [x + dx * 0.5, 0.05, z + dz * 0.5]); if ((i + j) % 4 === 0) b.cyl(0.09, 0.11, 0.5, '#4f3322', [x + dx * 0.55, 0.14, z + dz * 0.55], undefined, 7) }
  }
  // Bàn họp giữa sân
  const [tx, ty] = M.table
  b.cyl(0.75, 0.75, 0.1, '#c9975c', [tx, 0.5, ty], undefined, 18); b.cyl(0.2, 0.3, 0.5, '#8a5a34', [tx, 0.25, ty]); b.cyl(0.16, 0.2, 0.18, '#d8453a', [tx, 0.66, ty]); b.ball(0.07, '#ffd23e', [tx, 0.8, ty], undefined, 8)
  // Chỗ nấp
  for (const [x, z] of M.hides) { b.torus(0.46, 0.08, '#d9b45c', [x, 0.12, z], [Math.PI / 2, 0, 0]); b.torus(0.4, 0.07, '#c9a04a', [x, 0.25, z], [Math.PI / 2, 0, 0]) }
  // Ba hộp phá hoại: máy điện, loa làng, hai chốt cứu nguy
  const [lx, lz] = M.lights; b.bevel(0.6, 0.8, 0.35, 0.05, '#4f6a8a', [lx, 0.4, lz - 0.3]); b.box(0.16, 0.24, 0.1, '#ffd23e', [lx, 0.55, lz - 0.1])
  const [cx, cz] = M.comms; b.cyl(0.07, 0.09, 1.3, '#6a5a4a', [cx, 0.65, cz - 0.3]); b.cone(0.3, 0.4, '#d8453a', [cx, 1.3, cz - 0.15], [-Math.PI / 2, 0, 0], 12)
  for (const [x, z] of M.crisis) { b.cyl(0.09, 0.12, 0.6, '#5a5560', [x, 0.3, z - 0.35]); b.torus(0.24, 0.06, '#e23b4e', [x, 0.66, z - 0.35]) }
  if (M.lever) { const [x, z] = M.lever; b.box(0.3, 0.2, 0.3, '#4a4650', [x, 0.1, z]); b.cyl(0.05, 0.05, 0.6, '#d8d0c0', [x, 0.45, z], [0, 0, 0.45]); b.ball(0.12, '#e23b4e', [x - 0.13, 0.72, z], undefined, 8) }
  // Mỗi chỗ làm việc có một chiếc bàn nhỏ
  for (const s of M.spots) { b.box(0.55, 0.06, 0.36, '#e8c890', [s.x, 0.36, s.y - 0.42]); b.box(0.06, 0.34, 0.3, '#8a5a34', [s.x - 0.22, 0.17, s.y - 0.42]); b.box(0.06, 0.34, 0.3, '#8a5a34', [s.x + 0.22, 0.17, s.y - 0.42]); b.ball(0.09, s.g === 'khieng' ? '#ff8a3a' : '#58c0a0', [s.x, 0.46, s.y - 0.42], undefined, 8) }
  if (M.id === 'song') for (const r of M.rooms) if (r.name !== 'Bến Đình') { b.cyl(0.05, 0.05, 1.5, '#6a4428', [r.x + 0.5, 0.75, r.y + 0.5]); b.box(0.5, 0.3, 0.04, r.col, [r.x + 0.78, 1.35, r.y + 0.5]) }
  if (M.id === 'pho') for (let i = 3; i < W - 2; i += 5) for (const z of [16.1, 18.9]) { b.cyl(0.03, 0.03, 1.2, '#4a3a3a', [i, 0.6, z]); b.ball(0.16, '#e23b4e', [i, 1.2, z], [1, 1.25, 1], 9); b.cyl(0.07, 0.07, 0.05, '#ffd23e', [i, 1.42, z]) }
  const props = mesh(b.build(), mask.fog(paint({ roughness: 0.7 })))
  group.add(props)

  // Cửa đóng mở
  const doors = M.doors.map((d) => { const g = new THREE.Group(), m = mask.fog(new THREE.MeshStandardMaterial({ color: '#7a3a2a', roughness: 0.6 })); for (const c of d.cells) { const o = mesh(new THREE.BoxGeometry(0.98, 0.9, 0.98), m); o.position.set((c % W) + 0.5, 0.45, Math.floor(c / W) + 0.5); g.add(o) } g.visible = false; group.add(g); return g })
  // Xe ba gác
  let cart: THREE.Mesh | null = null
  if (M.cartY !== undefined) { const c = new Builder(); c.box(1.2, 0.34, 0.8, '#3f8a5a', [0, 0.45, 0]); c.box(0.9, 0.3, 0.7, '#c9a04a', [0.1, 0.75, 0]); for (const z of [-0.45, 0.45]) c.cyl(0.26, 0.26, 0.1, ink, [-0.3, 0.26, z], [Math.PI / 2, 0, 0]); c.cyl(0.2, 0.2, 0.1, ink, [0.72, 0.2, 0], [Math.PI / 2, 0, 0]); cart = mesh(c.build(), mask.fog(paint())); cart.visible = false; group.add(cart) }
  return { group, doors, cart }
}

/** Một con trong làng: thân mặc áo màu của người chơi, cổ trắng, mỏ cam, đội mũ. Chân gốc, mặt nhìn +x. */
export function makeBird(color: string, hat: number, mat: THREE.Material) {
  const root = new THREE.Group(), body = new THREE.Group(), b = new Builder(), cream = '#fff6e6', orange = '#ff9a26', ink = '#1b1530'
  b.ball(0.3, color, [0, 0.4, 0], [1.15, 1, 1], 14); b.cone(0.16, 0.3, color, [-0.34, 0.48, 0], [0, 0, 1.95], 8)
  for (const s of [-1, 1]) b.ball(0.2, shade(color, 0.78), [-0.05, 0.42, s * 0.25], [1.2, 0.7, 0.4], 10)
  b.cyl(0.1, 0.14, 0.26, cream, [0.18, 0.66, 0], [0, 0, -0.2], 10); b.ball(0.2, cream, [0.24, 0.84, 0], undefined, 14)
  b.cone(0.1, 0.22, orange, [0.47, 0.81, 0], [0, 0, -Math.PI / 2], 8)
  for (const s of [-1, 1]) b.ball(0.042, ink, [0.385, 0.9, s * 0.11], undefined, 7)
  if (hat === 1) { const r = [0.36, 0.29, 0.21, 0.13, 0.03]; for (let i = 0; i < 4; i++) b.cyl(r[i + 1], r[i], 0.085, i % 2 ? '#b98a3c' : '#f3dc9c', [0.22 - i * 0.012, 1.03 + i * 0.085, 0], undefined, 14); b.ball(0.05, '#d8453a', [0.17, 1.37, 0], undefined, 7) }
  if (hat === 2) { b.ball(0.21, '#d8453a', [0.22, 0.94, 0], [1.05, 0.62, 1.05], 10); b.ball(0.06, '#d8453a', [0.02, 0.9, 0], undefined, 6) }
  if (hat === 3) { b.cyl(0.32, 0.32, 0.04, '#c9a04a', [0.22, 1.01, 0], undefined, 14); b.cyl(0.15, 0.18, 0.15, '#d9b45c', [0.22, 1.09, 0]) }
  if (hat === 4) for (let i = 0; i < 6; i++) b.ball(0.09, '#ff7fb8', [0.22 + Math.cos(i) * 0.11, 1.04, Math.sin(i) * 0.11], [1, 0.6, 1], 7)
  if (hat === 5) b.torus(0.15, 0.07, '#26346e', [0.22, 1.01, 0], [Math.PI / 2, 0, 0])
  if (hat === 6) for (const s of [-1, 1]) b.box(0.05, 0.08, 0.13, ink, [0.43, 0.9, s * 0.1])
  if (hat === 7) { b.cyl(0.13, 0.13, 0.12, '#ffffff', [0.22, 1.05, 0]); b.ball(0.18, '#ffffff', [0.22, 1.18, 0], [1, 0.7, 1], 10) }
  if (hat === 8) { for (const s of [-1, 1]) b.cone(0.09, 0.18, '#e23b4e', [0.2, 1.05, s * 0.1], [s * Math.PI / 2, 0, 0], 8); b.ball(0.055, '#e23b4e', [0.2, 1.05, 0], undefined, 7) }
  if (hat === 9) for (let i = 0; i < 5; i++) b.cone(0.06, 0.17, '#7ac04a', [0.22 + Math.cos(i * 1.256) * 0.13, 1.08, Math.sin(i * 1.256) * 0.13], undefined, 5)
  const torso = mesh(b.build(), mat); body.add(torso)
  const feet = [-1, 1].map((s) => { const f = new Builder(); f.cyl(0.035, 0.035, 0.18, orange, [0, 0.1, 0]); f.box(0.2, 0.05, 0.14, orange, [0.07, 0.025, 0]); const m = mesh(f.build(), mat); m.position.z = s * 0.14; root.add(m); return m })
  root.add(body)
  return { root, body, feet, color, hat }
}
export type BirdModel = ReturnType<typeof makeBird>
export function pose(m: BirdModel, t: number, moving: boolean, lying = false) {
  if (lying) { m.body.rotation.set(1.45, 0, 0); m.body.position.set(0, 0.1, -0.2); m.feet.forEach((f, i) => { f.rotation.x = 1.2; f.position.set(0, 0.2, i ? 0.35 : 0.15) }); return }
  const w = moving ? Math.sin(t * 13) : 0
  m.body.rotation.set(w * 0.14, 0, moving ? -0.06 : 0); m.body.position.set(0, moving ? Math.abs(w) * 0.05 : Math.sin(t * 2.4) * 0.012, 0)
  m.feet.forEach((f, i) => { f.rotation.x = 0; f.position.set(w * (i ? -0.14 : 0.14), Math.max(0, (i ? -w : w)) * 0.09, (i ? 1 : -1) * 0.14) })
}
/** Đám lông rụng quanh con vừa gục, để từ xa cũng nhận ra. */
export function makeFallen(color: string, mat: THREE.Material) {
  const b = new Builder()
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.45 + (i % 4) * 0.17; b.ball(0.11, i % 3 ? '#fff8ea' : color, [Math.cos(a) * r, 0.03, Math.sin(a) * r], [i % 2 ? 1.5 : 0.6, 0.16, i % 2 ? 0.55 : 1.4], 7) }
  return mesh(b.build(), mat, false)
}
/** Mũi tên dẹt nằm trên đất, xếp hàng thành đường dẫn. */
export const chevron = () => new THREE.ShapeGeometry(new THREE.Shape([[0.2, 0], [-0.1, 0.2], [-0.02, 0], [-0.1, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2)
