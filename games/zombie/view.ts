import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, headGeo, label, mesh, paint, Particles, splitRects, Stage, torsoGeo, type Rect } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { CHAPTERS, goalText, missionOf } from './campaign'
import { eventOf } from './perks'
import { itemGeo, parts } from './models'
import { buildWorld } from './scenery'
import { GUNS, ZED, type Hero, type Loot, type Weapon, type ZKind, type ZombieGame } from './sim'
import { blocksOf, camPose } from './world'

const KINDS: { tag: string; kinds: ZKind[]; arm: number; hip: number }[] = [
  { tag: 'walk', kinds: ['walk', 'armor'], arm: 0.36, hip: 0.13 }, { tag: 'run', kinds: ['run'], arm: 0.33, hip: 0.12 },
  { tag: 'spit', kinds: ['spit', 'bomb'], arm: 0.42, hip: 0.17 }, { tag: 'brute', kinds: ['brute', 'boss'], arm: 0.5, hip: 0.18 },
]
const SCALE: Record<ZKind, number> = { walk: 0.95, run: 0.9, spit: 1, brute: 1.5, boss: 2.35, bomb: 1.05, armor: 1.02 }
const GOO: Record<ZKind, string> = { walk: '#7ed957', run: '#b9e04a', spit: '#e2ff5a', brute: '#b06cf0', boss: '#b06cf0', bomb: '#ff8a2a', armor: '#7ed957' }
/** Cùng dáng nhưng khác màu da, để nhìn là biết loại nguy hiểm. */
const TINT: Record<ZKind, THREE.Color> = { walk: new THREE.Color('#ffffff'), run: new THREE.Color('#ffffff'), spit: new THREE.Color('#ffffff'), brute: new THREE.Color('#ffffff'), boss: new THREE.Color('#ffffff'), bomb: new THREE.Color('#ff7a3a'), armor: new THREE.Color('#7f9fd8') }
const CAP = 80
interface Corpse { k: ZKind; x: number; z: number; h: number; t: number; dir: number }
interface HeroObj { root: THREE.Group; body: THREE.Group; legs: THREE.Object3D[]; guns: Record<Weapon, THREE.Mesh>; gun: THREE.Group; tag: THREE.Sprite; laser: THREE.Mesh; kick: number; ring: THREE.Mesh; phase: number }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<ZombieGame> {
  const phone = ctx.mode === 'phone'
  const humans = ctx.players.filter((p) => !p.bot).slice(0, 4)
  const tps = phone || (ctx.mode === 'tv' && ctx.options.cam === 'split' && humans.length > 0)
  const blocks = blocksOf(ctx.options)
  const mission = missionOf(ctx.options)
  const stage = new Stage(el, { maxDpr: phone ? 1.4 : 1.6 })
  const { scene } = stage
  const env = buildWorld(scene, ctx.options, !tps)
  stage.renderer.shadowMap.autoUpdate = false
  stage.renderer.shadowMap.needsUpdate = true
  stage.renderer.toneMappingExposure = 1.15
  const fx = new Particles(1800)
  scene.add(fx.points)
  const vc = paint({ roughness: 0.6 })
  const fleshM = paint({ roughness: 0.55 })

