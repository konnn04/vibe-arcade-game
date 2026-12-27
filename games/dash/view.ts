import { clamp, damp, EventReader, getLang, rng, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, canvasTex, Hero, mesh, paint, Particles, POSES, scatter, sky, Stage, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { barAng, course, MAPS, orb, pose, wind, type Course, type Hz, type Pc } from './course'
import { SINK } from './body'
import { geo } from './models'
import { nest, type DashGame, type Pl } from './sim'

const { sin, cos, PI, max, min, abs, hypot } = Math
interface HV { h: Hero; g: THREE.Group; ph: number; vy: number; y: number; tag: HTMLElement; sh: THREE.Mesh; buoy: THREE.Mesh; egg: THREE.Mesh; kite: THREE.Mesh; fl: number; px: number; pz: number; sp: number }
interface PV { p: Pc; o: THREE.Object3D; brk: number; vy: number }
/** Dựng hình một tấm sàn, gốc ở mặt trên. */
function slab(B: Builder, p: Pc, at: [number, number, number] = [0, 0, 0], sl = 0) {
  const { hx, hz, h } = p, rx = Math.atan(sl), k = 1 / cos(rx), put = (w: number, hh: number, d: number, c: string, x: number, y: number, z: number) => B.bevel(w, hh, d * k, Math.min(0.05, hh * 0.3), c, [at[0] + x, at[1] + y - z * sl, at[2] + z], [rx, 0, 0])
  if (p.m === 'bam') { const n = Math.round((hz * 2) / 0.42), d = (hz * 2) / n; for (let i = 0; i < n; i++) B.cyl(0.19, 0.19, hx * 2, i % 5 === 0 ? '#c09a42' : i % 2 ? '#dcb95e' : '#e8c978', [at[0], at[1] - 0.17, at[2] - hz + d * (i + 0.5)], [0, 0, PI / 2], 8); for (const s of [-1, 1]) B.cyl(0.15, 0.15, hz * 2, '#8a6a2c', [at[0] + s * hx * 0.72, at[1] - 0.46, at[2]], [PI / 2, 0, 0], 8) }
  else if (p.m === 'plank') { const n = Math.max(2, Math.round((hz * 2) / 0.95)), d = (hz * 2) / n; for (let i = 0; i < n; i++) put(hx * 2, 0.24, d - 0.06, ['#d09a62', '#c48c54', '#dba872'][(i * 7) % 3], 0, -0.12, -hz + d * (i + 0.5)); for (const s of [-1, 0, 1]) put(0.3, h, hz * 2, '#7c5230', s * hx * 0.8, -0.24 - h / 2, 0) }
  else if (p.m === 'crate') { put(hx * 2 - 0.06, h, hz * 2 - 0.06, '#b07a44', 0, -h / 2 - 0.05, 0); for (let i = 0; i < 4; i++) put((hx * 2) / 4 - 0.07, 0.14, hz * 2 - 0.04, i % 2 ? '#d8a468' : '#e4b47a', -hx + ((i + 0.5) * hx) / 2, -0.07, 0); for (const s of [-1, 1]) put(hx * 2, 0.16, 0.12, '#e8402e', 0, -h * 0.55, s * (hz - 0.02)) }
  else if (p.m === 'stone') { const nx = 4, nz = Math.round(hz), w = (hx * 2) / nx, d = (hz * 2) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(w - 0.07, 0.4, d - 0.07, ['#b8a8a0', '#a89890', '#c8bab0'][(i * 5 + j * 3) % 3], -hx + w * (i + 0.5), -0.2, -hz + d * (j + 0.5)); put(hx * 2 - 0.3, h, hz * 2 - 0.3, '#75665f', 0, -0.35 - h / 2, 0) }
  else if (p.m === 'mud') { put(hx * 2, h, hz * 2, '#7a5236', 0, -h / 2 - 0.08, 0); put(hx * 2 - 0.3, 0.1, hz * 2 - 0.3, '#a0703f', 0, -0.05, 0); for (const s of [-1, 1]) put(0.24, 0.2, hz * 2, '#6fae48', s * hx, -0.06, 0) }
  return B
}
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<DashGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(38, 1, 0.5, 1500), mat = paint({ roughness: 0.55 }), fx = new Particles(2000), reader = new EventReader()
  scene.add(sky('#2f9ad8', '#a6e2ee', '#ffe9c0'), fx.points); scene.fog = new THREE.Fog('#cfeae4', 55, 190); stage.ambient('#3aa0dc', '#b8ecf0', '#fff4d8', '#3a9a94', 0.45)
  const hemi = new THREE.HemisphereLight('#e8f8ff', '#8a9a6a', 1.1), sun = new THREE.DirectionalLight('#fff0d0', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target)
  const wt = canvasTex(256, 256, (g) => { g.fillStyle = '#2f9c9a'; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 90; i++) { const x = r() * 256, y = r() * 256; g.strokeStyle = r() > 0.5 ? 'rgba(200,255,240,.22)' : 'rgba(10,80,100,.2)'; g.lineWidth = 2 + r() * 3; for (const dx of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + dx - 20, y); g.quadraticCurveTo(x + dx, y - 7, x + dx + 20, y); g.stroke() } } }, true); wt.repeat.set(70, 70)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.22, metalness: 0.1 })); water.receiveShadow = true; scene.add(water)
  const hud = document.createElement('div'); hud.className = 'da'; stage.hud.append(hud); hud.innerHTML = '<div class="da-m"></div><div class="da-t"></div><div class="da-bar"></div><div class="da-tags"></div><div class="da-note"></div><div class="da-team"></div><div class="da-card"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, tags = $('.da-tags'), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), v3 = new THREE.Vector3(), who = ctx.players
  stage.fit = 1.6
  const size = () => stage.hud.style.setProperty('--u', String(clamp(min(stage.W / 62, stage.H / 34), 8, 34))); size(); playMusic('happy')
  let c: Course, key = '', world = new THREE.Group(), pv: PV[] = [], hv2: { h: Hz; o: THREE.Object3D; b?: THREE.Object3D }[] = [], time = 0, shake = 0, foc = new THREE.Vector3(), dist = 0, noteK = '', noteT = 0, topK = '', cardK = '', teamK = '', eggs = new Map<number, THREE.Mesh>()
  const mk = (n: string, col?: string) => mesh(geo(n, col), mat), own = new Set<THREE.BufferGeometry>(), keep = (g: THREE.BufferGeometry) => (own.add(g), g)
  const setup = (s: DashGame) => {
    scene.remove(world); own.forEach((g) => g.dispose()); own.clear(); world.traverse((o: any) => o.isInstancedMesh && o.dispose()); world = new THREE.Group(); scene.add(world); pv = []; hv2 = []; eggs.clear(); c = course(s.map, s.seed, s.k); dist = 0
    const B = new Builder(); let any = false
    for (const p of c.pcs) {
      let o: THREE.Object3D | null = null
      if (p.m === 'boat') { o = mk('boat', ['#4ab0e8', '#ff8a4a', '#ffd23f', '#e86a9a'][p.id % 4]); o.scale.set(p.hx / 1.9, 1, p.hz / 1.45) } else if (p.m === 'leaf') { o = new THREE.Group(); const l = mk('leaf', p.y < -8 ? '#3a8a6a' : p.y < -3 ? '#4a9a4a' : '#6ab84a'); l.scale.setScalar(p.hx * 1.04); l.rotation.y = p.id * 1.3; o.add(l); if (p.id % 6 === 2) { const q = mk('lotus'); q.scale.setScalar(0.6); q.position.set(p.hx * 0.6, 0, p.hx * 0.5); o.add(q) } } else if (p.m === 'drum') { o = mk('drum'); o.scale.setScalar(p.hx / 1.5) } else if (p.m === 'door') { o = new THREE.Group(); const d = mk('door', '#e0b868'); d.position.y = -2.6; o.add(d) }
      else if (p.m === 'disc') { const b = new Builder(); b.cyl(p.hx, p.hx * 0.94, p.h, '#a86a3a', [0, -p.h / 2 - 0.02, 0], undefined, 40).cyl(p.hx - 0.12, p.hx - 0.12, 0.06, '#e8c890', [0, -0.03, 0], undefined, 40).torus(p.hx - 0.08, 0.12, '#e8402e', [0, -0.08, 0], [PI / 2, 0, 0]); for (let i = 0; i < 8; i++) b.box(p.hx * 0.86, 0.03, 0.2, i % 2 ? '#e8402e' : '#ffc12e', [cos((i * PI) / 4) * p.hx * 0.52, 0, -sin((i * PI) / 4) * p.hx * 0.52], [0, (i * PI) / 4, 0]); o = mesh(keep(b.build()), mat) }
      else if (p.m === 'belt') { const t = canvasTex(64, 128, (g) => { g.fillStyle = '#4a4660'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#ffc12e'; for (const y of [0, 64]) { g.beginPath(); g.moveTo(8, y + 46); g.lineTo(32, y + 18); g.lineTo(56, y + 46); g.lineTo(56, y + 34); g.lineTo(32, y + 6); g.lineTo(8, y + 34); g.fill() } }, true); t.repeat.set(1, p.hz / 1.4); const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(p.hx * 2 - 0.2, p.hz * 2).rotateX(-PI / 2)), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.receiveShadow = true; const b = new Builder(); b.box(p.hx * 2 - 0.1, p.h, p.hz * 2, '#6a4a34', [0, -p.h / 2 - 0.02, 0]); for (const s2 of [-1, 1]) b.cyl(0.12, 0.12, p.hz * 2, '#dcb95e', [s2 * (p.hx - 0.06), 0, 0], [PI / 2, 0, 0], 8); o = new THREE.Group(); o.add(m, mesh(keep(b.build()), mat)); o.userData.t = t; if (p.cv![1] > 0) m.rotation.y = PI }
      else if (p.mv || p.dip !== undefined) o = mesh(keep(slab(new Builder(), p).build()), mat)
      if (o) { o.position.set(p.x, p.y, p.z); world.add(o); pv.push({ p, o, brk: 0, vy: 0 }) } else { slab(B, p, [p.x, p.y, p.z], p.sl); any = true; if (p.m !== 'mud') for (const x of [-1, 1]) for (const z of [-1, 1]) B.cyl(0.2, 0.24, 14, '#6a4a30', [p.x + x * p.hx * 0.82, p.y - 7.4 - z * p.hz * 0.88 * (p.sl ?? 0), p.z + z * p.hz * 0.88], undefined, 8) }
    }
    if (any) world.add(mesh(keep(B.build()), mat))
    for (const h of c.hz) {
      const g = new THREE.Group(); let b: THREE.Object3D | undefined; g.position.set(h.x, h.y, h.z)
      if (h.k === 'bar') { const q = new Builder(); q.cyl(0.34, 0.42, max(0.5, h.y > 1.5 ? h.y : 0.5) + 0.5, '#8a5a34', [0, -0.25 - (h.y > 1.5 ? h.y / 2 - 0.3 : 0), 0], undefined, 14); for (let n = 0; n < h.n!; n++) { const a = (n * PI * 2) / h.n!, L = h.L; for (let k = 0; k < 6; k++) q.cyl(h.r, h.r, L / 6, k % 2 ? '#fff4dc' : h.y > 1.5 ? '#4a8ad0' : '#e8402e', [cos(a) * L * ((k + 0.5) / 6), 0, -sin(a) * L * ((k + 0.5) / 6)], [0, a, PI / 2], 12); q.ball(h.r * 1.5, '#ffc12e', [cos(a) * L, 0, -sin(a) * L]) } g.add(mesh(keep(q.build()), mat)) }
      else if (h.k === 'pend') { b = mk('jack'); const f = mesh(keep(new Builder().cyl(0.17, 0.2, h.L + 6.5, '#e8402e', [-5.6, -h.L / 2 - 2.6, 0], undefined, 10).cyl(0.17, 0.2, h.L + 6.5, '#e8402e', [5.6, -h.L / 2 - 2.6, 0], undefined, 10).cyl(0.16, 0.16, 12, '#ffc12e', [0, 0.1, 0], [0, 0, PI / 2], 10).build()), mat); g.add(b, f) }
      else if (h.k === 'punch') { b = mk('glove'); if (h.x < 0) b.rotation.y = PI; g.add(b) } else if (h.k === 'stomp') { b = mk('pestle'); const r = new THREE.Mesh(keep(new THREE.RingGeometry(0.62, 0.98, 28).rotateX(-PI / 2)), new THREE.MeshBasicMaterial({ color: '#e8402e', transparent: true, opacity: 0.6, depthWrite: false })); r.position.y = 0.03; r.name = 'r'; g.add(b, r) }
      else if (h.k === 'roll') { b = mk('melon'); b.scale.setScalar(1.05); g.add(b) } else if (h.k === 'post') { b = mk('post'); b.scale.setScalar(h.r / 0.58); g.add(b) } else { const f = mk('fan'); b = mk('blade'); b.position.set(0, 1.7, -0.12); const q = new THREE.Group(); q.rotation.y = h.x > 0 ? -PI / 2 : PI / 2; q.position.y = -0.4; q.add(f, b); g.add(q) }
      world.add(g); hv2.push({ h, o: g, b })
    }
    const race = c.mode === 'race'
    if (race) { c.cps.forEach((q, i) => { if (i) for (const x of [-4.6, 4.6]) { const f = mk('flag', '#4ab0e8'); f.position.set(q.x + x, q.y, q.z + 0.8); world.add(f) } }); const a = mk('arch', '#e8402e'); a.position.set(0, c.pcs.at(-1)!.y, c.end); const b = mk('arch', '#2f9c6a'); b.position.set(0, 0, 1.2); world.add(a, b) }
    if (c.mode === 'egg') who.forEach((p, i) => { const q = nest(i), n = mk('nest', p.color); n.position.set(q.x, 0, q.z); world.add(n); for (let k = 0; k < 12; k++) { const e = mk('egg'); e.name = 'n' + i; e.scale.setScalar(0.62); e.position.set(q.x + cos(k * 2.4) * 0.42 * (k % 3 ? 1 : 0.4), 0.1 + (k > 6 ? 0.24 : 0), q.z + sin(k * 2.4) * 0.42); e.visible = false; world.add(e) } })
    const r = rng(s.seed + 5), put = (n: string, col: string | undefined, x: number, z: number, ry: number, k = 1, y = -5.6) => { const m = mk(n, col); m.position.set(x, y + min(0, c.low + 2), z); m.rotation.y = ry; m.scale.setScalar(k); m.castShadow = race; world.add(m) }
    const far = -c.len - 40; for (let z = 22; z > (race ? far : -46); z -= 9) for (const sd of [-1, 1]) { const x = sd * ((race ? 17 : 21) + r() * 8); if (r() < 0.62) put('house_' + Math.floor(r() * 3), undefined, x + sd * 3, z, sd > 0 ? -PI / 2 + r() * 0.5 : PI / 2 - r() * 0.5, 1.5, -3.6); else put('palm', undefined, x, z, r() * 6, 1.5, -5); if (r() < 0.55) put('stall', ['#e8402e', '#ff8a4a', '#4ab0e8', '#ffd23f'][Math.floor(r() * 4)], sd * (10.5 + r() * 3), z + 4, r() * 0.8 - 0.4 + PI / 2, 1.1, -5.6) }
    const pads = Array.from({ length: 60 }, () => ({ x: (r() - 0.5) * 60, y: min(-6, c.low - 4) + 0.06, z: 20 + r() * ((race ? far : -46) - 20), s: 0.6 + r() * 1.1, r: r() * 6 })); world.add(scatter(geo('leaf', '#4a9a5a'), mat, pads, false)); if (!race) for (let i = 0; i < 9; i++) put(i % 3 ? 'palm' : 'house_' + (i % 2), undefined, (i - 4) * 9, -34 - r() * 8, r() * 0.6 - 0.3, 1.7, -4.5)
  }
  const hv = who.map((q): HV => { const h = new Hero(q.slot, q.color), g = new THREE.Group(), sh = blobShadow(0.55), tag = document.createElement('div'), buoy = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.22, 10, 24).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: q.color, roughness: 0.3 })), egg = mk('egg'), kite = mk('kite'); buoy.position.y = 0.75; egg.position.y = 1.8; kite.position.set(0, 1, -0.5); kite.rotation.x = -0.6; h.root.scale.setScalar(0.92); g.add(h.root, buoy, egg, kite); scene.add(g, sh); tag.className = 'da-tag'; tag.style.setProperty('--c', q.color); tag.textContent = q.name; tags.append(tag); return { h, g, ph: 0, vy: 0, y: 0, tag, sh, buoy, egg, kite, fl: 0, px: 0, pz: 0, sp: 0 } })
  const poseOf = (p: Pl, v: HV, s: DashGame): Pose => {
    if (p.bub > 0) return POSES.fall(time); if (p.st > 0) return POSES.flop(time); if ((s.phase === 'end' || s.phase === 'board') && p.rk === 1 && !p.out) return POSES.cheer(time); if (p.fin && v.sp < 1) return POSES.cheer(time); if (p.dv > 0) return POSES.dive()
    if (!p.g) return v.vy > 0.6 ? POSES.jump() : POSES.fall(time); const run = clamp(v.sp / 6.4, 0, 1), b = run > 0.1 ? POSES.run(v.ph, run) : POSES.idle(time + v.h.slot); return p.hold || p.egg ? { ...b, l: [p.egg ? -2.8 : -1.5, 0.05, -0.2], r: [p.egg ? -2.8 : -1.5, 0.05, -0.2] } : b
  }
  return {
    render(s, dt) {
      time += dt; const k0 = [s.round, s.map, s.seed].join(); if (k0 !== key) { key = k0; setup(s) }
      const rt = s.phase === 'intro' ? s.t : s.rt, race = c.mode === 'race'; const wy = min(-6, c.low - 4); water.position.set(foc.x, wy + sin(time) * 0.06, foc.z); wt.offset.set(time * 0.004 + foc.x / 10, -foc.z / 10 + time * 0.006)
      const gone = new Map(s.gone), db = new Map(s.db)
      for (const v of pv) {
        const { p, o } = v; if (abs(p.z - foc.z) > 75) { o.visible = false; continue } o.visible = true; const q = pose(p, rt, c.seed); o.position.set(q.x, q.y, q.z); if (p.sp) o.rotation.y = q.a; if (p.m === 'boat') o.rotation.z = sin(time * 1.6 + p.id) * 0.03; if (q.warn) { o.position.x += sin(time * 60) * 0.05; o.position.y -= 0.08 } if (p.cv) (o.userData.t as THREE.Texture).offset.y = -((rt * abs(p.cv[1])) / 2.8) % 1
        if (p.fall) { const f = gone.get(p.id); if (f !== undefined) { const u = rt - f; o.position.x += u < SINK ? sin(time * 50) * 0.04 : 0; o.position.y -= u < SINK ? u * 0.25 : 0.2 + (u - SINK) ** 2 * 9; o.visible = u < SINK + 1.2 } else o.position.y += sin(time * 1.4 + p.id) * 0.02 }
        if (p.bn) { v.vy += (-(o.scale.y - p.hx / 1.5) * 260 - v.vy * 9) * dt; o.scale.y += v.vy * dt }
        if (p.door) { const d = db.get(p.id); if (d === 1) { v.brk += dt; o.rotation.x = -min(1.6, v.brk * 5); o.position.y -= v.brk > 0.4 ? (v.brk - 0.4) ** 2 * 14 : 2.6 * (1 - cos(min(1.57, v.brk * 5))) * 0.95; o.visible = v.brk < 1.4 } else o.rotation.z = d === 2 ? sin(time * 30) * 0.008 : 0 }
      }
      for (const { h, o, b } of hv2) {
        o.visible = abs(h.z - foc.z) < 75; if (!o.visible) continue
        if (h.k === 'bar') { o.rotation.y = barAng(h, rt); continue } if (h.k === 'fan') { b!.rotation.z = -(time * 3 + (1 - cos(h.w * rt + h.ph)) * 14); const w = wind(h, rt); if (abs(w) > 6 && Math.random() < 0.5) fx.emit({ x: h.x, y: h.y + 0.5 + Math.random() * 1.6, z: h.z + (Math.random() - 0.5) * 3.4, vx: w * 0.8, n: 1, color: '#ffffff', size: 0.22, life: 0.6, glow: 0.3 }); continue }
        const q = orb(h, rt); b!.position.set(q.x - h.x, q.y - h.y, q.z - h.z); if (h.k === 'pend') b!.rotation.z = Math.atan2(q.x - h.x, h.y - q.y); else if (h.k === 'stomp') { b!.position.y -= 0.1; const r = o.getObjectByName('r') as THREE.Mesh; (r.material as THREE.MeshBasicMaterial).opacity = 0.75 - clamp((q.y - h.y) / 4, 0, 0.6) } else if (h.k === 'roll') b!.rotation.x = (q.z - h.z) / 0.8; else if (h.k === 'post') { b!.position.y = 0; b!.rotation.y = sin(time + h.z) * 0.4 }
      }
      const lead = s.p.filter((p) => !p.fin && !p.ghost)
      s.p.forEach((p, i) => {
        const v = hv[i]; v.vy = (p.y - v.y) / max(dt, 1e-3); v.y = p.y; v.sp = damp(v.sp, min(9, hypot(p.x - v.px, p.z - v.pz) / max(dt, 1e-3)), 14, dt); v.px = p.x; v.pz = p.z; v.ph += v.sp * dt * 1.95; v.g.position.set(p.x, p.y, p.z); v.h.root.rotation.set(p.st > 0 && !p.g ? -time * 9 : p.st > 0 ? -1.3 : 0, p.ry, 0, 'YXZ'); v.h.root.position.y = p.st > 0 ? 0.35 : 0; v.h.set(poseOf(p, v, s), dt, 20)
        v.g.visible = !(p.out && p.y < c.low - 4.6 && p.y < -6); v.buoy.visible = p.bub > 0; v.egg.visible = !!p.egg; v.kite.visible = !!p.kite; v.sh.visible = v.g.visible && p.g; v.sh.position.set(p.x, p.y + 0.03, p.z); v.fl = damp(v.fl, 0, 8, dt); v.h.flash(p.kite ? '#ffd23f' : '#ffffff', p.kite ? 0.25 : v.fl); v.h.mat.transparent = p.ghost; v.h.mat.opacity = p.ghost ? 0.4 : 1
        v3.set(p.x, p.y + 2.15, p.z).project(cam); v.tag.style.transform = `translate(${((v3.x + 1) / 2) * stage.W}px, ${((1 - v3.y) / 2) * stage.H}px) translate(-50%, -100%)`; v.tag.style.display = v.g.visible && v3.z < 1 && s.phase !== 'intro' && s.phase !== 'board' ? '' : 'none'
      })
      s.eggs.concat(s.kites).forEach((e) => { let o = eggs.get(e.id); if (!o) { o = mk(c.mode === 'egg' ? 'egg' : 'kite'); world.add(o); eggs.set(e.id, o) } o.position.set(e.x, (c.mode === 'egg' && hypot(e.x, e.z) < 2.4 ? 0.7 : 0.1) + abs(sin(time * 3 + e.id)) * 0.15 + (c.mode === 'kite' ? 0.9 : 0), e.z); o.rotation.y = time }); for (const [id, o] of eggs) if (!s.eggs.some((e) => e.id === id) && !s.kites.some((e) => e.id === id)) { world.remove(o); eggs.delete(id) }
      if (c.mode === 'egg') s.p.forEach((p, i) => { let n = 0; world.traverse((o) => { if (o.name === 'n' + i) o.visible = n++ < p.got }) })
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0, z = e.z ?? 0, vol = race ? clamp(1.3 - abs(z - foc.z) / 26, 0, 1) : 1, puff = (n: number, col: string, sp: number, o = {}) => fx.emit({ x, y: y + 0.2, z, n, spread: sp, color: col, size: 0.34, life: 0.5, grow: 0.4, ...o })
        switch (e.k) {
          case 'count': sfx('tick'); break; case 'go': sfx('go'); break
          case 'jump': sfx('jump', 0.35 * vol); puff(4, '#fff4dc', 1.2); break; case 'dive': sfx('boost', 0.25 * vol); puff(6, '#fff4dc', 1.6); break; case 'land': puff(6, '#e8d8b8', 1.8); break
          case 'hit': sfx('hit', vol); shake = max(shake, 0.35 * vol); hv[who.findIndex((p) => p.id === e.a)].fl = 0.8; puff(14, '#ffd23f', 5, { glow: 1, y: y + 0.9 }); break; case 'bump': case 'post': sfx('hit', 0.4 * vol); puff(6, '#ffffff', 3); break
          case 'bounce': { sfx('boing', vol); const q = pv.find((q) => q.p.id === e.a); if (q) q.vy = -5; puff(8, '#ffe8b8', 2.4); break } case 'door': sfx('wood', 0.8 * vol); puff(18, '#e0b868', 4, { gravity: 9 }); break; case 'wall': sfx('hit', 0.6 * vol); puff(8, '#c09a42', 2); break
          case 'splash': sfx('splash', 0.9 * vol); fx.emit({ x, y: min(-5.8, c.low - 3.8), z, n: 26, spread: 2.6, vy: 6, color: '#d8fff6', size: 0.4, life: 0.8, gravity: 14 }); break; case 'leaf': puff(3, '#bff0d0', 1); break
          case 'cp': sfx('pickup', 0.3 * vol); break; case 'tow': sfx('launch', 0.4); break; case 'fin': sfx('win', 0.8); fx.emit({ x, y: y + 2, z, n: 40, spread: 5, vy: 4, color: ['#ffd23f', '#ff5a7a', '#5ad0ff'][Math.floor(Math.random() * 3)], size: 0.3, life: 1.3, gravity: 7 }); break
          case 'get': sfx('pickup', 0.5); break; case 'nest': sfx('heal', 0.6); puff(14, '#ffe27a', 2.4, { glow: 0.8 }); break; case 'rob': sfx('spin', 0.5); break; case 'kite': sfx('shield', 0.7); puff(16, '#ffd23f', 3, { glow: 0.8 }); break; case 'end': sfx('win'); break
        }
      })
      fx.update(dt); shake = max(0, shake - dt * 1.5)
      // Máy quay: đường đua bám nhóm đầu, sân đấu đứng yên nhìn trọn
      const T = new THREE.Vector3(), portrait = stage.W / stage.H < 0.9 ? 1.15 : 1; let D: number
      if (race) { const l = lead.length ? lead : s.p, z0 = min(...l.map((p) => p.z)), zs = l.filter((p) => p.z < z0 + 22), av = zs.reduce((a, p) => a + p.z, 0) / zs.length, fr = zs[0] && zs.reduce((m, p) => (p.z < m.z ? p : m)); T.set((fr?.x ?? 0) * 0.35, max(-1, zs.reduce((a, p) => a + max(p.y, c.cps[p.cp].y - 1), 0) / zs.length), (z0 + av) / 2 - 1); D = clamp(13 + (av - z0) * 0.9, 13, 23) * portrait; if (s.phase === 'intro') { const k = clamp(s.t / 3.4, 0, 1), e = k * k * (3 - 2 * k); T.set(0, (c.cps[Math.floor(e * (c.cps.length - 1))]?.y ?? 0), 2 + (c.end + 10) * e); D = 19 } }
      else { const lo = min(...s.p.filter((p) => !p.out).map((p) => p.y), 0); T.set(0, c.low < 0 ? max(c.low, lo) + 1 : 0, c.low < 0 ? -1.5 : 0.6); D = (c.mode === 'egg' ? 24 : 22) * portrait }
      if (!dist) { dist = D; foc.copy(T) } const kk = s.phase === 'intro' ? 9 : 4; dist = damp(dist, D, 2, dt); foc.set(damp(foc.x, T.x, kk, dt), damp(foc.y, T.y, 3, dt), damp(foc.z, T.z, kk, dt))
      const el2 = race ? 0.62 : 0.86; cam.position.set(foc.x + sin(time * 61) * shake * 0.3, foc.y + sin(el2) * dist + cos(time * 53) * shake * 0.3, foc.z + cos(el2) * dist); cam.lookAt(foc.x, foc.y + 0.6, foc.z - (race ? 2.5 : 0)); sun.position.set(foc.x - 16, foc.y + 34, foc.z + 14); sun.target.position.copy(foc)

      const l = getLang(), m = MAPS.find((q) => q.id === s.map)!, tk = [s.round, l, s.left, s.phase].join(); if (tk !== topK) { topK = tk; $('.da-m').innerHTML = `<b>${tr(m.name)}</b><span>${s.mode === 'one' ? '' : tr('Bài {0}/{1}', s.round + 1, s.rounds)}${c.mode === 'stay' ? ' ' + tr('Còn {0} bạn', s.left) : ''}</span>` }
      $('.da-t').textContent = s.phase === 'run' ? (race && s.t > 25 ? s.rt.toFixed(1) : String(Math.ceil(s.t))) : ''; $('.da-t').classList.toggle('hot', s.phase === 'run' && s.t < 10)
      const bar = $('.da-bar'); bar.style.display = race && s.phase !== 'intro' ? '' : 'none'; if (race) { if (bar.children.length !== s.p.length) bar.innerHTML = s.p.map((_, i) => `<i style="--c:${who[i].color}"></i>`).join(''); s.p.forEach((p, i) => ((bar.children[i] as HTMLElement).style.left = clamp((p.fin ? c.len : -p.z) / c.len, 0, 1) * 100 + '%')) }
      const nk = s.phase === 'count' ? String(Math.ceil(s.t)) : s.phase === 'run' && s.rt < 0.9 ? tr('Chạy!') : s.phase === 'end' ? tr(s.note) : s.phase === 'run' && race && s.t < 25 && s.p.some((p) => p.fin) && s.t > 22.5 ? tr('Còn 25 giây!') : ''; if (nk !== noteK) { noteK = nk; noteT = 0; $('.da-note').textContent = nk; if (s.phase === 'count' && nk) sfx('tick', 0.6) } noteT += dt; $('.da-note').style.scale = String(1 + max(0, 0.25 - noteT) * 1.6)
      const ek = c.mode === 'egg' || c.mode === 'kite' ? JSON.stringify(s.p.map((p) => Math.floor(p.got))) + s.phase : ''; if (ek !== teamK) { teamK = ek; $('.da-team').innerHTML = ek && s.phase === 'run' ? s.p.map((p, i) => `<p style="--c:${who[i].color}"><b>${esc(who[i].name)}</b> ${Math.floor(p.got)}</p>`).join('') : '' }
      const ck = s.phase === 'intro' || s.phase === 'board' ? s.phase + s.round + l : ''; if (ck !== cardK) { cardK = ck; $('.da-card').className = 'da-card ' + s.phase; $('.da-card').innerHTML = !ck ? '' : s.phase === 'intro' ? `<h2>${tr(m.name)}</h2><p>${tr(m.hint)}</p>` : `<h2>${tr(s.mode === 'knock' ? 'Ai còn trụ lại?' : 'Bảng điểm')}</h2>` + s.p.map((p, i) => ({ p, q: who[i] })).sort((a, b) => (s.mode === 'knock' ? Number(a.p.ghost) - Number(b.p.ghost) || a.p.rk - b.p.rk : b.p.score - a.p.score)).map(({ p, q }) => `<div style="--c:${q.color}" class="${p.ghost ? 'off' : ''}"><b>${esc(q.name)}</b><span>${s.mode === 'knock' ? tr(p.ghost ? 'bị loại' : 'đi tiếp') : (p.pt ? '+' + p.pt : '')}</span><strong>${s.mode === 'knock' ? '' : p.score}</strong></div>`).join('') }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() }, dispose: () => stage.dispose(),
  }
}
