/** Đồ vật trong sân: mẫu Blender cho thứ cầu kỳ, khối dựng tại chỗ cho thứ đơn giản. */
import { Builder, canvasTex, loadParts, mesh, paint, tint } from '@arcade/kit3d'
import * as THREE from 'three'
import url from './assets/party.glb?url'
import type { Obj } from './core'

const P = await loadParts(url)
const memo = new Map<string, THREE.BufferGeometry>()
export const geo = (n: string, c = '#ffffff') => { const k = n + c; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], c))); return g }
export const MAT = paint()
const GLOW = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.18 })
/** Dựng một lần cho mỗi mã rồi dùng chung. */
const built = (k: string, f: (B: Builder) => void) => { let g = memo.get(k); if (!g) { const B = new Builder(); f(B); memo.set(k, (g = B.build())) } return g }
export const solid = (k: string, f: (B: Builder) => void, glow = false) => mesh(built(k, f), glow ? GLOW : MAT)
export const model = (n: string, c?: string, s = 1) => { const m = mesh(geo(n, c), MAT); m.scale.setScalar(s); return m }
const PI = Math.PI
const flat = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })
const disc = (r: number, color: string, o = 0.5) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-PI / 2), flat(color, o)); m.position.y = 0.03; m.renderOrder = 1; return m }
const ringMesh = (r: number, w: number, color: string, o = 0.9) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 56).rotateX(-PI / 2), flat(color, o)); m.position.y = 0.05; m.renderOrder = 2; return m }
const group = (...l: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...l); return g }
/** Chữ hoặc hình nổi luôn quay về ống kính. */
export function sprite(text: string, size = 1, color = '#ffffff', bg = '') {
  const t = canvasTex(128, 128, (g) => {
    if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 62, 0, PI * 2); g.fill() }
    g.font = "800 84px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 64, 70, 124)
  })
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.setScalar(size); return s
}
const flame = () => solid('flame', (B) => { B.cone(0.3, 0.9, '#ff7a2a', [0, 0.45, 0]); B.cone(0.18, 0.55, '#ffd23f', [0, 0.35, 0.12]) }, true)

export interface Prop { o: THREE.Object3D; upd?(q: Obj, t: number): void }
const still = (o: THREE.Object3D): Prop => ({ o })
/** Tấm phẳng đổi màu theo q.c. */
const tinted = (m: THREE.Mesh, fallback: string, o = 1): Prop => { let c = '?'; const mat = m.material as THREE.MeshBasicMaterial; return { o: m, upd: (q) => { if (q.c !== c) { c = q.c; mat.color.set(c || fallback); mat.opacity = c ? o : o * 0.15 } } } }

