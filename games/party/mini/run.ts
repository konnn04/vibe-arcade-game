/** Trò chạy nhảy trên sân, lái bằng cần gạt. */
import { clamp, msg, type Text } from '@arcade/sdk'
import { TEAM, TEAM_C, teams, teamOf, type Arena, type Mini, type Obj, type Pl } from '../core'

const { hypot, abs, min, max, atan2, sin, cos, PI, floor, round } = Math
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => hypot(a.x - b.x, a.z - b.z)
const near = <T extends { x: number; z: number }>(p: { x: number; z: number }, l: T[]) => l.reduce<T | undefined>((m, q) => (!m || d2(p, q) < d2(p, m) ? q : m), undefined)
/** Lao tới một đoạn ngắn, hồi sau cd giây. Trả về true đúng lúc vừa lao. */
function lunge(G: Arena, p: Pl, cd: number, v = 11) {
  if (p.out || p.st > 0 || !p.da || (p.v.cd ?? 0) > G.t) return false
  p.v.cd = G.t + cd; p.v.dash = G.t + 0.22; p.vx = sin(p.ry) * v; p.vz = cos(p.ry) * v; p.pose = 'jump'; G.sfx('swish', p); return true
}
const hit = (G: Arena, q: Pl, from: { x: number; z: number }, v: number, st = 0.6) => { const d = d2(q, from) || 1; q.vx = ((q.x - from.x) / d) * v; q.vz = ((q.z - from.z) / d) * v; q.st = st; q.x = q.x + q.vx * 0.05; G.sfx('hit', q); G.buzz(q, 60) }
const move = (G: Arena, p: Pl, dt: number, sp: number, hx = 9, hz = 5.6) => {
  if ((p.v.dash ?? 0) > G.t) { p.x = clamp(p.x + p.vx * dt, -hx, hx); p.z = clamp(p.z + p.vz * dt, -hz, hz); p.pose = 'jump'; return }
  G.walk(p, dt, sp, hx, hz)
}

export const lan: Mini = {
  id: 'lan', name: 'Múa Lân Giành Lộc', rule: 'Nhặt bao lộc. Bấm Vồ để lao vào làm bạn khác rơi lộc.', icon: 'stick', kind: 'ffa', time: 32, look: 'yard', medals: [8, 14, 20],
  setup(G) { G.ring(6, 4); G.d.next = 0 },
  step(G, dt) {
    G.d.next -= dt
    const L = G.o.filter((o) => o.k === 'env' || o.k === 'gold')
    if (G.d.next <= 0 && L.length < 4 + G.p.length / 2) { G.d.next = max(0.22, 0.8 - G.p.length * 0.06); G.add(G.r() < 0.12 ? 'gold' : 'env', G.range(-8, 8), G.range(-5, 5)) }
    for (const p of G.p) {
      lunge(G, p, 1.1); move(G, p, dt, 5.2)
      if ((p.v.dash ?? 0) > G.t) for (const q of G.p) if (q !== p && q.st <= 0 && d2(p, q) < 1.2) { hit(G, q, p, 9); const n = min(2, q.score); if (n) { G.gain(q, -n); for (let i = 0; i < n; i++) G.add('env', clamp(q.x + G.range(-2, 2), -8.6, 8.6), clamp(q.z + G.range(-2, 2), -5.4, 5.4)) } }
      p.st = max(0, p.st - dt)
      for (const o of [...G.o]) if ((o.k === 'env' || o.k === 'gold') && p.st <= 0 && d2(p, o) < 0.9) { G.del(o); G.gain(p, o.k === 'gold' ? 3 : 1); G.sfx('item', p); G.buzz(p, 20) }
    }
    G.apart()
  },
  pad: () => ({ ui: 'stick', a: 'Vồ' }),
  bot(G, p, dt) {
    if (!G.think(p, dt)) return
    const o = near(p, G.o); if (o) { p.ai.tx = o.x + G.err(); p.ai.ty = o.z + G.err() } G.steer(p)
    const q = near(p, G.p.filter((q) => q !== p && q.score > 2)); if (q && d2(p, q) < 2.4 && G.odds(0.1, 0.25, 0.45)) { p.ry = atan2(q.x - p.x, q.z - p.z); G.tapA(p) }
  },
}

