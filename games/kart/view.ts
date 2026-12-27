import { clamp, damp, EventReader, getLang, lerpAngle, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { EngineSound, playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, blobShadow, Hero, label, mesh, paint, Particles, splitRects, Stage, tint, type Rect } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { ICON } from './icons'
import { parts } from './parts'
import { buildWorld } from './scenery'
import { BOX_LATS, type KartGame, type KartState } from './sim'
import { buildTrack, CUPS, trackOf, trackTitle } from './track'
import { CAR_IDS, CARS, GOAL, stageNo, stageOf, type Car } from './tour'

interface KartObj { root: THREE.Group; body: THREE.Group; hero: Hero; wheels: THREE.Object3D[]; shield: THREE.Mesh; tag: THREE.Sprite; roll: number; scale: number ; car: string; kit?: THREE.Mesh }
interface Cam { cam: THREE.PerspectiveCamera; h: number; y: number; init: boolean; shake: number; el: HTMLElement; key: string; q: Record<string, HTMLElement> }


export function createView(el: HTMLElement, ctx: ViewCtx): GameView<KartGame> {
  const T = buildTrack(trackOf(ctx.options))
  const phone = ctx.mode === 'phone'
  const stage = new Stage(el, { maxDpr: phone ? 1.4 : 1.6 })
  stage.fit = 1.6
  const { scene } = stage
  buildWorld(scene, T)
  stage.ambient(...T.theme.sky, T.theme.ground, T.theme.night ? 0.8 : 0.5)
  // Cảnh vật đứng yên nên bóng đổ chỉ cần tính một lần.
  stage.renderer.shadowMap.autoUpdate = false
  stage.renderer.shadowMap.needsUpdate = true
  const fx = new Particles(1600)
  scene.add(fx.points)

  const body = paint({ roughness: 0.38, metalness: 0.12 })
  const karts = new Map<string, KartObj>()
  for (const p of ctx.players) {
    const wg = tint(parts.wheel, p.color)
    const root = new THREE.Group()
    root.rotation.order = 'YXZ'
    const b = new THREE.Group()
    b.add(mesh(tint(parts.kart, p.color), body))
    const hero = new Hero(p.slot, p.color)
    hero.root.position.set(0, 0.48, -0.3)
    b.add(hero.root)
    const wheels = ([[-0.82, 0.36, 0.98], [0.82, 0.36, 0.98], [-0.84, 0.36, -0.98], [0.84, 0.36, -0.98]] as const).map(([x, y, z]) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      g.add(mesh(wg, body))
      b.add(g)
      return g
    })
    b.traverse((o) => { o.castShadow = false })
    const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 2), new THREE.MeshBasicMaterial({ color: '#5ff0ff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }))
    shield.position.y = 0.9
    const tag = label(p.name, p.color)
    tag.position.y = 3
    root.add(b, blobShadow(1.7), shield, tag)
    root.children[1].position.y = 0.06
    scene.add(root)
    karts.set(p.id, { root, body: b, hero, wheels, shield, tag, roll: 0, scale: 1, car: '' })
  }

  // Hộp quà
  const q = tint(parts.gift)
  const boxM = new THREE.InstancedMesh(q, paint({ emissive: '#ffb61e', emissiveIntensity: 0.22 }), T.boxes.length * BOX_LATS.length)
  boxM.frustumCulled = false
  scene.add(boxM)
  const boxAt = T.boxes.flatMap((i) => BOX_LATS.map((l) => { const c = T.pts[i]; return new THREE.Vector3(c.x + c.nx * l, c.y + 1.2, c.z + c.nz * l) }))
  const boxS = boxAt.map(() => 1)
  const O = new THREE.Object3D()

  const oilG = new THREE.CircleGeometry(1.7, 18).rotateX(-Math.PI / 2)
  const oilM = new THREE.MeshStandardMaterial({ color: '#2a1f52', roughness: 0.08, metalness: 0.75, polygonOffset: true, polygonOffsetFactor: -5 })
  const rocG = tint(parts.rocket)
  const drops = new Map<number, THREE.Mesh>()

  // Khung nhìn
  const humans = ctx.players.filter((p) => !p.bot).slice(0, 4)
  const spect = ctx.mode === 'spectate' || (!phone && !humans.length)
  const watch = phone ? [ctx.focus!] : spect ? [ctx.players[0].id] : humans.map((p) => p.id)
  const nView = watch.length === 3 ? 4 : watch.length
  let rects: Rect[] = []
  const cams: Cam[] = []
  for (let i = 0; i < nView; i++) {
    const e = document.createElement('div')
    e.className = `k-vp ${nView > 1 ? 'split' : ''} ${phone ? 'pad' : ''}`
    e.innerHTML = '<div class="k-lap"><div class="k-name"><i></i><span></span></div><div class="k-lp"></div></div><div class="k-item none"><div class="k-ic" style="display:contents"></div><b></b></div><div class="k-rank"></div><div class="k-mid"></div>'
    stage.hud.append(e)
    const g = (s: string) => e.querySelector<HTMLElement>(s)!
    cams.push({ cam: new THREE.PerspectiveCamera(66, 1, 0.3, 1200), h: 0, y: 0, init: false, shake: 0, el: e, key: '', q: { lap: g('.k-lp'), item: g('.k-item'), ic: g('.k-ic'), n: g('.k-item b'), rank: g('.k-rank'), mid: g('.k-mid'), dot: g('.k-name i'), name: g('.k-name span') } })
  }
  const map = document.createElement('canvas')
  map.className = 'k-map'
  if (!phone) stage.hud.append(map)
  const bx = T.pts.reduce((m, p) => ({ x0: Math.min(m.x0, p.x), x1: Math.max(m.x1, p.x), z0: Math.min(m.z0, p.z), z1: Math.max(m.z1, p.z) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 })
  const layout = () => {
    rects = splitRects(nView, stage.W, stage.H)
    rects.forEach((r, i) => Object.assign(cams[i].el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }))
    cams.forEach((c, i) => { c.el.classList.toggle('mir', rects[i].x > 0); c.el.style.setProperty('--u', String(clamp(Math.min(rects[i].w / 46, rects[i].h / 24), 9, 34))) })
    const ms = Math.min(stage.W, stage.H) * (nView > 1 ? 0.24 : 0.26)
    map.width = map.height = Math.round(ms * 1.5)
    map.style.setProperty('--m', String(ms))
    Object.assign(map.style, nView > 1 ? { left: '50%', top: nView === 2 ? '84%' : '50%' } : { left: stage.W - ms * 0.62 + 'px', top: stage.H - ms * 0.62 + 'px' })
  }
  layout()
  const drawMap = (s: KartGame) => {
    const g = map.getContext('2d')!
    const W = map.width
    const k = (W * 0.84) / Math.max(bx.x1 - bx.x0, bx.z1 - bx.z0)
    // Lật trục x để rẽ phải trên đường cũng là phải trên bản đồ.
    const px = (x: number) => W / 2 - (x - (bx.x0 + bx.x1) / 2) * k
    const pz = (z: number) => W / 2 - (z - (bx.z0 + bx.z1) / 2) * k
    g.clearRect(0, 0, W, W)
    g.lineJoin = 'round'
    for (const [w, c] of [[W * 0.06, '#1b1530'], [W * 0.034, '#fff4dc']] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); T.pts.forEach((p, i) => (i % 4 ? 0 : g.lineTo(px(p.x), pz(p.z)))); g.closePath(); g.stroke() }
    for (const kt of [...s.karts].reverse()) {
      const p = ctx.players.find((x) => x.id === kt.id)!
      g.beginPath(); g.arc(px(kt.x), pz(kt.z), W * (p.bot ? 0.026 : 0.038), 0, 7); g.fillStyle = p.color; g.fill(); g.lineWidth = W * 0.01; g.strokeStyle = '#1b1530'; g.stroke()
    }
  }

  const engines = watch.map(() => new EngineSound())
  const evs = new EventReader()
  const meta = new Map(ctx.players.map((p) => [p.id, p]))
  let time = 0
  let spT = 0
  let flash = 0
  let mapT = 0
  playMusic(null)
  const weather = T.theme.props === 'snow' || T.theme.props === 'lava' ? T.theme.props : null
  const S = ctx.options.mode === 'tour' ? stageOf(ctx.options) : null
  const cup = S ? `${tr('Chặng {0}', stageNo(ctx.options))}: ` : ctx.options.mode === 'cup' ? `${tr('Chặng {0}/{1}', (Number(ctx.options.leg) || 0) + 1, CUPS[ctx.options.cup].length)}: ` : ''

  const goal = S ? tr(GOAL[S.k], S.at[0]) + (S.k === 'place' ? '' : ' · ★★★ ' + S.at[2]) : ''
  const now = (s: KartGame) => (s.goal!.k === 'place' ? goal : s.goal!.k === 'time' ? `${s.goal!.v} s · ★★★ ${S!.at[2]} s` : `${tr(s.goal!.k === 'mini' ? 'Bứt tốc' : 'Trúng')} ${s.goal!.v}/${S!.at[2]}`)
  // Mỗi loại xe một dáng: tỉ lệ thân và món phụ tùng riêng
  const kit = Object.fromEntries(CAR_IDS.map((id) => {
    const b = new Builder()
    if (id === 'light') b.cyl(0.05, 0.05, 1.5, '#fff4dc', [0.55, 1.5, -1.05], undefined, 8).bevel(0.7, 0.42, 0.06, 0.03, '#ffd23f', [0.2, 2.05, -1.05])
    if (id === 'heavy') b.bevel(1.9, 0.5, 0.35, 0.12, '#aab2c0', [0, 0.5, 1.62]).cyl(0.13, 0.13, 1.1, '#6a7286', [-0.62, 1.35, -1.05], undefined, 12).cyl(0.13, 0.13, 1.1, '#6a7286', [0.62, 1.35, -1.05], undefined, 12).cyl(0.17, 0.17, 0.14, '#2a2636', [-0.62, 1.92, -1.05], undefined, 12).cyl(0.17, 0.17, 0.14, '#2a2636', [0.62, 1.92, -1.05], undefined, 12)
    if (id === 'drift') b.bevel(2, 0.1, 0.55, 0.04, '#1b1530', [0, 1.55, -1.4]).box(0.1, 0.7, 0.2, '#fff4dc', [-0.7, 1.2, -1.4]).box(0.1, 0.7, 0.2, '#fff4dc', [0.7, 1.2, -1.4])
    if (id === 'dash') for (const x of [-0.7, 0.7]) b.cyl(0.26, 0.2, 1.3, '#ff4b3e', [x, 0.95, -1], [Math.PI / 2, 0, 0], 16).cyl(0.2, 0.27, 0.2, '#2a2636', [x, 0.95, -1.72], [Math.PI / 2, 0, 0], 16)
    if (id === 'even') b.ball(0.12, '#ffcf5a', [0, 0.78, 1.5], undefined, 10)
    return [id, b.build()]
  })) as Record<Car, THREE.BufferGeometry>
  const dress = (o: KartObj, car: Car) => {
    o.kit?.removeFromParent()
    o.kit = mesh(kit[car], body, false); o.body.add(o.kit)
    const [x, y, z] = CARS[car].size
    o.body.scale.set(x, y, z)
  }

  const camera = (c: Cam, k: KartState, dt: number, s: KartGame) => {
    if (!c.init) { c.h = k.h; c.y = k.y; c.init = true }
    c.h = lerpAngle(c.h, k.h, 1 - Math.exp(-(k.dr ? 4.4 : 7) * dt))
    c.y = damp(c.y, k.y, 9, dt)
    c.shake = Math.max(0, c.shake - dt * 2.4)
    const intro = clamp((s.count - 1.4) / 2.2, 0, 1)
    const ang = c.h + intro * 2.6 + (k.fin ? Math.PI * 0.85 + Math.sin(time * 0.4) * 0.5 : 0)
    const dist = 6.3 + intro * 5
    const sx = (Math.random() - 0.5) * c.shake, sy = (Math.random() - 0.5) * c.shake
    c.cam.position.set(k.x - Math.sin(ang) * dist + sx, c.y + 3.05 + intro * 2 + sy, k.z - Math.cos(ang) * dist)
    const l = k.fin || intro ? 0 : 5
    c.cam.lookAt(k.x + Math.sin(c.h) * l + sx, c.y + 1.25 + sy, k.z + Math.cos(c.h) * l)
    c.cam.fov = damp(c.cam.fov, 64 + clamp(k.sp / 41, 0, 1) * 9 + (k.bo > 0 ? 12 : 0), 6, dt)
  }
  const vol = (x = 0, z = 0) => { let d = Infinity; for (const w of watch) { const k = karts.get(w)?.root.position; if (k) d = Math.min(d, Math.hypot(k.x - x, k.z - z)) } return clamp(1.1 - d / 70, 0, 1) }

  return {
    render(s, dt) {
      time += dt
      if (spect && (spT -= dt) <= 0) { spT = 9; watch[0] = s.karts[Math.floor(Math.random() * Math.min(4, s.karts.length))].id; const o = [...s.karts].sort((a, b) => a.rank - b.rank)[Math.floor(Math.random() * 3) % s.karts.length]; watch[0] = o.id; cams[0].init = false }
      for (const k of s.karts) {
        const o = karts.get(k.id)
        if (!o) continue
        if (o.car !== k.car) { o.car = k.car; dress(o, k.car) }
        o.scale = damp(o.scale, k.sm > 0 ? 0.55 : 1, 8, dt)
        o.roll = damp(o.roll, k.st * clamp(k.sp / 30, 0, 1) * 0.1 + k.dr * 0.08, 8, dt)
        o.root.position.set(k.x, k.y, k.z)
        o.root.rotation.set(-k.pit, k.h, 0)
        o.root.scale.setScalar(o.scale)
        // Xoay thêm phần thân theo hướng trượt cho rõ dáng drift.
        o.body.rotation.set(0, -k.dr * 0.38 + (k.spin > 0 ? (1.15 - k.spin) * 16.4 : 0), o.roll)
        o.body.position.y = Math.sin(clamp(k.hop, 0, 1) * Math.PI) * 0.45 + (k.off ? Math.abs(Math.sin(time * 34 + k.x)) * 0.07 : Math.sin(time * 41 + k.z) * 0.008)
        o.hero.set(k.spin > 0 ? { b: [-0.1, 0, 0, -0.34], h: [-0.2, Math.sin(time * 14) * 0.5, 0], l: [-0.5, 2.3, -0.3], r: [-0.5, 2.3, -0.3], ll: [-1.5, 0.12, 1], rl: [-1.5, 0.12, 1] } : { b: [0.06 + (k.sp > 26 ? 0.08 : 0), -k.st * 0.14, k.st * 0.16, -0.34], h: [0, -k.st * 0.42, k.st * 0.1], l: [-1.25 + k.st * 0.3, 0.02, -0.5], r: [-1.25 - k.st * 0.3, 0.02, -0.5], ll: [-1.5, 0.1, 0.9], rl: [-1.5, 0.1, 0.9] }, dt, 14)
        o.wheels.forEach((w, i) => { if (i < 2) w.rotation.y = -k.st * 0.42; w.children[0].rotation.x += (k.sp * dt) / 0.36 })
        const lit = Math.max(k.sh, k.star)
        o.shield.visible = lit > 0 && (lit > 1.5 || Math.sin(time * 18) > 0)
        ;(o.shield.material as THREE.MeshBasicMaterial).color.setHSL(k.star > 0 ? (time * 1.4) % 1 : 0.52, 1, 0.65)
        if (k.star > 0 && dt) fx.emit({ x: k.x, y: k.y + 0.9, z: k.z, n: 2, spread: 3, color: ['#ffd83a', '#ff7fb8', '#5ff0ff'][Math.floor(Math.random() * 3)], size: 0.34, life: 0.5, glow: 1 })
        if (k.tow > 0.15 && dt) for (const sd of [-1, 1]) fx.emit({ x: k.x + Math.cos(k.h) * sd * 1.3 + Math.sin(k.h) * 3, y: k.y + 0.5 + Math.random(), z: k.z - Math.sin(k.h) * sd * 1.3 + Math.cos(k.h) * 3, vx: Math.sin(k.h) * (k.sp - 26), vz: Math.cos(k.h) * (k.sp - 26), color: '#ffffff', size: 0.12 + k.tow * 0.14, life: 0.25, glow: 0.8 })
        o.shield.rotation.y = time * 2
        if (!dt) continue
        const fx0 = Math.sin(k.h), fz = Math.cos(k.h)
        const bxp = k.x - fx0 * 1.4, bz = k.z - fz * 1.4
        if (k.bo > 0) fx.emit({ x: bxp, y: k.y + 0.6, z: bz, vx: -fx0 * 7, vz: -fz * 7, spread: 1.4, n: 2, color: Math.random() > 0.5 ? '#ff7a1a' : '#ffe27a', size: 0.42, life: 0.2, glow: 1 })
        if (k.dr) for (const sd of [-1, 1]) {
          const wx = bxp + fz * sd * 0.85, wz = bz - fx0 * sd * 0.85
          if (Math.random() < 0.4) fx.emit({ x: wx, y: k.y + 0.2, z: wz, spread: 0.8, vy: 0.8, color: '#d8d2e6', size: 0.28, grow: 0.7, life: 0.45 })
          if (k.ch) fx.emit({ x: wx, y: k.y + 0.15, z: wz, vx: -fx0 * 3, vy: 2.5, vz: -fz * 3, spread: 2.2, color: k.ch === 2 ? '#ff7a1a' : '#5fd0ff', size: 0.24, life: 0.3, glow: 1, gravity: 8 })
        }
        if (k.off && k.sp > 6 && Math.random() < 0.5) fx.emit({ x: bxp, y: k.y + 0.2, z: bz, vy: 1.6, spread: 1.2, color: T.theme.ground2, size: 0.3, grow: 0.7, life: 0.5 })
      }
      boxAt.forEach((p, i) => {
        boxS[i] = damp(boxS[i], s.boxes[i] ? 1 : 0, 12, dt)
        O.position.copy(p)
        O.position.y += Math.sin(time * 2.2 + i) * 0.16
        O.rotation.set(0.35, time * 1.5 + i, 0)
        O.scale.setScalar(Math.max(boxS[i], 0.001))
        O.updateMatrix()
        boxM.setMatrixAt(i, O.matrix)
      })
      boxM.instanceMatrix.needsUpdate = true
      for (const d of s.drops) {
        let m = drops.get(d.id)
        if (!m) { m = d.k === 'oil' ? new THREE.Mesh(oilG, oilM) : new THREE.Mesh(rocG, body); drops.set(d.id, m); scene.add(m) }
        m.position.set(d.x, d.y + (d.k === 'oil' ? 0.06 : 0.9), d.z)
        m.rotation.y = d.h
        if (d.k === 'rocket' && dt) { m.rotation.z = time * 9; fx.emit({ x: d.x, y: d.y + 0.9, z: d.z, spread: 0.6, n: 2, color: '#ffb03a', size: 0.4, life: 0.25, glow: 0.8 }); fx.emit({ x: d.x, y: d.y + 0.9, z: d.z, spread: 0.4, color: '#9a94ac', size: 0.5, grow: 1, life: 0.6 }) }
      }
      for (const [id, m] of drops) if (!s.drops.some((d) => d.id === id)) { scene.remove(m); drops.delete(id) }

      evs.read(s.ev, (e) => {
        const v = vol(e.x, e.z)
        const shake = (r: number, a: number) => cams.forEach((c, i) => { const k = karts.get(watch[i])?.root.position; if (k && Math.hypot(k.x - (e.x ?? 1e5), k.z - (e.z ?? 0)) < r) c.shake = Math.max(c.shake, a) })
        const mine = watch.includes(e.a)
        switch (e.k) {
          case 'count': sfx('tick'); break
          case 'go': sfx('go'); playMusic('race'); break
          case 'bump': sfx('hit', v * 0.6); shake(4, 0.25); fx.emit({ x: e.x!, y: e.y! + 0.6, z: e.z!, n: 10, spread: 5, color: '#ffe9a8', size: 0.2, life: 0.35, glow: 1, gravity: 10 }); break
          case 'boost': sfx('boost', mine ? 1 : v * 0.5); break
          case 'mini': if (mine) sfx('boost', 0.6); break
          case 'shield': sfx('shield', v); break
          case 'drop': sfx('splat', v); break
          case 'star': sfx('heal', v); sfx('shield', v); break
          case 'steal': sfx('item', mine || watch.includes(e.b) ? 1 : v * 0.5); fx.emit({ x: e.x!, y: e.y! + 1.4, z: e.z!, n: 14, spread: 4, vy: 3, color: '#b08aff', size: 0.3, life: 0.6, glow: 0.8 }); break
          case 'launch': sfx('launch', v); break
          case 'box': sfx('pickup', v * 0.7); fx.emit({ x: e.x!, y: e.y!, z: e.z!, n: 16, spread: 6, vy: 2, color: '#ffb61e', size: 0.36, life: 0.5, gravity: 9 }); break
          case 'slip': sfx('spin', v); shake(3, 0.3); break
          case 'block': sfx('shield', v); fx.emit({ x: e.x!, y: e.y! + 1, z: e.z!, n: 20, spread: 7, color: '#5ff0ff', size: 0.4, life: 0.5, glow: 1 }); break
          case 'boom': sfx('boom', v); shake(16, 0.9); fx.boom(e.x!, e.y!, e.z!, 0.9); break
          case 'bolt': sfx('zap'); flash = 0.35; break
          case 'lap': if (mine) sfx('heal', 0.7); break
          case 'finish': if (mine) sfx('win'); break
        }
      })
      fx.update(dt)
      if (dt && weather) cams.forEach(({ cam: c }) => { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 4 + Math.random() * 26; fx.emit({ x: c.position.x + Math.cos(a) * r, y: c.position.y + (weather === 'snow' ? 8 : -3) * Math.random() + 1, z: c.position.z + Math.sin(a) * r, vy: weather === 'snow' ? -3.5 : 3, vx: 1, spread: 1, color: weather === 'snow' ? '#ffffff' : '#ff9a3a', size: weather === 'snow' ? 0.13 : 0.1, life: 1.6, glow: weather === 'snow' ? 0.2 : 1, drag: 0.1 }) } })
      flash = Math.max(0, flash - dt)
      stage.renderer.toneMappingExposure = 1 + flash * 3

      cams.forEach((c, i) => {
        // Ba người chơi: ô thứ tư xem người dẫn đầu.
        const id = watch[i] ?? [...s.karts].sort((a, b) => a.rank - b.rank)[0].id
        const k = s.karts.find((x) => x.id === id)
        if (!k) return
        camera(c, k, dt, s)
        const p = meta.get(id)!
        const cd = Math.ceil(s.count)
        const midTxt = s.pick ? [tr('Chọn xe trên điện thoại'), Math.ceil(s.pick)].join('<br>') : s.count > 0 ? (cd <= 3 ? String(cd) : cup + (S ? `${tr(S.name)}<br>${goal}` : tr(trackTitle(T.id)))) : s.t < 0.9 ? tr('CHẠY!') : k.fin ? tr('Hạng {0}', k.rank) : k.back ? tr('Ngược chiều!') : ''
        const key = [id, k.rank, k.lap, k.item, k.n, k.roll && Math.floor(time * 12), midTxt, s.goal && now(s), getLang()].join()
        if (key === c.key) return
        c.key = key
        c.q.name.textContent = p.name
        c.q.dot.style.background = p.color
        c.q.lap.innerHTML = tr('Vòng {0}/{1}', Math.min(k.lap, s.laps), s.laps) + (S && s.goal ? `<br><em>${now(s)}</em>` : '')
        c.q.rank.innerHTML = `${k.rank}<small>/${s.karts.length}</small>`
        const all = Object.values(ICON)
        const ic = k.roll ? all[Math.floor(time * 12) % all.length] : k.item ? ICON[k.item] : ''
        c.q.item.classList.toggle('none', !ic)
        c.q.ic.innerHTML = ic
        c.q.n.textContent = k.n > 1 && !k.roll ? '×' + k.n : ''
        if (c.q.mid.dataset.t !== midTxt) { c.q.mid.dataset.t = midTxt; c.q.mid.className = 'k-mid ' + (k.fin ? 'end' : k.back || midTxt.length > 6 ? 'warn' : ''); c.q.mid.innerHTML = midTxt ? `<b>${midTxt}</b>` : '' }
      })
      watch.forEach((id, i) => { const k = s.karts.find((x) => x.id === id); if (k && engines[i]) engines[i].set(dt ? clamp(Math.abs(k.sp) / 41, 0, 1) + (k.bo > 0 ? 0.15 : 0) : 0, dt ? 0.075 / Math.sqrt(watch.length) : 0) })
      if (!phone && (mapT -= dt) <= 0) { mapT = 0.05; drawMap(s) }
      stage.render(cams.map((c) => c.cam), rects, dt, (i) => { for (const [id, o] of karts) { const d = o.root.position.distanceTo(cams[i].cam.position); o.tag.visible = id !== watch[i] && d > 8 && d < 60; o.tag.scale.set(3.2 * clamp(d / 16, 0.7, 2.6), 0.8 * clamp(d / 16, 0.7, 2.6), 1) } })
    },
    resize() { stage.resize(); layout() },
    dispose() { engines.forEach((e) => e.stop()); playMusic(null); stage.dispose() },
  }
}
