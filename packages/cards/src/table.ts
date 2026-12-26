import { clamp, damp, EventReader, lerpAngle, tr, type GameEvent, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, canvasTex, headGeo, loadParts, mesh, paint, Particles, Stage, tint, torsoGeo } from '@arcade/kit3d'
import * as THREE from 'three'
import url from '../assets/table.glb?url'
import { drawBack, FONT } from './deck'
import './table.css'

export const parts = await loadParts(url)
export const TOP = 1.02
/** Bàn bầu dục: chiều ngang gấp K lần chiều sâu. */
const K = 1.35, SEAT = 2.98, W = 0.62, H = 0.886, MAX = 220
const C = new THREE.Color()
const CW = 192, CH = 274, COLS = 10

export interface Card {
  id: string; /** -1 là không biết mặt. */ face: number; x: number; z: number; y?: number; yaw?: number; up?: boolean; s?: number; dim?: boolean
  /** Lá mới lấy từ bài úp của ghế này; không có thì bay ra từ nọc. */
  from?: number
}
interface Live { face: number; want: Card; p: THREE.Vector3; yaw: number; flip: number; s: number; wait: number; gone: number; lit: number }
export interface SeatTag { tag?: string; hot?: boolean; off?: boolean }
export interface Look { felt: string; line: string; back?: [string, string]; faces: number; draw(g: CanvasRenderingContext2D, w: number, h: number, i: number): void; deck: [number, number]; title: string }
export interface Frame { cards: Card[]; turn: number; main: string; sub?: string; time?: number; limit?: number; tags: SeatTag[]; ev: GameEvent[]; onEvent(e: GameEvent): void; cheer?: number }

const cardGeo = () => {
  const s = new THREE.Shape(), r = 0.05, x = W / 2, y = H / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.005)
  const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), side = new Float32Array(P.count)
  for (let i = 0; i < P.count; i++) {
    const nz = N.getZ(i), u = P.getX(i) / W + 0.5, v = P.getY(i) / H + 0.5
    side[i] = nz < -0.5 ? 1 : 0
    uv[i * 2] = Math.abs(nz) < 0.5 ? 0.5 : nz < 0 ? 1 - u : u; uv[i * 2 + 1] = Math.abs(nz) < 0.5 ? 0.02 : v
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('side', new THREE.BufferAttribute(side, 1))
  return g
}