export function prop(q: Obj): Prop {
  const k = q.k, c = q.c || '#ffffff'
  switch (k) {
    case 'env': case 'gold': { const m = solid(k, (B) => { B.bevel(0.55, 0.75, 0.12, 0.05, k === 'gold' ? '#ffc12e' : '#e8402e', [0, 0.45, 0]); B.cyl(0.14, 0.14, 0.14, k === 'gold' ? '#e8402e' : '#ffc12e', [0, 0.5, 0], [PI / 2, 0, 0]); B.box(0.56, 0.06, 0.13, '#ffd878', [0, 0.72, 0]) }, true); return { o: m, upd: (_, t) => { m.rotation.y = t * 2 + q.id; m.position.y = Math.sin(t * 3 + q.id) * 0.08 + 0.05 } } }
    case 'envelope': return still(solid('env', (B) => { B.bevel(0.55, 0.75, 0.12, 0.05, '#e8402e', [0, 0, 0]); B.cyl(0.14, 0.14, 0.14, '#ffc12e', [0, 0.05, 0], [PI / 2, 0, 0]) }, true))
    case 'ring': return tinted(disc(1, '#f4d9a0', 0.75), '#f4d9a0', 0.75)
    case 'roof': { const g = group(solid('roof', (B) => { B.cyl(0.08, 0.08, 1.9, '#8a6a2c', [0, 0.95, 0]); B.cone(1.15, 0.6, '#d8a040', [0, 2.15, 0], undefined, 14); B.cone(0.7, 0.45, '#e8c060', [0, 2.45, 0], undefined, 14) }), ringMesh(1.1, 0.14, '#ffd23f')); const r = g.children[1] as THREE.Mesh; return { o: g, upd: (q) => (r.material as THREE.MeshBasicMaterial).color.set(q.c || '#ffd23f') } }
    case 'hole': return still(group(disc(0.75, '#2a1a10', 0.85), solid('mound', (B) => { B.torus(0.75, 0.17, '#9a6a3a', [0, 0.05, 0], [PI / 2, 0, 0]) })))
    case 'mouse': case 'goldmouse': { const m = model('mouse', k === 'mouse' ? '#9a9088' : '#ffc12e', 1.4); return { o: m, upd: (q, t) => { m.position.y = Math.min(0, -0.6 + Math.min(1, (q.v ?? 1) * 4) * 0.6) + Math.abs(Math.sin(t * 8 + q.id)) * 0.08 } } }
    case 'hedgehog': return still(model('hedgehog', '#ffffff', 1.3))
    case 'tile': return tinted(new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.32).rotateX(-PI / 2).translate(0, 0.02, 0), flat('#ffffff', 0.15)), '#e8f4c0', 0.82)
    case 'lineh': case 'linev': {
      const h = k === 'lineh', warn = q.c === 'warn', w = warn || q.c === 'fire' ? 1.6 : 0.22, m = new THREE.Mesh(new THREE.PlaneGeometry(h ? 19 : w, h ? w : q.c === 'finish' ? 9 : 12).rotateX(-PI / 2).translate(0, 0.06, 0), flat(q.c === 'finish' ? '#ffd23f' : '#fff4dc', 0.85))
      const g = group(m), fires = warn ? [...Array(h ? 14 : 9)].map((_, i) => { const f = flame(); f.position.set(h ? -9 + i * 1.38 : 0, 0, h ? 0 : -5.6 + i * 1.4); g.add(f); return f }) : []
      return { o: g, upd: (q, t) => { const mat = m.material as THREE.MeshBasicMaterial; if (q.c === 'warn') { mat.color.set('#ff3a2a'); mat.opacity = 0.3 + Math.abs(Math.sin(t * 9)) * 0.3 } else if (q.c === 'fire') { mat.color.set('#ff9a2a'); mat.opacity = 0.8 } fires.forEach((f, i) => { f.visible = q.c === 'fire'; f.scale.set(1.6, 1.4 + Math.sin(t * 20 + i) * 0.5, 1.6) }) } }
    }
    case 'flag': return still(solid('flag', (B) => { B.cyl(0.05, 0.05, 1.7, '#d8c060', [0, 0.85, 0]); B.box(0.75, 0.5, 0.05, '#ffd23f', [0.4, 1.45, 0]); B.box(0.3, 0.2, 0.07, '#e8402e', [0.4, 1.45, 0]) }, true))
    case 'zone': return still(group(disc(1.3, c, 0.35), ringMesh(1.4, 0.14, c)))
    case 'palanquin': return still(model('kieu', '#ffffff', 1.15))
    case 'lantern': return still(group(model('lantern', '#e8402e', 1.3), ringMesh(1.2, 0.15, '#ffd23f'))) 
    case 'pit': return still(group(disc(0.9, '#150c08', 0.9), solid('mound2', (B) => { B.torus(0.9, 0.14, '#7a5030', [0, 0.04, 0], [PI / 2, 0, 0]) })))
    case 'pot': return still(model('pot', q.c || '#b86a3a', 1.2))
    case 'shard': return still(group(solid('shard' + c, (B) => { for (let i = 0; i < 9; i++) B.box(0.3, 0.07, 0.22, q.c || '#b86a3a', [Math.cos(i * 0.7) * (0.3 + (i % 3) * 0.25), 0.05, Math.sin(i * 0.7) * (0.3 + (i % 3) * 0.2)], [i * 0.3, i, 0]) }), sprite('💥', 1.4)))
    case 'wood': return still(solid('wood', (B) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { B.cyl(0.22, 0.22, 1.8, '#8a5a34', [-0.7 + i * 0.46 + r * 0.23, 0.22 + r * 0.38, 0], [PI / 2, 0, 0], 9); B.cyl(0.17, 0.17, 1.82, '#e0b070', [-0.7 + i * 0.46 + r * 0.23, 0.22 + r * 0.38, 0], [PI / 2, 0, 0], 9) } }))
    case 'well': return still(solid('well', (B) => { B.cyl(1, 1.05, 0.8, '#b86a4a', [0, 0.4, 0], undefined, 18); B.cyl(0.82, 0.82, 0.82, '#3a9ad8', [0, 0.41, 0], undefined, 18); B.torus(0.95, 0.12, '#d8905a', [0, 0.82, 0], [PI / 2, 0, 0]); B.cyl(0.07, 0.07, 1.9, '#7c5230', [-0.95, 0.95, 0]); B.cyl(0.07, 0.07, 1.9, '#7c5230', [0.95, 0.95, 0]); B.cyl(0.07, 0.07, 2.1, '#7c5230', [0, 1.9, 0], [0, 0, PI / 2]); B.cone(1.35, 0.55, '#b8502c', [0, 2.25, 0], undefined, 4) }))
    case 'cauldron': { const g = group(solid('cauldron', (B) => { B.cyl(1.05, 0.9, 1.2, '#4a4652', [0, 1, 0], undefined, 18); B.torus(1.05, 0.11, '#2a2630', [0, 1.62, 0], [PI / 2, 0, 0]); for (let i = 0; i < 7; i++) B.box(0.55, 0.28, 0.55, i % 2 ? '#3f8a3a' : '#56a044', [Math.cos(i) * 0.45, 1.65 + (i % 3) * 0.06, Math.sin(i) * 0.45], [0, i, 0]); for (let i = 0; i < 6; i++) B.cyl(0.14, 0.14, 1.3, '#7c5230', [Math.cos(i * 1.05) * 0.9, 0.18, Math.sin(i * 1.05) * 0.9], [PI / 2, -i * 1.05 + PI / 2, 0], 7) }))
      const f = [0, 1, 2, 3].map((i) => { const f = flame(); f.position.set(Math.cos(i * 1.6 + 0.7) * 0.95, 0.1, Math.sin(i * 1.6 + 0.7) * 0.95); g.add(f); return f }); return { o: g, upd: (_, t) => f.forEach((m, i) => m.scale.setScalar(0.8 + Math.sin(t * 11 + i * 2) * 0.25)) } }
    case 'note': return tinted(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24).translate(0, 0.25, 0), flat(c)), c)
    case 'bigdrum': { let col = c; const m = mesh(geo('drum', col), MAT); m.scale.setScalar(1.3 * q.s); return { o: m, upd: (q) => { if (q.c && q.c !== col) { col = q.c; m.geometry = geo('drum', col) } m.scale.setScalar(1.3 * q.s) } } }
    case 'rope': return still(solid('rope', (B) => { B.cyl(0.09, 0.09, 17, '#e0b860', [0, 0.85, 0], [0, 0, PI / 2], 8); B.box(0.18, 0.9, 0.4, '#e8402e', [0, 0.55, 0]); for (let i = -7; i <= 7; i++) B.torus(0.11, 0.035, '#a8803a', [i * 1.1, 0.85, 0], [0, PI / 2, 0]) }))
    case 'pole': { let col = '?'; const m = new THREE.MeshStandardMaterial({ color: '#c8a050', roughness: 0.25, metalness: 0.2 }), o = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 7.6, 12).translate(0, 3.8, -0.35), m); o.castShadow = true; return { o, upd: (q) => { if (q.c !== col) { col = q.c; m.color.set(col || '#c8a050'); m.emissive.set(col || '#000000'); m.emissiveIntensity = 0.5 } } } }
    case 'cracker': { const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 24).translate(0, 0.45, 0), mat); m.castShadow = true; const g = group(m, solid('grill', (B) => { B.torus(0.95, 0.09, '#3a3440', [0, 0.3, 0], [PI / 2, 0, 0]); B.cyl(0.75, 0.85, 0.3, '#8a4a30', [0, 0.14, 0], undefined, 16); B.cyl(0.6, 0.6, 0.34, '#ff8a2a', [0, 0.16, 0], undefined, 12) })); return { o: g, upd: (q) => mat.color.set(q.c) } }
    case 'sieve': { let col = '?'; const g = solid('sieve', (B) => { B.cyl(0.85, 0.75, 0.22, '#c09a42', [0, 0.95, 0], undefined, 20); B.cyl(0.72, 0.72, 0.24, '#fff4dc', [0, 0.97, 0], undefined, 20); B.torus(0.82, 0.08, '#8a6a2c', [0, 1.07, 0], [PI / 2, 0, 0]) }); const d = disc(0.9, '#ff5a3a', 0); g.add(d); return { o: g, upd: (q) => { if (q.c !== col) { col = q.c; const m = d.material as THREE.MeshBasicMaterial; m.color.set(col || '#ffffff'); m.opacity = col ? 0.6 : 0 } } } }
    case 'mill': { const top = solid('millTop', (B) => { B.cyl(0.75, 0.75, 0.42, '#b0a8a0', [0, 0.85, 0], undefined, 20); B.cyl(0.07, 0.07, 0.5, '#7c5230', [0.55, 1.25, 0]); B.cyl(0.18, 0.18, 0.44, '#fff4dc', [-0.2, 0.86, 0]) }); const g = group(solid('millBase', (B) => { B.cyl(0.95, 1, 0.6, '#8a8480', [0, 0.3, 0], undefined, 20); B.torus(0.9, 0.1, '#fff4dc', [0, 0.62, 0], [PI / 2, 0, 0]) }), top); return { o: g, upd: (q) => (top.rotation.y = -q.r) } }
    case 'kitefly': { const kite = group(solid('kite' + c, (B) => { B.box(1.1, 1.1, 0.05, c, [0, 0, 0], [0, 0, PI / 4]); B.box(0.55, 0.55, 0.08, '#fff4dc', [0, 0, 0], [0, 0, PI / 4]); for (let i = 0; i < 4; i++) B.box(0.22, 0.16, 0.05, i % 2 ? '#ffd23f' : c, [Math.sin(i) * 0.15, -0.95 - i * 0.32, 0], [0, 0, i]) }, true))
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#fff4dc' })); line.frustumCulled = false; const g = group(kite, line)
      return { o: g, upd: (q) => { const a = line.geometry.attributes.position as THREE.BufferAttribute; a.setXYZ(0, 0, 0, 0); a.setXYZ(1, 0, 1 - q.y, 4.8); a.needsUpdate = true; (line.material as THREE.LineBasicMaterial).color.set((q.v ?? 0) > 0.8 ? '#ff5a3a' : '#fff4dc') } } }
    case 'stilts': return still(solid('stilts', (B) => { for (const s of [-0.22, 0.22]) { B.cyl(0.07, 0.07, 1.3, '#c09a42', [0, -0.35, s]); B.box(0.34, 0.09, 0.2, '#8a6a2c', [0.05, 0.05, s]) } }))
    case 'tohe': { const m = solid('tohe' + c, (B) => { B.cyl(0.04, 0.04, 1, '#e8c978', [0, 0.5, 0]); B.ball(0.34, c, [0, 1.25, 0]); B.ball(0.24, '#fff4dc', [0, 1.68, 0]); B.ball(0.12, '#ffd23f', [-0.3, 1.35, 0.15]); B.ball(0.12, '#5ac04a', [0.3, 1.35, 0.15]); B.cone(0.18, 0.3, '#e8402e', [0, 1.98, 0]) }, true); return { o: m, upd: (q, t) => { m.scale.setScalar(0.3 + q.s * 0.85); m.rotation.y = t } } }
    case 'bamboo': return still(solid('bamboo', (B) => { for (let i = 0; i < 4; i++) { B.cyl(0.19, 0.2, 0.56, '#6aa83a', [0, 0.3 + i * 0.6, -0.5]); B.torus(0.2, 0.045, '#d8e890', [0, 0.6 + i * 0.6, -0.5], [PI / 2, 0, 0]) } for (const s of [-1, 1]) B.cone(0.12, 0.8, '#56a044', [s * 0.35, 2.4, -0.5], [0, 0, -s * 1.1]) }))
    case 'conring': { const g = group(solid('conhoop', (B) => { B.torus(1.15, 0.13, '#e8402e', [0, 0, 0]); B.torus(0.55, 0.06, '#ffd23f', [0, 0, 0]) }, true)); const pole = solid('conpole', (B) => { B.cyl(0.1, 0.13, 9, '#d8c060', [0, -5.6, -0.15]) }); g.add(pole); return { o: g } }
    case 'conball': return still(solid('conball' + c, (B) => { B.ball(0.3, c, [0, 0, 0]); for (let i = 0; i < 3; i++) B.box(0.1, 0.5, 0.04, i % 2 ? '#ffd23f' : '#5ac04a', [(i - 1) * 0.16, -0.45, 0], [0, 0, (i - 1) * 0.35]) }, true))
    case 'beam': { const a = disc(1, c, 0.36), b = ringMesh(1, 0.12, c, 1); const g = group(a, b); g.position.y = 0.04; return { o: g } }
    case 'frog': { const m = model('frog', '#ffffff', 1.5); return { o: m, upd: (q, t) => { m.position.y = Math.max(0, Math.sin(t * 2 + q.id * 3)) * 0.12; m.rotation.y = q.id * 1.3 } } }
    case 'snake': return still(solid('snake', (B) => { for (let i = 0; i < 9; i++) B.ball(0.22 - i * 0.013, i % 2 ? '#c8a02a' : '#8a3a2a', [-0.8 + i * 0.22, 0.18, Math.sin(i * 1.1) * 0.25]); for (const s of [-1, 1]) B.ball(0.06, '#ff2a1a', [-0.95, 0.3, s * 0.1]) }, true))
    case 'cake': { const m = solid('cake', (B) => { B.bevel(1, 0.45, 1, 0.08, '#4a8a3a', [0, 0.25, 0]); B.box(1.04, 0.06, 0.13, '#e8d090', [0, 0.49, 0]); B.box(0.13, 0.06, 1.04, '#e8d090', [0, 0.49, 0]) }); return { o: m, upd: (q) => m.scale.set(0.5 + q.s * 0.6, 0.4 + q.s, 0.5 + q.s * 0.6) } }
    case 'chicken': case 'duck': { const m = model(k, '#ffffff', 1.25); return { o: m, upd: (q, t) => { m.rotation.y = q.r; m.position.y = Math.abs(Math.sin(t * 12 + q.id)) * 0.09 } } }
    case 'biglantern': { const m = model('lantern', c, 2.1); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: c, emissiveIntensity: 0.05 }); m.material = mat; const s = sprite(String(q.t ?? ''), 0.8); s.position.set(0, 0.0, 0.55); m.add(s); return { o: group(m, solid('lpost', (B) => { B.cyl(0.07, 0.07, 3.6, '#7c5230', [0, 1.8, -0.7]); B.box(0.08, 0.08, 0.8, '#7c5230', [0, 3.6, -0.35]) })), upd: (q) => { m.position.y = 2.4; m.scale.setScalar(2.1 * q.s); mat.emissiveIntensity = q.s > 1 ? 1.1 : 0.05 } } }
    case 'sign': { const s = sprite(String(q.t ?? ''), 1.9, '#1b1530', '#fff4dc'); s.position.y = 1.6; return still(group(s, solid('spost', (B) => { B.cyl(0.08, 0.08, 1, '#7c5230', [0, 0.5, 0]) }))) }
    case 'tray': { const m = solid('tray', (B) => { B.cyl(1.35, 1.1, 0.25, '#c09a42', [0, 0.14, 0], undefined, 22); B.torus(1.32, 0.11, '#8a6a2c', [0, 0.28, 0], [PI / 2, 0, 0]); for (let i = 0; i < 9; i++) B.bevel(0.42, 0.14, 0.6, 0.03, i % 3 ? '#e8402e' : '#ffc12e', [Math.cos(i * 0.7) * (i % 3) * 0.38, 0.34 + i * 0.05, Math.sin(i * 0.7) * (i % 3) * 0.32], [0, i, 0]) }, true); return { o: m, upd: (q) => m.scale.setScalar(q.s) } }
    case 'startree': { const t = model('tree', '#ffffff', 1.1); const stars = [...Array(14)].map((_, i) => { const s = sprite('⭐', 0.6); s.position.set(Math.cos(i * 2.4) * (1 + (i % 3) * 0.6), 3.3 + (i % 4) * 0.45, 1.6 + Math.sin(i * 1.7) * 0.5); return s }); return still(group(t, ...stars)) }
    case 'stall': { const m = model('stall', c, 0.95); m.rotation.y = 0; return still(m) }
    case 'firecracker': { const g = group(solid('phao', (B) => { B.cyl(0.32, 0.32, 0.9, '#e8402e', [0, 0, 0]); B.cyl(0.34, 0.34, 0.12, '#ffd23f', [0, 0.3, 0]); B.cyl(0.34, 0.34, 0.12, '#ffd23f', [0, -0.3, 0]); B.cyl(0.03, 0.03, 0.35, '#2a2030', [0.05, 0.6, 0], [0, 0, -0.3]) }, true)); const s = sprite('✨', 0.8); s.position.set(0.12, 0.85, 0); g.add(s); return { o: g, upd: (_, t) => { s.scale.setScalar(0.5 + Math.abs(Math.sin(t * 17)) * 0.6); g.rotation.z = Math.sin(t * 8) * 0.2 } } }
    case 'log': { const half = solid('saw', (B) => { B.box(2.6, 0.08, 0.08, '#8a6a2c', [0, 1.55, 0.3]); B.box(2.4, 0.22, 0.04, '#c8d0d8', [0, 1.05, 0.3]); for (const s of [-1.25, 1.25]) B.box(0.1, 0.7, 0.1, '#8a6a2c', [s, 1.3, 0.3]) }); const g = group(solid('trunk', (B) => { B.cyl(0.42, 0.42, 1.8, '#8a5a34', [0, 0.62, 0], [PI / 2, 0, 0], 12); B.cyl(0.34, 0.34, 1.82, '#e0b070', [0, 0.62, 0], [PI / 2, 0, 0], 12); for (const s of [-0.6, 0.6]) { B.box(0.12, 0.9, 0.12, '#7c5230', [-0.3, 0.3, s], [0, 0, 0.5]); B.box(0.12, 0.9, 0.12, '#7c5230', [0.3, 0.3, s], [0, 0, -0.5]) } }), half); return { o: g, upd: (q) => { half.position.x = q.r * 1.6; half.position.y = -(q.v ?? 0) * 0.03 } } }
    case 'quanpit': return still(group(disc(1.05, '#8a3a2a', 0.9), ringMesh(1.1, 0.12, '#ffd23f'), stones(q.v ?? 0, 0.6)))
    case 'odan': return still(group(disc(0.9, '#6a4a2a', 0.85), ringMesh(0.95, 0.09, '#fff4dc'), stones(q.v ?? 0, 0.55)))
    default: return still(solid('cube', (B) => { B.box(0.4, 0.4, 0.4, '#ffffff', [0, 0.2, 0]) }))
  }
}
/** Đống sỏi trong một ô ăn quan. */
const stones = (n: number, R: number) => solid(`sto${n}_${R}`, (B) => { if (!n) B.box(0.01, 0.01, 0.01, '#000000', [0, -1, 0]); for (let i = 0; i < Math.min(n, 24); i++) { const a = i * 2.4, r = R * Math.sqrt((i + 0.4) / Math.max(8, n)); B.ball(0.14, ['#e8e0d0', '#a8b8c8', '#d8a878'][i % 3], [Math.cos(a) * r, 0.14 + Math.floor(i / 9) * 0.18, Math.sin(a) * r], [1, 0.7, 1], 8) } })