export const soi: Mini = {
  id: 'soi', name: 'Sới Vật Làng', rule: 'Húc bạn khác văng khỏi sới. Sới càng lúc càng hẹp.', icon: 'stick', kind: 'ffa', time: 40, look: 'yard', medals: [14, 24, 36], cam: [15, 11, 0.5],
  setup(G) { G.ring(4.6); G.d.R = 6.4; G.add('ring', 0, 0, { s: 6.4, c: '#f4d9a0' }) },
  step(G, dt) {
    const R = (G.d.R = max(2.4, 6.4 - max(0, G.t - 5) * 0.11)); G.o[0].s = R
    for (const p of G.live()) {
      lunge(G, p, 0.9, 10); move(G, p, dt, 4.4, 12, 9); p.st = max(0, p.st - dt)
      if ((p.v.dash ?? 0) > G.t) for (const q of G.live()) if (q !== p && d2(p, q) < 1.25 && (q.v.safe ?? 0) < G.t) { q.v.safe = G.t + 0.4; q.v.by = p.id; hit(G, q, p, 13, 0.45) }
      if (q_out(p, R)) { G.kill(p); G.sfx('splat', p); const k = G.p.find((q) => q.id === p.v.by); if (k && !k.out) G.gain(k, 5) }
    }
    for (const p of G.p) if (p.out) { p.y = max(-2, p.y - dt * 5) }
    G.apart(1.05)
    for (const p of G.live()) p.score += dt
    if (G.live().length <= 1) G.over = true
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Bạn đã văng khỏi sới' } : { ui: 'stick', a: 'Húc' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.4, 0.24, 0.12])) return
    const q = near(p, G.live().filter((q) => q !== p)); if (!q) return
    const far = hypot(p.x, p.z) > G.d.R - 1.4
    p.ai.tx = far ? 0 : q.x + G.err(); p.ai.ty = far ? 0 : q.z + G.err(); G.steer(p, p.ai.tx, p.ai.ty, 0.1)
    if (!far && d2(p, q) < 2.2 && G.odds(0.3, 0.6, 0.85)) { p.ry = atan2(q.x - p.x, q.z - p.z); G.tapA(p) }
  },
}
const q_out = (p: Pl, R: number) => hypot(p.x, p.z) > R + 0.15

export const mua: Mini = {
  id: 'mua', name: 'Trú Mưa Rào', rule: 'Mưa đổ xuống thì phải ở dưới mái lá. Mỗi mái chỉ che một người.', icon: 'stick', kind: 'ffa', time: 40, look: 'field', medals: [2, 4, 6],
  setup(G) { G.ring(5.5, 4); G.d.phase = 0; G.d.till = 1.5; G.d.round = 0 },
  step(G, dt) {
    const d = G.d, L = G.live()
    if (G.t > d.till) {
      if (d.phase === 0) { d.phase = 1; d.round++; d.till = G.t + max(2.6, 4.6 - d.round * 0.28); G.o = []; const n = max(1, L.length - (d.round % 2 ? 1 : 2)); for (let i = 0; i < n; i++) { let x = 0, z = 0, k = 0; do { x = G.range(-7.5, 7.5); z = G.range(-4.6, 4.6) } while (k++ < 30 && G.o.some((o) => hypot(o.x - x, o.z - z) < 2.6)); G.add('roof', x, z, { s: 1.15 }) } G.note = 'Mây kéo tới, tìm mái lá!'; G.sfx('thunder') }
      else if (d.phase === 1) {
        d.phase = 2; d.till = G.t + 1.6; G.note = 'Mưa!'; G.sfx('splash')
        const dry = new Set<Pl>(); for (const o of G.o) { const q = near(o, L.filter((p) => !dry.has(p) && d2(p, o) < 1.3)); if (q) dry.add(q) }
        for (const p of L) if (!dry.has(p)) { p.v.wet = (p.v.wet ?? 0) + 1; p.pose = 'sad'; G.pop(p, 'Ướt!', '#7ac8ff'); G.buzz(p, 200); if (p.v.wet >= 2) G.kill(p) } else G.gain(p, 1)
      } else { d.phase = 0; d.till = G.t + 0.8; G.o = []; G.note = ''; if (G.live().length <= 1 && G.p.length > 1) G.over = true }
    }
    for (const p of G.p) { if (!p.out) { lunge(G, p, 1.6, 8); move(G, p, dt, 5.4); if ((p.v.dash ?? 0) > G.t) for (const q of G.live()) if (q !== p && d2(p, q) < 1.1 && q.st <= 0) hit(G, q, p, 9, 0.4) } p.st = max(0, p.st - dt); p.txt = p.v.wet ? '💧' : '' }
    G.apart()
    for (const o of G.o) o.c = d.phase === 2 ? '#7ac8ff' : ''
    d.rain = d.phase === 2
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Ướt hai lần rồi, ngồi nghỉ nhé' } : { ui: 'stick', a: 'Chen' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt)) return
    if (!G.o.length) { p.ai.tx = G.range(-4, 4); p.ai.ty = G.range(-3, 3); G.steer(p); return }
    // Chọn mái gần mà chưa ai đứng gần hơn mình
    const free = G.o.filter((o) => !G.live().some((q) => q !== p && d2(q, o) < min(1, d2(p, o) - 0.2))), o = near(p, free.length ? free : G.o)!
    G.steer(p, o.x + G.err(0.8), o.z + G.err(0.8), 0.25); if (d2(p, o) < 1.6 && G.live().some((q) => q !== p && d2(q, o) < 1) && G.odds(0.15, 0.3, 0.5)) G.tapA(p)
  },
}

