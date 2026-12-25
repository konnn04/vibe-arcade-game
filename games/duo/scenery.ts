import { rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Level, Solid } from './levels'

type V3 = [number, number, number]
const X: V3 = [Math.PI / 2, 0, 0], Z: V3 = [0, 0, Math.PI / 2]
export interface Look { top: string; mid: string; low: string; fog: string; hs: string; hg: string; hk: number; sun: string; sk: number; near: number; far: number; music: string }
export const LOOKS: Look[] = [
  { top: '#3a86c8', mid: '#a8dcec', low: '#ffe9b8', fog: '#b4dcdc', hs: '#e4f6ff', hg: '#7a9a5a', hk: 1.7, sun: '#fff0cc', sk: 3, near: 40, far: 120, music: 'garden' },
  { top: '#241c3a', mid: '#5a3a5c', low: '#e0894a', fog: '#4a3048', hs: '#ffe0c8', hg: '#5a4460', hk: 1.5, sun: '#ffd8a8', sk: 2.6, near: 34, far: 95, music: 'works' },
  { top: '#0c1036', mid: '#2c2a6e', low: '#7a4a9a', fog: '#231f56', hs: '#b8b8ff', hg: '#4a3a70', hk: 1.35, sun: '#c8d0ff', sk: 2, near: 28, far: 85, music: 'night' },
]
const mul = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k)

