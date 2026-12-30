/** Hai kiểu hình: điện thoại nhìn quanh con của mình trong tầm mắt, TV nhìn cả làng nhưng không có con nào. */
import { damp, EventReader, msg, tr, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { label, Particles, Stage, paint } from '@arcade/kit3d'
import { Notice } from '@arcade/sdk/notice'
import * as THREE from 'three'
import './common.css'
import './hud.css'
import { birdSvg, esc, icon, ICON, kickOut, splash } from './art'
import { pathLen } from './guide'
import { ROLES, type Mode } from './kit'
import { pad } from './local'
import { H, MAPS, W, WALL, WATER, type GameMap } from './maps'
import { buildMap, chevron, fogMask, makeBird, makeFallen, pose, type BirdModel } from './scene'
import { claimText, goalOf } from './words'
import { HAUNTS, type GooseGame, type Who } from './sim'
import { Grid } from './world'

const { hypot, atan2, min, max, abs, cos, sin, PI, tan } = Math
type Live = { m: BirdModel; tag: THREE.Sprite; x: number; z: number; a: number; mv: boolean; on: boolean; ghost: boolean; /** Vừa gục được bao lâu, để ngã từ từ. */ down: number; fall?: THREE.Mesh }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<GooseGame> {
  const phone = ctx.mode === 'phone', st = new Stage(el, { maxDpr: phone ? 1.6 : 1.5 }), sc = st.scene, fx = new Particles(phone ? 300 : 500), read = new EventReader()
  sc.add(fx.points)
  const cam = new THREE.PerspectiveCamera(phone ? 40 : 30, 1, 0.5, 300)
  const sun = new THREE.DirectionalLight('#fff0d8', 2), hemi = new THREE.HemisphereLight('#dfeaff', '#6a5040', 1.25)
  sun.position.set(W / 2 - 14, 30, H / 2 - 10); sun.target.position.set(W / 2, 0, H / 2); sc.add(sun, sun.target, hemi)
  if (phone) st.beat = 3
  { const z = phone ? 1024 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(z, z); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 80 }); sun.shadow.camera.updateProjectionMatrix() }
  const mask = fogMask(phone ? 8 : 4), mat = mask.fog(paint({ roughness: 0.6 })), ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false })
  let M: GameMap, G: Grid, built: ReturnType<typeof buildMap> | null = null, mapNo = -1, time = 0, S: GooseGame, shut = '', panelKey = '', music = '?', W0 = 0, H0 = 0
  const birds = new Map<string, Live>(), me = { x: 0, y: 0, a: 0, sp: -1 }
  let marks: THREE.Group = new THREE.Group(), tags: THREE.Sprite[] = [], fxSeen = 0
  sc.add(marks)

  const ui = document.createElement('div'); ui.className = phone ? 'gv gv-phone' : 'gv gv-tv'; st.hud.append(ui)
  const slot = (c: string) => { const d = document.createElement('div'); d.className = c; ui.append(d); return d }
  const top = phone ? null : slot('gv-top'), board = phone ? null : new Notice(st.hud), way = phone ? slot('gv-way') : null, cams = phone ? null : slot('gv-cams'), panel = phone ? null : slot('gv-panel'), note = phone ? null : slot('gv-note')
  const camCanvas: HTMLCanvasElement[] = []
  let recapCanvas: HTMLCanvasElement | null = null

  const load = (s: GooseGame) => {
    if (s.map === mapNo) return
    mapNo = s.map; M = MAPS[mapNo]; G = new Grid(M); free = null
    if (built) { sc.remove(built.group); built.group.traverse((o: any) => { o.geometry?.dispose(); o.material?.map?.dispose() }) }
    built = buildMap(M, mask); sc.add(built.group)
    sc.background = phone ? new THREE.Color(M.bg === WATER ? M.look.water : M.look.top).multiplyScalar(0.22) : new THREE.Color(M.look.sky); sc.fog = phone ? null : new THREE.Fog(M.look.sky, 90, 220)
    for (const t of tags) sc.remove(t)
    tags = []
    if (!phone) for (const r of M.rooms) { const t = label(tr(r.name), '#fff4dc', 1.35); t.position.set(r.x + r.w / 2, 1.7, r.y + r.h / 2 - 0.3); (t.material as THREE.SpriteMaterial).depthTest = false; t.renderOrder = 20; sc.add(t); tags.push(t) }
    if (cams) { cams.innerHTML = ''; camCanvas.length = 0; for (const c of M.cams) { const f = document.createElement('figure'), cv = document.createElement('canvas'); cv.width = 180; cv.height = 130; f.append(cv); const cap = document.createElement('figcaption'); cap.textContent = tr(M.rooms[c].name); f.append(cap); cams.append(f); camCanvas.push(cv) } }
  }

  // ---- Con vật trên sân
  const bird = (key: string, w: Who, ghost: boolean) => {
    let b = birds.get(key)
    if (b && (b.m.color !== w.col || b.m.hat !== w.hat || b.ghost !== ghost)) { drop(key); b = undefined }
    if (!b) {
      const m = makeBird(w.col, w.hat, ghost ? ghostMat : mat), tag = label(w.name, ghost ? '#cfe0ff' : '#fff4dc', 0.62)
      ;(tag.material as THREE.SpriteMaterial).depthTest = false; tag.renderOrder = 30
      sc.add(m.root, tag); b = { m, tag, x: NaN, z: NaN, a: 0, mv: false, on: false, ghost, down: 0 }; birds.set(key, b)
    }
    return b
  }
  const drop = (key: string) => { const b = birds.get(key); if (!b) return; if (b.fall) { sc.remove(b.fall); b.fall.geometry.dispose() } sc.remove(b.m.root, b.tag); b.m.root.traverse((o: any) => o.geometry?.dispose()); b.tag.material.map?.dispose(); b.tag.material.dispose(); birds.delete(key) }
  const settle = (b: Live, x: number, z: number, a: number, mv: boolean, dt: number, lying = false) => {
    if (!Number.isFinite(b.x) || hypot(x - b.x, z - b.z) > 2.5) { b.x = x; b.z = z; b.a = a }
    b.x = damp(b.x, x, 14, dt); b.z = damp(b.z, z, 14, dt); b.a += Math.atan2(sin(a - b.a), cos(a - b.a)) * min(1, dt * 12)
    const g = b.ghost ? 0.35 + sin(time * 3 + x) * 0.1 : 0
    b.m.root.position.set(b.x, g, b.z); b.m.root.rotation.y = lying ? 0.6 : -b.a; pose(b.m, time + x, mv, lying)
    if (lying) { b.down += dt; const k = min(1, b.down / 0.45); b.m.body.rotation.x = 1.45 * k * k; b.m.root.position.y = sin(k * PI) * 0.5; if (!b.fall) { b.fall = makeFallen(b.m.color, mat); sc.add(b.fall) } b.fall.position.set(b.x, 0, b.z); b.fall.scale.setScalar(k) }
    b.tag.position.set(b.x, (lying ? 0.8 : 1.6) + g, b.z); b.on = true
  }

  const puff = (k: string, x: number, z: number) => {
    const E = (color: string, o: Partial<Parameters<Particles['emit']>[0]> = {}) => fx.emit({ x, y: 0.6, z, color, spread: 2.4, size: 0.22, life: 0.8, gravity: -4, n: 14, ...o })
    if (k === 'kill') { E('#ffffff', { n: 34, size: 0.24, life: 1.7, gravity: -1.6, vy: 2.4, drag: 1.5 }); E('#ffe0a0', { n: 12, vy: 2, glow: 1 }) } else if (k === 'done') { for (const c of ['#ffd23e', '#46d07a', '#ff7fb8']) E(c, { n: 9, vy: 3, size: 0.16, glow: 0.6 }) } else if (k === 'splash') E('#bfeaff', { vy: 3 }); else if (k === 'vent') E('#b9b0c8', { gravity: 0, size: 0.4, spread: 1 }); else if (k === 'boom') { E('#ffb03a', { n: 30, glow: 1, spread: 5 }); E('#6a6070', { n: 14, size: 0.6, gravity: 1 }) } else if (k === 'eat') E('#7a5a3a', {}); else if (k === 'morph') E('#c89aff', { glow: 1, gravity: 1 }); else if (k === 'hide') E('#8ac04a', { n: 8 }); else if (k === 'haunt') E('#a8c8ff', { gravity: 1.5, glow: 1, n: 24 })
  }

  // ---- Đánh dấu trên sàn: chỗ việc, chỗ sửa, đường tắt đang đứng
  const ring = new THREE.TorusGeometry(0.44, 0.07, 6, 22).rotateX(PI / 2), pin = new THREE.ConeGeometry(0.17, 0.36, 8).rotateX(PI), arrowG = new THREE.ConeGeometry(0.2, 0.6, 3).rotateZ(-PI / 2)
  const mk = (color: string) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthTest: false }); const r = new THREE.Mesh(ring, m), p = new THREE.Mesh(pin, m); r.position.y = 0.08; g.add(r, p); r.renderOrder = p.renderOrder = 15; return g }
  const pool: Record<string, THREE.Group[]> = {}, used: Record<string, number> = {}
  const mark = (color: string, x: number, z: number, high = 1.5) => { const l = (pool[color] ??= []), n = (used[color] = (used[color] ?? 0) + 1) - 1; const g = l[n] ?? (l[n] = mk(color), marks.add(l[n]), l[n]); g.visible = true; g.position.set(x, 0, z); g.children[1].position.y = high + sin(time * 4 + x) * 0.12; const s = 1 + sin(time * 5) * 0.07; g.children[0].scale.set(s, 1, s) }
  const arrow = new THREE.Mesh(arrowG, new THREE.MeshBasicMaterial({ color: '#ff6a3a', toneMapped: false, depthTest: false, transparent: true })); arrow.renderOrder = 25; arrow.visible = false; sc.add(arrow)

  /** Vòng ngắm quanh con đang được chọn: đỏ là hạ, tím là tài riêng. */
  const aimG = new THREE.RingGeometry(0.55, 0.72, 30).rotateX(-PI / 2), aims = ['#ff3b30', '#b07aff'].map((color) => { const m = new THREE.Mesh(aimG, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false })); m.renderOrder = 6; m.visible = false; sc.add(m); return m })
  const trail = new THREE.InstancedMesh(chevron(), new THREE.MeshBasicMaterial({ color: '#ffd23e', toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false }), 40), dummy = new THREE.Object3D(); trail.renderOrder = 5; trail.frustumCulled = false; trail.visible = false; if (phone) sc.add(trail)
  let pathT = 0, pathKey = '', free: Grid | null = null
  /** Đường từ chỗ đứng tới việc đang dò, vẽ thành mũi tên trên đất và một nhãn chỉ hướng. */
  function guide(alive: boolean, dt: number, near: { x: number; y: number; t: string } | null) {
    const g = pad.goal
    trail.visible = !!g; if (!g) { pad.path = []; pad.dist = -1 }
    if (g && ((pathT -= dt) <= 0 || pathKey !== g.id)) {
      pathT = 0.35; pathKey = g.id
      // Cửa đang khoá thì chỉ đường như lúc cửa mở
      pad.path = alive ? G.path(me.x, me.y, g.x, g.y) : [[g.x, g.y]]; if (!pad.path.length) pad.path = (free ??= new Grid(M)).path(me.x, me.y, g.x, g.y)
    }
    if (g) {
      pad.dist = pathLen(me.x, me.y, pad.path)
      let n = 0, x = me.x, y = me.y, skip = 1 + ((time * 1.4) % 0.8); (trail.material as THREE.MeshBasicMaterial).color.set(g.red ? '#ff4b3e' : '#ffd23e')
      for (const [a, b] of pad.path) { const l = hypot(a - x, b - y); for (; skip < l && n < 40; skip += 0.8) { const k = skip / l; dummy.position.set(x + (a - x) * k, 0.06, y + (b - y) * k); dummy.rotation.y = -atan2(b - y, a - x); dummy.scale.setScalar(1.15); dummy.updateMatrix(); trail.setMatrixAt(n++, dummy.matrix) } skip -= l; x = a; y = b }
      trail.count = n; trail.instanceMatrix.needsUpdate = true
    }
    // Nhãn: đứng gần món gì thì đọc tên món đó, không thì chỉ hướng tới việc
    const t = near ?? (g && { x: g.x, y: g.y, t: tr(g.name) }); if (!t) { way!.hidden = true; return }
    v3.set(t.x, 0.9, t.y - 0.3).project(cam); const X = (v3.x * 0.5 + 0.5) * st.W, Y = (0.5 - v3.y * 0.5) * st.H, inside = abs(v3.x) < 0.42 && v3.y < 0.5 && v3.y > -0.62, key = `${inside}${t.t}${near ? '' : g?.red}`
    way!.hidden = false; if (way!.dataset.k !== key) { way!.dataset.k = key; way!.className = `gv-way ${inside ? 'in' : 'out'} ${!near && g?.red ? 'red' : ''}`; way!.innerHTML = inside ? `<b>${esc(t.t)}</b>` : `<svg viewBox="0 0 40 40"><path d="M4 6l32 14L4 34l8-14z"/></svg>` }
    if (inside) { way!.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)` } else { const a = atan2(t.y - me.y, t.x - me.x); way!.style.transform = `translate(${(st.W / 2 + cos(a) * min(st.W * 0.17, st.H * 0.34)).toFixed(1)}px,${(st.H / 2 + sin(a) * st.H * 0.3).toFixed(1)}px) translate(-50%,-50%) rotate(${a.toFixed(3)}rad)` }
  }
  const v3 = new THREE.Vector3()

  // ---- Sương: đa giác tầm mắt vẽ lên mặt nạ
  function light(x: number, y: number, see: number) {
    const g = mask.g, k = mask.res
    if (see > 40) { g.fillStyle = '#fff'; g.fillRect(0, 0, mask.canvas.width, mask.canvas.height) } else {
      g.fillStyle = '#000'; g.fillRect(0, 0, mask.canvas.width, mask.canvas.height)
      g.beginPath()
      for (let i = 0; i <= 200; i++) { const a = (i / 200) * PI * 2, d = G.ray(x, y, cos(a), sin(a), see), px = (x + cos(a) * d) * k, py = (y + sin(a) * d) * k; i ? g.lineTo(px, py) : g.moveTo(px, py) }
      // Viền rộng để mặt tường quay về mình cũng sáng, mép ngoài mờ dần
      const gr = g.createRadialGradient(x * k, y * k, see * 0.72 * k, x * k, y * k, (see + 0.8) * k); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000')
      g.strokeStyle = gr; g.fillStyle = gr; g.lineWidth = k * 1.5; g.lineJoin = 'round'; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1; g.fill()
    }
    mask.tex.needsUpdate = true
  }

  const ring2 = (i: number, x: number, z: number, r: number) => { const m = aims[i]; m.visible = true; m.position.set(x, 0.07, z); m.scale.setScalar(r * (1 + sin(time * 7) * 0.07)) }
  let jobs = -1

  // ---- Điện thoại
  function phoneFrame(s: GooseGame, dt: number) {
    const h = pad.hud
    for (const b of birds.values()) b.on = false
    for (const k in used) used[k] = 0
    arrow.visible = false; aims[0].visible = aims[1].visible = false
    let near: { x: number; y: number; t: string } | null = null, live = false
    const mine = h && s.who[h.i]
    if (h && mine && h.x !== undefined && (s.phase === 'play' || s.phase === 'reveal')) {
      // Con của mình đi ngay theo cần, rồi nắn dần về chỗ máy chính tính
      if (me.sp !== h.sp || hypot(me.x - h.x, me.y - h.y) > 1.3) { me.x = h.x; me.y = h.y; me.sp = h.sp }
      const l = hypot(pad.mx, pad.my), moving = l > 0.2 && h.spd > 0 && s.phase === 'play'
      if (moving) { me.a = atan2(pad.my, pad.mx); if (h.alive) G.walk(me, pad.mx, pad.my, h.spd, dt); else { me.x = min(W - 1, max(1, me.x + pad.mx * h.spd * dt)); me.y = min(H - 1, max(1, me.y + pad.my * h.spd * dt)) } }
      const k = moving ? 1.6 : 9; me.x = damp(me.x, h.x, k, dt); me.y = damp(me.y, h.y, k, dt)
      pad.x = me.x; pad.y = me.y; pad.a = me.a; live = s.phase === 'play'
      const [hidden, morph, blind, stun] = h.vis ?? [0, -1, 0, 0], vented = (h.at?.vented ?? -1) >= 0
      const look = morph >= 0 ? s.who[morph] : mine
      const b = bird('me', { ...look, name: morph >= 0 ? tr('{0} (giả)', look.name) : tr('Bạn') }, !h.alive)
      settle(b, me.x, me.y, me.a, moving, dt)
      b.m.root.visible = !vented; b.tag.visible = !vented
      b.m.root.scale.setScalar(hidden ? 0.72 : 1)
      if (stun) b.m.root.rotation.y += time * 6
      const seen: Record<number, number> = {}
      for (let i = 0; i < (h.v?.length ?? 0); i += 5) {
        const k = h.v[i], w = s.who[k], fl = h.v[i + 4], n = (seen[k] = (seen[k] ?? 0) + 1); if (!w) continue
        const ghost = !!(fl & 2), o = bird(`${k}:${n}${ghost ? 'g' : ''}`, w, ghost)
        settle(o, h.v[i + 1], h.v[i + 2], h.v[i + 3], !!(fl & 1), dt)
        o.m.root.visible = o.tag.visible = true
        // Vòng chọn: chỉ quanh con mà chính nút bấm đang nhắm
        const K = h.at?.kill, A = h.cast ? h.cast[1] : (h.at?.abil?.[1] ?? 1) <= 0 ? h.at.abil[3] : -1
        if (!ghost && K?.[0] === k && K[1] <= 0) ring2(0, o.x, o.z, 1)
        if (!ghost && A === k && h.alive) ring2(1, o.x, o.z, h.cast ? 1.5 : 1.32)
        if (fl & 4 && Math.floor(time * 3) % 2) mark('#8ff0c0', h.v[i + 1], h.v[i + 2], 2.1)
        ;(o.tag.material as THREE.SpriteMaterial).color.set(h.mates?.includes(k) || h.love === k ? (h.love === k ? '#ff9ac8' : '#ff8a7a') : '#ffffff')
      }
      for (let i = 0; i < (h.b?.length ?? 0); i += 3) { const w = s.who[h.b[i]]; if (!w) continue; const o = bird('x' + h.b[i], w, false); settle(o, h.b[i + 1], h.b[i + 2], 0, false, dt, true); o.tag.visible = false; mark('#ff4b3e', h.b[i + 1], h.b[i + 2], 1.35); if (!near) near = { x: h.b[i + 1], y: h.b[i + 2], t: tr('{0} đã gục!', w.name) }; if (Math.random() < dt * 5) fx.emit({ x: h.b[i + 1] + (Math.random() - 0.5) * 0.6, y: 0.7, z: h.b[i + 2], color: '#ffe27a', size: 0.16, life: 0.7, vy: 0.4, glow: 1, n: 1 }) }
      for (const f of h.fx ?? []) if (f[0] > fxSeen) {
        fxSeen = f[0]; puff(f[1], f[2], f[3])
        // Tận mắt thấy thì đọc to cho chính người đó biết mình vừa thấy gì
        const a = s.who[f[4]]?.name, b = s.who[f[5]]?.name
        if (f[4] >= 0 && f[4] !== h.i && f[5] !== h.i && h.alive) { const t = f[1] === 'kill' && b ? msg(s.mode === 'lay' ? 'Bạn vừa thấy {0} lây cho {1}!' : 'Bạn vừa thấy {0} hạ {1}!', a, b) : f[1] === 'vent' ? msg('Bạn vừa thấy {0} chui đường tắt!', a) : f[1] === 'eat' && b ? msg('Bạn vừa thấy {0} giấu {1}!', a, b) : null; if (t) pad.notice?.toast(t, { tone: 'bad', icon: ICON.namvung, ms: 5000 }) }
      }
      light(me.x, me.y, h.see)
      for (const [kind, sp, , done, sp2] of h.tk ?? []) if (!done) { const p = M.spots[sp]; mark(pad.goal && !pad.goal.red && pad.goal.x === p.x && pad.goal.y === p.y ? '#ffd23e' : '#b8a878', p.x, p.y - 0.42); if (kind === 2) mark('#ff8a3a', M.spots[sp2].x, M.spots[sp2].y - 0.42, 1.1) }
      const tkN = (h.tk ?? []).reduce((n: number, t: number[]) => n + t[2] + t[3], 0); if (tkN > jobs && jobs >= 0) puff('done', me.x, me.y); if (h.tk?.length) jobs = tkN
      const at = h.at ?? {}; if (!near) { if (at.use !== undefined) near = { ...M.spots[at.use], t: tr(M.spots[at.use].name) }; else if (at.vent) { const v = M.vents.find((v) => hypot(v.x - me.x, v.y - me.y) < 1.4); if (v) near = { x: v.x, y: v.y, t: tr('Đường tắt') } } else if (at.hide) { const p = M.hides.find((p) => hypot(p[0] - me.x, p[1] - me.y) < 1.4); if (p) near = { x: p[0], y: p[1], t: tr('Chỗ nấp') } } else if (at.lever !== undefined && M.lever) near = { x: M.lever[0], y: M.lever[1], t: tr('Cần gạt máy vò') }; else if (at.call !== undefined) near = { x: M.table[0], y: M.table[1] - 0.5, t: tr('Bàn họp làng') } }
      if (vented) near = null
      if (s.sab) { if (s.sab.k === 'den') mark('#ff4b3e', M.lights[0], M.lights[1], 1.8); else if (s.sab.k === 'loa') mark('#ff4b3e', M.comms[0], M.comms[1], 1.8); else M.crisis.forEach((p, i) => mark(s.sab!.hold[i] ? '#22c36b' : '#ff4b3e', p[0], p[1], 1.8)) }
      for (const k of h.at?.vents ?? []) mark('#c25bff', M.vents[k].x, M.vents[k].y, 1)
      if (h.arrow !== undefined && h.arrow !== null) { arrow.visible = true; arrow.position.set(me.x + cos(h.arrow) * 1.5, 0.6, me.y + sin(h.arrow) * 1.5); arrow.rotation.y = -h.arrow }
      sun.intensity = s.sab?.k === 'den' ? 0.7 : 2; hemi.intensity = s.sab?.k === 'den' ? 0.7 : 1.25
    } else if (G) light(M.table[0], M.table[1], 99)
    for (const [k, b] of birds) if (!b.on) drop(k)
    for (const k in pool) pool[k].forEach((g, i) => (g.visible = i < (used[k] ?? 0)))
    const cx = h?.x !== undefined ? me.x : M.table[0], cy = h?.x !== undefined ? me.y : M.table[1]
    // Bề ngang nhìn thấy khoảng 15 ô dù máy to hay nhỏ
    const aspect = st.W / st.H, dist = max(9.5, 7.2 / (tan((cam.fov * PI) / 360) * aspect))
    cam.position.set(cx, dist * 0.86, cy + dist * 0.52); cam.lookAt(cx, 0, cy + 0.2); cam.updateMatrixWorld()
    if (live) guide(h.alive, dt, near); else { way!.hidden = true; trail.visible = false }
  }

  // ---- TV
  function frameTv() {
    const aspect = st.W / st.H
    if (abs(st.W - W0) < 1 && abs(st.H - H0) < 1) return
    W0 = st.W; H0 = st.H
    // Chừa dải trên cho thanh việc và dải dưới cho camera làng
    const t = tan((cam.fov * PI) / 360), tilt = 0.42, need = max((H * cos(tilt) / 2 + 3.4) / t, (W / 2 + 0.3) / (t * aspect))
    const cz = H / 2 + (aspect < 1.5 ? 1.5 : 0.4)
    cam.position.set(W / 2, need * cos(tilt), cz + need * sin(tilt)); cam.lookAt(W / 2, 0, cz)
    for (const s of tags) s.scale.setScalar(1).multiply(new THREE.Vector3(4.6, 1.15, 1))
  }
  const face = (s: GooseGame, i: number, o: Parameters<typeof birdSvg>[2] = {}) => birdSvg(s.who[i].col, s.who[i].hat, o)
  const name = (s: GooseGame, i: number) => esc(s.who[i]?.name ?? '')
  function topBar(s: GooseGame) {
    const sab = s.sab, alive = s.who.filter((w) => !w.out).length
    const title = sab ? tr(sab.k === 'den' ? 'Mất điện! Tới nhà máy điện bật lại cầu dao' : sab.k === 'loa' ? 'Loa làng hỏng! Tới đài dò lại sóng' : M.crisisName) : s.haz === 1 ? tr('Coi chừng: {0}', tr(M.hazName)) : s.phase === 'play' ? tr(s.mode === 'dem' ? '{0} đang đi săn, ngỗng chạy đi!' : 'Suỵt! Đang làm việc, giữ im lặng', s.hunter >= 0 ? s.who[s.hunter].name : '') : ''
    const clock = sab?.k === 'nguy' ? Math.ceil(sab.t) : s.left >= 0 && s.phase === 'play' ? Math.ceil(s.left) : 0
    return `<div class="gv-prog"><span>${tr('Việc làng')}</span><i><b style="width:${s.prog < 0 ? 0 : s.prog * 100}%"></b></i><em>${s.prog < 0 ? tr('mất sóng') : Math.round(s.prog * 100) + '%'}</em></div>`
      + `<p class="gv-say ${sab || s.haz ? 'bad' : ''}">${esc(title)}${clock ? ` <b>${clock}</b>` : ''}</p>`
      + `<div class="gv-roll">${s.who.map((w) => `<i class="${w.out ? 'off' : ''}" title="${esc(w.name)}">${face(s, w.i, { dead: !!w.out })}<small>${esc(w.name)}</small></i>`).join('')}<em>${tr('Còn {0}', alive)}</em></div>`
  }
  function drawCams(s: GooseGame) {
    cams!.style.display = s.phase === 'play' && s.cams.length ? '' : 'none'
    s.cams.forEach((list, n) => {
      const cv = camCanvas[n]; if (!cv) return
      const g = cv.getContext('2d')!, r = M.rooms[M.cams[n]], k = min(cv.width / (r.w + 1), cv.height / (r.h + 1)), ox = (cv.width - r.w * k) / 2, oy = (cv.height - r.h * k) / 2
      g.fillStyle = '#10201c'; g.fillRect(0, 0, cv.width, cv.height)
      for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) { const t = M.grid[j * W + i]; g.fillStyle = t === WALL ? '#1c3a32' : t === WATER ? '#123038' : t ? '#2a5244' : '#3a6a58'; g.fillRect(ox + (i - r.x) * k, oy + (j - r.y) * k, k + 0.5, k + 0.5) }
      // Bóng đen không tên, trễ vài giây
      g.fillStyle = '#0a0a12'
      for (let i = 0; i < list.length; i += 2) { const x = ox + (list[i] - r.x) * k, y = oy + (list[i + 1] - r.y) * k; g.beginPath(); g.ellipse(x, y, k * 0.42, k * 0.34, 0, 0, 7); g.arc(x + k * 0.22, y - k * 0.34, k * 0.22, 0, 7); g.fill() }
      g.fillStyle = 'rgba(160,255,200,.08)'; for (let y = (time * 30) % 6; y < cv.height; y += 6) g.fillRect(0, y, cv.width, 2)
      g.fillStyle = '#ff4b3e'; if (time % 1 < 0.6) { g.beginPath(); g.arc(12, 12, 5, 0, 7); g.fill() }
    })
  }
  function panels(s: GooseGame) {
    const p = s.phase, m = s.meet
    let html = '', key: string = p
    if (p === 'reveal') html = `<div class="gv-card"><h1>${tr('Ai cũng có một bí mật')}</h1><p>${tr('Xem vai trên điện thoại của mình và đừng để ai nhìn thấy')}</p><div class="gv-line">${s.who.map((w) => `<figure>${face(s, w.i)}<figcaption>${esc(w.name)}</figcaption></figure>`).join('')}</div>${s.hunter >= 0 ? `<p class="bad">${tr('Thợ săn đêm nay là {0}', name(s, s.hunter))}</p>` : ''}<div class="gv-goals">${[0, 17].map((r) => `<p class="t${ROLES[r].team}"><b>${tr(ROLES[r].team === 'g' ? 'Phe Ngỗng thắng khi' : 'Phe Vịt Gian thắng khi')}</b>${tr(goalOf(r, s.mode as Mode))}</p>`).join('')}</div></div>`
    else if (p === 'meet' && m) {
      key = `meet${m.no}${m.sub}${m.claims.length}${m.voted.length}${s.who.map((w) => w.out)}`
      const mini = (i: number) => ({ name: s.who[i].name, col: s.who[i].col, hat: s.who[i].hat }), nm = (i: number) => s.who[i]?.name ?? ''
      if (m.sub === 'alarm') html = splash(mini(m.by), m.body >= 0 ? mini(m.body) : null, m.by === m.body, m.room)
      else {
        const res = m.sub === 'result', talk = m.sub === 'talk'
        const seats = s.who.map((w, i) => {
          const c = m.claims.filter((c) => c.i === i).slice(-1)[0], got = m.votes?.map((v, n) => [v[0], v[1], n]).filter((v) => v[1] === i) ?? [], mute = m.muted.includes(i)
          return `<div class="gv-seat ${w.out ? 'off' : ''} ${res && m.out === i ? 'gone' : ''}" style="--c:${w.col}">${face(s, i, { dead: !!w.out, mute })}<div><b>${esc(w.name)}</b>`
            + (w.out ? `<small>${tr(m.found.includes(i) ? 'Mới gục' : w.out === 2 ? 'Đã bị đuổi' : 'Đã gục')}</small>` : res ? `<span class="gv-chips">${got.map((v) => `<i style="background:${v[0] < 0 ? '#8a8fa8' : s.who[v[0]].col};animation-delay:${v[2] * 0.25}s"></i>`).join('')}</span>` : `<small class="k${c?.k ?? ''}">${!talk && m.voted.includes(i) ? tr('Đã bỏ phiếu') : c ? esc(claimText(c, nm, M)) : mute ? tr('Bị khoá mỏ') : talk ? tr('Chưa khai gì') : tr('Đang nghĩ…')}</small>`)
            + `</div>${!w.out && !talk && !res && m.voted.includes(i) ? `<u>${icon('ok')}</u>` : ''}</div>`
        }).join('')
        const skip = m.votes?.map((v, n) => [v[0], v[1], n]).filter((v) => v[1] < 0) ?? [], log = m.claims.slice(-9)
        html = `<div class="gv-meet"><header><h1>${tr(talk ? 'Khai và cãi' : res ? 'Kiểm phiếu' : 'Bỏ phiếu')}</h1><p>${esc(m.body >= 0 ? tr('{0} gục ở {1}', nm(m.body), tr(m.room)) : tr('{0} gọi họp làng', nm(m.by)))}</p><h2 data-t></h2></header>`
          + `<p class="say">${tr(talk ? 'Ai ở đâu, thấy con nào? Khai trên điện thoại hoặc cãi thẳng' : res ? 'Mỗi chấm màu là một phiếu. Đông nhất thì bị đuổi, hoà thì thôi' : 'Chọn con bạn nghi là vịt trên điện thoại. Đông phiếu nhất thì bị đuổi')}</p>`
          + `<div class="gv-seats">${seats}</div>`
          + (res ? `<div class="gv-verdict"><span class="gv-chips">${tr('Bỏ qua: {0}', skip.length)} ${skip.map((v) => `<i style="background:${v[0] < 0 ? '#8a8fa8' : s.who[v[0]].col};animation-delay:${v[2] * 0.25}s"></i>`).join('')}</span><b>${esc(tr(m.why))}</b></div>`
            : `<aside><h3>${icon(talk ? 'chat' : 'vote')}${talk ? tr('Lời khai') : tr('Đã bỏ phiếu {0}/{1}', m.voted.length, s.who.filter((w) => !w.out).length)}</h3><ul>${log.map((c, n) => `<li class="k${c.k} ${n === log.length - 1 ? 'new' : ''}">${face(s, c.i)}<span><b>${esc(nm(c.i))}</b>${esc(claimText(c, nm, M))}</span></li>`).join('') || `<li class="none">${tr('Chưa ai nói gì. Ai mở lời trước nào?')}</li>`}</ul></aside>`) + '</div>'
      }
    } else if (p === 'eject' && m) html = kickOut(M.id, s.who[m.out], s.who.filter((w) => !w.out && w.i !== m.out), tr(m.why))
    else if (p === 'recap' || p === 'over') {
      const e = s.end!
      key = p + 'r'
      html = `<div class="gv-recap"><h1>${esc(tr(e.why))}</h1><div class="gv-mapbox"></div><ul>${s.who.map((w) => `<li class="${e.names.includes(w.i) ? 'win' : ''}">${face(s, w.i)}<b>${esc(w.name)}</b><span class="t${ROLES[e.roles[w.i]].team}">${tr(ROLES[e.roles[w.i]].name)}${e.love.includes(w.i) ? ' · ' + tr('uyên ương') : ''}</span></li>`).join('')}</ul></div>`
    }
    if (key !== panelKey) {
      panelKey = key; panel!.innerHTML = html; recapCanvas = null
      const box = panel!.querySelector('.gv-mapbox')
      if (box && s.recap) { recapCanvas = document.createElement('canvas'); recapCanvas.width = W * 16; recapCanvas.height = H * 16; box.append(recapCanvas) }
      panel!.className = 'gv-panel' + (html ? ' on' : '')
    }
    const t = panel!.querySelector('[data-t]'); if (t && m) t.textContent = m.sub === 'result' ? '' : String(max(0, Math.ceil(m.t)))
    if (recapCanvas && s.recap) recap(s)
  }
  /** Chiếu lại cả ván: đường đi của từng con và ai hạ ai. */
  let recapBase: HTMLCanvasElement | null = null, recapT = 0
  function recap(s: GooseGame) {
    const r = s.recap!, g = recapCanvas!.getContext('2d')!, k = 16
    if (!recapBase || recapT > s.t + 0.5) {
      recapBase = document.createElement('canvas'); recapBase.width = W * k; recapBase.height = H * k
      const b = recapBase.getContext('2d')!; b.fillStyle = M.bg === WATER ? '#1c4658' : '#2a2038'; b.fillRect(0, 0, W * k, H * k)
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = M.grid[j * W + i]; if (t === WALL || t === WATER) continue; b.fillStyle = t === 3 ? '#7a6248' : t === 4 ? '#5f8a4a' : '#b89a76'; b.fillRect(i * k, j * k, k + 0.5, k + 0.5) }
      b.fillStyle = '#1b1530'; b.font = '700 17px "Baloo 2", sans-serif'; b.textAlign = 'center'; for (const q of M.rooms) b.fillText(tr(q.name), (q.x + q.w / 2) * k, (q.y + 1.4) * k)
    }
    recapT = s.t
    g.drawImage(recapBase, 0, 0)
    const total = r.dur, now = min(total, (s.phase === 'over' ? 1 : s.t / (min(18, max(9, total / 12)) * 0.82)) * total), n = Math.floor(now / r.dt)
    g.lineCap = g.lineJoin = 'round'
    r.tr.forEach((t, i) => {
      g.strokeStyle = s.who[i].col; g.lineWidth = 3.5; g.globalAlpha = 0.75; g.beginPath()
      let pen = false, x = 0, y = 0
      for (let p = max(0, n - 40); p <= n && p * 2 + 1 < t.length; p++) { const X = t[p * 2], Y = t[p * 2 + 1]; if (X < 0) break; if (pen && hypot(X * k - x, Y * k - y) < 5 * k) g.lineTo(X * k, Y * k); else g.moveTo(X * k, Y * k); x = X * k; y = Y * k; pen = true }
      g.stroke(); g.globalAlpha = 1
      if (pen && !r.kills.some((q) => q[4] === i && q[0] <= now)) { g.fillStyle = s.who[i].col; g.strokeStyle = '#1b1530'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '700 17px "Baloo 2", sans-serif'; g.lineWidth = 4; g.strokeText(s.who[i].name, x, y - 13); g.fillText(s.who[i].name, x, y - 13) }
    })
    for (const [t, x, y, by, v] of r.kills) {
      if (t > now) continue
      g.strokeStyle = s.who[v].col; g.lineWidth = 6; g.beginPath(); g.moveTo(x * k - 9, y * k - 9); g.lineTo(x * k + 9, y * k + 9); g.moveTo(x * k + 9, y * k - 9); g.lineTo(x * k - 9, y * k + 9); g.stroke()
      if (by >= 0 && now - t < total * 0.12) { const text = tr('{0} hạ {1}', s.who[by].name, s.who[v].name); g.font = '700 20px "Baloo 2", sans-serif'; g.lineWidth = 5; g.strokeStyle = '#1b1530'; g.fillStyle = '#ffd23e'; g.strokeText(text, x * k, y * k + 30); g.fillText(text, x * k, y * k + 30) }
    }
    for (const [t, out] of r.meets) { g.fillStyle = out >= 0 ? s.who[out].col : '#8a8fa8'; g.fillRect((t / total) * W * k - 3, H * k - 16, 6, 16) }
    g.fillStyle = '#ffd23e'; g.fillRect(0, H * k - 5, (now / total) * W * k, 5)
  }

  function tvFrame(s: GooseGame, dt: number) {
    frameTv()
    for (const b of birds.values()) b.on = false
    for (const k in used) used[k] = 0
    if (s.sab) for (const p of s.sab.k === 'den' ? [M.lights] : s.sab.k === 'loa' ? [M.comms] : M.crisis) { mark('#ff4b3e', p[0], p[1], 2.4); const g = pool['#ff4b3e'][used['#ff4b3e'] - 1]; g.children[0].scale.multiplyScalar(2.6); g.children[1].scale.setScalar(2.2) }
    for (const k in pool) pool[k].forEach((g, i) => (g.visible = i < (used[k] ?? 0)))
    // Toàn cảnh chỉ có khi trưởng phòng bật, và chỉ trên máy chính
    if (s.sec && s.phase === 'play') for (const q of s.sec) { const w = s.who[q.i], o = bird(`s${q.i}${q.alive ? '' : 'g'}`, w, !q.alive); settle(o, q.x, q.y, o.a, hypot(q.x - (o.x || q.x), q.y - (o.z || q.y)) > 0.02, dt); o.m.root.scale.setScalar(1.7); o.tag.scale.set(4, 1, 1); o.tag.position.y = 2.4; (o.tag.material as THREE.SpriteMaterial).color.set(ROLES[q.role].team === 'd' ? '#ff7a6a' : ROLES[q.role].team === 'n' ? '#ffd23e' : '#ffffff') }
    for (const [k, b] of birds) if (!b.on) drop(k)
    const dark = s.sab?.k === 'den'
    mask.u.uDim.value = damp(mask.u.uDim.value, dark ? 0.34 : s.phase === 'play' ? 1 : 0.6, 6, dt)
    top!.innerHTML === '' && (top!.dataset.k = '')
    const k = `${s.phase}${Math.round(s.prog * 100)}${s.sab?.k}${s.sab ? Math.ceil(s.sab.t) : ''}${Math.ceil(s.left)}${s.haz}${s.who.map((w) => w.out + w.col)}`
    if (top!.dataset.k !== k) { top!.dataset.k = k; top!.innerHTML = topBar(s) }
    const playing = s.phase === 'play'
    top!.style.display = playing || s.phase === 'reveal' ? '' : 'none'
    note!.innerHTML = s.sec && playing ? `<p>${tr('Đang xem toàn cảnh: lộ hết vai, người chơi đừng nhìn TV!')}</p>` : ''
    drawCams(s); panels(s)
  }

  let phase = '', prog = -1, haz = 0, toldAt = -9
  /** Chuyện cả làng đều biết. TV đọc to, điện thoại đọc kèm việc người cầm máy nên làm. */
  function news(e: GameEvent, s: GooseGame) {
    const n = phone ? pad.notice : board, h = phone ? pad.hud : null, duck = !!h?.sab, q = phone ? 0.4 : 1
    if (e.k === 'haunt') { const r = M.rooms[e.a!]; puff('haunt', r.x + r.w / 2, r.y + r.h / 2); if (!phone) { n?.toast(msg('Hồn ma nghịch ở {0}: {1}', msg(r.name), msg(HAUNTS[e.b!])), { icon: ICON.ghost }); sfx('swish', 0.5) } return }
    if (e.k === 'sab') {
      const k = e.a!, at = k === 0 ? M.lights : M.comms, room = msg(M.rooms.find((r) => at[0] >= r.x && at[0] < r.x + r.w && at[1] >= r.y && at[1] < r.y + r.h)?.name ?? 'Lối đi')
      n?.big(k === 0 ? 'Mất điện!' : k === 1 ? 'Loa làng hỏng!' : 'Nguy cấp!', duck ? (k === 0 ? 'Ngỗng đang mù mờ, tranh thủ đi' : k === 1 ? 'Ngỗng quên hết việc rồi' : 'Cầm chân ngỗng tới hết giờ là thắng') : k === 2 ? msg(M.crisisName) : phone && h && !h.alive ? 'Hồn ma không sửa được, chờ làng lo' : phone ? 'Đi theo vệt đỏ dưới chân để tới sửa' : msg(k === 0 ? 'Tới {0} bật lại cầu dao' : 'Tới {0} dò lại sóng', room), { tone: 'bad', icon: k === 0 ? ICON.sab : k === 1 ? ICON.report : ICON.warn, ms: 2600 }); sfx(k === 2 ? 'bell' : 'down', 0.9 * q)
    } else if (e.k === 'fixed') { n?.big('Sửa xong rồi!', 'Quay lại làm việc tiếp nào', { tone: 'good', icon: ICON.ok, ms: 1500 }); sfx('ok', q) } else if (e.k === 'doors') { n?.toast(msg('Cửa {0} vừa bị khoá', msg(M.rooms[e.a!]?.name ?? '')), { tone: 'bad', icon: ICON.door }); sfx('lock', q) } else if (e.k === 'roll') { n?.toast('Máy vò chè sắp ép xuống, tránh ra!', { tone: 'bad', icon: ICON.warn }); sfx('saw', 0.7 * q) } else if (e.k === 'crush') { if (!phone) sfx('metal') } else if (e.k === 'fallen') { n?.big(msg('{0} đã gục!', s.who[e.a!].name), msg('Còn {0} con ngỗng', s.who.filter((w) => !w.out).length - 1), { tone: 'bad', icon: ICON.kill }); sfx('gasp', 0.8 * q) } else if (e.k === 'resume') { n?.big('Làm việc tiếp!', 'Hết giờ nói. Giữ im lặng tới buổi họp sau', { tone: 'gold', icon: ICON.task }); sfx('go', q) } else if (e.k === 'phan') { n?.big(msg('{0} gục giữa buổi họp!', s.who[e.a!].name), 'Có vịt vừa phán vai', { tone: 'bad', icon: ICON.warn }); sfx('gasp', q) }
    if (phone) return
    if (e.k === 'report' || e.k === 'call' || e.k === 'screech') { sfx('bell', 1); if (e.k === 'report') setTimeout(() => sfx('gasp', 0.9), 450) } else if (e.k === 'claim') sfx('click', 0.7); else if (e.k === 'vote') sfx('chips', 0.8); else if (e.k === 'ballot') sfx('wave', 0.8); else if (e.k === 'win') sfx('win')
  }

  return {
    render(s, dt) {
      S = s; time += dt; load(s)
      const doors = s.doors.join()
      if (doors !== shut) { shut = doors; G.shut = new Set(s.doors.flatMap((d) => M.doors[d].cells)); built!.doors.forEach((d, i) => (d.visible = s.doors.includes(i))) }
      if (built!.cart) { built!.cart.visible = s.cart >= 0; if (s.cart >= 0) built!.cart.position.set(s.cart, abs(sin(time * 20)) * 0.05, M.cartY! + 0.5) }
      read.read(s.ev, (e) => news(e, s))
      if (!phone) {
        if (s.phase !== phase) { if (s.phase === 'play' && phase === 'reveal') { board!.big('Bắt đầu!', s.mode === 'dem' ? 'Ngỗng chạy đi, thợ săn tới đó' : 'Đi làm việc trên điện thoại và giữ im lặng', { tone: 'gold', icon: ICON.star }); sfx('go') } else if (s.phase === 'eject') { sfx('swish'); setTimeout(() => sfx(M.bg === WATER ? 'splash' : 'land'), 2300) } else if (s.phase !== 'play') board!.clear(); phase = s.phase }
        if (s.phase === 'play' && s.prog >= 0) { if (prog >= 0 && s.prog > prog + 0.001) { const q = [0.75, 0.5, 0.25].find((q) => prog < q && s.prog >= q); if (q) { board!.big(msg('Việc làng xong {0}%', q * 100), 'Đầy thanh là phe ngỗng thắng', { tone: 'good', icon: ICON.task }); sfx('wave', 0.7) } else if (time > toldAt + 6) { toldAt = time; board!.toast('Thêm một việc làng vừa xong', { tone: 'good', icon: ICON.ok }); sfx('item', 0.5) } } prog = s.prog }
        if (s.haz === 1 && haz !== 1 && !M.roller) { board!.toast(msg('Coi chừng: {0}', msg(M.hazName)), { tone: 'bad', icon: ICON.warn }); sfx('beep', 0.6) }
        haz = s.haz
        const want = s.phase === 'meet' || s.sab?.k === 'nguy' ? 'tense' : s.phase === 'play' || s.phase === 'reveal' ? (s.mode === 'dem' ? 'horror' : 'night') : 'lounge'
        if (ctx.mode === 'tv' || ctx.mode === 'spectate') { if (want !== music) { music = want; playMusic(want) } }
        if (s.haz === 2 && built && M.cartY !== undefined && Math.floor(time * 4) !== Math.floor((time - dt) * 4)) sfx('bell', 0.25)
        tvFrame(s, dt)
      } else phoneFrame(s, dt)
      fx.update(dt)
      st.render([cam], [{ x: 0, y: 0, w: st.W, h: st.H }], dt)
    },
    resize() { st.resize(); W0 = 0 },
    dispose() { for (const k of [...birds.keys()]) drop(k); mask.tex.dispose(); board?.dispose(); ui.remove(); aimG.dispose(); trail.geometry.dispose(); st.dispose() },
  }
}