export const chuot: Mini = {
  id: 'chuot', name: 'Đập Chuột Đồng', rule: 'Chạy tới hang rồi bấm Đập. Chuột vàng được ba điểm, nhím thì chớ.', icon: 'stick', kind: 'ffa', time: 30, look: 'field', medals: [8, 14, 20],
  setup(G) { G.ring(5, 3.5); G.d.holes = []; for (let i = 0; i < 12; i++) { const x = (i % 4) * 4.4 - 6.6 + G.range(-0.6, 0.6), z = floor(i / 4) * 3.4 - 3.4 + G.range(-0.4, 0.4); G.d.holes.push({ x, z }); G.add('hole', x, z) } G.d.next = 0.5 },
  step(G, dt) {
    G.d.next -= dt
    if (G.d.next <= 0) { G.d.next = max(0.2, 0.75 - G.p.length * 0.065); const free = G.d.holes.filter((h: any) => !G.o.some((o) => o.v !== undefined && o.x === h.x && o.z === h.z)); if (free.length) { const h: any = G.pickOf(free), u = G.r(); G.add(u < 0.16 ? 'hedgehog' : u < 0.27 ? 'goldmouse' : 'mouse', h.x, h.z, { v: G.range(1.1, 2.2) }) } }
    for (const o of [...G.o]) if (o.v !== undefined && (o.v -= dt) <= 0) G.del(o)
    for (const p of G.p) {
      p.st = max(0, p.st - dt); move(G, p, dt, 5.6)
      if (p.da && p.st <= 0 && (p.v.cd ?? 0) < G.t) {
        p.v.cd = G.t + 0.45; p.v.sw = G.t + 0.3; G.sfx('swish', p)
        const o = near(p, G.o.filter((o) => o.v !== undefined && d2(p, o) < 1.5)); if (o) { G.del(o); if (o.k === 'hedgehog') { G.gain(p, -2); p.st = 1; G.sfx('spin', p); G.buzz(p, 200) } else { G.gain(p, o.k === 'goldmouse' ? 3 : 1); G.sfx('hit', o as any); G.buzz(p, 40) } }
      }
      if ((p.v.sw ?? 0) > G.t) p.pose = 'smash'
    }
    G.apart()
  },
  pad: () => ({ ui: 'stick', a: 'Đập' }),
  bot(G, p, dt) {
    if (!G.think(p, dt, [0.6, 0.35, 0.2])) return
    const o = near(p, G.o.filter((o) => o.v !== undefined && (o.k !== 'hedgehog' || G.odds(0.3, 0.1, 0)))); if (!o) { p.in.x = p.in.y = 0; return }
    G.steer(p, o.x + G.err(0.7), o.z + G.err(0.7), 0.4); if (d2(p, o) < 1.4) G.tapA(p)
  },
}

const COLS = 12, ROWS = 8, CW = 1.5, CH = 1.4
export const ruong: Mini = {
  id: 'ruong', name: 'Cấy Lúa Giành Ruộng', rule: 'Đi tới đâu mạ màu bạn mọc tới đó. Bấm Tung để cấy cả một mảng.', icon: 'stick', kind: 'ffa', time: 30, look: 'field', medals: [12, 20, 28], cam: [17, 9, 0.6],
  setup(G) { G.ring(6, 4); G.d.cell = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) G.d.cell.push(G.add('tile', (i - (COLS - 1) / 2) * CW, (j - (ROWS - 1) / 2) * CH, { s: 1, c: '' })); G.d.own = Array(COLS * ROWS).fill('') },
  step(G, dt) {
    const paint = (p: Pl, x: number, z: number) => { const i = floor(x / CW + COLS / 2), j = floor(z / CH + ROWS / 2); if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return; const k = j * COLS + i; if (G.d.own[k] !== p.id) { G.d.own[k] = p.id; G.d.cell[k].c = p.color } }
    for (const p of G.p) {
      move(G, p, dt, 5, 8.9, 5.5); p.st = max(0, p.st - dt); paint(p, p.x, p.z)
      if (p.da && (p.v.cd ?? 0) < G.t) { p.v.cd = G.t + 3.5; p.v.sw = G.t + 0.35; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) paint(p, p.x + a * CW, p.z + b * CH); G.sfx('splash', p); G.buzz(p) }
      if ((p.v.sw ?? 0) > G.t) p.pose = 'jump'
      p.txt = (p.v.cd ?? 0) < G.t ? '✦' : ''
    }
    G.apart(); for (const p of G.p) p.score = 0; for (const id of G.d.own) { const p = G.p.find((q) => q.id === id); if (p) p.score++ }
  },
  pad: (G, p) => ({ ui: 'stick', a: (p.v.cd ?? 0) < G.t ? 'Tung' : '...' }),
  bot(G, p, dt) {
    if (!G.think(p, dt, [0.9, 0.5, 0.3])) return
    let best = -1e9; for (let k = 0; k < [6, 14, 30][G.lvl]; k++) { const c = G.int(0, COLS * ROWS - 1); if (G.d.own[c] === p.id) continue; const o: Obj = G.d.cell[c], v = -d2(p, o) + (G.d.own[c] ? 2 : 0); if (v > best) { best = v; p.ai.tx = o.x; p.ai.ty = o.z } }
    G.steer(p); if (G.odds(0.1, 0.25, 0.4)) G.tapA(p)
  },
}

