/** Trò hành động: chạy, bay, bắn, né. Sân biến đổi liên tục nên đứng yên là thua. */
import { clamp } from '@arcade/sdk'
import type { Arena, Mini, Obj, Pl } from '../core'

const { hypot, abs, min, max, atan2, sin, cos, PI, floor } = Math
const turn = (a: number) => atan2(sin(a), cos(a))
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => hypot(a.x - b.x, a.z - b.z)
/** Nhảy: giữ cao độ trong p.y, sàn ở độ cao base. */
function hop(G: Arena, p: Pl, dt: number, base = 0, v = 8.2, g = 24) {
  if (p.da && p.y <= base + 0.02 && p.st <= 0) { p.v.vy = v; G.sfx('jump', p) }
  if (p.y > base || (p.v.vy ?? 0) > 0) { p.y += (p.v.vy ?? 0) * dt; p.v.vy = (p.v.vy ?? 0) - g * dt; if (p.y <= base && p.v.vy < 0) { p.y = base; p.v.vy = 0 } }
  return p.y > base + 0.02
}
const lastOne = (G: Arena) => { const n = G.live().length; if (n === 0 || (G.p.length > 1 && n <= 1)) G.over = true }

const trail: Mini = {
  id: 'denkeo', name: 'Đèn Kéo Quân', rule: 'Chạy mãi không dừng, chạm vệt sáng là cháy. Nhảy được qua vệt.', icon: 'stick', kind: 'ffa', time: 50, look: 'night', medals: [14, 24, 36], cam: [15, 11.5, 0],
  setup(G) { G.ring(7, 4.6); for (const p of G.p) { p.v.h = p.ry + 1.45; p.v.tr = G.add('trail', 0, 0, { c: p.color, pts: [] }); p.v.n = 0 } },
  step(G, dt) {
    const len = min(74, 14 + G.t * 1.7), sp = 4.7 + G.t * 0.045
    for (const p of G.live()) {
      if (hypot(p.in.x, p.in.y) > 0.3) p.v.h += clamp(turn(atan2(p.in.x, p.in.y) - p.v.h), -4.6 * dt, 4.6 * dt)
      p.v.cd = max(0, (p.v.cd ?? 0) - dt); if (p.da && p.v.cd > 0) p.da = 0
      const was = p.y, air = hop(G, p, dt, 0, 7, 23); if (air && was === 0) p.v.cd = 2.6
      p.ry = p.v.h; p.x += sin(p.v.h) * sp * dt; p.z += cos(p.v.h) * sp * dt; p.pose = air ? 'jump' : 'run'
      const T = p.v.tr.pts as number[]; p.v.n -= dt; if (p.v.n <= 0) { p.v.n = 0.085; T.push(Math.round(p.x * 100) / 100, air ? 99 : Math.round(p.z * 100) / 100) } while (T.length > len * 2) T.splice(0, 2)
    }
    for (const p of G.live()) if (abs(p.x) > 9.6 || abs(p.z) > 6.4 || (p.y < 0.35 && G.p.some((q) => { const T = q.v.tr.pts as number[], e = q === p ? T.length - 14 : T.length - 2; for (let i = 0; i < e; i += 2) if (abs(T[i] - p.x) < 0.42 && abs(T[i + 1] - p.z) < 0.42) return true; return false }))) { G.kill(p); G.sfx('boom', p); G.pop(p, 'Cháy!', '#ff8a4a'); p.y = 0 }
    for (const p of G.p) if (p.out && G.t - p.out > 1.2) { const T = p.v.tr.pts as number[]; T.splice(0, 4) }
    for (const p of G.live()) p.score += dt
    lastOne(G)
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn cháy mất rồi' } : { ui: 'stick', a: p.v.cd > 0 ? 'Đợi…' : 'Nhảy' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.26, 0.15, 0.08])) return
    // Đi thử từng hướng, bẻ lái đúng tốc độ thật, xem hướng nào sống lâu nhất
    const sp = 4.7 + G.t * 0.045, busy: number[] = []; for (const q of G.p) { const T = q.v.tr.pts as number[], e = q === p ? T.length - 10 : T.length; for (let i = 0; i < e; i += 2) if (abs(T[i] - p.x) < 6 && abs(T[i + 1] - p.z) < 6) busy.push(T[i], T[i + 1]); if (q !== p && !q.out) for (let k = 1; k < 6; k++) busy.push(q.x + sin(q.v.h) * k * 0.42, q.z + cos(q.v.h) * k * 0.42) }
    let best = p.v.h, bs = -99; for (let k = -5; k <= 6; k++) { const want = p.v.h + k * 0.5; let h = p.v.h, x = p.x, z = p.z, d = 0; for (; d < 13; d++) { h += clamp(turn(want - h), -0.41, 0.41); x += sin(h) * sp * 0.09; z += cos(h) * sp * 0.09; if (abs(x) > 9.3 || abs(z) > 6.1) break; let hit = false; for (let i = 0; i < busy.length && !hit; i += 2) if (abs(busy[i] - x) < 0.56 && abs(busy[i + 1] - z) < 0.56) hit = true; if (hit) break } const s = d - abs(k) * 0.12 - hypot(x / 9, z / 6) * 1.2 + G.r() * [3, 1.2, 0.4][G.lvl]; if (s > bs) { bs = s; best = want } }
    p.in.x = sin(best); p.in.y = cos(best); if (bs < 3 && !p.v.cd && G.odds(0.3, 0.6, 0.9)) G.tapA(p)
  },
}

