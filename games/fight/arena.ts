import { rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Arena } from './moves'

export interface ArenaScene { g: THREE.Group; sun: string; k: number; hs: string; hg: string; fog: string; near: number; far: number; env: [string, string, string, string]; tick(t: number): void }
const X: [number, number, number] = [Math.PI / 2, 0, 0]
const glowM = (c: string, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false })

/** Bốn võ đài, mỗi nơi một thời điểm trong ngày. Sàn ở y = 0, dài theo trục x. */
export function arena(id: Arena): ArenaScene {
  const g = new THREE.Group(), r = rng(21), vc = paint({ roughness: 0.75 }), b = new Builder(), moving: ((t: number) => void)[] = []
  const add = (m: THREE.Object3D) => { g.add(m); return m }
  const floor = (w: number, d: number, tex: THREE.Texture, rough = 0.8) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: rough })); m.receiveShadow = true; add(m) }
  let o: Omit<ArenaScene, 'g' | 'tick'>
  if (id === 'roof') {
    // Sân thượng phố đêm: dây đèn lồng, bồn nước, nhà cao tầng sáng đèn
    add(sky('#0d1236', '#3a2a6a', '#c0587a', true))
    floor(24, 9, canvasTex(1024, 384, (c) => { c.fillStyle = '#5a5470'; c.fillRect(0, 0, 1024, 384); for (let i = 0; i < 24; i++) for (let j = 0; j < 9; j++) { c.fillStyle = (i + j) % 2 ? '#6a6484' : '#605a78'; c.fillRect(i * 42.7 + 1, j * 42.7 + 1, 40.5, 40.5) } for (let i = 0; i < 3000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(10,5,30,.1)'; c.fillRect(r() * 1024, r() * 384, 3 + r() * 6, 2) } c.strokeStyle = '#ffc12e'; c.lineWidth = 7; c.strokeRect(154, 60, 716, 264) }))
    b.bevel(24.6, 0.9, 0.5, 0.08, '#8a5468', [0, 0.35, -4.6]).bevel(24.6, 0.3, 0.6, 0.06, '#c08a8a', [0, 0.9, -4.6]).bevel(24.6, 6, 0.4, 0.05, '#4a3a5e', [0, -3.05, 4.55])
    for (const s of [-1, 1]) b.bevel(0.5, 0.9, 9, 0.08, '#8a5468', [s * 12.1, 0.35, 0]).cyl(1.3, 1.4, 2.2, '#7a8aa8', [s * 9.6, 2.7, -7.4], undefined, 18).cone(1.6, 0.9, '#a84a5a', [s * 9.6, 4.25, -7.4], undefined, 18).cyl(0.1, 0.1, 1.8, '#3a3448', [s * 9.6 - 0.8, 0.9, -7.2]).cyl(0.1, 0.1, 1.8, '#3a3448', [s * 9.6 + 0.8, 0.9, -7.2])
    b.bevel(4.4, 2.8, 1.4, 0.1, '#a85a4a', [0, 1.4, -6]).bevel(4.9, 0.3, 1.9, 0.08, '#e8a04a', [0, 2.95, -5.9]).box(1.3, 2, 0.1, '#3a2438', [-1, 1, -5.28]).box(1.5, 0.9, 0.1, '#ffd98a', [1, 1.7, -5.28])
    for (let i = 0; i < 26; i++) { const h = 7 + r() * 15, w = 2.6 + r() * 2.6, x = (i - 13) * 3.3 + r(), z = -15 - r() * 16; b.box(w, h, w, ['#2a2450', '#342a5e', '#25204a'][i % 3], [x, h / 2 - 8, z]) }
    const win: { x: number; y: number; z: number; s: number }[] = []; const r2 = rng(21); for (let i = 0; i < 430; i++) win.push({ x: (r2() - 0.5) * 84, y: -5 + r2() * 13, z: -12.6 - r2() * 1.2, s: 0.7 + r2() * 0.5 })
    add(scatter(new THREE.PlaneGeometry(0.22, 0.3), glowM('#ffc86a', 1.2), win, false))
    const lan = new Builder().ball(0.3, '#ff5a3a', [0, 0, 0], [1, 0.85, 1], 14).cyl(0.14, 0.14, 0.08, '#ffc12e', [0, 0.27, 0]).cyl(0.14, 0.14, 0.08, '#ffc12e', [0, -0.27, 0]).build(), lm = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff5a2a', emissiveIntensity: 1.1 })
    for (let i = 0; i < 13; i++) { const m = add(new THREE.Mesh(lan, lm)), x = (i - 6) * 1.75, y = 4.5 - Math.cos(((i % 4) / 4) * 6.283) * 0.24; m.position.set(x, y, -3.9); moving.push((t) => (m.rotation.z = Math.sin(t * 1.3 + i) * 0.12)); b.cyl(0.015, 0.015, 1.78, '#1b1530', [x + 0.87, 4.8, -3.9], [0, 0, Math.PI / 2], 4) }
    o = { sun: '#ffc9a0', k: 1.9, hs: '#8a86e0', hg: '#5a3a5a', fog: '#3a2a5a', near: 24, far: 70, env: ['#1a1f4a', '#5a3f8a', '#e0708a', '#4a3a5a'] }
  } else if (id === 'dock') {
    // Cầu cảng buổi sáng: thuyền thúng, phao, hải đăng
    add(sky('#2f8fd8', '#9fdcf4', '#fff0c8'))
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 200, 60, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2aa6c4', roughness: 0.18, metalness: 0.1, flatShading: true })); sea.position.set(0, -1.7, -70); add(sea)
    const p = sea.geometry.attributes.position as THREE.BufferAttribute; moving.push((t) => { for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.35 + t * 1.2) * 0.13 + Math.cos(p.getZ(i) * 0.5 + t) * 0.12); p.needsUpdate = true })
    for (let i = 0; i < 25; i++) b.bevel(0.92, 0.24, 8.6, 0.05, ['#b9824e', '#c48d58', '#ad7844'][i % 3], [(i - 12) * 0.96, -0.12, (r() - 0.5) * 0.2])
    for (const x of [-11, -5.5, 0, 5.5, 11]) for (const z of [-3.9, 3.9]) b.cyl(0.24, 0.28, 3.4, '#7a4f30', [x, -1.1, z], undefined, 10).cyl(0.27, 0.27, 0.16, '#f4ead0', [x, 0.5, z], undefined, 10)
    for (let i = 0; i < 4; i++) { const x = [-9, -4.5, 5, 9.6][i], h = new Builder().add(new THREE.SphereGeometry(1.2, 18, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), ['#e85a3a', '#2f7fc2', '#ffc12e', '#3aa86a'][i], { scale: [1.3, 0.75, 1] }).torus(1.2, 0.1, '#fff4dc', [0, 0, 0], X).cyl(0.05, 0.05, 1.7, '#7a4f30', [0, 0.5, 0], [0.3, 0, 0.5], 6).build(), m = add(mesh(h, paint({ side: THREE.DoubleSide }))); m.position.set(x, -0.9, -7.5 - (i % 2) * 3); moving.push((t) => { m.position.y = -0.95 + Math.sin(t * 1.4 + i) * 0.13; m.rotation.z = Math.sin(t + i * 2) * 0.09 }) }
    b.cyl(1.3, 1.9, 9, '#fff4dc', [15, 4, -26], undefined, 18).cyl(1.55, 1.65, 1.8, '#ff4b3e', [15, 3.4, -26], undefined, 18).cyl(1.4, 1.45, 1.6, '#ff4b3e', [15, 7, -26], undefined, 18).cyl(1, 1, 1.5, '#ffe9a0', [15, 9.2, -26]).cone(1.5, 1.3, '#ff4b3e', [15, 10.6, -26], undefined, 18).add(new THREE.DodecahedronGeometry(6, 1), '#6fae5a', { at: [15, -3.5, -28], scale: [1.7, 0.6, 1.2] }).add(new THREE.DodecahedronGeometry(9, 1), '#7fb868', { at: [-26, -5, -44], scale: [2.2, 1, 1] })
    for (const [x, c] of [[-10.6, '#ff4b3e'], [10.7, '#ffc12e']] as const) b.bevel(1.5, 1.3, 1.3, 0.08, '#c89858', [x, 0.65, -2.7]).bevel(1.2, 1, 1.1, 0.08, '#b5814a', [x, 1.8, -2.8]).torus(0.42, 0.14, c, [x, 0.65, -1.95])
    const cloud = new Builder().ball(1.6, '#ffffff', [0, 0, 0], [1.4, 0.7, 1], 12).ball(1.2, '#ffffff', [1.8, -0.1, 0], [1.3, 0.7, 1], 12).ball(1.1, '#ffffff', [-1.8, -0.15, 0], [1.3, 0.7, 1], 12).build(), cm = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })
    for (let i = 0; i < 6; i++) { const m = add(new THREE.Mesh(cloud, cm)); m.scale.setScalar(1.6 + r()); const x0 = (i - 3) * 20; m.position.set(x0, 15 + r() * 8, -65); moving.push((t) => (m.position.x = ((x0 + t * 0.5 + 60) % 120) - 60)) }
    o = { sun: '#fff2d8', k: 3, hs: '#dff4ff', hg: '#b89a68', fog: '#c4ecf4', near: 45, far: 150, env: ['#3a98dc', '#b0e4f6', '#fff4d4', '#6aa6b0'] }
  } else if (id === 'dojo') {
    // Sân đình mùa thu: chiếu, trống lớn, cây lá đỏ rụng
    add(sky('#e8945a', '#ffcf8a', '#fff0cc'))
    floor(24, 9, canvasTex(1024, 384, (c) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#d8b868' : '#cfae5c'; c.fillRect(i * 171, j * 192, 171, 192); c.strokeStyle = 'rgba(120,80,20,.22)'; for (let k = 0; k < 64; k++) { c.beginPath(); c.moveTo(i * 171, j * 192 + k * 3); c.lineTo(i * 171 + 171, j * 192 + k * 3); c.stroke() } c.strokeStyle = '#8a2f2a'; c.lineWidth = 9; c.strokeRect(i * 171 + 4, j * 192 + 4, 163, 184); c.lineWidth = 1 } }))
    b.bevel(25, 0.7, 10, 0.1, '#7a3a2a', [0, -0.37, 0]).box(70, 0.2, 60, '#a8904e', [0, -0.85, -22])
    for (const x of [-8, -2.8, 2.8, 8]) b.cyl(0.34, 0.38, 6, '#a83a2a', [x, 3, -6.2], undefined, 14).cyl(0.52, 0.58, 0.5, '#d8c8a8', [x, 0.2, -6.2], undefined, 14)
    b.bevel(20, 0.5, 0.6, 0.08, '#7a2a20', [0, 5.8, -6.2]); for (let k = 0; k < 5; k++) b.bevel(22 - k * 1.5, 0.32, 3.4 - k * 0.5, 0.08, k % 2 ? '#a5502f' : '#b85a34', [0, 6.2 + k * 0.32, -6.4 - k * 0.2])
    for (const s of [-1, 1]) b.cone(0.5, 2, '#ffc12e', [s * 11.2, 6.7, -6.4], [0, 0, -s * 1.05], 8).box(3.8, 4.4, 0.12, '#e8d8b0', [s * 5.4, 2.6, -6.6]).torus(1.05, 0.13, '#8a2f2a', [s * 5.4, 2.8, -6.5])
    b.cyl(1.3, 1.3, 1.5, '#a8322a', [0, 2, -5.7], X, 24).cyl(1.24, 1.24, 1.56, '#f4e4c0', [0, 2, -5.7], X, 24).torus(1.3, 0.1, '#ffc12e', [0, 2, -4.95]).box(2.8, 0.25, 1, '#5a2a1e', [0, 0.5, -5.7])
    const tree = (x: number, z: number, s: number) => { b.cyl(0.24 * s, 0.4 * s, 3.4 * s, '#5a3a2a', [x, 1 * s, z], [0, 0, 0.1], 8); for (let k = 0; k < 7; k++) b.add(new THREE.IcosahedronGeometry((0.9 + r() * 0.5) * s, 1), ['#d8442a', '#f07a2a', '#e8a02a'][k % 3], { at: [x + (r() - 0.5) * 2.6 * s, (3 + r() * 1.5) * s, z + (r() - 0.5) * 2 * s] }) }
    for (const [x, z, s] of [[-13, -7, 1.5], [13.5, -8, 1.6], [-18, -15, 2], [18, -16, 2.1], [-7, -17, 1.8], [7, -18, 1.9]]) tree(x, z, s)
    const leaf = new THREE.PlaneGeometry(0.16, 0.12), im = new THREE.InstancedMesh(leaf, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 90), D = new THREE.Object3D(), L = Array.from({ length: 90 }, () => [r() * 28 - 14, r() * 9, r() * 9 - 6, r() * 9]); L.forEach((_, i) => im.setColorAt(i, new THREE.Color(['#e8502a', '#f0902a', '#ffc04a'][i % 3]))); im.frustumCulled = false; add(im)
    moving.push((t) => { L.forEach(([x, y, z, q], i) => { D.position.set(x + Math.sin(t + q) * 0.8, 9 - ((y + t * 0.7) % 9), z); D.rotation.set(t * 1.5 + q, t + q, q); D.updateMatrix(); im.setMatrixAt(i, D.matrix) }); im.instanceMatrix.needsUpdate = true })
    o = { sun: '#ffdca8', k: 2.9, hs: '#ffe8c8', hg: '#a8703a', fog: '#ffd8a0', near: 30, far: 95, env: ['#e8a06a', '#ffdca0', '#fff4dc', '#a87848'] }
  } else {
    // Lòng núi lửa: sàn đá nứt, xích treo, thác dung nham
    add(sky('#1a0a14', '#4a1420', '#e8501a'))
    const lt = canvasTex(256, 256, (c) => { c.fillStyle = '#ff6a1a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { c.fillStyle = ['#ffb02a', '#ff8a1a', '#c8300a', '#7a1a0a'][i % 4]; c.beginPath(); c.ellipse(r() * 256, r() * 256, 8 + r() * 26, 5 + r() * 12, r() * 3, 0, 7); c.fill() } }, true); lt.repeat.set(14, 10)
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(200, 140).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false })); lava.position.set(0, -3.4, -50); add(lava); moving.push((t) => lt.offset.set(t * 0.012, Math.sin(t * 0.2) * 0.05))
    floor(23, 8.6, canvasTex(1024, 384, (c) => { c.fillStyle = '#453848'; c.fillRect(0, 0, 1024, 384); for (let i = 0; i < 240; i++) { c.fillStyle = ['#54455a', '#3c3040', '#5c4c60'][i % 3]; c.beginPath(); const x = r() * 1024, y = r() * 384; for (let k = 0; k < 6; k++) c.lineTo(x + Math.cos(k) * (20 + r() * 30), y + Math.sin(k) * (12 + r() * 18)); c.fill() } c.strokeStyle = '#ff7a2a'; c.lineWidth = 3; for (let i = 0; i < 16; i++) { let x = r() * 1024, y = r() * 384; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 60; c.lineTo(x, y) } c.stroke() } }), 0.95)
    for (let i = 0; i < 34; i++) b.add(new THREE.DodecahedronGeometry(1.1 + r() * 0.8, 0), ['#3a2f40', '#4a3c50', '#30262f'][i % 3], { at: [(i % 17 - 8) * 1.42, -1.1 - r() * 0.5, i < 17 ? -4.4 : 4.1], rot: [r() * 3, r() * 3, 0] })
    for (let i = 0; i < 24; i++) { const x = (i - 12) * 5 + r() * 3, h = 8 + r() * 18; b.cone(2 + r() * 3, h, ['#2a1a24', '#36202a', '#241620'][i % 3], [x, h / 2 - 5, -20 - r() * 24], undefined, 7) }
    for (const s of [-1, 1]) { b.cone(0.9, 4.6, '#54455a', [s * 11, 1.6, -4.3], [0, 0, s * 0.14], 6).cone(0.7, 3, '#453848', [s * 12, 0.9, -3], [0, 0, s * 0.3], 6); for (let k = 0; k < 11; k++) b.torus(0.2, 0.06, '#8a7a8a', [s * 6.4, 8.4 - k * 0.34, -5], [0, (k % 2) * 1.57, 0]) }
    for (const [x, w] of [[-17, 2.4], [14, 3.2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 16), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false })); f.position.set(x, 4, -24); add(f) }
    o = { sun: '#ffb080', k: 2.3, hs: '#ff9a7a', hg: '#ff5a1a', fog: '#4a1a1e', near: 26, far: 80, env: ['#2a1018', '#6a2a2a', '#ff7a2a', '#ff5a1a'] }
  }
  add(mesh(b.build(), vc))
  return { g, ...o, tick: (t) => moving.forEach((f) => f(t)) }
}
