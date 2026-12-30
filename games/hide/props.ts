import { mesh, tint } from '@arcade/kit3d'
import * as THREE from 'three'
import { kindAt } from './kit'
import type { Obj } from './maps'
import { parts } from './models'

interface Item { o: Obj; x: number; y: number; z: number; r: number; /** Lắc khi bị bắn trúng. */ w: number; /** Nhún khi đang lết đi. */ hop: number; hx: number; hz: number; g: string; sx: number }
interface Group { m: THREE.InstancedMesh; ids: number[]; dirty: boolean }
const LIT = new Set(['denlong', 'hoadang', 'denbao']), UP = new THREE.Vector3(0, 1, 0)
/** Mọi món đồ trên bản đồ, thật hay giả đều vẽ qua đây theo đúng một cách. Cùng loại cùng màu thì gộp một lần vẽ. */
export class Props {
  items = new Map<number, Item>(); private gr = new Map<string, Group>(); private geo = new Map<string, THREE.BufferGeometry>(); private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }); private lit: THREE.Material; /** Đổi mỗi khi có gì xê dịch. */ rev = 0
  constructor(private sc: THREE.Scene, night: boolean, private shadow: boolean) { this.lit = night ? new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.25, 1.05) }) : this.mat }
  geoOf(k: number, c: number) { const n = k + '_' + c; let g = this.geo.get(n); if (!g) this.geo.set(n, (g = tint(parts[kindAt(k).id], kindAt(k).col[c] ?? '#ffffff'))); return g }
  matOf(k: number) { return LIT.has(kindAt(k).id) ? this.lit : this.mat }
  /** Thay cả danh sách. */
  all(l: Obj[]) { const seen = new Set<number>(); for (const o of l) { seen.add(o.id); this.set(o) } for (const id of this.items.keys()) if (!seen.has(id)) this.del(id) }
  set(o: Obj, snap = false) { const e = this.items.get(o.id), g = o.k + '_' + o.c; if (!e) { this.items.set(o.id, { o: { ...o }, x: o.x, y: o.y, z: o.z, r: o.r, w: 0, hop: 0, hx: 0, hz: 0, g, sx: 0 }); this.join(o.id, o.k, o.c); this.rev++; return } if (e.g !== g) { this.leave(e, o.id); e.g = g; this.join(o.id, o.k, o.c); e.w = 0.5; this.rev++ } if (e.o.x !== o.x || e.o.y !== o.y || e.o.z !== o.z || e.o.r !== o.r) this.rev++; Object.assign(e.o, o); if (snap) { e.x = o.x; e.y = o.y; e.z = o.z; e.r = o.r; this.gr.get(g)!.dirty = true } }
  del(id: number) { const e = this.items.get(id); if (!e) return; this.leave(e, id); this.items.delete(id); this.rev++ }
  hit(id: number, x: number, z: number) { const e = this.items.get(id); if (e) { const l = Math.hypot(e.x - x, e.z - z) || 1; e.w = 1; e.hx = (e.x - x) / l; e.hz = (e.z - z) / l } }
  private join(id: number, k: number, c: number) { const n = k + '_' + c; let g = this.gr.get(n); if (!g || g.ids.length >= g.m.instanceMatrix.count) { const cap = Math.max(8, (g?.ids.length ?? 0) * 2), m = new THREE.InstancedMesh(this.geoOf(k, c), this.matOf(k), cap); m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; if (g) { this.sc.remove(g.m); g.m.dispose(); g.m = m } else this.gr.set(n, (g = { m, ids: [], dirty: true })); this.sc.add(m) } g.ids.push(id); g.dirty = true }
  private leave(e: Item, id: number) { const g = this.gr.get(e.g)!; g.ids.splice(g.ids.indexOf(id), 1); g.dirty = true }
  update(t: number, dt: number) {
    const k = 1 - Math.exp(-22 * dt)
    for (const e of this.items.values()) { const o = e.o, dx = o.x - e.x, dz = o.z - e.z, dy = o.y - e.y, dr = Math.atan2(Math.sin(o.r - e.r), Math.cos(o.r - e.r)), l = Math.hypot(dx, dz), go = l > 0.004 || Math.abs(dy) > 0.004 || Math.abs(dr) > 0.004; if (!go && !e.w && !e.hop && !e.sx) continue; if (l > 2.5) { e.x = o.x; e.y = o.y; e.z = o.z; e.r = o.r } else if (go) { e.x += dx * k; e.y += dy * k; e.z += dz * k; e.r += dr * k } else { e.x = o.x; e.y = o.y; e.z = o.z; e.r = o.r } const mv = l > 0.02 ? 1 : 0; e.sx += (mv - e.sx) * (1 - Math.exp(-10 * dt)); if (!mv && e.sx < 0.02) e.sx = 0; e.hop = e.sx ? e.hop + dt * 13 : 0; e.w = Math.max(0, e.w - dt * 1.9); this.gr.get(e.g)!.dirty = true }
    for (const g of this.gr.values()) { if (!g.dirty) continue; g.dirty = false; g.m.count = g.ids.length; g.m.visible = g.ids.length > 0; g.ids.forEach((id, i) => { this.mtx(id, t); g.m.setMatrixAt(i, M) }); g.m.instanceMatrix.needsUpdate = true }
  }
  /** Tư thế hiện tại của một món, kể cả lúc lắc hay nhún. */
  mtx(id: number, t: number) { const e = this.items.get(id); if (!e) return null; const s = e.sx, h = Math.abs(Math.sin(e.hop)), w = e.w * Math.sin(t * 42) * 0.2; Q.setFromAxisAngle(UP, e.r); if (w || s) Q.premultiply(Q2.setFromEuler(E.set(e.hz * w, 0, -e.hx * w + Math.sin(e.hop) * 0.09 * s))); return M.compose(V.set(e.x, e.y + h * 0.07 * s, e.z), Q, S.set(1 + h * 0.03 * s, 1 - (1 - h) * 0.05 * s, 1 + h * 0.03 * s)) }
  dispose() { for (const g of this.geo.values()) g.dispose() }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3()