export const de: Mini = {
  id: 'de', name: 'Bịt Mắt Bắt Dê', rule: 'Người bịt mắt nhìn điện thoại mà bắt dê. Dê đừng để bị tóm.', icon: 'eye', kind: 'one', time: 35, look: 'yard', medals: [20, 30, 35],
  setup(G) {
    const humans = G.p.filter((p) => !G.isBot(p)), boss = G.pickOf(humans.length ? humans : G.p); G.d.boss = boss.id; G.ring(7, 4.8); boss.x = 0; boss.z = 0; boss.car = 'blind'
    for (const p of G.p) p.tm = p === boss ? 1 : 0; G.d.ts = [1, 0]; G.d.beat = 0
  },
  step(G, dt) {
    const boss = G.p.find((p) => p.id === G.d.boss)!, goats = G.live().filter((p) => p !== boss), n = G.p.length - 1
    lunge(G, boss, 2.2, 12); move(G, boss, dt, G.t < 1.5 ? 0 : 3.6 + min(2, n * 0.3))
    for (const p of goats) { move(G, p, dt, 3.9); p.st = max(0, p.st - dt); if (G.t > 1.5 && d2(p, boss) < 1.05) { G.kill(p); G.gain(boss, 10); G.sfx('ok', p); G.pop(p, 'Bắt được!') } else p.score += dt }
    for (const p of goats) p.txt = (G.t + p.slot * 0.7) % 3.2 < 0.5 ? 'Be he!' : ''
    boss.txt = '🙈'
    // Càng gần dê điện thoại người bắt càng rung mau
    G.d.beat -= dt; const q = near(boss, goats.filter((p) => !p.out)); if (q && G.d.beat <= 0) { const k = d2(boss, q); G.d.beat = clamp(k * 0.14, 0.18, 1.3); G.buzz(boss, 25) }
    if (!G.live().some((p) => p !== boss)) { G.over = true; G.d.ts = [0, 1] } else if (G.left <= dt) G.d.ts = [1, 0]
  },
  pad(G, p) {
    if (p.id !== G.d.boss) return p.out ? { ui: 'wait', hint: 'Bị tóm rồi!' } : { ui: 'stick', hint: 'Bạn là dê: tránh xa người bịt mắt' }
    const q = near(p, G.live().filter((q) => q !== p)), show = G.t % 1.1 < 0.45
    return { ui: 'stick', a: 'Chộp', hint: 'Đừng nhìn TV! Theo mũi tên và nhịp rung', draw: q && show ? [{ x: 0.5 + ((q.x - p.x) / (d2(p, q) || 1)) * 0.3, y: 0.5 + ((q.z - p.z) / (d2(p, q) || 1)) * 0.3, k: 'dot', s: clamp(0.09 - d2(p, q) * 0.006, 0.025, 0.08), c: '#ffd23f' }] : [] }
  },
  bot(G, p, dt) {
    if (!G.think(p, dt)) return
    const boss = G.p.find((q) => q.id === G.d.boss)!
    if (p === boss) { const q = near(p, G.live().filter((q) => q !== p)); if (q) { G.steer(p, q.x + G.err(2), q.z + G.err(2), 0); if (d2(p, q) < 2 && G.odds(0.1, 0.3, 0.6)) G.tapA(p) } return }
    if (d2(p, boss) > 5.5) { p.in.x = p.in.y = 0; return }
    let best = -1e9; for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2, x = p.x + sin(a) * 3, z = p.z + cos(a) * 3, v = hypot(x - boss.x, z - boss.z) - max(0, abs(x) - 8) * 4 - max(0, abs(z) - 5) * 4 + G.err(1.5); if (v > best) { best = v; p.ai.tx = x; p.ai.ty = z } } G.steer(p)
  },
}

