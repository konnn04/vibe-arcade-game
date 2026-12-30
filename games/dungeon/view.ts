import { clamp, damp, EventReader, msg, onLang, tr, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Hero, label, mesh, paint, Particles, POSES, Stage, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { Notice } from '@arcade/sdk/notice'
import { itemLabel, OBJ_LABEL } from './label'

const DOWN = 'M12 3a7 7 0 0 0-7 7c0 3 1 4 3 5v4h8v-4c2-1 3-2 3-5a7 7 0 0 0-7-7M9 11h.1M15 11h.1M11 19v-2M13 19v-2', HEART = 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20zM12 10v5M9.500 12.500h5'
import { lead } from './ahead'
import { PETS, SETS, STATUES, THEMES, type SetId } from './data'
import { BOSS0, BOSSES, ELITE_COL, ELITE_NAME, FOE_ALL } from './foes'
import { roomAt } from './gen'
import { GUNS, RARE, type Gun } from './guns'
import { svg } from './icons'
import { local } from './local'
import { mini } from './map'
import { parts } from './models'
import { bi, BULS } from './pat'
import { gunCss, petCss } from './pic'
import { STRIDE, type Game, type HV } from './sim'
import { Bars, Bullets, Decals } from './sprites'
import { buildWorld, resetTex, type World } from './world'

const { sin, cos, PI, max, min, hypot, abs, floor, exp, atan2 } = Math, TAU = PI * 2, H2 = PI / 2, S = 0.8
const col = (c: string) => new THREE.Color(c), WHITE = col('#ffffff'), GOLD = col('#ffd23a'), BLUE = col('#6ad0ff'), RED = col('#ff4a5a'), RARE_C = RARE.map(col), BLACK = col('#000000')
const JN: Record<number, [string, number]> = { 0: ['j_bubble', 1], 1: ['f_wasp', 0.62], 2: ['j_rocket', 1.5], 3: ['j_carp', 1.5], 6: ['g_dep', 1.7], 7: ['j_potato', 1.35], 8: ['j_jar', 1.35], 9: ['j_duck', 1.3], 10: ['j_shell', 1.5], 11: ['j_top', 1.35], 12: ['j_durian', 1.2], 15: ['a_cracker', 1.2], 16: ['g_chum', 1.4] }
const AN: Record<number, [string, number]> = { 0: ['a_chick', 1.1], 1: ['a_lantern', 1], 2: ['a_kite', 1.15], 3: ['a_rice', 1], 4: ['a_pup', 1.2], 5: ['a_doll', 0.95], 6: ['a_puppet', 0.95] }
/** Chi tay của trùm: chỗ gắn hai bên và cách cử động. */
const LIMB: Record<string, { at: [number, number, number]; n?: number }> = { kingbat: { at: [0.55, 1.4, 0] }, tree: { at: [0.5, 1.15, 0.15] }, general: { at: [0.58, 1.3, 0] }, furnace: { at: [0.78, 0.9, 0.2] }, fish: { at: [0.72, 0.95, 0.1] }, fox: { at: [0, 0.35, -0.35], n: 9 } }
const COMBO = ['Ướt gặp điện: giật lan', 'Vỡ băng', 'Độc bén lửa', 'Đóng băng', 'Bốc hơi'], TRIAL = ['Thử thách: hạ hết trong một phút', 'Thử thách: đạn bay nhanh', 'Thử thách: quái gục thì nổ']

/** Một con thú: thân, vũ khí trong tay, tên. */
class Actor {
  g = new THREE.Group(); tilt = new THREE.Group(); hero: Hero; gun = new THREE.Group(); mesh: THREE.Mesh; string: THREE.Line; tag: THREE.Sprite | null = null; run = 0; gi = -1; seen = 0; px = 0; py = 0; face = 0; dust = 0
  constructor(public k: number, public color: string, shadow: boolean, name: string) {
    this.hero = new Hero(k, color, { shadow }); this.hero.mat.transparent = true; this.tilt.add(this.hero.root); this.hero.root.position.y = -0.8; this.tilt.position.y = 0.8 * S; this.tilt.scale.setScalar(S); this.g.add(this.tilt, this.gun)
    this.mesh = new THREE.Mesh(parts.g_ong, gunM); this.mesh.castShadow = shadow; this.gun.add(this.mesh); this.string = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#fff' })); this.string.visible = false
    if (name) { this.tag = label(name, color, 0.62); this.tag.position.y = 1.95; this.g.add(this.tag) }
  }
  dispose() { this.g.removeFromParent(); this.tag?.material.map?.dispose(); this.tag?.material.dispose(); this.hero.root.traverse((o: any) => { if (o.isMesh && o.material !== gunM) { /* hình dùng chung, chỉ bỏ vật liệu */ o.material.dispose?.() } }) }
}
let gunM: THREE.MeshStandardMaterial

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<Game> {
  const phone = ctx.mode === 'phone', stage = new Stage(el, { maxDpr: phone ? 1.35 : 1.6 }), { scene, hud } = stage; stage.fit = phone ? 1.5 : 1.6; resetTex()
  gunM = paint({ roughness: 0.55 }) as THREE.MeshStandardMaterial; const batM = paint({ roughness: 0.62 }), softM = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.1, depthWrite: false })
  stage.renderer.toneMappingExposure = 1.12; const fx = new Particles(phone ? 700 : 1600); scene.add(fx.points)
  const hemi = new THREE.HemisphereLight('#ffffff', '#606080', 1.5), sun = new THREE.DirectionalLight('#ffffff', 2.4); scene.add(hemi, sun, sun.target); scene.fog = new THREE.Fog('#000000', 40, 70)
  if (phone) stage.beat = 3
  { const z = phone ? 1024 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(z, z); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3 }
  const cam = new THREE.PerspectiveCamera(36, 1, 0.5, 120), full = [{ x: 0, y: 0, w: 1, h: 1 }], eye = new THREE.Vector3(18, 0, 15), look = new THREE.Vector3(18, 0, 15); let dist = phone ? 17 : 26, shake = 0, fresh = true
  const bul = new Bullets(phone ? 900 : 1500), dec = new Decals(phone ? 220 : 340), top = new Decals(140, true), bars = new Bars(60); scene.add(bul.mesh, dec.mesh, top.mesh, bars.mesh)

  // Mọi mẫu lặp lại đều vẽ theo lô, tạo khi lần đầu cần tới
  const bats = new Map<string, { im: THREE.InstancedMesh; n: number }>(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), SC = new THREE.Vector3(), K = new THREE.Color(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3()
  const flip = (g: THREE.BufferGeometry) => { const q = g.clone().scale(-1, 1, 1), ix = q.index!.array as Uint16Array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t } return q }
  const place = (name: string, m: THREE.Matrix4, c: THREE.Color = WHITE) => { let b = bats.get(name); if (!b) { const g = name.endsWith('_q') ? flip(parts[name.slice(0, -1) + 'p']) : parts[name]; if (!g) return; const im = new THREE.InstancedMesh(g, name === 'j_bubble' ? softM : batM, name[0] === 'b' ? 10 : 64); im.frustumCulled = false; im.castShadow = !phone && name !== 'j_bubble'; im.setColorAt(0, WHITE); scene.add(im); b = { im, n: 0 }; bats.set(name, b) } if (b.n >= b.im.instanceMatrix.count) return; b.im.setMatrixAt(b.n, m); b.im.setColorAt(b.n++, c) }
  const at3 = (x: number, y: number, z: number, ry: number, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.set(sx, sy, sz))

  const acts = new Map<string, Actor>(), slotCol = (id: string) => ctx.players.find((p) => p.id === id)?.color ?? '#fff', nameOf = (id: string) => { const n = ctx.players.find((p) => p.id === id)?.name; return n ? tr(n) : '' }
  const mine = phone ? ctx.players.findIndex((p) => p.id === ctx.focus) : -1, ahead = lead(), warps = new Map<number, { x: number; y: number }>()
  let world: World | null = null, key = '', th = THEMES[0], T = 0, music = '', me: HV | null = null, raw = { x: 0, y: 0 }
  const foeMem = new Map<number, { x: number; y: number; run: number; v: number; hp: number; hit: number; seen: number; k: number }>(), corpses: { k: number; x: number; y: number; h: number; a: number; vx: number; vy: number; vh: number; t: number; s: number }[] = [], orbs: { x: number; y: number; h: number; vx: number; vy: number; t: number; k: number }[] = []
  interface Fx { k: number; x: number; y: number; r: number; a: number; w: number; t: number; T: number; c: string; al: number; h: number }
  /** Gậy của Khỉ lúc múa: chỉ số người chơi -> còn hiện bao lâu. */
  const whirl = new Map<number, number>(), rods: THREE.Group[] = []
  const fxs: Fx[] = [], add = (k: number, x: number, y: number, r: number, T_: number, c: string, o: Partial<Fx> = {}) => { if (fxs.length < 90) fxs.push({ k, x, y, r, a: 0, w: 0, t: 0, T: T_, c, al: 1, h: 0.5, ...o }) }
  const props = { list: [] as THREE.Object3D[], key: '' }, lid = new Map<number, number>()
  const said: number[] = [], ev = new EventReader(), dn = new EventReader()

  // ---- Chữ và bảng trên màn
  hud.classList.add('dg', phone ? 'dg-ph' : 'dg-tv')
  hud.innerHTML = `<div class="dg-red"></div><div class="dg-pops"></div><div class="dg-top"><div class="dg-place"></div><div class="dg-boss"><b></b><i><u></u><s></s></i></div><div class="dg-wave"></div><div class="dg-map"></div></div><div class="dg-big"></div><div class="dg-cards"></div><div class="dg-camp"></div>`
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, el_ = { red: $('.dg-red'), pops: $('.dg-pops'), place: $('.dg-place'), boss: $('.dg-boss'), wave: $('.dg-wave'), map: $('.dg-map'), big: $('.dg-big'), cards: $('.dg-cards'), camp: $('.dg-camp') }
  const say = new Notice(hud, phone); let lives = -1
  // Nhãn nổi trên đồ nằm đất, rương, tượng, lò, cổng; và mũi tên chỉ đường ở mép màn điện thoại
  const tags = Array.from({ length: phone ? 6 : 14 }, () => { const e = document.createElement('div'); e.className = 'dg-tag'; el_.pops.after(e); return e }), arrow = document.createElement('div'); arrow.className = 'dg-arrow'; el_.pops.after(arrow)
  const memo = new Map<HTMLElement, string>(), html = (e: HTMLElement, s: string) => { if (memo.get(e) !== s) { memo.set(e, s); e.innerHTML = s } }
  let bigT = 0; const big = (a: string, b = '', c = '#ffe49a', T_ = 2.4) => { el_.big.innerHTML = `<b style="color:${c}">${a}</b>${b ? `<span>${b}</span>` : ''}`; el_.big.classList.remove('on'); void el_.big.offsetWidth; el_.big.classList.add('on'); bigT = T_ }
  const pops = Array.from({ length: phone ? 18 : 40 }, () => { const e = document.createElement('span'); el_.pops.append(e); return { e, t: 9, x: 0, y: 0, h: 0, dx: 0, T: 0.7 } }); let popI = 0, redK = 0
  const pop = (x: number, y: number, text: string, cls = '', T_ = 0.7, h = 1.3) => { const p = pops[popI++ % pops.length]; p.x = x; p.y = y; p.h = h; p.dx = (Math.random() - 0.5) * 0.9; p.t = 0; p.T = T_; p.e.textContent = text; p.e.className = cls }
  const off = onLang(() => { memo.clear(); key2 = '' }); let key2 = ''

  // Tiếng: gần thì to, và một loại không dồn quá dày
  const lastS = new Map<string, number>(), ping = (n: string, vol: number, e?: { x?: number; y?: number }, gap = 0.055) => { const q = lastS.get(n) ?? -9; if (T - q < gap && T >= q) return; const k = e?.x === undefined ? 1 : clamp(1.25 - hypot(e.x - look.x, e.y! - look.z) / (phone ? 15 : 26), 0, 1); if (vol * k < 0.03) return; lastS.set(n, T); sfx(n, vol * k * (phone ? 0.9 : 0.75)) }
  const jolt = (k: number, x?: number, y?: number) => { const d = x === undefined ? 1 : clamp(1.2 - hypot(x - look.x, y! - look.z) / 13, 0, 1); shake = min(1, max(shake, k * d)) }
  const isMe = (i: number) => i === mine

  function onEvent(e: GameEvent, g: Game) {
    const x = e.x ?? 0, y = e.y ?? 0, A = e.a, B = e.b
    switch (e.k) {
      case 'floor': big(tr(th.name), tr('Tầng {0}', g.no), th.glow); ping('warp', 0.5); break
      case 'fire': { const G = GUNS[A]; ping(G.snd, isMe(B) || !phone ? 0.42 : 0.2, e, 0.045); const h = g.h[B]; if (h) { const a = h.a, k = G.kick ?? 0.3; fx.emit({ x: x + cos(a) * 0.8, y: 0.72, z: y + sin(a) * 0.8, vx: cos(a) * 3, vz: sin(a) * 3, spread: 1.2, color: G.el === 'ice' ? '#a8f0ff' : G.el === 'wet' ? '#7ad8ff' : '#ffd88a', size: 0.32 + k * 0.25, life: 0.12, glow: 0.9, n: 3 }); if (G.hold === 'two' || G.hold === 'one') fx.emit({ x: x + cos(a) * 0.3, y: 0.8, z: y + sin(a) * 0.3, vx: -sin(a) * 2.4, vy: 3, vz: cos(a) * 2.4, spread: 0.5, color: '#e8b84a', size: 0.12, life: 0.6, gravity: 14, drag: 0.4 }); if (isMe(B)) shake = max(shake, min(0.35, k * 0.22)) } break }
      case 'swing': { const G = GUNS[A], [i, a, st, r] = B; ping(G.snd, isMe(i) || !phone ? 0.5 : 0.25, e); const c = '#' + RARE_C[G.q].clone().lerp(WHITE, 0.35).getHexString(); if (st === 3) { const X = x + cos(a) * r, Y = y + sin(a) * r; add(20, X, Y, (G.boom ?? 2) * 1.1, 0.35, c); fx.emit({ x: X, y: 0.2, z: Y, spread: 4, vy: 2, color: '#c8b8a0', size: 0.5, life: 0.4, n: 10, drag: 4 }); jolt(0.35, X, Y) } else if (G.k === 'thrust') add(1, x, y, r, 0.12, c, { a, w: 0.22, al: 0.8 }); else add(22, x, y, r * 1.08, 0.26, c, { a, w: (G.arc ?? 2) * 1.1 * (st === 1 && A === GUNS.findIndex((q) => q.id === 'kiem') ? 1.4 : 1), h: 0.7 }); break }
      case 'bash': add(22, x, y, 2, 0.2, '#ffffff', { a: g.h[A]?.a ?? 0, w: 2, h: 0.7 }); ping('swish', 0.4, e); break
      case 'beam': { const [, a, r, k] = A; add(10, x, y, r, 0.07, k > 0.6 ? '#ff7a2a' : '#ffd84a', { a, w: 0.09 + k * 0.12, h: 0.7 }); fx.emit({ x: x + cos(a) * r, y: 0.7, z: y + sin(a) * r, spread: 2, vy: 1, color: '#ffc04a', size: 0.25, life: 0.25, glow: 1, n: 1 }); ping('saw', 0.12, e, 0.2); break }
      case 'rail': add(10, x, y, B, 0.16, '#ffe9a8', { a: A, w: 0.2, h: 0.7 }); jolt(0.25, x, y); break
      case 'snipe': add(10, x, y, 16, 0.1, '#ff5a4a', { a: A, w: 0.05, h: 0.7 }); ping('sniper', 0.4, e); break
      case 'chain': { ping('zap', 0.45, e, 0.09); for (let i = 0; i + 3 < A.length; i += 2) { const dx = A[i + 2] - A[i], dy = A[i + 3] - A[i + 1]; add(23, A[i], A[i + 1], hypot(dx, dy), 0.16, '#a8d8ff', { a: atan2(dy, dx), w: 0.5, h: 0.75 }); fx.emit({ x: A[i + 2], y: 0.8, z: A[i + 3], spread: 3, color: '#d8f0ff', size: 0.25, life: 0.2, glow: 1, n: 3 }) } break }
      case 'arc': add(23, x, y, hypot(A - x, B - y), 0.22, '#7ac8ff', { a: atan2(B - y, A - x), w: 0.5, h: 0.75 }); ping('zap', 0.3, e); break
      case 'bolt': add(23, x - 0.8, y - 3.4, 3.5, 0.24, '#d8ecff', { a: 1.34, w: 0.6, h: 1.2 }); add(21, x, y, 1.5, 0.2, '#d8f0ff'); ping('thunder', 0.4, e, 0.1); jolt(0.2, x, y); break
      case 'pulse': if (A === 2.7) { whirl.set(B as number, 0.34); add(20, x, y, 2.8, 0.25, '#ffd86a', { h: 0.3 }); ping('swish', 0.35, e); break } add(20, x, y, A * 1.05, 0.4, '#ffe07a', { h: 0.3 }); jolt(0.2, x, y); break
      case 'wind': if (Array.isArray(B)) { const c = B[2] ? '#8ad0ff' : '#d8ffd0'; for (const k of [1, 0.72, 0.45]) add(22, x, y, B[0] * k, 0.22 + k * 0.08, c, { a: A, w: B[1], h: 0.5, al: 0.7 }) } else if (A >= BOSS0) ping('groan', 0.25, e, 0.4); break
      case 'cast': { const [i, a] = B, c = slotCol(g.h[i]?.id ?? ''); add(20, x, y, 2.2, 0.4, c); ping(['swish', 'claw', 'heal', 'shield', 'flame', 'flame', 'jump', 'launch', 'horn', 'whistle', 'dash', 'quake', 'wave', 'wave', 'roar', 'roar', 'lock', 'dash', 'dash', 'payout', 'spin', 'launch', 'whistle', 'wave'][A].replace('claw', 'slash').replace('horn', 'roar').replace('whistle', 'boost').replace('dash', 'boost'), 0.6, e); pop(x, y, tr(PETS[A >> 1].sk[A & 1].name), 'sk', 0.9, 2.1); if (A === 8 || A === 11 || A === 15 || A === 19 || A === 23) { add(20, x, y, 6.2, 0.5, '#ffe9a8'); jolt(0.4, x, y) } if (A === 1 || A === 10 || A === 17 || A === 18) add(21, x, y, 1.2, 0.2, '#ffffff'); if (A === 13) ping('thunder', 0.25, e); void a; break }
      case 'boom': { const fire = B === 'fire', c = B === 'bane' ? '#9ae04a' : B === 'ice' ? '#a8f0ff' : B === 'wet' ? '#7ad8ff' : '#ffb03a', s = clamp(A / 2.4, 0.35, 1.5); add(21, x, y, A * 1.25, 0.14, '#fff4d0'); add(20, x, y, A * 1.12, 0.36, c); fx.emit({ x, y: 0.5, z: y, spread: 7 * s, vy: 2, color: c, size: 0.8 * s, life: 0.36, glow: 0.9, drag: 4, n: phone ? 9 : 16 }); fx.emit({ x, y: 0.4, z: y, spread: 3 * s, vy: 2.2, color: '#4a4450', size: 1 * s, grow: 1.6 * s, life: 0.8, drag: 2, n: phone ? 3 : 7 }); if (fire) fx.emit({ x, y: 0.5, z: y, spread: 10 * s, vy: 5, color: '#ffe9a8', size: 0.18, life: 0.7, glow: 1, gravity: 16, n: 8 }); ping(B === 'wet' ? 'splash' : B === 'bane' ? 'splat' : 'boom', 0.2 + 0.4 * min(1, s), e, 0.05); jolt(0.22 + s * 0.3, x, y); break }
      case 'crack': ping(A === 2 ? 'glass' : 'wood', 0.4, e); fx.emit({ x, y: 0.5, z: y, spread: 3.4, vy: 3.4, color: ['#c08a50', '#e8482a', '#5ab0d8'][A], size: 0.24, life: 0.6, gravity: 15, n: phone ? 6 : 12 }); break
      case 'spit': ping(BULS[A].s === 11 ? 'arrow' : B ? 'dark' : 'cork', B ? 0.3 : 0.2, e, 0.08); break
      case 'slashf': add(22, x, y, B * 1.05, 0.25, '#ff6a7a', { a: A, w: 2, h: 0.7 }); ping('slash', 0.4, e); break
      case 'stomp': add(20, x, y, A * 1.05, 0.35, '#ff8a6a'); fx.emit({ x, y: 0.15, z: y, spread: 4, vy: 1.5, color: '#b8a890', size: 0.6, life: 0.45, drag: 4, n: 9 }); ping('land', 0.5, e); jolt(0.35, x, y); break
      case 'slam': add(20, x, y, 3.2, 0.4, '#ffb060'); jolt(0.5, x, y); break
      case 'nova': add(21, x, y, 26, 0.5, '#ff3a5a', { al: 0.8 }); ping('boom', 0.8); jolt(0.9); break
      case 'mortar': ping('launch', 0.3, e); break
      case 'dash': ping('swish', 0.4, e); break
      case 'knock': ping('stone', 0.35, e); break
      case 'drum': add(20, x, y, A, 0.6, '#ffb03a'); ping('hit', 0.4, e); break
      case 'beamon': ping('magic', 0.6, e); break
      case 'spawn': add(20, x, y, 1.1, 0.3, B >= 0 ? ELITE_COL[B] : '#ff8aa8'); fx.emit({ x, y: 0.2, z: y, vy: 2.4, spread: 1.4, color: '#c8b8d8', size: 0.5, life: 0.4, n: 5, drag: 3 }); ping('jump', 0.2, e, 0.09); break
      case 'elite': big(tr(FOE_ALL[A].name), tr(ELITE_NAME[B]), ELITE_COL[B], 1.6); break
      case 'wave': if (A > 1) { ping('go', 0.3) } break
      case 'boss': big(tr(BOSSES[A].name), tr(BOSSES[A].title), '#ff8a7a', 3); ping('roar', 0.8); jolt(0.6); break
      case 'rage': add(20, x, y, 7, 0.7, '#ff5a4a'); ping('roar', 0.8); jolt(0.8); pop(x, y, tr('Nổi điên!'), 'rage', 1.2, 3); break
      case 'bossdie': big(tr('Hạ được trùm!'), tr(BOSSES[A].name), '#ffe07a', 3); fx.boom(x, 1.4, y, 2); for (let i = 0; i < 4; i++) add(20, x, y, 3 + i * 2, 0.5 + i * 0.16, '#ffe9a8'); ping('boom', 1); ping('crowd', 0.6); jolt(1); break
      case 'die': { const m = [...foeMem.values()].sort((p, q) => hypot(p.x - x, p.y - y) - hypot(q.x - x, q.y - y))[0], f = FOE_ALL[A], bs = A >= BOSS0; ping(bs ? 'groan' : 'hurt', 0.3, e, 0.05); ping('hit', 0.35, e); let best = 0, d = 99; g.h.forEach((h, i) => { const l = hypot(h.x - x, h.y - y); if (l < d) { d = l; best = i } }); const h = g.h[best], a = h ? atan2(y - h.y, x - h.x) : 0; if (corpses.length < 30) corpses.push({ k: A, x, y, h: 0.2, a: m?.k === A ? 0 : 0, vx: cos(a) * (bs ? 0.5 : 6), vy: sin(a) * (bs ? 0.5 : 6), vh: bs ? 2 : 5.5, t: 0, s: (bs ? f.r : f.r / 0.5) * (B ? 1.25 : 1) }); fx.emit({ x, y: 0.7, z: y, spread: 3.4, vy: 2, color: '#fff6ea', size: 0.4, life: 0.55, drag: 3, n: phone ? 6 : 11 }); fx.emit({ x, y: 0.7, z: y, spread: 5, vy: 3, color: '#ffcf6a', size: 0.16, life: 0.5, gravity: 10, n: 5 }); break }
      case 'loot': for (let i = 0; i < A + B; i++) if (orbs.length < 120) orbs.push({ x, y, h: 0.5, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, t: -Math.random() * 0.15, k: i < A ? 0 : 1 }); break
      case 'ouch': if (isMe(A) || !phone) ping('hurt', isMe(A) ? 0.7 : 0.4, e); if (isMe(A)) { redK = 1; shake = max(shake, 0.5) } fx.emit({ x, y: 0.8, z: y, spread: 3, vy: 2, color: '#fff6ea', size: 0.28, life: 0.4, n: 6, drag: 3 }); break
      case 'armor': add(20, x, y, 1.6, 0.35, '#8ac8ff'); ping('shatter', 0.5, e); fx.emit({ x, y: 0.8, z: y, spread: 4, vy: 3, color: '#9ad0ff', size: 0.24, life: 0.5, gravity: 9, n: 10 }); break
      case 'block': add(20, x, y, 1.6, 0.3, '#fff0a0'); ping('shield', 0.6, e); break
      case 'nine': case 'but': add(20, x, y, 5, 0.7, '#fff0a0'); pop(x, y, tr(e.k === 'nine' ? 'Mèo chín mạng!' : 'Ông Bụt cứu!'), 'sk', 1.4, 2.2); ping('heal', 0.7, e); break
      case 'down': { ping('down', 0.9); jolt(0.5); add(20, x, y, 3.4, 0.7, '#ff5a4a'); fx.emit({ x, y: 0.8, z: y, spread: 4, vy: 3, color: '#ff8a7a', size: 0.35, life: 0.8, gravity: 6, n: 14 }); const n = nameOf(g.h[A]?.id ?? ''); if (isMe(A)) say.big('Bạn gục rồi!', 'Chờ đồng đội tới đứng cạnh để cứu', { tone: 'bad', icon: DOWN }); else { say.big(msg('{0} gục rồi!', n), g.h.some((h) => !h.st) ? 'Tới đứng cạnh để cứu, còn 18 giây' : undefined, { tone: 'bad', icon: DOWN }); pop(x, y, tr('Cứu!'), 'rage', 1.6, 2) } break }
      case 'saved': say.toast(msg('{0} cứu được {1}', nameOf(g.h[B]?.id ?? ''), nameOf(g.h[A]?.id ?? '')), { tone: 'good', icon: HEART }); add(20, x, y, 2.4, 0.5, '#8af0a0'); ping('heal', 0.7, e); pop(x, y, tr('Đứng dậy nào!'), 'heal', 1.2, 2); break
      case 'candle': big(tr('Thắp nến cứu cả đội'), tr('Còn {0} cây nến', A), '#ffd86a', 2.8); ping('magic', 0.8); add(21, look.x, look.z, 20, 0.6, '#ffe9a8'); break
      case 'clink': ping('clash', 0.2, e, 0.09); fx.emit({ x, y: 0.7, z: y, spread: 4, color: '#fff0c0', size: 0.14, life: 0.2, glow: 1, n: 3 }); break
      case 'shell': add(20, x, y, 1.6, 0.3, '#c8d0e0'); ping('metal', 0.5, e); break
      case 'combo': if (!(T - (said[A] ?? -9) < 0.9)) { said[A] = T; pop(x, y, tr(COMBO[A]), 'cb', 1, 1.8) } add(20, x, y, 2.6, 0.4, ['#7ac8ff', '#c8f4ff', '#ffa04a', '#a8f0ff', '#ffffff'][A]); ping(['zap', 'shatter', 'boom', 'ice', 'splash'][A], 0.45, e); break
      case 'freeze': ping('ice', 0.35, e); fx.emit({ x, y: 0.7, z: y, spread: 2, color: '#c8f8ff', size: 0.3, life: 0.4, n: 7 }); break
      case 'parry': ping('clash', 0.35, e, 0.07); fx.emit({ x: x + (g.h[B] ? cos(g.h[B].a) : 0), y: 0.7, z: y + (g.h[B] ? sin(g.h[B].a) : 0), spread: 5, color: '#fff4c0', size: 0.2, life: 0.25, glow: 1, n: min(14, A * 2) }); if (isMe(B)) shake = max(shake, 0.16); break
      case 'gold': fx.emit({ x, y: 0.8, z: y, spread: 4, color: '#ffd84a', size: 0.24, life: 0.3, glow: 1, n: 6 }); break
      case 'graze': fx.emit({ x, y: 0.7, z: y, spread: 2.5, color: '#a8e8ff', size: 0.16, life: 0.2, glow: 1, n: 3 }); ping('graze', 0.2, e); break
      case 'again': pop(x, y, tr('Vồ tiếp!'), 'sk', 0.7, 2); ping('ok', 0.4, e); break
      case 'roll': ping('swish', 0.25, e); fx.emit({ x, y: 0.1, z: y, spread: 1.6, vy: 0.8, color: '#c8bca8', size: 0.4, life: 0.35, n: 5, drag: 3 }); break
      case 'warp': add(20, x, y, 1.5, 0.3, '#a8f0ff'); ping('warp', 0.3, e, 0.2); break
      case 'lock': ping('metal', 0.6); if (A !== 'boss') jolt(0.25); break
      case 'clear': ping('win', 0.35); add(20, x, y, 6, 0.7, '#ffe9a8'); big(tr(A === 'boss' ? 'Cổng đã mở' : 'Dọn sạch!'), '', '#a8f0a0', 1.3); break
      case 'secret': big(tr('Có phòng ẩn!'), '', '#ffe96a', 1.8); ping('magic', 0.7); ping('stone', 0.6); break
      case 'chest': ping('pickup', 0.6, e); fx.emit({ x, y: 0.7, z: y, vy: 4, spread: 3, color: '#ffd84a', size: 0.25, life: 0.8, glow: 0.8, gravity: 6, n: 16 }); break
      case 'take': ping(A < 0 ? 'gulp' : 'rack', 0.5, e); add(20, x, y, 1.3, 0.3, A < 0 ? (A === -1 ? '#ff8aa0' : '#7ad0ff') : RARE[GUNS[A].q]); if (A >= 0) pop(x, y, tr(GUNS[A].name), 'q' + GUNS[A].q, 1.2, 2.1); break
      case 'coin': ping('payout', 0.4, e); break
      case 'forge': ping('clash', 0.7, e); add(21, x, y, 1.5, 0.3, '#ffb04a'); pop(x, y, tr('{0} lên bậc {1}', tr(GUNS[A].name), B), 'cb', 1.4, 2.2); break
      case 'fuse': ping('magic', 0.8, e); fx.emit({ x, y: 0.9, z: y, spread: 6, vy: 3, color: RARE[GUNS[A].q], size: 0.4, life: 0.8, glow: 0.9, n: 22 }); big(tr('Rèn được {0}', tr(GUNS[A].name)), '', RARE[GUNS[A].q], 2.2); break
      case 'give': { const o = g.h[A]; if (o) { add(23, x, y, hypot(o.x - x, o.y - y), 0.4, '#6ad0ff', { a: atan2(o.y - y, o.x - x), w: 0.5, h: 0.8 }); pop(o.x, o.y, tr('+45 năng lượng'), 'en', 1.1, 2) } ping('boost', 0.5, e); break }
      case 'god': ping('bell', 0.6, e); add(20, x, y, 2.4, 0.6, STATUES[A].col); pop(x, y, tr(STATUES[A].name), 'sk', 1.4, 2.4); break
      case 'trial': big(tr(TRIAL[A]), '', '#d8a8ff', 2.6); ping('hit', 0.7); break
      case 'quest': big(tr('Xong nhiệm vụ!'), tr('Thêm {0} hạt sen', B), '#ffb0d8', 2.4); ping('win', 0.5); break
      case 'set': big(tr(SETS[A as SetId].name), tr(SETS[A as SetId].note), SETS[A as SetId].col, 2.4); break
      case 'rat': big(tr('Bắt được Chuột Vác Vàng!'), '', '#ffd84a', 1.8); ping('payout', 0.7); break
      case 'sip': pop(x, y, '+1', 'heal', 0.8, 1.7); ping('heal', 0.25, e, 0.2); break
      case 'swap': ping('rack', 0.25, e); break
      case 'empty': ping('empty', 0.35, e, 0.25); if (isMe(A)) pop(x, y, tr('Hết năng lượng'), 'en', 0.7, 1.9); break
      case 'puff': fx.emit({ x, y: 0.6, z: y, spread: 2, color: '#e8f0ff', size: 0.24, life: 0.3, n: 4, drag: 3 }); break
      case 'peck': fx.emit({ x, y: 0.5, z: y, spread: 2, color: '#fff0c0', size: 0.16, life: 0.2, n: 2 }); break
      case 'quack': ping('boing', 0.3, e); break
      case 'ghost': ping('lose', 0.5); fx.emit({ x, y: 0.5, z: y, spread: 1.4, vy: 2.6, color: '#d8d0ff', size: 0.6, life: 1.2, n: 12, drag: 2 }); pop(x, y, tr('Ngất rồi'), '', 1.2, 1.6); say.toast(msg('{0} đã ngất, dọn xong phòng sẽ tỉnh', nameOf(g.h[A]?.id ?? '')), { tone: 'bad', icon: DOWN, ms: 4200 }); break
      case 'won': big(tr('Thoát khỏi hầm ngục!'), '', '#ffe07a', 4); ping('win', 1); ping('crowd', 0.7); break
      case 'lost': big(tr('Cả đội gục mất rồi'), '', '#c8c0e0', 4); ping('lose', 0.8); break
      case 'pick': ping('win', 0.4); break
    }
  }

  function setFloor(g: Game) {
    world?.dispose(); world = buildWorld(g.fl, { big: !phone, shadows: true }); scene.add(world.group); th = THEMES[g.fl.ch]; scene.background = col(th.dark); (scene.fog as THREE.Fog).color.set(th.dark)
    hemi.color.set(th.sky).lerp(WHITE, 0.62); hemi.groundColor.set(th.floor[0]).lerp(BLACK, 0.3); sun.color.set(th.sun); corpses.length = orbs.length = fxs.length = 0; foeMem.clear(); lid.clear(); props.key = ''; fresh = true
    if (!phone) stage.ambient(th.sky, th.sun, th.fog, th.dark, 0.35)
  }
  /** Đồ cố định của phòng: rương, quầy, tượng, lò, bệ, cổng, chủ tiệm. */
  function setProps(g: Game) {
    const k = g.fl.seed + ':' + g.o.length; if (k === props.key) return; props.key = k; for (const p of props.list) p.removeFromParent(); props.list = []
    for (let i = 0; i < g.o.length; i += STRIDE.o) {
      const t = floor(g.o[i] / 10), v = g.o[i] % 10, q = new THREE.Group(); q.position.set(g.o[i + 1], 0, g.o[i + 2]); const put = (n: string, s = 1) => { const m = mesh(parts[n], gunM, !phone); m.scale.setScalar(s); q.add(m); return m }
      if (t === 0) { put('p_chest', 1.15 + v * 0.1); const l = new THREE.Group(); l.position.set(0, 0.52 * (1.15 + v * 0.1), -0.33 * (1.15 + v * 0.1)); const m = mesh(parts.p_lid, gunM, !phone); m.scale.setScalar(1.15 + v * 0.1); l.add(m); q.add(l) } else put(['', 'p_stall', 'p_statue', 'p_forge', 'p_altar', 'p_portal', 'p_keeper'][t], t === 6 ? 1.15 : 1)
      scene.add(q); props.list.push(q)
    }
  }

  const pose = (a: Actor, h: HV, dt: number, G: Gun, run: number): void => {
    const t = T, hero = a.hero, sh = h.ac === 1 ? h.at : 9, camp = h.st === 0
    if (h.st === 1) { hero.set({ ...POSES.limp() }, dt, 12); return }
    if (h.f & 8) { hero.set({ b: [0.3, 0, 0, 0], l: [-0.6, 1.9, -0.4], r: [-0.6, 1.9, -0.4], ll: [-1.3, 0.2, 1.6], rl: [-1.1, 0.2, 1.5] }, dt, 20); return }
    if (h.ac === 3 && h.at < 0.32) { hero.set({ b: [0.9, 0, 0, -0.12], h: [0.6, 0, 0], l: [-1.4, 0.2, -1.8], r: [-1.4, 0.2, -1.8], ll: [-1.9, 0.1, 2], rl: [-1.9, 0.1, 2] }, dt, 34); return }
    const r: Pose = run > 0.1 ? POSES.run(a.run, min(1, run)) : POSES.idle(t + h.k), k = exp(-sh * 12) * (0.3 + (G.kick ?? 0.3)), fw = cos(a.face), b = r.b ?? [0, 0, 0, 0]
    r.b = [(b[0] || 0) * fw + 0.08 - k * 0.24, b[1] * 0.4, b[2] - sin(a.face) * run * 0.12, b[3]]; r.h = [-0.04 + k * 0.1, -b[1] * 0.4, 0]
    if (h.ac === 2 && h.at < 0.32) { const q = h.at / 0.32, w = q < 0.25 ? 0.9 * (q / 0.25) : 0.9 - 1.9 * min(1, (q - 0.25) / 0.35); r.b[1] = w * 0.8; r.b[0] += 0.18 }
    if (h.ac === 5 && h.at < 0.25) { r.b[1] = 0.5 - h.at * 5; r.b[0] += 0.2 }
    if (h.ac === 4 && h.at < 0.45) { r.b[0] -= 0.2; r.b[3] += 0.06 }
    if (a.face > 1.7 || a.face < -1.7) { const s = r.ll; if (s && r.rl) { r.ll = [-s[0], s[1], s[2]]; r.rl = [-r.rl[0], r.rl[1], r.rl[2]] } }
    void camp; hero.set(r, dt, 26)
  }
  /** Đặt vũ khí theo kiểu cầm rồi kéo hai tay tới đúng chỗ nắm. */
  const holdGun = (a: Actor, h: HV, G: Gun, dt: number) => {
    const g = a.gun, m = a.mesh, bob = sin(a.run * 2) * 0.02 * min(1, h.mv), sh = h.ac === 1 ? h.at : 9, k = exp(-sh * 13) * (0.35 + (G.kick ?? 0.3)) * 0.2, hid = !!(h.st || h.f & 8 || (h.ac === 3 && h.at < 0.3))
    g.visible = !hid; if (a.gi !== h.g) { a.gi = h.g; m.geometry = parts['g_' + G.id] ?? parts.g_ong; m.scale.setScalar(1.2 + (G.q > 3 ? 0.08 : 0)) } if (hid) return
    const sc = m.scale.x; g.position.set(0, 0.72 + bob, 0); g.rotation.set(0, 0, 0); m.position.set(-0.14, 0, 0.34 - k); m.rotation.set(-k * 1.4, 0, 0); let fore = G.fore, L = 1
    if (G.hold === 'two') m.position.set(-0.13, -0.02, 0.22 - k)
    else if (G.hold === 'shoulder') { m.position.set(-0.22, 0.14, 0.16 - k); if (fore === undefined) fore = 0.25 }
    else if (G.hold === 'bow') { m.position.set(0.02, 0.06, 0.44 - k * 0.5); if (G.id === 'na') m.rotation.x = 0 }
    else if (G.hold === 'wand') { m.position.set(-0.17, 0.02, 0.36); const q = sh < 0.3 ? sin((sh / 0.3) * PI) : 0; m.rotation.x = -0.35 + q * 0.7; m.position.z += q * 0.12 }
    if (h.cg > 0 && G.chg) { if (G.hold === 'bow') { m.position.z -= 0.02; L = 1 - h.cg * 0.9 } else { m.rotation.x = -1.2 - h.cg * 0.9; m.position.y += 0.25 * h.cg; m.position.z -= 0.2 * h.cg } m.position.x += sin(T * 70) * 0.012 * h.cg }
    if (G.hold === 'blade' || G.hold === 'pole') {
      const two = G.hold === 'pole' || G.k === 'slam'; if (two) { fore = 0.3; m.position.set(-0.1, -0.02, 0.24) } else m.position.set(-0.16, 0, 0.3); if (!(h.cg > 0)) { m.rotation.y = -0.5; m.rotation.x = -0.35 }
      if (h.ac === 2 && h.at < 0.34) { const q = h.at / 0.34; if (G.k === 'thrust') { m.rotation.set(0, 0, 0); m.position.z = 0.16 + sin(min(1, q * 1.6) * PI) * 0.75 } else if (G.k === 'slam') m.rotation.set(-2 + 2.5 * min(1, q * 3.2), 0, 0); else { const s = h.n % 2 ? 1 : -1; g.rotation.y = s * (1.25 - 2.5 * min(1, max(0, q - 0.1) * 2.2)); m.rotation.set(0, 0, 0) } }
    }
    if (h.ac === 5 && h.at < 0.28 && G.k !== 'sweep') { g.rotation.y = 1.3 - 2.8 * min(1, h.at * 6) }
    g.updateWorldMatrix(true, true)
    const R = m.localToWorld(P1.set(0, -0.05, 0.02)); a.hero.root.updateWorldMatrix(true, false)
    if (G.hold === 'bow') { const Lh = P2.copy(R); a.hero.reach(0, Lh); const s = g.localToWorld(P1.set(-0.03, 0.08, m.position.z - 0.12 - (1 - L) * 0.24)); a.hero.reach(1, s, 1, 0.9) }
    else { a.hero.reach(1, R); if (fore !== undefined) a.hero.reach(0, m.localToWorld(P2.set(0, -0.02, fore / (G.hold === 'pole' ? 1 : 1))), 1); }
    void dt; void sc
  }

  const drawFoes = (g: Game, dt: number) => {
    for (let i = 0; i < g.m.length; i += STRIDE.m) {
      const [id, k, x, y, a, hp, st, fl, ph] = g.m.slice(i, i + STRIDE.m), D = FOE_ALL[k], bs = k >= BOSS0; let q = foeMem.get(id); if (!q) foeMem.set(id, (q = { x, y, run: id * 1.7, v: 0, hp, hit: 0, seen: T, k }))
      const dx = x - q.x, dy = y - q.y; if (dt > 0) { q.v = damp(q.v, min(12, hypot(dx, dy) / dt), 10, dt); q.run += dt * (2 + q.v * 2.2) } q.x = x; q.y = y; if (hp < q.hp - 0.0005) q.hit = 0.1; q.hp = hp; q.hit = max(0, q.hit - dt); q.seen = T
      const el = (fl >> 12) - 1, s = (bs ? D.r : D.r / 0.5) * (el >= 0 ? 1.22 : 1) * (fl & 2048 ? 0.7 : 1), wind = st === 1 ? ph : 0, hop = st !== 1 && D.mv === 'hop' || (st === 2 && ph > 0) ? ph : 0, froz = fl & 4, idle = froz ? 0 : 1
      let sy = 1 + sin(q.run) * 0.05 * idle, sx = 2 - sy, h = D.float ? 0.25 + sin(T * 3 + id) * 0.1 * idle : abs(sin(q.run * 0.5)) * 0.12 * min(1, q.v / 2), rx = min(0.25, q.v * 0.03), rz = sin(q.run * 0.5) * 0.09 * min(1, q.v / 2)
      if (wind) { const e = min(1, wind * 1.15); sy *= 1 - 0.22 * e; sx *= 1 + 0.14 * e; rx = -0.22 * e; rz += sin(T * 60) * 0.03 * e } else if (st === 2) { rx = 0.25; sy *= 1.06 }
      if (hop) { h += hop * (bs ? 4 : 2.2); sy *= 1.12; sx *= 0.94 } if (fl & 256) { sy *= 0.42; sx *= 1.05 } if (q.hit > 0) { sx *= 1.09; sy *= 0.93 } if (fl & 32 && !froz) rz += sin(T * 9 + id) * 0.2
      if (k === 5 && st === 2) rx = T * 12
      K.setScalar(1); if (q.hit > 0) K.setScalar(3.2); else if (froz) K.setRGB(0.7, 1.5, 2.2); else if (wind) K.setRGB(1 + wind * 0.9, 1 - wind * 0.1, 1 - wind * 0.15); else if (fl & 128) K.setRGB(1.7, 0.9, 1.6); else if (fl & 1) K.setRGB(1.6, 1, 0.75); else if (fl & 8) K.setRGB(0.8, 1.35, 0.7); else if (fl & 2) K.setRGB(0.8, 1.15, 1.4); else if (fl & 16) K.setRGB(0.75, 0.95, 1.25)
      const yaw = H2 - a; at3(x, h, y, yaw, rx, rz, s * sx, s * sy, s * sx); place((bs ? 'b_' : 'f_') + D.id, M, K)
      const lb = LIMB[D.id]; if (bs && lb) { M2.copy(M); const [lx, ly, lz] = lb.at; if (lb.n) for (let n = 0; n < lb.n; n++) { const u = (n / (lb.n - 1) - 0.5) * 2.5; at3(lx, ly, lz, u, -0.1 - (1 - abs(u) / 1.6) * 0.5 + sin(T * 2.2 + n) * 0.1 - wind * 0.3, 0); place('b_fox_p', M.premultiply(M2), K) } else for (const e of [1, -1]) { const w = D.id === 'kingbat' ? sin(T * (st === 2 ? 20 : 8)) * 0.6 - 0.1 : D.id === 'fish' ? sin(T * 5) * 0.4 : sin(q.run * 0.5) * 0.2; const u = D.id === 'kingbat' || D.id === 'fish' ? 0 : -wind * 1.7 + (st === 2 ? 0.8 : 0); at3(lx * e, ly, lz, 0, u + (D.id === 'general' || D.id === 'furnace' || D.id === 'tree' ? w * e : 0), (D.id === 'kingbat' || D.id === 'fish' ? w : 0) * e); place(e > 0 ? `b_${D.id}_p` : `b_${D.id}_q`, M.premultiply(M2), K) } }
      dec.add(25, x, y, D.r * (1.25 - min(0.5, h * 0.12)), '#000', phone ? 0.9 : 0.55); if (el >= 0) dec.add(29, x, y, D.r * 1.9, ELITE_COL[el], 0.95); if (fl & 64) top.add(29, x, y, D.r * 1.6, '#ff4a4a', 0.9, 0, 0, 0, 0.1); if (fl & 512) dec.add(27, x, y, D.r * 1.5, '#ffb03a', 0.7)
      if (fl & 1024) top.add(13, x, y, D.r * 1.7, '#d8e0f0', 0.9, 0, 0, 0, 0.6)
      if (!bs && hp < 0.999) bars.add(x, h + (D.h ?? 1.2) * (el >= 0 ? 1.3 : 1.05) + 0.25, y, el >= 0 ? 1.5 : 0.95, hp, el >= 0 ? K.set(ELITE_COL[el]) : RED)
      if (fl & 1 && Math.random() < dt * 14) fx.emit({ x, y: 0.7, z: y, spread: 0.7, vy: 2, color: '#ff8a2a', size: 0.36, life: 0.35, glow: 0.9 }); if (fl & 8 && Math.random() < dt * 8) fx.emit({ x, y: 0.8, z: y, spread: 0.6, vy: 1.2, color: '#8ad04a', size: 0.24, life: 0.5 }); if (fl & 16 && Math.random() < dt * 8) fx.emit({ x, y: 0.9, z: y, spread: 0.6, color: '#7ad8ff', size: 0.16, life: 0.4, gravity: 9 })
      if (fl & 128) pop2(x, y, D.h ?? 1.2)
    }
    for (const [id, q] of foeMem) if (T - q.seen > 0.4 || T < q.seen) foeMem.delete(id)
  }
  const pop2 = (x: number, y: number, h: number) => { bul.dot(x, h + 0.5 + sin(T * 5) * 0.1, y, 0.5, K.set('#ff8ac8'), 1, 0, 1, 3) }

  const drawZones = (g: Game, dt: number) => {
    for (let i = 0; i < g.z.length; i += STRIDE.z) {
      const [, k, x, y, r, a, w, p] = g.z.slice(i, i + STRIDE.z)
      if (k === 0) { dec.add(0, x, y, r, '#ff3048', 1, p); if (w === 1 || w === 2) { const q = clamp((p - 0.45) / 0.55, 0, 1); if (q > 0) { at3(x, (1 - q) * 11 + 0.3, y, T * 4, w === 2 ? PI : T * 5, 0, w === 2 ? 1.5 : 1.7); place(w === 2 ? 'p_deco0' : 'j_shell', M) } } }
      else if (k === 1 || k === 2) dec.add(k, x, y, r, '#ff3048', 1, p, a, w); else if (k === 3) dec.add(3, x, y, r, '#ff5a8a', 0.9, p)
      else if (k === 4) { dec.add(4, x, y, r, '#ff4a1a', min(1, (1 - p) * 6)); if (Math.random() < dt * 6) fx.emit({ x: x + (Math.random() - 0.5) * r, y: 0.2, z: y + (Math.random() - 0.5) * r, vy: 1.8, spread: 0.3, color: '#ff8a2a', size: 0.4, life: 0.4, glow: 0.9 }) }
      else if (k === 5) { dec.add(5, x, y, r, '#ff7a2a', min(1, (1 - p) * 5)); for (let n = 0; n < 2; n++) if (Math.random() < dt * 30) { const q = Math.random() * TAU; fx.emit({ x: x + cos(q) * r * 0.86, y: 0.2, z: y + sin(q) * r * 0.86, vy: 2.4, spread: 0.3, color: '#ff9a3a', size: 0.5, life: 0.4, glow: 0.9 }) } }
      else if (k === 6) dec.add(6, x, y, r, '#6aa83a', min(1, (1 - p) * 5)); else if (k === 7) { dec.add(7, x, y, r, '#5ad07a', min(1, (1 - p) * 6)); for (let n = 0; n < 7; n++) { const q = (n / 7) * TAU + 0.3; at3(x + cos(q) * r * 0.9, min(0, -1.2 + p * 30), y + sin(q) * r * 0.9, n, 0, sin(T * 1.6 + n) * 0.06, 0.42, 0.5 + (n % 3) * 0.14); place('g_gay', M.multiply(M2.makeRotationX(-H2)), WHITE) } }
      else if (k === 8) { dec.add(8, x, y, r, '#7ac8ff', min(1, (1 - p) * 6)); if (Math.random() < dt * 60) { const q = Math.random() * TAU, l = Math.sqrt(Math.random()) * r; fx.emit({ x: x + cos(q) * l, y: 5, z: y + sin(q) * l, vy: -13, color: '#a8dcff', size: 0.16, life: 0.4 }) } }
      else if (k === 9) dec.add(9, x, y, r, '#a86aff', 1); else if (k === 10) { top.add(10, x, y, r, '#ff3a6a', min(1, p * 12), 0, a, w, 0.8); if (Math.random() < dt * 30) fx.emit({ x: x + cos(a) * r, y: 0.7, z: y + sin(a) * r, spread: 3, vy: 2, color: '#ff8aa8', size: 0.3, life: 0.3, glow: 1 }) }
      else if (k === 11) top.add(11, x, y, r, '#5affa0', 1); else if (k === 12) { if (w === 1) { dec.add(0, x, y, r, '#ffb03a', 0.45, p); at3(x, (1 - p) * 13 + 0.4, y, w + x, H2, 0, 1.1); if (p > 0.2) place('j_carrot', M) } else dec.add(0, x, y, r, '#ffa03a', 0.8, p) }
      else if (k === 13) top.add(13, x, y, r, '#c8e88a', min(1, (1 - p) * 8), 0, 0, 0, 0.5); else if (k === 15) dec.add(15, x, y, r, '#ff9a3a', min(1, (1 - p) * 4))
    }
  }
  const drawThings = (g: Game, dt: number) => {
    for (let i = 0; i < g.j.length; i += STRIDE.j) {
      const [, k, x, y, a, h, o] = g.j.slice(i, i + STRIDE.j); if (k === 13) { bul.add(x, 0.7, y, a, bi('star'), 1.1); continue } if (k === 4) { bul.dot(x, 0.7, y, 0.5, GOLD, 1, a, 1.6); continue } if (k === 5) { bul.dot(x, 0.7, y, 1, K.set('#ff8a3a'), 1, a, 1, 5); if (Math.random() < dt * 20) fx.emit({ x, y: 0.7, z: y, spread: 0.4, color: '#ffb04a', size: 0.24, life: 0.3, glow: 1 }); continue }
      const J = JN[k]; if (!J) continue; const lob = (k >= 7 && k <= 10) || k === 16, hh = k === 11 || k === 12 ? 0 : k === 15 ? 0.25 : h; at3(x, k === 0 ? hh + sin(T * 5 + x) * 0.08 : hh, y, k === 6 || k === 11 ? T * 18 : H2 - a, lob ? T * 7 : k === 15 ? T * 9 : 0, k === 11 ? sin(T * 7) * 0.12 : k === 6 ? 0.3 : 0, J[1]); place(J[0], M); dec.add(25, x, y, 0.34, '#000', 0.7)
      if ((k === 2 || k === 3) && Math.random() < dt * 50) fx.emit({ x: x - cos(a) * 0.4, y: h, z: y - sin(a) * 0.4, spread: 0.5, color: k === 2 ? '#ffc06a' : '#8ad8ff', size: 0.36, life: 0.35, glow: 0.7 }); void o
    }
    for (let i = 0; i < g.a.length; i += STRIDE.a) {
      const [id, k, x, y, a, o] = g.a.slice(i, i + STRIDE.a), J = AN[k]; if (!J) continue; const run = k === 0 || k === 3 || k === 4; at3(x, run ? abs(sin(T * 9 + id)) * 0.14 : k === 5 ? 0.7 + sin(T * 3 + id) * 0.12 : k === 2 ? 0.9 : k === 1 ? 0.35 + sin(T * 2 + id) * 0.08 : 0, y, k === 1 ? a : H2 - a, k === 2 ? 0.25 : 0, run ? sin(T * 9 + id) * 0.08 : k === 6 ? sin(T * 6) * 0.06 : 0, J[1]); place(J[0], M, k === 6 ? K.setRGB(1.3, 1.3, 1.6) : WHITE); dec.add(25, x, y, 0.42, '#000', 0.6); dec.add(27, x, y, 0.4, slotCol(g.h[o]?.id ?? ''), 0.55)
      if (k === 2 && Math.random() < dt * 24) fx.emit({ x, y: 0.9, z: y, color: '#ffb0a0', size: 0.2, life: 0.35 })
    }
    for (let i = 0; i < g.d.length; i += STRIDE.d) {
      const [id, k, x, y, gun, , cost] = g.d.slice(i, i + STRIDE.d), h = (cost ? 1.05 : 0.6) + sin(T * 2.4 + id) * 0.09
      if (k === 0) { const G = GUNS[gun], c = RARE[G.q]; at3(x, h, y, T * 0.9 + id, -0.3, 0, 1.45); place('g_' + G.id, M); dec.add(24, x, y, cost ? 0.85 : 0.72, c, 0.95); if (G.q > 2 && Math.random() < dt * 5) fx.emit({ x: x + (Math.random() - 0.5) * 0.7, y: 0.3, z: y + (Math.random() - 0.5) * 0.7, vy: 1.6, color: c, size: 0.18, life: 0.8, glow: 0.9 }) }
      else { at3(x, h - 0.25, y, T + id, 0, 0, k === 1 ? 1.35 : 1.2); K.set(k === 1 ? '#ff8aa0' : '#7ad0ff').multiplyScalar(1.4); place(k === 1 ? 'j_jar' : 'j_rocket', M, K); dec.add(24, x, y, 0.6, k === 1 ? '#ff5a78' : '#4ab8ff', 0.8) }
    }
    for (let i = orbs.length; i--; ) {
      const o = orbs[i]; o.t += dt; let to: { x: number; y: number } | null = me, d = 99; if (!phone) for (const h of g.h) if (!h.st) { const l = hypot(h.x - o.x, h.y - o.y); if (l < d) { d = l; to = h } }
      if (o.t > 0.4 && to) { d = hypot(to.x - o.x, to.y - o.y); const v = 8 + (o.t - 0.4) * 26; if (d < 0.45 || o.t > 2.4) { orbs.splice(i, 1); ping(o.k ? 'pickup' : 'tick', o.k ? 0.12 : 0.3, undefined, 0.05); continue } o.vx = ((to.x - o.x) / d) * v; o.vy = ((to.y - o.y) / d) * v } else { const q = exp(-5 * dt); o.vx *= q; o.vy *= q } o.x += o.vx * dt; o.y += o.vy * dt; bul.dot(o.x, 0.35 + abs(sin(o.t * 9)) * 0.3 * max(0, 0.5 - o.t), o.y, o.k ? 0.3 : 0.34, o.k ? BLUE : GOLD, 1, 0, 1, o.k ? 2 : 0)
    }
    for (let i = corpses.length; i--; ) {
      const c = corpses[i], bs = c.k >= BOSS0; c.t += dt; if (c.t > (bs ? 1.3 : 0.62)) { corpses.splice(i, 1); fx.emit({ x: c.x, y: 0.4, z: c.y, spread: bs ? 6 : 2.2, vy: 1.6, color: '#f4ecff', size: bs ? 1 : 0.5, life: 0.5, n: bs ? 30 : 6, drag: 3 }); continue }
      if (world && !world.f.t[floor(c.y) * 216 + floor(c.x)]) { c.vx *= -0.4; c.vy *= -0.4 } c.x += c.vx * dt; c.y += c.vy * dt; c.h += c.vh * dt; c.vh -= 18 * dt; if (c.h < 0) { c.h = 0; c.vh *= -0.4; c.vx *= 0.5; c.vy *= 0.5 }
      const q = min(1, c.t * 4); K.setScalar(c.t < 0.08 ? 4 : bs ? 1 + sin(c.t * 40) : 0.85); at3(c.x, c.h + 0.1, c.y, H2 - atan2(-c.vy, -c.vx), -q * 1.5, bs ? sin(c.t * 30) * 0.1 : 0, c.s * (c.t > 0.5 && !bs ? 1 - (c.t - 0.5) * 5 : 1)); place((bs ? 'b_' : 'f_') + FOE_ALL[c.k].id, M, K)
    }
  }
  /** Tên, công dụng và giá của mọi thứ ở gần. Điện thoại chỉ xem quanh mình, TV xem quanh cả nhóm. */
  function drawTags(g: Game) {
    const eyes = phone ? (me ? [me] : []) : g.h.filter((h) => !h.st), R = phone ? 6 : 4.5, l: { d: number; x: number; y: number; h: number; s: string }[] = []
    const put = (x: number, y: number, h: number, s: string) => { let d = 99; for (const e of eyes) d = min(d, hypot(e.x - x, e.y - y)); if (d < R && s) l.push({ d, x, y, h, s }) }
    if (g.ph === 'play') {
      for (let i = 0; i < g.d.length; i += STRIDE.d) { const [, k, x, y, gun, lv, cost] = g.d.slice(i, i + STRIDE.d); put(x, y, 1.5, itemLabel(k, gun, lv, cost)) }
      for (let i = 0; i < g.o.length; i += STRIDE.o) { const t = floor(g.o[i] / 10), x = g.o[i + 1], y = g.o[i + 2], st = g.o[i + 3]; if (t === 6 || t === 1 || (st && (t === 0 || t === 4)) || (world && g.rm[roomAt(world.f, x, y)] === '0')) continue; const [n, note, c] = OBJ_LABEL(t, g.o[i] % 10); put(x, y, t === 0 ? 1.4 : 2.1, `<b style="color:${c}">${tr(n)}</b><small>${tr(note)}</small>`) }
    }
    l.sort((a, b) => a.d - b.d); const used: [number, number][] = []; let n = 0
    for (const q of l) { if (n >= tags.length) break; V.set(q.x, q.h, q.y).project(cam); const X = (V.x * 0.5 + 0.5) * stage.W, Y = (0.5 - V.y * 0.5) * stage.H; if (X < 0 || X > stage.W || Y < 0 || Y > stage.H || used.some(([a, b]) => abs(a - X) < (phone ? 104 : 150) && abs(b - Y) < (phone ? 32 : 46))) continue; used.push([X, Y]); const e = tags[n++]; html(e, q.s); e.classList.toggle('near', q.d < 1.7); e.style.opacity = '1'; e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)` }
    for (; n < tags.length; n++) tags[n].style.opacity = '0'
  }
  /** Việc cần làm lúc này, tính từ tình hình của tầng; trả về chỗ cần tới. */
  function drawGoal(g: Game) {
    if (!world || g.ph !== 'play') { say.goal(null); arrow.style.opacity = '0'; return }
    if (lives > g.lives) say.toast(msg('Mất một cây nến, còn {0}', g.lives), { tone: 'bad' }); lives = g.lives
    const F = world.f, must = F.rooms.filter((r) => r.k === 'fight' || r.k === 'elite' || r.k === 'boss'), done = must.filter((r) => g.rm[r.i] === '3').length, busy = g.rm.indexOf('2'), foes = g.m.length / STRIDE.m, at = me ?? g.h.find((h) => !h.st) ?? g.h[0]; let to: { x: number; y: number } | null = null, c = '#ffd23a', t = ''
    const down = g.h.filter((h, i) => h.st === 1 && i !== mine).sort((a, b) => a.bl - b.bl)[0], right = tr('Phòng {0}/{1}', done, must.length)
    if (g.bs) say.goal(null)
    else if (busy >= 0) say.goal(g.wv[1] ? msg('Đợt {0}/{1}, còn {2} quái', g.wv[0], g.wv[1], foes) : msg('Còn {0} quái', foes), done / max(1, must.length), right)
    else if (done < must.length) { const go = F.rooms.filter((r) => g.rm[r.i] === '1' && must.includes(r)).sort((a, b) => hypot(a.cx - at.x, a.cy - at.y) - hypot(b.cx - at.x, b.cy - at.y))[0]; say.goal(go?.k === 'boss' ? 'Vào phòng trùm' : 'Đi theo mũi tên tới phòng tiếp theo', done / must.length, right); if (go) { to = { x: go.cx, y: go.cy }; t = tr(go.k === 'boss' ? 'Trùm' : go.k === 'elite' ? 'Quái mạnh' : 'Phòng mới') } }
    else { const e = F.rooms[F.exit]; say.goal('Xong tầng này! Vào cổng để đi tiếp', 1, right); to = { x: e.cx, y: e.cy }; t = tr('Cổng'); c = '#8af0ff' }
    if (down && at !== down) { to = down; t = tr('Cứu {0}', nameOf(down.id)) + ' ' + down.bl; c = '#ff6a5a' }
    if (!to || at.st === 2 || hypot(to.x - at.x, to.y - at.y) < (phone ? 4 : 6)) { arrow.style.opacity = '0'; return }
    V.set(to.x, 0.5, to.y).project(cam); let X = V.x, Y = V.y; if (V.z > 1) { X = -X; Y = -Y } V.set(at.x, 0.5, at.y).project(cam); const dx = (X - V.x) * stage.W, dy = -(Y - V.y) * stage.H, d = hypot(dx, dy) || 1, px = (V.x * 0.5 + 0.5) * stage.W, py = (0.5 - V.y * 0.5) * stage.H, R = stage.H * 0.25
    html(arrow, `<svg viewBox="0 0 24 24"><path d="M4 4l17 8-17 8 4-8z"/></svg><b>${esc(t)}</b>`); arrow.style.opacity = '1'; arrow.style.color = c; arrow.style.transform = `translate(${(px + (dx / d) * R * 1.25).toFixed(1)}px,${(py + (dy / d) * R).toFixed(1)}px) translate(-50%,-50%)`; (arrow.firstElementChild as HTMLElement).style.rotate = `${atan2(dy, dx).toFixed(2)}rad`
  }
  const drawProps = (g: Game, dt: number) => {
    setProps(g)
    for (let i = 0, n = 0; i < g.o.length; i += STRIDE.o, n++) {
      const t = floor(g.o[i] / 10), v = g.o[i] % 10, x = g.o[i + 1], y = g.o[i + 2], st = g.o[i + 3], q = props.list[n], r = world ? roomAt(world.f, x, y) : 0; if (!q) continue; q.visible = g.rm[r] !== '0'; if (!q.visible) continue
      if (t === 0) { const k = damp(lid.get(n) ?? (st ? 1 : 0), st ? 1 : 0, 9, dt); lid.set(n, k); q.children[1].rotation.x = -1.9 * k; if (!st) dec.add(24, x, y, 1.1 + v * 0.1, v ? RARE[min(5, v + 2)] : '#ffd86a', 0.8); q.position.y = st ? 0 : max(0, sin(T * 6)) ** 6 * 0.08 }
      if (t === 2) { dec.add(27, x, y + 0.2, 1.1, STATUES[v].col, 0.8); bul.dot(x, 1.06, y + 0.48, 0.6, K.set(STATUES[v].col), 1, 0, 1, 3) }
      if (t === 3 && Math.random() < dt * 14) fx.emit({ x: x + (Math.random() - 0.5) * 0.6, y: 0.8, z: y + 0.4, vy: 2.4, spread: 0.7, color: '#ffa04a', size: 0.22, life: 0.6, glow: 1 }); if (t === 3) dec.add(21, x, y + 1, 2.2, '#ff8a3a', 0.35 + sin(T * 9) * 0.05)
      if (t === 4 && !st) dec.add(29, x, y, 1.6, '#c08aff', 0.9); if (t === 6) q.rotation.y = sin(T * 0.8) * 0.15
      if (t === 5) { const a = g.rm.includes('2') ? 0.25 : 1; dec.add(28, x, y, 1.5, '#7ae8ff', a, 0, 0, 0, 0.2); dec.add(26, x, y, 2.4, '#ffffff', st > 0 ? 1 : 0.15, st, -H2); if (a === 1 && Math.random() < dt * 12) { const q2 = Math.random() * TAU; fx.emit({ x: x + cos(q2) * 1.3, y: 0.2, z: y + sin(q2) * 1.3, vy: 2.2, color: '#a8f4ff', size: 0.24, life: 0.9, glow: 1 }) } }
    }
  }

  function drawHeroes(g: Game, dt: number) {
    g.h.forEach((h0, i) => {
      let h = h0; if (i === mine && world) { raw = { x: h0.x, y: h0.y }; h = ahead(h0, g, world.f, (c) => world!.shut(c), dt, local.mx, local.my, local.r) as HV; me = h } else if (i === mine) me = h
      const G = GUNS[h.g], c = slotCol(h.id); let a = acts.get(h.id); if (!a || a.k !== h.k) { a?.dispose(); a = new Actor(h.k, c, true, i === mine ? '' : nameOf(h.id)); acts.set(h.id, a); scene.add(a.g); a.px = h.x; a.py = h.y }
      a.g.visible = h.st !== 2; if (h.st === 2) return
      const air = h.f & 8 ? 1 : 0, dx = h.x - a.px, dy = h.y - a.py, v = dt > 0 ? min(12, hypot(dx, dy) / dt) : 0; a.px = h.x; a.py = h.y; const run = damp(a.seen, h.mv > 0.1 || v > 1.2 ? 1 : 0, 14, dt); a.seen = run; a.run += dt * (6 + 8 * run); a.face = v > 0.6 ? atan2(sin(atan2(dy, dx) - h.a), cos(atan2(dy, dx) - h.a)) : 0
      a.g.position.set(h.x, damp(a.g.position.y, air ? 5 : 0, air ? 7 : 12, dt), h.y); a.g.rotation.y = H2 - h.a
      const roll = h.ac === 3 && h.at < 0.31 ? h.at / 0.31 : 0; a.tilt.rotation.x = h.st === 1 ? damp(a.tilt.rotation.x, -1.45, 9, dt) : roll ? roll * TAU : a.tilt.rotation.x > 0.1 ? 0 : damp(a.tilt.rotation.x, 0, 10, dt); a.tilt.position.y = (h.st === 1 ? 0.3 : 0.8) * S - (roll ? 0.22 : 0)
      pose(a, h, dt, G, run); holdGun(a, h, G, dt)
      const m = a.hero.mat, hid = h.f & 1; m.opacity = hid ? (i === mine || !phone ? 0.4 : 0.22) : 1; if (h.f & 32) a.hero.flash('#ffffff', 0.55 + sin(T * 50) * 0.35); else if (h.f & 2) a.hero.flash('#ff3a1a', 0.35 + sin(T * 14) * 0.15); else if (h.f & 256) a.hero.flash('#ff8a2a', 0.3); else a.hero.flash('#000000', 0)
      dec.add(25, h.x, h.y, air ? 0.9 : 0.5, '#000', phone ? 0.9 : 0.45); if (h.st === 0) { dec.add(27, h.x, h.y, 0.6, c, hid ? 0.3 : 0.95); if (h.f & 4) top.add(13, h.x, h.y, 0.95, '#fff0a0', 1, 0, 0, 0, 0.7) }
      // Mũi nhọn chỉ hướng ngắm, đọc nhanh hơn nhìn nòng súng
      if (h.st === 0 && g.ph === 'play' && (i === mine || !phone)) bul.dot(h.x + cos(h.a) * 0.95, 0.05, h.y + sin(h.a) * 0.95, 0.34, K.set(c), 0.9, h.a, 1.1, 2)
      if (h.cg > 0.02 && !h.st) { top.add(26, h.x, h.y, 0.85, h.cg > 0.98 ? '#ffffff' : '#ffd84a', 1, h.cg, -H2, 0, 0.06); if (h.cg > 0.98) bul.dot(h.x + cos(h.a) * 0.75, 0.75, h.y + sin(h.a) * 0.75, 0.5 + sin(T * 30) * 0.12, GOLD, 1, T * 4, 1, 3) }
      if (h.st === 1) { top.add(26, h.x, h.y, 1.9, h.rv > 0 ? '#7af0a0' : '#ff6a5a', 0.95, h.rv > 0 ? h.rv : h.bl / 18, -H2, 0, 0.06); dec.add(21, h.x, h.y, 1.9, '#ff6a5a', 0.25) }
      if (a.tag) a.tag.visible = h.st === 0 && !hid && !air; if (run > 0.5 && !air && (a.dust -= dt) < 0) { a.dust = 0.2; fx.emit({ x: h.x, y: 0.08, z: h.y, spread: 0.5, vy: 0.5, color: '#b8ac98', size: 0.26, life: 0.35, drag: 3 }) }
      if (h.f & 64) { fx.emit({ x: h.x, y: 0.6, z: h.y, spread: 0.6, color: c, size: 0.6, life: 0.25, glow: 0.6, n: 2 }) }
      if ((h.f & 2) && Math.random() < dt * 20) fx.emit({ x: h.x, y: 0.8, z: h.y, spread: 0.8, vy: 2, color: '#ff5a2a', size: 0.36, life: 0.35, glow: 0.9 })
      // Người khác trên điện thoại cũng cần thấy máu bạn mình
      if (h.st === 0 && i !== mine && (h.hp < h.mh || h.ar < h.ma) && g.ph === 'play') bars.add(h.x, 1.78, h.y, 0.9, h.hp / h.mh, K.set('#6af08a'))
    })
  }

  function camera(g: Game, dt: number) {
    let x = 0, y = 0, d = 26; const live = g.h.filter((h) => h.st === 0), l = live.length ? live : g.h, boss = g.bs && [...foeMem.values()].find((f) => f.k >= BOSS0)
    if (phone && me) { const k = me.st ? 0 : 1; x = me.x + 1.1 + cos(me.a) * 1.5 * k; y = me.y + sin(me.a) * 1.2 * k; d = 17.5; if (boss) { x += clamp((boss.x - me.x) * 0.22, -3, 3); y += clamp((boss.y - me.y) * 0.22, -2.4, 2.4); d = 19.5 } if (me.st === 2 && live.length) { x = live[0].x; y = live[0].y } }
    else {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const eat = (px: number, py: number) => { x0 = min(x0, px); x1 = max(x1, px); y0 = min(y0, py); y1 = max(y1, py) }; for (const h of l) eat(h.x, h.y); const r = world?.f.rooms[g.rm.indexOf('2')]
      // Đang đánh thì ôm gần trọn phòng để ai cũng thấy quái, lúc đi thì sát vào cả nhóm
      if (r) { eat(r.x0 + 4, r.y0 + 3); eat(r.x1 - 4, r.y1 - 3) } x = (x0 + x1) / 2; y = (y0 + y1) / 2; d = clamp(max((x1 - x0 + 9) * 0.95, (y1 - y0 + 8) * 1.42), g.ph === 'camp' ? 13 : 21, 37); y += d * 0.055
    }
    if (g.ph === 'camp') { x = g.h.reduce((a, h) => a + h.x, 0) / g.h.length; y = g.h.reduce((a, h) => a + h.y, 0) / g.h.length + (phone ? 0 : 0.6); d = phone ? 14 : 15 }
    const far = hypot(look.x - x, look.z - y); if (fresh || far > 24) { look.set(x, 0, y); dist = d; fresh = false } else { look.x = damp(look.x, x, phone ? 7 : 4, dt); look.z = damp(look.z, y, phone ? 7 : 4, dt); dist = damp(dist, d, 2.4, dt) }
    shake = max(0, shake - dt * 2.6); const s = shake * shake * 0.6, sx = (Math.random() - 0.5) * s * 2, sy = (Math.random() - 0.5) * s * 2, pitch = 1.0
    eye.set(look.x + sx, sin(pitch) * dist, look.z + cos(pitch) * dist + sy); cam.position.copy(eye); cam.lookAt(look.x + sx, 0, look.z + sy - 0.4); cam.updateMatrixWorld()
    sun.position.set(look.x - 12, 26, look.z + 9); sun.target.position.set(look.x, 0, look.z)
  }

  function board(g: Game, dt: number) {
    bigT -= dt; if (bigT < 0) el_.big.classList.remove('on'); redK = max(0, redK - dt * 2.4); const low = me && me.st === 0 && me.hp <= 2 && g.ph === 'play' ? 0.35 + sin(T * 5) * 0.15 : 0; el_.red.style.opacity = String(max(redK * 0.8, low))
    for (const p of pops) { if (p.t > p.T) { if (p.t < 90) { p.t = 99; p.e.style.opacity = '0' } continue } p.t += dt; const q = p.t / p.T; V.set(p.x + p.dx * q, p.h + 1.1 * (1 - (1 - q) ** 2), p.y).project(cam); p.e.style.opacity = String(min(1, (1 - q) * 3)); p.e.style.transform = `translate(${(V.x * 0.5 + 0.5) * stage.W}px,${(0.5 - V.y * 0.5) * stage.H}px) translate(-50%,-50%) scale(${1 + max(0, 0.12 - p.t) * 5})` }
    const bs = g.bs; el_.boss.classList.toggle('on', !!bs); if (bs) { html(el_.boss.querySelector('b')!, tr(BOSSES[bs[0]].name)); (el_.boss.querySelector('u') as HTMLElement).style.width = bs[1] * 100 + '%'; (el_.boss.querySelector('s') as HTMLElement).style.width = bs[1] * 100 + '%' }
    html(el_.wave, g.tr ? `${svg('mark')}${g.tr[1] ? tr('Còn {0} giây', g.tr[1]) : tr('Hết giờ, vẫn đánh tiếp')}` : ''); el_.wave.classList.toggle('on', !!g.tr)
    if (phone) return
    html(el_.place, g.ph === 'camp' ? '' : `<b>${tr(th.name)}</b><span>${g.of ? tr('Tầng {0}/{1}', g.no, g.of) : tr('Tầng {0}', g.no)}</span><em>${'<i></i>'.repeat(g.lives)}</em>`)
    const k2 = g.rm + g.fl.seed + g.h.map((h) => (world ? roomAt(world.f, h.x, h.y) : 0)).join() + g.ph; if (k2 !== key2 && world) { key2 = k2; html(el_.map, g.ph === 'camp' ? '' : mini(world.f, g.rm, g.h.map((h) => (h.st === 2 ? -1 : roomAt(world!.f, h.x, h.y))), g.h.map((h) => slotCol(h.id)))) }
    html(el_.cards, g.ph === 'camp' ? '' : g.h.map((h) => { const c = slotCol(h.id); return `<div class="${h.st ? 'dn' : ''}" style="--c:${c}"><i class="pet" style="${petCss(h.k, c)}"></i><div><b>${esc(nameOf(h.id))}</b><p class="hp"><u style="width:${(h.hp / h.mh) * 100}%"></u><s>${h.hp}/${h.mh}</s></p><p class="ar"><u style="width:${(h.ar / h.ma) * 100}%"></u></p><p class="en"><u style="width:${(floor(h.en / 5) * 500) / h.me}%"></u></p></div><i class="gun" style="${gunCss(h.g)};--q:${RARE[GUNS[h.g].q]}"></i></div>` }).join('')); el_.cards.style.setProperty('--n', String(g.h.length))
    const wait = g.ph === 'camp' || g.ph === 'pick'; el_.camp.classList.toggle('on', wait)
    if (wait) html(el_.camp, `<h2>${tr(g.ph === 'camp' ? 'Nhà Bông' : 'Chọn bùa')}</h2><p>${tr(g.ph === 'camp' ? 'Chọn thú và vũ khí trên điện thoại rồi bấm Sẵn sàng' : 'Mỗi người chọn một lá trên điện thoại')}</p><div>${g.h.map((h) => { const ok = g.ph === 'camp' ? h.f & 128 : !(h.f & 512), c = slotCol(h.id); return `<span class="${ok ? 'ok' : ''}" style="--c:${c}"><i class="pet" style="${petCss(h.k, c)}"></i>${esc(nameOf(h.id))}</span>` }).join('')}</div><time>${Math.ceil(g.tm)}</time>`)
  }
  const esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)

  return {
    render(g, dt) {
      dt = min(dt, 0.05); T += dt; const k = g.fl.seed + '|' + g.fl.ch; if (k !== key) { key = k; setFloor(g) }
      const want = g.ph === 'camp' ? 'garden' : g.ph === 'over' ? (g.win ? 'happy' : 'lounge') : g.bs ? 'boss' : g.tr ? 'tense' : th.music; if (want !== music) { music = want; playMusic(want) }
      world!.update(g.rm, g.br, g.t, !!g.bs); drawHeroes(g, dt); drawFoes(g, dt); drawZones(g, dt); drawThings(g, dt); drawProps(g, dt)
      ev.read(g.ev, (e) => onEvent(e, g)); dn.read(g.dn, (e) => { if (!phone || hypot(e.x! - look.x, e.y! - look.z) < 14) pop(e.x!, e.y!, String(e.a), e.b ? 'crit' : 'dmg', e.b ? 0.8 : 0.6) })
      rods.forEach((m) => (m.visible = false)); for (const [i, t] of whirl) { const h = g.h[i]; if (!h || t <= 0) { whirl.delete(i); continue } whirl.set(i, t - dt); let m = rods[i]; if (!m) { const a = new THREE.MeshStandardMaterial({ color: '#c8281e', emissive: '#c8281e', emissiveIntensity: 0.4 }), b = new THREE.MeshStandardMaterial({ color: '#ffc12e', emissive: '#ffc12e', emissiveIntensity: 0.5 }); m = rods[i] = new THREE.Group(); m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.8, 10).rotateZ(Math.PI / 2), a)); for (const x of [-2.4, 2.4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 10).rotateZ(Math.PI / 2), b); c.position.x = x; m.add(c) } scene.add(m) } m.visible = true; m.position.set(h.x, 0.95, h.y); m.rotation.y = T * 17 }
      for (let i = fxs.length; i--; ) { const f = fxs[i]; f.t += dt; const p = f.t / f.T; if (p >= 1) { fxs.splice(i, 1); continue } top.add(f.k, f.x, f.y, f.r, f.c, f.k === 10 || f.k === 1 ? f.al * (1 - p) : f.al, p, f.a, f.w, f.h) }
      const sx = dist * 0.95 * max(1, cam.aspect / 1.6) + 3, sy = dist * 0.72 + 3, see = (x: number, y: number) => abs(x - look.x) < sx && abs(y - look.z) < sy
      // Đạn của mình bay ra từ chỗ mình đang thấy mình, không phải chỗ máy chính vừa báo
      bul.volleys(g.v, g.t, see, mine < 0 || !me ? undefined : (v) => { if (v.own !== mine) return null; let w = warps.get(v.id); if (!w) { w = { x: clamp(me!.x - raw.x, -1.5, 1.5), y: clamp(me!.y - raw.y, -1.5, 1.5) }; warps.set(v.id, w); if (warps.size > 90) warps.delete(warps.keys().next().value!) } return w })
      camera(g, dt); fx.update(dt); for (const b of bats.values()) { b.im.count = b.n; b.im.visible = b.n > 0; if (b.n) { b.im.instanceMatrix.needsUpdate = true; b.im.instanceColor!.needsUpdate = true } b.n = 0 }
      for (const b of [bul, dec, top, bars]) b.flush(T % 1000); board(g, dt); drawTags(g); drawGoal(g); Object.assign(full[0], { w: stage.W, h: stage.H }); stage.render([cam], full, dt)
    },
    resize() { stage.resize() },
    dispose() { off(); say.dispose(); world?.dispose(); for (const a of acts.values()) a.dispose(); for (const b of [bul, dec, top, bars]) b.dispose(); for (const b of bats.values()) b.im.dispose(); stage.dispose() },
  }
}
