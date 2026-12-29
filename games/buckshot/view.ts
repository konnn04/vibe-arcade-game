import { clamp, damp, EventReader, getLang, lerpAngle, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Bandages, Monitor, Builder, canvasTex, Hero, mesh, paint, Particles, POSES, Stage, WRAPS } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { onLadder, placeOf, tableNo } from '@arcade/sdk'
import { TABLES, delivery } from './sim'
import { ease, ACTS, BLUE, Cuffs, face, type Frame, Gun, HIT, itemMesh, RED, shell, Tools, TOP, v3 } from './acts'
import { ITEMS, type BuckGame, type Item } from './sim'

const TABLE = 2.15, SEAT = 2.86
/** Mép sau chân ghế, trục để ghế lật ngửa. */
const BACK = 0.44

interface Person { root: THREE.Group; chair: THREE.Group; tilt: THREE.Group; hero: Hero; mon: Monitor; look: number; dead: number; cuffs: Cuffs; wraps: Bandages; worn: number; hp: number; live: boolean; flinch: number; hop: number; el: HTMLElement; a: number; fall: number; jolt: number; key: string; items: THREE.Object3D[]; ikey: string }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<BuckGame> {
  const stage = new Stage(el, { maxDpr: 1.75 })
  stage.fit = 1.6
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
  // Máy chia đồ dưới mặt bàn. Vành đồng đứng yên, đầu phát nâng lên rồi thu về.
  const baseRing = mesh(new Builder().cyl(0.42, 0.42, 0.022, '#b57c3b', [0, TOP - 0.015, 0], undefined, 32)
    .cyl(0.39, 0.39, 0.023, '#30282c', [0, TOP - 0.012, 0], undefined, 32).build(), paint())
  const drum = new Builder().cyl(0.34, 0.34, 0.36, '#204648', [0, 0.18, 0], undefined, 32)
    .cyl(0.35, 0.35, 0.05, '#d9a457', [0, 0.36, 0], undefined, 32)
    .cyl(0.28, 0.28, 0.04, '#68483c', [0, 0.4, 0], undefined, 32)
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n
    const pos = (r: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r]
    drum.box(0.22, 0.18, 0.035, '#140f19', pos(0.34, 0.18), [0, a, 0])
      .box(0.2, 0.025, 0.08, '#fbb449', pos(0.36, 0.08), [0, a, 0])
  }
  const feeder = mesh(drum.build(), paint())
  scene.add(baseRing, feeder)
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
    const cuffs = new Cuffs()
    cuffs.root.visible = false
    scene.add(cuffs.root)
    root.add(chair, tilt)
    scene.add(root)
    const e = document.createElement('div')
    e.className = 'b-seat'
    hud.append(e)
    root.updateWorldMatrix(true, false)
    const mon = new Monitor(p.color); mon.root.scale.setScalar(n > 6 ? 0.64 : 0.74); mon.root.position.copy(root.localToWorld(v3(n > 6 ? 0.68 : 0.82, TOP, 1.22))); scene.add(mon.root)
    return { root, chair, tilt, hero, mon, look: 0, dead: -1, cuffs, wraps: new Bandages(hero), worn: 0, hp: 9, live: true, flinch: 0, hop: 0, el: e, a, fall: 0, jolt: 0, key: '', items: [], ikey: '' }
  })

  const gun = new Gun(), arms = gun.root
  scene.add(arms)
  const gunLook = new THREE.Object3D(), tools = new Tools()
  scene.add(tools.root)
  /** Đồ rơi tự do: vỏ đạn, khúc nòng, còng tuột, băng cũ. */
  const junk: { m: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; t: number; snd: string; low: number }[] = []
  const shells: { m: THREE.Object3D; t: number; i: number }[] = []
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
  let time = 0, shake = 0, white = 0, red = 0, lastPhase = '', loadKey = -1, sway = 0, heart = 0, lastMain = '', cinT = 0, useT = 0, useN = -1, feed = -1, frame: Frame | null = null, hold = 0, cutA = false
  playMusic('tense')

  const done = new Set<number>()
  const clearShells = () => { for (const s of shells) scene.remove(s.m); shells.length = 0 }
  const toss = (m: THREE.Object3D, p: THREE.Vector3, v: THREE.Vector3, snd: string, spin = 9, low = 0.03) => { m.position.copy(p); scene.add(m); junk.push({ m, v, w: v3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, spin), t: 0, snd, low }) }
  const eject = (live: boolean) => { arms.updateWorldMatrix(true, false); const m = shell(live); m.scale.setScalar(1.35); m.quaternion.copy(arms.quaternion); const p = arms.localToWorld(v3(0.05, 0.07, 0.13)); toss(m, p, arms.localToWorld(v3(0.05 + 0.9, 0.07 + 0.2, 0.05)).sub(p).multiplyScalar(1.5).add(v3(0, 2.4, 0)), 'shell', 14); fx.emit({ x: p.x, y: p.y, z: p.z, n: 6, spread: 0.5, vy: 0.6, color: '#b9b4c4', size: 0.12, grow: 0.5, life: 0.6 }) }

  let winding = -1, sawn = false
  /** Điểm nắm trên súng, quy về hệ của ghế, cho các cảnh dùng đồ. */
  const local = new Gun(); const gunLocal = (o: Person) => { const q = o.root.quaternion.clone().invert(); local.root.position.copy(o.root.worldToLocal(arms.position.clone())); local.root.quaternion.copy(q.multiply(arms.quaternion)); local.pump.position.copy(gun.pump.position); local.rack = (l) => gun.rack(l); return local }
  const jobs: [number, () => void][] = [], later = (t: number, f: () => void) => jobs.push([time + t, f])
  return {
    render(s, dt) {
      time += dt
      for (let i = jobs.length - 1; i >= 0; i--) if (time >= jobs[i][0]) { const [, f] = jobs.splice(i, 1)[0]; f() }
      const me = seats[s.turn]
      const headOf = (i: number, y = 1.72) => V.set(Math.sin(seats[i].a) * SEAT, y, Math.cos(seats[i].a) * SEAT).clone()
      evs.read(s.ev, (e) => {
        const bi = ctx.players.findIndex((p) => p.id === e.b)
        switch (e.k) {
          case 'bang': {
            sfx('shotgun', 1.2); white = 1; shake = 0.4; red = 0.8
            muzzle.position.copy(arms.position).setY(1.7); muzzle.intensity = 220
            const h = headOf(bi, 1.35)
            fx.boom(h.x, h.y, h.z, 0.35)
            // Trúng đạn thì bung bông và sao, không máu me
            fx.emit({ x: h.x, y: h.y, z: h.z, n: 26, spread: 3, vy: 2, color: '#fff4dc', size: 0.2, life: 1.1, gravity: 3 })
            fx.emit({ x: h.x, y: h.y, z: h.z, n: 14, spread: 3.4, vy: 2, color: name.get(e.b)!.color, size: 0.16, life: 1, gravity: 5 })
            seats[bi].jolt = 1
            seats.forEach((o, i) => { if (i !== bi) o.flinch = 1 }); later(0.95, () => { gun.rack(); eject(true) })
            break
          }
          case 'click': sfx('empty', 1.3); later(0.75, () => { gun.rack(); eject(false) }); break
          case 'aim': later(0.45, () => sfx('cock', 0.8)); break
          case 'deal': sfx('dish'); break
          case 'skip': { const o = seats[ctx.players.findIndex((p) => p.id === e.a)]; if (o) { sfx('cuff'); sfx('metal', 0.6); o.flinch = 0; for (const r of o.cuffs.rings) { const m = r.clone(); toss(m, o.cuffs.root.localToWorld(r.position.clone()), v3((Math.random() - 0.5) * 1.6, 1.8, (Math.random() - 0.5) * 1.6), 'metal', 8) } } break }
          case 'win': sfx('win'); playMusic(null); break
          case 'item': useN++; useT = 0; done.clear(); break
        }
      })
      if (s.phase !== lastPhase) { cinT = 0; if (s.phase === 'use' && useN < 0) { useN = 0; useT = s.t }; lastPhase = s.phase }
      cinT += dt

      // Đạn bày lên bàn lúc nạp, rồi chui vào súng
      if (s.phase === 'load' && loadKey !== s.round) {
        loadKey = s.round
        clearShells()
        s.show.forEach((l, i) => { const m = shell(l); m.scale.setScalar(2.4); m.position.set(0, TOP + 0.08, 0.28); m.visible = false; scene.add(m); shells.push({ m, i, t: -0.5 - i * 0.18 }) })
        feed = -1
      }
      const dealing = s.phase === 'deal' && s.seats.some(q => q.dealt > 0)
      const G = 2.5 + s.show.length * 0.18, meW = (p: THREE.Vector3) => me.root.localToWorld(p)
      me.root.updateWorldMatrix(true, false)
      // Người tới lượt gom đạn, nhét từng viên vào súng
      const slot = 0.26, F = G + 0.65, now = s.phase === 'load' ? s.t : 99, fi = Math.floor((now - F) / slot), n0 = s.show.length
      const lift = s.phase === 'load' ? ease(0, 0.42, now) * (1 - ease(G - 0.6, G, now)) :
        dealing ? ease(0, 0.3, s.t) * (1 - ease(1.91, 2.4, s.t)) : 0
      feeder.position.y = TOP - 0.43 * (1 - lift)
      feeder.visible = lift > 0
      for (let i = shells.length - 1; i >= 0; i--) {
        const h = shells[i]
        h.t = now - 0.5 - h.i * 0.18
        if (h.t <= 0) continue
        if (!h.m.visible) { h.m.visible = true; sfx('shell') }
        if (now < G) {
          const u = ease(0, 0.5, h.t)
          h.m.position.set((h.i - (n0 - 1) / 2) * 0.24 * u, TOP + (1 - u) * (0.1 + 0.54 * u), 0.3 + 0.42 * u)
          h.m.scale.setScalar(1 + 1.4 * u)
        }
        else if (fi < h.i) { const p = meW(v3(-0.42 + (h.i % 4) * 0.085, TOP, 0.92 + Math.floor(h.i / 4) * 0.1)), k = 1 - Math.exp(-9 * dt); h.m.position.lerp(p, k); h.m.scale.setScalar(damp(h.m.scale.x, 1.35, 9, dt)) }
        else {
          const k = clamp((now - F - h.i * slot) / (slot * 0.85), 0, 1), port = arms.localToWorld(v3(0, 0.0, 0.17 + 0.05 * k)); h.m.position.lerp(port, k * k); h.m.quaternion.slerp(arms.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), Math.PI / 2)), k)
          if (k >= 1) { scene.remove(h.m); shells.splice(i, 1); sfx('insert', 0.9); hold = 0.12 }
        }
      }
      if (s.phase === 'load' && fi >= n0 && feed !== s.round) { feed = s.round; later(0.12, () => gun.rack(1.1)) }
      for (let i = junk.length - 1; i >= 0; i--) {
        const h = junk[i]; h.t += dt; h.v.y -= 9.8 * dt; h.m.position.addScaledVector(h.v, dt); h.m.rotation.x += h.w.x * dt; h.m.rotation.y += h.w.y * dt; h.m.rotation.z += h.w.z * dt
        const g = (Math.hypot(h.m.position.x, h.m.position.z) < TABLE + 0.1 ? TOP : 0) + h.low
        if (h.m.position.y < g && h.v.y < 0 && h.m.position.y > g - 0.5) { if (h.v.y < -1) sfx(h.snd, 0.7); h.m.position.y = g; h.v.multiplyScalar(0.42); h.v.y = Math.abs(h.v.y); h.w.multiplyScalar(0.45); if (h.v.y < 0.35) { h.v.set(h.v.x * 0.5, 0, h.v.z * 0.5); h.w.set(0, 0, 0) } }
        if (h.t > 7) { scene.remove(h.m); junk.splice(i, 1) }
      }

      // Súng: nằm bàn, trên tay người nạp, người dùng đồ hay người đang chĩa
      const aiming = s.phase === 'aim' || (s.phase === 'shot' && s.t < (s.result === 'live' ? 1.7 : 1.4)), using = s.phase === 'use' && !!s.item
      frame = null
      if (using) {
        useT += dt; useT = Math.abs(useT - s.t) > 0.5 ? s.t : useT; const id = useN, foe = s.target >= 0 ? me.root.worldToLocal(headOf(s.target, 1.35)) : v3(0, 1.3, 3)
        if (s.target >= 0) foe.sub(v3(0, 0, 0).copy(foe).setY(0).normalize().multiplyScalar(0.5)).setY(1.35)
        tools.root.position.copy(me.root.position); tools.root.rotation.copy(me.root.rotation)
        const got = s.item === 'steal' ? (s.seats[s.turn].items.at(-1) ?? null) : null
        frame = ACTS[s.item!]({ t: useT, dt, tool: tools, gun: gunLocal(me), fx, world: (p) => me.root.localToWorld(p.clone()), luck: s.luck, got, foe, once: (t, f) => { const k = id * 100 + t; if (useT >= t && !done.has(k)) { done.add(k); if (useT < t + 0.6) f() } }, wind: (k) => (winding = k), eject: () => later(0.12, () => eject(s.result === 'live')), dropTip: () => { sawn = true; arms.updateWorldMatrix(true, false); const m = gun.tip.clone(); m.visible = true; m.quaternion.copy(arms.quaternion); toss(m, arms.localToWorld(v3(0, 0.076, 0.64)), v3(0, 0.6, 0).add(arms.localToWorld(v3(0, 0, 1)).sub(arms.position).multiplyScalar(0.7)), 'metal', 3, 0.03) } })
      } else tools.show()
      if (!using) winding = -1
      sawn = using && s.item === 'saw' ? sawn && useT > 3 : s.saw
      gun.tip.visible = !sawn; gun.cut.visible = sawn
      let snap = 9
      if (frame?.gun) { wp.copy(meW(frame.gun.p)); face(gunLook, frame.gun.f, frame.gun.up); gunLook.quaternion.premultiply(me.root.quaternion); snap = 16 }
      else if (aiming && s.target >= 0) {
        const kick = s.phase === 'shot' && s.result === 'live' ? Math.exp(-s.t * 7) : 0
        if (s.target === s.turn) {
          // Dựng báng lên bàn, nòng tì dưới cằm mình
          const L = gun.muzzle, d = v3(0, 0.5, -0.86).normalize(), m = v3(0, 1.5, 0.62), wait = Math.sin(time * 23) * 0.004
          wp.copy(meW(m.addScaledVector(d, -L - kick * 0.2).add(v3(wait, 0, 0)))); face(gunLook, d, v3(0, 0.86, 0.5)); gunLook.quaternion.premultiply(me.root.quaternion)
        } else {
          const from = headOf(s.turn, 1.36), to = headOf(s.target, 1.55), d = V.copy(to).sub(from).normalize().clone(), side = v3(-d.z, 0, d.x).normalize()
          wp.copy(from).addScaledVector(d, 0.3 - kick * 0.22).addScaledVector(side, 0.2); wp.y += Math.sin(time * 1.7) * 0.008; gunLook.position.copy(wp); gunLook.lookAt(to); gunLook.rotateX(-kick * 0.35)
        }
      } else if (s.phase === 'load' && now > G + 0.1 && now < F + n0 * slot + 0.75) { wp.copy(meW(v3(0.02, 1.24, 0.62))); face(gunLook, v3(1, 0.42, 0.12), v3(-0.35, 0.85, 0.3)); gunLook.quaternion.premultiply(me.root.quaternion); snap = 7 }
      else {
        const idle = s.phase === 'turn' || s.phase === 'use'
        wp.copy(idle ? meW(v3(0.05, TOP + 0.05, 1.25)) : v3(0, TOP + 0.05, -0.66)); face(gunLook, v3(1, 0, 0.1), v3(0, 0.25, 1)); if (idle) gunLook.quaternion.premultiply(me.root.quaternion); snap = 6
      }
      arms.position.lerp(wp, 1 - Math.exp(-snap * dt)); arms.quaternion.slerp(gunLook.quaternion, 1 - Math.exp(-snap * dt)); hold = damp(hold, 0, 14, dt)
      gun.update(dt, Math.max(frame?.pump ?? 0, hold)); arms.updateWorldMatrix(true, true)

      seats.forEach((o, i) => {
        const st = s.seats[i]
        o.jolt = damp(o.jolt, 0, 4, dt)
        const wait = using && i === s.turn && s.item === 'pill' && useT < HIT.pill!, alive = st.alive || wait
        // Máu, băng gạc chỉ đổi khi động tác tới nhịp
        const lag = using && (s.item === 'pill' || s.item === 'patch') && i === s.turn && useT < HIT[s.item]!
        if (!lag) { o.hp = st.hp; o.live = st.alive }
        o.mon.update(dt, cam.position, Math.max(0, o.hp), s.maxHp, o.live)
        const want = o.hp >= s.maxHp ? 0 : Math.max(1, Math.round((1 - o.hp / s.maxHp) * WRAPS))
        if (want !== o.worn) { const off = o.wraps.show(want); o.worn = want; for (const m of off) { const q = m.clone(); q.geometry = m.geometry; const p = m.getWorldPosition(v3()); q.position.set(0, 0, 0); const g = new THREE.Group(); g.add(q); m.geometry.computeBoundingSphere(); q.position.copy(m.geometry.boundingSphere!.center).negate(); q.scale.setScalar(1); g.scale.setScalar(1.15); toss(g, m.localToWorld(m.geometry.boundingSphere!.center.clone()) ?? p, v3((Math.random() - 0.5) * 1.2, 1.2, (Math.random() - 0.5) * 1.2), 'puff', 5, 0.05) } }
        if (winding >= 0 && i === s.turn) o.wraps.wind(5, Math.max(winding, o.worn > 5 ? 1 : 0)); else if (o.worn <= 5 && o.wraps.list[5].visible) o.wraps.show(o.worn)
        o.wraps.update(dt); o.flinch = damp(o.flinch, 0, 3.5, dt)
        if (alive) { o.dead = -1; o.fall = 0; const a = -Math.max(0, Math.sin(o.jolt * 3.1)) * 0.3 * o.jolt; o.chair.rotation.set(a, 0, 0); o.tilt.rotation.set(a, 0, 0); o.tilt.position.set(0, 0, -BACK); o.chair.position.set(0, 0, -BACK) }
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
        const hold = aiming && i === s.turn && s.target !== i, feeding = s.phase === 'load' && i === s.turn && now > G, caught = using && s.item === 'cuffs' && i === s.target
        const T = POSES.table(time + i * 2), aimed = aiming && s.target === i, self = aimed && s.turn === i, won = s.phase === 'over'
        if (frame?.pose && i === s.turn && alive) o.hero.set({ ...T, ...frame.pose }, dt, 13)
        else if (!alive) o.hero.set(o.dead < 0.95 ? POSES.flail(o.dead * 1.6) : { ...POSES.limp(), rl: [-0.1 - Math.max(0, 1.7 - o.dead) * 0.9, 0.3, 0.15] }, dt, o.dead < 0.95 ? 22 : 7)
        else if (o.jolt > 0.12) o.hero.set({ ...T, b: [-0.3 * o.jolt, 0.3 * o.jolt, 0, -0.34], h: [0.35, Math.sin(time * 16) * 0.3 * o.jolt, 0], l: [-1.7, -0.1, -1.6], r: [-0.4, 1.2 * o.jolt, -0.6] }, dt, 20)
        else o.hero.set(won ? { ...T, ...{ l: POSES.cheer(time).l, r: POSES.cheer(time).r }, h: [-0.1, 0, 0] } : hold ? { ...T, b: [0.1 - (s.phase === 'shot' && s.result === 'live' ? Math.exp(-s.t * 6) * 0.35 : 0), o.look * 0.68 - 0.13, 0, -0.34], h: [0.1, o.look * 0.32 + 0.13, 0.06] } : self ? { ...T, b: [0.12, 0, Math.sin(time * 27) * 0.008, -0.34], h: [-0.2 + Math.sin(time * 22) * 0.025, 0, 0] } : feeding ? { ...T, b: [0.14, 0, 0, -0.34], h: [0.35, -0.1, 0] } : caught ? { ...T, b: [-0.05 + (useT > 1.5 ? Math.sin(time * 24) * 0.05 * Math.max(0, 3 - useT) : 0), 0, 0, -0.34], h: [0.25, 0, 0] } : o.flinch > 0.1 ? { ...T, b: [0.35 * o.flinch, o.look * 0.2, 0, -0.34 - 0.05 * o.flinch], h: [0.4 * o.flinch, -o.look * 0.6, 0.2 * o.flinch], l: [-1.7, 0.5, -1.7], r: [-1.7, 0.5, -1.7] } : aimed ? { ...T, b: [-0.16, 0, Math.sin(time * 26) * 0.012, -0.34], h: [0.05, o.look, 0], l: [-1.5, 0.75, -1.5], r: [-1.5, 0.75, -1.5] } : { ...T, h: [s.phase === 'load' ? 0.3 : 0.08, o.look, 0] }, dt, 9)
        // Tay bám vào đồ: gần thì nắm chặt, xa thì thả ra
        const bound = st.cuffed && alive && !(caught && useT < 1.48)
        o.root.updateWorldMatrix(true, false)
        const L = (p: THREE.Vector3) => o.root.localToWorld(p), grab = (h: 0 | 1, p: THREE.Vector3 | undefined, far = 1.15) => { if (!p) { o.hero.reach(h, V, 0); return } const d = o.root.worldToLocal(p.clone()).sub(v3(h ? -0.287 : 0.287, 1.31, 0.05)).length(); o.hero.reach(h, p, clamp((far - d) / 0.3, 0, 1)) }
        if (!alive) { o.hero.reach(0, V, 0); o.hero.reach(1, V, 0) }
        else if (frame && i === s.turn) { grab(0, frame.L && L(frame.L.clone()), 1.3); grab(1, frame.R && L(frame.R.clone()), 1.3) }
        else if ((hold || self) && o.jolt < 0.3) { const back = self ? 0.13 : 0; grab(0, arms.localToWorld(self ? v3(0.02, 0.05, gun.muzzle - 0.17) : v3(0, 0.0, gun.pump.position.z)), 1.25); grab(1, arms.localToWorld(self ? v3(-0.02, 0.03, gun.muzzle - 0.36 + back) : v3(0, -0.015, 0.01)), 1.25) }
        else if (feeding) { const h = shells.find((x) => x.i === Math.max(0, fi)) ?? shells[0]; grab(0, arms.localToWorld(v3(0, 0.0, 0.36)), 1.3); grab(1, h ? h.m.position.clone().add(v3(0, 0.05, 0)) : now < F + n0 * slot + 0.6 ? arms.localToWorld(v3(0, -0.01, 0.0)) : undefined, 1.35) }
        else if (caught || bound) { const pull = caught && useT > 1.5 && useT < 3 ? Math.sin(time * 26) * 0.03 : Math.sin(time * 0.8 + i) * 0.008, y = caught && useT < 1.9 ? 1.36 : TOP + 0.14; o.hop = damp(o.hop, y, 8, dt); grab(0, L(v3(0.13 + pull, o.hop, 0.6)), 2); grab(1, L(v3(-0.13 - pull, o.hop, 0.6)), 2) }
        else if (s.phase === 'turn' && i === s.turn) { o.hop = 1.36; grab(0, L(v3(0.3, TOP + 0.07, 0.66)), 2); grab(1, L(v3(-0.3, TOP + 0.07 + Math.max(0, Math.sin(time * 9)) * 0.02, 0.66)), 2) }
        else { o.hop = 1.36; o.hero.reach(0, V, 0); o.hero.reach(1, V, 0) }
        o.cuffs.root.visible = bound
        if (bound) {
          const p: THREE.Vector3[] = []
          for (const h of [0, 1]) { const H = o.hero.hand[h], r = o.cuffs.rings[h]; H.updateWorldMatrix(true, false); H.localToWorld(r.position.set(0, 0.1, 0)); H.getWorldQuaternion(r.quaternion); r.rotateY(h ? 1.6 : -1.6); r.scale.setScalar(1.95); r.visible = h === 0 || !caught || useT > 1.85; p.push(r.localToWorld(v3(0, 0, -0.09))); r.updateMatrixWorld() }
          for (const h of [0, 1]) p[h] = o.cuffs.rings[h].localToWorld(v3(0, 0, -0.085))
          o.cuffs.chain(p[0], p[1], 1.5)
        }
        const ik = st.items.join()
        if (ik !== o.ikey) {
          o.ikey = ik
          o.items.forEach((m) => scene.remove(m))
          const inward = n > 5 ? 1.62 : 1.66, wide = n > 5 ? 0.21 : 0.28
          o.items = st.items.map((it, k) => { const m = itemMesh(it); m.scale.setScalar(n > 5 ? 1.1 : 1.35); const off = ((k % 3) - 1) * wide, r = inward + (k < 3 ? 0.13 : -0.16); m.position.set(Math.sin(o.a) * r + Math.cos(o.a) * off, TOP - 0.01, Math.cos(o.a) * r - Math.sin(o.a) * off); m.userData.target = m.position.clone(); m.rotation.y = o.a + Math.sin(k * 2.7 + i) * 0.45; scene.add(m); return m })
        }
        // Chỉ phát những món mới. Dùng đồng hồ hiệp để các màn hình cùng nhịp.
        for (let k = 0; k < o.items.length; k++) {
          const order = k - (o.items.length - st.dealt)
          const u = dealing && order >= 0 ? ease(0, 0.68, s.t - delivery(order, i)) : 1
          const m = o.items[k], end = m.userData.target as THREE.Vector3
          m.visible = u > 0
          m.position.copy(end).multiplyScalar(0.17 + u * 0.83)
          m.position.y = end.y + (1 - u) * (0.12 + 0.64 * u)
          m.scale.setScalar((n > 5 ? 1.1 : 1.35) * (0.52 + 0.48 * u))
        }
      })
      // Máy quay
      sway += dt
      const slow = Math.sin(sway * 0.13)
      let k = 2.2
      if (frame?.eye) { k = 3.4; wp.copy(meW(frame.eye.clone())); wp.x += slow * 0.08; wl.copy(meW(frame.look!.clone())) }
      else if (dealing) { k = 6; wp.set(0.35, 5.5, 3.65); wl.set(0, TOP, 0) }
      else if (s.phase === 'load' && now > G + 0.15) { k = 3; wp.copy(meW(v3(-0.95 + slow * 0.1, 2.15, 2.6))); wl.copy(meW(v3(0.02, 1.32, 0.5))) }
      else if (s.phase === 'load' && s.t > 0.4) { wp.set(slow * 0.5, 2.75, 3.4); wl.set(0, TOP + 0.1, 0.1) }
      else if (aiming && s.target >= 0) {
        k = 4
        const a = headOf(s.turn, 1.6), b = headOf(s.target, 1.6)
        if (s.target === s.turn) { const c = seats[s.turn].a; wp.set(Math.sin(c + 0.9) * -0.5, 2.05, Math.cos(c + 0.9) * -0.5); wl.copy(a).setY(1.4) }
        else {
          // Quay ngang người cầm súng, rồi cắt ra sau vai nhìn về mục tiêu
          V.copy(b).sub(a); const L = V.length(), d = V.normalize().clone(), r = v3(-d.z, 0, d.x)
          if (s.phase === 'aim' && s.t < 1.15) { wp.copy(a).addScaledVector(d, 1.05 - s.t * 0.12).addScaledVector(r, 1.95).setY(1.95); wl.copy(a).addScaledVector(d, 0.42).setY(1.5); if (!cutA) { cutA = true; cp.copy(wp); cl.copy(wl) } }
          else { wp.copy(a).addScaledVector(d, -1.5).addScaledVector(r, 1.75).setY(2.3); wl.copy(a).addScaledVector(d, L * 0.8).setY(1.45); if (cutA) { cutA = false; cp.copy(wp); cl.copy(wl) } }
        }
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
      shade.visible = cam.position.y < 3.2 || stage.W / stage.H > 1.5 // nhìn từ trên ở màn vuông thì chụp đèn che bàn
      // Người ngồi chắn trước ống kính thì ẩn đi
      seats.forEach((o, i) => { const d = Math.hypot(o.root.position.x - cam.position.x, o.root.position.z - cam.position.z); const star = i === s.turn || i === s.target; o.root.visible = d > (star ? 0.9 : (aiming || frame) && n > 4 ? 2.7 : 1.25); o.cuffs.root.visible &&= o.root.visible })
      shade.rotation.z = Math.sin(time * 0.9) * 0.05
      lamp.target.position.set(Math.sin(time * 0.9) * 0.15, 0, 0)
      lamp.intensity = (aiming ? 95 : 150) * (Math.random() < 0.004 ? 0.4 : 1)
      muzzle.intensity = damp(muzzle.intensity, 0, 12, dt)
      fx.update(dt)
      if (s.phase === 'aim' && (heart -= dt) <= 0) { heart = 0.75; sfx('heart') }

      // HUD
      white = Math.max(0, white - dt * 4); red = Math.max(0, red - dt * 0.6)
      flashEl.style.opacity = String(white * 0.85); redEl.style.opacity = String(red)
      const T = nm(ctx.players[s.turn].id), foeName = s.target >= 0 ? nm(ctx.players[s.target].id) : ''
      const self = s.target === s.turn
      const parts2: [string, string] = s.phase === 'load' && s.round === 1 && onLadder(ctx.options) ? [tr(placeOf(ctx.options)), tr(TABLES[tableNo(ctx.options) - 1].note)] : s.phase === 'load' ? [tr('Nạp đạn'), tr('Nhớ kỹ, thứ tự trong súng đã xáo')] : s.phase === 'deal' ? [tr('Nhận đồ nghề'), tr('Xem trên điện thoại')] : s.phase === 'turn' ? [tr('Lượt của {0}', T), tr('Còn {0} viên', s.left)]
        : s.phase === 'use' ? [tr('{0} dùng {1}', T, s.item ? tr(ITEMS[s.item].name) : ''), s.item === 'cuffs' ? tr('{0} mất lượt kế tiếp', foeName) : s.item === 'pill' ? tr(s.luck ? 'May quá, hồi 2 mạng' : 'Xui rồi, mất 1 mạng') : s.item === 'steal' ? tr('{0} mất một món đồ', foeName) : s.item === 'soda' ? tr(s.result === 'live' ? 'Bỏ ra một viên đạn thật' : 'Bỏ ra một viên đạn giả') : s.item ? tr(ITEMS[s.item].use) : '']
        : s.phase === 'aim' ? [self ? tr('{0} chĩa vào chính mình', T) : tr('{0} nhắm {1}', T, foeName), s.saw ? tr('Súng đã cưa, sát thương gấp đôi') : ''] : s.phase === 'shot' ? (s.result === 'live' ? [tr('ĐẠN THẬT!'), tr('{0} mất {1} mạng', foeName, s.saw ? 2 : 1)] : [tr('Cạch… đạn giả'), self ? tr('{0} được đi tiếp', T) : '']) : [tr('{0} thắng!', nm(s.seats.find((x) => x.alive)?.id ?? '')), '']
      const key = parts2.join('|')
      if (key !== lastMain) { lastMain = key; main.textContent = parts2[0]; const sm2 = document.createElement('small'); sm2.textContent = parts2[1]; main.append(sm2) }
      timer.style.visibility = s.phase === 'turn' ? 'visible' : 'hidden'
      ;(timer.firstElementChild as HTMLElement).style.width = (s.time / (Number(ctx.options.time) || 30)) * 100 + '%'
      const sk = s.phase === 'load' && s.t > 0.6 && now < G + 0.6 ? `<span><i style="--c:${RED}"></i>${tr('{0} đạn thật', s.live)}</span><span><i style="--c:${BLUE}"></i>${tr('{0} đạn giả', s.blank)}</span>` : ''
      if (shellsEl.innerHTML.length !== sk.length || !sk) shellsEl.innerHTML = sk
      seats.forEach((o, i) => {
        const st = s.seats[i]
        if (ctx.options.mode === 'team' || ctx.options.mode === 'ladder') o.el.style.setProperty('--team', st.team ? '#2f8cff' : '#ff4b3e')
        const kk = [st.cuffed, o.live, s.turn === i, getLang()].join()
        if (kk !== o.key) { o.key = kk; o.el.className = `b-seat ${s.turn === i ? 'on' : ''} ${o.live ? '' : 'dead'}`; o.el.innerHTML = `<b></b>${st.cuffed ? `<em>${tr('bị còng')}</em>` : ''}`; o.el.querySelector('b')!.textContent = ctx.players[i].name }
        V.copy(o.root.position).setY(2.72 - o.fall * 1.5).project(cam)
        const on = V.z < 1 && Math.abs(V.x) < 1.1 && o.root.visible && s.phase !== 'load' && (n < 5 || !aiming || i === s.turn || i === s.target)
        const close = i === s.turn && (!!frame?.eye || (aiming && s.target === s.turn))
        o.el.style.opacity = close || on ? '' : '0'
        o.el.style.left = (close ? 0.5 : (V.x + 1) / 2) * stage.W + 'px'
        o.el.style.top = (close ? stage.H * 0.96 : clamp(((1 - V.y) / 2) * stage.H, stage.H * 0.27, stage.H)) + 'px'
      })
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); seats.forEach((o) => o.mon.dispose()); stage.dispose() },
  }
}
