import { clamp, damp, EventReader, msg, onLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { Notice } from '@arcade/sdk/notice'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { label, mesh, Particles, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import * as C from './data'
import { svg } from './icons'
import { AFFIX, arenaFor, GOALS, towersAt } from './sim'
import { along, HX, STAGES, type Arena } from './stages'
import { F, STRIDE, type Hero, type Tower, type TowerGame } from './types'
import { forget, part, world } from './world'

const { sin, cos, PI, max, min, hypot, abs, floor, ceil, atan2 } = Math
const FOE_CAP = 360, D = new THREE.Object3D(), COL = new THREE.Color()
const esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** Thanh máu quay về máy quay, vẽ một lượt cho tất cả. */
class Bars {
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private n = 0; private M = new THREE.Matrix4()
  constructor(cap: number) {
    const g = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.a.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aD', this.a); g.setAttribute('aC', this.c)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 u; varying vec4 vD; varying vec3 vC; void main(){ u=uv; vD=aD; vC=aC; vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.); p.xy+=position.xy*aD.xy; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 u; varying vec4 vD; varying vec3 vC; void main(){ float bx=.16*vD.y/vD.x, by=.18; float in_=step(bx,u.x)*step(u.x,1.-bx)*step(by,u.y)*step(u.y,1.-by); float x=(u.x-bx)/(1.-2.*bx); vec3 c=vec3(.08,.06,.11); if(in_>.5){ if(x<vD.z) c=vC*(.78+.36*u.y); if(x<vD.w && u.y>.55) c=vec3(.82,.9,1.); } gl_FragColor=vec4(c,.95);\n#include <colorspace_fragment>\n}' }), cap)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8
  }
  begin() { this.n = 0 }
  add(x: number, y: number, z: number, w: number, h: number, hp: number, sh: number, c: THREE.Color) { const i = this.n; if (i >= this.a.count) return; this.n++; this.mesh.setMatrixAt(i, this.M.makeTranslation(x, y, z)); this.a.setXYZW(i, w, h, hp, sh); this.c.setXYZ(i, c.r, c.g, c.b) }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = this.c.needsUpdate = true }
}
/** Một lô vật giống nhau, mỗi khung hình xếp lại từ đầu. */
class Batch {
  mesh: THREE.InstancedMesh; private n = 0
  constructor(scene: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, cap: number, shadow = false) { this.mesh = new THREE.InstancedMesh(g, m, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = shadow; this.mesh.setColorAt(0, COL.set('#fff')); scene.add(this.mesh) }
  begin() { this.n = 0 }
  add(x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, color?: THREE.Color, rz = 0, rx = 0) {
    const i = this.n
    if (i >= this.mesh.instanceMatrix.count) return
    this.n++
    D.position.set(x, y, z); D.rotation.set(rx, ry, rz, 'YXZ'); D.scale.set(sx, sy, sx); D.updateMatrix()
    this.mesh.setMatrixAt(i, D.matrix); this.mesh.setColorAt(i, color ?? COL.set('#fff'))
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true }
}

/** Một tướng: thân, tay cầm đồ nghề, hai chân; vòng màu người chơi dưới đất. */
class Actor {
  g = new THREE.Group(); body = new THREE.Group(); arm: THREE.Mesh; legs: THREE.Mesh[]; ring: THREE.Mesh; tag: THREE.Sprite; say: THREE.Sprite | null = null; said = -1; phase = 0; lie = 0
  constructor(cls: number, color: string, name: string, mat: THREE.Material) {
    const torso = mesh(part('h' + cls, color), mat)
    this.arm = mesh(part(`h${cls}w`, color), mat); this.arm.position.set(0.36, 0.98, 0)
    this.legs = [-0.15, 0.15].map((x) => { const l = mesh(part('leg', color), mat); l.position.x = x; return l })
    this.body.add(torso, this.arm, ...this.legs); this.body.scale.setScalar(1.35)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.02, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, depthWrite: false, transparent: true, toneMapped: false })); this.ring.position.y = 0.06; this.ring.renderOrder = 2
    this.tag = label(name, color, 0.62); this.tag.position.y = 3.35; this.tag.renderOrder = 9; (this.tag.material as THREE.SpriteMaterial).depthTest = false
    this.g.add(this.body, this.ring, this.tag)
  }
  pose(h: Hero, t: number, dt: number) {
    const down = h.st !== 'up', run = h.mv > 0.1
    this.phase += dt * (run ? 13 * h.mv : 0)
    this.lie = damp(this.lie, down ? 1 : 0, 10, dt)
    const s = sin(this.phase)
    this.legs[0].rotation.x = run ? s * 0.9 : 0; this.legs[1].rotation.x = run ? -s * 0.9 : 0
    const swing = max(0, h.swing), k = swing > 0.25 ? min(1, (swing - 0.25) * 3) : 0
    this.arm.rotation.set(h.cast > 0 ? -2.6 + sin(h.cast * 18) * 0.3 : k ? -1.9 * k : run ? -s * 0.5 : sin(t * 2) * 0.06, 0, h.cast > 0 ? -0.3 : 0)
    this.body.rotation.set(-this.lie * 1.45, h.storm > 0 ? t * 22 : h.yaw, 0, 'YXZ')
    this.body.position.y = this.lie * 0.35 + (run ? abs(s) * 0.09 : 0)
    this.body.visible = !(h.inv > 0 && !down && floor(t * 10) % 3 === 0)
  }
}

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<TowerGame> {
  forget()
  const stage = new Stage(el, { maxDpr: 1.5 }), { scene, hud } = stage, cam = new THREE.PerspectiveCamera(31, 1, 2, 300), fx = new Particles(2200), reader = new EventReader()
  stage.fit = 16 / 9
  const sun = new THREE.DirectionalLight('#fff0d0', 2.4), hemi = new THREE.HemisphereLight('#dceeff', '#6a8a50', 0.9)
  sun.position.set(-14, 26, 14); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 20; sc.bottom = -20; sc.far = 80
  scene.add(sun, sun.target, hemi, fx.points)
  const EL = document.createElement('div'); EL.className = 'tw'; hud.append(EL)
  EL.innerHTML = '<div class="tw-top"><div class="tw-lives"></div><div class="tw-next"></div></div><div class="tw-tags"></div><div class="tw-boss"></div><div class="tw-heroes"></div><div class="tw-float"></div>'
  const say = new Notice(hud); let low = false
  const $ = (c: string) => EL.querySelector('.' + c) as HTMLDivElement
  const elLives = $('tw-lives'), elNext = $('tw-next'), elBoss = $('tw-boss'), elTags = $('tw-tags'), elHeroes = $('tw-heroes'), elFloat = $('tw-float')
  const html = new Map<HTMLElement, string>(), set = (e: HTMLElement, v: string) => { if (html.get(e) !== v) { html.set(e, v); e.innerHTML = v } }

  let gates: number[][] = []
  let arrows: Batch
  let A: Arena, W: ReturnType<typeof world>, built = '', t = 0, shake = 0, gold = 0
  let foes: Batch[], sols = new Map<string, Batch>(), shots: Batch[], ghosts: Batch, mounds: Batch, pips: Batch, bars: Bars
  const actors = new Map<string, Actor>(), towers = new Map<number, { m: THREE.Mesh; key: string; pop: number; y: number }>(), traps = new Map<number, THREE.Mesh>(), zones = new Map<number, { g: THREE.Group; fill?: THREE.Mesh }>(), bosses = new Map<number, THREE.Mesh>(), pots: THREE.Mesh[] = [], plates: { g: THREE.Group; fill: THREE.Mesh }[] = []
  const flash = new Map<number, { hp: number; t: number }>()
  let horse: THREE.Mesh, slotRings: { ring: THREE.Mesh; range: THREE.Mesh }[] = []
  const ringGeo = new THREE.RingGeometry(1.16, 1.42, 40).rotateX(-PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), rimGeo = new THREE.RingGeometry(0.93, 1, 48).rotateX(-PI / 2)
  const flat = (geo: THREE.BufferGeometry, color: string, opacity: number, add = false) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.renderOrder = 1; return m }

  function setup(s: TowerGame) {
    built = s.mode + s.map + s.nl
    A = arenaFor(s.mode, s.map, ctx.players.length, s.nl)
    const R = A.region
    scene.background = new THREE.Color(R.sky); scene.fog = new THREE.Fog(R.fog, 75, 160)
    stage.ambient(R.sky, R.fog, R.ground2, R.ground, 0.5)
    sun.color.set(R.sun)
    W = world(scene, A)
    gates = A.lanes.map((l) => { const q = along(l, 0.4); return [q.x, q.z] })
    const mat = W.mat, lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
    foes = C.FOES.map((_, k) => new Batch(scene, part('f' + k), lit, FOE_CAP >> 1))
    ghosts = new Batch(scene, discGeo, new THREE.MeshBasicMaterial({ color: '#bfefff', transparent: true, opacity: 0.22, depthWrite: false }), 80)
    mounds = new Batch(scene, new THREE.SphereGeometry(0.55, 10, 6, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: '#8a6a48', flatShading: true }), 80)
    pips = new Batch(scene, new THREE.OctahedronGeometry(0.14), new THREE.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false }), 240)
    const glow = () => new THREE.MeshBasicMaterial({ toneMapped: false })
    const arrow = new THREE.BoxGeometry(0.07, 0.07, 0.85), ball = new THREE.IcosahedronGeometry(1, 1)
    shots = [new Batch(scene, arrow, glow(), 200), new Batch(scene, ball, lit.clone(), 100), new Batch(scene, ball, glow(), 200)]
    // Mũi tên chỉ đường giặc sắp đi
    const chevron = new THREE.Shape([new THREE.Vector2(0, 0.85), new THREE.Vector2(0.8, -0.2), new THREE.Vector2(0.8, -0.65), new THREE.Vector2(0, 0.3), new THREE.Vector2(-0.8, -0.65), new THREE.Vector2(-0.8, -0.2)])
    arrows = new Batch(scene, new THREE.ShapeGeometry(chevron).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4a2a', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 40)
    bars = new Bars(460); scene.add(bars.mesh)
    horse = mesh(part('horse', '#d8402c'), mat); horse.scale.setScalar(1.7); horse.visible = false; scene.add(horse)
    slotRings = s.heroes.map((h) => { const ring = flat(ringGeo, h.color, 0.95), range = flat(rimGeo, h.color, 0.55); ring.position.y = 0.09; range.position.y = 0.08; ring.visible = range.visible = false; scene.add(ring, range); return { ring, range } })
    playMusic(R.music)
    // Máy quay đứng yên, thấy trọn bản đồ
    cam.position.set(0, 44, 30.5); cam.lookAt(0, 0, 0.9)
    say.clear(); low = false
    const vs = s.mode === 'versus'
    say.big(A.name, A.line, { tone: 'gold', ms: 4200 })
    if (s.mode === 'camp') { if (s.map % 4 === 0) say.toast(A.region.story, { ms: 7000 }); say.toast(msg('Mục tiêu phụ: {0}', msg(GOALS[STAGES[s.map].goal])), { ms: 8000 }) }
    else say.big(vs ? 'Đối đầu hai làng' : s.mode === 'daily' ? 'Thử thách hôm nay' : 'Vô tận', vs ? 'Giữ làng mình, thả giặc sang làng bạn từ điện thoại' : 'Giữ được càng nhiều đợt càng tốt', { ms: 3500 })
    for (const m of s.mods) say.toast(msg('Luật riêng: {0}', msg(AFFIX[m as keyof typeof AFFIX])), { tone: 'bad', ms: 9000 })
  }
  const floats: { e: HTMLDivElement; x: number; y: number; z: number; t: number }[] = [], V = new THREE.Vector3()
  const float = (text: string, x: number, y: number, z: number, cls: string, sec = 1) => { if (floats.length > 30) return; const e = document.createElement('div'); e.className = cls; e.textContent = text; elFloat.append(e); floats.push({ e, x, y, z, t: sec }) }

  function events(s: TowerGame) {
    reader.read(s.ev, (e) => {
      const x = e.x ?? 0, z = e.z ?? 0, a = e.a
      switch (e.k) {
        case 'die': { const n = e.b > 1 ? 14 : 7; fx.emit({ x, y: 0.6, z, n, spread: 3.2, vy: 2.5, color: a >= 0 ? C.FOES[a].col : '#d8c090', size: 0.34 * (e.b || 1), life: 0.5, gravity: 9 }); fx.emit({ x, y: 0.5, z, n: 4, spread: 1, vy: 1, color: '#e8e0f0', size: 0.8, grow: 1.4, life: 0.5, drag: 3 }); if (a >= 0) { fx.emit({ x, y: 1.1, z, n: 2, spread: 1.6, vy: 6, color: '#ffd23a', size: 0.3, life: 0.6, gravity: 16, glow: 0.8 }); if (gold <= 0) { sfx('item', 0.18); gold = 0.16 } } break }
        case 'bossdown': say.big(msg('Hạ được {0}!', msg(C.BOSSES[e.b].name)), undefined, { tone: 'good' }); for (let i = 0; i < 7; i++) fx.boom(x + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, z + (Math.random() - 0.5) * 3, 1.2); shake = 1; sfx('boom', 1); sfx('crowd', 0.9); break
        case 'build': fx.emit({ x, y: 0.3, z, n: 24, spread: 3.5, vy: 1.5, color: '#e8d0a0', size: 0.6, grow: 1.2, life: 0.7, drag: 3 }); sfx('wood', 0.8); break
        case 'upgrade': fx.emit({ x, y: 1, z, n: 30, spread: 2.2, vy: 4, color: '#ffe070', size: 0.3, life: 0.9, glow: 1, gravity: 5 }); sfx('pickup', 0.8); if (a >= 4) float(tr('Cấp {0}', a), x, 3, z, 'tw-lv', 1.4); break
        case 'sell': fx.emit({ x, y: 0.8, z, n: 20, spread: 3, vy: 5, color: '#ffd23a', size: 0.3, life: 0.8, gravity: 14, glow: 0.6 }); sfx('notch', 0.8); break
        case 'fix': fx.emit({ x, y: 1.2, z, n: 16, spread: 2, vy: 2, color: '#8ae8ff', size: 0.3, life: 0.6, glow: 1 }); sfx('metal', 0.6); break
        case 'trap': sfx('wood', 0.5); break
        case 'trapout': case 'pit': fx.emit({ x, y: 0.2, z, n: 12, spread: 2, vy: 2, color: '#7a5a38', size: 0.5, life: 0.5, gravity: 6 }); if (e.k === 'pit') sfx('drop', 0.8); break
        case 'wreck': fx.boom(x, 0.8, z, 0.9); sfx('brick', 1); shake = max(shake, 0.3); float(tr('Tháp bị phá!'), x, 2.5, z, 'tw-bad', 1.4); say.toast(msg('{0} mất một {1}', s.heroes[a].name, msg(C.TOWERS[e.b].name)), { tone: 'bad' }); break
        case 'smash': fx.emit({ x, y: 1, z, n: 10, spread: 3, color: '#c8a878', size: 0.45, life: 0.4, gravity: 8 }); sfx('brick', 0.4); break
        case 'bite': fx.emit({ x, y: 0.8, z, n: 3, spread: 2, color: '#ffe0c0', size: 0.25, life: 0.25, glow: 0.7 }); sfx('hit', 0.15); break
        case 'swing': if (!e.b) { sfx('swish', 0.22) } break
        case 'break': fx.emit({ x, y: 1, z, n: 14, spread: 4, color: '#c89a4a', size: 0.4, life: 0.5, gravity: 10 }); sfx('wood', 0.5); break
        case 'splash': fx.emit({ x, y: 0.3, z, n: 14, spread: a * 1.7, vy: 2.5, color: '#8adcff', size: 0.42, life: 0.45, gravity: 9, glow: 0.3 }); sfx('splash', 0.25); break
        case 'ice': fx.emit({ x, y: 0.8, z, n: 8, spread: 1.4, color: '#e0faff', size: 0.45, life: 0.8, glow: 0.8 }); sfx('ice', 0.35); break
        case 'oil': fx.emit({ x, y: 0.3, z, n: 10, spread: a * 1.4, vy: 1.5, color: '#3a2a14', size: 0.55, life: 0.45, gravity: 8 }); sfx('splat', 0.25); break
        case 'rockhit': fx.emit({ x, y: 0.3, z, n: 16, spread: a * 2.4, vy: 2.5, color: '#b8a888', size: 0.55, grow: 1, life: 0.55, gravity: 7 }); shake = max(shake, 0.07); sfx('land', 0.45); break
        case 'zap': { const bx = a, bz = e.b; for (let i = 0; i <= 9; i++) { const k = i / 9, j = i && i < 9 ? 0.28 : 0; fx.emit({ x: x + (bx - x) * k + (Math.random() - 0.5) * j * 2, y: (i === 0 ? 2.2 : 1) + (Math.random() - 0.5) * j * 2, z: z + (bz - z) * k + (Math.random() - 0.5) * j * 2, color: i % 2 ? '#e8d8ff' : '#a070ff', size: 0.38, life: 0.16, glow: 1 }) } sfx('zap', 0.28); break }
        case 'flame': { const bx = a, bz = e.b; for (let i = 0; i < 9; i++) { const k = i / 9; fx.emit({ x: x + (bx - x) * k, y: 2 - k * 1.5, z: z + (bz - z) * k, spread: 0.8, color: i % 2 ? '#ffb020' : '#ff5a18', size: 0.4 + k * 0.7, life: 0.25, glow: 0.9 }) } sfx('flame', 0.2); break }
        case 'blaze': fx.emit({ x, y: 0.5, z, n: 34, spread: 6, vy: 3, color: '#ff7a18', size: 1, life: 0.6, glow: 0.9, drag: 3 }); fx.emit({ x, y: 1, z, n: 14, spread: 3, vy: 3, color: '#ffe060', size: 0.7, life: 0.5, glow: 1 }); sfx('fire', 0.6); break
        case 'root': fx.emit({ x, y: 0.15, z, n: 14, spread: a * 2, vy: 1, color: '#6a9a3a', size: 0.4, life: 0.6, drag: 2 }); sfx('stone', 0.2); break
        case 'boom': fx.boom(x, 0.6, z, a ?? 1); sfx('boom', 0.5); shake = max(shake, 0.15); break
        case 'heal': fx.emit({ x, y: 0.8, z, n: 14, spread: 2.5, vy: 2, color: '#60ffb0', size: 0.32, life: 0.8, glow: 1 }); break
        case 'combo': float(tr(C.COMBOS[a as C.Combo]), x, 2.2, z, 'tw-combo tw-c-' + a, 0.9); break
        case 'leak': shake = max(shake, 0.35); sfx('heart', 0.9); float('−' + a, x, 2.5, z, 'tw-bad', 1.2); elLives.classList.remove('tw-hurt'); void elLives.offsetWidth; elLives.classList.add('tw-hurt'); break
        case 'down': sfx('down', 0.8); say.big(msg('{0} gục rồi!', s.heroes[a].name), 'Tới đứng cạnh để cứu', { tone: 'bad', icon: 'M12 3a7 7 0 0 0-7 7v4l2 2v4h10v-4l2-2v-4a7 7 0 0 0-7-7M9 11h.01M15 11h.01' }); break
        case 'rise': fx.emit({ x, y: 0.5, z, n: 24, spread: 1.5, vy: 5, color: '#fff0a0', size: 0.35, life: 0.8, glow: 1 }); sfx('heal', 0.6); break
        case 'level': fx.emit({ x, y: 0.4, z, n: 26, spread: 1.6, vy: 6, color: s.heroes[a].color, size: 0.34, life: 0.9, glow: 1, gravity: 6 }); float(tr('Lên cấp!'), x, 2.8, z, 'tw-lv'); sfx('ok', 0.35); break
        case 'call': sfx('beep', 0.9); break
        case 'gift': float(`+${a}`, x, 2.6, z, 'tw-coin', 1.4); sfx('notch', 0.7); break
        case 'pay': float(`+${a}`, x, 2.6, z, 'tw-coin', 1.6); sfx('item', 0.4); break
        case 'early': say.toast(msg('Gọi đợt sớm, mỗi người thêm {0} xu', a), { tone: 'gold' }); break
        case 'horn': { sfx('wave', 1); sfx('bell', 0.6); const last = s.mode === 'camp' && a === s.waves; say.big(last ? 'Đợt cuối!' : msg('Đợt {0}', a), msg('{0} giặc đang kéo tới', s.total), { tone: last ? 'bad' : 'info', ms: 1800 }); break }
        case 'intro': { const B = C.BOSSES[a]; say.big(msg('Trùm ra: {0}', msg(B.name)), B.tip, { tone: 'bad', ms: 5000 }); sfx('roar', 1); playMusic('boss'); shake = 0.6; break }
        case 'clear': sfx('go', 0.6); say.toast(msg('Sạch đợt {0}! Xây và nâng tháp trước đợt sau', a), { tone: 'good' }); if (!s.boss) playMusic(A.region.music); break
        case 'move': sfx('groan', 0.8); break
        case 'ward': say.big('Trùm có bùa hộ thân!', 'Chia nhau đứng lên các bệ sáng để phá bùa', { tone: 'bad' }); sfx('magic', 1); break
        case 'wardoff': float(tr('Vỡ bùa!'), x, 3.5, z, 'tw-lv', 1.6); fx.boom(x, 2, z, 1.4); sfx('shatter', 1); break
        case 'strike': {
          const k = a as string
          if (k === 'wave') { for (let q = -12; q <= 12; q += 0.8) fx.emit({ x: x + (Math.random() - 0.5) * 3, y: 0.3, z: q, n: 3, spread: 2, vy: 4, color: '#9ae0ff', size: 0.8, life: 0.7, gravity: 9, glow: 0.3 }); sfx('splash', 1) }
          else if (k === 'roots') { fx.emit({ x, y: 0.2, z, n: 20, spread: 2, vy: 4, color: '#5a8a2a', size: 0.55, life: 0.6, gravity: 9 }); sfx('brick', 0.5) }
          else if (k !== 'breath') { fx.boom(x, 0.5, z, k === 'slide' ? 1.2 : 0.9); fx.emit({ x, y: 0.4, z, n: 24, spread: e.b * 2.5, color: '#c8b090', size: 0.8, grow: 2, life: 0.7, drag: 3 }); sfx('boom', 0.7) }
          else { sfx('flame', 1) }
          shake = max(shake, 0.45); break
        }
        case 'rumble': sfx('quake', 0.7); break
        case 'tide': say.toast(a ? 'Nước dâng! Ai ở trũng đều ướt' : 'Nước rút'); sfx('splash', 0.7); break
        case 'gate': say.toast(a ? 'Đã đóng cổng tre: giặc đi đường vòng' : 'Đã mở cổng tre'); sfx('wood', 1); break
        case 'askrice': say.big('Mang cơm cho Gióng!', 'Nhặt nồi cơm sáng, đưa về cổng làng', { tone: 'gold', ms: 4500 }); sfx('bell', 1); break
        case 'rice': sfx('pickup', 0.9); break
        case 'fed': float(tr('Gióng ăn! {0}/{1}', a, s.need), x, 3.5, z, 'tw-lv', 1.4); sfx('eat', 1); break
        case 'iron': say.big('NGỰA SẮT PHUN LỬA!', 'Gióng vươn vai thành tráng sĩ', { tone: 'gold', ms: 3500 }); sfx('roar', 1); sfx('flame', 1); sfx('crowd', 1); shake = 1; break
        case 'feat': say.toast(msg('Huy hiệu mới: {0}', msg(C.FEATS[a as C.Feat][0])), { tone: 'gold' }); sfx('win', 0.5); break
        case 'affix': say.toast(msg('Giặc mạnh thêm: {0}', msg(AFFIX[s.mods[s.mods.length - 1] as keyof typeof AFFIX] ?? '')), { tone: 'bad' }); break
        case 'send': say.toast(msg(a === 0 ? 'Làng Đỏ thả {0} sang làng Xanh' : 'Làng Xanh thả {0} sang làng Đỏ', msg(C.FOES[e.b].name)), { tone: 'bad' }); sfx('warp', 0.7); break
        case 'sk': skillFx(x, z, a as string, e.b as number); break
      }
    })
  }
  function skillFx(x: number, z: number, n: string, r: number) {
    const ring = (color: string, rad = r, count = 46, vy = 1) => { for (let i = 0; i < count; i++) { const q = (i / count) * PI * 2; fx.emit({ x: x + cos(q) * rad * 0.35, y: 0.4, z: z + sin(q) * rad * 0.35, vx: cos(q) * rad * 2.6, vz: sin(q) * rad * 2.6, vy, color, size: 0.55, life: 0.34, glow: 0.8, drag: 2.5 }) } }
    const up = (color: string, count: number, spread: number, size = 0.5) => fx.emit({ x, y: 0.5, z, n: count, spread, vy: 4, color, size, life: 0.8, glow: 0.9, gravity: 6 })
    if (n === 'sweep') { ring('#e8f070'); sfx('swish', 1) }
    else if (n === 'shout') { ring('#ffb040', r, 60); sfx('clap', 1) }
    else if (n === 'bamboo' || n === 'storm') { ring(n === 'storm' ? '#e8f0ff' : '#a8e850'); up(n === 'storm' ? '#d0d8ff' : '#8ad040', 30, 5); sfx('swish', 1); shake = 0.4 }
    else if (n === 'volley') { ring('#fff0c0', r, 30); sfx('arrow', 1) }
    else if (n === 'sky') { for (let i = 0; i < 160; i++) fx.emit({ x: (Math.random() - 0.5) * HX * 2, y: 8, z: (Math.random() - 0.5) * 24, vy: -22, color: '#fff0c0', size: 0.35, life: 0.45, glow: 1 }); sfx('arrow', 1) }
    else if (n === 'rain') { ring('#60c8ff'); sfx('splash', 0.8) }
    else if (n === 'mount') { for (let i = 0; i < 70; i++) { const q = Math.random() * PI * 2, d = Math.random() * r; fx.emit({ x: x + cos(q) * d, y: 0.2, z: z + sin(q) * d, vy: 5 + Math.random() * 4, color: i % 3 ? '#9a8a70' : '#6aa84a', size: 0.9, life: 0.8, gravity: 14 }) } sfx('quake', 1); shake = 0.8 }
    else if (n === 'quake') { ring('#d8a060', r, 80, 2); sfx('quake', 1); shake = 0.8 }
    else if (n === 'net') { ring('#e8e0c0', r, 30); sfx('warp', 0.6) }
    else if (n === 'leaf') { ring('#80f080', r, 40, 2); up('#60ff90', 30, 3, 0.35); sfx('heal', 0.8) }
    else if (n === 'smoke') sfx('dark', 0.6)
    else if (n === 'pill') { up('#fff090', 60, 6, 0.4); sfx('heal', 1); say.toast('Tiên Đan!', { tone: 'good' }) }
    else if (n === 'forge') { sfx('metal', 1); sfx('boost', 1); say.toast('Lò Đúc Thần!', { tone: 'gold' }) }
    else if (n === 'hammer') { ring('#8ae8ff', r, 30); sfx('metal', 1) }
    else if (n === 'axe') { up('#f0f4ff', 18, 5, 0.4); sfx('slash', 1); shake = max(shake, 0.2) }
    else if (n === 'throw' || n === 'dash') { up('#ff90b0', 16, 4); sfx('jump', 1) }
    else up('#ffd070', 16, 2)
  }

  const hpCol = { ally: new THREE.Color('#38d860'), foe: new THREE.Color('#f04838'), boss: new THREE.Color('#ff3a90'), tower: new THREE.Color('#48b8ff'), t0: new THREE.Color('#ff6048'), t1: new THREE.Color('#4890ff') }

  function drawFoes(s: TowerGame, dt: number) {
    const en = s.en, live = new Set<number>()
    for (const b of foes) b.begin()
    ghosts.begin(); mounds.begin()
    for (let i = 0; i < en.length; i += STRIDE.en) {
      const id = en[i], k = en[i + 1], x = en[i + 2], z = en[i + 3], hp = en[i + 4], sh = en[i + 5], fl = en[i + 6], yaw = en[i + 7], fly = en[i + 8], boss = k >= 100, B = boss ? C.BOSSES[k - 100] : null, F_ = boss ? null : C.FOES[k]
      live.add(id)
      let fs = flash.get(id)
      if (!fs) flash.set(id, (fs = { hp, t: 0 }))
      if (hp < fs.hp - 0.004) fs.t = 0.09
      fs.hp = hp; fs.t -= dt
      const size = B ? B.size * (fl & F.clone ? 0.92 : 1) : F_!.size * 1.3
      if (fl & F.under) { mounds.add(x, 0, z, 0, size, size * (0.8 + sin(t * 14 + id) * 0.25)); if (Math.random() < dt * 5) fx.emit({ x, y: 0.2, z, vy: 2, spread: 1, color: '#9a7a50', size: 0.35, life: 0.4, gravity: 8 }); continue }
      const still = !!(fl & (F.ice | F.stun | F.root | F.blocked)), ph = t * (F_?.tags.includes('fast') ? 15 : 9) / (boss ? 2.4 : 1) + id
      const air = fly > 0, y = air ? fly + sin(t * 4 + id) * 0.18 : still ? 0 : abs(sin(ph)) * 0.16 * (boss ? 0.6 : 1), roll = still ? (fl & F.blocked ? sin(t * 16 + id) * 0.12 : 0) : sin(ph) * (air ? 0.18 : 0.1)
      COL.set('#ffffff')
      if (fl & F.ice) COL.setRGB(0.5, 1.3, 2)
      else if (fl & F.burn) COL.setRGB(2, 0.85, 0.35)
      else if (fl & F.oil) COL.setRGB(0.32, 0.24, 0.16)
      else if (fl & F.pois) COL.setRGB(0.6, 1.6, 0.4)
      else if (fl & F.wet) COL.setRGB(0.55, 0.85, 1.6)
      else if (fl & F.melt) COL.setRGB(1.6, 0.9, 0.5)
      else if (fl & F.clone) COL.setRGB(0.8, 0.7, 1.3)
      if (fs.t > 0) COL.multiplyScalar(2.6)
      const hidden = !!(fl & F.hidden)
      if (boss) {
        let m = bosses.get(id)
        if (!m) { m = mesh(part('b' + (k - 100)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); bosses.set(id, m); scene.add(m) }
        const hop = y * 0.7
        m.position.set(x, hop, z); m.rotation.set(0, yaw, roll * 0.5, 'YXZ'); m.scale.setScalar(size); (m.material as THREE.MeshStandardMaterial).color.copy(COL)
        if (fl & F.ward) { fx.emit({ x: x + cos(t * 5) * size, y: 1 + sin(t * 3), z: z + sin(t * 5) * size, color: '#80e0ff', size: 0.6, life: 0.4, glow: 1 }); ghosts.add(x, 0.12, z, 0, size * 1.3) }
        // Bóng thật có đuôi sáng
        if (k === 107 && !(fl & F.clone) && Math.random() < dt * 24) fx.emit({ x: x - sin(yaw) * size, y: 1.6, z: z - cos(yaw) * size, spread: 0.6, vy: 1, color: '#ffd860', size: 0.5, life: 0.5, glow: 1 })
      } else if (hidden) ghosts.add(x + sin(t * 3 + id) * 0.1, 0.1, z, 0, size * 0.5)
      else foes[k].add(x, y, z, yaw, size, size * (air ? 1 : 1 + (still ? 0 : sin(ph * 2) * 0.05)), COL, roll)
      if (fl & (F.root | F.stun) && Math.random() < dt * 4) fx.emit({ x, y: fl & F.root ? 0.2 : size + 0.8, z, spread: 0.7, color: fl & F.root ? '#5a9a3a' : '#ffe860', size: 0.3, life: 0.35, glow: 0.6 })
      if (fl & F.burn && Math.random() < dt * 5) fx.emit({ x, y: 0.6 + fly, z, spread: 0.5, vy: 2.2, color: '#ff8a20', size: 0.38, life: 0.4, glow: 0.9 })
      if (!hidden && !boss && (hp < 0.995 || sh > 0 || (F_!.armor ?? 0) > 0.4)) { const w = 0.72 + size * 0.3; bars.add(x, y + size * 1.35 + 0.2, z, w, 0.17, hp, sh, s.mode === 'versus' ? (fl & F.team1 ? hpCol.t1 : hpCol.t0) : hpCol.foe) }
      if (boss) bars.add(x, y + size * 1.6 + 0.5, z, size * 1.1, 0.3, hp, 0, hpCol.boss)
    }
    for (const b of foes) b.end()
    ghosts.end(); mounds.end()
    for (const [id, m] of bosses) if (!live.has(id)) { scene.remove(m); (m.material as THREE.Material).dispose(); bosses.delete(id) }
    if (flash.size > live.size + 60) for (const id of flash.keys()) if (!live.has(id)) flash.delete(id)
  }

  function drawTowers(s: TowerGame, dt: number) {
    const seen = new Set<number>()
    pips.begin()
    for (const w of s.towers) {
      seen.add(w.id)
      const key = `t${w.t}${w.lv >= 4 ? (w.br === 1 ? 'a' : 'b') : ''}`
      let v = towers.get(w.id)
      if (!v || v.key !== key + w.lv) {
        if (v) scene.remove(v.m)
        const m = mesh(part(key, s.heroes[w.own]?.color ?? '#fff'), W.mat)
        m.position.set(w.x, 0, w.z); scene.add(m)
        towers.set(w.id, (v = { m, key: key + w.lv, pop: 1, y: 0 }))
      }
      v.pop = max(0, v.pop - dt * 3)
      const sc = 0.9 + w.lv * 0.055, recoil = w.fire > 0 ? w.fire * 0.5 : 0
      v.m.scale.set(sc * (1 + v.pop * 0.25 + recoil * 0.3), sc * (1 - v.pop * 0.3 - recoil * 0.25), sc * (1 + v.pop * 0.25 + recoil * 0.3))
      // Nỏ và máy bắn đá quay theo mục tiêu, còn lại đứng nghiêm
      v.m.rotation.y = w.t <= 1 ? w.yaw + PI : 0
      for (let i = 0; i < w.lv; i++) pips.add(w.x + (i - (w.lv - 1) / 2) * 0.33, 0.25, w.z + 1.12, t * 2, w.lv >= 4 ? 1.15 : 0.9)
      if (w.off > 0 && Math.random() < dt * 9) fx.emit({ x: w.x, y: 1.8, z: w.z, spread: 0.8, vy: 1.2, color: '#5a5668', size: 0.7, grow: 1, life: 0.8 })
      if (w.hp < w.mhp * 0.98) bars.add(w.x, 3.1, w.z, 1.5, 0.2, w.hp / w.mhp, 0, hpCol.tower)
      if (w.t === C.T_DRUM && w.fire > 0.25) { const rad = C.TOWERS[w.t].range; for (let i = 0; i < 24; i++) { const q = (i / 24) * PI * 2; fx.emit({ x: w.x + cos(q) * 1.2, y: 0.2, z: w.z + sin(q) * 1.2, vx: cos(q) * rad * 1.6, vz: sin(q) * rad * 1.6, color: '#ffc060', size: 0.22, life: 0.45, glow: 0.9, drag: 1.4 }) } }
      if ((w.t === 5 || (w.t === 4 && w.br === 2)) && Math.random() < dt * 6) fx.emit({ x: w.x, y: w.t === 5 ? 2.1 : 0.6, z: w.z, spread: 0.4, vy: 1.8, color: '#ff9a20', size: 0.45, life: 0.45, glow: 0.9 })
      if (s.dark > 0.3 && (w.t === 5 || w.t === C.T_LANTERN || w.t === C.T_DRUM) && Math.random() < dt * 3) fx.emit({ x: w.x, y: 1.5, z: w.z, color: '#ffc860', size: 2.6, life: 0.6, glow: 0.5 })
      if (w.pulse > 0 && Math.random() < dt * 8) fx.emit({ x: w.x, y: 0.3, z: w.z, spread: 1.4, vy: 3, color: '#ffe070', size: 0.28, life: 0.5, glow: 1 })
    }
    for (const [id, v] of towers) if (!seen.has(id)) { scene.remove(v.m); towers.delete(id) }
    pips.end()
  }

  function drawRest(s: TowerGame, dt: number) {
    // Trai làng, chó, nỏ máy
    for (const b of sols.values()) b.begin()
    for (let i = 0; i < s.sol.length; i += STRIDE.sol) {
      const id = s.sol[i], kind = s.sol[i + 1], x = s.sol[i + 2], z = s.sol[i + 3], hp = s.sol[i + 4], yaw = s.sol[i + 5]
      const tw = s.towers.find((w) => w.t === C.T_MEN && hypot(w.x - x, w.z - z) < 6), color = s.heroes[tw?.own ?? 0]?.color ?? '#fff', key = kind + color
      let b = sols.get(key)
      if (!b) { b = new Batch(scene, part('s' + kind, color), W.mat, 48, true); b.begin(); sols.set(key, b) }
      b.add(x, abs(sin(t * 7 + id)) * 0.05, z, yaw, tw && tw.lv >= 4 && tw.br === 1 ? 1.5 : 1.15)
      if (hp < 0.98) bars.add(x, 1.7, z, 0.8, 0.14, hp, 0, hpCol.ally)
    }
    for (const b of sols.values()) b.end()
    // Đạn
    for (const b of shots) b.begin()
    for (let i = 0; i < s.shot.length; i += STRIDE.shot) {
      const kind = s.shot[i + 1], x = s.shot[i + 2], y = s.shot[i + 3], z = s.shot[i + 4], yaw = s.shot[i + 5]
      if (kind === 0 || kind === 5 || kind === 8) shots[0].add(x, y, z, yaw, kind === 8 ? 1.7 : 1, kind === 8 ? 1.7 : 1, COL.set(kind === 5 ? '#ff8a20' : kind === 8 ? '#c0e8ff' : '#fff2c0'))
      else if (kind === 1 || kind === 9) shots[1].add(x, y, z, t * 9, kind === 9 ? 0.32 : 0.28, kind === 9 ? 0.32 : 0.28, COL.set(kind === 9 ? '#ff7a28' : '#a8a498'))
      else shots[2].add(x, y, z, t * 7, [0, 0, 0.22, 0.3, 0.14, 0, 0.3, 0.16, 0, 0, 0.26, 0.24][kind] ?? 0.18, undefined, COL.set(['', '', '#8ae0ff', '#ff5030', '#ffd020', '', '#d8e8ff', '#ffe890', '', '', '#2a1c0c', '#ff80a0'][kind] || '#fff'))
      if ((kind === 9 || kind === 5) && Math.random() < 0.6) fx.emit({ x, y, z, color: '#ff8a20', size: 0.5, life: 0.25, glow: 1 })
    }
    for (const b of shots) b.end()
    // Bẫy
    const seen = new Set<number>()
    for (const q of s.traps) {
      seen.add(q.id)
      let m = traps.get(q.id)
      if (!m) { m = mesh(part('tr' + q.t), W.mat); m.position.set(q.x, 0.02, q.z); m.rotation.y = C.TRAPS[q.t].key === 'rao' ? atan2(A.lanes[q.lane] ? dirOf(q.lane, q.s)[0] : 0, dirOf(q.lane, q.s)[1]) : q.id * 2.4; traps.set(q.id, m); scene.add(m) }
      if (q.left < q.max) bars.add(q.x, 1.5, q.z, 0.9, 0.13, q.left / q.max, 0, hpCol.tower)
    }
    for (const [id, m] of traps) if (!seen.has(id)) { scene.remove(m); traps.delete(id) }
    drawZones(s, dt)
    for (const [x, z] of gates) if (Math.random() < dt * 14) fx.emit({ x: x + (Math.random() - 0.5) * 2.2, y: 0.2, z: z + (Math.random() - 0.5) * 2.2, vy: 2.2, spread: 0.4, color: Math.random() < 0.5 ? '#b060ff' : '#5a2a90', size: 0.7, life: 0.9, glow: 0.7 })
    // Bệ phá bùa
    while (plates.length < s.plates.length) { const g = new THREE.Group(), base = flat(discGeo, '#40c8ff', 0.45, true), rim = flat(rimGeo, '#ffffff', 0.95), fill = flat(discGeo, '#fff0a0', 0.85); base.scale.setScalar(1.6); rim.scale.setScalar(1.7); base.position.y = 0.12; fill.position.y = 0.14; rim.position.y = 0.16; g.add(base, fill, rim); scene.add(g); plates.push({ g, fill }) }
    plates.forEach((v, i) => { const p = s.plates[i]; v.g.visible = !!p; if (!p) return; v.g.position.set(p.x, 0, p.z); v.fill.scale.setScalar(max(0.01, p.k * 1.55)); if (Math.random() < dt * 14) fx.emit({ x: p.x + (Math.random() - 0.5) * 2.4, y: 0.2, z: p.z + (Math.random() - 0.5) * 2.4, vy: 3, color: '#90e8ff', size: 0.34, life: 0.8, glow: 1 }) })
    // Nồi cơm và ngựa sắt
    while (pots.length < s.pots.length) { const m = mesh(part('pot'), W.mat); m.scale.setScalar(1.35); scene.add(m); pots.push(m) }
    pots.forEach((m, i) => { const p = s.pots[i]; m.visible = !!p; if (!p) return; m.position.set(p[0], 0.15 + abs(sin(t * 3 + i)) * 0.25, p[1]); if (Math.random() < dt * 8) fx.emit({ x: p[0], y: 1.2, z: p[1], spread: 0.6, vy: 2, color: '#fff0a0', size: 0.4, life: 0.7, glow: 1 }) })
    horse.visible = !!s.horse
    if (s.horse) { const [x, z, yaw] = s.horse; horse.position.set(x, abs(sin(t * 12)) * 0.5, z); horse.rotation.set(sin(t * 12) * 0.12, yaw, 0, 'YXZ'); for (let i = 0; i < 6; i++) fx.emit({ x: x + sin(yaw) * 3, y: 1.8, z: z + cos(yaw) * 3, vx: sin(yaw) * 9, vz: cos(yaw) * 9, spread: 3, color: i % 2 ? '#ffb020' : '#ff4a10', size: 0.9, grow: 1.6, life: 0.45, glow: 0.9 }); shake = max(shake, 0.2) }
    // Nước triều, cổng, đêm
    W.wm.opacity = damp(W.wm.opacity, s.tide ? 0.48 : 0, 2.5, dt); W.water.visible = W.wm.opacity > 0.01; W.water.position.y = sin(t * 2) * 0.015
    W.fence.forEach((f, i) => { const shut = i === (s.gate ? 0 : 1); f.position.y = damp(f.position.y, shut ? 0 : -1.6, 6, dt); f.visible = f.position.y > -1.4 })
    const dk = s.dark
    hemi.intensity = 0.9 - dk * 0.3; sun.intensity = 2.4 - dk * 1.35; sun.color.set(A.region.sun).lerp(COL.set('#7890ff'), dk * 0.8); (scene.background as THREE.Color).set(A.region.night ? '#8098c0' : A.region.sky).lerp(COL.set('#141a34'), A.region.night ? 0.35 + dk * 0.65 : dk); scene.environmentIntensity = 0.5 - dk * 0.3
    if (A.region.night && Math.random() < dt * 7) fx.emit({ x: (Math.random() - 0.5) * HX * 2, y: 0.5 + Math.random() * 2, z: (Math.random() - 0.5) * 24, spread: 0.5, color: '#c8ff70', size: 0.2, life: 2.5, glow: 1 })
  }
  const dirOf = (lane: number, s: number): [number, number] => { const l = A.lanes[lane]; let i = 1; while (i < l.p.length - 1 && l.acc[i] < s) i++; return [l.p[i][0] - l.p[i - 1][0], l.p[i][1] - l.p[i - 1][1]] }

  function drawZones(s: TowerGame, dt: number) {
    const seen = new Set<number>()
    for (const q of s.zones) {
      seen.add(q.id)
      let v = zones.get(q.id)
      const line = q.k === 'charge' || q.k === 'breath', band = q.k === 'wave', tele = !['rain', 'fire', 'smoke'].includes(q.k)
      if (!v) {
        const g = new THREE.Group(); let fill: THREE.Mesh | undefined
        if (line || band) {
          const len = band ? 30 : q.len, wide = q.r * 2, geo = new THREE.PlaneGeometry(wide, len).rotateX(-PI / 2).translate(0, 0, band ? 0 : len / 2)
          const base = flat(geo, band ? '#40a8ff' : '#ff3020', 0.28); fill = flat(geo.clone(), band ? '#80d0ff' : '#ff5030', 0.45); base.position.y = 0.1; fill.position.y = 0.12; g.add(base, fill)
          g.position.set(q.x, 0, band ? 0 : q.z); g.rotation.y = band ? 0 : atan2(q.dx, q.dz)
        } else {
          const color = q.k === 'rain' ? '#40a0ff' : q.k === 'fire' ? '#ff7a18' : q.k === 'smoke' ? '#60c040' : q.k === 'slide' ? '#c07030' : '#ff2818'
          const base = flat(discGeo, color, tele ? 0.3 : 0.26, q.k === 'fire'); base.scale.setScalar(q.r); base.position.y = 0.1
          const rim = flat(rimGeo, color, tele ? 0.95 : 0.6); rim.scale.setScalar(q.r); rim.position.y = 0.13; g.add(base, rim)
          if (tele) { fill = flat(discGeo, color, 0.5); fill.position.y = 0.12; g.add(fill) }
          g.position.set(q.x, 0, q.z)
        }
        scene.add(g); zones.set(q.id, (v = { g, fill }))
      }
      const k = clamp(1 - q.t / q.max, 0, 1)
      if (v.fill) v.fill.scale.set(line || band ? max(0.02, k) : q.r * k, 1, line || band ? 1 : q.r * k)
      const at = () => { const a = Math.random() * PI * 2, d = Math.sqrt(Math.random()) * q.r; return { x: q.x + cos(a) * d, z: q.z + sin(a) * d } }
      if (q.k === 'rain' && Math.random() < dt * 60) { const p = at(); fx.emit({ ...p, y: 4.5, vy: -13, color: '#a0d8ff', size: 0.26, life: 0.33, glow: 0.5 }) }
      if (q.k === 'fire' && Math.random() < dt * 22) { const p = at(); fx.emit({ ...p, y: 0.2, vy: 2.4, spread: 0.3, color: Math.random() < 0.5 ? '#ffb020' : '#ff5a18', size: 0.6, life: 0.45, glow: 0.9 }) }
      if (q.k === 'smoke' && Math.random() < dt * 16) { const p = at(); fx.emit({ ...p, y: 0.4, vy: 0.8, spread: 0.3, color: '#78c850', size: 1.1, grow: 1.2, life: 1, glow: 0.15 }) }
      // Đá lở rơi từ trên xuống đúng lúc hết giờ
      if ((q.k === 'slide' || q.k === 'rocks') && q.t < 0.7 && Math.random() < dt * 40) { const p = at(); fx.emit({ ...p, y: q.t * 16 + 1, vy: -14, color: '#8a7a68', size: 1.1, life: 0.2 }) }
    }
    for (const [id, v] of zones) if (!seen.has(id)) { scene.remove(v.g); v.g.traverse((o: any) => { o.material?.dispose(); if (o.geometry && o.geometry !== discGeo && o.geometry !== rimGeo) o.geometry.dispose() }); zones.delete(id) }
  }

  function drawHeroes(s: TowerGame, dt: number) {
    for (const h of s.heroes) {
      const sr = slotRings[h.i]
      if (h.cls < 0) continue
      let a = actors.get(h.id)
      if (!a) { a = new Actor(h.cls, h.color, h.name, W.mat); a.g.position.set(h.x, 0, h.z); actors.set(h.id, a); scene.add(a.g) }
      a.g.position.x = damp(a.g.position.x, h.x, 30, dt); a.g.position.z = damp(a.g.position.z, h.z, 30, dt)
      a.pose(h, t, dt)
      if (h.st !== 'up') { bars.add(h.x, 1.7, h.z, 1.6, 0.26, h.rev > 0 ? h.rev : max(0, h.downT / 20), 0, h.rev > 0 ? hpCol.ally : hpCol.boss); (a.ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + sin(t * 8) * 0.3 }
      else { (a.ring.material as THREE.MeshBasicMaterial).opacity = 1; bars.add(h.x, 2.92, h.z, 1.15, 0.17, h.hp / h.mhp, 0, hpCol.ally) }
      if (h.guard > 0 && Math.random() < dt * 10) fx.emit({ x: h.x, y: 1, z: h.z, spread: 1.4, color: '#ffd860', size: 0.3, life: 0.3, glow: 1 })
      if (h.rice && Math.random() < dt * 10) fx.emit({ x: h.x, y: 2.2, z: h.z, spread: 0.5, color: '#ffffff', size: 0.45, life: 0.4, glow: 0.7 })
      if (h.callT > 0 && a.said !== h.call) { a.say = label(tr(C.CALLS[h.call]), '#ffe070', 0.95); a.say.position.y = 4.2; a.say.renderOrder = 10; (a.say.material as THREE.SpriteMaterial).depthTest = false; a.g.add(a.say); a.said = h.call }
      if (h.callT <= 0 && a.say) { a.g.remove(a.say); (a.say.material as THREE.SpriteMaterial).map?.dispose(); a.say.material.dispose(); a.say = null; a.said = -1 }
      // Vòng sáng ở chỗ xây đang đứng, kèm tầm bắn của tháp
      let best = -1, bd = 2.7
      if (h.st === 'up' && !h.bot) A.slots.forEach((q, i) => { const d = hypot(q.x - h.x, q.z - h.z); if (d < bd && (s.mode !== 'versus' || (q.z < 0) === (h.team === 0))) { bd = d; best = i } })
      sr.ring.visible = best >= 0; sr.range.visible = false
      if (best >= 0) {
        const q = A.slots[best], w = s.towers.find((w) => w.slot === best)
        sr.ring.position.set(q.x, 0.09 + h.i * 0.002, q.z); sr.ring.scale.setScalar(1 + sin(t * 7 + h.i) * 0.06)
        if (w) { sr.range.visible = true; sr.range.position.set(q.x, 0.08, q.z); sr.range.scale.setScalar(C.TOWERS[w.t].range * (w.br ? (w.br === 1 ? C.TOWERS[w.t].a.range ?? 1 : C.TOWERS[w.t].b.range ?? 1) : 1) * (1 + (w.lv - 1) * 0.04)) }
      }
    }
  }

  // ---------------------------------------------------------- Nhãn trong thế giới và mũi tên đường giặc
  type Tag = { x: number; y: number; z: number; html: string; cls: string }
  const tags = new Map<string, { e: HTMLDivElement; t: Tag }>()
  function findTags(s: TowerGame) {
    const out = new Map<string, Tag>(), add = (k: string, x: number, y: number, z: number, title: string, sub = '', cls = '') => out.set(k, { x, y, z, cls, html: `<b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}` })
    if (s.phase === 'build') {
      const spawn = new Map<string, [number, number, number]>()
      s.from.forEach((n, i) => { const l = A.lanes[i]; if (!n || !l) return; const key = l.p[0].join(), q = along(l, 2.2); const v = spawn.get(key); if (v) v[2] += n; else spawn.set(key, [q.x, q.z, n]) })
      for (const [key, [x, z, n]] of spawn) add('s' + key, x, 1.6, z, tr('Giặc vào đây'), tr('{0} con', n), 'tw-spawn')
    }
    if (s.phase === 'build' || s.phase === 'wave') {
      const cheap = Math.min(...(s.mode === 'camp' ? towersAt(s.map) : C.TOWERS.map((_, i) => i)).map((i) => C.TOWERS[i].cost))
      for (const h of s.heroes) {
        if (h.bot || !h.online || h.st !== 'up') continue
        let best = -1, bd = 2.7
        A.slots.forEach((q, i) => { const d = hypot(q.x - h.x, q.z - h.z); if (d < bd && (s.mode !== 'versus' || (q.z < 0) === (h.team === 0))) { bd = d; best = i } })
        if (A.gate && hypot(A.gate.x - h.x, A.gate.z - h.z) <= 3) add('gate', A.gate.x, 2.2, A.gate.z, tr('Cần cổng tre'), tr(s.gate ? 'Đang đóng: giặc đi đường vòng' : 'Bấm trên điện thoại để đóng cổng'))
        else if (best >= 0) {
          const q = A.slots[best], w = s.towers.find((w) => w.slot === best)
          if (!w) add('o' + best, q.x, 1.2, q.z, tr('Ô đất trống'), tr('Xây từ {0} xu', cheap))
          else { const B = C.TOWERS[w.t], br = w.br === 1 ? B.a : w.br === 2 ? B.b : null; add('o' + best, q.x, 3.4, q.z, `${tr(br?.name ?? B.name)} · ${tr('cấp {0}', w.lv)} · ${s.heroes[w.own].name}`, `${tr(br?.note ?? B.note)}${w.lv < 5 ? ' · ' + tr('Nâng {0} xu', C.upCost(w.t, w.lv)) : ''}`) }
        } else { const tp = s.traps.find((q) => hypot(q.x - h.x, q.z - h.z) < 1.8); if (tp) add('tr' + tp.id, tp.x, 1.8, tp.z, tr(C.TRAPS[tp.t].name), `${tr(C.TRAPS[tp.t].note)} · ${tr('còn {0} lượt', tp.left)}`) }
      }
    }
    s.plates.forEach((p, i) => add('p' + i, p.x, 1.4, p.z, tr('Đứng lên đây'), tr('Phá bùa của trùm'), 'tw-hot'))
    s.pots.forEach((p, i) => add('r' + i, p[0], 1.9, p[1], tr('Nồi cơm'), tr('Đem về cổng làng'), 'tw-hot'))
    const goal = A.goals[0]
    if (s.heroes.some((h) => h.rice)) add('feed', goal.x, 3.6, goal.z, tr('Đưa cơm về đây'), '', 'tw-hot')
    if (s.phase === 'wave' && s.mode !== 'versus') {
      let bd = 7, bx = 0, bz = 0
      for (let i = 0; i < s.en.length; i += STRIDE.en) for (const q of A.goals) { const d = hypot(s.en[i + 2] - q.x, s.en[i + 3] - q.z); if (d < bd) { bd = d; bx = s.en[i + 2]; bz = s.en[i + 3] } }
      if (bd < 7) add('near', bx, 3.2, bz, tr('Sắp vào làng!'), '', 'tw-alarm')
    }
    for (const [k, v] of tags) if (!out.has(k)) { v.e.remove(); tags.delete(k) }
    for (const [k, t] of out) {
      let v = tags.get(k)
      if (!v) { const e = document.createElement('div'); elTags.append(e); tags.set(k, (v = { e, t })) }
      if (v.t.html !== t.html || !v.e.innerHTML) v.e.innerHTML = t.html
      v.e.className = t.cls; v.t = t
    }
  }
  function placeTags() {
    for (const { e, t: q } of tags.values()) {
      V.set(q.x, q.y, q.z).project(cam)
      const w = e.offsetWidth / 2 + 4, x = clamp(((V.x + 1) / 2) * stage.W, w, stage.W - w), y = clamp(((1 - V.y) / 2) * stage.H, e.offsetHeight + 4, stage.H - 4)
      e.style.transform = `translate(-50%,-100%) translate(${x}px, ${y}px)`
    }
  }
  function drawArrows(s: TowerGame) {
    arrows.begin()
    if (s.phase === 'build') s.from.forEach((n, i) => {
      const l = A.lanes[i]
      if (!n || !l) return
      for (let k = 0; k < 6; k++) { const d = 2 + ((t * 5 + k * 3) % 18); if (d > l.len - 2) continue; const q = along(l, d); arrows.add(q.x, 0.2 + i * 0.004, q.z, atan2(q.dx, q.dz), 1.15 * min(1, (20 - d) / 5)) }
    })
    arrows.end()
  }

  let hudT = 0, over = ''
  function drawHud(s: TowerGame) {
    const vs = s.mode === 'versus'
    set(elLives, s.lives.map((l, i) => `<div class="${vs ? 'tw-t' + i : ''}">${svg('heart')}<b>${l}<small>/${s.maxLives}</small></b><span>${esc(tr(vs ? (i ? 'Làng Xanh' : 'Làng Đỏ') : 'Máu làng'))}</span></div>`).join(''))
    const humans = s.heroes.filter((h) => !h.bot && h.online), votes = humans.filter((h) => h.vote).length
    const need = humans.length ? floor(humans.length / 2) + 1 : 0, boss = s.boss ? C.BOSSES[s.boss.b] : null
    if (s.phase === 'pick') say.goal('Chọn tướng trên điện thoại', undefined, msg('{0} giây', ceil(s.timer)))
    else if (s.phase === 'build') say.goal(msg('Xây tháp! Đợt {0} tới sau {1} giây', s.wave + 1, ceil(s.timer)), undefined, need ? msg('Gọi sớm {0}/{1}', votes, need) : '')
    else if (s.phase === 'wave') say.goal(boss ? msg('Hạ {0}!', msg(boss.name)) : s.waves ? msg('Đợt {0}/{1}: còn {2} giặc', s.wave, s.waves, s.left) : msg('Đợt {0}: còn {1} giặc', s.wave, s.left), s.total ? 1 - s.left / s.total : 0, ctx.options.eco === 'shared' && !vs ? msg('Quỹ {0} xu', floor(s.pool)) : '')
    else say.goal(null)
    if (!vs && !low && s.lives[0] > 0 && s.lives[0] <= 5) { low = true; say.big('Làng sắp mất!', msg('Chỉ còn {0} máu, dồn về giữ cổng làng', s.lives[0]), { tone: 'bad' }); sfx('heart', 1) }
    const chip = (k: number, n: number) => { const f = C.FOES[k]; return `<div class="tw-chip"><i style="background:${f.col}">${n}</i><span><b>${esc(tr(f.name))}</b><small>${f.tags.map((g) => esc(tr(C.TAG_NAME[g]))).join(' · ')}</small></span></div>` }
    set(elNext, s.phase === 'build' ? `<h4>${tr('Sắp tới')}</h4>` + (s.nextBoss >= 0 ? `<div class="tw-chip tw-isboss"><i>!</i><span><b>${esc(tr(C.BOSSES[s.nextBoss].name))}</b><small>${tr('Chúa trùm')}</small></span></div>` : '') + s.next.slice(0, s.nextBoss >= 0 ? 3 : 4).map(([k, n]) => chip(k, n)).join('') : '')
    const B = s.boss ? C.BOSSES[s.boss.b] : null
    set(elBoss, B && s.boss ? `<b>${esc(tr(B.name))}</b><i class="${s.boss.ward ? 'tw-ward' : ''}"><u style="width:${Math.round(s.boss.hp * 1000) / 10}%"></u></i>` : '')
    set(elHeroes, s.heroes.map((h) => h.cls < 0 ? `<div class="tw-card" style="--c:${h.color}"><b>${esc(h.name)}</b><small>${tr('Đang chọn…')}</small></div>` : `<div class="tw-card ${h.st !== 'up' ? 'tw-down' : ''}" style="--c:${h.color}"><b>${esc(h.name)}</b><small>${esc(tr(C.HEROES[h.cls].name))} <em>${h.lv}</em></small><i><u style="width:${Math.round((h.hp / h.mhp) * 100)}%"></u></i><span>${h.st !== 'up' ? tr('Gục · {0}', ceil(h.downT)) : ctx.options.eco === 'shared' && !vs ? tr('{0} hạ', h.kills) : `${svg('coin')}${floor(h.coins)}`}</span></div>`).join(''))
  }

  const off = onLang(() => { html.clear(); for (const v of tags.values()) v.e.innerHTML = '' })
  return {
    render(s, dt) {
      if (!s?.heroes) return
      if (built !== s.mode + s.map + s.nl) setup(s)
      t += dt; gold -= dt
      events(s)
      bars.begin()
      drawFoes(s, dt)
      drawTowers(s, dt)
      drawRest(s, dt)
      drawHeroes(s, dt)
      drawArrows(s)
      bars.end()
      fx.update(dt)
      shake = max(0, shake - dt * 2.2)
      const k = shake * shake * 0.5
      cam.position.set((Math.random() - 0.5) * k, 44 + (Math.random() - 0.5) * k, 30.5)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
      EL.style.setProperty('--u', String(clamp(min(stage.W / 100, stage.H / 56), 6.5, 22)))
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i]
        f.t -= dt; f.y += dt * 0.8
        V.set(f.x, f.y, f.z).project(cam)
        f.e.style.transform = `translate(-50%,-50%) translate(${((V.x + 1) / 2) * stage.W}px, ${((1 - V.y) / 2) * stage.H}px)`
        f.e.style.opacity = String(min(1, f.t * 3))
        if (f.t <= 0) { f.e.remove(); floats.splice(i, 1) }
      }
      if ((hudT -= dt) <= 0) { hudT = 0.12; drawHud(s); findTags(s) }
      placeTags()
      if ((s.phase === 'won' || s.phase === 'lost') && over !== s.phase) { over = s.phase; say.clear(); say.big(s.phase === 'lost' ? 'Làng thất thủ' : s.mode === 'versus' ? 'Phân thắng bại!' : 'Giữ được làng!', undefined, { tone: s.phase === 'lost' ? 'bad' : 'gold', ms: 6000 }); sfx(s.phase === 'won' ? 'win' : 'lose', 1) }
    },
    resize() { stage.resize() },
    dispose() { off(); say.dispose(); playMusic(null); stage.dispose() },
  }
}
