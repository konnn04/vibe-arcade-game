import { clamp, damp, EventReader, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Builder, canvasTex, Hero, mesh, paint, Particles, scatter, sky, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { board, FAIRS, FEE, LEVEL, NEWS, path, ROLES, WARDS } from './board'
import { geo } from './models'
import type { TyGame } from './sim'
const { sin, cos, PI, min, max, floor, abs, hypot } = Math
const FACE: [number, number, number][] = [[0, 0, 0], [0, 0, 0], [-PI / 2, 0, 0], [0, 0, PI / 2], [0, 0, -PI / 2], [PI / 2, 0, 0], [PI, 0, 0]]
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<TyGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(28, 1, 1, 1500), mat = paint({ roughness: 0.55 }), fx = new Particles(900), reader = new EventReader(), who = ctx.players, B = board(ctx.options.map), P = path(ctx.options.map), L = B.length
  const RX = max(...P.map((p) => abs(p.x))), RZ = max(...P.map((p) => abs(p.z)))
  scene.add(sky('#4aa0d8', '#ffdca8', '#fff0d0'), fx.points); stage.ambient('#62acdc', '#ffe2b4', '#fff4e0', '#8aa86a', 0.55)
  const sun = new THREE.DirectionalLight('#ffe6bc', 2.7); sun.position.set(-RX, RX * 1.8, RX * 0.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -RX * 1.4, right: RX * 1.4, top: RX * 1.3, bottom: -RX * 1.3, near: 1, far: RX * 5 }); sun.shadow.normalBias = 0.03; scene.add(sun, new THREE.HemisphereLight('#e8f4ff', '#a89060', 1.0))
  // Mỗi ô có mảnh đất ở phía sau đường (nhìn từ máy quay), để nhà không che đường
  const lot = P.map((p) => { const nx = sin(p.a), nz = cos(p.a), inward = nx * -p.x + nz * -p.z > 0 ? 1 : -1, s = abs(nz) > 0.45 ? (nz < 0 ? 1 : -1) : -inward; return { x: p.x + nx * s * 1.62, z: p.z + nz * s * 1.62, a: Math.atan2(-nx * s, -nz * s) } })
  // Mặt đất, hồ giữa phố, đường đi
  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#7cbc5c', roughness: 1 })); ground.position.y = -0.32; ground.receiveShadow = true; scene.add(ground)
  const curve = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p.x, 0, p.z)), true), ribbon = (w: number, y: number, c: string) => { const N = 240, v: number[] = [], ix: number[] = [], t = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i <= N; i++) { curve.getPointAt((i / N) % 1, q); curve.getTangentAt((i / N) % 1, t); const l = hypot(t.x, t.z); v.push(q.x + (t.z / l) * w, y, q.z - (t.x / l) * w, q.x - (t.z / l) * w, y, q.z + (t.x / l) * w); if (i < N) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m) }
  ribbon(1.18, -0.24, '#b89468'); ribbon(1.02, -0.2, '#ecd9ac')
  const shape = (k: number) => { const s = new THREE.Shape(); P.forEach((p, i) => { const f = (hypot(p.x, p.z) - k) / hypot(p.x, p.z); if (i) s.lineTo(p.x * f, -p.z * f); else s.moveTo(p.x * f, -p.z * f) }); return new THREE.ShapeGeometry(s).rotateX(-PI / 2) }
  const sand = new THREE.Mesh(shape(3.1), new THREE.MeshStandardMaterial({ color: '#ead49a', roughness: 1 })); sand.position.y = -0.28; sand.receiveShadow = true; const water = new THREE.Mesh(shape(3.6), new THREE.MeshStandardMaterial({ color: '#3fb4cc', roughness: 0.12, metalness: 0.15 })); water.position.y = -0.24; water.receiveShadow = true; scene.add(sand, water)
  // Ô tròn: vành theo phường, chữ luôn thẳng với người xem
  const KC: Record<string, string> = { gate: '#ffc12e', dock: '#3f9fd8', news: '#5a7af0', tax: '#5a6a90', jam: '#c8502e', fair: '#35a89c', tea: '#c89a4a' }, S = new Builder(); P.forEach((p, i) => { S.cyl(0.84, 0.88, 0.2, B[i].kind === 'shop' ? WARDS[B[i].ward].color : KC[B[i].kind], [p.x, -0.1, p.z], undefined, 28).cyl(0.7, 0.7, 0.22, '#fff8e6', [p.x, -0.1, p.z], undefined, 28) }); scene.add(mesh(S.build(), mat))
  P.forEach((p, i) => { const b = B[i], m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.position.set(p.x, 0.022, p.z); const put = () => { m.material.map?.dispose(); m.material.map = canvasTex(192, 192, (g) => { const w = tr(b.name).split(' '), k = Math.ceil(w.length / 2), rows = w.length > 1 ? [w.slice(0, k).join(' '), w.slice(k).join(' ')] : w; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1530'; rows.forEach((t, r) => { let f = 46; do g.font = `800 ${f}px 'Baloo 2', sans-serif`; while (g.measureText(t).width > 172 && --f > 18); g.fillText(t, 96, (b.price ? 58 : 76) + (r - (rows.length - 1) / 2) * 42 + 14) }); if (b.price) { g.font = "800 40px 'Baloo 2', sans-serif"; g.fillStyle = '#b8401e'; g.fillText(String(b.price), 96, 146) } }); m.material.needsUpdate = true }; put(); document.fonts?.load("800 40px 'Baloo 2'").then(put).catch(() => {}); scene.add(m); return m })
  const plot = lot.map((q, i) => { if (!B[i].price) return null; const m = mesh(new Builder().bevel(1.42, 0.12, 1.3, 0.05, '#ffffff', [0, 0, 0]).build(), paint({ roughness: 0.8, color: '#c9b98e' })); m.position.set(q.x, -0.2, q.z); m.rotation.y = q.a; scene.add(m); return m })
  const place = (g: string, i: number, s: number, c?: string, dx = 0) => { const m = mesh(geo(g, c), mat), q = lot[i]; m.position.set(q.x + dx, -0.2, q.z); m.rotation.y = q.a; m.scale.setScalar(s); scene.add(m); return m }
  B.forEach((b, i) => { if (b.kind === 'gate') place('gate', i, 1.15); if (b.kind === 'news') place('news', i, 1); if (b.kind === 'tax') place('tax', i, 1.1); if (b.kind === 'tea') place('tea', i, 1); if (b.kind === 'fair') place('temple', i, 1); if (b.kind === 'jam') { place('bridge', i, 1); place('cart', i, 0.7).position.y = 0.16 } })
  const house: ({ o: number; l: number; m: THREE.Mesh | null; pop: number } | null)[] = B.map((b) => (b.price ? { o: -2, l: -1, m: null, pop: 1 } : null)), lampM = mesh(geo('bigl'), mat); lampM.visible = false; scene.add(lampM)
  // Tháp đèn giữa hồ và sân đổ xúc xắc
  const tower = mesh(geo('tower', '#e8402e'), mat); tower.scale.setScalar(1.05); tower.position.set(0, -0.3, -RZ * 0.3); scene.add(tower); const yard = mesh(new Builder().cyl(1.7, 1.8, 0.24, '#e8402e', [0, -0.16, 0], undefined, 40).cyl(1.55, 1.55, 0.26, '#ffe8b8', [0, -0.16, 0], undefined, 40).build(), mat); yard.position.set(0, 0, RZ * 0.16); scene.add(yard)
  const rnd = (i: number) => { const v = sin(i * 91.7) * 4375.5; return v - floor(v) }, trees = [] as { x: number; y: number; z: number; s: number; r: number }[]; for (let i = 0; trees.length < 46 && i < 900; i++) { const x = (rnd(i) - 0.5) * RX * 4.2, z = (rnd(i + 500) - 0.62) * RZ * 4.4; if (P.some((p) => hypot(p.x - x, p.z - z) < 3.6) || (x / RX) ** 2 + (z / RZ) ** 2 < 1.1) continue; trees.push({ x, y: -0.32, z, s: 1 + rnd(i + 99) * 0.8, r: rnd(i + 7) * 6 }) } scene.add(scatter(geo('palm'), mat, trees))
  const boats = [0, 1, 2].map((i) => { const m = mesh(geo('boat'), mat); m.scale.setScalar(0.8); scene.add(m); return { m, a: i * 2.1 } })
  // Người chơi
  const pc = who.map((p, i) => { const h = new Hero(p.slot, p.color), g = new THREE.Group(), sh = blobShadow(0.55), boat = mesh(geo('boat'), mat), ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 28).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: p.color, toneMapped: false })); boat.scale.setScalar(1.3); boat.visible = false; g.add(h.root, sh, ring, boat); g.scale.setScalar(0.66); scene.add(g); g.position.set(P[0].x, 0.04, P[0].z); return { h, g, ring, boat, ry: 0, mood: '', mt: 0, i } })
  const dice = [mesh(geo('dice'), mat), mesh(geo('dice'), mat)]; dice.forEach((d) => { d.scale.setScalar(0.85); scene.add(d) }); const coins = Array.from({ length: 24 }, () => { const m = mesh(geo('coin'), mat); m.visible = false; scene.add(m); return { m, t: 9, d: 0, a: new THREE.Vector3(), b: new THREE.Vector3() } }); let ci = 0
  const mark = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 36).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); scene.add(mark)
  const hud = document.createElement('div'); hud.className = 'ty'; stage.hud.append(hud); hud.innerHTML = `<div class="ty-t"><b></b><i></i><span></span></div><div class="ty-m"></div><div class="ty-c"></div><div class="ty-p">${who.map((p) => `<div style="--c:${p.color}"><b></b><em></em><span></span><u></u></div>`).join('')}</div>`
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, seat = [...hud.querySelectorAll('.ty-p > div')] as HTMLElement[], esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`), set = (e: HTMLElement, h: string) => { if ((e as any)._h !== h) { (e as any)._h = h; e.innerHTML = h } }
  const size = () => stage.hud.style.setProperty('--u', String(clamp(min(stage.W / 62, stage.H / 34), 8, 34))); size(); playMusic('garden')
  let time = 0, lx = 0, lz = 0, zm = 0, hop = -1; const flash = who.map(() => ({ v: 0, t: 0 })), dr = new THREE.Vector3(1, 0.3, 0.5).normalize(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  const mood = (i: number, m: string, t: number) => { pc[i].mood = m; pc[i].mt = t }
  const panel = (s: TyGame) => {
    const tag = (t: number) => `<h3 style="--w:${B[t].ward < 8 ? WARDS[B[t].ward].color : '#3f9fd8'}">${tr(B[t].name)}<small>${B[t].ward < 8 ? tr(WARDS[B[t].ward].name) : tr('Bến đò')}</small></h3>`
    if (s.phase === 'draft') return `<h2>${tr('Chọn nghề trên điện thoại')}</h2>${who.map((p, i) => `<p style="--c:${p.color}"><b>${esc(p.name)}</b> ${s.role[i] ? tr(ROLES[s.role[i] as 'tho'][0]) : '…'}</p>`).join('')}`
    if (s.phase === 'buy') return tag(s.tile) + `<p>${tr('Giá {0}', B[s.tile].price)}</p>` + (B[s.tile].kind === 'shop' ? `<table>${FEE.map((f, k) => `<tr><td>${tr(LEVEL[k])}</td><td>${max(5, Math.round((B[s.tile].price * f) / 5) * 5)}</td></tr>`).join('')}</table>` : `<p>${tr('Càng giữ nhiều bến, khách trả càng cao')}</p>`)
    if (s.auc) return `<h2>${tr('Đấu giá')}</h2>${tag(s.auc.tile)}<p class="big">${s.auc.bid}</p><p>${s.auc.by >= 0 ? tr('{0} đang trả cao nhất', esc(who[s.auc.by].name)) : tr('Chưa ai trả giá')}</p><s style="width:${clamp(s.time / 9, 0, 1) * 100}%"></s>`
    if (s.phase === 'card') { const n = NEWS[s.card]; return n ? `<h2>${tr('Tin Đồn')}</h2><h3 style="--w:#5a7af0">${tr(n[0])}</h3><p>${tr(n[1])}</p>` : '' }
    if (s.deal) { const q = s.deal, l = (t: number[]) => t.map((k) => `<li style="--w:${B[k].ward < 8 ? WARDS[B[k].ward].color : '#3f9fd8'}">${tr(B[k].name)}</li>`).join(''); return `<h2>${tr('Đổi đất')}</h2><div class="two"><div><b>${esc(who[q.from].name)}</b><ul>${l(q.give)}${q.cash > 0 ? `<li>+${q.cash}</li>` : ''}</ul></div><div><b>${esc(who[q.to].name)}</b><ul>${l(q.get)}${q.cash < 0 ? `<li>+${-q.cash}</li>` : ''}</ul></div></div>` }
    if (s.debt && s.phase === 'debt') return `<h2>${tr('Thiếu tiền!')}</h2><p class="big">${s.debt.amt - s.cash[s.turn]}</p><p>${tr('Bán nhà hoặc cầm đất để trả')}</p>`
    return ''
  }
  return {
    render(s, dt) {
      time += dt; const rounds = Number(ctx.options.rounds ?? 15)
      // Nhà
      B.forEach((_, i) => { const h = house[i]; if (!h) return; const o = s.own[i], l = s.lvl[i]; if (h.o !== o || h.l !== l) { h.o = o; if (h.m) scene.remove(h.m); h.m = null; h.l = l; const c = o >= 0 ? who[o].color : '#b8a878'; (plot[i]!.material as THREE.MeshStandardMaterial).color.set(o >= 0 ? c : '#d8c79a'); if (B[i].kind === 'dock') h.m = place('dock', i, 1, c); else if (l) h.m = place('s' + l, i, [0, 0.98, 0.95, 0.9, 0.86][l], c); h.pop = 0 } h.pop = min(1, h.pop + dt * 2.6); if (h.m) h.m.scale.y = h.m.scale.x * (h.pop < 1 ? 1 + sin(h.pop * PI * 2.5) * 0.35 * (1 - h.pop) : 1); if (plot[i]) plot[i]!.position.y = s.mort[i] ? -0.29 : -0.2 })
      lampM.visible = s.lamp >= 0; if (s.lamp >= 0) { const q = lot[s.lamp]; lampM.position.set(q.x, 1.9 + s.lvl[s.lamp] * 0.45 + sin(time * 2) * 0.08, q.z); lampM.rotation.y = time }
      boats.forEach((b) => { b.a += dt * 0.09; const e = max(0.2, 1 - 4.6 / RZ), x = cos(b.a) * (RX - 4.4), z = sin(b.a) * RZ * e; b.m.position.set(x, -0.28 + sin(time * 2 + b.a) * 0.03, z); b.m.rotation.y = Math.atan2(-sin(b.a) * RX, cos(b.a) * RZ) + PI })
      // Người đi
      const crowd = new Map<number, number>()
      pc.forEach((p, i) => {
        p.g.visible = !s.out[i]; if (!p.g.visible) return; const m = s.mv?.i === i ? s.mv : null, k = s.pos[i], c = crowd.get(k) ?? 0; crowd.set(k, c + 1); const same = s.pos.filter((q, j) => q === k && !s.out[j]).length; let tx = P[k].x, tz = P[k].z, y = 0.02, face = 0, run = false
        if (same > 1) { const a = (c / same) * 2 * PI + 0.5; tx += cos(a) * 0.52; tz += sin(a) * 0.46 }
        if (m) { const boat = m.d === 1.5, f = clamp(m.t / m.d, 0, 1); run = true
          if (boat) { const e = P[(m.from + m.n) % L], a = P[m.from]; tx = a.x + (e.x - a.x) * f; tz = a.z + (e.z - a.z) * f; y = sin(f * PI) * 0.5; face = Math.atan2(e.x - a.x, e.z - a.z); p.boat.visible = true } else { const u = f * abs(m.n), q = min(floor(u), max(0, abs(m.n) - 1)), g = u - q, d = Math.sign(m.n), a = P[(((m.from + q * d) % L) + L) % L], e = P[(((m.from + (q + 1) * d) % L) + L) % L]; tx = a.x + (e.x - a.x) * g; tz = a.z + (e.z - a.z) * g; y = sin(g * PI) * 0.42; face = Math.atan2(e.x - a.x, e.z - a.z); if (q !== hop) { hop = q; sfx('stone', 0.4) } }
          p.g.position.set(tx, y, tz) } else { p.boat.visible = false; const q = 1 - Math.exp(-9 * dt); p.g.position.x += (tx - p.g.position.x) * q; p.g.position.z += (tz - p.g.position.z) * q; p.g.position.y = y }
        p.ry += Math.atan2(sin(face - p.ry), cos(face - p.ry)) * min(1, dt * 10); p.g.rotation.y = p.ry; p.mt -= dt; const on = s.turn === i; p.ring.visible = on; p.ring.scale.setScalar(1 + sin(time * 5) * 0.08)
        p.h.pose((p.boat.visible ? 'sit' : run ? 'jump' : s.stuck[i] ? 'sad' : p.mt > 0 ? p.mood : 'idle') as 'idle', time + i, dt)
      }); if (!s.mv) hop = -1
      mark.visible = ['buy', 'auction', 'ferry'].includes(s.phase) && s.tile >= 0; if (mark.visible) { const p = P[s.tile]; mark.position.set(p.x, 0.05, p.z); mark.scale.setScalar(1 + sin(time * 6) * 0.05) }
      dice.forEach((d, i) => { const n = s.dice[i]; d.visible = n > 0; const u = s.phase === 'dice' ? clamp(1 - s.t / 0.95, 0, 1) : 1, b = u < 0.7 ? sin((u / 0.7) * PI) * 3 : abs(sin(((u - 0.7) / 0.3) * PI)) * 0.4; qa.setFromEuler(new THREE.Euler(...FACE[max(1, n)])); d.quaternion.setFromAxisAngle(dr, (1 - u) ** 2 * (20 + i * 5)).multiply(qb.setFromAxisAngle(up, 0.3 - i * 0.7)).multiply(qa); d.position.set((s.dice[1] ? (i ? 0.62 : -0.62) : 0) * (0.4 + u * 0.6), 0.5 + b, RZ * 0.16 + (i ? 0.1 : -0.1)) })
      reader.read(s.ev, (e) => {
        const at = (t: number) => lot[t], burst = (x: number, z: number, c: string, n = 26, y = 0.6) => fx.emit({ x, y, z, n, spread: 3, vy: 3.4, color: c, size: 0.24, life: 0.9, gravity: 6, glow: 0.4 })
        if (e.k === 'roll') sfx('dice', 0.9); if (e.k === 'cash') { flash[e.a] = { v: flash[e.a].t > 1.6 ? flash[e.a].v + e.b : e.b, t: 2.2 } }
        if (e.k === 'pay') { sfx('pickup', 0.7); mood(e.a, 'sad', 1.8); mood(e.b, 'cheer', 1.8); for (let k = 0; k < clamp(e.x! / 30, 3, 12); k++) { const c = coins[ci++ % coins.length]; c.t = -k * 0.07; c.a.copy(pc[e.a].g.position); c.b.copy(pc[e.b].g.position) } if (e.x! >= 300) sfx('boom', 0.35) }
        if (e.k === 'buy') { const q = at(e.b); burst(q.x, q.z, who[e.a].color, 30); sfx('ok'); mood(e.a, 'cheer', 1.4) } if (e.k === 'build') { const q = at(e.b); burst(q.x, q.z, '#ffe27a', 30, 1); sfx('chop', 0.8) } if (e.k === 'ward') { sfx('win', 0.6); P.forEach((_, t) => B[t].ward === e.b && burst(at(t).x, at(t).z, '#ffd23f', 24, 1)) }
        if (e.k === 'lamp') { sfx('heal'); burst(at(e.b).x, at(e.b).z, '#ff8a5a', 40, 2) } if (e.k === 'gate') { sfx('item'); burst(P[0].x, P[0].z, '#ffd23f') } if (e.k === 'jam') { sfx('lose', 0.5); mood(e.a, 'sad', 3) } if (e.k === 'card') sfx('card', 0.9); if (e.k === 'bid') sfx('tick'); if (e.k === 'auction') sfx('beep'); if (e.k === 'sail') sfx('spin', 0.6); if (e.k === 'swap') { sfx('ok'); mood(e.a, 'cheer', 1.4); mood(e.b, 'cheer', 1.4) } if (e.k === 'sell') sfx('down', 0.4)
        if (e.k === 'bust') { sfx('brick', 1); const g = pc[e.a].g.position; burst(g.x, g.z, '#8a7a6a', 50) } if (e.k === 'win') { sfx('win'); mood(e.a, 'cheer', 20); const g = pc[e.a].g.position; burst(g.x, g.z, '#ffd23f', 70, 1) }
      })
      for (const c of coins) { c.t += dt * 1.5; c.m.visible = c.t > 0 && c.t < 1; if (c.m.visible) { c.m.position.lerpVectors(c.a, c.b, c.t); c.m.position.y = 0.8 + sin(c.t * PI) * 2.6; c.m.rotation.y = time * 9 } }
      fx.update(dt)
      const f = pc[s.turn].g.position, near = s.mv || s.phase === 'end' || s.win >= 0 ? (s.win >= 0 ? 0.55 : 0.13) : 0.06; zm = damp(zm, near, 2, dt); lx = damp(lx, f.x, 2.4, dt); lz = damp(lz, f.z, 2.4, dt); const asp = stage.W / stage.H, dist = max(RX + 3.4, (RZ + 1.5) * 1.5) / Math.tan((14 * PI) / 180) / max(0.6, min(1.62, asp)), el2 = 0.92, k = 1 - zm * 0.75
      cam.position.set(lx * zm, sin(el2) * dist * k, cos(el2) * dist * k + lz * zm + RZ * 0.24); cam.lookAt(lx * zm, 0, lz * zm + RZ * 0.24)
      // Chữ
      set($('.ty-t b'), esc(s.win >= 0 ? tr(s.note) : tr('Lượt của {0}', who[s.turn].name))); set($('.ty-t span'), s.win >= 0 ? '' : esc(tr(s.note))); $('.ty-t').style.setProperty('--c', who[s.turn].color); $('.ty-t i').style.width = (s.full && !['dice', 'move', 'card', 'stop', 'over'].includes(s.phase) ? clamp(s.time / s.full, 0, 1) * 100 : 0) + '%'
      set($('.ty-m'), `<b>${rounds ? tr('Vòng {0}/{1}', s.round, rounds) : tr('Vòng {0}', s.round)}</b><strong>${s.fair.k === 'hot' ? `<i style="background:${WARDS[s.fair.w].color}"></i>${tr('{0} đắt khách', tr(WARDS[s.fair.w].name))}` : tr(FAIRS[s.fair.k][0])}</strong><span>${s.fair.k === 'hot' ? tr('Khách trả gấp đôi') : tr(FAIRS[s.fair.k][1])}</span>`)
      const c = panel(s); $('.ty-c').classList.toggle('on', !!c); if (c) set($('.ty-c'), c)
      seat.forEach((e, i) => { const q = flash[i]; q.t -= dt; e.className = (s.turn === i ? 'on' : '') + (s.out[i] ? ' out' : ''); const [n, m, d, u] = [...e.children] as HTMLElement[], cnt = s.own.filter((o) => o === i).length; set(n, esc(who[i].name)); set(m, s.out[i] ? tr('sập tiệm') : String(s.cash[i])); set(d, (s.role[i] ? tr(ROLES[s.role[i] as 'tho'][0]) + ' · ' : '') + tr('{0} đất', cnt)); set(u, q.t > 0 && q.v ? `<q class="${q.v > 0 ? 'g' : 'b'}">${q.v > 0 ? '+' : ''}${q.v}</q>` : '') })
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() }, dispose: () => stage.dispose(),
  }
}
