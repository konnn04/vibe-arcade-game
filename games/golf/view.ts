import { clamp, damp, wrapAngle, EventReader, msg, tr, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { Notice } from '@arcade/sdk/notice'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, canvasTex, label, mesh, paint, Particles, Stage, type Rect } from '@arcade/kit3d'
import * as THREE from 'three'
import { COURSES } from './courses'
import { defOf, holeKey } from './daily'
import { BR, Hole } from './geo'
import './hud.css'
import { ITEMS, itemOf } from './items'
import { BOX, LANTERN, marks, near } from './labels'
import { forget } from './models'
import { makeBall, shoot, simulate } from './physics'
import { buildScene, THEMES, v3, type Built } from './scene'
import { padLook } from './look'
import { FX, type GBall, type GolfState } from './sim'

const { sin, cos, min, max, hypot, PI, floor, abs, sqrt } = Math
const esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
const DOTS = 34
const GOAL = {
  stroke: msg('Ít gậy nhất là thắng'), skins: msg('Ít gậy nhất lỗ này thì ăn xu'), race: msg('Vào lỗ trước được nhiều điểm hơn'),
  party: msg('Nhặt hộp quà phá nhau, ít gậy nhất thắng'), team: msg('Cả đội cùng đánh, giữ cú tốt nhất'), stars: msg('Vào lỗ và lấy đèn lồng để ăn sao'), tour: msg('Đánh ít gậy để giành huy chương'),
}

