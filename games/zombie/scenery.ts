import { rng, type Options } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import { missionOf, type Sky } from './campaign'
import { levelOf, spawnsOf } from './levels'
import { parts, propGeo } from './models'
import { FH, SILL, type Block, type House, type Space } from './world'

function car(q: Block, c: string) {
  const L = Math.max(q.w, q.d), W = Math.min(q.w, q.d)
  const b = new Builder()
  b.bevel(W, 0.6, L, 0.16, c, [0, 0.62, 0]).bevel(W * 0.86, 0.6, L * 0.5, 0.2, c, [0, 1.12, -0.15]).box(W * 0.88, 0.36, L * 0.42, '#151a2a', [0, 1.14, -0.15]).box(W * 0.74, 0.36, L * 0.515, '#151a2a', [0, 1.14, -0.15])
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.34, 0.34, 0.24, '#191524', [x * (W / 2 - 0.08), 0.34, z * L * 0.31], [0, 0, Math.PI / 2], 14).cyl(0.17, 0.17, 0.26, '#8d8aa0', [x * (W / 2 - 0.08), 0.34, z * L * 0.31], [0, 0, Math.PI / 2], 8)
  for (const x of [-1, 1]) b.ball(0.13, '#fff3b0', [x * W * 0.34, 0.68, L / 2], [1, 1, 0.4], 8).box(0.3, 0.14, 0.06, '#ff3b30', [x * W * 0.34, 0.72, -L / 2])
  return b.box(W * 0.9, 0.16, 0.14, '#8d8aa0', [0, 0.42, L / 2 + 0.03]).box(0.7, 0.5, 0.04, '#5a3a2a', [0.3, 0.75, L / 2 - 0.4], [0.9, 0.3, 0])
}

interface Look { top: string; mid: string; low: string; fog: string; hs: string; hg: string; moon: string; k: number; base: string; out: string; land: boolean; fence: 'wood' | 'iron' | 'conc' }
const LOOK: Record<string, Look> = {
  town: { top: '#141433', mid: '#3a2f6a', low: '#8a4a74', fog: '#3a2c58', hs: '#b0a8ff', hg: '#5a3f5c', moon: '#c9d0ff', k: 1, base: '#4d6b45', out: '#2c3a34', land: true, fence: 'wood' },
  grave: { top: '#0c1a26', mid: '#1d4048', low: '#3f7a68', fog: '#1f4246', hs: '#a5e0d8', hg: '#2f4a34', moon: '#c8fff0', k: 1, base: '#3c5a3a', out: '#263a28', land: true, fence: 'iron' },
  farm: { top: '#17203f', mid: '#4a3f72', low: '#c0684a', fog: '#4a3448', hs: '#d0b8e8', hg: '#5c4a2c', moon: '#ffdcb0', k: 1.05, base: '#7a6a3c', out: '#4a4a2c', land: true, fence: 'wood' },
  harbor: { top: '#0b1730', mid: '#1f3f66', low: '#3f7f94', fog: '#1d3850', hs: '#a8d0ff', hg: '#3a4458', moon: '#cfe6ff', k: 1, base: '#5f6876', out: '#3a4352', land: false, fence: 'conc' },
  bridge: { top: '#0e1626', mid: '#2c3f5a', low: '#6a7f94', fog: '#2c3c50', hs: '#b8cce8', hg: '#3c4250', moon: '#d8e6ff', k: 1, base: '#4f5a52', out: '#2c3a3c', land: true, fence: 'conc' },
  lab: { top: '#0a1420', mid: '#123040', low: '#1f5a5c', fog: '#143038', hs: '#c8f4f0', hg: '#4a5a64', moon: '#e0fffa', k: 1.05, base: '#8fa3a8', out: '#16262c', land: false, fence: 'conc' },
}
const SKIES: Partial<Record<Sky, Partial<Look>>> = {
  dawn: { top: '#3a5a9a', mid: '#e08a6a', low: '#ffd29a', fog: '#b07a70', hs: '#ffe0c8', hg: '#7a5a48', moon: '#ffd8a0', k: 1.2 },
  blood: { top: '#1c0814', mid: '#5a1424', low: '#c0402c', fog: '#4a1a24', hs: '#ff9a90', hg: '#4a2430', moon: '#ffb0a0', k: 1 },
  storm: { top: '#0c111c', mid: '#28344a', low: '#4a5a6c', fog: '#26303f', hs: '#a8bcd8', hg: '#363c48', moon: '#b8d0f0', k: 0.9 },
}

