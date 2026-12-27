import { tr } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, type Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import { pic } from './faces'
import { part, TOP, type Mats } from './props'

/** Quán vỉa hè trong hẻm đêm: tường nhà, biển đèn, dây bóng vàng, lồng đèn, két bia. */
export function room(stage: Stage, m: Mats, seats: number) {
  const { scene } = stage; stage.ambient('#141230', '#4a3560', '#d8874a', '#241a2c', 0.5); stage.renderer.toneMappingExposure = 1.2
  scene.background = new THREE.Color('#0c0a1c'); scene.fog = new THREE.Fog('#0c0a1c', 11, 26)
  scene.add(new THREE.HemisphereLight('#7f86d8', '#4a2a2a', 1.25))
  const lamp = new THREE.SpotLight('#ffd49a', 105, 15, 1.05, 0.6, 1.6); lamp.position.set(0.3, 4.9, 0.6); lamp.castShadow = true; lamp.shadow.mapSize.set(1536, 1536); lamp.shadow.bias = -0.0015; lamp.shadow.normalBias = 0.02; scene.add(lamp, lamp.target)
  for (const [x, y, z, c, k] of [[-6, 3, -4.5, '#ff4a86', 34], [6, 3, -3.5, '#35d0c8', 30], [0, 3.4, 7, '#ff9a4a', 22]] as const) { const p = new THREE.PointLight(c, k, 13, 1.5); p.position.set(x, y, z); scene.add(p) }
  // Nền gạch bông ướt
  const tile = canvasTex(256, 256, (g) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#3d4660' : '#565c74'; g.fillRect(i * 128, j * 128, 128, 128); g.fillStyle = (i + j) % 2 ? '#6a5a5e' : '#46506c'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * 0.785, r = k % 2 ? 20 : 52; g.lineTo(i * 128 + 64 + Math.cos(a) * r, j * 128 + 64 + Math.sin(a) * r) } g.fill(); g.strokeStyle = 'rgba(12,10,28,.7)'; g.lineWidth = 3; g.strokeRect(i * 128, j * 128, 128, 128) } }, true); tile.repeat.set(16, 16)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.32, metalness: 0.15 })); floor.receiveShadow = true; scene.add(floor)
  // Dãy nhà quanh hẻm: một tấm vẽ dài cuộn tròn
  const neon = (g: CanvasRenderingContext2D, t: string, x: number, y: number, s: number, c: string) => { g.font = `800 ${s}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width; g.fillStyle = '#120c20'; g.fillRect(x - w / 2 - s * 0.4, y - s * 0.7, w + s * 0.8, s * 1.4); g.save(); g.shadowColor = c; g.shadowBlur = 26; g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(x - w / 2 - s * 0.3, y - s * 0.6, w + s * 0.6, s * 1.2); g.fillStyle = c; g.fillText(t, x, y + s * 0.04); g.shadowBlur = 8; g.fillStyle = '#fff'; g.globalAlpha = 0.55; g.fillText(t, x, y + s * 0.04); g.restore() }
  const wall = canvasTex(4096, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#0c0a1c'); gr.addColorStop(1, '#2a1f42'); g.fillStyle = gr; g.fillRect(0, 0, 4096, 512); const cs = ['#3c2f52', '#2f3f58', '#54394a', '#2f4a4c', '#4a3a34']
    let x = 0, k = 0; while (x < 4096) { const w = 190 + ((k * 73) % 130), h = 330 + ((k * 97) % 150); g.fillStyle = cs[k % 5]; g.fillRect(x, 512 - h, w - 4, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 512 - h, 14, h); for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) { const on = (k * 5 + r * 3 + q * 7) % 4 < 2; const X = x + 30 + q * (w - 60) * 0.55, Y = 512 - h + 26 + r * 92; g.fillStyle = on ? ['#ffcf7a', '#ffae5a', '#a8e0ff'][(k + r) % 3] : '#17132a'; g.fillRect(X, Y, w * 0.26, 56); g.strokeStyle = '#120e20'; g.lineWidth = 6; g.strokeRect(X, Y, w * 0.26, 56); g.beginPath(); g.moveTo(X + w * 0.13, Y); g.lineTo(X + w * 0.13, Y + 56); g.stroke() } g.fillStyle = ['#a8343a', '#2a7a72', '#c0862a'][k % 3]; for (let q = 0; q < 6; q++) { g.globalAlpha = q % 2 ? 0.9 : 0.6; g.fillRect(x + (q * (w - 4)) / 6, 392, (w - 4) / 6, 30) } g.globalAlpha = 1; x += w; k++ }
    ;[['BIA HƠI', '#ffd23f'], ['CÀ PHÊ', '#ff8a5a'], ['ỐC ĐÊM', '#4affc0'], ['LẨU', '#ff5a8a'], ['HỚT TÓC', '#8ab8ff'], ['CHÈ', '#c08aff'], ['KARAOKE', '#ff6ae0'], ['BÁNH MÌ', '#ffb03a']].forEach(([t, c], i) => neon(g, tr(t), 256 + i * 512, 230 + (i % 3) * 50, 62, c))
  })
  wall.repeat.set(-1, 1); wall.wrapS = THREE.RepeatWrapping
  const w = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.4, 7, 64, 1, true), new THREE.MeshBasicMaterial({ map: wall, side: THREE.BackSide, color: '#b8b0c8' })); w.position.y = 3.3; w.rotation.y = 0.2; scene.add(w)
  const sign = canvasTex(1024, 256, (g) => { g.fillStyle = '#140c1c'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#ffcf5a'; g.lineWidth = 8; g.strokeRect(12, 12, 1000, 232); pic(g, 0, 120, 130, 74); pic(g, 1, 904, 130, 74); g.shadowColor = '#ff4a6a'; g.shadowBlur = 34; g.fillStyle = '#ff7a90'; g.font = "800 112px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 2; i++) g.fillText(tr('QUÁN NÓI XẠO'), 512, 138, 620); g.shadowBlur = 0; g.fillStyle = '#ffe9ee'; g.globalAlpha = 0.6; g.fillText(tr('QUÁN NÓI XẠO'), 512, 138, 620) })
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, fog: false })); sm.position.set(0, 4.6, -8.2); scene.add(sm)
  // Quầy của chủ quán và đồ bày
  const cart = new Builder().bevel(4.6, 1.05, 0.8, 0.05, '#1f7f78', [0, 0.55, -7.4]).box(4.8, 0.08, 0.95, '#c8ccd4', [0, 1.12, -7.4]).box(0.08, 2.4, 0.08, '#4d5663', [-2.2, 2.2, -7.7]).box(0.08, 2.4, 0.08, '#4d5663', [2.2, 2.2, -7.7]); for (let i = 0; i < 9; i++) cart.box(0.53, 0.06, 1.7, i % 2 ? '#fff4dc' : '#d8372f', [-2.12 + i * 0.53, 3.38, -7.2], [0.18, 0, 0]); scene.add(mesh(cart.build(), m.plain))
  const put = (n: string, list: { x: number; y: number; z: number; s?: number; r?: number }[], c = '#ffffff') => scene.add(scatter(part(n, c), m.plain, list))
  put('lau', [{ x: -1.3, y: 1.16, z: -7.35, s: 1.3 }]); put('snail', [{ x: 0.2, y: 1.16, z: -7.2, s: 1.4 }, { x: 0.9, y: 1.16, z: -7.4, s: 1.4 }])
  put('crate', [[-6.6, 0, 3.5, 0.5], [-6.5, 0.42, 3.4, 0.7], [6.4, 0, 4.2, -0.4], [5.6, 0, 5.2, 0.2], [5.8, 0.42, 5.1, 0.5], [-4.6, 0, -6.6, 0.1]].map(([x, y, z, r]) => ({ x, y, z, r })))
  const bt: { x: number; y: number; z: number; s?: number; r?: number }[] = []; for (let i = 0; i < 8; i++) bt.push({ x: 1.3 + (i % 4) * 0.2, y: 1.16, z: -7.5 + Math.floor(i / 4) * 0.2, s: 1.2 })
  // Chai bia rải trên mép bàn, ở khoảng trống giữa hai ghế
  for (let i = 0; i < seats; i++) { const a = ((i + 0.5) / seats) * 6.2832; if (seats < 7) bt.push({ x: Math.sin(a) * 1.95, y: TOP, z: Math.cos(a) * 1.95, s: 1.05, r: i }, ...(i % 2 ? [{ x: Math.sin(a + 0.08) * 1.8, y: TOP, z: Math.cos(a + 0.08) * 1.8, s: 1.05, r: i }] : [])) }
  put('beer', bt); if (seats < 6) put('snail', Array.from({ length: seats }, (_, i) => { const a = ((i + 0.5) / seats) * 6.2832 - 0.16; return { x: Math.sin(a) * 1.85, y: TOP, z: Math.cos(a) * 1.85, r: i } }))
  put('palm', [{ x: -5.4, y: 0, z: -6.2, s: 1.6 }, { x: 5.2, y: 0, z: -6.4, s: 1.7, r: 1 }, { x: -7, y: 0, z: 5.5, s: 1.6, r: 2 }, { x: 7.2, y: 0, z: 1.2, s: 1.5, r: 3 }])
  // Dây bóng đèn võng qua hẻm
  const bulbs: { x: number; y: number; z: number }[] = [], cord: THREE.Vector3[] = []; for (let k = 0; k < 4; k++) { let last: THREE.Vector3 | null = null; const a = k * 0.785 + 0.35; for (let i = 0; i <= 24; i++) { const u = i / 12 - 1, p = new THREE.Vector3(Math.cos(a) * u * 9.5, 6.1 + u * u * 0.9 + k * 0.08, Math.sin(a) * u * 9.5); if (last) cord.push(last, p); last = p; if (i % 2) bulbs.push({ x: p.x, y: p.y - 0.1, z: p.z }) } }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cord), new THREE.LineBasicMaterial({ color: '#0d0a16' })), scatter(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd68a', toneMapped: false }), bulbs, false))
  const lan: THREE.Mesh[] = []; ['#ff4b3e', '#ffb61e', '#2fb8a0', '#ff5a9a', '#ffb61e', '#ff4b3e'].forEach((c, i) => { const a = i * 1.047 + 0.4, o = mesh(part('lantern', c), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: c, emissiveIntensity: 0.55 }), false); o.position.set(Math.cos(a) * 7.6, 4.3, Math.sin(a) * 7.6); o.scale.setScalar(1.5); scene.add(o); lan.push(o) })
  const table = mesh(part('table'), paint({ roughness: 0.38, metalness: 0.35 })); table.position.y = TOP; scene.add(table)
  // Khăn nhựa hoa phủ mặt bàn
  const cloth = canvasTex(1024, 1024, (g) => { g.fillStyle = '#17685f'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = 'rgba(255,240,200,.07)'; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i + j) % 2) g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = '#f0c25a'; g.lineWidth = 7; for (const r of [494, 478]) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); g.lineWidth = 3 } for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832; g.save(); g.translate(512 + Math.cos(a) * 440, 512 + Math.sin(a) * 440); g.rotate(a); g.globalAlpha = 0.55; pic(g, i % 3, 0, 0, 18); g.restore() } })
  const cm = new THREE.Mesh(new THREE.CircleGeometry(2.13, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.55 })); cm.position.y = TOP + 0.002; cm.receiveShadow = true; scene.add(cm)
  return { lamp, tick(t: number) { lan.forEach((o, i) => { o.rotation.set(Math.sin(t * 0.7 + i) * 0.06, t * 0.1 + i, Math.cos(t * 0.6 + i * 2) * 0.06) }); lamp.position.x = 0.3 + Math.sin(t * 0.7) * 0.12 } }
}
