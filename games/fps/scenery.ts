import { canvasTex, merge, mesh, sky, tint, type Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import { parts } from './models'
import { RIVER_HALF, type Box, type GameMap, type Mat, type Prop } from './world'

const LOOK = {
  gom: { sky: ['#339cc9', '#a9e0ee', '#fff2c5'], sun: '#ffdfb6', sunK: 3, amb: '#d2edff', low: '#c08a6c', ambK: 1.35, fog: '#f5e0bf', at: [-14, 22, 18], env: 0.32 },
  cho: { sky: ['#3f9be0', '#a9dcf2', '#fff0cf'], sun: '#fff0d0', sunK: 2.9, amb: '#bfd8f0', low: '#c89a68', ambK: 1.15, fog: '#e8e6d0', at: [16, 26, 10], env: 0.35 },
  cang: { sky: ['#3a4f8c', '#e8906a', '#ffd9a0'], sun: '#ffc890', sunK: 3, amb: '#a8b0d8', low: '#8a6a5a', ambK: 1.15, fog: '#eab890', at: [-20, 17, 12], env: 0.4 },
  pho: { sky: ['#0d1238', '#2c2f6e', '#6a4a78'], sun: '#9ab4ff', sunK: 1.7, amb: '#8090dc', low: '#c07848', ambK: 2.3, fog: '#33305e', at: [12, 24, -14], env: 0.3 },
} as const
const px = (g: CanvasRenderingContext2D, n: number, a: number, b: number, lo: number, hi: number) => { for (let i = 0; i < n; i++) { const v = lo + Math.random() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; const s = 1 + Math.random() * b; g.fillRect(Math.random() * 256, Math.random() * 256, s, s) } }
/** Vân bề mặt màu xám sáng, nhân với màu từng hộp. */
const TEX: Record<Exclude<Mat, ''>, [number, (g: CanvasRenderingContext2D) => void]> = {
  vua: [4, (g) => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, 256, 256); px(g, 900, 0.1, 9, 120, 255); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(90,70,60,.07)'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 30 + Math.random() * 30, 14 + Math.random() * 16, 0, 0, 7); g.fill() } g.strokeStyle = 'rgba(80,60,50,.22)'; g.beginPath(); g.moveTo(40, 20); g.lineTo(58, 48); g.lineTo(50, 80); g.lineTo(72, 110); g.stroke() }],
  gach: [1.6, (g) => { g.fillStyle = '#b8b0a8'; g.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 205 + Math.random() * 50 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 10})`; g.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28) } px(g, 500, 0.12, 5, 60, 255) }],
  go: [1.6, (g) => { for (let i = 0; i < 6; i++) { const v = 205 + Math.random() * 45 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, i * 42.67, 256, 42.67); g.strokeStyle = 'rgba(60,40,30,.16)'; for (let k = 0; k < 6; k++) { const y = i * 42.67 + 5 + Math.random() * 32; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5, 160, y - 5, 256, y); g.stroke() } g.fillStyle = 'rgba(30,18,12,.6)'; g.fillRect(0, i * 42.67, 256, 2.5) } }],
  ton: [2, (g) => { for (let i = 0; i < 8; i++) { const r = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); r.addColorStop(0, '#9a9a9a'); r.addColorStop(0.2, '#ffffff'); r.addColorStop(0.5, '#f0f0f0'); r.addColorStop(0.7, '#8c8c8c'); r.addColorStop(1, '#9a9a9a'); g.fillStyle = r; g.fillRect(i * 32, 0, 32, 256) } px(g, 420, 0.12, 2, 50, 130) }],
  be: [3, (g) => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 256, 256); px(g, 2200, 0.13, 4, 90, 255); g.fillStyle = 'rgba(40,40,46,.4)'; g.fillRect(0, 0, 256, 2.5); g.fillRect(0, 0, 2.5, 256) }],
  dat: [5, (g) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, 256, 256); px(g, 2600, 0.12, 5, 90, 255); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(110,90,70,.3)'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 3, 0, 0, 7); g.fill() } }],
  lat: [2.4, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 214 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 64, j * 64, 64, 64) } px(g, 1300, 0.11, 5, 80, 255); g.fillStyle = 'rgba(50,40,40,.45)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 2.5, 256); g.fillRect(0, i * 64, 256, 2.5) } }],
  thung: [0, (g) => { for (let i = 0; i < 5; i++) { const v = 200 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, i * 51.2, 256, 51.2); g.fillStyle = 'rgba(40,24,14,.55)'; g.fillRect(0, i * 51.2, 256, 3) } g.fillStyle = '#ffffff'; for (const [x, y, w, h] of [[0, 0, 256, 34], [0, 222, 256, 34], [0, 0, 34, 256], [222, 0, 34, 256]]) { g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(40,24,14,.5)'; g.lineWidth = 3; g.strokeRect(x, y, w, h) } g.fillStyle = 'rgba(40,24,14,.6)'; for (const x of [17, 239]) for (const y of [17, 239]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill() } }],
}
/** Sáu mặt của mọi hộp cùng chất liệu, gộp một lưới. Chân tường sậm hơn cho có khối. */
function boxes(l: Box[], tile: number) {
  const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [], c = new THREE.Color()
  const quad = (v: number[][], n: number[], uv: number[][], k: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); N.push(...n); U.push(...uv[i]); C.push(c.r * k[i], c.g * k[i], c.b * k[i]) } }
  for (const b of l) {
    const start = P.length
    c.set(b.c); const { x0, x1, y0, y1, z0, z1 } = b, f = (a: number, d: number, a0: number, a1: number, d0: number, d1: number) => (tile ? [a / tile, d / tile] : [(a - a0) / (a1 - a0), (d - d0) / (d1 - d0)])
    const top = (b.m === 'go' && z1 - z0 > x1 - x0) ? (x: number, z: number) => f(z, x, z0, z1, x0, x1) : (x: number, z: number) => f(x, z, x0, x1, z0, z1)
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [top(x0, z1), top(x1, z1), top(x1, z0), top(x0, z0)], [1.06, 1.06, 1.06, 1.06])
    if (y0 > 0.3) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [top(x0, z0), top(x1, z0), top(x1, z1), top(x0, z1)], [0.7, 0.7, 0.7, 0.7])
    const cuts = y1 - y0 > 1 && y0 < 0.5 ? [Math.max(y0, -1.5), Math.max(y0, -1.5) + 0.55, y1] : [y0, y1]
    for (let i = 0; i + 1 < cuts.length; i++) { const a = cuts[i], e = cuts[i + 1], lo = i ? 1 : cuts.length > 2 || y0 < 0.1 ? 0.62 : 0.92, k = [lo, lo, 1, 1]
      quad([[x0, a, z1], [x1, a, z1], [x1, e, z1], [x0, e, z1]], [0, 0, 1], [f(x0, a, x0, x1, y0, y1), f(x1, a, x0, x1, y0, y1), f(x1, e, x0, x1, y0, y1), f(x0, e, x0, x1, y0, y1)], k)
      quad([[x1, a, z0], [x0, a, z0], [x0, e, z0], [x1, e, z0]], [0, 0, -1], [f(x1, a, x0, x1, y0, y1), f(x0, a, x0, x1, y0, y1), f(x0, e, x0, x1, y0, y1), f(x1, e, x0, x1, y0, y1)], k)
      quad([[x1, a, z1], [x1, a, z0], [x1, e, z0], [x1, e, z1]], [1, 0, 0], [f(z1, a, z0, z1, y0, y1), f(z0, a, z0, z1, y0, y1), f(z0, e, z0, z1, y0, y1), f(z1, e, z0, z1, y0, y1)], k)
      quad([[x0, a, z0], [x0, a, z1], [x0, e, z1], [x0, e, z0]], [-1, 0, 0], [f(z0, a, z0, z1, y0, y1), f(z1, a, z0, z1, y0, y1), f(z1, e, z0, z1, y0, y1), f(z0, e, z0, z1, y0, y1)], k) }
    if (b.r) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, co = Math.cos(b.r), si = Math.sin(b.r)
      for (let j = start; j < P.length; j += 3) {
        const x = P[j] - cx, z = P[j + 2] - cz, nx = N[j], nz = N[j + 2]
        P[j] = cx + co * x + si * z; P[j + 2] = cz - si * x + co * z
        N[j] = co * nx + si * nz; N[j + 2] = -si * nx + co * nz
      }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g
}
/** Mặt phố, tường container bao quanh sân: chỉ để nhìn. */
function rim(m: GameMap): { box: Box[]; prop: Prop[] } {
  const box: Box[] = [], prop: Prop[] = [], b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: Mat, c: string) => box.push({ x0, x1, y0, y1, z0, z1, m: k, c }), { W, H } = m
  const C = { gom: ['#ffcf83', '#77bdb2', '#e88961', '#ffe6c1', '#dd9461', '#90bebf'], cho: ['#f2c14e', '#7fc4b4', '#ef8f6c', '#f6e3b4', '#8fb8e0', '#e8a0a8'], cang: ['#d8452f', '#2f6fc8', '#22a585', '#e8a020', '#e4e0d4', '#8a5ac8'], pho: ['#e8b84a', '#d89a3a', '#e6c070', '#c9883c', '#8fb8a8', '#e8b84a'] }[m.look], sh = ['#2f7f74', '#8a4a2c', '#3f6a9c', '#a83a2e']
  let n = 0; for (const [len, side] of [[W, 0], [W, 1], [H, 2], [H, 3]] as const) {
    const step = m.look === 'cang' ? 6.1 : 4.1, cnt = Math.round((len * 2) / step), w = (len * 2) / cnt
    for (let i = 0; i < cnt; i++) {
      const seam = (j: number) => -len + j * w + (j && j < cnt ? 0.48 * Math.sin(j * 2.4 + side) : 0)
      const a = seam(i), e = seam(i + 1), c = C[(n * 7 + i * 3 + side) % C.length], q = sh[(i * 3 + side) % 4]; n++
      // u: dọc theo tường, d: nhô ra khỏi tường
      const put = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, k: Mat, col: string) => side === 0 ? b(u0, u1, y0, y1, -H - d0, -H + d1, k, col) : side === 1 ? b(u0, u1, y0, y1, H - d1, H + d0, k, col) : side === 2 ? b(-W - d0, -W + d1, y0, y1, u0, u1, k, col) : b(W - d1, W + d0, y0, y1, u0, u1, k, col)
      if (m.look === 'cang') { for (let k = 0; k < 2 + ((i * 5 + side) % 7 < 3 ? 1 : 0); k++) { const cc = C[(i * 5 + k * 3 + side) % 6]; put(a + 0.06, e - 0.06, k * 2.6 + 0.04, k * 2.6 + 2.56, 2.4, 0.05, 'ton', cc); for (const y of [k * 2.6 + 0.04, k * 2.6 + 2.44]) put(a + 0.04, e - 0.04, y, y + 0.13, 2.4, 0.08, 'ton', cc); for (const u of [a + 0.04, e - 0.18]) put(u, u + 0.14, k * 2.6 + 0.04, k * 2.6 + 2.57, 2.4, 0.09, 'ton', cc) } continue }
      const h = 5.1 + ((i * i + 3 * i + side * 3) % 7) * 0.39 + (m.look === 'pho' ? 0.9 : 0), g = (a + e) / 2; put(a + 0.02, e - 0.02, m.water !== undefined && side < 2 && Math.abs(g) < RIVER_HALF ? -2 : 0, h, 3, 0.04, 'vua', c); put(a, e, h, h + 0.22, 3.2, 0.28, 'go', '#8a4a34'); put(a + 0.02, e - 0.02, 2.75, 2.92, 0, 0.13, 'vua', '#fff4dc')
      if ((n + side) % 3 !== 0) {
        const roof = n % 2 ? '#a94a32' : '#824638'
        for (let j = 0; j < 5; j++) put(a + j * 0.09, e - j * 0.09, h + 0.22 + j * 0.19, h + 0.41 + j * 0.19, 3.2 - j * 0.34, 0.38 - j * 0.34, 'go', roof)
      } else put(a + 0.45, e - 0.6, h + 0.22, h + 0.91, 2.6, -0.4, 'vua', c)
      if (m.water !== undefined && side < 2 && Math.abs(g) < RIVER_HALF + 1) continue
      if (i % 2) { put(g - 0.75, g + 0.75, 0, 2.25, 0, 0.09, 'go', q); put(g - 0.9, g + 0.9, 2.25, 2.42, 0, 0.14, 'go', '#5a3424'); put(g - 0.02, g + 0.02, 0, 2.2, 0, 0.11, 'go', '#2a1a14') } else for (const u of [g - 0.95, g + 0.25]) { put(u, u + 0.7, 0.95, 2.15, 0, 0.09, 'go', q); put(u - 0.08, u + 0.78, 0.85, 0.95, 0, 0.16, 'vua', '#fff4dc') }
      for (const u of [g - 1.05, g + 0.3]) { put(u, u + 0.75, 3.4, 4.6, 0, 0.09, 'go', q); put(u - 0.08, u + 0.83, 3.28, 3.4, 0, 0.18, 'vua', '#fff4dc') }
      if (m.look === 'pho' && i % 3 === 0) prop.push({ k: 'den', x: side < 2 ? g : side === 2 ? -W + 0.45 : W - 0.45, z: side < 2 ? (side ? H - 0.45 : -H + 0.45) : g, y: 2.35, r: 0, s: 0.9, c: i % 2 ? '#ffb61e' : '#ff5a3a' })
    }
  }
  // Cửa chớp, diềm gỗ và ống khói của từng xưởng xoay cùng mặt nhà.
  if (m.look === 'gom') for (const p of m.prop.filter(p => p.k === 'mai')) {
    const co = Math.cos(p.r), si = Math.sin(p.r), trim = p.y > 5 ? '#733f31' : '#215858'
    const detail = (u: number, v: number, w: number, d: number, y0: number, y1: number, col: string, mat: Mat = 'go') => {
      const x = p.x + u * co + v * si, z = p.z - u * si + v * co
      box.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, c: col, m: mat, r: p.r })
    }
    const w = (p.width ?? p.s) * 4.15, d = (p.width ?? p.s) * 3.3
    detail(0, 0, w * 2 + 0.2, d * 2 + 0.2, p.y - 0.25, p.y, trim)
    detail(0, 0, w * 2 + 0.08, d * 2 + 0.08, 0, 0.46, '#99573f', 'gach')
    if (p.y > 5) {
      detail(w * 0.6, d * 0.5, 1, 1, p.y, p.y + 2.7, '#a7553c', 'gach')
      detail(w * 0.6, d * 0.5, 1.22, 1.22, p.y + 2.6, p.y + 2.82, trim)
    }
    for (const side of [-1, 1]) {
      detail(0, side * d, 1.9, 0.14, 0, 2.35, trim)
      detail(0, side * d, 2.25, 0.34, 2.35, 2.53, '#ffdda1')
      for (const offset of [-0.62, 0.62]) {
        detail(offset * w, side * d, 1.18, 0.13, 1.05, 2.25, '#27645f')
        detail(offset * w, side * d, 1.4, 0.26, 0.94, 1.05, '#ffe1b1')
        detail(side * w, offset * d, 0.13, 1.23, 1.05, 2.25, trim)
        detail(side * w, offset * d, 0.23, 1.44, 0.94, 1.05, '#ffe1b1')
      }
    }
  }
  if (m.look === 'cang') prop.push({ k: 'cau', x: 6, y: 0, z: -H - 9, r: 0.3, s: 1.7 }, { k: 'cau', x: -14, y: 0, z: H + 10, r: 2.9, s: 1.8 })
  else for (let i = 0; i < 7; i++) prop.push({ k: 'cay', x: -W + i * 7.5, y: 0.6, z: i % 2 ? -H - 5 : H + 5, r: i, s: 1.6 })
  return { box, prop }
}
export function buildWorld(stage: Stage, m: GameMap, phone: boolean) {
  const L = LOOK[m.look], sc = stage.scene, R = rim(m); sc.add(sky(L.sky[0], L.sky[1], L.sky[2], m.look === 'pho')); stage.ambient(L.sky[0], L.sky[1], L.sky[2], L.low, L.env); sc.fog = new THREE.Fog(L.fog, 49, 160); sc.add(new THREE.HemisphereLight(L.amb, L.low, L.ambK))
  const sun = new THREE.DirectionalLight(L.sun, L.sunK); sun.position.set(L.at[0], L.at[1], L.at[2]).multiplyScalar(2.6); sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -59, right: 59, top: 52, bottom: -52, near: 1, far: 175 }); s.bias = -0.0006; s.normalBias = 0.04; sc.add(sun)
  // Sân đứng yên nên trên điện thoại chỉ đổ bóng một lần
  if (phone) { stage.renderer.shadowMap.autoUpdate = false; stage.renderer.shadowMap.needsUpdate = true }
  const by = new Map<Mat, Box[]>(); for (const b of [...m.box, ...R.box]) if (b.m) { const l = by.get(b.m); l ? l.push(b) : by.set(b.m, [b]) }
  for (const [k, l] of by) { if (!k) continue; const [t, draw] = TEX[k], tex = canvasTex(256, 256, draw, true); sc.add(mesh(boxes(l, t), new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: k === 'ton' ? 0.55 : 0.88, metalness: k === 'ton' ? 0.15 : 0 }))) }
  // Đồ bày gộp theo từng ô sân để phần ngoài khung hình khỏi vẽ
  const cell = new Map<string, THREE.BufferGeometry[]>(), glow: THREE.BufferGeometry[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
  for (const p of [...m.prop, ...R.prop]) { const src = parts[p.k]; if (!src) { console.error('no model ' + p.k); continue } const g = tint(src, p.c ?? (p.k === 'mai' ? '#b8503a' : '#ffffff')).applyMatrix4(M.compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.r), new THREE.Vector3(p.width ?? p.s, p.s, p.width ?? p.s))); if (p.k === 'den') { glow.push(g); continue } const c = `${Math.floor((p.x + 60) / 20)}_${Math.floor((p.z + 60) / 15)}`, l = cell.get(c); l ? l.push(g) : cell.set(c, [g]) }
  const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); for (const l of cell.values()) sc.add(mesh(merge(l), pm))
  if (glow.length) { const g = merge(glow); sc.add(mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, color: m.look === 'pho' ? new THREE.Color(1.9, 1.5, 1.2) : '#ffffff' }), false)) }
  // Vũng sáng dưới đèn lồng: rẻ hơn hẳn đèn thật
  if (m.look === 'pho') { const t = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,170,80,.62)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) }), l = [...m.prop, ...R.prop].filter((p) => p.k === 'den' && p.y < 4), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.5, 6.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), l.length); l.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p.x, 0.03, p.z))); im.renderOrder = 1; im.computeBoundingSphere(); sc.add(im) }
  let wt: THREE.Texture | null = null
  if (m.water !== undefined) { wt = canvasTex(256, 256, (g) => { g.fillStyle = '#2c5a78'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 70; i++) { g.strokeStyle = i % 3 ? 'rgba(150,200,230,.35)' : 'rgba(255,190,110,.5)'; g.lineWidth = 2; const x = Math.random() * 256, y = Math.random() * 256, w = 14 + Math.random() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 5, x + w, y); g.stroke() } }, true); wt.repeat.set(2, 9); const w = new THREE.Mesh(new THREE.PlaneGeometry(RIVER_HALF * 2, m.H * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wt, transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.2 })); w.position.y = m.water; sc.add(w) }
  return { update(t: number) { if (wt) wt.offset.set(Math.sin(t * 0.2) * 0.04, t * 0.025) } }
}
/** Bản đồ nhỏ vẽ sẵn, sau đó chỉ chấm người lên trên. */
export function mapTex(m: GameMap, k: number) { const c = document.createElement('canvas'); c.width = m.W * 2 * k; c.height = m.H * 2 * k; const g = c.getContext('2d')!; g.fillStyle = 'rgba(38,32,58,.86)'; g.fillRect(0, 0, c.width, c.height); if (m.water !== undefined) { g.fillStyle = '#2f6a90'; g.fillRect((m.W - RIVER_HALF) * k, 0, RIVER_HALF * 2 * k, c.height) } for (const b of [...m.box].sort((a, e) => a.y1 - e.y1)) { if (b.y1 < 0.7 || b.x1 <= -m.W || b.x0 >= m.W || b.z1 <= -m.H || b.z0 >= m.H) continue; const v = Math.min(1, b.y1 / 5); g.fillStyle = `rgb(${110 + v * 90},${100 + v * 86},${128 + v * 76})`; g.save()
    g.translate(((b.x0 + b.x1) / 2 + m.W) * k, ((b.z0 + b.z1) / 2 + m.H) * k)
    g.rotate(-(b.r ?? 0))
    const w = (b.x1 - b.x0) * k, d = (b.z1 - b.z0) * k
    g.fillRect(-w / 2, -d / 2, w, d); g.restore() } return c }