const bars: Mini = {
  id: 'chayquay', name: 'Chày Quay', rule: 'Nhảy qua chày thấp, cúi né chày cao. Chày quay nhanh dần.', icon: 'two', kind: 'ffa', time: 48, look: 'yard', medals: [14, 24, 36], cam: [8.5, 13, 0.4],
  setup(G) { G.p.forEach((p, i) => { const n = G.p.length, a = PI * (n === 1 ? 0.5 : i / n * 2) + 0.35; p.v.a = turn(a); p.x = cos(a) * 5; p.z = sin(a) * 3.9; p.ry = atan2(-p.x, -p.z); G.add('stump', p.x, p.z, { c: p.color }) }); G.d.B = [{ a: -PI / 2, v: 1.35, o: G.add('sweep', 0, 0, { v: 0 }) }]; G.add('hub', 0, 0); G.d.flip = 9 },
  step(G, dt) {
    const B = G.d.B as { a: number; v: number; o: Obj; next?: number }[];
    if (B.length < 2 && G.t > 9) { B.push({ a: B[0].a + PI, v: B[0].v, o: G.add('sweep', 0, 0, { v: 1 }) }); G.sfx('bell') }
    G.d.flip -= dt; if (G.d.flip <= 0) { G.d.flip = G.range(5, 9); const b = G.pickOf(B); b.v *= -1; G.pop({ x: 0, y: 1, z: 0 }, 'Đảo chiều!'); G.sfx('whistle') }
    for (const b of B) {
      const sp = min(3.5, 1.35 + G.t * 0.05), was = b.a; b.a += Math.sign(b.v) * sp * dt; b.o.r = b.a
      for (const p of G.live()) { const pre = turn(was - p.v.a), now = turn(b.a - p.v.a); if (pre * now <= 0 && abs(pre) < 1) { const ok = b.o.v ? !!p.v.duck : p.y > 0.42; if (ok) { p.score += 1; G.sfx('swish', p) } else { G.kill(p); p.v.kx = -sin(p.v.a) * Math.sign(b.v); p.v.kz = cos(p.v.a) * Math.sign(b.v); G.sfx('splat', p); G.pop(p, 'Bay!', '#ff6a5a') } } }
    }
    for (const p of G.p) {
      if (p.out) { const u = G.t - p.out; p.x += p.v.kx * 9 * dt; p.z += p.v.kz * 9 * dt; p.y = max(-1, 1 + u * 5 - u * u * 9); p.pose = 'flail'; continue }
      p.v.dk = max(0, (p.v.dk ?? 0) - dt); if (p.db && p.y <= 0) p.v.dk = 0.55; p.v.duck = p.v.dk > 0; const air = p.v.duck ? false : hop(G, p, dt, 0, 7.4, 25); p.pose = p.v.duck ? 'crouch' : air ? 'jump' : 'idle'; p.score += dt * 0.6
    }
    lastOne(G)
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn bị hất bay rồi' } : { ui: 'two', a: 'Nhảy', b: 'Cúi' }),
  bot(G, p) { if (p.out) return; for (const b of (G.d.B ?? []) as any[]) { const sp = min(3.5, 1.35 + G.t * 0.05), e = turn(p.v.a - b.a) * Math.sign(b.v), eta = (e < 0 ? e + 2 * PI : e) / sp; if (eta < 0.27 && eta > 0.1 && (p.ai.n !== floor(G.t * 2) || p.ai.m !== b.o.v)) { p.ai.n = floor(G.t * 2); p.ai.m = b.o.v; if (G.odds(0.87, 0.94, 0.985)) { if (b.o.v) G.tapB(p); else G.tapA(p) } } } },
}

/** Sàn ô vuông: cột × hàng, mỗi ô 1,6 m, giữa sân là gốc. */
const S = 1.6, cell = (x: number, z: number, c: number, r: number) => { const i = floor(x / S + c / 2), j = floor(z / S + r / 2); return i < 0 || j < 0 || i >= c || j >= r ? -1 : j * c + i }
const at = (k: number, c: number, r: number) => ({ x: ((k % c) - c / 2 + 0.5) * S, z: (floor(k / c) - r / 2 + 0.5) * S })
const floorMini: Mini = {
  id: 'sansap', name: 'Sàn Sập', rule: 'Gạch vừa giẫm là sập. Có hai tầng, rơi hết là thua.', icon: 'stick', kind: 'ffa', time: 55, look: 'river', medals: [16, 26, 38], cam: [15.5, 12.5, 0.4],
  setup(G) { G.d.F = [0, 1].map((f) => G.add('floor', 0, 0, { y: f ? 3.4 : 0, v: 11, c: f ? '#ffc12e' : '#5ac0ff', pts: Array(77).fill(0) })); G.ring(6.2, 4); for (const p of G.p) { p.y = 3.4; p.v.f = 1; p.v.vy = 0 } },
  step(G, dt) {
    const F = G.d.F as Obj[], fast = max(0.26, 0.62 - G.t * 0.009)
    for (const o of F) o.pts!.forEach((v, i) => { if (v > 0) { const n = v + dt / fast; o.pts![i] = n >= 1 ? -1 : Math.round(n * 100) / 100 || 0.01 } })
    for (const p of G.live()) {
      const base = p.v.f === 1 ? 3.4 : p.v.f === 0 ? 0 : -9, k = p.v.f >= 0 ? cell(p.x, p.z, 11, 7) : -1, solid = k >= 0 && F[p.v.f].pts![k] >= 0
      G.walk(p, dt, 4.9, 8.75, 5.55)
      if (solid && p.y <= base + 0.05) { if (hop(G, p, dt, base, 7.4, 22)) { /* đang nhảy */ } else { p.y = base; if (F[p.v.f].pts![k] === 0) { F[p.v.f].pts![k] = 0.01; if (G.r() < 0.4) G.sfx('tick', p) } } }
      else { p.v.vy = (p.v.vy ?? 0) - 22 * dt; const y = p.y + p.v.vy * dt; if (y <= base && p.y >= base - 0.05 && solid && p.v.vy < 0) { p.y = base; p.v.vy = 0 } else { p.y = y; if (p.y < base - 0.6) { p.v.f--; if (p.v.f === 0) { G.pop(p, 'Tầng cuối!', '#ff8a4a'); G.sfx('swish', p) } } } p.pose = p.v.vy < -3 ? 'flail' : 'jump' }
      if (p.y < -2.2) { G.kill(p); G.sfx('splash', p) } else p.score += dt
    }
    for (const p of G.p) if (p.out) { p.y = -5; p.pose = 'flail' }
    lastOne(G)
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn rơi xuống nước rồi' } : { ui: 'stick', a: 'Nhảy' }),
  bot(G, p, dt) {
    if (p.out || p.v.f < 0) return; const T = G.d.F[p.v.f].pts as number[], free = (k: number) => k >= 0 && T[k] === 0
    if (G.think(p, dt, [0.42, 0.26, 0.16])) { let b = -1, bs = -99; for (let k = 0; k < 77; k++) if (free(k)) { const c = at(k, 11, 7), d = dist(p, c); if (d > 5 || d < 0.7) continue; let around = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(cell(c.x + i * S, c.z + j * S, 11, 7))) around++; const s = around * 0.8 - d + G.err(1.5); if (s > bs) { bs = s; b = k } } if (b >= 0) { const c = at(b, 11, 7); p.ai.tx = c.x; p.ai.ty = c.z } }
    G.steer(p, p.ai.tx, p.ai.ty, 0.15); const nx = p.x + p.in.x * 0.9, nz = p.z + p.in.y * 0.9, k = cell(nx, nz, 11, 7); if ((k < 0 || T[k] < 0 || T[k] > 0.7) && p.y <= (p.v.f ? 3.4 : 0) + 0.02 && G.odds(0.1, 0.3, 0.6)) G.tapA(p)
  },
}

const CEIL = 7
const cave: Mini = {
  id: 'hangdoi', name: 'Bay Qua Hang Dơi', rule: 'Lượn tránh nhũ đá và dơi, bay qua xu để nhặt. Có 3 tim.', icon: 'stick', kind: 'ffa', time: 46, look: 'cave', medals: [18, 32, 48],
  setup(G) { G.p.forEach((p, i) => { p.x = (i - (G.p.length - 1) / 2) * 1.7; p.y = 2 + (i % 2) * 1.6; p.z = 0; p.ry = PI; p.v.hp = 3 }); G.d.view = [0, 4.6, 9.6, 0, 3.3, -9]; G.d.n = 0.4; G.d.c = 1; G.d.b = 6 },
  step(G, dt) {
    const v = 12 + G.t * 0.24; G.d.n -= dt * v; G.d.c -= dt; G.d.b -= dt
    if (G.d.n <= 0) { G.d.n = max(7.5, 13 - G.t * 0.12); const n = G.int(2, 3 + min(2, floor(G.t / 14))); for (let i = 0; i < n; i++) { const up = G.r() < 0.5; G.add('stal', G.range(-7, 7), -62 - i * 1.5, { y: up ? CEIL : 0, c: up ? 'up' : 'dn', s: G.range(0.75, 1.45) }) } }
    if (G.d.c <= 0) { G.d.c = 1.5; const x = G.range(-5.5, 5.5), y = G.range(1.2, 5.8), w = G.range(-0.6, 0.6); for (let i = 0; i < 5; i++) G.add('coin', x + w * i, -58 - i * 2.2, { y: y + sin(i * 0.8) * 0.5 }) }
    if (G.d.b <= 0) { G.d.b = max(1.1, 3.4 - G.t * 0.05); G.add('bat', G.range(-6, 6), -55, { y: G.range(1.5, 5.5), v: G.range(0, 6) }) }
    for (const o of [...G.o]) {
      const was = o.z; o.z += dt * v * (o.k === 'bat' ? 1.35 : 1); if (o.k === 'bat') { o.x += sin(G.t * 2.2 + o.v!) * 3.4 * dt }
      if (o.z > 6) { G.del(o); continue }
      if (o.k === 'coin') { if (abs(o.z) < 1) { const p = G.live().find((q) => hypot(q.x - o.x, q.y + 0.6 - o.y) < 1.15); if (p) { G.del(o); G.gain(p, 1); G.sfx('pickup', p); G.buzz(p, 15) } } continue }
      if (was < 0.4 && o.z >= -0.6) for (const p of G.live()) { if ((p.v.safe ?? 0) > G.t) continue; const y = p.y + 0.6, h = 4 * o.s, ok = o.k === 'bat' ? hypot(p.x - o.x, y - o.y) > 0.95 : abs(p.x - o.x) > (0.85 * o.s) * max(0.25, 1 - (o.c === 'up' ? CEIL - y : y) / h) + 0.35 || (o.c === 'up' ? y < CEIL - h : y > h); if (!ok) { p.v.safe = G.t + 1.5; p.v.hp--; G.sfx('hit', p); G.buzz(p, 160); G.pop(p, '-1 ♥', '#ff6a5a'); if (p.v.hp <= 0) { G.kill(p); G.sfx('down', p) } } }
    }
    for (const p of G.p) {
      if (p.out) { p.y -= dt * 9; p.pose = 'flail'; p.txt = ''; if (p.y < -9) p.y = -9; continue }
      p.vx += (p.in.x * 7.4 - p.vx) * min(1, dt * 7); p.vz += (-p.in.y * 6 - p.vz) * min(1, dt * 7); p.x = clamp(p.x + p.vx * dt, -7.4, 7.4); p.y = clamp(p.y + p.vz * dt, 0.3, 5.9); p.ry = PI - p.vx * 0.07; p.pose = (p.v.safe ?? 0) > G.t ? 'flail' : 'dive'; p.txt = '♥'.repeat(p.v.hp); p.score += dt * 0.5
    }
    if (!G.live().length) G.over = true
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Hết tim, xem các bạn bay tiếp' } : { ui: 'stick', big: '♥'.repeat(p.v.hp ?? 3), hint: 'Gạt lên xuống trái phải để lượn' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.34, 0.2, 0.12])) return
    let tx = p.x, ty = p.y, best = -1e9; const L = G.o.filter((o) => o.z < 1 && o.z > -26)
    for (let k = 0; k < 14; k++) { const x = k ? clamp(p.x + G.range(-5, 5), -7, 7) : p.x, y = k ? clamp(p.y + G.range(-3, 3), 0.5, 5.7) : p.y; let s = -hypot(x - p.x, y - p.y) * 0.25; for (const o of L) { const w = 1 / (1 + abs(o.z) * 0.08); if (o.k === 'coin') { if (hypot(o.x - x, o.y - y - 0.6) < 1.1) s += 1.1 * w } else { const d = o.k === 'bat' ? hypot(o.x - x, o.y - y - 0.6) : abs(o.x - x) + max(0, o.c === 'up' ? CEIL - 4 * o.s - y - 0.6 : y + 0.6 - 4 * o.s); if (d < 1.7) s -= (1.7 - d) * 5 * w } } if (s > best) { best = s; tx = x; ty = y } }
    p.in.x = clamp((tx - p.x) * 0.9 + G.err(0.5), -1, 1); p.in.y = clamp(-(ty - p.y) * 0.9 + G.err(0.5), -1, 1)
  },
}

const BOX: [number, number, number, number][] = [[-5, -2.4, 1.1, 0.6], [5, 2.4, 1.1, 0.6], [-5, 2.6, 0.6, 0.6], [5, -2.6, 0.6, 0.6], [0, 0, 1.3, 0.6], [0, -3.9, 0.6, 0.6], [0, 3.9, 0.6, 0.6]]
const solidAt = (x: number, z: number, r = 0) => BOX.some(([a, b, w, h]) => abs(x - a) < w + r && abs(z - b) < h + r)
/** Đẩy người ra khỏi thùng. */
const unbox = (p: Pl) => { for (const [a, b, w, h] of BOX) { const dx = p.x - a, dz = p.z - b, ox = w + 0.42 - abs(dx), oz = h + 0.42 - abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += ox * (dx < 0 ? -1 : 1); else p.z += oz * (dz < 0 ? -1 : 1) } } }
const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => { const n = Math.ceil(dist(a, b) / 0.4); for (let i = 1; i < n; i++) if (solidAt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.15)) return false; return true }
const chalk: Mini = {
  id: 'danphan', name: 'Đạn Phấn', rule: 'Chạy hướng nào bắn hướng đó. Trúng bạn khác được 3 điểm, nấp sau thùng để né.', icon: 'stick', kind: 'ffa', time: 42, look: 'yard', medals: [9, 18, 30], cam: [13, 10.5, 0],
  setup(G) { for (const [x, z, w, h] of BOX) for (let i = 0; i < Math.round(w / h); i++) G.add('crate', x + (i - (Math.round(w / h) - 1) / 2) * h * 2, z, { s: h }); G.ring(7.6, 5); for (const p of G.p) p.v.am = 4 },
  step(G, dt) {
    for (const p of G.p) {
      G.walk(p, dt, 5, 9, 5.8); unbox(p); p.st = max(0, p.st - dt); p.v.cd = max(0, (p.v.cd ?? 0) - dt); p.v.am = min(4, p.v.am + dt * 1.15); p.txt = '•'.repeat(floor(p.v.am))
      if (p.da && p.v.cd <= 0 && p.v.am >= 1 && p.st <= 0) { p.v.am--; p.v.cd = 0.2; let a = p.ry; const t = G.p.filter((q) => q !== p && q.st <= 0 && dist(p, q) < 9 && abs(turn(atan2(q.x - p.x, q.z - p.z) - a)) < 0.24)[0]; if (t) a = atan2(t.x - p.x, t.z - p.z); G.add('shot', p.x + sin(a) * 0.6, p.z + cos(a) * 0.6, { y: 0.95, c: p.color, r: a, v: G.p.indexOf(p) }); G.sfx('shot', p); p.v.sh = G.t + 0.18 }
      if ((p.v.sh ?? 0) > G.t && p.st <= 0) p.pose = 'aim'
    }
    G.apart()
    for (const o of [...G.o]) if (o.k === 'shot') {
      o.x += sin(o.r) * 15 * dt; o.z += cos(o.r) * 15 * dt
      if (abs(o.x) > 10 || abs(o.z) > 7 || solidAt(o.x, o.z)) { G.sfx('tick', o); G.del(o); continue }
      const by = G.p[o.v!], q = G.p.find((q) => q !== by && (q.v.safe ?? 0) < G.t && dist(q, o) < 0.62); if (q) { G.del(o); G.gain(by, 3); if (q.score > 0) G.gain(q, -1); q.st = 0.9; q.v.safe = G.t + 1.9; q.vx = sin(o.r) * 9; q.vz = cos(o.r) * 9; G.sfx('hit', q); G.buzz(q, 120); G.buzz(by, 30) }
    }
  },
  pad: () => ({ ui: 'stick', a: 'Bắn' }),
  bot(G, p, dt) {
    if (!G.think(p, dt, [0.42, 0.26, 0.15])) return
    const q = G.p.filter((q) => q !== p && (q.v.safe ?? 0) < G.t).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (!q) return
    const see = clear(p, q), d = dist(p, q); if (see && d < 8.5) { const a = atan2(q.x + q.vx * d * 0.05 - p.x, q.z + q.vz * d * 0.05 - p.z) + G.err(0.35), s = d > 3.4 ? 1 : 0.35; p.in.x = sin(a) * s; p.in.y = cos(a) * s; p.ry = a; if (p.v.am >= 1 && G.odds(0.5, 0.75, 0.95)) G.tapA(p) } else { p.ai.m = p.ai.m || (G.r() < 0.5 ? 1 : -1); const a = atan2(q.x - p.x, q.z - p.z) + (see ? 0 : p.ai.m * 0.9); p.in.x = sin(a); p.in.y = cos(a); if (G.r() < 0.08) p.ai.m *= -1 }
  },
}

