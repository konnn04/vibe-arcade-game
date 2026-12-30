import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, Hero, label, mesh, paint, Particles, splitRects, Stage, type Rect } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { Clouds } from '../fps/clouds'
import { GUNICON } from '../fps/icons'
import { goalText, missionOf } from './campaign'
import { ARMS, FLAME, PISTOL } from './guns'
import { levelOf } from './levels'
import { eventOf } from './perks'
import { bombGeo, gunGeo, HOLD, itemGeo, lootGeo, nestGeo, parts, TIP } from './models'
import { buildWorld } from './scenery'
import { ZED, type Hero as HeroS, type Loot, type ZKind, type ZombieGame } from './sim'
import { camPose, FH, Space } from './world'

const KINDS: { tag: string; kinds: ZKind[]; arm: number; hip: number }[] = [
  { tag: 'walk', kinds: ['walk', 'armor'], arm: 0.36, hip: 0.13 }, { tag: 'run', kinds: ['run', 'leap'], arm: 0.33, hip: 0.12 },
  { tag: 'spit', kinds: ['spit', 'bomb'], arm: 0.42, hip: 0.17 }, { tag: 'brute', kinds: ['brute', 'boss'], arm: 0.5, hip: 0.18 },
]
const SCALE: Record<ZKind, number> = { walk: 0.95, run: 0.9, spit: 1, brute: 1.5, boss: 2.35, bomb: 1.05, armor: 1.02, leap: 0.95, nest: 1 }
const GOO: Record<ZKind, string> = { walk: '#7ed957', run: '#b9e04a', spit: '#e2ff5a', brute: '#b06cf0', boss: '#b06cf0', bomb: '#ff8a2a', armor: '#7ed957', leap: '#6ad8ff', nest: '#c8e04a' }
/** Cùng dáng nhưng khác màu da, để nhìn là biết loại nguy hiểm. */
const TINT: Record<ZKind, THREE.Color> = { walk: new THREE.Color('#ffffff'), run: new THREE.Color('#ffffff'), spit: new THREE.Color('#ffffff'), brute: new THREE.Color('#ffffff'), boss: new THREE.Color('#ffffff'), bomb: new THREE.Color('#ff7a3a'), armor: new THREE.Color('#7f9fd8'), leap: new THREE.Color('#6a8ae8'), nest: new THREE.Color('#ffffff') }
const CAP = 80
interface Corpse { k: ZKind; x: number; y: number; z: number; h: number; t: number; dir: number }
interface HeroObj { root: THREE.Group; body: THREE.Group; hero: Hero; gun: THREE.Mesh; g: number; bomb: THREE.Mesh; tag: THREE.Sprite; shove: number; laser: THREE.Mesh; kick: number; ring: THREE.Mesh; phase: number }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<ZombieGame> {
  const phone = ctx.mode === 'phone'
  const humans = ctx.players.filter((p) => !p.bot).slice(0, 4)
  const tps = phone || (ctx.mode === 'tv' && ctx.options.cam === 'split' && humans.length > 0)
  const level = levelOf(ctx.options), sp = new Space(level)
  const mission = missionOf(ctx.options)
  const stage = new Stage(el, { maxDpr: phone ? 1.4 : 1.6 })
  stage.fit = 1.6
  const { scene } = stage
  const env = buildWorld(scene, ctx.options, sp, !tps)
  stage.renderer.shadowMap.autoUpdate = false
  let odd = false
  stage.renderer.toneMappingExposure = 1.15
  const fx = new Particles(1800)
  scene.add(fx.points)
  const vc = paint({ roughness: 0.6 })
  const fleshM = paint({ roughness: 0.55 })