/** Vẽ một khối theo kiểu của nó và chương đang chơi. Gốc toạ độ ở giữa mặt trên. */
export function solidGeo(b: Builder, s: Solid, ch: number, at: V3 = [0, 0, 0], r: () => number = Math.random) {
  const { w, h, d } = s, [x, y, z] = at
  const P = (dx: number, dy: number, dz: number): V3 => [x + dx, y + dy, z + dz]
  const bev = Math.min(0.14, h * 0.4, w * 0.2, d * 0.2)
  switch (s.k) {
    case 'pad': case 'ledge': case 'step': {
      if (ch === 0) {
        b.bevel(w, 0.45, d, 0.12, '#7cc04e', P(0, -0.225, 0)).box(w - 0.14, Math.max(0.2, h - 0.4), d - 0.14, '#9a6238', P(0, -0.4 - Math.max(0.2, h - 0.4) / 2, 0))
        for (let i = 0; i < w * 2 + d * 2; i++) { const e = r(), q = r() * 2 - 1, side = e < w / (w + d); const a: V3 = side ? P((q * w) / 2, -0.34, (r() > 0.5 ? 1 : -1) * (d / 2 - 0.02)) : P((r() > 0.5 ? 1 : -1) * (w / 2 - 0.02), -0.34, (q * d) / 2); b.ball(0.2 + r() * 0.16, '#6bb043', a, [1, 0.9, 1], 7) }
        if (h > 1.5) for (let i = 0; i < w; i++) b.ball(0.22 + r() * 0.2, r() > 0.5 ? '#c8b89a' : '#7a4a2a', P((r() - 0.5) * w, -0.9 - r() * (h - 1.2), d / 2 - 0.08), [1, 0.8, 0.5], 8)
      } else if (ch === 1) {
        b.bevel(w, 0.3, d, 0.05, '#8d93a6', P(0, -0.15, 0)).box(w - 0.2, Math.max(0.2, h - 0.3), d - 0.2, '#4a4458', P(0, -0.3 - Math.max(0.2, h - 0.3) / 2, 0))
        for (const q of [-1, 1]) { b.box(w - 0.3, 0.02, 0.16, '#e8b83a', P(0, 0.006, q * (d / 2 - 0.2))); for (const e of [-1, 1]) b.cyl(0.1, 0.1, 0.06, '#d8dce6', P(e * (w / 2 - 0.28), 0.02, q * (d / 2 - 0.42)), undefined, 8) }
        if (h > 1.5) for (let i = -w / 2 + 0.7; i < w / 2 - 0.3; i += 1.4) b.box(0.18, h - 0.5, 0.12, '#6a6478', P(i, -h / 2 - 0.15, d / 2 - 0.06))
      } else {
        const n = Math.max(1, Math.round(d / 0.9))
        for (let i = 0; i < n; i++) b.bevel(w, 0.3, d / n - 0.03, 0.04, ['#8a5a3e', '#96643f', '#7e5038'][Math.floor(r() * 3)], P(0, -0.15, -d / 2 + (d / n) * (i + 0.5)))
        b.box(w - 0.3, Math.max(0.2, h - 0.3), d - 0.3, '#4a2e3c', P(0, -0.3 - Math.max(0.2, h - 0.3) / 2, 0))
      }
      break
    }
    case 'wall': {
      if (ch === 0) { const n = Math.max(1, Math.round(Math.max(w, d) / 0.75)), along = w > d; for (let i = 0; i < n; i++) { const t = -Math.max(w, d) / 2 + (Math.max(w, d) / n) * (i + 0.5), q = 0.94 + r() * 0.06; b.bevel(along ? w / n - 0.06 : w * 0.7, h * q, along ? d * 0.5 : d / n - 0.06, 0.05, r() > 0.5 ? '#f4ead2' : '#e8dcc0', P(along ? t : 0, -h + (h * q) / 2, along ? 0 : t)) } b.box(along ? w : 0.2, 0.2, along ? 0.2 : d, '#d8c8a8', P(0, -h * 0.35, along ? d * 0.28 : 0)).box(along ? w : 0.2, 0.2, along ? 0.2 : d, '#d8c8a8', P(0, -h * 0.75, along ? d * 0.28 : 0)) }
      else if (ch === 1) { b.bevel(w, h, d, 0.06, '#6a6f86', P(0, -h / 2, 0)); for (let i = 0; i < Math.max(w, d); i += 1.1) { const t = i - Math.max(w, d) / 2 + 0.5; if (w > d) b.box(0.14, h - 0.3, 0.1, '#858ba2', P(t, -h / 2, d / 2)); else b.box(0.1, h - 0.3, 0.14, '#858ba2', P(w / 2, -h / 2, t)) } b.box(w + 0.1, 0.16, d + 0.1, '#e8b83a', P(0, -0.05, 0)) }
      else { b.bevel(w, h, d, 0.05, '#5a3a5e', P(0, -h / 2, 0)).box(w + 0.1, 0.18, d + 0.1, '#c89a5a', P(0, -0.08, 0)).box(w + 0.08, 0.3, d + 0.08, '#4a2c4a', P(0, -h + 0.15, 0)); if (w > 1.5) for (let i = 0; i < 3; i++) b.add(new THREE.OctahedronGeometry(0.17), '#ffd98a', { at: P(-w / 3 + (i * w) / 3, -h * 0.45, d / 2 + 0.01), scale: [1, 1, 0.3] }) }
      break
    }
    case 'gate': {
      const c = ['#e0567a', '#e08a2a', '#7a5ac8'][ch], l = ['#ffd0dc', '#ffd98a', '#d8c8ff'][ch]
      b.bevel(w, h, d, 0.1, c, P(0, -h / 2, 0)).bevel(w - 0.7, h - 0.7, d + 0.1, 0.05, mul(c, 0.72), P(0, -h / 2, 0))
      for (const q of [-1, 1]) for (const e of [-1, 1]) b.ball(0.33, l, P(e * 0.21, -h / 2 + 0.16, q * (d / 2 + 0.04)), [1, 1, 0.35], 14).cone(0.44, 0.56, l, P(0, -h / 2 - 0.2, q * (d / 2 + 0.04)), [Math.PI, 0, 0], 16)
      break
    }
    case 'bridge': { const n = Math.round(d / 0.8); for (let i = 0; i < n; i++) b.bevel(w, 0.24, d / n - 0.08, 0.05, i % 2 ? '#d89a58' : '#c88848', P(0, -0.12, -d / 2 + (d / n) * (i + 0.5))); for (const q of [-1, 1]) b.cyl(0.09, 0.09, d, '#a86a34', P(q * (w / 2 - 0.2), -0.32, 0), X, 8); break }
    case 'lift': { const c = ['#ff9ab8', '#ffb61e', '#8a7aff'][ch]; b.bevel(w, h, d, bev, c, P(0, -h / 2, 0)).bevel(w - 0.5, 0.05, d - 0.5, 0.02, '#fff4dc', P(0, 0.012, 0)); if (ch === 0) b.cyl(0.35, 0.5, 1.2, '#8ac05a', P(0, -h - 0.6, 0)); else b.cyl(0.24, 0.24, 1.4, '#aab2c0', P(0, -h - 0.7, 0)).cyl(0.4, 0.4, 0.14, c, P(0, -h - 0.1, 0)); break }
    case 'cart': {
      b.bevel(w, h, d, 0.1, '#c8ced8', P(0, -h / 2, 0))
      if (s.cart!.ax === 'z') { b.bevel(w - 0.6, 0.06, d - 0.6, 0.02, '#9aa4b4', P(0, 0.02, 0)); for (const q of [-1, 1]) b.box(w / 2, h * 0.5, 0.08, q > 0 ? '#e8352a' : '#2f6fe0', P(-q * (w / 4), -h / 2, d / 2)).box(w / 2, h * 0.5, 0.08, q > 0 ? '#e8352a' : '#2f6fe0', P(-q * (w / 4), -h / 2, -d / 2)) }
      else for (const q of [-1, 1]) { b.torus(0.62, 0.2, '#e8352a', P(0, -h * 0.55, q * (d / 2)), [0, 0, 0]).box(0.9, 0.7, 0.42, '#c8ced8', P(0, -h * 0.55 - 0.55, q * (d / 2))).box(0.38, 0.3, 0.44, '#fff4dc', P(-0.62, -h * 0.55 - 0.32, q * (d / 2))).box(0.38, 0.3, 0.44, '#fff4dc', P(0.62, -h * 0.55 - 0.32, q * (d / 2))) }
      break
    }
    default: b.bevel(w, h, d, bev, '#ffffff', P(0, -h / 2, 0))
  }
}

