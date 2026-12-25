import { rng, type Options } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import { missionOf, type Sky } from './campaign'
import { parts, propGeo } from './models'
import { blocksOf, mapOf, R, spawnsOf, type Block } from './world'


function house(q: Block, i: number) {
  const wall = ['#8c5f6e', '#5f7f8c', '#a08a5a', '#6d6a94', '#a8392c'][i % 5]
  const roof = ['#5a2f3c', '#2f4a5a', '#6a4326', '#3c3560', '#4a3a3c'][i % 5]
  const { w, d, h } = q
  const b = new Builder()
  b.box(w, h * 0.72, d, wall, [0, h * 0.36, 0]).box(w + 0.15, 0.5, d + 0.15, '#4a4456', [0, 0.25, 0]).box(w + 0.7, 0.2, d + 0.7, '#e8dcc0', [0, h * 0.73, 0])
  const alongX = w >= d
  const span = alongX ? d : w, len = (alongX ? w : d) + 0.9
  const half = span / 2 + 0.55, rise = h * 0.5
  const slope = Math.hypot(half, rise), ang = Math.atan2(rise, half)
  for (const s of [-1, 1]) {
    if (alongX) b.box(len, 0.22, slope, roof, [0, h * 0.73 + rise / 2, (s * half) / 2], [s * ang, 0, 0])
    else b.box(slope, 0.22, len, roof, [(s * half) / 2, h * 0.73 + rise / 2, 0], [0, 0, -s * ang])
  }
  // Đầu hồi
  for (let k = 0; k < 6; k++) { const f = 1 - (k + 0.5) / 6; const y = h * 0.73 + (rise * (k + 0.5)) / 6; if (alongX) b.box(w, rise / 6, span * f, wall, [0, y, 0]); else b.box(span * f, rise / 6, d, wall, [0, y, 0]) }
  b.box(0.8, rise + 1.2, 0.8, '#7a4038', [w * 0.28, h * 0.73 + rise * 0.7, d * 0.2])
  const glow = new Builder()
  for (const s of [-1, 1]) {
    for (let x = -w / 2 + 1.7; x < w / 2 - 1; x += 2.6) { const door = Math.abs(x) < 1.35; b.box(door ? 1.4 : 1.35, door ? 2.3 : 1.45, 0.12, door ? '#3a2430' : '#e8dcc0', [x, door ? 1.15 : 1.95, s * (d / 2 + 0.04)]); if (!door) (i + Math.round(x)) % 2 ? glow.box(1.05, 1.15, 0.12, '#ffc861', [x, 1.95, s * (d / 2 + 0.07)]) : b.box(1.05, 1.15, 0.12, '#1c2236', [x, 1.95, s * (d / 2 + 0.07)]).box(1.5, 0.18, 0.1, '#7a5a3a', [x, 1.95, s * (d / 2 + 0.16)], [0, 0, 0.5]) }
    for (let z = -d / 2 + 1.8; z < d / 2 - 1; z += 2.8) b.box(0.12, 1.45, 1.35, '#e8dcc0', [s * (w / 2 + 0.04), 1.95, z]).box(0.12, 1.15, 1.05, '#1c2236', [s * (w / 2 + 0.07), 1.95, z])
  }
  glow.box(0.01, 0.01, 0.01, '#ffc861')
  return { b, glow }
}
function car(q: Block, c: string) {
  const L = Math.max(q.w, q.d), W = Math.min(q.w, q.d)
  const b = new Builder()
  b.bevel(W, 0.6, L, 0.16, c, [0, 0.62, 0]).bevel(W * 0.86, 0.6, L * 0.5, 0.2, c, [0, 1.12, -0.15]).box(W * 0.88, 0.36, L * 0.42, '#151a2a', [0, 1.14, -0.15]).box(W * 0.74, 0.36, L * 0.515, '#151a2a', [0, 1.14, -0.15])
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.34, 0.34, 0.24, '#191524', [x * (W / 2 - 0.08), 0.34, z * L * 0.31], [0, 0, Math.PI / 2], 14).cyl(0.17, 0.17, 0.26, '#8d8aa0', [x * (W / 2 - 0.08), 0.34, z * L * 0.31], [0, 0, Math.PI / 2], 8)
  for (const x of [-1, 1]) b.ball(0.13, '#fff3b0', [x * W * 0.34, 0.68, L / 2], [1, 1, 0.4], 8).box(0.3, 0.14, 0.06, '#ff3b30', [x * W * 0.34, 0.72, -L / 2])
  return b.box(W * 0.9, 0.16, 0.14, '#8d8aa0', [0, 0.42, L / 2 + 0.03]).box(0.7, 0.5, 0.04, '#5a3a2a', [0.3, 0.75, L / 2 - 0.4], [0.9, 0.3, 0])
}