/** Vỏ nhà theo kiểu: tường, tường phụ, mái, sàn, khung cửa. */
const STYLE = [
  ['#a5717f', '#8c5f6e', '#5a2f3c', '#8a6446', '#f0e4c8'], ['#6f93a2', '#5f7f8c', '#2f4a5a', '#7a5c42', '#f0e4c8'], ['#b89d66', '#a08a5a', '#6a4326', '#8a6446', '#fff4dc'], ['#827eae', '#6d6a94', '#3c3560', '#6e5644', '#e8dcc0'], ['#b9604c', '#9a4a3a', '#4a3a3c', '#8a6446', '#f0e4c8'],
  ['#c9b48a', '#a8946c', '#4a4456', '#a59a8c', '#fff4dc'], ['#a9bcc4', '#8a9da6', '#4a5a66', '#8d9aa2', '#e8b83a'], ['#99a3a8', '#7f8990', '#4a4a68', '#6f6a66', '#5c4a3c'], ['#b03e2e', '#8f3024', '#4a3a3c', '#a07a48', '#fff4dc'], ['#8d633c', '#754f2e', '#3f4f3a', '#9a7448', '#c79a5e'], ['#5f8f7a', '#4a7464', '#33564a', '#7a7f86', '#ffd23f'],
]
/** Tường thấp tới đâu khi mở nắp nhà để nhìn vào. */
const CUT = 1.15
export interface HouseView { q: House; low: THREE.Object3D[][]; high: THREE.Object3D[][]; slab: (THREE.Mesh | null)[]; roof: THREE.Object3D | null; cut: number; ghost: number }