  // Zombie: mỗi loại ba bộ phận, vẽ theo lô
  const sets = KINDS.map((k) => {
    const mk = (n: string, m = 1) => { const im = new THREE.InstancedMesh(parts[`${k.tag}_${n}`], fleshM, CAP * m); im.frustumCulled = false; im.count = 0; scene.add(im); return im }
    return { ...k, body: mk('body'), armM: mk('arm', 2), leg: mk('leg', 2), n: 0 }
  })
  const setOf = Object.fromEntries(sets.flatMap((s) => s.kinds.map((k) => [k, s]))) as Record<ZKind, (typeof sets)[number]>
  const blob = blobShadow(0.62)
  const blobs = new THREE.InstancedMesh(blob.geometry, blob.material, CAP * 2)
  blobs.frustumCulled = false
  blobs.renderOrder = 1
  scene.add(blobs)
  const A = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3()
  const put = (im: THREE.InstancedMesh, i: number, base: THREE.Matrix4, x: number, y: number, z: number, rx: number, rz = 0) => { B.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, 0, rz)), S.set(1, 1, 1)); im.setMatrixAt(i, B.premultiply(base)) }
  const pose = (k: ZKind, x: number, z: number, h: number, walk: number, sp: number, atk: number, fall: number) => {
    const s = setOf[k]
    if (s.n >= CAP) return
    const sc = SCALE[k], i = s.n++
    const sw = Math.sin(walk)
    A.compose(V.set(x, Math.abs(Math.cos(walk)) * 0.05 * sc - fall * fall * 0.1, z), Q.setFromEuler(E.set(fall * -1.5 + 0.1 * (1 - fall), h, sw * 0.09, 'YXZ')), S.set(sc, sc, sc))
    E.order = 'XYZ'
    s.body.setMatrixAt(i, A)
    s.body.setColorAt(i, TINT[k]); s.armM.setColorAt(i * 2, TINT[k]); s.armM.setColorAt(i * 2 + 1, TINT[k])
    const reach = k === 'run' ? -0.9 : -1.35
    const swing = atk > 0 ? Math.sin(clamp(atk, 0, 1) * Math.PI) * 1.3 : 0
    put(s.armM, i * 2, A, -s.arm, 1.2, 0, reach + sw * 0.22 - swing + fall * 1.2, -0.12)
    put(s.armM, i * 2 + 1, A, s.arm, 1.2, 0, reach - sw * 0.22 - swing * 0.7 + fall, 0.12)
    const st = clamp(sp / 3, 0.35, 1) * 0.75 * (1 - fall)
    put(s.leg, i * 2, A, -s.hip, 0.7, 0, sw * st)
    put(s.leg, i * 2 + 1, A, s.hip, 0.7, 0, -sw * st)
  }

  // Người chơi
  const heroes = new Map<string, HeroObj>()
  const legG = new Builder().ball(0.13, '#2a2442', [0, -0.18, 0], [1, 2, 1.1], 10).ball(0.14, '#fff4dc', [0, -0.42, 0.06], [0.95, 0.6, 1.5], 10).build()
  const handG = new Builder().ball(0.1, '#fff4dc', [0, 0, 0], undefined, 10).build()
  for (const p of ctx.players) {
    const root = new THREE.Group(), body = new THREE.Group(), gun = new THREE.Group()
    const torso = mesh(torsoGeo(p.slot, p.color), vc)
    torso.position.y = 1.12
    torso.scale.setScalar(1.06)
    const head = mesh(headGeo(p.slot, p.color), vc)
    head.position.y = 1.08
    head.scale.setScalar(0.86)
    const guns = {} as Record<Weapon, THREE.Mesh>
    for (const w of Object.keys(GUNS) as Weapon[]) { const g = mesh(parts[w], vc); g.scale.setScalar(w === 'pistol' ? 1.5 : 1.12); gun.add(g); guns[w] = g }
    gun.position.set(-0.24, 0.92, 0.36)
    const h1 = mesh(handG, vc), h2 = mesh(handG, vc)
    h1.position.set(0, -0.02, 0)
    h2.position.set(0.02, 0.02, 0.32)
    gun.add(h1, h2)
    body.add(torso, head, gun)
    const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.15, 0.52, 0); g.add(mesh(legG, vc)); body.add(g); return g })
    root.traverse((o) => { o.castShadow = false })
    body.traverse((o) => { o.castShadow = false })
    const tag = label(p.name, p.color, 0.72)
    tag.position.y = 2.35
    const laser = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 9).rotateX(-Math.PI / 2).translate(-0.24, 1, 5.2), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
    laser.visible = !tps
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, depthWrite: false }))
    ring.position.y = 0.05
    ring.renderOrder = 2
    const sh = blobShadow(0.7)
    sh.position.y = 0.03
    root.add(body, laser, ring, sh, tag)
    scene.add(root)
    heroes.set(p.id, { root, body, legs, guns, gun, tag, laser, kick: 0, ring, phase: 0 })
  }

  // Vật nhặt
  const lootG: Record<Loot, THREE.BufferGeometry> = {
    smg: parts.smg, shotgun: parts.shotgun, rocket: parts.rocket, rifle: parts.rifle, flame: parts.flame,
    med: new Builder().bevel(0.7, 0.5, 0.5, 0.08, '#fff4dc').box(0.34, 0.1, 0.52, '#ff4b3e').box(0.1, 0.34, 0.52, '#ff4b3e').build(),
    nade: new Builder().ball(0.22, '#5a7a45', [0, 0, 0], [1, 1.2, 1], 12).cyl(0.07, 0.07, 0.12, '#aab2c0', [0, 0.3, 0]).build(),
  }
  const drops = new Map<number, THREE.Group>()
  const haloG = new THREE.CylinderGeometry(0.55, 0.55, 2.6, 18, 1, true).translate(0, 1.3, 0)
  const haloM = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const halos = { gun: haloM('#ffb61e'), med: haloM('#22e37b'), nade: haloM('#ff7a3a') }
  const projG = { nade: lootG.nade, rocket: new Builder().cone(0.14, 0.5, '#ff4b3e', [0, 0, 0.2], [Math.PI / 2, 0, 0]).cyl(0.1, 0.1, 0.4, '#5a6b45', [0, 0, -0.2], [Math.PI / 2, 0, 0]).build() }
  const acidM = new THREE.MeshBasicMaterial({ color: '#d4ff3a' })
  const acidG = new THREE.IcosahedronGeometry(0.22, 1)
  const projs = new Map<number, THREE.Mesh>()

  // Mục tiêu nhiệm vụ: cột sáng, vòng trên đất, đồ cần nhặt
  const goalC = new THREE.Color('#ffd23f')
  const beamM = new THREE.MeshBasicMaterial({ color: goalC, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const zone = new THREE.Group()
  const ringM = new THREE.MeshBasicMaterial({ color: goalC, transparent: true, opacity: 0.85, depthWrite: false })
  const zoneRing = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2), ringM)
  const zoneFill = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: goalC, transparent: true, opacity: 0.16, depthWrite: false }))
  zoneRing.position.y = 0.07; zoneFill.position.y = 0.05; zoneRing.renderOrder = zoneFill.renderOrder = 2
  zone.add(zoneRing, zoneFill, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 22, 20, 1, true).translate(0, 11, 0), beamM))
  zone.visible = false
  scene.add(zone)
  const items = new Map<number, THREE.Group>()
  const goalPos = (s: ZombieGame, x: number, z: number) => { const g = s.goal; if (!g || g.k === 'waves') return null; if (g.k !== 'fetch') return g.k === 'boss' && !s.zeds.some((q) => q.k === 'boss') ? null : g; return g.items.reduce<{ x: number; z: number } | null>((b, i) => (!b || Math.hypot(i.x - x, i.z - z) < Math.hypot(b.x - x, b.z - z) ? i : b), null) }

  // Vệt đạn
  const TR = 90
  const trG = new THREE.BoxGeometry(0.035, 0.035, 1).translate(0, 0, 0.5)
  const tracers = new THREE.InstancedMesh(trG, new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), TR)
  tracers.frustumCulled = false
  scene.add(tracers)
  const shotLines: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = []
  const flash = new THREE.PointLight('#ffd27a', 0, 13, 1.6)
  scene.add(flash)
  const O = new THREE.Object3D()

  // Đèn pin, chỉ cho góc nhìn thứ ba
  const watch = phone ? [ctx.focus!] : tps ? humans.map((p) => p.id) : []
  const torches = watch.map(() => { const l = new THREE.SpotLight('#fff1d0', 46, 32, 0.5, 0.65, 1.35); scene.add(l, l.target); return l })

  const nView = tps ? (watch.length === 3 ? 4 : watch.length) : 1
  let rects: Rect[] = []
  const cams = Array.from({ length: nView }, () => new THREE.PerspectiveCamera(tps ? 68 : 46, 1, 0.1, 1100))
  const huds = cams.map((_, i) => {
    const e = document.createElement('div')
    e.className = `z-vp ${nView > 1 ? 'split' : ''} ${phone ? 'pad' : ''}`
    e.innerHTML = tps ? '<div class="z-hurt"></div><div class="z-cross"></div><div class="z-me"><div class="z-row"><span class="nm"></span><small class="am"></small></div><div class="z-bar"><i></i></div></div>' : '<div class="z-cards"></div>'
    if (tps && !watch[i]) e.querySelector<HTMLElement>('.z-cross')!.style.display = 'none'
    e.insertAdjacentHTML('beforeend', '<div class="z-mark"></div>')
    stage.hud.append(e)
    const q = (s: string) => e.querySelector<HTMLElement>(s)!
    return { e, hurt: 0, hit: 0, key: '', q }
  })
  const top = document.createElement('div')
  top.className = `z-top ${phone ? 'pad' : ''}`
  const big = document.createElement('div')
  big.className = 'z-big'
  const brief = document.createElement('div')
  brief.className = 'z-brief off'
  stage.hud.append(top, big, brief)
  let briefKey = ''
  const layout = () => {
    rects = splitRects(nView, stage.W, stage.H)
    const u = (r: Rect) => String(clamp(Math.min(r.w / 46, r.h / 25), 8, 30))
    rects.forEach((r, i) => { Object.assign(huds[i].e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); huds[i].e.style.setProperty('--u', u(r)) })
    for (const t of [top, big, brief]) t.style.setProperty('--u', u({ x: 0, y: 0, w: stage.W, h: stage.H }))
  }
  layout()

  const evs = new EventReader()
  const corpses: Corpse[] = []
  const names = new Map(ctx.players.map((p) => [p.id, p]))
  const look = new THREE.Vector3(0, 0, 4)
  let dist = 26, time = 0, shake = 0, bigT = 0, groan = 2, bossMax = 1, lastTop = '', ready = false
  // Tên do người chơi tự nhập nên phải thoát ký tự trước khi đưa vào HTML.
  const esc = (id: string) => (names.get(id)?.name ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const say = (t: string, s = 2.2) => { big.innerHTML = `<span class="${t.length > 16 ? 'long' : ''}">${t}</span>`; bigT = s }
  playMusic('horror')

  return {
    render(s, dt) {
      time += dt
      const at = (id: string) => s.heroes.find((h) => h.id === id)
      const near = (x: number, z: number, m: number) => { if (!tps) return 0.75; let d = Infinity; for (const w of watch) { const h = at(w); if (h) d = Math.min(d, Math.hypot(h.x - x, h.z - z)) } return clamp(1.1 - d / m, 0, 1) }

      evs.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 1, z = e.z ?? 0
        switch (e.k) {
          case 'shot': {
            const [w, ...p] = e.b as [Weapon, ...number[]]
            const a = new THREE.Vector3(x, 1.02, z)
            if (w === 'flame') { for (let i = 0; i < p.length; i += 3) { const d = new THREE.Vector3(p[i] - x, p[i + 1] - 1.02, p[i + 2] - z); fx.emit({ x, y: 1.02, z, vx: d.x * 2.6, vy: d.y * 2.6, vz: d.z * 2.6, n: 2, spread: 0.7, color: Math.random() > 0.5 ? '#ff7a1a' : '#ffc83a', size: 0.35, grow: 0.9, life: 0.4, glow: 0.8 }) } flash.position.set(x, 1.4, z); flash.intensity = 26; sfx('flame', near(x, z, 30) * 0.5); break }
            for (let i = 0; i < p.length; i += 3) { shotLines.push({ a, b: new THREE.Vector3(p[i], p[i + 1], p[i + 2]), t: 0.07 }); if (w !== 'shotgun' || i < 9) fx.emit({ x: p[i], y: p[i + 1], z: p[i + 2], n: 2, spread: 2, color: '#ffe0a0', size: 0.1, life: 0.2, glow: 1 }) }
            while (shotLines.length > TR) shotLines.shift()
            fx.emit({ x, y: 1.02, z, n: w === 'shotgun' ? 7 : 3, spread: 1.6, color: '#ffc34a', size: w === 'shotgun' ? 0.5 : 0.32, life: 0.09, glow: 1 })
            flash.position.set(x, 1.5, z); flash.intensity = w === 'shotgun' ? 60 : 24
            const o = heroes.get(e.a); if (o) o.kick = w === 'shotgun' ? 1 : 0.45
            sfx(w === 'rifle' ? 'shotgun' : w, near(x, z, 45) * (w === 'rifle' ? 0.5 : 0.7))
            if (w === 'shotgun' && watch.includes(e.a)) shake = Math.max(shake, 0.12)
            break
          }
          case 'hit': { const c = GOO[e.a as ZKind]; fx.emit({ x, y, z, n: e.b ? 9 : 4, spread: 2.6, vy: 1, color: c, size: 0.2, life: 0.4, gravity: 9 }); huds.forEach((h, i) => { const m = at(watch[i]); if (m && Math.hypot(m.x - x, m.z - z) < 40) h.hit = 0.08 }); break }
          case 'die': {
            const k = e.a as ZKind
            corpses.push({ k, x, z, h: e.b, t: 0, dir: 1 })
            if (corpses.length > 26) corpses.shift()
            fx.emit({ x, y: 1, z, n: k === 'boss' ? 60 : 16, spread: 4, vy: 2, color: GOO[k], size: 0.3, life: 0.7, gravity: 12 })
            sfx('splat', near(x, z, 40))
            if (k === 'boss') { fx.boom(x, 1.5, z, 1.2); sfx('boom'); shake = 0.5 }
            break
          }
          case 'boom': fx.boom(x, y + 0.4, z, 1.15); sfx('boom', near(x, z, 60)); shake = Math.max(shake, 0.45 * near(x, z, 24)); flash.position.set(x, 2, z); flash.intensity = 160; break
          case 'launch': sfx('launch', near(x, z, 45)); break
          case 'spit': sfx('splat', near(x, z, 30) * 0.5); break
          case 'acid': fx.emit({ x, y: Math.max(y, 0.2), z, n: 18, spread: 3, vy: 2, color: '#d4ff3a', size: 0.28, life: 0.6, gravity: 9, glow: 0.5 }); sfx('splat', near(x, z, 30) * 0.7); break
          case 'stomp': shake = Math.max(shake, 0.4); sfx('hit', near(x, z, 40)); fx.emit({ x, y: 0.2, z, n: 20, spread: 5, color: '#9a8fa8', size: 0.5, grow: 0.8, life: 0.7 }); break
          case 'ouch': { const i = watch.indexOf(e.a); if (i >= 0) { huds[i].hurt = 1; shake = Math.max(shake, 0.16) } sfx('hurt', near(x, z, 14) * 0.7); break }
          case 'down': say(tr('{0} gục rồi!', esc(e.a)), 1.8); sfx('down', 0.8); break
          case 'dead': sfx('lose', 0.6); break
          case 'saved': say(tr('{0} đứng dậy!', esc(e.a)), 1.4); sfx('heal'); fx.emit({ x, y: 1, z, n: 20, spread: 2, vy: 2, color: '#22e37b', size: 0.24, life: 0.8, glow: 1 }); break
          case 'loot': sfx(e.a === 'med' ? 'heal' : 'pickup', near(x, z, 25)); break
          case 'wave': { const sp = eventOf(e.a as number); say(e.a === s.waves ? tr('Đợt cuối!') : sp ? tr('Đợt {0}', e.a) + '<br>' + tr(sp.name) : tr('Đợt {0}', e.a)) } sfx('wave'); break
          case 'clear': say(tr('Xong đợt {0}', e.a), 2); sfx('win', 0.6); break
          case 'goal': if (mission) say(tr(mission.stages[(e.a as number) - 1].t), 2.8); sfx('wave', 0.7); break
          case 'more': say(tr('Đợt nữa tới!'), 1.6); sfx('wave'); break
          case 'got': sfx('item'); fx.emit({ x, y: 1, z, n: 18, spread: 2.4, vy: 2, color: '#ffd23f', size: 0.24, life: 0.7, glow: 1 }); break
          case 'done': say(tr('Xong! Đã lưu điểm'), 2.2); sfx('win', 0.6); break
          case 'retry': say(tr('Làm lại từ điểm lưu, còn {0} lượt', e.a), 3.4); sfx('lose', 0.7); break
          case 'bang': sfx('hit', near(x, z, 30) * 0.4); fx.emit({ x, y: 1.1, z, n: 5, spread: 2, vy: 1, color: '#ffce7a', size: 0.16, life: 0.35, glow: 0.8, gravity: 8 }); break
          case 'roar': shake = Math.max(shake, 0.35); sfx('groan', 1.2); sfx('down', 0.5); fx.emit({ x, y: 2.4, z, n: 26, spread: 6, color: '#ff4b3e', size: 0.4, life: 0.5, glow: 0.8 }); break
          case 'won': say(tr('Sống sót!'), 9); playMusic(null); sfx('win'); break
          case 'lost': say(tr('Thất thủ…'), 9); playMusic(null); sfx('lose'); break
          case 'spawn': if (e.a === 'boss') { bossMax = e.b || 1; say(tr('Trùm tới!'), 2.4); sfx('groan', 1.2) } else fx.emit({ x, y: 0.4, z, n: 8, spread: 1.6, vy: 1.4, color: '#5a4f48', size: 0.6, grow: 0.8, life: 0.8 }); break
        }
      })
      if (dt && (groan -= dt) <= 0) { groan = 1.4 + Math.random() * 3; if (s.zeds.length) sfx('groan', 0.35 + Math.min(0.4, s.zeds.length * 0.02)) }

      // Zombie và xác
      for (const q of sets) q.n = 0
      let nb = 0
      const shadow = (x: number, z: number, k: number) => { if (nb < CAP * 2) { O.position.set(x, 0.025, z); O.rotation.set(0, 0, 0); O.scale.setScalar(k); O.updateMatrix(); blobs.setMatrixAt(nb++, O.matrix) } }
      for (const z of s.zeds) { pose(z.k, z.x, z.z, z.h, time * (2.2 + z.sp * 1.9) + z.id * 1.7, z.sp, z.atk > ZED[z.k].cd - 0.45 ? (ZED[z.k].cd - z.atk) / 0.45 : 0, 0); shadow(z.x, z.z, SCALE[z.k]) }
      for (let i = corpses.length - 1; i >= 0; i--) {
        const c = corpses[i]
        c.t += dt
        if (c.t > 5) { corpses.splice(i, 1); continue }
        const f = clamp(c.t / 0.35, 0, 1)
        pose(c.k, c.x, c.z - 0, c.h, c.x, 0, 0, f * f)
        const st = setOf[c.k]
        if (c.t > 4 && st.n) { A.makeTranslation(0, -(c.t - 4) * 0.8, 0); for (const [im, a, b] of [[st.body, st.n - 1, st.n], [st.armM, st.n * 2 - 2, st.n * 2], [st.leg, st.n * 2 - 2, st.n * 2]] as const) for (let j = a; j < b; j++) { im.getMatrixAt(j, B); im.setMatrixAt(j, B.premultiply(A)) } }
      }
      for (const q of sets) { q.body.count = q.n; q.armM.count = q.leg.count = q.n * 2; for (const im of [q.body, q.armM, q.leg]) im.instanceMatrix.needsUpdate = true; for (const im of [q.body, q.armM]) if (im.instanceColor) im.instanceColor.needsUpdate = true }
      blobs.count = nb
      blobs.instanceMatrix.needsUpdate = true

      for (const h of s.heroes) {
        const o = heroes.get(h.id)
        if (!o) continue
        o.root.visible = h.st !== 'dead'
        o.root.position.set(h.x, 0, h.z)
        o.root.rotation.y = h.yaw
        o.phase += h.mv * dt * 2.6
        o.kick = damp(o.kick, 0, 14, dt)
        const dn = h.st === 'down'
        o.body.rotation.x = damp(o.body.rotation.x, dn ? -1.35 : clamp(h.mv / 5, 0, 1) * 0.12, 8, dt)
        o.body.position.y = dn ? 0.22 : Math.abs(Math.sin(o.phase)) * 0.06 * clamp(h.mv, 0, 1)
        o.legs[0].rotation.x = Math.sin(o.phase) * 0.8 * clamp(h.mv / 4, 0, 1)
        o.legs[1].rotation.x = -o.legs[0].rotation.x
        o.gun.visible = !dn
        o.gun.position.z = 0.36 - o.kick * 0.16
        o.gun.rotation.x = -h.pitch * 0.9 - o.kick * 0.25
        for (const w in o.guns) o.guns[w as Weapon].visible = w === h.wep
        o.laser.visible = !tps && h.st === 'up'
        ;(o.ring.material as THREE.MeshBasicMaterial).opacity = dn ? 0.5 + Math.sin(time * 9) * 0.5 : 0.85
        o.ring.scale.setScalar(dn ? 1.6 : 1)
        o.ring.visible = !watch.includes(h.id) || dn
      }

      for (const d of s.drops) {
        let g = drops.get(d.id)
        if (!g) { g = new THREE.Group(); const m = mesh(lootG[d.k], vc, false); const gun = d.k !== 'med' && d.k !== 'nade'; m.scale.setScalar(gun ? 1.35 : 1.15); m.position.y = 0.9; if (gun) m.rotation.z = 0.25; g.add(m, new THREE.Mesh(haloG, halos[gun ? 'gun' : (d.k as 'med' | 'nade')])); g.position.set(d.x, 0, d.z); scene.add(g); drops.set(d.id, g) }
        g.children[0].rotation.y = time * 1.6
        g.children[0].position.y = 0.95 + Math.sin(time * 2.4 + d.id) * 0.1
      }
      for (const [id, g] of drops) if (!s.drops.some((d) => d.id === id)) { scene.remove(g); drops.delete(id) }
      for (const p of s.projs) {
        let m = projs.get(p.id)
        if (!m) { m = p.k === 'acid' ? new THREE.Mesh(acidG, acidM) : new THREE.Mesh(projG[p.k], vc); m.position.set(p.x, p.y, p.z); projs.set(p.id, m); scene.add(m) }
        V.set(p.x, p.y, p.z)
        if (p.k === 'rocket' && V.distanceTo(m.position) > 0.01) m.lookAt(V.clone().multiplyScalar(2).sub(m.position))
        m.position.copy(V)
        if (p.k === 'nade') m.rotation.x += dt * 9
        if (dt) p.k === 'rocket' ? fx.emit({ x: p.x, y: p.y, z: p.z, n: 2, spread: 0.6, color: '#ffb03a', size: 0.4, life: 0.3, glow: 0.7 }) : p.k === 'acid' && fx.emit({ x: p.x, y: p.y, z: p.z, spread: 0.4, color: '#d4ff3a', size: 0.2, life: 0.3, glow: 0.5 })
      }
      for (const [id, m] of projs) if (!s.projs.some((p) => p.id === id)) { scene.remove(m); projs.delete(id) }

      // Mục tiêu
      const g = s.goal
      zone.visible = !!g && (g.k === 'hold' || g.k === 'reach' || g.k === 'defend')
      if (g && zone.visible) { zone.position.set(g.x, 0, g.z); zoneRing.scale.setScalar(g.r + Math.sin(time * 3) * 0.08); zoneFill.scale.setScalar(Math.max(0.01, g.r * Math.sqrt(g.k === 'defend' ? g.hp : g.v))); ringM.color.set(g.k === 'defend' && g.hp < 0.35 ? '#ff4b3e' : '#ffd23f') }
      const list = g?.k === 'fetch' && mission ? g.items : []
      for (const it of list) {
        let o = items.get(it.id)
        if (!o) { const st = mission!.stages[s.wave - 1]; o = new THREE.Group(); const m = mesh(itemGeo(st?.k === 'fetch' ? st.item : 'can'), vc, false); m.position.y = 0.9; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 22, 14, 1, true).translate(0, 11, 0), beamM); o.add(m, b); o.position.set(it.x, 0, it.z); scene.add(o); items.set(it.id, o) }
        o.children[0].rotation.y = time * 1.5; o.children[0].position.y = 1 + Math.sin(time * 2.2 + it.id) * 0.12
      }
      for (const [id, o] of items) if (!list.some((q) => q.id === id)) { scene.remove(o); items.delete(id) }
      env.tick(time, dt)

      let n = 0
      for (let i = shotLines.length - 1; i >= 0; i--) { const t = shotLines[i]; t.t -= dt; if (t.t <= 0) { shotLines.splice(i, 1); continue } O.position.copy(t.a); O.lookAt(t.b); O.scale.set(1, 1, t.a.distanceTo(t.b)); O.updateMatrix(); tracers.setMatrixAt(n++, O.matrix) }
      tracers.count = n
      tracers.instanceMatrix.needsUpdate = true
      flash.intensity = damp(flash.intensity, 0, 20, dt)
      env.fires.forEach((f, i) => { if (dt && Math.random() < 0.5) fx.emit({ x: f.x, y: f.y, z: f.z, vy: 1.7, spread: 0.3, color: Math.random() > 0.4 ? '#ff8a2a' : '#ffd84a', size: 0.42, life: 0.5, glow: 0.9 }); if (env.lights[i]) env.lights[i].intensity = 24 + Math.sin(time * 13 + i * 2) * 5 })
      fx.update(dt)
      shake = Math.max(0, shake - dt * 1.3)

      const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake
      if (tps) cams.forEach((c, i) => {
        // Gục hẳn (hoặc ô trống) thì xem đồng đội còn đứng.
        let h: Hero | undefined = at(watch[i])
        if (!h || h.st === 'dead') h = s.heroes.find((o) => o.st === 'up') ?? h ?? s.heroes[0]
        const p = camPose(blocks, h)
        c.position.set(p.x + jx, p.y + jy, p.z)
        c.lookAt(p.x + p.dx + jx, p.y + p.dy + jy, p.z + p.dz)
        const l = torches[i]
        if (l) { l.position.set(h.x + p.dx * 1.4, 1.9, h.z + p.dz * 1.4); l.target.position.set(h.x + p.dx * 9, 1.4 + p.dy * 9, h.z + p.dz * 9) }
      })
      else {
        const al = s.heroes.filter((h) => h.st !== 'dead')
        const g = al.length ? al : s.heroes
        const x0 = Math.min(...g.map((h) => h.x)), x1 = Math.max(...g.map((h) => h.x)), z0 = Math.min(...g.map((h) => h.z)), z1 = Math.max(...g.map((h) => h.z))
        const want = clamp(Math.max((x1 - x0) * 0.95 / Math.max(1, stage.W / stage.H / 1.6), (z1 - z0) * 1.5) + 13, 18, 58)
        const k = ready ? 3 : 1e3
        dist = damp(dist, want, k * 0.7, dt || 0.016)
        look.set(damp(look.x, (x0 + x1) / 2, k, dt || 0.016), 0, damp(look.z, (z0 + z1) / 2 + 1, k, dt || 0.016))
        ready = true
        cams[0].position.set(look.x + jx, dist * 0.8 + jy, look.z + dist * 0.62)
        cams[0].lookAt(look.x + jx, jy, look.z)
      }

      // HUD
      const boss = s.zeds.find((z) => z.k === 'boss')
      const bar = (v: number, c: string) => `<div class="z-bar ${c}"><i style="width:${clamp(v * 100, 0, 100)}%"></i></div>`
      const bossBar = boss ? bar(boss.hp / Math.max(bossMax, boss.hp), 'low z-boss') : ''
      if (mission) { const k = `${s.mission}${getLang()}`; if (k !== briefKey) { briefKey = k; brief.innerHTML = `<small>${tr('Chương {0}', mission.ch + 1)} · ${tr(CHAPTERS[mission.ch])}</small><b>${tr(mission.name)}</b><p>${tr(mission.story)}</p>` } brief.classList.toggle('off', s.phase !== 'intro' || s.timer < 0.6) }
      const tt = mission ? (s.phase === 'wave' && g ? `<div class="z-goal"><small>${tr('Mục tiêu {0}/{1}', s.wave, s.waves)} · ${tr('Còn {0} lượt', s.lives)}</small>${tr(goalText(mission, s.wave - 1, g))}</div>${boss ? bossBar : g.k === 'defend' ? bar(g.hp, g.hp < 0.35 ? 'low' : '') + bar(g.v, 'gold') : g.k === 'hold' || g.k === 'reach' ? bar(g.v, 'gold') : g.k === 'waves' ? tr('Còn {0}', s.left) : ''}` : s.phase === 'rest' ? tr('Mục tiêu mới sau {0} giây', Math.ceil(s.timer)) : '') : `<b>${s.waves ? tr('Đợt {0}/{1}', Math.max(1, s.wave), s.waves) : tr('Đợt {0}', Math.max(1, s.wave))}</b>` + (s.phase === 'rest' ? tr('Zombie tới sau {0} giây', Math.ceil(s.timer)) : boss ? bossBar : s.phase === 'wave' ? tr('Còn {0}', s.left) : '')
      if (tt !== lastTop) { lastTop = tt; top.innerHTML = tt }
      if (bigT > 0 && (bigT -= dt) <= 0) big.innerHTML = ''
      if (tps) huds.forEach((h, i) => {
        h.hurt = Math.max(0, h.hurt - dt * 2.2)
        h.hit = Math.max(0, h.hit - dt)
        const me = at(watch[i])
        if (!me) return
        h.q('.z-hurt').style.opacity = String(Math.max(h.hurt * 0.8, me.st !== 'up' ? 0.7 : me.hp < 30 ? 0.35 + Math.sin(time * 6) * 0.15 : 0))
        h.q('.z-cross').classList.toggle('hit', h.hit > 0)
        const key = [Math.ceil(me.hp), me.wep, me.ammo, me.nades, me.st, Math.round(me.rev * 20), Math.ceil(me.bleed), getLang()].join()
        if (key === h.key) return
        h.key = key
        h.q('.nm').textContent = me.st === 'down' ? tr('Chờ cứu {0}', Math.ceil(me.bleed)) : me.st === 'dead' ? tr('Hồi sinh ở đợt sau') : names.get(me.id)!.name
        h.q('.am').textContent = me.st === 'up' ? `${tr(GUNS[me.wep].name)} ${me.wep === 'pistol' ? '∞' : me.ammo} · ${tr('Lựu đạn {0}', me.nades)}` : ''
        const b = h.q('.z-bar')
        b.className = `z-bar ${me.st === 'down' ? 'rev' : me.hp < 35 ? 'low' : ''}`
        ;(b.firstElementChild as HTMLElement).style.width = (me.st === 'down' ? me.rev * 100 : me.hp) + '%'
      })
      else {
        const key = s.heroes.map((h) => [Math.ceil(h.hp), h.wep, h.ammo, h.st, h.kills, Math.round(h.rev * 20), Math.ceil(h.bleed)].join()).join('|') + getLang()
        if (key !== huds[0].key) {
          huds[0].key = key
          huds[0].q('.z-cards').innerHTML = s.heroes.map((h) => { const p = names.get(h.id)!; const dn = h.st === 'down'; return `<div class="z-card ${h.st === 'dead' ? 'gone' : ''}" style="--c:${p.color}"><div class="z-row"><span></span><small>${tr('{0} hạ', h.kills)}</small></div><div class="z-bar ${dn ? 'rev' : h.hp < 35 ? 'low' : ''}"><i style="width:${dn ? h.rev * 100 : h.hp}%"></i></div><small>${dn ? tr('Cần cứu {0}', Math.ceil(h.bleed)) : h.st === 'dead' ? tr('Chờ đợt sau') : `${tr(GUNS[h.wep].name)} ${h.wep === 'pistol' ? '∞' : h.ammo}`}</small></div>` }).join('')
          huds[0].e.querySelectorAll('.z-row span').forEach((e, i) => { e.textContent = names.get(s.heroes[i].id)!.name })
        }
      }
      // Mũi chỉ mục tiêu: nằm trong khung thì bám theo, ra ngoài thì ép vào mép.
      cams.forEach((c, i) => {
        const el = huds[i].q('.z-mark'), me = tps ? at(watch[i]) : undefined
        const from = me ?? look, p = goalPos(s, from.x, from.z)
        const on = !!p && s.phase === 'wave' && (tps ? !!me && Math.hypot(p.x - from.x, p.z - from.z) > 3.5 : true)
        el.style.display = on ? '' : 'none'
        if (!on || !p) return
        c.updateMatrixWorld()
        V.set(p.x, tps ? 2.6 : 1.2, p.z).applyMatrix4(c.matrixWorldInverse)
        const back = V.z > -0.1
        V.set(p.x, tps ? 2.6 : 1.2, p.z).project(c)
        let sx = back ? -V.x : V.x, sy = back ? -0.9 : V.y
        const inside = !back && Math.abs(sx) < 0.93 && Math.abs(sy) < 0.8
        if (!tps && inside) { el.style.display = 'none'; return }
        if (!inside) { const m = Math.max(Math.abs(sx) / 0.93, Math.abs(sy) / 0.72, 1e-3); if (m > 1 || back) { sx /= m; sy /= m } }
        const r = rects[i]
        el.style.transform = `translate(${((sx + 1) / 2) * r.w}px, ${((1 - sy) / 2) * r.h}px)`
        el.textContent = Math.round(Math.hypot(p.x - from.x, p.z - from.z)) + ' m'
      })
      stage.render(cams, rects, dt, (i) => { for (const [id, o] of heroes) o.tag.visible = id !== watch[i] && o.root.position.distanceTo(cams[i].position) > 4.5 })
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); stage.dispose() },
  }
}
