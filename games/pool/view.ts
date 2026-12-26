import { clamp, damp, EventReader, getLang, tr, wrapAngle, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, canvasTex, headGeo, label, mesh, paint, Particles, Stage, torsoGeo } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { ball as mkBall, L as LM, R as RM, Table, W as WM } from './physics'
import type { PoolGame } from './sim'
import { PUZZLES } from './puzzles'

/** Mét sang đơn vị cảnh. */
const S = 10, L = LM * S, W = WM * S, R = RM * S
export const COL = ['#fbf6ea', '#f2b51d', '#1f5fd6', '#e0342b', '#6a2fa0', '#f07a1c', '#14804a', '#8f2222', '#1b1726']
const CAROM = ['#fbf6ea', '#f2b51d', '#e0342b']
const color = (n: number) => COL[n > 8 ? n - 8 : n]

function ballTex(n: number, carom: boolean) {
  return canvasTex(512, 256, (g) => {
    const c = carom ? CAROM[n] : color(n)
    g.fillStyle = carom || n < 9 ? c : '#fbf6ea'
    g.fillRect(0, 0, 512, 256)
    if (!carom && n > 8) { g.fillStyle = c; g.fillRect(0, 66, 512, 124) }
    if (carom || n === 0) { g.fillStyle = carom && n === 2 ? '#7a120c' : '#d8392c'; for (const [x, y] of [[64, 128], [192, 128], [320, 128], [448, 128]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill() } return }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 50px 'Baloo 2', sans-serif"
    for (const x of [128, 384]) { g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(x, 128, 40, 0, 7); g.fill(); g.fillStyle = '#1b1530'; g.fillText(String(n), x, 133); if (n === 6 || n === 9) g.fillRect(x - 13, 152, 26, 4) }
  })
}

/** Viền trong của khung gỗ, khoét sẵn chỗ cho sáu lỗ. */
function mouth(pockets: boolean) {
  const X = L / 2 + 0.5, Z = W / 2 + 0.5, p = new THREE.Path()
  if (!pockets) { p.moveTo(-X, -Z); p.lineTo(X, -Z); p.lineTo(X, Z); p.lineTo(-X, Z); p.closePath(); return p }
  const pts: THREE.Vector2[] = []
  const arc = (cx: number, cz: number, r: number, a: number, b: number) => { for (let i = 0; i <= 14; i++) { const t = a + ((b - a) * i) / 14; pts.push(new THREE.Vector2(cx + Math.cos(t) * r, cz + Math.sin(t) * r)) } }
  const D = Math.PI / 180, cx = L / 2 + 0.12, cz = W / 2 + 0.12, mz = W / 2 + 0.34
  arc(cx, cz, 0.62, -52 * D, 142 * D); arc(0, mz, 0.56, 17 * D, 163 * D); arc(-cx, cz, 0.62, 38 * D, 232 * D)
  arc(-cx, -cz, 0.62, 128 * D, 322 * D); arc(0, -mz, 0.56, 197 * D, 343 * D); arc(cx, -cz, 0.62, 218 * D, 412 * D)
  p.setFromPoints(pts)
  return p
}
const lay = (shape: THREE.Shape, y0: number, h: number, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y0 + h - bevel, 0)

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<PoolGame> {
  const stage = new Stage(el, { maxDpr: 2 })
  const { scene, renderer } = stage
  const carom = ctx.options.mode === 'carom'
  const quiz = ctx.options.mode === 'quiz' ? PUZZLES[clamp(Number(ctx.options.stage) || 1, 1, PUZZLES.length) - 1] : null
  scene.background = new THREE.Color('#1a1420')
  scene.fog = new THREE.Fog('#1a1420', 48, 90)
  renderer.toneMappingExposure = 1.1
  const vc = paint({ roughness: 0.6 })

  // Môi trường phản chiếu nhỏ để bi và gỗ bóng thật
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene()
  es.background = new THREE.Color('#20180f')
  for (const [x, w] of [[-9, 6], [0, 6], [9, 6]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.4) })); q.position.set(x, 13, 0); q.rotation.x = Math.PI / 2; es.add(q) }
  for (const [x, z, c] of [[-22, 0, '#7a3a5a'], [22, 0, '#2a5a7a'], [0, -22, '#7a5a30'], [0, 22, '#5a4030']] as const) { const q = new THREE.Mesh(new THREE.BoxGeometry(z ? 40 : 1, 9, z ? 1 : 40), new THREE.MeshBasicMaterial({ color: c })); q.position.set(x, 1, z); es.add(q) }
  const env = pm.fromScene(es, 0.02, 0.1, 100)
  scene.environment = env.texture
  scene.environmentIntensity = 0.55

  scene.add(new THREE.HemisphereLight('#ffe8c8', '#3a2430', 0.75))
  const lamps: THREE.SpotLight[] = []
  for (const x of [-8, 0, 8]) {
    const l = new THREE.SpotLight('#ffe2b0', 300, 60, 0.82, 0.7, 1.8)
    l.position.set(x, 16.5, 0); l.target.position.set(x * 0.85, 0, 0)
    if (x === 0) { l.castShadow = true; l.angle = 1.05; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 4 }
    lamps.push(l); scene.add(l, l.target)
  }

  // Mặt nỉ, thủng ở sáu lỗ
  const CW = L + 1, CH = W + 1
  const felt = carom ? '#1f6fb0' : '#0f8a5f'
  const cloth = canvasTex(2048, 1064, (g) => {
    const u = 2048 / CW, X = (x: number) => (x + CW / 2) * u, Z = (z: number) => (z + CH / 2) * u
    g.fillStyle = felt; g.fillRect(0, 0, 2048, 1064)
    for (let i = 0; i < 60000; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.045)'; g.fillRect(Math.random() * 2048, Math.random() * 1064, 1.5, 3) }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.5
    if (!carom) { g.beginPath(); g.moveTo(X(L / 4), Z(-W / 2)); g.lineTo(X(L / 4), Z(W / 2)); g.stroke() }
    g.fillStyle = 'rgba(255,255,255,.55)'
    for (const x of carom ? [-L / 4, 0, L / 4] : [-L / 4]) { g.beginPath(); g.arc(X(x), Z(0), 5, 0, 7); g.fill() }
    if (!carom) { g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) for (const [x, z, r] of [[-L / 2 - 0.12, W / 2 + 0.12, 0.6], [0, W / 2 + 0.34, 0.54], [L / 2 + 0.12, W / 2 + 0.12, 0.6]]) { g.beginPath(); g.arc(X(x), Z(z * s), r * u, 0, 7); g.fill() } }
  })
  cloth.anisotropy = 8
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, alphaTest: 0.5, roughness: 0.95, envMapIntensity: 0.15 }))
  bed.receiveShadow = true
  scene.add(bed)

  // Băng nỉ: mũi băng nhô ra phía trên
  const cm = new THREE.MeshStandardMaterial({ color: new THREE.Color(felt).multiplyScalar(0.82), roughness: 0.95, envMapIntensity: 0.15 })
  const cush: THREE.Shape[] = []
  const a = L / 2, b = W / 2, CG = 0.83, SG = 0.66
  const poly = (...p: [number, number][]) => new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, z)))
  for (const s of [-1, 1]) {
    if (carom) { cush.push(poly([-a, s * b], [a, s * b], [a + 0.5, s * (b + 0.5)], [-a - 0.5, s * (b + 0.5)]), poly([s * a, -b], [s * a, b], [s * (a + 0.5), b + 0.5], [s * (a + 0.5), -b - 0.5])); continue }
    for (const t of [-1, 1]) cush.push(poly([t * SG, s * b], [t * (a - CG), s * b], [t * (a - CG + 0.5), s * (b + 0.5)], [t * (SG - 0.1), s * (b + 0.5)]))
    cush.push(poly([s * a, -b + CG], [s * a, b - CG], [s * (a + 0.5), b - CG + 0.5], [s * (a + 0.5), -b + CG - 0.5]))
  }
  for (const c of cush) { const m = new THREE.Mesh(lay(c, 0.02, 0.38), cm); m.castShadow = m.receiveShadow = true; scene.add(m) }

  // Khung gỗ
  const wood = canvasTex(1024, 256, (g) => { g.fillStyle = '#6a3420'; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${Math.random() > 0.5 ? '30,10,4' : '190,110,60'},${0.05 + Math.random() * 0.13})`; g.lineWidth = 1 + Math.random() * 3; const y = Math.random() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(340, y + Math.random() * 16 - 8, 680, y + Math.random() * 16 - 8, 1024, y); g.stroke() } }, true)
  wood.repeat.set(0.05, 0.16)
  const wm = new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18 })
  const OX = L / 2 + 1.75, OZ = W / 2 + 1.75, frame = new THREE.Shape(), cr = 0.9
  frame.moveTo(-OX + cr, -OZ); frame.lineTo(OX - cr, -OZ); frame.quadraticCurveTo(OX, -OZ, OX, -OZ + cr); frame.lineTo(OX, OZ - cr); frame.quadraticCurveTo(OX, OZ, OX - cr, OZ); frame.lineTo(-OX + cr, OZ); frame.quadraticCurveTo(-OX, OZ, -OX, OZ - cr); frame.lineTo(-OX, -OZ + cr); frame.quadraticCurveTo(-OX, -OZ, -OX + cr, -OZ)
  frame.holes.push(mouth(!carom))
  const fm = new THREE.Mesh(lay(frame, -1.3, 1.78, 0.07), wm)
  fm.castShadow = fm.receiveShadow = true
  scene.add(fm)
  const body = new Builder(), brass = '#d9a63a'
  body.box(L + 2.4, 0.9, W + 2.4, '#4a2216', [0, -1.7, 0])
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.cyl(0.75, 0.95, 1, '#6a3420', [x * (L / 2 - 1), -2.6, z * (W / 2 - 0.6)], undefined, 20).cyl(0.95, 0.5, 4, '#5a2a1a', [x * (L / 2 - 1), -5, z * (W / 2 - 0.6)], undefined, 20).cyl(0.55, 0.75, 0.9, brass, [x * (L / 2 - 1), -7.4, z * (W / 2 - 0.6)], undefined, 20)
  scene.add(mesh(body.build(), paint({ roughness: 0.4 })))
  const sight = new Builder()
  for (let i = 1; i < 8; i++) if (carom || i !== 4) for (const s of [-1, 1]) sight.add(new THREE.OctahedronGeometry(0.13), '#fff4dc', { at: [-L / 2 + (L * i) / 8, 0.48, s * (W / 2 + 1.1)], scale: [0.75, 0.12, 1.2] })
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) sight.add(new THREE.OctahedronGeometry(0.13), '#fff4dc', { at: [s * (L / 2 + 1.1), 0.48, -W / 2 + (W * i) / 4], scale: [1.2, 0.12, 0.75] })
  if (!carom) for (const s of [-1, 1]) for (const [x, z, r, a0] of [[-L / 2 - 0.12, W / 2 + 0.12, 0.64, 135], [0, W / 2 + 0.34, 0.58, 90], [L / 2 + 0.12, W / 2 + 0.12, 0.64, 45]]) {
    const span = x ? 3.2 : 2.5
    sight.add(new THREE.TorusGeometry(r, 0.085, 8, 24, span).rotateZ((a0 * Math.PI) / 180 - span / 2).rotateX(Math.PI / 2), brass, { at: [x, 0.47, z * s], scale: [1, 1, s] })
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.02, r * 0.8, 1.5, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#2a1610', roughness: 0.9, side: THREE.BackSide }))
    cup.position.set(x, -0.75, z * s)
    const bot = new THREE.Mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0608' }))
    bot.position.set(x, -1.2, z * s)
    scene.add(cup, bot)
  }
  scene.add(mesh(sight.build(), paint({ roughness: 0.25, metalness: 0.5 })))

  // Phòng bida
  const FY = -7.9
  const carpet = canvasTex(512, 512, (g) => { g.fillStyle = '#4a1f2c'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#6e3038'; g.lineWidth = 10; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.save(); g.translate(i * 128 + 64, j * 128 + 64); g.rotate(Math.PI / 4); g.strokeRect(-34, -34, 68, 68); g.fillStyle = '#c08a3a'; g.fillRect(-7, -7, 14, 14); g.restore() } for (let i = 0; i < 9000; i++) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2) } }, true)
  carpet.repeat.set(7, 7)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: carpet, roughness: 1, envMapIntensity: 0.2 }))
  floor.position.y = FY; floor.receiveShadow = true
  scene.add(floor)
  const room = new Builder(), X0 = 38, Z0 = 30
  for (const s of [-1, 1]) {
    room.box(X0 * 2, 26, 0.6, '#2f4a4a', [0, FY + 13, s * Z0]).box(0.6, 26, Z0 * 2, '#2a4244', [s * X0, FY + 13, 0])
    room.box(X0 * 2, 8, 0.9, '#5a2e1e', [0, FY + 4, s * Z0]).box(0.9, 8, Z0 * 2, '#5a2e1e', [s * X0, FY + 4, 0]).box(X0 * 2, 0.5, 1.3, '#8a5030', [0, FY + 8, s * Z0]).box(1.3, 0.5, Z0 * 2, '#8a5030', [s * X0, FY + 8, 0])
    for (let x = -34; x <= 34; x += 6.8) room.box(5, 5.4, 0.3, '#6e3a26', [x, FY + 4.2, s * (Z0 - 0.5)])
    for (let z = -24; z <= 24; z += 6.8) room.box(0.3, 5.4, 5, '#6e3a26', [s * (X0 - 0.5), FY + 4.2, z])
    // Giá cơ và quầy
    room.box(9, 11, 0.5, '#4a2216', [s * 17, FY + 14, -Z0 + 0.6]); for (let i = 0; i < 8; i++) room.cyl(0.09, 0.2, 9.6, i % 2 ? '#e0b070' : '#c98a4a', [s * 17 - 3.4 + i, FY + 14, -Z0 + 1.1], undefined, 8)
    // Ghế dài và đèn tường
    room.bevel(12, 1.6, 4, 0.4, '#a8352f', [s * 20, FY + 2.6, Z0 - 3.4]).bevel(12, 5, 1.2, 0.4, '#c2453a', [s * 20, FY + 4.6, Z0 - 1.6]).box(12, 1.6, 3.6, '#3a1c14', [s * 20, FY + 0.9, Z0 - 3.4])
  }
  // Quầy nước
  room.bevel(5, 7, 26, 0.3, '#5a2e1e', [-X0 + 7, FY + 3.5, 0]).box(6, 0.5, 27, '#c98a4a', [-X0 + 7, FY + 7.2, 0])
  for (let k = 0; k < 3; k++) { room.box(1.6, 0.25, 22, '#8a5030', [-X0 + 1.4, FY + 10 + k * 3.4, 0]); for (let z = -10; z <= 10; z += 1.25) { const c = ['#2f8c6a', '#c2452f', '#d9a63a', '#3f6fb0', '#8a4a9a'][Math.abs(Math.round(z * 7 + k * 3)) % 5]; room.cyl(0.32, 0.34, 1.5, c, [-X0 + 1.5, FY + 10.9 + k * 3.4, z], undefined, 8).cyl(0.12, 0.2, 0.7, c, [-X0 + 1.5, FY + 12 + k * 3.4, z], undefined, 8) } }
  for (let z = -9; z <= 9; z += 6) room.cyl(1.3, 1.3, 0.5, '#c2453a', [-X0 + 12.5, FY + 4.6, z], undefined, 18).cyl(0.18, 0.18, 4.4, '#aab2c0', [-X0 + 12.5, FY + 2.3, z]).cyl(1.1, 1.2, 0.2, '#aab2c0', [-X0 + 12.5, FY + 0.1, z], undefined, 18)
  const rm = mesh(room.build(), paint({ roughness: 0.75, envMapIntensity: 0.5 })); rm.castShadow = false
  scene.add(rm)
  const neon = (t: string, c: string, w: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTex(1024, 256, (g) => { g.font = "800 150px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = c; g.shadowBlur = 44; g.strokeStyle = c; g.lineWidth = 9; g.strokeText(t, 512, 134); g.strokeText(t, 512, 134); g.shadowBlur = 0; g.strokeStyle = '#fff6ee'; g.lineWidth = 3; g.strokeText(t, 512, 134) }) })); return m }
  const n1 = neon('ARCADE LAN', '#ff4b7a', 20); n1.position.set(0, FY + 16, -Z0 + 0.6)
  const n2 = neon(quiz ? 'TRICK SHOT' : carom ? 'CAROM' : ctx.options.mode === '9' ? '9 BALL' : '8 BALL', '#3fd8ff', 16); n2.position.set(X0 - 0.6, FY + 16, 0); n2.rotation.y = -Math.PI / 2
  scene.add(n1, n2)
  for (const [x, z, c] of [[0, -26, '#ff4b7a'], [33, 0, '#3fd8ff'], [-31, 0, '#ffb060'], [0, 26, '#ffb060']] as const) { const p = new THREE.PointLight(c, 420, 46, 1.6); p.position.set(x, FY + 14, z); scene.add(p) }
  // Đèn treo ba chụp
  const hang = new THREE.Group(), hb = new Builder()
  hb.box(24, 0.35, 0.35, brass, [0, 18.6, 0]).cyl(0.07, 0.07, 6, brass, [-8, 21.5, 0]).cyl(0.07, 0.07, 6, brass, [8, 21.5, 0])
  for (const x of [-8, 0, 8]) hb.add(new THREE.CylinderGeometry(0.7, 3, 1.9, 24, 1, true), '#12604a', { at: [x, 17.5, 0] }).cyl(0.5, 0.8, 0.5, brass, [x, 18.5, 0])
  hang.add(mesh(hb.build(), paint({ roughness: 0.35, side: THREE.DoubleSide }), false))
  for (const x of [-8, 0, 8]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 1.9) })); m.position.set(x, 17.1, 0); hang.add(m) }
  scene.add(hang)

  // Người chơi đứng quanh bàn
  const spots: [number, number][] = [[-9, 14], [9, 14], [-9, -14], [9, -14], [22, 5], [22, -5], [0, 15.5], [0, -15.5]]
  const people = ctx.players.map((p, i) => {
    const g = new THREE.Group(), up = new THREE.Group(), k = 3.6
    const bodyM = mesh(torsoGeo(p.slot, p.color), vc), head = mesh(headGeo(p.slot, p.color), vc)
    const extra = new Builder().cyl(0.11, 0.1, 0.42, '#2a2440', [-0.13, -0.78, 0]).cyl(0.11, 0.1, 0.42, '#2a2440', [0.13, -0.78, 0]).ball(0.13, '#1b1530', [-0.13, -0.98, 0.05], [1, 0.6, 1.4]).ball(0.13, '#1b1530', [0.13, -0.98, 0.05], [1, 0.6, 1.4]).ball(0.09, p.color, [0.38, -0.32, 0.16], undefined, 10).ball(0.09, p.color, [-0.36, -0.42, 0.05], undefined, 10).cyl(0.018, 0.035, 2.1, '#e0b070', [0.42, 0.02, 0.2], [0.05, 0, -0.04], 8).cyl(0.036, 0.04, 0.6, '#2a1a30', [0.45, -0.72, 0.17], [0.05, 0, -0.04], 8)
    up.add(bodyM, head, mesh(extra.build(), vc)); up.scale.setScalar(k); up.position.y = 1.05 * k
    const nm = label(p.name, p.color, 1.9); nm.position.y = 2.6 * k
    g.add(up, nm)
    const [x, z] = spots[i]; g.position.set(x, FY, z); g.rotation.y = Math.atan2(-x, -z)
    scene.add(g)
    return { g, up, head, hop: 0, t: i }
  })

  // Bi
  const bg = new THREE.SphereGeometry(R, 36, 24)
  interface BV { m: THREE.Mesh; x: number; z: number; drop: number; vx: number; vz: number }
  const balls = new Map<number, BV>()
  const getBall = (n: number, x: number, z: number) => {
    let q = balls.get(n)
    if (!q) { const m = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ map: ballTex(n, carom), roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 })); m.castShadow = true; m.quaternion.setFromEuler(new THREE.Euler(n * 2.1, n, n * 0.7)); scene.add(m); q = { m, x, z, drop: 0, vx: 0, vz: 0 }; balls.set(n, q) }
    return q
  }
  const ax = new THREE.Vector3(), dq = new THREE.Quaternion()

  // Gậy
  const cueM = mesh(new Builder().cyl(0.066, 0.1, 9.6, '#e8c48a', [0, 4.8, 0], undefined, 16).cyl(0.066, 0.066, 0.16, '#fbf6ea', [0, 0.02, 0], undefined, 16).cyl(0.064, 0.066, 0.06, '#2f6fb0', [0, -0.08, 0], undefined, 16).cyl(0.105, 0.115, 0.3, brass, [0, 9.7, 0], undefined, 16).cyl(0.115, 0.15, 4.6, '#2a1420', [0, 12.1, 0], undefined, 16).cyl(0.12, 0.128, 0.14, '#c2453a', [0, 10.3, 0], undefined, 16).cyl(0.152, 0.152, 0.2, '#fbf6ea', [0, 14.4, 0], undefined, 16).build(), paint({ roughness: 0.3 }))
  cueM.geometry.rotateX(-Math.PI / 2) // đuôi gậy về -z
  const cueG = new THREE.Group(); cueG.add(cueM); scene.add(cueG)

  // Đường ngắm
  const lineM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })
  const mkLine = (m: THREE.Material) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, 1).translate(0, 0, 0.5), m); l.renderOrder = 3; scene.add(l); return l }
  const l1 = mkLine(lineM), l2 = mkLine(new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })), l3 = mkLine(lineM)
  const ghost = new THREE.Mesh(new THREE.RingGeometry(R * 0.86, R, 36).rotateX(-Math.PI / 2), lineM); ghost.position.y = 0.04; scene.add(ghost)
  const setLine = (l: THREE.Mesh, x: number, z: number, ang: number, len: number, y = 0.05) => { l.visible = len > 0.02; l.position.set(x, y, z); l.rotation.y = ang; l.scale.z = len }
  const placeR = new THREE.Mesh(new THREE.RingGeometry(R * 1.5, R * 1.85, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthWrite: false, toneMapped: false })); placeR.position.y = 0.03; scene.add(placeR)

  const fx = new Particles(500)
  scene.add(fx.points)

  // HUD
  const hud = document.createElement('div')
  hud.className = 'po-hud'
  hud.innerHTML = '<div class="po-top"></div><div class="po-note"></div><div class="po-aim"><div class="po-spin"><i></i></div><div class="po-pow"><i></i></div></div>'
  stage.hud.append(hud)
  const $ = (q: string) => hud.querySelector(q) as HTMLElement
  const P = (id: string) => ctx.players.find((p) => p.id === id)!
  let topKey = '', noteKey = '', noteT = 0
  const cam = new THREE.PerspectiveCamera(42, 1, 0.3, 200)
  cam.position.set(20, 16, 20)
  const look = new THREE.Vector3(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), upT = new THREE.Vector3()
  let ringM: THREE.Mesh | null = null
  if (quiz?.ring) {
    const [rx, rz, rr] = quiz.ring
    ringM = new THREE.Mesh(new THREE.RingGeometry(rr * S - 0.22, rr * S, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, depthWrite: false, toneMapped: false }))
    const inn = new THREE.Mesh(new THREE.CircleGeometry(rr * S - 0.22, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0.13, depthWrite: false, toneMapped: false }))
    ringM.position.set(rx * S, 0.025, rz * S); ringM.add(inn); scene.add(ringM)
  }
  const reader = new EventReader()
  let time = 0, kick = 0, runT = 0, aimAng = 0, shotAt = { x: 0, z: 0, a: 0 }, first = true
  const probe = new Table([], !carom)
  playMusic('lounge')

  const dots = (s: PoolGame, team: number) => {
    if (quiz && s.quiz) {
      const q = s.quiz, rule = [quiz.order && tr('Ăn theo số tăng dần'), quiz.bank && tr('Phải chạm băng rồi mới vào lỗ'), quiz.ring && tr('Bi cái dừng trong vòng sáng ở cú cuối'), quiz.balls.some((b) => b[0] >= 8) && tr('Đừng làm rơi bi cản')].filter(Boolean).join(' · ')
      return `<strong>${tr('Cú {0}/{1}', Math.min(q.used + 1, q.max), q.max)}</strong><span class="po-star">${'★'.repeat(q.stars)}${'☆'.repeat(3 - q.stars)}</span><span class="po-dots">${quiz.balls.filter((b) => b[0] < 8).map(([n]) => `<i class="${s.balls.find((o) => o.n === n)?.on ? '' : 'gone'}" style="--c:${color(n)}">${n}</i>`).join('')}</span>${rule ? `<em class="po-rule">${rule}</em>` : ''}`
    }
    if (s.mode !== '8') return ''
    const g = s.group[team]
    const ns = g === 1 ? [1, 2, 3, 4, 5, 6, 7] : g === 2 ? [9, 10, 11, 12, 13, 14, 15] : []
    return '<span class="po-dots">' + [...ns, ...(g ? [8] : [])].map((n) => `<i class="${s.balls.find((q) => q.n === n)?.on ? '' : 'gone'} ${n > 8 ? 'st' : ''}" style="--c:${color(n)}">${n}</i>`).join('') + (g ? '' : `<em>${tr('Chưa chia bi')}</em>`) + '</span>'
  }

  return {
    render(s, dt) {
      time += dt; noteT += dt
      const me = s.seats[s.turn], who = P(me.id), cue = s.balls.find((q) => q.n === s.cue)!
      reader.read(s.ev, (e) => {
        const x = (e.x ?? 0) * S, z = (e.z ?? 0) * S
        switch (e.k) {
          case 'strike': kick = 1; runT = 0; shotAt = { x, z, a: s.ang }; sfx('cue', 0.4 + (e.b as number) * 0.7); break
          case 'ball': sfx('ball', clamp((e.b as number) * 0.28, 0.05, 1)); break
          case 'rail': sfx('rail', clamp((e.b as number) * 0.25, 0.04, 0.8)); break
          case 'pot': { sfx('pot'); const q = balls.get(e.a as number); if (q) q.drop = 0.001; fx.emit({ x, y: 0.4, z, n: 22, spread: 5, vy: 5, color: e.a === s.cue ? '#ffffff' : color(e.a as number), size: 0.35, life: 0.8, gravity: 14, glow: 0.5 }); break }
          case 'foul': sfx('lose', 0.5); break
          case 'point': sfx('pickup'); people[s.turn].hop = 1; break
          case 'frame': case 'win': sfx('win'); s.seats.forEach((q, i) => { if (q.team === e.a) people[i].hop = 5 }); for (let i = 0; i < 5; i++) fx.emit({ x: (i - 2) * 5, y: 8, z: 0, n: 50, spread: 9, vy: 4, color: COL[1 + i], size: 0.45, life: 2.2, gravity: 7 }); break
          case 'rack': sfx('shell'); break
        }
      })

      for (const q of balls.values()) q.m.visible = false
      for (const bl of s.balls) {
        const x = bl.x * S, z = bl.z * S, q = getBall(bl.n, x, z)
        if (bl.on) {
          const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz)
          if (d > 1e-5 && d < 4) { ax.set(dz / d, 0, -dx / d); q.m.quaternion.premultiply(dq.setFromAxisAngle(ax, d / R)) }
          if (dt > 0) { q.vx = dx / dt; q.vz = dz / dt }
          q.x = x; q.z = z; q.drop = 0
          q.m.visible = true; q.m.position.set(x, R, z)
        } else if (q.drop > 0) {
          q.drop += dt
          q.x += q.vx * dt * 0.25; q.z += q.vz * dt * 0.25
          q.m.position.set(q.x, R - q.drop * q.drop * 26, q.z)
          q.m.visible = q.m.position.y > -1.2
        }
      }

      const aim = s.phase === 'aim', cx = cue.x * S, cz = cue.z * S
      aimAng = aim ? s.ang : aimAng
      const dx = Math.sin(aimAng), dz = Math.cos(aimAng)
      // Gậy: kéo lui theo lực, lao tới lúc đánh rồi rút đi
      kick = Math.max(0, kick - dt * 1.6)
      cueG.visible = (aim && cue.on) || kick > 0.35
      if (cueG.visible) {
        const o = aim ? { x: cx, z: cz, a: s.ang } : shotAt, sn = Math.sin(o.a), cs = Math.cos(o.a)
        const back = aim ? R + 0.16 + s.pow * 4.2 + Math.sin(time * 2.2) * 0.05 : R * 0.6 - (1 - kick) * 1.5 + 0.3
        cueG.position.set(o.x - sn * back - cs * s.sx * R * 0.55, R + s.sy * R * 0.55 + 0.05, o.z - cs * back + sn * s.sx * R * 0.55)
        cueG.rotation.set(0, o.a, 0); cueM.rotation.x = 0.1
      }
      // Đường ngắm
      const aid = ctx.options.aid ?? 'long', show = aim && cue.on && aid !== 'off'
      for (const l of [l1, l2, l3, ghost]) l.visible = false
      if (show) {
        probe.balls = s.balls.map((q) => { const o = mkBall(q.n, q.x, q.z); o.on = q.on; return o })
        const h = probe.look(cue, s.ang, s.cue), d = h.d * S
        const gx = cx + dx * d, gz = cz + dz * d
        const max = aid === 'short' ? 5 : 99
        setLine(l1, cx + dx * R, cz + dz * R, s.ang, Math.min(max, d - R * 2))
        if (d <= max + R) {
          ghost.visible = true; ghost.position.set(gx, 0.05, gz)
          if (h.hit) {
            const a2 = Math.atan2(h.hit.x * S - gx, h.hit.z * S - gz), cut = wrapAngle(a2 - s.ang)
            setLine(l2, h.hit.x * S, h.hit.z * S, a2, (aid === 'long' ? 5 : 1.6) * Math.max(0.15, Math.cos(cut)))
            const side = s.ang + (cut > 0 ? a2 - Math.PI / 2 - s.ang : a2 + Math.PI / 2 - s.ang)
            setLine(l3, gx, gz, side, (aid === 'long' ? 3 : 1) * Math.abs(Math.sin(cut)))
          } else if (aid === 'long') {
            const onX = Math.abs(Math.abs(gx) - (L / 2 - R)) < 0.05
            setLine(l3, gx, gz, onX ? -s.ang : Math.PI - s.ang, 4)
          }
        }
      }
      if (ringM) (ringM.material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(time * 3) * 0.2
      placeR.visible = aim && s.hand && cue.on
      if (placeR.visible) { placeR.position.set(cx, 0.03, cz); placeR.scale.setScalar(1 + Math.sin(time * 5) * 0.08) }

      // Máy quay
      if (!aim) runT += dt; else runT = 0
      const bot = who.bot || !who.online
      upT.set(0, 1, 0)
      if (s.phase === 'over') { const t = time * 0.25; pos.set(Math.sin(t) * 24, 13, Math.cos(t) * 24); tgt.set(0, -1, 0) }
      else if (aim && s.top) { pos.set(0, 27, 0.01); tgt.set(0, 0, 0); upT.set(0, 0, -1) }
      else if (aim) { const bk = (bot ? 11 : 8.4) + s.pow * 1.4, h = bot ? 7 : 4.4; pos.set(cx - dx * bk, h, cz - dz * bk); tgt.set(cx + dx * 6, 0, cz + dz * 6) }
      else if (runT < 0.5) { pos.copy(cam.position); tgt.copy(look) }
      else { const sd = cam.position.z < 0 ? -1 : 1; pos.set(clamp(shotAt.x * 0.5, -6, 6), 17, sd * 17); tgt.set(0, -1.2, sd * 0.6) }
      const k = first ? 1e9 : s.top || !aim ? 3 : bot ? 3 : 7
      cam.position.set(damp(cam.position.x, pos.x, k, dt || 1), damp(cam.position.y, pos.y, k, dt || 1), damp(cam.position.z, pos.z, k, dt || 1))
      look.set(damp(look.x, tgt.x, k, dt || 1), damp(look.y, tgt.y, k, dt || 1), damp(look.z, tgt.z, k, dt || 1))
      if (first) { cam.position.copy(pos); look.copy(tgt) }
      up.lerp(upT, first ? 1 : 1 - Math.exp(-4 * dt)).normalize()
      cam.up.copy(up); cam.lookAt(look)
      cam.fov = stage.W / stage.H < 1.2 ? 62 : 42
      first = false
      hang.visible = cam.position.y < 15

      people.forEach((q, i) => {
        q.t += dt; q.hop = Math.max(0, q.hop - dt)
        const on = i === s.turn && s.phase !== 'over'
        q.up.position.y = 3.78 + Math.abs(Math.sin(q.t * (q.hop ? 9 : 2))) * (q.hop ? 1.6 : on ? 0.35 : 0.08)
        q.head.rotation.y = Math.sin(q.t * 0.7) * 0.25
        q.g.visible = q.g.position.distanceTo(cam.position) > 13 && !(aim && s.top)
      })
      fx.update(dt)

      // Bảng điểm
      const tk = JSON.stringify([s.group, s.frames, s.turn, s.seats.map((q) => q.score), s.mode === '8' || quiz ? s.balls.map((q) => q.on) : 0, s.quiz, getLang()])
      if (tk !== topKey) {
        topKey = tk
        const teams = s.frames.map((_, t) => s.seats.map((q, i) => ({ ...q, i })).filter((q) => q.team === t)).filter((x) => x.length)
        const low = s.mode === '9' ? Math.min(...s.balls.filter((q) => q.on && q.n).map((q) => q.n)) : 0
        $('.po-top').innerHTML = teams.map((m) => `<div class="po-team ${m.some((q) => q.i === s.turn) ? 'on' : ''}"><div>${m.map((q) => `<b class="${q.i === s.turn ? 'now' : ''}" style="--c:${P(q.id).color}"></b>`).join('')}</div>${s.need > 1 || s.mode === 'carom' ? `<strong>${s.frames[m[0].team]}</strong>` : ''}${dots(s, m[0].team)}</div>`).join('') + (low ? `<div class="po-low">${tr('Phải chạm trước')} <span class="po-dots"><i style="--c:${color(low)}" class="${low > 8 ? 'st' : ''}">${low}</i></span></div>` : '')
        let i = 0
        for (const m of teams) for (const q of m) hud.querySelectorAll('.po-team b')[i++].textContent = P(q.id).name
      }
      const nt = s.note ? tr(s.note) : aim ? tr('Lượt của {0}', who.name) : ''
      const nk = nt + s.phase
      if (nk !== noteKey) { noteKey = nk; noteT = 0; $('.po-note').textContent = nt }
      $('.po-note').style.opacity = nt && (noteT < 2.4 || s.phase === 'rest' || s.phase === 'over') ? '1' : '0'
      $('.po-aim').style.opacity = aim ? '1' : '0'
      if (aim) { $('.po-spin i').style.translate = `${s.sx * 90}% ${-s.sy * 90}%`; $('.po-pow i').style.height = s.pow * 100 + '%' }
      const low = s.time < 10.5 && aim && !bot
      hud.dataset.t = low ? String(Math.ceil(s.time)) : ''
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => stage.resize(),
    dispose() { env.dispose(); pm.dispose(); stage.dispose() },
  }
}
