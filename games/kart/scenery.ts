import { clamp, rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Track } from './track'

type P = { x: number; y: number; z: number; s?: number; r?: number }
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Dải mặt đường nằm giữa hai mép lat a..b. */
function ribbon(T: Track, a: number, b: number, lift: number, vScale: number) {
  const N = T.pts.length
  const pos: number[] = [], uv: number[] = [], ix: number[] = []
  for (let i = 0; i <= N; i++) {
    const p = T.pts[i % N]
    pos.push(p.x + p.nx * a, p.y + lift, p.z + p.nz * a, p.x + p.nx * b, p.y + lift, p.z + p.nz * b)
    uv.push(0, (i * 2) / vScale, 1, (i * 2) / vScale)
    if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  // Bảo đảm mặt ngửa lên trên bất kể đường quay chiều nào.
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals() }
  return g
}

export function buildWorld(scene: THREE.Scene, T: Track) {
  const th = T.theme
  const R = rng(T.id.length * 977 + 5)
  scene.add(sky(...th.sky, th.night))
  scene.fog = new THREE.Fog(th.fog, th.night ? 50 : 110, th.fogFar)
  scene.add(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]))
  const sun = new THREE.DirectionalLight(th.sun, th.sunI)
  sun.position.set(110, 170, -70)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const c = sun.shadow.camera
  c.left = c.bottom = -190; c.right = c.top = 190; c.near = 10; c.far = 480
  sun.shadow.bias = -0.0012
  sun.shadow.normalBias = 0.6
  scene.add(sun)

  const near = (x: number, z: number) => {
    let d = Infinity, y = 0, wy = 0, w = 0
    for (let i = 0; i < T.pts.length; i += 3) {
      const p = T.pts[i]
      const q = (p.x - x) ** 2 + (p.z - z) ** 2
      if (q < d) { d = q; y = p.y }
      const k = 1 / (q * q + 40)
      wy += p.y * k; w += k
    }
    d = Math.sqrt(d)
    return { d, y: y + (wy / w - y) * smooth(T.wall, T.wall + 20, d) }
  }
  const wave = (x: number, z: number) => Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027) * 4 + Math.sin(x * 0.083) * Math.sin(z * 0.071 + 2) * 1.6
  const height = (x: number, z: number) => {
    const n = near(x, z)
    const far = smooth(T.wall + 3, T.wall + 45, n.d)
    const rim = smooth(140, 230, Math.hypot(x, z))
    const wild = th.props === 'palm' ? wave(x, z) - rim * 14 + 1 : th.props === 'desert' || th.props === 'snow' ? wave(x, z) * 1.2 + rim * 26 : th.props === 'lava' ? wave(x, z) * 1.9 - 3.4 + rim * 34 : -0.6
    return { d: n.d, y: (n.y - 0.7) * (1 - far) + wild * far }
  }

  // Địa hình
  const S = 560, G = 112
  const tg = new THREE.PlaneGeometry(S, S, G, G).rotateX(-Math.PI / 2)
  const pa = tg.attributes.position
  const col = new Float32Array(pa.count * 3)
  const c1 = new THREE.Color(th.ground), c2 = new THREE.Color(th.ground2), cc = new THREE.Color()
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), z = pa.getZ(i)
    const h = height(x, z)
    pa.setY(i, h.y)
    const t = th.props === 'palm' ? smooth(1.2, -1.2, h.y) || (1 - smooth(-1.2, 1.4, h.y)) : clamp(0.5 + wave(x * 2.3, z * 2.1) * 0.12, 0, 1)
    cc.copy(c1).lerp(c2, t).offsetHSL(0, 0, (R() - 0.5) * 0.025)
    col.set([cc.r, cc.g, cc.b], i * 3)
  }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3))
  tg.computeVertexNormals()
  const ground = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
  ground.receiveShadow = true
  scene.add(ground)

  // Mặt đường
  const roadTex = canvasTex(256, 512, (g) => {
    g.fillStyle = th.road
    g.fillRect(0, 0, 256, 512)
    for (let i = 0; i < 5200; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.07)'; g.fillRect(R() * 256, R() * 512, 2 + R() * 2, 2 + R() * 3) }
    g.fillStyle = 'rgba(255,244,220,.9)'
    g.fillRect(6, 0, 7, 512); g.fillRect(243, 0, 7, 512)
    g.fillStyle = 'rgba(255,244,220,.75)'
    g.fillRect(124, 40, 8, 180); g.fillRect(124, 296, 8, 180)
  }, true)
  const road = new THREE.Mesh(ribbon(T, -T.half, T.half, 0, 18), new THREE.MeshStandardMaterial({ map: roadTex, roughness: th.night ? 0.42 : 0.9, metalness: th.night ? 0.25 : 0 }))
  road.receiveShadow = true
  scene.add(road)
  const curbTex = canvasTex(8, 64, (g) => { g.fillStyle = th.curb[0]; g.fillRect(0, 0, 8, 32); g.fillStyle = th.curb[1]; g.fillRect(0, 32, 8, 32) }, true)
  const curbM = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7, emissive: th.night ? '#ffffff' : '#000000', emissiveMap: th.night ? curbTex : null, emissiveIntensity: 0.35 })
  const sideM = new THREE.MeshStandardMaterial({ color: th.ground, roughness: 1 })
  for (const s of [-1, 1]) {
    const e = (a: number, b: number) => (s > 0 ? [a, b] : [-b, -a]) as [number, number]
    const k = new THREE.Mesh(ribbon(T, ...e(T.half, T.half + 0.9), 0.05, 5), curbM)
    const d = new THREE.Mesh(ribbon(T, ...e(T.half + 0.9, T.wall + 2.5), -0.06, 10), sideM)
    k.receiveShadow = d.receiveShadow = true
    scene.add(k, d)
  }

  // Rào chắn
  const blocks: [P[], P[]] = [[], []]
  T.pts.forEach((p, i) => { if (i % 2 === 0) for (const s of [-1, 1]) blocks[(i / 2) % 2].push({ x: p.x + p.nx * s * (T.wall + 0.4), y: p.y + 0.45, z: p.z + p.nz * s * (T.wall + 0.4), r: Math.atan2(p.tx, p.tz) }) })
  blocks.forEach((l, i) => scene.add(scatter(new Builder().bevel(0.7, 1, 3.9, 0.14, th.wall[i]).build(), paint(th.night ? { emissive: th.wall[i], emissiveIntensity: 0.55 } : {}), l)))

  // Cổng xuất phát
  const st = T.pts[0]
  const gate = new THREE.Group()
  const gb = new Builder()
  for (const s of [-1, 1]) gb.bevel(1.1, 8, 1.1, 0.15, '#ff4b3e', [s * (T.half + 1.8), 4, 0]).bevel(1.9, 0.8, 1.9, 0.15, '#fff4dc', [s * (T.half + 1.8), 0.4, 0])
  gate.add(mesh(gb.build(), paint()))
  const ban = canvasTex(1024, 160, (g) => {
    for (let i = 0; i < 32; i++) for (let j = 0; j < 5; j++) { g.fillStyle = (i + j) % 2 ? '#1b1530' : '#fff4dc'; g.fillRect(i * 32, j * 32, 32, 32) }
    g.fillStyle = '#ffb61e'; g.fillRect(180, 14, 664, 132)
    g.fillStyle = '#1b1530'; g.font = "800 104px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ARCADE LAN', 512, 88)
  })
  const bm = new THREE.MeshStandardMaterial({ map: ban, emissive: '#ffffff', emissiveMap: ban, emissiveIntensity: th.night ? 0.7 : 0.15 })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(T.half * 2 + 4.6, 2.7), bm)
  face.position.set(0, 7.2, -0.6); face.rotation.y = Math.PI
  const face2 = face.clone(); face2.rotation.y = 0; face2.position.z = 0.6
  gate.add(face, face2)
  gate.position.set(st.x, st.y, st.z)
  gate.rotation.y = Math.atan2(st.tx, st.tz)
  scene.add(gate)
  const chk = canvasTex(256, 32, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#1b1530' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16) } })
  const line = new THREE.Mesh(new THREE.PlaneGeometry(T.half * 2, 1.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chk, polygonOffset: true, polygonOffsetFactor: -3 }))
  line.position.set(st.x, st.y + 0.03, st.z)
  line.rotation.y = gate.rotation.y
  scene.add(line)

  // Tấm tăng tốc
  const arrow = canvasTex(128, 128, (g) => { g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff2a8'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(14, 48 + k * 38); g.lineTo(64, 12 + k * 38); g.lineTo(114, 48 + k * 38); g.lineTo(114, 64 + k * 38); g.lineTo(64, 28 + k * 38); g.lineTo(14, 64 + k * 38); g.fill() } })
  for (const p of T.pads) {
    const q = T.pts[p.i]
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: arrow, polygonOffset: true, polygonOffsetFactor: -4 }))
    m.position.set(q.x + q.nx * p.lat, q.y + 0.05, q.z + q.nz * p.lat)
    m.rotation.set(-Math.atan2(T.pts[(p.i + 1) % T.pts.length].y - q.y, 2), Math.atan2(q.tx, q.tz), 0, 'YXZ')
    scene.add(m)
  }

  // Cảnh vật
  const spots = (n: number, min: number, max: number, spread = 250) => {
    const o: (P & { d: number })[] = []
    for (let k = 0; k < n * 14 && o.length < n; k++) {
      const x = (R() - 0.5) * 2 * spread, z = (R() - 0.5) * 2 * spread
      const h = height(x, z)
      if (h.d < min || h.d > max || (th.props === 'palm' && h.y < -0.6)) continue
      o.push({ x, y: h.y - 0.1, z, r: R() * 6.28, s: 0.8 + R() * 0.6, d: h.d })
    }
    return o
  }
  if (th.props === 'palm') {
    const b = new Builder()
    for (let i = 0; i < 6; i++) b.cyl(0.24 - i * 0.015, 0.3 - i * 0.015, 1.15, i % 2 ? '#a8733f' : '#8f5f33', [Math.sin(i * 0.22) * i * 0.17, 0.5 + i * 1.05, 0], [0, 0, -i * 0.055], 8)
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; for (let k = 0; k < 3; k++) b.box(1.15, 0.07, 0.75 - k * 0.2, k % 2 ? '#2f9e47' : '#3cb553', [0.95 + Math.cos(a) * (0.6 + k * 0.95), 6.75 - k * k * 0.26, Math.sin(a) * (0.6 + k * 0.95)], [0, -a, -0.12 - k * 0.32]) }
    for (const a of [0, 2, 4]) b.ball(0.24, '#6b4423', [0.95 + Math.cos(a) * 0.35, 6.4, Math.sin(a) * 0.35], undefined, 8)
    scene.add(scatter(b.build(), paint({ side: THREE.DoubleSide }), spots(150, 16, 80)))
    scene.add(scatter(new Builder().ball(1.3, '#36a046', [0, 0.5, 0], [1.2, 0.8, 1], 9).ball(0.9, '#4fc05a', [1, 0.4, 0.3], undefined, 8).ball(0.16, '#ff7fb8', [0.3, 1.4, 0.8], undefined, 6).ball(0.16, '#ffb61e', [-0.7, 1.1, 0.8], undefined, 6).build(), paint(), spots(170, 15, 60)))
    // Lều bãi biển hai bên đường
    const hut = new Builder().bevel(4, 2.4, 3.4, 0.1, '#fff4dc', [0, 1.2, 0]).box(4.4, 0.2, 1.2, '#19c8d6', [0, 2.2, 2.1], [0.35, 0, 0]).cone(3.6, 2, '#d99a3f', [0, 3.4, 0], [0, Math.PI / 4, 0], 4).box(3, 0.2, 0.5, '#a8733f', [0, 1.1, 1.9])
    scene.add(scatter(hut.build(), paint(), spots(12, 18, 34)))
    const sea = new THREE.Mesh(new THREE.CircleGeometry(880, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17aecb', roughness: 0.18, metalness: 0.25 }))
    sea.position.y = -2.4
    scene.add(sea)
    const boat = new Builder().bevel(2.4, 1, 6, 0.3, '#ff4b3e', [0, 0.3, 0]).cyl(0.1, 0.1, 6, '#fff4dc', [0, 3.4, 0]).add(new THREE.ConeGeometry(2.3, 5, 3), '#ffffff', { at: [0, 4, 1], scale: [0.08, 1, 1] })
    scene.add(scatter(boat.build(), paint(), Array.from({ length: 9 }, (_, i) => { const a = i * 0.7; return { x: Math.cos(a) * 285, y: -2.3, z: Math.sin(a) * 285, r: a, s: 2 } }), false))
  } else if (th.props === 'city') {
    const win = (hue: string) => canvasTex(128, 256, (g) => { g.fillStyle = '#191534'; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { g.fillStyle = R() > 0.45 ? (R() > 0.7 ? hue : '#ffdf9a') : '#26204a'; g.fillRect(8 + x * 20, 8 + y * 15.5, 13, 9) } }, true)
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    for (const hue of ['#19c8d6', '#ff3f9a', '#9a7bff']) {
      const t = win(hue)
      const l = spots(52, 21, 150, 230)
      const im = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.6 }), l.length)
      const o = new THREE.Object3D()
      l.forEach((p, i) => { const w = Math.min(9 + R() * 9, (p.d - T.wall - 2) * 1.25); o.position.set(p.x, -1, p.z); o.rotation.y = Math.round(p.r! * 2) * 0.7; o.scale.set(w, 12 + R() * 16 + clamp(p.d - 20, 0, 70) * 0.5, w); o.updateMatrix(); im.setMatrixAt(i, o.matrix) })
      im.computeBoundingSphere()
      scene.add(im)
    }
    // Đèn đường kèm quầng sáng giả trên mặt đất
    const lamps: P[] = []
    T.pts.forEach((p, i) => { if (i % 13 === 0) { const s = (i / 13) % 2 ? 1 : -1; lamps.push({ x: p.x + p.nx * s * (T.wall + 1.6), y: p.y, z: p.z + p.nz * s * (T.wall + 1.6), r: Math.atan2(-p.nx * s, -p.nz * s) }) } })
    scene.add(scatter(new Builder().cyl(0.12, 0.2, 7, '#4a447a', [0, 3.5, 0], undefined, 8).box(0.16, 0.16, 3, '#4a447a', [0, 7, 1.4]).build(), paint(), lamps, false))
    scene.add(scatter(new THREE.BoxGeometry(0.5, 0.16, 1.5).translate(0, 6.88, 2.6), new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }), lamps, false))
    const pool = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,214,140,.42)'); q.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) })
    scene.add(scatter(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(0, 0.09, 6.5), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), lamps, false))
  } else if (th.props === 'snow') {
    snowWorld(scene, T, spots, R)
  } else if (th.props === 'lava') {
    lavaWorld(scene, spots, R)
  } else {
    const mesa = (s: number) => { const b = new Builder(); const cs = ['#a84e30', '#c8693d', '#e08a52', '#b85a36', '#d97b48']; for (let i = 0; i < 5; i++) b.cyl(7 - i * 0.7 + Math.sin(i * 3 + s) * 0.8, 7.8 - i * 0.7, 3.4, cs[(i + s) % 5], [0, i * 3.4 + 1, 0], [0, i * 0.5, 0], 9); return b.build() }
    for (let k = 0; k < 2; k++) scene.add(scatter(mesa(k), paint({ flatShading: true, roughness: 0.95 }), spots(26, 32, 150).map((p) => ({ ...p, s: p.s! * clamp(p.d / 45, 0.7, 1.9) }))))
    const cac = new Builder().cyl(0.4, 0.45, 3.6, '#4d8f4b', [0, 1.8, 0], undefined, 9).ball(0.4, '#4d8f4b', [0, 3.6, 0], undefined, 9)
    for (const s of [-1, 1]) cac.cyl(0.24, 0.24, 1, '#5aa356', [s * 0.8, 1.7 + s * 0.3, 0], [0, 0, Math.PI / 2], 8).cyl(0.24, 0.24, 1.2, '#5aa356', [s * 1.25, 2.3 + s * 0.3, 0], undefined, 8).ball(0.24, '#ff7fb8', [s * 1.25, 2.95 + s * 0.3, 0], undefined, 8)
    scene.add(scatter(cac.build(), paint(), spots(110, 16, 75)))
    scene.add(scatter(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: '#b9643f', flatShading: true, roughness: 1 }), spots(130, 16, 90)))
    // Cổng đá vắt ngang đường
    for (const f of [0.4, 0.78]) {
      const p = T.pts[Math.round(f * T.pts.length)]
      const b = new Builder()
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; b.add(new THREE.DodecahedronGeometry(3.1 + Math.sin(i * 5) * 0.5, 0), i % 2 ? '#c8693d' : '#a84e30', { at: [Math.cos(a) * 18, Math.sin(a) * 13 - 1, Math.sin(i * 2)] }) }
      const m = mesh(b.build(), paint({ flatShading: true, roughness: 0.95 }))
      m.position.set(p.x, p.y, p.z)
      m.rotation.y = Math.atan2(p.tx, p.tz)
      scene.add(m)
    }
  }
}

