import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Hero, mesh, paint, Particles, POSES, Stage, type Pose } from '@arcade/kit3d'
import { armGeo, type ArmPart } from '@arcade/kit3d/arms'
import * as THREE from 'three'
import './hud.css'
import { GUNS, MAPS, type Wp } from './maps'
import { LOOK, scenery, type Stagey } from './scenery'
import type { BrawlGame, Pl } from './sim'

interface HV { h: Hero; g: THREE.Group; w: Wp; arm: THREE.Mesh | null; ry: number; fl: number; bub: THREE.Mesh; sh: THREE.Mesh; tag: HTMLElement; bar: HTMLElement; tk: string; ph: number; dead: number; dx: number; dy: number; vy: number }
const SHOT: Partial<Record<Wp, ArmPart>> = { rocket: 'melon', nade: 'egg', bat: 'bat', hook: 'hook_head' }, FOE = ['#7a6a9a', '#5a8a7a', '#9a5a5a', '#8a8a5a']
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<BrawlGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(32, 1, 1, 1200), mat = paint({ roughness: 0.5 })
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.1), sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#c8dcff', 1), flash = new THREE.PointLight('#ffb84a', 0, 16, 1.4)
  sun.position.set(-7, 18, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; rim.position.set(8, 5, -10); scene.add(hemi, sun, rim, flash)
  const fx = new Particles(1800); scene.add(fx.points)
  let S: Stagey | null = null, round = -1, time = 0, shake = 0, cx = 0, cy = 2, cw = 22, boomT = 0, topK = '', bigK = ''
  const reader = new EventReader(), hv = new Map<string, HV>(), shots = new Map<number, THREE.Mesh>(), boxes = new Map<number, THREE.Group>(), rocks = new Map<number, THREE.Mesh>()
  const bubG = new THREE.SphereGeometry(1.15, 24, 16), bubM = new THREE.MeshStandardMaterial({ color: '#c8f0ff', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, emissive: '#7ad0ff', emissiveIntensity: 0.25, depthWrite: false }), pea = new THREE.SphereGeometry(1, 10, 8), rockG = new THREE.DodecahedronGeometry(0.55, 0), rockM = new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff5a1a', emissiveIntensity: 0.8, roughness: 0.8 })
  const beamM = new THREE.MeshBasicMaterial({ color: '#ff9ae8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const shotM = new Map<string, THREE.MeshStandardMaterial>(), colM = (c: string) => { let m = shotM.get(c); if (!m) shotM.set(c, (m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.3 }))); return m }
  const hud = document.createElement('div'); hud.className = 'br'; stage.hud.append(hud); hud.innerHTML = '<div class="br-top"></div><div class="br-tags"></div><div class="br-big"></div><div class="br-wind"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, tags = $('.br-tags'), v3 = new THREE.Vector3(), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), P = (id: string) => ctx.players.find((p) => p.id === id)
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34))); size()
  playMusic('works')
  const mk = (p: Pl): HV => {
    const pl = P(p.id), n = pl?.slot ?? Number(p.id.slice(1)), h = new Hero(pl ? n : p.big > 1 ? 1 : 2 + (n % 5), pl ? pl.color : p.big > 1 ? '#c83a3a' : FOE[n % 4]), g = new THREE.Group(), bub = new THREE.Mesh(bubG, bubM), sh = blobShadow(0.55), tag = document.createElement('div'); bub.position.y = 0.85; bub.visible = false; g.add(h.root, bub); scene.add(g, sh)
    tag.className = 'br-tag' + (pl ? '' : ' foe'); tag.style.setProperty('--c', pl?.color ?? '#ff8a7a'); tag.innerHTML = `${pl ? `<b>${esc(pl.name)}</b>` : ''}<i><u></u></i>`; tags.append(tag)
    return { h, g, w: 'fist', arm: null, ry: p.f, fl: 0, bub, sh, tag, bar: tag.querySelector('u')!, tk: '', ph: 0, dead: 0, dx: 0, dy: 0, vy: 0 }
  }
  const drop = (id: string, v: HV) => { scene.remove(v.g, v.sh); v.tag.remove(); hv.delete(id) }
  const poseOf = (p: Pl, v: HV, s: BrawlGame): Pose => {
    if (p.bub > 0) return POSES.flop(time)
    if (p.st > 0.12) return p.g ? POSES.hurt(time, 0.5) : POSES.flop(time)
    if (s.phase === 'end' || s.phase === 'over') return POSES.cheer(time)
    const e = Math.atan2(Math.sin(p.a), Math.abs(Math.cos(p.a))), run = clamp(Math.abs(p.mv) / 7, 0, 1)
    const base: Pose = p.dash > 0 ? POSES.dive() : !p.g ? (p.wall ? { ...POSES.hang(time), l: [-1.6, 0.4, -0.4], r: [-1.6, 0.4, -0.4] } : v.vy > 1 ? POSES.jump() : POSES.fall(time)) : run > 0.15 ? POSES.run(v.ph, run) : POSES.guard(time + v.h.slot)
    if (p.dash > 0) return base
    const g = GUNS[p.w], k = p.swing > 0 ? 1 - p.swing / 0.22 : -1
    if (g.melee) { if (k >= 0) return p.w === 'fist' ? { ...POSES.cross(time, 0.3 + k * 0.5), ll: base.ll, rl: base.rl } : { ...base, b: [0.3 * k, 0.9 - 1.8 * k, 0, 0], r: [-2.9 + k * 2.2 - e, 0.2, -0.15], l: [-0.6, 0.5, -1] }; return p.w === 'fist' ? base : { ...base, r: [-1.9, 0.35, -0.7] } }
    return { ...base, b: [(base.b?.[0] ?? 0) * 0.5, 0.1, 0, base.b?.[3] ?? 0], h: [-e * 0.45, -0.1, 0], r: [-1.3 - e, 0.02, -0.28], l: [-1.38 - e, -0.42, -0.5] }
  }
  return {
    render(s, dt) {
      time += dt
      if (s.round !== round) {
        round = s.round; if (S) { scene.remove(S.g); S.dispose() }
        const m = MAPS[s.map], L = LOOK[m.th]; S = scenery(m); scene.add(S.g); sun.color.set(L.sun); sun.intensity = L.k; hemi.color.set(L.hs); hemi.groundColor.set(L.hg); scene.fog = new THREE.Fog(L.fog, L.near, L.far); stage.ambient(...L.env, 0.45); for (const [id, v] of hv) drop(id, v)
      }
      const map = MAPS[s.map], L = LOOK[map.th]; S!.tick(time, dt, s.wind)
      map.blocks.forEach((b, i) => { const [x, y, a] = s.bl[i], o = S!.blocks[i]; o.position.set(x + (a < 1 && a > 0 ? Math.sin(time * 60 + i) * 0.05 : 0), a > 0 ? y : o.position.y - dt * 14, 0); o.visible = a > 0 || o.position.y > -14; if (b.k === 'saw') { o.rotation.z = -time * 9; if (Math.random() < 0.25) fx.emit({ x, y: y - b.w * 0.3, z: 1, n: 1, spread: 3, vy: 3, color: '#ffc85a', size: 0.12, life: 0.4, gravity: 12, glow: 1 }) } if (b.k === 'bounce') o.scale.y = damp(o.scale.y, 1, 7, dt); if (a > 0 && a < 1 && Math.random() < 0.3) fx.emit({ x: x + (Math.random() - 0.5) * b.w, y: y - b.h, z: 0.8, n: 1, spread: 0.6, color: L.dust, size: 0.3, life: 0.6, gravity: 8 }) })
      S!.lava.position.y = s.lava - 7 + Math.sin(time * 1.6) * 0.07; if (s.lava > -9 && Math.random() < 0.5) fx.emit({ x: cx + (Math.random() - 0.5) * 24, y: s.lava, z: 2, n: 1, spread: 1, vy: 4, color: '#ffb04a', size: 0.22, life: 0.8, gravity: 6, glow: 1 })
      const live = new Set<string>()
      let x0 = 99, x1 = -99, y0 = 99, y1 = -99
      for (const p of s.p) {
        live.add(p.id); let v = hv.get(p.id); if (!v) { v = mk(p); hv.set(p.id, v) }
        if (!p.alive) { if (!v.dead) { v.dead = 0.001; v.dx = clamp(p.mv, -9, 9); v.dy = 9 } v.dead += dt; v.dy -= 26 * dt; v.g.position.x += v.dx * dt; v.g.position.y += v.dy * dt; v.g.position.z += dt * 4; v.g.rotation.z += dt * 9; v.h.set(POSES.flop(time), dt, 12); v.g.visible = v.dead < 1.3 && v.g.position.y > -16; v.bub.visible = v.sh.visible = false; v.tag.style.display = 'none'; continue }
        v.vy = (p.y - v.g.position.y) / Math.max(dt, 0.001); v.g.position.set(p.x, p.y, 0); v.g.scale.setScalar(p.big); v.ph += Math.abs(p.mv) * dt * 1.7 * (Math.sign(p.mv) === p.f ? 1 : -1)
        v.ry = damp(v.ry, p.f * 1.28, 18, dt); v.h.root.rotation.y = s.phase === 'end' || s.phase === 'over' ? v.ry * 0.3 : v.ry; v.h.set(poseOf(p, v, s), dt, p.swing > 0 ? 45 : 22)
        if (v.w !== p.w) { v.w = p.w; if (v.arm) v.arm.removeFromParent(); v.arm = null; if (p.w !== 'fist') { v.arm = mesh(armGeo(p.w), mat); v.arm.rotation.x = Math.PI / 2; v.arm.position.y = -0.05; v.arm.scale.setScalar(1.15); v.h.hand[1].add(v.arm) } }
        v.fl = damp(v.fl, 0, 10, dt); v.h.flash('#ffffff', v.fl); v.bub.visible = p.bub > 0; v.bub.scale.setScalar(1 + Math.sin(time * 7) * 0.04)
        const gy = map.blocks.reduce((m, b, i) => (s.bl[i][2] && b.k !== 'saw' && Math.abs(p.x - s.bl[i][0]) < b.w / 2 && s.bl[i][1] <= p.y + 0.1 ? Math.max(m, s.bl[i][1]) : m), -99); v.sh.visible = gy > -50; v.sh.position.set(p.x, gy + 0.03, 0); v.sh.scale.setScalar(clamp(1.1 - (p.y - gy) * 0.12, 0.3, 1.1) * p.big)
        if (p.dash > 0) fx.emit({ x: p.x, y: p.y + 0.8, z: 0, n: 2, spread: 0.8, color: P(p.id)?.color ?? '#ffffff', size: 0.6, life: 0.3, glow: 0.5 })
        if (p.hp / p.max < 0.3 && Math.random() < 0.1) fx.emit({ x: p.x, y: p.y + 1.6, z: 0.3, n: 1, spread: 0.6, vy: 1.4, color: '#5a5068', size: 0.35, grow: 0.5, life: 0.6 })
        if (p.team !== 9) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
        v3.set(p.x, p.y + 2.35 * p.big, 0).project(cam); v.tag.style.display = ''; v.tag.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)`; v.bar.style.width = (p.hp / p.max) * 100 + '%'
      }
      for (const [id, v] of hv) if (!live.has(id)) drop(id, v)
      const sync = <T extends { id: number }, O extends THREE.Object3D>(list: T[], m: Map<number, O>, make: (q: T) => O, up: (q: T, o: O) => void) => { const ids = new Set(list.map((q) => q.id)); for (const q of list) { let o = m.get(q.id); if (!o) { o = make(q); scene.add(o); m.set(q.id, o) } up(q, o) } for (const [id, o] of m) if (!ids.has(id)) { scene.remove(o); m.delete(id) } }
      sync(s.shots, shots, (q) => { const k = SHOT[q.w]; if (k) { const o = mesh(armGeo(k), mat); if (k === 'hook_head') o.scale.setScalar(1.6); return o } if (q.w === 'bubble') return new THREE.Mesh(bubG, bubM); if (q.w === 'rail') return new THREE.Mesh(pea, beamM); return new THREE.Mesh(pea, colM(GUNS[q.w].col)) }, (q, o) => {
        o.position.set(q.x, q.y, 0)
        if (q.w === 'bubble') o.scale.setScalar(0.42 + Math.sin(time * 9 + q.id) * 0.03); else if (q.w === 'rail') { o.rotation.z = q.a; o.scale.set(3.4, 0.13, 0.13); fx.emit({ x: q.x, y: q.y, z: 0, n: 3, spread: 0.7, color: '#ff8ae0', size: 0.3, life: 0.35, glow: 1 }) } else if (SHOT[q.w]) { o.rotation.set(-Math.PI / 2 + Math.PI / 2, 0, 0); o.rotation.z = q.w === 'nade' ? time * 8 : q.a; if (q.w !== 'nade') o.rotateY(Math.PI / 2); if (q.w === 'rocket') fx.emit({ x: q.x - Math.cos(q.a) * 0.4, y: q.y - Math.sin(q.a) * 0.4, z: 0, n: 2, spread: 0.7, color: '#fff0d8', size: 0.32, grow: 0.8, life: 0.4 }) } else { o.rotation.z = q.a; o.scale.set(q.w === 'pistol' ? 0.28 : 0.2, 0.12, 0.12) }
      })
      sync(s.crates, boxes, (q) => { const g = new THREE.Group(), c = mesh(armGeo('chute', q.w === 'heal' ? '#ff6a7a' : '#4aa8ff'), mat); g.add(mesh(armGeo(q.w === 'heal' ? 'medkit' : 'supply'), mat), c); c.name = 'c'; g.userData.y = q.y; if (q.w !== 'heal') { const w = mesh(armGeo(q.w as ArmPart), mat); w.position.y = 0.95; w.rotation.y = Math.PI / 2; w.name = 'w'; g.add(w) } return g }, (q, o) => { const fall = o.userData.y - q.y > 0.004; o.userData.y = q.y; o.position.set(q.x, q.y, 0.1); o.rotation.z = fall ? Math.sin(time * 2.4 + q.id) * 0.13 : damp(o.rotation.z, 0, 10, dt); const c = o.getObjectByName('c')!, w = o.getObjectByName('w'); c.scale.setScalar(damp(c.scale.x, fall ? 1 : 0.001, 8, dt)); if (w) { w.visible = !fall; w.position.y = 1 + Math.sin(time * 3 + q.id) * 0.08; w.rotation.y += dt * 1.6 } })
      sync(s.rocks, rocks, () => mesh(rockG, rockM), (q, o) => { o.position.set(q.x, q.y, 0); o.rotation.set(time * 4, time * 3, 0); fx.emit({ x: q.x, y: q.y + 0.4, z: 0, n: 2, spread: 0.9, vy: 2, color: '#ff8a3a', size: 0.55, grow: 0.5, life: 0.45, glow: 0.8 }) })
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0
        switch (e.k) {
          case 'hit': { const v = hv.get(e.b); if (v) v.fl = 0.6; sfx(e.a > 25 ? 'hit' : 'cue', 0.8); shake = Math.max(shake, Math.min(0.35, e.a * 0.007)); fx.emit({ x, y, z: 0.6, n: 6 + Math.min(16, e.a / 3), spread: 4 + e.a * 0.08, color: '#ffe08a', size: 0.17, life: 0.35, glow: 1, drag: 3 }); break }
          case 'shot': { const w = e.a as Wp, dx = Math.cos(e.b), dy = Math.sin(e.b); sfx(({ pistol: 'pistol', shotgun: 'shotgun', smg: 'smg', rail: 'sniper', rocket: 'launch', nade: 'pot', bubble: 'jump', hook: 'launch' } as Record<string, string>)[w], w === 'smg' ? 0.5 : 0.75); fx.emit({ x: x + dx * 0.5, y: y + dy * 0.5, z: 0.1, vx: dx * 4, vy: dy * 4, n: w === 'shotgun' ? 14 : 5, spread: 2, color: GUNS[w].col, size: 0.24, life: 0.2, glow: 1 }); if (w === 'shotgun' || w === 'rail' || w === 'rocket') shake = Math.max(shake, 0.16); break }
          case 'boom': sfx('boom', 0.8); shake = Math.max(shake, 0.6); boomT = 1; flash.position.set(x, y, 2.5); fx.emit({ x, y, z: 0, n: 34, spread: e.a * 3.6, color: '#ffa63a', size: 0.6, grow: -0.4, life: 0.45, glow: 1, drag: 4 }); fx.emit({ x, y, z: 0, n: 18, spread: e.a * 1.7, vy: 1, color: '#6a5a68', size: 0.85, grow: 1.4, life: 0.9, drag: 3 }); fx.emit({ x, y, z: 0, n: 16, spread: 9, vy: 5, color: '#ff5a4a', size: 0.16, life: 0.9, gravity: 18 }); break
          case 'jump': sfx('jump', 0.4); fx.emit({ x, y: y + 0.05, z: 0, n: e.a ? 9 : 5, spread: 1.6, color: e.a ? '#ffffff' : L.dust, size: 0.26, grow: 0.5, life: 0.3 }); break
          case 'dash': sfx('spin', 0.4); break
          case 'land': fx.emit({ x, y: y + 0.05, z: 0, n: 7, spread: 2, color: L.dust, size: 0.28, grow: 0.6, life: 0.35 }); break
          case 'bounce': { sfx('boing', 0.7); const i = map.blocks.findIndex((b, i) => b.k === 'bounce' && Math.abs(s.bl[i][0] - x) < b.w / 2 + 0.5); if (i >= 0) S!.blocks[i].scale.y = 0.55; break }
          case 'swing': sfx('swish', 0.8); break
          case 'parry': sfx('clash'); fx.emit({ x, y, z: 0.5, n: 14, spread: 5, color: '#ffffff', size: 0.2, life: 0.3, glow: 1 }); break
          case 'get': sfx('rack', 0.7); break
          case 'heal': sfx('heal'); fx.emit({ x, y, z: 0.4, n: 14, spread: 1.6, vy: 2, color: '#7aff9a', size: 0.25, life: 0.7, glow: 0.8 }); break
          case 'break': case 'crack': sfx('splat', 0.6); fx.emit({ x, y, z: 0.4, n: 18, spread: 4, color: L.body[0], size: 0.3, life: 0.6, gravity: 14 }); break
          case 'dry': sfx('empty', 0.6); break
          case 'bubble': case 'pop': sfx('pot', 0.6); fx.emit({ x, y, z: 0.4, n: 14, spread: 3, color: '#c8f0ff', size: 0.24, life: 0.4, glow: 0.7 }); break
          case 'spark': fx.emit({ x, y, z: 0.4, n: 4, spread: 2.4, color: e.a, size: 0.15, life: 0.25, glow: 1 }); break
          case 'out': { sfx('down', 0.5); sfx('boom', 0.35); shake = Math.max(shake, 0.4); const c = P(e.a)?.color ?? '#ff8a7a'; fx.emit({ x, y, z: 0, n: 40, spread: 9, color: c, size: 0.4, life: 0.7, glow: 0.8, drag: 2 }); break }
          case 'round': case 'end': sfx('tick'); break
          case 'go': sfx('go'); break
          case 'win': sfx('win'); break
        }
      })
      boomT = damp(boomT, 0, 9, dt); flash.intensity = boomT * 90; fx.update(dt)
      // Máy quay ôm trọn mọi người còn sống, không chật quá cũng không xa quá
      if (x0 > x1) { x0 = -5; x1 = 5; y0 = 0; y1 = 4 }
      const asp = Math.min(stage.W / stage.H, 1.9), ready = s.phase === 'ready', want = ready ? 23 : clamp(Math.max(x1 - x0 + 8, (y1 - y0 + 9.5) * asp), 15.5, 27)
      cw = damp(cw, want, want > cw ? 4 : 1.8, dt); cx = damp(cx, ready ? 0 : clamp((x0 + x1) / 2, -5, 5), 3, dt); cy = damp(cy, ready ? 2.4 : clamp((y0 + y1) / 2 + 2.3, 0.8, 9), 3, dt); shake = Math.max(0, shake - dt * 1.5)
      const d = cw / 2 / Math.tan((16 * Math.PI) / 180) / asp; cam.position.set(cx * 0.9 + Math.sin(time * 59) * shake * 0.4, cy + 2.4 + Math.cos(time * 47) * shake * 0.4, d); cam.lookAt(cx, cy, 0)

      const l = getLang(), k = JSON.stringify([s.wins, s.kills, s.wave, s.lives, s.p.filter((p) => p.alive).map((p) => p.id), l])
      if (k !== topK) {
        topK = k; const alive = new Set(s.p.filter((p) => p.alive).map((p) => p.id)), pip = (n: number) => `<s>${Array.from({ length: s.need }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</s>`
        $('.br-top').innerHTML = s.mode === 'waves' ? `<p class="big"><b>${tr('Đợt {0}', s.wave)}/${s.need}</b><span>${tr('Còn {0} lượt', s.lives)}</span></p>` + ctx.players.map((p) => `<p style="--c:${p.color}" class="${alive.has(p.id) ? '' : 'out'}"><b>${esc(p.name)}</b><span>${tr('hạ {0}', s.kills[p.id])}</span></p>`).join('')
          : s.mode === 'team' ? [0, 1].map((t) => `<p class="big" style="--c:${t ? '#2f8bff' : '#ff4b3e'}"><b>${tr(t ? 'Đội Xanh' : 'Đội Đỏ')}</b>${pip(s.wins[t])}<span>${ctx.players.filter((p, i) => (p.team ?? i % 2) === t).map((p) => `<em style="opacity:${alive.has(p.id) ? 1 : 0.4}">${esc(p.name)}</em>`).join(' ')}</span></p>`).join('')
          : ctx.players.map((p, i) => `<p style="--c:${p.color}" class="${alive.has(p.id) ? '' : 'out'}"><b>${esc(p.name)}</b>${pip(s.wins[i])}</p>`).join('')
      }
      const big = ready ? tr(s.note) : s.phase === 'play' ? (s.t < 0.6 ? tr('Đánh!') : '') : tr(s.note)
      if (big !== bigK) { bigK = big; const e = $('.br-big'); e.textContent = big; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }
      const w = s.phase === 'play' && Math.abs(s.wind) > 2 ? (s.wind > 0 ? '»»»' : '«««') : '', we = $('.br-wind'); if (we.textContent !== w) we.textContent = w
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
