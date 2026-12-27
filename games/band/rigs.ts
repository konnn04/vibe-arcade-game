import { clamp, damp } from '@arcade/sdk'
import { blobShadow, Hero, mesh, paint, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import { flip, geo } from './models'
import { SPEC, TUNE, BASS, type Inst } from './music'
const { sin, cos, PI, abs, max, min, exp } = Math, V3 = THREE.Vector3
export const metal = paint({ roughness: 0.32, metalness: 0.35 })
export interface Act { m: number; v: number; d: number; dir: number }
/** Một con thú cùng nhạc cụ của nó. Tay tìm đúng phím, đúng mặt trống, đúng ngăn dây theo từng nốt thật. */
export class Rig {
  root = new THREE.Group(); hero: Hero; inst: Inst = 'piano'; private gear = new THREE.Group(); private tmp: THREE.Object3D[] = []
  /** Chỗ nốt nhạc bay ra, và chỗ máy quay nhìn. */
  mouth = new V3(0, 1.5, 0); face = 0; ring: THREE.Mesh
  private a = new V3(); private b = new V3(); private c = new V3(); private q = new THREE.Quaternion(); private M = new THREE.Matrix4()
  private hand = [new V3(), new V3()]; private to = [new V3(), new V3()]; private hit = [0, 0]; private last = [new V3(), new V3()]; private side = 0; private bowS = 0; private bowD = 1; private bowV = 0; private blow = 0; private fret = 0; private sway = 0; private idle = 9; private pieces: { o: THREE.Object3D; k: number; y: number; w: 'drum' | 'cym' | 'gong' }[] = []; private spots: THREE.Vector3[] = []; private it: THREE.Object3D | null = null; private bow: THREE.Object3D | null = null; private valves: THREE.Object3D[] = []; private sticks: THREE.Object3D[] = []; private kick = 0; private foot = 0; private lean = 0
  constructor(public slot: number, public color: string, private mat: THREE.Material) {
    this.hero = new Hero(slot, color); const sh = blobShadow(0.75); sh.position.y = 0.015; this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 8, 40).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.8 })); this.ring.position.y = 0.03; this.root.add(this.hero.root, sh, this.ring, this.gear)
  }
  private put(n: string, x = 0, y = 0, z = 0, s = 1, ry = 0, c = '#ffffff', p: THREE.Object3D = this.gear) { const m = mesh(geo(n, c), this.mat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; p.add(m); this.tmp.push(m); return m }
  /** Dọn nhạc cụ cũ, bày nhạc cụ mới. right: đứng nửa phải sân khấu thì quay ngược lại cho lộ mặt. */
  set(i: Inst, right: boolean, tight = false) {
    for (const m of this.tmp) m.removeFromParent(); this.tmp = []; this.pieces = []; this.spots = []; this.valves = []; this.sticks = []; this.it = this.bow = null; this.inst = i; this.idle = 9; this.hit = [0, 0]; this.bowV = this.blow = 0
    const H = this.hero.root, g = this.gear, P = this.put.bind(this); H.position.set(0, 0, 0); H.rotation.y = 0; g.rotation.y = 0; g.position.set(0, 0, 0); this.face = 0; const k = SPEC[i].kind, q = right ? 1 : -1
    if (k === 'keys') { this.face = q * 1.98; g.rotation.y = this.face; const o = P(i); if (right) o.geometry = flip(i); P('bench', 0, 0, 0.42); H.rotation.y = this.face + PI; H.position.set(sin(this.face) * 0.4, 0, cos(this.face) * 0.4); if (tight) { o.scale.z = 0.8; g.position.x = q * 0.3; H.position.x += q * 0.3 } }
    else if (k === 'tranh') { g.rotation.y = PI; P(i, 0, 0.62, 0); P('stool', 0, -0.06, 0.52); H.position.set(0, 0, -0.5) }
    else if (i === 'drums') {
      P('stool', 0, 0, -0.06); const y = 0.72, L: [string, number, number, number, number, 'drum' | 'cym'][] = [['snare', 0.24, 0.56, 0.42, 0.18, 'drum'], ['tom', 0.17, 0.8, 0.76, 0.42, 'drum'], ['floor', -0.46, 0.33, 0.46, 0, 'drum']]
      const kick = P('kick', -0.02, 0.33, 0.8, 1, 0, this.color); this.pieces.push({ o: kick, k: 0, y: 0.33, w: 'drum' }); L.forEach(([n, x, h, z, tilt]) => { const m = P(n, x, h, z, 1, 0, this.color); m.rotation.x = -tilt; this.pieces.push({ o: m, k: 0, y: h, w: 'drum' }); }); P('stand', 0.24, -0.02, 0.42, 0.56)
      const cy = (x: number, h: number, z: number, s: number, tilt: number) => { P('stand', x, 0, z, 1).scale.set(1, h, 1); const m = P('cym', x, h, z, s); m.rotation.x = -tilt; this.pieces.push({ o: m, k: 0, y: h, w: 'cym' }); return m }
      cy(0.56, 0.84, 0.42, 0.75, 0.06); cy(0.56, 0.9, 0.42, 0.75, 0.06); cy(0.44, 1.2, 0.82, 1.05, 0.3); cy(-0.5, 1.08, 0.74, 1.2, 0.3)
      // Theo thứ tự mặt gõ trong KIT
      this.spots = [new V3(-0.02, 0.4, 0.6), new V3(0.24, y - 0.02, 0.4), new V3(0.36, y, 0.36), new V3(0.54, 0.92, 0.32), new V3(0.54, 0.92, 0.3), new V3(0.17, 1.0, 0.7), new V3(-0.46, 0.66, 0.44), new V3(0.42, 1.21, 0.68), new V3(-0.48, 1.1, 0.62), new V3(-0.5, 1.13, 0.72)]
    } else if (i === 'hoi') {
      P('rack', 0, 0, 0.62, 0.92); const d = P('hoi', 0, 0.62, 0.62, 0.95); d.rotation.x = -0.35; this.pieces.push({ o: d, k: 0, y: 0.62, w: 'drum' }); const mo = P('mo', -0.62, 0.64, 0.36); this.pieces.push({ o: mo, k: 0, y: 0.64, w: 'drum' }); P('stand', 0.52, 0, 0.34, 1).scale.y = 0.95; const ch = P('cym', 0.52, 0.95, 0.34, 0.9); ch.rotation.x = -0.2; this.pieces.push({ o: ch, k: 0, y: 0.95, w: 'cym' }); P('frame', 0.98, 0, 0.5, 0.95, -0.5); const c = P('cong', 0.98, 0.78, 0.5, 0.95, PI - 0.5); this.pieces.push({ o: c, k: 0, y: 0.78, w: 'gong' }); const ph = P('phach', -0.55, 0.66, 0.02, 1, 0.5); this.pieces.push({ o: ph, k: 0, y: 0.66, w: 'drum' })
      this.spots = [new V3(0, 0.88, 0.5), new V3(0.18, 0.84, 0.42), new V3(-0.35, 0.62, 0.5), new V3(-0.6, 0.86, 0.33), new V3(0.5, 0.97, 0.26), new V3(0.88, 0.8, 0.42), new V3(-0.55, 0.7, 0.02)]
    } else if (i === 'nhi') P('stool', 0, 0, -0.06)
    if (k === 'kit') this.sticks = [0, 1].map((s) => { const m = P(i === 'hoi' ? 'mallet' : 'stick', 0, 0, 0, 1, 0, '#ffffff', this.hero.hand[s]); m.position.y = 0.04; m.rotation.x = PI / 2 - 0.25; return m })
    if (k === 'bow') { this.it = P(i, 0, 0, 0, i === 'nhi' ? 1.15 : 1.4); this.bow = P('bow', 0, 0, 0, 1.3) } if (k === 'wind' || k === 'guitar' || k === 'bass') this.it = P(i, 0, 0, 0, k === 'guitar' ? 1.25 : i === 'sax' || i === 'trumpet' ? 1.3 : 1.18, 0, this.color)
    if (i === 'trumpet') this.valves = [0, 1, 2].map(() => P('valve', 0, 0, 0, 1.3))
    this.rest(); for (const s of [0, 1]) { this.hand[s].copy(this.to[s]); this.last[s].copy(this.to[s]) }
  }
  /** Chỗ tay nghỉ lúc chưa đánh, toạ độ gốc cụm. */
  private rest() { const k = SPEC[this.inst].kind; if (k === 'keys') { this.key(52, this.to[0]); this.key(67, this.to[1]) } else if (k === 'tranh') { this.str(56, this.to[1]); this.str(68, this.to[0]); this.to[0].z -= 0.0 } else if (this.inst === 'drums') { this.to[0].copy(this.spots[1]); this.to[1].copy(this.spots[3]) } else if (this.inst === 'hoi') { this.to[0].copy(this.spots[1]); this.to[1].copy(this.spots[0]).x -= 0.12 } }
  private key(m: number, o: THREE.Vector3, z = 0) { const up = this.inst === 'organ' ? z : 0; return o.set(clamp((m - 60) / 48, -0.5, 0.5) * 1.26, 0.755 + up * 0.12, -0.03 - up * 0.13).applyAxisAngle(UP, this.face).add(this.gear.position) }
  private str(m: number, o: THREE.Vector3) { const k = clamp((m - 47) / 39, 0, 1); return o.set(-0.16 + k * 0.34, 0.68, -0.09 + k * 0.2) }
  /** Nốt vừa vang: tay phải có mặt ở đó ngay, vì tiếng đã phát rồi. */
  strike(e: Act, tone = 0) {
    this.idle = 0; const k = SPEC[this.inst].kind, w = 0.5 + e.v * 0.5; this.lean = max(this.lean, e.v)
    if (k === 'keys') { const s = this.pick(e.m < 60 ? 0 : 1, this.key(e.m, this.a, tone ? 1 : 0)); this.to[s].copy(this.a); this.hit[s] = w }
    else if (k === 'kit') { const p = this.spots[e.m]; if (!p) return; const id = this.inst === 'drums' ? [0, 1, 1, 5, 5, 2, 3, 6, 7, 7][e.m] : [0, 0, 0, 1, 2, 3, 4][e.m], q = this.pieces[id]; if (q) q.k = w; if (this.inst === 'drums' && e.m === 0) { this.foot = 1; return } if (this.inst === 'drums' && e.m === 4) this.kick = 1; const s = this.pick(p.x > 0.05 ? 0 : p.x < -0.05 ? 1 : this.side, p); this.to[s].copy(p); this.hit[s] = w }
    else if (k === 'tranh') { this.str(e.m, this.a); this.to[1].copy(this.a); this.hit[1] = w; this.b.copy(this.a); this.b.x += 0.3; this.to[0].copy(this.b) }
    else if (k === 'guitar') { this.hit[1] = w * (e.dir || (this.side = -this.side || 1)); this.fret = this.fretOf(e.m, TUNE) }
    else if (k === 'bass') { this.hit[1] = w; this.fret = this.fretOf(e.m, BASS) }
    else { this.bowD = -this.bowD; this.blow = 1; this.fret = clamp((e.m - SPEC[this.inst].lo) / (SPEC[this.inst].hi - SPEC[this.inst].lo), 0, 1); this.hit[1] = w; this.hit[0] = (e.m * 7) % 8 }
  }
  private fretOf(m: number, t: number[]) { let f = 9; for (const o of t) if (m - o >= 0 && m - o < f) f = m - o; return f }
  /** Hai tay thay phiên; tay nào vừa gõ xong thì nhường, trừ khi chỗ đó quá xa. */
  private pick(pref: number, p: THREE.Vector3) { const o = 1 - pref; const s = this.hit[pref] > 0.45 && this.hit[o] < 0.45 && this.to[pref].distanceTo(p) > 0.05 && this.to[o].distanceTo(p) < 0.75 ? o : pref; this.side = 1 - s; return s }
  update(dt: number, t: number, beat: number, held: number[], heat: number, bow: number, solo: number, live: boolean, bend: number) {
    this.idle += dt; const i = this.inst, k = SPEC[i].kind, h = this.hero, on = held.length > 0, B = sin(beat * PI), hop = abs(sin(beat * PI)), e = min(1, heat); this.lean = damp(this.lean, 0, 3, dt); this.blow = damp(this.blow, on ? 1 : 0, on ? 20 : 7, dt); this.sway = damp(this.sway, live ? 1 : 0, 2, dt)
    if (on && (k === 'bow' || k === 'wind')) { this.idle = 0; this.fret = damp(this.fret, clamp((held[held.length - 1] - SPEC[i].lo) / (SPEC[i].hi - SPEC[i].lo), 0, 1), 18, dt) }
    const sit = k === 'keys' || k === 'tranh' || i === 'drums' || i === 'nhi', A = this.sway * (0.35 + e * 0.8), bd = min(1, bow * 1.6) * (bow > 0.05 ? 1 : 0), f = B * A
    const P: Pose = sit ? { b: [0.1 + this.lean * 0.1 + (k === 'keys' ? 0.08 : 0), f * 0.05, f * 0.09, -0.2 + hop * 0.02 * A], h: [0.12 + hop * 0.12 * A + (solo > 0 ? -0.2 : 0), f * 0.12, f * 0.1], ll: [-1.45, 0.2, 1.35], rl: [-1.45, 0.2, 1.35 - this.foot * 0.25], l: [-0.9, 0.2, -0.8], r: [-0.9, 0.2, -0.8] }
      : { b: [0.04 + (k === 'wind' ? -0.1 * this.blow * (0.5 + e) : 0), f * 0.12, f * 0.07, -0.03 + hop * 0.035 * A], h: [hop * 0.1 * A - (solo > 0 ? 0.2 : 0), (k === 'bow' ? 0.35 : k === 'wind' ? 0 : f * 0.15), k === 'bow' ? -0.12 : f * 0.08], ll: [-0.12 - max(0, f) * 0.2, 0.12, 0.15 + max(0, f) * 0.4], rl: [0.05 - max(0, -f) * 0.2, 0.12, 0.1 + max(0, -f) * 0.4], l: [-0.9, 0.2, -1], r: [-0.9, 0.2, -1] }
    if (bd > 0) { P.b = [bd * 0.85, 0, 0, P.b![3] - 0.02]; P.h = [0.35 * bd, 0, 0]; if (!sit) { P.ll = [-0.1, 0.05, 0.1]; P.rl = [0, 0.05, 0.1] } }
    h.set(P, dt, 14); this.foot = damp(this.foot, 0, 14, dt); this.kick = damp(this.kick, 0, 10, dt); h.root.updateMatrixWorld(true)
    for (const s of [0, 1]) this.hit[s] = k === 'wind' || k === 'bow' ? this.hit[s] : damp(this.hit[s], 0, 9, dt)
    const W = 1 - bd * (k === 'keys' || k === 'kit' ? 1 : 0.0), world = (v: THREE.Vector3) => this.root.localToWorld(v)
    if (k === 'keys' || k === 'tranh') {
      // Giữ phím thì tay ở lại phím
      if (on && k === 'keys') { const lo = min(...held), hi = max(...held); this.key(lo, this.a); if (lo < 60) this.to[0].copy(this.a); if (hi >= 60) this.to[1].copy(this.key(hi, this.a)) } else if (this.idle > 2.5) this.rest()
      for (const s of [0, 1]) { const press = this.hit[s] > 0.05 || (on && this.idle < 3), lift = press ? max(0, 0.05 - this.hit[s] * 0.05) : 0.07 + (this.idle > 2.5 ? 0.05 : 0); this.hand[s].lerp(this.to[s], 1 - exp(-32 * dt)); this.a.copy(this.hand[s]); this.a.y += lift + (k === 'tranh' && s === 0 ? 0.02 - bend * 0.02 : 0); h.reach(s as 0 | 1, world(this.a), W * 0.98, 0.9) }
    } else if (k === 'kit') {
      for (const s of [0, 1] as const) {
        if (this.idle > 2.5) this.rest(); this.hand[s].lerp(this.to[s], 1 - exp(-40 * dt)); const q = this.hit[s], up = q > 0 ? sin(min(1, 1 - q) * PI * 0.5) * 0.2 : 0.2, tip = this.b.copy(this.hand[s]); tip.y += up; world(tip); this.last[s].copy(tip)
        // Bàn tay lùi sau đầu dùi; đo đầu dùi thật rồi chỉnh thêm một lần cho dùi chạm đúng mặt trống
        this.c.set(s ? -0.24 : 0.24, 0.98, 0.02).applyQuaternion(h.root.quaternion).add(h.root.position); world(this.c); const p = this.a.copy(this.c).sub(tip).normalize().multiplyScalar(0.3 * this.root.scale.x).add(tip); p.y += 0.02; h.reach(s, p, W, 0.8)
        const st = this.sticks[s]; if (st) { st.updateWorldMatrix(true, false); const real = this.c.set(0, 0, 0.31); st.localToWorld(real); p.addScaledVector(tip.sub(real), 0.85); h.reach(s, p, W, 0.8) }
      }
    } else this.held(k, i, dt, t, on, bend, beat, A, W, live)
    for (const p of this.pieces) { p.k = damp(p.k, 0, p.w === 'cym' ? 3 : 10, dt); if (p.w === 'cym') p.o.rotation.z = sin(t * 26) * 0.14 * p.k; else if (p.w === 'gong') p.o.rotation.x = sin(t * 9) * 0.2 * p.k; else p.o.position.y = p.y - p.k * 0.022 } if (this.pieces[5] && i === 'drums') this.pieces[5].o.position.y = 0.9 + this.kick * 0.03
    ;(this.ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + e * 0.6; this.ring.scale.setScalar(1 + hop * 0.05 * e)
    this.mouth.set(0, sit ? 1.75 : 1.95, 0.2); world(this.mouth)
  }
  /** Nhạc cụ cầm tay: đặt theo ngực, nên thân lắc thì đàn lắc theo. */
  private held(k: string, i: Inst, dt: number, t: number, on: boolean, bend: number, beat: number, A: number, W: number, live: boolean) {
    const h = this.hero, it = this.it!, b = this.root, at = (o: THREE.Object3D, x: number, y: number, z: number) => b.localToWorld(o.localToWorld(this.a.set(x, y, z)).applyMatrix4(this.M.copy(b.matrixWorld).invert())), basis = (o: THREE.Object3D, X: THREE.Vector3, Yv: THREE.Vector3) => { X.normalize(); const Zv = new V3().crossVectors(X, Yv).normalize(); Yv.crossVectors(Zv, X).normalize(); o.quaternion.setFromRotationMatrix(this.M.makeBasis(X, Yv, Zv)) }
    // Ngực trong toạ độ cụm: mọi vị trí tính theo đây
    const chest = this.c.set(0, 0.42, 0); h.body.updateWorldMatrix(true, false); h.body.localToWorld(chest); b.worldToLocal(chest); const cx = chest.x, cy = chest.y, cz = chest.z, s = sin(beat * PI) * A
    if (k === 'guitar' || k === 'bass') {
      const L = k === 'bass', tl = 0.2 + s * 0.08; it.position.set(cx - 0.12, cy - 0.27, cz + 0.33); basis(it, new V3(cos(tl), sin(tl), -0.12), new V3(0, 0.12, 1)); it.updateMatrixWorld(true)
      const x1 = L ? 0.68 : 0.55, br = L ? -0.15 : -0.14, fx = x1 - (x1 - br) * (1 - 2 ** (-max(0.6, this.fret) / 12)); this.hand[0].x = damp(this.hand[0].x, fx, 22, dt); h.reach(0, at(it, this.hand[0].x, 0.0, 0.035).clone(), 1, 0.7)
      const q = this.hit[1], sw = L ? abs(q) * 0.03 : (abs(q) > 0.02 ? Math.sign(q) * (abs(q) - 0.5) * 0.17 : 0.02); this.hand[1].z = damp(this.hand[1].z, sw, 40, dt); h.reach(1, at(it, L ? -0.03 : 0.0, 0.05, this.hand[1].z).clone(), 1, 0.9)
    } else if (i === 'violin') {
      it.position.set(cx + 0.2, cy + 0.06, cz + 0.4); basis(it, new V3(0.8, -0.06, 0.6), new V3(-0.25, 1, 0.12)); it.updateMatrixWorld(true); h.reach(0, at(it, 0.36 - this.fret * 0.2 + sin(t * 34) * 0.004 * (on ? 1 : 0), 0.0, 0.0).clone(), 1, 0.4); this.stroke(on, dt); const B = this.bow!, c = at(it, 0.055, 0.036, 0).clone(); b.worldToLocal(c); const d = new V3(0.62, -0.16, -0.77).normalize(); B.position.copy(c).addScaledVector(d, -this.bowS * 0.2); basis(B, d.clone(), new V3(0, 1, 0)); B.updateMatrixWorld(true); h.reach(1, at(B, -0.29, 0.01, 0).clone(), 1, 0.9)
    } else if (i === 'nhi') {
      it.position.set(0.17, 0.6, 0.33); it.rotation.set(0.05, 0, s * 0.05); it.updateMatrixWorld(true); h.reach(0, at(it, 0.0, 0.6 - this.fret * 0.3, 0.0).clone(), 1, 0.6); this.stroke(on, dt); const B = this.bow!; B.position.set(0.15 - this.bowS * 0.2, 0.69, 0.375); B.rotation.set(0, 0, 0.02); B.updateMatrixWorld(true); h.reach(1, at(B, -0.29, 0.01, 0).clone(), 1, 0.7)
    } else {
      // Kèn, sáo: miệng thổi ở môi. Lúc hát to thì hất lên
      h.head.updateWorldMatrix(true, false); const lip = this.b.set(0, 0.17, 0.42); h.head.localToWorld(lip); b.worldToLocal(lip); it.position.copy(lip); const up = this.blow * A * 0.3, v = this.hit[0] | 0
      if (i === 'trumpet') { it.rotation.set(-0.02 - up, 0, 0); it.updateMatrixWorld(true); this.valves.forEach((m, j) => { const z = 0.2 + j * 0.036, down = on && (v >> j) & 1 ? 0.014 : 0; m.position.copy(b.worldToLocal(at(it, 0, 0.036 - down, z))); m.quaternion.copy(it.quaternion) }); h.reach(0, at(it, 0.045, -0.06, 0.2).clone(), 1, 0.8); h.reach(1, at(it, -0.03, 0.04 - (on ? 0.012 : 0), 0.23).clone(), 1, 0.9) }
      else if (i === 'sax') { it.rotation.set(0.1 - up, 0.12, 0); it.updateMatrixWorld(true); h.reach(0, at(it, 0.03, -0.14 - (v & 1) * 0.02, 0.19).clone(), 1, 0.7); h.reach(1, at(it, -0.03, -0.36 - ((v >> 1) & 1) * 0.02, 0.18).clone(), 1, 0.7) }
      else { it.rotation.set(0, 0.12, 0.1 + up * 0.4 + s * 0.05); it.updateMatrixWorld(true); const j = on ? ((v & 3) - 1.5) * 0.008 : 0; h.reach(0, at(it, -0.17, -0.005 + j, 0.035).clone(), 1, 0.4); h.reach(1, at(it, i === 'sao' ? -0.33 : -0.4, -0.005 - j, 0.035).clone(), 1, 0.9) }
    }
    void W; void live; void bend
  }
  private stroke(on: boolean, dt: number) { this.bowV = damp(this.bowV, on ? 1 : 0, 12, dt); this.bowS += this.bowD * this.bowV * dt * 1.5; if (abs(this.bowS) > 1) { this.bowS = clamp(this.bowS, -1, 1); this.bowD = -this.bowS } }
}
const UP = new V3(0, 1, 0)