type Spots = (n: number, min: number, max: number, spread?: number) => (P & { d: number })[]
function snowWorld(scene: THREE.Scene, T: Track, spots: Spots, R: () => number) {
  const pine = new Builder().cyl(0.3, 0.42, 1.8, '#6a4630', [0, 0.8, 0], undefined, 8)
  for (let i = 0; i < 4; i++) { const r = 2.5 - i * 0.52, y = 2.2 + i * 1.35; pine.cone(r, 2.1, i % 2 ? '#2f7a5c' : '#27694f', [0, y, 0], [0, i * 0.4, 0], 9).cone(r * 0.8, 1.25, '#f6faff', [0, y + 0.56, 0], [0, i * 0.4 + 0.2, 0], 9) }
  scene.add(scatter(pine.build(), paint({ flatShading: true }), spots(230, 16, 110).map((p) => ({ ...p, s: p.s! * 1.25 }))))
  const man = new Builder().ball(1, '#ffffff', [0, 0.8, 0]).ball(0.74, '#ffffff', [0, 2, 0]).ball(0.52, '#ffffff', [0, 2.95, 0]).cone(0.1, 0.6, '#ff8a2a', [0, 2.95, 0.72], [Math.PI / 2, 0, 0], 8).cyl(0.4, 0.4, 0.55, '#2a2440', [0, 3.6, 0]).cyl(0.66, 0.66, 0.08, '#2a2440', [0, 3.34, 0]).torus(0.55, 0.13, '#e8352a', [0, 2.55, 0], [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) man.ball(0.07, '#1b1530', [s * 0.18, 3.08, 0.46], undefined, 8).cyl(0.05, 0.07, 1.3, '#6a4630', [s * 1.1, 2.25, 0], [0, 0, s * -1.1], 6)
  scene.add(scatter(man.build(), paint(), spots(26, 15, 30)))
  const hut = new Builder().bevel(6, 3.6, 5, 0.12, '#9a5a3a', [0, 1.8, 0]).cone(5.2, 3, '#f6faff', [0, 5, 0], [0, Math.PI / 4, 0], 4).box(1.3, 2.3, 0.2, '#5a3426', [0, 1.2, 2.55]).bevel(0.9, 2.4, 0.9, 0.08, '#8a8f9c', [1.7, 5.2, 0])
  for (let i = 0; i < 5; i++) hut.box(6.1, 0.08, 5.1, '#7a4430', [0, 0.6 + i * 0.7, 0])
  const huts = spots(15, 21, 44)
  scene.add(scatter(hut.build(), paint(), huts), scatter(new Builder().box(1, 0.9, 0.12, '#ffd88a', [-1.9, 2, 2.56]).box(1, 0.9, 0.12, '#ffd88a', [1.9, 2, 2.56]).build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), huts, false))
  const ice = new Builder(); for (let i = 0; i < 6; i++) ice.cone(0.5 + (i % 3) * 0.2, 2.4 + (i % 4) * 1.1, i % 2 ? '#9ad8ff' : '#c8ecff', [Math.cos(i * 1.9) * 1.1, 1.2, Math.sin(i * 1.9) * 1.1], [Math.sin(i) * 0.4, i, Math.cos(i) * 0.4], 5)
  scene.add(scatter(ice.build(), paint({ flatShading: true, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.86 }), spots(70, 15, 60)))
  const peak = new Builder().cone(62, 78, '#8a9cc0', [0, 26, 0], undefined, 8).cone(34, 43, '#ffffff', [0, 45, 0], [0, 0.2, 0], 8)
  scene.add(scatter(peak.build(), paint({ flatShading: true, fog: true }), Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * 6.283; return { x: Math.cos(a) * 265, y: 0, z: Math.sin(a) * 265, r: a * 3, s: 0.8 + R() * 0.5 } }), false))
  // Đèn dây hai bên khán đài xuất phát
  const st = T.pts, l: P[] = []; for (let i = -14; i < 22; i += 3) for (const s of [-1, 1]) { const p = st[(i + st.length) % st.length]; l.push({ x: p.x + p.nx * s * (T.wall + 1.4), y: p.y, z: p.z + p.nz * s * (T.wall + 1.4), r: i }) }
  scene.add(scatter(new Builder().cyl(0.1, 0.14, 4, '#e8352a', [0, 2, 0], undefined, 8).ball(0.42, '#ffd88a', [0, 4.2, 0]).build(), paint({ emissive: '#ffb04a', emissiveIntensity: 0.25 }), l, false))
}
function lavaWorld(scene: THREE.Scene, spots: Spots, R: () => number) {
  const tex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 130; i++) { const x = R() * 512, y = R() * 512, r = 14 + R() * 34; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + i; g.lineTo(x + ox + Math.cos(a) * r * (0.7 + ((k * 7 + i) % 5) * 0.1), y + oy + Math.sin(a) * r) } g.closePath(); g.fillStyle = i % 3 ? '#7a1e10' : '#b8360f'; g.fill() } }
  }, true)
  tex.repeat.set(22, 22)
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: '#ffd8c0' }))
  lake.position.y = -2.2
  scene.add(lake)
  const fang = (k: number) => { const b = new Builder(); for (let i = 0; i < 5; i++) b.cone(1.6 - i * 0.18, 6 + ((i * 3 + k) % 4) * 2.4, ['#453a48', '#5a4a54', '#3a2f3e'][(i + k) % 3], [Math.cos(i * 1.7 + k) * 1.8, 2.4, Math.sin(i * 1.7 + k) * 1.8], [Math.sin(i + k) * 0.28, i, Math.cos(i * 2 + k) * 0.28], 6); return b.build() }
  for (const k of [0, 1, 2]) scene.add(scatter(fang(k), paint({ flatShading: true, roughness: 0.7 }), spots(48, 16, 120)))
  scene.add(scatter(new THREE.DodecahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: '#52434c', flatShading: true }), spots(150, 15, 80)))
  const cr = new Builder(); for (let i = 0; i < 5; i++) cr.add(new THREE.OctahedronGeometry(0.7 + (i % 3) * 0.3), i % 2 ? '#ff9a3a' : '#ff5a2a', { at: [Math.cos(i * 2) * 0.9, 1 + (i % 2) * 0.5, Math.sin(i * 2) * 0.9], scale: [0.6, 1.9, 0.6], rot: [Math.sin(i) * 0.5, i, Math.cos(i) * 0.5] })
  scene.add(scatter(cr.build(), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff4a10', emissiveIntensity: 0.9, flatShading: true, roughness: 0.2 }), spots(60, 15, 50)))
  const v = new Builder(); for (let i = 0; i < 6; i++) v.cyl(92 - i * 14, 106 - i * 14, 17, i % 2 ? '#3e323c' : '#4a3a42', [0, i * 17, 0], [0, i * 0.5, 0], 11)
  const vm = mesh(v.build(), paint({ flatShading: true }), false); vm.position.set(60, -8, 330); scene.add(vm)
  const top = new THREE.Mesh(new THREE.CylinderGeometry(23, 25, 5, 20), new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false, fog: false })); top.position.set(60, 87, 330); scene.add(top)
  const flow = new Builder(); for (let i = 0; i < 6; i++) flow.box(7 - i * 0.4, 21, 2, '#ff7a1a', [Math.sin(i * 1.4) * 7, 84 - i * 17 - 8, -26 - i * 14], [0.72, 0, Math.sin(i * 2) * 0.2])
  const fm = new THREE.Mesh(flow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); fm.position.set(60, 0, 330); scene.add(fm)
}