export const rong: Mini = {
  id: 'rong', name: 'Né Lửa Rồng', rule: 'Vạch đỏ hiện đâu thì tránh đó. Bấm Nhảy đúng lúc để qua lửa.', icon: 'stick', kind: 'ffa', time: 36, look: 'night', medals: [14, 24, 34],
  setup(G) { G.ring(5, 3.5); G.d.next = 1 },
  step(G, dt) {
    G.d.next -= dt
    if (G.d.next <= 0) {
      G.d.next = max(0.42, 1.35 - G.t * 0.03)
      for (let n = G.t > 14 ? 2 : 1; n > 0; n--) {
      const row = G.r() < 0.5, aim = G.pickOf(G.live().length ? G.live() : G.p), at = G.r() < 0.55 ? (row ? aim.z : aim.x) : row ? G.range(-4.5, 4.5) : G.range(-8, 8)
      G.add(row ? 'lineh' : 'linev', row ? 0 : at, row ? at : 0, { v: 1.1, c: 'warn' })
      }
    }
    for (const o of [...G.o]) {
      o.v! -= dt
      if (o.c === 'warn' && o.v! <= 0) {
        o.c = 'fire'; o.v = 0.45; G.sfx('flame')
        for (const p of G.live()) if (abs(o.k === 'lineh' ? p.z - o.z : p.x - o.x) < 0.85 && (p.v.air ?? 0) < G.t && (p.v.safe ?? 0) < G.t) { p.v.hp = (p.v.hp ?? 3) - 1; p.v.safe = G.t + 1; p.st = 0.5; G.pop(p, '-1', '#ff6a5a'); G.sfx('hurt', p); G.buzz(p, 150); if (p.v.hp <= 0) G.kill(p) }
      } else if (o.v! <= 0) G.del(o)
    }
    for (const p of G.p) {
      if (p.da && !p.out && (p.v.cd ?? 0) < G.t) { p.v.cd = G.t + 1; p.v.air = G.t + 0.55; G.sfx('jump', p) }
      move(G, p, dt, 5); p.st = max(0, p.st - dt); const k = (p.v.air ?? 0) - G.t; p.y = k > 0 ? sin((k / 0.55) * PI) * 1.6 : 0; if (k > 0) p.pose = 'jump'
      if (!p.out) { p.score += dt; p.txt = '♥'.repeat(p.v.hp ?? 3) }
    }
    G.apart()
    if (G.live().length <= 1 && G.p.length > 1) G.over = true
  },
  pad: (_, p) => (p.out ? { ui: 'wait', hint: 'Cháy sém rồi!' } : { ui: 'stick', a: 'Nhảy' }),
  bot(G, p, dt) {
    if (p.out || !G.think(p, dt, [0.45, 0.25, 0.12])) return
    const bad = G.o.find((o) => o.c === 'warn' && abs(o.k === 'lineh' ? p.z - o.z : p.x - o.x) < 1.1)
    if (bad) {
      const h = bad.k === 'lineh', s = (h ? p.z - bad.z : p.x - bad.x) >= 0 ? 1 : -1
      p.ai.tx = h ? p.x : bad.x + s * 1.8; p.ai.ty = h ? bad.z + s * 1.8 : p.z
      if (bad.v! < 0.3 && G.odds(0.3, 0.6, 0.92)) G.tapA(p)
    } else if (G.r() < 0.3) { p.ai.tx = G.range(-6, 6); p.ai.ty = G.range(-4, 4) }
    G.steer(p)
  },
}

