// Mặt đất, cảnh vật theo vùng và cơ quan cố định của một màn.
import { canvasTex, loadParts, mesh, paint, scatter, tint } from '@arcade/kit3d'
import { rng } from '@arcade/sdk'
import * as THREE from 'three'
import url from './assets/tower.glb?url'
import { along, HX, HZ, nearLane, type Arena } from './stages'

const P = await loadParts(url), memo = new Map<string, THREE.BufferGeometry>()
export const part = (n: string, c = '#ffffff') => { const k = n + c; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], c))); return g }
/** Cảnh bị huỷ thì mẫu trong bộ nhớ đệm cũng phải tô lại. */
export const forget = () => memo.clear()
const { PI, abs, max, hypot } = Math
type Spot = { x: number; y: number; z: number; s?: number; r?: number }

/** Mặt đất vẽ sẵn một tấm: cỏ, đường đất, vũng trũng, nền chỗ xây. */
function ground(A: Arena) {
  const k = 22, M = 9, W = (HX + M) * 2, H = (HZ + M) * 2, r = rng(5 + A.lanes.length), R = A.region
  return { W, H, tex: canvasTex(W * k, H * k, (g) => {
    g.scale(k, k); g.translate(W / 2, H / 2); g.fillStyle = R.ground; g.fillRect(-W / 2, -H / 2, W, H)
    const blot = (n: number, c: string[], s0: number, s1: number, a: number) => { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = c[i % c.length]; g.beginPath(); g.ellipse((r() - 0.5) * W, (r() - 0.5) * H, s0 + r() * s1, (s0 + r() * s1) * 0.7, r() * 3, 0, 7); g.fill() } g.globalAlpha = 1 }
    blot(280, [R.ground2, '#000000', R.ground, '#ffffff'], 0.8, 2.6, 0.07)
    blot(90, [R.ground2], 1.2, 2.2, 0.4)
    // Ruộng lúa chia ô ở đồng làng, dòng sông chảy sau bến
    if (R.decor === 'rice') for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * (W - 6), z = (r() - 0.5) * (H - 5), w = 4 + r() * 5, h = 2.6 + r() * 2.6; g.fillStyle = r() < 0.5 ? '#c4c048' : '#8aba42'; g.globalAlpha = 0.42; g.fillRect(x, z, w, h); g.strokeStyle = '#7a6a30'; g.lineWidth = 0.18; g.strokeRect(x, z, w, h); g.globalAlpha = 0.5; g.strokeStyle = '#e8dc70'; g.lineWidth = 0.08; for (let l = 0.4; l < h; l += 0.45) { g.beginPath(); g.moveTo(x + 0.2, z + l); g.lineTo(x + w - 0.2, z + l); g.stroke() } g.globalAlpha = 1 }
    if (R.decor === 'peak' || R.decor === 'forest') blot(150, ['#3a2a18', '#d8b070'], 0.15, 0.7, 0.2)
    for (const [x, z, rad] of A.tide) { g.fillStyle = 'rgba(60,110,130,.5)'; g.beginPath(); g.arc(x, z, rad + 0.35, 0, 7); g.fill(); g.fillStyle = 'rgba(190,170,120,.75)'; g.beginPath(); g.arc(x, z, rad - 0.1, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,130,160,.6)'; g.lineWidth = 0.12; for (let a = rad - 0.8; a > 0.6; a -= 1.1) { g.beginPath(); g.arc(x, z, a, r() * 6, r() * 6 + 3.6); g.stroke() } }
    const path = (w: number, c: string, dash: number[] = []) => { g.setLineDash(dash); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; for (const L of A.lanes) { g.beginPath(); L.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke() } g.setLineDash([]) }
    for (const L of A.lanes) { const q = along(L, 0.4); for (const [rad, c] of [[2.6, 'rgba(50,20,70,.35)'], [1.9, 'rgba(50,20,70,.55)'], [1.1, '#2a1040']] as const) { g.fillStyle = c; g.beginPath(); g.arc(q.x, q.z, rad, 0, 7); g.fill() } }
    path(3.5, R.edge); path(2.9, R.path); path(1.4, 'rgba(255,245,215,.18)')
    for (const L of A.lanes) for (let s = 0; s < L.len; s += 0.55) { const q = along(L, s, (r() - 0.5) * 2.4); g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,.28)' : 'rgba(255,240,200,.3)'; g.beginPath(); g.arc(q.x, q.z, 0.06 + r() * 0.1, 0, 7); g.fill() }
    // Mũi tên mờ chỉ hướng giặc đi
    g.strokeStyle = 'rgba(120,70,30,.4)'; g.lineWidth = 0.22; g.lineCap = 'round'
    for (const L of A.lanes) for (let s = 3; s < L.len - 4; s += 6.5) { const q = along(L, s); g.beginPath(); g.moveTo(q.x - q.dx * 0.4 - q.dz * 0.5, q.z - q.dz * 0.4 + q.dx * 0.5); g.lineTo(q.x + q.dx * 0.3, q.z + q.dz * 0.3); g.lineTo(q.x - q.dx * 0.4 + q.dz * 0.5, q.z - q.dz * 0.4 - q.dx * 0.5); g.stroke() }
    for (const q of A.goals) { g.fillStyle = '#8c8478'; g.beginPath(); g.arc(q.x, q.z, 3.2, 0, 7); g.fill(); g.fillStyle = '#c4bca8'; g.beginPath(); g.arc(q.x, q.z, 2.8, 0, 7); g.fill(); g.strokeStyle = '#a09880'; g.lineWidth = 0.12; for (const a of [1, 2]) { g.beginPath(); g.arc(q.x, q.z, a, 0, 7); g.stroke() } }
    for (const q of A.slots) { g.fillStyle = 'rgba(60,40,20,.35)'; g.beginPath(); g.arc(q.x, q.z + 0.1, 1.22, 0, 7); g.fill(); g.fillStyle = '#cbbd96'; g.beginPath(); g.arc(q.x, q.z, 1.1, 0, 7); g.fill(); g.strokeStyle = '#8a7a58'; g.lineWidth = 0.16; g.setLineDash([0.55, 0.3]); g.beginPath(); g.arc(q.x, q.z, 0.8, 0, 7); g.stroke(); g.setLineDash([]); g.lineWidth = 0.14; g.beginPath(); g.moveTo(q.x - 0.3, q.z); g.lineTo(q.x + 0.3, q.z); g.moveTo(q.x, q.z - 0.3); g.lineTo(q.x, q.z + 0.3); g.stroke() }
    blot(2200, ['#ffffff', '#1d2a14'], 0.03, 0.07, 0.13)
  }) }
}