interface Look { top: string; mid: string; low: string; fog: string; hs: string; hg: string; moon: string; k: number; base: string; out: string; land: boolean; fence: 'wood' | 'iron' | 'conc' | 'none' }
const LOOK: Record<string, Look> = {
  town: { top: '#141433', mid: '#3a2f6a', low: '#8a4a74', fog: '#3a2c58', hs: '#b0a8ff', hg: '#5a3f5c', moon: '#c9d0ff', k: 1, base: '#4d6b45', out: '#2c3a34', land: true, fence: 'wood' },
  grave: { top: '#0c1a26', mid: '#1d4048', low: '#3f7a68', fog: '#1f4246', hs: '#a5e0d8', hg: '#2f4a34', moon: '#c8fff0', k: 1, base: '#3c5a3a', out: '#263a28', land: true, fence: 'iron' },
  farm: { top: '#17203f', mid: '#4a3f72', low: '#c0684a', fog: '#4a3448', hs: '#d0b8e8', hg: '#5c4a2c', moon: '#ffdcb0', k: 1.05, base: '#7a6a3c', out: '#4a4a2c', land: true, fence: 'wood' },
  harbor: { top: '#0b1730', mid: '#1f3f66', low: '#3f7f94', fog: '#1d3850', hs: '#a8d0ff', hg: '#3a4458', moon: '#cfe6ff', k: 1, base: '#6f7684', out: '#12344a', land: false, fence: 'none' },
  bridge: { top: '#0e1626', mid: '#2c3f5a', low: '#6a7f94', fog: '#2c3c50', hs: '#b8cce8', hg: '#3c4250', moon: '#d8e6ff', k: 1, base: '#12344a', out: '#12344a', land: false, fence: 'none' },
  lab: { top: '#0a1420', mid: '#123040', low: '#1f5a5c', fog: '#143038', hs: '#c8f4f0', hg: '#4a5a64', moon: '#e0fffa', k: 1.05, base: '#8fa3a8', out: '#16262c', land: false, fence: 'conc' },
}
const SKIES: Partial<Record<Sky, Partial<Look>>> = {
  dawn: { top: '#3a5a9a', mid: '#e08a6a', low: '#ffd29a', fog: '#b07a70', hs: '#ffe0c8', hg: '#7a5a48', moon: '#ffd8a0', k: 1.2 },
  blood: { top: '#1c0814', mid: '#5a1424', low: '#c0402c', fog: '#4a1a24', hs: '#ff9a90', hg: '#4a2430', moon: '#ffb0a0', k: 1 },
  storm: { top: '#0c111c', mid: '#28344a', low: '#4a5a6c', fog: '#26303f', hs: '#a8bcd8', hg: '#363c48', moon: '#b8d0f0', k: 0.9 },
}
export function buildWorld(scene: THREE.Scene, o: Options, bright: boolean) {
  const m = missionOf(o), id = mapOf(o), sky0 = m?.sky ?? 'night'
  const L: Look = { ...LOOK[id], ...SKIES[sky0] }
  const grave = id === 'grave', spawns = spawnsOf(id)
  const r = rng(11)
  const blocks = blocksOf(o)
  scene.add(sky(L.top, L.mid, L.low, sky0 !== 'dawn'))
  scene.fog = new THREE.Fog(L.fog, bright ? 45 : 16, bright ? 110 : 62)
  const hemi = new THREE.HemisphereLight(L.hs, L.hg, (bright ? 2.6 : 2) * L.k)
  scene.add(hemi)
  const moon = new THREE.DirectionalLight(L.moon, (bright ? 2.6 : 2.2) * L.k)
  moon.position.set(-24, 40, 18)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  const c = moon.shadow.camera
  c.left = c.bottom = -40; c.right = c.top = 40; c.near = 5; c.far = 110
  moon.shadow.bias = -0.0008
  moon.shadow.normalBias = 0.05
  scene.add(moon)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(26, 32), new THREE.MeshBasicMaterial({ color: sky0 === 'blood' ? '#ff7a5a' : '#fff3cf', fog: false, toneMapped: false }))
  disc.position.set(-300, sky0 === 'dawn' ? 90 : 260, -420)
  disc.lookAt(0, 0, 0)
  if (sky0 !== 'storm') scene.add(disc)

  const G = 1024
  const ground = canvasTex(G, G, (g) => {
    const u = G / (R * 2)
    g.fillStyle = L.base
    g.fillRect(0, 0, G, G)
    const road = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect((x + R) * u, (y + R) * u, w * u, h * u) }
    const speck = (n: number, k: number) => { for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? `rgba(20,30,20,${k})` : `rgba(230,230,180,${k * 0.6})`; g.fillRect(r() * G, r() * G, 2 + r() * 4, 2 + r() * 4) } }
    if (id !== 'bridge') speck(9000, id === 'lab' ? 0.05 : 0.15)
    if (grave) {
      for (const a of [-1, 1]) { road(-32, a * 5 - 1.4, 64, 2.8, '#7d7362'); road(a * 5 - 1.4, -32, 2.8, 64, '#7d7362') }
      for (let i = 0; i < 2600; i++) { const h = r() > 0.5; const a = (r() > 0.5 ? 5 : -5) + (r() - 0.5) * 2.7, b = (r() - 0.5) * 64; g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,240,210,.12)'; const [x, y] = h ? [b, a] : [a, b]; g.fillRect((x + R) * u, (y + R) * u, 5, 4) }
    } else if (id === 'town') {
      for (const [x, y, w, h] of [[-32, -14.5, 64, 29], [-14.5, -32, 29, 64]]) road(x, y, w, h, '#8d879c')
      for (let i = -32; i < 32; i += 2) { g.fillStyle = 'rgba(0,0,0,.13)'; for (const e of [-14.5, 14.5]) { g.fillRect((i + R) * u, (e + R) * u - (e > 0 ? 2.5 * u : 0), 1.5, 2.5 * u); g.fillRect((e + R) * u - (e > 0 ? 2.5 * u : 0), (i + R) * u, 2.5 * u, 1.5) } }
      for (const [x, y, w, h] of [[-32, -12, 64, 24], [-12, -32, 24, 64]]) road(x, y, w, h, '#4b475c')
      for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)'; g.fillRect(r() * G, r() * G, 2, 3) }
      for (let i = -31; i < 31; i += 4) if (Math.abs(i) > 11) { road(i, -0.12, 2, 0.24, '#e8c95a'); road(-0.12, i, 0.24, 2, '#e8c95a') }
      for (let i = -11; i < 11; i += 1.8) for (const a of [-12.6, 11.2]) { road(i, a, 0.95, 1.5, '#d8d2e0'); road(a, i, 1.5, 0.95, '#d8d2e0') }
    } else if (id === 'farm') {
      for (const [x, y, w, h] of [[-32, -30, 15, 20], [15, -32, 17, 14], [12, 8, 20, 24], [-32, 22, 20, 10]]) { road(x, y, w, h, '#5a4a2a'); for (let i = 0; i < w; i += 1.1) road(x + i, y, 0.5, h, r() > 0.5 ? '#8a8a3a' : '#7a7c34') }
      for (let i = 0; i < 5200; i++) { const t = r() * 64 - 32, q = (r() - 0.5) * 6; g.fillStyle = r() > 0.5 ? 'rgba(178,140,92,.5)' : 'rgba(140,104,66,.5)'; const [x, y] = r() > 0.42 ? [q + Math.sin(t * 0.18) * 1.6, t] : [t, q + 1 + Math.sin(t * 0.2) * 1.6]; g.fillRect((x + R) * u, (y + R) * u, 4 + r() * 7, 4 + r() * 7) }
    } else if (id === 'harbor') {
      for (let i = -32; i <= 32; i += 4) { road(i - 0.04, -32, 0.08, 64, 'rgba(20,24,40,.35)'); road(-32, i - 0.04, 64, 0.08, 'rgba(20,24,40,.35)') }
      for (const y of [-12, 2, 14.2]) road(-30, y, 60, 0.22, '#e8b83a')
      for (const x of [-5.2, 5]) road(x, -32, 0.22, 64, '#e8b83a')
      for (let i = -32; i < 32; i += 1.6) road(i, -31.6, 0.8, 1.1, i % 3.2 ? '#e8b83a' : '#2a2838')
    } else if (id === 'bridge') {
      road(-14.4, -32, 28.8, 64, '#5a5868')
      for (let i = 0; i < 7000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)'; g.fillRect((R - 14.4 + r() * 28.8) * u, r() * G, 2, 4) }
      for (let i = -32; i < 32; i += 4) for (const x of [-4.8, 4.6]) road(x, i, 0.22, 2, '#f0ece0')
      road(-0.3, -32, 0.18, 64, '#e8c95a'); road(0.12, -32, 0.18, 64, '#e8c95a')
      for (const y of [-21, -10.4, 0.2, 10.8, 21.4]) road(-14.4, y, 28.8, 0.35, '#2a2838')
    } else {
      for (let i = -32; i < 32; i += 2) for (let j = -32; j < 32; j += 2) road(i, j, 1.94, 1.94, (i + j) % 4 ? '#a9bcc0' : '#9db2b7')
      for (const x of [-14, 14]) { road(x - 1, -32, 0.3, 64, '#e8b83a'); road(x + 0.8, -32, 0.3, 64, '#e8b83a') }
      for (let i = -4; i < 4; i += 1) road(i, -20, 0.5, 1, '#e8b83a')
      road(-3, -3, 6, 6, '#7f979d')
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(30,18,34,.2)'; g.beginPath(); g.ellipse(r() * G, r() * G, 10 + r() * 30, 8 + r() * 20, r() * 3, 0, 7); g.fill() }
  })
  const sea = new THREE.MeshStandardMaterial({ color: L.out, roughness: id === 'lab' ? 1 : 0.25, metalness: id === 'lab' ? 0 : 0.35 })
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(id === 'bridge' ? 28.8 : R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground, roughness: id === 'lab' ? 0.45 : 0.93 }))
  if (id === 'bridge') { ground.repeat.x = 28.8 / 64; ground.offset.x = (1 - 28.8 / 64) / 2 }
  gm.receiveShadow = true
  const out = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), L.land ? new THREE.MeshStandardMaterial({ color: L.out, roughness: 1 }) : sea)
  out.position.y = L.land || id === 'lab' ? -0.08 : -3
  scene.add(gm, out)

  const vc = paint({ roughness: 0.8 })
  const lit = paint({ emissive: '#ffb84d', emissiveIntensity: 1.3 })
  const fires: THREE.Vector3[] = []
  const of = (k: Block['k']) => blocks.filter((q) => q.k === k)
  of('house').forEach((q, i) => { const { b, glow } = house(q, i); const a = mesh(b.build(), vc), e = mesh(glow.build(), lit, false); a.position.set(q.x, 0, q.z); e.position.copy(a.position); scene.add(a, e) })
  of('barn').forEach((q) => { const { b, glow } = house(q, 4); for (const z of [-1, 1]) for (const a of [-1, 1]) b.box(0.18, 3.6, 0.1, '#fff4dc', [0, 1.75, z * (q.d / 2 + 0.12)], [0, 0, a * 0.72]); const a = mesh(b.build(), vc), e = mesh(glow.build(), lit, false); a.position.set(q.x, 0, q.z); e.position.copy(a.position); scene.add(a, e) })
  const hay = new Builder().cyl(0.95, 0.95, 1.7, '#d8a83e', [0, 0.92, 0], [0, 0, Math.PI / 2], 18).torus(0.93, 0.05, '#a87a28', [-0.4, 0.92, 0], [0, Math.PI / 2, 0]).torus(0.93, 0.05, '#a87a28', [0.4, 0.92, 0], [0, Math.PI / 2, 0]).torus(0.5, 0.05, '#b88a30', [-0.85, 0.92, 0], [0, Math.PI / 2, 0]).torus(0.5, 0.05, '#b88a30', [0.85, 0.92, 0], [0, Math.PI / 2, 0]).build()
  scene.add(scatter(hay, vc, of('hay').map((q) => ({ x: q.x, y: 0, z: q.z, r: (r() - 0.5) * 0.3 }))))
  for (const q of of('silo')) { const w = q.w / 2, b = new Builder().cyl(w, w, q.h * 0.8, '#b8c2c8', [0, q.h * 0.4, 0], undefined, 24).ball(w, '#8a96a0', [0, q.h * 0.8, 0], [1, 0.55, 1], 20); for (let i = 1; i < 6; i++) b.torus(w, 0.06, '#8a96a0', [0, (q.h * 0.8 * i) / 6, 0], [Math.PI / 2, 0, 0]); b.box(0.5, q.h * 0.8, 0.08, '#4a5560', [0, q.h * 0.4, w + 0.05]); const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m) }
  of('box').forEach((q, i) => {
    const b = new Builder(), along = q.d > q.w, L2 = Math.max(q.w, q.d), W = Math.min(q.w, q.d), cols = ['#c2452f', '#2f6f9f', '#d8902a', '#3f8a68', '#7a4a8a', '#8a939c']
    for (let lv = 0; lv < Math.round(q.h / 2.7); lv++) {
      const c1 = cols[(i * 2 + lv * 3) % 6], y = lv * 2.7 + 1.35, d = new THREE.Color(c1).multiplyScalar(0.72)
      b.box(W - 0.12, 2.55, L2 - 0.12, c1, [0, y, 0])
      for (let k = -L2 / 2 + 0.45; k < L2 / 2; k += 0.55) for (const s of [-1, 1]) b.box(0.1, 2.3, 0.26, d, [s * (W / 2 - 0.05), y, k])
      for (const s of [-1, 1]) { for (const t of [-1, 1]) b.box(0.16, 2.7, 0.16, d, [s * (W / 2 - 0.08), y, t * (L2 / 2 - 0.08)]); b.box(W, 0.16, 0.16, d, [0, y + 1.27, s * (L2 / 2 - 0.08)]).box(0.07, 2.2, 0.07, '#d8dce2', [s * 0.35, y, L2 / 2]) }
    }
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); if (!along) m.rotation.y = Math.PI / 2; scene.add(m)
  })
  for (const q of of('conc')) {
    const b = new Builder().box(q.w, q.h, q.d, id === 'lab' ? '#d5e2e4' : '#b8b4c0', [0, q.h / 2, 0]).box(q.w + 0.14, 0.25, q.d + 0.14, id === 'lab' ? '#3f5a62' : '#8a8694', [0, 0.12, 0])
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m)
    if (id === 'lab') { const e = new THREE.Mesh(new THREE.BoxGeometry(q.w + 0.04, 0.12, q.d + 0.04), new THREE.MeshBasicMaterial({ color: sky0 === 'blood' ? '#ff5a4a' : '#3ff0d8' })); e.position.set(q.x, 2.2, q.z); scene.add(e) }
    else for (let k = -30; k <= 30 && q.d > 20; k += 6) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: '#ffcf5a' })); e.position.set(q.x, q.h + 0.1, k); scene.add(e) }
  }
  const tubes = of('tube').map((q) => ({ x: q.x, y: 0, z: q.z }))
  scene.add(scatter(new Builder().cyl(0.8, 0.85, 0.5, '#3f5a62', [0, 0.25, 0], undefined, 20).cyl(0.8, 0.8, 0.35, '#3f5a62', [0, 2.7, 0], undefined, 20).build(), vc, tubes))
  scene.add(scatter(new THREE.CylinderGeometry(0.66, 0.66, 2.2, 20).translate(0, 1.55, 0), new THREE.MeshStandardMaterial({ color: '#3fe07a', emissive: '#1fa050', emissiveIntensity: 1.1, transparent: true, opacity: 0.55, roughness: 0.1 }), tubes, false))
  scene.add(scatter(parts.walk_body, vc, tubes.map((t, i) => ({ ...t, y: 0.35, r: i * 1.7, s: 0.95 })), false))
  for (const p of m?.props ?? []) { const o = mesh(propGeo(p.k), paint({ roughness: 0.5, metalness: 0.15 })); o.position.set(p.x, 0, p.z); scene.add(o) }
  of('car').forEach((q, i) => { const m = mesh(car(q, ['#c2452f', '#2f7f8f', '#c79a3a', '#6a5aa0'][i % 4]).build(), paint({ roughness: 0.35, metalness: 0.2 })); m.position.set(q.x, 0, q.z); m.rotation.y = q.w > q.d ? Math.PI / 2 : i % 2 ? Math.PI : 0; scene.add(m) })
  for (const q of of('crate')) {
    const b = new Builder().box(q.w * 0.94, q.h * 0.94, q.d * 0.94, '#8a5f36', [0, q.h / 2, 0])
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(q.w, 0.17, 0.17, '#b98548', [0, q.h / 2 + s * (q.h / 2 - 0.08), t * (q.d / 2 - 0.08)]).box(0.17, 0.17, q.d, '#b98548', [t * (q.w / 2 - 0.08), q.h / 2 + s * (q.h / 2 - 0.08), 0]).box(0.17, q.h, 0.17, '#b98548', [s * (q.w / 2 - 0.08), q.h / 2, t * (q.d / 2 - 0.08)])
    for (const s of [-1, 1]) b.box(q.w * 1.15, 0.15, 0.05, '#a3723e', [0, q.h / 2, s * (q.d / 2)], [0, 0, 0.75]).box(0.05, 0.15, q.d * 1.15, '#a3723e', [s * (q.w / 2), q.h / 2, 0], [0.75, 0, 0])
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m)
  }
  for (const q of of('wall')) {
    const b = new Builder(); const alongX = q.w > q.d, L = Math.max(q.w, q.d)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const o = -L / 2 + (i + 0.5) * (L / 4); const col = (i + j) % 2 ? '#ff8a2a' : '#efe6d4'; alongX ? b.bevel(L / 4, 0.52, q.d, 0.05, col, [o, 0.28 + j * 0.54, 0]) : b.bevel(q.w, 0.52, L / 4, 0.05, col, [0, 0.28 + j * 0.54, o]) }
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m)
  }
  const barrel = new Builder().cyl(0.44, 0.44, 1.1, '#7a3a2a', [0, 0.55, 0]).torus(0.44, 0.05, '#4a2620', [0, 0.35, 0], [Math.PI / 2, 0, 0]).torus(0.44, 0.05, '#4a2620', [0, 0.8, 0], [Math.PI / 2, 0, 0]).cyl(0.38, 0.38, 0.06, '#ff9a2a', [0, 1.09, 0]).build()
  of('barrel').forEach((q) => { fires.push(new THREE.Vector3(q.x, 1.15, q.z)) })
  scene.add(scatter(barrel, vc, of('barrel').map((q) => ({ x: q.x, y: 0, z: q.z }))))
  const tomb = new Builder().bevel(1.2, 1.1, 0.34, 0.08, '#9aa3a8', [0, 0.62, 0]).cyl(0.6, 0.6, 0.34, '#9aa3a8', [0, 1.1, 0], [Math.PI / 2, 0, 0], 18).box(1.5, 0.24, 0.7, '#6f787c', [0, 0.12, 0]).box(0.12, 0.6, 0.05, '#5c6569', [0, 0.98, 0.18]).box(0.4, 0.12, 0.05, '#5c6569', [0, 1.1, 0.18]).box(1.2, 0.14, 2, '#4a3a2c', [0, 0.05, 1.4]).build()
  scene.add(scatter(tomb, vc, of('tomb').map((q) => ({ x: q.x, y: 0, z: q.z, r: (r() - 0.5) * 0.16 }))))
  for (const q of of('crypt')) {
    const b = new Builder().box(q.w, 0.4, q.d, '#5f686e', [0, 0.2, 0]).box(q.w - 0.8, q.h * 0.7, q.d - 0.8, '#87919a', [0, q.h * 0.35 + 0.3, 0]).box(q.w, 0.35, q.d, '#a5afb5', [0, q.h * 0.76, 0])
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.32, 0.36, q.h * 0.7, '#b9c2c6', [x * (q.w / 2 - 0.45), q.h * 0.37, z * (q.d / 2 - 0.45)])
    for (const s of [-1, 1]) b.box(q.w + 0.3, 0.3, q.d * 0.6, '#5a4f78', [0, q.h * 0.92, s * q.d * 0.25], [s * 0.4, 0, 0]).box(1.6, 2.4, 0.1, '#2a2030', [0, 1.6, s * (q.d / 2 - 0.36)])
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m)
  }
  const tb = new Builder()
  const limb = (x: number, y: number, z: number, a: number, t: number, l: number, w: number, n: number) => { const dx = Math.sin(t) * Math.cos(a), dy = Math.cos(t), dz = Math.sin(t) * Math.sin(a); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz)); const e = new THREE.Euler().setFromQuaternion(q); tb.cyl(w * 0.62, w, l, '#4a3a44', [x + (dx * l) / 2, y + (dy * l) / 2, z + (dz * l) / 2], [e.x, e.y, e.z], 7); if (n) for (let k = 0; k < 3; k++) limb(x + dx * l, y + dy * l, z + dz * l, a + k * 2.1 + 0.4, t * 0.5 + 0.55, l * 0.66, w * 0.6, n - 1) }
  limb(0, 0, 0, 1, 0.1, 2.5, 0.4, 3)
  scene.add(scatter(tb.build(), vc, of('tree').map((q) => ({ x: q.x, y: 0, z: q.z, r: r() * 6, s: 0.95 + r() * 0.25 }))))

  // Hàng rào quanh bản đồ, chừa cửa cho zombie
  const posts: { x: number; y: number; z: number; r: number }[] = []
  for (let i = -R; i <= R; i += 2) for (const [x, z, a] of [[i, -R, 0], [i, R, 0], [-R, i, Math.PI / 2], [R, i, Math.PI / 2]]) if (!spawns.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3.2)) posts.push({ x, y: 0, z, r: a })
  const fence = new Builder()
  if (L.fence === 'conc') fence.box(2, 3, 0.4, '#b8c8cc', [0, 1.5, 0]).box(2, 0.3, 0.5, '#3f5a62', [0, 0.15, 0]).box(2, 0.2, 0.5, '#3f5a62', [0, 3, 0])
  else if (L.fence === 'iron') { for (let i = -2; i < 3; i++) fence.cyl(0.05, 0.05, 2.1, '#2c3440', [i * 0.4, 1.05, 0], undefined, 6).cone(0.1, 0.26, '#2c3440', [i * 0.4, 2.2, 0], undefined, 5); fence.box(2, 0.08, 0.08, '#2c3440', [0, 0.4, 0]).box(2, 0.08, 0.08, '#2c3440', [0, 1.8, 0]) }
  else { for (let i = -2; i < 3; i++) fence.box(0.34, 1.9 + (i % 2) * 0.12, 0.09, i % 2 ? '#8a6a48' : '#7a5c3e', [i * 0.4, 0.95, 0]); fence.box(2, 0.14, 0.12, '#5f452e', [0, 0.5, 0.05]).box(2, 0.14, 0.12, '#5f452e', [0, 1.45, 0.05]) }
  if (L.fence !== 'none') scene.add(scatter(fence.build(), vc, posts))
  // Cây ngoài rìa làm nền
  const pine = new Builder().cyl(0.25, 0.35, 2, '#3a2a30', [0, 1, 0], undefined, 7)
  for (let i = 0; i < 4; i++) pine.cone(2.2 - i * 0.45, 2.4, i % 2 ? '#1f4a42' : '#24564a', [0, 2.6 + i * 1.35, 0], undefined, 9)
  if (L.land) scene.add(scatter(pine.build(), vc, Array.from({ length: 130 }, () => { const a = r() * 6.28, d = 40 + r() * 26; return { x: Math.cos(a) * d * 1.05, y: -0.1, z: Math.sin(a) * d * 1.05, r: a, s: 1 + r() * 0.9 } }), false))
  if (!L.land && id !== 'lab') {
    // Thành phố bên kia nước, và mép bến hoặc trụ cầu
    const city = new Builder(), win = new Builder()
    for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 130 + r() * 50, w = 8 + r() * 12, h = 10 + r() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; city.box(w, h, w, '#1c2438', [x, h / 2 - 3, z], [0, -a, 0]); for (let k = 0; k < 5; k++) win.box(0.4, 1, 1, '#ffd98a', [x - Math.cos(a) * (w / 2 + 0.1), 2 + r() * (h - 6), z - Math.sin(a) * (w / 2 + 0.1) + (r() - 0.5) * w * 0.5], [0, -a, 0]) }
    scene.add(mesh(city.build(), vc, false), new THREE.Mesh(win.build(), new THREE.MeshBasicMaterial({ vertexColors: true })))
    const deck = new Builder()
    if (id === 'harbor') deck.box(64.4, 3, 64.4, '#5a6070', [0, -1.55, 0])
    else { deck.box(29.4, 1.2, 64.4, '#4a4858', [0, -0.65, 0]); for (const z of [-22, 0, 22]) deck.box(24, 8, 2.4, '#6a6878', [0, -4, z]); for (const z of [-16, 16]) for (const x of [-15.4, 15.4]) deck.box(1.6, 24, 1.6, '#a83a30', [x, 9, z]).box(0.18, 0.18, 34, '#d8d4e0', [x, 13, z - 12], [0.75, 0, 0]).box(0.18, 0.18, 34, '#d8d4e0', [x, 13, z + 12], [-0.75, 0, 0]); for (const z of [-16, 16]) deck.box(31, 1.4, 1.4, '#a83a30', [0, 20, z]) }
    scene.add(mesh(deck.build(), vc))
  }
  // Đèn đường
  if (id === 'town') {
    const at = [[-13.4, -13.4], [13.4, -13.4], [13.4, 13.4], [-13.4, 13.4], [-13.4, -29], [13.4, 29], [29, -13.4], [-29, 13.4]].map(([x, z]) => ({ x, y: 0, z, r: Math.atan2(-x, -z) }))
    scene.add(scatter(new Builder().cyl(0.09, 0.15, 5.4, '#3a3650', [0, 2.7, 0], undefined, 8).box(0.1, 0.1, 1.6, '#3a3650', [0, 5.3, 0.7]).build(), vc, at))
    scene.add(scatter(new THREE.BoxGeometry(0.36, 0.12, 0.7).translate(0, 5.2, 1.3), new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false }), at, false))
    const pool = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,200,120,.5)'); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) })
    scene.add(scatter(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2).translate(0, 0.03, 2), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), at, false))
  }
  const lights = fires.slice(0, 4).map((p) => { const l = new THREE.PointLight('#ff8a3a', 26, 11, 1.7); l.position.copy(p).setY(1.9); scene.add(l); return l })
  // Bão: mưa rơi quanh sân và chớp sáng
  let rain: THREE.InstancedMesh | null = null
  const drops = Array.from({ length: 420 }, () => [r() * 70 - 35, r() * 22, r() * 70 - 35])
  if (sky0 === 'storm') { rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), new THREE.MeshBasicMaterial({ color: '#b8d4f0', transparent: true, opacity: 0.4, depthWrite: false }), drops.length); rain.frustumCulled = false; scene.add(rain) }
  const M = new THREE.Matrix4(), hemi0 = hemi.intensity
  let bolt = 3
  return {
    fires, lights,
    tick(_t: number, dt: number) {
      if (!rain) return
      drops.forEach((d, i) => { d[1] -= dt * 26; if (d[1] < 0) d[1] += 22; rain!.setMatrixAt(i, M.makeTranslation(d[0], d[1], d[2])) })
      rain.instanceMatrix.needsUpdate = true
      if ((bolt -= dt) < 0) bolt = 5 + Math.random() * 9
      hemi.intensity = hemi0 * (bolt < 0.1 || (bolt > 0.18 && bolt < 0.26) ? 2.4 : 1)
    },
  }
}