  // Zombie: mỗi loại ba bộ phận, vẽ theo lô
  const sets = KINDS.map((k) => {
    const mk = (n: string, m = 1) => { const im = new THREE.InstancedMesh(parts[`${k.tag}_${n}`], fleshM, CAP * m); im.frustumCulled = false; im.count = 0; im.castShadow = !phone; scene.add(im); return im }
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
  const pose = (k: ZKind, x: number, y: number, z: number, h: number, walk: number, sp: number, atk: number, fall: number, sleep = 0, air = 0) => {
    const s = setOf[k]
    if (!s || s.n >= CAP) return
    const sc = SCALE[k], i = s.n++
    const sw = Math.sin(walk) * (1 - sleep * 0.85)
    A.compose(V.set(x, y + Math.abs(Math.cos(walk)) * 0.05 * sc * (1 - sleep) - fall * fall * 0.1, z), Q.setFromEuler(E.set(fall * -1.5 + (0.1 + sleep * 0.28 + air * 0.5) * (1 - fall), h, sw * 0.09, 'YXZ')), S.set(sc, sc, sc))
    E.order = 'XYZ'
    s.body.setMatrixAt(i, A)
    s.body.setColorAt(i, TINT[k]); s.armM.setColorAt(i * 2, TINT[k]); s.armM.setColorAt(i * 2 + 1, TINT[k])
    const reach = air ? -2.4 : sleep ? -0.35 : k === 'run' || k === 'leap' ? -0.9 : -1.35
    const swing = atk > 0 ? Math.sin(clamp(atk, 0, 1) * Math.PI) * 1.3 : 0
    put(s.armM, i * 2, A, -s.arm, 1.2, 0, reach + sw * 0.22 - swing + fall * 1.2, -0.12)
    put(s.armM, i * 2 + 1, A, s.arm, 1.2, 0, reach - sw * 0.22 - swing * 0.7 + fall, 0.12)
    const st = (sleep ? 0.1 : clamp(sp / 3, 0.35, 1) * 0.75) * (1 - fall)
    put(s.leg, i * 2, A, -s.hip, 0.7, 0, sw * st)
    put(s.leg, i * 2 + 1, A, s.hip, 0.7, 0, -sw * st)
  }

  // Ổ thây ma đập phập phồng
  const nestIM = new THREE.InstancedMesh(nestGeo(), paint({ roughness: 0.35 }), 8); nestIM.frustumCulled = false; nestIM.count = 0; scene.add(nestIM)

  // Người chơi
  const heroes = new Map<string, HeroObj>()
  for (const p of ctx.players) {
    const root = new THREE.Group(), body = new THREE.Group(), gun = mesh(gunGeo(PISTOL, p.color), vc, false)
    const hero = new Hero(p.slot, p.color, { shadow: false })
    gun.scale.setScalar(1.3)
    gun.position.set(-0.2, 0.95, 0.34)
    const bomb = mesh(bombGeo(0), vc, false); bomb.scale.setScalar(1.3); bomb.position.set(0.24, 0.62, -0.18)
    body.add(hero.root, gun, bomb)
    root.traverse((o) => { o.castShadow = !phone })
    body.traverse((o) => { o.castShadow = !phone })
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
    heroes.set(p.id, { root, body, hero, gun, g: PISTOL, bomb, tag, laser, kick: 0, ring, phase: 0, shove: 0 })
  }

  // Vật nhặt
  const bombG = [0, 1, 2].map(bombGeo)
  const lootOf = (k: Loot, g: number) => (k === 'gun' ? gunGeo(g) : k === 'frag' ? bombG[0] : k === 'fire' ? bombG[1] : k === 'smoke' ? bombG[2] : lootGeo[k])
  const drops = new Map<number, THREE.Group>()
  const haloG = new THREE.CylinderGeometry(0.42, 0.42, 1.5, 18, 1, true).translate(0, 0.75, 0)
  const haloM = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const halos = { gun: haloM('#ffb61e'), med: haloM('#22e37b'), nade: haloM('#ff7a3a'), ammo: haloM('#6ad8ff') }
  const projG = { nade: bombG[0], rocket: new Builder().cone(0.14, 0.5, '#ff4b3e', [0, 0, 0.2], [Math.PI / 2, 0, 0]).cyl(0.1, 0.1, 0.4, '#5a6b45', [0, 0, -0.2], [Math.PI / 2, 0, 0]).build() }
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
  const clouds = new Clouds(scene, fx, [bombG[1], bombG[2]], 1, phone)
  // Thùng tiếp tế treo dù
  const air = new THREE.Group(), box = mesh(lootGeo.crate, vc), dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 6, 0, 6.3, 0, 1.35).scale(1, 0.75, 1).translate(0, 2.6, 0), new THREE.MeshStandardMaterial({ color: '#ff7648', side: THREE.DoubleSide, roughness: 0.8 }))
  const ropes = mesh([0, 1, 2, 3].reduce((b, i) => b.cyl(0.02, 0.02, 2.6, '#202941', [Math.cos(i * 1.57 + 0.78) * 0.95, 1.8, Math.sin(i * 1.57 + 0.78) * 0.95], [Math.sin(i * 1.57 + 0.78) * 0.5, 0, -Math.cos(i * 1.57 + 0.78) * 0.5], 4), new Builder()).build(), vc, false)
  air.add(box, dome, ropes, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 26, 14, 1, true), haloM('#6ad8ff'))); air.visible = false; scene.add(air)
  type P3 = { x: number; y: number; z: number }
  const goalPos = (s: ZombieGame, x: number, z: number): P3 | null => { const g = s.goal; if (!g) return null; if (g.k !== 'fetch' && g.k !== 'nest') return g; return g.items.reduce<P3 | null>((b, i) => (!b || Math.hypot(i.x - x, i.z - z) < Math.hypot(b.x - x, b.z - z) ? i : b), null) }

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
  const torches = watch.map(() => { const l = new THREE.SpotLight('#fff1d0', 32, 32, 0.5, 0.65, 1.35); scene.add(l, l.target); return l })

  const nView = tps ? (watch.length === 3 ? 4 : watch.length) : 1
  let rects: Rect[] = []
  const cams = Array.from({ length: nView }, () => new THREE.PerspectiveCamera(tps ? 68 : 46, 1, 0.1, 1100))
  const huds = cams.map((_, i) => {
    const e = document.createElement('div')
    e.className = `z-vp ${nView > 1 ? 'split' : ''} ${phone ? 'pad' : ''}`
    e.innerHTML = tps ? '<div class="z-hurt"></div><div class="z-cross"></div><div class="z-me"><div class="z-row"><span class="nm"></span><small class="am"></small></div><div class="z-bar"><i></i></div><div class="ld"></div></div>' : '<div class="z-cards"></div>'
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
  let dist = 26, time = 0, shake = 0, bigT = 0, groan = 2, calm = 0, bossMax = 1, lastTop = '', ready = false
  // Tên do người chơi tự nhập nên phải thoát ký tự trước khi đưa vào HTML.
  const esc = (id: string) => (names.get(id)?.name ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const say = (t: string, s = 2.2) => { big.innerHTML = `<span class="${t.length > 16 ? 'long' : ''}">${t}</span>`; bigT = s }
  const gunSvg = (g: number) => `<svg viewBox="0 0 24 18">${g === FLAME ? '<path d="M2 9h13v3H2zM5 12h5v5H5zM16 11c1-4 3-4 3-8 4 4 5 8 2 11-3 1-5-1-5-3z"/>' : `<path d="${GUNICON[g]}"/>`}</svg>`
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
            const [w, ...p] = e.b as number[]
            const a = new THREE.Vector3(x, y - 0.1, z), pel = w === 2 || w === 9
            if (w === FLAME) { for (let i = 0; i < p.length; i += 3) { const d = new THREE.Vector3(p[i] - x, p[i + 1] - y, p[i + 2] - z); fx.emit({ x, y, z, vx: d.x * 2.6, vy: d.y * 2.6, vz: d.z * 2.6, n: 2, spread: 0.7, color: Math.random() > 0.5 ? '#ff7a1a' : '#ffc83a', size: 0.35, grow: 0.9, life: 0.4, glow: 0.8 }) } flash.position.set(x, y + 0.3, z); flash.intensity = 26; sfx('flame', near(x, z, 30) * 0.5); break }
            for (let i = 0; i < p.length; i += 3) { shotLines.push({ a, b: new THREE.Vector3(p[i], p[i + 1], p[i + 2]), t: 0.07 }); if (!pel || i < 9) fx.emit({ x: p[i], y: p[i + 1], z: p[i + 2], n: 2, spread: 2, color: '#ffe0a0', size: 0.1, life: 0.2, glow: 1 }) }
            while (shotLines.length > TR) shotLines.shift()
            fx.emit({ x, y, z, n: pel ? 7 : 3, spread: 1.6, color: '#ffc34a', size: pel ? 0.5 : 0.32, life: 0.09, glow: 1 })
            flash.position.set(x, y + 0.4, z); flash.intensity = pel ? 60 : 24
            const o = heroes.get(e.a); if (o) o.kick = ARMS[w].dmg > 60 || w === 2 ? 1 : 0.45
            sfx(ARMS[w].snd as 'smg', near(x, z, 45) * (w === 1 ? 0.5 : 0.7))
            if (ARMS[w].dmg > 60 && watch.includes(e.a)) shake = Math.max(shake, 0.12)
            break
          }
          case 'hit': { const c = GOO[e.a as ZKind]; fx.emit({ x, y, z, n: e.b ? 9 : 4, spread: 2.6, vy: 1, color: c, size: 0.2, life: 0.4, gravity: 9 }); huds.forEach((h, i) => { const m = at(watch[i]); if (m && Math.hypot(m.x - x, m.z - z) < 40) h.hit = 0.08 }); break }
          case 'die': {
            const k = e.a as ZKind
            if (k === 'nest') { fx.boom(x, y + 0.5, z, 0.7); sfx('boom', near(x, z, 60) * 0.7) } else corpses.push({ k, x, y, z, h: e.b, t: 0, dir: 1 })
            if (corpses.length > 26) corpses.shift()
            fx.emit({ x, y: y + 1, z, n: k === 'boss' || k === 'nest' ? 60 : 16, spread: 4, vy: 2, color: GOO[k], size: 0.3, life: 0.7, gravity: 12 })
            sfx('splat', near(x, z, 40))
            if (k === 'boss') { fx.boom(x, y + 1.5, z, 1.2); sfx('boom'); shake = 0.5 }
            break
          }
          case 'boom': fx.boom(x, y + 0.4, z, 1.15); sfx('boom', near(x, z, 60)); shake = Math.max(shake, 0.45 * near(x, z, 24)); flash.position.set(x, y + 1, z); flash.intensity = 160; break
          case 'launch': sfx('launch', near(x, z, 45)); break
          case 'spit': sfx('splat', near(x, z, 30) * 0.5); break
          case 'acid': fx.emit({ x, y: y + 0.2, z, n: 18, spread: 3, vy: 2, color: '#d4ff3a', size: 0.28, life: 0.6, gravity: 9, glow: 0.5 }); sfx('splat', near(x, z, 30) * 0.7); break
          case 'stomp': shake = Math.max(shake, 0.4); sfx('hit', near(x, z, 40)); fx.emit({ x, y: y + 0.2, z, n: 20, spread: 5, color: '#9a8fa8', size: 0.5, grow: 0.8, life: 0.7 }); break
          case 'ouch': { const i = watch.indexOf(e.a); if (i >= 0) { huds[i].hurt = 1; shake = Math.max(shake, 0.16) } sfx('hurt', near(x, z, 14) * 0.7); break }
          case 'down': say(tr('{0} gục rồi!', esc(e.a)), 1.8); sfx('down', 0.8); break
          case 'dead': sfx('lose', 0.6); break
          case 'saved': say(tr('{0} đứng dậy!', esc(e.a)), 1.4); sfx('heal'); fx.emit({ x, y: y + 1, z, n: 20, spread: 2, vy: 2, color: '#22e37b', size: 0.24, life: 0.8, glow: 1 }); break
          case 'loot': sfx(e.a === 'gun' ? 'rack' : e.a === 'drink' ? 'can' : 'pickup', near(x, z, 25)); break
          case 'wave': { const sp = eventOf(e.a as number); say(e.a === s.waves ? tr('Đợt cuối!') : sp ? tr('Đợt {0}', e.a) + '<br>' + tr(sp.name) : tr('Đợt {0}', e.a)) } sfx('wave'); playMusic('siege'); break
          case 'clear': playMusic('horror'); say(tr('Xong đợt {0}', e.a), 2); sfx('win', 0.6); break
          case 'goal': if (mission) { const l = mission.legs[(e.b as number) - 1]; say((e.a ? '' : `<small>${tr(l.name)}</small><br>`) + tr(l.tasks[e.a as number].t), 2.8) } sfx('wave', 0.7); break
          case 'horde': say(tr('Cả bầy đang tới!'), 1.8); sfx('groan', 1); sfx('roar', 0.7); shake = Math.max(shake, 0.2); playMusic('siege'); calm = 26; break
          case 'alarm': sfx('bell', 1); sfx('wave'); playMusic('siege'); calm = 60; break
          case 'safe': say(tr('An toàn rồi!'), 2.4); sfx('win', 0.7); playMusic('horror'); break
          case 'gate': sfx('lock', near(x, z, 40)); sfx('metal', near(x, z, 40) * 0.6); break
          case 'climb': sfx('wood', near(x, z, 16) * 0.4); break
          case 'land': sfx('land', near(x, z, 16) * 0.6); fx.emit({ x, y: y + 0.1, z, n: 8, spread: 2, color: '#9a8fa8', size: 0.35, grow: 0.6, life: 0.4 }); break
          case 'toss': sfx('swish', near(x, z, 25) * 0.6); break
          case 'burst': clouds.burst(e.a as number, x, y, z, near(x, z, 45)); break
          case 'shove': { sfx('swish', near(x, z, 25)); const o = heroes.get(e.a); if (o) o.shove = 1; break }
          case 'leap': sfx('roar', near(x, z, 30) * 0.7); break
          case 'pin': say(tr('{0} bị vồ! Bắn hoặc xô nó ra', esc(e.a)), 2); sfx('hurt', 0.8); break
          case 'patch': sfx('heal', near(x, z, 25)); fx.emit({ x, y: y + 1, z, n: 14, spread: 1.6, vy: 1.6, color: '#22e37b', size: 0.2, life: 0.7, glow: 1 }); break
          case 'supply': say(tr('Có tiếp tế thả xuống!'), 2); sfx('engine', 0.5); break
          case 'crate': sfx('land'); sfx('wood'); fx.emit({ x, y: 0.3, z, n: 26, spread: 4, color: '#c9a878', size: 0.5, grow: 0.8, life: 0.7 }); break
          case 'nest': say(e.a ? tr('Còn {0} ổ', e.a) : tr('Sạch ổ rồi!'), 1.6); break
          case 'got': sfx('item'); fx.emit({ x, y: y + 1, z, n: 18, spread: 2.4, vy: 2, color: '#ffd23f', size: 0.24, life: 0.7, glow: 1 }); break
          case 'done': sfx('win', 0.6); break
          case 'retry': say(tr('Đi lại chặng này, còn {0} lượt', e.a), 3.4); sfx('lose', 0.7); playMusic('horror'); break
          case 'bang': sfx('graze', near(x, z, 30) * 0.4); fx.emit({ x, y: 1.1, z, n: 5, spread: 2, vy: 1, color: '#ffce7a', size: 0.16, life: 0.35, glow: 0.8, gravity: 8 }); break
          case 'roar': shake = Math.max(shake, 0.35); sfx('roar', 1.2); sfx('down', 0.5); fx.emit({ x, y: 2.4, z, n: 26, spread: 6, color: '#ff4b3e', size: 0.4, life: 0.5, glow: 0.8 }); break
          case 'won': say(tr('Sống sót!'), 9); playMusic(null); sfx('win'); break
          case 'lost': say(tr('Thất thủ…'), 9); playMusic(null); sfx('lose'); break
          case 'spawn': if (e.a === 'boss') { bossMax = e.b || 1; say(tr('Trùm tới!'), 2.4); playMusic('boss'); sfx('roar', 1.2) } else if (!mission) fx.emit({ x, y: 0.4, z, n: 8, spread: 1.6, vy: 1.4, color: '#5a4f48', size: 0.6, grow: 0.8, life: 0.8 }); break
        }
      })
      if (calm > 0 && (calm -= dt) <= 0 && mission) playMusic('horror')
      if (dt && (groan -= dt) <= 0) { groan = 1.4 + Math.random() * 3; if (s.zeds.length) sfx('groan', 0.35 + Math.min(0.4, s.zeds.length * 0.02)) }

      // Nhìn xuyên nóc: ai vào nhà nào thì mở nắp nhà đó tới đúng tầng
      if (sp.open.size !== s.open.length || s.open.some((i) => !sp.open.has(i))) sp.open = new Set(s.open)
      let dirty = env.gates(s.open, dt || 1)
      if (s.cart) { if (sp.live.length) { sp.live[0].x = s.cart.x; sp.live[0].z = s.cart.z } else sp.live = [{ k: 'prop', x: s.cart.x, z: s.cart.z, w: 2.6, d: 6, h: 2.6, y: 0, b: -1, door: 0 }] } else if (sp.live.length) sp.live = []
      if (env.cart) { env.cart.visible = !!s.cart; if (s.cart) env.cart.position.set(s.cart.x, 0, s.cart.z) }
      if (!tps) env.houses.forEach((hv) => {
        const q = hv.q; let to = -1, low = 9
        for (const h of s.heroes) {
          if (h.st === 'dead') continue
          const dx = Math.abs(h.x - q.x) - q.w / 2, dz = h.z - q.z, F = Math.round(h.y / FH)
          if (dx < 0.9 && Math.abs(dz) - q.d / 2 < 0.9) { to = Math.max(to, F); low = Math.min(low, F) }
          else if (dx < 0.5 && dz < 0 && dz > -q.d / 2 - (q.fl * FH + (q.flat ? 1 : 3)) * 0.72) { to = Math.max(to, 0); low = 0 }
        }
        if (env.cut(hv, to < 0 ? 9 : to, to > low ? low : -1)) dirty = true
      })
      const hid = (x: number, y: number, z: number) => { if (tps) return false; const i = sp.inside(x, z); return i >= 0 && Math.round(y / FH) > env.houses[i].cut }

      // Zombie và xác
      for (const q of sets) q.n = 0
      let nb = 0
      const shadow = (x: number, y: number, z: number, k: number) => { if (nb < CAP * 2) { O.position.set(x, y + 0.05, z); O.rotation.set(0, 0, 0); O.scale.setScalar(k); O.updateMatrix(); blobs.setMatrixAt(nb++, O.matrix) } }
      let nn = 0
      for (const z of s.zeds) {
        if (hid(z.x, z.y, z.z)) continue
        if (z.k === 'nest') { if (nn < 8) { const b = 1 + Math.sin(time * 3 + z.id) * 0.06; O.position.set(z.x, z.y, z.z); O.rotation.set(0, z.id, 0); O.scale.set(b, 2 - b, b); O.updateMatrix(); nestIM.setMatrixAt(nn++, O.matrix); if (dt && Math.random() < dt * 4) fx.emit({ x: z.x, y: z.y + 1, z: z.z, n: 1, vy: 1.2, spread: 0.6, color: '#c8e04a', size: 0.22, life: 1, glow: 0.6 }) } continue }
        const cd = ZED[z.k].cd
        pose(z.k, z.x, z.y, z.z, z.h, time * (z.sl ? 1 : 2.2 + z.sp * 1.9) + z.id * 1.7, z.sp, z.atk > cd - 0.45 ? (cd - z.atk) / 0.45 : 0, 0, z.sl, z.va ? 1 : 0); shadow(z.x, z.y, z.z, SCALE[z.k])
      }
      nestIM.count = nn; nestIM.instanceMatrix.needsUpdate = true
      for (let i = corpses.length - 1; i >= 0; i--) {
        const c = corpses[i]
        c.t += dt
        if (c.t > 5) { corpses.splice(i, 1); continue }
        const f = clamp(c.t / 0.35, 0, 1)
        if (hid(c.x, c.y, c.z)) continue
        pose(c.k, c.x, c.y, c.z, c.h, c.x, 0, 0, f * f)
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
        o.root.position.set(h.x, h.y, h.z)
        o.root.rotation.y = h.yaw
        o.phase += h.mv * dt * 2.6
        o.kick = damp(o.kick, 0, 14, dt); o.shove = Math.max(0, o.shove - dt * 3.4)
        const dn = h.st === 'down' || !!h.pin, vault = h.va > 0 && !dn, busy = h.load > 0 && h.load < 1, aid = h.heal > 0
        o.body.rotation.x = damp(o.body.rotation.x, dn ? -1.35 : vault ? 0.55 : clamp(h.mv / 5, 0, 1) * 0.12, vault ? 18 : 8, dt)
        o.body.position.y = dn ? 0.22 : Math.abs(Math.sin(o.phase)) * 0.06 * clamp(h.mv, 0, 1)
        const run = clamp(h.mv / 4, 0, 1), sn = Math.sin(o.phase), cs = Math.cos(o.phase), up = -1.32 - h.pitch * 0.9 - o.kick * 0.3, push = Math.sin(o.shove * Math.PI)
        const legs: [number, number, number][] = vault ? [[-1.5, 0.2, 1.7], [-0.7, 0.3, 1.3]] : [[-sn * 0.95 * run, 0.04, Math.max(0, cs) * 1.2 * run], [sn * 0.95 * run, 0.04, Math.max(0, -cs) * 1.2 * run]]
        o.hero.set(dn ? { h: [0.3, Math.sin(time * 1.6) * 0.4, 0], l: [-0.3 + Math.sin(time * 3) * 0.3, 1.3, -0.4], r: [-1.3, 0.3, -0.6], ll: [-0.7, 0.3, 1], rl: [-0.1, 0.25, 0.3] } : aid ? { b: [0.2, 0.2, 0, -0.05], h: [0.4, -0.2, 0], l: [-1 + Math.sin(time * 9) * 0.2, -0.3, -1.4], r: [-1 - Math.sin(time * 9) * 0.2, -0.2, -1.4], ll: legs[0], rl: legs[1] } : { b: [0.05 + push * 0.2, 0.1 - push * 0.5, 0, 0], h: [-h.pitch * 0.5, -0.1, 0], r: [up, 0, -0.2], l: [busy ? -0.9 + Math.sin(time * 14) * 0.25 : up - 0.05, -0.5 + push * 0.3, busy ? -1.3 : -0.35], ll: legs[0], rl: legs[1] }, dt, 20)
        if (o.g !== h.g) { o.g = h.g; o.gun.geometry = gunGeo(h.g, names.get(h.id)?.color) }
        o.gun.visible = !dn && !aid
        o.gun.position.z = 0.34 - o.kick * 0.16 + push * 0.3
        o.gun.rotation.set(-h.pitch * 0.9 - o.kick * 0.25 + (busy ? 0.45 : 0), push * 1.2, busy ? 0.4 : 0)
        if (o.gun.visible && !vault) { o.gun.updateWorldMatrix(true, false); o.hero.reach(1, o.gun.localToWorld(V.set(0, -0.05, -0.02))); if (!busy) o.hero.reach(0, o.gun.localToWorld(V.set(0, -0.02, HOLD[h.g]))) }
        o.bomb.visible = !dn && h.b[h.bk] > 0; if (o.bomb.visible) o.bomb.geometry = bombG[h.bk]
        o.laser.visible = !tps && h.st === 'up' && !h.pin && !aid
        ;(o.ring.material as THREE.MeshBasicMaterial).opacity = dn ? 0.5 + Math.sin(time * 9) * 0.5 : 0.85
        o.ring.scale.setScalar(dn ? 1.6 : h.fast > 0 ? 1.15 + Math.sin(time * 8) * 0.08 : 1)
        o.ring.visible = !watch.includes(h.id) || dn
      }

      for (const d of s.drops) {
        let g = drops.get(d.id)
        const wide = d.k === 'gun'
        if (!g) { g = new THREE.Group(); const m = mesh(lootOf(d.k, d.g), vc, false); m.scale.setScalar(wide ? 1.5 : d.k === 'ammo' || d.k === 'med' ? 1.25 : 1.9); if (wide) m.rotation.z = 0.25; g.add(m, new THREE.Mesh(haloG, halos[wide ? 'gun' : d.k === 'med' || d.k === 'drink' ? 'med' : d.k === 'ammo' ? 'ammo' : 'nade'])); g.position.set(d.x, d.y, d.z); scene.add(g); drops.set(d.id, g) }
        g.visible = !hid(d.x, d.y, d.z)
        g.children[0].rotation.y = time * 1.6
        g.children[0].position.y = 0.6 + Math.sin(time * 2.4 + d.id) * 0.1
      }
      for (const [id, g] of drops) if (!s.drops.some((d) => d.id === id)) { scene.remove(g); drops.delete(id) }
      for (const p of s.projs) {
        let m = projs.get(p.id)
        if (!m) { m = p.k === 'acid' ? new THREE.Mesh(acidG, acidM) : new THREE.Mesh(projG[p.k as 'nade'], vc); m.position.set(p.x, p.y, p.z); projs.set(p.id, m); scene.add(m) }
        V.set(p.x, p.y, p.z)
        if (p.k === 'rocket' && V.distanceTo(m.position) > 0.01) m.lookAt(V.clone().multiplyScalar(2).sub(m.position))
        m.position.copy(V)
        if (p.k === 'nade') m.rotation.x += dt * 9
        if (dt) p.k === 'rocket' ? fx.emit({ x: p.x, y: p.y, z: p.z, n: 2, spread: 0.6, color: '#ffb03a', size: 0.4, life: 0.3, glow: 0.7 }) : p.k === 'acid' && fx.emit({ x: p.x, y: p.y, z: p.z, spread: 0.4, color: '#d4ff3a', size: 0.2, life: 0.3, glow: 0.5 })
      }
      for (const [id, m] of projs) if (!s.projs.some((p) => p.id === id)) { scene.remove(m); projs.delete(id) }

      // Mục tiêu
      const g = s.goal
      zone.visible = !!g && g.k !== 'fetch' && g.k !== 'nest' && g.k !== 'boss'
      if (g && zone.visible) { zone.position.set(g.x, 0, g.z); zoneRing.scale.setScalar(g.r + Math.sin(time * 3) * 0.08); zoneFill.scale.setScalar(Math.max(0.01, g.r * Math.sqrt(g.k === 'defend' ? g.hp : g.v))); zone.children[2].visible = g.k !== 'escort'; ringM.color.set(g.k === 'defend' && g.hp < 0.35 ? '#ff4b3e' : '#ffd23f') }
      const list = (g?.k === 'fetch' || g?.k === 'nest') && mission ? g.items : []
      for (const it of list) {
        let o = items.get(it.id)
        if (!o) { const st = mission!.legs[s.wave - 1].tasks[s.task]; o = new THREE.Group(); const m = mesh(itemGeo(st?.k === 'fetch' ? st.item : 'can'), vc, false); m.visible = st?.k === 'fetch'; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 22, 14, 1, true).translate(0, 11, 0), beamM); o.add(m, b); o.position.set(it.x, it.y, it.z); scene.add(o); items.set(it.id, o) }
        o.children[0].rotation.y = time * 1.5; o.children[0].position.y = 1 + Math.sin(time * 2.2 + it.id) * 0.12
      }
      for (const [id, o] of items) if (!list.some((q) => q.id === id)) { scene.remove(o); items.delete(id) }
      air.visible = !!s.crate
      if (s.crate) { air.position.set(s.crate.x, s.crate.y, s.crate.z); air.rotation.y = time * 0.3; air.rotation.z = Math.sin(time * 1.3) * 0.08 }
      env.tick(time, dt)
      clouds.update(s.field, s.lob, s.time, dt, cams[0])

      let n = 0
      for (let i = shotLines.length - 1; i >= 0; i--) { const t = shotLines[i]; t.t -= dt; if (t.t <= 0) { shotLines.splice(i, 1); continue } O.position.copy(t.a); O.lookAt(t.b); O.scale.set(1, 1, t.a.distanceTo(t.b)); O.updateMatrix(); tracers.setMatrixAt(n++, O.matrix) }
      tracers.count = n
      tracers.instanceMatrix.needsUpdate = true
      flash.intensity = damp(flash.intensity, 0, 20, dt)
      env.fires.forEach((f) => { if (dt && Math.random() < 0.5 && s.heroes.some((h) => Math.hypot(h.x - f.x, h.z - f.z) < 34)) fx.emit({ x: f.x, y: f.y, z: f.z, vy: 1.7, spread: 0.3, color: Math.random() > 0.4 ? '#ff8a2a' : '#ffd84a', size: 0.42, life: 0.5, glow: 0.9 }) })
      fx.update(dt)
      shake = Math.max(0, shake - dt * 1.3)

      const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake
      if (tps) cams.forEach((c, i) => {
        // Gục hẳn (hoặc ô trống) thì xem đồng đội còn đứng.
        let h: HeroS | undefined = at(watch[i])
        if (!h || h.st === 'dead') h = s.heroes.find((o) => o.st === 'up') ?? h ?? s.heroes[0]
        const p = camPose(sp, h)
        c.position.set(p.x + jx, p.y + jy, p.z)
        c.lookAt(p.x + p.dx + jx, p.y + p.dy + jy, p.z + p.dz)
        const l = torches[i]
        if (l) { l.position.set(h.x + p.dx * 0.5, h.y + 1.6, h.z + p.dz * 0.5); l.target.position.set(h.x + p.dx * 9, h.y + 1.4 + p.dy * 9, h.z + p.dz * 9) }
      })
      else {
        const al = s.heroes.filter((h) => h.st !== 'dead')
        // Máy đi lạc thì mặc kệ, khung hình bám theo người thật
        const real = al.filter((h) => !names.get(h.id)?.bot), kept = real.length ? al.filter((h) => real.some((q) => Math.hypot(q.x - h.x, q.z - h.z) < 11)) : al
        const g = kept.length ? kept : s.heroes
        const x0 = Math.min(...g.map((h) => h.x)), x1 = Math.max(...g.map((h) => h.x)), z0 = Math.min(...g.map((h) => h.z)), z1 = Math.max(...g.map((h) => h.z))
        const want = clamp(Math.max((x1 - x0) * 0.95 / Math.max(1, stage.W / stage.H / 1.6), (z1 - z0) * 1.5) + 13, 18, 46)
        const k = ready ? 3 : 1e3
        dist = damp(dist, want, k * 0.7, dt || 0.016)
        const my = g.reduce((a, h) => a + h.y, 0) / g.length
        look.set(damp(look.x, (x0 + x1) / 2, k, dt || 0.016), damp(look.y, my, k, dt || 0.016), damp(look.z, (z0 + z1) / 2 + 1, k, dt || 0.016))
        ready = true
        cams[0].position.set(look.x + jx, look.y + dist * 0.8 + jy, look.z + dist * 0.62)
        cams[0].lookAt(look.x + jx, look.y + jy, look.z)
      }

      const eye = tps ? at(watch[0]) ?? s.heroes[0] : look
      if (env.focus(eye.x, eye.z)) dirty = true
      if (s.cart) dirty = true
      // TV đủ sức đổ bóng cả bầy, hai khung hình một lần
      if (dirty || (!phone && (odd = !odd))) stage.renderer.shadowMap.needsUpdate = true

      // HUD
      const boss = s.zeds.find((z) => z.k === 'boss')
      const bar = (v: number, c: string) => `<div class="z-bar ${c}"><i style="width:${clamp(v * 100, 0, 100)}%"></i></div>`
      const bossBar = boss ? bar(boss.hp / Math.max(bossMax, boss.hp), 'low z-boss') : ''
      if (mission) { const k = `${s.mission}${getLang()}`; if (k !== briefKey) { briefKey = k; brief.innerHTML = `<small>${tr('Màn {0}', s.mission)} · ${tr('{0} chặng', s.waves)}</small><b>${tr(mission.name)}</b><p>${tr(mission.story)}</p>` } brief.classList.toggle('off', s.phase !== 'intro' || s.timer < 0.6) }
      const pips = mission ? `<div class="z-pips">${mission.legs.map((_, i) => `<i class="${i + 1 < s.wave ? 'on' : i + 1 === s.wave ? 'now' : ''}"></i>`).join('')}<em>${'♥'.repeat(s.lives)}</em></div>` : ''
      const tt = mission ? pips + (s.phase === 'wave' && g ? `<div class="z-goal">${tr(goalText(mission, s.wave - 1, s.task, g))}</div>${boss ? bossBar : g.k === 'defend' ? bar(g.hp, g.hp < 0.35 ? 'low' : '') + bar(g.v, 'gold') : g.k === 'hold' || g.k === 'escort' || (g.k === 'reach' && g.v > 0) ? bar(g.v, 'gold') : ''}` : s.phase === 'rest' ? `<div class="z-goal">${tr(mission.legs[s.wave - 1].name)}</div>` + tr('Cửa mở sau {0} giây', Math.ceil(s.timer)) : '') : `<b>${s.waves ? tr('Đợt {0}/{1}', Math.max(1, s.wave), s.waves) : tr('Đợt {0}', Math.max(1, s.wave))}</b>` + (s.phase === 'rest' ? tr('Zombie tới sau {0} giây', Math.ceil(s.timer)) : boss ? bossBar : s.phase === 'wave' ? tr('Còn {0}', s.left) : '')
      if (tt !== lastTop) { lastTop = tt; top.innerHTML = tt }
      if (bigT > 0 && (bigT -= dt) <= 0) big.innerHTML = ''
      if (tps) huds.forEach((h, i) => {
        h.hurt = Math.max(0, h.hurt - dt * 2.2)
        h.hit = Math.max(0, h.hit - dt)
        const me = at(watch[i])
        if (!me) return
        h.q('.z-hurt').style.opacity = String(Math.max(h.hurt * 0.8, me.st !== 'up' ? 0.7 : me.hp < 30 ? 0.35 + Math.sin(time * 6) * 0.15 : 0))
        h.q('.z-cross').classList.toggle('hit', h.hit > 0)
        const key = [Math.ceil(me.hp), me.g, me.mag, me.res, me.b, me.bk, me.kit, me.pin > 0, Math.round(me.heal * 20), Math.round(me.load * 20), me.st, Math.round(me.rev * 20), Math.ceil(me.bleed), getLang()].join()
        if (key === h.key) return
        h.key = key
        h.q('.nm').textContent = me.st === 'down' ? tr('Chờ cứu {0}', Math.ceil(me.bleed)) : me.st === 'dead' ? tr('Chờ hồi sinh') : me.pin ? tr('Bị vồ!') : nView > 1 ? names.get(me.id)!.name : ''
        h.q('.am').innerHTML = me.st === 'up' ? `${gunSvg(me.g)}<b>${me.load > 0 && me.load < 1 ? '···' : me.mag}</b><small>${me.g === PISTOL ? '∞' : me.res}</small>` : ''
        h.q('.ld').style.width = (me.heal || me.load) * 100 + '%'
        const b = h.q('.z-bar')
        b.className = `z-bar ${me.st === 'down' ? 'rev' : me.hp < 35 ? 'low' : ''}`
        ;(b.firstElementChild as HTMLElement).style.width = (me.st === 'down' ? me.rev * 100 : me.hp) + '%'
      })
      else {
        const key = s.heroes.map((h) => [Math.ceil(h.hp / 2), h.g, h.mag, h.load > 0 && h.load < 1, h.b, h.bk, h.kit, h.pin > 0, h.heal > 0, h.st, Math.round(h.rev * 20), Math.ceil(h.bleed)].join()).join('|') + getLang()
        if (key !== huds[0].key) {
          huds[0].key = key
          huds[0].q('.z-cards').className = 'z-cards' + (s.heroes.length > 5 ? ' many' : '')
          huds[0].q('.z-cards').innerHTML = s.heroes.map((h) => { const p = names.get(h.id)!, dn = h.st === 'down', bad = dn || h.pin; return `<div class="z-card ${h.st === 'dead' ? 'gone' : bad ? 'sos' : ''}" style="--c:${p.color}"><div class="z-row"><span></span>${dn ? `<b>${Math.ceil(h.bleed)}</b>` : h.st === 'dead' ? '' : h.pin ? '<b>!</b>' : `${gunSvg(h.g)}<b>${h.load > 0 && h.load < 1 ? '···' : h.mag}</b>${h.kit ? '<u></u>'.repeat(h.kit) : ''}`}</div><div class="z-bar ${dn ? 'rev' : h.hp < 35 ? 'low' : ''}"><i style="width:${dn ? h.rev * 100 : h.hp}%"></i></div></div>` }).join('')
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
        V.set(p.x, p.y + (tps ? 1.8 : 1.2), p.z).applyMatrix4(c.matrixWorldInverse)
        const back = V.z > -0.1
        V.set(p.x, p.y + (tps ? 1.8 : 1.2), p.z).project(c)
        let sx = back ? -V.x : V.x, sy = back ? -0.9 : V.y
        const inside = !back && Math.abs(sx) < 0.93 && Math.abs(sy) < 0.68
        if (!tps && inside) { el.style.display = 'none'; return }
        if (!inside) { const m = Math.max(Math.abs(sx) / 0.93, Math.abs(sy) / 0.62, 1e-3); if (m > 1 || back) { sx /= m; sy /= m } }
        const r = rects[i]
        el.style.transform = `translate(${((sx + 1) / 2) * r.w}px, ${((1 - sy) / 2) * r.h}px)`
        const lift = p.y - from.y
        el.textContent = (lift > 1.5 ? '▲ ' : lift < -1.5 ? '▼ ' : '') + Math.round(Math.hypot(p.x - from.x, p.z - from.z)) + ' m'
      })
      stage.render(cams, rects, dt, (i) => { for (const [id, o] of heroes) o.tag.visible = id !== watch[i] && o.root.position.distanceTo(cams[i].position) > 4.5 })
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); stage.dispose() },
  }
}