export const co: Mini = {
  id: 'co', name: 'Cướp Cờ', rule: 'Trọng tài gọi số của bạn thì lao ra cướp khăn mang về, đừng để bị chạm.', icon: 'stick', kind: 'team', time: 45, look: 'yard', medals: [1, 2, 3],
  setup(G) {
    teams(G); for (let t = 0; t < 2; t++) teamOf(G, t).forEach((p, i, l) => { p.x = t ? 7.6 : -7.6; p.z = (i - (l.length - 1) / 2) * 2.2; p.ry = t ? -PI / 2 : PI / 2; p.v.home = p.z; p.v.no = [] })
    const n = max(teamOf(G, 0).length, teamOf(G, 1).length); G.d.n = n
    for (let t = 0; t < 2; t++) { const l = teamOf(G, t); for (let k = 0; k < n; k++) l[k % l.length].v.no.push(k + 1) }
    G.d.flag = G.add('flag', 0, 0, { c: '#ffd23f' }); G.add('zone', -7.6, 0, { c: TEAM_C[0], s: 1 }); G.add('zone', 7.6, 0, { c: TEAM_C[1], s: 1 })
    G.d.call = 0; G.d.till = 1.5; G.d.ts = [0, 0]; G.d.order = []
  },
  step(G, dt) {
    const d = G.d, f: Obj = d.flag
    const reset = (why: Text, win: number) => { if (win >= 0) { d.ts[win]++; for (const p of teamOf(G, win)) p.score = d.ts[win] } G.note = why; d.call = 0; d.till = G.t + 1.8; f.x = f.z = 0; for (const p of G.p) p.car = '' }
    if (!d.call) {
      for (const p of G.p) { const x = p.tm ? 7.6 : -7.6; p.pose = d2(p, { x, z: p.v.home }) > 0.3 ? 'run' : 'idle'; p.x += clamp(x - p.x, -dt * 7, dt * 7); p.z += clamp(p.v.home - p.z, -dt * 7, dt * 7); p.vx = p.vz = 0; p.ry = p.tm ? -PI / 2 : PI / 2 }
      if (G.t > d.till) { if (!d.order.length) d.order = G.shuffle([...Array(d.n)].map((_, i) => i + 1)); d.call = d.order.pop(); d.till = G.t + 9; G.note = msg('Số {0}!', d.call); G.big = String(d.call); d.bigTill = G.t + 1.6; G.sfx('bell') }
      return
    }
    if (G.t > d.bigTill) G.big = ''
    for (const p of G.p) {
      if (!p.v.no.includes(d.call)) { p.pose = 'idle'; continue }
      p.st = max(0, p.st - dt); G.walk(p, dt, p.car ? 4.3 : 5, 8.8, 5.6)
      if (!p.car && p.st <= 0 && !G.p.some((q) => q.car) && d2(p, f) < 1) { p.car = 'flag'; G.sfx('pickup', p); G.buzz(p, 60) }
      if (p.car) {
        f.x = p.x; f.z = p.z
        if (p.tm ? p.x > 6.6 : p.x < -6.6) { reset(msg('{0} ghi điểm!', TEAM[p.tm]), p.tm); G.sfx('win'); return }
        if (G.p.some((q) => q.tm !== p.tm && q.v.no.includes(d.call) && d2(p, q) < 0.95)) { reset(msg('{0} chặn được!', TEAM[1 - p.tm]), 1 - p.tm); G.sfx('hit', p); return }
      }
    }
    G.apart(0.8)
    if (G.t > d.till) reset('Hết giờ lượt này', -1)
    if (max(d.ts[0], d.ts[1]) >= 3) G.over = true
  },
  pad(G, p) { return { ui: 'stick', big: msg('Số {0}', p.v.no.join(', ')), hint: G.d.call && p.v.no.includes(G.d.call) ? 'Tới lượt bạn, chạy!' : 'Chờ gọi đúng số của bạn', a: undefined } },
  bot(G, p, dt) {
    if (!G.d.call || !p.v.no.includes(G.d.call)) { p.in.x = p.in.y = 0; return }
    if (!G.think(p, dt, [0.5, 0.28, 0.14])) return
    const foe = G.p.find((q) => q.tm !== p.tm && q.v.no.includes(G.d.call)), f: Obj = G.d.flag
    if (p.car) G.steer(p, p.tm ? 8 : -8, p.z + (foe ? clamp(p.z - foe.z, -3, 3) : 0))
    else if (foe?.car) G.steer(p, foe.x + (foe.tm ? 1 : -1) * 0.8 + G.err(), foe.z + G.err(), 0)
    // Khôn thì chờ đối phương cầm khăn rồi mới chạm, không vội lao vào
    else if (foe && G.lvl > 0 && d2(foe, f) < d2(p, f) - 0.5) G.steer(p, f.x + (p.tm ? 2 : -2), f.z, 0.3)
    else G.steer(p, f.x, f.z, 0)
  },
}