export function world(scene: THREE.Scene, A: Arena) {
  const R = A.region, mat = paint({ roughness: 0.85 }), r = rng(9 + A.slots.length), G = ground(A)
  const gm = new THREE.MeshStandardMaterial({ map: G.tex, roughness: 0.95 }), g = new THREE.Mesh(new THREE.PlaneGeometry(G.W, G.H).rotateX(-PI / 2), gm)
  g.receiveShadow = true; scene.add(g)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(R.ground).multiplyScalar(0.82), roughness: 1 })); far.position.y = -0.06; scene.add(far)
  const put: Record<string, Spot[]> = {}, add = (n: string, x: number, z: number, s = 1, rot = r() * 6.3, y = 0) => (put[n] ??= []).push({ x, y, z, s, r: rot })
  const clear = (x: number, z: number, d: number) => A.lanes.every((l) => nearLane(l, x, z).d > d) && A.slots.every((q) => hypot(q.x - x, q.z - z) > d) && A.goals.every((q) => hypot(q.x - x, q.z - z) > 3.8) && A.tide.every((q) => hypot(q[0] - x, q[1] - z) > q[2]) && (!A.gate || hypot(A.gate.x - x, A.gate.z - z) > 2)
  const low: Record<string, string[]> = { rice: ['rice', 'rice', 'rice', 'tuft'], river: ['reed', 'tuft', 'lotus', 'tuft'], forest: ['tuft', 'rock', 'tuft', 'tuft'], marsh: ['reed', 'lotus', 'reed', 'tuft'], peak: ['rock', 'tuft', 'tuft', 'tuft'] }
  const tall: Record<string, string[]> = { rice: ['bamboo', 'tree', 'bamboo', 'house', 'palm'], river: ['palm', 'bamboo', 'tree', 'palm', 'house'], forest: ['pine', 'tree', 'pine', 'rock', 'tree'], marsh: ['tree', 'reed', 'palm', 'bamboo', 'rock'], peak: ['peak', 'pine', 'rock', 'pine'] }
  // Trong sân chơi chỉ đặt thứ thấp, không che đường hay chỗ xây
  for (let i = 0, n = 0; i < 1600 && n < 190; i++) { const x = (r() - 0.5) * HX * 2.1, z = (r() - 0.5) * HZ * 2.1; if (!clear(x, z, 2.1)) continue; n++; const k = low[R.decor][Math.floor(r() * 4)]; add(k, x, z, k === 'rock' ? 0.35 + r() * 0.25 : 0.8 + r() * 0.6) }
  // Thứ cao đứng ngoài rìa: phía trên và hai bên, phía gần máy quay để trống
  for (let i = 0; i < 260; i++) {
    const side = r() < 0.55, x = side ? (r() - 0.5) * (HX * 2 + 14) : (r() < 0.5 ? -1 : 1) * (HX + 2 + r() * 6), z = side ? -HZ - 1.2 - r() * 6.5 : (r() - 0.5) * HZ * 2.2 - 3
    if (!clear(x, z, 2.4)) continue
    const k = tall[R.decor][Math.floor(r() * tall[R.decor].length)]
    if (k === 'house' && (z > -HZ - 1 || r() < 0.6)) continue
    add(k, x, z, (k === 'peak' ? 1 + r() : 0.75 + r() * 0.5) * (abs(x) > HX && z > 4 ? 0.6 : 1), k === 'house' ? (r() - 0.5) * 0.6 : r() * 6.3)
  }
  for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * (HX * 2 + 10), z = HZ + 0.8 + r() * 4; if (clear(x, z, 2)) add(low[R.decor][Math.floor(r() * 4)], x, z, 0.7 + r() * 0.5) }
  for (const [x, z, rad] of A.tide) for (let i = 0; i < 6; i++) { const a = r() * 6.3, q = x + Math.cos(a) * (rad + 0.2), w = z + Math.sin(a) * (rad + 0.2); if (clear(q, w, 0) || A.lanes.every((l) => nearLane(l, q, w).d > 2)) add(i % 2 ? 'reed' : 'lotus', q, w, 0.7) }
  // Đèn cắm ven đường cho đêm và cho vui mắt
  for (const l of A.lanes) for (let s = 4; s < l.len - 3; s += 9) { const q = along(l, s, 1.85); if (A.slots.every((o) => hypot(o.x - q.x, o.z - q.z) > 1.5) && A.lanes.every((o) => nearLane(o, q.x, q.z).d > 1.7)) add('stake', q.x, q.z, 0.8) }
  for (const [n, list] of Object.entries(put)) scene.add(scatter(part(n, R.decor === 'peak' ? '#d8402c' : '#e8a040'), mat, list, n !== 'tuft' && n !== 'rice'))
  // Cổng làng ở đích, cổng rừng đen ở cửa giặc
  for (const q of A.goals) { const m = mesh(part('gate', '#d8402c'), mat); m.position.set(q.x + (q.x > 1 ? 1.2 : q.x < -1 ? -1.2 : 0), 0, q.z - 0.3); m.scale.setScalar(0.95); m.rotation.y = q.x > 1 ? -0.45 : q.x < -1 ? 0.45 : 0; scene.add(m) }
  const seen: string[] = []
  for (const l of A.lanes) { const k = l.p[0].join(); if (seen.includes(k)) continue; seen.push(k); const q = along(l, 0.4), m = mesh(part('portal'), mat); m.position.set(q.x, 0, q.z); m.rotation.y = Math.atan2(q.dx, q.dz); m.scale.setScalar(1.05); scene.add(m) }
  // Vũng nước dâng theo triều
  const water = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ color: '#3aa0d8', transparent: true, opacity: 0, roughness: 0.15, metalness: 0.2, depthWrite: false })
  for (const [x, z, rad] of A.tide) { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 40).rotateX(-PI / 2), wm); m.position.set(x, 0.07, z); water.add(m) }
  scene.add(water)
  // Cổng tre: cần gạt và hàng rào chắn nhánh đang đóng
  let fence: THREE.Group[] = []
  if (A.gate) {
    const lev = mesh(part('lever'), mat); lev.position.set(A.gate.x, 0, A.gate.z - 0.2); scene.add(lev)
    fence = [A.gate.lane, A.gate.alt].map((i) => { const a = A.lanes[i], o = A.lanes[i === A.gate!.lane ? A.gate!.alt : A.gate!.lane]; let s = 1; while (s < a.len && nearLane(o, along(a, s).x, along(a, s).z).d < 1.6) s += 0.4; const q = along(a, s + 0.5), m = new THREE.Group(), f = mesh(part('tr1'), mat); f.scale.set(1.45, 1, 1.45); m.add(f); m.position.set(q.x, 0, q.z); m.rotation.y = Math.atan2(q.dx, q.dz); scene.add(m); return m })
  }
  return { mat, water, wm, fence, gm, shift: max(0, 0) }
}
