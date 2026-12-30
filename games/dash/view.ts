import { clamp, damp, EventReader, getLang, rng, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, canvasTex, Hero, mesh, paint, Particles, POSES, scatter, sky, Splitter, Stage, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { barAng, course, MAPS, orb, pose, wind, type Course, type Hz, type Pc } from './course'
import { cycle, FRUITS, kinds, lamp } from './arenas'
import * as P from './props'
import { NGO, pen as penAt } from './trials'
import { parts } from './wardrobe'
import { SINK } from './body'
import { geo } from './models'
import { nest, type DashGame, type Pl } from './sim'

const { sin, cos, PI, max, min, abs, hypot } = Math
interface HV { h: Hero; g: THREE.Group; ph: number; vy: number; y: number; tag: HTMLElement; sh: THREE.Mesh; buoy: THREE.Mesh; egg: THREE.Mesh; kite: THREE.Mesh; fl: number; px: number; pz: number; sp: number; wr: number; worn: THREE.Mesh[]; sack: THREE.Mesh; yoke: THREE.Mesh; durian: THREE.Mesh; paddle: THREE.Mesh; ring: THREE.Mesh; stars: THREE.Group }
interface PV { p: Pc; o: THREE.Object3D; brk: number; vy: number }
/** Dựng hình một tấm sàn, gốc ở mặt trên. */
function slab(B: Builder, p: Pc, at: [number, number, number] = [0, 0, 0], sl = 0) {
  const { hx, hz, h } = p, rx = Math.atan(sl), k = 1 / cos(rx), put = (w: number, hh: number, d: number, c: string, x: number, y: number, z: number) => B.bevel(w, hh, d * k, Math.min(0.05, hh * 0.3), c, [at[0] + x, at[1] + y - z * sl, at[2] + z], [rx, 0, 0])
  if (p.m === 'bam') { const n = Math.round((hz * 2) / 0.42), d = (hz * 2) / n; for (let i = 0; i < n; i++) B.cyl(0.19, 0.19, hx * 2, i % 5 === 0 ? '#c09a42' : i % 2 ? '#dcb95e' : '#e8c978', [at[0], at[1] - 0.17, at[2] - hz + d * (i + 0.5)], [0, 0, PI / 2], 8); for (const s of [-1, 1]) B.cyl(0.15, 0.15, hz * 2, '#8a6a2c', [at[0] + s * hx * 0.72, at[1] - 0.46, at[2]], [PI / 2, 0, 0], 8) }
  else if (p.m === 'plank') { const n = Math.max(2, Math.round((hz * 2) / 0.95)), d = (hz * 2) / n; for (let i = 0; i < n; i++) put(hx * 2, 0.24, d - 0.06, ['#d09a62', '#c48c54', '#dba872'][(i * 7) % 3], 0, -0.12, -hz + d * (i + 0.5)); for (const s of [-1, 0, 1]) put(0.3, h, hz * 2, '#7c5230', s * hx * 0.8, -0.24 - h / 2, 0) }
  else if (p.m === 'crate') { put(hx * 2 - 0.06, h, hz * 2 - 0.06, '#b07a44', 0, -h / 2 - 0.05, 0); for (let i = 0; i < 4; i++) put((hx * 2) / 4 - 0.07, 0.14, hz * 2 - 0.04, i % 2 ? '#d8a468' : '#e4b47a', -hx + ((i + 0.5) * hx) / 2, -0.07, 0); for (const s of [-1, 1]) put(hx * 2, 0.16, 0.12, '#e8402e', 0, -h * 0.55, s * (hz - 0.02)) }
  else if (p.m === 'stone') { const nx = 4, nz = Math.round(hz), w = (hx * 2) / nx, d = (hz * 2) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(w - 0.07, 0.4, d - 0.07, ['#b8a8a0', '#a89890', '#c8bab0'][(i * 5 + j * 3) % 3], -hx + w * (i + 0.5), -0.2, -hz + d * (j + 0.5)); put(hx * 2 - 0.3, h, hz * 2 - 0.3, '#75665f', 0, -0.35 - h / 2, 0) }
  else if (p.m === 'mud') { put(hx * 2, h, hz * 2, '#7a5236', 0, -h / 2 - 0.08, 0); put(hx * 2 - 0.3, 0.1, hz * 2 - 0.3, '#a0703f', 0, -0.05, 0); for (const s of [-1, 1]) put(0.24, 0.2, hz * 2, '#6fae48', s * hx, -0.06, 0) }
  return B
}
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<DashGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(38, 1, 0.5, 1500), mat = paint({ roughness: 0.55 }), fx = new Particles(2000), reader = new EventReader()
  scene.add(sky('#2f9ad8', '#a6e2ee', '#ffe9c0'), fx.points); scene.fog = new THREE.Fog('#cfeae4', 55, 190); stage.ambient('#3aa0dc', '#b8ecf0', '#fff4d8', '#3a9a94', 0.45)
  const real = new Set(ctx.players.filter((p) => !p.bot).map((p) => p.id)), cut = new Splitter(15, 10), pcs: THREE.PerspectiveCamera[] = [], focs: THREE.Vector3[] = [], pds: number[] = [], names: string[] = []
  let cams = [cam], rects = [{ x: 0, y: 0, w: stage.W, h: stage.H }], splitK = ''
  /** Ngoài tầm nhìn của mọi khung thì khỏi vẽ. */
  const off = (z: number) => (cams.length < 2 ? abs(z - foc.z) > 75 : focs.slice(0, cams.length).every((f) => abs(z - f.z) > 60))
  /** Khung đang chiếu người này: khung của chính họ, còn máy thì khung gần nhất. */
  const paneOf = (p: { id: string; z: number }) => { if (cams.length < 2) return 0; const k = names.findIndex((n) => n.split(',').includes(p.id)); if (k >= 0) return k; let b = 0; focs.slice(0, cams.length).forEach((f, i) => { if (abs(f.z - p.z) < abs(focs[b].z - p.z)) b = i }); return b }
  const hemi = new THREE.HemisphereLight('#e8f8ff', '#8a9a6a', 1.1), sun = new THREE.DirectionalLight('#fff0d0', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target)
  const wt = canvasTex(256, 256, (g) => { g.fillStyle = '#2f9c9a'; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 90; i++) { const x = r() * 256, y = r() * 256; g.strokeStyle = r() > 0.5 ? 'rgba(200,255,240,.22)' : 'rgba(10,80,100,.2)'; g.lineWidth = 2 + r() * 3; for (const dx of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + dx - 20, y); g.quadraticCurveTo(x + dx, y - 7, x + dx + 20, y); g.stroke() } } }, true); wt.repeat.set(70, 70)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.22, metalness: 0.1 })); water.receiveShadow = true; scene.add(water)
  const hud = document.createElement('div'); hud.className = 'da'; stage.hud.append(hud); hud.innerHTML = '<div class="da-split"></div><div class="da-m"></div><div class="da-t"></div><div class="da-bar"></div><div class="da-stat"></div><div class="da-tags"></div><div class="da-note"></div><div class="da-team"></div><div class="da-card"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, tags = $('.da-tags'), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), v3 = new THREE.Vector3(), who = ctx.players
  stage.fit = 1.6
  const size = () => stage.hud.style.setProperty('--u', String(clamp(min(stage.W / 62, stage.H / 34), 8, 34))); size(); playMusic('happy')
  let c: Course, key = '', world = new THREE.Group(), pv: PV[] = [], hv2: { h: Hz; o: THREE.Object3D; b?: THREE.Object3D }[] = [], time = 0, shake = 0, foc = new THREE.Vector3(), dist = 0, noteK = '', noteT = 0, topK = '', cardK = '', teamK = '', eggs = new Map<number, THREE.Mesh>()
  const mk = (n: string, col?: string) => mesh(geo(n, col), mat), own = new Set<THREE.BufferGeometry>(), keep = (g: THREE.BufferGeometry) => (own.add(g), g)
  const ringGeo = new THREE.RingGeometry(0.5, 0.7, 24).rotateX(-PI / 2), shadeGeo = new THREE.RingGeometry(0.45, 0.85, 24).rotateX(-PI / 2)
  const flat = (color: string, opacity = 0.75) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), ringM = P.TEAM.map((c) => flat(c, 0.9)), shadeM = flat('#c8201a', 0.55), lampM = ['#38d05a', '#ffc12e', '#ff2a20'].map((c) => new THREE.MeshBasicMaterial({ color: c }))
  const goldM = paint({ roughness: 0.25, metalness: 0.6, emissive: '#6a4a00' }), goldShade = flat('#ffc12e', 0.6)
  let stat = '', tiles: { p: Pc; icons: THREE.Mesh[]; pad: THREE.Mesh; lid: THREE.Mesh; mats: THREE.Material[] }[] = [], watcher: { h: Hero; lamp: THREE.Mesh } | null = null, crownM: THREE.Mesh | null = null, fill: THREE.Mesh[] = []
  const objs = new Map<number, { o: THREE.Object3D; sh?: THREE.Mesh }>()
  const setup = (s: DashGame) => {
    scene.remove(world); own.forEach((g) => g.dispose()); own.clear(); world.traverse((o: any) => o.isInstancedMesh && o.dispose()); watcher?.h.mat.dispose(); objs.clear(); tiles = []; watcher = null; crownM = null; fill = []; world = new THREE.Group(); scene.add(world); pv = []; hv2 = []; eggs.clear(); c = course(s.map, s.seed, s.k); dist = 0
    const B = new Builder(); let any = false
    for (const p of c.pcs) {
      let o: THREE.Object3D | null = null
      if (p.cyc !== undefined) {
        const g = (o = new THREE.Group()); g.add(mesh(keep(slab(new Builder(), p).build()), mat))
        const icons = FRUITS.map((_, i) => { const m = mesh(P.fruit(i), mat); m.scale.setScalar(1.35); return m }), mats = FRUITS.map((f) => flat(f.color, 0.85)), pad = new THREE.Mesh(keep(new THREE.PlaneGeometry(p.hx * 2 - 0.35, p.hz * 2 - 0.35).rotateX(-PI / 2)), mats[0]); pad.position.y = 0.02; const lid = mesh(P.lid(), mat); g.add(...icons, pad, lid); tiles.push({ p, icons, pad, lid, mats })
      }
      else if (p.m === 'boat') { o = mk('boat', ['#4ab0e8', '#ff8a4a', '#ffd23f', '#e86a9a'][p.id % 4]); o.scale.set(p.hx / 1.9, 1, p.hz / 1.45) } else if (p.m === 'leaf') { o = new THREE.Group(); const l = mk('leaf', p.y < -8 ? '#3a8a6a' : p.y < -3 ? '#4a9a4a' : '#6ab84a'); l.scale.setScalar(p.hx * 1.04); l.rotation.y = p.id * 1.3; o.add(l); if (p.id % 6 === 2) { const q = mk('lotus'); q.scale.setScalar(0.6); q.position.set(p.hx * 0.6, 0, p.hx * 0.5); o.add(q) } } else if (p.m === 'drum') { o = mk('drum'); o.scale.setScalar(p.hx / 1.5) } else if (p.m === 'door') { o = new THREE.Group(); const d = mk('door', '#e0b868'); d.position.y = -2.6; o.add(d) }
      else if (p.m === 'disc') { const b = new Builder(); b.cyl(p.hx, p.hx * 0.94, p.h, '#a86a3a', [0, -p.h / 2 - 0.02, 0], undefined, 40).cyl(p.hx - 0.12, p.hx - 0.12, 0.06, '#e8c890', [0, -0.03, 0], undefined, 40).torus(p.hx - 0.08, 0.12, '#e8402e', [0, -0.08, 0], [PI / 2, 0, 0]); if (p.tl) { for (let r = 1; r < p.hx - 0.3; r += 0.9) b.torus(r, 0.07, '#b8864a', [0, -0.03, 0], [PI / 2, 0, 0]); for (let i = 0; i < 24; i++) b.box(p.hx - 0.3, 0.05, 0.09, '#c89a58', [cos((i * PI) / 12) * p.hx * 0.48, -0.02, -sin((i * PI) / 12) * p.hx * 0.48], [0, (i * PI) / 12, 0]); b.torus(p.hx - 0.1, 0.28, '#8a5a2c', [0, 0.02, 0], [PI / 2, 0, 0]) } else for (let i = 0; i < 8; i++) b.box(p.hx * 0.86, 0.03, 0.2, i % 2 ? '#e8402e' : '#ffc12e', [cos((i * PI) / 4) * p.hx * 0.52, 0, -sin((i * PI) / 4) * p.hx * 0.52], [0, (i * PI) / 4, 0]); o = mesh(keep(b.build()), mat) }
      else if (p.m === 'belt') { const t = canvasTex(64, 128, (g) => { g.fillStyle = '#4a4660'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#ffc12e'; for (const y of [0, 64]) { g.beginPath(); g.moveTo(8, y + 46); g.lineTo(32, y + 18); g.lineTo(56, y + 46); g.lineTo(56, y + 34); g.lineTo(32, y + 6); g.lineTo(8, y + 34); g.fill() } }, true); t.repeat.set(1, p.hz / 1.4); const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(p.hx * 2 - 0.2, p.hz * 2).rotateX(-PI / 2)), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.receiveShadow = true; const b = new Builder(); b.box(p.hx * 2 - 0.1, p.h, p.hz * 2, '#6a4a34', [0, -p.h / 2 - 0.02, 0]); for (const s2 of [-1, 1]) b.cyl(0.12, 0.12, p.hz * 2, '#dcb95e', [s2 * (p.hx - 0.06), 0, 0], [PI / 2, 0, 0], 8); o = new THREE.Group(); o.add(m, mesh(keep(b.build()), mat)); o.userData.t = t; if (p.cv![1] > 0) m.rotation.y = PI }
      else if (p.mv || p.dip !== undefined || p.drop !== undefined) o = mesh(keep(slab(new Builder(), p).build()), mat)
      if (o) { o.position.set(p.x, p.y, p.z); world.add(o); pv.push({ p, o, brk: 0, vy: 0 }) } else { slab(B, p, [p.x, p.y, p.z], p.sl); any = true; if (p.m !== 'mud') for (const x of [-1, 1]) for (const z of [-1, 1]) B.cyl(0.2, 0.24, 14, '#6a4a30', [p.x + x * p.hx * 0.82, p.y - 7.4 - z * p.hz * 0.88 * (p.sl ?? 0), p.z + z * p.hz * 0.88], undefined, 8) }
    }
    if (any) world.add(mesh(keep(B.build()), mat))
    for (const h of c.hz) {
      // Giếng nước đứng thế chỗ cái cọc
      if (s.map === 'nuoc' && h.k === 'post') { world.add(mesh(P.well(), mat)); continue }
      const g = new THREE.Group(); let b: THREE.Object3D | undefined; g.position.set(h.x, h.y, h.z)
      if (h.k === 'bar') { const q = new Builder(); q.cyl(0.34, 0.42, max(0.5, h.y > 1.5 ? h.y : 0.5) + 0.5, '#8a5a34', [0, -0.25 - (h.y > 1.5 ? h.y / 2 - 0.3 : 0), 0], undefined, 14); for (let n = 0; n < h.n!; n++) { const a = (n * PI * 2) / h.n!, L = h.L; for (let k = 0; k < 6; k++) q.cyl(h.r, h.r, L / 6, k % 2 ? '#fff4dc' : h.y > 1.5 ? '#4a8ad0' : '#e8402e', [cos(a) * L * ((k + 0.5) / 6), 0, -sin(a) * L * ((k + 0.5) / 6)], [0, a, PI / 2], 12); q.ball(h.r * 1.5, '#ffc12e', [cos(a) * L, 0, -sin(a) * L]) } g.add(mesh(keep(q.build()), mat)) }
      else if (h.k === 'pend') { b = mk('jack'); const f = mesh(keep(new Builder().cyl(0.17, 0.2, h.L + 6.5, '#e8402e', [-5.6, -h.L / 2 - 2.6, 0], undefined, 10).cyl(0.17, 0.2, h.L + 6.5, '#e8402e', [5.6, -h.L / 2 - 2.6, 0], undefined, 10).cyl(0.16, 0.16, 12, '#ffc12e', [0, 0.1, 0], [0, 0, PI / 2], 10).build()), mat); g.add(b, f) }
      else if (h.k === 'punch') { b = mk('glove'); if (h.x < 0) b.rotation.y = PI; g.add(b) } else if (h.k === 'stomp') { b = mk('pestle'); const r = new THREE.Mesh(keep(new THREE.RingGeometry(0.62, 0.98, 28).rotateX(-PI / 2)), new THREE.MeshBasicMaterial({ color: '#e8402e', transparent: true, opacity: 0.6, depthWrite: false })); r.position.y = 0.03; r.name = 'r'; g.add(b, r) }
      else if (h.k === 'roll') { b = mk('melon'); b.scale.setScalar(1.05); g.add(b) } else if (h.k === 'post') { b = mk('post'); b.scale.setScalar(h.r / 0.58); g.add(b) } else { const f = mk('fan'); b = mk('blade'); b.position.set(0, 1.7, -0.12); const q = new THREE.Group(); q.rotation.y = h.x > 0 ? -PI / 2 : PI / 2; q.position.y = -0.4; q.add(f, b); g.add(q) }
      world.add(g); hv2.push({ h, o: g, b })
    }
    const race = c.mode === 'race', river = s.map === 'ngo', on = s.p.filter((p) => !p.ghost)
    const prop = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0) => { const m = mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; world.add(m); return m }
    if (s.map === 'vit') on.forEach((p, i) => { const q = penAt(i, on.length), w = who.find((w) => w.id === p.id); prop(P.pen(w?.color ?? '#ffffff'), q.x, 0, q.z, Math.atan2(q.z, -q.x)) })
    if (s.map === 'bi') { for (let t = 0; t < 2; t++) prop(P.goal(t), 0, 0, 0); const line = new THREE.Mesh(keep(new THREE.RingGeometry(2.1, 2.35, 40).rotateX(-PI / 2)), lampM[1]); line.position.y = 0.02; world.add(line) }
    if (s.map === 'nuoc') for (let t = 0; t < 2; t++) { prop(P.jar(t), t ? 9 : -9, 0, 0); fill[t] = prop(P.water(), t ? 9 : -9, 2.1, 0) }
    if (river) { for (let t = 0; t < 2; t++) for (let z = -20; z > -NGO; z -= 20) { const f = mk('flag', P.TEAM[t]); f.position.set(t ? 7.4 : -7.4, -1.4, z); f.scale.setScalar(1.3); world.add(f) } const a = mk('arch', '#e8402e'); a.scale.set(1.75, 1.2, 1); a.position.set(0, -1.2, -NGO - 5); world.add(a) }
    if (s.map === 'do') { const g = new THREE.Group(), h = new Hero(4, '#8a5ad0'), l = new THREE.Mesh(keep(new THREE.SphereGeometry(0.55, 20, 14)), lampM[0]); h.root.scale.setScalar(2.6); h.set(POSES.idle(0), 1, 99); h.attach(2, mesh(P.hat(1)!, mat)); g.add(mesh(P.stand(), mat), h.root); l.position.set(2.3, 5.7, -1); g.add(l); g.position.set(0, c.pcs.at(-1)!.y, c.end - 2); world.add(g); watcher = { h, lamp: l } }
    if (c.crown) { crownM = prop(P.crown(), c.crown.x, c.crown.y, c.crown.z); crownM.scale.setScalar(1.25) }
    if (race) { c.cps.forEach((q, i) => { if (i) for (const x of [-4.6, 4.6]) { const f = mk('flag', '#4ab0e8'); f.position.set(q.x + x, q.y, q.z + 0.8); world.add(f) } }); const a = mk('arch', '#e8402e'); a.position.set(0, c.pcs.at(-1)!.y, c.end); a.visible = s.map !== 'do' && s.map !== 'thap'; const b = mk('arch', '#2f9c6a'); b.position.set(0, 0, 1.2); world.add(a, b) }
    if (c.mode === 'egg') who.forEach((p, i) => { const q = nest(i), n = mk('nest', p.color); n.position.set(q.x, 0, q.z); world.add(n); for (let k = 0; k < 12; k++) { const e = mk('egg'); e.name = 'n' + i; e.scale.setScalar(0.62); e.position.set(q.x + cos(k * 2.4) * 0.42 * (k % 3 ? 1 : 0.4), 0.1 + (k > 6 ? 0.24 : 0), q.z + sin(k * 2.4) * 0.42); e.visible = false; world.add(e) } })
    if (s.map === 'trai') for (const [x, z] of [[-15, -5], [-15.4, 3], [15, -5], [15.4, 3], [-9, -12], [0, -12.5], [9, -12]]) { const m = mk('palm'); m.position.set(x, -3, z); m.scale.setScalar(1.15); m.rotation.y = x > 0 ? PI : x < 0 ? 0 : -PI / 2; world.add(m) }
    const r = rng(s.seed + 5), put = (n: string, col: string | undefined, x: number, z: number, ry: number, k = 1, y = -5.6) => { const m = mk(n, col); m.position.set(x, y + min(0, c.low + 2), z); m.rotation.y = ry; m.scale.setScalar(k); m.castShadow = race; world.add(m) }
    const long = race || river, far = river ? -NGO - 40 : -c.len - 40; for (let z = 22; z > (long ? far : -46); z -= 9) for (const sd of [-1, 1]) { const x = sd * ((long ? 17 : 21) + r() * 8); if (r() < 0.62) put('house_' + Math.floor(r() * 3), undefined, x + sd * 3, z, sd > 0 ? -PI / 2 + r() * 0.5 : PI / 2 - r() * 0.5, 1.5, -3.6); else put('palm', undefined, x, z, r() * 6, 1.5, -5); if (r() < 0.55) put('stall', ['#e8402e', '#ff8a4a', '#4ab0e8', '#ffd23f'][Math.floor(r() * 4)], sd * (10.5 + r() * 3), z + 4, r() * 0.8 - 0.4 + PI / 2, 1.1, -5.6) }
    const pads = Array.from({ length: 60 }, () => ({ x: (r() - 0.5) * 60, y: min(-6, c.low - 4) + 0.06, z: 20 + r() * ((long ? far : -46) - 20), s: 0.6 + r() * 1.1, r: r() * 6 })); world.add(scatter(geo('leaf', '#4a9a5a'), mat, pads, false)); if (!long) for (let i = 0; i < 9; i++) put(i % 3 ? 'palm' : 'house_' + (i % 2), undefined, (i - 4) * 9, -34 - r() * 8, r() * 0.6 - 0.3, 1.7, -4.5)
  }
  const make = (slot: number, color: string, name: string): HV => {
    const h = new Hero(slot, color), g = new THREE.Group(), sh = blobShadow(0.55), tag = document.createElement('div'), buoy = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.22, 10, 24).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.3 })), egg = mk('egg'), kite = mk('kite'), sack = mesh(P.sack(), mat), yoke = mesh(P.yoke(), mat), durian = mesh(P.durian(), mat), paddle = mesh(P.paddle(), mat), ring = new THREE.Mesh(ringGeo, ringM[0]), stars = new THREE.Group()
    for (let k = 0; k < 3; k++) stars.add(mesh(P.star(), mat, false))
    buoy.position.y = 0.75; egg.position.y = 1.8; kite.position.set(0, 1, -0.5); kite.rotation.x = -0.6; durian.position.y = 2.5; stars.position.y = 2; ring.position.y = 0.05; h.root.scale.setScalar(0.92); g.add(h.root, buoy, egg, kite, sack, yoke, durian, paddle, ring, stars); scene.add(g, sh); tag.className = 'da-tag'; tag.style.setProperty('--c', color); tag.textContent = name; tags.append(tag)
    return { h, g, ph: 0, vy: 0, y: 0, tag, sh, buoy, egg, kite, fl: 0, px: 0, pz: 0, sp: 0, wr: -1, worn: [], sack, yoke, durian, paddle, ring, stars }
  }
  const hvs = new Map<string, HV>()
  const dress = (v: HV, wr: number) => { v.wr = wr; for (const m of v.worn) m.parent?.remove(m); v.worn = []; const [h, b] = [P.hat(parts(wr)[0]), P.suit(wr)]; if (h) { const m = mesh(h, mat); v.h.attach(2, m); v.worn.push(m) } if (b) { const m = mesh(b, mat); v.h.attach(1, m); v.worn.push(m) } }
  const poseOf = (p: Pl, v: HV, s: DashGame): Pose => {
    if (s.map === 'ngo') { const q = p.act > 0 ? sin((0.4 - p.act) * 8) : 0; return { b: [0.2 + q * 0.5, 0, 0, -0.3], l: [-1.2 - q * 0.6, 0.1, -0.5], r: [-1.2 - q * 0.6, 0.1, -0.5], ll: [-1.5, 0.12, 1.4], rl: [-1.5, 0.12, 1.4] } }
    if (p.bub > 0) return POSES.fall(time); if (p.st > 0) return POSES.flop(time); if ((s.phase === 'end' || s.phase === 'board') && p.rk === 1 && !p.out) return POSES.cheer(time); if (p.fin && v.sp < 1) return POSES.cheer(time); if (p.dv > 0) return POSES.dive()
    if (!p.g) return v.vy > 0.6 ? POSES.jump() : POSES.fall(time); const run = clamp(v.sp / 6.4, 0, 1), b = run > 0.1 ? POSES.run(v.ph, run) : POSES.idle(time + v.h.slot); if (s.map === 'bao') return { ...b, ll: [-0.2, 0, 0.3], rl: [-0.2, 0, 0.3], l: [-0.7, 0.2, -0.9], r: [-0.7, 0.2, -0.9] }
    const up = p.egg || (s.map === 'sau' && p.car); return p.hold || up ? { ...b, l: [up ? -2.8 : -1.5, 0.05, -0.2], r: [up ? -2.8 : -1.5, 0.05, -0.2] } : b
  }
  return {
    render(s, dt) {
      time += dt; const k0 = [s.round, s.map, s.seed].join(); if (k0 !== key) { key = k0; setup(s) }
      const rt = s.phase === 'intro' ? s.t : s.rt, race = c.mode === 'race', river = s.map === 'ngo'; const wy = river ? -0.25 : min(-6, c.low - 4); water.position.set(foc.x, wy + sin(time) * 0.06, foc.z); wt.offset.set(time * 0.004 + foc.x / 10, -foc.z / 10 + time * 0.006)
      const gone = new Map(s.gone), db = new Map(s.db)
      for (const v of pv) {
        const { p, o } = v; if (off(p.z)) { o.visible = false; continue } o.visible = true; const q = pose(p, rt, c.seed); o.position.set(q.x, q.y, q.z); if (p.sp) o.rotation.y = q.a; if (p.tl) o.rotation.set(Math.atan(s.x[1] ?? 0), 0, -Math.atan(s.x[0] ?? 0)); if (p.drop !== undefined) o.visible = rt < p.drop + 1.3; if (p.m === 'boat') o.rotation.z = sin(time * 1.6 + p.id) * 0.03; if (q.warn) { o.position.x += sin(time * 60) * 0.05; o.position.y -= 0.08 } if (p.cv) (o.userData.t as THREE.Texture).offset.y = -((rt * abs(p.cv[1])) / 2.8) % 1
        if (p.fall) { const f = gone.get(p.id); if (f !== undefined) { const u = rt - f; o.position.x += u < SINK ? sin(time * 50) * 0.04 : 0; o.position.y -= u < SINK ? u * 0.25 : 0.2 + (u - SINK) ** 2 * 9; o.visible = u < SINK + 1.2 } else o.position.y += sin(time * 1.4 + p.id) * 0.02 }
        if (p.bn) { v.vy += (-(o.scale.y - p.hx / 1.5) * 260 - v.vy * 9) * dt; o.scale.y += v.vy * dt }
        if (p.door) { const d = db.get(p.id); if (d === 1) { v.brk += dt; o.rotation.x = -min(1.6, v.brk * 5); o.position.y -= v.brk > 0.4 ? (v.brk - 0.4) ** 2 * 14 : 2.6 * (1 - cos(min(1.57, v.brk * 5))) * 0.95; o.visible = v.brk < 1.4 } else o.rotation.z = d === 2 ? sin(time * 30) * 0.008 : 0 }
      }
      for (const { h, o, b } of hv2) {
        o.visible = !off(h.z); if (!o.visible) continue
        if (h.k === 'bar') { o.rotation.y = barAng(h, rt); continue } if (h.k === 'fan') { b!.rotation.z = -(time * 3 + (1 - cos(h.w * rt + h.ph)) * 14); const w = wind(h, rt); if (abs(w) > 6 && Math.random() < 0.5) fx.emit({ x: h.x, y: h.y + 0.5 + Math.random() * 1.6, z: h.z + (Math.random() - 0.5) * 3.4, vx: w * 0.8, n: 1, color: '#ffffff', size: 0.22, life: 0.6, glow: 0.3 }); continue }
        const q = orb(h, rt); b!.position.set(q.x - h.x, q.y - h.y, q.z - h.z); if (h.k === 'pend') b!.rotation.z = Math.atan2(q.x - h.x, h.y - q.y); else if (h.k === 'stomp') { b!.position.y -= 0.1; const r = o.getObjectByName('r') as THREE.Mesh; (r.material as THREE.MeshBasicMaterial).opacity = 0.75 - clamp((q.y - h.y) / 4, 0, 0.6) } else if (h.k === 'roll') b!.rotation.x = (q.z - h.z) / 0.8; else if (h.k === 'post') { b!.position.y = 0; b!.rotation.y = sin(time + h.z) * 0.4 }
      }
      if (tiles.length) {
        const q = cycle(s.phase === 'run' || s.phase === 'end' ? s.rt : 0, c.seed), list = kinds(c.seed, q.n)
        for (const t of tiles) { const k = list[t.p.cyc!], hide = q.phase === 1 && q.n > 0; t.icons.forEach((m, i) => (m.visible = i === k && !hide)); t.pad.material = t.mats[k]; t.pad.visible = !hide; t.lid.visible = hide }
      }
      const lead = s.p.filter((p) => !p.fin && !p.ghost)
      const ids = new Set(s.p.map((p) => p.id)); for (const [id, v] of hvs) if (!ids.has(id)) { scene.remove(v.g, v.sh); v.tag.remove(); hvs.delete(id) }
      s.p.forEach((p, i) => {
        let v = hvs.get(p.id); if (!v) { const w = who.find((w) => w.id === p.id); hvs.set(p.id, (v = w ? make(w.slot, w.color, w.name) : make((i * 3 + 1) % 8, P.TEAM[p.tm] ?? '#ffffff', tr('Dân làng')))) }
        if (v.wr !== p.wr) dress(v, p.wr)
        const away = p.ghost && (s.mode === 'show' || !race)
        v.vy = (p.y - v.y) / max(dt, 1e-3); v.y = p.y; v.sp = damp(v.sp, min(9, hypot(p.x - v.px, p.z - v.pz) / max(dt, 1e-3)), 14, dt); v.px = p.x; v.pz = p.z; v.ph += v.sp * dt * 1.95; v.g.position.set(p.x, p.y, p.z); v.h.root.rotation.set(p.st > 0 && !p.g ? -time * 9 : p.st > 0 ? -1.3 : 0, p.ry, 0, 'YXZ'); v.h.root.position.y = p.st > 0 ? 0.35 : 0; v.h.set(poseOf(p, v, s), dt, 20)
        v.g.visible = !away && !(p.out && p.y < c.low - 4.6 && p.y < -6) && !(p.safe > 0 && p.bub <= 0 && sin(time * 30) < -0.5); v.sack.visible = s.map === 'bao' && p.st <= 0 && p.dv <= 0; v.yoke.visible = s.map === 'nuoc' && p.car > 0.05; v.yoke.rotation.y = p.ry; v.yoke.scale.y = 0.6 + p.car * 0.4; v.durian.visible = s.map === 'sau' && p.car > 0; v.durian.rotation.y = time * 3; const fuse = s.x[1] ?? 9; v.durian.scale.setScalar(v.durian.visible ? 1 + max(0, 4 - fuse) * 0.12 * abs(sin(time * (10 - fuse))) : 1)
        v.paddle.visible = river; if (river) { const side = i % 2 ? 1 : -1; v.paddle.position.set(side * 0.62, 0.55, -0.35); v.paddle.rotation.set(p.act > 0 ? 0.9 - (0.4 - p.act) * 5 : -0.4, 0, side * 0.35) }
        v.ring.visible = c.mode === 'team' && !river && p.g; v.ring.material = ringM[p.tm] ?? ringM[0]
        v.stars.visible = p.st > 0.15; v.stars.children.forEach((m, k) => { const a = time * 6 + k * 2.1; m.position.set(cos(a) * 0.55, sin(a * 2) * 0.1, sin(a) * 0.55); m.rotation.y = a })
        if (p.dv > 0.1 && Math.random() < dt * 40) fx.emit({ x: p.x, y: p.y + 0.7, z: p.z, n: 1, spread: 0.6, color: '#ffffff', size: 0.3, life: 0.35, glow: 0.4 })
        v.tag.classList.toggle('grab', p.grab); v.tag.classList.toggle('npc', p.npc); v.buoy.visible = p.bub > 0; v.egg.visible = !!p.egg; v.kite.visible = !!p.kite; v.sh.visible = v.g.visible && p.g; v.sh.position.set(p.x, p.y + 0.03, p.z); v.fl = damp(v.fl, 0, 8, dt); v.h.flash(p.kite ? '#ffd23f' : '#ffffff', p.kite ? 0.25 : v.fl); v.h.mat.transparent = p.ghost; v.h.mat.opacity = p.ghost ? 0.4 : 1
        const pi = paneOf(p), pr = rects[pi]; v3.set(p.x, p.y + 2.15, p.z).project(cams[pi]); v.tag.style.transform = `translate(${pr.x + ((v3.x + 1) / 2) * pr.w}px, ${pr.y + ((1 - v3.y) / 2) * pr.h}px) translate(-50%, -100%)`; v.tag.style.display = v.g.visible && (cams.length === 1 || (abs(v3.x) < 1 && abs(v3.y) < 1)) && v3.z < 1 && s.phase !== 'intro' && s.phase !== 'board' ? '' : 'none'
      })
      const seen = new Set<number>()
      for (const q of s.o) {
        seen.add(q.id); let v = objs.get(q.id)
        if (!v) {
          const g = q.k === 'ball' ? P.pumpkin(1.35) : q.k === 'duck' || q.k === 'gold' ? P.duck(q.k === 'gold') : q.k === 'fruit' ? P.fruit(q.a ? 2 : 0) : q.k === 'vang' ? P.fruit(0) : q.k === 'coco' ? P.fruit(3) : q.k === 'bom' ? P.durian() : q.k === 'boat' ? P.longboat(q.a) : q.k === 'log' ? P.log() : P.balloon()
          const o = mesh(g, q.k === 'vang' ? goldM : mat); world.add(o); v = { o }; if (['fruit', 'vang', 'coco', 'bom', 'balloon'].includes(q.k)) { v.sh = new THREE.Mesh(shadeGeo, q.k === 'fruit' || q.k === 'vang' ? goldShade : shadeM); world.add(v.sh) } objs.set(q.id, v)
          if (q.k === 'vang' || q.k === 'bom') o.scale.setScalar(1.25); else if (q.k === 'duck' || q.k === 'gold') o.scale.setScalar(1.1)
        }
        const o = v.o; o.position.set(q.x, q.y, q.z)
        if (q.k === 'ball') o.rotation.set(q.v, 0, -q.a)
        else if (q.k === 'duck' || q.k === 'gold') { const dx = q.x - (o.userData.x ?? q.x), dz = q.z - (o.userData.z ?? q.z); if (hypot(dx, dz) > 0.02) o.rotation.y = Math.atan2(dx, dz); o.position.y = abs(sin(time * 9 + q.id)) * 0.08; o.userData.x = q.x; o.userData.z = q.z }
        else if (q.k === 'boat') o.rotation.z = sin(time * 2 + q.id) * 0.025; else if (q.k === 'log') o.position.y = sin(time * 2 + q.id) * 0.06 - 0.1; else o.rotation.y = time * 2 + q.id
        if (v.sh) { const fy = q.k === 'balloon' ? q.v : s.map === 'thung' ? -(q.x * (s.x[0] ?? 0) + q.z * (s.x[1] ?? 0)) : 0; v.sh.position.set(q.x, fy + 0.06, q.z); v.sh.scale.setScalar(clamp(1.5 - (q.y - fy) / 14, 0.55, 1.4)) }
      }
      for (const [id, v] of objs) if (!seen.has(id)) { world.remove(v.o); if (v.sh) world.remove(v.sh); objs.delete(id) }
      if (watcher) { const q = lamp(s.phase === 'run' ? s.rt : 0, c.seed), look = q.k === 2 ? 0 : q.k === 1 ? PI * (1 - q.u / 0.7) : PI; watcher.h.root.rotation.y = damp(watcher.h.root.rotation.y, look, 14, dt); watcher.h.set(q.k === 2 ? { l: [-1.6, 0.1, -0.2], r: [0.05, 0.28, -0.35] } : { l: [-2.4, -0.3, -1.6], r: [-2.4, -0.3, -1.6], h: [0.3, 0, 0] }, dt, 10); watcher.lamp.material = lampM[q.k] }
      if (crownM) { const got = s.p.find((p) => p.fin); if (got) crownM.position.set(got.x, got.y + 2.3, got.z); else crownM.position.set(c.crown!.x, c.crown!.y + sin(time * 2) * 0.15, c.crown!.z); crownM.rotation.y = time * 1.5; if (Math.random() < dt * 8) fx.emit({ x: crownM.position.x, y: crownM.position.y, z: crownM.position.z, n: 1, spread: 2, color: '#ffe27a', size: 0.2, life: 0.7, glow: 1 }) }
      fill.forEach((m, t) => { const k = clamp((s.team[t] ?? 0) / 260, 0, 1); m.position.y = 2.24 + k * 0.08; m.visible = (s.team[t] ?? 0) > 0; const w = 0.45 + min(1, k * 3) * 0.55; m.scale.set(w, 1, w) })
      s.eggs.concat(s.kites).forEach((e) => { let o = eggs.get(e.id); if (!o) { o = mk(c.mode === 'egg' ? 'egg' : 'kite'); world.add(o); eggs.set(e.id, o) } o.position.set(e.x, (c.mode === 'egg' && hypot(e.x, e.z) < 2.4 ? 0.7 : 0.1) + abs(sin(time * 3 + e.id)) * 0.15 + (c.mode === 'kite' ? 0.9 : 0), e.z); o.rotation.y = time }); for (const [id, o] of eggs) if (!s.eggs.some((e) => e.id === id) && !s.kites.some((e) => e.id === id)) { world.remove(o); eggs.delete(id) }
      if (c.mode === 'egg') s.p.forEach((p, i) => { let n = 0; world.traverse((o) => { if (o.name === 'n' + i) o.visible = n++ < p.got }) })
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0, z = e.z ?? 0, vol = race ? clamp(1.3 - abs(z - foc.z) / 26, 0, 1) : 1, puff = (n: number, col: string, sp: number, o = {}) => fx.emit({ x, y: y + 0.2, z, n, spread: sp, color: col, size: 0.34, life: 0.5, grow: 0.4, ...o })
        switch (e.k) {
          case 'count': sfx('tick'); break; case 'go': sfx('go'); break
          case 'jump': sfx('jump', 0.35 * vol); puff(4, '#fff4dc', 1.2); break; case 'dive': sfx('boost', 0.25 * vol); puff(6, '#fff4dc', 1.6); break; case 'land': puff(6, '#e8d8b8', 1.8); break
          case 'hit': sfx('hit', vol); shake = max(shake, 0.35 * vol); { const v = hvs.get(e.a!); if (v) v.fl = 0.8 } puff(14, '#ffd23f', 5, { glow: 1, y: y + 0.9 }); break; case 'bump': case 'post': sfx('hit', 0.4 * vol); puff(6, '#ffffff', 3); break
          case 'bounce': { sfx('boing', vol); const q = pv.find((q) => q.p.id === e.a); if (q) q.vy = -5; puff(8, '#ffe8b8', 2.4); break } case 'door': sfx('wood', 0.8 * vol); puff(18, '#e0b868', 4, { gravity: 9 }); break; case 'wall': sfx('hit', 0.6 * vol); puff(8, '#c09a42', 2); break
          case 'splash': sfx('splash', 0.9 * vol); fx.emit({ x, y: min(-5.8, c.low - 3.8), z, n: 26, spread: 2.6, vy: 6, color: '#d8fff6', size: 0.4, life: 0.8, gravity: 14 }); break; case 'leaf': puff(3, '#bff0d0', 1); break
          case 'cp': sfx('pickup', 0.3 * vol); break; case 'tow': sfx('launch', 0.4); break; case 'fin': sfx('win', 0.8); fx.emit({ x, y: y + 2, z, n: 40, spread: 5, vy: 4, color: ['#ffd23f', '#ff5a7a', '#5ad0ff'][Math.floor(Math.random() * 3)], size: 0.3, life: 1.3, gravity: 7 }); break
          case 'lamp': if (e.a === '1') sfx('beep', 0.7); else if (e.a === '2') sfx('bell', 0.8); break; case 'seen': sfx('zap', 0.8); shake = max(shake, 0.2); puff(10, '#ff5a3a', 4, { y: y + 1, glow: 1 }); break
          case 'beat': sfx('boing', 0.4 * vol); puff(6, '#ffe27a', 2, { glow: 0.8 }); break; case 'call': sfx('bell'); break; case 'sink': sfx('splash', 0.7); break; case 'wave': sfx('wave'); shake = 0.4; break
          case 'thud': sfx('splat', 0.8); shake = max(shake, 0.2); puff(14, '#c8d850', 4, { gravity: 9 }); break; case 'splat': sfx('splash', 0.8); puff(24, '#8ae0ff', 4.5, { gravity: 10 }); break; case 'toss': sfx('swish', 0.6); break; case 'cheer': sfx('clap', 0.8); puff(30, '#ff8ab4', 4, { gravity: 5, life: 1.2 }); break
          case 'pass': sfx('pickup'); puff(10, '#ffd23f', 3, { y: y + 1.5, glow: 1 }); break; case 'boom': sfx('boom'); shake = 0.6; fx.boom(x, y + 1, z, 1.1); break
          case 'kick': sfx('kick', 0.9); puff(10, '#ffd8a0', 3); break; case 'goal': sfx('crowd'); sfx('win', 0.7); puff(40, P.TEAM[Number(e.a)], 7, { vy: 4, gravity: 7, life: 1.4 }); break
          case 'drum': sfx('wood', 0.7); break; case 'row': puff(8, '#d8fff6', 2, { gravity: 9 }); break; case 'miss': puff(3, '#8890a8', 1); break; case 'burst': sfx('boost'); puff(20, '#ffffff', 4, { glow: 0.8 }); break; case 'crack': sfx('wood'); shake = 0.3; puff(18, '#c89058', 4, { gravity: 9 }); break
          case 'full': sfx('drop', 0.7); puff(6, '#8ae0ff', 1.5, { y: y + 1.4 }); break; case 'pour': sfx('splash', 0.6); puff(16, '#8ae0ff', 2.5, { gravity: 9 }); break; case 'spill': sfx('splat', 0.25); puff(5, '#8ae0ff', 2, { y: y + 0.9, gravity: 9 }); break
          case 'get': sfx('pickup', 0.5); break; case 'nest': sfx('heal', 0.6); puff(14, '#ffe27a', 2.4, { glow: 0.8 }); break; case 'rob': sfx('spin', 0.5); break; case 'kite': sfx('shield', 0.7); puff(16, '#ffd23f', 3, { glow: 0.8 }); break; case 'end': sfx('win'); break
        }
      })
      fx.update(dt); shake = max(0, shake - dt * 1.5)
      // Máy quay: đường đua bám nhóm đầu, sân đấu đứng yên nhìn trọn
      const T = new THREE.Vector3(), portrait = stage.W / stage.H < 0.9 ? 1.15 : 1; let D: number
      if (river) { const a = -(s.team[0] ?? 0), b = -(s.team[1] ?? 0); T.set(0, 0, (a + b) / 2 - 2); D = clamp(20 + abs(a - b) * 0.7, 20, 36) * portrait }
      else if (race) { const l = lead.length ? lead : s.p, z0 = min(...l.map((p) => p.z)), zs = l.filter((p) => p.z < z0 + 22), av = zs.reduce((a, p) => a + p.z, 0) / zs.length, fr = zs[0] && zs.reduce((m, p) => (p.z < m.z ? p : m)); T.set((fr?.x ?? 0) * 0.35, max(-1, zs.reduce((a, p) => a + max(p.y, c.cps[p.cp].y - 1), 0) / zs.length), (z0 + av) / 2 - 1); D = clamp(13 + (av - z0) * 0.9, 13, 23) * portrait; if (s.phase === 'intro') { const k = clamp(s.t / 3.4, 0, 1), e = k * k * (3 - 2 * k); T.set(0, (c.cps[Math.floor(e * (c.cps.length - 1))]?.y ?? 0), 2 + (c.end + 10) * e); D = 19 } }
      else { const lo = min(...s.p.filter((p) => !p.out).map((p) => p.y), 0); T.set(0, c.low < 0 ? max(c.low, lo) + 1 : 0, c.low < 0 ? -1.5 : 0.6); D = (s.map === 'thung' || s.map === 'bi' ? 28 : c.mode === 'egg' || c.mode === 'team' || c.mode === 'score' || s.map === 'sau' ? 25 : s.map === 'cho' ? 20 : 22) * portrait }
      if (!dist) { dist = D; foc.copy(T) } const kk = s.phase === 'intro' ? 9 : 4; dist = damp(dist, D, 2, dt); foc.set(damp(foc.x, T.x, kk, dt), damp(foc.y, T.y, 3, dt), damp(foc.z, T.z, kk, dt))
      const el2 = race ? 0.62 : river ? 0.8 : 0.86; cam.position.set(foc.x + sin(time * 61) * shake * 0.3, foc.y + sin(el2) * dist + cos(time * 53) * shake * 0.3, foc.z + cos(el2) * dist); cam.lookAt(foc.x, foc.y + 0.6, foc.z - (race ? 2.5 : 0)); sun.position.set(foc.x - 16, foc.y + 34, foc.z + 14); sun.target.position.copy(foc)
      // Người thật bỏ xa nhau thì mỗi nhóm một khung; gặp lại thì nhập về một
      const live = race && (s.phase === 'run' || s.phase === 'count') ? s.p.filter((p) => real.has(p.id) && !p.fin && !p.ghost) : [], gs = live.length > 1 ? cut.update(live.map((p) => ({ id: p.id, at: p.z }))) : cut.update([]), many = gs.length > 1
      if (many) {
        const h = gs.length > 2 ? 0.86 : 1.12; cams = gs.map((_, i) => (pcs[i] ??= new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1500))); rects = Splitter.rects(gs.length, stage.W, stage.H)
        gs.forEach((g, i) => {
          const l = g.map((id) => s.p.find((p) => p.id === id)!), n = l.length, z0 = min(...l.map((p) => p.z)), av = l.reduce((a, p) => a + p.z, 0) / n, F = (focs[i] ??= new THREE.Vector3(0, 1e9, 0)), k = g.join(), tx = (l.reduce((a, p) => a + p.x, 0) / n) * 0.6, ty = max(-1, l.reduce((a, p) => a + max(p.y, c.cps[p.cp].y - 1), 0) / n), tz = (z0 + av) / 2 - 1, d = clamp(13 + (av - z0) * 1.1, 13, 22) * h * (rects[i].w / rects[i].h < 1.2 ? 1.15 : 1)
          if (k !== names[i] && F.distanceTo(v3.set(tx, ty, tz)) > 7) F.set(tx, ty, tz); names[i] = k; F.set(damp(F.x, tx, 4, dt), damp(F.y, ty, 3, dt), damp(F.z, tz, 4, dt)); pds[i] = damp(pds[i] || d, d, 2, dt)
          cams[i].position.set(F.x + sin(time * 61) * shake * 0.3, F.y + sin(el2) * pds[i] + cos(time * 53) * shake * 0.3, F.z + cos(el2) * pds[i]); cams[i].lookAt(F.x, F.y + 0.6, F.z - 2.5)
        })
      } else { cams = [cam]; rects = [{ x: 0, y: 0, w: stage.W, h: stage.H }]; names.length = 0 }
      const sk = many ? gs.length + '|' + stage.W + '|' + stage.H : ''; if (sk !== splitK) { splitK = sk; $('.da-split').innerHTML = many ? rects.map((q) => `<i style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px"></i>`).join('') : '' }

      const l = getLang(), m = MAPS.find((q) => q.id === s.map)!, tk = [s.round, l, s.left, s.phase].join(); if (tk !== topK) { topK = tk; $('.da-m').innerHTML = `<b>${tr(m.name)}</b><span>${s.mode === 'one' ? '' : s.final && s.mode === 'show' ? tr('Chung kết') : tr('Bài {0}/{1}', s.round + 1, s.rounds)}${c.mode === 'stay' ? (s.mode === 'one' ? '' : ' · ') + tr('Còn {0} bạn', s.left) : ''}</span>` }
      $('.da-t').textContent = s.phase === 'run' ? (race && s.t > 25 ? s.rt.toFixed(1) : String(Math.ceil(s.t))) : ''; $('.da-t').classList.toggle('hot', s.phase === 'run' && s.t < 10)
      const bar = $('.da-bar'); bar.style.display = race && s.phase !== 'intro' ? '' : 'none'; if (race) { if (bar.children.length !== who.length) bar.innerHTML = who.map((w) => `<i style="--c:${w.color}"></i>`).join(''); who.forEach((_, i) => { const p = s.p[i], el = bar.children[i] as HTMLElement; el.style.display = p.ghost && s.mode === 'show' ? 'none' : ''; el.style.left = clamp((p.fin ? c.len : -p.z) / c.len, 0, 1) * 100 + '%' }) }
      const nk = s.phase === 'count' ? String(Math.ceil(s.t)) : s.phase === 'run' && s.rt < 0.9 ? tr('Chạy!') : s.phase === 'end' ? tr(s.note) : s.phase === 'run' && race && s.t < 25 && s.p.some((p) => p.fin) && s.t > 22.5 ? tr('Còn 25 giây!') : ''; if (nk !== noteK) { noteK = nk; noteT = 0; $('.da-note').textContent = nk; if (s.phase === 'count' && nk) sfx('tick', 0.6) } noteT += dt; $('.da-note').style.scale = String(1 + max(0, 0.25 - noteT) * 1.6)
      const ek = c.mode === 'egg' || c.mode === 'kite' || c.mode === 'score' ? JSON.stringify(s.p.map((p) => Math.floor(p.got))) + s.phase : ''; if (ek !== teamK) { teamK = ek; $('.da-team').innerHTML = ek && s.phase === 'run' ? who.map((w, i) => (s.p[i].ghost ? '' : `<p style="--c:${w.color}"><b>${esc(w.name)}</b> ${Math.floor(s.p[i].got)}</p>`)).join('') : '' }
      // Dòng trạng thái giữa trên: đèn, trái được gọi, tỉ số hai đội
      let st = ''
      if (s.phase === 'run') {
        if (s.map === 'do') { const q = lamp(s.rt, c.seed); st = `<b class="l${q.k}">${tr(['Chạy đi!', 'Bà sắp quay...', 'Đứng yên!'][q.k])}</b>` }
        else if (s.map === 'cho') { const q = cycle(s.rt, c.seed); st = q.phase ? `<b style="background:${FRUITS[q.call].color};color:#1b1530">${tr('Về sạp {0}', tr(FRUITS[q.call].name))}${q.phase === 1 ? ' ' + Math.ceil(q.left) : ''}</b>` : `<b>${tr('Nhớ chỗ từng sạp!')}</b>` }
        else if (s.map === 'sau') { const h = s.p[s.x[0]]; if (h) st = `<b class="${(s.x[1] ?? 9) < 3 ? 'l2' : ''}">${tr('{0} đang ôm sầu riêng: {1}', esc(who.find((w) => w.id === h.id)?.name ?? ''), Math.ceil(s.x[1]))}</b>` }
        else if (s.map === 'thung') { if (s.rt > 35) st = `<b class="l2">${tr('Sóng lớn!')}</b>` }
        else if (s.map === 'ngo') { const since = (s.x[2] ?? 1) - (s.x[0] ?? 0), hit = s.x[1] > 0 && (since < 0.27 || s.x[0] < 0.17); st = `<b class="red">${tr('Đỏ {0}m', Math.floor(s.team[0] ?? 0))}</b><i class="drum${hit ? ' hit' : ''}" style="--k:${clamp((s.x[0] ?? 0) / (s.x[2] ?? 1), 0, 1).toFixed(2)}"></i><b class="blue">${tr('Xanh {0}m', Math.floor(s.team[1] ?? 0))}</b><small>${tr('Đích {0}m. Bấm Nhảy khi vòng trống khép lại', NGO)}</small>` }
        else if (s.team.length) st = `<b class="red">${tr('Đỏ {0}', Math.floor(s.team[0]))}</b><b class="blue">${tr('Xanh {0}', Math.floor(s.team[1]))}</b>`
      }
      if (st !== stat) { stat = st; $('.da-stat').innerHTML = st }
      const out = s.mode === 'knock' || s.mode === 'show'; const ck = s.phase === 'intro' || s.phase === 'board' ? s.phase + s.round + l : ''; if (ck !== cardK) { cardK = ck; $('.da-card').className = 'da-card ' + s.phase; $('.da-card').innerHTML = !ck ? '' : s.phase === 'intro' ? `${s.final && s.mode === 'show' ? `<h3>${tr('Chung kết tranh vương miện')}</h3>` : ''}<h2>${tr(m.name)}</h2><p>${tr(m.hint)}</p>` : `<h2>${tr(out ? 'Ai còn trụ lại?' : 'Bảng điểm')}</h2>` + who.map((q, i) => ({ p: s.p[i], q })).sort((a, b) => (out ? Number(a.p.ghost) - Number(b.p.ghost) || a.p.rk - b.p.rk : b.p.score - a.p.score)).map(({ p, q }) => `<div style="--c:${q.color}" class="${p.ghost ? 'off' : ''}"><b>${esc(q.name)}</b><span>${out ? tr(p.ghost ? 'bị loại' : 'đi tiếp') : (p.pt ? '+' + p.pt : '')}</span><strong>${out ? '' : p.score}</strong></div>`).join('') }
      // Bóng đổ chỉ phủ một vùng quanh đèn, nên mỗi khung dời đèn về chỗ của mình
      stage.render(cams, rects, dt, cams.length > 1 ? (i) => { const F = focs[i]; sun.position.set(F.x - 16, F.y + 34, F.z + 14); sun.target.position.copy(F) } : undefined)
    },
    resize: () => { stage.resize(); size() }, dispose: () => { ringM.concat(shadeM, goldShade).forEach((m) => m.dispose()); goldM.dispose(); stage.dispose() },
  }
}
