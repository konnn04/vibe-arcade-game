/** Phong cảnh theo chủ đề: sân đình, ruộng, bến sông, đêm hội, đồi gió và ao tối. */
import { Builder, canvasTex, scatter } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Theme } from './core'
import { MAT, model, solid, sprite } from './props'

const { PI, sin, cos } = Math
const rand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const paintTex = (base: string, draw: (g: CanvasRenderingContext2D, r: () => number) => void, rep = 6) => { const t = canvasTex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); draw(g, rand(7)) }, true); t.repeat.set(rep, rep); return t }
const ground = (tex: THREE.Texture, y = 0, size = 90) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); m.position.y = y; m.receiveShadow = true; return m }
const bricks = () => paintTex('#c8805a', (g, r) => { for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = ['#d08a60', '#c07450', '#cc8258', '#b86c4a'][(r() * 4) | 0]; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28) } }, 14)
const grass = (a: string, b: string) => paintTex(a, (g, r) => { g.strokeStyle = b; g.lineWidth = 3; for (let i = 0; i < 260; i++) { const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6 - 3, y - 7); g.stroke() } }, 16)

export interface Scene { g: THREE.Group; sky: [string, string, string]; sun: number; amb: number; tick(t: number): void }
export function scenery(theme: Theme): Scene {
  const g = new THREE.Group(), r = rand(theme.length * 97 + theme.charCodeAt(0)), ticks: ((t: number) => void)[] = []
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0, s = 1) => { o.position.set(x, o.position.y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); g.add(o); return o }
  const night = theme === 'night' || theme === 'dark'
  /** Dây đèn lồng giăng ngang sau sân. */
  const lanterns = (z: number, y: number) => { for (let i = -5; i <= 5; i++) { const m = model('lantern', ['#e8402e', '#ffb02a', '#e85a8a'][(i + 6) % 3], 0.8); m.position.y = y - cos(i * 0.6) * 0.3; if (night) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff9a4a', emissiveIntensity: 0.55 }); m.material = mat } put(m, i * 2.3, z); ticks.push((t) => (m.rotation.z = sin(t * 1.4 + i) * 0.1)) } put(solid('wire', (B) => { B.cyl(0.02, 0.02, 25, '#2a2030', [0, 0, 0], [0, 0, PI / 2]) }), 0, z).position.y = y + 0.35 }
  const trees = (n: number, z: number, spread: number) => { for (let i = 0; i < n; i++) put(model('tree'), (i / (n - 1) - 0.5) * spread + (r() - 0.5) * 2, z - r() * 3, r() * 6, 0.8 + r() * 0.4) }
  const flags = () => { for (const s of [-1, 1]) { put(model('neu'), s * 12, -5, s < 0 ? 0 : PI, 1.15); for (let k = 0; k < 2; k++) { const m = solid('pennant' + s + k, (B) => { B.cyl(0.07, 0.07, 3.4, '#8a6a2c', [0, 1.7, 0]); B.box(0.9, 1.5, 0.05, ['#e8402e', '#ffc12e'][k], [s * -0.5, 2.5, 0]); B.box(0.5, 0.8, 0.07, ['#ffc12e', '#3aa05a'][k], [s * -0.5, 2.5, 0]) }); put(m, s * 11.2, k * 4.5 - 0.5, 0); ticks.push((t) => (m.rotation.y = sin(t * 2 + k + s) * 0.12)) } } }
  let sk: [string, string, string] = ['#5ab4e8', '#bfe8f4', '#fdf0d0'], sun = 2.3, amb = 1.25
  if (theme === 'yard' || theme === 'night') {
    g.add(ground(bricks()))
    put(model('dinh'), 0, -11.5); trees(2, -10.5, 24); flags(); lanterns(-7.2, 4.4)
    for (const [x, z, c] of [[-13, 2, '#e8402e'], [13, 2.5, '#3a8ad8'], [-13.5, 6, '#5ac04a']] as [number, number, string][]) put(model('stall', c), x, z, x < 0 ? 1.2 : -1.2, 1.1)
    for (const s of [-1, 1]) put(model('drum', '#e8402e'), s * 6.5, -7.6, 0, 1.2)
    if (night) { sk = ['#0e1240', '#3a2a6a', '#e8805a']; sun = 0.95; amb = 0.85 }
  } else if (theme === 'field' || theme === 'hill') {
    g.add(ground(grass('#8ac04a', '#6aa838')))
    // Ô ruộng xung quanh sân
    for (let i = -3; i <= 3; i++) for (const z of [-11, -16]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 4.4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: ['#c8d858', '#98c048', '#e0c860'][(i + 9 - z) % 3], roughness: 0.9 })); m.position.set(i * 6.8, 0.02, z); m.receiveShadow = true; g.add(m) }
    for (const [x, z] of [[-12.5, -5], [12.5, -4], [-13, 4.5], [13.5, 5]]) put(model('hay'), x, z, r() * 6, 0.9 + r() * 0.3)
    trees(5, -18.5, 46); flags()
    if (theme === 'hill') { for (const [x, z, s, c] of [[-20, -34, 14, '#6aa850'], [8, -40, 19, '#5a9a58'], [28, -32, 12, '#74b05a']] as [number, number, number, string][]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); m.position.set(x, -0.5, z); m.scale.set(s, s * 0.45, s * 0.6); g.add(m) } sk = ['#3a8ad8', '#a8dcf4', '#fce8c0'] }
  } else if (theme === 'cave') {
    const rock = paintTex('#4a3c5c', (c, q) => { for (let i = 0; i < 90; i++) { c.fillStyle = ['#5a4a70', '#3c3050', '#64527c', '#443858'][(q() * 4) | 0]; c.beginPath(); c.ellipse(q() * 256, q() * 256, 8 + q() * 26, 5 + q() * 16, q() * 3, 0, PI * 2); c.fill() } }, 1); rock.repeat.set(5, 9)
    const geo = new THREE.CylinderGeometry(1, 1, 110, 22, 40, true).rotateX(PI / 2), p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + sin(a * 5) * 0.05 + sin(a * 9 + 1) * 0.04; p.setXYZ(i, p.getX(i) * 10.5 * k, p.getY(i) * 6 * k + 3.4, p.getZ(i) - 40) } geo.computeVertexNormals()
    const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: rock, side: THREE.BackSide, roughness: 1 })); g.add(tube); ticks.push((t) => (rock.offset.y = (t * 1.05) % 1))
    const lamps = [...Array(12)].map((_, i) => { const m = model('lantern', ['#ffb02a', '#e85a8a', '#5ac0ff'][i % 3], 0.9), s = i % 2 ? 1 : -1; m.material = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffa04a', emissiveIntensity: 0.8 }); m.position.set(s * 7.6, 5.6, 0); g.add(m); return m }); ticks.push((t) => lamps.forEach((m, i) => (m.position.z = ((t * 13 + i * 6) % 72) - 62)))
    sk = ['#120c20', '#2a1c3c', '#3a2a50']; sun = 1.5; amb = 1.5
  } else if (theme === 'slope') {
    const tex = grass('#7ab848', '#5c9c34'); tex.repeat.set(6, 14); const m = new THREE.Mesh(new THREE.PlaneGeometry(19, 60).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); m.position.z = -20; m.receiveShadow = true; g.add(m); ticks.push((t) => (tex.offset.y = (t * 0.55) % 1))
    g.add(solid('ditch', (B) => { for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { B.cyl(0.1, 0.1, 1.2, '#8a6a3a', [s * 8.9, 0.5, 8 - i * 3]); B.box(0.08, 0.14, 3, '#a8804a', [s * 8.9, 0.85, 6.5 - i * 3]) } }))
    const side = [...Array(14)].map((_, i) => { const m = i % 3 ? model('tree', '#ffffff', 0.9) : model('hay', '#ffffff', 1.1), s = i % 2 ? 1 : -1; m.position.set(s * (11.5 + (i % 4)), -0.4, 0); g.add(m); return m }); ticks.push((t) => side.forEach((m, i) => (m.position.z = ((t * 2.4 + i * 4) % 56) - 44)))
    const far = new THREE.Mesh(new THREE.PlaneGeometry(160, 90).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#5c9c3c', roughness: 1 })); far.position.set(0, -1, -30); g.add(far); put(model('dinh'), 0, -47, 0, 1.4)
  } else if (theme === 'river') {
    const water = paintTex('#3aa0b8', (c, q) => { c.strokeStyle = 'rgba(220,255,250,.5)'; c.lineWidth = 3; for (let i = 0; i < 40; i++) { const x = q() * 256, y = q() * 256; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 12, y - 5, x + 24, y); c.stroke() } }, 10)
    g.add(ground(water, -0.35)); ticks.push((t) => water.offset.set(t * 0.012, sin(t * 0.3) * 0.02))
    put(model('dinh'), 0, -15, 0, 0.9); for (const [x, z, c] of [[-14, -5, '#e8402e'], [14, -4, '#ffb02a'], [-13, 6, '#5ac04a'], [13.5, 6.5, '#3a8ad8']] as [number, number, string][]) { const s = put(model('stall', c), x, z, x < 0 ? 1.2 : -1.2, 1.1); ticks.push((t) => (s.position.y = sin(t * 1.3 + x) * 0.1 - 0.2)) }
    trees(4, -18, 40)
  } else {
    g.add(ground(paintTex('#16323a', (c, q) => { c.strokeStyle = 'rgba(120,200,200,.22)'; c.lineWidth = 2; for (let i = 0; i < 30; i++) { c.beginPath(); c.ellipse(q() * 256, q() * 256, 6 + q() * 12, 3 + q() * 5, 0, 0, PI * 2); c.stroke() } }, 8)))
    const leaf = new Builder().cyl(0.55, 0.55, 0.04, '#2a6a3a', [0, 0.03, 0], undefined, 14).build()
    g.add(scatter(leaf, MAT, [...Array(40)].map(() => ({ x: (r() - 0.5) * 24, y: 0, z: (r() - 0.5) * 15, s: 0.4 + r() * 0.8 })), false))
    for (let i = 0; i < 26; i++) { const s = sprite('·', 1.6, '#e8ff7a'), x = (r() - 0.5) * 24, z = -r() * 8; put(s, x, z).position.y = 1 + r() * 3; ticks.push((t) => { s.position.x = x + sin(t * 0.7 + i) * 0.8; s.position.y = 1.6 + sin(t * 1.3 + i * 2) * 0.8 }) }
    trees(6, -10.5, 30); sk = ['#050a1c', '#0e2438', '#1a4048']; sun = 0.5; amb = 0.7
  }
  if (night) { const moon = sprite('🌕', 3.2); put(moon, -14, -26).position.y = 9 }
  return { g, sky: sk, sun, amb, tick: (t) => ticks.forEach((f) => f(t)) }
}

