import { rng } from '@arcade/sdk'
import { canvasTex, paint } from '@arcade/kit3d'
import * as THREE from 'three'
import { THEMES } from './data'
import { at, CH, CW, GX, GY, H, makeFloor, solid, T, W, type Floor, type Spec } from './gen'
import { parts } from './models'
/** Dựng hình một tầng: chia theo ô lưới phòng để máy chỉ vẽ phần đang thấy. */
const { floor, min, max, sin, cos, PI, abs } = Math
const C = (c: string) => new THREE.Color(c), DN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Vân nền từng chương: tám ô vuông, lặp lại; màu sáng tối do đỉnh lo. */
function floorTex(ch: number, big: boolean) {
  const N = big ? 1024 : 512, q = N / 8, r = rng(ch * 77 + 5), th = THEMES[ch]
  return canvasTex(N, N, (g) => {
    g.fillStyle = th.floor[0]; g.fillRect(0, 0, N, N); const pickC = () => th.floor[floor(r() * 3)]
    const wrap = (x: number, y: number, R: number, fn: (x: number, y: number) => void) => { for (const dx of [0, x < R ? N : x > N - R ? -N : 0]) for (const dy of [0, y < R ? N : y > N - R ? -N : 0]) fn(x + dx, y + dy) }
    const spots = (n: number, R: number, c: () => string, a: number) => { for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, s = R * (0.4 + r()); g.globalAlpha = a * (0.4 + r() * 0.6); g.fillStyle = c(); wrap(x, y, s * 2, (X, Y) => { g.beginPath(); g.ellipse(X, Y, s, s * (0.5 + 0.4 * ((i % 5) / 5)), i, 0, 7); g.fill() }) } g.globalAlpha = 1 }
    if (ch === 0) { spots(60, q * 0.9, pickC, 0.5); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = r() * N, y = r() * N; g.strokeStyle = 'rgba(30,34,52,.35)'; g.lineWidth = q * 0.035; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * q; y += (r() - 0.5) * q; g.lineTo(x, y) } g.stroke() } spots(50, q * 0.09, () => '#a9b6d0', 0.55) }
    if (ch === 1) { spots(70, q, pickC, 0.5); for (let i = 0; i < 520; i++) { const x = r() * N, y = r() * N, a = r() * 7, l = q * (0.12 + r() * 0.16); g.strokeStyle = ['#a9bc68', '#62702f', '#c4d088', '#94a656'][i % 4]; g.globalAlpha = 0.6; g.lineWidth = q * 0.04; wrap(x, y, q, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + cos(a) * l, Y + sin(a) * l, X + cos(a + 0.4) * l * 1.7, Y + sin(a + 0.4) * l * 1.7); g.stroke() }) } g.globalAlpha = 1 }
    if (ch === 2) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = pickC(); g.fillRect(x * q, y * q, q, q); g.strokeStyle = 'rgba(70,34,20,.5)'; g.lineWidth = q * 0.05; g.strokeRect(x * q, y * q, q, q); g.strokeStyle = 'rgba(255,226,180,.3)'; g.lineWidth = q * 0.03; g.beginPath(); g.moveTo(x * q + q * 0.05, y * q + q * 0.95); g.lineTo(x * q + q * 0.05, y * q + q * 0.05); g.lineTo(x * q + q * 0.95, y * q + q * 0.05); g.stroke(); if ((x + y * 3) % 4 === 0) { g.strokeStyle = 'rgba(110,56,34,.45)'; g.lineWidth = q * 0.05; for (const k of [0.3, 0.17]) { g.beginPath(); g.arc(x * q + q / 2, y * q + q / 2, q * k, 0, 7); g.stroke() } } }
    if (ch === 3) for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const o = (y % 2) * q * 0.5; g.fillStyle = pickC(); g.fillRect(x * q + o, y * q, q, q); g.strokeStyle = 'rgba(18,10,14,.6)'; g.lineWidth = q * 0.07; g.strokeRect(x * q + o, y * q, q, q); if (r() < 0.14) { g.strokeStyle = '#ff7a2a'; g.lineWidth = q * 0.045; g.globalAlpha = 0.8; let X = x * q + o + r() * q, Y = y * q; g.beginPath(); g.moveTo(X, Y); for (let k = 0; k < 4; k++) { X += (r() - 0.5) * q * 0.4; Y += q * 0.24; g.lineTo(X, Y) } g.stroke(); g.globalAlpha = 1 } }
    if (ch === 4) { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = pickC(); g.fillRect(x * q, y * q, q, q) } for (let y = 0; y <= 16; y++) for (let x = 0; x <= 8; x++) { g.strokeStyle = 'rgba(180,240,236,.26)'; g.lineWidth = q * 0.045; g.beginPath(); g.arc(x * q + (y % 2) * q * 0.5, y * q * 0.5, q * 0.48, 0, PI); g.stroke() } spots(40, q * 0.08, () => '#e8d8a8', 0.7) }
  }, true)
}
let texs: (THREE.Texture | undefined)[] = []
export const resetTex = () => { texs = [] }
export interface World { f: Floor; group: THREE.Group; update(rm: string, br: string, t: number, boss: boolean): void; shut(i: number): boolean; dispose(): void }

