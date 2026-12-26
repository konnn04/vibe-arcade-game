import { clamp, damp, EventReader, getLang, lerpAngle, rng, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, canvasTex, headGeo, label, mesh, paint, Particles, scatter, sky, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { COLS, cx, cz, HX, HZ, MAPS, type MapId } from './maps'
import { buffGeo, FOE, hull, turret } from './models'
import { KIND, type Buff, type Tank, type TankGame } from './sim'

interface Theme { top: string; mid: string; low: string; fog: string; g1: string; g2: string; rim: string; hard: string; hard2: string; brick: string; brick2: string; sun: string; k: number; hs: string; hg: string; music: string }
const TH: Record<MapId, Theme> = {
  yard: { top: '#3f8fd0', mid: '#9fd4ee', low: '#ffe6b8', fog: '#a8cfd8', g1: '#7fae5a', g2: '#8cba64', rim: '#6a4a32', hard: '#8d8f9e', hard2: '#b3b6c4', brick: '#c2583a', brick2: '#e0a07a', sun: '#fff0d0', k: 2.9, hs: '#dff0ff', hg: '#6a7a4a', music: 'race' },
  desert: { top: '#4a7ab8', mid: '#f0b878', low: '#ffdc9a', fog: '#e8b880', g1: '#dfae68', g2: '#e8ba76', rim: '#9a5a34', hard: '#b5794a', hard2: '#d89a62', brick: '#a8562f', brick2: '#e8c48a', sun: '#ffe0b0', k: 3.1, hs: '#ffe8cc', hg: '#a87848', music: 'race' },
  snow: { top: '#28407a', mid: '#8aa8dc', low: '#f0d8e8', fog: '#a8bce0', g1: '#e2ebf6', g2: '#eef4fb', rim: '#5a6a94', hard: '#6a86b8', hard2: '#eef6ff', brick: '#8a5a48', brick2: '#ffffff', sun: '#fff0e4', k: 2.4, hs: '#dce8ff', hg: '#8a96b8', music: 'race' },
  port: { top: '#0c1a3a', mid: '#2a4a7a', low: '#e88a5a', fog: '#2a3f66', g1: '#4a5468', g2: '#535e74', rim: '#2f3a52', hard: '#2f8c8a', hard2: '#46b0a8', brick: '#c25a2f', brick2: '#ffcf7a', sun: '#ffc89a', k: 2.5, hs: '#a8c4ff', hg: '#4a4a6a', music: 'race' },
  forge: { top: '#2a1220', mid: '#7a2c2a', low: '#ff9a4a', fog: '#5a2a2a', g1: '#6a5a60', g2: '#75646a', rim: '#3a2428', hard: '#5a5464', hard2: '#ff8a3a', brick: '#8a3a2a', brick2: '#ffb84a', sun: '#ffc08a', k: 2.8, hs: '#ffd0b8', hg: '#8a4a3a', music: 'race' },
  toy: { top: '#5a3a5a', mid: '#a8687a', low: '#ffd0a0', fog: '#8a5a68', g1: '#c98f58', g2: '#d49c64', rim: '#7a4428', hard: '#2f7fc2', hard2: '#5aa6e0', brick: '#e8402f', brick2: '#ffd23f', sun: '#ffeacc', k: 2.8, hs: '#ffe8dc', hg: '#8a5a48', music: 'race' },
}
const BUFF: Record<Buff, string> = { tri: 'Ba nòng', rico: 'Đạn dội', rocket: 'Tên lửa', shield: 'Khiên', speed: 'Tăng tốc', mine: 'Thêm mìn', heal: 'Hồi máu' }
const TEAM = ['#ff4b3e', '#2f8cff']

function world(id: MapId) {
  const g = new THREE.Group(), t = TH[id], r = rng(9), vc = paint({ roughness: 0.75 })
  g.add(sky(t.top, t.mid, t.low))
  const gt = canvasTex(1408, 832, (c) => {
    const u = 32
    for (let j = 0; j < HZ * 2; j++) for (let i = 0; i < HX * 2; i++) { c.fillStyle = (Math.floor(i / 2) + Math.floor(j / 2)) % 2 ? t.g1 : t.g2; c.fillRect(i * u, j * u, u, u) }
    if (id === 'toy') { for (let j = 0; j < 13; j++) { c.fillStyle = 'rgba(70,30,10,.35)'; c.fillRect(0, j * 64, 1408, 3); for (let i = 0; i < 5; i++) c.fillRect(((i * 300 + j * 170) % 1408), j * 64, 3, 64); for (let k = 0; k < 14; k++) { c.fillStyle = 'rgba(90,40,16,.12)'; c.fillRect(r() * 1408, j * 64 + r() * 60, 60 + r() * 160, 1.5) } } }
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,20,30,.07)'; c.fillRect(r() * 1408, r() * 832, 2 + r() * 4, 2 + r() * 3) }
    if (id === 'yard') for (let i = 0; i < 700; i++) { c.fillStyle = r() > 0.8 ? '#ffe27a' : '#5f9447'; c.fillRect(r() * 1408, r() * 832, 3, 6) }
    if (id === 'desert') { c.strokeStyle = 'rgba(150,90,40,.22)'; c.lineWidth = 3; for (let i = 0; i < 50; i++) { const x = r() * 1408, y = r() * 832; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 50, y - 12, x + 100, y); c.stroke() } }
    if (id === 'snow') for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(150,180,225,.22)'; c.beginPath(); c.ellipse(r() * 1408, r() * 832, 20 + r() * 50, 8 + r() * 18, r(), 0, 7); c.fill() }
    MAPS[id].forEach((row, j) => [...row].forEach((q, i) => { if (q === '~') { c.fillStyle = '#000'; c.globalCompositeOperation = 'destination-out'; c.fillRect(i * 64 - 0.5, j * 64 - 0.5, 65, 65); c.globalCompositeOperation = 'source-over' } else if ('#o'.includes(q)) { c.fillStyle = 'rgba(30,15,30,.24)'; c.fillRect(i * 64 - 7, j * 64 - 7, 78, 78) } }))
  })
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: id === 'toy' ? 0.5 : 0.95, alphaTest: 0.5 }))
  gm.receiveShadow = true
  g.add(gm)
  const b = new Builder(), rim = new THREE.Color(t.rim)
  // Khay đất: bốn thành quanh sân và mặt bàn bên dưới
  for (const s of [-1, 1]) {
    b.bevel(HX * 2 + 2.4, 1.5, 1.2, 0.15, t.rim, [0, 0.1, s * (HZ + 0.6)]).bevel(1.2, 1.5, HZ * 2, 0.15, t.rim, [s * (HX + 0.6), 0.1, 0])
    b.box(HX * 2 + 2.4, 2.6, 1.1, rim.clone().multiplyScalar(0.7), [0, -1.9, s * (HZ + 0.6)]).box(1.1, 2.6, HZ * 2, rim.clone().multiplyScalar(0.7), [s * (HX + 0.6), -1.9, 0])
    for (const z of [-1, 1]) b.cyl(0.9, 1, 2, t.hard, [s * (HX + 0.6), 0.5, z * (HZ + 0.6)], undefined, 8).ball(0.55, t.brick2, [s * (HX + 0.6), 1.85, z * (HZ + 0.6)])
  }
  const bushes: { x: number; y: number; z: number; r: number; s: number }[] = [], pit = new Builder()
  let pits = 0
  MAPS[id].forEach((row, j) => [...row].forEach((q, i) => {
    const x = cx(i), z = cz(j), y = r() * 0.12
    if (q === '#') {
      if (id === 'desert') b.bevel(2, 1.5 + y, 2, 0.28, t.hard, [x, 0.72, z]).bevel(1.5, 0.5, 1.5, 0.2, t.hard2, [x, 1.6 + y, z])
      else if (id === 'snow') b.bevel(1.98, 1.5, 1.98, 0.1, t.hard, [x, 0.75, z]).bevel(2.1, 0.4, 2.1, 0.18, t.hard2, [x, 1.62 + y, z])
      else if (id === 'toy') { b.bevel(1.96, 1.6, 1.96, 0.1, t.hard, [x, 0.8, z]); for (const a of [-0.46, 0.46]) for (const c of [-0.46, 0.46]) b.cyl(0.3, 0.3, 0.22, t.hard2, [x + a, 1.7, z + c], undefined, 16) }
      else b.bevel(1.98, 1.3, 1.98, 0.08, t.hard, [x, 0.65, z]).bevel(2.06, 0.35, 2.06, 0.1, t.hard2, [x, 1.45 + y, z]).box(1.7, 0.08, 2, '#74768a', [x, 0.65, z])
    }
    if (q === '*') for (let k = 0; k < 4; k++) bushes.push({ x: x + (r() - 0.5) * 1.3, y: 0, z: z + (r() - 0.5) * 1.3, r: r() * 6, s: 0.8 + r() * 0.5 })
    if (q === '~') {
      pits++
      const E = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      pit.box(2, 0.1, 2, id === 'snow' ? '#4a90c8' : id === 'yard' || id === 'port' ? '#3a8ab0' : id === 'forge' ? '#ff6a1a' : '#2a1a26', [x, -0.7, z])
      for (const [a, c] of E) if (MAPS[id][j + c]?.[i + a] !== '~') pit.box(a ? 0.1 : 2, 0.8, c ? 0.1 : 2, rim.clone().multiplyScalar(0.8), [x + a, -0.4, z + c])
    }
  }))
  g.add(mesh(b.build(), vc))
  if (pits) g.add(mesh(pit.build(), paint({ roughness: id === 'snow' || id === 'yard' || id === 'port' ? 0.1 : 0.9 })))
  const bush = new Builder()
  if (id === 'desert') bush.cyl(0.2, 0.24, 1.3, '#4f9a54', [0, 0.65, 0], undefined, 10).ball(0.2, '#4f9a54', [0, 1.3, 0]).cyl(0.11, 0.11, 0.4, '#4f9a54', [0.28, 0.7, 0], Z90).cyl(0.11, 0.11, 0.4, '#5aa85e', [0.46, 0.9, 0]).ball(0.12, '#ff7a9a', [0, 1.52, 0])
  else if (id === 'toy') bush.ball(0.5, '#4fc07a', [0, 0.45, 0], undefined, 12).ball(0.34, '#5fd08a', [0.3, 0.75, 0.1], undefined, 10).ball(0.3, '#3fa868', [-0.3, 0.7, -0.1], undefined, 10)
  else for (let k = 0; k < 3; k++) bush.cone(0.62 - k * 0.15, 0.7, id === 'snow' ? (k ? '#e8f2fc' : '#3f7a6a') : ['#3f8a45', '#4c9c50', '#5cb05c'][k], [0, 0.45 + k * 0.38, 0], undefined, 8)
  if (bushes.length) g.add(scatter(bush.build(), vc, bushes))

  // Cảnh nền quanh khay
  const o = new Builder()
  const outM = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: id === 'toy' ? '#9a5a4a' : t.g1, roughness: 1 }))
  outM.position.y = -3.2; outM.receiveShadow = true
  g.add(outM)
  const ring: { x: number; y: number; z: number; r: number; s: number }[] = []
  for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = 1 + r() * 1.3, x = Math.cos(a) * (HX + 6) * d, z = Math.sin(a) * (HZ + 7) * d; if (z < HZ + 3 || Math.abs(x) > HX) ring.push({ x, y: -3.2, z, r: r() * 6, s: 0.8 + r() * 1.4 }) }
  if (id === 'toy') {
    // Đồ chơi khổng lồ trong phòng ngủ
    for (const [x, z, c, s] of [[-28, -14, '#e8402f', 7], [27, -16, '#ffd23f', 6], [31, 4, '#2f7fc2', 5], [-31, 6, '#22b06a', 5]] as const) o.bevel(s, s, s, 0.5, c, [x, s / 2 - 3.2, z], [0, x * 0.1, 0]).bevel(s * 0.7, s * 0.7, s + 0.2, 0.1, '#fff4dc', [x, s / 2 - 3.2, z], [0, x * 0.1, 0])
    for (let i = 0; i < 6; i++) o.cyl(0.6, 0.6, 15, ['#ffb61e', '#ff4b3e', '#22b06a', '#2f8cff', '#b06cf0', '#ff7ab0'][i], [-12 + i * 5, -2.6, -20 - (i % 2) * 2], [0, 0.4 + i * 0.35, Math.PI / 2], 6)
    o.ball(5, '#ff8a3a', [14, 1.8, -25]).torus(5.02, 0.18, '#fff4dc', [14, 1.8, -25], [0.4, 0.5, 0]).box(120, 34, 1, '#7a4a6a', [0, 10, -44]).box(120, 3, 1.6, '#fff4dc', [0, -2, -43.6])
  } else {
    const tree = new Builder()
    if (id === 'desert') tree.cyl(0.5, 0.6, 4, '#4f9a54', [0, 2, 0], undefined, 10).ball(0.5, '#4f9a54', [0, 4, 0]).cyl(0.28, 0.28, 1, '#4f9a54', [0.8, 2.2, 0], Z90).cyl(0.28, 0.28, 1.4, '#5aa85e', [1.3, 2.8, 0]).ball(0.28, '#5aa85e', [1.3, 3.5, 0])
    else { tree.cyl(0.25, 0.4, 1.4, '#6a4630', [0, 0.7, 0]); for (let k = 0; k < 3; k++) tree.cone(1.7 - k * 0.42, 2, id === 'snow' ? (k ? '#e4eefa' : '#3a6a68') : ['#3a7f42', '#48934c', '#5aa85a'][k], [0, 2.1 + k * 1.2, 0], undefined, 8) }
    g.add(scatter(tree.build(), vc, ring))
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, d = 75 + r() * 25, h = 12 + r() * 18; o.cone(16 + r() * 10, h, id === 'desert' ? '#c98450' : id === 'snow' ? '#a8bce4' : '#5a8a6a', [Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d], [0, r() * 3, 0], id === 'desert' ? 5 : 7); if (id === 'snow') o.cone(6, h * 0.35, '#ffffff', [Math.cos(a) * d, h * 0.84 - 4, Math.sin(a) * d], undefined, 7) }
  }
  g.add(mesh(o.build(), vc))
  return g
}
const Z90: [number, number, number] = [0, 0, Math.PI / 2]