const melon: Mini = {
  id: 'duanno', name: 'Dưa Nổ', rule: 'Nhặt dưa rồi ném vào bạn khác. Dưa nhấp nháy là sắp nổ, có 3 tim.', icon: 'stick', kind: 'ffa', time: 55, look: 'field', medals: [10, 20, 32], cam: [13, 11, 0],
  setup(G) { G.ring(6.5, 4.2); G.d.n = 0.5; for (const p of G.p) p.v.hp = 3 },
  step(G, dt) {
    G.d.n -= dt; const M = G.o.filter((o) => o.k === 'melon') as (Obj & { by?: Pl; vx?: number; vy?: number; vz?: number })[]
    if (G.d.n <= 0 && M.length < 3 + G.p.length) { G.d.n = max(0.5, 1.7 - G.p.length * 0.1 - G.t * 0.014); G.add('melon', G.range(-8, 8), G.range(-5, 5), { y: 9, v: G.range(5, 8) }) }
    for (const p of G.live()) {
      G.walk(p, dt, p.v.m ? 4.3 : 5.1); p.st = max(0, p.st - dt); p.txt = '♥'.repeat(p.v.hp)
      const h = p.v.m as (typeof M)[0] | undefined
      if (h) { h.x = p.x; h.z = p.z; h.y = 1.95; if (p.da || p.st > 0) { p.v.m = undefined; h.by = p; const k = p.st > 0 ? 0 : 9.5; h.vx = sin(p.ry) * k; h.vz = cos(p.ry) * k; h.vy = p.st > 0 ? 1 : 4.6; h.v = min(h.v!, 1.5); G.sfx('swish', p) } }
      else if (p.st <= 0) { const o = M.find((o) => o.y < 0.6 && dist(o, p) < 0.85 && !G.p.some((q) => q.v.m === o)); if (o && p.da) { p.v.m = o; o.vx = o.vz = o.vy = 0; G.sfx('pickup', p); G.buzz(p, 20) } }
    }
    for (const o of M) {
      const held = G.p.some((q) => q.v.m === o && !q.out)
      if (!held) { o.vy = (o.vy ?? 0) - 16 * dt; o.y += o.vy * dt; if (o.y <= 0) { o.y = 0; o.vy = 0; o.vx = (o.vx ?? 0) * (1 - 2.6 * dt); o.vz = (o.vz ?? 0) * (1 - 2.6 * dt) } o.x = clamp(o.x + (o.vx ?? 0) * dt, -9.3, 9.3); o.z = clamp(o.z + (o.vz ?? 0) * dt, -6, 6); o.r += hypot(o.vx ?? 0, o.vz ?? 0) * dt }
      o.v! -= dt; const flyHit = !held && hypot(o.vx ?? 0, o.vz ?? 0) > 5 && G.live().some((q) => q !== o.by && dist(q, o) < 0.8 && o.y < 1.8)
      if (o.v! <= 0 || flyHit) {
        G.del(o); for (const q of G.p) if (q.v.m === o) q.v.m = undefined; G.ev.push('boom', { x: o.x, y: max(0.4, o.y), z: o.z })
        for (const q of G.live()) { const d = dist(q, o); if (d > 2.35 || (q.v.safe ?? 0) > G.t) continue; q.v.hp--; q.v.safe = G.t + 1.6; q.st = 0.8; q.vx = ((q.x - o.x) / (d || 1)) * 13; q.vz = ((q.z - o.z) / (d || 1)) * 13; G.buzz(q, 200); G.pop(q, '-1 ♥', '#ff6a5a'); if (o.by && o.by !== q && !o.by.out) G.gain(o.by, 4); if (q.v.hp <= 0) { G.kill(q); q.v.m = undefined; G.sfx('down', q) } }
      }
    }
    for (const p of G.p) if (p.out) { p.pose = 'limp'; p.txt = '' } else p.score += dt * 0.25
    G.apart(); lastOne(G)
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn nổ tung rồi' } : { ui: 'stick', big: '♥'.repeat(p.v.hp ?? 3), a: p.v.m ? 'Ném' : 'Nhặt' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.4, 0.24, 0.14])) return
    const h = p.v.m as Obj | undefined, bad = G.o.find((o) => o.k === 'melon' && o !== h && o.v! < 1.4 && dist(o, p) < 2.9)
    if (bad) { const a = atan2(p.x - bad.x, p.z - bad.z); p.in.x = sin(a); p.in.y = cos(a); return }
    if (h) { const q = G.live().filter((q) => q !== p).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (!q) return; G.steer(p, q.x, q.z); if (dist(p, q) < 6 || h.v! < 1.6) { p.ry = atan2(q.x - p.x, q.z - p.z) + G.err(0.4); G.tapA(p) } return }
    const o = G.o.filter((o) => o.k === 'melon' && o.y < 1.5 && o.v! > 2.2 && !G.p.some((q) => q.v.m === o)).sort((a, b) => dist(p, a) - dist(p, b))[0]
    if (o) { G.steer(p, o.x, o.z, 0.2); if (dist(p, o) < 0.8) G.tapA(p) } else G.steer(p, p.ai.tx = clamp(p.ai.tx + G.range(-2, 2), -7, 7), p.ai.ty = clamp(p.ai.ty + G.range(-2, 2), -4, 4))
  },
}