/** Vỏ bóng: màu người chơi cộng hoa văn đã mở khoá. */
function skinTex(color: string, skin: string) {
  return canvasTex(128, 64, (g) => {
    g.fillStyle = skin === 'gold' ? '#f0c040' : color; g.fillRect(0, 0, 128, 64)
    g.fillStyle = '#ffffff'
    if (skin === 'stripe') for (let i = 0; i < 8; i++) { g.fillRect(i * 16, 0, 5, 64); g.fillStyle = i % 2 ? '#1b1530' : '#ffffff' }
    else if (skin === 'dots') for (let i = 0; i < 18; i++) { g.beginPath(); g.arc((i * 29) % 128, 8 + ((i * 17) % 48), 6, 0, 7); g.fill() }
    else if (skin === 'melon') { g.strokeStyle = '#14501f'; g.lineWidth = 6; for (let i = 0; i < 9; i++) { g.beginPath(); for (let y = 0; y <= 64; y += 8) g.lineTo(i * 15 + (y % 16 ? 5 : -3), y); g.stroke() } }
    else if (skin === 'eye') for (const x of [32, 96]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 30, 17, 0, 7); g.fill(); g.fillStyle = '#1b1530'; g.beginPath(); g.arc(x + 3, 30, 8, 0, 7); g.fill() }
    else if (skin === 'lotus') for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { g.fillStyle = '#ffc0da'; g.beginPath(); g.ellipse(16 + i * 32 + cos(k) * 9, 32 + sin(k) * 9, 8, 4, k, 0, 7); g.fill() }
    else if (skin === 'gold') for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? '#fff0a0' : color; g.fillRect((i * 37) % 128, (i * 23) % 64, 7, 7) }
    else { g.fillRect(0, 29, 128, 6) }
  })
}
function hatGeo(hat: string, color: string) {
  const b = new Builder()
  if (hat === 'flag') b.cyl(0.012, 0.012, 0.42, '#f4ecd8', [0, 0.32, 0]).box(0.2, 0.11, 0.012, color, [0.1, 0.47, 0])
  else if (hat === 'non') b.cone(0.22, 0.14, '#f0d890', [0, 0.19, 0], undefined, 18).torus(0.205, 0.012, '#c8a860', [0, 0.125, 0], [PI / 2, 0, 0])
  else if (hat === 'scarf') b.torus(0.13, 0.038, '#1b1530', [0, 0.04, 0], [PI / 2, 0, 0]).torus(0.13, 0.02, '#f4ecd8', [0, 0.075, 0], [PI / 2, 0, 0])
  else if (hat === 'crown') { b.cyl(0.1, 0.1, 0.06, '#ffc820', [0, 0.16, 0]); for (let i = 0; i < 5; i++) b.cone(0.03, 0.09, '#ffd84a', [sin(i * 1.26) * 0.09, 0.23, cos(i * 1.26) * 0.09]) }
  else if (hat === 'lantern') b.cyl(0.008, 0.008, 0.2, '#5a3a20', [0, 0.22, 0]).ball(0.095, '#e0342b', [0, 0.38, 0], [1, 0.85, 1]).cyl(0.045, 0.045, 0.03, '#ffc820', [0, 0.47, 0])
  else if (hat === 'star') for (let i = 0; i < 5; i++) b.cone(0.04, 0.13, '#ffe04a', [sin(i * 1.256) * 0.075, 0.33 + cos(i * 1.256) * 0.075, 0], [0, 0, -i * 1.256], 4)
  else return null
  return b.build()
}
interface Actor { g: THREE.Group; ball: THREE.Mesh; hat: THREE.Object3D | null; ring: THREE.Mesh; name: THREE.Sprite; shadow: THREE.Mesh; dots: THREE.InstancedMesh; arrow: THREE.Mesh; deco: string; last: THREE.Vector3; speed: number; travel?: number; aim: string; trail: number; iced: THREE.Mesh; bubble: THREE.Mesh }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<GolfState> {
  const stage = new Stage(el, { maxDpr: ctx.mode === 'phone' ? 1.25 : 1.6 }), scene = stage.scene
  const cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 400), pip = new THREE.PerspectiveCamera(42, 4 / 3, 0.15, 400)
  const hemi = new THREE.HemisphereLight('#dff0ff', '#88a070', 1.1), sun = new THREE.DirectionalLight('#fff0d8', 2.4)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(ctx.mode === 'phone' ? 1024 : 2048)
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03
  scene.add(hemi, sun, sun.target)
  const fx = new Particles(900), M = paint({ roughness: 0.6 }), events = new EventReader(), actors: Actor[] = []
  let built: Built | null = null, hole: Hole | null = null, key = '', time = 0, boxes: THREE.Group | null = null, lans: THREE.Object3D[] = [], pipBall = -1, pipT = 0, camInit = false
  const target = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3()
  const phone = ctx.mode === 'phone'

  const hud = document.createElement('div')
  hud.className = 'gf' + (phone ? ' gf-ph' : '')
  hud.innerHTML = '<div class="gf-tags"></div><div class="gf-board"></div><div class="gf-banner"></div><div class="gf-pip"><span></span></div>'
  stage.hud.append(hud)
  // Trên điện thoại băng tin do tay cầm lo, ở đây chỉ TV
  const note = phone ? null : new Notice(stage.hud)
  const wet: boolean[] = []
  let warned = false
  const $ = (c: string) => hud.querySelector(c) as HTMLElement
  const tagEl = $('.gf-tags'), boardEl = $('.gf-board'), banner = $('.gf-banner'), pipEl = $('.gf-pip')
  const tags = Array.from({ length: phone ? 2 : 5 }, () => { const e = document.createElement('div'); e.className = 'gf-tag'; e.style.display = 'none'; tagEl.append(e); return e })
  const memo = new Map<HTMLElement, string>()
  const html = (e: HTMLElement, v: string) => { if (memo.get(e) !== v) { memo.set(e, v); e.innerHTML = v } }

  const dotGeo = new THREE.SphereGeometry(phone ? 0.034 : 0.05, 8, 6), ringGeo = new THREE.RingGeometry(BR * 1.25, BR * 1.7, 24).rotateX(-PI / 2), ballGeo = new THREE.SphereGeometry(BR, 24, 18)
  const arrowGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.07, 0); s.lineTo(-0.07, 0.7); s.lineTo(-0.2, 0.7); s.lineTo(0, 1); s.lineTo(0.2, 0.7); s.lineTo(0.07, 0.7); s.lineTo(0.07, 0); return new THREE.ShapeGeometry(s).rotateX(-PI / 2) })()

  function actor(i: number): Actor {
    const p = ctx.players[i], g = new THREE.Group()
    const ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: skinTex(p.color, 'plain'), roughness: 0.3, emissive: p.color, emissiveIntensity: 0.12 }))
    ball.castShadow = true
    // Vòng màu và tên luôn thấy được, kể cả khi bóng khuất sau đồ
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false }))
    ring.renderOrder = 8
    const name = label(p.name, p.color, 0.42); (name.material as THREE.SpriteMaterial).depthTest = false; name.renderOrder = 9
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(BR * 0.9, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }))
    const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false }), DOTS)
    dots.frustumCulled = false; dots.renderOrder = 7; dots.count = 0
    const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: phone ? '#fffcef' : p.color, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide, toneMapped: false }))
    arrow.renderOrder = 7
    const iced = new THREE.Mesh(new THREE.BoxGeometry(BR * 2.6, BR * 2.6, BR * 2.6), new THREE.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: 0.6, roughness: 0.1 }))
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(BR * 1.7, 16, 12), new THREE.MeshBasicMaterial({ color: '#8aff9a', transparent: true, opacity: 0.25, depthWrite: false }))
    g.add(ball, iced, bubble)
    scene.add(g, ring, name, shadow, dots, arrow)
    return { g, ball, hat: null, ring, name, shadow, dots, arrow, deco: '', last: new THREE.Vector3(), speed: 0, aim: '', trail: 0, iced, bubble }
  }
  function dress(a: Actor, i: number, deco: GBall['deco']) {
    const k = deco.join()
    if (a.deco === k) return
    a.deco = k
    const mat = a.ball.material as THREE.MeshStandardMaterial
    mat.map?.dispose(); mat.map = skinTex(ctx.players[i].color, deco[0]); mat.needsUpdate = true
    if (a.hat) { a.g.remove(a.hat); (a.hat as THREE.Mesh).geometry.dispose() }
    const geo = hatGeo(deco[2], ctx.players[i].color)
    a.hat = geo ? mesh(geo, M) : null
    if (a.hat) a.g.add(a.hat)
  }

  function load(s: GolfState) {
    key = holeKey(s.ref)
    if (built) { scene.remove(built.g); drop(built.g) }
    if (boxes) { scene.remove(boxes); drop(boxes) }
    hole = new Hole(defOf(s.ref))
    const theme = s.ref.c === 'gen' ? ['river', 'hills', 'town', 'fair'][(s.ref.seed + s.ref.i) % 4] : s.ref.c
    const T = THEMES[theme]
    built = buildScene(scene, hole, theme, s.ref.i * 97 + s.ref.seed + 11, baseYaw(hole))
    boxes = new THREE.Group(); lans = []
    const boxGeo = new Builder().bevel(0.36, 0.36, 0.36, 0.05, '#ffc820').box(0.4, 0.08, 0.08, '#e0342b').box(0.08, 0.4, 0.08, '#e0342b').box(0.08, 0.08, 0.4, '#e0342b').build()
    s.box.forEach(() => boxes!.add(mesh(boxGeo, M)))
    for (const l of s.lan) {
      const q = mesh(new Builder().ball(0.19, '#ff4a2a', [0, 0, 0], [1, 0.82, 1]).cyl(0.08, 0.08, 0.05, '#ffd04a', [0, 0.17, 0]).cyl(0.08, 0.08, 0.05, '#ffd04a', [0, -0.17, 0]).cyl(0.015, 0.015, 0.16, '#ffd04a', [0, -0.27, 0]).build(), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff6a2a', emissiveIntensity: 0.55 }))
      v3(l.x, l.y, hole.height(l.x, l.y) + 0.5, q.position); boxes.add(q); lans.push(q)
    }
    scene.add(boxes)
    hemi.color.set(T.night ? '#8a80d8' : '#e4f2ff'); hemi.groundColor.set(T.hg); hemi.intensity = T.hi
    sun.color.set(T.sun); sun.intensity = T.si
    scene.fog = new THREE.Fog(T.sky[2], 60, 150)
    const mx = (hole.x0 + hole.x1) / 2, my = (hole.y0 + hole.y1) / 2, rad = max(hole.x1 - hole.x0, hole.y1 - hole.y0) / 2 + 3
    v3(mx, my, 0, sun.target.position); v3(mx - 7, my - 5, 14, sun.position)
    Object.assign(sun.shadow.camera, { left: -rad, right: rad, top: rad, bottom: -rad, near: 1, far: 50 }); sun.shadow.camera.updateProjectionMatrix()
    camInit = false; warned = false; note?.clear()
    for (const a of actors) { a.aim = ''; a.last.set(0, 0, 0) }
    playMusic(COURSES.find((c) => c.id === theme)?.music ?? 'garden')
  }
  function drop(o: THREE.Object3D) { o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh && !(q as THREE.Points).isPoints) return; m.geometry.dispose(); for (const mm of Array.isArray(m.material) ? m.material : [m.material]) if (mm !== M) { (mm as any).map?.dispose(); mm.dispose() } }) }

  /** Đường ngắm: chạy trước đúng vật lý của bóng này. */
  function aim(a: Actor, s: GolfState, g: GBall, len: number) {
    const k = [g.x, g.y, g.a.toFixed(3), g.p.toFixed(2), g.fx, floor(s.t * 6)].join()
    if (a.aim === k) return
    a.aim = k
    const b = makeBall(hole!, g.x, g.y)
    b.z = g.z
    b.mod.ghost = !!(g.fx & FX.ghost); b.mod.ice = !!(g.fx & FX.slip); b.mod.sticky = !!(g.fx & FX.sticky); b.mod.wide = !!(g.fx & FX.wide); b.mod.magnet = !!(g.fx & FX.magnet)
    shoot(b, g.a, g.p > 0.03 ? g.p : 0.42, g.fx & FX.rocket ? 1.4 : 1)
    if (g.fx & FX.jump) { b.vz = 4.6; b.air = true }
    let n = 0, gone = 0, next = 0.3, px = b.x, py = b.y
    const o = new THREE.Object3D(), max2 = len
    simulate(hole!, b, s.t, 4, (q) => {
      gone += hypot(q.x - px, q.y - py); px = q.x; py = q.y
      if (q.st === 3) return true
      if (gone >= next) { v3(q.x, q.y, q.z, o.position); o.scale.setScalar(1 - (gone / max2) * 0.55); o.updateMatrix(); a.dots.setMatrixAt(n++, o.matrix); next += 0.3 }
      return gone > max2 || n >= DOTS
    })
    a.dots.count = n
    a.dots.instanceMatrix.needsUpdate = true
  }

  const say = (e: GameEvent, s: GolfState) => {
    if (!hole) return
    const p = v3(e.x ?? 0, e.y ?? 0, e.z ?? 0), v = (e.b as number) ?? 0, mine = !phone || s.balls[e.a]?.id === ctx.focus, k = mine ? 1 : 0.25
    const burst = (color: string, n: number, spread = 2, vy = 2, size = 0.14) => fx.emit({ x: p.x, y: p.y + 0.1, z: p.z, n, spread, vy, color, size, life: 0.6, gravity: 9 })
    if (note) news(e, s)
    switch (e.k) {
      case 'shot': sfx('cue', (0.35 + v * 0.7) * k); burst('#ffffff', 6, 1.2, 0.5, 0.1); break
      case 'wall': if (v > 1) sfx('wood', min(1, v / 7) * k); break
      case 'clack': sfx('ball', min(1, v / 5)); break
      case 'bump': sfx('boing', 0.8 * k); built?.bump(v); burst('#ffe04a', 8); break
      case 'knock': sfx('wood', 0.7 * k); break
      case 'quack': sfx('boing', 0.6 * k); burst('#ffffff', 8, 1.5); break
      case 'splash': sfx('splash', k); burst(s.ref.c === 'fair' || s.ref.c === 'town' ? '#c8b8d8' : '#bfeaff', 26, 2.4, 4, 0.2); break
      case 'penalty': if (mine) sfx('lose', 0.5); break
      case 'cup': sfx('pot', 1); sfx('clap', 0.7); burst('#ffe04a', 24, 2.6, 4); break
      case 'ace': sfx('crowd', 1); sfx('win', 0.8); for (const c of ['#ff4a5a', '#ffd04a', '#4ae0a0', '#5aa0ff']) fx.emit({ x: p.x, y: p.y + 0.4, z: p.z, n: 30, spread: 4, vy: 5, color: c, size: 0.2, life: 1.8, gravity: 6, glow: 0.6 }); break
      case 'lip': sfx('rail', 0.6 * k); break
      case 'land': sfx('land', min(1, v / 5) * k); burst('#d8c8a0', 6, 1.4, 1); break
      case 'spring': sfx('jump', 0.8 * k); break
      case 'boost': sfx('boost', 0.7 * k); break
      case 'pipe': case 'loop': sfx('swish', k); break
      case 'noloop': sfx('drop', k); break
      case 'load': sfx('reel', k); break
      case 'pop': sfx(hole.def.o?.some((o) => o.k === 'cannon' && hypot(o.x - (e.x ?? 0), o.y - (e.y ?? 0)) < 1) ? 'cannon' : 'cork', k); burst('#ffffff', 10, 2, 1); break
      case 'box': sfx('pickup', k); burst('#ffd04a', 14); break
      case 'lantern': sfx('bell', k); burst('#ff8a3a', 14); break
      case 'use': { sfx('item', 1); const it = ITEMS[v]; if (it) burst(it.color, 30, 3, 3, 0.22); if (it?.id === 'boom') { sfx('boom'); fx.boom(p.x, p.y, p.z, 0.6) } if (it?.id === 'freeze') sfx('ice'); break }
      case 'block': sfx('shield'); burst('#3a9a3a', 14); break
      case 'stick': sfx('splat', 0.7 * k); break
      case 'pick': sfx('ok'); burst('#ffe04a', 16); break
      case 'end': sfx('ok'); break
      case 'over': sfx('win'); break
    }
  }

  function news(e: GameEvent, s: GolfState) {
    const g = s.balls[e.a], who = ctx.players[e.a]?.name ?? ''
    if (e.k === 'splash') wet[e.a] = !!hole!.zone(e.x ?? 0, e.y ?? 0, 'water') || s.ref.c === 'river'
    else if (e.k === 'penalty') note!.toast(wet[e.a] ? msg('{0} rớt nước, phạt 1 gậy', who) : msg('{0} rơi khỏi sân, phạt 1 gậy', who), { tone: 'bad' })
    else if (e.k === 'ace') note!.big(msg('{0} một gậy vào lỗ!', who), msg('Đỉnh của chóp'), { tone: 'gold', ms: 2600 })
    else if (e.k === 'cup' && g && g.s > 1 && s.mode !== 'team') note!.big(msg('{0} vào lỗ!', who), msg('{0} gậy, chuẩn {1}', g.s, s.par), { tone: g.s <= s.par ? 'good' : 'info', ms: 1500 })
    else if (e.k === 'giveup') note!.toast(msg('{0} hết gậy ở lỗ này', who), { tone: 'bad' })
    else if (e.k === 'skip') note!.toast(msg('{0} hết lượt, tính 1 gậy', who), { tone: 'bad' })
    else if (e.k === 'timeout') note!.big(msg('Hết giờ!'), msg('Ai chưa vào lỗ tính tối đa'), { tone: 'bad' })
    else if (e.k === 'use') { const it = ITEMS[(e.b as number) ?? 0]; if (it) note!.toast(msg('{0} dùng {1}!', who, msg(it.name)), { tone: 'gold' }) }
    else if (e.k === 'box') { const it = itemOf(g?.it ?? ''); if (it) note!.toast(msg('{0} nhặt được {1}', who, msg(it.name))) }
    else if (e.k === 'block') note!.toast(msg('{0} đỡ được nhờ lá chuối', who), { tone: 'good' })
    else if (e.k === 'lantern') note!.toast(msg('{0} lấy được đèn lồng', who), { tone: 'gold' })
    else if (e.k === 'pick' && s.note) note!.toast(s.note, { tone: 'good' })
  }

  function board(s: GolfState) {
    if (phone) return
    const order = s.balls.map((g, i) => ({ g, i })).sort((a, b) => (s.mode === 'skins' || s.mode === 'race' || s.mode === 'stars' ? b.g.pts - a.g.pts : 0) || a.g.tot - b.g.tot || a.i - b.i)
    const rows = order.map(({ g, i }) => {
      const p = ctx.players[i], it = itemOf(g.it)
      const main = s.mode === 'skins' || s.mode === 'race' || s.mode === 'stars' ? String(g.pts) : String(g.tot + (s.phase === 'play' || s.phase === 'intro' ? g.s : 0))
      return `<div class="gf-p${g.done ? ' gf-done' : ''}${s.turn === i ? ' gf-turn' : ''}" style="--c:${p.color}"><i></i><span>${s.mode === 'team' ? (g.team + 1) + ' · ' : ''}${esc(p.name)}</span>${it ? `<u style="background:${it.color}">${esc(tr(it.name))}</u>` : ''}<em>${g.done && g.in ? '✓' + g.s : g.s}</em><b>${main}</b></div>`
    }).join('')
    const col = s.mode === 'skins' ? 'Xu' : s.mode === 'race' ? 'Điểm' : s.mode === 'stars' ? 'Sao' : 'Tổng'
    html(boardEl, `<div class="gf-p gf-head"><span>${tr('Người chơi')}</span><em>${tr('Gậy')}</em><b>${tr(col)}</b></div>` + rows)
  }

  function banners(s: GolfState) {
    const course = s.ref.c === 'gen' ? tr(s.course === 'day' ? 'Sân hôm nay' : 'Sân ngẫu nhiên') : tr(COURSES.find((c) => c.id === s.ref.c)!.name)
    const name = tr(s.name), goal = tr(GOAL[s.mode]), sub = `${tr('Lỗ {0}/{1}', s.no, s.n)} · ${tr('Chuẩn {0}', s.par)}`
    if (note) {
      const sunk = s.balls.filter((g) => g.in).length, left = Math.ceil(s.left)
      note.goal(msg('Lỗ {0}/{1} · Chuẩn {2}', s.no, s.n, s.par), s.phase === 'play' ? sunk / s.balls.length : undefined, s.phase === 'play' ? msg('{0}/{1} vào lỗ · {2} giây', sunk, s.balls.length, left) : name)
      if (s.phase === 'play' && left <= 10 && left > 0 && !warned) { warned = true; note.toast(msg('Còn 10 giây!'), { tone: 'bad' }); sfx('beep') }
    }
    let h = ''
    if (s.phase === 'intro') h = `<small>${esc(course)}</small><h1>${esc(name)}</h1><p>${sub}</p><p class="gf-goal">${esc(goal)}</p>` + (s.rec ? `<p>${tr('Kỷ lục: {0} gậy', s.rec)}</p>` : '')
    else if (s.phase === 'end' || (s.phase === 'over' && !s.awards.length)) {
      const last = s.no - 1
      h = `<h2>${s.note ? esc(tr(s.note)) : ''}</h2><table>${s.balls.map((g, i) => `<tr style="--c:${ctx.players[i].color}"><th>${esc(ctx.players[i].name)}</th>${s.card[i].map((v, k) => `<td class="${k === last ? 'gf-now' : ''}${v < s.pars[k] ? ' gf-good' : v > s.pars[k] ? ' gf-bad' : ''}">${v}</td>`).join('')}<td class="gf-sum">${g.tot}</td></tr>`).join('')}</table>`
    } else if (s.phase === 'over') h = `<h1>${tr('Giải thưởng cuối trận')}</h1>${s.awards.map((a) => `<p>${esc(tr(a))}</p>`).join('')}`
    else if (s.phase === 'replay' && s.replay) h = `<div class="gf-rp"><b>● ${tr('Chiếu lại')}</b> ${esc(tr(s.replay.k))}</div>`
    else if (s.turn >= 0) h = `<div class="gf-rp gf-who" style="--c:${ctx.players[s.turn].color}">${tr('Lượt của {0}', ctx.players[s.turn].name)}</div>`
    html(banner, h)
    banner.className = 'gf-banner gf-s-' + s.phase
  }

  /** Nhãn vật cản, hộp quà, đèn lồng ở gần bóng. */
  const v3tag = new THREE.Vector3()
  function labels(s: GolfState) {
    const h = hole!, show = s.phase === 'play' || (s.phase === 'intro' && !phone)
    let list: ReturnType<typeof marks> = []
    if (show) {
      const all = marks(h, s.t)
      for (const b of s.box) if (b.on) all.push({ key: 'box', x: b.x, y: b.y, name: BOX[0], tip: BOX[1] })
      for (const l of s.lan) all.push({ key: 'lan', x: l.x, y: l.y, name: LANTERN[0], tip: LANTERN[1] })
      const balls = s.balls.filter((g) => (phone ? g.id === ctx.focus : true) && !g.done).map((g): [number, number] => [g.x, g.y])
      list = s.phase === 'intro' ? near(all, [h.def.cup, h.def.tee], 99) : balls.length ? near(all, balls, phone ? 4 : 2) : []
    }
    const put: [number, number][] = []
    tags.forEach((e, i) => {
      const m = list[i]
      if (!m) { e.style.display = 'none'; return }
      v3(m.x, m.y, h.height(m.x, m.y) + 0.8, v3tag).project(cam)
      const x = clamp((v3tag.x + 1) / 2 * stage.W, 90, stage.W - 90)
      let y = clamp((1 - v3tag.y) / 2 * stage.H, 70, stage.H - 40)
      // Hai nhãn sát nhau thì đẩy lên cho khỏi đè
      while (put.some(([px, py]) => abs(px - x) < 160 && abs(py - y) < 40) && y > 70) y -= 40
      // Lúc giới thiệu lỗ thì tránh băng ở giữa
      if (s.phase === 'intro' && abs(x - stage.W / 2) < stage.W * 0.22 && abs(y - stage.H / 2) < stage.H * 0.18) { e.style.display = 'none'; return }
      put.push([x, y])
      e.style.display = ''
      e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
      html(e, `<b>${esc(tr(m.name))}</b><span>${esc(tr(m.tip))}</span>`)
    })
  }

  /** Đặt máy quay nhìn xuống theo hướng yaw sao cho mọi điểm lọt khung. */
  const test = new THREE.PerspectiveCamera(36, 1, 0.2, 400)
  function frame(points: THREE.Vector3[], yaw: number, pitch: number, aspect: number, out: THREE.Vector3, at: THREE.Vector3) {
    const fx0 = sin(yaw), fz0 = -cos(yaw)
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, y = 0
    for (const p of points) { const u = p.x * -fz0 + p.z * fx0, v = p.x * fx0 + p.z * fz0; a0 = min(a0, u); a1 = max(a1, u); b0 = min(b0, v); b1 = max(b1, v); y += p.y / points.length }
    const u = (a0 + a1) / 2, v = (b0 + b1) / 2
    at.set(-fz0 * u + fx0 * v, y, fx0 * u + fz0 * v)
    test.fov = cam.fov; test.aspect = aspect; test.updateProjectionMatrix()
    const place = (d: number) => out.set(at.x - fx0 * cos(pitch) * d, at.y + sin(pitch) * d, at.z - fz0 * cos(pitch) * d)
    const tmp = new THREE.Vector3()
    let lo = 3, hi = 120
    for (let k = 0; k < 16; k++) {
      const d = (lo + hi) / 2
      place(d); test.position.copy(out); test.lookAt(at); test.updateMatrixWorld()
      // Chừa mép trên cho bảng lỗ, mép phải cho bảng điểm
      const ok = points.every((p) => { tmp.copy(p).project(test); return abs(tmp.x) < 0.9 && tmp.y < 0.74 && tmp.y > (phone ? -0.48 : -0.86) && tmp.z < 1 })
      if (ok) hi = d; else lo = d
    }
    place(hi)
  }

  /** Lỗ sâu trên màn ngang thì xoay cho chạy theo chiều dài màn hình. */
  function baseYaw(h: Hole) {
    const asp = stage.W / stage.H, tall = (h.y1 - h.y0) / (h.x1 - h.x0)
    return asp > 1.15 && tall > 1.25 ? -PI / 2 : asp > 1.15 && tall > 0.95 ? -PI / 4 : 0
  }
  let heading = 0, zoom = 1, following = false
  // Stack names in screen space. With the overhead camera a vertical
  // displacement in world space barely separates balls on the same tee.
  function arrangeNames() {
    cam.aspect = stage.W/stage.H
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const occupied: {x:number; y:number}[] = []
    const size = clamp(stage.H*.041, 17, 34)
    for (const a of actors) {
      if (!a?.name.visible) continue
      const depth = -v3tag.copy(a.g.position).applyMatrix4(cam.matrixWorldInverse).z
      if (depth <= cam.near) { a.name.visible = false; continue }
      const pxPerUnit = stage.H*cam.projectionMatrix.elements[5]/(2*depth)
      const offset = max(size*1.15, BR*a.g.scale.x*pxPerUnit + size*.72)
      const p = a.name.position.copy(a.g.position).project(cam)
      if (p.z >= 1 || p.z < -1) { a.name.visible = false; continue }
      const x = (p.x+1)*stage.W/2
      const top = (1-p.y)*stage.H/2
      let y = top-offset
      const collides = () => occupied.some(t=>abs(x-t.x)<size*3.5 && abs(y-t.y)<size*.98)
      while (collides()) y -= size
      if (y < size) {
        y = top + offset
        while (collides()) y += size
      }
      occupied.push({x,y})
      p.y = 1-2*y/stage.H
      p.unproject(cam)
      const h = size/pxPerUnit
      a.name.scale.set(h*4,h,1)
    }
  }
  function camera(s: GolfState, dt: number, focus?: GBall) {
    const h = hole!, asp = stage.W / stage.H, d = h.def
    const want = new THREE.Vector3(), at = new THREE.Vector3()
    if (focus) {
      const pad = padLook.get(focus.id)
      const actor = actors[s.balls.indexOf(focus)]
      if (!following || focus.st === 0) heading = focus.a
      else if (actor.speed > 0.6 && actor.travel !== undefined) {
        heading += wrapAngle(actor.travel - heading) * (1 - Math.exp(-4 * dt))
      }
      following = true
      zoom = damp(zoom, pad?.zoom ?? 1, 12, dt)
      const dist = 1.65 / Math.sqrt(zoom), height = 1.09 / zoom
      cam.fov = 56
      // Giữ bóng trên dãy nút, kể cả lúc leo dốc hoặc đổi góc nhìn.
      const pitch = Math.atan2(height, dist) - Math.atan(0.2 * Math.tan(cam.fov * PI / 360))
      const p = actor.g.position
      cam.position.set(p.x - sin(heading) * dist, p.y + height, p.z + cos(heading) * dist)
      cam.lookAt(p.x, cam.position.y - dist * Math.tan(pitch), p.z)
      // Cắt vật chắn giữa mắt và bóng khi lưng sát bờ sân.
      cam.near = Math.max(0.1, dist * cos(pitch) + height * sin(pitch) - 0.88)
      return
    }
    if (following) { camInit = false; following = false; cam.near = 0.2; cam.fov = 36 }
    if (s.phase === 'replay' && s.replay) {
      const p = s.replay.p, n = p.length / 3, i = clamp(floor(s.replay.at * 20), 0, n - 1)
      at.copy(v3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]))
      const spinA = s.replay.at * 0.35 + 0.6
      want.set(at.x + sin(spinA) * 4.6, at.y + 3.1, at.z + cos(spinA) * 4.6)
    } else if (phone) {
      const long = h.y1 - h.y0, wide = h.x1 - h.x0
      frame(corners(h), wide > long * 1.2 && asp < 1 ? PI / 2 : 0, 1.15, asp, want, at)
    } else {
      // Toàn cảnh: lỗ chạy theo chiều dài màn hình
      const yaw = baseYaw(h)
      let pts = corners(h)
      if (s.phase === 'play') {
        const live = s.balls.filter((g) => !g.done && (s.turn < 0 || s.balls[s.turn] === g))
        if (live.length) {
          // Ôm sát các bóng còn chơi và lỗ, khi đã gom lại gần nhau thì tiến vào
          const list = [v3(d.cup[0], d.cup[1], h.cupH + 0.6), ...live.map((g) => v3(g.x, g.y, g.z))]
          const box = new THREE.Box3().setFromPoints(list).expandByScalar(2.4)
          const size = box.getSize(new THREE.Vector3())
          // Còn rải rác thì cứ để cả lỗ, gom lại gần lỗ rồi mới tiến vào
          if (hypot(size.x, size.z) < hypot(h.x1 - h.x0, h.y1 - h.y0) * 0.6) pts = [0, 1, 2, 3].map((k) => new THREE.Vector3(k & 1 ? box.max.x : box.min.x, (box.min.y + box.max.y) / 2, k & 2 ? box.max.z : box.min.z))
        }
      }
      frame(pts, yaw, 0.95, asp, want, at)
    }
    const k = camInit ? (s.phase === 'replay' || phone ? 5 : 1.8) : 1000
    if (!camInit) { eye.copy(want); look.copy(at); camInit = true }
    eye.set(damp(eye.x, want.x, k, dt), damp(eye.y, want.y, k, dt), damp(eye.z, want.z, k, dt))
    look.set(damp(look.x, at.x, k, dt), damp(look.y, at.y, k, dt), damp(look.z, at.z, k, dt))
    cam.position.copy(eye); cam.lookAt(look)
  }
  const corners = (h: Hole) => [[h.x0 + 0.5, h.y0 + 0.5], [h.x1 - 0.5, h.y0 + 0.5], [h.x0 + 0.5, h.y1 - 0.5], [h.x1 - 0.5, h.y1 - 0.5]].map(([x, y]) => v3(x, y, 0.3))

  /** Khung nhỏ bám cú đang gay cấn: sắp vào lỗ, đang bay hay chui ống. */
  function drama(s: GolfState, dt: number) {
    if (phone || s.phase !== 'play' || !hole) return -1
    pipT -= dt
    const d = hole.def
    let best = -1, score = 0
    s.balls.forEach((g, i) => {
      const a = actors[i]
      if (g.st !== 1 && g.st !== 3) return
      const speed = a.speed, cd = hypot(g.x - d.cup[0], g.y - d.cup[1])
      const v = (cd < 2.5 && speed > 0.8 ? 5 - cd : 0) + (g.st === 3 ? 3 : 0) + (g.z - hole!.height(g.x, g.y) > 0.6 ? 4 : 0)
      if (v > score) { score = v; best = i }
    })
    if (best >= 0 && (pipT <= 0 || pipBall === best)) { pipBall = best; pipT = 1.4 }
    return pipT > 0 ? pipBall : -1
  }

  return {
    render(s, dt) {
      time += dt
      events.read(s.ev, (e) => say(e, s))
      if (holeKey(s.ref) !== key) load(s)
      const h = hole!
      while (actors.length < s.balls.length) actors.push(actor(actors.length))
      built!.update(s.t, dt)
      const d = h.def, rp = s.phase === 'replay' ? s.replay : null
      const own = phone ? s.balls.find(g => g.id === ctx.focus) : undefined
      const pad = own && padLook.get(own.id)
      if (own && pad?.can && pad.key === key + ':' + own.s && own.st === 0) {
        const local = { ...own, a: pad.a, p: pad.p }
        s = { ...s, balls: s.balls.map(g => g === own ? local : g) }
      }
      const follow = own && s.phase === 'play' && !own.done && own.st < 3 && !(pad?.over ?? own.cam)
        ? s.balls.find(g => g.id === own.id) : undefined
      let nearCup = false
      s.balls.forEach((g, i) => {
        const a = actors[i]
        dress(a, i, g.deco)
        let x = g.x, y = g.y, z = g.z, show = g.st !== 4 || z > -2.5
        const big = !!(g.fx & FX.big) ? 2.1 : 1
        if (rp) {
          show = rp.b === i
          if (show) { const n = rp.p.length / 3, f = clamp(rp.at * 20, 0, n - 1), k = floor(f), j = min(n - 1, k + 1), t = f - k; [x, y, z] = [0, 1, 2].map((c) => rp.p[k * 3 + c] + (rp.p[j * 3 + c] - rp.p[k * 3 + c]) * t) }
        } else if (g.done && !g.in && g.s > 0) show = true
        // Vòng nhào lộn: bóng chạy theo đường ray
        const lp = g.st === 3 && !rp ? d.o?.find((o) => o.k === 'loop' && hypot(o.x - g.x, o.y - g.y) < 0.2) : undefined
        if (lp && lp.k === 'loop') {
          a.trail += dt * 7 / lp.r
          const q = min(a.trail, PI * 2)
          x = lp.x + sin(lp.dir) * sin(q) * lp.r; y = lp.y + cos(lp.dir) * sin(q) * lp.r; z = h.height(lp.x, lp.y) + BR + (1 - cos(q)) * (lp.r - BR)
        } else if (g.st === 3) show = false
        else a.trail = 0
        const p = v3(x, y, z + (big - 1) * BR, a.g.position)
        // Lăn theo quãng đường đi được
        const mv = p.clone().sub(a.last), len = hypot(mv.x, mv.z)
        if (follow && follow !== g && hypot(g.x - follow.x, g.y - follow.y) < BR * 1.7) show = false
        if (len > 0.001 && len < 1.8) a.travel = Math.atan2(mv.x, -mv.z)
        a.speed = len < 1 ? a.speed * 0.8 + (len / max(dt, 1 / 120)) * 0.2 : 0
        if (len > 1e-4 && len < 1) a.ball.rotateOnWorldAxis(new THREE.Vector3(mv.z / len, 0, -mv.x / len), len / (BR * big))
        a.g.visible = a.name.visible = show
        a.g.scale.setScalar(big * (phone ? 1 : 1.2))
        const floorZ = h.sdf(x, y) < 0 ? h.height(x, y) : z - BR
        v3(x, y, floorZ + 0.012, a.shadow.position); a.shadow.visible = show && !g.in; a.shadow.scale.setScalar(big / (1 + max(0, z - floorZ - BR) * 0.6))
        const turn = s.turn === i, can = s.phase === 'play' && !g.done && (g.st === 0) && (s.turn < 0 || turn) && !(g.fx & FX.frozen)
        a.ring.visible = show && !g.in && follow !== g
        v3(x, y, max(floorZ, z - BR) + 0.02, a.ring.position)
        a.ring.scale.setScalar(big * (turn ? 1.5 + sin(time * 6) * 0.25 : can ? 1 + sin(time * 5 + i) * 0.09 : 0.85));
        (a.ring.material as THREE.MeshBasicMaterial).opacity = g.st === 0 ? 0.95 : 0.35
        if (phone && g.id === ctx.focus) a.name.visible = false
        a.iced.visible = !!(g.fx & FX.frozen); a.bubble.visible = !!(g.fx & (FX.shield | FX.ghost))
        ;(a.ball.material as THREE.MeshStandardMaterial).transparent = !!(g.fx & FX.ghost)
        ;(a.ball.material as THREE.MeshStandardMaterial).opacity = g.fx & FX.ghost ? 0.55 : 1
        if (a.hat) a.hat.visible = !g.in && follow !== g
        // Vệt bay theo kiểu đã chọn
        const speed = len / max(dt, 1 / 120)
        if (show && speed > 2 && speed < 40 && !rp) trail(g.deco[1], p, i)
        if (show && g.fx & (FX.magnet | FX.rocket | FX.wide | FX.sticky) && Math.random() < 0.25) fx.emit({ x: p.x, y: p.y, z: p.z, spread: 0.5, vy: 0.6, color: ITEMS.find((it) => FX[it.id as keyof typeof FX] && g.fx & FX[it.id as keyof typeof FX])?.color ?? '#fff', size: 0.1, life: 0.5, glow: 0.8 })
        a.last.copy(p)
        // Đường ngắm và mũi tên lực
        const mine = !phone || g.id === ctx.focus, aid = ctx.options.aid ?? 'long'
        a.arrow.visible = a.dots.visible = can && mine && show
        if (can && mine) {
          const power = g.p > 0.03 ? g.p : 0.3
          v3(x, y, max(floorZ, z - BR) + 0.06, a.arrow.position); a.arrow.rotation.y = -g.a; a.arrow.scale.set(g.p > 0.03 ? 1 : 0.6, 1, 0.45 + power * 1.5)
          if (follow === g) {
            a.arrow.translateZ(-0.44 * big)
            a.arrow.scale.x *= 0.72
          }
          if (aid === 'off') a.dots.count = 0
          else aim(a, s, g, aid === 'short' ? 2 : g.p > 0.03 ? 2 + g.p * 6 : 3)
        }
        if (hypot(x - d.cup[0], y - d.cup[1]) < 1.6 && !g.in) nearCup = true
      })
      // Cờ nhấc lên khi có bóng tới gần để khỏi che
      const flag = built!.flag
      flag.position.y = damp(flag.position.y, nearCup ? 1.1 : 0, 6, dt)
      flag.children.forEach((c) => { const m = (c as THREE.Mesh).material as THREE.Material; m.opacity = damp(m.opacity, nearCup ? 0.3 : 1, 6, dt) })
      boxes!.children.forEach((c, i) => {
        const b = s.box[i]
        if (b) { c.visible = b.on; v3(b.x, b.y, h.height(b.x, b.y) + 0.38 + sin(time * 3 + i) * 0.07, c.position); c.rotation.set(0.5, time * 1.6 + i, 0.4) }
      })
      lans.forEach((c, i) => { const l = s.lan[i]; if (!l) return; const mine = phone ? s.balls.findIndex((g) => g.id === ctx.focus) : -1; c.visible = mine >= 0 ? !(l.got & (1 << mine)) : l.got !== (1 << s.balls.length) - 1; c.rotation.y = time + i })
      camera(s, dt, follow)
      arrangeNames()
      fx.update(dt)
      if (!phone) { board(s); banners(s); labels(s) }

      const cams = [cam], rects: Rect[] = [{ x: 0, y: 0, w: stage.W, h: stage.H }]
      const who = drama(s, dt)
      pipEl.style.display = who >= 0 ? '' : 'none'
      if (who >= 0) {
        const w = Math.round(min(stage.W * 0.27, stage.H * 0.46)), hh = Math.round(w * 0.68), r = { x: 12, y: stage.H - hh - 12, w, h: hh }
        const p = actors[who].g.position, dx = p.x - d.cup[0], dz = p.z + d.cup[1], l = sqrt(dx * dx + dz * dz) || 1
        pip.position.set(p.x + (dx / l) * 2.2, p.y + 1.4, p.z + (dz / l) * 2.2); pip.lookAt(p.x - (dx / l) * 0.6, p.y, p.z - (dz / l) * 0.6)
        cams.push(pip); rects.push(r)
        Object.assign(pipEl.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', borderColor: ctx.players[who].color })
        html(pipEl.firstChild as HTMLElement, esc(ctx.players[who].name))
      }
      // Khung nhỏ quay sát bóng nên bỏ tên đi, kẻo chữ che hết
      stage.render(cams, rects, dt, (i) => { for (const a of actors) if (a) a.name.material.opacity = i ? 0 : 1 })
    },
    resize: () => { stage.resize(); camInit = false },
    dispose() { playMusic(null); note?.dispose(); forget(); hud.remove(); stage.dispose() },
  }
  function trail(kind: string, p: THREE.Vector3, i: number) {
    if (kind === 'none') return
    const at = { x: p.x, y: p.y, z: p.z }
    if (kind === 'dust') { if (Math.random() < 0.5) fx.emit({ ...at, spread: 0.3, color: '#d8c8a8', size: 0.14, grow: 0.2, life: 0.35 }) }
    else if (kind === 'bubble') { if (Math.random() < 0.5) fx.emit({ ...at, spread: 0.4, vy: 0.6, color: '#c8f0ff', size: 0.13, life: 0.6 }) }
    else if (kind === 'petal') fx.emit({ ...at, spread: 0.7, vy: 0.4, color: Math.random() < 0.7 ? '#ffd21a' : '#ff9ac0', size: 0.11, life: 0.8, gravity: 1.5 })
    else if (kind === 'spark') fx.emit({ ...at, n: 2, spread: 1.6, color: ['#ff5a3a', '#ffd04a', '#5ae0ff'][Math.floor(Math.random() * 3)], size: 0.1, life: 0.45, glow: 1, gravity: 4 })
    else if (kind === 'rain') fx.emit({ ...at, color: `hsl(${(time * 300 + i * 40) % 360},90%,60%)`, size: 0.17, life: 0.55, glow: 0.5 })
  }
}