export function build(L: Level) {
  const g = new THREE.Group(), T = LOOKS[L.ch], r = rng(L.n * 7 + 3), vc = paint({ roughness: L.ch === 1 ? 0.45 : 0.78, metalness: L.ch === 1 ? 0.25 : 0 })
  g.add(sky(T.top, T.mid, T.low, L.ch === 2))
  const b = new Builder()
  for (const s of L.solids) if (!s.mv && !s.cart && s.k !== 'glow' && s.k !== 'veil') solidGeo(b, s, L.ch, [s.x, s.y, s.z], r)
  // Ray của xe kim loại
  for (const s of L.solids) if (s.cart) {
    const c = s.cart
    if (c.ax === 'z') for (const q of [-0.9, 0.9]) b.box(0.16, 0.2, c.max - c.min + s.d, '#e8b83a', [q, s.y - s.h - 0.12, (c.min + c.max) / 2])
    else b.box(c.max - c.min + s.w, 0.1, 0.3, '#e8b83a', [(c.min + c.max) / 2, s.y - s.h + 0.05, s.z]).box(c.max - c.min + s.w, 0.16, 0.3, '#e8b83a', [(c.min + c.max) / 2, s.y + 0.1, s.z])
  }
  g.add(mesh(b.build(), vc))

  const yAt = (z: number) => { let y = 0; for (const c of L.checks) if (z < c.z + 3) y = c.y; return y }
  const zEnd = L.goal.z - 14, side = new Builder(), glow = new Builder()
  const spots = (n: number, x0: number, x1: number, dy: number) => Array.from({ length: n }, () => { const z = 10 + (zEnd - 20) * r(), s = r() > 0.5 ? 1 : -1; return { x: s * (x0 + r() * (x1 - x0)), y: yAt(z) + dy, z, r: r() * 6.28, s: 0.7 + r() * 0.8 } })
  if (L.ch === 0) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 460).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4ab0c8', roughness: 0.12, metalness: 0.2 }))
    water.position.set(0, -6, zEnd / 2); g.add(water)
    const flower = (c: string, m: string) => { const f = new Builder().cyl(0.22, 0.3, 11, '#5aa048', [0, -4, 0], undefined, 8).ball(0.85, m, [0, 1.6, 0.25], [1, 1, 0.55], 14); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; f.ball(0.85, c, [Math.cos(a) * 1.5, 1.6 + Math.sin(a) * 1.5, 0], [Math.abs(Math.cos(a)) * 0.55 + 0.6, Math.abs(Math.sin(a)) * 0.55 + 0.6, 0.25], 10) } f.ball(1, '#4f9a44', [1.1, -2.5, 0], [1.3, 0.3, 0.6], 10); return f.build() }
    for (const [c, m] of [['#ff7aa0', '#ffd23f'], ['#fff4f0', '#ffb61e'], ['#a87af0', '#ffe27a']]) g.add(scatter(flower(c, m), vc, spots(9, 9.5, 20, 0).map((q) => ({ ...q, r: (r() - 0.5) * 0.9 }))))
    const mush = new Builder().cyl(0.55, 0.8, 9, '#f4e8d0', [0, -3.4, 0], undefined, 12).add(new THREE.SphereGeometry(2, 20, 10, 0, 6.3, 0, 1.65), '#e8453a', { at: [0, 0.9, 0], scale: [1, 0.75, 1] }); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.3 + (i / 9) * 0.95; mush.ball(0.3, '#fff4dc', [Math.sin(q) * Math.cos(a) * 1.95, 0.9 + Math.cos(q) * 1.47, Math.sin(q) * Math.sin(a) * 1.95], [1, 0.6, 1], 8) }
    g.add(scatter(mush.build(), vc, spots(12, 10, 22, -1.5)))
    const blade = new Builder(); for (let i = 0; i < 6; i++) blade.cone(0.42, 9 + i, ['#5fae48', '#4c9a40', '#78c050'][i % 3], [(i - 2.5) * 0.7, -2, (i % 2) * 0.8], [0.06 * i, i, (i - 2.5) * 0.12], 5)
    g.add(scatter(blade.build(), vc, spots(46, 9, 30, -1)))
    const pad = new Builder().cyl(2.6, 2.6, 0.2, '#58b060', [0, 0, 0], undefined, 20).ball(0.6, '#ffc0d8', [0.6, 0.4, 0.3], [1, 0.8, 1])
    g.add(scatter(pad.build(), vc, spots(26, 5, 26, 0).map((q) => ({ ...q, y: -5.85 }))))
    for (let i = 0; i < 22; i++) { const x = (i - 10.5) * 7; side.bevel(6.2, 30, 0.8, 0.3, i % 2 ? '#f0e4c8' : '#e4d6b6', [x, 4, zEnd - 26]).cone(4.3, 4, i % 2 ? '#f0e4c8' : '#e4d6b6', [x, 21, zEnd - 26], [0, Math.PI / 4, 0], 4) }
    for (let i = 0; i < 12; i++) side.ball(4 + r() * 4, '#ffffff', [(r() - 0.5) * 150, 30 + r() * 16, -r() * 160], [1.7, 0.6, 1], 10)
  } else if (L.ch === 1) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(260, 460).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a2036', roughness: 0.7 })); fl.position.set(0, -11, zEnd / 2); g.add(fl)
    const gear = (n: number, R: number, c: string) => { const q = new Builder().cyl(R, R, 0.8, c, [0, 0, 0], X, 26).cyl(R * 0.35, R * 0.35, 1.1, '#3a3448', [0, 0, 0], X, 16); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; q.box(R * 0.28, R * 0.28, 0.78, c, [Math.cos(a) * R * 1.08, Math.sin(a) * R * 1.08, 0], [0, 0, a]) } for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; q.cyl(R * 0.16, R * 0.16, 0.84, '#2a2438', [Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, 0], X, 12) } return q.build() }
    const gs: THREE.Object3D[] = []
    spots(26, 11, 21, 0).forEach((q, i) => { const m = mesh(gear(10 + (i % 3) * 3, 2 + r() * 2.6, ['#d89a3a', '#b8683a', '#8d93a6'][i % 3]), vc); m.position.set(q.x, q.y - 4 + r() * 9, q.z); m.rotation.y = q.x > 0 ? -0.5 : 0.5; gs.push(m); g.add(m) })
    g.userData.gears = gs
    const bolt = new Builder().cyl(1.1, 1.1, 0.9, '#aab2c0', [0, 0, 0], undefined, 6).cyl(0.55, 0.55, 8, '#8d93a6', [0, -4, 0], undefined, 12); for (let i = 0; i < 9; i++) bolt.torus(0.56, 0.07, '#6a7084', [0, -1 - i * 0.7, 0], X)
    g.add(scatter(bolt.build(), vc, spots(24, 9.5, 24, -1)))
    for (let i = 0; i < 9; i++) { const z = 6 - i * (Math.abs(zEnd) / 8), y = yAt(z); for (const s of [-1, 1]) { side.cyl(0.7, 0.7, 40, '#5a5468', [s * 15, y, z], undefined, 14).torus(0.75, 0.16, '#d89a3a', [s * 15, y + 3, z], X); glow.ball(0.55, '#ffcf7a', [s * 14, y + 6, z + 1]).cyl(0.05, 0.05, 8, '#ffcf7a', [s * 14, y + 10, z + 1]) } side.cyl(0.5, 0.5, 30, '#6a6078', [0, y + 15, z], Z, 12) }
    for (let i = 0; i < 9; i++) side.box(30, 60, 1, i % 2 ? '#3a2c48' : '#42324e', [(i - 4) * 30, 8, zEnd - 30])
    for (let i = 0; i < 6; i++) glow.box(9, 12, 0.3, '#ff9a4a', [(i - 2.5) * 22, 16, zEnd - 29])
  } else {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(300, 480).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#191544' })); fl.position.set(0, -12, zEnd / 2); g.add(fl)
    const books = (k: number) => { const q = new Builder(); let y = -7; for (let i = 0; i < 6; i++) { const h = 0.9 + ((i * 7 + k) % 5) * 0.22, c = ['#a83a4a', '#3a6aa8', '#c8963a', '#4a8a6a', '#7a4a9a'][(i + k) % 5]; q.bevel(4.6, h, 3.4, 0.08, c, [(i % 2) * 0.3, y + h / 2, 0], [0, (i - 2) * 0.16, 0]).box(4.4, h - 0.25, 3.45, '#f0e4c8', [(i % 2) * 0.3 + 0.16, y + h / 2, 0], [0, (i - 2) * 0.16, 0]); y += h } return q.build() }
    for (const k of [0, 1, 2]) g.add(scatter(books(k), vc, spots(8, 10, 22, 0)))
    const box = new Builder().bevel(4, 4, 4, 0.1, '#a8784a', [0, 0, 0]).box(4.06, 0.5, 4.06, '#d8b078', [0, 0, 0]).box(0.6, 4.06, 4.06, '#c89a60', [0, 0, 0])
    g.add(scatter(box.build(), vc, spots(14, 11, 24, -4)))
    for (let i = 0; i < 46; i++) { const z = 8 + (zEnd - 10) * r(), s = r() > 0.5 ? 1 : -1; glow.add(new THREE.OctahedronGeometry(0.2 + r() * 0.24), ['#ffe27a', '#8ae0ff', '#ff9ad8'][i % 3], { at: [s * (6.5 + r() * 14), yAt(z) + 1 + r() * 9, z] }) }
    for (let i = 0; i < 9; i++) { const z = 4 - i * (Math.abs(zEnd) / 8), y = yAt(z) + 13; for (const s of [-1, 1]) side.box(1.1, 26, 1.1, '#5a3a4a', [s * 11, y - 3, z], [0, 0, s * 0.62]); side.box(24, 1, 1, '#6a4454', [0, y + 0.5, z]) }
    const moon = new THREE.Mesh(new THREE.CircleGeometry(15, 40), new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false, toneMapped: false })); moon.position.set(20, 40, zEnd - 90); g.add(moon)
  }
  g.add(mesh(side.box(0.01, 0.01, 0.01, '#000').build(), vc, false), new THREE.Mesh(glow.box(0.01, 0.01, 0.01, '#000').build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))

  // Vòng đích
  const gt = new Builder().torus(2.3, 0.16, '#ffd23f', [0, 0.1, 0], X)
  for (const s of [-1, 1]) gt.cyl(0.24, 0.3, 4.6, '#fff4dc', [s * 2.7, 2.3, -1.6]).ball(0.42, '#ffd23f', [s * 2.7, 4.8, -1.6])
  gt.box(5.4, 1, 0.24, ['#e0567a', '#e08a2a', '#7a5ac8'][L.ch], [0, 4.3, -1.6])
  const go = mesh(gt.build(), paint({ roughness: 0.4 })); go.position.set(L.goal.x, L.goal.y, L.goal.z); g.add(go)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 7, 36, 1, true), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, map: canvasTex(4, 64, (c) => { const q = c.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,220,120,0)'); q.addColorStop(1, 'rgba(255,220,120,.6)'); c.fillStyle = q; c.fillRect(0, 0, 4, 64) }) }))
  beam.position.set(L.goal.x, L.goal.y + 3.5, L.goal.z); g.add(beam)
  return g
}