/** Viền sáng và cặp mắt tròn: chỉ dành cho người được quyền biết (phe trốn, màn toàn cảnh, lúc lộ mặt). */
export class Marks {
  private out: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = []; private eye: THREE.Group[] = []; private no = 0; private ne = 0
  constructor(private sc: THREE.Scene, private P: Props) {}
  start() { this.no = this.ne = 0 }
  outline(id: number, col: string, t: number, wide = 0.035) {
    const e = this.P.items.get(id); if (!e) return; let q = this.out[this.no++]; if (!q) { const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide }); mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(position - vec3(0., .25, 0.)) * .02 + normal * ' + wide.toFixed(3) + ';') }; const m = new THREE.Mesh(this.P.geoOf(e.o.k, e.o.c), mat); m.matrixAutoUpdate = false; m.frustumCulled = false; this.sc.add(m); q = { m, mat }; this.out.push(q) }
    q.m.visible = true; q.m.geometry = this.P.geoOf(e.o.k, e.o.c); q.mat.color.set(col); q.m.matrix.copy(this.P.mtx(id, t)!); q.m.matrixWorldNeedsUpdate = true
  }
  eyes(id: number, t: number) {
    const e = this.P.items.get(id); if (!e) return; const K = kindAt(e.o.k); let g = this.eye[this.ne++]; if (!g) { g = new THREE.Group(); for (const s of [-1, 1]) { const w = mesh(EYE, WHITE, false), b = mesh(EYE, BLACK, false); w.position.x = s * 0.062; w.scale.set(0.066, 0.076, 0.04); b.scale.set(0.032, 0.036, 0.02); b.position.set(s * 0.056, -0.006, 0.034); g.add(w, b) } g.matrixAutoUpdate = false; this.sc.add(g); this.eye.push(g) }
    g.visible = true; const bl = Math.sin(t * 1.7 + id) > 0.985 ? 0.1 : 1; g.matrix.copy(this.P.mtx(id, t)!).multiply(M.compose(V.set(0, Math.max(0.09, K.h * 0.66), K.d * 0.42), Q.identity(), S.set(1.15, bl * 1.15, 1.15))); g.matrixWorldNeedsUpdate = true
  }
  end() { for (let i = this.no; i < this.out.length; i++) this.out[i].m.visible = false; for (let i = this.ne; i < this.eye.length; i++) this.eye[i].visible = false }
}
const EYE = new THREE.SphereGeometry(1, 12, 9), WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' }), BLACK = new THREE.MeshBasicMaterial({ color: '#1b1530' })
