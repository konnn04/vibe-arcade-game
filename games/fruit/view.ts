import { clamp, damp, EventReader, getLang, msg, tr, type GameView, type Text, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { mesh, paint, Particles, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { ASP, FRUIT, type Kind } from './data'
import { fruitGeo, lampGeo, wallGeo } from './models'
import type { FruitGame } from './sim'

const U = 5, DIST = 19, TEAM = ['#ff5a48', '#4a9cff'], N = 14, WALL = -2.6, { PI, sin, cos, random, min, max } = Math
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/></svg>'
interface Fig { m: THREE.Mesh; k: Kind; ax: THREE.Vector3; sp: number; hit: number }
interface Piece { m: THREE.Mesh; vx: number; vy: number; n: THREE.Vector3; s: number; tilt: number; w: number; t: number }
/** Vệt dao: dải tam giác thuôn dần về đuôi. */
class Trail {
  pts: { x: number; y: number; t: number }[] = []; private pos = new Float32Array(N * 6); private g = new THREE.BufferGeometry(); m: THREE.Mesh
  constructor(private wide: number, order: number, color: string, o: number) {
    const ix: number[] = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setIndex(ix); this.m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.m.frustumCulled = false; this.m.position.z = 1; this.m.renderOrder = 8 + order
  }
  draw(pts: Trail['pts'], time: number) {
    const n = pts.length; this.m.visible = n > 1; if (n < 2) return
    for (let i = 0; i < N; i++) { const a = pts[min(i, n - 1)], b = pts[max(0, min(i, n - 1) - 1)], c = pts[min(n - 1, i + 1)], dx = c.x - b.x, dy = c.y - b.y, l = Math.hypot(dx, dy) || 1, life = clamp(1 - (time - a.t) / 0.2, 0, 1), w = i >= n - 1 ? 0 : this.wide * life * min(1, (i + 1) / 3), k = i * 6; this.pos[k] = a.x - (dy / l) * w; this.pos[k + 1] = a.y + (dx / l) * w; this.pos[k + 2] = 0; this.pos[k + 3] = a.x + (dy / l) * w; this.pos[k + 4] = a.y - (dx / l) * w; this.pos[k + 5] = 0 }
    this.g.attributes.position.needsUpdate = true
  }
}
/** Vết nước trái cây bắn lên vách. */
function splatTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.beginPath()
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * 2 * PI, r = 30 + sin(a * 5) * 7 + sin(a * 9 + 1) * 6 + sin(a * 3 + 2) * 5; g.lineTo(64 + cos(a) * r, 64 + sin(a) * r) } g.fill()
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 44 + ((i * 7) % 13); g.beginPath(); g.arc(64 + cos(a) * r, 64 + sin(a) * r, 2.5 + (i % 4) * 1.6, 0, 2 * PI); g.fill() }
  return new THREE.CanvasTexture(c)
}
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<FruitGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(30, 1, 1, 60), pm = paint({ roughness: 0.52 }), hot = paint({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.55 }), fx = new Particles(900)
  stage.ambient('#4a3a6a', '#8a5a4a', '#3a2418', '#2a1a14', 0.55); scene.background = new THREE.Color('#1c100c')
  scene.add(fx.points, new THREE.HemisphereLight('#fff0d8', '#5a3a30', 1.15)); const sun = new THREE.DirectionalLight('#fff0d0', 2.5); sun.position.set(-5, 9, 14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, near: 2, far: 32 }); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.03; scene.add(sun)
  const wall = mesh(wallGeo(), paint({ roughness: 0.85 })); wall.castShadow = false; wall.position.z = WALL; scene.add(wall)
  const lamps = [-7.4, 7.4].map((x) => { const m = mesh(lampGeo(), paint({ roughness: 0.5, emissive: '#ff3a10', emissiveIntensity: 0.25 })); m.position.set(x, 4.4, WALL + 1); const l = new THREE.PointLight('#ff9a4a', 16, 13); l.position.z = 2.4; m.add(l); scene.add(m); return m })
  const tex = splatTex(), stains = Array.from({ length: 22 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.renderOrder = 1; scene.add(m); return { m, t: 9 } }); let stI = 0
  const geo = new Map<string, THREE.BufferGeometry>(), G = (k: Kind, s: 0 | 1 | -1) => { const q = k + s; let g = geo.get(q); if (!g) geo.set(q, (g = fruitGeo(k, s))); return g }
  const figs = new Map<number, Fig>(), pieces: Piece[] = [], colOf = (i: number, s: FruitGame) => (s.mode === 'team' ? TEAM[s.p[i].team] : ctx.players[i].color), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)
  const blades = ctx.players.map((p) => { const a = new Trail(0.2, 1, p.color, 0.85), b = new Trail(0.085, 2, '#ffffff', 1); scene.add(a.m, b.m); return { a, b, pts: [] as Trail['pts'] } })
  const hud = document.createElement('div'); hud.className = 'fv'; hud.innerHTML = '<div class="fv-tint"></div><div class="fv-pops"></div><div class="fv-top"></div><div class="fv-boss"><b></b><i><u></u></i></div><div class="fv-row"></div><div class="fv-tags"></div><div class="fv-card"></div><div class="fv-flash"></div>'; stage.hud.append(hud); const $ = (q: string) => hud.querySelector(q) as HTMLElement
  const rows = ctx.players.map((p) => { const e = document.createElement('div'); e.innerHTML = `<b>${esc(p.name)}</b><strong>0</strong><em></em>`; $('.fv-row').append(e); return { e, k: '' } }), tags = ctx.players.map((p) => { const e = document.createElement('div'); e.textContent = p.name; if (ctx.players.length < 2) e.textContent = '\u00a0'; $('.fv-tags').append(e); return e }), pops = Array.from({ length: 24 }, () => { const e = document.createElement('div'); $('.fv-pops').append(e); return e }); let popI = 0; $('.fv-row').classList.toggle('many', ctx.players.length > 6)
  let time = 0, shake = 0, topK = '', cardK = '', bossK = '', hitstop = 0, fy = 1, music = ''
  const frame = () => { const a = stage.W / stage.H; fy = a < ASP ? a / ASP : 1; cam.fov = (Math.atan(U / fy / DIST) * 360) / PI; stage.hud.style.setProperty('--u', String(clamp(min(stage.W / 64, stage.H / 36), 6, 34))) }; frame()
  const px = (x: number, y: number) => [stage.W / 2 + (x * fy * stage.H) / 2, ((1 - y * fy) / 2) * stage.H]
  const pop = (x: number, y: number, t: Text, c: string, cls = '') => { const e = pops[(popI = (popI + 1) % pops.length)], [a, b] = px(clamp(x, -1.5, 1.5), clamp(y, -0.7, 0.75)); e.textContent = tr(t); e.style.cssText = `left:${a}px;top:${b}px;color:${c}`; e.className = ''; void e.offsetWidth; e.className = 'on ' + cls }
  const stain = (x: number, y: number, c: string, r: number) => { const s = stains[(stI = (stI + 1) % stains.length)]; s.t = 0; s.m.visible = true; s.m.position.set(x * U * 1.06 + (random() - 0.5), y * U * 1.06 + (random() - 0.5), WALL + 0.24 + stI * 0.002); s.m.rotation.z = random() * 6; s.m.scale.setScalar(r * U * (3 + random())); (s.m.material as THREE.MeshBasicMaterial).color.set(c) }
  const juice = (x: number, y: number, c: string, n: number, ang: number, r: number) => { const vx = cos(ang) * 4, vy = sin(ang) * 4; fx.emit({ x: x * U, y: y * U, z: 0.5, n, spread: 4.5, vx, vy: vy + 1.5, color: c, size: 0.2 + r * 0.4, life: 0.75, gravity: 13, drag: 1, glow: 0 }); fx.emit({ x: x * U, y: y * U, z: 0.6, n: n >> 2, spread: 3, vx: vx * 0.7, vy: vy * 0.7, color: c, size: 0.42 + r, grow: -0.6, life: 0.32, drag: 3, glow: 0 }) }
  const split = (k: Kind, x: number, y: number, ang: number) => { const r = FRUIT[k].r * U; for (const s of [1, -1] as const) { const m = mesh(G(k, s), pm); m.scale.setScalar(r); m.position.set(x * U, y * U, 0); scene.add(m); pieces.push({ m, vx: -sin(ang) * s * 2.2 + cos(ang) * 0.7, vy: cos(ang) * s * 2.2 + sin(ang) * 0.7 + 2.4, n: new THREE.Vector3(-sin(ang), cos(ang), 0), s, tilt: 0.55, w: 1.1 + random() * 1.4, t: 0 }) } }
  const reader = new EventReader(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  return {
    render(s, dt) {
      time += dt; const mood = s.f.some((f) => f.k === 'vua') ? 'boss' : s.phase === 'play' && s.mode !== 'coop' && s.left < 20 ? 'action' : 'arcade'; if (mood !== music) playMusic((music = mood))
      const live = new Set<number>(), slow = s.slow > 0 ? 0.4 : 1
      for (const f of s.f) {
        live.add(f.id); let F = figs.get(f.id); if (!F) { const m = mesh(G(f.k, 0), pm); m.scale.setScalar(f.r * U); m.rotation.set(random() * 0.8, random() * 6, random() * 6); scene.add(m); figs.set(f.id, (F = { m, k: f.k, ax: new THREE.Vector3(random() - 0.3, random() - 0.5, random() * 2 - 1).normalize(), sp: 1.4 + random() * 2.2, hit: 0 })) }
        F.hit = max(0, F.hit - dt * 7); F.m.position.set(f.x * U, f.y * U, 0); F.m.material = F.hit > 0.5 && f.k !== 'vua' ? hot : pm
        if (f.k === 'vua') { F.m.rotation.set(0.1 + sin(time * 2) * 0.1, sin(time * 1.3) * 0.5, sin(time * 23) * F.hit * 0.25); F.m.scale.setScalar(f.r * U * (1 + F.hit * 0.07)) } else if (f.k === 'bom') F.m.rotation.set(0.35, sin(time * 2 + f.id) * 0.5, sin(time * 3 + f.id) * 0.5); else F.m.rotateOnAxis(F.ax, F.sp * dt * slow)
        if (f.k === 'bom' || f.k === 'phao') { v.set(f.k === 'bom' ? 0.17 : 0.13, f.k === 'bom' ? 1.55 : 1.45, 0).applyMatrix4(F.m.matrixWorld); if (random() < 0.7) fx.emit({ x: v.x, y: v.y, z: v.z, n: 1, spread: 1.6, vy: 1, color: f.k === 'bom' ? '#ffb03a' : '#ff8ac0', size: 0.24, life: 0.3, glow: 1 }) }
        if ((f.k === 'vang' || f.k === 'da') && random() < 0.4) fx.emit({ x: f.x * U, y: f.y * U, z: 0, n: 1, spread: 1.4, color: f.k === 'vang' ? '#ffe88a' : '#c8f2ff', size: 0.24, life: 0.6, glow: 1 })
      }
      for (const [id, F] of figs) if (!live.has(id)) { scene.remove(F.m); figs.delete(id) }
      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0, c = e.a >= 0 && s.p[e.a] ? colOf(e.a, s) : '#ffffff'
        switch (e.k) {
          case 'up': if (e.b === 'bom') sfx('flame', 0.35); else sfx('swish', 0.16); break
          case 'cut': { const k = e.b as Kind, D = FRUIT[k]; split(k, x, y, e.z ?? 0); juice(x, y, D.juice, k === 'vua' ? 90 : D.r > 0.18 ? 30 : 20, e.z ?? 0, D.r); stain(x, y, D.juice, D.r); sfx('slash', 0.55); sfx('splat', k === 'vua' ? 1 : 0.35); if (D.r > 0.18) shake = max(shake, 0.1); break }
          case 'tap': { const k = e.b as Kind; for (const F of figs.values()) if (F.k === k && Math.hypot(F.m.position.x / U - x, F.m.position.y / U - y) < 0.3) F.hit = 1; juice(x, y, FRUIT[k].juice, 7, e.z ?? 0, 0.1); sfx(k === 'dua' ? 'wood' : 'hit', 0.6); shake = max(shake, 0.07); break }
          case 'pts': pop(x, y + 0.06, (e.b > 0 ? '+' : '') + e.b, e.b < 0 ? '#ff6a5a' : c, e.b >= 60 ? 'big' : ''); break
          case 'combo': pop(x, y + 0.16, msg('{0} trái! +{1}', e.b, e.z ?? 0), c, 'combo'); sfx(e.b >= 5 ? 'payout' : 'bell', 0.7); if (e.b >= 5) sfx('ooh', 0.5); break
          case 'bom': fx.boom(x * U, y * U, 0.5, 1.5); sfx('boom'); shake = 0.7; $('.fv-flash').animate([{ opacity: 0.85 }, { opacity: 0 }], 320); pop(x, y - 0.12, 'Bom!', '#ff6a5a', 'big'); break
          case 'gift': pop(x, y + 0.2, e.b === 'da' ? 'Chậm lại!' : e.b === 'vang' ? 'Nhân đôi điểm!' : 'Mưa trái cây!', '#ffe04a', 'combo'); sfx(e.b === 'da' ? 'ice' : e.b === 'vang' ? 'magic' : 'launch', 0.9); break
          case 'life': sfx('lose', 0.6); pop(x, y, '✕', '#ff5a48', 'big'); shake = max(shake, 0.25); break
          case 'boss': sfx('roar'); break
          case 'king': fx.boom(x * U, y * U, 0, 2.2); for (let i = 0; i < 5; i++) stain(x + (random() - 0.5), y + (random() - 0.5) * 0.8, '#ffe86a', 0.3); sfx('crowd', 0.8); shake = 0.9; hitstop = 0.16; break
          case 'go': sfx('go'); break
          case 'tick': sfx('tick'); break
        }
      })
      hitstop = max(0, hitstop - dt); const q = dt * slow * (hitstop ? 0.15 : 1)
      for (let i = pieces.length; i--; ) { const p = pieces[i]; p.t += q; p.vy -= 11 * q; p.m.position.x += p.vx * q; p.m.position.y += p.vy * q; p.m.position.z += q * 0.8; p.tilt = min(2.2, p.tilt + p.w * q); v.copy(p.n).multiplyScalar(cos(p.tilt)); v.z = -p.s * sin(p.tilt); p.m.quaternion.setFromUnitVectors(up, v.normalize()); if (p.m.position.y < -U / fy - 2) { scene.remove(p.m); pieces.splice(i, 1) } }
      for (const d of stains) if (d.m.visible) { d.t += dt; (d.m.material as THREE.MeshBasicMaterial).opacity = clamp(2.2 - d.t * 0.45, 0, 1) * 0.5; d.m.position.y -= dt * 0.06; if (d.t > 4.9) d.m.visible = false }
      s.p.forEach((p, i) => {
        const B = blades[i], x = p.x * U, y = p.y * U, last = B.pts[0]
        if (p.d) { if (!last || Math.hypot(last.x - x, last.y - y) > 0.06) { if (last && time - last.t > 0.25) B.pts.length = 0; B.pts.unshift({ x, y, t: time }) } } while (B.pts.length > N || (B.pts.length && time - B.pts[B.pts.length - 1].t > 0.2)) B.pts.pop()
        ;(B.a.m.material as THREE.MeshBasicMaterial).color.set(p.stun > 0 ? '#6a6474' : colOf(i, s)); B.a.draw(B.pts, time); B.b.draw(B.pts, time); if (p.d && p.x2 > 0 && random() < 0.5) fx.emit({ x, y, z: 1, n: 1, spread: 1, color: '#ffe04a', size: 0.22, life: 0.4, glow: 1 })
        const T = tags[i], [a, b] = px(p.x, p.y); T.style.transform = `translate(${a}px,${b}px)`; T.style.color = colOf(i, s); T.classList.toggle('on', p.o || (p.d && s.p.length > 1)); T.classList.toggle('dot', p.o && !p.d); T.classList.toggle('stun', p.stun > 0)
        const k = [p.pts, p.x2 > 0, p.stun > 0, colOf(i, s), getLang()].join(), R = rows[i]; if (k !== R.k) { R.k = k; R.e.style.setProperty('--c', colOf(i, s)); R.e.querySelector('strong')!.textContent = String(p.pts); R.e.querySelector('em')!.textContent = p.stun > 0 ? tr('Dao mẻ') : p.x2 > 0 ? '×2' : '' }
      })
      const lang = getLang(), sec = Math.ceil(s.left), T = [0, 1].map((t) => s.p.filter((p) => p.team === t).reduce((a, p) => a + p.pts, 0)), tk = [sec, s.phase, s.lives, s.wave, s.mode === 'team' ? T : '', lang].join()
      if (tk !== topK) { topK = tk; const clock = `<b class="${sec <= 10 && s.phase === 'play' ? 'hot' : ''}">${sec}</b>`; $('.fv-top').innerHTML = s.phase === 'over' ? '' : s.mode === 'coop' ? `<span>${tr(msg('Đợt {0}', s.wave))}</span><div class="h">${[0, 1, 2].map((i) => HEART.replace('<svg', `<svg class="${i < s.lives ? 'on' : ''}"`)).join('')}</div>` : s.mode === 'team' ? `<span style="color:${TEAM[0]}">${T[0]}</span>${clock}<span style="color:${TEAM[1]}">${T[1]}</span>` : clock }
      const boss = s.f.find((f) => f.k === 'vua'), bk = boss ? boss.hp + lang : ''; if (bk !== bossK) { bossK = bk; $('.fv-boss').classList.toggle('on', !!boss); if (boss) { $('.fv-boss b').textContent = tr('Sầu Riêng Vua, xúm vào chém!'); $('.fv-boss u').style.width = `${(boss.hp / boss.max) * 100}%` } }
      const ck = s.phase === 'play' ? (s.t < 0.8 ? 'go' : '') + lang : s.phase + lang + s.wait; if (ck !== cardK) { cardK = ck; $('.fv-card').innerHTML = s.wait ? `<h2>${tr('Bật cam điện thoại')}</h2><p>${tr(msg('Dựng điện thoại lên, cam trước nhìn vào bạn. Còn chờ {0} người', s.wait))}</p>` : s.phase === 'ready' ? `<h2>${tr(s.mode === 'coop' ? 'Cùng giữ vườn' : s.mode === 'team' ? 'Hai đội' : 'Đấu điểm')}</h2><p>${tr(s.mode === 'coop' ? 'Rơi ba trái là thua, đừng chạm bom' : 'Chém nhiều trái một nhát, đừng chạm bom')}</p>` : s.phase === 'play' ? (s.t < 0.8 ? `<h2 class="go">${tr('Chém!')}</h2>` : '') : `<h2 class="go">${tr(s.mode === 'coop' ? 'Hết tim!' : 'Hết giờ!')}</h2>` }
      hud.classList.toggle('cold', s.slow > 0); lamps.forEach((l, i) => { l.rotation.z = sin(time * 1.1 + i * 2) * 0.06 }); fx.update(q || dt); shake = max(0, shake - dt * 1.9); cam.position.set(sin(time * 61) * shake * 0.3, cos(time * 47) * shake * 0.3, DIST); cam.rotation.z = sin(time * 53) * shake * 0.012
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); frame() }, dispose: () => { tex.dispose(); stage.dispose() },
  }
}
