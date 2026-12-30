import { clamp, damp, EventReader, tr, wrapAngle, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, furOf, Hero, label, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import type { Obj } from '../hide/maps'
import { Props } from '../hide/props'
import { buildWorld, mapTex } from '../hide/scenery'
import { body, MAPS_AT, R, TALL, worldOf } from '../hide/world'
import { stock } from './big'
import { CR, paceOf, prowl, speedOf, turnTo, wallBy, type Crawler } from './move'
import './shapes'
import { CHASE, DAB, encode, GUN, HP, PAGE, RUN, SC, SPEED, STANCE, tidy, WASH, WHITE } from './kit'
import { hsv, pad } from './look'
import { albedo, Judge, Painted } from './paint'
import type { CamoGame, Guest, Hunter } from './sim'

const { sin, cos, max, min, abs, hypot, PI, exp, atan2, floor, ceil } = Math, esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
const WATER = '#9fdcff'
/** Súng nước, đầu nòng hướng +z, tay cầm ở gốc. */
function gunGeo() { const b = new Builder(); b.bevel(0.075, 0.1, 0.34, 0.02, '#ff8a2a', [0, 0.03, 0.1]); b.bevel(0.05, 0.13, 0.06, 0.015, '#ffd23f', [0, -0.05, -0.01], [0.25, 0, 0]); b.cyl(0.022, 0.028, 0.16, '#2f8fd8', [0, 0.04, 0.34], [PI / 2, 0, 0]); b.cyl(0.034, 0.034, 0.03, '#ffd23f', [0, 0.04, 0.42], [PI / 2, 0, 0]); b.cyl(0.036, 0.042, 0.1, '#7fd0ff', [0, 0.12, 0.04]); b.cyl(0.02, 0.02, 0.025, '#ff8a2a', [0, 0.18, 0.04]); b.bevel(0.05, 0.05, 0.12, 0.015, '#2f8fd8', [0, -0.03, 0.23]); return b.build() }
function pailGeo() { const b = new Builder(); b.cyl(0.17, 0.12, 0.26, '#2f8fd8', [0, 0, 0], [0, 0, 0], 20); b.cyl(0.155, 0.155, 0.02, '#bfeaff', [0, 0.125, 0], [0, 0, 0], 20); b.torus(0.17, 0.014, '#ffffff', [0, 0.13, 0], [PI / 2, 0, 0]); return b.build() }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<CamoGame> {
  const phone = ctx.mode === 'phone', st = new Stage(el, { maxDpr: 1.5 }), sc = st.scene, fx = new Particles(phone ? 400 : 800), read = new EventReader(), act = new THREE.Group(), flock = new THREE.Group(); sc.add(act, flock); act.add(fx.points); if (!phone) st.fit = 1.6
  let S: CamoGame, map = -1, W = worldOf(0), P: Props, scene: ReturnType<typeof buildWorld>, mini: HTMLCanvasElement, time = 0, sid = -1, H: any = null, seed = 0, music = '', solid: THREE.Object3D[] = [], shadowKey = '', shadowT = 0
  const gunG = gunGeo(), mat = paint({ roughness: 0.5 }), pailG = pailGeo(), V = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(62, 1, 0.06, 400), judge = phone ? new Judge() : null, ray = new THREE.Raycaster()
  interface Man { h: Hero; root: THREE.Group; gun: THREE.Mesh; pail: THREE.Mesh; tag: THREE.Sprite; sh: THREE.Mesh; run: number; kick: number; p: Painted; psh: THREE.Mesh; on: boolean }
  const men: Man[] = []
  /** Sơn nhận theo từng trang từ máy chính. */
  const books = new Map<number, { v: number; l: string[] }>(), paints: string[] = []
  // ---- Tay cầm súng trước mặt
  const vs = new THREE.Scene(), vc = new THREE.PerspectiveCamera(48, 1, 0.02, 6), vm = new THREE.Group(), vp = new THREE.Group(); vs.add(vm, vp, new THREE.HemisphereLight('#ffffff', '#b0a090', 1.7)); const vl = new THREE.DirectionalLight('#fff4e0', 1.6); vl.position.set(1, 2, 1); vs.add(vl)
  function arms(col: string) { const { fur, cloth } = furOf(col), b = new Builder(), limb = (a: number[], e: number[], r: number, c: THREE.Color) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...e), m = A.clone().add(B).multiplyScalar(0.5), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); b.cyl(r, r * 1.15, A.distanceTo(B), c, [m.x, m.y, m.z], [q.x, q.y, q.z]) }; b.ball(0.055, fur, [0, -0.06, -0.01], [0.9, 1.1, 1]); limb([0, -0.08, -0.03], [-0.12, -0.24, -0.35], 0.045, fur); b.ball(0.055, fur, [0.01, -0.06, 0.23]); limb([0.03, -0.07, 0.2], [0.24, -0.26, -0.12], 0.045, fur); limb([-0.11, -0.22, -0.32], [-0.2, -0.36, -0.6], 0.07, cloth); limb([0.22, -0.24, -0.1], [0.36, -0.4, -0.45], 0.07, cloth); vm.clear(); vm.add(mesh(gunG, mat, false), mesh(b.build(), paint({ roughness: 0.85 }), false)); vp.clear(); vp.add(mesh(pailG, mat, false)) }

  // ---- Bảng hiện
  const hud = st.hud; hud.classList.add('c-hud', phone ? 'pad' : 'tv'); hud.innerHTML = '<div class="c-wet"></div><div class="c-cross"></div><div class="c-x"></div><div class="c-ears"></div><div class="c-top"><b></b><small></small><div></div></div><canvas class="c-map"></canvas><div class="c-feed"></div><div class="c-me"></div><div class="c-near"></div><div class="c-big"></div><div class="c-toast"></div><div class="c-side"></div><div class="c-focus"></div><div class="c-board"></div><div class="c-loupe"></div>'
  const E = <T extends HTMLElement = HTMLElement>(q: string) => hud.querySelector('.c-' + q) as T, eWet = E('wet'), eCross = E('cross'), eX = E('x'), eEars = E('ears'), eTop = E('top'), mc = E<HTMLCanvasElement>('map'), mg = mc.getContext('2d')!, eFeed = E('feed'), eMe = E('me'), eNear = E('near'), eBig = E('big'), eToast = E('toast'), eSide = E('side'), eFocus = E('focus'), eBoard = E('board'), eLoupe = E('loupe')
  const last = new Map<Element, string>(), set = (e: Element, h: string) => { if (last.get(e) !== h) { last.set(e, h); e.innerHTML = h } }, feed: { h: string; t: number }[] = [], pings: { x: number; y: number; z: number; t: number }[] = []; let bigT = 0, toastT = 0, xT = 0, wetT = 0, tick = -1, beat = 0, gN = -1, mapT = 0
  const big = (h: string, t = 1.8) => { set(eBig, `<span>${h}</span>`); bigT = t }, toast = (h: string, t = 2) => { set(eToast, `<span>${h}</span>`); toastT = t }, nm = (i: number) => `<b style="color:${S.who[i]?.col ?? '#fff'}">${esc(S.who[i]?.name ?? '')}</b>`, own = (i: number) => phone && i === sid
  // ---- Tia nước
  const jets: { a: THREE.Vector3; d: THREE.Vector3; l: number; t: number; w: boolean }[] = [], jet = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: WATER, roughness: 0.1, emissive: '#2f7fb8', emissiveIntensity: 0.3 }), 24), O = new THREE.Object3D(), ZF = new THREE.Vector3(0, 0, 1); jet.frustumCulled = false; act.add(jet)
  const drops = (x: number, y: number, z: number, n = 12, s = 2.6) => fx.emit({ x, y, z, n, spread: s, vy: 1.4, color: WATER, size: 0.1, life: 0.55, gravity: 9 })
  const eye = () => (phone ? cam : tv).position, near = (e: GameEvent) => clamp(1.15 - hypot((e.x ?? 0) - eye().x, (e.z ?? 0) - eye().z) / 26, 0.06, 1)
  function onEvent(e: GameEvent) {
    if (e.k === 'shot') { const h = S.h.find((q) => q.i === e.a), mine = own(e.a), at = new THREE.Vector3(e.x, e.y, e.z), from = mine ? muzzle() : h ? new THREE.Vector3(h.x + sin(h.yaw) * 0.6 - cos(h.yaw) * 0.15, h.y + 1.05, h.z + cos(h.yaw) * 0.6 + sin(h.yaw) * 0.15) : at, d = at.clone().sub(from), l = d.length() || 1; if (jets.length < 24) jets.push({ a: from, d: d.divideScalar(l), l, t: 0, w: true }); if (men[e.a]) men[e.a].kick = 1; if (!mine) { sfx('cork', near(e) * 0.5) } if (mine && e.b >= 0) { xT = 0.25; sfx('hit', 0.6) } }
    if (e.k === 'dry' && own(e.a)) { sfx('empty', 0.7); toast(tr('Hết nước! Về giếng múc thêm')) } if (e.k === 'full' && own(e.a)) { sfx('pickup', 0.7); toast(tr('Đầy bình'), 1.2) }
    if (e.k === 'splash') { sfx('splash', near(e) * 0.9); const y = Number(e.b); for (let k = 0; k < 26; k++) { const a = y + (Math.random() - 0.5) * 1.4, v = 4 + Math.random() * 5; fx.emit({ x: e.x! + sin(a) * 0.4, y: e.y!, z: e.z! + cos(a) * 0.4, vx: sin(a) * v, vz: cos(a) * v, vy: 1 + Math.random() * 1.6, spread: 0.4, n: 1, color: k % 3 ? WATER : '#ffffff', size: 0.16, life: 0.7, gravity: 7 }) } }
    if (e.k === 'hit') { drops(e.x!, e.y!, e.z!, 22); sfx('splat', near(e)); if (own(e.b)) { wetT = 1; sfx('gasp', 0.8); if (!H?.st) big(tr('Lộ rồi! Chạy ngay!'), 1.5) } heat = { x: e.x!, y: e.y!, z: e.z!, t: 2.2 } }
    if (e.k === 'caught') { feed.push({ h: `${nm(e.a)} ${tr('tóm được')} ${nm(e.b)}`, t: 5 }); sfx('clap', 0.4); if (own(e.b)) { big(tr('Bị tóm rồi!'), 2); sfx('lose', 0.7) } if (own(e.a)) sfx('win', 0.5); drops(e.x!, e.y! + 0.8, e.z!, 30, 4); heat = { x: e.x!, y: e.y! + 0.6, z: e.z!, t: 2.8 } }
    if (e.k === 'chirp') { pings.push({ x: e.x!, y: e.y!, z: e.z!, t: 2.6 }); const v = near(e); sfx('notch', v * 0.9); setTimeout(() => sfx('notch', v * 0.7), 130); setTimeout(() => sfx('boing', v * 0.45), 270) }
    if (e.k === 'join') { feed.push({ h: `${nm(e.a)} ${tr('thành thợ săn')}`, t: 5 }); if (own(e.a)) big(tr('Giờ bạn là thợ săn!'), 2) }
    if (e.k === 'hide') { sfx('go', 0.5); tours = -1 } if (e.k === 'go') { big(tr('Đi tìm tắc kè!'), 1.8); sfx('bell', 0.7); sfx('go', 0.7) } if (e.k === 'chase') { big(tr('Ba mươi giây cuối!'), 2); sfx('gasp', 0.6); sfx('bell', 0.5) } if (e.k === 'close') { bigT = toastT = 0; sfx(e.a ? 'ooh' : 'clap', 0.8) } if (e.k === 'over') { sfx('win', 0.9); sfx('crowd', 0.7) }
  }
  const muzzle = () => { const cp = cos(pad.pitch), sy = sin(pad.yaw), cy = cos(pad.yaw); return new THREE.Vector3(cam.position.x + sy * cp * 0.8 - cy * 0.15, cam.position.y - 0.13 + sin(pad.pitch) * 0.8, cam.position.z + cy * cp * 0.8 + sy * 0.15) }

  function build(s: CamoGame) {
    map = s.map; W = worldOf(map); const M = MAPS_AT(map); scene = buildWorld(st, M, phone); P = new Props(sc, M.look === 'dem', true); mini = mapTex(M, 8); mc.width = mini.width; mc.height = mini.height; sid = phone ? s.who.findIndex((w) => w.id === ctx.focus) : -1
    // Giếng nước cho thợ săn múc
    const [bx, bz] = M.base, w = new Builder(), y = W.floor(bx, 1, bz, 0.2, true); w.cyl(0.5, 0.55, 0.55, '#9a8f86', [0, 0.27, 0], [0, 0, 0], 20); w.cyl(0.42, 0.42, 0.02, '#4fa8e0', [0, 0.54, 0], [0, 0, 0], 20); w.torus(0.5, 0.05, '#b8ada2', [0, 0.55, 0], [PI / 2, 0, 0]); const g = mesh(w.build(), mat, !phone); g.position.set(bx, y, bz); g.scale.setScalar(0.8); sc.add(g)
    for (const q of s.who) { const h = new Hero(q.slot, q.col, { shadow: !phone }), root = new THREE.Group(), gun = mesh(gunG, mat, !phone), pail = mesh(pailG, mat, !phone), tag = label(q.name, q.col, 0.52), sh = blobShadow(0.5), psh = blobShadow(0.42), p = new Painted(q.slot, q.col, true); gun.rotation.order = 'YXZ'; root.add(h.root); act.add(root, gun, pail, tag, sh, psh); flock.add(p.root); root.visible = gun.visible = pail.visible = tag.visible = sh.visible = psh.visible = p.root.visible = false; men.push({ h, root, gun, pail, tag, sh, run: 0, kick: 0, p, psh, on: false }) }
  }
  /** Đồ đạc giống nhau ở mọi máy vì cùng số bày. */
  function layout(s: CamoGame) { if (seed === s.seed) return; seed = s.seed; const l: Obj[] = stock(map, seed); P.all(l); W.put(l); P.update(time, 0.016); books.clear(); paints.length = 0; for (const m of men) m.p.paint(''); solid = []; sc.traverse((o: any) => { if (o.isMesh && !o.isSkinnedMesh && (o.material?.vertexColors || o.material?.map)) { let p = o.parent; while (p && p !== act && p !== flock) p = p.parent; if (!p) solid.push(o) } }); if (phone) { pad.paint = ''; pad.marks = []; pad.sent = 0; pad.match = -1; pad.tab = 'ngo'; pad.ps = 0 } shadowKey = '' }

  // ---- Người và sơn
  const tagAt = (m: Man, x: number, y: number, z: number, on = true) => { const c = eye(), d = hypot(x - c.x, y - c.y, z - c.z), k = clamp(d * (phone ? 0.05 : 0.042), 0.16, 1.1); m.tag.visible = on && d > 1.6; m.tag.position.set(x, y, z); m.tag.scale.set(3.2 * k, 0.8 * k, 1) }
  function drawHunter(s: CamoGame, h: Hunter, dt: number) {
    const m = men[h.i], mine = own(h.i) && s.phase !== 'show' && s.phase !== 'over'; m.on = true; m.kick = max(0, m.kick - dt * 6); m.root.visible = m.sh.visible = !mine; if (mine) return; m.root.position.set(h.x, h.y, h.z); m.sh.position.set(h.x, W.floor(h.x, h.y + 0.2, h.z, 0.2, true) + 0.02, h.z); m.h.root.rotation.set(0, h.yaw, 0); const s1 = sin(h.yaw), c1 = cos(h.yaw); tagAt(m, h.x, h.y + 2.25, h.z)
    if (s.phase === 'over' || (s.phase === 'show' && !s.win)) { m.h.pose('cheer', time + h.i, dt); return } if (s.phase === 'show') { m.root.visible = m.sh.visible = m.tag.visible = false; return }
    const k = min(1, h.mv / SPEED), a = h.pitch, q = h.gr ? POSES.run((m.run += h.mv * dt * 2.5), k * 0.85) : POSES.jump(), toss = h.ac > 0; m.h.set({ b: [q.b![0] * 0.5 - a * 0.25, 0, 0, q.b![3]], h: [-a * 0.5, 0, 0], r: [-1.1 - a * 0.7, 0.05, -0.6], l: [toss ? -1.9 : -1.3 - a * 0.7, toss ? 0.1 : -0.4, -0.4], ll: q.ll, rl: q.rl }, dt, 20); m.root.updateMatrixWorld(true)
    if (s.phase !== 'hunt') return; m.gun.visible = true; m.gun.position.set(h.x - c1 * 0.15 + s1 * (0.28 - m.kick * 0.08), h.y + 1.0 + (q.b![3] ?? 0) * 0.6, h.z + s1 * 0.15 + c1 * (0.28 - m.kick * 0.08)); m.gun.rotation.set(-a - m.kick * 0.1, h.yaw, 0); m.gun.updateMatrixWorld(true); m.h.reach(1, V.set(0, -0.05, 0).applyMatrix4(m.gun.matrixWorld)); if (toss) { m.pail.visible = true; m.pail.position.set(h.x + s1 * 0.6 + c1 * 0.2, h.y + 1.1, h.z + c1 * 0.6 - s1 * 0.2); m.pail.rotation.set(1.3, h.yaw, 0) } else m.h.reach(0, V.set(0, -0.03, 0.23).applyMatrix4(m.gun.matrixWorld))
  }
  /** Người trốn: sơn thật, dáng thật. Chỉ gắn tên khi người xem được phép biết. */
  function drawGuest(s: CamoGame, b: Guest, dt: number, text: string, tag: boolean, sprint = false) {
    const m = men[b.i], p = m.p, mine = own(b.i); m.on = true; p.paint(text); p.root.visible = true; if (hypot(b.x - p.x, b.z - p.z) > 3) { p.x = b.x; p.y = b.y; p.z = b.z; p.yaw = b.yaw } const k = mine ? 1 : 1 - exp(-14 * dt); p.x += (b.x - p.x) * k; p.y += (b.y - p.y) * k; p.z += (b.z - p.z) * k; p.yaw += wrapAngle(b.yaw - p.yaw) * k
    if (b.lk || b.ps || b.on) { if (b.mv > 0.15) p.run += b.mv * dt * (b.on ? 4 : 3); p.nest(p.x, p.y, p.z, p.yaw, b.ps, dt, mine ? 14 : 30, b.mv > 0.15 ? min(1, b.mv / 2.2) : 0); m.psh.visible = false } else { p.free(); p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.yaw; const v = min(1, b.mv / RUN); p.hero.set(v > 0.05 ? POSES.run((p.run += b.mv * dt * 2.6), v) : POSES.idle(time + b.i), dt); m.psh.visible = true; m.psh.position.set(p.x, W.floor(p.x, p.y + 0.2, p.z, 0.2, true) + 0.02, p.z); if (sprint && Math.random() < dt * 20) drops(p.x, p.y + 0.6, p.z, 1, 1) }
    if (tag) tagAt(m, p.x, p.y + (b.lk && STANCE[b.ps].rx ? 0.9 : 1.95), p.z)
  }
  function pagesIn(s: CamoGame) { for (const p of s.pg) { let b = books.get(p.i); if (!b) books.set(p.i, (b = { v: p.v, l: [] })); if (b.v !== p.v) { b.v = p.v; b.l.length = ceil(p.n / PAGE) } b.l[p.at] = p.s; let t = ''; for (let k = 0; k < ceil(p.n / PAGE) && b.l[k]; k++) t += b.l[k]; paints[p.i] = t } }

  // ---- Góc nhìn của mình
  const me: Crawler = { ...body(), on: false, wa: 0 }; let lj = 0, spec = 1, bob = 0, stepT = 0, kick = 0, eyeH = 1.42, py = 0, pp = 0, swX = 0, swY = 0, camD = 3, cd = 0, bodyY = 0, vmCol = '', heat: { x: number; y: number; z: number; t: number } | null = null; const trail: number[][] = []
  function predict(tx: number, ty: number, tz: number, mx: number, my: number, spd: number, on: boolean, dt: number) {
    if (!on) { me.x = damp(me.x, tx, 14, dt); me.y = ty; me.z = damp(me.z, tz, 14, dt); trail.length = 0 } else {
      for (let r = dt; r > 1e-4; r -= 1 / 60) { const h = min(r, 1 / 60); lj -= h; if (pad.j) { pad.j = 0; lj = 0.14 } const J = lj > 0 && (me.gr || me.on); if (J) lj = 0; const g = !!pad.grab; pad.grab = 0; prowl(W, me, mx, my, pad.yaw, spd, g, J, h) }
      trail.push([time, me.x, me.y, me.z]); while (trail.length > 2 && trail[0][0] < time - 0.45) trail.shift(); let bd = 1e9, bx = 0, by = 0, bz = 0; for (const [t, x, y, z] of trail) { if (time - t < 0.03 && trail.length > 5) continue; const dx = tx - x, dy = ty - y, dz = tz - z, l = hypot(dx, dy * 0.6, dz); if (l < bd) { bd = l; bx = dx; by = dy; bz = dz } }
      if (bd > 2.6 && bd < 1e8) { Object.assign(me, { x: tx, y: ty, z: tz }); bodyY = ty; trail.length = 0 } else if (bd > 0.2 && bd < 1e8) { const k = 1 - exp(-5 * dt); me.x += bx * k; me.z += bz * k; if (abs(by) > 0.3) { me.y += by * k; me.gr = false } for (const q of trail) { q[1] += bx * k; q[2] += abs(by) > 0.3 ? by * k : 0; q[3] += bz * k } }
    } bodyY = damp(bodyY, me.y, abs(me.y - bodyY) > 0.9 || !me.gr ? 40 : 14, dt)
  }
  const orbit = (x: number, y: number, z: number, d: number, dt: number) => { const cp = cos(pad.pitch), dx = -sin(pad.yaw) * cp, dy = -sin(pad.pitch), dz = -cos(pad.yaw) * cp, t = max(0.45, min(d, W.ray(x, y, z, dx, dy, dz, d + 0.25).t - 0.2)); camD = t < camD ? t : damp(camD, t, 6, dt); cam.position.set(x + dx * camD, y + dy * camD, z + dz * camD); cam.rotation.order = 'YXZ'; cam.rotation.set(pad.pitch, pad.yaw + PI, 0) }
  function reset(x: number, y: number, z: number, r: number, tall: number) { pad.sp = H.sp; spec = 0; Object.assign(me, body(), { x, y, z, r, tall, on: false }); pad.grab = 0; bodyY = y; trail.length = 0 }
  function hunter(s: CamoGame, h: Hunter, dt: number) {
    if (pad.sp !== H.sp || spec) { reset(h.x, h.y, h.z, R, TALL); pad.yaw = h.yaw; pad.pitch = 0 } const live = s.phase === 'hide' || s.phase === 'hunt'; predict(h.x, h.y, h.z, pad.mx, pad.my, SPEED * (pad.zoom ? 0.6 : 1), live && pad.on, dt); if (!pad.on) { pad.yaw = h.yaw; pad.pitch = h.pitch }
    if (!live) { tour(s, dt); return } const sp = hypot(me.vx, me.vz), bk = min(1, sp / SPEED); if (me.gr) { bob += sp * dt * 1.75; stepT += sp * dt; if (stepT > 2.3) { stepT = 0; sfx('land', 0.12) } } eyeH = damp(eyeH, 1.42, 12, dt); cam.fov = damp(cam.fov, pad.zoom ? 26 : 62, 14, dt); cam.position.set(me.x, bodyY + eyeH + sin(bob * 2) * 0.025 * bk, me.z); cam.rotation.order = 'YXZ'; cam.rotation.set(pad.pitch + kick * 0.008, pad.yaw + PI, 0)
    cd -= dt; kick = max(0, kick - dt * (kick * 7 + 1.5)); if (s.phase === 'hunt' && pad.on && pad.f && cd <= 0 && H.am > 0) { cd = 1 / GUN.rate; kick = 1.3; sfx('cork', 0.8); sfx('swish', 0.35); const m = muzzle(); drops(m.x, m.y, m.z, 4, 0.8) }
    if (vmCol !== s.who[sid].col) arms((vmCol = s.who[sid].col)); swX = damp(swX, clamp((wrapAngle(pad.yaw - py) / max(dt, 0.005)) * 0.012, -0.05, 0.05), 10, dt); swY = damp(swY, clamp(((pad.pitch - pp) / max(dt, 0.005)) * 0.012, -0.04, 0.04), 10, dt); py = pad.yaw; pp = pad.pitch; vm.visible = s.phase === 'hunt' && !pad.zoom; vm.position.set(0.2 + swX + cos(bob) * 0.012 * bk, -0.25 - abs(sin(bob)) * 0.014 * bk + swY, -0.52 + kick * 0.05); vm.rotation.set(-0.02 + kick * 0.09, PI + 0.06, 0); vp.visible = h.ac > 0; vp.position.set(-0.05, -0.2 + (0.6 - h.ac) * 0.2, -0.6); vp.rotation.set(-1.3 + h.ac, 0, 0)
  }
  // ---- Bảng tô: quẹt lên thân là sơn, kéo ngoài thân là xoay, hai ngón là phóng
  let zoom = 2.5, look = new THREE.Vector3(), fade = 0, idle = 9, angle = 3, sum = 0, dirt = '', locked = false, picking = 0; const fingers = new Map<number, { x: number; y: number; m: 'paint' | 'orbit' | 'pick' }>(); let prev: THREE.Vector3 | null = null, pinch = 0
  const cast = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2((x / st.W) * 2 - 1, 1 - (y / st.H) * 2), cam); return ray }
  const posKey = () => [pad.ps, pad.face.toFixed(3), me.x.toFixed(2), me.z.toFixed(2), bodyY.toFixed(2)].join(), bodyKey = () => posKey() + (fade > 0.5 ? '' : time)
  function dab(q: THREE.Vector3) { if (pad.paint.length / DAB > 2900) { pad.paint = tidy(pad.paint); pad.marks = []; pad.sent = 0 } const c = hsv(pad.h, pad.s, pad.v), d = { x: q.x, y: q.y, z: q.z, r: pad.size, c, g: pad.gloss, dot: pad.tool === 'xit' }; pad.paint += encode(d); if (pad.mirror && abs(q.x) > 0.02) pad.paint += encode({ ...d, x: -q.x }) }
  function stroke(x0: number, y0: number, x1: number, y1: number, first: boolean) {
    const key = bodyKey(), D = cam.position.distanceTo(look), px = (st.H / (2 * Math.tan((cam.fov * PI) / 360) * D)) * pad.size * SC, n = min(14, max(1, ceil(hypot(x1 - x0, y1 - y0) / max(3, px * 0.45)))); let any = false
    for (let k = first ? 0 : 1; k <= (first ? 0 : n); k++) { const h = men[sid].p.hit(cast(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n), key); if (!h) { prev = null; continue } any = true; if (prev && prev.distanceTo(h.p) < pad.size * 0.3) continue; prev = h.p; dab(h.p) } return any
  }
  function pick(x: number, y: number) { const r = cast(x, y), b = men[sid].p.hit(r, bodyKey()), h = r.intersectObjects(solid, false)[0]; let c: number | null = null; if (b && (!h || b.d < h.distance)) { c = null } else if (h) c = albedo(h); pad.loupe = { x, y, c: c ?? pad.loupe?.c ?? WHITE }; return c }
  function touches(dt: number) {
    const paintable = pad.lock && pad.tab === 'to' && fade > 0.6
    for (const t of pad.touch) {
      if (t.k === 'down') { let m: 'paint' | 'orbit' | 'pick' = 'orbit'; if (paintable && !fingers.size) { if (pad.tool === 'hut') { m = 'pick'; pick(t.x, t.y) } else { pad.marks.push(pad.paint.length / DAB); prev = null; pad.keep(hsv(pad.h, pad.s, pad.v)); if (stroke(t.x, t.y, t.x, t.y, true)) m = 'paint'; else pad.marks.pop() } } else if (fingers.size === 1) { const [f] = fingers.values(); if (f.m === 'paint') { const a = pad.marks[pad.marks.length - 1]; if (pad.paint.length / DAB - a < 5) { pad.paint = pad.paint.slice(0, a * DAB); pad.marks.pop(); pad.sent = min(pad.sent, a) } } f.m = 'orbit'; pad.loupe = null } fingers.set(t.id, { x: t.x, y: t.y, m }); pinch = 0 } else {
        const f = fingers.get(t.id); if (!f) continue
        if (t.k === 'move') {
          if (fingers.size > 1) { const o = [...fingers.values()].find((q) => q !== f)!, d = hypot(t.x - o.x, t.y - o.y); if (pinch) zoom = clamp(zoom * (pinch / max(20, d)), 1.15, 5); pinch = d; pad.turn((t.x - f.x) * 0.5, (t.y - f.y) * 0.5) } else if (f.m === 'paint') stroke(f.x, f.y, t.x, t.y, false); else if (f.m === 'pick') { if (time - picking > 0.07) { picking = time; pick(t.x, t.y) } } else pad.turn((t.x - f.x) * 1.5, (t.y - f.y) * 1.5); f.x = t.x; f.y = t.y
        } else { if (f.m === 'pick') { const c = pick(f.x, f.y) ?? pad.loupe?.c; if (c !== undefined && c !== null) pad.set?.(c); pad.loupe = null; sfx('drop', 0.5) } fingers.delete(t.id); pinch = 0; prev = null }
      }
    } pad.touch.length = 0; void dt
  }
  /** Mỗi khung chỉ đo một góc để điện thoại không khựng. */
  function measure(dt: number) {
    const key = pad.paint.length + posKey(); if (key !== dirt && !fingers.size) { dirt = key; idle = 0; angle = 0; sum = 0 } idle += dt; if (still < 0.35 || angle > 2 || idle < 0.45 + angle * 0.05 || fingers.size) return
    const c = V.set(me.x, bodyY + 0.65, me.z).clone(), l = Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * PI * 2, y = 0.16; return { a, d: W.ray(c.x, c.y, c.z, sin(a), y, cos(a), 5).t } }).filter((q) => abs(wrapAngle(q.a - pad.face)) < 1.75 || STANCE[pad.ps].rx).sort((a, b) => b.d - a.d), q = l[angle % l.length] ?? { a: pad.face, d: 3 }, d = max(1, min(4.6, q.d - 0.3))
    act.visible = false; const hid = men.filter((m, i) => i !== sid && m.p.root.visible); for (const m of hid) m.p.root.visible = false; sum += judge!.shot(st.renderer, sc, men[sid].p.root, new THREE.Vector3(c.x + sin(q.a) * d, c.y + 0.16 * d + 0.25, c.z + cos(q.a) * d), c); act.visible = true; for (const m of hid) m.p.root.visible = true; if (++angle === 3) pad.match = Math.round(sum / 3)
  }
  function hider(s: CamoGame, dt: number) {
    const live = s.phase === 'hide' || s.phase === 'hunt', on = live && pad.on; vm.visible = vp.visible = false; pad.zoom = false; if (pad.sp !== H.sp || spec) { reset(H.at[0], H.at[1], H.at[2], CR, TALL * SC); if (s.phase === 'hide' && !pad.lock) { pad.yaw = atan2(-H.at[0], -H.at[2]); pad.pitch = -0.2 } camD = 3; if (pad.fresh !== H.sp) { pad.fresh = H.sp; pad.tab = 'ngo'; pad.ps = 0; pad.face = pad.yaw; pad.paint = ''; pad.marks = []; pad.sent = 0; washN = H.wash[0]; hpN = H.hp } }
    if (H.full && !pad.paint) { pad.paint = H.full; pad.sent = H.full.length / DAB }
    if (H.wash[0] !== washN) { if (washN >= 0 && s.phase === 'hunt') { const [x, y, z] = WASH[H.wash[1]] ?? WASH[1]; pad.paint += encode({ x, y, z, r: 0.27, c: WHITE, g: 0.4, dot: false }) } washN = H.wash[0] }
    // Trúng một phát: đứng dậy, buông tường, chạy được ngay
    if (H.hp < hpN) { pad.tab = 'ngo'; pad.ps = 0; if (me.on) { me.on = false; me.gr = false } } hpN = H.hp
    { const w = W.map.water; if (pad.lock && w && me.y < w.y - 0.05 && me.x > w.x0 && me.x < w.x1 && me.z > w.z0 && me.z < w.z1) { pad.tab = 'dang'; toast(tr('Dưới nước sơn không bám, lên bờ đã')) } }
    // Mở hộp sơn lần đầu mà chưa chọn dáng: có tường kề bên thì quay lưng vào tường
    if (pad.lock && !locked) { if (!pad.ps && !me.on) { let bd = 1.15, a = pad.yaw + PI; for (let k = 0; k < 4; k++) { const q = (k * PI) / 2, r = W.ray(me.x, me.y + 0.75, me.z, sin(q), 0, cos(q), bd); if (r.n >= 0 && r.t < bd) { bd = r.t; a = q + PI } } pad.face = wrapAngle(a); if (bd < 1.1) pad.ps = 1 } pad.yaw = wrapAngle(pad.face + PI + 0.35); pad.pitch = -0.12; zoom = 2.7; camD = 2.6; sfx('lock', 0.6) } if (!pad.lock && locked && live) sfx('insert', 0.6); locked = pad.lock
    const was = me.on; predict(H.at[0], H.at[1], H.at[2], pad.lock ? 0 : pad.mx, pad.lock ? 0 : pad.my, RUN * paceOf(STANCE[pad.ps].go, H.dash), on, dt); if (!live) { tour(s, dt); return }
    off = on && me.on !== !!H.on ? off + dt : 0; if (off > 0.6) { off = 0; me.on = !!H.on; me.wa = H.wa; me.gr = false }
    if (me.on && !was) { sfx('wood', 0.5); aim = wrapAngle(me.wa + PI + 0.4); aimT = 0.6; if (!pad.ps || pad.ps === 4) pad.ps = 1 } if (!me.on && was) sfx('land', 0.25); if (me.on && pad.ps === 4) pad.ps = 1
    const v = speedOf(me); still = v > 0.2 ? 0 : still + dt; if (me.on) pad.face = wrapAngle(me.wa); else if (v > 0.5 && !pad.lock) pad.face = wrapAngle(turnTo(pad.face, atan2(me.vx, me.vz), 11 * dt)); else pad.face = wrapAngle(pad.face + pad.turnBy * dt * 1.8)
    if ((aimT -= dt) > 0) { pad.yaw = wrapAngle(turnTo(pad.yaw, aim, 9 * dt)); pad.pitch = damp(pad.pitch, -0.12, 8, dt) }
    if ((wallT -= dt) <= 0) { wallT = 0.12; pad.wall = me.on ? 2 : wallBy(W, me) ? 1 : 0 } if (still > 0.1 && v < 0.2 && pad.match >= 0 && posKey() !== spot) { spot = posKey(); if (angle > 2) dirt = '' }
    fade = damp(fade, pad.lock ? 1 : 0, 7, dt); side = damp(side, pad.tab === 'ngo' ? 0 : 1, 7, dt); touches(dt); const low = !!STANCE[pad.ps].rz || STANCE[pad.ps].rx < 0, hy = low ? 0.4 : pad.ps === 2 || pad.ps === 3 ? 0.7 : pad.lock || me.on ? 0.8 : 1.3; eyeY = damp(eyeY, hy, 8, dt)
    look.set(me.x + (me.on ? sin(me.wa) * 0.25 : 0), bodyY + eyeY, me.z + (me.on ? cos(me.wa) * 0.25 : 0)); orbit(look.x, look.y, look.z, pad.lock ? zoom : 3.2, dt); cam.fov = damp(cam.fov, H.dash ? 72 : pad.lock ? 48 : 62, 6, dt); if (!pad.lock && !me.on) cam.position.y = max(cam.position.y, W.floor(cam.position.x, bodyY + 1.5, cam.position.z, 0.1, true) + 0.15)
    const nr = H.near as number; if (nr) { beat -= dt; if (beat <= 0) { beat = [9, 1.3, 0.85, 0.5][nr]; sfx('heart', 0.25 + nr * 0.18) } }
  }
  let aim = 0, aimT = 0, hpN = 2, off = 0, still = 0, wallT = 0, side = 0, eyeY = 1.3, spot = ''
  let washN = -1, tours = -1, replay = 0
  /** Cuối hiệp: tới từng con còn trốn, chiếu lại lúc tô từ người trắng. */
  function tour(s: CamoGame, dt: number, c = cam) {
    spec = 1; vm.visible = vp.visible = false; const v = s.phase === 'show' && s.rv.length ? s.rv[min(s.rv.length - 1, floor(s.t / 4))] : null, b = v && s.b.find((q) => q.i === v.i); if (!b) { over(s, c, dt); return } if (tours !== v.i) { tours = v.i; ang = b.yaw + 0.5; replay = 0; const free = W.ray(b.x, b.y + 0.8, b.z, sin(ang), 0.25, cos(ang), 4).t; if (free < 2.2) { let bd = 0; for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2, t = W.ray(b.x, b.y + 0.8, b.z, sin(a), 0.25, cos(a), 4).t; if (t > bd + 0.1) { bd = t; ang = a } } } }
    replay += dt; ang += dt * 0.16; const t = min(3.4, W.ray(b.x, b.y + 0.75, b.z, sin(ang), 0.25, cos(ang), 3.7).t - 0.25); c.position.set(b.x + sin(ang) * t, b.y + 0.75 + 0.25 * t, b.z + cos(ang) * t); c.lookAt(b.x, b.y + 0.7, b.z); c.fov = 48
  }
  let ang = 0, spin = Math.random() * 6
  const over = (s: CamoGame, c: THREE.PerspectiveCamera, dt: number) => { spin += dt * 0.06; const a = sin(spin * 1.7) * 0.45, M = W.map; c.position.set(sin(a) * M.H * 1.55, 21, cos(a) * M.H * 1.55 + 1); c.lookAt(0, 0, 0.8); c.fov = 52; void s }
  function watch(s: CamoGame, dt: number) { spec = 1; vm.visible = vp.visible = false; if (s.phase === 'show' || s.phase === 'over') { tour(s, dt); return } const l = [...s.b.map((b) => ({ n: s.who[b.i].name, x: b.x, y: b.y + 0.7, z: b.z })), ...s.h.map((h) => ({ n: s.who[h.i].name, x: h.x, y: h.y + 1.3, z: h.z }))]; if (!l.length) { over(s, cam, dt); return } const q = l[pad.next % l.length]; me.x = damp(me.x, q.x, 9, dt); me.y = damp(me.y, q.y, 9, dt); me.z = damp(me.z, q.z, 9, dt); touches(dt); orbit(me.x, me.y + 0.3, me.z, 3, dt); cam.fov = 58; set(eFocus, `<small>${tr('Đang xem')}</small><b>${esc(q.n)}</b>`) }

  // ---- Máy quay trên TV: phần lớn là toàn cảnh, có chuyện thì ghé sát
  const tv = new THREE.PerspectiveCamera(52, 1, 0.1, 400); let calm = 0, over1 = true, chase1 = -1, tvYaw = 0, tvAt = new THREE.Vector3()
  function director(s: CamoGame, dt: number) {
    if (s.phase === 'show') { tour(s, dt, tv); over1 = !s.rv.length; return } if (s.phase !== 'hunt') { over(s, tv, dt); over1 = true; heat = null; calm = 0; return }
    if (heat && (heat.t -= dt) > 0) { over1 = false; const p = heat; if (calm >= 0) { calm = -1; let bd = 0; for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2, t = W.ray(p.x, p.y + 0.3, p.z, sin(a), 0.4, cos(a), 4).t; if (t > bd + 0.1) { bd = t; ang = a } } } ang += dt * 0.3; const t = min(3.8, W.ray(p.x, p.y + 0.3, p.z, sin(ang), 0.4, cos(ang), 4.1).t - 0.3); tv.position.set(p.x + sin(ang) * t, p.y + 0.3 + 0.4 * t, p.z + cos(ang) * t); tv.lookAt(p.x, p.y + 0.1, p.z); tv.fov = 50; return } if (calm < 0) { calm = 0; heat = null; over1 = true }
    calm += dt; const cyc = calm % 19; if (cyc < 12) { over(s, tv, dt); over1 = true; return }
    if (over1 || !s.h.some((h) => h.i === chase1)) { chase1 = s.h[floor(calm / 19) % s.h.length]?.i ?? -1; const h = s.h.find((q) => q.i === chase1); if (h) { tvYaw = h.yaw; tvAt.set(0, -99, 0) } } over1 = false; const h = s.h.find((q) => q.i === chase1); if (!h) { over(s, tv, dt); over1 = true; return }
    tvYaw += wrapAngle(h.yaw - tvYaw) * (1 - exp(-4 * dt)); const a = tvYaw + PI + 0.3, t = min(3, W.ray(h.x, h.y + 1.6, h.z, sin(a), 0.2, cos(a), 3.3).t - 0.3); if (t < 1.7) { over(s, tv, dt); over1 = true; return } V.set(h.x + sin(a) * t, h.y + 1.6 + 0.2 * t, h.z + cos(a) * t); tv.position.copy(V); const L = new THREE.Vector3(h.x + sin(tvYaw) * 5, h.y + 1.1, h.z + cos(tvYaw) * 5); if (tvAt.y < -50) tvAt.copy(L); tvAt.lerp(L, 1 - exp(-7 * dt)); tv.lookAt(tvAt); tv.fov = 56
  }

  function hudDraw(s: CamoGame, dt: number) {
    const u = phone ? st.H / 27 : min(st.H / 38, st.W / 66), hunt = s.phase === 'hunt', show = s.phase === 'show' || s.phase === 'over', left = hunt ? s.left : max(0, s.hideT - s.t), alive = s.who.filter((w) => w.ro && !w.st), M = MAPS_AT(map); hud.style.fontSize = u.toFixed(2) + 'px'; eTop.style.display = show ? 'none' : ''; eTop.classList.toggle('low', (hunt && s.left <= CHASE) || (!hunt && left < 10))
    set(eTop.children[0], `${floor(left / 60)}:${String(floor(left % 60)).padStart(2, '0')}`); set(eTop.children[1], tr(hunt ? 'Còn {0} con tắc kè' : 'Đang trốn và tô màu', alive.length)); set(eTop.children[2], s.who.filter((w) => w.ro).map((w) => `<i class="${w.st ? 'out' : w.ok ? 'ok' : ''}" style="--c:${w.col}"></i>`).join(''))
    const hun = phone && H && !H.ro, K = 8, px = (x: number) => (x + M.W) * K, pz = (z: number) => (z + M.H) * K; mc.style.display = show || (phone && !hun) ? 'none' : ''
    if ((mapT -= dt) <= 0) { mapT = 0.07; mg.clearRect(0, 0, mc.width, mc.height); mg.drawImage(mini, 0, 0); const [bx, bz] = M.base; mg.fillStyle = '#5fc0ff'; mg.strokeStyle = '#1b1530'; mg.lineWidth = 3; mg.beginPath(); mg.arc(px(bx), pz(bz), 9, 0, 7); mg.fill(); mg.stroke(); for (const p of pings) { mg.strokeStyle = '#ffd23f'; mg.globalAlpha = min(1, p.t); mg.lineWidth = 3; mg.beginPath(); mg.arc(px(p.x), pz(p.z), 6 + (((2.6 - p.t) % 0.9) / 0.9) * 18, 0, 7); mg.stroke(); mg.globalAlpha = 1 } if (!phone && s.all) for (const b of s.sec ?? s.b) { mg.fillStyle = s.who[b.i].col; mg.beginPath(); mg.arc(px(b.x), pz(b.z), 8, 0, 7); mg.fill(); mg.stroke() } for (const h of s.h) { const o = own(h.i), r = 11; mg.save(); mg.translate(px(o ? me.x : h.x), pz(o ? me.z : h.z)); mg.rotate(-(o ? pad.yaw : h.yaw)); mg.fillStyle = o ? '#ffffff' : s.who[h.i].col; mg.strokeStyle = '#1b1530'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, r * 1.5); mg.lineTo(r, -r * 0.7); mg.lineTo(-r, -r * 0.7); mg.closePath(); mg.fill(); mg.stroke(); mg.restore() } }
    for (const f of feed) f.t -= dt; while (feed.length && feed[0].t <= 0) feed.shift(); set(eFeed, show ? '' : feed.map((f) => `<p>${f.h}</p>`).join('')); if ((bigT -= dt) <= 0) set(eBig, ''); if ((toastT -= dt) <= 0) set(eToast, ''); for (let i = pings.length; i--; ) if ((pings[i].t -= dt) <= 0) pings.splice(i, 1); wetT = max(0, wetT - dt * 0.8); eWet.style.opacity = String(wetT); xT -= dt; eX.style.opacity = xT > 0 ? '1' : '0'
    const n = ceil(left); if (!show && n !== tick) { tick = n; if (n <= 5 && n > 0) sfx(hunt ? 'tick' : 'beep', 0.5) }
    const v = s.phase === 'show' && s.rv.length ? s.rv[min(s.rv.length - 1, floor(s.t / 4))] : null
    if (s.phase === 'show') set(eBoard, `<b>${esc(tr(s.note))}</b>`); else if (s.phase === 'over') set(eBoard, `<b class="win">${esc(tr(s.note))}</b><div>${[...s.who].sort((a, b) => b.pts - a.pts).slice(0, 8).map((w) => `<p style="--c:${w.col}"><span>${esc(w.name)}</span><em>${w.pts}</em></p>`).join('')}</div>`); else if (!phone && s.phase === 'hide' && s.t < 7) set(eBoard, `<small>${tr('Hiệp {0}/{1}', s.rd, s.rds)}</small><b>${tr(M.name)}</b><p>${tr(s.mode === 'lay' ? 'Ai bị tóm sẽ thành thợ săn. Con cuối cùng ăn điểm lớn.' : s.mode === 'nguoc' ? 'Một con tắc kè, cả làng đi tìm.' : 'Tắc kè tô người cho giống tường. Thợ săn tranh thủ nhớ kỹ khung cảnh.')}</p>`); else set(eBoard, ''); eBoard.classList.toggle('on', !!last.get(eBoard)); eBoard.classList.toggle('show', s.phase === 'show')
    if (v) set(eFocus, `${nm(v.i)}<span>${tr('độ ẩn {0}%', max(0, v.m))}</span>`); else if (!phone) set(eFocus, s.phase === 'hide' ? `<span>${tr('{0}/{1} con đã chốt chỗ', alive.filter((w) => w.ok).length, alive.length)}</span>` : ''); else if (!H?.st || s.phase !== 'hunt') set(eFocus, '')
    if (!phone) { set(eSide, show ? '' : [...s.who].sort((a, b) => a.ro - b.ro || a.st - b.st || b.pts - a.pts).map((w) => { const h = s.h.find((q) => q.i === w.i); return `<p class="${w.st ? 'out' : ''}" style="--c:${w.col}"><b>${esc(w.name)}</b><span>${w.pts}</span>${h ? `<i>${'<u></u>'.repeat(h.am)}</i>` : `<small>${tr(w.st ? 'bị tóm' : s.phase === 'hide' ? (w.ok ? 'đang tô' : 'tìm chỗ') : 'đang ẩn')}</small>`}</p>` }).join('')); return }
    const live = H && !H.st && !show; eCross.style.display = hun && live && hunt ? '' : 'none'; eCross.classList.toggle('zoom', pad.zoom)
    set(eMe, !live ? '' : hun ? (hunt ? `<b class="${H.am < 3 ? 'low' : ''}">${'<u></u>'.repeat(H.am)}${'<u class="no"></u>'.repeat(max(0, GUN.tank - H.am))}</b>` : `<b>${tr('Đi quanh nhớ kỹ cảnh, sắp được tìm')}</b>`) : pad.tab !== 'ngo' ? '' : `<b>${tr(H.hp < HP ? 'Bị ướt rồi! Tìm chỗ khác nép' : me.on ? 'Đang bám tường: gạt cần để bò, bấm Buông để xuống' : pad.paint ? 'Sơn đã khóa, cứ đi và đổi dáng thoải mái' : 'Chọn dáng, tìm chỗ hợp, rồi bấm Tô')}</b>`)
    if (H && gN !== H.g[0]) { if (gN >= 0 && H.g[1]) toast(tr('+{0} điểm', H.g[1]), 1.3); gN = H.g[0] } set(eNear, live && !hun && hunt && H.near ? `<b class="n${H.near}">${tr(['', 'Thợ săn quanh đây', 'Thợ săn tới gần', 'Ngay sát bên!'][H.near])}</b>` : '')
    set(eEars, hun && live && hunt ? pings.map((p) => { const a = wrapAngle(atan2(p.x - me.x, p.z - me.z) - pad.yaw), d = hypot(p.x - me.x, p.z - me.z); return `<i style="rotate:${(-a).toFixed(1)}rad;opacity:${(clamp(1.25 - d / 26, 0.15, 1) * min(1, ceil(p.t * 5) / 5)).toFixed(2)};--w:${clamp(9 - d * 0.3, 3, 8).toFixed(1)}em"></i>` }).join('') : '')
    const l = pad.loupe; eLoupe.style.display = l ? '' : 'none'; if (l) { eLoupe.style.transform = `translate(${l.x}px,${l.y}px)`; eLoupe.style.setProperty('--c', '#' + l.c.toString(16).padStart(6, '0')) }
  }
  return {
    render(s, dt) {
      if (map < 0) build(s); S = s; H = phone ? pad.hud : null; time += dt; layout(s); pagesIn(s); if (!phone) { const mu = s.phase === 'show' || s.phase === 'over' ? 'happy' : s.phase === 'hide' ? 'garden' : s.left < CHASE ? 'tense' : 'works'; if (mu !== music) playMusic((music = mu)) }
      for (const m of men) { m.on = false; m.tag.visible = m.gun.visible = m.pail.visible = m.psh.visible = false }
      if (phone) { const h = s.h.find((q) => q.i === sid); if (sid < 0 || !H) { spec = 1; over(s, cam, dt) } else if (h && !H.ro) hunter(s, h, dt); else if (H.ro && !H.st) hider(s, dt); else watch(s, dt); const k = side > 0.02 && H?.ro && !H.st && !['show', 'over'].includes(s.phase) ? side : 0; if (k) cam.setViewOffset(st.W, st.H, st.W * 0.13 * k, 0, st.W, st.H); else cam.clearViewOffset() } else { director(s, dt); scene.roofs.visible = !over1 }
      read.read(s.ev, onEvent); for (const h of s.h) drawHunter(s, h, dt)
      // Lúc đang trốn: màn chính chỉ vẽ người trốn khi được phép lộ, điện thoại vẽ mình và đồng bọn
      const reveal = s.phase === 'show', v = reveal && s.rv.length ? s.rv[min(s.rv.length - 1, floor(s.t / 4))] : null
      if (phone && H?.ro && !H.st && !reveal && s.phase !== 'over') { drawGuest(s, { i: sid, x: me.x, y: bodyY, z: me.z, yaw: pad.face, ps: pad.ps, lk: still > 0.15 ? 1 : 0, mv: speedOf(me), hp: H.hp, on: me.on ? 1 : 0 }, dt, pad.paint, false, H.dash); if (camD < 0.95) men[sid].p.root.visible = false }
      if (phone && H?.ro && s.phase === 'hide') for (const m of H.mates as number[][]) drawGuest(s, { i: m[0], x: m[1], y: m[2], z: m[3], yaw: m[4], ps: m[5], lk: m[6], mv: m[7], hp: 2, on: m[8] }, dt, '', !pad.lock)
      if (!phone && s.sec && s.all) for (const b of s.sec) drawGuest(s, b, dt, s.pa?.[b.i] ?? '', true)
      if (s.phase !== 'hide') for (const b of s.b) { if (phone && b.i === sid && men[sid].on) continue; const text = s.pa?.[b.i] ?? (phone && b.i === sid && pad.paint ? pad.paint : paints[b.i]) ?? ''; drawGuest(s, b, dt, text, (s.all === 1 && !phone && s.phase === 'hunt') || (phone && !!H?.st && s.phase === 'hunt') , b.hp < HP && !b.lk); if (v?.i === b.i) men[b.i].p.paint(text, ceil((text.length / DAB) * clamp((replay - 0.5) / 2.1, 0, 1))) }
      for (const m of men) if (!m.on) m.root.visible = m.sh.visible = m.p.root.visible = false; else if (m.p.root.visible && s.h.some((h) => men[h.i] === m)) m.p.root.visible = false; for (const b of men) if (b.root.visible && !s.h.some((h) => men[h.i] === b)) b.root.visible = b.sh.visible = false
      if (phone && H?.ro && !H.st && !reveal) measure(dt); pad.act = !!(phone && H?.ro)
      jets.forEach((j) => { j.t += dt; if (j.t * 30 > j.l && j.w) { j.w = false; V.copy(j.a).addScaledVector(j.d, j.l); drops(V.x, V.y, V.z, 8, 1.8); sfx('drop', clamp(0.6 - V.distanceTo(eye()) / 30, 0, 0.4)) } }); while (jets.length && !jets[0].w) jets.shift(); for (let i = 0; i < 24; i++) { const j = jets[i]; if (j?.w) { O.position.copy(j.a).addScaledVector(j.d, j.t * 30); O.quaternion.setFromUnitVectors(ZF, j.d); O.scale.set(1, 1, 4) } else O.scale.setScalar(0); O.updateMatrix(); jet.setMatrixAt(i, O.matrix) } jet.instanceMatrix.needsUpdate = true
      scene.update(time); P.update(time, dt); fx.update(dt); if (phone && (shadowT -= dt) <= 0) { const k = men.filter((m) => m.p.root.visible).map((m) => m.p.root.position.toArray().map((q) => q.toFixed(1)) + m.p.root.rotation.y.toFixed(1)).join() + pad.ps + seed; if (k !== shadowKey) { shadowKey = k; shadowT = 0.2; st.renderer.shadowMap.needsUpdate = true } }
      hudDraw(s, dt); st.render([phone ? cam : tv], [{ x: 0, y: 0, w: st.W, h: st.H }], dt)
      if (phone && (vm.visible || vp.visible)) { const r = st.renderer; vs.environment = sc.environment; vs.environmentIntensity = 0.5; vc.aspect = cam.aspect; vc.updateProjectionMatrix(); r.autoClear = false; r.clearDepth(); r.render(vs, vc); r.autoClear = true }
    },
    resize() { st.resize() },
    dispose() { pad.sp = -1; pad.fresh = -1; pad.hud = null; judge?.dispose(); for (const m of men) m.p.dispose(); P?.dispose(); st.dispose() },
  }
}