/** Bàn bài 3D dùng chung: phòng, người ngồi, lá bài bay, tên và đồng hồ. Game chỉ cần nói lá nào nằm ở đâu. */
export class CardTable {
  stage: Stage
  scene: THREE.Scene
  fx = new Particles(600)
  time = 0
  private im: THREE.InstancedMesh
  private faces: THREE.InstancedBufferAttribute
  private live = new Map<string, Live>()
  private leaving: Live[] = []
  private seats: { root: THREE.Group; body: THREE.Group; head: THREE.Mesh; arms: THREE.Group[]; a: number; hop: number; sad: number; el: HTMLElement; tag: HTMLElement; key: string }[]
  private cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60)
  private hud = document.createElement('div')
  private evs = new EventReader()
  private lamp: THREE.SpotLight
  private shade: THREE.Mesh
  private glow: THREE.Mesh
  private last = ''
  private vc = paint({ roughness: 0.55 })
  private back: number
  private rows: number
  private n: number
  private o = new THREE.Object3D()
  private v = new THREE.Vector3()
  private qa = new THREE.Quaternion()
  private qb = new THREE.Quaternion()

  constructor(el: HTMLElement, private ctx: ViewCtx, private look: Look) {
    const st = (this.stage = new Stage(el, { maxDpr: 2 })), scene = (this.scene = st.scene), n = (this.n = ctx.players.length), vc = this.vc
    st.ambient('#2a2038', '#6a4632', '#d8a05a', '#2a1c20', 0.5)
    scene.background = new THREE.Color('#1a1020'); scene.fog = new THREE.Fog('#1a1020', 11, 24)
    st.renderer.toneMappingExposure = 1.15
    scene.add(new THREE.HemisphereLight('#a89ac8', '#4a2a22', 1.5))
    const lamp = (this.lamp = new THREE.SpotLight('#ffe4b8', 95, 16, 1.05, 0.6, 1.6))
    lamp.position.set(0, 5.2, 0.4); lamp.castShadow = true; lamp.shadow.mapSize.set(1536, 1536); lamp.shadow.bias = -0.0015; lamp.shadow.normalBias = 0.015
    scene.add(lamp, lamp.target)
    for (const [x, c] of [[-7, '#ff7a5a'], [7, '#5a8aff']] as const) { const p = new THREE.PointLight(c, 22, 13, 1.5); p.position.set(x, 2.8, -3); scene.add(p) }
    // Phòng khách: thảm, vách gỗ, kệ sách, tranh
    const fl = canvasTex(512, 512, (g) => { g.fillStyle = '#4a2c24'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = ['#5a372b', '#533226', '#613c2e'][(i * 2 + j) % 3]; g.fillRect(((j * 256 + (i % 2) * 128) % 512) + 1, i * 64 + 1, 254, 62) } }, true)
    fl.repeat.set(6, 6)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: fl, roughness: 0.6 })); floor.receiveShadow = true
    const rug = canvasTex(512, 512, (g) => { g.fillStyle = '#5c2230'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#9a6a48'; for (const [r, w] of [[246, 8], [222, 3], [150, 4]]) { g.lineWidth = w; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke() } g.fillStyle = '#7d4338'; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; g.save(); g.translate(256 + Math.cos(a) * 186, 256 + Math.sin(a) * 186); g.rotate(a); g.fillRect(-12, -12, 24, 24); g.restore() } })
    const rm = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rug, roughness: 1 })); rm.scale.set(6, 1, 4.6); rm.position.y = 0.01; rm.receiveShadow = true
    scene.add(floor, rm)
    const room = new Builder()
    room.box(26, 7, 0.3, '#4a3148', [0, 3.5, -7]).box(26, 1.4, 0.4, '#5a3626', [0, 0.7, -6.95]).box(26, 0.12, 0.55, '#a8733f', [0, 1.45, -6.9])
    for (const s of [-1, 1]) {
      room.box(0.3, 7, 20, '#432c42', [s * 10, 3.5, 0]).bevel(3, 4.4, 0.7, 0.06, '#6a4028', [s * 5.4, 2.2, -6.5])
      for (let k = 0; k < 4; k++) { room.box(2.7, 0.9, 0.1, '#2c1a18', [s * 5.4, 0.75 + k * 1.02, -6.16]); for (let j = 0; j < 11; j++) if ((j * 7 + k * 3) % 5) room.box(0.18, 0.55 + ((j * 5 + k) % 4) * 0.07, 0.3, ['#c8483a', '#3a7aa8', '#d9a63a', '#4a8a6a', '#8a5a9a'][(j + k * 2) % 5], [s * 5.4 - 1.15 + j * 0.23, 0.65 + k * 1.02, -6.02]) }
    }
    scene.add(mesh(room.build(), paint({ roughness: 0.85 })))
    const sign = canvasTex(768, 192, (g) => { g.fillStyle = '#1a0f1c'; g.fillRect(0, 0, 768, 192); g.strokeStyle = '#d9a63a'; g.lineWidth = 8; g.strokeRect(10, 10, 748, 172); g.fillStyle = '#ffd98a'; g.font = `800 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tr(look.title), 384, 104, 700) })
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, fog: false })); sm.position.set(0, 3.4, -6.8); scene.add(sm)

    const table = mesh(tint(parts.table), vc); scene.add(table)
    const felt = canvasTex(1400, 1040, (g) => {
      g.fillStyle = look.felt; g.fillRect(0, 0, 1400, 1040)
      for (let i = 0; i < 20000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * 1400, Math.random() * 1040, 2, 2) }
      g.strokeStyle = look.line; g.lineWidth = 5; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(700, 520, 655, 482, 0, 0, 7); g.stroke()
    })
    const fm = new THREE.Mesh(new THREE.CircleGeometry(2.16, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.95 })); fm.scale.x = K; fm.position.y = TOP - 0.012; fm.receiveShadow = true; scene.add(fm)
    this.shade = mesh(tint(parts.lamp), paint({ side: THREE.DoubleSide }), false); this.shade.position.set(0, 5.6, 0); scene.add(this.shade)
    this.glow = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8, toneMapped: false })); this.glow.position.y = 0.03; scene.add(this.glow)

    // Mọi lá bài là một InstancedMesh, mặt bài lấy từ một tấm ảnh chung
    this.back = look.faces; this.rows = Math.ceil((look.faces + 2) / COLS)
    const cv = document.createElement('canvas'); cv.width = CW * COLS; cv.height = CH * this.rows
    const paintAll = () => { const g = cv.getContext('2d')!; for (let i = 0; i < look.faces + 2; i++) { g.save(); g.translate((i % COLS) * CW, Math.floor(i / COLS) * CH); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); if (i < look.faces) look.draw(g, CW, CH, i); else if (i === this.back) drawBack(g, CW, CH, ...(look.back ?? [])); else { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, CW, CH) } g.restore() } }
    paintAll()
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
    // Font tải xong sau khi vẽ thì vẽ lại một lần
    document.fonts?.load(`800 60px 'Baloo 2'`).then(() => { paintAll(); tex.needsUpdate = true }).catch(() => {})
    const g = cardGeo(); this.faces = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('face', this.faces)
    const m = new THREE.MeshStandardMaterial({ map: tex, color: '#1c1c1c', emissive: '#e4e4e4', emissiveMap: tex, roughness: 1, envMapIntensity: 0, toneMapped: false }), cell = `vec2(${(1 / COLS).toFixed(6)}, ${(1 / this.rows).toFixed(6)})`
    // Lá bài gần như tự sáng để màu đỏ, vàng giữ đúng dưới đèn vàng
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 face; attribute float side;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvec2 fc = side > .5 ? vec2(${this.back % COLS}., ${Math.floor(this.back / COLS)}.) : face; vMapUv = vec2(fc.x + uv.x, ${this.rows}. - 1. - fc.y + uv.y) * ${cell}; vEmissiveMapUv = vMapUv;`) }
    this.im = new THREE.InstancedMesh(g, m, MAX); this.im.setColorAt(0, new THREE.Color('#fff')); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false; this.im.count = 0
    scene.add(this.im, this.fx.points)

    this.hud.className = 'c-hud'
    this.hud.innerHTML = '<div class="c-main"><b></b><small></small><div class="c-time"><i></i></div></div>'
    st.hud.append(this.hud)
    const chair = tint(parts.chair)
    const armG = (c: string) => new Builder().cyl(0.075, 0.09, 0.5, new THREE.Color(c).lerp(new THREE.Color('#1b1530'), 0.18), [0, 0, 0.25], [Math.PI / 2, 0, 0], 10).ball(0.1, '#fff4dc', [0, 0, 0.54], undefined, 12).build()
    this.seats = ctx.players.map((p, i) => {
      const a = this.angle(i), root = new THREE.Group(), body = new THREE.Group(), [x, z] = this.spot(i, SEAT)
      root.position.set(x, 0, z); root.rotation.y = Math.atan2(-x, -z)
      const torso = mesh(torsoGeo(p.slot, p.color), vc); torso.position.y = 0.72; torso.scale.set(1.2, 1.15, 1.2)
      const head = mesh(headGeo(p.slot, p.color), vc); head.position.y = 0.72
      body.position.y = 0.68; body.add(torso, head)
      const arms = [-1, 1].map((s) => { const g2 = new THREE.Group(); g2.position.set(s * 0.34, 0.5, 0.08); g2.rotation.set(0.22, -s * 0.25, 0); g2.add(mesh(armG(p.color), vc)); body.add(g2); return g2 })
      root.add(mesh(chair, vc), body); scene.add(root)
      const e = document.createElement('div'); e.className = 'c-seat'; e.innerHTML = '<b></b><span></span>'; e.querySelector('b')!.textContent = p.name; e.style.setProperty('--c', p.color); this.hud.append(e)
      return { root, body, head, arms, a, hop: 0, sad: 0, el: e, tag: e.querySelector('span')!, key: '' }
    })
    this.resize()
    playMusic('lounge')
  }
  /** Khoảng trống giữa hai ghế quay về máy quay để không ai che bàn. */
  angle(i: number) { return ((i + 0.5) / this.n) * Math.PI * 2 }
  spot(i: number, r: number): [number, number] { const a = this.angle(i); return [Math.sin(a) * r * K, Math.cos(a) * r] }
  /** Xoè bài trước mặt một ghế. up: lật ngửa và quay về phía máy quay. */
  fan(i: number, faces: number[], o: { r?: number; s?: number; up?: boolean; gap?: number; wide?: number } = {}): Card[] {
    const n = faces.length, s = o.s ?? 0.62, up = !!o.up, [x, z] = this.spot(i, o.r ?? 1.62), a = up ? 0 : Math.atan2(x, z), gap = Math.min(o.gap ?? 0.17, (o.wide ?? 1.25) / Math.max(1, n - 1))
    return faces.map((face, j) => { const d = (j - (n - 1) / 2) * gap; return { id: `h${i}:${j}`, face, x: x + Math.cos(a) * d, z: z - Math.sin(a) * d, y: j * 0.011, yaw: a - (up ? 0 : d * 0.25), up, s } })
  }
  react(i: number, how: 'hop' | 'sad') { if (this.seats[i]) this.seats[i][how] = 1 }
  confetti(i: number) { const [x, z] = this.spot(i, SEAT); for (const c of ['#ff4b3e', '#ffb61e', '#2fb8ff', '#22c36b']) this.fx.emit({ x, y: 2.3, z, n: 14, spread: 2.6, vy: 3, color: c, size: 0.13, life: 1.6, gravity: 4 }) }
  burst(x: number, z: number, color: string, n = 24) { this.fx.emit({ x, y: TOP + 0.15, z, n, spread: 2.4, vy: 1.6, color, size: 0.14, life: 0.8, gravity: 3, glow: 0.6 }) }

  private place(cards: Card[]) {
    const want = new Set(cards.map((c) => c.id)), extra = new Map<string, Live>()
    for (const [id, l] of this.live) if (!want.has(id)) { extra.set(id, l); this.live.delete(id) }
    let late = 0
    for (const c of cards) {
      let l = this.live.get(c.id)
      if (!l) {
        const id = c.from === undefined ? undefined : [...extra.keys()].reverse().find((k) => k.startsWith(`h${c.from}:`))
        if (id) { l = extra.get(id)!; extra.delete(id) } else {
          const [x, z] = c.from === undefined ? this.look.deck : this.spot(c.from, 1.7)
          l = { face: c.face, want: c, p: new THREE.Vector3(x, TOP + 0.05, z), yaw: 0, flip: c.from === undefined ? 0 : 1, s: 0.6, wait: c.from === undefined ? late++ * 0.05 : 0, gone: 0, lit: 1 }
        }
        this.live.set(c.id, l)
      }
      if (c.face >= 0 || l.flip < 0.02) l.face = c.face
      l.want = c
    }
    for (const l of extra.values()) this.leaving.push(l)
  }
  private write(k: number, l: Live) {
    const o = this.o, f = l.face < 0 ? this.back + 1 : l.face
    o.position.copy(l.p); o.scale.setScalar(Math.max(0.001, l.s))
    o.quaternion.setFromAxisAngle(this.v.set(0, 1, 0), l.yaw).multiply(this.qa.setFromAxisAngle(this.v.set(1, 0, 0), -Math.PI / 2)).multiply(this.qb.setFromAxisAngle(this.v.set(0, 1, 0), (1 - l.flip) * Math.PI))
    o.updateMatrix(); this.im.setMatrixAt(k, o.matrix); this.im.setColorAt(k, C.setScalar(l.lit)); this.faces.setXY(k, f % COLS, Math.floor(f / COLS))
  }

  frame(f: Frame, dt: number) {
    this.time += dt
    const { time, seats, stage } = this
    this.evs.read(f.ev, f.onEvent)
    this.place(f.cards)
    let k = 0
    for (const l of this.live.values()) {
      if (k >= MAX) break
      const c = l.want
      if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) sfx('shell', 0.25); else continue }
      const far = Math.hypot(c.x - l.p.x, c.z - l.p.z), q = 1 - Math.exp(-9 * dt)
      l.p.x += (c.x - l.p.x) * q; l.p.z += (c.z - l.p.z) * q
      l.p.y = damp(l.p.y, TOP + 0.008 + (c.y ?? 0) + Math.min(1, far) * 0.55, 14, dt)
      l.yaw = lerpAngle(l.yaw, c.yaw ?? 0, q); l.flip = damp(l.flip, c.up ? 1 : 0, 8, dt); l.s = damp(l.s, c.s ?? 1, 9, dt); l.lit = damp(l.lit, c.dim ? 0.5 : 1, 8, dt)
      this.write(k++, l)
    }
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i]; l.gone += dt
      l.p.x = damp(l.p.x, this.look.deck[0], 5, dt); l.p.z = damp(l.p.z, this.look.deck[1], 5, dt); l.p.y = damp(l.p.y, TOP + 0.12, 8, dt); l.flip = damp(l.flip, 0, 8, dt); l.s *= Math.exp(-3.2 * dt)
      if (l.gone > 0.9 || k >= MAX) this.leaving.splice(i, 1); else this.write(k++, l)
    }
    this.im.count = k; this.im.instanceMatrix.needsUpdate = true; this.faces.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true

    seats.forEach((o, i) => {
      o.hop = Math.max(0, o.hop - dt * 0.9); o.sad = Math.max(0, o.sad - dt * 0.5)
      if (f.cheer === i && !o.hop) o.hop = 1
      const on = f.turn === i, up = Math.abs(Math.sin(o.hop * Math.PI * 3)) * Math.min(1, o.hop * 2)
      o.body.position.y = 0.68 + up * 0.22; o.body.rotation.x = damp(o.body.rotation.x, on ? 0.07 : 0, 5, dt); o.body.rotation.z = Math.sin(time * 1.3 + i * 2) * 0.015
      let ly = 0
      if (!on && f.turn >= 0) { const t = seats[f.turn].root.position; ly = Math.atan2(t.x - o.root.position.x, t.z - o.root.position.z) - o.root.rotation.y; ly = clamp(Math.atan2(Math.sin(ly), Math.cos(ly)), -0.9, 0.9) }
      o.head.rotation.y = lerpAngle(o.head.rotation.y, ly, 1 - Math.exp(-4 * dt)); o.head.rotation.x = damp(o.head.rotation.x, o.sad > 0 ? 0.55 : on ? 0.32 : 0.12, 5, dt)
      o.arms.forEach((a) => (a.rotation.x = damp(a.rotation.x, o.hop > 0 ? -1.1 : 0.22, 10, dt)))
    })
    const g = this.glow; g.visible = f.turn >= 0
    if (g.visible) { const p = seats[f.turn].root.position; g.position.x = damp(g.position.x, p.x, 8, dt); g.position.z = damp(g.position.z, p.z, 8, dt); g.scale.setScalar(1.25 + Math.sin(time * 4) * 0.05) }
    this.shade.rotation.z = Math.sin(time * 0.8) * 0.02
    this.lamp.target.position.x = Math.sin(time * 0.8) * 0.1
    this.fx.update(dt)

    const c = this.cam, asp = stage.W / stage.H, back = Math.max(1, 1.72 / asp)
    c.aspect = asp
    c.position.set(Math.sin(time * 0.11) * 0.35, 1 + 6.8 * back, 0.2 + 7.2 * back); c.lookAt(Math.sin(time * 0.11) * 0.1, 0.95, -0.22); c.updateMatrixWorld()

    const key = f.main + '|' + (f.sub ?? '')
    const main = this.hud.firstElementChild as HTMLElement
    if (key !== this.last) { this.last = key; main.children[0].textContent = f.main; main.children[1].textContent = f.sub ?? '' }
    const tm = main.children[2] as HTMLElement
    tm.style.visibility = f.time ? 'visible' : 'hidden'
    if (f.time) { (tm.firstElementChild as HTMLElement).style.width = clamp((f.time / (f.limit || 30)) * 100, 0, 100) + '%'; tm.classList.toggle('low', f.time <= 5) }
    seats.forEach((o, i) => {
      const t = f.tags[i] ?? {}, kk = [t.tag, t.hot, t.off, f.turn === i].join('|')
      if (kk !== o.key) { o.key = kk; o.tag.textContent = t.tag ?? ''; o.el.className = `c-seat ${f.turn === i ? 'on' : ''} ${t.hot ? 'hot' : ''} ${t.off ? 'off' : ''}` }
      this.v.copy(o.root.position).setY(2.72).project(c)
      o.el.style.left = ((this.v.x + 1) / 2) * stage.W + 'px'; o.el.style.top = Math.max(((1 - this.v.y) / 2) * stage.H, stage.H * 0.165) + 'px'
    })
    stage.render([c], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
  }
  resize() { this.stage.resize(); this.hud.style.setProperty('--u', String(clamp(Math.min(this.stage.W / 64, this.stage.H / 36), 8, 40))) }
  dispose() { playMusic(null); this.stage.dispose() }
}
