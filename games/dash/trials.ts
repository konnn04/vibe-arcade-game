/** Luật riêng và máy chơi của các bài mới. Mọi may rủi đi qua S.r nên chạy lại cùng hạt giống thì y hệt. */
import { clamp, msg } from '@arcade/sdk'
import type { Inp } from './body'
import { cycle, kinds, lamp, TILES } from './arenas'
import type { AI, DashSim, Pl } from './sim'

/** Đồ vật động trong sân. a, v tuỳ loại. */
export interface Obj { id: number; k: string; x: number; y: number; z: number; a: number; v: number }
export interface Trial {
  time: number
  setup?(S: DashSim): void
  step?(S: DashSim, dt: number): void
  /** Máy chơi: trả nút bấm. */
  bot?(S: DashSim, p: Pl, a: AI, dt: number): Inp
  /** Đổi cách di chuyển trước khi tính vật lý. */
  feel?(S: DashSim, p: Pl, i: Inp, dt: number): void
  /** Đặt chỗ lúc vào bài. */
  spawn?(S: DashSim, p: Pl, n: number): [number, number, number]
  done?(S: DashSim): boolean
}
const { hypot, min, max, floor, abs, atan2, sin, cos, PI, sign } = Math
const idle = (): Inp => ({ mx: 0, my: 0, j: false, d: false, h: false })
/** Đi thẳng tới điểm (x, z). near: tới gần chừng này thì đứng. */
const toward = (p: Pl, x: number, z: number, near = 0.3): Inp => { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz); return d < near + 0.01 ? idle() : { ...idle(), mx: (dx / d) * min(1, d), my: (dz / d) * min(1, d) } }
/** Người còn chơi trong bài này (không tính người đã bị loại). */
export const live = (S: DashSim) => S.state.p.filter((p) => !p.ghost && !p.out)
const nearest = <T extends { x: number; z: number }>(p: { x: number; z: number }, l: T[]) => l.reduce<T | undefined>((m, q) => (!m || hypot(q.x - p.x, q.z - p.z) < hypot(m.x - p.x, m.z - p.z) ? q : m), undefined)
/** Máy chỉ nghĩ lại sau một khoảng, cấp Dễ chậm và lệch hơn. */
const think = (S: DashSim, a: AI, dt: number) => { a.t -= dt; if (a.t > 0) return false; a.t = [0.4, 0.26, 0.15][S.lvl] * (0.7 + S.r() * 0.6); return true }
const err = (S: DashSim, k = 1) => (S.r() - 0.5) * [2.2, 1.2, 0.5][S.lvl] * k
export const knock = (S: DashSim, p: Pl, nx: number, nz: number, v = 8, st = 0.7) => { if (p.safe > 0 || p.st > 0.2) return; const d = hypot(nx, nz) || 1; p.vx = (nx / d) * v; p.vz = (nz / d) * v; p.vy = 4.4; p.g = false; p.st = st; p.dv = 0; S.spill(p, 0.5); S.ev.push('hit', { x: p.x, y: p.y, z: p.z, a: p.id }); S.buzz(p, 80) }
const obj = (S: DashSim, k: string, x: number, y: number, z: number, v = 0, a = 0) => { const o = { id: S.id(), k, x, y, z, a, v }; S.state.o.push(o); return o }
const floorAt = (S: DashSim, x: number, z: number) => -(x * (S.live.tx ?? 0) + z * (S.live.tz ?? 0))

/** Đường ghe dài bao nhiêu mét. */
export const NGO = 180
/** Sầu riêng rơi xuống sân, có bóng báo trước. */
function hail(S: DashSim, dt: number, rate: number, hx: number, hz: number) {
  const s = S.state
  if (S.r() < dt * rate) { const T = live(S), q = T.length && S.r() < 0.5 ? T[floor(S.r() * T.length)] : null; obj(S, 'bom', q ? q.x + (S.r() - 0.5) : (S.r() - 0.5) * hx * 2, 11, q ? q.z + (S.r() - 0.5) : (S.r() - 0.5) * hz * 2, 9) }
  for (const o of s.o.filter((o) => o.k === 'bom')) {
    o.y -= o.v * dt; if (o.y > floorAt(S, o.x, o.z) + 0.4) continue
    s.o.splice(s.o.indexOf(o), 1); S.ev.push('thud', { x: o.x, y: floorAt(S, o.x, o.z), z: o.z })
    for (const p of live(S)) if (hypot(p.x - o.x, p.z - o.z) < 1.5 && p.y - floorAt(S, p.x, p.z) < 1.6) knock(S, p, p.x - o.x || 0.1, p.z - o.z, 8)
  }
}
const dodge = (S: DashSim, p: Pl, i: Inp) => { const b = nearest(p, S.state.o.filter((o) => o.k === 'bom' && o.y - floorAt(S, o.x, o.z) < [3.5, 5, 7][S.lvl])); if (b && hypot(b.x - p.x, b.z - p.z) < 1.9) { const d = hypot(p.x - b.x, p.z - b.z) || 1; i.mx = (p.x - b.x) / d; i.my = (p.z - b.z) / d } return i }

