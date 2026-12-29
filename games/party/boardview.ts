/** Bàn hội 3D: đảo nổi dựng từ đồ thị ô, đồ trên bàn, vũ khí, quái và ống kính đi theo người đang chơi. */
import { canvasTex, scatter, sky, type Particles } from '@arcade/kit3d'
import { rng } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { boardById, type BoardId, type Tile } from './boards'
import type { BoardState } from './board'
import { SHOW } from './board'
import { W, WEAPONS } from './weapons'
import { geo, MAT, model, solid, sprite } from './props'

const { PI, sin, cos, max, min, abs, hypot, atan2, exp, floor } = Math
const V3 = THREE.Vector3
export const TILE: Record<Tile, [color: string, name: string]> = { start: ['#fff4dc', 'Xuất phát'], plus: ['#2f8fe8', 'Lộc: thêm xu'], heal: ['#ff7aa8', 'Quán nước: hồi máu'], trap: ['#e0392e', 'Bẫy chông: mất máu'], item: ['#2fae62', 'Nhặt đồ nghề'], event: ['#8a4ae0', 'Tai hoạ của bàn'], land: ['#e8dcc0', 'Đất trống: chiếm được'], shop: ['#f0a020', 'Hàng xén'], cache: ['#4a5a8a', 'Hòm báu: đồ xịn'], duel: ['#2a2a3a', 'Thách đấu tay đôi'] }
/** Hình trên mặt ô, vẽ bằng nét to để nhìn từ xa vẫn rõ. */
function face(k: Tile) {
  return canvasTex(160, 160, (g) => {
    const [c] = TILE[k], ink = k === 'land' || k === 'start' ? '#8a6a3a' : '#ffffff'
    g.fillStyle = c; g.fillRect(0, 0, 160, 160); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 7; g.beginPath(); g.arc(80, 80, 69, 0, 7); g.stroke()
    g.strokeStyle = g.fillStyle = ink; g.lineWidth = 13; g.lineCap = g.lineJoin = 'round'
    const path = (p: number[][], close = false, fill = false) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); fill ? g.fill() : g.stroke() }
    if (k === 'plus') { path([[80, 48], [80, 112]]); path([[48, 80], [112, 80]]) }
    if (k === 'heal') { g.beginPath(); g.moveTo(80, 118); g.bezierCurveTo(22, 80, 44, 36, 80, 62); g.bezierCurveTo(116, 36, 138, 80, 80, 118); g.fill() }
    if (k === 'trap') for (const x of [44, 80, 116]) path([[x - 17, 112], [x, 48], [x + 17, 112]], true, true)
    if (k === 'item') { g.fillRect(48, 76, 64, 42); g.fillRect(42, 60, 76, 14); g.lineWidth = 9; g.beginPath(); g.ellipse(66, 50, 13, 9, 0.4, 0, 7); g.ellipse(94, 50, 13, 9, -0.4, 0, 7); g.stroke(); g.fillStyle = c; g.fillRect(75, 60, 10, 58) }
    if (k === 'event') { g.font = "800 112px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.fillText('?', 80, 118) }
    if (k === 'land') { g.setLineDash([16, 18]); g.lineWidth = 9; g.beginPath(); g.arc(80, 80, 44, 0, 7); g.stroke() }
    if (k === 'start') { path([[50, 118], [50, 44], [112, 62], [50, 82]]) }
    if (k === 'shop') { path([[42, 50], [56, 50], [68, 98], [108, 98], [118, 62], [62, 62]]); g.beginPath(); g.arc(74, 116, 8, 0, 7); g.arc(102, 116, 8, 0, 7); g.fill() }
    if (k === 'cache') { path([[46, 74], [80, 44], [114, 74], [80, 118]], true) ; path([[46, 74], [114, 74]]) }
    if (k === 'duel') { path([[48, 48], [112, 112]]); path([[112, 48], [48, 112]]); g.lineWidth = 9; path([[44, 92], [68, 116]]); path([[116, 92], [92, 116]]) }
  })
}
/** Ảnh nhỏ của mặt ô để in trong bảng chú giải. */
const icons = new Map<Tile, string>()
export const tileIcon = (k: Tile) => { let u = icons.get(k); if (!u) icons.set(k, (u = (face(k).image as HTMLCanvasElement).toDataURL())); return u }
const faces = new Map<Tile, THREE.Material>()
const faceMat = (k: Tile) => { let m = faces.get(k); if (!m) faces.set(k, (m = new THREE.MeshStandardMaterial({ map: face(k), roughness: 0.55, emissive: '#ffffff', emissiveMap: face(k), emissiveIntensity: 0.16 }))); return m }

