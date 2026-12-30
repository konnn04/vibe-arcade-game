import { clamp, damp, EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { blobShadow, Hero, Particles, Stage, type PoseName } from '@arcade/kit3d'
import * as THREE from 'three'
import { arena, type ArenaScene } from './arena'
import { Cine } from './cine'
import './hud.css'
import { COMBOS, FIGHTERS, INPUT, moveOf, PET, SKINS, titleOf, type Arena } from './moves'
import type { Bolt, F, FightGame } from './sim'

interface HV { h: Hero; g: THREE.Group; sh: THREE.Mesh; mark: THREE.Mesh; key: string; ry: number; lean: number; flash: number; fc: string; lost: number; dizzy: number }
const DUMMY_NAME = { stand: 'Đứng yên', crouch: 'Ngồi', block: 'Đỡ đòn', attack: 'Đánh trả', jump: 'Nhảy', bot: 'Đấu thật' } as const
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<FightGame> {
  const stage = new Stage(el), { scene } = stage, cam = new THREE.PerspectiveCamera(36, 1, 0.2, 1200)
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.1), sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#a8c8ff', 1.1), flash = new THREE.PointLight('#ffd98a', 0, 14, 1.4)
  sun.position.set(-5, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -5, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03
  rim.position.set(6, 5, -8); scene.add(hemi, sun, rim, flash)
  let A: ArenaScene | null = null, cur: Arena | '' = '', hemiK = 1.1
  const setArena = (id: Arena) => {
    cur = id
    if (A) { scene.remove(A.g); A.g.traverse((o: any) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } }) }
    A = arena(id); scene.add(A.g); sun.color.set(A.sun); sun.intensity = A.k; hemi.color.set(A.hs); hemi.groundColor.set(A.hg); hemiK = hemi.intensity; scene.fog = new THREE.Fog(A.fog, A.near, A.far); stage.ambient(...A.env, 0.45)
  }
  const fx = new Particles(1400); scene.add(fx.points)
  const hv: (HV | null)[] = [null, null], P = (id: string) => ctx.players.find((p) => p.id === id)
  const bolts = new Map<number, THREE.Object3D>(), bg = new THREE.SphereGeometry(1, 20, 14), helpers = new Map<number, HV>()
  // Màn tối khi tung tuyệt chiêu: tấm kính đen sau lưng võ sĩ, trước phông
  const veilM = new THREE.MeshBasicMaterial({ color: '#06030f', transparent: true, opacity: 0, depthWrite: false, fog: false }), veil = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), veilM); veil.position.set(0, 8, -1.6); veil.visible = false; scene.add(veil)
  const beamM = new THREE.MeshBasicMaterial({ color: '#c8f0ff', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })
  const ringM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), ringM.clone()); m.visible = false; scene.add(m); return { m, t: 1, s: 1 } })
  const ring = (x: number, y: number, s: number, c: string, flat = false) => { const q = rings.reduce((a, b) => (a.t > b.t ? a : b)); q.t = 0; q.s = s; q.m.visible = true; q.m.position.set(x, y, 0.3); q.m.rotation.x = flat ? -Math.PI / 2 : 0; (q.m.material as THREE.MeshBasicMaterial).color.set(c) }
  const cn = new Cine(scene, fx), look = new THREE.Vector3(); let cu = 1
  const hud = document.createElement('div'); hud.className = 'fi'; stage.hud.append(hud)
  hud.innerHTML = '<div class="fi-cine"><i></i><i></i><em></em><div><small></small><b></b></div></div><div class="fi-top"><div class="fi-s"></div><div class="fi-clk"></div><div class="fi-s r"></div></div><div class="fi-co"></div><div class="fi-co r"></div><div class="fi-call"></div><div class="fi-call r"></div><div class="fi-train"></div><div class="fi-big"></div><div class="fi-mv"></div><div class="fi-q"></div><div class="fi-pick"></div>'
  const $ = (q: string) => hud.querySelector(q) as HTMLElement, $$ = (q: string) => [...hud.querySelectorAll<HTMLElement>(q)]
  const size = () => stage.hud.style.setProperty('--u', String(clamp(Math.min(stage.W / 62, stage.H / 34), 8, 34)))
  size()
  const nameOf = (f: F) => P(f.id)?.name ?? tr(FIGHTERS[f.c].name), colorOf = (f: F) => P(f.id)?.color ?? ['#e8e4f0', '#a890e8', '#78c0d0'][f.c % 3]
  const reader = new EventReader(), esc = (t: string) => t.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)
  let time = 0, shake = 0, cx = 0, cw = 6, zoom = 0, zx = 0, topK = '', bigK = '', pickK = '', trainK = '', mvT = 0, flashT = 0, dark = 0; const coT = [0, 0], callT = [0, 0]
  // Võ sĩ đứng thành hàng ở màn chọn
  const line = new THREE.Group(); scene.add(line); const show = new Map<string, HV>()
  const mk = (c: number, col: string, own: string): HV => {
    const h = new Hero(PET[c], col), g = new THREE.Group(), sh = blobShadow(0.62); sh.position.y = 0.02; g.add(h.root)
    // Vòng màu dưới chân giữ màu người chơi dù con thú đã đổi màu lông
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: own, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }))
    return { h, g, sh, mark, key: '', ry: 0, lean: 0, flash: 0, fc: '#fff', lost: 1, dizzy: 0 }
  }
  playMusic('action')

  const poseOf = (f: F, s: FightGame, v: HV): [PoseName, number | undefined, number, number?] => {
    if (f.st === 'win') return ['cheer', undefined, time]
    if (f.st === 'move' && f.mv) { const m = moveOf(f.c, f.mv), k = f.k * m.dur, q = k < m.on ? (k / m.on) * 0.42 : k < m.off ? 0.45 + ((k - m.on) / Math.max(0.01, m.off - m.on)) * 0.1 : 0.55 + ((k - m.off) / Math.max(0.01, m.dur - m.off)) * 0.45; const multi = m.hits && k >= m.on && k < m.off; if (m.pose === 'block') return ['block', undefined, time, 30]; return [multi ? (Math.floor(k * 14) % 2 ? 'jab' : 'cross') : m.pose, multi ? 0.45 : q, time, 34] }
    if (f.st === 'dash') return ['run', 1, f.x * f.f * 3.1, 30]
    if (f.st === 'stun') return f.y > 0.05 ? ['flop', undefined, time] : v.dizzy > 0 ? ['dizzy', undefined, time] : ['hurt', 0.5, time, 30]
    if (f.st === 'down') return ['sad', undefined, time]
    if (f.st === 'air' || f.y > 0) return ['jump', undefined, time]
    if (f.gd) return [f.cr ? 'crouch' : 'block', undefined, time, 26]
    if (f.cr) return ['crouch', undefined, time, 24]
    if (Math.abs(f.wk) > 0.5) return ['run', clamp(Math.abs(f.wk) / 6, 0.3, 1), f.x * f.f * 3.1]
    return [s.phase === 'intro' && s.t < 1.1 ? 'cheer' : 'guard', undefined, time + v.h.slot]
  }
  /** Đạn, bẫy và sét đều dựng bằng hình khối đơn giản. */
  const boltMesh = (b: Bolt) => {
    const c = new THREE.Color(b.c), std = (col: THREE.ColorRepresentation, e = 0.4) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: e, roughness: 0.3 })
    if (b.t === 'trap') {
      const g = new THREE.Group(), m = std(c, 0.25), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 10).rotateZ(Math.PI / 2), m)
      g.add(bar); for (const x of [-0.36, 0.36]) for (const z of [-0.09, 0.09]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m); k.position.set(x, 0, z); g.add(k) }
      return g
    }
    if (b.t === 'carrot' && b.c === '#ffe14a') {
      // Vỏ chuối: ba mảnh vỏ xoè quanh cuống
      const g = new THREE.Group(), m = std('#ffd83a', 0.3); for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 12, 1.9), m); p.rotation.set(0, (i * Math.PI * 2) / 3, 0); g.add(p) }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.16, 8), std('#7a5a1e')); top.position.y = 0.28; g.add(top); return g
    }
    if (b.t === 'carrot') {
      const g = new THREE.Group(), body = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.75, 12).rotateZ(Math.PI / 2), std('#ff8a2a')), leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 6).rotateZ(-Math.PI / 2), std('#4ac05a'))
      leaf.position.x = -0.48; g.add(body, leaf); return g
    }
    if (b.t === 'pillar') {
      const g = new THREE.Group(), warn = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 30).rotateX(-Math.PI / 2), beamM.clone()), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 3, 10, 1, true), beamM.clone())
      beam.name = 'beam'; warn.name = 'warn'; g.add(warn, beam); return g
    }
    return new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, transparent: true, opacity: 0.8, roughness: 0.1 }))
  }
  /** Gậy Như Ý của Khỉ: đâm dài ra khi đánh, quay tít khi tung nộ. */
  const staff = (() => { const g = new THREE.Group(), a = new THREE.MeshStandardMaterial({ color: '#c8281e', emissive: '#c8281e', emissiveIntensity: 0.25, roughness: 0.35 }), b = new THREE.MeshStandardMaterial({ color: '#ffc12e', emissive: '#ffc12e', emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.25 }), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 14), a); g.add(rod); for (const y of [-0.5, 0.5]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14), b); c.position.y = y; g.add(c) } g.visible = false; scene.add(g); return g })()
  const drop = (o: THREE.Object3D) => { scene.remove(o); o.traverse((m: any) => { if (m.geometry && m.geometry !== bg) m.geometry.dispose(); m.material?.dispose() }) }
  const call = (side: number, text: string, color: string) => { const e = $$('.fi-call')[side]; e.textContent = text; e.style.color = color; callT[side] = 1.1; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }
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
          const c = s.pick[p.id], sn = s.skin[p.id + ':' + c] ?? 0; let v = show.get(p.id)
          if (!v || v.key !== c + p.color + sn) { if (v) line.remove(v.g); v = mk(c, SKINS[sn][2] || p.color, p.color); v.key = c + p.color + sn; v.g.add(v.sh, v.mark); v.mark.position.y = 0.03; line.add(v.g); show.set(p.id, v); fx.emit({ x: (i - (n - 1) / 2) * gap, y: 1, z: 1, n: 16, spread: 3, color: p.color, size: 0.3, life: 0.5, glow: 0.6 }) }
          v.g.position.set((i - (n - 1) / 2) * gap, 0, 0.4); v.g.rotation.y = Math.sin(time * 0.7 + i) * 0.25; v.h.pose(s.ok.includes(p.id) ? 'cheer' : 'guard', time + i, dt)
        })
      }
      const cine = !picking && s.cine >= 0 && s.freeze > 0, pu = cine && cu < 1 ? cu : 0; cu = cine ? 1 - s.freeze / s.cineD : 1; const solo = cine && cn.covers(cu); if (!cine && pu !== cu) cn.hide(); A!.g.visible = !solo
      staff.visible = false
      s.f.forEach((f, i) => {
        if (f.c === 10 && !solo && !picking && (f.mv === 'a' || f.mv === 'sup')) { const M = moveOf(10, f.mv), at = f.k * M.dur, q = at < M.on ? 0 : at < M.off + 0.12 ? 1 : 0; staff.visible = q > 0; if (f.mv === 'a') { const L = 3.1 * clamp((at - M.on) / 0.07, 0.2, 1); staff.position.set(f.x + f.f * (0.35 + L / 2), f.y + 1.05, 0.15); staff.rotation.set(0, 0, Math.PI / 2); staff.scale.set(1.2, L, 1.2) } else { staff.position.set(f.x, f.y + 1.1, 0.4); staff.rotation.set(0.25, 0, -time * 24 * f.f); staff.scale.set(1.3, 4.2, 1.3) } }
        const own = colorOf(f), col = SKINS[f.sn]?.[2] || own, key = f.c + col + own + f.id
        let v = hv[i]
        if (!v || v.key !== key) { if (v) { drop(v.mark); scene.remove(v.g, v.sh) } v = mk(f.c, col, own); v.key = key; v.ry = f.f * 1.25; scene.add(v.g, v.sh, v.mark); hv[i] = v }
        v.g.visible = v.sh.visible = v.mark.visible = !picking && !solo; if (solo && s.cine === i) v.g.visible = true
        v.dizzy = Math.max(0, v.dizzy - dt)
        const [p, k, t, fast] = poseOf(f, s, v), m = f.mv ? moveOf(f.c, f.mv) : null
        if (!cine || s.cine !== i) v.h.pose(p, t, dt, k, fast)
        if (cine && s.cine === i) {
          const [cp, ck] = cn.play(f.c, cu, dt, time, f, v.h, colorOf(f)); v.h.pose(cp, time, dt, ck, 22); v.ry = damp(v.ry, cn.turn * f.f, 16, dt); v.lean = 0; v.g.position.set(f.x, f.y + cn.lift, 0); v.g.rotation.set(0, v.ry, 0); v.h.root.rotation.x = 0; v.g.scale.set(f.big * cn.puff, f.big * (1 + (cn.puff - 1) * 0.5), f.big * cn.puff); v.h.flash(moveOf(f.c, 'sup').col!, 0.12 + Math.max(0, Math.sin(time * 20)) * 0.12)
          if (cn.beat(f.c, pu, cu)) { shake = 0.55; flashT = 1; $('.fi-cine').classList.remove('bang'); void $('.fi-cine').offsetWidth; $('.fi-cine').classList.add('bang') } return
        }
        // Xoay người: quay mặt về đối thủ, đòn xoay thì quay tròn, ngã thì nằm ngửa
        v.ry = damp(v.ry, f.f * (f.st === 'win' ? 0.25 : 1.2), 14, dt)
        const spin = m?.kind === 'spin' && f.st === 'move' ? time * 22 : 0, slide = f.st === 'move' && m?.under, lie = f.st === 'down' ? -1.45 : f.st === 'stun' && f.y > 0.1 ? -0.9 : slide ? -1.15 : 0
        v.lean = damp(v.lean, lie, f.st === 'down' || slide ? 18 : 10, dt)
        const jit = f.st === 'stun' && s.freeze > 0 ? Math.sin(time * 90) * 0.06 : 0
        v.g.position.set(f.x + jit, f.y + (v.lean < -0.7 ? 0.24 : 0), 0); v.g.rotation.set(0, v.ry + spin, 0); v.h.root.rotation.x = v.lean; v.g.scale.setScalar(f.big)
        v.sh.position.set(f.x, 0.02, 0); v.sh.scale.setScalar(f.big * clamp(1.15 - f.y * 0.16, 0.4, 1.2))
        v.mark.position.set(f.x, 0.035, 0); v.mark.scale.setScalar(f.big)
        v.flash = damp(v.flash, 0, 12, dt); const armor = f.st === 'move' && (m?.armor || f.ex), charge = f.ch > 0 && f.st === 'move'
        v.h.flash(charge ? m!.col! : armor ? '#ffc04a' : f.dz > 0.12 ? '#ffffff' : f.sk > 0 ? '#5ad8ff' : v.fc, charge ? f.ch * (0.5 + Math.sin(time * 30) * 0.2) : armor ? 0.5 : f.dz > 0.12 ? 0.25 + Math.sin(time * 40) * 0.2 : f.sk > 0 ? 0.2 + Math.sin(time * 26) * 0.18 : v.flash)
        if (m?.cost && f.st === 'move' && !s.freeze && Math.random() < 0.6) fx.emit({ x: f.x - f.f * 0.3, y: f.y + 0.3 + Math.random(), z: -0.3, n: f.ex ? 3 : 2, spread: 1.4, color: m.col!, size: f.ex ? 0.24 : 0.17, grow: 0.2, life: 0.3, glow: 0.7 })
        if (f.en >= 100 && Math.random() < 0.25) fx.emit({ x: f.x, y: 0.1, z: 0, n: 1, spread: 0.7, vy: 2.4, color: '#ffd23f', size: 0.22, life: 0.6, glow: 1 })
        if (v.dizzy > 0 && Math.random() < 0.3) fx.emit({ x: f.x + Math.sin(time * 8) * 0.5, y: f.y + 1.95, z: Math.cos(time * 8) * 0.4, n: 1, color: '#ffe27a', size: 0.26, life: 0.3, glow: 1 })
        v.lost = damp(v.lost, f.hp / f.max, f.st === 'stun' ? 0.2 : 4, dt)
      })
      // Đồng đội nhảy ra hỗ trợ
      for (const h of s.help) {
        let v = helpers.get(h.id)
        if (!v) { const id = s.team![h.side].find((m) => m.c === h.c)?.id ?? '', own = P(id)?.color ?? '#e8e4f0'; v = mk(h.c, SKINS[h.sn]?.[2] || own, own); scene.add(v.g, v.sh); helpers.set(h.id, v); fx.emit({ x: h.x, y: 1, z: 0, n: 24, spread: 3, color: own, size: 0.4, life: 0.45, glow: 0.8 }) }
        const a = FIGHTERS[h.c].moves.a; v.h.pose(a.pose === 'block' ? 'jab' : a.pose, time, dt, clamp(h.k * 1.3, 0, 1), 30)
        v.g.position.set(h.x, Math.sin(Math.min(1, h.k * 2) * Math.PI) * 0.35, -0.5); v.g.rotation.y = h.f * 1.2; v.sh.position.set(h.x, 0.02, -0.5)
        v.h.flash('#9ad0ff', 0.35)
      }
      for (const [id, v] of helpers) if (!s.help.some((h) => h.id === id)) { fx.emit({ x: v.g.position.x, y: 1, z: -0.5, n: 14, spread: 2.5, color: '#d8ccc0', size: 0.4, grow: 0.6, life: 0.4 }); scene.remove(v.g, v.sh); helpers.delete(id) }
      for (const b of s.bolts) {
        let m = bolts.get(b.id)
        if (!m) { m = boltMesh(b); scene.add(m); bolts.set(b.id, m) }
        if (b.t === 'trap') { m.position.set(b.x, b.y, 0.1); m.rotation.y = 0.5 + Math.sin(time * 3) * 0.1; continue }
        if (b.t === 'pillar') {
          const beam = m.getObjectByName('beam')!, warn = m.getObjectByName('warn')!
          m.position.set(b.x, 0, 0); warn.position.y = 0.05; warn.scale.setScalar(1 + Math.sin(time * 24) * 0.15); beam.position.y = b.y - 0.2; beam.visible = b.y < 6.3
          if (Math.random() < 0.5) fx.emit({ x: b.x, y: beam.visible ? b.y : 0.15, z: 0, n: 2, spread: beam.visible ? 1.4 : 0.8, vy: beam.visible ? 0 : 2, color: b.c, size: 0.2, life: 0.25, glow: 1 })
          continue
        }
        if (b.t === 'carrot') { m.position.set(b.x, b.y, 0); m.scale.x = b.f; m.rotation.z -= dt * 9 * b.f; continue }
        m.position.set(b.x, b.y, 0); m.scale.set(b.r * (1.15 + Math.sin(time * 18) * 0.08), b.r, b.r); if (Math.random() < 0.6) fx.emit({ x: b.x, y: b.y, z: -0.1, n: 1, spread: b.r * 2, color: b.c, size: b.r * 0.6, life: 0.22, glow: 0.6 })
      }
      for (const [id, m] of bolts) if (!s.bolts.some((b) => b.id === id)) { drop(m); bolts.delete(id) }

      reader.read(s.ev, (e) => {
        const x = e.x ?? 0, y = e.y ?? 0
        switch (e.k) {
          case 'hit': { const by = e.z ?? 0, v = hv[1 - by]; if (v) { v.flash = 0.5; v.fc = '#ffffff' } sfx(e.a > 1 ? 'hit' : 'cue', 0.9); if (e.a > 1) sfx('splat', 0.6); shake = Math.max(shake, e.a > 1 ? 0.3 : 0.1); fx.emit({ x, y, z: 0.5, n: e.a > 1 ? 24 : 12, spread: e.a > 1 ? 8 : 5, color: e.b.c, size: 0.17, life: 0.35, glow: 1, drag: 4 }); fx.emit({ x, y, z: 0.5, n: 1, color: '#ffffff', size: e.a > 1 ? 0.7 : 0.45, life: 0.1, glow: 1 }); if (e.a > 1) ring(x, y, 1.3, e.b.c); flash.position.set(x, y, 2); flash.color.set(e.b.c); flashT = e.a > 1 ? 1 : 0.4
            if (e.b.co > 1 || e.b.cr) { const c = $$('.fi-co')[by]; c.innerHTML = `${e.b.co > 1 ? `<b>${e.b.co}</b> ${tr('liên hoàn')}` : ''}${e.b.cr ? `<i>${tr('Phản đòn!')}</i>` : ''}`; coT[by] = 1.1 } break }
          case 'block': sfx('clash', 0.7); fx.emit({ x, y, z: 0.4, n: 9, spread: 4, color: '#9ad0ff', size: 0.2, life: 0.25, glow: 1 }); ring(x, y, 0.7, '#9ad0ff'); break
          case 'just': sfx('bell', 0.6); ring(x, y, 1.5, '#ffffff'); fx.emit({ x, y, z: 0.5, n: 20, spread: 6, color: '#ffffff', size: 0.2, life: 0.3, glow: 1 }); call(x < (s.f[0].x + s.f[1].x) / 2 ? 0 : 1, tr('Đỡ chuẩn!'), '#bfe6ff'); break
          case 'break': { sfx('glass'); sfx('boom', 0.5); shake = 0.45; ring(x, y, 2.6, '#ff5a5a'); fx.emit({ x, y, z: 0.5, n: 34, spread: 7, color: '#9ad0ff', size: 0.24, life: 0.6, gravity: 9 }); const i = Math.abs(s.f[0].x - x) <= Math.abs(s.f[1].x - x) ? 0 : 1; if (hv[i]) hv[i]!.dizzy = 1.25; call(i, tr('Vỡ thế!'), '#ff6a6a'); break }
          case 'tech': sfx('clash'); ring(x, y, 1.4, '#ffffff'); call(0, tr('Thoát vật!'), '#fff'); call(1, tr('Thoát vật!'), '#fff'); break
          case 'burst': sfx('boost'); sfx('shield', 0.7); shake = 0.3; ring(x, y, 3.2, '#8ae8ff'); ring(x, y, 1.8, '#ffffff'); fx.emit({ x, y, z: 0, n: 40, spread: 9, color: '#8ae8ff', size: 0.3, life: 0.45, glow: 1 }); call(e.a, tr('Thoát đòn!'), '#8ae8ff'); break
          case 'counter': sfx('slash'); sfx('warp', 0.6); ring(x, y, 2.4, e.a); fx.emit({ x, y, z: 0, n: 30, spread: 6, color: e.a, size: 0.4, life: 0.4, glow: 1 }); break
          case 'tag': { sfx('launch', 0.8); sfx('crowd', 0.5); ring(x, y, 1.8, '#ffffff'); fx.emit({ x, y, z: 0, n: 26, spread: 4, color: '#ffffff', size: 0.4, life: 0.4, glow: 0.7 }); call(e.a, tr('{0} vào sân!', tr(e.b)), '#ffe27a'); break }
          case 'assist': sfx('wave', 0.7); call(e.a, tr('Hỗ trợ: {0}', tr(e.b)), '#9ad0ff'); break
          case 'chal': sfx('win', 0.7); call(0, tr('Xong thử thách {0}!', e.a), '#8af07a'); fx.emit({ x: s.f[0].x, y: 2.4, z: 0.5, n: 40, spread: 5, vy: 2, color: '#8af07a', size: 0.24, life: 1.1, gravity: 5 }); break
          case 'shock': sfx('zap', 0.7); fx.emit({ x, y, z: 0.3, n: 16, spread: 4, color: '#8ae8ff', size: 0.18, life: 0.3, glow: 1 }); break
          case 'reflect': sfx('bow', 0.8); sfx('clash', 0.5); ring(x, y, 1.2, e.a); break
          case 'bolt': sfx('thunder', 0.6); flash.position.set(x, y, 2); flash.color.set(e.a); flashT = 1; shake = Math.max(shake, 0.2); break
          case 'roar': sfx('roar', 0.8); shake = Math.max(shake, 0.25); for (let k = 1; k <= 3; k++) ring(x, y, k * 0.9, e.a); break
          case 'jet': sfx('splash', 0.8); for (let k = 0; k < 4; k++) fx.emit({ x: x + e.a * k * 0.65, y: y - k * 0.06, z: 0.1, n: 14, spread: 1.6, color: '#8ad0ff', size: 0.34, grow: 0.5, life: 0.35 + k * 0.08, glow: 0.4 }); break
          case 'dash': sfx('swish', 0.5); fx.emit({ x, y: Math.max(0.15, y - 0.6), z: 0, n: 10, spread: 1.8, color: '#e8dccc', size: 0.32, grow: 0.7, life: 0.3 }); break
          case 'swing': sfx('swish', 0.8); break
          case 'spec': sfx('launch', 0.55); $('.fi-mv').textContent = (e.z ? '★ ' : '') + tr(e.b); $('.fi-mv').style.color = e.a; mvT = 1; break
          case 'super': { sfx('thunder', 0.7); sfx('boost', 0.8); sfx('ooh', 0.8); zoom = 1.25; zx = x; const f = s.f[e.a]; $('.fi-cine b').innerHTML = [...tr(e.b)].map((c, k) => `<i style="animation-delay:${0.55 + k * 0.03}s">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join(''); $('.fi-cine small').textContent = `${nameOf(f)} · ${tr(FIGHTERS[f.c].name)}`; ($('.fi-cine') as HTMLElement).style.setProperty('--c', colorOf(f)); $('.fi-cine').dataset.side = String(e.a); mvT = 0; ring(x, y, 3.4, '#ffd23f'); fx.emit({ x, y, z: -0.6, n: 26, spread: 9, color: '#ffd23f', size: 0.16, life: 0.6, glow: 1, drag: 3 }); break }
          case 'slam': sfx('boom', 0.6); shake = Math.max(shake, 0.4); ring(x, 0.06, e.b, e.a, true); fx.emit({ x, y: 0.1, z: 0, n: 30, spread: 5, vy: 4, color: '#c8b498', size: 0.42, grow: 0.8, life: 0.6, gravity: 9 }); break
          case 'blink': sfx('warp', 0.5); fx.emit({ x, y, z: 0, n: 26, spread: 3, color: e.a, size: 0.55, grow: 0.6, life: 0.5, glow: 0.6 }); break
          case 'pop': sfx('pot', 0.7); fx.emit({ x, y, z: 0, n: 20, spread: 5, color: e.a, size: 0.3, life: 0.4, glow: 1 }); break
          case 'jump': sfx('jump', 0.6); fx.emit({ x, y: y + 0.1, z: 0, n: 7, spread: 1.6, color: '#d8ccc0', size: 0.3, grow: 0.6, life: 0.35 }); break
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

      // Cận cảnh tuyệt chiêu: phông tối lại, hai vạch đen, tên chiêu
      dark = 0; for (const m of bolts.values()) m.visible = !solo; for (const v of helpers.values()) v.g.visible = v.sh.visible = !solo
      veil.visible = dark > 0.02; veilM.opacity = dark * 0.72; hemi.intensity = hemiK * (1 - dark * 0.35)
      hud.classList.toggle('cine', cine)

      // Máy quay bám giữa hai người, lại gần khi tung nộ hoặc hạ gục
      const [a, b] = s.f, asp = stage.W / stage.H
      zoom = Math.max(0, zoom - dt)
      if (cine) zx = s.f[s.cine].x
      const wide = picking ? Math.max(6.4, ctx.players.length * Math.min(2, 13 / ctx.players.length) + 1) : clamp(Math.abs(a.x - b.x) + 3.8, 5.8, 13), close = zoom > 0 && !picking
      cx = damp(cx, picking ? 0 : close ? zx : clamp((a.x + b.x) / 2, -6.4, 6.4), close ? 9 : 5, dt); cw = damp(cw, close ? (cine ? 3.8 : 4.6) : wide, close ? 9 : 4, dt)
      const dist = cw / 2 / Math.tan((36 * Math.PI) / 360) / Math.min(asp, 1.78) + 1.2; shake = Math.max(0, shake - dt * 1.4)
      const hi = picking ? 0 : Math.max(a.y, b.y) * 0.22, sx = Math.sin(time * 61) * shake * 0.35, sy = Math.cos(time * 53) * shake * 0.35
      cam.position.set(cx + sx + Math.sin(time * 0.2) * 0.12, 1.5 + dist * 0.085 + hi + sy, dist); look.set(cx + sx, 1.25 + hi * 0.8 + sy + cw * 0.035 - (picking && s.team ? cw * 0.07 : 0), 0); if (cine) cn.shoot(s.f[s.cine].c, cu, cam, s.f[s.cine], look, shake, time); else cam.lookAt(look)

      const l = getLang()
      const tk = JSON.stringify([picking, s.mode, s.f.map((f) => [f.id, f.c]), s.rounds, s.wins, s.queue, s.act, s.xp, l])
      if (tk !== topK) {
        topK = tk; $('.fi-top').style.display = picking ? 'none' : ''
        if (!picking) {
          $$('.fi-s').forEach((e, i) => {
            const f = s.f[i], w = s.mode === 'versus' ? s.wins[f.id] ?? 0 : s.mode === 'team' ? s.rounds[i] : 0, pips = s.mode === 'versus' ? s.goal : s.mode === 'team' && s.need > 1 ? s.need : 0
            e.style.setProperty('--c', colorOf(f))
            const bench = s.team ? `<u>${s.team[i].map((m, k) => `<p class="${k === s.act[i] ? 'on' : ''}" style="--c:${P(m.id)?.color ?? '#b8b0cc'}"><span>${esc(P(m.id)?.name ?? tr('Máy'))} · ${tr(FIGHTERS[m.c].name)}</span><i><b></b><b></b></i></p>`).join('')}</u>` : ''
            e.innerHTML = `<div class="nm"><b>${esc(nameOf(f))}</b><span>${P(f.id) ? tr(FIGHTERS[f.c].name) : ''}${P(f.id) && !P(f.id)!.bot ? ' · ' + tr(titleOf(s.xp[f.c])) : ''}</span>${pips ? `<s>${Array.from({ length: pips }, (_, k) => `<i class="${k < w ? 'on' : ''}"></i>`).join('')}</s>` : ''}</div><div class="hp" style="background-size:${100 / s.layers}% 100%"><i class="lost"></i><i class="red"></i><i class="now"></i></div><div class="gm"><i></i></div><div class="en"><i></i><q></q><em>${tr('NỘ')}</em></div>${bench}`
          })
          const wait = s.mode === 'versus' ? s.queue.slice(2) : s.mode === 'tower' || s.mode === 'train' ? s.queue.slice(1).filter((id) => P(id) && !(s.mode === 'train' && P(id)!.bot)) : []
          $('.fi-q').innerHTML = (s.mode === 'tower' ? `<b>${tr('Tầng {0}/{1}', s.floor, s.floors)}</b>` : '') + (wait.length ? `<span>${tr('Chờ tới lượt')}</span>` + wait.map((id) => `<em style="--c:${P(id)?.color}">${esc(P(id)?.name ?? '')}</em>`).join('') : '')
        }
      }
      if (!picking) {
        $$('.fi-s').forEach((e, i) => {
          const f = s.f[i], q = (c: string) => e.querySelector(c) as HTMLElement
          q('.now').style.width = (f.hp / f.max) * 100 + '%'; q('.lost').style.width = hv[i]!.lost * 100 + '%'; q('.red').style.width = s.team ? (f.red / f.max) * 100 + '%' : '0'
          q('.gm i').style.width = f.gm + '%'; q('.gm').classList.toggle('low', f.gm < 35)
          const en = q('.en'); (en.firstElementChild as HTMLElement).style.width = f.en + '%'; en.classList.toggle('full', f.en >= 100)
          if (s.team) e.querySelectorAll<HTMLElement>('u p').forEach((p, k) => { const m = s.team![i][k], [r, h] = p.querySelectorAll('b'); r.style.width = (m.red / m.max) * 100 + '%'; h.style.width = (m.hp / m.max) * 100 + '%'; p.classList.toggle('out', m.hp <= 0) })
        })
        const c = s.mode === 'train' ? '∞' : String(Math.ceil(s.phase === 'intro' ? (s.mode === 'team' ? 120 : 60) : s.clock)); if ($('.fi-clk').textContent !== c) { $('.fi-clk').textContent = c; $('.fi-clk').classList.toggle('low', s.mode !== 'train' && s.clock < 10) }
      }
      const train = !picking && s.mode === 'train'
      const nk = train ? JSON.stringify([s.f[0].c, s.done, s.seq, Math.round(s.dmg), s.dummy, l]) : ''
      if (nk !== trainK) {
        trainK = nk
        hud.classList.toggle('training', train)
        $('.fi-train').innerHTML = nk ? `<p><b>${tr('Hình nộm: {0}', tr(DUMMY_NAME[s.dummy]))}</b><span>${s.seq.length ? tr('Chuỗi vừa đánh: {0} đòn, {1} sát thương', s.seq.length, Math.round(s.dmg)) : tr('Mở bảng chiêu trên điện thoại để xem cách ra đòn')}</span></p><ol>${COMBOS[s.f[0].c].map((c, k) => `<li class="${s.done.includes(k) ? 'ok' : ''}">${c.map((id) => `<kbd>${tr(id === 'a' || id === 'b' || id === 'c' || id === 'sup' ? FIGHTERS[s.f[0].c].moves[id].name! : INPUT[id])}</kbd>`).join('')}</li>`).join('')}</ol>` : ''
      }
      $$('.fi-co').forEach((e, i) => { coT[i] = Math.max(0, coT[i] - dt); e.style.opacity = String(Math.min(1, coT[i] * 3)) })
      $$('.fi-call').forEach((e, i) => { callT[i] = Math.max(0, callT[i] - dt); e.style.opacity = String(Math.min(1, callT[i] * 3)) })
      mvT = Math.max(0, mvT - dt); $('.fi-mv').style.opacity = String(Math.min(1, mvT * 3))
      const big = picking || cine ? '' : s.phase === 'intro' ? tr(s.note) : s.phase === 'fight' ? (s.t < 0.7 ? tr('Đánh!') : '') : tr(s.note)
      if (big !== bigK) { bigK = big; const e = $('.fi-big'); e.textContent = big; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '' }
      const pk = picking ? JSON.stringify([s.pick, s.ok, s.picks, s.skin, l]) : ''
      if (pk !== pickK) {
        pickK = pk
        const card = (p: (typeof ctx.players)[number]) => {
          const c = s.pick[p.id], need = s.team?.flat().filter((m) => m.id === p.id).length ?? 0
          return `<p style="--c:${p.color}" class="${s.ok.includes(p.id) ? 'ok' : ''}"><b>${esc(p.name)}</b><span>${s.team && s.picks[p.id]?.length ? s.picks[p.id].map((c) => tr(FIGHTERS[c].name)).join(', ') : tr(FIGHTERS[c].name)}</span><small>${s.team ? tr('Đã chọn {0}/{1}', s.picks[p.id]?.length ?? 0, need) : p.bot ? tr('Máy') : tr(titleOf(s.xp[c]))}</small></p>`
        }
        $('.fi-pick').innerHTML = pk ? `<h2>${tr(s.mode === 'train' ? 'Chọn con để tập' : s.team ? 'Lập đội' : 'Chọn võ sĩ')}</h2><div>${s.team ? s.team.map((t, i) => `<section><h3>${tr(i ? 'Đội phải' : 'Đội trái')}</h3><div>${[...new Set(t.map((m) => m.id))].map((id) => P(id)).filter(Boolean).map((p) => card(p!)).join('') || `<p><b>${tr('Máy')}</b><span>${t.map((m) => tr(FIGHTERS[s.pick[m.id]].name)).join(', ')}</span></p>`}</div></section>`).join('') : ctx.players.map(card).join('')}</div>` : ''
      }
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize: () => { stage.resize(); size() },
    dispose: () => stage.dispose(),
  }
}