const COLS = 9, ROWS = 6
const path: Mini = {
  id: 'cauda', name: 'Cầu Đá Bí Mật', rule: 'Nhớ lối đá sáng lên, rồi chạy sang bờ phải. Giẫm sai là rơi, làm lại.', icon: 'stick', kind: 'ffa', time: 48, look: 'river', medals: [8, 16, 26], cam: [14, 11, 0.3],
  setup(G) { G.d.F = G.add('floor', 0, 0, { v: COLS, c: '#b8c4d0', pts: Array(COLS * ROWS).fill(0) }); G.add('bank', -10.2, 0); G.add('bank', 10.2, 0, { c: 'gold' }); G.d.round = 0; fresh(G) },
  step(G, dt) {
    const F = G.d.F as Obj, show = G.d.show > 0; G.d.show -= dt; G.note = show ? 'Nhớ kỹ lối đi…' : 'Chạy!'
    if (show && G.d.show <= 0) { F.pts = F.pts!.map(() => 0); G.sfx('go') }
    F.pts!.forEach((v, i) => { if (v < 0 && v > -9) { F.pts![i] = v + dt * 0.7 >= -0.02 ? 0 : v + dt * 0.7 } })
    for (const p of G.p) {
      if (p.v.fall > 0) { p.v.fall -= dt; p.y -= dt * 11; p.pose = 'flail'; if (p.v.fall <= 0) { p.x = -9.6; p.z = G.range(-3, 3); p.y = 0 } continue }
      if (p.v.done) { p.pose = 'cheer'; continue }
      G.walk(p, dt, 4.6, 10.8, 4.6); if (show) p.x = min(p.x, -7.6)
      const k = cell(p.x, p.z, COLS, ROWS); if (k >= 0 && !show) { const c = k % COLS; if (G.d.safe.has(k)) { if (F.pts![k] === 0) F.pts![k] = 0.3; if (c > p.v.far) { p.v.far = c; p.score += 1 } } else { F.pts![k] = -1; p.v.fall = 0.9; G.sfx('splash', p); G.buzz(p, 150) } }
      else if (k < 0 && p.x > -7.3 && p.x < 7.3) { p.v.fall = 0.9; G.sfx('splash', p) }
      if (p.x > 7.6) { p.v.done = true; const n = G.p.filter((q) => q.v.done).length; G.gain(p, max(2, 9 - n * 2)); G.sfx('ok', p); p.x = 10; p.z = (n - 4) * 1.1; G.d.end = min(G.d.end ?? 99, G.t + 5) }
    }
    if (G.p.every((p) => p.v.done) || G.t > (G.d.end ?? 99)) { if (G.d.round >= 2) G.over = true; else fresh(G) }
  },
  pad: (_, p) => (p.v.done ? { ui: 'wait', big: 'Tới bờ!', hint: 'Đợi các bạn' } : { ui: 'stick' }),
  bot(G, p, dt) {
    if (p.v.done || p.v.fall > 0 || G.d.show > 0) { p.in.x = p.in.y = 0; return }
    const P = G.d.path as number[], k = cell(p.x, p.z, COLS, ROWS), i = k < 0 ? -1 : P.indexOf(k)
    if (G.think(p, dt, [0.3, 0.2, 0.12]) || p.ai.n < 0) { p.ai.n = min(P.length, i + 1); p.ai.m = G.odds(0.09, 0.05, 0.02) && i > 0 ? G.pickOf([-1, 1]) : 0 }
    if (p.ai.n >= P.length) { p.in.x = 1; p.in.y = 0; return }
    const c = at(P[p.ai.n], COLS, ROWS), z = c.z + p.ai.m * S; if (k < 0 && abs(p.z - z) > 0.4 && p.x < -7.4) { p.in.x = 0; p.in.y = Math.sign(z - p.z) } else G.steer(p, c.x, z, 0.12)
  },
}
/** Vẽ lối mới, vòng sau ngoằn ngoèo hơn. */
function fresh(G: Arena) {
  const F = G.d.F as Obj, P: number[] = []; let r = G.int(0, ROWS - 1); G.d.round++
  for (let c = 0; c < COLS; c++) { P.push(r * COLS + c); if (c > 0 && c < COLS - 1 && G.r() < 0.4 + G.d.round * 0.13) { const to = clamp(r + G.pickOf([-2, -1, 1, 2]), 0, ROWS - 1); while (r !== to) { r += Math.sign(to - r); P.push(r * COLS + c) } } }
  G.d.path = P; G.d.safe = new Set(P); G.d.show = max(1.8, 3.4 - G.d.round * 0.4); G.d.end = undefined; F.pts = F.pts!.map((_, i) => (G.d.safe.has(i) ? 1 : 0)); G.sfx('bell')
  G.p.forEach((p, i) => { p.x = -9.4 - (i % 2) * 0.8; p.z = (i - (G.p.length - 1) / 2) * 0.95; p.y = 0; p.v.far = -1; p.v.done = false; p.v.fall = 0; p.ry = PI / 2; p.ai.n = -1 })
}