export const kieu: Mini = {
  id: 'kieu', name: 'Khiêng Kiệu Rước', rule: 'Cả nhà cùng gạt cần khiêng kiệu. Chỉ người dẫn đường thấy hố trên điện thoại.', icon: 'stick', kind: 'coop', time: 40, look: 'field', medals: [2, 4, 6],
  setup(G) {
    G.d.k = G.add('palanquin', -7, 0); G.d.pits = []; for (let i = 0; i < 16; i++) { const h = { x: G.range(-5.5, 6.5), z: G.range(-4.8, 4.8) }; if (!G.d.pits.some((q: any) => d2(q, h) < 3.1)) G.d.pits.push(h) }
    G.d.goal = G.add('lantern', 7, G.range(-3, 3), { s: 1.6 }); G.d.got = 0; G.d.guide = 0; G.d.till = 8; G.d.safe = 0
  },
  step(G, dt) {
    const d = G.d, k: Obj = d.k
    let mx = 0, mz = 0; for (const p of G.p) { mx += p.in.x; mz += p.in.y }
    const m = hypot(mx, mz), sp = min(1, m / max(1, G.p.length * 0.7)) * 3.2; if (m > 0.05) { k.x = clamp(k.x + (mx / m) * sp * dt, -8, 8); k.z = clamp(k.z + (mz / m) * sp * dt, -5.2, 5.2); k.r = atan2(mx, mz) }
    G.p.forEach((p, i) => { const a = (i / G.p.length) * PI * 2; p.x = k.x + cos(a) * 1.5; p.z = k.z + sin(a) * 1.3; p.ry = k.r; p.pose = m > 0.05 ? 'run' : 'idle'; p.txt = i === d.guide ? '👁' : '' })
    if (G.t > d.till) { d.till = G.t + 8; d.guide = (d.guide + 1) % G.p.length; G.buzz(G.p[d.guide], [40, 40, 40]) }
    if (G.t > d.safe && d.pits.some((h: any) => d2(h, k) < 0.9)) { d.safe = G.t + 2; const h = d.pits.find((h: any) => d2(h, k) < 0.9); G.add('pit', h.x, h.z); G.note = 'Sụp hố! Lùi về'; G.sfx('down'); k.x = max(-7.5, k.x - 3.5); for (const p of G.p) G.buzz(p, 200) }
    if (d2(k, d.goal) < 1.2) { d.got++; for (const p of G.p) G.gain(p, 1); G.sfx('win'); G.note = msg('Tới trạm {0}!', d.got); d.goal.x = d.goal.x > 0 ? -7 : 7; d.goal.z = G.range(-4, 4); G.o = G.o.filter((o) => o.k !== 'pit') }
    d.win = d.got >= 3
  },
  pad(G, p) {
    const i = G.p.indexOf(p), lead = i === G.d.guide, at = (q: { x: number; z: number }) => ({ x: 0.5 + q.x / 18, y: 0.5 + q.z / 13 })
    return { ui: 'stick', hint: lead ? 'Bạn dẫn đường: hô cho mọi người né hố' : 'Nghe người dẫn đường mà đi', draw: lead ? [...G.d.pits.map((h: any) => ({ ...at(h), k: 'dot' as const, s: 0.035, c: '#ff5a4a' })), { ...at(G.d.goal), k: 'ring' as const, s: 0.06, c: '#ffd23f' }, { ...at(G.d.k), k: 'dot' as const, s: 0.05, c: '#ffffff' }] : [] }
  },
  bot(G, p, dt) {
    if (!G.think(p, dt)) return
    const k: Obj = G.d.k, g: Obj = G.d.goal
    // Thử 24 hướng, chọn hướng gần đích nhất mà không lao vào hố
    let best = -1e9, bx = 0, bz = 0
    for (let a = 0; a < 24; a++) { const x = cos((a / 24) * PI * 2), z = sin((a / 24) * PI * 2); let v = -d2({ x: k.x + x * 1.6, z: k.z + z * 1.6 }, g) - (abs(k.x + x * 1.6) > 8 || abs(k.z + z * 1.6) > 5.2 ? 3 : 0); for (const s of [0.6, 1.2, 1.8]) if (G.d.pits.some((h: any) => d2(h, { x: k.x + x * s, z: k.z + z * s }) < 1.15)) v -= 6 - s * 2; if (v > best) { best = v; bx = x; bz = z } }
    p.in.x = bx + G.err(0.5); p.in.y = bz + G.err(0.5)
  },
}