interface TV { g: THREE.Group; body: THREE.Group; tur: THREE.Group; head?: THREE.Object3D; bubble: THREE.Mesh; bar: HTMLElement; rec: number; lx: number; lz: number; trail: number; k: string }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<TankGame> {
  const stage = new Stage(el, { maxDpr: 1.75 })
  const { scene } = stage
  const mode = ctx.options.mode
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.6), sun = new THREE.DirectionalLight('#fff', 3)
  sun.position.set(-16, 30, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 20, bottom: -20, near: 5, far: 70 })
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04
  scene.add(hemi, sun)
  let land: THREE.Group | null = null, mapNow = '', roundNow = -1
  const brickM = paint({ roughness: 0.8 })
  let bricks: THREE.InstancedMesh | null = null, bidx = new Map<number, number>()
  const vc = paint({ roughness: 0.42 }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1)

  // Vết xích trên đất
  const NT = 700
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a2418', transparent: true, opacity: 0.28, depthWrite: false }), NT)
  marks.frustumCulled = false; marks.renderOrder = 1
  let mk = 0
  const wipe = () => { M.makeScale(0, 0, 0); for (let i = 0; i < NT; i++) marks.setMatrixAt(i, M); marks.instanceMatrix.needsUpdate = true }
  wipe()
  scene.add(marks)
  const scorch: THREE.Mesh[] = []
  const scG = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), scM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 6, 64, 64, 62); q.addColorStop(0, 'rgba(20,10,14,.75)'); q.addColorStop(0.6, 'rgba(20,10,14,.4)'); q.addColorStop(1, 'rgba(20,10,14,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) }) })

  const shellG = new Builder().cyl(0.13, 0.13, 0.34, '#fff4dc', [0, 0, 0], [Math.PI / 2, 0, 0], 12).ball(0.13, '#ffb61e', [0, 0, 0.17], [1, 1, 1.5], 12).build()
  const shells = new THREE.InstancedMesh(shellG, paint({ roughness: 0.3, emissive: '#8a4a10', emissiveIntensity: 0.5 }), 90)
  shells.castShadow = true; shells.frustumCulled = false
  scene.add(shells)
  const mineG = new Builder().cyl(0.42, 0.5, 0.22, '#ffd23f', [0, 0.11, 0], undefined, 20).cyl(0.2, 0.2, 0.12, '#2a2636', [0, 0.26, 0]).build()
  const mines = new Map<number, { m: THREE.Mesh; l: THREE.Mesh }>(), drops = new Map<number, THREE.Group>()
  const buffG = Object.fromEntries((Object.keys(BUFF) as Buff[]).map((k) => [k, buffGeo(k)])) as Record<Buff, THREE.BufferGeometry>
  const boxM = new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.24, roughness: 0.05, clearcoat: 1, depthWrite: false })
  const boxG = new THREE.SphereGeometry(0.72, 20, 14)
  const bubG = new THREE.SphereGeometry(1.35, 20, 14), bubM = new THREE.MeshBasicMaterial({ color: '#7ac0ff', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })
  const redM = new THREE.MeshBasicMaterial({ color: '#ff3a4a', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })
  const zone = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), redM); m.position.y = 0.06; m.renderOrder = 2; scene.add(m); return m })

  // Vòng báo chỗ đạn cối rơi
  const bombs = new Map<number, THREE.Group>(), bombG = new Builder().ball(0.28, '#2a2636', [0, 0, 0], undefined, 14).torus(0.28, 0.06, '#ff4b3e').build()
  const aimG = new THREE.RingGeometry(1.7, 1.9, 40).rotateX(-Math.PI / 2), aimD = new THREE.CircleGeometry(1.7, 32).rotateX(-Math.PI / 2), aimM = new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.5, depthWrite: false })

  const fx = new Particles(1600)
  scene.add(fx.points)
  const flash = new THREE.PointLight('#ffb050', 0, 14, 1.6)
  scene.add(flash)

  const hud = document.createElement('div')
  hud.className = 'tk-hud'
  hud.innerHTML = '<div class="tk-top"></div><div class="tk-big"></div><div class="tk-sub"></div>'
  stage.hud.append(hud)
  const $ = (q: string) => hud.querySelector(q) as HTMLElement
  const P = new Map(ctx.players.map((p) => [p.id, p]))
  const tanks = new Map<string, TV>()
  const colorOf = (t: Tank) => (t.k !== 'hero' ? FOE[t.k] : mode === 'team' ? TEAM[t.team] : P.get(t.id)!.color)
  const make = (t: Tank): TV => {
    const g = new THREE.Group(), body = new THREE.Group(), tur = new THREE.Group(), c = colorOf(t), p = P.get(t.id), s = KIND[t.k].r > 1.2 ? 1.9 : t.k === 'heavy' || t.k === 'split' ? 1.15 : t.k === 'bit' ? 0.7 : 1
    const hm = mesh(hull(c, t.k), vc), tm = mesh(turret(c, t.k), vc)
    tur.position.y = 0.86; tur.add(tm); body.add(hm, tur); body.scale.setScalar(s)
    let head: THREE.Object3D | undefined
    if (p) { head = mesh(headGeo(p.slot, p.color), vc); head.scale.setScalar(0.86); head.position.set(0, 0.32, -0.08); tur.add(head); const nm = label(p.name, p.color, 0.85); nm.position.y = 2.75; g.add(nm) }
    const bubble = new THREE.Mesh(bubG, bubM); bubble.position.y = 0.7
    const bs = blobShadow(1.2 * s); bs.position.y = 0.03
    g.add(body, bubble, bs)
    scene.add(g)
    const bar = document.createElement('div'); bar.className = 'tk-hp'; stage.hud.append(bar)
    return { g, body, tur, head, bubble, bar, rec: 0, lx: t.x, lz: t.z, trail: 0, k: '' }
  }
  const drop1 = (t: TV) => { scene.remove(t.g); t.g.traverse((o: any) => { if (o.isMesh && o.geometry !== bubG) o.geometry.dispose() }); t.bar.remove() }

  const setMap = (id: MapId) => {
    if (land) { scene.remove(land); land.traverse((o: any) => { o.geometry?.dispose(); o.material?.map?.dispose?.(); o.material?.dispose?.(); o.dispose?.() }) }
    if (bricks) { scene.remove(bricks); bricks.geometry.dispose(); bricks.dispose() }
    const t = TH[id]
    land = world(id); scene.add(land)
    scene.fog = new THREE.Fog(t.fog, 60, 170)
    hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = 1.7
    sun.color.set(t.sun); sun.intensity = t.k
    // Khối gạch vỡ được
    const b = new Builder(), [c1, c2] = [t.brick, t.brick2]
    if (id === 'toy') { b.bevel(1.9, 0.9, 1.9, 0.08, c1, [0, 0.46, 0]).bevel(1.9, 0.62, 1.9, 0.08, c2, [0, 1.22, 0]); for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) b.cyl(0.26, 0.26, 0.18, c2, [x, 1.6, z], undefined, 14) }
    else { b.box(1.86, 1.4, 1.86, c2, [0, 0.7, 0]); for (let y = 0; y < 4; y++) for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { const o = (y % 2 ? 0.25 : -0.25) + i - 0.5; b.box(0.84, 0.29, 0.12, c1, [clamp(o * 0.96, -0.52, 0.52), 0.19 + y * 0.35, s * 0.93]).box(0.12, 0.29, 0.84, c1, [s * 0.93, 0.19 + y * 0.35, clamp(o * 0.96, -0.52, 0.52)]) } b.box(1.95, 0.14, 1.95, id === 'snow' ? '#ffffff' : new THREE.Color(c1).multiplyScalar(0.85), [0, 1.44, 0]) }
    const at: number[] = []
    MAPS[id].forEach((r, j) => [...r].forEach((c, i) => { if (c === 'o') at.push(j * COLS + i) }))
    bidx = new Map(at.map((w, i) => [w, i]))
    bricks = new THREE.InstancedMesh(b.build(), brickM, Math.max(1, at.length))
    bricks.castShadow = bricks.receiveShadow = true; bricks.frustumCulled = false
    scene.add(bricks)
  }
  const cam = new THREE.PerspectiveCamera(32, 1, 1, 400)
  const reader = new EventReader()
  let time = 0, shake = 0, topKey = '', bigKey = '', goneN = -1, flashT = 0
  const wob = new Map<number, number>()
  const debris = (x: number, z: number, c: string, n: number, y = 0.8) => fx.emit({ x, y, z, n, spread: 7, vy: 6, color: c, size: 0.38, life: 0.9, gravity: 20, glow: 0 })

  return {
    render(s, dt) {
      time += dt
      if (s.map !== mapNow) { mapNow = s.map; setMap(s.map); goneN = -1; playMusic('race') }
      if (s.round !== roundNow || s.phase === 'ready' && s.t < 0.2) { if (s.round !== roundNow) { roundNow = s.round; wipe(); for (const m of scorch) scene.remove(m); scorch.length = 0; for (const [k, t] of tanks) { drop1(t); tanks.delete(k) } } }
      const th = TH[s.map]
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, z = e.z ?? 0
        switch (e.k) {
          case 'go': sfx('go'); break
          case 'fire': { sfx(e.b === 'rocket' ? 'launch' : 'pistol', 0.7); const a = e.a as number; fx.emit({ x, y: 1, z, vx: Math.sin(a) * 4, vz: Math.cos(a) * 4, n: 7, spread: 1.6, color: '#ffd27a', size: 0.5, grow: 0.8, life: 0.22, glow: 1 }); fx.emit({ x, y: 1, z, n: 5, spread: 1.2, vy: 1, color: '#e8e0d8', size: 0.5, grow: 1.4, life: 0.6 }); let b: TV | null = null, bd = 9; for (const t of tanks.values()) { const d = Math.hypot(t.g.position.x - x, t.g.position.z - z); if (d < bd) { bd = d; b = t } } if (b) b.rec = 1; break }
          case 'ping': sfx('empty', 0.5); fx.emit({ x, y: 1, z, n: 8, spread: 4, color: '#ffe6a0', size: 0.2, life: 0.3, glow: 1 }); break
          case 'puff': fx.emit({ x, y: 1, z, n: 7, spread: 2.2, vy: 1, color: '#d8d0c8', size: 0.45, grow: 1.4, life: 0.5 }); break
          case 'crack': wob.set(e.a as number, 1); debris(x, z, th.brick, 6); sfx('hit', 0.35); break
          case 'break': debris(x, z, th.brick, 26); debris(x, z, th.brick2, 12); fx.emit({ x, y: 0.8, z, n: 10, spread: 3, color: '#cfc0b0', size: 0.9, grow: 1.6, life: 0.8 }); sfx('boom', 0.4); break
          case 'boom': { const r = e.a as number; fx.boom(x, 0.9, z, r * 0.55); shake = Math.max(shake, 0.5); flash.position.set(x, 2, z); flashT = 1; sfx('boom', 0.9); const m = new THREE.Mesh(scG, scM); m.position.set(x, 0.025 + scorch.length * 0.0004, z); m.scale.setScalar(r * 0.85); scene.add(m); scorch.push(m); if (scorch.length > 24) scene.remove(scorch.shift()!); break }
          case 'hit': shake = Math.max(shake, 0.2); sfx('hit', 0.9); debris(x, z, '#ffd27a', 14, 1); break
          case 'block': sfx('shield'); fx.emit({ x, y: 1, z, n: 26, spread: 5, color: '#7ac0ff', size: 0.35, life: 0.5, glow: 1 }); break
          case 'die': { fx.boom(x, 0.9, z, 1.2); const t = tanks.get(e.a as string); debris(x, z, '#2a2636', 16, 1); debris(x, z, t ? '#' + new THREE.Color(P.get(e.a as string)?.color ?? '#8a8a9a').getHexString() : '#8a8a9a', 22, 1); shake = Math.max(shake, 0.45); flash.position.set(x, 2, z); flashT = 1; sfx('boom', 0.8); break }
          case 'take': sfx('pickup'); fx.emit({ x, y: 1, z, n: 18, spread: 3, vy: 3, color: '#ffe27a', size: 0.28, life: 0.6, glow: 1 }); break
          case 'lay': sfx('shell', 0.8); break
          case 'lob': sfx('launch', 0.6); fx.emit({ x, y: 1.8, z, vy: 6, n: 10, spread: 1.4, color: '#d8d0c8', size: 0.5, grow: 1.2, life: 0.6 }); break
          case 'mend': sfx('heal', 0.4); fx.emit({ x, y: 1.2, z, n: 12, spread: 1.6, vy: 2.4, color: '#5af08a', size: 0.3, life: 0.7, glow: 1 }); break
          case 'hatch': sfx('spin', 0.6); fx.emit({ x, y: 1, z, n: 18, spread: 4, color: '#ffcf5a', size: 0.4, life: 0.5 }); break
          case 'shop': sfx('pickup'); break
          case 'win': sfx('win'); break
          case 'fail': sfx('lose'); break
        }
      })

      if (s.gone.length !== goneN || wob.size) {
        goneN = s.gone.length
        for (const [w, i] of bidx) { const k = wob.get(w) ?? 0; const sc = s.gone.includes(w) ? 0 : 1; V.set(cx(w % COLS) + Math.sin(time * 70) * k * 0.08, 0, cz(Math.floor(w / COLS))); bricks!.setMatrixAt(i, M.compose(V, Q.identity(), ONE.clone().multiplyScalar(sc))) }
        bricks!.instanceMatrix.needsUpdate = true
        for (const [w, k] of wob) k - dt * 5 <= 0 ? wob.delete(w) : wob.set(w, k - dt * 5)
      }

      // Máy quay: vừa khít sân theo mọi tỉ lệ màn hình
      const asp = stage.W / stage.H, dist = Math.max((HX + 1.4) / asp, HZ * 0.86 + 1.4) / Math.tan((cam.fov * Math.PI) / 360) + 6
      shake = Math.max(0, shake - dt * 1.8)
      const sh = shake * shake * 1.6
      cam.position.set((Math.random() - 0.5) * sh, Math.sin(1.02) * dist, Math.cos(1.02) * dist + 0.6 + (Math.random() - 0.5) * sh)
      cam.lookAt(0, 0, 0.5)
      cam.aspect = asp; cam.updateMatrixWorld(); cam.updateProjectionMatrix()

      let markDirty = false
      for (const t of s.tanks) {
        let v = tanks.get(t.id)
        if (!v) tanks.set(t.id, (v = make(t)))
        const up = t.hp > 0
        v.g.visible = up; v.bar.style.display = up && s.phase !== 'over' ? '' : 'none'
        if (!up) continue
        const mvd = Math.hypot(t.x - v.lx, t.z - v.lz)
        v.g.position.set(t.x, 0, t.z)
        v.rec = Math.max(0, v.rec - dt * 5)
        v.body.rotation.set(Math.cos(t.t - t.h) * -v.rec * 0.09 + Math.sin(time * 22) * Math.min(0.012, mvd * 0.3), t.h, Math.sin(t.t - t.h) * v.rec * 0.09)
        v.tur.rotation.y = t.t - t.h
        v.tur.children[0].position.z = -v.rec * 0.16
        if (v.head) { v.head.rotation.y = lerpAngle(v.head.rotation.y, Math.sin(time * 1.3 + t.x) * 0.2, 0.1); v.head.position.y = 0.32 + Math.abs(Math.sin(time * 9)) * Math.min(0.05, mvd) }
        v.bubble.visible = t.sh; if (t.sh) v.bubble.scale.setScalar(KIND[t.k].r / 0.78 * (1 + Math.sin(time * 5) * 0.03))
        v.body.visible = (!t.inv || Math.sin(time * 34) > -0.3) && !t.hid
        // Xe tàng hình chỉ lộ bụi và làn hơi mờ
        v.bar.style.display = t.hid ? 'none' : ''; v.g.children[v.g.children.length - 1].visible = !t.hid
        if (t.hid && Math.random() < dt * 14) fx.emit({ x: t.x, y: 0.4, z: t.z, n: 1, spread: 0.8, vy: 0.7, color: '#a8b4ff', size: 0.3, grow: 0.8, life: 0.7, glow: 0.6 })
        v.trail += mvd
        if (v.trail > 0.24 && mvd < 2) { v.trail = 0; Q.setFromAxisAngle(V.set(0, 1, 0), t.h); for (const d of [-0.62, 0.62]) { const w = d * (KIND[t.k].r / 0.78); M.compose(V.set(t.x + Math.cos(t.h) * w, 0.02, t.z - Math.sin(t.h) * w), Q, ONE); marks.setMatrixAt(mk = (mk + 1) % NT, M) } markDirty = true; if (Math.random() < 0.35) fx.emit({ x: t.x, y: 0.15, z: t.z, n: 1, spread: 0.7, vy: 0.5, color: th.g2, size: 0.5, grow: 1.6, life: 0.6 }) }
        if (t.b === 'speed') fx.emit({ x: t.x - Math.sin(t.h) * 0.9, y: 0.5, z: t.z - Math.cos(t.h) * 0.9, n: 1, spread: 0.6, color: '#ffb040', size: 0.4, life: 0.3, glow: 1 })
        if (t.hp === 1 && t.max > 1 && Math.random() < dt * 9) fx.emit({ x: t.x, y: 1.2, z: t.z, n: 1, spread: 0.4, vy: 1.6, color: '#3a3440', size: 0.5, grow: 1.5, life: 1 })
        v.lx = t.x; v.lz = t.z
        const k = `${t.hp}/${t.max}${t.b}${getLang()}`
        if (k !== v.k) { v.k = k; v.bar.innerHTML = (t.max > 6 ? `<u style="--v:${(t.hp / t.max) * 100}%"></u>` : `<span>${Array.from({ length: t.max }, (_, i) => `<i class="${i < t.hp ? '' : 'off'}"></i>`).join('')}</span>`) + (t.b ? `<em>${tr(BUFF[t.b])}</em>` : '') }
        V.set(t.x, KIND[t.k].r > 1.2 ? 3 : 0.2, t.z + (KIND[t.k].r > 1.2 ? 0 : 1.35)).project(cam)
        v.bar.style.transform = `translate(${((V.x + 1) / 2) * stage.W}px, ${((1 - V.y) / 2) * stage.H}px) translate(-50%, -20%)`
      }
      for (const [id, v] of tanks) if (!s.tanks.some((t) => t.id === id)) { drop1(v); tanks.delete(id) }
      if (markDirty) marks.instanceMatrix.needsUpdate = true

      let n = 0
      for (const q of s.shells) {
        if (n >= 90) break
        Q.setFromAxisAngle(V.set(0, 1, 0), q.h)
        shells.setMatrixAt(n++, M.compose(V.set(q.x, 1, q.z), Q, ONE.clone().multiplyScalar(q.k === 'rocket' ? 1.7 : 1.15)))
        if (Math.random() < 0.6) fx.emit({ x: q.x, y: 1, z: q.z, n: 1, spread: 0.2, color: q.k === 'rocket' ? '#ff8a3a' : q.k === 'rico' ? '#5fe0d0' : '#f4ece0', size: q.k === 'rocket' ? 0.55 : 0.24, grow: 0.6, life: q.k === 'rocket' ? 0.45 : 0.28, glow: q.k === 'n' ? 0.1 : 0.9 })
      }
      shells.count = n; shells.instanceMatrix.needsUpdate = true

      for (const m of s.mines) {
        let q = mines.get(m.id)
        if (!q) { const a = mesh(mineG, vc), l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3a2a' })); l.position.y = 0.36; a.add(l); a.position.set(m.x, 0, m.z); scene.add(a); mines.set(m.id, (q = { m: a, l })) }
        ;(q.l.material as THREE.MeshBasicMaterial).color.set(Math.sin(time * (m.t < 2.5 ? 26 : 6)) > 0 ? '#ff5a3a' : '#5a1410')
      }
      for (const [id, q] of mines) if (!s.mines.some((m) => m.id === id)) { scene.remove(q.m); q.l.geometry.dispose(); mines.delete(id) }
      for (const d of s.drops) {
        let g = drops.get(d.id)
        if (!g) { g = new THREE.Group(); const sp = new THREE.Mesh(boxG, boxM); g.add(mesh(buffG[d.k], vc), sp, blobShadow(0.7)); g.children[2].position.y = -0.85; g.position.set(d.x, 0.9, d.z); scene.add(g); drops.set(d.id, g) }
        g.children[0].rotation.y = time * 1.8; g.children[0].position.y = Math.sin(time * 2.4) * 0.06
      }
      for (const [id, g] of drops) if (!s.drops.some((d) => d.id === id)) { scene.remove(g); drops.delete(id) }

      for (const b of s.bombs) {
        let g = bombs.get(b.id)
        if (!g) { g = new THREE.Group(); const r = new THREE.Mesh(aimG, aimM), d = new THREE.Mesh(aimD, aimM), m = mesh(bombG, vc); r.position.y = d.position.y = 0.07; r.renderOrder = d.renderOrder = 2; g.add(r, d, m); g.position.set(b.x, 0, b.z); g.userData.T = b.t; scene.add(g); bombs.set(b.id, g) }
        const p = clamp(1 - b.t / g.userData.T, 0, 1), m = g.children[2]
        g.children[1].scale.setScalar(Math.max(0.01, p))
        m.position.set((b.sx - b.x) * (1 - p), 1 + Math.sin(p * Math.PI) * 7, (b.sz - b.z) * (1 - p)); m.rotation.x = p * 9
      }
      for (const [id, g] of bombs) if (!s.bombs.some((b) => b.id === id)) { scene.remove(g); bombs.delete(id) }

      const [rx, rz] = [HX - s.ring * (HX - 4), HZ - s.ring * (HZ - 4)]
      zone.forEach((m) => (m.visible = s.ring > 0))
      if (s.ring > 0) { redM.opacity = 0.26 + Math.sin(time * 5) * 0.08; zone[0].scale.set(HX - rx, 1, HZ * 2); zone[0].position.x = -(HX + rx) / 2; zone[1].scale.copy(zone[0].scale); zone[1].position.x = (HX + rx) / 2; zone[2].scale.set(rx * 2, 1, HZ - rz); zone[2].position.z = -(HZ + rz) / 2; zone[3].scale.copy(zone[2].scale); zone[3].position.z = (HZ + rz) / 2 }
      flashT = damp(flashT, 0, 9, dt); flash.intensity = flashT * 160
      fx.update(dt)

      const tk = JSON.stringify([s.wins, s.round, s.lives, s.left, s.kills, s.tanks.map((t) => t.hp > 0), getLang()])
      if (tk !== topKey) {
        topKey = tk
        const stars = (w: number) => `<s>${Array.from({ length: s.need }, (_, i) => `<i class="${i < w ? 'on' : ''}"></i>`).join('')}</s>`
        const alive = (id: string) => s.tanks.find((t) => t.id === id && t.hp > 0)
        $('.tk-top').innerHTML = s.mode === 'coop'
          ? `<div class="tk-c"><b>${tr('Ải {0}/{1}', Math.max(1, s.round), s.need)}</b><span>${tr('Còn {0} xe địch', s.left)}</span><span>${tr('Còn {0} lượt', s.lives)}</span></div>`
          : s.mode === 'team' ? [0, 1].map((t) => `<div class="tk-c" style="--c:${TEAM[t]}"><b>${tr(t ? 'Đội Xanh' : 'Đội Đỏ')}</b>${stars(s.wins[t])}</div>`).join('')
          : ctx.players.map((p, i) => `<div class="tk-c ${alive(p.id) ? '' : 'out'}" style="--c:${p.color}"><b data-n="${i}"></b>${stars(s.wins[i])}</div>`).join('')
        hud.querySelectorAll<HTMLElement>('[data-n]').forEach((e) => (e.textContent = ctx.players[Number(e.dataset.n)].name))
      }
      const cd = Math.ceil(3 - s.t)
      const big = s.phase === 'ready' ? tr(s.note) : s.phase === 'end' || s.phase === 'shop' ? tr(s.note) : s.phase === 'play' && s.t < 0.8 ? tr('Bắn!') : s.ring > 0 && s.ring < 0.06 ? tr('Sân đang thu hẹp!') : ''
      const sub = s.phase === 'ready' ? String(cd) : s.phase === 'shop' ? tr('Còn {0} người đang chọn', s.wait) : ''
      if (big + sub !== bigKey) { if (sub && bigKey && s.phase === 'ready') sfx('tick', 0.7); bigKey = big + sub; $('.tk-big').textContent = big; $('.tk-sub').textContent = sub; hud.classList.toggle('shop', s.phase === 'shop') }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => stage.resize(),
    dispose: () => stage.dispose(),
  }
}