const slope: Mini = {
  id: 'docdua', name: 'Dốc Dưa Lăn', rule: 'Dưa lăn từ trên dốc xuống. Né dưa to, nhảy qua dưa nhỏ, tụt khỏi dốc là thua.', icon: 'stick', kind: 'ffa', time: 48, look: 'slope', medals: [16, 26, 38],
  setup(G) { G.line(1.5, 2, PI); G.d.n = 1; G.d.view = [0, 8.2, 13, 0, 0.6, -4] },
  step(G, dt) {
    G.d.n -= dt; const v = 8 + G.t * 0.14
    if (G.d.n <= 0) { G.d.n = max(0.13, 0.85 - G.t * 0.019); const s = G.r() < 0.45 ? G.range(0.55, 0.75) : G.range(1.1, 1.9), t = G.r() < 0.35 ? G.pickOf(G.live()) : null; G.add('roll', t ? t.x : G.range(-7.5, 7.5), -34, { s, v: G.range(-0.8, 0.8), c: String(v * G.range(0.85, 1.25)) }) }
    for (const o of [...G.o]) if (o.k === 'roll') {
      o.z += Number(o.c) * dt; o.x += o.v! * dt; if (abs(o.x) > 8.2) o.v = -o.v!; o.r += (Number(o.c) * dt) / o.s; if (o.z > 8.5) { G.del(o); continue }
      for (const p of G.live()) if ((p.v.safe ?? 0) < G.t && hypot(p.x - o.x, p.z - o.z) < o.s * 0.85 + 0.35 && p.y < o.s * 1.5) { p.v.safe = G.t + 1.1; p.st = 0.7; p.v.kz = 9.5 + o.s * 2.6; G.sfx('hit', p); G.buzz(p, 150); G.pop(p, 'Ối!', '#ff8a4a') }
    }
    for (const p of G.p) {
      if (p.out) { p.z += dt * 9; p.pose = 'flail'; continue }
      const air = hop(G, p, dt, 0, 8.4, 21); G.walk(p, dt, air ? 4 : 5.2, 7.8, 99); p.v.kz = max(0, (p.v.kz ?? 0) - dt * 16); p.z = max(-4.5, p.z + (1 + G.t * 0.03 + p.v.kz) * dt); p.st = max(0, p.st - dt); if (p.st <= 0) { p.ry = PI + clamp(-p.vx * 0.1, -0.6, 0.6); p.pose = air ? 'jump' : 'run' } else p.pose = 'flail'
      p.score += dt * (p.z < 0 ? 1.3 : 1); if (p.z > 7) { G.kill(p); G.sfx('down', p) }
    }
    G.apart(); lastOne(G)
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn lăn xuống chân dốc rồi' } : { ui: 'stick', a: 'Nhảy' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.3, 0.18, 0.1])) return
    const L = G.o.filter((o) => o.k === 'roll' && o.z < p.z + 0.5 && o.z > p.z - 13), small = L.find((o) => o.s < 0.8 && abs(o.x - p.x) < o.s + 0.5 && p.z - o.z < Number(o.c) * 0.32 + 0.5); if (small && G.odds(0.5, 0.8, 0.95)) G.tapA(p)
    let bx = p.x, bs = -99; for (let k = -4; k <= 4; k++) { const x = clamp(p.x + k * 1.1, -7.4, 7.4); let s = -abs(k) * 0.25 - abs(x) * 0.05; for (const o of L) if (o.s >= 0.8) { const d = abs(o.x + o.v! * 0.6 - x) - o.s; if (d < 0.9) s -= (0.9 - d) * 4 } if (s > bs) { bs = s; bx = x } }
    p.in.x = clamp((bx - p.x) * 1.4 + G.err(0.4), -1, 1); p.in.y = p.z > -1.5 ? -0.75 : p.z < -3 ? 0.2 : -0.2
  },
}
export const ACTION: Mini[] = [trail, bars, floorMini, cave, chalk, melon, path, slope]
