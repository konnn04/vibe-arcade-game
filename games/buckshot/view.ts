import { clamp, damp, EventReader, getLang, lerpAngle, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, canvasTex, Hero, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { onLadder, placeOf, tableNo } from '@arcade/sdk'
import { TABLES } from './sim'
import { parts } from './models'
import { ITEMS, type BuckGame, type Item } from './sim'

const TABLE = 2.15, SEAT = 3.05, TOP = 1.0
/** Mép sau chân ghế, trục để ghế lật ngửa. */
const BACK = 0.44
const RED = '#e8352a', BLUE = '#2f8cff'

function itemGeo(k: Item) {
  const b = new Builder()
  switch (k) {
    case 'glass': return b.torus(0.09, 0.018, '#d9a63a', [0, 0.02, -0.04], [Math.PI / 2, 0, 0]).cyl(0.085, 0.085, 0.008, '#bff3ff', [0, 0.02, -0.04]).cyl(0.018, 0.022, 0.16, '#5a3a2a', [0, 0.02, 0.13], [Math.PI / 2, 0, 0], 8).build()
    case 'patch': return b.bevel(0.26, 0.05, 0.12, 0.02, '#f2b98a', [0, 0.03, 0]).box(0.1, 0.056, 0.121, '#fff4dc', [0, 0.03, 0]).build()
    case 'soda': return b.cyl(0.065, 0.065, 0.2, '#ff4b3e', [0, 0.11, 0]).cyl(0.067, 0.067, 0.07, '#fff4dc', [0, 0.11, 0]).cyl(0.052, 0.062, 0.02, '#cfd6e2', [0, 0.22, 0]).build()
    case 'saw': { b.box(0.3, 0.012, 0.07, '#cfd6e2', [-0.06, 0.02, 0]).bevel(0.12, 0.04, 0.11, 0.015, '#a8733f', [0.14, 0.02, 0]); for (let i = 0; i < 9; i++) b.cone(0.014, 0.03, '#cfd6e2', [-0.2 + i * 0.032, 0.02, 0.045], [Math.PI / 2, 0, 0], 4); return b.build() }
    case 'cuffs': return b.torus(0.075, 0.018, '#cfd6e2', [-0.1, 0.02, 0], [Math.PI / 2, 0, 0]).torus(0.075, 0.018, '#cfd6e2', [0.1, 0.02, 0.02], [Math.PI / 2, 0, 0]).box(0.07, 0.02, 0.02, '#8d8aa0', [0, 0.02, 0]).build()
    case 'flip': return b.bevel(0.2, 0.08, 0.15, 0.02, '#12b5a6', [0, 0.05, 0]).box(0.02, 0.09, 0.02, '#fff4dc', [0, 0.12, 0], [0, 0, 0.5]).ball(0.022, '#ff4b3e', [-0.022, 0.165, 0], undefined, 8).box(0.05, 0.01, 0.03, '#ffb61e', [0.06, 0.092, 0.04]).build()
    case 'pill': return b.cyl(0.05, 0.05, 0.12, '#ff4b3e', [-0.05, 0.055, 0], [0, 0, Math.PI / 2]).cyl(0.05, 0.05, 0.12, '#fff4dc', [0.06, 0.055, 0], [0, 0, Math.PI / 2]).ball(0.05, '#ff4b3e', [-0.11, 0.055, 0]).ball(0.05, '#fff4dc', [0.12, 0.055, 0]).build()
    case 'steal': { b.bevel(0.15, 0.06, 0.14, 0.02, '#5a4a7a', [0, 0.035, 0.02]).bevel(0.16, 0.07, 0.07, 0.02, '#ffb61e', [0, 0.037, 0.12]).cyl(0.022, 0.024, 0.09, '#5a4a7a', [0.095, 0.035, 0.0], [0, 0, 1.1], 8); for (let i = 0; i < 4; i++) b.cyl(0.018, 0.02, 0.11, '#5a4a7a', [-0.056 + i * 0.037, 0.035, -0.09], [Math.PI / 2, 0, 0], 8); return b.build() }
    case 'phone': return b.bevel(0.11, 0.035, 0.24, 0.014, '#3a3654', [0, 0.025, 0]).box(0.08, 0.01, 0.07, '#b9f27c', [0, 0.045, -0.055]).box(0.075, 0.008, 0.08, '#8d8aa0', [0, 0.045, 0.045]).cyl(0.01, 0.01, 0.06, '#26203a', [0.035, 0.03, -0.14], [Math.PI / 2, 0, 0], 6).build()
  }
}
const shellGeo = (c: string) => new Builder().cyl(0.045, 0.045, 0.17, c, [0, 0.125, 0], undefined, 14).cyl(0.048, 0.048, 0.055, '#d9a63a', [0, 0.027, 0], undefined, 14).cyl(0.052, 0.052, 0.012, '#b9862a', [0, 0.006, 0], undefined, 14).cyl(0.03, 0.045, 0.012, '#fff4dc', [0, 0.215, 0], undefined, 14).build()

interface Person { root: THREE.Group; chair: THREE.Group; tilt: THREE.Group; hero: Hero; look: number; dead: number; cuffs: THREE.Mesh; el: HTMLElement; a: number; fall: number; jolt: number; key: string; items: THREE.Mesh[]; ikey: string }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<BuckGame> {
  const stage = new Stage(el, { maxDpr: 1.75 })
  const { scene, renderer } = stage
  stage.ambient('#1a1420', '#5a3a2a', '#c88a4a', '#2a1c20', 0.45)
  const n = ctx.players.length
  scene.background = new THREE.Color('#0d0812')
  scene.fog = new THREE.Fog('#0d0812', 9, 20)
  renderer.toneMappingExposure = 1.25
  const vc = paint({ roughness: 0.55 })
  scene.add(new THREE.HemisphereLight('#7a6aa8', '#3a1a22', 1.1))
  const lamp = new THREE.SpotLight('#ffd9a0', 88, 14, 1.02, 0.55, 1.6)
  lamp.position.set(0, 4.5, 0)
  lamp.castShadow = true
  lamp.shadow.mapSize.set(1024, 1024)
  lamp.shadow.bias = -0.002
  lamp.shadow.normalBias = 0.02
  scene.add(lamp, lamp.target)
  const rim = new THREE.PointLight('#ff3a5a', 26, 12, 1.5), rim2 = new THREE.PointLight('#3a7aff', 26, 12, 1.5)
  rim.position.set(-6, 2.6, -4); rim2.position.set(6, 2.6, 3)
  scene.add(rim, rim2)

  // Phòng
  const fl = canvasTex(512, 512, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#3a2430' : '#54343c'; g.fillRect(i * 64, j * 64, 64, 64); for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * 64 + Math.random() * 62, j * 64 + Math.random() * 62, 3, 2) } g.strokeStyle = 'rgba(0,0,0,.5)'; g.strokeRect(i * 64, j * 64, 64, 64) } }, true)
  fl.repeat.set(3, 3)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: fl, roughness: 0.5, metalness: 0.1 }))
  floor.receiveShadow = true
  scene.add(floor)
  const room = new Builder()
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const x = Math.sin(a) * 9, z = Math.cos(a) * 9; room.box(6, 6, 0.3, i % 2 ? '#4a2434' : '#432030', [x, 3, z], [0, a, 0]).box(6, 1.3, 0.42, '#2c1a28', [x, 0.65, z], [0, a, 0]).box(6, 0.12, 0.5, '#a8733f', [x, 1.35, z], [0, a, 0]) }
  // Kệ, thùng, máy hát ở nền
  for (const a of [0.6, 2.2, 3.9, 5.3]) { const x = Math.sin(a) * 8, z = Math.cos(a) * 8; for (let k = 0; k < 3; k++) { room.box(2.4, 0.1, 0.5, '#6a4326', [x, 1.9 + k * 0.75, z], [0, a, 0]); for (let j = -3; j <= 3; j++) if ((j + k) % 3) room.cyl(0.08, 0.1, 0.42, ['#3f8a68', '#c79a3a', '#8f2438', '#5a6bb0'][(j + k + 7) % 4], [x + Math.cos(a) * j * 0.3, 2.16 + k * 0.75, z - Math.sin(a) * j * 0.3], undefined, 8) } }
  scene.add(mesh(room.build(), paint({ roughness: 0.85 })))
  const sign = canvasTex(512, 128, (g) => { g.fillStyle = '#12080f'; g.fillRect(0, 0, 512, 128); g.shadowColor = '#ff3f6a'; g.shadowBlur = 22; g.fillStyle = '#ff7a96'; g.font = "800 70px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 2; i++) g.fillText(tr('VÒNG QUAY ĐẠN'), 256, 70, 480) })
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, fog: false }))
  sm.position.set(0, 4.2, -8.3)
  scene.add(sm)
  // Bàn
  const table = new Builder().cyl(TABLE + 0.12, TABLE + 0.02, 0.16, '#6a3a26', [0, TOP - 0.1, 0], undefined, 56).add(new THREE.TorusGeometry(TABLE + 0.07, 0.085, 10, 72), '#8a5030', { at: [0, TOP - 0.03, 0], rot: [Math.PI / 2, 0, 0] }).cyl(0.42, 0.7, 0.9, '#4a2a20', [0, 0.45, 0], undefined, 18)
  scene.add(mesh(table.build(), vc))
  const felt = canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#23694f'; g.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 16000; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2) }
    g.strokeStyle = 'rgba(255,220,150,.55)'; g.lineWidth = 6
    for (const r of [470, 250]) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke() }
    ctx.players.forEach((p, i) => { const a = (i / n) * Math.PI * 2; g.save(); g.translate(512 + Math.sin(a) * 372, 512 + Math.cos(a) * 372); g.rotate(-a); g.strokeStyle = p.color; g.lineWidth = 7; g.beginPath(); g.roundRect(n > 5 ? -96 : -130, -68, n > 5 ? 192 : 260, 136, 20); g.stroke(); g.restore() })
  })
  const fm = new THREE.Mesh(new THREE.CircleGeometry(TABLE, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.95 }))
  fm.position.y = TOP - 0.015
  fm.receiveShadow = true
  scene.add(fm)
  const shade = new THREE.Group()
  shade.add(mesh(new Builder().cone(0.75, 0.5, '#2f6b52', [0, 0.1, 0], undefined, 28).cyl(0.02, 0.02, 3, '#1b1530', [0, 1.8, 0], undefined, 6).build(), paint({ side: THREE.DoubleSide }), false), new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false })))
  shade.position.y = 4.35
  scene.add(shade)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.5, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  cone.position.y = 2.6
  scene.add(cone)

  const hud = document.createElement('div')
  hud.className = 'b-hud'
  hud.innerHTML = '<div class="b-red"></div><div class="b-flash"></div><div class="b-main"></div><div class="b-timer"><i></i></div><div class="b-shells"></div>'
  stage.hud.append(hud)
  const q = (s: string) => hud.querySelector<HTMLElement>(s)!
  const [main, shellsEl, flashEl, redEl, timer] = [q('.b-main'), q('.b-shells'), q('.b-flash'), q('.b-red'), q('.b-timer')]
  const layout = () => hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 9, 34)))
  layout()

  // Người ngồi quanh bàn
  const itemG = Object.fromEntries((Object.keys(ITEMS) as Item[]).map((k) => [k, itemGeo(k)])) as Record<Item, THREE.BufferGeometry>
  const seats: Person[] = ctx.players.map((p, i) => {
    const a = (i / n) * Math.PI * 2
    const root = new THREE.Group()
    root.position.set(Math.sin(a) * SEAT, 0, Math.cos(a) * SEAT)
    root.rotation.y = a + Math.PI
    const chair = new THREE.Group(), cm = mesh(new Builder().bevel(0.9, 0.14, 0.8, 0.05, '#5a2a2e', [0, 0.62, -0.05]).bevel(0.9, 1.1, 0.14, 0.05, '#6a3236', [0, 1.2, -0.48], [-0.08, 0, 0]).cyl(0.06, 0.06, 0.6, '#2c1a28', [0, 0.3, 0]).cyl(0.4, 0.45, 0.06, '#2c1a28', [0, 0.03, 0]).build(), vc)
    // Cả ghế lẫn người lật quanh mép sau chân ghế
    chair.position.z = -BACK; cm.position.z = BACK; chair.add(cm)
    const tilt = new THREE.Group(), hero = new Hero(p.slot, p.color)
    tilt.position.z = -BACK; hero.root.position.set(0, 0.63, BACK); hero.root.scale.setScalar(1.22); tilt.add(hero.root)
    const cuffs = mesh(itemG.cuffs, vc)
    cuffs.scale.setScalar(1.6)
    cuffs.position.set(0, 1.02, 0.62 + BACK)
    cuffs.visible = false
    tilt.add(cuffs)
    root.add(chair, tilt)
    scene.add(root)
    const e = document.createElement('div')
    e.className = 'b-seat'
    hud.append(e)
    return { root, chair, tilt, hero, look: 0, dead: -1, cuffs, el: e, a, fall: 0, jolt: 0, key: '', items: [], ikey: '' }
  })

  const gun = new THREE.Group()
  const gm = mesh(parts.shotgun, vc)
  gm.scale.setScalar(1.15)
  gun.add(gm)
  scene.add(gun)
  const gunLook = new THREE.Object3D()
  const shG = { live: shellGeo(RED), blank: shellGeo(BLUE) }
  const shells: { m: THREE.Mesh; v: THREE.Vector3; spin: number; fly: boolean; t: number }[] = []
  const prop = new THREE.Group()
  scene.add(prop)
  const fx = new Particles(700)
  scene.add(fx.points)
  const muzzle = new THREE.PointLight('#ffd27a', 0, 10, 1.4)
  scene.add(muzzle)

  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 60)
  const cp = new THREE.Vector3(0, 6, 7), cl = new THREE.Vector3(0, 1, 0)
  const wp = new THREE.Vector3(), wl = new THREE.Vector3(), V = new THREE.Vector3()
  const evs = new EventReader()
  const name = new Map(ctx.players.map((p) => [p.id, p]))
  const nm = (id: string) => name.get(id)?.name ?? ''
  let time = 0, shake = 0, white = 0, red = 0, lastPhase = '', loadKey = -1, sway = 0, heart = 0, lastMain = '', cinT = 0
  playMusic('tense')

  const clearShells = () => { for (const s of shells) scene.remove(s.m); shells.length = 0 }
  const eject = (live: boolean, from: THREE.Vector3) => { const m = mesh(live ? shG.live : shG.blank, vc); m.position.copy(from); m.scale.setScalar(1.2); scene.add(m); shells.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 2.6, (Math.random() - 0.5) * 1.5), spin: 9, fly: true, t: 0 }) }

  return {
    render(s, dt) {
      time += dt
      const me = seats[s.turn]
      const headOf = (i: number, y = 1.72) => V.set(Math.sin(seats[i].a) * SEAT, y, Math.cos(seats[i].a) * SEAT).clone()
      evs.read(s.ev, (e) => {
        const bi = ctx.players.findIndex((p) => p.id === e.b)
        switch (e.k) {
          case 'bang': {
            sfx('shotgun', 1.2); white = 1; shake = 0.4; red = 0.8
            muzzle.position.copy(gun.position).setY(1.7); muzzle.intensity = 220
            const h = headOf(bi, 1.35)
            fx.boom(h.x, h.y, h.z, 0.35)
            // Trúng đạn thì bung bông và sao, không máu me
            fx.emit({ x: h.x, y: h.y, z: h.z, n: 26, spread: 3, vy: 2, color: '#fff4dc', size: 0.2, life: 1.1, gravity: 3 })
            fx.emit({ x: h.x, y: h.y, z: h.z, n: 14, spread: 3.4, vy: 2, color: name.get(e.b)!.color, size: 0.16, life: 1, gravity: 5 })
            seats[bi].jolt = 1
            setTimeout(() => { sfx('rack'); eject(true, gun.position) }, 900)
            break
          }
          case 'click': sfx('empty', 1.3); setTimeout(() => { sfx('rack'); eject(false, gun.position) }, 700); break
          case 'aim': sfx('rack', 0.6); break
          case 'deal': sfx('dish'); break
          case 'skip': sfx('lock'); sfx('empty'); break
          case 'win': sfx('win'); playMusic(null); break
          case 'item': {
            const it = e.b as Item
            sfx(({ glass: 'glass', patch: 'heal', soda: 'rack', saw: 'saw', cuffs: 'shell', flip: 'zap', phone: 'tick', pill: s.luck ? 'heal' : 'down', steal: 'item' } as const)[it])
            prop.clear()
            const m = mesh(itemG[it], vc)
            m.scale.setScalar(2.4)
            prop.add(m)
            if (it === 'pill') { const h = headOf(s.turn, 1.5); fx.emit({ x: h.x, y: h.y, z: h.z, n: 24, spread: 2, vy: 2, color: s.luck ? '#7af08a' : '#9a7ad0', size: 0.2, life: 1, glow: 0.7 }); if (!s.luck) seats[s.turn].jolt = 0.7 }
            if (it === 'soda') setTimeout(() => eject(s.result === 'live', gun.position), 600)
          }
        }
      })
      if (s.phase !== lastPhase) { cinT = 0; lastPhase = s.phase }
      cinT += dt

      // Đạn bày lên bàn lúc nạp, rồi chui vào súng
      if (s.phase === 'load' && loadKey !== s.round) {
        loadKey = s.round
        clearShells()
        s.show.forEach((l, i) => { const m = mesh(l ? shG.live : shG.blank, vc); m.scale.setScalar(1.7); m.position.set((i - (s.show.length - 1) / 2) * 0.24, TOP + 2, 0.42); m.visible = false; scene.add(m); shells.push({ m, v: new THREE.Vector3(), spin: 0, fly: false, t: -0.5 - i * 0.18 }) })
      }
      const gather = 3.4 + s.show.length * 0.18
      for (let i = shells.length - 1; i >= 0; i--) {
        const h = shells[i]
        h.t += dt
        if (h.fly) {
          h.v.y -= 9.8 * dt
          h.m.position.addScaledVector(h.v, dt)
          h.m.rotation.x += h.spin * dt; h.m.rotation.z += h.spin * 0.7 * dt
          const g = Math.hypot(h.m.position.x, h.m.position.z) < TABLE ? TOP + 0.05 : 0.05
          if (h.m.position.y < g && h.v.y < 0) { if (h.v.y < -1) sfx('shell', 0.7); h.m.position.y = g; h.v.multiplyScalar(0.4); h.v.y = Math.abs(h.v.y); h.spin *= 0.4 }
          if (h.t > 7) { scene.remove(h.m); shells.splice(i, 1) }
        } else if (h.t > 0) {
          if (!h.m.visible) { h.m.visible = true; sfx('shell') }
          if (s.phase === 'load' && s.t < gather) h.m.position.y = damp(h.m.position.y, TOP, 12, dt)
          else { h.m.position.lerp(V.set(0, TOP + 0.25, -0.1), 1 - Math.exp(-7 * dt)); h.m.scale.multiplyScalar(Math.exp(-3 * dt)); if (h.m.scale.x < 0.35) { scene.remove(h.m); shells.splice(i, 1); sfx('shell', 0.6) } }
        }
      }

      // Súng: nằm bàn, hoặc trên tay người đang chĩa
      const aiming = s.phase === 'aim' || (s.phase === 'shot' && s.t < 0.8)
      if (aiming && s.target >= 0) {
        const from = headOf(s.turn, 1.42), to = headOf(s.target, 1.62)
        if (s.target === s.turn) { const o = V.set(Math.sin(me.a), 0, Math.cos(me.a)); wp.copy(from).addScaledVector(o, -2.35).setY(TOP + 0.24) } else { V.copy(to).sub(from).setY(0).normalize(); wp.copy(from).addScaledVector(V, 0.62) }
        if (s.phase === 'shot' && s.result === 'live') wp.addScaledVector(V.copy(to).sub(wp).normalize(), -0.22 * Math.exp(-s.t * 6))
        gun.position.lerp(wp, 1 - Math.exp(-9 * dt))
        gunLook.position.copy(gun.position)
        gunLook.lookAt(to)
      } else {
        const idle = s.phase === 'turn' || s.phase === 'use'
        gun.position.lerp(wp.set(idle ? Math.sin(me.a) * 0.35 : 0, TOP + 0.06 + (s.phase === 'use' && s.item === 'soda' ? 0.5 : 0), idle ? Math.cos(me.a) * 0.35 : -0.2), 1 - Math.exp(-6 * dt))
        gunLook.rotation.set(0, (idle ? me.a : 0) + Math.PI / 2, 0)
        gunLook.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2))
      }
      gun.quaternion.slerp(gunLook.quaternion, 1 - Math.exp(-9 * dt))

      seats.forEach((o, i) => {
        const st = s.seats[i]
        o.jolt = damp(o.jolt, 0, 4, dt)
        if (st.alive) { o.dead = -1; o.fall = 0; const a = -Math.max(0, Math.sin(o.jolt * 3.1)) * 0.3 * o.jolt; o.chair.rotation.set(a, 0, 0); o.tilt.rotation.set(a, 0, 0); o.tilt.position.set(0, 0, -BACK); o.chair.position.set(0, 0, -BACK) }
        else {
          // Gục: bật ngửa, ghế đổ ra sau, đập sàn, nảy nhẹ rồi nằm im
          const was = o.dead; o.dead = was < 0 ? 0 : was + dt; const d = o.dead, F = 0.62, k = clamp(d / F, 0, 1), q = Math.max(0, d - F), bounce = Math.exp(-q * 5) * Math.abs(Math.sin(q * 11)) * (q > 0 ? 1 : 0), slide = 1 - Math.exp(-q * 4.5)
          o.fall = k; const ang = (-Math.PI / 2) * (0.12 * Math.sqrt(k) + 0.88 * k * k * k)
          o.chair.rotation.set(ang + bounce * 0.24, 0, slide * 0.42); o.chair.position.set(slide * -0.55, bounce * 0.07 + slide * 0.12, -BACK + slide * 0.12)
          o.tilt.rotation.set(ang + bounce * 0.12, -slide * 0.3, 0); o.tilt.position.set(slide * 0.3, bounce * 0.24 - slide * 0.15, -BACK - slide * 1.05)
          if (was < F && d >= F) { sfx('wood', 1.1); sfx('hit', 1); sfx('land', 1); shake = Math.max(shake, 0.32); const c = Math.cos(o.a), z = Math.sin(o.a); fx.emit({ x: o.root.position.x + z * 1.3, y: 0.15, z: o.root.position.z + c * 1.3, n: 26, spread: 2.8, vy: 1.1, color: '#cbb59c', size: 0.34, grow: 1.2, life: 0.9, gravity: 1 }) }
        }
        // Ai cũng nhìn về nơi đang có chuyện
        const f = s.phase === 'load' || s.phase === 'deal' ? null : aiming ? (i === s.turn ? s.target : i === s.target ? s.turn : s.target) : s.turn
        let ly = 0
        if (f !== null && f >= 0 && f !== i) { const t = headOf(f); ly = Math.atan2(t.x - o.root.position.x, t.z - o.root.position.z) - o.root.rotation.y }
        o.look = lerpAngle(o.look, clamp(Math.atan2(Math.sin(ly), Math.cos(ly)), -1.1, 1.1), 1 - Math.exp(-5 * dt))
        const hold = aiming && i === s.turn && s.target !== i
        const T = POSES.table(time + i * 2), aimed = aiming && s.target === i, self = aimed && s.turn === i, won = s.phase === 'over'
        if (!st.alive) o.hero.set(o.dead < 0.95 ? POSES.flail(o.dead * 1.6) : { ...POSES.limp(), rl: [-0.1 - Math.max(0, 1.7 - o.dead) * 0.9, 0.3, 0.15] }, dt, o.dead < 0.95 ? 22 : 7)
        else if (o.jolt > 0.12) o.hero.set({ ...T, b: [-0.3 * o.jolt, 0.3 * o.jolt, 0, -0.34], h: [0.35, Math.sin(time * 16) * 0.3 * o.jolt, 0], l: [-1.7, -0.1, -1.6], r: [-0.4, 1.2 * o.jolt, -0.6] }, dt, 20)
        else o.hero.set(won ? { ...T, ...{ l: POSES.cheer(time).l, r: POSES.cheer(time).r }, h: [-0.1, 0, 0] } : hold ? { ...T, b: [0.1, clamp(ly, -1, 1) * 0.6, 0, -0.34], h: [0, clamp(ly, -1, 1) * 0.4, 0], r: [-1.35, -clamp(ly, -1, 1) * 0.4 + 0.05, -0.2], l: [-1.4, clamp(ly, -1, 1) * 0.4 - 0.35, -0.4] } : self ? { ...T, b: [-0.05, 0, 0, -0.34], h: [-0.12 + Math.sin(time * 22) * 0.02, 0, 0], l: [-1.25, -0.25, -0.5], r: [-1.25, -0.25, -0.5] } : aimed ? { ...T, b: [-0.16, 0, Math.sin(time * 26) * 0.012, -0.34], h: [0.05, o.look, 0], l: [-1.5, 0.75, -1.5], r: [-1.5, 0.75, -1.5] } : { ...T, h: [s.phase === 'load' ? 0.3 : 0.08, o.look, 0], ...(st.cuffed && { l: [-1.05, -0.32, -0.55], r: [-1.05, -0.32, -0.55] }) }, dt, 9)
        o.cuffs.visible = st.cuffed && st.alive
        const ik = st.items.join()
        if (ik !== o.ikey) {
          o.ikey = ik
          o.items.forEach((m) => scene.remove(m))
          const inward = 1.56, wide = n > 5 ? 0.23 : 0.3
          o.items = st.items.map((it, k) => { const m = mesh(itemG[it], vc); m.scale.setScalar(n > 5 ? 0.95 : 1.15); const off = ((k % 3) - 1) * wide, r = inward + (k < 3 ? 0.13 : -0.16); m.position.set(Math.sin(o.a) * r + Math.cos(o.a) * off, TOP - 0.01, Math.cos(o.a) * r - Math.sin(o.a) * off); m.rotation.y = o.a + k * 0.4; scene.add(m); return m })
        }
      })
      prop.visible = s.phase === 'use'
      if (prop.visible) { const h = headOf(s.turn, 1.75 + Math.sin(time * 3) * 0.05); prop.position.set(h.x * 0.62, h.y, h.z * 0.62); prop.rotation.set(0.6, time * 2.5, 0) }

      // Máy quay
      sway += dt
      const slow = Math.sin(sway * 0.13)
      let k = 2.2
      if (s.phase === 'load' && s.t > 0.4) { wp.set(slow * 0.5, 2.75, 3.4); wl.set(0, TOP + 0.1, 0.1) }
      else if (aiming && s.target >= 0) {
        k = 4
        const a = headOf(s.turn, 1.6), b = headOf(s.target, 1.6)
        if (s.target === s.turn) { const c = seats[s.turn].a; wp.set(Math.sin(c + 0.9) * -0.5, 2.05, Math.cos(c + 0.9) * -0.5); wl.copy(a).setY(1.4) }
        else { V.copy(b).sub(a); const L = V.length(); V.normalize(); wp.copy(a).addScaledVector(V, -1.75).add(new THREE.Vector3(-V.z, 0, V.x).multiplyScalar(2.15)).setY(2.65); wl.copy(a).addScaledVector(V, L * 0.8).setY(1.45) }
        wp.multiplyScalar(1 - clamp(s.t, 0, 2) * 0.012)
      } else if (s.phase === 'shot') { const o = seats[s.target], b = headOf(s.target, 1.5), q = o.dead < 0 ? 0 : clamp((o.dead - 0.15) / 0.8, 0, 1); wp.set(b.x * (0.05 + q * 0.42) + slow + Math.cos(o.a) * q * 1.5, 2.5 + q * 0.5, b.z * (0.05 + q * 0.42) - Math.sin(o.a) * q * 1.5); wl.copy(b).multiplyScalar(1 + q * 0.58).setY(1.5 - q * 1.2); k = 3 + q * 2 }
      else if (s.phase === 'over') { const w = s.seats.findIndex((x) => x.alive); const b = headOf(Math.max(w, 0), 1.55); wp.set(Math.sin(seats[Math.max(w, 0)].a + time * 0.2) * 0.4, 1.9, Math.cos(seats[Math.max(w, 0)].a + time * 0.2) * 0.4); wl.copy(b) }
      else {
        // Đứng đối diện người đang tới lượt để thấy mặt và đồ của họ
        const c = me.a + Math.PI + slow * 0.25
        wp.set(Math.sin(c) * 5.3, 4.5, Math.cos(c) * 5.3); wl.set(Math.sin(me.a) * 0.55, 1.05, Math.cos(me.a) * 0.55)
        k = 1.6
      }
      cp.lerp(wp, 1 - Math.exp(-k * dt)); cl.lerp(wl, 1 - Math.exp(-k * 1.3 * dt))
      shake = Math.max(0, shake - dt * 0.9)
      cam.position.copy(cp).add(V.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0))
      cam.lookAt(cl)
      cam.aspect = stage.W / stage.H
      cam.updateMatrixWorld()
      // Người ngồi chắn trước ống kính thì ẩn đi
      seats.forEach((o, i) => { const d = Math.hypot(o.root.position.x - cam.position.x, o.root.position.z - cam.position.z); o.root.visible = d > 1.25 || (aiming && i === s.turn && d > 0.9) })
      shade.rotation.z = Math.sin(time * 0.9) * 0.05
      lamp.target.position.set(Math.sin(time * 0.9) * 0.15, 0, 0)
      lamp.intensity = (aiming ? 95 : 150) * (Math.random() < 0.004 ? 0.4 : 1)
      muzzle.intensity = damp(muzzle.intensity, 0, 12, dt)
      fx.update(dt)
      if (s.phase === 'aim' && (heart -= dt) <= 0) { heart = 0.75; sfx('heart') }

      // HUD
      white = Math.max(0, white - dt * 4); red = Math.max(0, red - dt * 0.6)
      flashEl.style.opacity = String(white * 0.85); redEl.style.opacity = String(red)
      const T = nm(ctx.players[s.turn].id), G = s.target >= 0 ? nm(ctx.players[s.target].id) : ''
      const self = s.target === s.turn
      const parts2: [string, string] = s.phase === 'load' && s.round === 1 && onLadder(ctx.options) ? [tr(placeOf(ctx.options)), tr(TABLES[tableNo(ctx.options) - 1].note)] : s.phase === 'load' ? [tr('Nạp đạn'), tr('Nhớ kỹ, thứ tự trong súng đã xáo')] : s.phase === 'deal' ? [tr('Nhận đồ nghề'), tr('Xem trên điện thoại')] : s.phase === 'turn' ? [tr('Lượt của {0}', T), tr('Còn {0} viên', s.left)]
        : s.phase === 'use' ? [tr('{0} dùng {1}', T, s.item ? tr(ITEMS[s.item].name) : ''), s.item === 'cuffs' ? tr('{0} mất lượt kế tiếp', G) : s.item === 'pill' ? tr(s.luck ? 'May quá, hồi 2 mạng' : 'Xui rồi, mất 1 mạng') : s.item === 'steal' ? tr('{0} mất một món đồ', G) : s.item === 'soda' ? tr(s.result === 'live' ? 'Bỏ ra một viên đạn thật' : 'Bỏ ra một viên đạn giả') : s.item ? tr(ITEMS[s.item].use) : '']
        : s.phase === 'aim' ? [self ? tr('{0} chĩa vào chính mình', T) : tr('{0} nhắm {1}', T, G), s.saw ? tr('Súng đã cưa, sát thương gấp đôi') : ''] : s.phase === 'shot' ? (s.result === 'live' ? [tr('ĐẠN THẬT!'), tr('{0} mất {1} mạng', G, s.saw ? 2 : 1)] : [tr('Cạch… đạn giả'), self ? tr('{0} được đi tiếp', T) : '']) : [tr('{0} thắng!', nm(s.seats.find((x) => x.alive)?.id ?? '')), '']
      const key = parts2.join('|')
      if (key !== lastMain) { lastMain = key; main.textContent = parts2[0]; const sm2 = document.createElement('small'); sm2.textContent = parts2[1]; main.append(sm2) }
      timer.style.visibility = s.phase === 'turn' ? 'visible' : 'hidden'
      ;(timer.firstElementChild as HTMLElement).style.width = (s.time / (Number(ctx.options.time) || 30)) * 100 + '%'
      const sk = s.phase === 'load' && s.t > 0.6 ? `<span><i style="--c:${RED}"></i>${tr('{0} đạn thật', s.live)}</span><span><i style="--c:${BLUE}"></i>${tr('{0} đạn giả', s.blank)}</span>` : ''
      if (shellsEl.innerHTML.length !== sk.length || !sk) shellsEl.innerHTML = sk
      seats.forEach((o, i) => {
        const st = s.seats[i]
        if (ctx.options.mode === 'team' || ctx.options.mode === 'ladder') o.el.style.setProperty('--team', st.team ? '#2f8cff' : '#ff4b3e')
        const kk = [st.hp, st.cuffed, st.alive, s.turn === i, getLang()].join()
        if (kk !== o.key) { o.key = kk; o.el.className = `b-seat ${s.turn === i ? 'on' : ''} ${st.alive ? '' : 'dead'}`; o.el.innerHTML = `<b></b><span class="hp">${Array.from({ length: s.maxHp }, (_, j) => `<i class="${j < st.hp ? '' : 'off'}"></i>`).join('')}</span>${st.cuffed ? `<em>${tr('bị còng')}</em>` : ''}`; o.el.querySelector('b')!.textContent = ctx.players[i].name }
        V.copy(o.root.position).setY(2.72 - o.fall * 1.5).project(cam)
        const on = V.z < 1 && Math.abs(V.x) < 1.1 && o.root.visible && s.phase !== 'load'
        o.el.style.opacity = on ? '' : '0'
        o.el.style.left = ((V.x + 1) / 2) * stage.W + 'px'
        o.el.style.top = clamp(((1 - V.y) / 2) * stage.H, stage.H * 0.27, stage.H) + 'px'
      })
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); stage.dispose() },
  }
}