export function buildWorld(scene: THREE.Scene, o: Options, sp: Space, bright: boolean) {
  const m = missionOf(o), lv = levelOf(o), id = lv.look, sky0 = m?.sky ?? 'night', W = lv.W, LEN = lv.L
  const L: Look = { ...LOOK[id], ...SKIES[sky0] }
  const r = rng(11), blocks = lv.blocks
  scene.add(sky(L.top, L.mid, L.low, sky0 !== 'dawn'))
  scene.fog = new THREE.Fog(L.fog, bright ? 45 : 16, bright ? 110 : 62)
  const hemi = new THREE.HemisphereLight(L.hs, L.hg, (bright ? 2.6 : 2.1) * L.k)
  scene.add(hemi)
  const moon = new THREE.DirectionalLight(L.moon, (bright ? 2.6 : 2.2) * L.k), aim = new THREE.Vector3(-20, 40, 22)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  const c = moon.shadow.camera
  c.left = c.bottom = -38; c.right = c.top = 38; c.near = 5; c.far = 110
  moon.shadow.bias = -0.0008
  moon.shadow.normalBias = 0.05
  scene.add(moon, moon.target)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(26, 32), new THREE.MeshBasicMaterial({ color: sky0 === 'blood' ? '#ff7a5a' : '#fff3cf', fog: false, toneMapped: false }))
  disc.position.set(-300, sky0 === 'dawn' ? 90 : 260, -420)
  disc.lookAt(0, 0, 0)
  if (sky0 !== 'storm') scene.add(disc)

  // Mặt đất: vẽ đường, ruộng, gạch theo bản đồ
  const u = Math.min(16, 4000 / LEN), GW = Math.round(W * u), GL = Math.round(LEN * u)
  const ground = canvasTex(GW, GL, (g) => {
    g.fillStyle = L.base; g.fillRect(0, 0, GW, GL)
    const area = (W * LEN) / 4096, rect = (x: number, z: number, w: number, d: number, col: string) => { g.fillStyle = col; g.fillRect((x - w / 2 + W / 2) * u, (z - d / 2 + LEN / 2) * u, w * u, d * u) }
    for (let i = 0; i < 9000 * area; i++) { const k = id === 'lab' ? 0.05 : 0.15; g.fillStyle = r() > 0.5 ? `rgba(20,30,20,${k})` : `rgba(230,230,180,${k * 0.6})`; g.fillRect(r() * GW, r() * GL, 2 + r() * 4, 2 + r() * 4) }
    for (const p of lv.paint) {
      rect(p.x, p.z, p.w, p.d, p.c)
      const x0 = p.x - p.w / 2, z0 = p.z - p.d / 2
      for (let i = 0; i < p.w * p.d * 3; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; g.fillRect((x0 + r() * p.w + W / 2) * u, (z0 + r() * p.d + LEN / 2) * u, 2 + r() * 3, 2 + r() * 3) }
      if (p.k === 'tile') { g.fillStyle = 'rgba(0,0,0,.13)'; for (let x = Math.ceil(x0 / 2) * 2; x < x0 + p.w; x += 2) g.fillRect((x + W / 2) * u, (z0 + LEN / 2) * u, 1.5, p.d * u); for (let z = Math.ceil(z0 / 2) * 2; z < z0 + p.d; z += 2) g.fillRect((x0 + W / 2) * u, (z + LEN / 2) * u, p.w * u, 1.5) }
      if (p.k === 'stripe') for (let z = z0 + 1; z < z0 + p.d - 1; z += 4) rect(p.x, z + 1, 0.24, 2, '#e8c95a')
      if (p.k === 'plank') for (let x = x0 + 0.5; x < x0 + p.w; x += 1.1) rect(x, p.z, 0.45, p.d, r() > 0.5 ? 'rgba(170,165,70,.7)' : 'rgba(120,122,56,.7)')
    }
    for (let i = 0; i < 26 * area; i++) { g.fillStyle = 'rgba(30,18,34,.2)'; g.beginPath(); g.ellipse(r() * GW, r() * GL, 10 + r() * 30, 8 + r() * 20, r() * 3, 0, 7); g.fill() }
  })
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(W, LEN).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground, roughness: id === 'lab' ? 0.45 : 0.93 }))
  gm.receiveShadow = true
  const out = new THREE.Mesh(new THREE.PlaneGeometry(900, 900 + LEN).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: L.out, roughness: 1 }))
  out.position.y = -0.08
  scene.add(gm, out)

  const vc = paint({ roughness: 0.8 }), clear = paint({ roughness: 0.8, transparent: true, opacity: 0.32, depthWrite: false })
  const glowM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const fires: THREE.Vector3[] = []
  const of = (k: Block['k']) => blocks.filter((q) => q.k === k && q.b < 0)

  // Nước, mép bờ có lan can; nước ở rìa bản đồ thì kéo dài ra xa
  const sea = new THREE.MeshStandardMaterial({ color: '#1b5a78', roughness: 0.22, metalness: 0.3 })
  const wets = of('water'), rail = new Builder()
  let rails = 0
  for (const q of wets) {
    const west = q.x - q.w / 2 <= -W / 2 + 0.1, east = q.x + q.w / 2 >= W / 2 - 0.1, w = q.w + (west || east ? 260 : 0)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, q.d).rotateX(-Math.PI / 2), sea); s.position.set(q.x + (east ? 130 : west ? -130 : 0), 0.03, q.z); scene.add(s)
    const bar = (x: number, z: number, len: number, alongZ: boolean) => { rails++; const a = (l: number, h: number, t: number, c: string, y: number) => (alongZ ? rail.box(t, h, l, c, [x, y, z]) : rail.box(l, h, t, c, [x, y, z])); a(len, 0.3, 0.5, '#8a8694', 0.15); a(len, 0.1, 0.12, '#d8d4e0', 0.95); a(len, 0.08, 0.08, '#d8d4e0', 0.6); for (let i = -len / 2 + 0.6; i < len / 2; i += 2) alongZ ? rail.box(0.14, 0.9, 0.14, '#a83a30', [x, 0.5, z + i]) : rail.box(0.14, 0.9, 0.14, '#a83a30', [x + i, 0.5, z]) }
    if (!west) bar(q.x - q.w / 2, q.z, q.d, true)
    if (!east) bar(q.x + q.w / 2, q.z, q.d, true)
    if (!west && !east) { bar(q.x, q.z - q.d / 2, q.w, false); bar(q.x, q.z + q.d / 2, q.w, false) }
  }
  if (rails) scene.add(mesh(rail.build(), vc))

  // Nhà: mỗi tầng chia tường thấp, tường cao, sàn; mở nắp thì giấu phần trên
  const lamps: { x: number; y: number; z: number }[] = []
  const inner = new Map<number, Block[]>(); for (const q of blocks) if (q.b >= 0) (inner.get(q.b) ?? inner.set(q.b, []).get(q.b)!).push(q)
  const doors: { id: number; m: THREE.Mesh; y: number }[] = []
  const houses: HouseView[] = lv.houses.map((q, i) => {
    const [wall, alt, roofC, floorC, trim] = STYLE[q.style] ?? STYLE[i % 5], view: HouseView = { q, low: [], high: [], slab: [], roof: null, cut: 9, ghost: -1 }
    const add = (b: Builder, any: boolean) => { if (!any) return null; const o = mesh(b.build(), vc); scene.add(o); return o }
    for (let F = 0; F <= q.fl; F++) {
      const y0 = F * FH, lo = new Builder(), hi = new Builder(); let nl = 0, nh = 0
      for (const e of inner.get(i) ?? []) {
        if (Math.floor(e.y / FH + 1e-6) !== F) continue
        const along = e.w > e.d, t = Math.min(e.w, e.d), edge = Math.abs(e.x - q.x) > q.w / 2 - 0.2 || Math.abs(e.z - q.z) > q.d / 2 - 0.2, col = edge ? wall : alt
        const piece = (b: Builder, a: number, z: number, cc: string, fat = 0) => b.box(e.w + (along ? 0.02 : fat), z - a, e.d + (along ? fat : 0.02), cc, [e.x, (a + z) / 2, e.z])
        if (e.k === 'gate') { const g = mesh(new Builder().box(along ? 2 : 0.16, 2.3, along ? 0.16 : 2, '#c9a23a', [0, 1.15, 0]).box(along ? 1.7 : 0.2, 0.5, along ? 0.2 : 1.7, '#2b2838', [0, 1.6, 0]).box(along ? 2 : 0.2, 0.14, along ? 0.2 : 2, '#2b2838', [0, 0.5, 0]).box(along ? 1.7 : 0.22, 0.12, along ? 0.22 : 1.7, '#ff4b3e', [0, 1.1, 0]).build(), vc); g.position.set(e.x, 0, e.z); scene.add(g); doors.push({ id: e.door, m: g, y: 0 }); continue }
        if (e.k === 'table') { lo.box(e.w, 0.1, e.d, '#a97b4a', [e.x, y0 + e.h, e.z]); for (const a of [-1, 1]) for (const z of [-1, 1]) lo.box(0.12, e.h, 0.12, '#7a5632', [e.x + a * (e.w / 2 - 0.1), y0 + e.h / 2, e.z + z * (e.d / 2 - 0.1)]); lo.box(0.3, 0.22, 0.22, '#e8dcc0', [e.x + 0.2, y0 + e.h + 0.14, e.z]); nl++; continue }
        if (e.k === 'bed') { lo.box(e.w, 0.35, e.d, '#7a5632', [e.x, y0 + 0.2, e.z]).bevel(e.w - 0.08, 0.26, e.d - 0.08, 0.06, '#e8e4da', [e.x, y0 + 0.48, e.z]).box(e.w - 0.04, 0.12, e.d * 0.6, ['#c2553f', '#4a7a9a', '#6a8a4a'][i % 3], [e.x, y0 + 0.6, e.z + e.d * 0.18]).box(e.w * 0.6, 0.16, 0.35, '#fff', [e.x, y0 + 0.66, e.z - e.d * 0.33]); nl++; continue }
        if (e.k === 'shelf') { lo.box(e.w, CUT, e.d, '#6e4c30', [e.x, y0 + CUT / 2, e.z]); hi.box(e.w, e.h - CUT, e.d, '#6e4c30', [e.x, y0 + (CUT + e.h) / 2, e.z]); for (let k = 0; k < 4; k++) lo.box(0.2, 0.26, e.d + 0.06, ['#c2553f', '#4a7a9a', '#d8b04a', '#6a8a4a'][k], [e.x - e.w / 2 + 0.25 + k * 0.33, y0 + 0.8, e.z]); nl++; nh++; continue }
        if (e.k === 'rail') { nl++; if (F === q.fl) piece(lo, y0, y0 + e.h, wall, 0.06), piece(lo, y0 + e.h, y0 + e.h + 0.1, trim, 0.16); else { piece(lo, y0 + e.h - 0.1, y0 + e.h, trim); const n = Math.max(1, Math.round(Math.max(e.w, e.d) / 0.8)); for (let k = 0; k <= n; k++) { const s = (k / n - 0.5) * (Math.max(e.w, e.d) - 0.12); lo.box(0.09, e.h, 0.09, trim, [e.x + (along ? s : 0), y0 + e.h / 2, e.z + (along ? 0 : s)]) } } continue }
        const top = e.y + e.h
        if (e.y < y0 + CUT) { piece(lo, e.y, Math.min(top, y0 + CUT), col); nl++; if (F === 0 && edge) piece(lo, 0, 0.3, '#4a4456', 0.08) }
        if (top > y0 + CUT) { piece(hi, Math.max(e.y, y0 + CUT), top, col); nh++; if (edge && F === q.fl - 1) piece(hi, top - 0.18, top, trim, 0.14) }
        // Khung cửa sổ và cửa đi
        if (e.k === 'sill') { piece(lo, y0 + SILL - 0.06, y0 + SILL + 0.06, trim, 0.28); const s = 1; for (const a of [-s, s]) { lo.box(along ? 0.14 : t + 0.1, CUT - SILL, along ? t + 0.1 : 0.14, trim, [e.x + (along ? a : 0), y0 + (CUT + SILL) / 2, e.z + (along ? 0 : a)]); hi.box(along ? 0.14 : t + 0.1, 2.2 - CUT, along ? t + 0.1 : 0.14, trim, [e.x + (along ? a : 0), y0 + (CUT + 2.2) / 2, e.z + (along ? 0 : a)]) } nh++; if (edge && r() > 0.72) { hi.box(along ? 2.3 : 0.08, 0.24, along ? 0.08 : 2.3, '#9a7448', [e.x + (along ? 0 : Math.sign(e.x - q.x) * 0.17), y0 + 1.75, e.z + (along ? Math.sign(e.z - q.z) * 0.17 : 0)], along ? [0, 0, 0.25] : [0.25, 0, 0]) } }
        if (e.k === 'top') { piece(hi, e.y - 0.02, e.y + 0.14, trim, 0.12); if (e.y > y0 + 2.25) for (const a of [-1, 1]) { lo.box(along ? 0.16 : t + 0.12, CUT, along ? t + 0.12 : 0.16, trim, [e.x + (along ? a : 0), y0 + CUT / 2, e.z + (along ? 0 : a)]); hi.box(along ? 0.16 : t + 0.12, 2.3 - CUT, along ? t + 0.12 : 0.16, trim, [e.x + (along ? a : 0), y0 + (CUT + 2.3) / 2, e.z + (along ? 0 : a)]); nl++ } }
      }
      for (const p of lv.ramps) if (p.b === i && Math.round(p.y / FH) === F) for (let k = 0; k < 10; k++) { const v = (k + 0.5) / 10; lo.box(p.w - 0.1, 0.3, p.d / 10 + 0.02, k % 2 ? floorC : trim, [p.x, p.y + v * FH - 0.12, p.z + (v - 0.5) * p.d * p.dz]); nl++ }
      // Sàn lát ván, tầng trệt là lớp mỏng
      const fl = new Builder(); let nf = 0; const tone = [new THREE.Color(floorC), new THREE.Color(floorC).multiplyScalar(0.9)]
      const plank = (x: number, z: number, w: number, d: number, y: number, h: number, flat: boolean) => { nf++; if (flat) { fl.box(w, h, d, '#8a8694', [x, y - h / 2, z]); return } const n = Math.max(1, Math.round(w)); for (let k = 0; k < n; k++) fl.box(w / n, h, d, tone[(k + Math.floor(x)) & 1], [x - w / 2 + ((k + 0.5) * w) / n, y - h / 2, z]) }
      if (!F) plank(q.x, q.z, q.w, q.d, 0.03, 0.04, false)
      for (const s of lv.slabs) if (s.b === i && Math.round(s.y / FH) === F && (F < q.fl || q.flat)) plank(s.x, s.z, s.w, s.d, s.y, 0.18, F === q.fl)
      view.low.push([add(lo, nl > 0)].filter(Boolean) as THREE.Object3D[]); view.high.push([add(hi, nh > 0)].filter(Boolean) as THREE.Object3D[]); view.slab.push(add(fl, nf > 0))
    }
    const top = q.fl * FH, b = new Builder()
    if (q.safe) { const g = new THREE.Mesh(new Builder().box(q.w + 0.3, 0.22, 0.12, '#4dffa0', [0, 0, q.d / 2 + 0.14]).box(q.w + 0.3, 0.22, 0.12, '#4dffa0', [0, 0, -q.d / 2 - 0.14]).box(1.1, 0.3, 0.14, '#fff', [0, 0.5, q.d / 2 + 0.16]).box(0.3, 1.1, 0.14, '#fff', [0, 0.5, q.d / 2 + 0.16]).build(), glowM); g.position.set(q.x, top - 0.5, q.z); scene.add(g); view.high[0].push(g) }
    if (!q.flat) {
      const { w, d } = q, alongX = w >= d, span = alongX ? d : w, len = (alongX ? w : d) + 0.9, half = span / 2 + 0.55, rise = Math.min(3.4, span * 0.3), slope = Math.hypot(half, rise), ang = Math.atan2(rise, half)
      const at = (x: number, y: number, z: number): [number, number, number] => [q.x + x, top + y, q.z + z]
      for (const s of [-1, 1]) { alongX ? b.box(len, 0.2, slope, roofC, at(0, rise / 2, (s * half) / 2), [s * ang, 0, 0]) : b.box(slope, 0.2, len, roofC, at((s * half) / 2, rise / 2, 0), [0, 0, -s * ang]); for (let k = 1; k < 5; k++) { const f = k / 5, y = rise * (1 - f) + 0.12; alongX ? b.box(len, 0.06, 0.1, alt, at(0, y, s * half * f), [s * ang, 0, 0]) : b.box(0.1, 0.06, len, alt, at(s * half * f, y, 0), [0, 0, -s * ang]) } }
      for (let k = 0; k < 6; k++) { const f = 1 - (k + 0.5) / 6, y = (rise * (k + 0.5)) / 6; alongX ? b.box(w - 0.1, rise / 6, span * f, wall, at(0, y, 0)) : b.box(span * f, rise / 6, d - 0.1, wall, at(0, y, 0)) }
      if (q.style < 5 || q.style === 9) b.box(0.8, rise + 1, 0.8, '#7a4038', at(w * 0.28, rise * 0.7, d * 0.2))
      if (q.style === 8) for (const s of [-1, 1]) b.box(1.6, 1.4, 0.2, trim, at(0, rise * 0.4, s * (d / 2 + 0.02)))
      view.roof = add(b, true)
    }
    // Đèn bàn hắt vàng xuống sàn
    if (q.safe) lamps.push({ x: q.x, y: 0.07, z: q.z })
    return view
  })
  for (const p of lv.rooms) if (r() > 0.45) lamps.push({ x: p.x, y: p.y + 0.07, z: p.z })
  const pool = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,200,120,.5)'); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) })
  const poolM = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  scene.add(scatter(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), poolM, lamps, false))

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
    const lab = id === 'lab', tall = q.h > 2, b = new Builder().box(q.w, q.h, q.d, lab ? '#d5e2e4' : '#b8b4c0', [0, q.h / 2, 0]).box(q.w + 0.14, 0.25, q.d + 0.14, lab ? '#3f5a62' : '#8a8694', [0, 0.12, 0]).box(q.w + 0.04, 0.12, q.d + 0.04, lab ? '#3f8a88' : '#e8b83a', [0, q.h * 0.75, 0])
    const m = mesh(b.build(), vc); m.position.set(q.x, 0, q.z); scene.add(m)
    if (lab && tall) { const e = new THREE.Mesh(new THREE.BoxGeometry(q.w + 0.06, 0.12, q.d + 0.06), new THREE.MeshBasicMaterial({ color: '#3ff0d8' })); e.position.set(q.x, 2.4, q.z); scene.add(e) }
  }
  for (const q of of('bus')) { const w = q.w, b = new Builder().bevel(w, 1.9, q.d, 0.16, '#e0a020', [0, 1.75, 0]).box(w - 0.6, 0.8, q.d + 0.04, '#1c2236', [0, 2.05, 0]).box(w + 0.04, 0.12, q.d + 0.06, '#2c2a3c', [0, 1.3, 0]).box(w - 0.3, 0.5, q.d - 0.3, '#2c2a3c', [0, 0.65, 0]); for (let k = -w / 2 + 1.5; k < w / 2 - 0.5; k += 1.5) b.box(0.16, 0.84, q.d + 0.08, '#e0a020', [k, 2.05, 0]); for (const x of [-0.33, 0.3]) for (const z of [-1, 1]) b.cyl(0.52, 0.52, 0.3, '#17142a', [x * w, 0.52, z * (q.d / 2 - 0.1)], [Math.PI / 2, 0, 0]); const m = mesh(b.build(), paint({ roughness: 0.4 })); m.position.set(q.x, 0, q.z); scene.add(m) }
  const tubes = of('tube').map((q) => ({ x: q.x, y: 0, z: q.z }))
  scene.add(scatter(new Builder().cyl(0.8, 0.85, 0.5, '#3f5a62', [0, 0.25, 0], undefined, 20).cyl(0.8, 0.8, 0.35, '#3f5a62', [0, 2.7, 0], undefined, 20).build(), vc, tubes))
  scene.add(scatter(new THREE.CylinderGeometry(0.66, 0.66, 2.2, 20).translate(0, 1.55, 0), new THREE.MeshStandardMaterial({ color: '#3fe07a', emissive: '#1fa050', emissiveIntensity: 1.1, transparent: true, opacity: 0.55, roughness: 0.1 }), tubes, false))
  scene.add(scatter(parts.walk_body, vc, tubes.map((t, i) => ({ ...t, y: 0.35, r: i * 1.7, s: 0.95 })), false))
  const steel = paint({ roughness: 0.5, metalness: 0.15 })
  const prop = (k: Parameters<typeof propGeo>[0], x: number, z: number) => { const o = mesh(propGeo(k), steel); o.position.set(x, 0, z); scene.add(o); return o }
  m?.legs.forEach((l, i) => l.props?.forEach((k, j) => prop(k, lv.areas[i].posts[j].x, lv.areas[i].posts[j].z)))
  if (m) { const q = lv.areas[lv.areas.length - 1].safe; prop(m.end, q.x, q.z) }
  const cart = m?.legs.some((l) => l.tasks.some((k) => k.k === 'escort')) ? prop('truck', 0, 0) : null
  if (cart) { cart.visible = false; cart.rotation.y = Math.PI }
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
  for (const q of of('barrel')) fires.push(new THREE.Vector3(q.x, 1.15, q.z))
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

  // Rào chắn trong khu và rào quanh bản đồ
  const fence = new Builder()
  if (L.fence === 'conc') fence.box(2, 3, 0.4, '#b8c8cc', [0, 1.5, 0]).box(2, 0.3, 0.5, '#3f5a62', [0, 0.15, 0]).box(2, 0.2, 0.5, '#3f5a62', [0, 3, 0])
  else if (L.fence === 'iron') { for (let i = -2; i < 3; i++) fence.cyl(0.05, 0.05, 2.1, '#2c3440', [i * 0.4, 1.05, 0], undefined, 6).cone(0.1, 0.26, '#2c3440', [i * 0.4, 2.2, 0], undefined, 5); fence.box(2, 0.08, 0.08, '#2c3440', [0, 0.4, 0]).box(2, 0.08, 0.08, '#2c3440', [0, 1.8, 0]) }
  else { for (let i = -2; i < 3; i++) fence.box(0.34, 1.9 + (i % 2) * 0.12, 0.09, i % 2 ? '#8a6a48' : '#7a5c3e', [i * 0.4, 0.95, 0]); fence.box(2, 0.14, 0.12, '#5f452e', [0, 0.5, 0.05]).box(2, 0.14, 0.12, '#5f452e', [0, 1.45, 0.05]) }
  const fg = fence.build(), posts: { x: number; y: number; z: number; r: number }[] = []
  for (const q of of('fence')) { const along = q.w > q.d, n = Math.max(1, Math.round(Math.max(q.w, q.d) / 2)), step = Math.max(q.w, q.d) / n; for (let i = 0; i < n; i++) { const e = (i + 0.5) * step - Math.max(q.w, q.d) / 2; posts.push({ x: q.x + (along ? e : 0), y: 0, z: q.z + (along ? 0 : e), r: along ? 0 : Math.PI / 2 }) } }
  const wet = (x: number, z: number) => wets.some((q) => Math.abs(q.x - x) < q.w / 2 + 1 && Math.abs(q.z - z) < q.d / 2 + 0.5)
  const holes = m ? [] : spawnsOf(id), rim = (x: number, z: number, a: number) => { if (!wet(x, z) && !holes.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3.2)) posts.push({ x, y: 0, z, r: a }) }
  for (let i = -W / 2 + 1; i < W / 2; i += 2) { rim(i, -LEN / 2, 0); rim(i, LEN / 2, 0) }
  for (let i = -LEN / 2 + 1; i < LEN / 2; i += 2) { rim(-W / 2, i, Math.PI / 2); rim(W / 2, i, Math.PI / 2) }
  scene.add(scatter(fg, vc, posts))
  // Nền ngoài rìa: rừng, dãy nhà tối hoặc container
  const back: { x: number; y: number; z: number; r: number; s: number }[] = []
  const pines = L.land && id !== 'town', gapB = pines ? 3 : 15
  for (let z = -LEN / 2 - 26; z < LEN / 2 + 26; z += gapB) for (const s of [-1, 1]) for (let k = 0; k < (pines ? 4 : 1); k++) { const x = s * (W / 2 + (pines ? 4 + r() * 24 : 11)); if (!wet(s * (W / 2 - 1), z)) back.push({ x, y: -0.1, z: z + (pines ? r() * 3 : 0), r: pines ? r() * 6 : s > 0 ? -Math.PI / 2 : Math.PI / 2, s: pines ? 0.8 + r() * 0.7 : 0.9 + r() * 0.2 }) }
  for (let x = -W / 2; x <= W / 2; x += gapB) for (const s of [-1, 1]) for (let k = 0; k < (pines ? 3 : 1); k++) back.push({ x: x + r() * 3, y: -0.1, z: s * (LEN / 2 + (pines ? 5 + r() * 16 : 12)), r: pines ? r() * 6 : s > 0 ? Math.PI : 0, s: 1 })
  const bk = new Builder()
  if (pines) { bk.cyl(0.25, 0.35, 2, '#3a2a30', [0, 1, 0], undefined, 7); for (let i = 0; i < 4; i++) bk.cone(2.2 - i * 0.45, 2.4, i % 2 ? '#1f4a42' : '#24564a', [0, 2.6 + i * 1.35, 0], undefined, 9) }
  else if (id === 'town') { bk.box(13, 6, 10, '#6d5f7c', [0, 3, 0]).box(13.6, 0.4, 10.6, '#e8dcc0', [0, 6.1, 0]).box(11, 1.6, 8, '#3c3560', [0, 7, 0]); for (const y of [1.8, 4.5]) for (const x of [-4.5, -1.5, 1.5, 4.5]) bk.box(1.3, 1.4, 0.12, '#1c2236', [x, y, 5.02]).box(1.6, 0.14, 0.3, '#e8dcc0', [x, y - 0.8, 5.05]) }
  else if (id === 'harbor') { for (const [x, y, c1] of [[-3.8, 1.35, '#c2452f'], [3.8, 1.35, '#2f6f9f'], [0, 4.1, '#d8902a']] as const) { bk.box(7.2, 2.6, 2.6, c1, [x, y, 1]); for (let i = -3; i <= 3; i++) bk.box(0.26, 2.3, 0.1, '#1c2438', [x + i * 1.05, y, 2.3]) } }
  else { bk.box(14, 7, 9, '#8fa3a8', [0, 3.5, 0]).box(14.4, 0.5, 9.4, '#3f5a62', [0, 7, 0]).box(12, 0.5, 0.12, '#3ff0d8', [0, 4.6, 4.52]) }
  scene.add(scatter(bk.build(), vc, back, false))

  // Đèn đường hai bên lối chính, chỗ nào vướng thì bỏ
  if (id !== 'grave' && id !== 'farm') {
    const at: { x: number; y: number; z: number; r: number }[] = []
    for (let z = -LEN / 2 + 9; z < LEN / 2; z += 13) for (const s of [-1, 1]) { const x = s * 7.6, zz = z + (s > 0 ? 6 : 0); if (sp.inside(x, zz, 0.8) < 0 && sp.free(x, 0, zz, 0.7)) at.push({ x, y: 0, z: zz, r: s > 0 ? -Math.PI / 2 : Math.PI / 2 }) }
    scene.add(scatter(new Builder().cyl(0.09, 0.15, 5.4, '#3a3650', [0, 2.7, 0], undefined, 8).box(0.1, 0.1, 1.6, '#3a3650', [0, 5.3, 0.7]).build(), vc, at))
    scene.add(scatter(new THREE.BoxGeometry(0.36, 0.12, 0.7).translate(0, 5.2, 1.3), new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false }), at, false))
    scene.add(scatter(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2).translate(0, 0.05, 2), poolM, at, false))
  }
  const lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ff8a3a', 0, 11, 1.7); scene.add(l); return l })
  // Bão: mưa rơi quanh người chơi và chớp sáng
  let rain: THREE.InstancedMesh | null = null
  const drops = Array.from({ length: 420 }, () => [r() * 70 - 35, r() * 22, r() * 70 - 35])
  if (sky0 === 'storm') { rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), new THREE.MeshBasicMaterial({ color: '#b8d4f0', transparent: true, opacity: 0.4, depthWrite: false }), drops.length); rain.frustumCulled = false; scene.add(rain) }
  const M = new THREE.Matrix4(), hemi0 = hemi.intensity, at = new THREE.Vector3(1e4, 0, 0)
  let bolt = 3
  return {
    fires, houses, cart,
    /** Mở nắp các nhà. Trả về true khi có thay đổi nên bóng đổ phải vẽ lại. */
    cut(h: HouseView, to: number, ghost: number) {
      if (h.cut === to && h.ghost === ghost) return false
      h.cut = to; h.ghost = ghost
      h.low.forEach((l, F) => l.forEach((o) => { o.visible = F <= to })); h.high.forEach((l, F) => l.forEach((o) => { o.visible = F < to }))
      h.slab.forEach((o, F) => { if (o) { o.visible = F <= to; o.material = ghost >= 0 && F > ghost ? clear : vc; o.castShadow = o.material === vc } })
      if (h.roof) h.roof.visible = to > h.q.fl
      return true
    },
    gates(open: readonly number[], dt: number) { let ch = false; for (const d of doors) { const y = open.includes(d.id) ? 1 : 0; if (d.y !== y) { d.y = Math.abs(y - d.y) < 0.03 ? y : d.y + Math.sign(y - d.y) * Math.min(1, dt * 2.5); d.m.position.y = d.y * 2.35; d.m.visible = d.y < 0.98; ch = true } } return ch },
    /** Đưa mặt trăng, đèn lửa tới chỗ đang nhìn. */
    focus(x: number, z: number) {
      if (Math.hypot(at.x - x, at.z - z) < 8) return false
      at.set(x, 0, z); moon.target.position.copy(at); moon.position.copy(at).add(aim)
      const near = [...fires].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); lights.forEach((l, i) => { const p = near[i]; l.visible = true; if (p) l.position.set(p.x, 1.9, p.z) })
      return true
    },
    tick(t: number, dt: number) {
      lights.forEach((l, i) => { l.intensity = i < fires.length ? 24 + Math.sin(t * 13 + i * 2) * 5 : 0 })
      if (!rain) return
      drops.forEach((d, i) => { d[1] -= dt * 26; if (d[1] < 0) d[1] += 22; rain!.setMatrixAt(i, M.makeTranslation(d[0] + at.x, d[1], d[2] + at.z)) })
      rain.instanceMatrix.needsUpdate = true
      if ((bolt -= dt) < 0) bolt = 5 + Math.random() * 9
      hemi.intensity = hemi0 * (bolt < 0.1 || (bolt > 0.18 && bolt < 0.26) ? 2.4 : 1)
    },
  }
}
