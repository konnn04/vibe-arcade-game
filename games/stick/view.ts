import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, canvasTex, mesh, paint, Particles, Stage } from '@arcade/kit3d'
import { armGeo, type ArmPart } from '@arcade/kit3d/arms'
import * as THREE from 'three'
import './hud.css'
import { GUNS, MAPS, type Block, type Theme, type Wp } from './maps'
import { BONES, J, Rig } from './rig'
import type { Pl, StickGame } from './sim'

interface Look { sky: [string, string, string]; body: string; top: string; back: string; sun: string; fog: string; dust: string }
const LOOK: Record<Theme, Look> = {
  dock: { sky: ['#2b5876', '#f0a868', '#ffd9a0'], body: '#6d4a34', top: '#a8754a', back: '#3f4f68', sun: '#ffdcae', fog: '#e8b080', dust: '#c89a6a' },
  plant: { sky: ['#1d2b3a', '#3f6070', '#7a9a98'], body: '#4a5560', top: '#d89a2a', back: '#2c3c48', sun: '#e8f4ff', fog: '#5a7a80', dust: '#9aa8a8' },
  ice: { sky: ['#3a6aa8', '#a8d8f0', '#e8f8ff'], body: '#7ab8dc', top: '#eafaff', back: '#8ab8d8', sun: '#ffffff', fog: '#c8e8f8', dust: '#ffffff' },
  forge: { sky: ['#1a0c14', '#5a1a14', '#c8481a'], body: '#3a2c30', top: '#6a5458', back: '#3a1a1c', sun: '#ffb07a', fog: '#7a2a18', dust: '#8a7070' },
  night: { sky: ['#0e1030', '#2a2a6a', '#5a4a9a'], body: '#343a62', top: '#5a64a0', back: '#1c1f48', sun: '#c8d0ff', fog: '#3a3a7a', dust: '#8a90c8' },
  desert: { sky: ['#4a7ab0', '#f0c890', '#ffe8c0'], body: '#b8764a', top: '#e8b878', back: '#c89060', sun: '#fff0d0', fog: '#f0d0a0', dust: '#e8c89a' },
}
interface PV { rig: Rig; g: THREE.Group; bone: THREE.Mesh[]; joint: THREE.Mesh[]; mat: THREE.MeshStandardMaterial; arm: THREE.Mesh | null; w: Wp; shield: THREE.Mesh; tag: HTMLElement; fl: number; dead: number; hp: number }
const FOE = ['#e04a5a', '#b04ad0', '#d0702a', '#3aa88a', '#8a8a9a']
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<StickGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(26, 1, 1, 900), hemi = new THREE.HemisphereLight('#fff', '#667', 1.2), sun = new THREE.DirectionalLight('#fff', 2.1), flash = new THREE.PointLight('#ffb84a', 0, 18, 1.4)
  sun.position.set(-6, 17, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 16, bottom: -14, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; scene.add(hemi, sun, flash)
  const fx = new Particles(1800), pm = paint({ roughness: 0.6 }), glow = new Map<string, THREE.MeshStandardMaterial>(); scene.add(fx.points)
  const glowM = (c: string) => { let m = glow.get(c); if (!m) glow.set(c, (m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1, roughness: 0.4 }))); return m }
  const capG = new THREE.CapsuleGeometry(0.105, 1, 4, 10), headG = new THREE.SphereGeometry(0.255, 22, 16), jointG = new THREE.SphereGeometry(0.105, 10, 8), shieldG = new THREE.CylinderGeometry(0.62, 0.62, 0.09, 26, 1, false).rotateZ(Math.PI / 2), pea = new THREE.SphereGeometry(1, 10, 8)
  const lavaM = new THREE.MeshStandardMaterial({ color: '#ff6a1a', emissive: '#ff4a0a', emissiveIntensity: 1.1, roughness: 0.5, map: canvasTex(256, 64, (g) => { g.fillStyle = '#ffb04a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#c8280a'; for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 64, 6 + Math.random() * 18, 3 + Math.random() * 7, 0, 0, 7); g.fill() } }) }); lavaM.map!.wrapS = lavaM.map!.wrapT = THREE.RepeatWrapping
  const rise = new THREE.Mesh(new THREE.BoxGeometry(60, 14, 9), lavaM); scene.add(rise)
  let world: THREE.Group | null = null, blocks: THREE.Object3D[] = [], round = -1, time = 0, shake = 0, slow = 0, boomT = 0, topK = '', bigK = '', infoK = ''
  const reader = new EventReader(), pv = new Map<string, PV>(), shots = new Map<number, THREE.Object3D>(), picks = new Map<number, THREE.Object3D>(), v3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d3 = new THREE.Vector3()
  const hud = document.createElement('div'); hud.className = 'sg'; stage.hud.append(hud); hud.innerHTML = '<div class="sg-tags"></div><div class="sg-info"></div><div class="sg-big"></div><div class="sg-top"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, tags = $('.sg-tags'), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), who = (id: string) => ctx.players.find((p) => p.id === id)
  const colorOf = (p: Pl, s: StickGame) => (s.mode === 'team' ? (p.team ? '#3a8fff' : '#ff4b3e') : (who(p.id)?.color ?? (p.big > 1 ? '#2a2438' : FOE[Number(p.id.slice(1)) % FOE.length])))
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34))); size(); playMusic('funk')
  const free = (o: THREE.Object3D) => { scene.remove(o); o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g && g.userData.own) g.dispose() }) }

  const mkBlock = (b: Block, L: Look): THREE.Object3D => {
    const B = new Builder(), { w, h } = b, g = new THREE.Group()
    if (b.k === 'lava') { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 9), lavaM); o.geometry.userData.own = 1; o.position.y = -h / 2; g.add(o); return g }
    if (b.k === 'saw') { const r = w / 2; B.cyl(r * 0.86, r * 0.86, 0.22, '#c8d0d8', [0, 0, 0], [Math.PI / 2, 0, 0], 28); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; B.add(new THREE.ConeGeometry(r * 0.17, r * 0.36, 3), '#9aa4b0', { at: [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 0], rot: [0, 0, a - 0.9], scale: [1, 1, 0.5] }) } B.cyl(r * 0.3, r * 0.3, 0.4, '#e04a3a', [0, 0, 0], [Math.PI / 2, 0, 0], 18); const o = mesh(B.build(), pm); o.geometry.userData.own = 1; o.position.y = -r; o.name = 'spin'; g.add(o); return g }
    if (b.k === 'spike') { B.box(w, h * 0.5, 2.2, '#3a3448', [0, -h * 0.75, 0]); for (let x = -w / 2 + 0.2; x < w / 2; x += 0.42) for (const z of [-0.6, 0, 0.6]) B.cone(0.17, h * 0.75, '#d8dce8', [x + (z ? 0.2 : 0), -h * 0.32, z], undefined, 6) }
    else if (b.k === 'box') { B.bevel(w, h, 1.2, 0.07, '#c88a48', [0, -h / 2, 0]); for (const z of [-0.62, 0.62]) { B.box(w * 0.94, 0.14, 0.06, '#8a5a2c', [0, -0.12, z]); B.box(w * 0.94, 0.14, 0.06, '#8a5a2c', [0, -h + 0.12, z]); B.box(0.13, h * 1.15, 0.05, '#8a5a2c', [0, -h / 2, z], [0, 0, 0.78]) } }
    else if (b.k === 'bounce') { B.bevel(w, 0.34, 2, 0.12, '#ff5a7a', [0, -0.17, 0]); for (const x of [-w * 0.3, 0, w * 0.3]) for (let i = 0; i < 3; i++) B.torus(0.24, 0.05, '#d8dce8', [x, -0.42 - i * 0.15, 0], [Math.PI / 2, 0, 0]); B.box(w, 0.2, 1.8, '#3a3448', [0, -0.85, 0]) }
    else if (b.k === 'crumb') { for (let x = -w / 2 + 0.35; x < w / 2; x += 0.7) B.bevel(0.66, h * (0.8 + ((x * 7) % 1) * 0.1), 1.9, 0.07, (Math.round(x * 10) & 1) ? '#a8804e' : '#c09a62', [x, -h / 2, 0], [0, 0, Math.sin(x * 9) * 0.05]) }
    else { const ice = b.k === 'ice'; B.bevel(w, h, 2.2, Math.min(0.12, h * 0.2), ice ? '#8accec' : L.body, [0, -h / 2, 0]); B.bevel(w + 0.12, Math.min(0.26, h * 0.5), 2.34, 0.09, ice ? '#f2fcff' : L.top, [0, -0.12, 0]); if (h > 1) for (let y = -0.8; y > -h + 0.4; y -= 0.85) for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.5) B.box(1, 0.08, 0.05, ice ? '#a8dcf4' : L.back, [x + (Math.round(y * 2) & 1) * 0.5, y, 1.11]); if (b.m && !b.hang) { for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) B.cyl(0.09, 0.09, 0.08, '#ffd23f', [x, -h / 2, 1.13], [Math.PI / 2, 0, 0], 10); if (b.m[1] > 1) B.box(w * 0.3, 16, 0.8, L.back, [0, -8 - h, 0]) } }
    if (b.hang) for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) for (let i = 0; i < 44; i++) B.torus(0.12, 0.035, '#5a5866', [x, 0.15 + i * 0.2, 0], [0, i % 2 ? Math.PI / 2 : 0, 0])
    const o = mesh(B.build(), pm); o.geometry.userData.own = 1; g.add(o); return g
  }
  const build = (s: StickGame) => {
    if (world) free(world); const m = MAPS[s.map], L = LOOK[m.th]; world = new THREE.Group(); scene.add(world); blocks = m.b.map((b) => { const o = mkBlock(b, L); world!.add(o); return o })
    const tex = canvasTex(8, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, L.sky[0]); q.addColorStop(0.55, L.sky[1]); q.addColorStop(1, L.sky[2]); g.fillStyle = q; g.fillRect(0, 0, 8, 256) }), bg = new THREE.Mesh(new THREE.PlaneGeometry(190, 90), new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false })); bg.geometry.userData.own = 1; bg.position.set(0, 6, -42); world.add(bg)
    // Ba lớp cảnh xa theo chủ đề
    const r = (i: number) => { const v = Math.sin(i * 127.1 + s.map * 31.7) * 43758.5; return v - Math.floor(v) }, C = new THREE.Color()
    for (let l = 0; l < 3; l++) { const B = new Builder(), z = -30 + l * 9, col = '#' + C.set(L.sky[1]).lerp(new THREE.Color(L.back), 0.35 + l * 0.3).getHexString(); for (let i = 0; i < 16; i++) { const x = (i - 7.5) * (6.4 - l) + r(i + l * 50) * 3, q = r(i * 3 + l * 7 + 1), y = -9
        if (m.th === 'dock') { B.box(2.4 + q * 2, 9 + q * 9 - l * 2, 2, col, [x, y + 4 + q * 4, z]); if (i % 4 === l) { B.box(0.4, 20, 0.4, col, [x, y + 10, z]); B.box(9, 0.4, 0.4, col, [x + 2.5, y + 19, z]); B.box(0.12, 6, 0.12, col, [x + 6, y + 16, z]) } }
        else if (m.th === 'plant') { B.box(3, 8 + q * 6, 2, col, [x, y + 4, z]); if (i % 2) B.cyl(0.6, 0.9, 13 + q * 8, col, [x + 1.6, y + 8, z]); else B.torus(1.6 + q, 0.35, col, [x, y + 14 + q * 4, z]) }
        else if (m.th === 'ice' || m.th === 'desert') B.cone(3.4 + q * 2.5, 13 + q * 12 - l * 2, col, [x, y + 5 + q * 4, z], [0, q * 3, 0], m.th === 'ice' ? 5 : 4)
        else if (m.th === 'forge') { B.cone(2.6, 9 + q * 13, col, [x, y + 4, z], [0, q, 0], 6); if (i % 3 === 0) B.cone(1.6, 7 + q * 7, col, [x + 2, 20, z], [Math.PI, 0, 0], 6) }
        else { B.box(2.6 + q, 7 + q * 13, 2, col, [x, y + 5 + q * 4, z]); for (let k = 0; k < 5; k++) if (r(i * 9 + k + l) > 0.45) B.box(0.35, 0.5, 0.1, '#ffd88a', [x - 0.8 + r(k + i) * 1.6, y + 4 + k * 2.1, z + 1.05]) } }
      const o = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#ffffff', emissiveIntensity: 0 })); o.geometry.userData.own = 1; world.add(o) }
    sun.color.set(L.sun); hemi.color.set(L.sky[2]); hemi.groundColor.set(L.back); scene.fog = new THREE.Fog(L.fog, 60, 140); stage.ambient(...L.sky, L.back, 0.4)
    for (const [, v] of pv) { scene.remove(v.g, v.shield); v.tag.remove() } pv.clear()
  }
  const mkPl = (p: Pl, s: StickGame): PV => {
    const mat = new THREE.MeshStandardMaterial({ color: colorOf(p, s), roughness: 0.38, metalness: 0.02 }), g = new THREE.Group(), pc = who(p.id), tag = document.createElement('div'); mat.emissive.set('#fff'); mat.emissiveIntensity = 0
    const bone = BONES.slice(1).map(() => { const o = mesh(capG, mat); g.add(o); return o }), joint = [mesh(headG, mat), ...Array.from({ length: 2 }, () => mesh(jointG, mat))]; g.add(...joint)
    const eye = new THREE.MeshBasicMaterial({ color: p.big > 1 ? '#ff3a2a' : '#ffffff' }); for (const z of [-0.08, 0.08]) { const e = new THREE.Mesh(pea, eye); e.scale.set(0.035, 0.07, 0.035); e.position.set(0.2, 0.03, z + 0.12); joint[0].add(e) }
    const shield = new THREE.Mesh(shieldG, new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#5ab8ff', emissiveIntensity: 0.6, transparent: true, opacity: 0.75, roughness: 0.2 })); shield.visible = false
    scene.add(g, shield); tag.className = 'sg-tag'; tag.innerHTML = pc ? esc(pc.name) : '<i><u></u></i>'; if (pc) tag.style.color = '#fff'; tags.append(tag); return { rig: new Rig(p.x, p.y, p.big), g, bone, joint, mat, arm: null, w: 'fist', shield, tag, fl: 0, dead: 0, hp: 1 }
  }
  const lay = (o: THREE.Object3D, a: number[], b: number[], z: number, B: number) => { d3.set(b[0] - a[0], b[1] - a[1], 0); const l = d3.length(); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); o.quaternion.setFromUnitVectors(up, d3.divideScalar(l || 1)); o.scale.set(B, Math.max(0.05, l) / 1.12, B) }
  return {
    render(s, dt0) {
      slow = Math.max(0, slow - dt0); const dt = dt0 * (slow > 0 ? 0.35 : 1); time += dt
      if (s.round !== round) { round = s.round; build(s) }
      const m = MAPS[s.map], L = LOOK[m.th]; lavaM.map!.offset.set(time * 0.02, Math.sin(time * 0.6) * 0.05)
      m.b.forEach((b, i) => { const o = blocks[i], [x, y, a] = s.b[i]; o.visible = a > 0; o.position.set(x + (a === 0.5 ? Math.sin(time * 70) * 0.05 : 0), y, 0); if (b.k === 'saw') { const q = o.getObjectByName('spin')!; q.rotation.z = -time * 11; if (Math.random() < 0.3) fx.emit({ x, y: y - b.w, z: 0.8, n: 1, spread: 4, vy: 4, color: '#ffd27a', size: 0.11, life: 0.4, gravity: 14, glow: 1 }) } if (b.k === 'bounce') o.scale.y = damp(o.scale.y, 1, 8, dt); if (b.k === 'lava' && Math.random() < 0.35) fx.emit({ x: (Math.random() - 0.5) * 28, y, z: 2, n: 1, spread: 1, vy: 4, color: '#ffb04a', size: 0.2, life: 0.8, gravity: 6, glow: 1 }) })
      rise.position.y = s.lava - 7; rise.visible = s.lava > -8.5
      const live = new Set<string>()
      for (const p of s.p) {
        live.add(p.id); let v = pv.get(p.id); if (!v) { v = mkPl(p, s); pv.set(p.id, v) }
        const r = v.rig; r.step(p, Math.min(dt, 0.05), time, m.b, s.b); const B = p.big, q = r.q; if (p.alive) v.dead = 0; else v.dead += dt
        BONES.slice(1).forEach(([a, b], i) => lay(v!.bone[i], q[a], q[b], i === 0 ? 0 : (i < 3 || i === 5 || i === 6 ? -0.13 : 0.13) * B, B)); v.joint[0].position.set(q[0][0], q[0][1], 0); v.joint[0].scale.setScalar(B); v.joint[0].rotation.set(0, p.f > 0 ? 0 : Math.PI, Math.atan2(q[0][0] - q[1][0], q[0][1] - q[1][1]) * -p.f); [J.neck, J.hip].forEach((k, i) => { v!.joint[i + 1].position.set(q[k][0], q[k][1], 0); v!.joint[i + 1].scale.setScalar(B) })
        v.fl = damp(v.fl, 0, 11, dt); v.mat.emissiveIntensity = v.fl + (p.alive ? 0.02 : 0); v.g.visible = v.dead < 6
        if (v.w !== p.w) { v.w = p.w; v.arm?.removeFromParent(); v.arm = null; if (p.w !== 'fist') { v.arm = mesh(armGeo(p.w as ArmPart), pm); v.g.add(v.arm) } }
        if (v.arm) { const h = q[J.haR], e = q[J.elR], mel = GUNS[p.w].melee, a = mel ? Math.atan2(h[1] - e[1], h[0] - e[0]) + (p.swing > 0 ? 0 : 0.5 * p.f) : p.a; v.arm.position.set(h[0], h[1], 0.16 * B); v.arm.rotation.set(0, Math.PI / 2, 0); v.arm.rotation.order = 'ZXY'; if (Math.cos(p.a) < 0) { v.arm.rotation.set(0, -Math.PI / 2, a + Math.PI) } else v.arm.rotation.z = a; v.arm.scale.setScalar(1.3 * B) }
        v.shield.visible = p.bl; if (p.bl) { v.shield.position.set(p.x + p.f * 0.62 * B, p.y + 1 * B, 0.1); v.shield.scale.set(1, (0.55 + p.sh * 0.6) * B, (0.55 + p.sh * 0.6) * B); (v.shield.material as THREE.MeshStandardMaterial).color.set(p.sh > 0.35 ? '#bfe6ff' : '#ff9a7a') }
        v3.set(p.x, p.y + 2.05 * B, 0).project(cam); v.tag.style.display = p.alive && (who(p.id) || p.hp < p.max) ? '' : 'none'; v.tag.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)`; const u = v.tag.querySelector('u'); if (u) u.style.width = (p.hp / p.max) * 100 + '%'
        if (p.alive && p.hp < p.max * 0.3 && Math.random() < 0.15) fx.emit({ x: p.x, y: p.y + 1, z: 0.2, n: 1, spread: 1, color: colorOf(p, s), size: 0.12, life: 0.7, gravity: 14 })
      }
      for (const [id, v] of pv) if (!live.has(id)) { scene.remove(v.g, v.shield); v.tag.remove(); pv.delete(id) }
      const sync = <T extends { id: number }>(list: T[], M: Map<number, THREE.Object3D>, make: (q: T) => THREE.Object3D, upd: (q: T, o: THREE.Object3D) => void) => { const ids = new Set(list.map((q) => q.id)); for (const q of list) { let o = M.get(q.id); if (!o) { o = make(q); scene.add(o); M.set(q.id, o) } upd(q, o) } for (const [id, o] of M) if (!ids.has(id)) { scene.remove(o); M.delete(id) } }
      sync(s.shots, shots, (q) => (q.th ? mesh(armGeo(q.w as ArmPart), pm) : q.w === 'rocket' ? mesh(armGeo('melon'), pm) : q.w === 'nade' ? mesh(armGeo('egg'), pm) : new THREE.Mesh(pea, glowM(GUNS[q.w].col))), (q, o) => {
        o.position.set(q.x, q.y, 0.1); if (q.th) { o.scale.setScalar(1.3); o.rotation.set(0, Math.PI / 2, time * -16 * Math.sign(Math.cos(q.a))) ; o.rotation.order = 'ZXY' } else if (q.w === 'rocket' || q.w === 'nade') { o.rotation.z = time * 9; fx.emit({ x: q.x, y: q.y, z: 0, n: 1, spread: 0.5, color: q.w === 'rocket' ? '#ffd0a0' : '#c8ffb0', size: 0.3, grow: 0.7, life: 0.35 }) } else { o.rotation.z = q.a; o.scale.set(q.w === 'rail' ? 2.6 : 0.42, q.w === 'rail' ? 0.1 : 0.07, 0.07); if (q.w === 'rail') fx.emit({ x: q.x, y: q.y, z: 0, n: 2, spread: 0.5, color: '#ff8ae0', size: 0.26, life: 0.3, glow: 1 }) } })
      sync(s.picks, picks, (q) => { const o = mesh(armGeo(q.w as ArmPart), pm); o.scale.setScalar(1.35); return o }, (q, o) => { const was = o.userData.y ?? q.y, fall = Math.abs(was - q.y) > 0.01; o.userData.y = q.y; o.position.set(q.x, q.y + (fall ? 0 : 0.12 + Math.sin(time * 3 + q.id) * 0.05), 0.25); o.rotation.order = 'ZXY'; o.rotation.set(0, Math.PI / 2, fall ? time * 5 : 0.12); if (!fall && Math.random() < 0.04) fx.emit({ x: q.x, y: q.y + 0.2, z: 0.4, n: 1, spread: 0.5, vy: 1, color: '#fff4c8', size: 0.13, life: 0.6, glow: 1 }) })
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0
        switch (e.k) {
          case 'hit': { const [n, vx, vy, how] = e.a, v = pv.get(e.b); if (v) { v.fl = 0.75; v.rig.loose = Math.min(1, 0.35 + n / 60); v.rig.kick(vx * 0.5, vy * 0.4, how === 'fist' ? J.head : -1) } sfx(n > 24 ? 'hit' : 'cue', 0.8); if (n > 24) sfx('splat', 0.4); shake = Math.max(shake, Math.min(0.4, n * 0.008)); fx.emit({ x, y, z: 0.4, n: 6 + Math.min(18, n / 3), spread: 3.5 + n * 0.07, vx: vx * 0.3, color: '#fff0c0', size: 0.15, life: 0.35, glow: 1, drag: 3 }); break }
          case 'head': sfx('rail', 0.5); fx.emit({ x, y, z: 0.5, n: 16, spread: 6, color: '#ff5a4a', size: 0.2, life: 0.35, glow: 1, drag: 3 }); break
          case 'out': { const v = pv.get(e.a); if (v) { v.fl = 1; v.rig.kick(e.b[1] * 1.1, Math.max(4, e.b[2])) } sfx('down', 0.5); sfx('boom', 0.35); shake = Math.max(shake, 0.4); const left = s.p.filter((p) => p.alive).length; if (s.mode !== 'tower' && left <= 1) slow = 0.5; const p = s.p.find((q) => q.id === e.a), c = p ? colorOf(p, s) : '#fff'; fx.emit({ x, y, z: 0.2, n: 30, spread: 7, color: c, size: 0.2, life: 0.8, gravity: 14 }); if (e.b[0] === 'lava') { sfx('flame', 1); fx.emit({ x, y, z: 0.5, n: 30, spread: 4, vy: 6, color: '#ffa03a', size: 0.4, life: 0.7, glow: 1, gravity: 8 }) } break }
          case 'shot': { const w = e.a as Wp, dx = Math.cos(e.b), dy = Math.sin(e.b); sfx(({ pistol: 'pistol', shotgun: 'shotgun', smg: 'smg', rail: 'sniper', rocket: 'launch', nade: 'pot' } as Record<string, string>)[w], w === 'smg' ? 0.5 : 0.75); fx.emit({ x: x + dx * 0.5, y: y + dy * 0.5, z: 0.2, vx: dx * 5, vy: dy * 5, n: w === 'shotgun' ? 14 : 5, spread: 2, color: GUNS[w].col, size: 0.24, life: 0.18, glow: 1 }); fx.emit({ x, y, z: 0.3, vx: -dx * 2, vy: 4, n: 1, spread: 1, color: '#e8b84a', size: 0.1, life: 0.7, gravity: 18 }); if (w === 'shotgun' || w === 'rail' || w === 'rocket') shake = Math.max(shake, 0.18); break }
          case 'boom': sfx('boom', 0.9); shake = Math.max(shake, 0.7); boomT = 1; flash.position.set(x, y, 2.5); fx.emit({ x, y, z: 0, n: 34, spread: e.a * 3.6, color: '#ffa63a', size: 0.6, grow: -0.4, life: 0.45, glow: 1, drag: 4 }); fx.emit({ x, y, z: 0, n: 18, spread: e.a * 1.7, vy: 1, color: '#5a5058', size: 0.85, grow: 1.4, life: 0.9, drag: 3 }); break
          case 'swing': sfx('swish', 0.8); break
          case 'jump': sfx('jump', 0.35); fx.emit({ x, y: y + 0.05, z: 0, n: 5, spread: 1.5, color: L.dust, size: 0.24, grow: 0.5, life: 0.3 }); break
          case 'land': fx.emit({ x, y: y + 0.05, z: 0, n: 8, spread: 2.2, color: L.dust, size: 0.28, grow: 0.6, life: 0.35 }); break
          case 'bounce': sfx('boing', 0.7); if (blocks[e.a]) blocks[e.a].scale.y = 0.45; break
          case 'block': sfx('rail', 0.7); fx.emit({ x, y, z: 0.4, n: 8, spread: 4, color: '#9ad8ff', size: 0.16, life: 0.25, glow: 1 }); break
          case 'parry': sfx('clash', 0.9); slow = Math.max(slow, 0.12); fx.emit({ x, y, z: 0.4, n: 26, spread: 8, color: '#ffffff', size: 0.22, life: 0.35, glow: 1, drag: 2 }); break
          case 'crack': sfx('splat', 0.9); shake = Math.max(shake, 0.25); fx.emit({ x, y, z: 0.4, n: 26, spread: 6, color: '#bfe6ff', size: 0.24, life: 0.6, gravity: 12 }); break
          case 'snap': sfx('splat', 0.4); break
          case 'toss': sfx('spin', 0.4); break
          case 'get': sfx('rack', 0.7); break
          case 'dry': sfx('empty', 0.6); break
          case 'break': sfx('splat', 0.6); fx.emit({ x, y, z: 0.3, n: 20, spread: 4, color: '#c09a62', size: 0.3, life: 0.7, gravity: 14 }); break
          case 'spark': fx.emit({ x, y, z: 0.3, n: 4, spread: 2.6, color: e.a, size: 0.14, life: 0.22, glow: 1 }); break
          case 'drop': sfx('launch', 0.25); break
          case 'lava': sfx('wave'); shake = 0.4; break
          case 'round': sfx('tick'); break
          case 'go': sfx('go'); break
          case 'win': sfx('win', 0.7); break
          case 'lose': sfx('lose', 0.7); break
        }
      })
      boomT = damp(boomT, 0, 9, dt); flash.intensity = boomT * 110; fx.update(dt); shake = Math.max(0, shake - dt * 1.7)
      // Máy quay đứng yên trọn sàn, ai cũng thấy mình ở đâu
      const asp = Math.max(0.6, stage.W / stage.H), t = Math.tan((13 * Math.PI) / 180), d = Math.max(13.8 / t / asp, 7.6 / t); cam.position.set(Math.sin(time * 61) * shake * 0.35, 5.6 + Math.cos(time * 47) * shake * 0.35, d); cam.lookAt(0, 4.6, 0)
      const lang = getLang(), k = JSON.stringify([s.wins, s.kills, s.p.map((p) => (who(p.id) ? [Math.ceil(p.hp / 4), p.w, p.ammo] : 0)), s.lives, lang])
      if (k !== topK) { topK = k; $('.sg-top').innerHTML = ctx.players.map((c, i) => { const p = s.p.find((q) => q.id === c.id)!, n = s.mode === 'tower' ? s.kills[c.id] : s.wins[s.mode === 'team' ? i % 2 : i]; return `<p style="--c:${colorOf(p, s)}" class="${p.alive ? '' : 'out'}"><b><span>${esc(c.name)}</span><em>${n}</em></b><i><u style="width:${(p.hp / p.max) * 100}%"></u></i></p>` }).join('') }
      const info = s.mode === 'tower' ? `${tr('Tầng {0}', s.floor)} · ${tr('Còn {0} địch', s.left)} · ${tr('{0} mạng', s.lives)}` : s.lava > -8.5 && s.phase === 'play' ? tr('Dung nham đang dâng!') : `${Math.max(0, ...s.wins)}/${s.need}`
      if (info !== infoK) { infoK = info; $('.sg-info').textContent = info }
      const big = s.phase === 'play' ? (s.t < 0.5 ? tr('Đánh!') : '') : tr(s.note); if (big !== bigK) { bigK = big; const e = $('.sg-big'); e.textContent = big; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }

      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt0)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