export function buildWorld(spec: Spec, o: { big: boolean; shadows: boolean }): World {
  const f = makeFloor(spec), th = THEMES[spec.ch], group = new THREE.Group(), r = rng(spec.seed & 0xffff), tex = (texs[spec.ch] ??= floorTex(spec.ch, o.big)); tex.anisotropy = 4
  const walk = (x: number, y: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const v = f.t[at(x, y)]; return v !== T.wall && v !== T.crack }
  const floorM = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95 }), wallM = paint({ roughness: 0.85 }), pitM = new THREE.MeshBasicMaterial({ color: C(th.pit), vertexColors: true })
  const wallC = C(th.wall), topC = C(th.top), rockC = C(th.top).lerp(C('#ffffff'), 0.15), chunks: { g: THREE.Group; room: number }[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color()
  const own: { dispose(): void }[] = [floorM, wallM, pitM], brk: { im: THREE.InstancedMesh; i: number }[] = [], gates: { im: THREE.InstancedMesh; i: number; room: number; x: number; y: number; rot: number; h: number }[] = [], spikes: { im: THREE.InstancedMesh; l: number[] }[] = [], crackIm: { im: THREE.InstancedMesh; l: number[]; done: boolean }[] = []
  const mat = (x: number, y: number, z: number, ry: number, s: number, sy = s) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, sy, s))
  const inst = (g: THREE.Group, name: string, list: [number, number, number, number, number, THREE.Color?][], cast: boolean) => { const im = new THREE.InstancedMesh(parts[name], wallM, max(1, list.length)); im.count = list.length; list.forEach(([x, z, ry, s, sy, c], i) => { im.setMatrixAt(i, mat(x, 0, z, ry, s, sy)); im.setColorAt(i, c ?? K.set('#ffffff')) }); im.castShadow = cast && o.shadows; im.receiveShadow = o.shadows; im.computeBoundingSphere(); g.add(im); return im }
  // Độ sáng góc ô: sát tường thì tối, giữa phòng thì sáng
  const lit = (x: number, y: number) => { let n = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const v = x + a < 0 || y + b < 0 ? 0 : f.t[at(x + a, y + b)]; if (v === T.wall || v === T.rock || v === T.crack) n++ } return 1.12 - n * 0.2 }
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    const room = f.rooms.find((q) => q.gx === gx && q.gy === gy); if (!room) continue
    const g = new THREE.Group(); g.visible = false; group.add(g); chunks.push({ g, room: room.i })
    const pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [], pp: number[] = [], pc: number[] = [], pi: number[] = [], walls: Parameters<typeof inst>[2] = [], rocks: typeof walls = [], deco: typeof walls = [], spk: typeof walls = [], spl: number[] = [], cr: typeof walls = [], crl: number[] = [], bs: [typeof walls, number[]][] = [[[], []], [[], []], [[], []]], gt: typeof walls = [], lamps: typeof walls = []
    const mud = C(th.mud), quad = (P: number[], I: number[], v: number[][]) => { const n = P.length / 3; for (const q of v) P.push(...q); I.push(n, n + 2, n + 1, n, n + 3, n + 2) }
    for (let y = gy * CH; y < gy * CH + CH; y++) for (let x = gx * CW; x < gx * CW + CW; x++) {
      const v = f.t[at(x, y)], X = x + 0.5, Y = y + 0.5
      if (v === T.wall) {
        if (!DN.some(([a, b]) => walk(x + a, y + b))) continue
        // Tường phía gần ống kính thấp hẳn để không che mất người đứng sát
        const low = walk(x, y - 1) || walk(x - 1, y - 1) || walk(x + 1, y - 1), k = 0.9 + r() * 0.2; K.copy(low ? topC : wallC).lerp(topC, 0.35 + r() * 0.35)
        walls.push([X, Y, spec.ch === 0 || spec.ch === 4 ? r() * 6 : floor(r() * 4) * (PI / 2), 1.02, low ? 0.38 * k : k * 1.12, K.clone()]); continue
      }
      if (v === T.crack) { cr.push([X, Y, r() * 6, 0.98, 0.85, K.copy(rockC).lerp(C('#ffffff'), 0.3).clone()]); crl.push(at(x, y)) }
      if (v === T.pit) {
        const d = -1.1; quad(pp, pi, [[x, d, y], [x + 1, d, y], [x + 1, d, y + 1], [x, d, y + 1]]); for (let i = 0; i < 4; i++) pc.push(1, 1, 1)
        for (const [a, b, l] of [[0, -1, [[x, 0, y], [x + 1, 0, y], [x + 1, d, y], [x, d, y]]], [-1, 0, [[x, 0, y + 1], [x, 0, y], [x, d, y], [x, d, y + 1]]], [1, 0, [[x + 1, 0, y], [x + 1, 0, y + 1], [x + 1, d, y + 1], [x + 1, d, y]]]] as [number, number, number[][]][]) if (f.t[at(x + a, y + b)] !== T.pit) { quad(pp, pi, l); pc.push(0.55, 0.55, 0.6, 0.55, 0.55, 0.6, 0.12, 0.12, 0.16, 0.12, 0.12, 0.16) }
        continue
      }
      const c = v === T.mud ? mud : v === T.door ? topC : null, n = pos.length / 3
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x + a, 0, y + b); uv.push((x + a) / 8, -(y + b) / 8); const k = lit(x + a, y + b); if (c) col.push(c.r * k * 1.9, c.g * k * 1.9, c.b * k * 1.9); else col.push(k * 1.06, k * 1.06, k * 1.06) }
      ix.push(n, n + 2, n + 1, n, n + 3, n + 2)
      if (v === T.rock) rocks.push([X, Y, spec.ch === 0 || spec.ch === 4 || spec.ch === 1 ? r() * 6 : 0, 1, 0.92 + r() * 0.16, spec.ch === 0 || spec.ch === 2 || spec.ch === 4 ? K.copy(rockC).lerp(topC, r() * 0.4).clone() : K.setScalar(0.9 + r() * 0.2).clone()])
      if (v === T.spike) { spk.push([X, Y, 0, 1, 1]); spl.push(X, Y) }
      if (v === T.floor && r() < 0.2 && !walk(x, y - 1) && x > room.x0 && x < room.x1) deco.push([X + (r() - 0.5) * 0.5, Y - 0.22, r() * 6, 0.8 + r() * 0.5, 0.8 + r() * 0.5])
      if (v === T.door) { const hor = x < room.x0 || x >= room.x1; gt.push([X, Y, hor ? PI / 2 : 0, 1, 1]); gates.push({ im: null!, i: gt.length - 1, room: room.i, x: X, y: Y, rot: hor ? PI / 2 : 0, h: 0 }) }
    }
    for (const [x, y] of [[room.x0 + 0.7, room.y0 + 0.7], [room.x1 - 0.7, room.y0 + 0.7]]) lamps.push([x, y, 0, 1.15, 1.15, C(th.glow).lerp(C('#ffffff'), 0.35).multiplyScalar(1.25)])
    f.brk.forEach((b, i) => { if (b.r === room.i) { bs[b.k][0].push([b.x, b.y, b.k ? r() * 6 : (r() - 0.5) * 0.3, b.k === 2 ? 1.05 : 0.95, b.k === 2 ? 1.05 : 0.95]); bs[b.k][1].push(i) } })
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); fg.setIndex(ix); const fm = new THREE.Mesh(fg, floorM); fm.receiveShadow = o.shadows; g.add(fm); own.push(fg)
    if (pp.length) { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); pg.setIndex(pi); g.add(new THREE.Mesh(pg, pitM)); own.push(pg) }
    const ims = [inst(g, 'p_wall' + spec.ch, walls, true), inst(g, 'p_lamp', lamps, false)]
    if (rocks.length) ims.push(inst(g, 'p_rock' + spec.ch, rocks, true)); if (deco.length) ims.push(inst(g, 'p_deco' + spec.ch, deco, false))
    if (spk.length) { const im = inst(g, 'p_spike', spk, false); ims.push(im); spikes.push({ im, l: spl }) }
    if (cr.length) { const im = inst(g, 'p_rock' + (spec.ch === 1 || spec.ch === 3 ? 2 : spec.ch), cr, false); ims.push(im); crackIm.push({ im, l: crl, done: false }) }
    ;['p_crate', 'p_barrel', 'p_pot'].forEach((n, k) => { if (bs[k][0].length) { const im = inst(g, n, bs[k][0], true); ims.push(im); bs[k][1].forEach((b, i) => { brk[b] = { im, i } }) } })
    if (gt.length) { const im = inst(g, 'p_gate', gt, false); im.frustumCulled = false; ims.push(im); gates.filter((q) => q.room === room.i).forEach((q) => { q.im = im; im.setMatrixAt(q.i, mat(q.x, -2, q.y, q.rot, 1)) }) }
    own.push(...ims)
  }
  const gone = new Uint8Array(f.brk.length); let act = -1
  const locked = new Set<number>()
  return {
    f, group,
    /** Ô đang có thùng hoặc cửa sập, để thú của mình trên điện thoại không đi xuyên. */
    shut(i) { if (f.t[i] === T.door) return locked.has(i); const x = i % W, y = (i / W) | 0; for (let k = 0; k < f.brk.length; k++) if (!gone[k] && floor(f.brk[k].x) === x && floor(f.brk[k].y) === y) return true; return false },
    update(rm, br, t) {
      for (const c of chunks) c.g.visible = rm[c.room] !== '0'
      const a = rm.indexOf('2'); if (a !== act) { act = a; locked.clear(); if (a >= 0) for (const q of gates) if (q.room === a) locked.add(at(q.x, q.y)) }
      for (const q of gates) { const want = q.room === act ? 1 : 0; if (abs(q.h - want) > 0.001) { q.h += (want - q.h) * 0.22; if (abs(q.h - want) < 0.01) q.h = want; q.im.setMatrixAt(q.i, mat(q.x, -1.85 * (1 - q.h), q.y, q.rot, 1)); q.im.instanceMatrix.needsUpdate = true } }
      for (let i = 0; i < f.brk.length; i++) if (!gone[i] && !(parseInt(br[i >> 2] ?? 'f', 16) & (1 << (i & 3)))) { gone[i] = 1; const b = brk[i]; if (b) { b.im.setMatrixAt(b.i, mat(0, -99, 0, 0, 0.001)); b.im.instanceMatrix.needsUpdate = true } }
      const q = t % 2.4, h = q > 1.6 ? min(1, (q - 1.6) / 0.08) * min(1, (2.4 - q) / 0.12) : q > 1.2 ? 0.18 : 0
      for (const s of spikes) if (s.im.parent!.visible) { for (let i = 0; i < s.l.length; i += 2) s.im.setMatrixAt(i / 2, mat(s.l[i], -0.5 + h * 0.5, s.l[i + 1], 0, 1)); s.im.instanceMatrix.needsUpdate = true }
      const hid = f.rooms.find((x) => x.k === 'hidden'); if (hid && rm[hid.i] !== '0') for (const c of crackIm) if (!c.done) { c.done = true; c.im.visible = false }
    },
    dispose() { group.removeFromParent(); for (const x of own) x.dispose() },
  }
}
export { solid }
