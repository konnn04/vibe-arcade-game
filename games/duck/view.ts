import { clamp, damp, EventReader, getLang, msg, tr, type GameView, type Text, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { mesh, paint, Particles, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { ASP, CAM, DUCK, GUNS, POWER, STAGES, TY, world, type Kind } from './data'
import { bodyGeo, propGeo, wingGeo } from './models'
import { comboMul, type Bird, type DuckGame } from './sim'
import { build, LOOKS } from './world'

const TEAM = ['#ff4b3e', '#2f8bff'], FEATHER: Partial<Record<Kind, string>> = { vit: '#c89868', le: '#5a9ad8', vang: '#ffd23f', mu: '#a8b070', me: '#ffffff', con: '#ffe04a', ga: '#ffffff', vua: '#a86aff', may: '#c8d4e4', rong: '#ff5a3a', go: '#ff8a3a', dia: '#ff6a2a', bong: '#ff5a8a' }
interface Fig { g: THREE.Group; b: THREE.Mesh; w: THREE.Mesh[]; pr?: THREE.Mesh; yaw: number; fl: number; k: Kind; sp: number }
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<DuckGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(CAM.fov, 1, 0.3, 260), hemi = new THREE.HemisphereLight('#fff', '#6a8a5a', 1.1), sun = new THREE.DirectionalLight('#fff', 2.4), pm = paint({ roughness: 0.6 }), hot = paint({ roughness: 0.6 }), warm = paint({ roughness: 0.6 })
  hot.emissive.set('#ffffff'); hot.emissiveIntensity = 0.75; warm.emissive.set('#ff5a3a'); warm.emissiveIntensity = 0.28; sun.position.set(9, 22, 6); sun.target.position.set(0, 2, -18); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 70 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target)
  const fx = new Particles(2200); scene.add(fx.points); fx.points.renderOrder = 8; let time = 0, shake = 0, place = -1, W: ReturnType<typeof build> | null = null, dark = 0, cardK = '', topK = '', bossK = '', fx0 = 1, fy0 = 1
  // Đêm tối: một tấm che cả màn hình, thủng ở chỗ từng đèn pin
  const U = { uL: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uK: { value: 0 }, uA: { value: 1 } }, night = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform vec3 uL[8]; uniform float uK,uA; varying vec2 vP; void main(){ float d=1.; for(int i=0;i<8;i++){ if(uL[i].z<=0.) continue; vec2 q=(vP-uL[i].xy)*vec2(uA,1.); d*=smoothstep(uL[i].z*.45,uL[i].z,length(q)); } gl_FragColor=vec4(.012,.02,.06,d*.93*uK); }' })); night.frustumCulled = false; night.renderOrder = 20; scene.add(night)
  const geo = new Map<Kind, [THREE.BufferGeometry, THREE.BufferGeometry | null]>(), prop = propGeo(), figs = new Map<number, Fig>()
  const make = (b: Bird): Fig => { let G = geo.get(b.k); if (!G) geo.set(b.k, (G = [bodyGeo(b.k), wingGeo(b.k)])); const g = new THREE.Group(), m = mesh(G[0], pm); g.add(m); const w = G[1] ? [1, -1].map((s) => { const q = mesh(G![1]!, pm); q.position.set(-0.05, 0.22, s * 0.42); q.scale.z = s; m.add(q); return q }) : []; let pr: THREE.Mesh | undefined; if (b.k === 'may') { pr = mesh(prop, pm); pr.position.set(-0.2, 0.82, 0); m.add(pr) } scene.add(g); return { g, b: m, w, pr, yaw: b.vx < 0 ? Math.PI : 0, fl: 0, k: b.k, sp: 0 } }
  const beams = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.07, 1, 6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.renderOrder = 9; scene.add(m); return { m, t: 9 } }); let beamI = 0
  const colOf = (i: number, s: DuckGame) => (s.mode === 'team' ? TEAM[s.p[i].team] : ctx.players[i].color), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)
  const hud = document.createElement('div'); hud.className = 'dv'; hud.innerHTML = '<div class="dv-splat"></div><div class="dv-aims"></div><div class="dv-pops"></div><div class="dv-top"></div><div class="dv-boss"><b></b><i><u></u></i></div><div class="dv-row"></div><div class="dv-card"></div>'; stage.hud.append(hud); const $ = (q: string) => hud.querySelector(q) as HTMLElement
  const aims = ctx.players.map((p) => { const e = document.createElement('div'); e.className = 'dv-aim'; e.innerHTML = `<svg viewBox="-50 -50 100 100"><g class="o"><circle r="30"/><path d="M0-44v20M0 44V24M-44 0h20M44 0H24"/></g><g class="c"><circle r="30"/><path d="M0-44v20M0 44V24M-44 0h20M44 0H24"/><circle class="d" r="4"/></g></svg><em></em><b>${esc(p.name)}</b>`; $('.dv-aims').append(e); return { e, k: '' } })
  const cards = ctx.players.map((p) => { const e = document.createElement('div'); e.className = 'dv-p'; e.innerHTML = `<b>${esc(p.name)}</b><strong>0</strong><span></span>`; $('.dv-row').append(e); return { e, k: '' } }), pops = Array.from({ length: 20 }, () => { const e = document.createElement('div'); $('.dv-pops').append(e); return e }); let popI = 0
  const reader = new EventReader(), frame = () => { const a = stage.W / stage.H; fx0 = a > ASP ? ASP / a : 1; fy0 = a < ASP ? a / ASP : 1; cam.fov = (Math.atan(TY / fy0) * 360) / Math.PI; stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 64, stage.H / 36), 6, 34))) }; frame()
  /** Toạ độ ngắm ra điểm ảnh; màn hình không phải 16:9 thì khung ngắm vẫn nằm trọn ở giữa. */
  const px = (x: number, y: number) => [((x * fx0 + 1) / 2) * stage.W, ((1 - y * fy0) / 2) * stage.H]
  const pop = (x: number, y: number, t: Text, c: string, big = false) => { const e = pops[(popI = (popI + 1) % pops.length)], [a, b] = px(clamp(x, -0.9, 0.9), clamp(y, -0.7, 0.68)); e.textContent = tr(t); e.style.cssText = `left:${a}px;top:${b}px;color:${c};${big ? 'font-size:2.5em;' : ''}`; e.className = ''; void e.offsetWidth; e.className = 'on' }
  const at = (x: number, y: number, d: number) => { const [a, b, c] = world(x, y, d); return { x: a, y: b, z: c } }, puff = (x: number, y: number, d: number, k: Kind, n = 14) => fx.emit({ ...at(x, y, d), n, spread: 5, vy: 1, color: FEATHER[k] ?? '#ffffff', size: 0.34, life: 0.9, gravity: 4, drag: 2.4, glow: 0.1 })
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  return {
    render(s, dt) {
      time += dt; const S = STAGES[s.stage]; if (S.at !== place) { place = S.at; if (W) { scene.remove(W.g); W.g.traverse((o: any) => o.geometry?.dispose()) } W = build(S.at, pm); scene.add(W.g); const L = LOOKS[place]; stage.ambient(...L.sky, L.ground, 0.45); scene.fog = new THREE.Fog(L.fog, 40, 130); sun.color.set(L.sun); sun.intensity = L.sunK; hemi.intensity = L.hemi; playMusic(L.music) }
      W!.tick(time); const live = new Set<number>()
      for (const b of s.b) {
        live.add(b.id); let f = figs.get(b.id); if (!f) figs.set(b.id, (f = make(b))); const D = DUCK[b.k], [x, y, z] = world(b.x, b.y, b.d), sleepy = s.slow > 0 && !b.st, row = S.mode === 'row' && (b.k === 'go' || b.k === 'ga'); f.g.position.set(x, y, z); f.fl = Math.max(0, f.fl - dt * 9); f.b.material = f.fl > 0.3 ? (D.boss ? warm : hot) : pm; f.g.scale.setScalar(D.s * (1 + f.fl * (D.boss ? 0.04 : 0.12)))
        if (b.k === 'dia') f.b.rotation.set(0.5, time * 14, 0.3 * Math.sign(b.vx)); else if (b.k === 'trung') { f.b.rotation.set(time * 5, 0, time * 7) } else if (b.k === 'qua' || b.k === 'bong' || b.k === 'bom') f.b.rotation.set(0, b.k === 'bom' ? time * 2 : Math.sin(time + b.id) * 0.5, Math.sin(time * 1.7 + b.id) * 0.14)
        else {
          f.yaw = damp(f.yaw, b.vx < 0 ? Math.PI + (D.boss ? 0.75 : 0.42) : -(D.boss ? 0.75 : 0.42), 7, dt)
          if (b.st === 1) { f.sp += dt * (D.boss ? 4 : 11); f.b.rotation.set(0, f.yaw, 0); f.b.rotateZ(-1.1 - f.sp * 0.4); f.b.rotateX(f.sp); f.w.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * (0.9 + Math.sin(time * 40) * 0.3) }) }
          else { f.b.rotation.set(0, f.yaw, 0); f.b.rotateZ(row ? Math.sin(b.x * 16) * 0.12 : clamp(b.vy * 0.75, -0.6, 0.8)); const sp = D.boss ? 7 : b.k === 'le' || b.k === 'vang' ? 26 : 17; const fl = Math.sin(time * (sleepy ? 5 : sp) + b.id * 2) * 0.85 + 0.15; f.w.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * fl }); if (row) f.g.position.y += Math.abs(Math.sin(b.x * 16)) * 0.12 }
          if (f.pr) f.pr.rotation.y = time * 30
        }
        if (b.k === 'vang' && Math.random() < 0.3) fx.emit({ x, y, z, n: 1, spread: 0.8, color: '#ffe88a', size: 0.24, life: 0.6, glow: 1 }); if (b.k === 'bom' && Math.random() < 0.5) fx.emit({ x: x + 0.1, y: y + 1.05, z, n: 1, spread: 1, color: '#ffb03a', size: 0.2, life: 0.25, glow: 1 }); if (D.boss && b.hp < b.max * 0.4 && Math.random() < 0.3) fx.emit({ x, y, z: z - 0.5, n: 1, spread: 1.5, vy: 1.5, color: b.k === 'may' ? '#4a4458' : '#6a4a6a', size: 0.8, grow: 1, life: 0.8, glow: 0 }); if (b.k === 'rong' && !b.st && Math.random() < 0.5) fx.emit({ x: x + Math.cos(f.yaw) * 4, y: y + 2, z: z + 1.4, n: 1, spread: 1.2, color: '#ff8a2a', size: 0.45, life: 0.35, glow: 1 }); if (sleepy && Math.random() < 0.02) fx.emit({ x, y: y + 1, z, n: 2, vy: 1.4, spread: 0.5, color: '#c8e8ff', size: 0.3, life: 0.9, glow: 0.6 })
      }
      for (const [id, f] of figs) if (!live.has(id)) { scene.remove(f.g); figs.delete(id) }
      const flash = (x: number, y: number, k?: Kind) => { let best: Fig | null = null, q = 9; for (const b of s.b) if (!k || b.k === k) { const d = Math.hypot(b.x - x, b.y - y); if (d < q) { q = d; best = figs.get(b.id) ?? null } } if (best && q < 0.5) best.fl = 1 }
      reader.read(s.ev, (e) => {
        const c = e.a >= 0 && s.p[e.a] ? colOf(e.a, s) : '#ffffff', x = e.x ?? 0, y = e.y ?? 0, d = e.z ?? 16
        switch (e.k) {
          case 'shot': { sfx(['pistol', 'shotgun', 'sniper'][e.z ?? 0], 0.5); const B = beams[(beamI = (beamI + 1) % beams.length)], a = at(x * 0.5, -1.05, 3.4), b = at(x, y, 19); v.set(a.x, a.y, a.z); v2.set(b.x, b.y, b.z); B.m.position.copy(v).lerp(v2, 0.5); B.m.scale.set(1, v.distanceTo(v2), 1); B.m.quaternion.setFromUnitVectors(up, v2.sub(v).normalize()); (B.m.material as THREE.MeshBasicMaterial).color.set(c); B.m.visible = true; B.t = 0; const A = aims[e.a].e; A.classList.remove('hit', 'miss'); void A.offsetWidth; A.classList.add(e.b ? 'hit' : 'miss'); if (!e.b) fx.emit({ ...at(x, y, 20), n: 5, spread: 1.6, color: c, size: 0.22, life: 0.3, glow: 0.8 }); if (s.p[e.a].pow === 'big') { fx.boom(b.x, b.y, b.z, 0.8); shake = Math.max(shake, 0.15) } break }
          case 'hit': puff(x, y, d, e.b); sfx(e.b === 'dia' ? 'brick' : e.b === 'bong' ? 'can' : e.b === 'go' ? 'wood' : e.b === 'trung' ? 'splat' : 'hit', 0.8); if (e.b === 'vang') { sfx('payout', 0.8); fx.emit({ ...at(x, y, d), n: 34, spread: 7, vy: 3, color: '#ffe04a', size: 0.36, life: 1, gravity: 7, glow: 1 }) } break
          case 'tank': flash(x, y, e.b); sfx(e.b === 'mu' || e.b === 'may' ? 'metal' : 'hit', 0.8); puff(x, y, e.b === 'mu' ? 18 : 21, e.b, 5); if (DUCK[e.b as Kind].boss) shake = Math.max(shake, 0.12); break
          case 'pts': pop(x, y + 0.07, (e.b > 0 ? '+' : '') + e.b, e.b < 0 ? '#ff6a5a' : c, e.b >= 500); break
          case 'oops': sfx('lose', 0.6); puff(x, y, 17, e.b, 10); pop(x, y - 0.1, 'Đừng bắn!', '#ff6a5a', true); break
          case 'lost': pop(x, y, 'Trượt chuỗi', '#c8b8e0'); break
          case 'boom': { const q = at(x, y, d); fx.boom(q.x, q.y, q.z, 2); sfx('boom'); shake = 0.6; break }
          case 'gift': sfx('item'); pop(x, y, POWER[e.b as keyof typeof POWER].name, '#ffe04a', true); fx.emit({ ...at(x, y, 15), n: 30, spread: 6, color: '#4ac8ff', size: 0.3, life: 0.7, glow: 1 }); break
          case 'egg': sfx('launch', 0.4); break
          case 'splat': sfx('splat', 1.1); shake = 0.45; break
          case 'thud': { const q = at(x, y, d); fx.emit({ ...q, n: 8, spread: 2.5, vy: 3, color: place === 1 ? '#d8f4ff' : '#a8d868', size: 0.3, life: 0.5, gravity: 9, glow: 0.1 }); sfx(place === 1 ? 'splash' : 'land', 0.5); break }
          case 'boss': sfx('roar'); shake = 0.7; playMusic('boss'); break
          case 'boss0': { const q = at(x, y, 22); for (let i = 0; i < 3; i++) fx.boom(q.x + (i - 1) * 2, q.y + i, q.z, 2); sfx('boom'); sfx('crowd', 0.8); shake = 1; break }
          case 'rel': sfx('mag', 0.35); break
          case 'full': sfx('rack', 0.35); break
          case 'dry': sfx('empty', 0.3); break
          case 'card': sfx('bell', 0.6); if (STAGES[s.stage].at === place && !STAGES[s.stage].boss) playMusic(LOOKS[place].music); break
          case 'go': sfx('go'); break
          case 'tick': sfx('tick'); break
          case 'sum': sfx(s.pass ? 'win' : 'lose'); break
        }
      })
      for (const B of beams) if (B.m.visible) { B.t += dt; (B.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - B.t * 7); if (B.t > 0.12) B.m.visible = false }
      dark = damp(dark, S.dark && s.phase !== 'sum' ? 1 : 0, 3, dt); U.uK.value = dark; U.uA.value = stage.W / stage.H; night.visible = dark > 0.02
      s.p.forEach((p, i) => {
        const A = aims[i], [x, y] = px(p.x, p.y), c = colOf(i, s), G = GUNS[p.gun], mul = comboMul(p.combo); A.e.style.transform = `translate(${x}px,${y}px)`; U.uL.value[i].set(p.x * fx0, p.y * fy0, 0.4 * fy0); const ammo = p.pow === 'rapid' ? '∞' : p.rel ? '···' : '●'.repeat(p.ammo) + '○'.repeat(Math.max(0, G.ammo - p.ammo)), k = [c, ammo, mul, p.gun].join()
        if (k !== A.k) { A.k = k; A.e.style.setProperty('--c', c); A.e.dataset.g = String(p.gun); A.e.querySelector('em')!.textContent = ammo }
        const q = [p.pts, p.combo, p.pow, c, getLang()].join(), C = cards[i]; if (q !== C.k) { C.k = q; C.e.style.setProperty('--c', c); C.e.querySelector('strong')!.textContent = String(p.pts); C.e.querySelector('span')!.textContent = p.pow ? tr(POWER[p.pow].name) : mul > 1 ? `×${mul} · ${p.combo}` : p.combo > 1 ? String(p.combo) : ''; C.e.classList.toggle('hot', mul > 1 || !!p.pow) }
      })
      for (let i = s.p.length; i < 8; i++) U.uL.value[i].z = 0
      const sp = s.splat.map((q) => q.id + ':' + Math.ceil(q.t * 12)).join(); if (sp !== hud.dataset.sp) { hud.dataset.sp = sp; $('.dv-splat').innerHTML = s.splat.map((q) => { const [a, b] = px(q.x, q.y); return `<svg viewBox="-60 -60 120 140" style="left:${a}px;top:${b}px;opacity:${clamp(q.t, 0, 1)};translate:0 ${(3 - q.t) * 1.2}em"><path d="M-10-46C8-58 22-40 36-34S58-10 48 4 46 30 34 32 34 66 28 66 20 38 10 40-4 74-10 74-14 42-26 38-58 30-50 8-54-20-40-28-24-38-10-46Z" fill="#fffdf4" stroke="#e8dcc0" stroke-width="3"/><circle cx="2" cy="-4" r="19" fill="#ffb81a"/><circle cx="-4" cy="-10" r="6" fill="#ffe08a"/></svg>` }).join('') }
      const lang = getLang(), sec = Math.ceil(s.left), T = [0, 1].map((t) => s.p.filter((p) => p.team === t).reduce((a, p) => a + p.pts, 0)), tk = [sec, s.total, s.phase, s.round, s.x2, T, lang, s.slow > 0].join()
      if (tk !== topK) { topK = tk; const clock = `<b class="${sec <= 10 && s.phase === 'play' ? 'hot' : ''}">${sec}</b>`; $('.dv-top').innerHTML = s.phase === 'over' ? '' : (s.mode === 'camp' ? `<span>${tr(msg('Màn {0}', s.stage + 1))}</span>${clock}${s.quota ? `<span class="q"><i style="width:${Math.min(100, (s.total / s.quota) * 100)}%"></i>${tr(msg('Cả nhóm {0}/{1}', s.total, s.quota))}</span>` : ''}` : s.mode === 'team' ? `<span style="background:${TEAM[0]}">${T[0]}</span>${clock}<span style="background:${TEAM[1]}">${T[1]}</span>` : `<span>${tr(msg('Vòng {0}/{1}', s.round + 1, s.rounds))}</span>${clock}`) + (s.x2 ? '<span class="x">×2</span>' : '') }
      const boss = s.b.find((b) => DUCK[b.k].boss && !b.st), bk = boss ? `${boss.k}${Math.ceil((boss.hp / boss.max) * 100)}${lang}` : ''; if (bk !== bossK) { bossK = bk; const e = $('.dv-boss'); e.classList.toggle('on', !!boss); if (boss) { e.querySelector('b')!.textContent = tr(DUCK[boss.k].name); (e.querySelector('u') as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.max) * 100)}%` } }
      const ck = s.phase === 'play' ? (s.t < 0.8 ? 'go' : '') + lang : s.phase + s.round + lang + s.wait; if (ck !== cardK) {
        cardK = ck; const e = $('.dv-card'); e.className = 'dv-card ' + s.phase; if (s.wait) e.innerHTML = `<div><h2>${tr('Bật cam điện thoại')}</h2><p>${tr(msg('Dựng điện thoại lên, cam trước nhìn vào bạn. Còn chờ {0} người', s.wait))}</p></div>`; else if (s.phase === 'ready') { const goal = S.boss ? msg('Hạ trùm trong {0} giây', S.secs) : s.quota ? msg('Cần {0} điểm', s.quota) : s.x2 ? 'Vòng chót, điểm nhân đôi' : ''; e.innerHTML = `<div><small>${tr(s.mode === 'camp' ? msg('Màn {0}', s.stage + 1) : msg('Vòng {0}/{1}', s.round + 1, s.rounds))}</small><h2>${tr(S.name)}</h2><p>${tr(S.rule)}</p>${goal ? `<strong>${tr(goal)}</strong>` : ''}</div>` }
        else if (s.phase === 'play') e.innerHTML = s.t < 0.8 ? `<h2 class="go">${tr('Bắn!')}</h2>` : ''
        else { const top = [...s.p].map((p, i) => ({ p, i })).sort((a, b) => b.p.got - a.p.got || b.p.pts - a.p.pts); e.innerHTML = `<div><h2>${s.mode === 'camp' ? tr(s.pass ? 'Qua màn!' : S.boss ? 'Trùm chạy mất!' : 'Chưa đủ điểm!') : tr('Hết giờ!')}</h2>${s.mode === 'camp' ? `<div class="st">${[1, 2, 3].map((n) => `<svg viewBox="0 0 24 24" class="${s.pass >= n ? 'on' : ''}" style="animation-delay:${n * 0.25}s"><path d="m12 2 3 7 7 .6-5.3 4.7 1.6 7.2L12 17.6 5.7 21.5l1.600-7.200L2 9.600 9 9z"/></svg>`).join('')}</div>` : ''}<ul>${top.map(({ p, i }) => `<li style="--c:${colOf(i, s)}"><b>${esc(ctx.players[i].name)}</b><span>${tr(msg('{0} con', p.got))}</span><strong>${p.pts}</strong></li>`).join('')}</ul></div>` }
      }
      hud.classList.toggle('calm', s.phase !== 'play'); fx.update(dt); shake = Math.max(0, shake - dt * 1.7); cam.position.set(Math.sin(time * 61) * shake * 0.16, CAM.h + Math.cos(time * 47) * shake * 0.16, 0); cam.rotation.set(CAM.pitch, 0, Math.sin(time * 53) * shake * 0.008)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); frame() }, dispose: () => stage.dispose(),
  }
}
