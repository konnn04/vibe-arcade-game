import { say } from '@arcade/sdk/speech'
import { veiled } from './bombs'
import { Clouds } from './clouds'
import { clamp, damp, EventReader, tr, wrapAngle, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, canvasTex, furOf, Hero, label, mesh, paint, Particles, POSES, Stage, tint, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { Director } from './director'
import { GUNICON } from './icons'
import { GUNS, TOAD } from './kit'
import { XHAIR, pad } from './look'
import { parts } from './models'
import { Notice } from '@arcade/sdk/notice'
import { buildWorld, mapTex } from './scenery'
import { slain } from './slain'
import { eyeOf, type FpsGame, type Man } from './sim'
import { legs, stride } from './move'
import { MAPS, mapNo, worldOf, type Body } from './world'

const { sin, cos, max, min, abs, hypot, PI, exp } = Math, ZF = new THREE.Vector3(0, 0, 1)
/** Tay trái đỡ ở đâu trên từng khẩu. */
const HOLD = [0.24, 0.36, 0.36, 0.36, 0.3, 0.03, 0.18, 0.36, 0.2, 0.31, 0.03, 0.17, 0.36, 0.3, 0.42, 0.16, 0.31, 0.33], TIP = [0.42, 0.72, 0.65, 1, 0.76, 0.24, 0.42, 0.79, 0.45, 0.53, 0.36, 0.38, 0.81, 0.47, 1.13, 0.74, 0.66, 0.62]
const ICON = ['M2 8h16v3h-5l-1 5H9l-1-4H2zM10 3h4v5h-4z', 'M0 8h24v2h-7l-1 5h-3l-1-4H6l-4 3H0z', 'M0 8h24v3H12l-3 2-6 3H0z', 'M0 9h24v1.500H14l-1 4h-3l-1-3H5l-3 3H0zM8 5h8v2H8z', 'M0 8h24v3h-6l-1 1a4 4 0 1 1-8 0l-1-1H4l-2 3H0z', 'M5 7h14v4h-8l-1 6H6z', 'M1 7h18l4-2v9l-4-2h-6l-1 4H9l-1-4H1z', 'M0 9h24v2H14l-1 5h-3l-1-4H6v1H1zM9 6h7v2H9z', 'M1 7h18v2h5v2h-5l-2 2h-4l-1 4H9l-1-4H5v4H2z', 'M0 8h24v3H14a4 4 0 1 1-7 1L3 14H0z', 'M2 7h22v3H11l-1 2H7l-2 5H1l2-7z']
const gunIco = (w: number) => (w === -3 ? '<svg viewBox="0 0 24 20"><path d="M12 0c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-10z"/></svg>' : w === -2 ? '<svg viewBox="0 0 24 20"><circle cx="12" cy="12" r="6"/><path d="M10 2h5v4h-5z"/></svg>' : w < 0 ? '<svg viewBox="0 0 24 20"><path d="M5 3l14 14M19 3L5 17" stroke="currentColor" stroke-width="3"/></svg>' : ICON[w] ? `<svg viewBox="0 0 24 20"><path d="${ICON[w]}"/></svg>` : `<svg viewBox="0 -1 24 20"><path d="${GUNICON[w]}"/></svg>`)
const gunSnd = (w: number) => (GUNS[w].snd === 'bow' ? 'cork' : GUNS[w].snd)

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<FpsGame> {
  const mapScale = 5
  const phone = ctx.mode === 'phone', st = new Stage(el, { maxDpr: phone ? 1.5 : 1.5 }), sc = st.scene; let map = -1, scene: ReturnType<typeof buildWorld>, W = worldOf(0), dir: Director | null = null, mini: HTMLCanvasElement
  st.fit = 1.6
  const fx = new Particles(phone ? 500 : 900), read = new EventReader(), men: { h: Hero; root: THREE.Group; gun: THREE.Group; g: THREE.Mesh; w: number; tag: THREE.Sprite; run: number; dead: number; y: number; kick: number; seen: number; pop: boolean; sh: THREE.Mesh; tm: number; ok: boolean; lie: number; low: number }[] = []
  // Vệt sơn, tia sơn, bom sơn: mỗi loại một lần vẽ
  const CAP = phone ? 150 : 260, splT = canvasTex(128, 128, (g) => { g.fillStyle = '#fff'; const b = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }; b(64, 64, 26); for (let i = 0; i < 15; i++) { const a = i * 0.419 + Math.random() * 0.3, r = 27 + Math.random() * 28; b(64 + cos(a) * r * 0.62, 64 + sin(a) * r * 0.62, 6 + Math.random() * 7); b(64 + cos(a) * r, 64 + sin(a) * r, 2 + Math.random() * 4) } })
  const spl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: splT, transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaTest: 0.02 }), CAP); spl.count = 0; spl.frustumCulled = false; spl.renderOrder = 2; let sn = 0; sc.add(spl, fx.points)
  const O = new THREE.Object3D(), C = new THREE.Color(), splat = (x: number, y: number, z: number, normal: number[], col: string, s: number) => { const N = new THREE.Vector3(...normal).normalize(); O.position.set(x, y, z).addScaledVector(N, 0.02); O.quaternion.setFromUnitVectors(ZF, N); O.rotateZ(Math.random() * 6.28); O.scale.set(s, s * (0.8 + Math.random() * 0.4), 1); O.updateMatrix(); spl.setMatrixAt(sn, O.matrix); spl.setColorAt(sn, C.set(col)); sn = (sn + 1) % CAP; spl.count = max(spl.count, sn || CAP); spl.instanceMatrix.needsUpdate = true; if (spl.instanceColor) spl.instanceColor.needsUpdate = true }
  const TR = 40, tra = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 }), TR), shots: { a: THREE.Vector3; d: THREE.Vector3; l: number; t: number; c: string }[] = []; tra.frustumCulled = false; sc.add(tra); for (let i = 0; i < TR; i++) tra.setColorAt(i, C.set('#fff'))
  const vest = (c: string) => new Builder().cyl(0.225, 0.262, 0.3, c, [0, 0.17, 0], [0, 0, 0], 18).box(0.1, 0.05, 0.03, '#fff4dc', [0, 0.23, 0.235]).box(0.24, 0.24, 0.1, '#3b3a49', [0, 0.18, -0.26]).cyl(0.05, 0.05, 0.25, c, [0, 0.19, -0.33], [0, 0, 0], 12).build(), vestM = paint({ roughness: 0.6 })
  const nade = Array.from({ length: 8 }, () => { const m = mesh(parts.nade, paint(), !phone); m.visible = false; sc.add(m); return m }), itemM: THREE.Object3D[] = [], gunGeo = new Map<string, THREE.BufferGeometry>(), gunOf = (w: number, c: string) => { const k = w + c; let g = gunGeo.get(k); if (!g) gunGeo.set(k, (g = tint(parts[GUNS[w].geo], c))); return g }, gunM = paint({ roughness: 0.42, metalness: 0.12 })
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.5, 40, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, map: canvasTex(4, 64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, '#fff'); g.fillStyle = r; g.fillRect(0, 0, 4, 64) }) })); ring.visible = false; ring.renderOrder = 3; sc.add(ring)
  const siteRings: (typeof ring)[] = []
  let canister: THREE.Mesh | undefined, watching = -1, beepIn = 0, plantNotice = 0
  function buildSites() {
    for (const [i, p] of W.map.sites.entries()) {
      const color = i ? '#6effdf' : '#ffcf42'
      const zone = ring.clone(); zone.material = ring.material.clone(); zone.material.color.set(color)
      zone.position.set(p.x, p.y + 0.74, p.z); zone.scale.set(p.r, 1, p.r)
      const disk = new THREE.Mesh(new THREE.RingGeometry(p.r - 0.13, p.r, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color }))
      disk.position.set(p.x, p.y + 0.025, p.z)
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, g => {
        g.fillStyle = '#281f38'; g.strokeStyle = color; g.lineWidth = 8
        g.beginPath(); g.arc(64, 64, 56, 0, 2 * PI); g.fill(); g.stroke()
        g.font = '900 82px sans-serif'; g.fillStyle = color; g.textAlign = 'center'; g.fillText('AB'[i], 64, 93)
      }), sizeAttenuation: false, depthWrite: false }))
      sign.position.set(p.x, p.y + 2.65, p.z); sign.scale.setScalar(phone ? 0.084 : 0.072)
      sc.add(zone, disk, sign); siteRings.push(zone)
    }
    const model = new Builder().cyl(0.28, 0.28, 0.45, '#ffca32', [0, 0.25, 0])
      .cyl(0.31, 0.31, 0.07, '#312842', [0, 0.48, 0]).cyl(0.29, 0.29, 0.06, '#312842', [0, 0.05, 0])
      .ball(0.13, '#ff472e', [0, 0.52, 0]).build()
    canister = mesh(model, paint(), false); sc.add(canister)
  }
  // ---- Súng trước mặt trên điện thoại, vẽ lượt hai để không đâm vào tường
  const vs = new THREE.Scene(), vc = new THREE.PerspectiveCamera(48, 1, 0.02, 6), cam = new THREE.PerspectiveCamera(60, 1, 0.06, 1200); let vm: THREE.Group | null = null, vw = -1, raise = 1, kick = 0, bob = 0, ads = 0, swX = 0, swY = 0, relA = 0
  if (phone) { vs.add(new THREE.HemisphereLight('#dfe8ff', '#8a7060', 1.5)); const d = new THREE.DirectionalLight('#fff0d8', 2.3); d.position.set(-1, 2, 1.5); vs.add(d) }
  const limb = (b: Builder, p: number[], q: number[], r1: number, r2: number, c: THREE.ColorRepresentation) => { const a = new THREE.Vector3(...(p as [number, number, number])), e = new THREE.Vector3(...(q as [number, number, number])), d = e.clone().sub(a), l = d.length(), u = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), m = a.add(e).multiplyScalar(0.5); b.cyl(r2, r1, l, c, [m.x, m.y, m.z], [u.x, u.y, u.z], 14) }
  // Khi ngắm, cả khẩu súng phải nằm dưới tâm một khoảng: hạ súng theo đỉnh nào che cao nhất nhìn từ mắt
  const sights = new Map<number, number>(), sightOf = (w: number) => { let h = sights.get(w); if (h === undefined) { const p = parts[GUNS[w].geo].getAttribute('position'); h = 0; for (let i = 0; i < p.count; i++) { const d = 0.46 + p.getZ(i); if (d > 0.08) h = max(h, p.getY(i) + d * 0.05) } sights.set(w, h) } return h }
  /** Chụp từng khẩu cho bảng chọn trên tay cầm. */
  const snapGuns = (col: string) => {
    const W2 = 288, H2 = 144, r = st.renderer, rt = new THREE.WebGLRenderTarget(W2, H2, { samples: 4 }), px = new Uint8Array(W2 * H2 * 4), cv = document.createElement('canvas'), g = cv.getContext('2d')!, img = g.createImageData(W2, H2), old = r.getClearAlpha(), box = new THREE.Box3(), c = new THREE.Vector3(), z = new THREE.Vector3(); cv.width = W2; cv.height = H2
    const s2 = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 2.6); sun.position.set(-3, 4, 1); s2.add(new THREE.HemisphereLight('#fff', '#9a8a90', 2.2), sun); r.setClearAlpha(0)
    pad.pics = GUNS.map((_, w) => { const m = new THREE.Mesh(gunOf(w, col), gunM); s2.add(m); m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox!); box.getCenter(c); box.getSize(z); const h = max(z.y / 2, z.z / 4) * 1.08, cm = new THREE.OrthographicCamera(-h * 2, h * 2, h, -h, 0.01, 10); cm.position.set(c.x - 3, c.y + 0.25, c.z); cm.lookAt(c); r.setRenderTarget(rt); r.clear(); r.render(s2, cm); r.readRenderTargetPixels(rt, 0, 0, W2, H2, px); s2.remove(m)
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const a = (y * W2 + x) * 4, b = ((H2 - 1 - y) * W2 + x) * 4, k = px[a + 3] / 255; for (let j = 0; j < 3; j++) img.data[b + j] = k ? 255 * min(1, px[a + j] / 255 / k) ** 0.4545 : 0; img.data[b + 3] = px[a + 3] }
      g.putImageData(img, 0, 0); return cv.toDataURL() })
    r.setRenderTarget(null); r.setClearAlpha(old); rt.dispose()
  }
  const setVm = (w: number, me: Man) => { if (vm) { vs.remove(vm); vm.children.forEach((c) => (c as THREE.Mesh).userData.own && (c as THREE.Mesh).geometry.dispose()) } vw = w; raise = 1; vm = new THREE.Group(); vm.add(mesh(gunOf(w, me.col), gunM, false)); const { fur, cloth } = furOf(me.col), b = new Builder(), z = HOLD[w], two = w === 5 || w === 10
    b.ball(0.05, fur, [0, -0.055, -0.03], [0.85, 1.15, 1]).ball(0.022, fur, [0.03, -0.04, 0.03]); limb(b, [0, -0.07, -0.05], [-0.1, -0.2, -0.28], 0.042, 0.055, fur); limb(b, [-0.09, -0.185, -0.25], [-0.2, -0.33, -0.55], 0.066, 0.085, cloth)
    if (two) { b.ball(0.05, fur, [0.03, -0.08, -0.01], [1, 1, 1]); limb(b, [0.04, -0.09, -0.03], [0.15, -0.22, -0.26], 0.042, 0.055, fur); limb(b, [0.14, -0.2, -0.23], [0.27, -0.34, -0.5], 0.066, 0.085, cloth) } else { b.ball(0.052, fur, [0.012, -0.012, z], [1, 0.8, 1.15]); for (const k of [-0.03, 0, 0.03]) b.ball(0.02, fur, [-0.034, 0.02, z + k]); limb(b, [0.03, -0.03, z - 0.02], [0.17, -0.17, z - 0.28], 0.042, 0.055, fur); limb(b, [0.155, -0.155, z - 0.25], [0.32, -0.34, z - 0.55], 0.066, 0.088, cloth) }
    const h = mesh(b.build(), paint({ roughness: 0.85 }), false); h.userData.own = true; vm.add(h); vm.rotation.order = 'YXZ'; vs.add(vm) }
  // ---- Bảng hiện
  const hud = st.hud; hud.classList.add('f-hud', phone ? 'pad' : 'tv'); const E = <T extends HTMLElement = HTMLElement>(q: string) => hud.querySelector(q) as T
  hud.innerHTML = `<div class="f-fog"></div><div class="f-hurt"></div><div class="f-goo"></div><div class="f-scope"></div><div class="f-cross"><i></i><i></i><i></i><i></i><u></u></div><div class="f-x"></div><div class="f-arrow"></div><div class="f-who"></div><div class="f-top"><div class="f-a"><small></small><b></b></div><div class="f-mid"><b></b><small></small></div><div class="f-b"><b></b><small></small></div></div><canvas class="f-map"></canvas><div class="f-bomb"></div><div class="f-feed"></div><div class="f-mark"><b></b><small></small></div><div class="f-side l"></div><div class="f-side r"></div><div class="f-focus"></div><div class="f-board"></div>`
  const mc = E<HTMLCanvasElement>('.f-map'), mg = mc.getContext('2d')!, eCross = E('.f-cross'), eX = E('.f-x'), eHurt = E('.f-hurt'), eFog = E('.f-fog'), eGoo = E('.f-goo'), eScope = E('.f-scope'), eArrow = E('.f-arrow'), eWho = E('.f-who'), eFeed = E('.f-feed'), eMark = E('.f-mark'), eFocus = E('.f-focus'), eBoard = E('.f-board')
  hud.style.setProperty('--sp', `url(${(splT.image as HTMLCanvasElement).toDataURL()})`); const last = new Map<Element, string>(), set = (e: Element, h: string) => { if (last.get(e) !== h) { last.set(e, h); e.innerHTML = h } }, esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const feed: { h: string; t: number }[] = []; let hurt = 0, xT = 0, xK = false, arrow = 0, arrowT = 0, from = -1, me: Man | undefined, S: FpsGame, time = 0, sid = -1, bodyY = 0, cdLocal = 0, bn = 0, hot = 0, killer = -1, deadT = 0, beat = 0, wasPhase = '', music = '', stepT = 0
  const notices = new Notice(hud, phone), ks = slain(hud)
  const big = (h: string, t = 1.8) => notices.big(h, undefined, { tone: 'gold', ms: t * 1000 })
  const toast = (h: string, t = 2) => notices.toast(h, { ms: t * 1000 })
  const body: Body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gr: true, h: 1.7 }, trail: [number, number, number, number][] = []; let lj = 0, foot = legs(), runK = 0, slK = 0, rev = 0
  const colOf = (i: number) => S.m[i]?.col ?? '#ffffff', nameOf = (i: number) => `<b style="color:${colOf(i)}">${esc(S.m[i]?.name ?? '')}</b>`
  const near = (x: number, y: number, z: number) => { const c = phone ? cam.position : dir!.cam.position; return 1 / (1 + (hypot(x - c.x, y - c.y, z - c.z) / (phone ? 9 : 14)) ** 2) }
  const tip = (m: Man, own: boolean) => { const p = m.pitch, y = m.yaw, f = own ? 0.75 : 0.45 + TIP[m.w] * 0.8, h = own ? (ads > 0.5 ? 0.07 : 0.13) : 0.42, r = own ? 0.16 * (1 - ads) : 0.13; return new THREE.Vector3(m.x + sin(y) * cos(p) * f - cos(y) * r, m.y + eyeOf(m) - h + sin(p) * f, m.z + cos(y) * cos(p) * f + sin(y) * r) }
  const flash = (v: THREE.Vector3, c: string, w: number) => { fx.emit({ x: v.x, y: v.y, z: v.z, n: w === 2 ? 9 : 3, spread: 1.6, color: c, size: 0.16, life: 0.16, glow: 0.25, drag: 5 }); fx.emit({ x: v.x, y: v.y, z: v.z, n: 1, color: '#fff2c8', size: w === 2 ? 0.6 : 0.36, life: 0.06, glow: 1 }) }
  const mine = () => { if (!me) return; const g = GUNS[me.w]; pad.n++; kick = min(1.6, kick + (g.kick > 0.03 ? 1.3 : 0.55)); hot = min(0.06, hot + g.grow); const k = g.kick * (ads > 0.5 ? 0.8 : 1); pad.pitch = clamp(pad.pitch + k, -1.4, 1.4); pad.yaw = wrapAngle(pad.yaw + (Math.random() - 0.5) * k * 0.8); sfx(gunSnd(me.w), g.hush ? 0.5 : 0.85) }
  const clouds = new Clouds(sc, fx, [tint(parts.molo, '#d8452e'), tint(parts.fog, '#5a8f6a')], 1, phone)
  function onEvent(e: GameEvent) {
    if (e.k === 'burst') clouds.burst(e.b, e.x!, e.y!, e.z!, min(1, near(e.x!, e.y!, e.z!) * 1.6))
    dir?.event(e, S); const m = S.m[e.a ?? -1], isMe = (i?: number) => !!me && i === me.i
    if (e.k === 'plant') { say('planted'); beepIn = 0; plantNotice = time + 2.5 }
    if (e.k === 'drop' && (!me || me.t === S.bomb?.attack)) toast(tr('Bom rơi'))
    if (e.k === 'carry' && isMe(e.a)) toast(tr('Đã nhặt bom'))
    if (e.k === 'defuse' || e.k === 'detonate' || e.k === 'timeout') {
      toast(tr(e.k === 'defuse' ? 'Đã gỡ bom!' : e.k === 'detonate' ? 'Bom sơn đã nổ!' : 'Hết giờ đặt bom'), 2.5)
      if (e.k === 'defuse') sfx('ok', 0.85)
      say(e.k === 'defuse' ? 'defused' : e.k === 'detonate' ? 'detonated' : 'timeout')
    }
    if (e.k === 'shot') { const q = S.m[e.x!]; if (!q) return; const o = men[q.i], own = isMe(q.i), w = e.a as number, b = e.b as number[]; if (o) { o.kick = 1; o.tm = time } const p = own ? tip({ ...me!, x: body.x, y: bodyY, z: body.z, yaw: pad.yaw, pitch: pad.pitch }, true) : tip(q, false); flash(p, q.col, w); if (!own) { sfx(gunSnd(w), near(q.x, q.y, q.z) * (GUNS[w].hush ? 0.3 : 1.1)) } else if (w === TOAD) mine()
      for (let i = 0; i + 6 < b.length; i += 7) { const E2 = new THREE.Vector3(b[i], b[i + 1], b[i + 2]), d = E2.clone().sub(p), l = d.length(); if (l > 0.5) { shots.push({ a: p, d: d.normalize(), l, t: 0, c: q.col }); if (shots.length > TR) shots.shift() } if (b[i + 3] < 6 && b[i + 3] >= 0) { splat(b[i], b[i + 1], b[i + 2], b.slice(i + 4, i + 7), q.col, GUNS[w].scope ? 0.6 : 0.24 + Math.random() * 0.16); fx.emit({ x: b[i], y: b[i + 1], z: b[i + 2], n: 3, spread: 2, vy: 1, color: q.col, size: 0.1, life: 0.35, gravity: 9 }) } else if (b[i + 3] === 9) fx.emit({ x: b[i], y: b[i + 1], z: b[i + 2], n: 7, spread: 2.6, vy: 1.2, color: q.col, size: 0.15, life: 0.45, gravity: 9 }) } }
    if (e.k === 'hit') { const o = men[e.y!]; if (o) o.seen = time; if (isMe(e.x) && e.y !== e.x) { xT = 0.22; xK = false; sfx('splat', 0.5); if (e.b) sfx('tick', 0.8); const q = S.m[e.y!]; if (q) pop(q, String(e.a), !!e.b) } if (isMe(e.y)) { hurt = min(1, hurt + 0.25 + e.a / 90); from = e.x!; arrowT = 1.6; const c = colOf(e.x!); eGoo.innerHTML += `<i style="left:${8 + Math.random() * 84}%;top:${8 + Math.random() * 78}%;--s:${(5 + Math.random() * 5 + e.a / 8).toFixed(1)}em;--c:${c};--r:${Math.random() * 360 | 0}deg"></i>`; while (eGoo.children.length > 9) eGoo.firstElementChild!.remove(); sfx('splat', 0.9); sfx('hurt', 0.45) } }
    if (e.k === 'kill') { const o = men[e.y!], v = S.m[e.y!]; if (o && v) { fx.emit({ x: v.x, y: v.y + 1, z: v.z, n: 26, spread: 4.5, vy: 2.5, color: colOf(e.x!), size: 0.26, life: 0.8, gravity: 11 }); o.dead = 0.001; o.pop = false; for (let i = 0; i < 3; i++) splat(v.x + Math.random() * 1.6 - 0.8, max(-1.4, W.floor(v.x, v.y + 0.2, v.z)), v.z + Math.random() * 1.6 - 0.8, [0, 1, 0], colOf(e.x!), 0.8 + Math.random() * 0.8) } feed.push({ h: `${e.x === e.y ? '' : nameOf(e.x!)}${gunIco(e.a)}${e.b ? '<em>◎</em>' : ''}${nameOf(e.y!)}`, t: 5 }); if (feed.length > (phone ? 2 : 5)) feed.shift(); if (isMe(e.x) && e.x !== e.y) { xT = 0.4; xK = true; ks.kill(S.m[e.y!].name, colOf(e.y!), { head: !!e.b }) } if (isMe(e.y)) { killer = e.x!; how = e.a; deadT = 0; faceA = null; eGoo.innerHTML = ''; sfx('down', 0.7) } if (!phone) sfx('splat', near(v?.x ?? 0, v?.y ?? 0, v?.z ?? 0)) }
    if (e.k === 'multi' && m && (!phone || isMe(e.a))) { const t = ['', '', 'Hạ đôi!', 'Hạ ba!', 'Hạ bốn!'][e.b] ?? 'Không ai cản nổi!'; phone ? big(tr(t), 1.4) : toast(`${m.name} ${tr(t)}`, 2.4); sfx('win', 0.35); say(['', '', 'double', 'triple', 'quad'][e.b as number] ?? 'rampage') }
    if (e.k === 'boom') { const c = colOf(e.a), v = near(e.x!, e.y!, e.z!); fx.emit({ x: e.x!, y: e.y!, z: e.z!, n: 34, spread: 9, vy: 3, color: c, size: 0.42, life: 0.7, gravity: 12, drag: 1.5 }); fx.emit({ x: e.x!, y: e.y!, z: e.z!, n: 4, spread: 3, vy: 2, color: '#ffe0a0', size: 0.6, grow: 1, life: 0.22, drag: 3 }); const f = W.floor(e.x!, e.y! + 0.3, e.z!); splat(e.x!, f, e.z!, [0, 1, 0], c, 4.4); for (let i = 0; i < 8; i++) { const a = i * 0.785, h = W.ray(e.x!, e.y! + 0.3, e.z!, sin(a), 0.1, cos(a), e.b); if (h.n >= 0 && h.n !== 2) splat(e.x! + sin(a) * h.t, e.y! + 0.3 + h.t * 0.1, e.z! + cos(a) * h.t, [h.nx, h.ny, h.nz], c, 1.4) } sfx('boom', min(1, v * 1.8)); sfx('splat', v); if (phone) kick += v * 1.5 }
    if (e.k === 'jump' && m) sfx('jump', near(m.x, m.y, m.z) * 0.5); if (e.k === 'land' && m) sfx('land', near(m.x, m.y, m.z) * 0.6); if (e.k === 'bounce') sfx('metal', near(e.x!, e.y!, e.z!) * 0.4); if (e.k === 'load' && m) sfx(e.b === 2 ? 'insert' : 'mag', isMe(e.a) ? 0.8 : near(m.x, m.y, m.z) * 0.4); if (e.k === 'swap' && isMe(e.a)) sfx('lock', 0.6); if (e.k === 'toss' && m) sfx('launch', near(m.x, m.y, m.z) * 0.4)
    if (e.k === 'pick' && m) { if (isMe(e.a)) { toast(tr({ med: 'Hồi máu', nade: 'Thêm bom sơn, bom lửa, bom khói', coc: 'Nhặt được Cóc Tía!' }[e.b as 'med'] ?? '')); sfx(e.b === 'med' ? 'heal' : 'pickup', 0.8) } else if (!phone) sfx('item', near(m.x, m.y, m.z) * 0.5) }
    if (e.k === 'rich') { big(tr('Kho súng xịn đã mở!'), 2.2); sfx('bell', 0.6); sfx('go', 0.4) } if (e.k === 'slide' && m) sfx('land', (isMe(e.a) ? 0.5 : near(m.x, m.y, m.z)) * 0.8)
    if (e.k === 'toad') { toast(tr('Cóc Tía đã có ở giữa sân')); sfx('bell', 0.4) } if (e.k === 'go') { big(tr(me && S.bomb?.carrier === me.i ? 'Bạn giữ bom' : 'Bắn!'), 1.1); sfx('go', 0.6); say('go') } if (e.k === 'move') { toast(tr('Vòng chiếm đã đổi chỗ!'), 2.6); sfx('wave', 0.4); say('moved') } if (e.k === 'zone' && e.a < 2) sfx('beep', 0.4)
    if (e.k === 'spawn' && m) { const o = men[m.i]; if (o) { o.dead = 0 } fx.emit({ x: m.x, y: m.y + 0.8, z: m.z, n: 10, spread: 2, color: m.col, size: 0.25, life: 0.5, glow: 0.4 }) }
    if (e.k === 'over') { sfx(me ? ((S.mode === 'ffa' ? e.a === me.i : e.a === me.t) ? 'win' : 'lose') : 'win', 0.9); say(!me || (S.mode === 'ffa' ? e.a === me.i : e.a === me.t) ? 'victory' : 'defeat'); sfx('clap', 0.6) }
  }
  const V = new THREE.Vector3(), pops: { e: HTMLElement; p: THREE.Vector3; t: number }[] = []
  const pop = (m: Man, t: string, head: boolean) => { const e = document.createElement('div'); e.className = 'f-dmg' + (head ? ' head' : ''); e.textContent = t; hud.append(e); pops.push({ e, p: new THREE.Vector3(m.x + (Math.random() - 0.5) * 0.5, m.y + 1.9, m.z), t: 0 }) }
  const project = (p: THREE.Vector3, c: THREE.Camera) => { V.copy(p).project(c); return V.z < 1 }
  function build(s: FpsGame) {
    map = mapNo(s.map); W = worldOf(map); scene = buildWorld(st, MAPS[map], phone); mini = mapTex(MAPS[map], mapScale); mc.width = mini.width; mc.height = mini.height; if (!phone) dir = new Director(W)
    if (s.bomb) buildSites()
    for (const it of MAPS[map].item) { const g = new THREE.Group(), o = it.k === 'coc' ? mesh(gunOf(TOAD, '#ffb61e'), gunM, false) : mesh(it.k === 'med' ? parts.med : tint(parts.nade, '#ffb61e'), paint(), false); o.scale.setScalar(it.k === 'coc' ? 1.5 : it.k === 'nade' ? 2.2 : 1.15); g.add(o); const r = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.52, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: it.k === 'med' ? '#5dffa0' : '#ffd23f', transparent: true, opacity: 0.7, depthWrite: false })); r.position.y = -0.52; g.add(r); g.position.set(it.x, it.y + 0.55, it.z); sc.add(g); itemM.push(g) }
    for (const m of s.m) { const h = new Hero(m.slot, m.col, { shadow: true }), gun = new THREE.Group(), g = mesh(gunOf(m.w, m.col), gunM), tag = label(m.name, m.col, 0.52), sh = blobShadow(0.55), root = new THREE.Group(); gun.position.set(-0.15, 0.97, 0.3); g.scale.setScalar(1.05); gun.add(g); root.add(h.root, gun, tag); h.body.add(mesh(vest(m.col), vestM)); tag.position.y = 2.2; h.root.rotation.order = 'YXZ'; sc.add(root, sh); men.push({ h, root, gun, g, w: m.w, tag, run: 0, dead: m.st ? 9 : 0, y: m.y, kick: 0, seen: -9, pop: !!m.st, sh, tm: -9, ok: false, lie: 0, low: 0 }) }
    if (phone) for (const id of [ctx.focus]) sid = s.m.findIndex((m) => m.id === id)
  }
  function drawMen(s: FpsGame, dt: number) {
    for (const m of s.m) {
      const o = men[m.i]; if (!o) continue; const own = (phone ? m.i === sid || m.i === watching : m.i === dir!.eye) && !m.st; o.kick = max(0, o.kick - dt * 7); o.root.position.set(m.x, m.y, m.z)
      if (o.w !== m.w) { o.w = m.w; o.g.geometry = gunOf(m.w, m.col) }
      if (m.st) { o.dead += dt; const k = min(1, o.dead / 0.35), g = max(0, (o.dead - 1.1) / 0.35); o.gun.visible = false; o.tag.visible = false; o.sh.visible = false; o.h.root.visible = o.root.visible = g < 1; o.h.root.rotation.set(-1.45 * k * k, m.yaw, 0); o.h.root.position.y = 0.18 * k + sin(k * PI) * 0.35; o.h.root.scale.setScalar(max(0.01, 1 - g)); o.h.pose(k < 1 ? 'flail' : 'limp', time, dt); o.h.flash(colOf(killer >= 0 && m.i === sid ? killer : m.i), 0); if (g >= 1 && !o.pop) { o.pop = true; fx.emit({ x: m.x, y: m.y + 0.4, z: m.z, n: 14, spread: 3, vy: 2, color: m.col, size: 0.3, life: 0.5, gravity: 3 }) } continue }
      o.dead = 0; o.pop = false; o.root.visible = !own; o.sh.visible = !own; if (own) continue; o.gun.visible = o.h.root.visible = true
      const f = W.floor(m.x, m.y + 0.2, m.z); o.sh.position.set(m.x, f + 0.02, m.z); const k = min(1, m.mv / 5.5), P: Pose = m.gr ? POSES.run((o.run += m.mv * dt * 2.5), k * 0.85) : POSES.jump(), lie = m.cr === 2, slide = m.mo === 2, dash = m.mo === 1, cr = m.cr === 1 && !slide, aim = m.pitch, wob = cr ? POSES.crouch() : null
      const pose: Pose = { b: [(wob?.b?.[0] ?? P.b![0] * 0.5) - aim * 0.25, 0, m.ln * 0.36, wob ? -0.17 : P.b![3]], h: [-aim * 0.55 - (wob ? 0.35 : 0.04), 0, 0], r: [-1.12 - aim * 0.75 + (wob ? 0.3 : 0), 0.05, -0.62], l: [-1.3 - aim * 0.75 + (wob ? 0.3 : 0), -0.5, -0.42], ll: wob ? wob.ll : P.ll, rl: wob ? wob.rl : P.rl }
      if (slide) { pose.b = [-0.42, 0, 0, -0.3]; pose.h = [0.3, 0, 0]; pose.ll = [-1.5, 0.05, 0.15]; pose.rl = [-0.8, 0.2, 1.5] }
      if (dash) pose.b = [P.b![0] + 0.3, sin(o.run) * 0.16, 0, P.b![3]]
      if (lie) { const u = sin(o.run * 1.6) * min(1, m.mv); pose.b = [0.05, u * 0.07, 0, 0]; pose.h = [-0.95 - aim * 0.5, 0, 0]; pose.ll = [-0.1 + u * 0.35, 0.24, 0.12 + max(0, u) * 0.6]; pose.rl = [-0.1 - u * 0.35, 0.24, 0.12 + max(0, -u) * 0.6] }
      o.lie = damp(o.lie, lie ? 1 : 0, 9, dt); o.low = damp(o.low, dash && !m.ads ? 1 : 0, 12, dt)
      const over = s.phase === 'over' && (s.mode === 'ffa' ? s.win === m.i : s.win === m.t); if (over) { o.h.pose('cheer', time + m.i, dt); o.gun.visible = false } else o.h.set(pose, dt, 20)
      o.h.root.scale.setScalar(1); const s1 = sin(m.yaw), c1 = cos(m.yaw), gy = lie ? 0.36 : slide ? 0.7 : (cr ? 0.66 : 0.97) - o.low * 0.1, fw = (lie ? 0.86 : cr ? 0.42 : 0.3) - o.kick * 0.07; o.h.root.rotation.set(o.lie * 1.42, m.yaw, 0); o.h.root.position.set(-s1 * o.lie * 0.62, o.lie * 0.2, -c1 * o.lie * 0.62); o.gun.position.set(-c1 * (0.15 + m.ln * 0.3) + s1 * fw, gy + (lie || slide ? 0 : (P.b![3] ?? 0) * 0.6), s1 * (0.15 + m.ln * 0.3) + c1 * fw); o.gun.rotation.order = 'YXZ'; o.gun.rotation.set(-aim + (m.rl > 0 ? 0.6 : 0) - o.kick * 0.05 + o.low * 0.4, m.yaw + o.low * 0.85, 0); if (!over) { o.root.updateMatrixWorld(true); o.h.reach(1, V.set(0, -0.04, 0).applyMatrix4(o.gun.matrixWorld)); o.h.reach(0, V.set(0, -0.02, HOLD[m.w]).applyMatrix4(o.gun.matrixWorld)) }
      const fl = max(0, 1 - (time - o.seen) * 6); if (m.gl) o.h.flash('#ffffff', 0.07 + sin(time * 12) * 0.05); else o.h.flash('#ffffff', fl * 0.2)
      // Tên đồng đội luôn hiện, tên địch chỉ hiện khi tâm chạm vào
      o.tag.visible = phone ? s.mode !== 'ffa' && !!me && m.t === me.t : hypot(m.x - dir!.cam.position.x, m.z - dir!.cam.position.z) > 3; const cp = (phone ? cam : dir!.cam).position, far = hypot(m.x - cp.x, m.y + 1.5 - cp.y, m.z - cp.z), sz = clamp(far * (phone ? 0.055 : 0.045), 0.16, 0.8); o.tag.scale.set(3.2 * sz, 0.8 * sz, 1); o.tag.position.y = lie ? 1.05 : cr || slide ? 1.65 : 2.12
    }
  }
  let faceA: number | null = null
  function play(s: FpsGame, dt: number) {
    const m = s.m[sid]; me = m; if (!m) { cam.position.set(18, 14, 18); cam.lookAt(0, 0, 0); return } const g = GUNS[m.w]
    if (m.st) {
      deadT += dt; const K = s.m[killer] && killer !== sid ? s.m[killer] : null
      if (s.bomb && !(K && deadT < 3.2)) {
        const mate = s.m.find(q => !q.st && q.t === m.t)
        watching = mate?.i ?? -1
        if (mate) {
          cam.position.set(mate.x, mate.y + eyeOf(mate), mate.z)
          cam.rotation.order = 'YXZ'; cam.rotation.set(mate.pitch, mate.yaw + PI, 0); const z = GUNS[mate.w].scope && mate.ads; cam.fov = z ? (Math.atan(Math.tan((61 * PI) / 360) / GUNS[mate.w].zoom) * 360) / PI : mate.ads ? 47 : 61; eScope.style.opacity = z ? '1' : '0'
        }
        if (vm) vm.visible = false
        pad.hot = false; ads = 0; eCross.style.opacity = '0'; if (!mate) eScope.style.opacity = '0'; set(eWho, '')
        return
      }
      watching = -1; if (vm) vm.visible = false; pad.hot = false; ads = 0; eCross.style.opacity = eScope.style.opacity = '0'; set(eWho, '')
      // Nửa sau: cắt sang mặt người vừa hạ mình, chọn phía không vướng tường
      if (K && deadT > 1.1) {
        if (faceA === null) { let far = 0; for (const o of [0.5, -0.5, 1.1, -1.1, 2.6, -2.6]) { const t = W.ray(K.x, K.y + 1.5, K.z, sin(K.yaw + o), 0.06, cos(K.yaw + o), 3.4).t; if (t > far + 0.4) { far = t; faceA = o } } faceA ??= 0.5 }
        const a = K.yaw + faceA + (deadT - 1.1) * 0.12, r = max(0.9, W.ray(K.x, K.y + 1.5, K.z, sin(a), 0.06, cos(a), 3).t - 0.35), far = deadT - dt <= 1.1
        V.set(K.x + sin(a) * r, K.y + 1.5 + r * 0.06, K.z + cos(a) * r); far ? cam.position.copy(V) : cam.position.lerp(V, 1 - exp(-9 * dt)); cam.lookAt(K.x, K.y + 1.15, K.z); cam.fov = 52 - (deadT - 1.1) * 2.5; return
      }
      const a = K ? Math.atan2(K.x - m.x, K.z - m.z) : m.yaw, r = min(3.6, W.ray(m.x, m.y + 1.2, m.z, -sin(a), 0.45, -cos(a), 4.2).t * 0.85); V.set(m.x - sin(a) * r, m.y + 1.2 + r * 0.45, m.z - cos(a) * r); deadT < 0.05 ? cam.position.copy(V) : cam.position.lerp(V, 1 - exp(-6 * dt)); K ? cam.lookAt(K.x, K.y + 1, K.z) : cam.lookAt(m.x, m.y + 0.5, m.z); cam.fov = damp(cam.fov, K ? 46 : 60, 4, dt); return
    }
    watching = -1
    if (pad.sp !== m.sp) { pad.sp = m.sp; pad.yaw = m.yaw; pad.pitch = 0; Object.assign(body, { x: m.x, y: m.y, z: m.z, vx: 0, vy: 0, vz: 0, gr: true, h: 1.7 }); foot = legs(); bodyY = m.y; trail.length = 0; killer = -1; deadT = 0; faceA = null; hot = 0; kick = 0; eGoo.innerHTML = '' }
    const on = s.phase === 'play' && pad.on
    if (on) { for (let r = dt; r > 1e-4; r -= 1 / 60) { const h = min(r, 1 / 60); lj -= h; if (pad.j) { pad.j = 0; lj = 0.14 } const J = lj > 0 && body.gr && !pad.l; if (J) lj = 0; stride(W, body, foot, { mx: pad.mx, my: pad.my, c: pad.c, l: pad.l, f: pad.f, a: pad.a && m.rl <= 0, load: m.rl > 0 }, pad.yaw, g.walk, J, h) }
      // So với vị trí máy chính ở quãng vừa qua; lệch thì nắn dần
      trail.push([time, body.x, body.y, body.z]); while (trail.length > 2 && trail[0][0] < time - 0.4) trail.shift(); let bd = 1e9, bx = 0, by = 0, bz = 0; for (const [t, x, y, z] of trail) { if (time - t < 0.03 && trail.length > 5) continue; const dx = m.x - x, dy = m.y - y, dz = m.z - z, l = hypot(dx, dy * 0.6, dz); if (l < bd) { bd = l; bx = dx; by = dy; bz = dz } } if (bd > 2.6 && bd < 1e8) { Object.assign(body, { x: m.x, y: m.y, z: m.z }); bodyY = m.y; trail.length = 0 } else if (bd > 0.22 && bd < 1e8) { const k = 1 - exp(-5 * dt); body.x += bx * k; body.z += bz * k; if (abs(by) > 0.3) { body.y += by * k; body.gr = false } for (const q of trail) { q[1] += bx * k; q[2] += abs(by) > 0.3 ? by * k : 0; q[3] += bz * k } }
    } else { body.x = damp(body.x, m.x, 12, dt); body.y = m.y; body.z = damp(body.z, m.z, 12, dt); if (!pad.on) { pad.yaw = m.yaw; pad.pitch = m.pitch; pad.a = !!m.ads; pad.ln = m.ln } trail.length = 0 }
    bodyY = damp(bodyY, body.y, abs(body.y - bodyY) > 0.9 || !body.gr ? 40 : 14, dt); const sp2 = hypot(body.vx, body.vz), lie = on ? foot.lie : m.cr === 2, slide = on ? foot.sl > 0 : m.mo === 2, dash = (on ? foot.run : m.mo === 1) && sp2 > 3, low = on ? pad.c || body.h < 1.5 : !!m.cr, scoped = !!g.scope, wantAds = pad.a && m.rl <= 0 && s.phase === 'play'
    ads = damp(ads, wantAds ? 1 : 0, 16, dt); pad.fast = on && foot.run; runK = damp(runK, dash ? 1 : 0, 11, dt); slK = damp(slK, slide ? 1 : 0, 12, dt); eyeH = damp(eyeH, lie ? 0.44 : low || slide ? 0.92 : 1.42, 12, dt); if (body.gr && on) { if (!slide) bob += sp2 * dt * 1.75; stepT += sp2 * dt; if (stepT > 2.3 && !pad.c) { stepT = 0; sfx('land', 0.13) } } const bk = slide ? 0 : min(1.3, sp2 / 5.5) * (1 - ads * 0.85)
    const zoom = 1 + (g.zoom - 1) * ads; pad.zoom = zoom; cam.fov = (Math.atan(Math.tan(((61 + runK * 6 + slK * 5) * PI) / 360) / zoom) * 360) / PI; ln = damp(ln, wantAds ? pad.ln : 0, 11, dt); const le = W.lean(body.x, bodyY + eyeH, body.z, pad.yaw, ln); cam.position.set(body.x - cos(pad.yaw) * le, bodyY + eyeH - abs(ln) * 0.05 + sin(bob * 2) * 0.025 * bk, body.z + sin(pad.yaw) * le); cam.rotation.order = 'YXZ'; cam.rotation.set(pad.pitch + kick * 0.006, pad.yaw + PI, -ln * 0.2 + slK * 0.05)
    // Bắn thấy ngay, kết quả trúng trật vẫn do máy chính báo về
    cdLocal -= dt; hot = max(0, hot - dt * (g.auto ? 0.09 : 0.14)); kick = max(0, kick - dt * (kick * 6 + 1.4)); if (m.rl > 0 || !pad.can || vw !== m.w) bn = 0; rev = g.wind && pad.f && pad.can ? min(g.wind, rev + dt) : max(0, rev - dt * 2); if (on && (pad.f || bn > 0) && pad.can && foot.ready <= 0 && !(g.wind && rev < g.wind) && cdLocal <= 0 && m.rl <= 0 && raise < 0.35 && m.w !== TOAD) { bn = g.burst ? (bn + 1) % g.burst : 0; cdLocal = g.burst && !bn ? g.rest! : 1 / g.rate; mine() }
    // Ngắm đỡ: tâm gần địch thì vuốt chậm lại, tự bắn khi đúng tâm
    const cp = cos(pad.pitch), dx = sin(pad.yaw) * cp, dy = sin(pad.pitch), dz = cos(pad.yaw) * cp, ex = cam.position.x, ey = cam.position.y, ez = cam.position.z; let aimAt = -1, close = 1e9; for (const o of s.m) { if (o === m || o.st || (s.mode !== 'ffa' && o.t === m.t)) continue; const h = o.cr === 2 ? 0.28 : o.cr ? 0.62 : 0.95, rx = o.x - ex, ry = o.y + h - ey, rz = o.z - ez, al = rx * dx + ry * dy + rz * dz; if (al < 0.4) continue; const l = hypot(rx, ry, rz), hx = hypot(rx - dx * al, rz - dz * al), vy = abs(ry - dy * al), q = hx / 0.42 + max(0, vy - 0.75) * 3; if (q < 3 && q < close && !veiled(s.field, s.t, ex, ey, ez, o.x, o.y + h, o.z) && W.sees(ex, ey, ez, o.x, o.y + h + 0.2, o.z)) { close = q; if (q < 1.05) aimAt = o.i } }
    pad.slow = close < 1.7 ? 0.5 : close < 3 ? 0.72 : 1; pad.hot = aimAt >= 0 && (!scoped || ads > 0.8) && (g.pel < 2 || hypot(s.m[aimAt].x - ex, s.m[aimAt].z - ez) < 9)
    if (vw !== m.w || !vm) setVm(m.w, m); if (!pad.pics.length) snapGuns(m.col); raise = max(0, raise - dt * 3.6); relA = damp(relA, m.rl > 0 ? 1 : 0, 9, dt); const v = vm!, rr = m.rl > 0 ? sin(m.rl * PI * 3) * 0.05 : 0, H = sightOf(m.w); swX = damp(swX, clamp(wrapAngle(pad.yaw - py) / max(dt, 0.005) * 0.012, -0.05, 0.05), 10, dt); swY = damp(swY, clamp((pad.pitch - pp) / max(dt, 0.005) * 0.012, -0.04, 0.04), 10, dt); py = pad.yaw; pp = pad.pitch
    v.visible = !(scoped && ads > 0.75); v.position.set((0.19 + swX) * (1 - ads) + cos(bob) * 0.012 * bk, (-0.215 * (1 - ads) - H * ads) - abs(sin(bob)) * 0.014 * bk + swY * (1 - ads) - raise * 0.35 - relA * 0.09 + rr - runK * 0.13, -0.56 + ads * 0.1 + kick * 0.05); v.rotation.set((-0.02 - relA * 0.5 - raise * 0.5 - runK * 0.35) * -1 + -kick * 0.05, PI + 0.05 * (1 - ads) + relA * 0.25 + runK * 0.5, relA * 0.35 - slK * 0.25)
    const spr = ((ads > 0.5 ? g.ads : g.spr) * (m.gr ? 1 : 2.2) * (lie ? 0.5 : low ? 0.7 : 1) * (1 + min(1, sp2 / 5.5) * (ads > 0.5 ? 0.35 : 0.5)) + hot * (ads > 0.5 ? 0.55 : 1)), gap = (Math.tan(spr) / Math.tan((cam.fov * PI) / 360)) * (st.H / 2); eCross.style.setProperty('--g', `${min(20 * pad.xk, max(3, gap * 0.6)).toFixed(1)}px`); eCross.style.setProperty('--k', String(pad.xk)); eCross.style.setProperty('--x', XHAIR[pad.xc] ?? '#fff'); eCross.className = `f-cross k-${pad.xs}${aimAt >= 0 ? ' red' : ''}${ads > 0.6 ? ' dot' : ''}`; eCross.style.opacity = scoped && ads > 0.3 ? '0' : s.phase === 'over' ? '0' : '1'; eScope.style.opacity = scoped && ads > 0.75 ? '1' : '0'; set(eWho, aimAt >= 0 ? `<b style="color:${s.m[aimAt].col}">${esc(s.m[aimAt].name)}</b><i><u style="width:${s.m[aimAt].hp}%"></u></i>` : '')
    if (m.hp < 35) { beat -= dt; if (beat <= 0) { beat = 0.9; sfx('heart', 0.7) } }
  }
  let how = 0, ln = 0, mapT = 0, eyeH = 1.42, py = 0, pp = 0
  function hudDraw(s: FpsGame, dt: number, c: THREE.PerspectiveCamera) {
    const u = phone ? st.H / 27 : min(st.H / 38, st.W / 66); hud.style.fontSize = u.toFixed(2) + 'px'; const ffa = s.mode === 'ffa', rank = [...s.m].sort((a, b) => b.k - a.k || a.d - b.d), T = E('.f-top'), seconds = Math.ceil(max(0, s.left)), mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    const A = T.children[0] as HTMLElement, M = T.children[1], B = T.children[2] as HTMLElement; if (ffa) { const f = rank[0], q = me && me !== f ? me : rank[1]; A.style.setProperty('--c', f.col); B.style.setProperty('--c', q.col); set(A, `<small>${esc(f.name)}</small><b>${f.k}</b>`); set(B, `<b>${q.k}</b><small>${esc(q.name)}</small>`) } else { A.style.setProperty('--c', s.col[0]); B.style.setProperty('--c', s.col[1]); set(A, `<small>${tr(s.name[0])}</small><b>${Math.floor(s.score[0])}</b>`); set(B, `<b>${Math.floor(s.score[1])}</b><small>${tr(s.name[1])}</small>`) } if (!s.bomb) set(M, `<b class="${s.left < 20 ? 'low' : ''}">${mmss}</b><small>${tr('tới {0}', s.goal)}</small>`)
    const bomb = s.bomb
    if (bomb) {
      const attack = !me || me.t === bomb.attack, active = bomb.site >= 0
      const info = active ? tr(time < plantNotice ? 'Đã đặt bom tại {0}' : 'Bom tại {0}', 'AB'[bomb.site]) : me?.i === bomb.carrier ? tr('Bạn giữ bom') :
        attack && bomb.carrier < 0 ? tr('Bom rơi') : me ? tr(attack ? 'Phe công' : 'Phe thủ') : tr(s.name[bomb.attack]) + ' · ' + tr('Phe công')
      set(M, `<b class="${s.left < 10 ? 'low' : ''}">${mmss}</b><small>${tr('Hiệp {0}', bomb.round)} · ${tr('tới {0}', s.goal)}</small>`)
      const progress = !phone && bomb.actor >= 0 ? ` · ${tr(active ? 'Đang gỡ' : 'Đang đặt')} ${Math.floor(bomb.progress * 100)}%` : ''
      set(E('.f-bomb'), s.phase === 'play' ? info + progress : '')
    }
    const mp = MAPS[map], K = mapScale, px = (x: number) => (x + mp.W) * K, pz = (z: number) => (z + mp.H) * K; if ((mapT -= dt) <= 0) { mapT = phone ? 0.06 : 0.03; mg.clearRect(0, 0, mc.width, mc.height); mg.drawImage(mini, 0, 0); if (s.zone) { const z = mp.zone[s.zone.k]; mg.fillStyle = (s.zone.own === 0 || s.zone.own === 1 ? s.col[s.zone.own] : '#fff4dc') + '77'; mg.strokeStyle = '#fff'; mg.lineWidth = 3; mg.beginPath(); mg.arc(px(z.x), pz(z.z), z.r * K, 0, 7); mg.fill(); mg.stroke() } s.it.forEach((v, i) => { if (!v) return; const it = mp.item[i]; mg.fillStyle = it.k === 'med' ? '#5dffa0' : it.k === 'coc' ? '#ffd23f' : '#c0b8d8'; mg.fillRect(px(it.x) - 5, pz(it.z) - 5, 10, 10) })
    if (bomb) {
      mg.save(); mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.font = '900 30px sans-serif'
      mp.sites.forEach((p, i) => {
        const x = px(p.x), y = pz(p.z)
        mg.strokeStyle = i ? '#6effdf' : '#ffcf42'; mg.fillStyle = bomb.site === i ? '#c33227' : '#281f38'
        mg.lineWidth = 4; mg.beginPath(); mg.arc(x, y, p.r * K, 0, PI * 2); mg.fill(); mg.stroke()
        mg.fillStyle = mg.strokeStyle; mg.fillText('AB'[i], x, y + 1)
      })
      if (bomb.site >= 0 || !phone || me?.t === bomb.attack) {
        const p = s.m[bomb.carrier] ?? bomb
        mg.lineWidth = 5; mg.strokeStyle = '#ffdf43'
        mg.beginPath(); mg.arc(px(p.x), pz(p.z), 17, 0, 2 * PI); mg.stroke()
        if (bomb.carrier < 0) { mg.fillStyle = '#ffdf43'; mg.fillRect(px(p.x) - 6, pz(p.z) - 6, 12, 12) }
      }
      mg.restore()
    }
    for (const m of s.m) { if (m.st) continue; const mine = m.i === sid, vis = !phone || mine || (!ffa && me && m.t === me.t) || time - men[m.i].tm < 1; if (!vis) continue; const yaw = mine ? pad.yaw : m.yaw, x = px(mine ? body.x : m.x), y = pz(mine ? body.z : m.z), r = mine || m.i === watching || m.i === dir?.a ? 13 : 10; mg.save(); mg.translate(x, y); mg.rotate(-yaw); mg.fillStyle = mine || m.i === watching ? '#ffffff' : m.col; mg.strokeStyle = '#1b1530'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, r * 1.5); mg.lineTo(r, -r * 0.7); mg.lineTo(-r, -r * 0.7); mg.closePath(); mg.fill(); mg.stroke(); mg.restore() } }
    for (const f of feed) f.t -= dt; while (feed.length && feed[0].t <= 0) feed.shift(); set(eFeed, feed.map((f) => `<p>${f.h}</p>`).join(''));
    // Dấu chỉ vòng chiếm
    if (s.zone && s.phase === 'play') { const z = mp.zone[s.zone.k], p = new THREE.Vector3(z.x, z.y + 2.6, z.z), front = project(p, c); let x = (V.x * 0.5 + 0.5) * st.W, y = (-V.y * 0.5 + 0.5) * st.H; if (!front) { x = st.W - x; y = st.H * 0.75 } x = clamp(x, st.W * 0.08, st.W * 0.92); y = clamp(y, st.H * 0.2, st.H * 0.72); eMark.style.transform = `translate(${x}px,${y}px)`; eMark.style.display = ''; eMark.style.setProperty('--c', s.zone.own === 2 ? '#ffd23f' : s.zone.own >= 0 ? s.col[s.zone.own] : '#fff4dc'); set(eMark.children[1], phone && me && !me.st ? `${Math.round(hypot(z.x - body.x, z.z - body.z))} m` : `${Math.ceil(s.zone.left)}`) } else eMark.style.display = 'none'
    if (s.phase === 'ready') { const n = Math.ceil(s.readyTime - s.t); set(eBoard, `<small>${tr(s.buy ? 'Tính tiền · Đặt bom BO5' : bomb ? 'Đặt bom' : s.mode === 'zone' ? 'Giữ vòng chiếm' : ffa ? 'Mạnh ai nấy bắn' : 'Đấu đội')}</small><b>${bomb && bomb.round === s.goal ? tr('Đổi phe') : tr(MAPS[map].name)}</b><p>${bomb ? tr('{0} tấn công · Thắng {1} hiệp để thắng trận', s.name[bomb.attack], s.goal) : tr(s.mode === 'zone' ? 'Đứng một mình trong vòng để ghi điểm. Tới {0} điểm là thắng.' : 'Hạ đủ {0} lần trước là thắng.', s.goal)}</p>${s.note !== MAPS[map].name && s.note ? `<p class="tip">${tr(s.note)}</p>` : ''}<em>${n}</em>`); if (n !== +wasPhase && n > 0) { wasPhase = String(n); sfx('beep', 0.5) } } else if (s.phase === 'round' || s.phase === 'over') set(eBoard, `<b class="win">${tr(s.note)}</b>`); else { set(eBoard, ''); wasPhase = '' } eBoard.classList.toggle('on', s.phase !== 'play' && !(phone && s.phase === 'ready' && (s.buy || ctx.options.arms === 'all' && ctx.options.mode !== 'cup')))
    if (phone) {
      hurt = max(0, hurt - dt * 0.9); eHurt.style.opacity = String(max(hurt * 0.8, me && !me.st && me.hp < 35 ? 0.35 + sin(time * 7) * 0.12 : 0)); xT -= dt; eX.style.opacity = xT > 0 ? '1' : '0'; eX.classList.toggle('kill', xK); arrowT -= dt
      if (arrowT > 0 && s.m[from] && me) { arrow = Math.atan2(s.m[from].x - body.x, s.m[from].z - body.z) - pad.yaw; eArrow.style.opacity = String(min(1, arrowT)); eArrow.style.rotate = `${-arrow}rad` } else eArrow.style.opacity = '0'
      const K = me?.st && deadT < 3.6 && killer !== sid ? s.m[killer] : null
      ks.death(K ? { name: K.name, color: K.col, path: GUNICON[how], how: how >= 0 ? tr(GUNS[how].name) : tr(how === -3 ? 'Bom lửa' : 'Bom sơn'), hp: K.st ? 0 : K.hp } : null)
      if (K) set(eFocus, ''); else if (me?.st && s.bomb) set(eFocus, watching >= 0 ? `<small>${tr('Đang xem')}</small>${nameOf(watching)}` : tr('Chờ hiệp sau'))
      else if (me?.st) set(eFocus, killer === sid ? `<b>${tr('Tự dính sơn!')}</b>` : ''); else set(eFocus, '')
    } else {
      const row = (m: Man) => `<p class="${m.st ? 'out' : ''} ${m.i === dir?.a ? 'on' : ''}" style="--c:${m.col}"><b>${esc(m.name)}</b>${gunIco(m.w)}<span>${m.k}<small>/${m.d}</small></span><i><u style="width:${Math.ceil(m.hp / 4) * 4}%"></u></i></p>`; set(E('.f-side.l'), (ffa ? s.m.filter((_, i) => i % 2 === 0) : s.m.filter((m) => m.t === 0)).map(row).join('')); set(E('.f-side.r'), (ffa ? s.m.filter((_, i) => i % 2) : s.m.filter((m) => m.t === 1)).map(row).join('')); const f = s.m[dir!.a]; set(eFocus, f && s.phase === 'play' ? `<b style="--c:${f.col}">${esc(f.name)}</b><span>${gunIco(f.w)} ${tr(GUNS[f.w].name)}</span><i><u style="width:${f.hp}%"></u></i>` : '')
    }
    for (let i = pops.length; i--; ) { const p = pops[i]; p.t += dt; p.p.y += dt * 0.9; const f = project(p.p, c); p.e.style.transform = `translate(${(V.x * 0.5 + 0.5) * st.W}px,${(-V.y * 0.5 + 0.5) * st.H}px)`; p.e.style.opacity = f ? String(min(1, (0.8 - p.t) * 3)) : '0'; if (p.t > 0.8) { p.e.remove(); pops.splice(i, 1) } }
  }
  return {
    render(s, dt) {
      if (map < 0) build(s); S = s; time += dt; if (phone) me = s.m[sid]; const mu = s.phase === 'over' ? '' : s.left < 30 && s.phase === 'play' ? 'tense' : 'action'; if (!phone && mu !== music) { music = mu; playMusic(mu || null) }
      if (phone) play(s, dt); read.read(s.ev, onEvent); if (!phone) { dir!.update(s, dt); eScope.style.opacity = dir!.eye >= 0 ? '1' : '0' } drawMen(s, dt); scene.update(time)
      s.it.forEach((v, i) => { const g = itemM[i]; if (!g) return; g.visible = !!v; g.children[0].rotation.y = time * 1.6 + i; g.children[0].position.y = sin(time * 2.4 + i) * 0.07 })
      nade.forEach((n, i) => { const q = s.sh[i]; n.visible = !!q; if (q) { n.position.set(q.x, q.y + 0.06, q.z); n.scale.setScalar(q.k === 'coc' ? 1.9 : 1.35); n.rotation.set(time * 9 + i, time * 6, 0); fx.emit({ x: q.x, y: q.y, z: q.z, n: 1, spread: 0.3, color: colOf(q.o), size: 0.16, life: 0.35 }) } })
      if (s.bomb && canister) {
        const b = s.bomb
        canister.visible = b.carrier < 0 && s.phase === 'play'
        canister.position.set(b.x, b.y, b.z)
        siteRings.forEach((ring, i) => { ring.visible = b.site < 0 || b.site === i })
        if (s.phase === 'play' && b.site >= 0 && (beepIn -= dt) <= 0) {
          sfx('beep', phone ? 0.38 : 0.7); beepIn = 0.14 + 0.86 * s.left / 35
        }
      }
      if (s.zone) { const z = MAPS[map].zone[s.zone.k]; ring.visible = s.phase !== 'over'; ring.scale.set(z.r, 1, z.r); ring.position.set(z.x, z.y + 0.72, z.z); (ring.material as THREE.MeshBasicMaterial).color.set(s.zone.own === 2 ? '#ffd23f' : s.zone.own >= 0 ? s.col[s.zone.own] : '#fff4dc') }
      for (let i = shots.length; i--; ) { shots[i].t += dt; if (shots[i].t * 150 > shots[i].l + 3) shots.splice(i, 1) } for (let i = 0; i < TR; i++) { const q = shots[i]; if (q) { const a = min(q.l, q.t * 150), b = min(q.l, max(0, a - 3)), l = max(0.01, a - b); O.position.copy(q.a).addScaledVector(q.d, (a + b) / 2); O.quaternion.setFromUnitVectors(ZF, q.d); O.scale.set(1, 1, l); tra.setColorAt(i, C.set(q.c)) } else O.scale.setScalar(0); O.updateMatrix(); tra.setMatrixAt(i, O.matrix) } tra.instanceMatrix.needsUpdate = true; tra.instanceColor!.needsUpdate = true
      const c = phone ? cam : dir!.cam; clouds.update(s.field, s.lob, s.t, dt, c); eFog.style.opacity = String(phone ? clouds.blind * 0.94 : 0); fx.update(dt); hudDraw(s, dt, c); st.render([c], [{ x: 0, y: 0, w: st.W, h: st.H }], dt)
      if (phone && vm && vm.visible && me && !me.st && s.phase !== 'over') { const r = st.renderer; vs.environment = sc.environment; vs.environmentIntensity = 0.5; vc.aspect = c.aspect; vc.updateProjectionMatrix(); r.autoClear = false; r.clearDepth(); r.render(vs, vc); r.autoClear = true }
    },
    resize() { st.resize() },
    dispose() { notices.dispose(); pad.sp = -1; pad.hot = false; for (const g of gunGeo.values()) g.dispose(); vs.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose?.() }); st.dispose() },
  }
}
