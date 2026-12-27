import { Builder, canvasTex, loadParts, mesh, paint, scatter, tint } from '@arcade/kit3d'
import { rng } from '@arcade/sdk'
import * as THREE from 'three'
import url from './assets/moba.glb?url'
import { TEAM, type Arena } from './data'
const P = await loadParts(url), memo = new Map<string, THREE.BufferGeometry>()
export const part = (n: string, c = '#ffffff') => { const k = n + c; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], c))); return g }
type Spot = { x: number; y: number; z: number; s?: number; r?: number }
const { cos, sin, PI, hypot, abs, max } = Math
export const PLAZA = 110
/** Mặt đất vẽ sẵn: cỏ, đường đất, sông, sân làng. */
function ground(A: Arena, phone: boolean) {
  const k = phone ? 15 : 20, M = 8, W = (A.HX + M) * 2, H = (A.HY + M) * 2, r = rng(5)
  return { W, H, tex: canvasTex(W * k, H * k, (g) => {
    g.scale(k, k); g.translate(W / 2, H / 2); g.fillStyle = '#5da048'; g.fillRect(-W / 2, -H / 2, W, H)
    const blot = (n: number, c: string[], s0: number, s1: number, a: number) => { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = c[i % c.length]; g.beginPath(); g.ellipse((r() - 0.5) * W, (r() - 0.5) * H, s0 + r() * s1, (s0 + r() * s1) * 0.7, r() * 3, 0, 7); g.fill() } g.globalAlpha = 1 }
    blot(260, ['#6cb052', '#4f913e', '#79b856', '#558f44'], 1, 3.4, 0.35); if (A.boss) { g.fillStyle = 'rgba(40,86,44,.34)'; g.fillRect(-40, -15.5, 80, 31); blot(120, ['#3f7c3c', '#4d8f42'], 1, 2.4, 0.25) }
    const path = (w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; for (const L of A.lanes) { g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.stroke() } }
    path(8.6, '#8d9a52'); path(7.6, '#b98f58'); path(6.4, '#d3a86c'); path(3, 'rgba(236,200,140,.5)')
    if (A.boss) { const river = (w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-1.5, -H / 2); g.bezierCurveTo(3, -16, -3, -8, 0, 0); g.bezierCurveTo(3, 8, -3, 16, 1.5, H / 2); g.stroke() }; river(12.4, '#c8b070'); river(11, '#3f94a4'); river(8.4, '#4aa9b6'); g.fillStyle = '#c8b070'; g.beginPath(); g.arc(0, 0, 7.8, 0, 7); g.fill(); g.fillStyle = '#3a8c9e'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.fillStyle = '#4aa9b6'; g.beginPath(); g.arc(0, 0, 5.4, 0, 7); g.fill()
      for (const q of [-1, 1]) for (let i = -7; i <= 7; i++) { g.fillStyle = ['#a06c40', '#b57c4c', '#94623a'][(i + 9) % 3]; g.fillRect(i * 0.92 - 0.44, q * 19.5 - 3.6, 0.86, 7.2) } }
    for (const c of A.camps) { g.fillStyle = 'rgba(170,130,80,.75)'; g.beginPath(); g.ellipse(c.x, c.y, 3.2, 2.8, 0, 0, 7); g.fill() }
    for (const t of [0, 1]) { const q = t ? 1 : -1; for (const [x, R] of [[A.core, 6.4], [A.home, 4.6]]) { g.fillStyle = '#8c8478'; g.beginPath(); g.arc(q * x, 0, R, 0, 7); g.fill(); g.fillStyle = '#b4aa98'; g.beginPath(); g.arc(q * x, 0, R - 0.4, 0, 7); g.fill() } g.strokeStyle = TEAM[t]; g.lineWidth = 0.35; g.globalAlpha = 0.8; g.beginPath(); g.arc(q * A.home, 0, 3.7, 0, 7); g.stroke(); g.globalAlpha = 1; for (const L of A.tw) for (const s of L) { g.fillStyle = '#a49a88'; g.beginPath(); g.arc(q * -s.x, s.y, 2.3, 0, 7); g.fill() } }
    blot(900, ['#ffffff', '#1d3a1c'], 0.04, 0.1, 0.16)
  }) }
}
export function world(scene: THREE.Scene, A: Arena, phone: boolean) {
  const mat = paint({ roughness: 0.85 }), r = rng(9), G = ground(A, phone), gm = new THREE.MeshStandardMaterial({ map: G.tex, roughness: 0.95 }), g = new THREE.Mesh(new THREE.PlaneGeometry(G.W, G.H).rotateX(-PI / 2), gm); g.receiveShadow = true; scene.add(g)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#4c8c3e', roughness: 1 })); far.position.y = -0.06; scene.add(far)
  const put: Record<string, Spot[]> = {}, add = (n: string, x: number, z: number, s = 1, rot = r() * 6.3, y = 0) => (put[n] ??= []).push({ x, y, z, s, r: rot })
  A.rocks.forEach(([x, y, R], i) => { if (i % 5 === 4) add('rock', x, y, R / 1.05); else { add('bamboo', x, y, R / 1.6); for (let k = 0; k < 3; k++) { const a = r() * 6.3; add('rock', x + cos(a) * R * 0.85, y + sin(a) * R * 0.85, 0.42 + r() * 0.2) } } })
  for (const [x, y] of A.bush) for (let k = 0; k < 8; k++) { const a = k * 2.4, d = 1.75 * Math.sqrt((k + 0.4) / 8); add('grass', x + cos(a) * d, y + sin(a) * d, 0.95 + r() * 0.35) }
  // Rìa bản đồ: rặng cây, chuối, nhà lá
  for (let i = 0; i < 150; i++) { const top = i % 2, x = (i / 149 - 0.5) * (A.HX * 2 + 12), y = (A.HY + 1.6 + r() * 4.8) * (top ? -1 : 1); if (A.boss && abs(x) < 6) continue; if (top || i % 4 === 0) add(i % 7 === 3 ? 'banana' : 'tree', x, y, 0.75 + r() * 0.5) } for (const q of [-1, 1]) for (let i = 0; i < 12; i++) add(i % 5 === 2 ? 'banana' : 'tree', q * (A.HX + 2 + r() * 4), (i / 11 - 0.5) * A.HY * 2, 0.8 + r() * 0.4)
  for (const q of [-1, 1]) { const y = A.HY > 20 ? 1 : 0.62; add('hut', q * (A.home - 1.5), -11 * y - (y < 1 ? 2.5 : 0), 1, 0); add('hut', q * (A.home - 8), -A.HY + (y < 1 ? -1 : 3.5), 0.9, 0); if (y === 1) { add('hut', q * (A.home - 1), 12, 0.95, PI); add('jar', q * (A.home - 5), 9, 1); add('jar', q * (A.home - 4.3), 9.7, 0.8) } for (let k = 0; k < 4; k++) add('fence', q * (A.HX - 1 - k * 2.3), -A.HY + 0.7, 1, 0) }
  const near = (x: number, y: number) => A.lanes.some((L) => L.some((b, i) => { if (!i) return false; const a = L[i - 1], l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, t = max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2)); return hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t) < 4.2 })) || (A.boss && abs(x) < 8) || abs(x) > A.core - 7
  for (let i = 0; i < (A.boss ? 420 : 240); i++) { const x = (r() - 0.5) * A.HX * 2, y = (r() - 0.5) * A.HY * 2; if (!near(x, y)) add('tuft', x, y, 0.8 + r() * 0.8) }
  if (A.boss) for (const [x, y] of [[-2.5, -12], [2.4, -9.5], [2.6, 11], [-2.2, 13.5], [-1.5, -23], [2, 23.5], [3.4, 7], [-3.4, -6.8]]) add('lotus', x, y, 0.9 + r() * 0.3, r() * 6, 0.03)
  // Chia ba khúc theo chiều ngang để máy bỏ qua phần ngoài khung hình
  const N = phone ? 6 : 3, cut = (x: number, z: number) => max(0, Math.min(N - 1, Math.floor(((x + A.HX) / (A.HX * 2)) * N))) + (phone && z > 0 ? N : 0); for (const [n, l] of Object.entries(put)) for (const c of n === 'tuft' || n === 'lotus' || n === 'jar' || n === 'fence' ? [null] : Array.from({ length: phone ? N * 2 : N }, (_, i) => i)) { const q = c === null ? l : l.filter((p) => cut(p.x, p.z) === c); if (q.length) { const m = scatter(n === 'bamboo' ? part(n).clone().scale(1, 0.62, 1) : part(n), mat, q, !phone || n === 'bamboo' || n === 'rock'); m.receiveShadow = false; scene.add(m) } }
  for (const t of [0, 1]) { const l: Spot[] = [], q = t ? 1 : -1; for (const y of [-5.5, 5.5]) for (const x of [A.core - 6, A.home - 1]) l.push({ x: q * x, y: 0, z: y, r: y < 0 ? 0 : PI }); scene.add(scatter(part('post', TEAM[t]), mat, l, false)) }
  // Sân chọn tướng: nằm riêng ngoài bản đồ, vào trận thì cất đi
  const plaza = new THREE.Group(); plaza.position.set(0, 0, PLAZA); { const b = new Builder(); b.cyl(9.6, 9.9, 0.22, '#8c8478', [0, -0.09, 0], undefined, 40).cyl(9, 9, 0.08, '#b4aa98', [0, 0, 0], undefined, 40).cyl(6.4, 6.4, 0.1, '#c4b8a2', [0, 0.01, 0], undefined, 40); const f = mesh(b.build(), mat, false); f.position.y = -0.06; f.receiveShadow = true; plaza.add(f); const at = (n: string, c: string | undefined, l: Spot[]) => plaza.add(scatter(part(n, c), mat, l, false)); at('core', '#e0a030', [{ x: 0, y: 0, z: -6.6 }]); for (const t of [0, 1]) at('post', TEAM[t], [0, 1, 2].map((k) => ({ x: (t ? 1 : -1) * (6.2 + k * 1.9), y: 0, z: -5 + k * 2.6, r: t ? -0.5 : 0.5 }))); at('hut', undefined, [{ x: -13, y: 0, z: -10, r: 0.5 }, { x: 13, y: 0, z: -10, r: -0.5 }]); at('bamboo', undefined, [-19, -8.5, 8.5, 19].map((x, i) => ({ x, y: 0, z: -13 - (i % 2) * 2, s: 1.3, r: i }))); at('tree', undefined, Array.from({ length: 16 }, (_, i) => ({ x: (i - 7.5) * 4.6, y: 0, z: -19 - (i % 3) * 2.5, s: 1.1 + (i % 4) * 0.15, r: i }))); at('banana', undefined, [{ x: -17, y: 0, z: -7, r: 1 }, { x: 17, y: 0, z: -7, r: 2 }]) } scene.add(plaza)
  let wave: THREE.Texture | null = null
  if (A.boss) { wave = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = r() * 100, y = r() * 124, w = 14 + r() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 5, x + w, y); g.stroke() } }, true); wave.repeat.set(2, 2); const wm = new THREE.MeshBasicMaterial({ map: wave, transparent: true, opacity: 0.5, depthWrite: false }); for (const [z0, z1] of [[-G.H / 2, -23.2], [-15.8, 0], [0, 15.8], [23.2, G.H / 2]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, z1 - z0).rotateX(-PI / 2), wm); w.position.set(0, 0.025, (z0 + z1) / 2); scene.add(w) } const b = new Builder(); for (const q of [-1, 1]) for (const s of [-1, 1]) { b.cyl(0.09, 0.09, 13.5, '#7a4c2c', [0, 0.75, q * 19.5 + s * 3.7], [0, 0, PI / 2], 6); for (let i = -3; i <= 3; i++) b.cyl(0.11, 0.13, 0.95, '#8a5a34', [i * 2.2, 0.45, q * 19.5 + s * 3.7], undefined, 6) } scene.add(mesh(b.build(), mat, false)) }
  return { mat, plaza, tick(t: number) { if (wave) wave.offset.y = t * 0.06 } }
}
