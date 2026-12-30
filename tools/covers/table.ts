// Dựng cảnh cho ảnh bìa của các game chỉ có lá bài hoặc nét vẽ: vẫn là con thú và lá bài thật trong game.
import * as THREE from 'three'
import { Builder, canvasTex, Hero, type Pose } from '../../packages/kit3d/src/index'
import { drawBack, drawCard52 } from '../../packages/cards/src/index'
import { drawUno } from '../../games/uno/faces'
import { buildMap, fogMask, makeBird, makeFallen, pose } from '../../games/goose/scene'
import { MAPS } from '../../games/goose/maps'
import { COLORS } from '../../web/src/colors'
const id = new URLSearchParams(location.search).get('g')!, W = 960, H = 600, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement)
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, W / H, .1, 60), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })
const add = (b: Builder) => { const m = new THREE.Mesh(b.build(), paint); m.castShadow = m.receiveShadow = true; s.add(m); return m }
s.add(new THREE.HemisphereLight('#fff4e0', '#8a6a70', 1.9)); const sun = new THREE.DirectionalLight('#ffe6b8', 3); sun.position.set(-3, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); sun.shadow.normalBias = .02; s.add(sun)
const wall = (a: string, b: string, rays = .1) => { s.background = canvasTex(W, H, (g) => { const q = g.createRadialGradient(W / 2, H * .45, 30, W / 2, H * .45, W * .65); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = `rgba(255,255,255,${rays})`; for (let i = 0; i < 14; i++) { const t = i * Math.PI / 7; g.beginPath(); g.moveTo(W / 2, H * .45); g.arc(W / 2, H * .45, W, t, t + Math.PI / 14); g.fill() } }) }
/** Lá bài có hai mặt, đứng thẳng nhìn về +z. */
const card = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, k = 1) => {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(.62 * k, .88 * k), face = (d: typeof draw) => new THREE.MeshStandardMaterial({ map: canvasTex(384, 544, (c) => { c.beginPath(); c.roundRect(0, 0, 384, 544, 40); c.clip(); d(c, 384, 544) }), alphaTest: .5, roughness: .6 })
  const f = new THREE.Mesh(geo, face(draw)), b = new THREE.Mesh(geo, face((c, w, h) => drawBack(c, w, h, '#5a1626', '#d9a63a'))); b.rotation.y = Math.PI; b.position.z = -.006; f.castShadow = b.castShadow = true; g.add(f, b); s.add(g); return g
}
const lay = (g: THREE.Object3D, x: number, y: number, z: number, turn: number) => { g.position.set(x, y, z); g.rotation.set(-Math.PI / 2, 0, turn, 'YXZ'); return g }
const show = (g: THREE.Object3D, x: number, y: number, z: number, rx: number, ry: number, rz: number) => { g.position.set(x, y, z); g.rotation.set(rx, ry, rz, 'YXZ'); return g }
const hero = (pet: number, color: number, x: number, z: number, y: number, face: number, pose: Pose = {}, left?: THREE.Vector3, right?: THREE.Vector3) => {
  const h = new Hero(pet, COLORS[color]); h.root.position.set(x, y, z); h.root.rotation.y = face; h.root.scale.setScalar(1.25); h.root.traverse((o) => { o.castShadow = true }); s.add(h.root)
  for (let i = 0; i < 80; i++) h.set({ b: [.08, 0, 0, 0], h: [.02, 0, 0], l: [-.5, .3, -.9], r: [-.5, .3, -.9], ll: [0, 0, 0], rl: [0, 0, 0], ...pose }, 1 / 60)
  h.root.updateMatrixWorld(true); if (left) h.reach(0, left); if (right) h.reach(1, right); return h
}
/** Xoè bài trước ngực, mặt bài quay về ống kính. */
const fan = (list: ((g: CanvasRenderingContext2D, w: number, h: number) => void)[], x: number, y: number, z: number, ry: number, k = .82) => list.forEach((d, i) => { const a = (i - (list.length - 1) / 2) * .24, c = card(d, k); show(c, x - Math.sin(-a) * .5 * k * Math.cos(ry), y + Math.cos(a) * .5 * k - .3 * k, z + i * .012 + Math.sin(-a) * .5 * k * Math.sin(ry), -.12, ry, -a) })
const c52 = (code: number) => (g: CanvasRenderingContext2D, w: number, h: number) => drawCard52(g, w, h, code), uno = (code: number) => (g: CanvasRenderingContext2D, w: number, h: number) => drawUno(g, w, h, code)
const code = (rank: number, suit: number) => rank * 4 + suit
if (id === 'uno') {
  wall('#ff9a5a', '#c8322f'); add(new Builder().cyl(2.5, 2.5, .16, '#7a3f8f', [0, 1, 0], undefined, 48).cyl(2.35, 2.35, .04, '#5a2f7a', [0, 1.1, 0], undefined, 48).cyl(.5, .8, 1, '#4a2868', [0, .5, 0], undefined, 24))
  ;[7, 30, 18, 43, 24, 35].forEach((c, i) => lay(card(uno(c)), Math.sin(i * 2.4) * .5, 1.13 + i * .008, .1 + Math.cos(i * 2.4) * .35, i * 1.1))
  hero(0, 0, -1.75, -1, .32, .5, { h: [0, .1, .1] }); fan([uno(3), uno(20), uno(31), uno(49)], -1.32, 1.5, -.35, .35)
  hero(9, 2, 1.75, -1, .32, -.5, { h: [0, -.1, -.1] }); fan([uno(12), uno(23), uno(36), uno(52)], 1.32, 1.5, -.35, -.35)
  hero(3, 1, 0, -1.9, .4, 0, { r: [-2.7, .2, -.3], l: [-.7, .4, -.9], h: [-.12, 0, 0] })
  show(card(uno(53), 1.2), .62, 1.62, 2, -.3, -.25, -.2); show(card(uno(45), .85), -.95, 3.05, -.4, .1, .4, .35)
  cam.position.set(0, 3.2, 5.9); cam.lookAt(0, 1.62, -.3)
} else if (id === 'tienlen') {
  wall('#ffd27a', '#e0803a'); const mat = canvasTex(512, 512, (g) => { g.fillStyle = '#e8c87a'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { g.fillStyle = (i + j) % 2 ? '#dcb862' : '#f0d490'; g.fillRect(i * 8, j * 8, 7, 7) } g.strokeStyle = '#c8402f'; g.lineWidth = 18; g.strokeRect(20, 20, 472, 472); g.strokeStyle = '#2f8a5a'; g.lineWidth = 8; g.strokeRect(46, 46, 420, 420) })
  const m = new THREE.Mesh(new THREE.BoxGeometry(6.4, .06, 4.6), new THREE.MeshStandardMaterial({ map: mat, roughness: .95 })); m.receiveShadow = true; m.position.y = .6; s.add(m); add(new Builder().bevel(9, .5, 6.4, .1, '#a8643c', [0, .3, 0]))
  const sit: Pose = { b: [.12, 0, 0, -.2], ll: [-1.5, .5, 1.2], rl: [-1.5, .5, 1.2] }
  hero(10, 6, -1.9, -.9, .55, .55, { ...sit, h: [0, .1, .1] }); fan([4, 17, 29, 33, 46].map(c52), -1.4, 1.1, -.2, .35)
  hero(5, 3, 1.9, -.9, .55, -.55, { ...sit, h: [0, 0, -.12] }); fan([9, 14, 22, 38].map(c52), 1.4, 1.1, -.2, -.35)
  hero(1, 1, 0, -1.7, .55, 0, { ...sit, r: [-2.6, .3, -.3], l: [-2.6, .3, -.3], h: [-.15, 0, 0] })
  ;[code(9, 0), code(9, 1), code(9, 2), code(9, 3)].forEach((c, i) => lay(card(c52(c), .95), -.75 + i * .42, .66 + i * .01, .25 - Math.abs(i - 1.5) * .06, .25 - i * .16))
  show(card(c52(50), 1.1), 1.15, 1.22, 2.1, -.3, -.3, -.2)
  cam.position.set(0, 3, 5.7); cam.lookAt(0, 1.3, -.2)
} else if (id === 'xidach') {
  wall('#3f9a78', '#0f3a34', .05); const felt = canvasTex(1024, 1024, (g) => { const q = g.createRadialGradient(512, 512, 50, 512, 512, 620); q.addColorStop(0, '#2f9a6c'); q.addColorStop(1, '#14573f'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1024); g.strokeStyle = 'rgba(255,220,140,.7)'; g.lineWidth = 8; g.beginPath(); g.arc(512, 512, 430, 0, 7); g.stroke() })
  add(new Builder().cyl(2.75, 2.75, .22, '#8a4a2a', [0, 1, 0], undefined, 56).cyl(.6, .9, 1, '#5a2f1c', [0, .5, 0], undefined, 24)); const t = new THREE.Mesh(new THREE.CircleGeometry(2.5, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: felt, roughness: .95 })); t.position.y = 1.115; t.receiveShadow = true; s.add(t)
  hero(2, 2, 0, -2, .4, 0, { r: [-1.1, .4, -.7], l: [-1.1, .4, -.7], h: [.05, 0, .08] }); hero(8, 4, -2.35, -.7, .35, .8, { h: [0, .1, .1] }); hero(11, 5, 2.35, -.7, .35, -.8, { r: [-2.6, .3, -.3], h: [-.1, 0, 0] })
  show(card(c52(47), 1.3), -.42, 1.72, 1.2, -.22, .16, .12); show(card(c52(33), 1.3), .42, 1.7, 1.3, -.22, -.16, -.14)
  ;[[-1.3, .5], [1.35, .45], [-.9, -.9], [.9, -.9]].forEach(([x, z], i) => lay(card(c52(5 + i * 11), .75), x, 1.13, z - .1, i * .5 - .6)); const chips = new Builder(); [[-1.75, .9, 6, '#d8402f'], [-1.35, 1.25, 4, '#3a6fd0'], [1.75, .9, 7, '#ffc344'], [1.35, 1.3, 3, '#d8402f'], [0, -.5, 5, '#f4efe2']].forEach(([x, z, n, c]) => { for (let i = 0; i < (n as number); i++) chips.cyl(.2, .2, .065, i % 2 ? '#fff7e2' : (c as string), [(x as number) + (i % 3) * .012, 1.15 + i * .07, z as number], undefined, 24) }); add(chips)
  cam.position.set(0, 3.5, 6.4); cam.lookAt(0, 1.45, -.2)
} else if (id === 'goose') {
  // Chợ nổi trong game: bàn họp giữa Bến Đình, một con vừa gục, cả bầy chỉ trỏ nhau
  const M = MAPS[0], [tx, ty] = M.table; s.background = new THREE.Color(M.look.sky); s.add(buildMap(M, fogMask()).group)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: M.look.water, roughness: .5 })); water.position.set(tx, -.06, ty); s.add(water)
  s.fog = new THREE.Fog(M.look.sky, 14, 34); sun.position.set(tx - 3, 7, ty + 5); sun.target.position.set(tx, 0, ty); s.add(sun.target)
  ;[[-1.75, .35, .15, 0, 1], [1.8, .25, 3.0, 5, 4], [-1.05, -1.25, -.75, 2, 2], [1.15, -1.3, -2.3, 3, 8], [.1, -1.75, -1.55, 6, 7]].forEach(([x, z, a, c, hat], i) => { const b = makeBird(COLORS[c], hat, paint); pose(b, i * 1.3, i % 2 === 0); b.root.position.set(tx + x, 0, ty + z); b.root.rotation.y = a; b.root.scale.setScalar(1.45); b.root.traverse((o) => { o.castShadow = true }); s.add(b.root) })
  const dead = makeBird(COLORS[4], 3, paint); pose(dead, 0, false, true); dead.root.position.set(tx - .2, 0, ty + 1.55); dead.root.rotation.y = -.5; dead.root.scale.setScalar(1.35); s.add(dead.root); const f = makeFallen(COLORS[4], paint); f.position.set(tx - .2, .01, ty + 1.6); s.add(f)
  cam.fov = 36; cam.updateProjectionMatrix(); cam.position.set(tx + .5, 2.7, ty + 6); cam.lookAt(tx, .75, ty - .1)
} else {
  wall('#ffe08a', '#ff9d6a', .16); add(new Builder().bevel(9, .3, 5, .1, '#f4c98a', [0, .15, 0]).box(.16, 3.6, .16, '#a8683a', [-.05, 1.9, -1.2], [.12, 0, .14]).box(.16, 3.6, .16, '#a8683a', [2.35, 1.9, -1.2], [.12, 0, -.14]).bevel(3, .16, .4, .04, '#8a5230', [1.15, 1.05, -.86]).bevel(3.05, 2.25, .1, .04, '#fff', [1.15, 2.22, -1]))
  const art = canvasTex(900, 660, (g) => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 900, 660); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = '#2a2440'
    g.fillStyle = '#ffb347'; g.beginPath(); g.ellipse(450, 390, 215, 185, 0, 0, 7); g.fill(); g.stroke(); for (const q of [-1, 1]) { g.beginPath(); g.moveTo(450 + q * 190, 300); g.lineTo(450 + q * 185, 130); g.lineTo(450 + q * 65, 215); g.fill(); g.stroke() }
    g.fillStyle = '#2a2440'; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(450 + q * 85, 360, 20, 32, 0, 0, 7); g.fill(); for (const k of [-1, 0, 1]) { g.lineWidth = 9; g.beginPath(); g.moveTo(450 + q * 130, 430 + k * 24); g.lineTo(450 + q * 300, 420 + k * 48); g.stroke() } } g.fillStyle = '#ff6a7a'; g.beginPath(); g.moveTo(428, 415); g.lineTo(472, 415); g.lineTo(450, 442); g.fill(); g.lineWidth = 12; g.beginPath(); g.arc(415, 442, 35, 0, 2.6); g.moveTo(520, 442); g.arc(485, 442, 35, 0, 2.6); g.stroke()
    g.strokeStyle = '#4aa8ff'; g.lineWidth = 15; g.beginPath(); g.arc(765, 110, 45, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(765 + Math.cos(i * .785) * 65, 110 + Math.sin(i * .785) * 65); g.lineTo(765 + Math.cos(i * .785) * 92, 110 + Math.sin(i * .785) * 92); g.stroke() } })
  const p = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 2.08), new THREE.MeshStandardMaterial({ map: art, roughness: .9 })); p.position.set(1.15, 2.22, -.94); p.receiveShadow = true; s.add(p)
  const tip = V(-.12, 2.3, -.55); hero(4, 4, -.85, -.45, .3, .75, { b: [0, .1, 0, 0], h: [-.12, .2, .08], l: [-.4, .3, -.8] }, tip); const pen = new Builder().cyl(.075, .075, .8, '#ff5a4a', [0, .1, 0], undefined, 12).cone(.075, .2, '#ffe0b0', [0, .6, 0], undefined, 12).cyl(.08, .08, .12, '#ffd23f', [0, -.34, 0], undefined, 12), q = add(pen); q.position.copy(tip); q.rotation.set(-.7, 0, -.75)
  hero(8, 1, -2.35, .55, .3, .65, { r: [-2.7, .2, -.2], h: [-.15, 0, .1] }); hero(10, 6, 3.05, .35, .3, -.75, { r: [-2.4, .3, -.4], l: [-2.4, .3, -.4], h: [-.1, 0, -.1] })
  const m = card((g, w, h) => { g.fillStyle = '#5a3f9a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = "800 400px 'Baloo 2',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 20) }, .8); show(m, -1.55, 3.3, 0, 0, .3, .2)
  cam.position.set(.3, 2.8, 7.6); cam.lookAt(.35, 1.85, -.2)
}
for (let i = 0; i < 3; i++) r.render(s, cam)
document.title = 'xong'; (window as any).done = 1
