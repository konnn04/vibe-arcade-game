/** Hình trên TV: căn nhà cắt ngang nhìn từ trên chéo xuống, đồ đạc, thợ khiêng, xe tải và bảng báo. */
import { damp, EventReader, msg, tr, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, Hero, label, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import { Notice } from '@arcade/sdk/notice'
import * as THREE from 'three'
import { baseAt, CAB_H, FOV, frame, GLASS_H, project, SILL_H, WALL_H, type Frame } from './cam'
import './hud.css'
import { def, has, KIND, shape } from './items'
import { build, floorH, isUp, liftH, roomOf, specOf, UP, type Level } from './level'
import { BADGES, GOALS, worldOf, WORLDS, type Theme } from './maps'
import { itemGeo, itemMesh } from './models'
import { F, type MoverGame } from './sim'

const { abs, sin, cos, min, max, hypot, atan2, PI, floor } = Math
export const clock = (s: number) => `${floor(max(0, s) / 60)}:${String(floor(max(0, s) % 60)).padStart(2, '0')}`
const ICON = {
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', truck: 'M2 7h12v10H2zM14 11h5l3 3v3h-8M7 17a2 2 0 1 0 .1 0M18 17a2 2 0 1 0 .1 0', clock: 'M12 3a9 9 0 1 0 .1 0M12 7v5l4 2',
  crack: 'M13 2l-4 8 5 3-4 9', two: 'M8 5a3 3 0 1 0 .1 0M16 5a3 3 0 1 0 .1 0M3 21c0-6 2-9 5-9s5 3 5 9M11 21c0-6 2-9 5-9s5 3 5 9', star: 'M12 3l2.7 5.6 6.1.8-4.500 4.200 1.1 6-5.400-3-5.400 3 1.1-6L3.200 9.400l6.1-.8z', warn: 'M12 3l10 18H2zM12 10v5M12 18h.1',
}
const LOOK: Record<Theme, { sky: string; ground: string; yard: string; wall: string; cap: string; floors: string[]; water: string; night?: boolean; roof: string[] }> = {
  pho: { sky: '#bfe4f4', ground: '#b9a88c', yard: '#c8b89a', wall: '#f2dca0', cap: '#b8603a', floors: ['#d89a6a', '#8ab8a8', '#c8b070', '#b88ab0'], water: '#4a9ab8', roof: ['#c8603a', '#e8b860', '#7aa8a0'] },
  ngap: { sky: '#9ab8c8', ground: '#7a8878', yard: '#98a090', wall: '#a8ccc0', cap: '#4a7a78', floors: ['#c8a878', '#90a8c0', '#b0b888', '#c89890'], water: '#8a8458', roof: ['#5a8a88', '#a86a48', '#88887a'] },
  tapthe: { sky: '#cfe0f0', ground: '#a8a49c', yard: '#bcb8ae', wall: '#f0e0c0', cap: '#8a8478', floors: ['#c8b8a0', '#a8c098', '#d0a888', '#98b0c0'], water: '#4a9ab8', roof: ['#c8a870', '#98a8b0', '#d89870'] },
  cho: { sky: '#2a2a55', ground: '#4a4458', yard: '#6a5e72', wall: '#d88a6a', cap: '#6a2a3a', floors: ['#c8a870', '#8a98b8', '#b88878', '#88a890'], water: '#2a4a70', night: true, roof: ['#e84a5a', '#f0b030', '#3a9ac8'] },
  song: { sky: '#aee0f0', ground: '#7a9a50', yard: '#b89868', wall: '#d8b070', cap: '#7a5030', floors: ['#c89058', '#a87848', '#b8a068', '#d0a878'], water: '#6a9878', roof: ['#8a7a3a', '#a8602a', '#688a40'] },
  doi: { sky: '#d8e8f8', ground: '#8ab858', yard: '#b0c878', wall: '#e8e0d0', cap: '#6a7a9a', floors: ['#d0a070', '#90b0b8', '#c0b080', '#b898a8'], water: '#4a9ab8', roof: ['#b84a3a', '#4a6a9a', '#d89040'] },
  ma: { sky: '#181830', ground: '#2a3438', yard: '#465058', wall: '#8a80a0', cap: '#3a3050', floors: ['#7a6a80', '#60707a', '#786858', '#685878'], water: '#283848', night: true, roof: ['#3a3458', '#4a3040', '#28404a'] },
  tet: { sky: '#ffd8a8', ground: '#c87858', yard: '#d8a888', wall: '#f8d860', cap: '#c83a2a', floors: ['#e0a878', '#d87868', '#c8a860', '#98b088'], water: '#4a9ab8', roof: ['#d8382a', '#e8a020', '#3a8a4a'] },
}
/** Đường vẽ đồ nghề trên đầu. */
const gearGeo = (i: number) => {
  const b = new Builder()
  if (i === 1) for (const x of [-1, 1]) b.ball(0.11, '#e8a020', [x * 0.3, -0.75, 0.1])
  else if (i === 2) for (const x of [-1, 1]) b.box(0.16, 0.07, 0.3, '#3ac8a0', [x * 0.14, -1.28, 0.06])
  else if (i === 3) b.torus(0.22, 0.04, '#d8a860', [0.18, -0.55, 0.06], [0.2, 0, 0.8])
  else if (i === 4) b.torus(0.27, 0.06, '#8a2a2a', [0, -0.7, 0], [PI / 2, 0, 0])
  else if (i === 5) b.cone(0.55, 0.28, '#f0dc9a', [0, 0.3, 0], undefined, 16)
  else if (i === 6) b.ball(0.34, '#ffc820', [0, 0.16, 0], [1, 0.7, 1]).box(0.72, 0.05, 0.72, '#ffc820', [0, 0.14, 0])
  else b.box(0.5, 0.05, 0.3, '#c83a2a', [0, -1.2, -0.45]).box(0.06, 0.8, 0.06, '#98a0b0', [-0.22, -0.85, -0.3]).box(0.06, 0.8, 0.06, '#98a0b0', [0.22, -0.85, -0.3])
  return b.build()
}

/** Phần đứng yên của một màn. */
export function scene(L: Level) {
  const K = LOOK[L.theme], group = new THREE.Group(), solid = new Builder(), r = (i: number) => abs(sin(i * 12.9898) * 43758.5453) % 1
  const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()
  /** Một ô sàn, mặt trên bám theo dốc. */
  const tile = (x: number, z: number, c: string, lift = 0, deep = -1.1) => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(x + 0.5, 0, z + 0.5), p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? floorH(L, min(x + 0.999, max(x + 0.001, p.getX(i))), min(z + 0.999, max(z + 0.001, p.getZ(i)))) + lift : deep)
    g.computeVertexNormals(); solid.add(g, c)
  }
  const glass: THREE.Mesh[] = [], glassM = new THREE.MeshStandardMaterial({ color: '#5ac8ff', emissive: '#2a80b0', emissiveIntensity: 0.4, transparent: true, opacity: 0.7, roughness: 0.15, metalness: 0.3 })
  let water = false, road = false
  L.g.forEach((row, z) => [...row].forEach((c, x) => {
    const alt = (x + z) % 2 ? 1 : 0.93, n = roomOf(c)
    if (c === '~') { water = true; return }
    if (c === '#') {
      const h = baseAt(L, x, z) + WALL_H
      solid.box(1, h + 1.1, 1, K.wall, [x + 0.5, (h - 1.1) / 2, z + 0.5]).box(1.02, 0.07, 1.02, K.cap, [x + 0.5, h - 0.01, z + 0.5])
      return
    }
    if (c === 'E') return
    if (c === ',' || c === 'P' || c === '-' || c === 'T' || c === 'C') tile(x, z, shade(K.yard, alt))
    else if (c === '=') { road = true; tile(x, z, '#4a4a52'); if (z % 2 === 0) solid.box(0.1, 0.02, 0.7, '#f0d860', [x + 0.5, 0.01, z + 0.5]) }
    else if (c === 'W') tile(x, z, K.wall)
    else if ('<>^v'.includes(c)) { tile(x, z, shade('#c89868', alt)); const along = c === '<' || c === '>'; for (let i = 0; i < 3; i++) { const px = x + (along ? 0.17 + i / 3 : 0.5), pz = z + (along ? 0.5 : 0.17 + i / 3); solid.box(along ? 0.05 : 0.94, 0.03, along ? 0.94 : 0.05, '#8a5a38', [px, floorH(L, px, pz) + 0.015, pz]) } }
    else if (c === 'D' || c === 'u') { tile(x, z, shade('#d8c8a8', alt)) }
    else if (n) tile(x, z, shade(K.floors[(n - 1) % K.floors.length], alt))
    else tile(x, z, shade(c === ':' ? '#8a9080' : '#d8ccb0', alt))
  }))
  // Mép gác: viền sẫm chỗ hụt chân để thấy ngay đâu là tầng trên
  L.g.forEach((row, z) => [...row].forEach((c, x) => {
    if (!isUp(c)) return
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const n = L.g[z + dz]?.[x + dx]; if (n && !isUp(n) && n !== '#' && n !== 'W' && !'<>^v'.includes(n)) solid.box(dx ? 0.1 : 1, 0.1, dz ? 0.1 : 1, '#6a4028', [x + 0.5 + dx * 0.46, UP, z + 0.5 + dz * 0.46]) }
  }))
  for (const b of L.boxes) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2
    if (b.k === 'fence') { for (let i = 0; i < max(w, d); i++) { const px = w >= d ? b.x0 + i + 0.5 : cx, pz = w >= d ? cz : b.z0 + i + 0.5; solid.box(w >= d ? 1 : 0.14, 0.1, w >= d ? 0.14 : 1, '#c89050', [px, 0.6, pz]).box(0.14, 0.7, 0.14, '#8a5a30', [px, 0.35, pz]) } }
    else if (b.k === 'rail') solid.box(w, b.y1, d, '#8a5a30', [cx, b.y1 / 2, cz])
    else if (b.k === 'sill') { const h = baseAt(L, b.x0, b.z0) + SILL_H; solid.box(1, h + 1.1, 1, K.wall, [cx, (h - 1.1) / 2, cz]).box(1.02, 0.05, 1.02, '#f8f4e8', [cx, h, cz]) }
    else if (b.k === 'glass') {
      const base = baseAt(L, b.x0, b.z0), side = L.g[b.z0]?.[b.x0 - 1] === '#' || L.g[b.z0]?.[b.x0 + 1] === '#' || L.g[b.z0]?.[b.x0 - 1] === 'W', g = new THREE.Mesh(new THREE.BoxGeometry(side ? 0.94 : 0.12, GLASS_H - SILL_H, side ? 0.12 : 0.94), glassM)
      g.position.set(cx, base + (GLASS_H + SILL_H) / 2, cz); glass[b.win!] = g; group.add(g)
      solid.box(side ? 0.08 : 0.16, GLASS_H - SILL_H, side ? 0.16 : 0.08, '#f8f4e8', [cx, base + (GLASS_H + SILL_H) / 2, cz])
    }
  }
  // Khung cửa: hai cột hai bên
  L.g.forEach((row, z) => [...row].forEach((c, x) => {
    if (c !== 'D' && c !== 'u') return
    const y = floorH(L, x + 0.5, z + 0.5), wall = (a: number, b: number) => L.g[b]?.[a] === '#'
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (wall(x + dx, z + dz)) solid.box(dx ? 0.12 : 0.3, 0.85, dz ? 0.12 : 0.3, '#8a5230', [x + 0.5 + dx * 0.46, y + 0.42, z + 0.5 + dz * 0.46])
  }))
  // Nền đất và nhà cửa cây cối xung quanh cho đỡ trống
  const out = water ? K.water : K.ground
  solid.box(160, 0.2, 120, out, [L.W / 2, water ? -1.3 : -1.2, L.H / 2])
  if (!water) for (let i = 0; i < 4; i++) solid.box(i < 2 ? 40 : L.W, 0.2, i < 2 ? 80 : 30, K.ground, [i === 0 ? -20 : i === 1 ? L.W + 20 : L.W / 2, -0.12, i < 2 ? L.H / 2 : i === 2 ? -15 : L.H + 15])
  const tree = (x: number, z: number, s: number) => { solid.cyl(0.14 * s, 0.2 * s, s, '#7a5030', [x, s / 2, z]); for (const [dx, dy, k] of [[0, 1.35, 0.75], [0.4, 1.05, 0.5], [-0.4, 1.1, 0.55]]) solid.ball(k * s, L.theme === 'tet' && k < 0.6 ? '#ffc828' : L.theme === 'ma' ? '#3a5848' : '#4a9a48', [x + dx * s, dy * s, z], undefined, 8) }
  const house = (x: number, z: number, w: number, h: number, i: number) => {
    const c = K.roof[i % K.roof.length]
    solid.box(w, h, 2.4, shade(K.wall, 0.75 + r(i) * 0.25), [x, h / 2, z]).box(w + 0.3, 0.18, 2.7, c, [x, h + 0.09, z]).box(w * 0.55, 0.35, 1.5, shade(c, 0.85), [x, h + 0.35, z])
    for (let k = 0; k < floor(w / 1.1); k++) solid.box(0.55, 0.6, 0.05, K.night && r(i + k) < 0.6 ? '#ffe080' : '#4a6a80', [x - w / 2 + 0.7 + k * 1.1, h * 0.6, z + 1.22])
  }
  for (let x = -12, i = 0; x < L.W + 12; i++) { const w = 2 + r(i) * 2.4; if (r(i + 40) < (water ? 0.35 : 0.75)) house(x + w / 2, -2.2 - r(i + 9) * 0.6, w, 1.1 + r(i + 3) * 0.8, i); else tree(x + w / 2, -1.8, 0.9 + r(i) * 0.4); x += w + 0.5 }
  for (const side of [-1, 1]) for (let z = 0.8, i = 0; z < L.H + 8; z += 2.6, i++) { const x = side < 0 ? -2 - r(i + side) * 2 : L.W + 2 + r(i + side) * 2; if (i % 3 === 1 && !water) house(x + side * 1.4, z, 2.6, 1.3 + r(i) * 0.7, i + 3); else tree(x, z, 0.8 + r(i * 3 + side) * 0.5); tree(x + side * 4, z + 1, 1.1) }
  for (let x = -6; x < L.W + 6; x += 2.2) if (r(x + 77) < 0.6) solid.ball(0.3, water ? '#4a8a48' : '#5aa850', [x, water ? -0.9 : 0.1, L.H + 1.4 + r(x) * 2], [1.4, water ? 0.3 : 1, 1], 8)
  if (L.theme === 'cho' || L.theme === 'tet') for (let x = 0.5; x < L.W; x += 1.6) solid.ball(0.16, '#ff4a2a', [x, 1.5 + sin(x * 2) * 0.1, -0.6], [1, 1.2, 1], 8).box(0.02, 0.4, 0.02, '#4a3020', [x, 1.8, -0.6])
  group.add(mesh(solid.build(), paint({ roughness: 0.82 })))
  // Nước ngập trong sân và nhà
  const wet = new Builder(); let flood = false
  L.g.forEach((row, z) => [...row].forEach((c, x) => { if (c === ':') { flood = true; wet.box(1, 0.02, 1, K.water, [x + 0.5, 0.14, z + 0.5]) } }))
  if (flood) group.add(new THREE.Mesh(wet.build(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false })))
  let sea: THREE.Mesh | null = null
  if (water) {
    const g = new THREE.PlaneGeometry(160, 120, 80, 60).rotateX(-PI / 2)
    sea = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: K.water, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.88, flatShading: true }))
    sea.position.set(L.W / 2, -0.45, L.H / 2); group.add(sea)
  }
  // Xe tải (hoặc ghe máy trên sông)
  const trucks = L.trucks.map((T) => {
    const b = new Builder(), g = new THREE.Group(), w = T.x1 - T.x0, d = T.z1 - T.z0, cz = (T.z0 + T.z1) / 2, color = L.trucks.length > 1 ? (T.team ? '#2f7fe8' : '#e8483a') : '#2f9ec4', flipX = L.trucks.length > 1 && T.team === 1
    b.box(w, 0.06, d, '#8a6a48', [T.x0 + w / 2, 0.03, cz])
    for (let z = T.z0 + 0.5; z < T.z1; z += 1) b.box(w, 0.012, 0.05, '#6a4a30', [T.x0 + w / 2, 0.065, z])
    for (const q of L.boxes) if (q.k === 'board' && q.x0 >= T.x0 - 0.2 && q.x1 <= T.x1 + 0.2) b.box(q.x1 - q.x0, q.y1, q.z1 - q.z0, color, [(q.x0 + q.x1) / 2, q.y1 / 2, (q.z0 + q.z1) / 2])
    const cx = flipX ? T.x0 - 0.65 : T.x1 + 0.65
    // Đấu hai đội thì hai xe đâu đuôi nhau, chỉ vẽ thùng kẻo đầu xe chồng lên sân bên kia
    const duel = L.trucks.length > 1
    if (!duel) b.bevel(1.15, CAB_H - 0.2, d * 0.92, 0.12, color, [cx, (CAB_H - 0.2) / 2 + 0.2, cz]).bevel(0.8, 0.08, d * 0.8, 0.02, '#f8f0e0', [cx, CAB_H + 0.02, cz]).box(0.06, 0.36, d * 0.7, '#a8d8f0', [cx + (flipX ? -0.58 : 0.58), CAB_H - 0.3, cz])
    for (const x of duel ? [T.x0 + 0.7, T.x1 - 0.7] : [T.x0 + 0.7, T.x1 - 0.4, cx]) for (const z of [T.z0 - 0.15, T.z1 + 0.15]) b.cyl(0.34, 0.34, 0.24, '#2a2630', [x, 0.12, z], [PI / 2, 0, 0]).cyl(0.14, 0.14, 0.26, '#c8d0dc', [x, 0.12, z], [PI / 2, 0, 0])
    g.add(mesh(b.build(), paint())); group.add(g); return g
  })
  const lifts = L.lift.map((c) => { const b = new Builder().box(0.98, 0.14, 0.98, '#c8a040', [0, -0.07, 0]).box(0.04, 2, 0.04, '#6a6a70', [-0.46, -1.1, -0.46]).box(0.04, 2, 0.04, '#6a6a70', [0.46, -1.1, -0.46]); const m = mesh(b.build(), paint()); m.position.set(c.x + 0.5, 0, c.z + 0.5); group.add(m); return m })
  return { group, glass, sea, trucks, lifts, K, road }
}

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<MoverGame> {
  const st = new Stage(el, { maxDpr: 1.5 }), sc = st.scene, fx = new Particles(900), read = new EventReader()
  sc.add(fx.points)
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 500), sun = new THREE.DirectionalLight('#fff0d8', 1.9), hemi = new THREE.HemisphereLight('#e8f4ff', '#806050', 1.25)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sc.add(sun, sun.target, hemi)
  const solidM = paint({ roughness: 0.55 }), hurtM = paint({ roughness: 0.9, color: '#9a8a86' }), ghostM = paint({ emissive: '#8a40ff', emissiveIntensity: 0.55 })
  const ui = document.createElement('div'); ui.className = 'mv'; st.hud.append(ui)
  const div = (c: string, at: HTMLElement = ui) => { const d = document.createElement('div'); d.className = c; at.append(d); return d }
  const marks = div('mv-marks'), side = div('mv-side'), goals = div('mv-goals'), card = div('mv-card'), note = new Notice(st.hud)
  const said = new Map<string, number>()
  let L: Level, built: ReturnType<typeof scene> | null = null, f: Frame, key = '', time = 0, sideKey = '', goalKey = '', music = '', needTold = 0, phase = '', fw = 0, fh = 0
  type Thing = { root: THREE.Group; k: number; o: number; squash: number; cord?: THREE.Mesh }
  type Man = { hero: Hero; tag: THREE.Sprite; arrow: THREE.Mesh; gear: THREE.Mesh | null; g: number; ring: THREE.Mesh; step: number }
  const things: (Thing | undefined)[] = [], men: Man[] = [], bikes: THREE.Group[] = [], wets: THREE.Mesh[] = [], warns: THREE.Mesh[] = []
  const arrowG = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0.75, 0), new THREE.Vector2(0.3, 0.3), new THREE.Vector2(0.3, 0.12), new THREE.Vector2(-0.1, 0.12), new THREE.Vector2(-0.1, -0.12), new THREE.Vector2(0.3, -0.12), new THREE.Vector2(0.3, -0.3)])).rotateX(-PI / 2)
  const ringG = new THREE.RingGeometry(0.34, 0.44, 24).rotateX(-PI / 2), cordG = new THREE.BoxGeometry(1, 0.035, 0.035), wetG = new THREE.CircleGeometry(0.8, 20).rotateX(-PI / 2)
  const flat = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: false, side: THREE.DoubleSide })
  const cordM = flat('#20181c'), wetM = flat('#8ad0ff', 0.45), warnM = flat('#ff3a2a', 0.4)

  const clear = () => {
    for (const t of things) if (t) { sc.remove(t.root); if (t.cord) sc.remove(t.cord) }
    things.length = 0
    if (built) { sc.remove(built.group); built.group.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose?.() }) }
    for (const m of [...wets, ...warns, ...bikes]) sc.remove(m)
    wets.length = warns.length = bikes.length = 0; marks.innerHTML = ''; tags.length = 0
  }
  const load = (s: MoverGame) => {
    clear(); key = s.key; L = build(specOf(s.key)); built = scene(L); sc.add(built.group)
    const K = built.K
    sc.background = new THREE.Color(K.sky); sc.fog = new THREE.Fog(K.sky, 75, 140)
    sun.intensity = K.night ? 1.25 : 1.9; sun.color.set(K.night ? '#c8d0ff' : '#fff0d8'); hemi.intensity = K.night ? 1.15 : 1.25
    sun.position.set(L.W / 2 - 9, 22, L.H / 2 + 8); sun.target.position.set(L.W / 2, 0, L.H / 2)
    const R = max(L.W, L.H) * 0.62; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix()
    L.lanes.forEach((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, L.H).rotateX(-PI / 2), warnM); m.position.set(x + 0.5, 0.03, L.H / 2); m.userData.lane = x; m.visible = false; sc.add(m); warns.push(m) })
    said.clear(); fw = 0; sideKey = goalKey = ''; needTold = 0; phase = ''; note.clear()
  }
  const aim = () => {
    if (fw === st.W && fh === st.H) return
    fw = st.W; fh = st.H
    f = frame(L, st.W / st.H, 0.09, 0.015)
    cam.position.set(...f.pos); cam.lookAt(f.x, f.y, f.z); cam.aspect = st.W / st.H; cam.updateProjectionMatrix()
  }

  // ---- Nhãn và mũi tên bằng HTML, đặt theo điểm 3D
  const tags: HTMLDivElement[] = []; let used = 0
  const tag = (cls: string, html: string, x: number, y: number, z: number) => {
    const d = tags[used] ?? (tags[used] = div('', marks)); used++
    const p = project(f, st.W / st.H, x, y, z)
    d.className = 'mv-at ' + cls; if (d.dataset.h !== html) { d.dataset.h = html; d.innerHTML = html }
    d.style.transform = `translate(${((p.x + 1) / 2) * st.W}px, ${((1 - p.y) / 2) * st.H}px)`; d.hidden = false
  }
  /** Chữ nảy lên rồi tự tắt. */
  const pop = (cls: string, text: string, x: number, y: number, z: number) => { const p = project(f, st.W / st.H, x, y, z), d = div('mv-at mv-pop ' + cls, ui); d.textContent = text; d.style.transform = `translate(${((p.x + 1) / 2) * st.W}px, ${((1 - p.y) / 2) * st.H}px)`; setTimeout(() => d.remove(), 1300) }
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'))

  // ---- Sự kiện
  const E = (x: number, y: number, z: number, color: string, o: Partial<Parameters<Particles['emit']>[0]> = {}) => fx.emit({ x, y, z, color, spread: 2, size: 0.2, life: 0.7, gravity: -5, n: 12, ...o })
  const news = (e: GameEvent, s: MoverGame) => {
    const k = e.k, x = e.x ?? 0, y = e.y ?? 0.5, z = e.z ?? 0
    const thing = () => tr(def(e.a as number).name)
    if (k === 'start') { sfx('go'); note.big('Bắt đầu!', s.mode === 'mini' ? L.tip : s.mode === 'movein' ? 'Bưng đồ vào đúng chỗ trong nhà' : s.mode === 'duel' ? 'Đội nào chất đủ đồ lên xe trước thì thắng' : 'Khiêng hết đồ lên xe tải', { tone: 'gold', icon: ICON.truck }) }
    else if (k === 'grab') sfx('pickup', 0.5)
    else if (k === 'drop') sfx('land', 0.25)
    else if (k === 'need') { sfx('beep', 0.5); if (time > needTold + 9) { needTold = time; note.big(msg('Món này cần {0} người', e.a as number), 'Rủ thêm bạn cầm vào đầu bên kia', { tone: 'info', icon: ICON.two, ms: 2000 }) } }
    else if (k === 'loaded' && s.mode !== 'movein' && s.mode !== 'mini' && s.phase === 'play' && time > (said.get(String(e.a)) ?? 0)) { said.set(String(e.a), time + 2); const [got, all] = s.count[(e.b as number) ?? 0] ?? [0, 0]; sfx('item', 0.8); E(x, 0.7, z, '#7ae870', { n: 16, vy: 2.5, glow: 0.7 }); note.toast(msg('{0} đã lên xe ({1}/{2})', msg(def(e.a as number).name), got, all), { tone: 'good', icon: ICON.box, ms: 1800 }) }
    else if (k === 'placed') { sfx('ok', 0.8); E(x, 0.7, z, '#7ae870', { n: 16, vy: 2.5, glow: 0.7 }) }
    else if (k === 'thud') { const id = String(e.a), t = things.find((q) => q && hypot(q.root.position.x - x, q.root.position.z - z) < 0.6); if (t) t.squash = min(1, (e.b as number) / 6); sfx(/mirror|aquarium|vase|dishes|tv/.test(id) ? 'glass' : /jar|mortar|safe|statue|censer|washer|fridge/.test(id) ? 'brick' : /mattress|rice|mat|sofa/.test(id) ? 'drop' : 'wood', min(1, (e.b as number) / 7)); E(x, 0.15, z, '#d8c8a8', { n: 6, gravity: -1, size: 0.16 }) }
    else if (k === 'crack') { sfx('glass', 0.5); E(x, 0.6, z, '#ffffff', { n: 8 }); if ((e.b as number) > 0) pop('bad', tr('Sứt rồi! Còn {0}%', e.b as number), x, 1.6, z) }
    else if (k === 'break') { sfx('shatter'); E(x, 0.6, z, def(e.a as number).col, { n: 30, spread: 3.4, size: 0.24, life: 1.1, vy: 2.5 }); E(x, 0.6, z, '#ffffff', { n: 14, vy: 3 }); note.big(msg('Vỡ mất {0}!', msg(def(e.a as number).name)), 'Bị cộng 6 giây, hàng mới sẽ giao lại', { tone: 'bad', icon: ICON.crack }) }
    else if (k === 'window') { sfx('glass'); E(x, 0.7, z, '#bfeaff', { n: 30, spread: 3, vy: 1.5 }) }
    else if (k === 'unplug') { sfx('cork'); E(x, 0.3, z, '#ffe060', { n: 8, glow: 1 }) }
    else if (k === 'cord') sfx('beep', 0.4)
    else if (k === 'rip') { sfx('zap'); E(x, 0.3, z, '#ffe060', { n: 22, glow: 1, spread: 3 }); note.toast(msg('{0} bị giật đứt dây điện, nhớ rút phích trước', msg(thing())), { tone: 'bad', icon: ICON.warn }) }
    else if (k === 'water' || k === 'splash' || k === 'spill') { sfx('splash', 0.8); E(x, 0.2, z, '#9ad8ff', { n: 24, vy: 3 }) }
    else if (k === 'slip') sfx('swish', 0.6)
    else if (k === 'slap') sfx('hit', 0.5)
    else if (k === 'dizzy') { sfx('hurt', 0.6); E(x, y, z, '#ffe060', { n: 8, glow: 1 }) }
    else if (k === 'jump') sfx('jump', 0.3)
    else if (k === 'boing') { sfx('boing', 0.8) }
    else if (k === 'toss') { sfx('swish'); if ((e.b as number) > 1) pop('', tr('Ném đôi!'), x, 1.8, z) }
    else if (k === 'swish') { sfx('ok'); pop('', tr('Vào xe!'), x, 1.8, z) }
    else if (k === 'sync') sfx('tick', 0.5)
    else if (k === 'nothrow' || k === 'noroom' || k === 'notilt') { sfx('empty', 0.6); pop('', tr(k === 'nothrow' ? 'Nặng quá, không ném được' : k === 'notilt' ? 'Món này không lật được' : 'Vướng, không lật được'), x, y + 0.6, z) }
    else if (k === 'tilt') sfx('shake', 0.4)
    else if (k === 'gear') sfx('rack', 0.5)
    else if (k === 'gentle') { sfx('bell', 0.4); note.toast(msg('Nhẹ tay với {0}', msg(thing())), { tone: 'bad', icon: ICON.warn }) }
    else if (k === 'back') { sfx('down', 0.5); note.toast(msg('{0} bị kẹt, đưa về chỗ cũ', msg(thing())), { icon: ICON.box }) }
    else if (k === 'lost') sfx('pickup', 0.4)
    else if (k === 'calm') { sfx('heal', 0.6); E(x, 0.6, z, '#ff9ac0', { n: 10, vy: 2 }) }
    else if (k === 'lift') sfx('gasp', 0.4)
    else if (k === 'bike') sfx('engine', 0.4)
    else if (k === 'run') sfx('tick', 0.3)
    else if (k === 'wave') { sfx('wave'); note.toast('Sóng lớn sắp tới, giữ đồ cho chắc', { tone: 'bad', icon: ICON.warn }) }
    else if (k === 'wind') { sfx('dark', 0.7); note.toast('Gió giật sắp tới, đồ nhẹ dễ bay', { tone: 'bad', icon: ICON.warn }) }
    else if (k === 'ghost') { sfx('magic'); E(x, 0.8, z, '#c080ff', { n: 26, glow: 1, gravity: 1 }); note.toast(msg('Ma nhập {0}! Lại đập một cái cho tỉnh', msg(thing())), { tone: 'bad', icon: ICON.warn }) }
    else if (k === 'fuse') { sfx('flame', 0.5); E(x, 0.15, z, '#ffd040', { n: 20, glow: 1, life: 1.3, spread: 0.7 }) }
    else if (k === 'bang') { sfx('boom', 0.8); fx.boom(x, 0.3, z, 0.3) }
    else if (k === 'unstick') sfx('boing', 0.3)
    else if (k === 'allin') { sfx('win', 0.7); if (s.mode === 'coop' || s.mode === 'daily' || s.mode === 'endless') note.big('Đủ đồ lên xe rồi!', 'Ra xe bấm Buộc dây cho chắc kẻo rớt dọc đường', { tone: 'gold', icon: ICON.truck, ms: 2800 }) }
    else if (k === 'tie') sfx('tape', 0.8)
    else if (k === 'hurry') { sfx('beep'); note.big('Sắp hết giờ!', 'Món nhẹ khiêng trước', { tone: 'bad', icon: ICON.clock }) }
    else if (k === 'drive') { sfx('engine'); note.clear(); note.big('Xe lăn bánh!', (e.a as number) ? 'Chằng chưa chắc, coi chừng rớt' : 'Chất kỹ lắm, chạy êm ru', { tone: (e.a as number) ? 'bad' : 'good', icon: ICON.truck }) }
    else if (k === 'fall') { sfx('brick'); E(x, y, z, def(e.a as number).col, { n: 14 }); note.toast(msg('Rớt {0} dọc đường, thêm 5 giây', msg(thing())), { tone: 'bad', icon: ICON.crack }) }
    else if (k === 'badge') note.toast(msg('Thành tích: {0}', msg(BADGES[e.a as string])), { tone: 'gold', icon: ICON.star, ms: 4500 })
    else if (k === 'over') { sfx(e.a ? 'win' : 'lose'); note.clear(); note.big(s.note, s.stars ? msg('Thời gian {0}', clock(s.time + s.pen)) : undefined, { tone: e.a ? 'gold' : 'bad', icon: ICON.star, ms: 3400 }) }
  }

  const item = (i: number, q: MoverGame['it'][number], dt: number) => {
    const [k, x, y, z, a, o, hp, fl] = q
    let t = things[i]
    if (t && (t.k !== k || t.o !== o)) { sc.remove(t.root); if (t.cord) sc.remove(t.cord); t = undefined }
    if (!t) { t = things[i] = { root: itemMesh(k, o, solidM), k, o, squash: 0 }; t.root.position.set(x, y, z); t.root.rotation.y = -a; sc.add(t.root) }
    const g = t.root, far = hypot(g.position.x - x, g.position.z - z) > 2
    const bob = fl & F.poss ? 0.25 + sin(time * 9 + i) * 0.1 : has(def(k), 'a') && !q[8].length ? abs(sin(time * 7 + i * 2)) * 0.06 : 0
    g.position.set(far ? x : damp(g.position.x, x, 25, dt), far ? y : damp(g.position.y - (g.userData.bob ?? 0), y, 25, dt) + bob, far ? z : damp(g.position.z, z, 25, dt)); g.userData.bob = bob
    g.rotation.y += atan2(sin(-a - g.rotation.y), cos(-a - g.rotation.y)) * min(1, dt * 25)
    t.squash = max(0, t.squash - dt * 4)
    const s = sin(t.squash * PI) * 0.22; g.scale.set(1 + s * 0.6, 1 - s, 1 + s * 0.6)
    g.visible = !(fl & F.gone)
    const mat = fl & F.poss ? ghostM : hp < 55 ? hurtM : solidM
    ;(g.children[0].children[0] as THREE.Mesh).material = mat
    if (fl & F.plug) {
      const [px, pz] = [q[10], q[11]], c = t.cord ?? (t.cord = new THREE.Mesh(cordG, cordM)); if (!c.parent) sc.add(c)
      const dx = x - px, dz = z - pz, len = max(0.05, hypot(dx, dz))
      c.position.set(px + dx / 2, floorH(L, px, pz) + 0.06, pz + dz / 2); c.rotation.y = -atan2(dz, dx); c.scale.x = len
    } else if (t.cord) { sc.remove(t.cord); t.cord = undefined }
  }

  const man = (i: number, q: number[], s: MoverGame, dt: number) => {
    const P = ctx.players[i]; if (!P) return
    let m = men[i]
    if (!m) {
      const hero = new Hero(P.slot, P.color), tag = label(P.name, '#fff4dc', 0.42), arrow = new THREE.Mesh(arrowG, flat(P.color)), ring = new THREE.Mesh(ringG, flat(P.color))
      ;(tag.material as THREE.SpriteMaterial).depthTest = false; tag.renderOrder = 30; hero.root.scale.setScalar(0.74); arrow.renderOrder = 8
      sc.add(hero.root, tag, arrow, ring); m = men[i] = { hero, tag, arrow, ring, gear: null, g: 0, step: 0 }
    }
    const [x, y, z, a, sp, stun, hold, charge, gear, fl, mx, my] = q, r = m.hero.root, far = hypot(r.position.x - x, r.position.z - z) > 2
    r.position.set(far ? x : damp(r.position.x, x, 25, dt), far ? y : damp(r.position.y, y, 20, dt), far ? z : damp(r.position.z, z, 25, dt))
    const face = PI / 2 - a; r.rotation.y += atan2(sin(face - r.rotation.y), cos(face - r.rotation.y)) * min(1, dt * 18)
    m.step += dt * (4 + sp * 3.2)
    const pose = stun > 0 ? POSES.dizzy(time) : fl & 1 ? POSES.flail(time) : y > floorH(L, x, z) + 0.25 ? POSES.jump() : fl & 2 ? POSES.smash(time, 0.45) : s.phase === 'over' ? (s.stars ? POSES.cheer(time + i) : POSES.sad(time)) : sp > 0.3 ? POSES.run(m.step, min(1, sp / 3)) : POSES.idle(time + i)
    m.hero.set(pose, dt)
    if (hold >= 0 && stun <= 0) {
      r.updateMatrixWorld(true)
      const hx = r.position.x + cos(a) * 0.38, hz = r.position.z + sin(a) * 0.38, hy = r.position.y + (hold >= 0 && (things[hold]?.root.position.y ?? 0) > y + 0.15 ? 0.62 : 0.45)
      for (const h of [0, 1] as const) { const off = h ? -0.16 : 0.16; m.hero.reach(h, new THREE.Vector3(hx + sin(a) * off, hy, hz - cos(a) * off)) }
    }
    if (gear !== m.g) { if (m.gear) { m.hero.head.remove(m.gear); m.gear.geometry.dispose() } m.gear = null; m.g = gear; if (gear) { m.gear = mesh(gearGeo(gear), solidM); m.gear.position.y = 0.45; m.hero.head.add(m.gear) } }
    m.tag.position.set(r.position.x, r.position.y + 1.7, r.position.z)
    const pull = hypot(mx, my) > 0.25
    m.arrow.visible = hold >= 0 && pull; if (m.arrow.visible) { m.arrow.position.set(r.position.x + mx * 0.45, r.position.y + 0.05, r.position.z + my * 0.45); m.arrow.rotation.y = -atan2(my, mx); m.arrow.scale.setScalar(0.75 + hypot(mx, my) * 0.35) }
    m.ring.position.set(r.position.x, floorH(L, x, z) + 0.035, r.position.z); m.ring.scale.setScalar(charge > 0 ? 1 + charge * 1.1 : 1)
  }

  const hud = (s: MoverGame) => {
    const coop = s.mode === 'coop' || s.mode === 'movein' || s.mode === 'daily' || s.mode === 'endless', [got, all] = s.count[0] ?? [0, 0], t = s.time + s.pen
    if (s.phase === 'tie') note.goal('Ra xe buộc dây cho chắc', s.tie, msg('{0}%', floor(s.tie * 100)))
    else if (s.phase === 'ready' || s.phase === 'over' || s.phase === 'drive') note.goal(null)
    else if (s.mode === 'duel') note.goal(msg('Đỏ {0}/{1} món, Xanh {2}/{3} món', s.count[0]?.[0] ?? 0, s.count[0]?.[1] ?? 0, s.count[1]?.[0] ?? 0, s.count[1]?.[1] ?? 0), max(got / (all || 1), (s.count[1]?.[0] ?? 0) / (s.count[1]?.[1] || 1)), clock(s.left))
    else if (s.mode === 'mini') note.goal(L.name, undefined, msg('{0} điểm, còn {1}', s.score, clock(s.left)))
    else note.goal(msg(s.mode === 'movein' ? 'Bày đồ đúng chỗ: {0}/{1} món' : 'Khiêng lên xe: {0}/{1} món', got, all), got / (all || 1), clock(t))
    const medal = !coop || s.mode === 'endless' ? '' : s.medals.map((m, i) => `<p class="m${i}${t > m ? ' gone' : ''}"><b></b><span>${clock(m)}</span></p>`).join('')
    const extra = s.mode === 'endless' ? `<p>${esc(tr('Xong {0} căn', s.round))}</p><p>${esc(tr('Còn {0}', clock(s.left)))}</p>` : s.mode === 'duel' ? `<p>${esc(tr('Tiền hàng: Đỏ {0}, Xanh {1}', s.money[0], s.money[1]))}</p>` : ''
    const html = (medal ? `<h4>${esc(tr('Huy chương'))}</h4>` + medal : '') + extra + (s.pen ? `<p class="pen">${esc(tr('Phạt +{0} giây', s.pen))}</p>` : '')
    if (html !== sideKey) { sideKey = html; side.innerHTML = html; side.hidden = !html }
    side.hidden = !html || s.phase === 'ready'
    const list = s.hidden || s.phase === 'ready' ? '' : s.goals.map(([g, v]) => `<p class="${v ? 'met' : ''}"><i></i>${esc(tr(GOALS[g] ?? g))}</p>`).join('')
    if (list !== goalKey) { goalKey = list; goals.innerHTML = list ? `<h4>${esc(tr('Thử thách thêm'))}</h4>` + list : ''; goals.innerHTML = list ? goals.innerHTML : '' }
    goals.hidden = !list
    const ready = s.phase === 'ready'
    card.hidden = !ready
    if (ready && phase !== 'ready' + s.key + s.round) {
      const world = s.mode === 'coop' ? tr(WORLDS[worldOf(s.lv)].name) : ''
      card.innerHTML = `<small>${esc(world ? tr('Màn {0} · {1}', s.lv + 1, world) : tr(s.mode === 'duel' ? 'Đấu hai đội' : s.mode === 'movein' ? 'Dọn vào nhà mới' : s.mode === 'mini' ? 'Trò nhỏ' : s.mode === 'endless' ? 'Ca không nghỉ' : 'Nhà hôm nay'))}</small><h2>${esc(tr(L.name))}</h2><p>${esc(tr(s.mode === 'movein' ? 'Đồ đang ở trên xe và ngoài sân. Bưng vào đúng khung phát sáng' : L.tip))}</p><em>${esc(tr('Đẩy cần để đi, nút Cầm để nhấc, món nặng thì rủ thêm người'))}</em>`
    }
    phase = ready ? 'ready' + s.key + s.round : ''
  }

  return {
    render(s, dt) {
      time += dt
      if (s.key !== key) load(s)
      const B = built!
      aim(); used = 0
      for (let i = 0; i < s.it.length; i++) item(i, s.it[i], dt)
      s.pl.forEach((q, i) => man(i, q, s, dt))
      for (let i = 0; i < B.glass.length; i++) if (B.glass[i]) B.glass[i].visible = !s.broke.includes(i)
      // Xe lăn bánh: thùng xe và đồ còn nằm trong thùng cùng trôi đi
      const gone = s.phase === 'drive' || (s.phase === 'over' && s.stars > 0) ? max(0, (s.phase === 'over' ? 4.8 : s.t) - 0.6) ** 2 * 0.55 : 0
      B.trucks.forEach((g) => { g.position.x = s.ox + gone; g.position.y = s.phase === 'drive' ? abs(sin(time * 22)) * 0.03 : 0 })
      if (gone) { const T = L.trucks[0]; s.it.forEach((q, i) => { const t = things[i]; if (t && q[1] > T.x0 + s.ox - 0.3 && q[1] < T.x1 + s.ox + 0.3 && q[3] > T.z0 - 0.3 && q[3] < T.z1 + 0.3) t.root.position.x = q[1] + gone }) }
      for (const l of B.lifts) l.position.y = liftH(s.time)
      if (B.sea) { const p = B.sea.geometry.attributes.position, big = s.wave[2] === 2 ? 3 : 1; for (let i = 0; i < p.count; i++) p.setY(i, sin(p.getX(i) * 0.9 + time * 1.6) * cos(p.getZ(i) * 0.8 + time) * 0.07 * big); p.needsUpdate = true }
      warns.forEach((m) => (m.visible = s.warn.includes(m.userData.lane) && sin(time * 14) > -0.2))
      while (bikes.length < s.bikes.length) { const b = new THREE.Group(), m = mesh(itemGeo(KIND.moto), solidM); m.rotation.y = -PI / 2; m.scale.set(1, 1, 1.2); b.add(m); sc.add(b); bikes.push(b) }
      bikes.forEach((b, i) => { const q = s.bikes[i]; b.visible = !!q; if (q) { b.position.set(q[0], 0, q[1]); b.rotation.y = q[2] > 0 ? 0 : PI } })
      while (wets.length < s.wet.length) { const m = new THREE.Mesh(wetG, wetM); sc.add(m); wets.push(m) }
      wets.forEach((m, i) => { const q = s.wet[i]; m.visible = !!q; if (q) m.position.set(q[0], floorH(L, q[0], q[1]) + 0.02, q[1]) })
      if (s.wave[2] === 2 && Math.random() < dt * 40) E(Math.random() * L.W, 0.6, Math.random() * L.H, L.wind ? '#e8f0d0' : '#c8ecff', { vx: s.wave[0] * 5, vz: s.wave[1] * 5, gravity: 0, n: 2, size: 0.1, spread: 0.5 })

      // Nhãn đồ: đang khiêng hoặc có người đứng gần thì hiện tên, số người cần
      const playing = s.phase === 'play'
      if (playing) {
        const near: [number, number][] = []
        s.it.forEach((q, i) => {
          if (q[7] & (F.gone | F.in | F.ok)) return
          const held = q[8].length; let d = held ? 0 : 9
          if (!held) s.pl.forEach((p) => { if (p[6] < 0) d = min(d, hypot(p[0] - q[1], p[2] - q[3])) })
          if (held ? q[9] > 1 : d < 1.25) near.push([held ? 0 : d, i])
        })
        near.sort((a, b) => a[0] - b[0])
        const shown: [number, number][] = []
        for (const [, i] of near) {
          if (shown.length >= 5) break
          const q = s.it[i], d = def(q[0]), top = q[2] + shape(q[0], q[5]).h + 0.45
          if (shown.some(([x, z]) => abs(x - q[1]) < 2.2 && abs(z - q[3]) < 1.1)) continue
          shown.push([q[1], q[3]])
          const have = q[8].length, short = have < q[9]
          tag('mv-name' + (have ? (short ? ' short' : ' ok') : ''), `<b>${esc(tr(d.name))}</b><span>${esc(have ? tr('{0}/{1} người', have, q[9]) : q[9] > 1 ? tr('cần {0} người', q[9]) : tr('một người'))}${d.fr > 0.45 ? ' · ' + esc(tr('dễ vỡ')) : ''}</span>`, q[1], top, q[3])
        }
        // Mũi tên tới món còn sót, ít món thì ghi cả tên
        const left = s.it.map((q, i) => i).filter((i) => (s.it[i][7] & F.req) && !(s.it[i][7] & (F.in | F.ok | F.gone)) && !s.it[i][8].length)
        const few = left.length <= 4
        for (const i of left) { const q = s.it[i]; if (s.mode !== 'duel') tag(few ? 'mv-left few' : 'mv-left', few ? `<span>${esc(tr(def(q[0]).name))}</span><i></i>` : '<i></i>', q[1], q[2] + shape(q[0], q[5]).h + 0.15, q[3]) }
        // Xếp nhà: khung chỗ cần đặt
        if (s.mode === 'movein') { let n = 0; for (const i of left) { const home = L.items[i]; if (home && n++ < 4) tag('mv-home', `<span>${esc(tr(def(home.k).name))}</span>`, home.x, floorH(L, home.x, home.z) + 0.1, home.z) } }
      }
      if (s.mode !== 'duel' && s.mode !== 'movein' && s.mode !== 'mini' && (playing || s.phase === 'tie' || s.phase === 'ready')) { const T = L.trucks[0]; tag('mv-truck', `<span>${esc(tr(s.phase === 'tie' ? 'Buộc dây ở đây' : 'Chất đồ vào đây'))}</span><i></i>`, (T.x0 + T.x1) / 2 + s.ox, 0.9, T.z0 + 0.4) }
      read.read(s.ev, (e) => news(e, s))
      for (let i = used; i < tags.length; i++) tags[i].hidden = true
      hud(s)
      const want = s.phase === 'play' && s.left <= 30 && s.mode !== 'mini' ? 'tense' : L.music
      if (ctx.mode !== 'phone' && want !== music) { music = want; playMusic(want) }
      fx.update(dt)
      st.render([cam], [{ x: 0, y: 0, w: st.W, h: st.H }], dt)
    },
    resize() { st.resize(); fw = 0 },
    dispose() { clear(); for (const m of men) if (m) { sc.remove(m.hero.root, m.tag, m.arrow, m.ring) } note.dispose(); ui.remove(); arrowG.dispose(); ringG.dispose(); cordG.dispose(); wetG.dispose(); st.dispose() },
  }
}
