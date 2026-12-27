import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Hero, Particles, Stage, type PoseName } from '@arcade/kit3d'
import * as THREE from 'three'
import { arena, type ArenaScene } from './arena'
import './hud.css'
import { FIGHTERS, moveOf, PET, type Arena } from './moves'
import type { F, FightGame } from './sim'

interface HV { h: Hero; g: THREE.Group; sh: THREE.Mesh; key: string; ry: number; lean: number; flash: number; fc: string; lost: number }
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<FightGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(36, 1, 0.2, 1200)
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.1), sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#a8c8ff', 1.1), flash = new THREE.PointLight('#ffd98a', 0, 14, 1.4)
  sun.position.set(-5, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -5, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03
  rim.position.set(6, 5, -8); scene.add(hemi, sun, rim, flash)
  let A: ArenaScene | null = null, cur: Arena | '' = ''
  const setArena = (id: Arena) => {
    cur = id
    if (A) { scene.remove(A.g); A.g.traverse((o: any) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } }) }
    A = arena(id); scene.add(A.g); sun.color.set(A.sun); sun.intensity = A.k; hemi.color.set(A.hs); hemi.groundColor.set(A.hg); scene.fog = new THREE.Fog(A.fog, A.near, A.far); stage.ambient(...A.env, 0.45)
  }
  const fx = new Particles(1400); scene.add(fx.points)
  const hv: (HV | null)[] = [null, null], P = (id: string) => ctx.players.find((p) => p.id === id)
  const bolts = new Map<number, THREE.Mesh>(), bg = new THREE.SphereGeometry(1, 20, 14)
  const ringM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), ringM.clone()); m.visible = false; scene.add(m); return { m, t: 1, s: 1 } })
  const ring = (x: number, y: number, s: number, c: string, flat = false) => { const q = rings.reduce((a, b) => (a.t > b.t ? a : b)); q.t = 0; q.s = s; q.m.visible = true; q.m.position.set(x, y, 0.3); q.m.rotation.x = flat ? -Math.PI / 2 : 0; (q.m.material as THREE.MeshBasicMaterial).color.set(c) }
  const hud = document.createElement('div'); hud.className = 'fi'; stage.hud.append(hud)
  hud.innerHTML = '<div class="fi-top"><div class="fi-s"></div><div class="fi-clk"></div><div class="fi-s r"></div></div><div class="fi-co"></div><div class="fi-co r"></div><div class="fi-big"></div><div class="fi-mv"></div><div class="fi-q"></div><div class="fi-pick"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, $$ = (q: string) => [...hud.querySelectorAll<HTMLElement>(q)]
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34)))
  size()
  const nameOf = (f: F) => P(f.id)?.name ?? tr(FIGHTERS[f.c].name), colorOf = (f: F) => P(f.id)?.color ?? ['#e8e4f0', '#5a4a8a', '#46465a'][Number(f.id.slice(1)) % 3]
  const reader = new EventReader(), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)
  let time = 0, shake = 0, cx = 0, cw = 6, zoom = 0, zx = 0, topK = '', bigK = '', pickK = '', mvT = 0, flashT = 0; const coT = [0, 0]
  // Võ sĩ đứng thành hàng ở màn chọn
  const line = new THREE.Group(); scene.add(line); const show = new Map<string, HV>()
  const mk = (c: number, col: string): HV => { const h = new Hero(PET[c], col), g = new THREE.Group(), sh = blobShadow(0.62); sh.position.y = 0.02; g.add(h.root); return { h, g, sh, key: c + col, ry: 0, lean: 0, flash: 0, fc: '#fff', lost: 1 } }
  playMusic('action')

  const poseOf = (f: F, s: FightGame, v: HV): [PoseName, number | undefined, number, number?] => {
    if (f.st === 'win') return ['cheer', undefined, time]
    if (f.st === 'move' && f.mv) { const m = moveOf(f.c, f.mv), k = f.k * m.dur, q = k < m.on ? (k / m.on) * 0.42 : k < m.off ? 0.45 + ((k - m.on) / (m.off - m.on)) * 0.1 : 0.55 + ((k - m.off) / Math.max(0.01, m.dur - m.off)) * 0.45; const multi = m.hits && k >= m.on && k < m.off; return [multi ? (Math.floor(k * 14) % 2 ? 'jab' : 'cross') : m.pose, multi ? 0.45 : q, time, 34] }
    if (f.st === 'stun') return f.y > 0.05 ? ['flop', undefined, time] : ['hurt', 0.5, time, 30]
    if (f.st === 'down') return ['sad', undefined, time]
    if (f.st === 'air' || f.y > 0) return ['jump', undefined, time]
    if (f.gd) return [f.cr ? 'crouch' : 'block', undefined, time, 26]
    if (f.cr) return ['crouch', undefined, time, 24]
    if (Math.abs(f.wk) > 0.5) return ['run', clamp(Math.abs(f.wk) / 6, 0.3, 1), f.x * f.f * 3.1]
    return [s.phase === 'intro' && s.t < 1.1 ? 'cheer' : 'guard', undefined, time + v.h.slot]
  }
  return {
    render(s, dt) {
      time += dt
      if (s.arena !== cur) setArena(s.arena)
      A!.tick(time)
      const picking = s.phase === 'pick'
      line.visible = picking
      if (picking) {
        const n = ctx.players.length, gap = Math.min(2, 13 / n)
        ctx.players.forEach((p, i) => {
          const c = s.pick[p.id]; let v = show.get(p.id)
          if (!v || v.key !== c + p.color) { if (v) line.remove(v.g); v = mk(c, p.color); v.g.add(v.sh); line.add(v.g); show.set(p.id, v); fx.emit({ x: (i - (n - 1) / 2) * gap, y: 1, z: 1, n: 16, spread: 3, color: p.color, size: 0.3, life: 0.5, glow: 0.6 }) }
          v.g.position.set((i - (n - 1) / 2) * gap, 0, 0.4); v.g.rotation.y = Math.sin(time * 0.7 + i) * 0.25; v.h.pose(s.ok.includes(p.id) ? 'cheer' : 'guard', time + i, dt)
        })
      }
      s.f.forEach((f, i) => {
        const col = colorOf(f), key = f.c + col + f.id
        let v = hv[i]
        if (!v || v.key !== key) { if (v) scene.remove(v.g, v.sh); v = mk(f.c, col); v.key = key; v.ry = f.f * 1.25; scene.add(v.g, v.sh); hv[i] = v }
        v.g.visible = v.sh.visible = !picking
        const [p, k, t, fast] = poseOf(f, s, v), m = f.mv ? moveOf(f.c, f.mv) : null
        v.h.pose(p, t, dt, k, fast)
        // Xoay người: quay mặt về đối thủ, đòn xoay thì quay tròn, ngã thì nằm ngửa
        v.ry = damp(v.ry, f.f * (f.st === 'win' ? 0.25 : 1.2), 14, dt)
        const spin = m?.kind === 'spin' && f.st === 'move' ? time * 22 : 0, lie = f.st === 'down' ? -1.45 : f.st === 'stun' && f.y > 0.1 ? -0.9 : 0
        v.lean = damp(v.lean, lie, f.st === 'down' ? 18 : 10, dt)
        const jit = f.st === 'stun' && s.freeze > 0 ? Math.sin(time * 90) * 0.06 : 0
        v.g.position.set(f.x + jit, f.y + (v.lean < -0.7 ? 0.24 : 0), 0); v.g.rotation.set(0, v.ry + spin, 0); v.h.root.rotation.x = v.lean; v.g.scale.setScalar(f.big)
        v.sh.position.set(f.x, 0.02, 0); v.sh.scale.setScalar(f.big * clamp(1.15 - f.y * 0.16, 0.4, 1.2))
        v.flash = damp(v.flash, 0, 12, dt); const armor = m?.armor && f.st === 'move'
        v.h.flash(armor ? '#ffc04a' : f.dz > 0 ? '#ffffff' : v.fc, armor ? 0.5 : f.dz > 0 ? 0.25 + Math.sin(time * 40) * 0.2 : v.flash)
        if (m?.cost && f.st === 'move' && Math.random() < 0.7) fx.emit({ x: f.x - f.f * 0.2, y: f.y + 0.5 + Math.random(), z: 0, n: f.mv === 'sup' ? 4 : 2, spread: 1.4, color: m.col!, size: 0.24, grow: 0.2, life: 0.35, glow: 0.9 })
        if (f.en >= 100 && Math.random() < 0.25) fx.emit({ x: f.x, y: 0.1, z: 0, n: 1, spread: 0.7, vy: 2.4, color: '#ffd23f', size: 0.22, life: 0.6, glow: 1 })
        v.lost = damp(v.lost, f.hp / f.max, f.st === 'stun' ? 0.2 : 4, dt)
      })
      for (const b of s.bolts) {
        let m = bolts.get(b.id)
        if (!m) { const c = new THREE.Color(b.c); m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, transparent: true, opacity: 0.8, roughness: 0.1 })); scene.add(m); bolts.set(b.id, m) }
        m.position.set(b.x, b.y, 0); m.scale.set(b.r * (1.15 + Math.sin(time * 18) * 0.08), b.r, b.r); fx.emit({ x: b.x, y: b.y, z: 0, n: 1, spread: b.r * 2, color: b.c, size: b.r * 0.8, life: 0.3, glow: 0.9 })
      }
      for (const [id, m] of bolts) if (!s.bolts.some((b) => b.id === id)) { scene.remove(m); (m.material as THREE.Material).dispose(); bolts.delete(id) }

      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0
        switch (e.k) {
          case 'hit': { const i = Math.abs((s.f[0]?.x ?? 0) - x) < Math.abs((s.f[1]?.x ?? 0) - x) ? 0 : 1, v = hv[i]; if (v) { v.flash = 0.5; v.fc = '#ffffff' } sfx(e.a > 1 ? 'hit' : 'cue', 0.9); if (e.a > 1) sfx('splat', 0.6); shake = Math.max(shake, e.a > 1 ? 0.3 : 0.1); fx.emit({ x, y, z: 0.5, n: e.a > 1 ? 24 : 12, spread: e.a > 1 ? 8 : 5, color: e.b.c, size: 0.17, life: 0.35, glow: 1, drag: 4 }); fx.emit({ x, y, z: 0.5, n: 1, color: '#ffffff', size: e.a > 1 ? 1 : 0.6, life: 0.1, glow: 1 }); if (e.a > 1) ring(x, y, 1.7, e.b.c); flash.position.set(x, y, 2); flash.color.set(e.b.c); flashT = e.a > 1 ? 1 : 0.4
            if (e.b.co > 1 || e.b.cr) { const c = $$('.fi-co')[1 - i]; c.innerHTML = `${e.b.co > 1 ? `<b>${e.b.co}</b> ${tr('liên hoàn')}` : ''}${e.b.cr ? `<i>${tr('Phản đòn!')}</i>` : ''}`; coT[1 - i] = 1.1 } break }
          case 'block': sfx('clash', 0.7); fx.emit({ x, y, z: 0.4, n: 9, spread: 4, color: '#9ad0ff', size: 0.2, life: 0.25, glow: 1 }); ring(x, y, 0.7, '#9ad0ff'); break
          case 'swing': sfx('swish', 0.8); break
          case 'spec': sfx('launch', 0.55); $('.fi-mv').textContent = tr(e.b); $('.fi-mv').style.color = e.a; mvT = 1; break
          case 'super': sfx('thunder', 0.7); sfx('boost', 0.8); zoom = 0.62; zx = x; $('.fi-mv').textContent = tr(e.b); $('.fi-mv').style.color = '#ffd23f'; mvT = 1.7; ring(x, y, 3.4, '#ffd23f'); fx.emit({ x, y, z: 0, n: 44, spread: 7, color: '#ffd23f', size: 0.4, life: 0.7, glow: 1, drag: 3 }); break
          case 'slam': sfx('boom', 0.6); shake = Math.max(shake, 0.4); ring(x, 0.06, e.b, e.a, true); fx.emit({ x, y: 0.1, z: 0, n: 30, spread: 5, vy: 4, color: '#c8b498', size: 0.42, grow: 0.8, life: 0.6, gravity: 9 }); break
          case 'blink': sfx('warp', 0.5); fx.emit({ x, y, z: 0, n: 26, spread: 3, color: e.a, size: 0.55, grow: 0.6, life: 0.5, glow: 0.6 }); break
          case 'pop': sfx('pot', 0.7); fx.emit({ x, y, z: 0, n: 20, spread: 5, color: e.a, size: 0.3, life: 0.4, glow: 1 }); break
          case 'jump': sfx('jump', 0.6); fx.emit({ x, y: 0.1, z: 0, n: 7, spread: 1.6, color: '#d8ccc0', size: 0.3, grow: 0.6, life: 0.35 }); break
          case 'land': fx.emit({ x, y: 0.1, z: 0, n: 6, spread: 1.8, color: '#d8ccc0', size: 0.28, grow: 0.6, life: 0.3 }); break
          case 'thud': sfx('hit', 0.6); shake = Math.max(shake, 0.16); fx.emit({ x, y: 0.1, z: 0, n: 14, spread: 3, vy: 1, color: '#d8ccc0', size: 0.36, grow: 0.8, life: 0.45 }); break
          case 'wall': sfx('rail'); shake = Math.max(shake, 0.25); break
          case 'dry': sfx('empty', 0.6); break
          case 'bell': sfx('ball'); sfx('tick'); break
          case 'go': sfx('go'); break
          case 'ko': sfx('boom'); sfx('down', 0.6); shake = 0.6; zoom = 1.2; zx = x; ring(x, y, 4, '#fff4dc'); break
          case 'win': sfx('win'); for (let i = 0; i < 6; i++) fx.emit({ x: cx + (i - 2.5) * 2, y: 4.6, z: 0, n: 26, spread: 4, vy: 2, color: ['#ff6a8a', '#ffd23f', '#5ad0e0'][i % 3], size: 0.26, life: 2, gravity: 5 }); break
        }
      })
      for (const q of rings) if (q.t < 1) { q.t = Math.min(1, q.t + dt * 3.2); q.m.scale.setScalar(0.2 + q.s * (1 - (1 - q.t) ** 2)); (q.m.material as THREE.MeshBasicMaterial).opacity = (1 - q.t) * 0.9; q.m.visible = q.t < 1 }
      flashT = damp(flashT, 0, 12, dt); flash.intensity = flashT * 40; fx.update(dt)

      // Máy quay bám giữa hai người, lại gần khi tung nộ hoặc hạ gục
      const [a, b] = s.f, asp = stage.W / stage.H
      zoom = Math.max(0, zoom - dt)
      const wide = picking ? Math.max(6.4, ctx.players.length * Math.min(2, 13 / ctx.players.length) + 1) : clamp(Math.abs(a.x - b.x) + 3.8, 5.8, 13), close = zoom > 0 && !picking
      cx = damp(cx, picking ? 0 : close ? zx : clamp((a.x + b.x) / 2, -6.4, 6.4), close ? 9 : 5, dt); cw = damp(cw, close ? 4.3 : wide, close ? 9 : 4, dt)
      const dist = cw / 2 / Math.tan((36 * Math.PI) / 360) / Math.min(asp, 1.78) + 1.2; shake = Math.max(0, shake - dt * 1.4)
      const hi = picking ? 0 : Math.max(a.y, b.y) * 0.22, sx = Math.sin(time * 61) * shake * 0.35, sy = Math.cos(time * 53) * shake * 0.35
      cam.position.set(cx + sx + Math.sin(time * 0.2) * 0.12, 1.5 + dist * 0.085 + hi + sy, dist); cam.lookAt(cx + sx, 1.25 + hi * 0.8 + sy + cw * 0.035, 0)

      const l = getLang()
      const tk = JSON.stringify([picking, s.f.map((f) => [f.id, f.c]), s.rounds, s.wins, s.queue, l])
      if (tk !== topK) {
        topK = tk; $('.fi-top').style.display = picking ? 'none' : ''
        if (!picking) {
          $$('.fi-s').forEach((e, i) => { const f = s.f[i], w = s.mode === 'versus' ? s.wins[f.id] : 0; e.style.setProperty('--c', colorOf(f)); e.innerHTML = `<div class="nm"><b>${esc(nameOf(f))}</b><span>${tr(FIGHTERS[f.c].name)}</span>${s.mode === 'versus' ? `<s>${Array.from({ length: s.goal }, (_, k) => `<i class="${k < w ? 'on' : ''}"></i>`).join('')}</s>` : ''}</div><div class="hp"><i class="lost"></i><i class="now"></i></div><div class="en"><i></i><em>${tr('NỘ')}</em></div>` })
          const wait = s.queue.slice(s.mode === 'tower' ? 1 : 2)
          $('.fi-q').innerHTML = (s.mode === 'tower' ? `<b>${tr('Tầng {0}/{1}', s.floor, s.floors)}</b>` : '') + (wait.length ? `<span>${tr('Chờ tới lượt')}</span>` + wait.map((id) => `<em style="--c:${P(id)?.color}">${esc(P(id)?.name ?? '')}</em>`).join('') : '')
        }
      }
      if (!picking) { $$('.fi-s').forEach((e, i) => { const f = s.f[i]; (e.querySelector('.now') as HTMLElement).style.width = (f.hp / f.max) * 100 + '%'; (e.querySelector('.lost') as HTMLElement).style.width = hv[i]!.lost * 100 + '%'; const en = e.querySelector('.en') as HTMLElement; (en.firstElementChild as HTMLElement).style.width = f.en + '%'; en.classList.toggle('full', f.en >= 100) }); const c = String(Math.ceil(s.phase === 'intro' ? 60 : s.clock)); if ($('.fi-clk').textContent !== c) { $('.fi-clk').textContent = c; $('.fi-clk').classList.toggle('low', s.clock < 10) } }
      $$('.fi-co').forEach((e, i) => { coT[i] = Math.max(0, coT[i] - dt); e.style.opacity = String(Math.min(1, coT[i] * 3)) })
      mvT = Math.max(0, mvT - dt); $('.fi-mv').style.opacity = String(Math.min(1, mvT * 3))
      const big = picking ? '' : s.phase === 'intro' ? tr(s.note) : s.phase === 'fight' ? (s.t < 0.7 ? tr('Đánh!') : '') : tr(s.note)
      if (big !== bigK) { bigK = big; const e = $('.fi-big'); e.textContent = big; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }
      const pk = picking ? JSON.stringify([s.pick, s.ok, l]) : ''
      if (pk !== pickK) { pickK = pk; $('.fi-pick').innerHTML = pk ? `<h2>${tr('Chọn võ sĩ')}</h2><div>${ctx.players.map((p) => `<p style="--c:${p.color}" class="${s.ok.includes(p.id) ? 'ok' : ''}"><b>${esc(p.name)}</b><span>${tr(FIGHTERS[s.pick[p.id]].name)}</span></p>`).join('')}</div>` : '' }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
