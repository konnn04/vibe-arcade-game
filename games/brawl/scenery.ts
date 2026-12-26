import { rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import { armGeo } from '@arcade/kit3d/arms'
import * as THREE from 'three'
import type { Block, BMap, Theme } from './maps'

export interface Look { sky: [string, string, string]; stars?: boolean; sun: string; k: number; hs: string; hg: string; fog: string; near: number; far: number; env: [string, string, string, string]; top: string; body: [string, string]; dust: string }
export const LOOK: Record<Theme, Look> = {
  sky: { sky: ['#3a9ae8', '#a4defa', '#fff2d0'], sun: '#fff0d0', k: 2.9, hs: '#e4f4ff', hg: '#9ab87a', fog: '#c4e8f8', near: 45, far: 130, env: ['#3a9ae8', '#b4e4fa', '#fff4d8', '#7ab06a'], top: '#7ac850', body: ['#b07a4e', '#96643e'], dust: '#e4d8b8' },
  mill: { sky: ['#2a2040', '#6a3a4a', '#f0a05a'], sun: '#ffd09a', k: 2.5, hs: '#ffc89a', hg: '#4a3a5a', fog: '#7a4a4e', near: 30, far: 95, env: ['#3a2a4a', '#a85a4a', '#ffb870', '#4a3a4a'], top: '#ffb42e', body: ['#5a5874', '#46445e'], dust: '#c8b0a0' },
  ice: { sky: ['#12224e', '#3a6aa8', '#b4e8f4'], stars: true, sun: '#e0f0ff', k: 2.5, hs: '#c8e4ff', hg: '#5a7ab0', fog: '#7ab0d4', near: 38, far: 120, env: ['#1a2a5a', '#5a9ad0', '#e0f8ff', '#8ab4d8'], top: '#f4fcff', body: ['#8ac4e8', '#6aa8d4'], dust: '#f0faff' },
  volcano: { sky: ['#1a0a1a', '#5a1a24', '#ff7a2a'], sun: '#ffb888', k: 2.4, hs: '#ffa080', hg: '#ff6a2a', fog: '#5a2024', near: 30, far: 90, env: ['#2a1018', '#7a2a2a', '#ff8a3a', '#ff5a1a'], top: '#7a6474', body: ['#4a3c4a', '#3a2e3a'], dust: '#a08890' },
  candy: { sky: ['#8a6ae0', '#ffa8d0', '#fff0c8'], sun: '#fff0dc', k: 2.7, hs: '#ffe4f4', hg: '#e08ab0', fog: '#ffc8dc', near: 42, far: 125, env: ['#a07ae8', '#ffb8d8', '#fff4d8', '#e898b8'], top: '#fff4e4', body: ['#c8784a', '#a85e3a'], dust: '#ffe4f0' },
}
const Z = 2.6
/** Một khối địa hình, gốc ở giữa mặt trên. */
function block(b: Block, th: Theme, m: THREE.Material, seed: number): THREE.Mesh {
  const L = LOOK[th], r = rng(seed * 7 + 3), B = new Builder(), { w, h } = b
  if (b.k === 'saw') return mesh(armGeo('saw'), m)
  if (b.k === 'thin') { const n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i < n; i++) B.bevel(w / n - 0.05, 0.2, 1.9, 0.05, th === 'candy' ? ['#ff9ac0', '#fff4e4'][i % 2] : th === 'mill' ? '#8a86a4' : th === 'ice' ? '#a87850' : ['#c8925a', '#b98350'][i % 2], [(i + 0.5) * (w / n) - w / 2, -0.1, 0]); for (const s of [-1, 1]) B.bevel(0.14, 0.26, 2.1, 0.04, th === 'mill' ? '#4a4864' : '#8a5a38', [s * (w / 2 - 0.3), -0.26, 0]) }
  else if (b.k === 'bounce') { B.bevel(w, h * 0.62, Z * 0.9, 0.2, '#ff6aa8', [0, -h * 0.31, 0]).bevel(w * 0.94, h * 0.42, Z * 0.84, 0.12, '#ffd0e4', [0, -h * 0.78, 0]); for (let i = 0; i < w * 2.2; i++) B.ball(0.1 + r() * 0.08, '#ffc4dc', [(r() - 0.5) * (w - 0.5), -0.03, (r() - 0.5) * 1.8], [1, 0.3, 1], 8) }
  else if (b.k === 'ice') { B.bevel(w, h, Z, 0.12, '#a4e0f8', [0, -h / 2, 0]).bevel(w + 0.05, 0.14, Z + 0.05, 0.05, '#f4fdff', [0, -0.07, 0]); for (let i = 0; i < w * 1.3; i++) { const q = 0.3 + r() * 0.7; B.cone(0.1 + r() * 0.07, q, '#d4f4ff', [(r() - 0.5) * (w - 0.3), -h - q / 2 + 0.06, 1 - r() * 1.6], [Math.PI, 0, 0], 6) } }
  else if (b.k === 'move') { B.bevel(w, h, 1.9, 0.08, '#ffc12e', [0, -h / 2, 0]); for (let i = 0; i < w * 2; i++) B.box(0.16, h * 0.9, 0.03, '#2a2438', [i * 0.5 - w / 2 + 0.25, -h / 2, 0.95], [0, 0, 0.5]); for (const s of [-1, 1]) B.cyl(0.16, 0.16, 2.1, '#8a86a4', [s * (w / 2 - 0.35), -h, 0], [Math.PI / 2, 0, 0]) }
  else {
    const crumb = b.k === 'crumb'
    B.bevel(w, h, Z, 0.12, crumb && th === 'ice' ? '#a4d8f0' : L.body[0], [0, -h / 2, 0])
    B.bevel(w + 0.12, 0.26, Z + 0.12, 0.08, crumb && th === 'volcano' ? '#a07a6a' : L.top, [0, -0.13, 0])
    for (let i = 0; i < w * h * 1.5; i++) B.bevel(0.35 + r() * 0.5, 0.2 + r() * 0.16, 0.1, 0.04, L.body[1], [(r() - 0.5) * (w - 0.8), -0.42 - r() * Math.max(0, h - 0.6), Z / 2 + 0.01])
    if (h > 1.2 || th === 'sky') { const n = Math.ceil(w / 1.7); for (let i = 0; i < n; i++) B.add(new THREE.DodecahedronGeometry(0.75 + r() * 0.5, 0), i % 2 ? L.body[0] : L.body[1], { at: [(i + 0.5) * (w / n) - w / 2, -h - 0.15 - (1 - Math.abs((i + 0.5) / n - 0.5) * 2) * 0.9, -0.1], rot: [r() * 3, r() * 3, 0], scale: [1.1, 0.95, 1.05] }) }
    if (th === 'sky' || th === 'candy') for (let i = 0; i < w * 2; i++) { const x = (r() - 0.5) * (w - 0.2); if (th === 'sky') B.cone(0.05, 0.24 + r() * 0.16, ['#8ad860', '#5fae40'][i % 2], [x, 0.1, (r() > 0.5 ? 1 : -1) * (0.9 + r() * 0.35)], undefined, 4); else B.ball(0.12 + r() * 0.1, '#fff4e4', [x, -0.24 - r() * 0.12, Z / 2 + 0.05], [1, 1.5, 0.6], 8) }
    if (th === 'mill') for (let i = 0; i < w; i++) B.cyl(0.09, 0.09, 0.08, '#c8c4d8', [i + 0.5 - w / 2, -0.5, Z / 2 + 0.02], [Math.PI / 2, 0, 0], 8)
    if (th === 'volcano') for (let i = 0; i < w * 0.8; i++) B.box(0.05, 0.3 + r() * 0.3, 0.03, '#ff8a3a', [(r() - 0.5) * w, -0.6, Z / 2 + 0.03], [0, 0, r() * 2 - 1])
  }
  return mesh(B.build(), m)
}
export interface Stagey { g: THREE.Group; blocks: THREE.Mesh[]; lava: THREE.Mesh; tick(t: number, dt: number, wind: number): void; dispose(): void }
export function scenery(map: BMap): Stagey {
  const g = new THREE.Group(), th = map.th, L = LOOK[th], r = rng(map.id.length * 31 + map.blocks.length), m = paint({ roughness: th === 'ice' ? 0.3 : 0.72 }), B = new Builder(), mv: ((t: number, dt: number, w: number) => void)[] = []
  g.add(sky(...L.sky, L.stars))
  const blocks = map.blocks.map((b, i) => { const o = block(b, th, m, i + 1); if (b.k === 'saw') o.scale.setScalar(b.w / 2); g.add(o); return o })
  // Hậu cảnh xa theo chủ đề
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 7.5 + r() * 4, z = -20 - r() * 34, y = -9 + r() * 8, s = 1.6 + r() * 2.4
    if (th === 'sky') B.add(new THREE.DodecahedronGeometry(s, 1), '#a8744a', { at: [x, y - s * 0.55, z], scale: [1.2, 1, 1] }).cyl(s * 1.25, s * 1.1, s * 0.35, '#86cc5a', [x, y, z], undefined, 14).cone(s * 0.45, s * 1.5, '#4f9a4a', [x + s * 0.4, y + s * 0.9, z], undefined, 8).cone(s * 0.34, s * 1.1, '#5fae52', [x - s * 0.4, y + s * 0.7, z], undefined, 8)
    else if (th === 'mill') { const h = 8 + r() * 12; B.box(s * 1.5, h, s * 1.4, ['#4a3a50', '#3e3248'][i % 2], [x, -10 + h / 2, z]).cyl(0.6, 0.8, h * 0.6, '#6a4a54', [x + s * 0.3, -10 + h * 1.2, z], undefined, 12).torus(0.68, 0.12, '#ffb42e', [x + s * 0.3, -10 + h * 1.46, z], [Math.PI / 2, 0, 0]); for (let k = 0; k < 5; k++) B.box(0.5, 0.7, 0.1, '#ffd08a', [x + (k % 2 - 0.5) * s * 0.7, -4 + k * 1.5, z + s * 0.72]) }
    else if (th === 'ice') B.cone(s * 2, s * 5, '#8ac0e4', [x, y - 1, z], [0, r() * 3, 0], 6).cone(s * 0.95, s * 2.3, '#f4fcff', [x, y - 1 + s * 1.4, z], [0, r() * 3, 0], 6)
    else if (th === 'volcano') B.cone(s * 1.9, s * 5.5, ['#3a2430', '#2e1c28'][i % 2], [x, y - 2, z], [0, r() * 3, 0], 7)
    else B.cyl(0.35, 0.35, 9, '#fff4e4', [x, y - 3, z], undefined, 10).torus(s * 0.75, s * 0.42, ['#ff7ab0', '#7ad0e8', '#ffd05a'][i % 3], [x, y + 2.4, z]).ball(s * 0.72, '#fff4e4', [x, y + 2.4, z], [1, 1, 0.3], 14)
  }
  g.add(mesh(B.build(), m, false))
  const cloud = new Builder().ball(1.5, '#ffffff', [0, 0, 0], [1.4, 0.75, 1], 12).ball(1.1, '#ffffff', [1.7, -0.15, 0.1], [1.3, 0.75, 1], 12).ball(1, '#ffffff', [-1.7, -0.15, 0], [1.3, 0.75, 1], 12).build(), cm = new THREE.MeshLambertMaterial({ color: th === 'volcano' ? '#6a3038' : th === 'mill' ? '#a87068' : th === 'candy' ? '#fff0f8' : '#ffffff', emissive: th === 'volcano' ? '#4a1418' : '#8a9ab0', emissiveIntensity: 0.55 })
  const cl = Array.from({ length: 13 }, (_, i) => { const o = new THREE.Mesh(cloud, cm); o.position.set((i - 6) * 7, i < 7 ? -8.5 - r() * 3 : 7 + r() * 9, -9 - r() * 22); o.scale.setScalar(1.2 + r() * 1.7); g.add(o); return o })
  mv.push((_, dt, w) => cl.forEach((o, i) => { o.position.x += dt * (0.3 + (i % 3) * 0.15 + w * 0.5); if (o.position.x > 48) o.position.x = -48; if (o.position.x < -48) o.position.x = 48 }))
  const bit = scatter(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial({ color: th === 'volcano' ? '#ff9a4a' : L.dust, transparent: true, opacity: 0.8 }), Array.from({ length: 90 }, () => ({ x: r() * 40 - 20, y: r() * 26 - 9, z: r() * 10 - 7, s: 0.5 + r() })), false); g.add(bit); mv.push((t) => (bit.position.y = th === 'ice' ? -((t * 0.9) % 3) : Math.sin(t * 0.4) * 0.8))
  // Dung nham dâng lên khi ván kéo dài
  const lt = canvasTex(256, 256, (c) => { c.fillStyle = th === 'candy' ? '#ff5aa0' : '#ff6a1a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 80; i++) { c.fillStyle = (th === 'candy' ? ['#ff9ac8', '#ffc0dc', '#e83a88', '#ff7ab4'] : ['#ffb02a', '#ffd24a', '#d8400a', '#a82a0a'])[i % 4]; c.beginPath(); c.ellipse(r() * 256, r() * 256, 6 + r() * 24, 4 + r() * 10, r() * 3, 0, 7); c.fill() } }, true); lt.repeat.set(9, 3)
  const lava = new THREE.Mesh(new THREE.BoxGeometry(90, 14, 26), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false })); lava.position.z = -9; g.add(lava); mv.push((t) => lt.offset.set(t * 0.03, Math.sin(t * 0.5) * 0.04))
  return { g, blocks, lava, tick: (t, dt, w) => mv.forEach((f) => f(t, dt, w)), dispose: () => g.traverse((o: any) => { if (o.geometry && o.geometry !== armGeo('saw')) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } }) }
}
