import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, Hero, label, mesh, paint, Particles, Stage, tint, type Rect } from '@arcade/kit3d'
import * as THREE from 'three'
import { BACK, camPose, cuttable, hits, HOLE, marks } from './cam'
import './hud.css'
import { BOSSES, buildLevel, CHAPTERS, LEVELS, type Solid } from './levels'
import { parts } from './parts'
import { FOCI, focusOn, ghostly, seeThrough } from './see'
import { makeExtras } from './extras'
import { build, LOOKS, solidGeo } from './scenery'
import { isDyn, type DuoGame } from './sim'
import { makeTemple } from './temple'

const X: [number, number, number] = [Math.PI / 2, 0, 0]
/** Đồ nghề cầm tay của từng vai theo chương. */
const TOOL = [['blower', ''], ['magnet_0', 'magnet_1'], ['lantern', ''], ['', ''], ['', ''], ['', ''], ['', '']]
interface HV { g: THREE.Group; rig: THREE.Group; hero: Hero; mats: THREE.MeshStandardMaterial; stone: THREE.Mesh; lamp?: THREE.PointLight; dome?: THREE.Mesh; hat?: THREE.Object3D; tag: THREE.Object3D; sq: number; vy: number; ly: number; run: number; size: number; em: HTMLElement }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<DuoGame> {
  const stage = new Stage(el, { maxDpr: 1.6 })
  const { scene } = stage
  const L = buildLevel(clamp(Number(ctx.options.mission) || 1, 1, LEVELS)), ch = L.ch, T = LOOKS[ch], C = CHAPTERS[ch]
  scene.fog = new THREE.Fog(T.fog, T.near, T.far)
  scene.add(new THREE.HemisphereLight(T.hs, T.hg, T.hk * 0.8))
  stage.ambient(T.top, T.mid, T.low, T.hg, ch === 1 ? 0.8 : 0.5)
  const sun = new THREE.DirectionalLight(T.sun, T.sk)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 })
  scene.add(sun, sun.target)
  const land = build(L)
  scene.add(land)
  const vc = paint({ roughness: ch === 1 ? 0.4 : 0.7, metalness: ch === 1 ? 0.2 : 0 })

  const cutM = seeThrough(vc.clone())
  const M = marks(L)
  let di0 = 0
  const walls = L.solids.map((q) => ({ s: q, di: isDyn(q) ? di0++ : -1 })).filter((q) => cuttable(q.s))
  // Khối động
  const glowM = new THREE.MeshStandardMaterial({ color: '#ffe9a0', emissive: '#ffb84a', emissiveIntensity: 0.9, transparent: true, opacity: 0.95 }), offM = new THREE.MeshBasicMaterial({ color: '#8a8aff', transparent: true, opacity: 0.13, depthWrite: false })
  const dyn: { m: THREE.Mesh; s: Solid; a: number }[] = L.solids.filter(isDyn).map((s) => {
    let m: THREE.Mesh
    if (s.k === 'ice') { m = mesh(new THREE.BoxGeometry(s.w, 1, s.d).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#2a6ab0', emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.86 })); m.visible = false }
    else if (s.k === 'glow') { m = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d - 0.06).translate(0, -s.h / 2, 0), offM); m.receiveShadow = true } else if (s.push) m = mesh(tint(parts.block, s.push.el ? '#4ab8ff' : '#ff7a3a'), cutM)
    else { const b = new Builder(); solidGeo(b, s, ch); m = mesh(b.build(), s.k === 'gate' || s.k === 'cart' ? cutM : vc) }
    m.position.set(s.x, s.y, s.z); scene.add(m)
    return { m, s, a: 0 }
  })
  const veilM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float w=sin(u.x*9.+sin(u.y*6.+t*1.3)*1.6+t)*.5+.5; w*=sin(u.y*14.-t*2.+u.x*5.)*.5+.5; vec3 c=mix(vec3(.45,.3,.95),vec3(.95,.75,1.),w); gl_FragColor=vec4(c,.26+w*.3); }' })
  for (const s of L.solids) if (s.k === 'veil') { const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.2, 1, 1, 1), veilM); m.position.set(s.x, s.y - s.h / 2, s.z); scene.add(m) }

  // Nút, chong chóng, lửa, thanh quay, sao, ma
  const plates = L.plates.map((p) => {
    const heavy = p.need === 'stone', own = p.who !== undefined ? ctx.players[p.who === (ctx.options.role === 'swap' ? 1 : 0) ? 0 : 1]?.color : undefined, base = new Builder().cyl(1.2, 1.3, 0.12, own ?? (heavy ? '#5a5468' : '#fff4dc'), [0, 0.06, 0], undefined, 28)
    const top = new Builder().cyl(0.95, 0.95, 0.2, '#ffffff', [0, 0.17, 0], undefined, 28)
    if (heavy) top.cyl(0.3, 0.44, 0.3, '#3a3448', [0, 0.36, 0], undefined, 6).torus(0.16, 0.05, '#3a3448', [0, 0.56, 0], [0, 0, 0])
    const mt = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#ff6a5a', roughness: 0.4, emissive: '#000' }), a = mesh(base.build(), vc), b = mesh(top.build(), mt)
    a.position.set(p.x, p.y, p.z); b.position.copy(a.position); scene.add(a, b)
    // Viền hiện khi nút bị che, màu theo người phải dùng
    const o = ghostly(new THREE.TorusGeometry(1.25, 0.09, 6, 32).rotateX(Math.PI / 2), own ?? (heavy ? '#ffb61e' : '#ff6a5a')); o.position.set(p.x, p.y + 0.34, p.z); scene.add(o)
    return { b, mt, p, k: 0, own }
  })
  const mills = L.mills.filter((m) => m.role === undefined).map((m) => {
    const s = new Builder().cyl(0.12, 0.18, 2.4, '#fff4dc', [0, 1.2, 0]).cyl(0.5, 0.6, 0.2, '#e0567a', [0, 0.1, 0], undefined, 18), w = new Builder().ball(0.2, '#ffd23f', [0, 0, 0.12])
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; w.add(new THREE.ConeGeometry(0.42, 1.25, 3), ['#ff6a8a', '#5ad0e0', '#ffd23f'][i % 3], { at: [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0], rot: [0, 0.5, a + Math.PI / 2], scale: [1, 1, 0.24] }) }
    const g = new THREE.Group(), wm = mesh(w.build(), vc); wm.position.y = 2.3; g.add(mesh(s.build(), vc), wm); g.position.set(m.x, m.y, m.z); g.rotation.y = m.x > 0 ? -Math.PI / 2 : Math.PI / 2; wm.position.z = 0.2; scene.add(g)
    return wm
  })
  for (const f of L.flames) { const m = mesh(new Builder().cyl(0.5, 0.75, 1, '#3a3448', [0, 0.9, 0], X, 18).torus(0.5, 0.1, '#e8453a', [0, 0.9, 0.5]).box(1.6, 0.3, 0.8, '#5a5468', [0, 0.15, 0]).cyl(0.14, 0.14, 0.8, '#5a5468', [0, 0.5, 0]).build(), vc); m.position.set(f.x, f.y, f.z - 0.4); scene.add(m) }
  const spins = L.spins.map((q) => { const m = mesh(new Builder().cyl(0.17, 0.17, q.r * 2, '#ff4b3e', [0, 0.42, 0], X, 14).ball(0.3, '#fff4dc', [0, 0.42, q.r]).ball(0.3, '#fff4dc', [0, 0.42, -q.r]).cyl(0.55, 0.7, 0.9, '#5a5468', [0, 0.45, 0], undefined, 20).build(), vc); for (let i = -4; i <= 4; i++) if (i) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4dc' })); s.position.set(0, 0.42, (i * q.r) / 5); m.add(s) } m.position.set(q.x, q.y, q.z); scene.add(m); return m })
  const sg = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.2 : 0.44; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r) } return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.05) })()
  const starM = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#c07a00', emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.3 })
  const stars = L.stars.map((q) => { const m = mesh(sg, starM); if (q.el !== undefined) m.scale.setScalar(0); m.position.set(q.x, q.y, q.z); scene.add(m); return m })
  const gg = tint(parts.ghost)
  const ghosts = L.ghosts.map(() => { const mt = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.85, emissive: '#5a4ac0', emissiveIntensity: 0.5 }), m = mesh(gg, mt); scene.add(m); return { m, mt, on: 1 } })

  const heroes = new Map<string, HV>()
  const P = (id: string) => ctx.players.find((p) => p.id === id)!
  const make = (id: string, role: number): HV => {
    const p = P(id), mats = paint({ roughness: 0.6 }), g = new THREE.Group(), rig = new THREE.Group()
    const hero = new Hero(p.slot, p.color), body = new THREE.Group(); body.position.y = 0.98; body.scale.setScalar(1.05)
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.33, 0.88, 0); return a })
    if (TOOL[ch][role]) { const t = mesh(tint(parts[TOOL[ch][role]]), mats); t.position.y = -0.36; t.rotation.x = Math.PI / 2; if (ch === 2) t.rotation.x = 0; arms[1].add(t) }
    if (ch === 2 && role === 1) { const c = mesh(new Builder().add(new THREE.ConeGeometry(0.52, 0.95, 16, 1, true), '#4a3a9a', { at: [0, 0.62, -0.08] }).torus(0.24, 0.07, '#6a58c8', [0, 0.98, 0], X).build(), paint({ side: THREE.DoubleSide })); rig.add(c) }
    // Chương 4: đồng hồ quả quýt và chiếc dù lá
    let dome: THREE.Mesh | undefined
    if (ch === 3 && role === 0) arms[1].add(mesh(new Builder().cyl(0.3, 0.3, 0.12, '#ffcf5a', [0, -0.5, 0.05], X, 24).cyl(0.23, 0.23, 0.14, '#fff8e4', [0, -0.5, 0.05], X, 24).box(0.04, 0.18, 0.16, '#2a2040', [0, -0.43, 0.05]).box(0.14, 0.04, 0.16, '#2a2040', [0.05, -0.5, 0.05]).torus(0.09, 0.03, '#ffcf5a', [0, -0.15, 0.05]).build(), mats))
    if (ch === 3 && role === 1) {
      const u = new Builder().add(new THREE.SphereGeometry(0.95, 16, 6, 0, Math.PI * 2, 0, 1.15), '#ff8a4a', { at: [0, 1.35, 0] }).cyl(0.035, 0.035, 1.2, '#7a4a2a', [0, 1.7, 0], undefined, 8).ball(0.08, '#ffd23f', [0, 2.34, 0])
      for (let i = 0; i < 4; i++) u.add(new THREE.TorusGeometry(0.955, 0.03, 6, 20, 2.3), '#fff4dc', { at: [0, 1.35, 0], rot: [0, (i * Math.PI) / 4, 0.42] })
      dome = mesh(u.build(), paint({ side: THREE.DoubleSide, roughness: 0.6 })); rig.add(dome)
    }
    if (ch === 0 && role === 1) body.add(mesh(new Builder().torus(0.31, 0.07, '#8a8a98', [0, -0.42, 0], X).ball(0.11, '#aab2c0', [0, -0.42, 0.33], [1.3, 1, 0.5]).build(), mats))
    const rock = new Builder().add(new THREE.DodecahedronGeometry(0.66, 0), '#9a98a8', { at: [0, 0.55, 0], scale: [0.95, 1, 0.9] }).add(new THREE.DodecahedronGeometry(0.42, 0), '#8a8898', { at: [0, 0.98, 0], scale: [1.15, 0.7, 1.05], rot: [0, 0.6, 0] }).ball(0.2, '#7ab05a', [0.2, 1.2, 0.05], [1.3, 0.4, 1], 8).box(0.15, 0.05, 0.1, '#3a3448', [-0.17, 0.86, 0.56]).box(0.15, 0.05, 0.1, '#3a3448', [0.17, 0.86, 0.56]).box(0.24, 0.05, 0.1, '#3a3448', [0, 0.66, 0.58])
    const stone = mesh(rock.build(), paint({ roughness: 1, flatShading: true })); stone.visible = false
    rig.add(hero.root, body); arms[1].position.y = 0.36; hero.hand[0].add(arms[1])
    const tag = label(p.name, p.color, 0.62); tag.position.y = 2.35
    const bs = blobShadow(0.55); bs.position.y = 0.03
    g.add(rig, stone, tag, bs)
    const sil = ghostly(new THREE.CapsuleGeometry(0.34, 0.8, 3, 10).translate(0, 0.85, 0), p.color); g.add(sil)
    let lamp: THREE.PointLight | undefined
    if (ch === 2 && role === 0) { lamp = new THREE.PointLight('#ffd98a', 0, 13, 1.3); lamp.position.set(0, 1.4, 0.4); g.add(lamp) }
    scene.add(g)
    const em = document.createElement('div'); em.className = 'du-em'; stage.hud.append(em)
    const hat = temple?.dress(rig, g, role); if (hat) tag.position.y = 2.8
    if (ch >= 5) {
      const d = new Builder()
      if (ch === 5) role ? d.cyl(0.03, 0.03, 0.3, '#5a8a3a', [0, 2.02, 0]).ball(0.2, '#8ae06a', [0.16, 2.18, 0], [1.3, 0.3, 0.8], 8) : d.cyl(0.14, 0.18, 0.2, '#fff4dc', [0, 2, 0]).ball(0.44, '#e8453a', [0, 2.12, 0], [1, 0.55, 1], 16).ball(0.09, '#ffffff', [0.18, 2.33, 0.2]).ball(0.08, '#ffffff', [-0.24, 2.28, 0.05])
      else role ? d.cone(0.34, 0.6, '#6ad0f0', [0, 2.22, 0], undefined, 18).ball(0.1, '#ffffff', [0, 2.55, 0]).torus(0.3, 0.07, '#ffffff', [0, 1.95, 0], X) : d.torus(0.26, 0.06, '#ffd23f', [0, 2.15, 0]).cone(0.1, 0.2, '#ffd23f', [0.27, 2.15, 0], [0, 0, Math.PI], 8).cone(0.1, 0.2, '#ffd23f', [-0.27, 2.15, 0], undefined, 8).torus(0.3, 0.07, '#b05ae0', [0, 1.95, 0], X)
      rig.add(mesh(d.build(), mats)); tag.position.y = 2.95
    }
    for (const q of [rig, stone]) q.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.renderOrder = 2 })
    return { g, rig, hero, mats, stone, lamp, dome, hat, tag, sq: 0, vy: 0, ly: 0, run: 0, size: 1, em }
  }
  const lampR = new THREE.Mesh(new THREE.RingGeometry(5.05, 5.2, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.6, depthWrite: false })); lampR.visible = false; scene.add(lampR)
  // Dây lực từ
  const tie = [0, 1].map((r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: r ? '#5a9aff' : '#ff6a5a', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m })
  const fx = new Particles(1500)
  scene.add(fx.points)
  const temple = ch === 4 ? makeTemple(L, scene, fx) : null
  const extra = makeExtras(L, scene, fx)

  const hud = document.createElement('div')
  hud.className = 'du-hud'
  hud.innerHTML = '<div class="du-top"></div><div class="du-tip"></div><div class="du-line"></div><div class="du-brief"></div>'
  stage.hud.prepend(hud)
  stage.fit = 1.6
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34)))
  size()
  const $ = (q: string) => hud.querySelector(q) as HTMLElement
  const cams = [0, 1, 2].map(() => new THREE.PerspectiveCamera(44, 1, 0.3, 320))
  const foc = [0, 1, 2].map(() => new THREE.Vector3(0, 0, -3)), V = new THREE.Vector3()
  const reader = new EventReader()
  let flee = 0, time = 0, split = 0, topKey = '', shake = 0, first = true, blow = 0, briefKey = ''
  playMusic(T.music)
  // Giờ đang ngưng: viền màn hình ngả xanh, bánh răng đứng lại
  let ice = 0, cold = 0
  let note: { t: number; text: () => string } | null = null
  const veil = document.createElement('div'); veil.className = 'du-ice'; stage.hud.prepend(veil)

  return {
    render(s, dt) {
      time += dt; veilM.uniforms.t.value = time
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0, z = e.z ?? 0
        switch (e.k) {
          case 'jump': sfx('jump'); fx.emit({ x, y: y + 0.1, z, n: 6, spread: 2, color: '#ffffff', size: 0.24, grow: 0.8, life: 0.4 }); break
          case 'bounce': sfx('boing'); fx.emit({ x, y, z, n: 16, spread: 4, color: '#ffe27a', size: 0.26, life: 0.5, glow: 0.7 }); break
          case 'land': fx.emit({ x, y: y + 0.1, z, n: e.a ? 24 : 7, spread: e.a ? 5 : 2.4, vy: 0.6, color: '#e8dcc8', size: 0.34, grow: 1.2, life: 0.5 }); sfx(e.a ? 'boom' : 'rail', e.a ? 0.4 : 0.35); if (e.a) shake = 0.35; break
          case 'act': if (ch === 0 && e.a === 1) { sfx('hit', 0.6); fx.emit({ x, y: y + 0.6, z, n: 16, spread: 3, color: '#b8b4c4', size: 0.3, life: 0.5, gravity: 9 }) } else if (ch === 1) sfx('zap', 0.25); else if (ch === 2) sfx(e.a ? 'shield' : 'item', 0.5); else if (ch === 3) sfx(e.a ? 'launch' : 'tick', 0.5); break
          case 'press': sfx('tick', 1.1); fx.emit({ x, y: y + 0.3, z, n: 14, spread: 3, color: '#8af0a0', size: 0.22, life: 0.45, glow: 0.7 }); break
          case 'open': sfx('pickup'); break
          case 'ghost': sfx('zap'); fx.emit({ x, y: y + 1, z, n: 40, spread: 6, color: '#c8b8ff', size: 0.4, life: 0.8, glow: 0.8 }); break
          case 'star': sfx('pickup'); sfx('heal', 0.7); fx.emit({ x, y, z, n: 30, spread: 5, vy: 2, color: '#ffd23f', size: 0.3, life: 0.8, glow: 1 }); break
          case 'check': sfx('heal'); fx.emit({ x: -4.6, y: y + 0.5, z, n: 24, spread: 3, vy: 6, color: '#8af0a0', size: 0.26, life: 1, gravity: 7 }); fx.emit({ x: 4.6, y: y + 0.5, z, n: 24, spread: 3, vy: 6, color: '#ffd23f', size: 0.26, life: 1, gravity: 7 }); break
          case 'out': sfx('down', 0.7); fx.emit({ x, y: y + 0.7, z, n: 26, spread: 5, color: e.a ? '#7ab0ff' : '#ff9a8a', size: 0.36, life: 0.7, glow: 0.4 }); break
          case 'back': sfx('item', 0.6); fx.emit({ x, y: y + 0.8, z, n: 20, spread: 3, color: '#ffffff', size: 0.3, life: 0.5, glow: 0.6 }); break
          case 'win': sfx('win'); for (let i = 0; i < 6; i++) fx.emit({ x: x + (i - 2.5) * 1.6, y: y + 3, z, n: 34, spread: 6, vy: 5, color: ['#ff6a8a', '#ffd23f', '#5ad0e0'][i % 3], size: 0.32, life: 1.8, gravity: 7 }); break
          case 'wave': sfx('boing', 0.5); break
          case 'grab': sfx('swish'); break
          case 'throw': sfx('launch'); fx.emit({ x, y: y + 1.5, z, n: 20, spread: 4, color: '#ffffff', size: 0.3, life: 0.4 }); break
          case 'swap': sfx('warp', 0.8); fx.emit({ x, y: y + 0.9, z, n: 34, spread: 4, color: e.a ? '#7ad0ff' : '#c88aff', size: 0.34, life: 0.6, glow: 0.9 }); break
          case 'ice': sfx('ice'); fx.emit({ x, y, z, n: 26, spread: 4, color: '#d8f4ff', size: 0.3, life: 0.6, glow: 0.5 }); break
          case 'roar': sfx('roar'); shake = 0.5; break
          case 'ride': sfx('bell', 0.8); break
          case 'warn': sfx('beep', 0.8); break
          case 'slam': sfx('quake', 0.8); shake = 0.6; fx.emit({ x, y: y + 0.2, z, n: 34, spread: 7, vy: 1, color: '#d8c8b0', size: 0.45, grow: 1.4, life: 0.6 }); break
          case 'hurt': sfx('boom'); sfx('hurt', 0.8); shake = 0.5; fx.emit({ x, y, z, n: 60, spread: 9, color: '#ffd23f', size: 0.4, life: 0.8, glow: 1 }); break
          case 'down': sfx('win', 0.8); for (let i = 0; i < 5; i++) fx.emit({ x: x + (i - 2) * 1.2, y: y + 1, z, n: 30, spread: 6, vy: 5, color: ['#ff6a8a', '#ffd23f', '#5ad0e0'][i % 3], size: 0.34, life: 1.6, gravity: 7 }); break
          case 'coin': sfx('pickup'); fx.emit({ x, y, z, n: 16, spread: 4, color: '#ffd23f', size: 0.26, life: 0.5, glow: 1 }); break
          case 'tag': sfx('zap', 0.6); break
          case 'start': sfx('go'); break
          case 'mini': { sfx('crowd', 0.8); const w = e.a === 2 ? null : s.heroes.find((h) => h.role === e.a); note = { t: 4, text: w ? () => tr('{0} thắng sân đấu!', P(w.id).name) : () => tr('Sân đấu hoà!') }; break }
          default: temple?.event(e.k, x, y, z, e.a ?? 0)
        }
      })

      s.dyn.forEach((q, i) => { const o = dyn[i]; if (!o) return; o.m.position.set(q[0], q[1], q[2]); if (o.s.k === 'ice') { o.m.visible = q[3] > 0; o.m.scale.y = q[3] || 1 } else if (o.s.k === 'glow') { o.a = damp(o.a, q[3], 14, dt); const m = q[3] ? glowM : offM; if (o.m.material !== m) { o.m.material = m; if (q[3]) fx.emit({ x: q[0], y: q[1], z: q[2], n: 6, spread: 2.4, color: '#ffe27a', size: 0.18, life: 0.5, glow: 1 }) } o.m.position.y = q[1] - (1 - o.a) * 0.5 } else o.m.visible = !(o.s.k === 'bridge' && q[1] < o.s.y + 0.2) })
      plates.forEach((q) => { const on = s.flags.includes(q.p.f); q.k = damp(q.k, on ? 1 : 0, 14, dt); q.b.position.y = q.p.y - q.k * 0.13; q.mt.color.set(on ? '#3fe07a' : q.own ?? (q.p.need === 'stone' ? '#ffb61e' : '#ff6a5a')); q.mt.emissive.set(on ? '#0f7a34' : '#000') })
      temple?.render(s, dt)
      extra.render(s, dt, [0, 1].map((r) => { const h = s.heroes.find((o) => o.role === r); return h ? P(h.id).color : '#fff' }))
      if (note && (note.t -= dt) <= 0) note = null
      mills.forEach((m, i) => (m.rotation.z += dt * (0.4 + s.mills[i] * 17)))
      ;(land.userData.gears as THREE.Object3D[] | undefined)?.forEach((g, i) => (g.rotation.z += (ice ? 0 : dt) * (i % 2 ? 0.35 : -0.35)))
      if (ch === 3) { cold = damp(cold, ice, 10, dt); veil.style.opacity = String(cold); veil.style.display = cold > 0.01 ? '' : 'none'; ice = 0 }
      L.flames.forEach((f) => {
        if (s.flags.includes(f.off)) return
        const B = s.heroes.find((h) => h.role === 1), block = B && B.act && ch === 0 && Math.abs(B.x - f.x) < 1 && Math.abs(B.y - f.y) < 1 && B.z > f.z && B.z < f.z + f.len
        const len = block ? B!.z - f.z : f.len
        for (let i = 0; i < 5; i++) { const q = Math.random() * len; fx.emit({ x: f.x + (Math.random() - 0.5) * 1.5, y: f.y + 0.4 + Math.random() * 1, z: f.z + q, vz: 9, n: 1, spread: 0.9, vy: 0.5, color: ['#ff5a1a', '#ff9a2a', '#ffd23f'][i % 3], size: 0.75, grow: 0.5, life: 0.24, glow: 0.85 }) }
        if (block) fx.emit({ x: B!.x, y: B!.y + 0.8, z: B!.z - 0.6, n: 2, spread: 5, color: '#ffc04a', size: 0.4, life: 0.25, glow: 1 })
      })
      spins.forEach((m, i) => { const off = s.flags.includes(L.spins[i].off); m.rotation.y = s.spins[i] ?? 0; const w = L.spins[i].wave; m.visible = w === undefined || (!!s.boss && s.boss.hp > 0 && w === L.boss!.need.length - s.boss.hp); m.position.y = damp(m.position.y, L.spins[i].y - (off ? 1.2 : 0), 5, dt) })
      stars.forEach((m, i) => { m.visible = !s.stars.includes(i); m.rotation.y = time * 2 + i; m.position.y = L.stars[i].y + Math.sin(time * 2.4 + i) * 0.12 })
      s.ghosts.forEach((q, i) => { const g = ghosts[i]; g.on = damp(g.on, q.on ? 1 : 0, 9, dt); g.m.visible = g.on > 0.03; g.m.scale.setScalar(Math.max(0.01, g.on)); const t = s.heroes.reduce((a, b) => (Math.hypot(a.x - q.x, a.z - q.z) < Math.hypot(b.x - q.x, b.z - q.z) ? a : b)); if (!q.ice) g.m.rotation.y = Math.atan2(t.x - q.x, t.z - q.z); g.m.position.set(q.x + (q.ice ? Math.sin(time * 50) * 0.03 : 0), q.y + (q.ice ? 0.1 : 0.2 + Math.sin(time * 3 + i) * 0.14), q.z); g.mt.color.set(q.ice ? '#ffe9a0' : '#ffffff') })

      lampR.visible = false
      tie.forEach((m) => (m.visible = false))
      for (const h of s.heroes) {
        let v = heroes.get(h.id)
        if (!v) heroes.set(h.id, (v = make(h.id, h.role)))
        v.g.visible = h.out <= 0
        const vy = (h.y - v.ly) / Math.max(dt, 1e-3); v.ly = h.y
        if (h.gr && v.vy < -5) v.sq = 1
        v.vy = damp(v.vy, clamp(vy, -20, 20), 20, dt); v.sq = Math.max(0, v.sq - dt * 6)
        const stone = ch === 0 && h.role === 1 && h.act, shade = ch === 2 && h.role === 1 && h.act, st = clamp(h.gr ? 0 : v.vy * 0.018, -0.12, 0.2)
        v.g.position.set(h.x, h.y, h.z); v.g.rotation.y = h.h
        v.tag.rotation.y = 0
        v.rig.visible = !stone; v.stone.visible = stone
        v.stone.rotation.z = stone ? Math.sin(time * 9) * Math.min(0.09, h.mv * 0.05) : 0
        v.size = damp(v.size, h.sm ? 0.45 : ch === 5 && h.role === 0 && h.act ? 1.6 : 1, 14, dt)
        v.rig.scale.set(1 - st * 0.5 + v.sq * 0.16, 1 + st - v.sq * 0.2, 1 - st * 0.5 + v.sq * 0.16).multiplyScalar(v.size)
        v.tag.position.y = (ch === 4 ? 2.8 : ch >= 5 ? 2.95 : 2.35) * v.size + (v.size < 1 ? 0.3 : 0)
        v.run += h.mv * dt * 2.5
        const sw = h.gr ? Math.sin(v.run) * Math.min(1, h.mv / 4) : 0.7
        const won = s.phase === 'won'
        const use = (h.act || (ch === 5 && s.heroes.some((o) => o.held && o !== h))) && !stone && !shade && !h.sm, air = !!v.dome && h.act && !h.gr
        if (v.dome) { const k = damp(v.dome.scale.x, air ? 1 : 0.18, 14, dt); v.dome.scale.set(k, air ? 1 : 0.9, k); v.dome.position.set(air ? 0 : 0.1, air ? 0.1 : -0.9, air ? 0 : -0.3); if (air) fx.emit({ x: h.x, y: h.y + 0.4, z: h.z, n: 1, spread: 0.9, vy: 1.6, color: '#ffffff', size: 0.2, grow: 0.8, life: 0.5 }) }
        if (ch === 3 && h.role === 0 && h.act) ice = 1
        const run = h.gr ? Math.min(1, h.mv / 4) : 0, cw = Math.cos(v.run) * run, wv = 2.6 + Math.sin(time * 12) * 0.25
        v.hero.set({ b: [run * 0.12, h.gr ? sw * 0.12 : 0, 0, 0], h: [h.gr ? 0 : -0.15, Math.sin(time * 0.9 + h.role * 2) * 0.16, 0], r: won || h.em ? [0, wv, -0.3] : h.gr ? [-sw * 0.9, 0.2, -0.4 - run * 0.6] : [-0.6, 1.7, -0.3], l: won ? [0, wv, -0.3] : use ? [air ? -2.9 : ch === 2 || ch === 3 ? -2.2 : -1.57, 0.1, 0] : h.gr ? [sw * 0.9, 0.2, -0.25] : [-0.6, 1.7, -0.3], ll: h.gr ? [-sw * 0.95, 0, Math.max(0, cw) * 1.3] : [-0.95, 0.1, 1.2], rl: h.gr ? [sw * 0.95, 0, Math.max(0, -cw) * 1.3] : [0.2, 0.1, 0.7] }, dt)
        v.rig.position.y = won ? Math.abs(Math.sin(time * 7 + h.role)) * 0.6 : h.gr ? Math.abs(Math.sin(v.run)) * 0.05 * Math.min(1, h.mv / 3) : 0
        v.rig.rotation.x = h.fly ? time * 11 : h.held ? -1.2 : h.gr ? Math.min(0.16, h.mv * 0.025) : 0
        for (const m of [v.mats, v.hero.mat]) { m.transparent = shade; m.opacity = shade ? 0.4 : 1 } v.mats.color.set(shade ? '#9a8aff' : '#ffffff')
        if (h.gr && h.mv > 4 && Math.random() < 0.2) fx.emit({ x: h.x, y: h.y + 0.1, z: h.z, n: 1, spread: 0.7, vy: 0.5, color: '#efe6d8', size: 0.24, grow: 0.9, life: 0.45 })
        if (v.hat && h.out <= 0) temple!.hero(h, v.hat, time)
        const fxn = Math.sin(h.h), fz = Math.cos(h.h)
        if (h.act && ch === 0 && h.role === 0) { for (let i = 0; i < 2; i++) fx.emit({ x: h.x + fxn * 0.9, y: h.y + 0.8 + (Math.random() - 0.5) * 0.4, z: h.z + fz * 0.9, vx: fxn * 13, vz: fz * 13, n: 1, spread: 1.6, color: '#d8f8ff', size: 0.3, grow: 1.6, life: 0.5, glow: 0.35 }); if ((blow -= dt) < 0) { blow = 0.14; sfx('flame', 0.3) } }
        if (shade) fx.emit({ x: h.x, y: h.y + Math.random() * 1.6, z: h.z, n: 1, spread: 0.7, vy: 0.6, color: '#8a6aff', size: 0.34, grow: 0.8, life: 0.6, glow: 0.5 })
        if (v.lamp) { v.lamp.intensity = damp(v.lamp.intensity, h.act ? 60 : 6, 9, dt); if (h.act) { lampR.visible = true; lampR.position.set(h.x, h.y + 0.06, h.z) } }
        if (ch === 1 && h.act) {
          let bd = 19, bm: THREE.Mesh | null = null, by = 0
          for (const o of dyn) if (o.s.cart) { const dx = o.m.position.x - h.x, dz = o.m.position.z - h.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fxn + dz * fz) / (d || 1) > 0.25 && Math.abs(o.m.position.y - h.y) < 5) { bd = d; bm = o.m; by = o.m.position.y - o.s.h / 2 } }
          if (bm) { const m = tie[h.role]; m.visible = true; m.position.set(h.x + fxn * 0.6, h.y + 0.85, h.z + fz * 0.6); V.set(bm.position.x, by, bm.position.z); m.lookAt(V); m.scale.set(1 + Math.sin(time * 30) * 0.2, 1 + Math.sin(time * 30) * 0.2, m.position.distanceTo(V)); if (Math.random() < 0.5) { const t = Math.random(); fx.emit({ x: h.x + (V.x - h.x) * t, y: h.y + 0.85 + (V.y - h.y - 0.85) * t, z: h.z + (V.z - h.z) * t, n: 1, spread: 0.6, color: h.role ? '#8ab8ff' : '#ff9a8a', size: 0.22, life: 0.3, glow: 1 }) } }
        }
      }
      fx.update(dt)


      // Máy quay: gần nhau thì một khung, xa nhau thì chia đôi
      const [a, b] = s.heroes, two = !!b
      const dz = two ? Math.abs(a.z - b.z) : 0, dy = two ? Math.abs(a.y - b.y) : 0
      const want = two && a.out <= 0 && b.out <= 0 && dz > (split > 0.5 ? 9.5 : 12) + (dy > 2 ? -2 : 0) ? 1 : 0
      split = first ? want : clamp(split + (want ? dt : -dt) * 2.6, 0, 1)
      const portrait = stage.W < stage.H * 0.8
      // Đang bị đuổi: lùi máy để thấy khối lăn phía sau
      flee = damp(flee, s.chase === null ? 0 : 1, 2.5, dt)
      const place = (i: number, x: number, y: number, z0: number, back0: number) => {
        const z = z0 + flee * 3.2, back = back0 + flee * 4.5
        const f = foc[i], k = first ? 1e9 : 5
        f.set(damp(f.x, x, k, dt || 1), damp(f.y, y, first ? k : 3.2, dt || 1), damp(f.z, z, k, dt || 1))
        shake = Math.max(0, shake - dt * 0.6)
        const c = camPose(f, back)
        cams[i].position.set(c.pos.x + (Math.random() - 0.5) * shake * 0.3, c.pos.y, c.pos.z)
        cams[i].lookAt(c.look.x, c.look.y, c.look.z)
      }
      const alive = s.heroes.filter((h) => h.out <= 0), use = alive.length ? alive : s.heroes
      const mx = use.reduce((q, h) => q + h.x, 0) / use.length, my = use.reduce((q, h) => q + h.y, 0) / use.length, mz = use.reduce((q, h) => q + h.z, 0) / use.length
      const intro = s.phase === 'intro' ? 1 - clamp(s.t / 3, 0, 1) : 0, e = intro * intro
      place(0, mx, my, mz + e * L.goal.z * 0.35, (portrait ? BACK.portrait : BACK.joined) + dz * 0.42 + dy * 0.6 + e * 10)
      s.heroes.forEach((h, i) => { if (h.out <= 0 || first) place(i + 1, h.x, h.y, h.z, BACK.split) })
      first = false
      const W = stage.W, H = stage.H
      // Người đi trước ở bên phải để hai khung nối liền mạch theo hướng đi.
      const on = split > 0.5
      const rects: Rect[] = on ? [{ x: 0, y: 0, w: W / 2, h: H }, { x: W / 2, y: 0, w: W / 2, h: H }] : [{ x: 0, y: 0, w: W, h: H }]
      const cs = on ? [cams[1], cams[2]] : [cams[0]]
      const fz0 = on ? (a.z + (b?.z ?? a.z)) / 2 : foc[0].z, fy0 = on ? (a.y + (b?.y ?? a.y)) / 2 : foc[0].y
      sun.position.set(-16, fy0 + 34, fz0 + 14); sun.target.position.set(0, fy0, fz0)
      $('.du-line').style.opacity = on ? '1' : '0'
      s.heroes.forEach((h, i) => {
        const v = heroes.get(h.id)!, c = on ? cs[i] : cs[0], r = on ? rects[i] : rects[0]
        v.em.style.opacity = h.em > 0 ? '1' : '0'
        if (h.em > 0) { v.em.textContent = tr('Ê, lại đây!'); c.aspect = r.w / r.h; c.updateMatrixWorld(); c.updateProjectionMatrix(); V.set(h.x, h.y + 2.9, h.z).project(c); v.em.style.transform = `translate(${r.x + ((V.x + 1) / 2) * r.w}px, ${((1 - V.y) / 2) * r.h}px) translate(-50%, -100%)` }
      })

      const mg = s.mini, mk = mg ? L.minis[mg.i].kind : null
      const line = note ? note.text() : mk ? `${tr(mk === 'stars' ? 'Nhặt sao: ai nhanh hơn?' : mk === 'tag' ? 'Đuổi bắt: hết giờ ai cầm bom là thua' : 'Giữ vòng: đứng một mình trong vòng để ghi điểm')}` : s.hint ? tr('Gợi ý: {0}', tr(s.hint)) : s.tip ? tr(s.tip) : ''
      const score = mg && mk !== 'tag' ? `${Math.ceil(mg.t)}s · ${s.heroes.map((h) => `${P(h.id).name} ${Math.floor(mg.sc[h.role])}`).join(' · ')}` : mg ? `${Math.ceil(mg.t)}s` : ''
      const tk = `${s.stars.length}${line}${score}${s.boss?.hp}${s.boss && s.boss.hp > 0 && s.heroes.some((h) => h.z < L.boss!.z0)}${getLang()}${s.chase !== null}${Object.values(s.prog).join()}`
      if (tk !== topKey) {
        topKey = tk
        const many = L.stars.length > 10
        const icons = many ? `<i class="on"></i> ${tr('{0}/{1} sao', s.stars.length, L.stars.length)}` : L.stars.map((q, i) => (q.el === undefined ? `<i class="${i < s.stars.length ? 'on' : ''}"></i>` : `<i class="gem e${q.el} ${s.stars.includes(i) ? 'on' : ''}"></i>`)).join('')
        const foe = s.boss && s.boss.hp > 0 && s.heroes.some((h) => h.z < L.boss!.z0) ? `<em>${tr(BOSSES[L.boss!.kind])} <u>${'<s></s>'.repeat(s.boss.hp)}</u></em>` : ''
        $('.du-top').innerHTML = `<b>${tr(L.name)}</b><span>${icons}</span>${foe}`
        const pr = Object.entries(s.prog).find(([k, v]) => v > 0 && v < 1 && !s.flags.includes(k))
        // Đang bị rượt thì đưa chữ lên trên, chừa phía dưới cho khối lăn
        $('.du-tip').classList.toggle('up', s.chase !== null); $('.du-tip').innerHTML = (score ? `<span>${score}</span>` : '') + (line ? `<span>${line}</span>` : '') + (pr ? `<u style="--v:${pr[1] * 100}%"></u>` : '')
      }
      const bk = getLang()
      if (bk !== briefKey && s.heroes.length > 1) {
        briefKey = bk
        const by = (r: number) => P(s.heroes.find((h) => h.role === r)!.id)
        $('.du-brief').innerHTML = `<small>${tr('Chương {0}', ch + 1)} · ${tr(C.name)}</small><b>${tr(L.name)}</b><div>${[0, 1].map((r) => `<p style="--c:${by(r).color}"><strong></strong><em>${tr(r ? C.b : C.a)}</em>${tr(r ? C.hb : C.ha)}</p>`).join('')}</div>`
        hud.querySelectorAll('.du-brief strong').forEach((q, r) => (q.textContent = by(r).name))
      }
      $('.du-brief').classList.toggle('off', s.phase !== 'intro' || s.t > 2.8)
      // Khoét tường quanh người trước, rồi tới những thứ đang thật sự bị tường che
      const eyes = cs.map((c) => c.position), block = walls.map((w) => (w.di < 0 ? w.s : { ...w.s, x: s.dyn[w.di][0], y: s.dyn[w.di][1], z: s.dyn[w.di][2] }))
      const near = M.map((m) => ({ m, d: Math.min(...s.heroes.map((h) => (m.z - h.z > 8 || h.z - m.z > 24 ? 999 : Math.abs(m.z - h.z) + Math.abs(m.x - h.x) * 0.3))) })).filter((q) => q.d < 999 && !(q.m.i !== undefined && s.stars.includes(q.m.i)) && eyes.some((e) => block.some((w) => hits(e, q.m, w)))).sort((a, b) => a.d - b.d)
      focusOn([...s.heroes.filter((h) => h.out <= 0).map((h) => ({ x: h.x, y: h.y + 0.6, z: h.z, r: 1.6 })), ...near.slice(0, FOCI - 2).map((q) => ({ x: q.m.x, y: q.m.y, z: q.m.z, r: q.m.k === 'pool' ? 1.1 : HOLE }))])
      stage.render(cs, rects, dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