/** Mặt xúc xắc: số to, viền vàng. */
const nums = new Map<number, THREE.MeshStandardMaterial>()
const dieFace = (v: number) => { let m = nums.get(v); if (!m) nums.set(v, (m = new THREE.MeshStandardMaterial({ roughness: 0.32, emissive: '#ffffff', emissiveIntensity: 0.22, map: canvasTex(200, 200, (g) => {
  const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, '#e8483a'); q.addColorStop(1, '#a81e2a'); g.fillStyle = q; g.fillRect(0, 0, 200, 200); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.beginPath(); g.roundRect(17, 17, 166, 166, 30); g.stroke()
  g.fillStyle = '#ffd23f'; for (const [x, y] of [[36, 36], [164, 36], [36, 164], [164, 164]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill() }
  g.font = `800 ${v > 9 ? 112 : 142}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#5a0e18'; g.strokeText(String(v), 100, 150); g.fillStyle = '#fff6dc'; g.fillText(String(v), 100, 150)
}) }))), (m.emissiveMap = m.map); return m }

interface Look { sky: [string, string, string]; stars?: boolean; sun: number; amb: number; sunC: string; fog: [string, number, number]; top: string[]; path: string; rock: string[]; sea: string; seaY: number; glow?: number; edge: number }
const LOOK: Record<BoardId, Look> = {
  lang: { sky: ['#3a9ae0', '#9ad8f0', '#dff4e8'], sun: 2.7, amb: 1.25, sunC: '#fff0d0', fog: ['#cfeef0', 48, 130], top: ['#6cb84a', '#86c850', '#5aa844'], path: '#e8c98a', rock: ['#a07a50', '#7c5c40'], sea: '#2f9ec0', seaY: -1.6, edge: 3.3 },
  song: { sky: ['#ff9a5a', '#ffd08a', '#ffe8c0'], sun: 2.6, amb: 1.2, sunC: '#ffd8a0', fog: ['#ffe0b8', 48, 130], top: ['#e8d08a', '#8ac05a', '#d8c078'], path: '#c8935a', rock: ['#b08858', '#8a6844'], sea: '#2a9a9a', seaY: -0.15, edge: 2.5 },
  nui: { sky: ['#3a1a2a', '#a8402a', '#ff9a4a'], sun: 2.3, amb: 1.0, sunC: '#ffc890', fog: ['#c8603a', 45, 120], top: ['#7a6a5a', '#8a7a5e', '#6a5c54'], path: '#d8b088', rock: ['#5a4a4c', '#40343c'], sea: '#d8380c', seaY: -1.7, glow: 0.3, edge: 2.6 },
  ma: { sky: ['#0e1030', '#2a2a5a', '#5a4a7a'], stars: true, sun: 1.25, amb: 0.95, sunC: '#b8c8ff', fog: ['#3a3660', 30, 95], top: ['#4a6a58', '#3e5a54', '#5a7258'], path: '#a89a90', rock: ['#4c4658', '#383248'], sea: '#241f48', seaY: -1.7, edge: 3.2 },
  mix: { sky: ['#1a0e3a', '#6a2a8a', '#ff8ac0'], stars: true, sun: 2.0, amb: 1.2, sunC: '#ffd8ff', fog: ['#a05ab0', 45, 125], top: ['#5ab8a8', '#7a8ae0', '#4aa0b8'], path: '#ffe2b0', rock: ['#7a4a9a', '#553078'], sea: '#3a1a6a', seaY: -4.5, edge: 2.9 },
}
export interface BoardView {
  g: THREE.Group; look: Look; dome: THREE.Object3D; /** Ánh sáng thêm khi sét đánh hay lửa phun. */ flash: number
  pos(at: number): THREE.Vector3; ground(x: number, z: number): number
  /** Chỗ đứng của ghế i, đã tách khỏi người cùng ô. */ spot(s: BoardState, i: number): THREE.Vector3
  update(s: BoardState, color: (i: number) => string, t: number, dt: number, fx: Particles): void
  camera(s: BoardState, t: number, dt: number, cam: THREE.PerspectiveCamera): void
  event(k: string, e: any, s: BoardState, fx: Particles): void
}
export function makeBoard(id: string, seed: number): BoardView {
  const B = boardById(id, seed), L = LOOK[B.id], r = rng(seed + 5), g = new THREE.Group(), n = B.nodes, dome = sky(...L.sky, L.stars)
  const segs: number[][] = []; n.forEach((a) => { for (const j of a.next) { const b = n[j]; if (!a.air && !b.air) segs.push([a.x, a.y, a.z, b.x, b.y, b.z, 0]) } if (!a.air) segs.push([a.x, a.y, a.z, a.x, a.y, a.z, 0]) })
  for (const [x, z, R, y] of B.blobs) segs.push([x, y, z, x, y, z, R])
  // Độ cao mặt đất pha theo khoảng cách tới từng đoạn đường, ra khỏi mép thì dựng vách
  const field = (x: number, z: number): [h: number, d: number, road: number] => { let H = 0, S = 0, D = 99, P = 99; for (const [ax, ay, az, bx, by, bz, R] of segs) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, u = l ? max(0, min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0, raw = hypot(x - ax - dx * u, z - az - dz * u), d = max(0, raw - R), w = 1 / (d * d * d * d + 0.02); H += (ay + (by - ay) * u) * w; S += w; D = min(D, d); if (!R) P = min(P, raw) } return [H / S, D, P] }
  const wob = (x: number, z: number) => sin(x * 0.9 + seed) * 0.35 + sin(z * 1.1 + x * 0.4) * 0.35 + sin(x * 2.3 - z * 1.7) * 0.18
  const ground = (x: number, z: number) => { const [h, d] = field(x, z), e = L.edge + wob(x, z); return d < e ? h - 0.02 : L.seaY }
  { // Lưới đảo
    const X = 62, Z = 48, st = 0.46, nx = floor(X / st), nz = floor(Z / st), P = new Float32Array((nx + 1) * (nz + 1) * 3), C = new Float32Array(P.length), keep = new Uint8Array((nx + 1) * (nz + 1)), top = L.top.map((c) => new THREE.Color(c)), road = new THREE.Color(L.path), rock = L.rock.map((c) => new THREE.Color(c)), c = new THREE.Color()
    for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
      const x = -X / 2 + i * st, z = -Z / 2 + j * st, [h, d, p] = field(x, z), e = L.edge + wob(x, z), out = d - e, y = out < 0 ? h - 0.05 + (p > 1.5 ? wob(x * 1.7, z * 1.7) * 0.14 : 0) : h - min(h - L.seaY + 5, out * (3.4 + wob(z, x)) + 0.25)
      P[k * 3] = x + (out > 0 ? sin(z * 3 + x) * 0.12 : 0); P[k * 3 + 1] = y; P[k * 3 + 2] = z; keep[k] = y > L.seaY - 4 && out < 3.2 ? 1 : 0
      const v = (sin(x * 0.5 + seed) + sin(z * 0.6 - x * 0.2)) * 0.5
      if (out > -0.1) c.copy(rock[0]).lerp(rock[1], min(1, out * 0.6 + abs(wob(x, z)) * 0.5)); else { c.copy(top[0]).lerp(top[v > 0 ? 1 : 2], abs(v)); if (p < 1.35) c.lerp(road, min(1, (1.35 - p) * 3)) }
      const s = 0.93 + ((i * 7 + j * 13) % 5) * 0.03; C[k * 3] = c.r * s; C[k * 3 + 1] = c.g * s; C[k * 3 + 2] = c.b * s
    }
    const I: number[] = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; if (keep[a] + keep[b] + keep[d] + keep[e] >= 3) I.push(a, d, b, b, d, e) }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals()
    const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })); m.receiveShadow = m.castShadow = true; g.add(m)
  }
  const seaM = new THREE.MeshStandardMaterial({ color: L.sea, roughness: L.glow ? 0.9 : 0.25, metalness: 0.1, emissive: L.sea, emissiveIntensity: L.glow ?? 0.12, transparent: B.id === 'song', opacity: 0.86, flatShading: true })
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 180, 64, 52).rotateX(-PI / 2), seaM); sea.position.y = L.seaY; sea.receiveShadow = true; g.add(sea); const sp = sea.geometry.attributes.position as THREE.BufferAttribute, sx = Float32Array.from(sp.array)
  // Cầu gỗ và cọc cho lối đi trên không
  g.add(solid('bridge' + B.id + seed, (b) => {
    n.forEach((a, i) => { for (const j of a.next) { const e = n[j]; if (!a.air && !e.air) { const u = 0.5, L2 = hypot(e.x - a.x, e.z - a.z); if (L2 > 1.6) b.cone(0.16, 0.34, '#fff6e0', [a.x + (e.x - a.x) * u, a.y + (e.y - a.y) * u + 0.07, a.z + (e.z - a.z) * u], [PI / 2, atan2(e.x - a.x, e.z - a.z), 0].slice() as any, 3); continue }
      const dx = e.x - a.x, dz = e.z - a.z, l = hypot(dx, dz), yaw = atan2(dx, dz), k = Math.ceil(l / 0.42); const free = (u: number) => { const [h, d] = field(a.x + dx * u, a.z + dz * u); return d > L.edge - 1.2 || h < a.y + (e.y - a.y) * u - 0.35 }; for (let q = 1; q < k; q++) { const u = q / k; if (free(u)) b.box(1.25, 0.09, 0.32, q % 2 ? '#b8824a' : '#a87240', [a.x + dx * u, a.y + (e.y - a.y) * u - 0.04 - sin(u * PI) * 0.12, a.z + dz * u], [0, yaw, 0]) }
      for (const s of [-1, 1]) for (const u of [0.02, 0.5, 0.98]) if (free(u)) b.cyl(0.05, 0.05, 0.7, '#7c5230', [a.x + dx * u + cos(yaw) * s * 0.6, a.y + (e.y - a.y) * u + 0.25, a.z + dz * u - sin(yaw) * s * 0.6], undefined, 6) }
      if (a.air) { b.cyl(1.1, 1.0, 0.16, '#9a6a3a', [a.x, a.y - 0.05, a.z], undefined, 12); const h = a.y - L.seaY + 2; b.cyl(0.14, 0.18, h, '#7c5230', [a.x, a.y - h / 2, a.z], undefined, 7) } if (i < 0) return })
  }))
  // Ô: đế và mặt vẽ, gộp theo loại
  const base = new THREE.CylinderGeometry(0.86, 0.95, 0.2, 22), rim = new THREE.MeshStandardMaterial({ color: '#fff0d0', roughness: 0.7 }), topG = new THREE.CircleGeometry(0.76, 28).rotateX(-PI / 2)
  g.add(scatter(base, rim, n.map((a) => ({ x: a.x, y: a.y + 0.06, z: a.z }))))
  for (const k of Object.keys(TILE) as Tile[]) { const l = n.filter((a) => a.k === k).map((a) => ({ x: a.x, y: a.y + 0.168, z: a.z })); if (l.length) { const m = scatter(topG, faceMat(k), l, false); m.receiveShadow = true; g.add(m) } }
  // Đồ trang trí rải bên đường, chừa chỗ cho ô và ống kính
  const put = (name: string, cnt: number, s: [number, number], d0: number, d1: number, o: { sea?: boolean; face?: boolean; gap?: number } = {}) => {
    const tall = ['tree', 'nha1', 'nha2', 'dua', 'caykho'].includes(name) // vật cao không đứng chắn giữa ống kính và ô
    const l: { x: number; y: number; z: number; s: number; r: number }[] = []
    for (let k = 0; k < cnt * 60 && l.length < cnt; k++) { const x = (r() - 0.5) * (o.sea ? 90 : 58), z = (r() - 0.5) * (o.sea ? 60 : 44), [h, d, p] = field(x, z), D = o.sea ? d : min(p, d + 1.6); if (o.sea ? d < 6 || d > 26 : p < d0 || d > d1) continue; if (tall && !o.sea && n.some((q) => abs(q.x - x) < (name === 'tree' ? 3.1 : name === 'dua' ? 2.4 : 1.9) && z > q.z - 0.4 && z - q.z < (name === 'tree' ? 7.5 : 5.6) + q.y * 0.2)) continue; if (D < 0 || busy.some(([a, b, q]) => hypot(a - x, b - z) < q + (o.gap ?? 0.9))) continue; const q = s[0] + r() * (s[1] - s[0]); busy.push([x, z, (o.gap ?? 0.9) * 0.8]); l.push({ x, y: o.sea ? L.seaY : h - 0.12, z, s: q, r: o.face ? (r() - 0.5) * 0.7 : r() * 6.28 }) }
    if (l.length) g.add(scatter(geo(name), MAT, l))
  }
  const busy: [number, number, number][] = []
  if (B.id === 'lang') { const d = model('dinh', '#ffffff', 0.62); d.position.set(0, ground(0, -1), -1); g.add(d); busy.push([0, -1, 4.5]); put('nha1', 5, [0.8, 0.95], 2.7, 2.4, { face: true, gap: 2.1 }); put('nha2', 5, [0.8, 1], 2.5, 2.6, { face: true, gap: 1.9 }); put('hay', 5, [0.6, 0.8], 1.8, 2.8, { gap: 1.1 }); put('tree', 11, [0.5, 0.8], 2, 2.8, { gap: 1.2 }); put('dua', 9, [0.9, 1.25], 1.8, 3, { gap: 1 }); put('da', 12, [0.4, 0.8], 1.6, 3.4) }
  if (B.id === 'song') { put('nha2', 5, [0.75, 0.9], 2.1, 2.2, { face: true, gap: 1.8 }); put('dua', 18, [0.9, 1.3], 1.5, 2.2, { gap: 1 }); put('da', 14, [0.4, 0.8], 1.4, 2.6); put('ghe', 22, [0.9, 1.3], 0, 0, { sea: true, gap: 3 }); put('coc', 16, [0.9, 1.1], 0, 0, { sea: true, gap: 1.5 }) }
  if (B.id === 'nui') { put('da', 60, [0.5, 1.25], 1.45, 2.4, { gap: 0.6 }); put('caykho', 14, [0.6, 0.95], 1.5, 2.3); put('denda', 12, [0.7, 0.9], 1.35, 2.2) }
  if (B.id === 'ma') { put('bia', 55, [0.7, 1.1], 1.5, 2.9, { face: true, gap: 0.7 }); put('caykho', 20, [0.8, 1.3], 1.6, 2.9, { gap: 1.1 }); put('denda', 18, [0.8, 1], 1.35, 2.4); put('da', 12, [0.4, 0.8], 1.5, 3) }
  if (B.id === 'mix') { const cry = solid('crys', (b) => { for (const [x, z, h, a, c] of [[0, 0, 1.5, 0, '#ff8ad8'], [0.35, 0.1, 0.9, -0.35, '#8af0ff'], [-0.32, 0.12, 1.0, 0.3, '#c8a0ff']] as const) b.cone(0.24, h, c, [x, h / 2 - 0.1, z], [0, 0, a], 5) }, true); const pts: any[] = []; for (let k = 0; k < 900 && pts.length < 34; k++) { const x = (r() - 0.5) * 56, z = (r() - 0.5) * 42, [h, d, p] = field(x, z); if (p < 1.6 || d > 2.4 || busy.some(([a, c, q]) => hypot(a - x, c - z) < q + 0.7)) continue; busy.push([x, z, 0.8]); pts.push({ x, y: h - 0.1, z, s: 0.6 + r() * 0.8, r: r() * 6 }) } g.add(scatter(cry.geometry, cry.material as THREE.Material, pts)); put('tree', 8, [0.5, 0.7], 2, 2.5, { gap: 1.2 }); put('da', 16, [0.4, 0.9], 1.5, 2.8) }
  const beside = (i: number, d = 1.55): THREE.Vector3 => { const a = n[i], b = n[a.next[0]], yaw = atan2(b.x - a.x, b.z - a.z); let best: THREE.Vector3 | null = null, bd = -1; for (const s of [-1, 1]) { const x = a.x + cos(yaw) * s * d, z = a.z - sin(yaw) * s * d, far = min(...n.map((q, j) => (j === i ? 9 : hypot(q.x - x, q.z - z)))) - (z > a.z + 0.3 ? 1.6 : 0); if (far > bd) { bd = far; best = new V3(x, a.y, z) } } return best! }
  n.forEach((a, i) => { if (a.grave) { const m = model('mieu', '#ffffff', 0.85); m.position.copy(beside(i, 1.7)); g.add(m) } if (a.k === 'shop') { const m = model('sap', '#ffffff', 0.9); m.position.copy(beside(i, 1.9)); g.add(m) } })

  // ---------- vật động ----------
  const add = <T extends THREE.Object3D>(o: T, on = false) => { o.visible = on; g.add(o); return o }
  const chests = [0, 1].map(() => { const q = new THREE.Group(), box = model('ruong', '#ffffff', 1.05), cup = model('cup', '#ffffff', 0.8), ray = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 14, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); ray.position.y = 7; cup.position.y = 1.5; q.add(box, cup, ray); return Object.assign(add(q), { cup }) })
  const caches = n.map((a, i) => (a.k === 'cache' ? i : -1)).filter((i) => i >= 0).map((i) => { const m = add(model('hom', '#ffffff', 0.9), true); m.position.copy(beside(i, 1.35)); return m })
  const own = new Map<number, { k: string; o: THREE.Object3D }>(), piles: THREE.Object3D[] = [], held = new THREE.Group(); let heldK = -1
  const ghost = add(model('ma', '#ffffff', 0.85)), ke = add(model('ke', '#ffffff', 1.15)), keAt = new V3(), ghAt = new V3(); (ghost as THREE.Mesh).material = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.82, emissive: '#8affd8', emissiveIntensity: 0.35 })
  const flat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
  const zoneM = flat('#ff2a1a', 0.5), zone = [...Array(n.length)].map((_, i) => { const m = add(new THREE.Mesh(new THREE.CircleGeometry(1.35, 26).rotateX(-PI / 2), zoneM)); m.position.set(n[i].x, n[i].y + 0.24, n[i].z); m.renderOrder = 4; return m })
  const coneM = flat('#ffe34d', 0.42); let cone: THREE.Mesh | null = null, coneK = -1; const ringT = [...Array(8)].map(() => { const m = add(new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 32).rotateX(-PI / 2), flat('#ff3a2a', 0.95))); m.renderOrder = 5; return m })
  const mitO = add(model('w5')), mitR = add(new THREE.Mesh(new THREE.RingGeometry(2.86, 3, 48).rotateX(-PI / 2), flat('#ff5a2a', 0.85)))
  const pestle = add(model('w7', '#ffffff', 1.25)), rocket = add(model('w8', '#ffffff', 1.1)), jar = add(model('w13', '#ffffff', 0.7)), box = add(model('w10', '#ffffff', 1.2)), drum = add(model('w11', '#ffffff', 1)), hive = add(model('w3', '#ffffff', 0.9)), bowl = add(model('w2', '#ffffff', 0.8))
  const bees = new THREE.InstancedMesh(geo('ong1'), MAT, 26); bees.frustumCulled = false; add(bees); const D = new THREE.Object3D()
  const boltM = new THREE.MeshBasicMaterial({ color: '#fff8c0', toneMapped: false }), bolt = add(new THREE.Group()); { let y = 0, x = 0, z = 0; for (let k = 0; k < 9; k++) { const y2 = y + 2, x2 = (r() - 0.5) * 1.6, z2 = (r() - 0.5) * 1; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13 + k * 0.02, 0.1 + k * 0.02, hypot(x2 - x, 2, z2 - z) + 0.1, 6), boltM); m.position.set((x + x2) / 2, y + 1, (z + z2) / 2); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(x2 - x, 2, z2 - z).normalize()); bolt.add(m); y = y2; x = x2; z = z2 } }
  const herd = B.id === 'lang' ? [0, 1, 2].map(() => add(model('trau', '#ffffff', 1))) : [], peak = n.length && B.id === 'nui' ? new V3(0, 10.1, -19.5) : null, dragon = peak ? add(new THREE.Group(), true) : null, meteors = B.id === 'mix' ? [...Array(10)].map(() => add(solid('met', (b) => { b.ball(0.7, '#5a3a4a'); b.ball(0.5, '#ff7a2a', [0.2, 0.3, 0.2]) }, true))) : []
  if (dragon && peak) { const head = model('rong', '#ffffff', 1.15); head.position.set(0, 1.4, 0.6); dragon.add(head); for (let k = 0; k < 7; k++) { const a = k * 0.9, m = model('dot', '#ffffff', 1.1 - k * 0.06); m.position.set(sin(a) * 1.5, 0.2 + max(0, 0.9 - k * 0.2), -0.6 - cos(a) * 1.2); dragon.add(m) } dragon.position.copy(peak); dragon.userData.head = head }
  const die = add(new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.3, 1.3, 4, 0.2), [4, 7, 2, 5, 1, 8].map(dieFace))); die.castShadow = true; let dieN = 0
  const arrows = [0, 1, 2].map(() => { const m = add(solid('arr3', (b) => { b.box(0.34, 0.14, 0.8, '#ffd23f', [0, 0, -0.2]); b.cone(0.5, 0.7, '#ffd23f', [0, 0, 0.5], [PI / 2, 0, 0], 3) }, true)); return m })
  const marker = add(solid('mark', (b) => { b.cone(0.32, 0.5, '#ffd23f', [0, 0, 0], [PI, 0, 0], 4) }, true))
  const spot = (s: BoardState, i: number) => { const q = s.seats[i], here = s.seats.map((o, j) => (o.at === q.at ? j : -1)).filter((j) => j >= 0 && j !== s.cur), k = here.indexOf(i), c = here.length, a = n[q.at], v = new V3(a.x, a.y + 0.17, a.z); if (i === s.cur || (c === 1 && s.seats[s.cur]?.at !== q.at)) return v; const R = c > 4 ? 1.5 : 1.12, u = (k / c) * PI * 2 + 0.6; return v.add(new V3(cos(u) * R, a.air ? 0 : -0.1, sin(u) * R)) }
  const pos = (i: number) => new V3(n[i].x, n[i].y + 0.17, n[i].z), mid = new V3(), P = new V3(0, 30, 28), T = new V3(), wantP = new V3(), wantT = new V3(); let shake = 0, keT = -9, cut = true, stormT = 0
  const over = () => { if (peak) { wantT.set(0, 1, 0.5); wantP.set(0, 34, 29) } else { wantT.set(-1.5, 0.5, 1.5); wantP.set(-1.5, 30, 25) } }

  const v: BoardView = {
    g, look: L, dome, flash: 0, pos, ground, spot,
    update(s, color, t, dt, fx) {
      v.flash = max(0, v.flash - dt * 3); stormT = t
      for (let i = 0; i < sp.count; i++) sp.array[i * 3 + 1] = sin(sx[i * 3] * 0.35 + t) * 0.09 + cos(sx[i * 3 + 2] * 0.4 + t * 0.8) * 0.09; sp.needsUpdate = true
      chests.forEach((c, i) => { c.visible = i < s.chests.length; if (!c.visible) return; const p = pos(s.chests[i]); c.position.lerp(p, abs(c.position.x - p.x) + abs(c.position.z - p.z) > 0.01 ? 1 : 1); c.cup.rotation.y = t * 1.6; c.cup.position.y = 1.55 + sin(t * 2.4) * 0.14; const here = s.seats.some((q) => q.at === s.chests[i]); c.position.z -= here ? 1 : 0; if (Math.random() < dt * 6) fx.emit({ x: p.x, y: p.y + 1.6, z: p.z, spread: 1.6, color: '#ffe34d', size: 0.14, life: 0.8, glow: 1 }) })
      caches.forEach((m, i) => { const on = s.caches[i]?.[1] === 0; m.visible = true; m.scale.setScalar(on ? 0.9 + sin(t * 3) * 0.03 : 0.5); m.rotation.y = on ? sin(t * 1.2) * 0.2 : 0 })
      for (const [at, who, k] of s.owned) { const key = k + color(who), o = own.get(at); if (o?.k === key) continue; o?.o.removeFromParent(); const m = model(k ? 'mieng' : 'tram', color(who), 0.95); m.position.copy(beside(at, 1.25)); g.add(m); own.set(at, { k: key, o: m }) }
      while (piles.length < s.piles.length) piles.push(add(solid('pile', (b) => { for (let k = 0; k < 9; k++) b.cyl(0.17, 0.17, 0.07, k % 2 ? '#ffd23f' : '#f0a820', [cos(k * 2.4) * 0.22 * (k > 5 ? 0.3 : 1), 0.05 + floor(k / 4) * 0.08, sin(k * 2.4) * 0.22 * (k > 5 ? 0.3 : 1)], [k * 0.05, 0, 0.06], 12) }, true)))
      piles.forEach((m, i) => { const q = s.piles[i]; m.visible = !!q; if (q) { const p = pos(q[0]); m.position.set(p.x + 0.35, p.y + 0.04, p.z + 0.45); m.scale.setScalar(min(1.8, 0.8 + q[1] * 0.02)) } })
      // Quái lướt theo đường tới con mồi
      const glide = (o: THREE.Object3D, at: number, cur: THREE.Vector3, lift: number, off: [number, number]) => { const p = pos(at); p.x += off[0]; p.z += off[1]; if (!o.visible) cur.copy(p); o.visible = true; const d = cur.distanceTo(p); if (d > 0.05) { o.rotation.y = atan2(p.x - cur.x, p.z - cur.z); cur.lerp(p, min(1, (dt * max(9, d * 3)) / d)) } else o.rotation.y *= 1 - min(1, dt * 3); o.position.copy(cur); o.position.y += lift + sin(t * 2.6) * 0.12 }
      if (s.ghost) glide(ghost, s.ghost.at, ghAt, 0.35, [0.7, -0.8]); else ghost.visible = false
      if (s.ke >= 0) { glide(ke, s.ke, keAt, 0.05, [-0.8, -0.7]); ke.rotation.z = sin(t * 3) * 0.05 }
      // Vùng nguy hiểm và mối nguy riêng của bàn
      const hot = s.sub === 'event', left = s.t - 1.1; zoneM.opacity = 0.28 + abs(sin(t * 8)) * 0.4; zone.forEach((m, i) => (m.visible = hot && left > 1.35 && s.zone.includes(i)))
      if (hot && B.id === 'lang') { const u = max(0, min(1, (1.9 - left) / 1.1)) * (s.zone.length + 2) - 1; herd.forEach((m, k) => { const q = u - k * 1.1, i = floor(q), a = s.zone[max(0, min(s.zone.length - 1, i))], b = s.zone[max(0, min(s.zone.length - 1, i + 1))]; m.visible = left < 2 && q > -1 && q < s.zone.length; if (!m.visible) return; const A = pos(a), C = pos(b), f = q - i; m.position.copy(A).lerp(C, max(0, min(1, f))); m.position.y += abs(sin(t * 16 + k)) * 0.35; if (a !== b) m.rotation.y = atan2(C.x - A.x, C.z - A.z); m.rotation.x = sin(t * 16 + k) * 0.12; fx.emit({ x: m.position.x, y: m.position.y + 0.2, z: m.position.z, color: '#e0c8a0', n: 2, spread: 2, size: 0.5, life: 0.5, vy: 1 }) }) } else herd.forEach((m) => (m.visible = false))
      sea.position.y += ((hot && B.id === 'song' && left < 2.3 ? 0.95 : L.seaY) - sea.position.y) * min(1, dt * (hot ? 3.2 : 1.6))
      if (dragon) { const h = dragon.userData.head as THREE.Object3D, tz = hot && s.zone.length ? pos(s.zone[floor(s.zone.length / 2)]) : null; h.rotation.y += ((tz ? atan2(tz.x - peak!.x, tz.z - peak!.z) : sin(t * 0.4) * 0.5) - h.rotation.y) * min(1, dt * 4); h.position.y = 1.4 + sin(t * 1.4) * 0.12; if (tz && left < 1.9 && left > 0.7) { const from = new V3(peak!.x + sin(h.rotation.y) * 2, peak!.y + 1.9, peak!.z + 0.6 + cos(h.rotation.y) * 2), d = tz.clone().sub(from); for (let k = 0; k < 5; k++) fx.emit({ x: from.x, y: from.y, z: from.z, vx: d.x * 1.7, vy: d.y * 1.7, vz: d.z * 1.7, spread: 2.6, color: k % 2 ? '#ff7a1a' : '#ffd23f', size: 0.7, grow: 1.6, life: 0.62, glow: 1 }) } }
      meteors.forEach((m, k) => { const a = s.zone.length ? n[s.zone[floor((k / meteors.length) * s.zone.length)]] : null, u = (left - 1.45) / 0.8; m.visible = hot && !!a && u > 0 && u < 1.2; if (m.visible && a) { m.position.set(a.x + u * 6, a.y + u * 16, a.z - u * 3); m.rotation.set(t * 5, t * 4, 0); fx.emit({ x: m.position.x, y: m.position.y, z: m.position.z, color: '#ffa03a', n: 2, spread: 0.8, size: 0.6, life: 0.4, glow: 1 }) } })
      // Ngắm: quạt đánh, vòng đỏ dưới người bị nhắm
      const a = s.aim, A = s.act, me = s.cur >= 0 ? pos(s.seats[s.cur].at) : null
      if (cone) cone.visible = false; let tg: number[] = []
      if (a && me && (a.k === W.dam || a.k === W.bap || a.k === W.nam)) { const w = WEAPONS[a.k]; if (coneK !== a.k) { cone?.removeFromParent(); coneK = a.k; cone = new THREE.Mesh(new THREE.CircleGeometry(w.range!, 30, -w.cone! - PI / 2, w.cone! * 2).rotateX(-PI / 2).rotateY(PI), coneM); cone.renderOrder = 4; g.add(cone) } cone!.visible = true; cone!.position.set(me.x, me.y + 0.35, me.z); cone!.rotation.y = a.a + PI; tg = s.seats.map((q, j) => j).filter((j) => { if (j === s.cur || s.seats[j].hp <= 0) return false; const p = pos(s.seats[j].at), d = hypot(p.x - me.x, p.z - me.z), e = atan2(p.x - me.x, p.z - me.z) - a.a; return d <= w.range! && (d < 1.2 || abs(atan2(sin(e), cos(e))) < max(w.cone!, 0.75 / d)) }) }
      mitO.visible = mitR.visible = false
      if (a?.k === W.mit) { const y = ground(a.x, a.z); mitO.visible = mitR.visible = true; mitO.position.set(a.x, max(y, L.seaY + 0.1) + abs(sin(t * 14)) * 0.08, a.z); mitO.rotation.y = a.a; mitO.rotation.z = sin(t * 14) * 0.06; mitR.position.set(a.x, max(y, L.seaY) + 0.3, a.z); fx.emit({ x: a.x, y: mitO.position.y + 1.1, z: a.z, color: '#ffb03a', size: 0.2, spread: 1, life: 0.3, glow: 1 }); tg = s.seats.map((_, j) => j).filter((j) => { const p = pos(s.seats[j].at); return s.seats[j].hp > 0 && hypot(p.x - a.x, p.z - a.z) < 3 }) }
      if (A && !A.done && A.k !== W.pho && A.k !== W.rom) tg = A.to
      ringT.forEach((m, i) => { m.visible = i < tg.length; if (m.visible) { const p = spot(s, tg[i]); m.position.set(p.x, p.y + 0.12, p.z); m.scale.setScalar(1 + sin(t * 9) * 0.12) } })
      // Đồ cầm tay
      const hk = a ? a.k : A && !A.done && [W.dam, W.bap, W.nam, W.loi, W.dau].includes(A.k as any) ? A.k : A && (A.k === W.dam || A.k === W.bap) && A.t < A.hit + 0.5 ? A.k : -1
      if (hk !== heldK) { heldK = hk; held.clear(); if (hk >= 0 && hk !== W.mit) held.add(model('w' + hk, '#ffffff', hk === W.dam ? 1.15 : hk === W.chay ? 0.35 : hk === W.phao ? 0.6 : 0.85)) }
      if (hk >= 0 && me) { if (!held.parent) g.add(held); const dir = a && a.k !== W.mit ? a.a : A?.a ?? 0, pre = A ? min(1, A.t / A.hit) : 0, hitK = A && A.k === W.dam ? (A.done ? max(0, 1 - (A.t - A.hit) * 3) * 1.7 : -pre * 0.7) : A?.done ? -max(0, 0.4 - (A.t - A.hit)) : 0, face2 = WEAPONS[hk].aim === 'dir'; held.visible = true; held.position.set(me.x + sin(dir) * (0.75 + hitK) , me.y + (face2 ? 0.95 : 2.35 + sin(t * 3) * 0.08), me.z + cos(dir) * (0.75 + hitK)); held.rotation.y = face2 ? dir : t * 1.5 } else held.visible = false
      // Diễn từng món
      for (const o of [pestle, rocket, jar, box, drum, hive, bowl, bees, bolt]) o.visible = false
      if (A && me) {
        const u = A.t / A.hit, w = A.t - A.hit, to = A.to.length ? spot(s, A.to[0]) : me
        if (A.k === W.chay) { pestle.visible = true; pestle.position.set(to.x, to.y + (w < 0 ? 14 * (1 - u ** 3) + 0.1 : min(14, max(0, w - 0.5) * 16)), to.z); pestle.rotation.y = t * 2 }
        if (A.k === W.phao) { rocket.visible = true; const q = s.seats[A.by], f = pos(q.from), k = pos(q.at), h = f.clone().lerp(k, q.hop); rocket.position.set(h.x, h.y + (A.done ? 0.75 : 0.45 + sin(t * 40) * 0.05), h.z); if (q.from !== q.at) rocket.rotation.y = atan2(k.x - f.x, k.z - f.z); const b = rocket.rotation.y; fx.emit({ x: h.x - sin(b) * 0.9, y: rocket.position.y, z: h.z - cos(b) * 0.9, vx: -sin(b) * 5, vz: -cos(b) * 5, color: '#ff9a2a', n: 3, spread: 1.2, size: 0.45, grow: 1, life: 0.4, glow: 1 }) }
        if (A.k === W.mam && w < 0.05) { jar.visible = true; jar.position.copy(me).lerp(to, min(1, u)); jar.position.y += 1.4 + sin(min(1, u) * PI) * 3.4 - u * 0.8; jar.rotation.set(t * 9, 0, t * 5) }
        if (A.k === W.qua) { box.visible = true; box.position.set(me.x, me.y, me.z + 1.3); box.rotation.z = w < 0 ? sin(t * 38) * 0.14 * u : 0; box.scale.setScalar(1.2 * (w < 0 ? 1 + u * 0.25 : max(0, 1.3 - w * 2.4))) }
        if (A.k === W.ma) { drum.visible = true; drum.position.set(me.x, me.y, me.z + 1.1); drum.scale.setScalar(1 + abs(sin(t * 9)) * 0.1) }
        if (A.k === W.pho) { bowl.visible = A.t < 1.2; bowl.position.set(me.x, me.y + 1.05 + min(0.25, A.t * 0.4), me.z + 0.6); bowl.rotation.x = -min(1.1, A.t * 1.2) * 0.6; if (bowl.visible) fx.emit({ x: me.x, y: bowl.position.y + 0.4, z: bowl.position.z, vy: 1.2, color: '#ffffff', size: 0.24, spread: 0.4, life: 0.6 }) }
        if (A.k === W.ong) { hive.visible = w < 0.4; hive.position.set(me.x, me.y + 1.9 + sin(min(1, u) * PI) * 0.8, me.z); hive.rotation.y = t * 8; bees.visible = u > 0.5; const R = min(6, max(0.6, (A.t - 0.4) * 7)); for (let k = 0; k < 26; k++) { const q = k * 2.4 + t * (5 + (k % 3)), R2 = R * (0.35 + ((k * 7) % 10) / 15); D.position.set(me.x + cos(q) * R2, me.y + 1 + sin(t * 6 + k) * 0.5, me.z + sin(q) * R2); D.rotation.y = -q; D.scale.setScalar(1.6); D.updateMatrix(); bees.setMatrixAt(k, D.matrix) } bees.instanceMatrix.needsUpdate = true }
        if (A.k === W.nam && A.to.length && u < 1.6) for (const j of A.to) { const p = spot(s, j), k = Math.random(); fx.emit({ x: p.x + (me.x - p.x) * k, y: p.y + 1, z: p.z + (me.z - p.z) * k, vx: (me.x - p.x) * 1.5, vz: (me.z - p.z) * 1.5, color: '#ffd23f', n: 2, size: 0.22, spread: 0.7, life: 0.4, glow: 0.7 }) }
        if (A.k === W.loi && w > 0 && w < 0.34) { bolt.visible = floor(t * 30) % 3 !== 0; bolt.position.copy(to) }
        if (A.k === W.trao && w < 0.2) for (const p of [me, to]) { const q = t * 14; fx.emit({ x: p.x + cos(q), y: p.y + u * 2, z: p.z + sin(q), color: '#c08aff', n: 2, size: 0.26, life: 0.5, glow: 1 }) }
      }
      // Mũi tên chỉ ngã rẽ, dấu trên đầu người đang tới lượt
      arrows.forEach((m, i) => { const at = s.ask?.at[i]; m.visible = at !== undefined && !!me; if (m.visible) { const p = pos(at!), d = p.clone().sub(me!); m.position.copy(me!).lerp(p, 0.62 + sin(t * 6) * 0.06); m.position.y += 0.75; m.rotation.y = atan2(d.x, d.z) } })
      die.visible = !!me && !s.map && (s.sub === 'menu' || s.sub === 'dice')
      if (die.visible) {
        const u = s.sub === 'dice' ? max(0, s.t - SHOW) : -1, w = s.sub === 'dice' ? max(0, SHOW - s.t) : 0; if (s.sub === 'dice' && dieN !== s.roll) { dieN = s.roll; (die.material as THREE.Material[])[4] = dieFace(s.roll) }
        // Lăn chậm dần rồi dừng đúng mặt số quay về ống kính
        if (u < 0) { die.rotation.set(t * 0.7, t * 1.1, 0); die.scale.setScalar(0.86) } else { die.rotation.set(-0.6 + u * 8 + u * u * 5, u * 11 + u * u * 3, u * 4); die.scale.setScalar(1 + (w ? 0.35 * exp(-w * 5) + 0.12 : 0)) }
        die.position.set(me!.x, me!.y + 3.5 + (u < 0 ? sin(t * 2.4) * 0.12 : u > 0 ? abs(sin(u * 7)) * 0.35 : abs(sin(min(PI, w * 9))) * 0.45), me!.z)
      }
      marker.visible = !!me && !die.visible && s.sub !== 'act' && s.sub !== 'aim'; if (marker.visible) { const q = s.seats[s.cur], p = pos(q.from).lerp(pos(q.at), q.hop); marker.position.set(p.x, p.y + 3.05 + sin(t * 5) * 0.12, p.z); marker.rotation.y = t * 2 }
      v.flash = max(v.flash, A?.k === W.loi && !A.done ? -0.7 * min(1, A.t / A.hit) : 0)
    },
    camera(s, t, dt, cam) {
      const q = s.cur >= 0 ? s.seats[s.cur] : null, p = q ? pos(q.from).lerp(pos(q.at), q.hop) : null, A = s.act, a = s.aim; let sp2 = 3.2
      const near = (c: THREE.Vector3, d: number, h = 0.72) => { const o = d * (d > 14 ? 0.13 : 0.07); wantT.set(c.x - o, c.y + 1.1, c.z); wantP.set(c.x - o, c.y + 1 + d * h, c.z + d * 0.86) }
      const two = (x: THREE.Vector3, y: THREE.Vector3) => { mid.copy(x).lerp(y, 0.5); near(mid, max(10.5, x.distanceTo(y) * 1.15 + 5), 0.85) }
      if (s.sub === 'open') {
        // Mỗi trang hướng dẫn nhìn đúng thứ đang nói tới
        const k = sin(s.clock * 0.13) * 0.32, wide = () => { wantT.set(0, 1, 1.5); wantP.set(sin(k) * 33, 20, cos(k) * 31) }
        if (s.slide === 0) s.clock < 2.6 ? wide() : near(pos(s.chests[0]), 10); else if (s.slide === 1 || s.slide === 4) near(pos(0), 10.5); else if (s.slide === 3 && peak) { wantT.copy(peak).setY(peak.y + 0.5); wantP.set(peak.x + 3, peak.y + 4, peak.z + 15) } else wide()
        if (cut) P.copy(wantP); sp2 = 1.8
      }
      else if (s.map && p) { const [x, z] = (s as any).look ?? [0, 0]; wantT.set(x, 0, z); wantP.set(x, 19, z + 15) }
      else if (s.sub === 'event') { if (s.zone.length) { mid.set(0, 0, 0); for (const i of s.zone) mid.add(pos(i)); mid.divideScalar(s.zone.length); const R = max(...s.zone.map((i) => mid.distanceTo(pos(i)))); near(mid, min(36, max(15, R * 1.7 + 6)), 0.95) } }
      else if (t - keT < 2 && s.ke >= 0) near(pos(s.ke), 10)
      else if (s.sub === 'ghost' && s.ghost) near(pos(s.ghost.at), 11)
      else if (s.sub === 'night' && s.ke >= 0) near(pos(s.ke), 11)
      else if (s.sub === 'bonus') { wantT.set(0, 1, 0); wantP.set(sin(t * 0.12) * 30, 20, cos(t * 0.12) * 30); sp2 = 1.5 }
      else if (!p) over()
      else if (a?.k === W.mit) near(mid.set(a.x, max(0, ground(a.x, a.z)), a.z), 13, 0.95)
      else if (a && WEAPONS[a.k].aim === 'dir') { const w = WEAPONS[a.k].range!; near(mid.copy(p).add(new V3(sin(a.a) * w * 0.3, 0, cos(a.a) * w * 0.3)), 9 + w * 0.75, 1) }
      else if (a) { near(p, 13) }
      else if (A && A.k === W.phao) near(p, 12)
      else if (A && A.to.length && A.to[0] !== A.by) { const o = spot(s, A.to[0]); WEAPONS[A.k].aim === 'dir' || A.k === W.mam || A.k === W.ong ? two(p, o) : near(o, 10) }
      else if (A?.k === W.mit) near(mid.set(A.x, max(0, ground(A.x, A.z)), A.z), 12)
      else if (s.sub === 'turn') { near(p, 9, 0.5); wantT.y += 1.5; wantP.y += 0.6 }
      else if (s.sub === 'dice') near(mid.copy(p).setY(p.y + 1.1), 10, 0.66)
      else if (s.sub === 'move') near(p, 11.5)
      else if (s.sub === 'ask') near(p, s.ask?.k === 'branch' ? 13.5 : 9.5)
      else near(p, 9.5, 0.6)
      const far = P.distanceTo(wantP) > 34 && s.sub !== 'open' && s.sub !== 'order' && s.sub !== 'event', k = cut || far ? 1 : 1 - exp(-dt * sp2); cut = false
      P.lerp(wantP, k); T.lerp(wantT, k); shake = max(0, shake - dt * 2.2); const h = shake * shake * 0.7
      cam.position.set(P.x + sin(t * 47) * h, P.y + sin(t * 53 + 1) * h, P.z); cam.lookAt(T.x + sin(t * 41) * h * 0.5, T.y, T.z)
    },
    event(k, e, s, fx) {
      const at = (i: number) => spot(s, i), burst = (p: THREE.Vector3, c: string, c2: string, m = 26, sp = 6) => { fx.emit({ x: p.x, y: p.y + 0.9, z: p.z, color: c, n: m, spread: sp, vy: 2, size: 0.3, life: 0.6, gravity: 9 }); fx.emit({ x: p.x, y: p.y + 0.7, z: p.z, color: c2, n: m >> 2, spread: sp * 0.5, size: 0.45, grow: 1, life: 0.35 }) }
      if (k === 'hurt') { shake = max(shake, 0.55); burst(at(e.x), '#ff6a4a', '#fff0d0'); if (e.z) burst(at(e.x), '#ffd23f', '#ffd23f', 14, 5) }
      else if (k === 'die') { shake = 1; burst(at(e.x), '#ff4a3a', '#ffd23f', 50, 9) }
      else if (k === 'rolled') { const p = at(e.x); for (const c of ['#ffd23f', '#fff6dc', '#ff6a5a']) fx.emit({ x: p.x, y: p.y + 3.5, z: p.z, color: c, n: 12, spread: 5, vy: 1, size: 0.2, life: 0.7, gravity: 6, glow: 0.6 }) }
      else if (k === 'blast') { shake = 1; const y = max(0, ground(e.x, e.z)); fx.emit({ x: e.x, y: y + 0.6, z: e.z, color: '#ffb03a', n: 60, spread: 9, vy: 3, size: 0.8, life: 0.7, glow: 1, gravity: 5 }); fx.emit({ x: e.x, y: y + 0.6, z: e.z, color: '#c8d85a', n: 26, spread: 8, vy: 5, size: 0.4, life: 1, gravity: 14 }); sfx('boom') }
      else if (k === 'ke') { keT = stormT; const p = pos(e.a); fx.emit({ x: p.x, y: p.y + 1, z: p.z, color: '#5a4a8a', n: 40, spread: 4, size: 0.8, grow: 1.5, life: 0.9 }) }
      else if (k === 'strike') { shake = 0.9; if (B.id === 'mix' || B.id === 'nui') for (const i of s.zone) if (Math.random() < 0.6) { const p = pos(i); fx.emit({ x: p.x, y: p.y + 0.4, z: p.z, color: '#ff8a2a', n: 12, spread: 5, vy: 2, size: 0.6, life: 0.6, glow: 1 }) } }
      else if (k === 'fire') { const p = at(e.x), A = s.act; if (e.a === W.bap && A) setTimeout(() => { for (let i = 0; i < 26; i++) { const q = 9 + Math.random() * 16; fx.emit({ x: p.x + sin(A.a) * 1.6, y: p.y + 1, z: p.z + cos(A.a) * 1.6, vx: sin(A.a + (Math.random() - 0.5) * 0.24) * q, vz: cos(A.a + (Math.random() - 0.5) * 0.24) * q, vy: 1, color: i % 3 ? '#fff6d8' : '#ffd860', size: 0.3, life: 0.5, gravity: 4 }) } sfx('shotgun') }, 220); if (e.a === W.loi) { v.flash = 0; setTimeout(() => { v.flash = 2.4; shake = 1; sfx('boom') }, 1500) } if (e.a === W.chay) setTimeout(() => { shake = 1; sfx('boom') }, 1090); if (e.a === W.dam) setTimeout(() => sfx('wave'), 380) }
      else if (k === 'cup') { const p = at(e.x); for (const c of ['#ffd23f', '#ff5a4a', '#5ac0ff', '#7dff9a']) fx.emit({ x: p.x, y: p.y + 2.2, z: p.z, color: c, n: 26, spread: 6, vy: 6, size: 0.24, life: 1.5, gravity: 9 }) }
      else if (k === 'heal') { const p = at(e.x); fx.emit({ x: p.x, y: p.y + 0.4, z: p.z, color: '#7dff9a', n: 22, spread: 1.8, vy: 2.6, size: 0.26, life: 0.9, glow: 0.8 }) }
      else if (k === 'warp' || k === 'back') { const p = at(e.x); fx.emit({ x: p.x, y: p.y + 1, z: p.z, color: k === 'warp' ? '#c08aff' : '#bfe8ff', n: 34, spread: 4, size: 0.34, life: 0.7, glow: 1 }) }
      else if (k === 'spike') { const p = at(e.x); fx.emit({ x: p.x, y: p.y + 0.2, z: p.z, color: '#d8dce8', n: 16, spread: 3, vy: 7, size: 0.24, life: 0.4 }) }
      else if (k === 'block') { const p = at(e.x); fx.emit({ x: p.x, y: p.y + 1, z: p.z, color: '#ffe060', n: 30, spread: 5, size: 0.28, life: 0.7, gravity: 5 }) }
    },
  }
  return v
}
