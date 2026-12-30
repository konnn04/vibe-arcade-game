import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Hero, mesh, paint, Particles, POSES, Stage, type Pose } from '@arcade/kit3d'
import { armGeo, type ArmPart } from '@arcade/kit3d/arms'
import * as THREE from 'three'
import './hud.css'
import { CLS } from './kit'
import { Land, LOOK, tileColor } from './land'
import { geo } from './models'
import { EH, isBoss, missionOf, worldOf, type En, type Pl, type RaidGame } from './sim'

interface HV { h: Hero; g: THREE.Group; arm: THREE.Mesh | null; c: number; ry: number; fl: number; ph: number; vy: number; tag: HTMLElement; k: string; bal: THREE.Mesh; pet: THREE.Group | null; sh: THREE.Mesh }
interface EV { g: THREE.Group; body: THREE.Group; gun?: THREE.Object3D; spin: THREE.Object3D[]; legs: THREE.Object3D[]; mat: THREE.MeshStandardMaterial; ry: number; fl: number; h: number; ex: HTMLElement | null; laser?: THREE.Mesh; r: number }
const P2 = Math.PI / 2
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<RaidGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(30, 1, 1, 1500), mat = paint({ roughness: 0.55 })
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.15), sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#c8dcff', 0.9), flash = new THREE.PointLight('#ffb84a', 0, 20, 1.3), lamp = new THREE.PointLight('#ffe0a8', 0, 26, 1.1)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 15, bottom: -15, near: 1, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target, rim, rim.target, flash, lamp)
  const fx = new Particles(2200); scene.add(fx.points)
  let land: Land | null = null, key = '', time = 0, shake = 0, boomT = 0, topK = '', noteK = '', noteT = 0, camK = '', zoom = 0
  const reader = new EventReader(), hv = new Map<string, HV>(), ev = new Map<number, EV>(), sh = new Map<number, THREE.Mesh>(), it = new Map<number, THREE.Group>(), fixed = new THREE.Group(); scene.add(fixed)
  const hud = document.createElement('div'); hud.className = 'ra'; stage.hud.append(hud); hud.innerHTML = '<div class="ra-top"><div class="ra-m"></div><div class="ra-h"></div></div><div class="ra-team"></div><div class="ra-tags"></div><div class="ra-boss"><b></b><i><u></u></i></div><div class="ra-note"></div><div class="ra-go"></div><div class="ra-pick"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, tags = $('.ra-tags'), v3 = new THREE.Vector3(), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), who = (id: string) => ctx.players.find((p) => p.id === id)
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34))); size()
  const glow = (c: string, k = 0.9) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 }), ball = new THREE.SphereGeometry(1, 12, 9), M: Record<string, THREE.Material> = { b: glow('#ff5a3a', 1.6), s: glow('#ff4ad8', 1.8), smg: glow('#a0ff7a'), shotgun: glow('#ffd23f'), pea: glow('#b8ff8a'), corn: glow('#ffe27a'), rail: glow('#ff8ae8', 1.6), wave: glow('#ffb04a', 1.2), lob: glow('#ff7a3a', 0.5) }
  const beamG = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateZ(P2).translate(0.5, 0, 0), beamM = new THREE.MeshBasicMaterial({ color: '#ff9af0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), beams = new Map<string, THREE.Mesh>(), laserM = new THREE.MeshBasicMaterial({ color: '#ff3ad0', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  const mk = (n: string, c?: string) => mesh(geo(n, c), mat)
  let crusher: THREE.Mesh, ship: THREE.Group, rotor: THREE.Mesh, posts: THREE.Mesh[] = [], dd = 0
  const setup = (s: RaidGame) => {
    if (land) { scene.remove(land.g); land.dispose() }
    land = new Land(worldOf(s)); scene.add(land.g); const w = land.w, L = LOOK[w.th], d = w.dark ? 0.42 : 1; sun.color.set(L.sun); sun.intensity = L.k * d; hemi.color.set(L.hs); hemi.groundColor.set(L.hg); hemi.intensity = 1.15 * (w.dark ? 0.55 : 1); lamp.intensity = w.dark ? 45 : 0; scene.fog = new THREE.Fog(new THREE.Color(L.fog).multiplyScalar(w.dark ? 0.35 : 1), L.near, L.far); stage.ambient(...L.env, w.dark ? 0.2 : 0.42)
    fixed.clear(); w.camps.forEach((c, i) => { const m = mk('camp', i ? '#ff7a4a' : '#4ab0e8'); m.position.set(c.x, c.y, -0.3); fixed.add(m) }); const pad = mk('pad'); pad.position.set(w.pad.x, w.pad.y, 0); ship = new THREE.Group(); rotor = mk('rotor'); rotor.position.y = 1.15; ship.add(mk('ship', '#ffb42e'), rotor); ship.scale.setScalar(1.15); ship.rotation.y = P2; fixed.add(pad, ship)
    crusher = mk('crusher'); crusher.visible = false; fixed.add(crusher); posts = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: '#ff7a3a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; fixed.add(m); return m })
    for (const m of [hv, ev, sh, it] as Map<any, any>[]) { for (const v of m.values()) { scene.remove(v.g ?? v); v.sh && scene.remove(v.sh); v.tag?.remove(); v.ex?.remove(); v.laser?.removeFromParent() } m.clear() }
  }
  playMusic('action')
  const mkHero = (p: Pl): HV => { const q = who(p.id)!, h = new Hero(q.slot, q.color), g = new THREE.Group(), tag = document.createElement('div'), bal = new THREE.Mesh(new THREE.SphereGeometry(1.25, 22, 16), new THREE.MeshStandardMaterial({ color: q.color, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false })), s = blobShadow(0.5); h.root.scale.setScalar(0.86); bal.position.y = 0.8; g.add(h.root, bal); scene.add(g, s); tag.className = 'ra-tag'; tag.style.setProperty('--c', q.color); tags.append(tag); return { h, g, arm: null, c: -1, ry: 1, fl: 0, ph: 0, vy: 0, tag, k: '', bal, pet: null, sh: s } }
  const mkFoe = (e: En): EV => {
    const g = new THREE.Group(), body = new THREE.Group(), m = paint({ roughness: 0.5, metalness: 0.15 }), spin: THREE.Object3D[] = [], legs: THREE.Object3D[] = [], A = (n: string, x = 0, y = 0, z = 0, to: THREE.Object3D = body) => { const o = mesh(geo(n), m); o.position.set(x, y, z); to.add(o); return o }; let gun: THREE.Object3D | undefined
    if (e.k === 'grunt' || e.k === 'shield') { A(e.k === 'grunt' ? 'grunt' : 'grunt'); spin.push(A('wheel', 0, 0.3, 0)); gun = A('rgun', -0.42, 1, 0.1); if (e.k === 'shield') { const s = A('shield', 0.1, 0.95, 0.5); s.scale.setScalar(1.05) } } else if (e.k === 'bomber') { A('bomber'); spin.push(A('wheel', 0, 0.3, 0)) } else if (e.k === 'sniper') { A('sniper'); spin.push(A('wheel', 0, 0.3, 0)); gun = A('lgun', -0.28, 1.2, 0.15) } else if (e.k === 'heavy') { A('heavy'); gun = A('mgun', -0.85, 1.3, 0.35); const q = A('mgun', 0.85, 1.3, 0.35); legs.push(q) }
    else if (e.k === 'bee') { A('bee', 0, 0.4); const q = A('prop', 0, 0.9); q.name = 'y'; spin.push(q) } else if (e.k === 'turret' || e.k === 'ally') { A('turret'); gun = A('rgun', 0, 0.62, 0.1); gun.scale.setScalar(1.3) } else if (e.k === 'hound') A('hound')
    else if (e.k === 'drill') { A('drill_body'); const q = A('drill_bit', 0, 1.75, 2.2); q.name = 'z'; spin.push(q) } else if (e.k === 'queen') { A('queen', 0, 1.1); for (const s of [-1, 1]) { const q = A('prop', s * 1.05, 2.4, -0.2); q.scale.setScalar(2.6); q.name = 'y'; spin.push(q) } } else if (e.k === 'crab') { A('crab', 0, 0.6); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const q = A('crab_leg', s * 1.2, 0.3, 0.7 - i * 0.7); q.rotation.y = s > 0 ? 0 : Math.PI; q.name = String(i + (s > 0 ? 0 : 3)); legs.push(q) } const c = A('claw', s * 1.4, 0.7, 0.8); c.name = 'c' + s; legs.push(c) } } else if (e.k === 'king') { A('king'); for (const s of [-1, 1]) { const q = A('king_arm', s * 1.55, 2.6, 0); q.name = 'k' + s; legs.push(q) } }
    g.add(body); scene.add(g); let laser: THREE.Mesh | undefined; if (e.k === 'sniper') { laser = new THREE.Mesh(beamG, laserM); laser.visible = false; scene.add(laser) } if (e.k === 'ally') m.color.set('#a8ffb0'); return { g, body, gun, spin, legs, mat: m, ry: e.f, fl: 0, h: EH[e.k][1], ex: null, laser, r: Math.random() * 9 }
  }
  const poseOf = (p: Pl, v: HV, s: RaidGame): Pose => {
    if (p.bub > 0) return POSES.cheer(time); if (p.down > 0) return POSES.sit(time); if (s.phase === 'clear' || s.phase === 'over') return POSES.cheer(time); if (p.inv > 0.8) return POSES.hurt(time, 0.5)
    const e = Math.asin(clamp(Math.sin(p.a), -1, 1)), run = clamp(Math.abs(p.mv) / 6.6, 0, 1), arm = CLS[p.c].arm, base: Pose = p.dash > 0 ? POSES.dive() : !p.g ? (p.wall ? POSES.hang(time) : v.vy > 1 ? POSES.jump() : POSES.fall(time)) : run > 0.12 ? POSES.run(v.ph, run) : POSES.guard(time + v.h.slot); if (p.dash > 0) return { ...base, b: [0.7, 0, 0, 0], r: [-1.6, 0.1, 0] }
    if (p.kick > 0) return { ...POSES.kick(time, 1 - p.kick / 0.24), r: [-0.9, 0.5, -0.8] }
    if (arm === 'sword') { const k = p.swing > 0 ? 1 - p.swing / 0.2 : -1; return k >= 0 ? { ...base, b: [0.3 * k, 0.9 - 1.8 * k, 0, 0], r: [-2.9 + k * 2.2 - e, 0.2, -0.15], l: [-0.6, 0.5, -1] } : { ...base, r: [-1.9, 0.35, -0.7] } }
    return { ...base, b: [(base.b?.[0] ?? 0) * 0.5, 0.1, 0, base.b?.[3] ?? 0], h: [-e * 0.45, -0.1, 0], r: [-1.3 - e, 0.02, -0.28], l: [-1.38 - e, -0.42, -0.5] }
  }
  return {
    render(s, dt) {
      time += dt
      const k0 = [s.mission, s.seed, s.hard].join(); if (k0 !== key) { key = k0; setup(s) }
      const w = land!.w, L = LOOK[w.th]; land!.sync(s.cut, s.ver, false); land!.draw(s.cx, time)
      // Người chơi
      for (const p of s.p) {
        let v = hv.get(p.id); if (!v) hv.set(p.id, (v = mkHero(p)))
        if (v.c !== p.c) { v.c = p.c; v.arm?.removeFromParent(); v.arm = mesh(armGeo(CLS[p.c].arm), mat); v.arm.rotation.x = P2; v.arm.position.y = -0.05; v.arm.scale.setScalar(1.15); v.h.hand[1].add(v.arm) }
        v.vy = (p.y - v.g.position.y) / Math.max(dt, 0.001); v.g.position.set(p.x, p.y, 0); v.ph += Math.abs(p.mv) * dt * 1.9 * (Math.sign(p.mv) === p.f ? 1 : -1); v.ry = damp(v.ry, p.f * (s.phase === 'pick' ? 0.3 : 1.3), 18, dt); v.h.root.rotation.y = v.ry; v.h.set(poseOf(p, v, s), dt, p.swing > 0 || p.kick > 0 ? 45 : 22)
        v.g.visible = !(p.inv > 0 && !p.dash && Math.sin(time * 34) > 0.45) && !(s.phase === 'clear' && s.t > 1.1); v.bal.visible = p.bub > 0; v.sh.position.set(p.x, p.y + 0.03, 0); v.sh.visible = p.g && v.g.visible; v.fl = damp(v.fl, 0, 9, dt); v.h.flash(p.dash > 0 ? '#ffd23f' : '#ffffff', p.dash > 0 ? 0.6 : v.fl)
        if (p.dash > 0) fx.emit({ x: p.x, y: p.y + 0.7, z: 0, n: 4, spread: 1.5, color: '#ffd23f', size: 0.5, life: 0.35, glow: 0.8 }); if (Math.abs(p.mv) > 5 && p.g && Math.random() < 0.15) fx.emit({ x: p.x, y: p.y + 0.05, z: 0.2, n: 1, spread: 0.6, color: L.dust, size: 0.25, grow: 0.5, life: 0.35 })
        if (p.pet && !v.pet) { v.pet = new THREE.Group(); const b = mk('bee'), q = mk('prop'); q.position.y = 0.5; q.name = 'q'; v.pet.add(b, q); v.pet.scale.setScalar(0.42); scene.add(v.pet) } if (v.pet) { v.pet.position.set(damp(v.pet.position.x, p.x - p.f * 0.7, 6, dt), damp(v.pet.position.y, p.y + 2.1 + Math.sin(time * 4) * 0.1, 6, dt), 0.2); v.pet.rotation.y = p.f * 1.3; v.pet.getObjectByName('q')!.rotation.y = time * 40; v.pet.visible = v.g.visible }
        let b = beams.get(p.id); if (p.beam > 0) { if (!b) { b = new THREE.Mesh(beamG, beamM); scene.add(b); beams.set(p.id, b) } b.visible = true; b.position.set(p.x + Math.cos(p.a) * 0.9, p.y + 0.8 + Math.sin(p.a) * 0.9, 0.1); b.rotation.z = p.a; const r = 0.2 + Math.sin(time * 50) * 0.05; b.scale.set(14, r, r); for (let i = 0; i < 3; i++) { const d = Math.random() * 14; fx.emit({ x: p.x + Math.cos(p.a) * d, y: p.y + 0.8 + Math.sin(p.a) * d, z: 0.2, n: 1, spread: 2, color: '#ff8ae8', size: 0.28, life: 0.3, glow: 1 }) } shake = Math.max(shake, 0.12) } else if (b) b.visible = false
        v3.set(p.x, p.y + 2, 0).project(cam); const tk = JSON.stringify([p.hp, p.max, p.down > 0, Math.round(p.rev * 8), Math.ceil(p.down)]); if (tk !== v.k) { v.k = tk; v.tag.innerHTML = p.down > 0 ? `<b class="sos">${tr('Cứu!')} ${Math.ceil(p.down)}</b><i class="rv"><u style="width:${p.rev * 100}%"></u></i>` : `<b>${esc(who(p.id)!.name)}</b><s>${Array.from({ length: p.max }, (_, i) => `<i class="${i < p.hp ? 'on' : ''}"></i>`).join('')}</s>` } v.tag.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)`; v.tag.style.display = v.g.visible || p.inv > 0 ? '' : 'none'
      }
      // Quân rỉ sét và trùm
      const live = new Set<number>()
      for (const e of s.e) {
        live.add(e.id); let v = ev.get(e.id); if (!v) { v = mkFoe(e); ev.set(e.id, v) }
        const boss = isBoss(e.k), t = time + v.r; v.g.position.set(e.x, e.y, 0); v.ry = damp(v.ry, e.f * (boss ? 1.05 : 1.25), boss ? 5 : 12, dt); v.g.rotation.y = v.ry; v.fl = damp(v.fl, 0, 11, dt); const warn = (boss && e.s === 1) || (e.k === 'bomber' && e.s === 1); v.mat.emissive.set(warn ? '#ff3a1a' : boss && e.s === 3 ? '#6ad0ff' : '#ffffff'); v.mat.emissiveIntensity = warn ? 0.35 + Math.sin(time * 26) * 0.35 : boss && e.s === 3 ? 0.25 : v.fl
        for (const q of v.spin) if (q.name === 'y') q.rotation.y = time * 32; else if (q.name === 'z') q.rotation.z = time * (e.s === 2 ? 26 : e.s === 3 ? 1 : 7); else q.rotation.x += e.mv * e.f * dt * 3
        if (v.gun) { const up = Math.asin(clamp(Math.sin(e.a), -1, 1)); v.gun.rotation.x = -up; if (e.k === 'heavy') { v.legs[0].rotation.x = -up; if (e.s) { v.gun.rotation.z = time * 24; v.legs[0].rotation.z = -time * 24 } } }
        v.body.position.y = e.k === 'hound' ? Math.abs(Math.sin(t * 13)) * Math.min(0.25, Math.abs(e.mv) * 0.05) : e.k === 'grunt' || e.k === 'shield' ? Math.sin(t * 5) * 0.03 : e.k === 'bomber' && e.s ? Math.sin(time * 60) * 0.05 : 0; v.body.rotation.x = clamp(Math.abs(e.mv) * 0.025, 0, 0.2) + (e.k === 'drill' && e.s === 1 ? -0.1 : 0); v.body.rotation.z = boss && e.s === 3 ? Math.sin(time * 8) * 0.06 : e.st > 0 ? 0.25 : 0
        if (e.k === 'crab') v.legs.forEach((q) => { if (q.name[0] === 'c') { q.rotation.x = -0.3 + Math.sin(t * 2.5 + (q.name === 'c1' ? 1 : 0)) * 0.2 - (e.s === 1 ? 0.9 : 0) } else { const i = Number(q.name); q.rotation.z = (i < 3 ? 1 : 1) * (Math.sin(time * 9 + i * 2.1) * Math.min(0.25, Math.abs(e.mv) * 0.05) + (e.s === 2 && e.y > w.arena!.y + 2.2 ? 0.5 : 0)) } })
        if (e.k === 'king') v.legs.forEach((q) => { const up = e.s === 1 ? -2.1 : e.s === 2 ? 0.5 : -0.2 + Math.sin(t * 1.6) * 0.1; q.rotation.x = damp(q.rotation.x, up, e.s === 2 ? 20 : 6, dt) })
        if (e.k === 'queen' && Math.random() < 0.3) fx.emit({ x: e.x - e.f * 2, y: e.y + 1, z: 0, n: 1, spread: 0.8, color: '#6a5a68', size: 0.5, grow: 1, life: 0.7 }); if (boss && e.ph && Math.random() < 0.2 * e.ph) fx.emit({ x: e.x + Math.random() * 2 - 1, y: e.y + v.h * 0.8, z: 0.4, n: 1, spread: 0.8, vy: 2, color: e.ph > 1 ? '#ff7a2a' : '#5a5060', size: 0.5, grow: 0.9, life: 0.8, glow: e.ph > 1 ? 0.7 : 0 })
        if (v.laser) { v.laser.visible = e.s === 1; if (e.s === 1) { v.laser.position.set(e.x + Math.cos(e.a) * 1.2, e.y + 1.15 + Math.sin(e.a) * 1.2, 0.1); v.laser.rotation.z = e.a; v.laser.scale.set(16, 0.025, 0.025) } }
        if (v.ex) { v3.set(e.x, e.y + v.h + 0.5, 0).project(cam); v.ex.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)` }
      }
      for (const [id, v] of ev) if (!live.has(id)) { scene.remove(v.g); v.laser?.removeFromParent(); v.ex?.remove(); v.mat.dispose(); ev.delete(id) }
      const sync = <Q extends { id: number }, O extends THREE.Object3D>(list: Q[], m: Map<number, O>, make: (q: Q) => O, up: (q: Q, o: O) => void) => { const ids = new Set(list.map((q) => q.id)); for (const q of list) { let o = m.get(q.id); if (!o) { o = make(q); scene.add(o); m.set(q.id, o) } up(q, o) } for (const [id, o] of m) if (!ids.has(id)) { scene.remove(o); m.delete(id) } }
      sync(s.sh, sh, (q) => (q.k === 'rocket' || q.k === 'melon' ? mesh(armGeo('melon' as ArmPart), mat) : q.k === 'nade' ? mesh(armGeo('egg'), mat) : new THREE.Mesh(ball, M[q.k] ?? M.b)), (q, o) => { o.position.set(q.x, q.y, 0.05); o.rotation.z = q.k === 'nade' || q.k === 'melon' ? time * 7 : q.a; const z = { b: [0.24, 0.17], s: [0.9, 0.07], smg: [0.3, 0.1], pea: [0.24, 0.09], shotgun: [0.2, 0.1], corn: [0.2, 0.2], rail: [1.6, 0.1], wave: [0.35, 0.7], lob: [0.26, 0.26] }[q.k as string]; if (z) o.scale.set(z[0], z[1], z[1]); else o.scale.setScalar(q.k === 'melon' ? 1.5 : 0.95); if (q.k === 'rocket' || q.k === 'melon' || q.k === 'lob') fx.emit({ x: q.x, y: q.y, z: 0, n: 1, spread: 0.6, color: q.k === 'lob' ? '#5a5060' : '#fff0d8', size: 0.32, grow: 0.7, life: 0.35 }); if (q.k === 'rail') fx.emit({ x: q.x, y: q.y, z: 0, n: 2, spread: 0.5, color: '#ff8ae8', size: 0.24, life: 0.3, glow: 1 }); if (q.k === 'wave') fx.emit({ x: q.x, y: q.y - 0.2, z: 0.3, n: 2, spread: 1.4, vy: 3, color: '#ffa04a', size: 0.32, life: 0.3, glow: 0.8, gravity: 8 }) })
      sync(s.it, it, (q) => { const g = new THREE.Group(); if (q.k === 'cage') { const h = new Hero((q.id * 5) % 12, ['#ff8ab0', '#8ad0ff', '#ffd05a', '#a8e08a'][q.id % 4], { shadow: false }); h.root.scale.setScalar(0.72); g.add(mk('cage'), h.root); g.userData.h = h } else if (q.k === 'gen') g.add(mk('gen')); else g.add(mk2('medkit')); return g }, (q, o) => { o.position.set(q.x, q.y, q.k === 'cage' ? -0.2 : 0); (o.userData.h as Hero | undefined)?.pose('sad', time + q.id, dt); if (q.k === 'gen') { o.scale.setScalar(1 + Math.sin(time * 9) * 0.012); if (Math.random() < 0.12) fx.emit({ x: q.x, y: q.y + 2, z: 0.3, n: 2, spread: 2, color: '#5ae0ff', size: 0.2, life: 0.3, glow: 1 }) } })

      crusher.visible = s.chase > 0; if (s.chase > 0) { crusher.position.set(s.chase - 1.4, 14 + Math.sin(time * 30) * 0.05, 0); crusher.rotation.y = 0; crusher.scale.setScalar(1.7); shake = Math.max(shake, 0.1); fx.emit({ x: s.chase + 0.6, y: 6 + Math.random() * 14, z: 0.6, n: 2, spread: 2.4, color: L.dust, size: 0.6, grow: 1, life: 0.6, gravity: 5 }) }
      posts.forEach((m, i) => { m.visible = !!s.arena; if (s.arena) { m.position.set(s.arena[i], w.arena!.y + 11, 0); (m.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(time * 7) * 0.12 } })
      const up = s.phase === 'clear' ? Math.max(0, s.t - 1.1) : 0; ship.position.set(w.pad.x + up * up * 2.4, w.pad.y + 1.5 + up * up * 2 + Math.sin(time * 1.5) * 0.05, -0.4); rotor.rotation.y = time * (up || s.phase === 'clear' ? 30 : 5)

      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0, vol = clamp(1.2 - Math.abs(x - s.cx) / 26, 0, 1)
        switch (e.k) {
          case 'shot': sfx(({ smg: 'smg', shotgun: 'shotgun', rocket: 'launch', rail: 'sniper', nade: 'pot' } as Record<string, string>)[e.a], (e.a === 'smg' ? 0.4 : 0.6) * vol); fx.emit({ x: x + Math.cos(e.b) * 0.4, y: y + Math.sin(e.b) * 0.4, z: 0.2, n: 3, spread: 2, color: '#ffe08a', size: 0.22, life: 0.12, glow: 1 }); break
          case 'eshot': sfx('pistol', 0.35 * vol); fx.emit({ x, y, z: 0.2, n: 3, spread: 1.4, color: '#ff6a3a', size: 0.24, life: 0.14, glow: 1 }); break
          case 'hit': { const v = ev.get(e.a); if (v) v.fl = v.h > 2.15 ? 0.16 : 0.6; fx.emit({ x, y, z: 0.4, n: 4, spread: 3.4, color: '#ffd28a', size: 0.14, life: 0.25, glow: 1, gravity: 8 }); break }
          case 'spark': fx.emit({ x, y, z: 0.4, n: 3, spread: 2.6, color: '#ffe0a0', size: 0.12, life: 0.2, glow: 1 }); break
          case 'block': case 'parry': sfx('clash', 0.6 * vol); fx.emit({ x, y, z: 0.4, n: 7, spread: 4, color: '#c8e8ff', size: 0.17, life: 0.25, glow: 1 }); break
          case 'dig': { const c = tileColor(e.a, w.th); sfx('splat', 0.22 * vol); fx.emit({ x, y, z: 0.4, n: 6, spread: 3, vy: 1, color: c, size: 0.26, life: 0.55, gravity: 16 }); break }
          case 'fall': { for (const [a, b, t] of e.a as [number, number, number][]) fx.emit({ x: a + 0.5, y: b + 0.5, z: 0.2, n: 3, spread: 1.6, vy: -1, color: tileColor(t, w.th), size: 0.5, life: 0.9, gravity: 20 }); if (e.a.length > 5) { sfx('boom', 0.5 * vol); shake = Math.max(shake, 0.4) } break }
          case 'boom': sfx('boom', 0.7 * vol); shake = Math.max(shake, Math.min(0.7, 0.2 + e.a * 0.12) * vol); boomT = 1; flash.position.set(x, y, 3); fx.emit({ x, y, z: 0.2, n: 20, spread: e.a * 3.6, color: '#ffa63a', size: 0.6, grow: -0.4, life: 0.4, glow: 1, drag: 4 }); fx.emit({ x, y, z: 0, n: 10, spread: e.a * 1.6, vy: 1, color: '#5a4c58', size: 0.8, grow: 1.3, life: 0.8, drag: 3 }); break
          case 'kill': sfx('hit', 0.6 * vol); fx.emit({ x, y, z: 0.2, n: 16, spread: 6, vy: 3, color: '#b5613a', size: 0.26, life: 0.8, gravity: 18 }); fx.emit({ x, y, z: 0.3, n: 8, spread: 4, color: '#ffc04a', size: 0.4, life: 0.3, glow: 1 }); break
          case 'alert': { const v = ev.get(e.a); if (v && !v.ex) { v.ex = document.createElement('div'); v.ex.className = 'ra-ex'; v.ex.textContent = '!'; tags.append(v.ex); const q = v.ex; setTimeout(() => { q.remove(); v.ex = null }, 700) } break }
          case 'jump': sfx('jump', 0.3 * vol); fx.emit({ x, y: y + 0.05, z: 0.2, n: 5, spread: 1.4, color: e.a ? '#ffffff' : L.dust, size: 0.25, grow: 0.5, life: 0.3 }); break
          case 'land': fx.emit({ x, y: y + 0.05, z: 0.2, n: 6, spread: 1.8, color: L.dust, size: 0.28, grow: 0.5, life: 0.35 }); break
          case 'swing': sfx('swish', 0.8 * vol); fx.emit({ x, y, z: 0.4, n: 5, spread: 1.6, color: '#fff4dc', size: 0.3, life: 0.14, glow: 0.7 }); break
          case 'spec': case 'perk': sfx('boost', 0.7); fx.emit({ x, y, z: 0.4, n: 24, spread: 4, color: '#ffd23f', size: 0.3, life: 0.6, glow: 1, drag: 2 }); break
          case 'hurt': { const v = hv.get(e.a); if (v) v.fl = 0.7; sfx('hurt'); shake = Math.max(shake, 0.3); break }
          case 'down': case 'heart': sfx('down', 0.6); break
          case 'up': case 'save': case 'get': sfx(e.k === 'get' ? 'pickup' : 'heal'); fx.emit({ x, y, z: 0.4, n: 24, spread: 3, vy: 2.5, color: e.k === 'save' ? '#ffd23f' : '#7aff9a', size: 0.28, life: 0.8, glow: 0.9 }); break
          case 'gen': case 'gate': sfx('zap'); shake = Math.max(shake, 0.4); fx.emit({ x, y, z: 0.4, n: 40, spread: 7, color: '#5ae0ff', size: 0.3, life: 0.7, glow: 1 }); break
          case 'swap': sfx('boost', 0.8); fx.emit({ x, y, z: 0.5, n: 30, spread: 5, color: '#ffffff', size: 0.45, grow: 0.8, life: 0.45, glow: 0.8, drag: 3 }); break
          case 'siren': sfx('wave'); break
          case 'drop': sfx('launch', 0.4 * vol); fx.emit({ x, y, z: 0.2, n: 14, spread: 3, color: '#ff7a4a', size: 0.4, life: 0.4, glow: 0.9 }); break
          case 'slam': sfx('boom', 0.8); shake = Math.max(shake, 0.6); fx.emit({ x, y: y + 0.1, z: 0.4, n: 30, spread: 7, vy: 2, color: L.dust, size: 0.55, grow: 1, life: 0.6, gravity: 8 }); break
          case 'boss': sfx('wave'); playMusic('boss'); zoom = 1.8; shake = 0.5; break
          case 'rage': sfx('groan'); shake = 0.6; fx.emit({ x, y, z: 0.4, n: 40, spread: 8, color: '#ff4a2a', size: 0.4, life: 0.7, glow: 1 }); break
          case 'bossdie': playMusic('action'); zoom = 1.6; for (let i = 0; i < 9; i++) fx.emit({ x: x + Math.random() * 5 - 2.5, y: y + Math.random() * 4 - 1, z: 0.6, n: 24, spread: 9, color: i % 2 ? '#ffa63a' : '#ffd23f', size: 0.7, life: 0.9, glow: 1, drag: 2 }); sfx('boom'); sfx('win'); shake = 1; break
          case 'crush': if (e.a) sfx('saw'); break
          case 'camp': sfx('heal'); break
          case 'clear': sfx('win'); break
          case 'fail': case 'wipe': sfx('lose'); break
          case 'dry': sfx('empty', 0.5); break
          case 'go': sfx('go'); break
        }
      })
      boomT = damp(boomT, 0, 9, dt); flash.intensity = boomT * 110; fx.update(dt); shake = Math.max(0, shake - dt * 1.6); zoom = Math.max(0, zoom - dt)
      const asp = Math.min(stage.W / stage.H, 1.95), pick = s.phase === 'pick', wide = pick ? 17 : zoom > 0 ? 24 : s.arena ? 35 : 33, d = wide / 2 / Math.tan((15 * Math.PI) / 180) / asp, cx = pick ? s.cx - 5 : s.cx, cy = pick ? s.cy - 1 : s.cy; dd = dd ? damp(dd, d, 3, dt) : d
      cam.position.set(cx + Math.sin(time * 57) * shake * 0.35, cy + 2.6 + Math.cos(time * 49) * shake * 0.35, dd); cam.lookAt(cx, cy, 0); sun.position.set(cx - 9, cy + 18, 14); sun.target.position.set(cx, cy, 0); rim.position.set(cx + 8, cy + 5, -10); rim.target.position.set(cx, cy, 0); lamp.position.set(cx, cy + 1, 7)

      const l = getLang(), tk = JSON.stringify([s.hearts, s.saved, s.cages, s.left, s.hold, s.kills, s.p.map((p) => [p.sp, p.c]), l, s.goal.k])
      if (tk !== topK) {
        topK = tk; const m = missionOf(s); $('.ra-m').innerHTML = `<b>${s.mission ? tr('Màn {0}', s.mission) + ': ' : ''}${tr(m.name)}</b><span>${s.goal.k === 'hold' ? tr('Dẹp tiếp viện: còn {0}', s.hold) : s.goal.k === 'gen' ? tr('Phá máy phát: còn {0}', s.left) : s.goal.k === 'boss' ? tr('Hạ trùm') : tr('Ra bãi đáp')}</span>`
        $('.ra-h').innerHTML = `<b>♥ ${s.hearts}</b><span>${tr('Cứu bạn {0}/{1}', s.saved, s.cages)}</span>`; $('.ra-team').innerHTML = s.p.map((p) => `<p style="--c:${who(p.id)?.color}"><b>${esc(who(p.id)?.name ?? '')}</b><span>${tr('hạ {0}', s.kills[p.id])}</span><s>${Array.from({ length: Math.min(6, p.sp) }, () => '<i></i>').join('')}</s></p>`).join('')
      }
      const nk = tr(s.note); if (nk !== noteK) { noteK = nk; noteT = 3.4; $('.ra-note').textContent = nk } noteT -= dt; $('.ra-note').style.opacity = pick || s.phase === 'camp' ? '0' : String(s.phase === 'play' ? clamp(noteT * 2, 0, 1) : 1)
      const gx = s.goal.x - s.cx, gy = s.goal.y - s.cy, show = s.phase === 'play' && !s.arena && (Math.abs(gx) > 15 || Math.abs(gy) > 9), go = $('.ra-go'); go.style.display = show ? '' : 'none'; if (show) { const a = Math.atan2(gy, gx); go.style.left = 50 + clamp(Math.cos(a) * 60, -44, 44) + '%'; go.style.top = 50 - clamp(Math.sin(a) * 60, -34, 34) + '%'; go.style.rotate = -a + 'rad' }
      const B = $('.ra-boss'); B.style.display = s.arena ? '' : 'none'; if (s.arena) { const b = s.e.find((e) => isBoss(e.k)); const n = b ? tr({ drill: 'Máy Khoan Háu Đói', queen: 'Ong Chúa Sắt', crab: 'Cua Thép', king: 'Vua Rỉ' }[b.k as string]!) : ''; if (B.firstElementChild!.textContent !== n) B.firstElementChild!.textContent = n; (B.querySelector('u') as HTMLElement).style.width = s.boss * 100 + '%' }
      const ck = pick || s.phase === 'camp' ? JSON.stringify([s.phase, s.ready, Math.ceil(s.t), s.p.map((p) => p.c), l]) : ''
      if (ck !== camK) { camK = ck; $('.ra-pick').innerHTML = ck ? `<h2>${tr(pick ? 'Chọn nghề trên điện thoại' : 'Trại nghỉ: chọn một món nâng cấp')} · ${Math.ceil(s.t)}</h2><p class="in">${pick ? tr(missionOf(s).intro) : tr('Đã hồi đầy tim cho cả đội')}</p><div>${s.p.map((p) => `<p style="--c:${who(p.id)?.color}" class="${s.ready.includes(p.id) ? 'ok' : ''}"><b>${esc(who(p.id)?.name ?? '')}</b><span>${tr(CLS[p.c].name)}</span></p>`).join('')}</div>` : '' }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => { land?.dispose(); stage.dispose() },
  }
  function mk2(n: ArmPart) { const m = mesh(armGeo(n), mat); m.scale.setScalar(1.3); return m }
}