export const nieu: Mini = {
  id: 'nieu', name: 'Đập Niêu', rule: 'Nhớ chỗ treo niêu, tắt đèn rồi mò tới mà đập.', icon: 'eye', kind: 'ffa', time: 40, look: 'yard', medals: [2, 4, 6],
  setup(G) { G.line(5, 2.2, PI); G.d.phase = 0; G.d.till = 0; G.d.pots = [] },
  step(G, dt) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase !== 1) { d.phase = 1; d.till = G.t + 3; d.pots = []; G.o = []; for (let i = 0; i < max(3, G.p.length); i++) { let x = 0, z = 0, k = 0; do { x = G.range(-7.5, 7.5); z = G.range(-4.5, 2.5) } while (k++ < 30 && d.pots.some((q: any) => hypot(q.x - x, q.z - z) < 2.4)); const h = { x, z, gold: G.r() < 0.2 }; d.pots.push(h); G.add('pot', x, z, { c: h.gold ? '#ffd23f' : '' }) } G.note = 'Nhớ chỗ niêu!'; for (const p of G.p) { p.v.hit = 0 } }
      else { d.phase = 2; d.till = G.t + 7; G.o = []; G.note = 'Tắt đèn! Mò tới mà đập'; G.sfx('shield') }
    }
    for (const p of G.p) {
      p.st = max(0, p.st - dt); G.walk(p, dt, d.phase === 2 ? 3.6 : 0, 8.6, 5.4)
      p.car = d.phase === 2 ? 'blind' : ''
      if (d.phase === 2 && p.da && p.st <= 0 && p.v.hit < 2) {
        p.v.hit++; p.v.sw = G.t + 0.35; const i = d.pots.findIndex((q: any) => d2(p, q) < 1.25)
        if (i >= 0) { const q = d.pots.splice(i, 1)[0]; G.add('shard', q.x, q.z, { c: q.gold ? '#ffd23f' : '' }); G.gain(p, q.gold ? 3 : 1); G.sfx('brick', p); G.buzz(p, 120) } else { G.sfx('swish', p); G.pop(p, 'Hụt!', '#ff9a8a') }
      }
      if ((p.v.sw ?? 0) > G.t) p.pose = 'smash'
    }
    d.dark = d.phase === 2
    G.apart()
  },
  pad: (G, p) => ({ ui: 'stick', a: 'Đập', hint: G.d.phase === 2 ? msg('Còn {0} gậy', 2 - (p.v.hit ?? 0)) : 'Nhớ kỹ chỗ niêu trên TV' }),
  bot(G, p, dt) {
    if (G.d.phase !== 2 || p.v.hit >= 2) { p.in.x = p.in.y = 0; return }
    if (!G.think(p, dt)) return
    if (p.ai.n !== floor(G.d.till)) { p.ai.n = floor(G.d.till); const q = near(p, G.d.pots.filter(() => G.r() < 0.6)) ?? G.pickOf(G.d.pots) as any; if (q) { p.ai.tx = (q as any).x + G.err(2.4); p.ai.ty = (q as any).z + G.err(2.4) } }
    G.steer(p); if (hypot(p.x - p.ai.tx, p.z - p.ai.ty) < 0.5) { G.tapA(p); p.ai.tx += G.err(2) }
  },
}

export const noi: Mini = {
  id: 'noibanh', name: 'Nồi Bánh Chưng', rule: 'Ôm củi và nước về nồi. Lửa và nước đều phải đủ thì bánh mới chín.', icon: 'stick', kind: 'coop', time: 40, look: 'night', medals: [4, 7, 10],
  setup(G) { G.ring(4, 3); G.add('wood', -7.8, -3); G.add('well', 7.8, 3); G.add('cauldron', 0, 0, { s: 1.3 }); G.d.fire = 0.7; G.d.water = 0.7; G.d.cook = 0 },
  step(G, dt) {
    const d = G.d, n = G.p.length, drain = 0.02 + n * 0.008
    d.fire = max(0, d.fire - dt * drain); d.water = max(0, d.water - dt * (drain * (0.6 + d.fire * 0.6)))
    if (d.fire > 0.25 && d.water > 0.25) d.cook += dt * (0.02 + min(d.fire, d.water) * 0.022)
    for (const p of G.p) {
      p.st = max(0, p.st - dt); G.walk(p, dt, p.car ? 4 : 5.4, 8.8, 5.4)
      if (!p.car) { if (hypot(p.x + 7.8, p.z + 3) < 1.6) { p.car = 'wood'; G.sfx('wood', p) } else if (hypot(p.x - 7.8, p.z - 3) < 1.6) { p.car = 'water'; G.sfx('splash', p) } }
      else if (hypot(p.x, p.z) < 2.1) { if (p.car === 'wood') { d.fire = min(1, d.fire + 0.16); G.sfx('flame', p) } else { d.water = min(1, d.water + 0.16); G.sfx('splash', p) } p.car = ''; G.gain(p, 1) }
      const R = hypot(p.x, p.z); if (R < 1.5) { p.x *= 1.5 / (R || 1); p.z *= 1.5 / (R || 1) }
    }
    G.apart()
    G.note = msg('Bánh chín {0}%', min(100, round(d.cook * 100))); d.bars = [['Lửa', d.fire, '#ff7a2a'], ['Nước', d.water, '#4ab0ff'], ['Bánh', d.cook, '#7ac04a']]
    d.win = d.cook >= 0.55; if (d.cook >= 1) G.over = true
  },
  pad: (_, p) => ({ ui: 'stick', hint: p.car === 'wood' ? 'Đang ôm củi, về nồi!' : p.car === 'water' ? 'Đang gánh nước, về nồi!' : 'Lấy củi bên trái, nước bên phải' }),
  bot(G, p, dt) {
    if (!G.think(p, dt)) return
    if (p.car) { G.steer(p, G.err(), G.err(), 1.6); return }
    const want = G.d.fire - (p.slot % 2 ? 0.1 : -0.1) < G.d.water ? [-7.8, -3] : [7.8, 3]; G.steer(p, want[0] + G.err(2), want[1] + G.err(2), 0.5)
  },
}
export const RUN: Mini[] = [lan, soi, mua, chuot, ruong, de, rong, co, kieu, nieu, noi]
