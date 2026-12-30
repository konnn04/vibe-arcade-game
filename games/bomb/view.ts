import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, Hero, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { C, GH, GW, MAPS, type Item, type Mon, type Theme } from './maps'
import type { BombGame, Mo, Pl } from './sim'

interface Look { a: string; b: string; rim: string; wall: string; top: string; crate: string; trim: string; bush: string; sky: [string, string, string]; music: string }
const LOOK: Record<Theme, Look> = {
  xom: { a: '#9ad06a', b: '#8ac45c', rim: '#c89a62', wall: '#e8dcc0', top: '#e0583a', crate: '#d08a48', trim: '#8a5528', bush: '#3f9a3a', sky: ['#5ab0e8', '#bfe8ff', '#e8f8e0'], music: 'garden' },
  bien: { a: '#f4dfa8', b: '#ecd394', rim: '#3aa8c8', wall: '#8aa0a8', top: '#c8d8d8', crate: '#e8a04a', trim: '#a86a2a', bush: '#4aa870', sky: ['#2a9ad8', '#9ae0f8', '#e8fcff'], music: 'race' },
  tuyet: { a: '#e8f4fc', b: '#d6e8f6', rim: '#7ab0d8', wall: '#7ac0e8', top: '#f4fcff', crate: '#c88a5a', trim: '#7a4a2a', bush: '#5a9a8a', sky: ['#4a80c0', '#c0e0f8', '#ffffff'], music: 'night' },
  keo: { a: '#ffd0e0', b: '#ffc0d4', rim: '#b86aa8', wall: '#ff7aa8', top: '#fff0f6', crate: '#c88850', trim: '#6a3a20', bush: '#7ad0b0', sky: ['#e87ab0', '#ffd8e8', '#fff4d8'], music: 'works' },
}
const MCOL: Record<Mon, string> = { jelly: '#7ad04a', crab: '#ff6a3a', ghost: '#c8b0ff', frog: '#3ac0a0', boss: '#ff4a7a' }, BCOL = ['#7ad04a', '#ff5a3a', '#a8c8ff', '#ff5ab0']
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<BombGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(27, 1, 1, 400), pm = paint({ roughness: 0.55 }), hemi = new THREE.HemisphereLight('#fff', '#8a9a7a', 1.15), sun = new THREE.DirectionalLight('#fff4e0', 2.1)
  sun.position.set(-7, 17, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 45 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(hemi, sun)
  const fx = new Particles(2200); scene.add(fx.points); const X = (x: number) => x - (GW - 1) / 2, Z = (y: number) => y - (GH - 1) / 2
  const waterM = new THREE.MeshStandardMaterial({ color: '#38b8f8', emissive: '#1888e0', emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.88 }), bubM = new THREE.MeshStandardMaterial({ color: '#c8f0ff', emissive: '#6ad0ff', emissiveIntensity: 0.3, transparent: true, opacity: 0.42, roughness: 0.03, depthWrite: false }), ball = new THREE.SphereGeometry(1, 26, 18), armG = new THREE.CylinderGeometry(1, 1, 1, 16, 1).rotateZ(Math.PI / 2)
  const bombG = (() => { const B = new Builder(); B.ball(0.4, '#2aa8f0', [0, 0.4, 0]); B.ball(0.1, '#ffffff', [-0.17, 0.58, 0.24]); B.ball(0.05, '#ffffff', [-0.06, 0.68, 0.22]); B.cyl(0.09, 0.13, 0.12, '#1a78c0', [0, 0.82, 0]); B.torus(0.1, 0.035, '#ffd23f', [0, 0.9, 0]); return B.build() })()
  const itemG: Record<Item, THREE.BufferGeometry> = (() => { const mk = (f: (B: Builder) => void) => { const B = new Builder(); f(B); return B.build() }; return {
    n: mk((B) => { B.ball(0.26, '#2aa8f0', [0, 0, 0]); B.ball(0.07, '#fff', [-0.1, 0.12, 0.18]); B.cyl(0.06, 0.08, 0.1, '#ffd23f', [0, 0.28, 0]) }), r: mk((B) => { B.cyl(0.13, 0.2, 0.36, '#ff4a6a', [0, -0.06, 0]); B.cyl(0.07, 0.07, 0.16, '#fff4dc', [0, 0.18, 0]); B.cyl(0.09, 0.09, 0.07, '#8a5a2a', [0, 0.28, 0]) }),
    s: mk((B) => { B.bevel(0.46, 0.16, 0.22, 0.05, '#ff5a3a', [0.04, -0.12, 0]); B.bevel(0.2, 0.26, 0.2, 0.05, '#ff5a3a', [-0.1, 0.05, 0]); B.box(0.5, 0.06, 0.24, '#ffffff', [0.04, -0.22, 0]) }), kick: mk((B) => { B.bevel(0.46, 0.18, 0.24, 0.05, '#ffd23f', [0.04, -0.1, 0]); B.bevel(0.22, 0.3, 0.22, 0.05, '#ffd23f', [-0.1, 0.08, 0]); B.box(0.52, 0.07, 0.26, '#3a2a48', [0.04, -0.22, 0]); B.cone(0.09, 0.2, '#ff4a3a', [0.34, -0.08, 0], [0, 0, -1.57]) }),
    kim: mk((B) => { B.cyl(0.035, 0.015, 0.56, '#e8eef4', [0, -0.08, 0], [0, 0, 0.5]); B.ball(0.11, '#ff4a9a', [-0.13, 0.17, 0]) }), khien: mk((B) => { B.torus(0.2, 0.09, '#ff7a2a', [0, 0, 0]); for (let i = 0; i < 4; i++) B.box(0.1, 0.2, 0.2, '#ffffff', [Math.cos(i * 1.57 + 0.78) * 0.2, Math.sin(i * 1.57 + 0.78) * 0.2, 0], [0, 0, i * 1.57 + 0.78]) }) } })()
  const baseM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), baseG = new THREE.CircleGeometry(0.38, 24).rotateX(-Math.PI / 2)
  let world: THREE.Group | null = null, cells: (THREE.Object3D | null)[] = [], shown: number[] = [], round = -1, time = 0, shake = 0, topK = '', bigK = '', infoK = '', tpl: Record<number, THREE.BufferGeometry[]> = {}
  const reader = new EventReader(), hv = new Map<string, { h: Hero; g: THREE.Group; bub: THREE.Mesh; sh: THREE.Mesh; tag: HTMLElement; ry: number; ph: number; fly: number; fl: number }>(), bombs = new Map<number, THREE.Object3D>(), items = new Map<number, THREE.Object3D>(), mons = new Map<number, { g: THREE.Group; body: THREE.Mesh; mat: THREE.MeshStandardMaterial; ry: number; fl: number }>(), jets: { g: THREE.Group; t: number }[] = [], v3 = new THREE.Vector3()
  const hud = document.createElement('div'); hud.className = 'bb'; stage.hud.append(hud); hud.innerHTML = '<div class="bb-tags"></div><div class="bb-side l"></div><div class="bb-side r"></div><div class="bb-info"></div><div class="bb-big"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), who = (id: string) => ctx.players.find((p) => p.id === id)!, size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34))); size()
  const colOf = (p: Pl, s: BombGame) => (s.mode === 'team' ? (p.team ? '#3a8fff' : '#ff4b3e') : who(p.id).color)

  const models = (th: Theme) => {
    const L = LOOK[th], mk = (f: (B: Builder) => void) => { const B = new Builder(); f(B); return B.build() }; for (const l of Object.values(tpl)) for (const g of l) g.dispose()
    tpl = {
      [C.wall]: th === 'xom' ? ['#e0583a', '#3a88d0', '#e8a83a'].map((r) => mk((B) => { B.bevel(0.94, 0.72, 0.94, 0.05, L.wall, [0, 0.36, 0]); B.add(new THREE.ConeGeometry(0.78, 0.52, 4), r, { at: [0, 0.98, 0], rot: [0, Math.PI / 4, 0] }); B.box(0.2, 0.36, 0.04, '#7a4a2a', [-0.2, 0.2, 0.48]); B.box(0.24, 0.22, 0.04, '#7ad0f0', [0.2, 0.42, 0.48]); B.box(0.12, 0.3, 0.12, '#a86a4a', [0.24, 1.08, -0.1]) }))
        : th === 'bien' ? [mk((B) => { B.ball(0.5, L.wall, [0, 0.3, 0], [1, 0.95, 0.95], 9); B.ball(0.3, L.top, [0.2, 0.62, 0.05], [1, 0.8, 1], 8) }), mk((B) => { B.cyl(0.09, 0.13, 1.2, '#a8743a', [0, 0.6, 0], [0, 0, 0.1]); for (let i = 0; i < 7; i++) B.add(new THREE.ConeGeometry(0.14, 0.72, 4), i % 2 ? '#3aa850' : '#2f9040', { at: [Math.cos(i * 0.9) * 0.32 - 0.06, 1.18, Math.sin(i * 0.9) * 0.32], rot: [Math.sin(i * 0.9) * 1.8, 0, -Math.cos(i * 0.9) * 1.8], scale: [1, 1, 0.4] }); B.ball(0.42, '#d8c088', [0, 0.05, 0], [1, 0.4, 1], 10) })]
        : th === 'tuyet' ? [mk((B) => { B.bevel(0.94, 0.9, 0.94, 0.08, L.wall, [0, 0.45, 0]); B.bevel(1, 0.2, 1, 0.08, L.top, [0, 0.94, 0]) }), mk((B) => { B.cyl(0.1, 0.12, 0.3, '#7a4a2a', [0, 0.15, 0]); for (let i = 0; i < 3; i++) { B.cone(0.5 - i * 0.12, 0.5, '#3a8a6a', [0, 0.45 + i * 0.32, 0]); B.cone(0.38 - i * 0.1, 0.2, '#ffffff', [0, 0.62 + i * 0.32, 0]) } })]
        : [mk((B) => { B.cyl(0.46, 0.48, 0.5, '#e8b070', [0, 0.25, 0]); B.cyl(0.5, 0.48, 0.22, L.wall, [0, 0.58, 0]); B.ball(0.36, L.top, [0, 0.72, 0], [1, 0.7, 1]); B.ball(0.12, '#e02a3a', [0, 1.02, 0]) }), mk((B) => { B.cyl(0.06, 0.06, 0.7, '#ffffff', [0, 0.35, 0]); B.cyl(0.42, 0.42, 0.18, '#ff5a9a', [0, 0.9, 0], [Math.PI / 2, 0, 0], 24); B.torus(0.26, 0.06, '#ffffff', [0, 0.9, 0.08]); B.torus(0.12, 0.05, '#ffe04a', [0, 0.9, 0.09]) })],
      [C.crate]: [mk((B) => { B.bevel(0.86, 0.8, 0.86, 0.05, L.crate, [0, 0.4, 0]); for (const z of [-0.44, 0.44]) { B.box(0.9, 0.12, 0.05, L.trim, [0, 0.72, z]); B.box(0.9, 0.12, 0.05, L.trim, [0, 0.08, z]); B.box(0.12, 0.62, 0.04, L.trim, [0, 0.4, z]) } B.box(0.7, 0.03, 0.12, L.trim, [0, 0.81, 0]) }), mk((B) => { B.cyl(0.38, 0.38, 0.8, L.crate, [0, 0.4, 0], undefined, 16); for (const y of [0.16, 0.64]) B.cyl(0.41, 0.41, 0.09, L.trim, [0, y, 0], undefined, 16); B.cyl(0.3, 0.3, 0.03, L.trim, [0, 0.81, 0]) })],
      [C.push]: [mk((B) => { B.bevel(0.88, 0.82, 0.88, 0.1, '#ffe0a0', [0, 0.41, 0]); for (const z of [-0.45, 0.45]) B.torus(0.2, 0.05, '#ff8a3a', [0, 0.42, z]); B.box(0.5, 0.03, 0.14, '#ff8a3a', [0, 0.83, 0]); B.box(0.14, 0.03, 0.5, '#ff8a3a', [0, 0.83, 0]) })],
      [C.bush]: [mk((B) => { for (let i = 0; i < 7; i++) B.ball(0.27, i % 2 ? L.bush : '#' + new THREE.Color(L.bush).offsetHSL(0, 0, 0.06).getHexString(), [Math.cos(i * 0.9) * 0.26 * (i ? 1 : 0), 0.32 + (i % 3) * 0.13, Math.sin(i * 0.9) * 0.26 * (i ? 1 : 0)], [1, 0.95, 1], 9) })],
    }
  }
  const cell = (i: number, c: number, drop = false) => { const o = cells[i]; if (o) world!.remove(o); cells[i] = null; if (!c) return; const L = tpl[c], n = L[(i * 7 + (i >> 3)) % L.length], m = mesh(n, pm); m.position.set(X(i % GW), drop ? 9 : 0, Z(Math.floor(i / GW))); m.rotation.y = c === C.bush ? i * 1.3 : 0; world!.add(m); cells[i] = m }
  const build = (s: BombGame) => {
    if (world) { scene.remove(world); world.traverse((o) => { if (o.userData.own) (o as THREE.Mesh).geometry.dispose() }) } const m = MAPS[s.map], L = LOOK[m.th]; models(m.th); world = new THREE.Group(); scene.add(world); const B = new Builder()
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) B.box(1, 0.2, 1, (x + y) & 1 ? L.a : L.b, [X(x), -0.1, Z(y)])
    B.bevel(GW + 1.1, 0.8, 0.55, 0.12, L.rim, [0, -0.02, -GH / 2 - 0.28]); B.bevel(GW + 1.1, 0.5, 0.55, 0.12, L.rim, [0, -0.2, GH / 2 + 0.28]); for (const q of [-1, 1]) B.bevel(0.55, 0.62, GH + 1.1, 0.12, L.rim, [q * (GW / 2 + 0.28), -0.1, 0])
    B.box(90, 0.3, 70, '#' + new THREE.Color(L.b).offsetHSL(0, -0.1, -0.12).getHexString(), [0, -0.75, 0]); const fl = mesh(B.build(), pm); fl.userData.own = 1; world.add(fl)
    // Cảnh quanh sàn: vài mẫu lớn của chủ đề, xếp ngoài mép
    for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, r = Math.sin(i * 91.7) * 0.5 + 0.5, g = tpl[i % 4 === 3 ? C.bush : C.wall], q = mesh(g[i % g.length], pm); q.position.set(Math.cos(a) * (12.4 + r * 3), -0.6, Math.sin(a) * (9 + r * 3) - 0.5); if (q.position.z > 5.8) { q.position.z += 3 } q.scale.setScalar(1.4 + r); q.rotation.y = r * 1.2 - 0.6; world.add(q) }
    cells = Array(GW * GH).fill(null); shown = [...s.g]; s.g.forEach((c, i) => cell(i, c)); stage.ambient(...L.sky, L.b, 0.45); scene.background = new THREE.Color(L.sky[1]); scene.fog = new THREE.Fog(L.sky[1], 34, 70); playMusic(L.music)
    for (const [, v] of hv) { scene.remove(v.g, v.sh); v.tag.remove() } hv.clear(); for (const [, v] of mons) scene.remove(v.g); mons.clear(); for (const j of jets) scene.remove(j.g); jets.length = 0
  }
  const mkMon = (m: Mo, w: number) => {
    const g = new THREE.Group(), B = new Builder(), c = m.k === 'boss' ? BCOL[w] : MCOL[m.k], d = '#' + new THREE.Color(c).offsetHSL(0, 0, -0.14).getHexString(), eyes = (y: number, z: number, s = 1) => { for (const q of [-1, 1]) { B.ball(0.12 * s, '#fff', [q * 0.15 * s, y, z]); B.ball(0.06 * s, '#1b1530', [q * 0.14 * s, y, z + 0.09 * s]) } }, k = m.k === 'boss' ? (['jelly', 'crab', 'ghost', 'jelly'] as Mon[])[w] : m.k
    if (k === 'jelly') { B.ball(0.4, c, [0, 0.33, 0], [1, 0.85, 1]); B.ball(0.12, '#fff', [-0.2, 0.55, 0.12], [1, 0.6, 1]); eyes(0.38, 0.31); B.ball(0.06, d, [0, 0.24, 0.38], [1.6, 0.6, 0.6]); if (m.k === 'boss') { B.cyl(0.24, 0.2, 0.16, '#ffd23f', [0, 0.7, 0], undefined, 8); for (let i = 0; i < 6; i++) B.cone(0.06, 0.16, '#ffd23f', [Math.cos(i * 1.05) * 0.2, 0.84, Math.sin(i * 1.05) * 0.2]) } }
    else if (k === 'crab') { B.ball(0.38, c, [0, 0.3, 0], [1.15, 0.72, 0.9]); for (const q of [-1, 1]) { B.cyl(0.03, 0.03, 0.2, d, [q * 0.13, 0.6, 0.12]); B.ball(0.09, '#fff', [q * 0.13, 0.71, 0.14]); B.ball(0.05, '#1b1530', [q * 0.13, 0.71, 0.21]); B.ball(0.15, d, [q * 0.48, 0.42, 0.24], [1, 0.8, 1.2]); B.cone(0.08, 0.2, d, [q * 0.44, 0.44, 0.42], [1.57, 0, 0]); for (let i = 0; i < 3; i++) B.cyl(0.035, 0.02, 0.32, d, [q * 0.42, 0.12, -0.2 + i * 0.17], [0, 0, q * 0.7]) } if (m.k === 'boss') for (let i = 0; i < 5; i++) B.cone(0.07, 0.2, '#ffd23f', [(i - 2) * 0.13, 0.6, -0.12]) }
    else if (k === 'ghost') { B.ball(0.36, c, [0, 0.55, 0]); B.cyl(0.36, 0.42, 0.4, c, [0, 0.36, 0]); for (let i = 0; i < 6; i++) B.ball(0.13, c, [Math.cos(i * 1.05) * 0.3, 0.14, Math.sin(i * 1.05) * 0.3]); eyes(0.6, 0.29); B.ball(0.07, '#1b1530', [0, 0.42, 0.36], [0.8, 1.3, 0.5]); if (m.k === 'boss') for (let i = 0; i < 5; i++) B.cone(0.08, 0.3, '#e8f8ff', [(i - 2) * 0.14, 0.96 - Math.abs(i - 2) * 0.06, 0]) }
    else { B.ball(0.36, c, [0, 0.3, 0], [1.05, 0.8, 1]); B.ball(0.3, '#e8ffd8', [0, 0.22, 0.12], [0.9, 0.7, 0.9]); for (const q of [-1, 1]) { B.ball(0.13, c, [q * 0.17, 0.58, 0.12]); B.ball(0.09, '#fff', [q * 0.17, 0.6, 0.2]); B.ball(0.05, '#1b1530', [q * 0.17, 0.6, 0.27]); B.ball(0.14, d, [q * 0.34, 0.14, -0.08], [0.7, 0.8, 1.3]) } }
    const mat = pm.clone(); mat.emissive.set('#fff'); mat.emissiveIntensity = 0; if (k === 'ghost') { mat.transparent = true; mat.opacity = 0.85 } const body = mesh(B.build(), mat); g.add(body); if (m.k === 'boss') g.scale.setScalar(2.5); scene.add(g); return { g, body, mat, ry: 0, fl: 0 }
  }
  return {
    render(s, dt) {
      time += dt; if (s.round !== round) { round = s.round; build(s) } const w = Math.floor((s.stage - 1) / 5), L = LOOK[MAPS[s.map].th]
      s.g.forEach((c, i) => { if (c !== shown[i]) { const d = c === C.wall; shown[i] = c; cell(i, c, d) } const o = cells[i]; if (o && o.position.y > 0) { o.position.y = Math.max(0, o.position.y - dt * 26); if (!o.position.y) { shake = Math.max(shake, 0.18); fx.emit({ x: o.position.x, y: 0.1, z: o.position.z, n: 10, spread: 3, color: L.a, size: 0.35, grow: 0.8, life: 0.4 }) } } })
      const live = new Set<string>()
      for (const p of s.p) {
        live.add(p.id); let v = hv.get(p.id); if (!v) { const h = new Hero(who(p.id).slot, colOf(p, s)), g = new THREE.Group(), bub = new THREE.Mesh(ball, bubM), sh = blobShadow(0.45), tag = document.createElement('div'); h.root.scale.setScalar(0.72); bub.position.y = 0.65; g.add(h.root, bub); scene.add(g, sh); tag.className = 'bb-tag'; tag.textContent = who(p.id).name; $('.bb-tags').append(tag); v = { h, g, bub, sh, tag, ry: 0, ph: 0, fly: 0, fl: 0 }; hv.set(p.id, v) }
        const x = X(p.x), z = Z(p.y); if (!p.alive) { v.fly += dt; v.bub.visible = false; v.sh.visible = false; v.tag.style.display = 'none'; v.g.visible = v.fly < 1.6; v.g.position.y += dt * 5; v.g.rotation.y += dt * 9; v.h.set(POSES.sad(time), dt); continue }
        v.fly = 0; v.g.visible = !(p.inv > 0 && s.phase === 'play' && Math.sin(time * 30) > 0.5); v.g.rotation.y = 0; const want = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][p.d]; v.ry += Math.atan2(Math.sin(want - v.ry), Math.cos(want - v.ry)) * (1 - Math.exp(-16 * dt)); v.h.root.rotation.y = s.phase === 'end' ? 0 : v.ry; const hide = s.g[Math.round(p.y) * GW + Math.round(p.x)] === C.bush && !p.bub
        v.g.position.set(x, p.bub > 0 ? 0.25 + Math.sin(time * 4) * 0.1 : 0, z); v.bub.visible = p.bub > 0; const bs = 0.72 + Math.sin(time * (p.bub < 1.6 ? 22 : 6)) * 0.04; v.bub.scale.set(bs, bs * 1.02, bs); v.ph += p.mv ? dt * (9 + p.s) : 0
        v.h.set(p.bub > 0 ? POSES.flop(time) : s.phase === 'end' || s.phase === 'over' ? POSES.cheer(time + v.h.slot) : p.mv ? POSES.run(v.ph, 0.85) : POSES.idle(time + v.h.slot), dt, 20); v.sh.position.set(x, 0.02, z); v.sh.visible = v.g.visible; v.h.root.visible = !hide || Math.sin(time * 3) > 0.97
        v3.set(x, 1.75, z).project(cam); v.tag.style.display = hide ? 'none' : ''; v.tag.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)`
      }
      const sync = <T extends { id: number }, O>(l: T[], M: Map<number, O>, mk: (q: T) => O, up: (q: T, o: O) => void, rm: (o: O) => void) => { const ids = new Set(l.map((q) => q.id)); for (const q of l) { let o = M.get(q.id); if (!o) M.set(q.id, (o = mk(q))); up(q, o) } for (const [id, o] of M) if (!ids.has(id)) { rm(o); M.delete(id) } }
      sync(s.b, bombs, () => { const o = mesh(bombG, pm); scene.add(o); return o }, (b, o) => { const k = b.t < 0.6 ? 14 : 5.5, q = Math.sin(time * k + b.id) * (b.t < 0.6 ? 0.14 : 0.07); o.position.set(X(b.x), 0, Z(b.y)); o.scale.set(1 + q, 1 - q, 1 + q) }, (o) => scene.remove(o))
      sync(s.it, items, (q) => { const g = new THREE.Group(), o = mesh(itemG[q.k], pm), b = new THREE.Mesh(baseG, baseM); o.position.y = 0.5; o.name = 'o'; b.position.y = 0.03; o.scale.setScalar(1.15); g.add(o, b); scene.add(g); return g }, (q, o) => { o.position.set(X(q.x), 0, Z(q.y)); const m = o.getObjectByName('o')!; m.rotation.y = time * 2; m.position.y = 0.48 + Math.sin(time * 3 + q.id) * 0.06 }, (o) => scene.remove(o))
      sync(s.m, mons, (m) => mkMon(m, w), (m, v) => { const want = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][m.d]; v.ry += Math.atan2(Math.sin(want - v.ry), Math.cos(want - v.ry)) * (1 - Math.exp(-9 * dt)); v.g.position.set(X(m.x), m.k === 'frog' ? Math.abs(Math.sin(time * 6 + m.id)) * 0.3 : m.k === 'ghost' ? 0.15 + Math.sin(time * 3 + m.id) * 0.1 : 0, Z(m.y)); v.g.rotation.y = v.ry; const q = Math.sin(time * (m.s > 0 ? 30 : 8) + m.id) * (m.s > 0 ? 0.1 : 0.06); v.body.scale.set(1 + q, 1 - q, 1 + q); v.fl = damp(v.fl, 0, 8, dt); v.mat.emissive.set(m.s > 0 ? '#ff3a1a' : '#fff'); v.mat.emissiveIntensity = Math.max(v.fl, m.s > 0 ? 0.4 : 0) }, (v) => scene.remove(v.g))
      reader.read(s.ev, (e) => {
        const x = X(e.x ?? 0), z = Z(e.y ?? 0)
        switch (e.k) {
          case 'lay': sfx('drop', 0.8); break
          case 'boom': { sfx('splash', 0.9); sfx('boom', 0.35); shake = Math.max(shake, 0.22); const A = e.a as number[], g = new THREE.Group(), c = new THREE.Mesh(ball, waterM); c.scale.setScalar(0.56); c.position.set(x, 0.4, z); g.add(c); A.forEach((n, d) => { if (!n) return; const a = new THREE.Mesh(armG, waterM), t = new THREE.Mesh(ball, waterM), dx = [1, -1, 0, 0][d], dz = [0, 0, 1, -1][d]; a.scale.set(n, 0.34, 0.34); a.rotation.y = dz ? Math.PI / 2 : 0; a.position.set(x + (dx * n) / 2, 0.38, z + (dz * n) / 2); t.scale.setScalar(0.44); t.position.set(x + dx * n, 0.38, z + dz * n); g.add(a, t); for (let k = 0; k <= n; k++) fx.emit({ x: x + dx * k, y: 0.5, z: z + dz * k, n: 6, spread: 2.2, vy: 3.4, color: k % 2 ? '#e8faff' : '#5ac8ff', size: 0.26, life: 0.55, gravity: 13, glow: 0.3 }) }); scene.add(g); jets.push({ g, t: 0 }); break }
          case 'break': { sfx('wood', 0.6); const c = e.a === C.bush ? L.bush : L.crate; fx.emit({ x, y: 0.5, z, n: 14, spread: 3.4, vy: 3, color: c, size: 0.26, life: 0.6, gravity: 13 }); break }
          case 'get': sfx('pickup', 0.8); fx.emit({ x, y: 0.7, z, n: 12, spread: 1.6, vy: 2, color: '#ffd23f', size: 0.2, life: 0.5, glow: 1 }); break
          case 'trap': sfx('drop', 1.2); fx.emit({ x, y: 0.7, z, n: 16, spread: 2.5, color: '#c8f0ff', size: 0.22, life: 0.5, glow: 0.6 }); break
          case 'free': case 'save': case 'back': sfx('heal', 0.7); fx.emit({ x, y: 0.7, z, n: 20, spread: 3, color: '#ffffff', size: 0.22, life: 0.5, glow: 0.8 }); break
          case 'guard': sfx('rail', 0.7); fx.emit({ x, y: 0.7, z, n: 16, spread: 3, color: '#ff9a4a', size: 0.22, life: 0.4, glow: 0.8 }); break
          case 'out': sfx('down', 0.6); fx.emit({ x, y: 0.7, z, n: 34, spread: 5, color: who(e.a)?.color ?? '#fff', size: 0.3, life: 0.7, glow: 0.7, drag: 2 }); break
          case 'ouch': { sfx('cue', 0.8); const v = mons.get(e.a); if (v) v.fl = 0.8; break }
          case 'dead': sfx('splash', 0.8); fx.emit({ x, y: 0.5, z, n: e.a === 'boss' ? 90 : 24, spread: e.a === 'boss' ? 8 : 4, color: e.a === 'boss' ? BCOL[w] : MCOL[e.a as Mon], size: 0.32, life: 0.8, gravity: 6 }); if (e.a === 'boss') { shake = 0.8; sfx('win') } break
          case 'warn': sfx('beep', 0.7); break
          case 'kick': sfx('hit', 0.5); break
          case 'push': sfx('land', 0.4); fx.emit({ x, y: 0.1, z, n: 5, spread: 1.4, color: L.a, size: 0.25, life: 0.3 }); break
          case 'lost': fx.emit({ x, y: 0.4, z, n: 8, spread: 2, color: '#fff', size: 0.18, life: 0.4 }); break
          case 'drop': sfx('land', 0.5); break
          case 'hurry': sfx('wave'); shake = 0.4; playMusic('tense'); break
          case 'round': sfx('tick'); break
          case 'go': sfx('go'); break
          case 'win': sfx('win', 0.8); break
          case 'lose': sfx('lose'); break
        }
      })
      for (const j of [...jets]) { j.t += dt; const k = j.t < 0.09 ? j.t / 0.09 : j.t > 0.32 ? Math.max(0, 1 - (j.t - 0.32) / 0.16) : 1; j.g.children.forEach((c, i) => { const o = c as THREE.Mesh, th = o.geometry === armG ? 0.34 : i ? 0.44 : 0.56, q = Math.max(0.01, th * k * (1 + Math.sin(time * 40 + i) * 0.08)); if (o.geometry === armG) { o.scale.y = o.scale.z = q } else o.scale.setScalar(q) }); if (j.t > 0.48) { scene.remove(j.g); jets.splice(jets.indexOf(j), 1) } }
      fx.update(dt); shake = Math.max(0, shake - dt * 1.4)
      const u = clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34), asp = Math.max(0.4, (stage.W - u * 16.4) / stage.H), t = Math.tan((13.5 * Math.PI) / 180), d = Math.max(9.1 / t / asp, 6 / t); cam.position.set(Math.sin(time * 57) * shake * 0.3, d * 0.83, d * 0.56 + 0.4 + Math.cos(time * 43) * shake * 0.3); cam.lookAt(0, 0, 0.15)
      const lang = getLang(), k = JSON.stringify([s.wins, s.kills, s.lives, s.p.map((p) => [p.alive, p.n, p.r, p.s, p.kim]), lang]); if (k !== topK) { topK = k; const H = s.p.map((p, i) => { const n = s.wins[s.mode === 'team' ? p.team : i]; return `<p style="--c:${colOf(p, s)}" class="${p.alive ? '' : 'out'}"><b>${esc(who(p.id).name)}</b>${s.mode === 'coop' ? '' : `<s>${Array.from({ length: s.need }, (_, q) => `<i class="${q < n ? 'on' : ''}"></i>`).join('')}</s>`}<span>${p.n} · ${p.r} · ${p.s}</span></p>` }); $('.bb-side.l').innerHTML = H.filter((_, i) => i % 2 === 0).join(''); $('.bb-side.r').innerHTML = H.filter((_, i) => i % 2).join('') }
      const info = s.mode === 'coop' ? `${tr('Ải {0}', s.stage)} · ${tr('Còn {0} quái', s.m.length)} · ${tr('{0} mạng', Math.max(0, s.lives))}` : s.hurry ? tr('Tường đang đổ xuống!') : `${Math.max(0, Math.ceil(80 - (s.phase === 'play' ? s.t : 0)))}`; if (info !== infoK) { infoK = info; const e = $('.bb-info'); e.textContent = info; e.classList.toggle('hot', s.hurry) }
      const big = s.phase === 'play' ? (s.t < 0.6 ? tr('Bắt đầu!') : '') : tr(s.note); if (big !== bigK) { bigK = big; const e = $('.bb-big'); e.textContent = big; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