/** Chỗ chuồng vịt của người thứ i trong n người. */
export const pen = (i: number, n: number) => { const a = (i / n) * PI * 2 - PI / 2; return { x: cos(a) * 9, z: sin(a) * 6.2 } }
const players = (S: DashSim) => S.state.p.filter((p) => !p.ghost)

export const TRIALS: Record<string, Trial> = {
  do: {
    time: 130,
    step(S) {
      const q = lamp(S.state.rt, S.c.seed)
      if (S.state.x[0] !== q.k) { S.state.x[0] = q.k; S.ev.push('lamp', { a: String(q.k) }) }
      if (q.k !== 2 || q.u < 0.4) return
      for (const p of players(S)) if (!p.fin && !p.bub && p.st <= 0 && p.safe <= 0 && (hypot(p.vx, p.vz) > 1.6 || (!p.g && p.vy > 3))) { p.vz = 12; p.vx *= 0.3; p.vy = 5.5; p.g = false; p.st = 0.9; p.dv = 0; S.ev.push('seen', { x: p.x, y: p.y, z: p.z, a: p.id }); S.buzz(p, [80, 40, 80]) }
    },
  },
  bao: {
    time: 130,
    // Trong bao chỉ đi được bằng cách nhảy cóc; bấm Nhảy ngay khi chạm đất thì mỗi cóc một xa
    feel(S, p, i, dt) {
      const m = min(1, hypot(i.mx, i.my)), dx = m > 0.05 ? i.mx / (hypot(i.mx, i.my) || 1) : 0, dz = m > 0.05 ? i.my / (hypot(i.mx, i.my) || 1) : 0
      if (p.st > 0 || p.dv > 0) { p.combo = 0; return }
      if (p.g) {
        p.beat = p.beat > 0 ? p.beat - dt : 0
        const press = i.j && p.beat > 0; if (press || (m > 0.2 && p.beat <= 0)) {
          p.combo = press ? min(3, p.combo + 1) : 0; const v = (4.4 + p.combo * 0.8) * max(0.25, m); p.vx = dx * v; p.vz = dz * v; p.vy = 6.4; p.g = false; p.coy = 0; p.air = v; p.beat = 0
          S.ev.push(press ? 'beat' : 'jump', { x: p.x, y: p.y, z: p.z, a: p.id }); i.mx = dx; i.my = dz; i.slow = v / 6.4; i.j = false; return
        }
        i.mx = i.my = 0; i.j = false
      } else { p.beat = 0.22; const v = p.air || 4.4; i.mx = p.vx / v; i.my = p.vz / v; if (m > 0.05) { i.mx = i.mx * 0.7 + dx * 0.3; i.my = i.my * 0.7 + dz * 0.3 } i.slow = v / 6.4; i.j = false }
    },
    bot(S, p, a) {
      if (!p.g) return { ...idle(), mx: a.mx, my: a.my }
      // Lên được nhịp hay không tuỳ tay nghề, quyết một lần cho mỗi cú nhảy
      const post = S.c.hz.find((h) => h.k === 'post' && h.z < p.z - 0.3 && h.z > p.z - 3.2 && abs(h.x - p.x) < 1.2)
      let x = a.lane * 0.4; if (post) x = post.x + (p.x >= post.x ? 1.7 : -1.7)
      x = clamp(x, -2.6, 2.6); const dx = clamp((x - p.x) * 0.4, -0.7, 0.7), j = S.r() < [0.012, 0.03, 0.09][S.lvl]
      const len = (4.4 + min(3, p.combo + (j ? 1 : 0)) * 0.8) * 0.52, gap = S.c.gaps.find(([z0]) => p.z - z0 > -0.3 && p.z - z0 < 4.5)
      let m = 1; if (gap) { const d = p.z - gap[0], w = gap[0] - gap[1]; if (d < len && len < d + w + 0.35) m = clamp((d - 0.25) / len, 0.25, 1); if (d < 1.1) m = clamp((w + d + 0.9) / len, 0.6, 1) }
      a.mx = dx * m; a.my = -m; return { ...idle(), mx: a.mx, my: a.my, j: j && m > 0.9 }
    },
  },
  cho: {
    time: 80,
    spawn: (_, __, n) => [((n % 4) - 1.5) * 2.6, 0, (floor(n / 4) - 0.5) * 2.6],
    step(S) { const q = cycle(S.state.rt, S.c.seed), tag = q.n * 3 + q.phase; if (S.state.x[0] !== tag) { S.state.x[0] = tag; if (q.phase === 1) S.ev.push('call', { a: String(q.call) }); if (q.phase === 2) S.ev.push('sink') } },
    bot(S, p, a, dt) {
      const q = cycle(S.state.rt, S.c.seed), list = kinds(S.c.seed, q.n), at = (k: number) => S.c.pcs[k]
      if (think(S, a, dt)) {
        if (q.phase === 0) { a.n = -1; const t = at((abs(floor(a.lane * 7)) + q.n * 3) % list.length); a.tx = t.x; a.tz = t.z }
        else if (a.n !== q.n) {
          // Lúc gọi tên mới nhớ lại: càng về sau và càng dễ tính thì càng hay nhầm sạp
          a.n = q.n; const miss = S.r() < [0.2, 0.09, 0.03][S.lvl] + q.n * [0.035, 0.022, 0.012][S.lvl]
          const good = S.c.pcs.filter((_, k) => miss || list[k] === q.call), t = miss ? good[floor(S.r() * good.length)] : nearest(p, good)!; a.tx = t.x + err(S, 0.5); a.tz = t.z + err(S, 0.5)
        }
      }
      return toward(p, a.tx, a.tz, 0.35)
    },
  },
  thung: {
    time: 80,
    setup(S) { S.state.x = [0, 0] },
    step(S, dt) {
      const L = live(S), t = S.state.rt, k = min(1, t / 45); let sx = 0, sz = 0
      for (const p of L) { sx += p.x; sz += p.z }
      const n = max(2, L.length), w = 0.07 + k * 0.15
      const gx = clamp((sx / n) * 0.06 + sin(t * 0.9) * w + sin(t * 0.37 + 2) * w * 0.8, -0.42, 0.42), gz = clamp((sz / n) * 0.06 + cos(t * 0.71) * w + sin(t * 0.53) * w * 0.6, -0.42, 0.42)
      const x = S.state.x; x[0] += (gx - x[0]) * min(1, dt * 1.6); x[1] += (gz - x[1]) * min(1, dt * 1.6); S.live.tx = x[0]; S.live.tz = x[1]
      if (t > 8) hail(S, dt, 0.35 + k * 1.5, 5.5, 5.5)
      // Nửa sau sóng lớn, thúng xoay tít: ai cũng bị văng dần ra vành
      if (t > 35) { if (t - dt <= 35) S.ev.push('wave'); for (const p of L) { const d = hypot(p.x, p.z) || 1, v = min(6.8, (t - 35) * 0.16) * min(1, d / 2) * dt; p.x += (p.x / d) * v; p.z += (p.z / d) * v } }
    },
    bot(S, p, a, dt) {
      if (think(S, a, dt)) { a.tx = -(S.live.tx ?? 0) * 12 + a.lane * 0.45 + err(S); a.tz = -(S.live.tz ?? 0) * 12 + cos(a.lane * 3) * 2 + err(S); const d = hypot(a.tx, a.tz); if (d > 5) { a.tx *= 5 / d; a.tz *= 5 / d } }
      const i = dodge(S, p, toward(p, a.tx, a.tz, 0.4))
      if (S.lvl && S.r() < dt * 0.25) { const v = live(S).find((q) => q !== p && hypot(q.x - p.x, q.z - p.z) < 2 && hypot(q.x, q.z) > hypot(p.x, p.z) + 0.5); if (v) return { ...toward(p, v.x, v.z, 0), d: true } }
      return i
    },
  },
  sau: {
    time: 110,
    // Chỉ còn một mình thì hết bom để chuyền
    done: (S) => S.state.rt > 12 && live(S).length <= 1,
    setup(S) { const L = live(S); S.state.x = [S.state.p.indexOf(L[floor(S.r() * L.length)]), 9, 1.5] },
    step(S, dt) {
      const x = S.state.x, P = S.state.p; let h = P[x[0]]
      if (!h || h.out || h.ghost) { const L = live(S); if (!L.length) return; h = L[floor(S.r() * L.length)]; x[0] = P.indexOf(h); x[1] = max(5, 10 - (P.length - L.length) * 0.7); x[2] = 0.8 }
      x[1] -= dt; x[2] -= dt
      for (const p of live(S)) { p.x = clamp(p.x, -9.6, 9.6); p.z = clamp(p.z, -7.2, 7.2) }
      if (x[2] <= 0) { const v = live(S).find((q) => q !== h && q.safe <= 0 && hypot(q.x - h.x, q.z - h.z) < 1.1 && abs(q.y - h.y) < 1.3); if (v) { x[0] = P.indexOf(v); x[2] = 0.9; h = v; v.vx *= 0.3; v.vz *= 0.3; v.st = max(v.st, 0.35); S.ev.push('pass', { x: v.x, y: v.y, z: v.z, a: v.id }); S.buzz(v, [100, 40, 100]) } }
      h.car = 1; for (const p of P) if (p !== h) p.car = 0
      if (x[1] <= 0 && live(S).length > 1) { h.out = S.state.rt; h.car = 0; S.ev.push('boom', { x: h.x, y: h.y, z: h.z, a: h.id }); for (const p of live(S)) if (hypot(p.x - h.x, p.z - h.z) < 2.6) knock(S, p, p.x - h.x || 0.1, p.z - h.z, 9); S.buzz(h, [200, 60, 200]); h.y = -30; x[0] = -1 }
    },
    feel(S, p, i) { if (S.state.p[S.state.x[0]] === p) i.slow = (i.slow ?? 1) * 1.1 },
    bot(S, p, a, dt) {
      const h = S.state.p[S.state.x[0]]; if (!h) return idle()
      if (h === p) {
        if (think(S, a, dt)) { const v = nearest(p, live(S).filter((q) => q !== p && q.safe <= 0)); a.tx = v ? v.x + v.vx * 0.25 + err(S) : 0; a.tz = v ? v.z + v.vz * 0.25 + err(S) : 0 }
        const i = toward(p, a.tx, a.tz, 0); i.d = hypot(a.tx - p.x, a.tz - p.z) < 3 && S.r() < dt * [0.5, 1.4, 3][S.lvl]; return i
      }
      if (think(S, a, dt)) {
        const d = hypot(p.x - h.x, p.z - h.z)
        if (d < 7) { let best = -1e9; for (let k = 0; k < 10; k++) { const q = (k / 10) * PI * 2, x = p.x + sin(q) * 3, z = p.z + cos(q) * 3; const sc = hypot(x - h.x, z - h.z) - max(0, abs(x) - 8) * 3 - max(0, abs(z) - 6) * 3 + err(S, 1.5); if (sc > best) { best = sc; a.tx = x; a.tz = z } } }
        else { a.tx = a.lane; a.tz = cos(a.lane * 2) * 4 }
      }
      return toward(p, a.tx, a.tz, 0.4)
    },
  },
  vit: {
    time: 60,
    spawn: (S, p) => { const L = players(S), q = pen(L.indexOf(p), L.length); return [q.x * 0.8, 0, q.z * 0.8] },
    setup(S) { for (let i = 0; i < 12; i++) duck(S) },
    step(S, dt) {
      const s = S.state, L = players(S)
      for (const o of s.o.filter((o) => o.k === 'duck' || o.k === 'gold')) {
        const v = S.vel(o.id); let fx = 0, fz = 0, scared = false
        for (const p of L) { const dx = o.x - p.x, dz = o.z - p.z, d = hypot(dx, dz) || 0.1, R = p.dv > 0.1 ? 4.6 : 2.7; if (d < R) { const k = ((R - d) / R) * (p.dv > 0.1 ? 34 : 17); fx += (dx / d) * k; fz += (dz / d) * k; scared = true } }
        o.v -= dt; if (o.v <= 0) { o.v = 1 + S.r() * 2; o.a = S.r() * PI * 2 }
        if (!scared) { fx += cos(o.a) * 2.2; fz += sin(o.a) * 2.2 }
        // Vịt né bờ để khỏi kẹt ở góc
        if (abs(o.x) > 8.6) fx -= sign(o.x) * 6; if (abs(o.z) > 5.6) fz -= sign(o.z) * 6
        const q = Math.exp(-2.6 * dt); v.x = v.x * q + fx * dt; v.z = v.z * q + fz * dt; const sp = hypot(v.x, v.z), top = 4.2; if (sp > top) { v.x *= top / sp; v.z *= top / sp }
        o.x = clamp(o.x + v.x * dt, -10.4, 10.4); o.z = clamp(o.z + v.z * dt, -7.4, 7.4)
        const i = L.findIndex((_, i) => { const q = pen(i, L.length); return hypot(q.x - o.x, q.z - o.z) < 1.6 })
        if (i >= 0) { const p = L[i], n = o.k === 'gold' ? 3 : 1; p.got += n; s.o.splice(s.o.indexOf(o), 1); S.ev.push('nest', { x: o.x, y: 0.4, z: o.z, a: p.id }); S.buzz(p, 50); duck(S) }
      }
    },
    bot(S, p, a, dt) {
      const L = players(S), q = pen(L.indexOf(p), L.length)
      if (think(S, a, dt)) {
        const cost = (o: Obj) => hypot(o.x - p.x, o.z - p.z) + hypot(o.x - q.x, o.z - q.z) * 0.9 - (o.k === 'gold' ? 3 : 0)
        const d = S.state.o.filter((o) => o.k === 'duck' || o.k === 'gold').sort((u, v) => cost(u) - cost(v))[0]; if (!d) return idle()
        const ux = d.x - q.x, uz = d.z - q.z, n = hypot(ux, uz) || 1, bx = d.x + (ux / n) * 1.5, bz = d.z + (uz / n) * 1.5
        // Đang đứng chắn giữa vịt và chuồng thì vòng ra hông đã
        const wrong = (p.x - d.x) * -ux + (p.z - d.z) * -uz > 0, side = sign((p.x - d.x) * -uz + (p.z - d.z) * ux) || 1
        if (wrong && hypot(p.x - d.x, p.z - d.z) < 4) { a.tx = d.x + (-uz / n) * side * 3; a.tz = d.z + (ux / n) * side * 3 }
        else if (hypot(p.x - bx, p.z - bz) < 1.1) { a.tx = d.x - (ux / n) * 0.8; a.tz = d.z - (uz / n) * 0.8 }
        else { a.tx = bx; a.tz = bz }
        a.tx += err(S, 0.7); a.tz += err(S, 0.7)
      }
      const i = toward(p, a.tx, a.tz, 0.2); if (S.lvl === 0) { i.mx *= 0.8; i.my *= 0.8 } return i
    },
  },
  trai: {
    time: 50,
    spawn: (_, __, n) => [((n % 4) - 1.5) * 4, 0, (floor(n / 4) - 0.5) * 5],
    step(S, dt) {
      const s = S.state, L = players(S)
      s.x[0] = (s.x[0] ?? 0) - dt
      if (s.x[0] <= 0) { s.x[0] = max(0.2, 0.75 - L.length * 0.06); const u = S.r(); obj(S, u < 0.2 ? 'coco' : u < 0.31 ? 'vang' : 'fruit', (S.r() - 0.5) * 18, 10, (S.r() - 0.5) * 12, 3, floor(S.r() * 2)) }
      for (const o of [...s.o]) {
        const coco = o.k === 'coco'
        if (o.y > 0.25) o.y = max(0.25, o.y - (coco ? 6 : 4.4) * dt); else if ((o.v -= coco ? 3 : dt) <= 0) { s.o.splice(s.o.indexOf(o), 1); continue }
        const p = L.find((p) => p.st <= 0 && hypot(p.x - o.x, p.z - o.z) < (coco ? 0.9 : 1) && o.y - p.y < (coco ? 1.9 : 2) && o.y - p.y > (coco && o.y <= 0.3 ? 9 : -0.5))
        if (!p) continue; s.o.splice(s.o.indexOf(o), 1)
        if (coco) { p.got = max(0, p.got - 1); knock(S, p, p.x - o.x || 0.1, p.z - o.z, 4, 0.9) }
        // Nhảy đón trên không được thêm một điểm
        else { const n = (o.k === 'vang' ? 3 : 1) + (!p.g && o.y > 1.6 ? 1 : 0); p.got += n; S.ev.push('get', { x: o.x, y: o.y, z: o.z, a: p.id }) }
      }
    },
    bot(S, p, a, dt) {
      if (think(S, a, dt)) {
        // Có bạn đứng gần trái hơn thì tìm trái khác cho khỏi giành nhau một chỗ
        const val = (o: Obj) => ((o.k === 'vang' ? 3 : 1) / (hypot(o.x - p.x, o.z - p.z) + 1.5 + max(0, o.y - 2) * 0.35)) * (players(S).some((q) => q !== p && hypot(o.x - q.x, o.z - q.z) < hypot(o.x - p.x, o.z - p.z)) ? 0.4 : 1)
        const best = S.state.o.filter((o) => o.k !== 'coco').sort((u, v) => val(v) - val(u))[0]
        a.tx = best ? best.x + err(S, 0.6) : a.lane; a.tz = best ? best.z + err(S, 0.6) : 0; a.n = best?.id ?? -1
      }
      const i = toward(p, a.tx, a.tz, 0.2), f = S.state.o.find((o) => o.id === a.n); if (f && p.g && f.y > 2 && f.y < 3.2 && hypot(f.x - p.x, f.z - p.z) < 0.9) i.j = S.r() < [0.15, 0.4, 0.8][S.lvl]
      const c = S.state.o.find((o) => o.k === 'coco' && o.y < [2.5, 4, 6][S.lvl] && hypot(o.x - p.x, o.z - p.z) < 1.3); if (c) { const d = hypot(p.x - c.x, p.z - c.z) || 1; i.mx = (p.x - c.x) / d; i.my = (p.z - c.z) / d; i.j = false }
      return i
    },
  },
  bi: {
    time: 75,
    spawn: (S, p) => S.side(p, 5.5),
    setup(S) { obj(S, 'ball', 0, 1.35, 0); S.state.team = [0, 0]; S.state.x = [1] },
    step(S, dt) {
      const s = S.state, b = s.o[0], v = S.vel(b.id), R = 1.35
      if ((s.x[0] -= dt) > 0) { b.x = b.z = 0; v.x = v.z = 0; return }
      for (const p of players(S)) {
        const dx = b.x - p.x, dz = b.z - p.z, d = hypot(dx, dz) || 0.1, r = R + 0.4; if (d > r || p.y > 2.4) continue
        const nx = dx / d, nz = dz / d, along = p.vx * nx + p.vz * nz, rel = along - (v.x * nx + v.z * nz)
        p.x -= nx * (r - d) * 0.65; p.z -= nz * (r - d) * 0.65; b.x += nx * (r - d) * 0.35; b.z += nz * (r - d) * 0.35
        if (p.dv > 0.15 && along > 3) { v.x = nx * 10; v.z = nz * 10; p.dv = 0.1; S.ev.push('kick', { x: b.x, y: 1, z: b.z }) } else if (rel > 0) { v.x += nx * rel * 0.55; v.z += nz * rel * 0.55 }
        v.x += nx * dt * 3; v.z += nz * dt * 3; S.state.x[1 + p.tm] = S.state.p.indexOf(p); p.con += dt * 0.1
      }
      const f = Math.exp(-0.8 * dt); v.x *= f; v.z *= f; const sp = hypot(v.x, v.z); if (sp > 11) { v.x *= 11 / sp; v.z *= 11 / sp }
      b.x += v.x * dt; b.z += v.z * dt; b.a += (v.x * dt) / R; b.v += (v.z * dt) / R
      const wz = 7.6 - R; if (abs(b.z) > wz) { b.z = sign(b.z) * wz; v.z *= -0.8 }
      // Bí nằm ì quá lâu thì nảy lên một cái cho đỡ kẹt giữa hai đội
      const slow = hypot(v.x, v.z) < 1.6; S.state.x[3] = slow ? (S.state.x[3] || 0) + dt : 0
      if (S.state.x[3] > 2.2) { S.state.x[3] = 0; const q = S.r() * PI * 2; v.x = cos(q) * 7; v.z = sin(q) * 7; S.ev.push('kick', { x: b.x, y: 1, z: b.z }) }
      const goal = abs(b.z) < 4
      if (!goal && abs(b.x) > 11.3 - R) { b.x = sign(b.x) * (11.3 - R); v.x *= -0.8 }
      for (const p of players(S)) { p.x = clamp(p.x, -11.2, 11.2); p.z = clamp(p.z, -7.3, 7.3) }
      if (goal && abs(b.x) > 11) {
        const t = b.x > 0 ? 0 : 1; s.team[t]++; const who = s.p[s.x[1 + t]]; if (who) who.con += 3
        S.ev.push('goal', { x: b.x, y: 1.5, z: b.z, a: String(t) }); b.x = b.z = 0; v.x = v.z = 0; s.x[0] = 1.6
        players(S).forEach((p) => { const [x, , z] = S.side(p, 5.5); Object.assign(p, { x, z, y: 0.02, vx: 0, vz: 0, st: 0, dv: 0 }) })
      }
    },
    bot(S, p, a, dt) {
      const b = S.state.o[0], dir = p.tm ? -1 : 1
      if (think(S, a, dt)) {
        const mates = players(S).filter((q) => q.tm === p.tm), keeper = mates.length > 2 && mates[mates.length - 1] === p
        const gx = dir * 12 - b.x, gz = a.lane - b.z, n = hypot(gx, gz) || 1, bx = b.x - (gx / n) * 1.8, bz = b.z - (gz / n) * 1.8
        // Chỉ hai người gần bí nhất xông vào, còn lại đón lỏng, khỏi chen thành một cục
        const rank = mates.filter((q) => q !== p && hypot(q.x - b.x, q.z - b.z) < hypot(p.x - b.x, p.z - b.z)).length
        if (keeper && b.x * dir > -3) { a.tx = -dir * 7; a.tz = b.z * 0.5; a.n = 0 }
        else if (rank >= 2) { a.tx = clamp(b.x + dir * (rank % 2 ? 4.5 : -3), -9, 9); a.tz = clamp(b.z + (rank % 2 ? 3.5 : -3.5), -6, 6); a.n = 0 }
        else if ((p.x - b.x) * gx + (p.z - b.z) * gz > 0) { const side = sign(p.z - b.z) || 1; a.tx = b.x - dir * 2; a.tz = b.z + side * 2.8; a.n = 0 }
        else if (hypot(p.x - bx, p.z - bz) < 1.2) { a.tx = b.x; a.tz = b.z; a.n = 1 } else { a.tx = bx; a.tz = bz; a.n = 0 }
        a.tx += err(S, 0.6); a.tz += err(S, 0.6)
      }
      const i = toward(p, a.tx, a.tz, 0.1); if (a.n === 1 && S.r() < dt * [0.5, 1.2, 2.2][S.lvl]) i.d = true
      if (S.lvl === 0) { i.mx *= 0.85; i.my *= 0.85 } return i
    },
  },
  ngo: {
    time: 90,
    spawn: (S, p) => { const n = players(S).filter((q) => q.tm === p.tm), k = n.indexOf(p); return [(p.tm ? 3.6 : -3.6) + (k % 2 ? 0.35 : -0.35), 0.35, (k - (n.length - 1) / 2) * 1.15] },
    // x: [giây tới nhịp kế, số nhịp, độ dài nhịp]; team: quãng đã đi
    setup(S) {
      const s = S.state; s.x = [1.6, 0, 1]; s.team = [0, 0]
      for (let t = 0; t < 2; t++) obj(S, 'boat', t ? 3.6 : -3.6, 0, 0, 1, t)
      // Cây trôi đặt như nhau ở hai làn cho công bằng
      for (let z = 18; z < 176; z += 9.5) { const off = (floor(S.r() * 3) - 1) * 1.5; for (let t = 0; t < 2; t++) obj(S, 'log', (t ? 3.6 : -3.6) + off, 0, -z, t) }
    },
    step(S, dt) {
      const s = S.state, x = s.x, P = players(S)
      x[0] -= dt; if (x[0] <= 0) { x[1]++; x[2] = max(0.66, 1 - x[1] * 0.006); x[0] += x[2]; S.ev.push('drum'); for (const p of P) S.buzz(p, 20) }
      for (const b of s.o.filter((o) => o.k === 'boat')) {
        const T = P.filter((p) => p.tm === b.a), f = Math.exp(-0.5 * dt); b.v = 1 + (b.v - 1) * f
        let steer = 0; for (const p of T) { const d = S.inpOf(p); steer += d.mx }
        const lane = b.a ? 3.6 : -3.6; b.x = clamp(b.x + (steer / max(1, T.length)) * 3.2 * dt, lane - 2.1, lane + 2.1)
        s.team[b.a] += b.v * dt; b.z = -s.team[b.a]
        const log = s.o.find((o) => o.k === 'log' && o.v === b.a && abs(o.z - b.z) < 1.4 && abs(o.x - b.x) < 1.2); if (log) { s.o.splice(s.o.indexOf(log), 1); b.v *= 0.35; S.ev.push('crack', { x: log.x, y: 0.5, z: log.z }); for (const p of T) S.buzz(p, 150) }
        T.forEach((p, k) => { p.x = b.x + (k % 2 ? 0.35 : -0.35); p.z = b.z + (k - (T.length - 1) / 2) * 1.15; p.y = 0.35; p.vx = 0; p.vz = -b.v; p.ry = PI; p.g = true })
      }
      // Bấm đúng nhịp: mỗi người một mái chèo mỗi nhịp. Tay người tới trễ hơn trống vì Wi-Fi và màn hình, nên trễ được tha nhiều hơn sớm
      for (const p of P) {
        const d = S.inpOf(p), b = s.o[p.tm], n = P.filter((q) => q.tm === p.tm).length, since = x[2] - x[0], near = since < max(0.27, x[0]) && since < x[2] - 0.17 ? x[1] : x[1] + 1, good = since < 0.27 || x[0] < 0.17
        p.act = max(0, p.act)
        if (d.j && near !== p.beat) {
          p.beat = near
          if (good && near > 0) { b.v = min(9, b.v + 1.9 / n); p.con++; p.got++; p.act = 0.4; p.combo++; S.ev.push('row', { x: p.x, y: 0.2, z: p.z, a: p.id }) }
          else { b.v = max(0.6, b.v - 0.45 / n); p.combo = 0; S.ev.push('miss', { x: p.x, y: 1.5, z: p.z, a: p.id }) }
        }
        p.kite = max(0, p.kite - dt)
        if (d.d && p.combo >= 4) { p.combo = 0; b.v = min(10, b.v + 4.5 / n); p.kite = 0.8; S.ev.push('burst', { x: p.x, y: 0.5, z: p.z, a: p.id }) }
      }
    },
    done: (S) => S.state.team.some((v) => v >= NGO),
    bot(S, p, a) {
      const s = S.state, x = s.x, b = s.o[p.tm], i = idle(), since = x[2] - x[0]
      // Mỗi nhịp chọn một độ lệch tay
      if (a.n !== x[1] + 1) { a.n = x[1] + 1; a.tz = abs(err(S, 0.2)) - 0.04; a.lz = S.r() < [0.22, 0.1, 0.03][S.lvl] ? 0 : 1 }
      if (a.lz && x[1] + 1 !== p.beat && x[0] <= max(0.02, a.tz + 0.04)) i.j = true
      if (since < 0.02) i.j = false
      const log = s.o.find((o) => o.k === 'log' && o.v === p.tm && o.z < b.z - 0.5 && o.z > b.z - [3, 6, 9][S.lvl]), lane = p.tm ? 3.6 : -3.6
      const want = log && abs(log.x - b.x) < 1.6 ? clamp(log.x + (b.x >= log.x && log.x < lane + 1 ? 2 : -2), lane - 2, lane + 2) : lane
      i.mx = clamp(want - b.x, -1, 1); i.d = p.combo >= 4 && S.r() < 0.02 * (1 + S.lvl * 3); return i
    },
  },
  nuoc: {
    time: 60,
    spawn: (S, p) => S.side(p, 6.5),
    setup(S) { S.state.team = [0, 0] },
    step(S, dt) {
      const s = S.state
      for (const p of players(S)) {
        p.x = clamp(p.x, -10.6, 10.6); p.z = clamp(p.z, -7.2, 7.2)
        if (hypot(p.x, p.z) < 2.3 && p.st <= 0 && p.g) { if (p.car < 1) { p.car = min(1, p.car + dt * 0.9); if (p.car === 1) S.ev.push('full', { x: p.x, y: p.y, z: p.z, a: p.id }) } }
        const jx = p.tm ? 9 : -9
        if (p.car > 0.15 && hypot(p.x - jx, p.z) < 1.9) { const n = Math.round(p.car * 10); s.team[p.tm] += n; p.got += n; p.con += p.car; p.car = 0; S.ev.push('pour', { x: jx, y: 1.6, z: 0, a: p.id }); S.buzz(p, 50) }
      }
    },
    bot(S, p, a, dt) {
      const jx = p.tm ? 9 : -9
      if (think(S, a, dt)) { if (p.car >= [0.7, 0.85, 0.95][S.lvl]) a.n = 1; if (p.car < 0.3) a.n = 0; const q = atan2(p.z + a.lane * 0.2, p.x || jx); a.tx = a.n === 1 ? jx + err(S, 0.5) : cos(q) * 1.8; a.tz = a.n === 1 ? err(S, 0.5) : sin(q) * 1.8 }
      const i = toward(p, a.tx, a.tz, 0.25), bar = S.c.hz.find((h) => h.k === 'bar')!
      // Thanh quay sắp quét tới thì nhảy (mất chút nước) cho khỏi ngã (mất nhiều hơn)
      const d = hypot(p.x, p.z); if (p.g && d < bar.L + 0.3) { let diff = atan2(-p.z, p.x) - (bar.w * S.state.rt + bar.ph); diff = atan2(sin(diff), cos(diff)) * sign(bar.w); if (diff > 0 && diff < 0.34 + 0.5 / d && a.lz !== floor((bar.w * S.state.rt) / (PI * 2) + 0.5)) { a.lz = floor((bar.w * S.state.rt) / (PI * 2) + 0.5); i.j = S.r() < [0.45, 0.75, 0.95][S.lvl] } }
      if (S.lvl && !p.car && S.r() < dt * 0.6 * S.lvl) { const v = players(S).find((q) => q.tm !== p.tm && q.car > 0.4 && hypot(q.x - p.x, q.z - p.z) < 3); if (v) return { ...toward(p, v.x, v.z, 0), d: true } }
      return i
    },
  },
  be: {
    time: 90,
    spawn: (_, __, n) => [((n % 4) - 1.5) * 2.4, 0, (floor(n / 4) - 0.5) * 2.4],
    step(S, dt) { const t = S.state.rt; if (t > 10) hail(S, dt, 0.3 + min(1.4, t / 50), 7, 4) },
    bot(S, p, a, dt) {
      const t = S.state.rt, safe = (q: { drop?: number }) => (q.drop ?? 0) - t
      if (think(S, a, dt)) {
        const here = S.c.pcs.find((q) => abs(q.x - p.x) <= q.hx && abs(q.z - p.z) <= q.hz), cur = S.c.pcs.find((q) => q.id === a.n)
        if (!cur || safe(cur) < [1.2, 2.2, 3.5][S.lvl] || !here) { const score = (q: (typeof S.c.pcs)[number]) => min(safe(q), 14) - hypot(q.x - p.x, q.z - p.z) * 1.6 + S.r() * [6, 3, 1][S.lvl]; const best = S.c.pcs.filter((q) => safe(q) > 0.8).sort((u, v) => score(v) - score(u))[0]; if (best) { a.n = best.id; a.tx = best.x + err(S, 0.5); a.tz = best.z + err(S, 0.5) } }
      }
      const i = dodge(S, p, toward(p, a.tx, a.tz, 0.35))
      // Trước mặt là chỗ trống thì nhảy qua
      const d = hypot(i.mx, i.my); if (d > 0.3 && p.g) { const x = p.x + (i.mx / d) * 1.1, z = p.z + (i.my / d) * 1.1; if (!S.c.pcs.some((q) => safe(q) > 0 && abs(q.x - x) <= q.hx && abs(q.z - z) <= q.hz)) i.j = hypot(a.tx - p.x, a.tz - p.z) > 1.4 }
      if (S.lvl && S.r() < dt * 0.15 * S.lvl) { const v = live(S).find((q) => q !== p && hypot(q.x - p.x, q.z - p.z) < 2); if (v) return { ...toward(p, v.x, v.z, 0), d: true } }
      return i
    },
  },
}
const duck = (S: DashSim) => { obj(S, S.r() < 0.12 ? 'gold' : 'duck', (S.r() - 0.5) * 8, 0, (S.r() - 0.5) * 5, S.r(), S.r() * PI * 2) }
export const teamName = (t: number) => msg(t ? 'Đội Xanh thắng bài này!' : 'Đội Đỏ thắng bài này!')
