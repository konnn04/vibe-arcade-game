/** Trò vẽ, vuốt, kéo, rọi đèn, đếm và nhớ. */
import { clamp, msg } from '@arcade/sdk'
import type { Dot, Mini, Obj, Pl } from '../core'
import { LAG, lane } from './beat'

const { abs, min, max, sin, cos, PI, floor, round, hypot, atan2 } = Math
type P2 = [number, number]
/** Nét khuôn: nối các đỉnh rồi rải đều n điểm. */
function sample(poly: P2[], n: number): P2[] {
  const len = poly.map((p, i) => hypot(poly[(i + 1) % poly.length][0] - p[0], poly[(i + 1) % poly.length][1] - p[1])), all = len.reduce((a, b) => a + b, 0), out: P2[] = []
  for (let k = 0; k < n; k++) { let d = (k / n) * all, i = 0; while (d > len[i]) d -= len[i++]; const a = poly[i], b = poly[(i + 1) % poly.length], u = d / len[i]; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]) }
  return out
}
const star = (n: number, R: number, r: number): P2[] => [...Array(n * 2)].map((_, i) => { const a = (i / (n * 2)) * PI * 2 - PI / 2, q = i % 2 ? r : R; return [0.5 + cos(a) * q, 0.52 + sin(a) * q] })
export const SHAPES: { name: string; pts: P2[] }[] = [
  { name: 'Ông sao', pts: sample(star(5, 0.4, 0.17), 30) },
  { name: 'Con cá', pts: sample([[0.15, 0.5], [0.35, 0.25], [0.65, 0.33], [0.85, 0.2], [0.82, 0.5], [0.85, 0.8], [0.65, 0.67], [0.35, 0.75]], 30) },
  { name: 'Bông sen', pts: sample(star(8, 0.38, 0.25), 36) },
  { name: 'Quả bầu', pts: sample([[0.45, 0.12], [0.58, 0.14], [0.56, 0.3], [0.66, 0.42], [0.58, 0.5], [0.78, 0.66], [0.7, 0.85], [0.5, 0.9], [0.3, 0.85], [0.22, 0.66], [0.42, 0.5], [0.34, 0.42], [0.44, 0.3]], 34) },
  { name: 'Đèn lồng', pts: sample([[0.38, 0.12], [0.62, 0.12], [0.62, 0.22], [0.84, 0.4], [0.84, 0.65], [0.62, 0.8], [0.62, 0.9], [0.38, 0.9], [0.38, 0.8], [0.16, 0.65], [0.16, 0.4], [0.38, 0.22]], 34) },
]
const pointer = (p: Pl) => p.in.d

export const tohe: Mini = {
  id: 'tohe', name: 'Nặn Tò He', rule: 'Tô ngón tay theo nét khuôn trên điện thoại. Chệch ra ngoài là méo.', icon: 'trace', kind: 'ffa', time: 30, look: 'yard', medals: [80, 140, 210],
  setup(G) { G.line(1.8, 2.4, 0); G.d.order = G.shuffle(SHAPES.map((_, i) => i)); for (const p of G.p) { p.v.n = 0; p.v.done = []; p.v.o = G.add('tohe', p.x, 3, { c: p.color }); p.v.o.s = 0.2 } },
  step(G) {
    for (const p of G.p) {
      const v = p.v, sh = SHAPES[G.d.order[v.n % SHAPES.length]].pts, [x, y, down] = pointer(p)
      if (down) {
        // Nội suy giữa hai gói tin để vuốt nhanh không sót điểm
        const [px, py] = v.last ?? [x, y], steps = max(1, Math.ceil(hypot(x - px, y - py) / 0.03))
        for (let k = 1; k <= steps; k++) {
          const qx = px + ((x - px) * k) / steps, qy = py + ((y - py) * k) / steps; let close = 9
          sh.forEach((q, i) => { const d = hypot(q[0] - qx, q[1] - qy); close = min(close, d); if (d < 0.075 && !v.done[i]) { v.done[i] = 1; p.score++ } })
          if (close > 0.13 && hypot(x - px, y - py) > 0.004) { v.off = (v.off ?? 0) + 1; if (v.off > 6) { v.off = 0; p.score = max(0, p.score - 1); p.txt = 'Méo!'; v.bad = G.t + 0.5 } }
        }
        v.last = [x, y]
      } else v.last = null
      const k = v.done.filter(Boolean).length / sh.length; v.o.s = 0.3 + k; v.o.t = `${round(k * 100)}%`
      if ((v.bad ?? 0) < G.t) p.txt = ''
      p.pose = down ? 'jab' : 'idle'
      if (k >= 0.92) { v.n++; v.done = []; v.last = null; p.score += 8; G.pop(p, 'Đẹp!'); G.sfx('ok', p); G.buzz(p, 80) }
    }
  },
  pad(G, p) {
    const s = SHAPES[G.d.order[p.v.n % SHAPES.length]]
    return { ui: 'drag', hint: msg('Tô theo khuôn: {0}', s.name), draw: s.pts.map((q, i): Dot => ({ x: q[0], y: q[1], k: 'dot', s: 0.028, c: p.v.done[i] ? p.color : '#8a7a9a' })) }
  },
  bot(G, p, dt) {
    const sh = SHAPES[G.d.order[p.v.n % SHAPES.length]].pts; if (p.ai.n !== p.v.n) { p.ai.n = p.v.n; p.ai.m = 0; p.ai.t = 0.8 }
    if ((p.ai.t -= dt) > 0) return
    p.ai.m += dt * [3, 4.5, 6.5][G.lvl]; const i = floor(p.ai.m) % sh.length, a = sh[i], b = sh[(i + 1) % sh.length], u = p.ai.m % 1
    p.in.d = [a[0] + (b[0] - a[0]) * u + G.err(0.05), a[1] + (b[1] - a[1]) * u + G.err(0.05), 1]
  },
}

const ARROW = ['↑', '→', '↓', '←']
export const tre: Mini = {
  id: 'tre', name: 'Chém Tre', rule: 'Vuốt theo mũi tên trên TV. Mũi tên đỏ thì vuốt ngược lại.', icon: 'swipe', kind: 'ffa', time: 32, look: 'field', medals: [14, 24, 32],
  setup(G) { G.line(1.5, 2.3, 0); for (const p of G.p) G.add('bamboo', p.x, 0); G.d.till = 1.2; G.d.on = false; G.d.round = 0 },
  step(G) {
    const d = G.d
    if (!d.on && G.t >= d.till) { d.on = true; d.round++; d.dir = G.int(0, 3); d.rev = d.round > 3 && G.r() < 0.3; d.till = G.t + max(1.2, 2.4 - d.round * 0.07); d.first = 0; for (const p of G.p) p.v.ans = false; G.big = ARROW[d.dir]; d.red = d.rev; G.sfx('tick') }
    else if (d.on && (G.t >= d.till + LAG || G.p.every((p) => p.v.ans))) { d.on = false; d.till = G.t + 0.55; G.big = '' }
    const want = d.rev ? (d.dir + 2) % 4 : d.dir
    for (const p of G.p) {
      if (d.on && p.sw >= 0 && !p.v.ans) {
        p.v.ans = true
        if (p.sw === want) { const n = d.first < max(1, floor(G.p.length / 3)) ? 2 : 1; d.first++; G.gain(p, n); p.v.sw = G.t + 0.35; G.sfx('slash', p); p.txt = '' } else { p.score = max(0, p.score - 1); p.txt = 'Sai!'; G.sfx('glass', p); G.buzz(p, 200) }
      }
      p.pose = (p.v.sw ?? 0) > G.t ? 'smash' : p.txt ? 'sad' : 'idle'
    }
    for (const o of G.o) if (o.k === 'bamboo') { const p = G.p.find((q) => q.x === o.x); o.r = (p?.v.sw ?? 0) > G.t ? 0.6 : 0 }
  },
  pad: (G, p) => ({ ui: 'swipe', hint: p.v.ans ? 'Đã chém, chờ nhịp sau' : 'Vuốt theo mũi tên trên TV', big: '' }),
  bot(G, p, dt) { const d = G.d; if (!d.on) return; if (p.ai.n !== d.round) { p.ai.n = d.round; p.ai.t = [0.95, 0.65, 0.45][G.lvl] + G.err(0.3) } if (p.v.ans) return; if ((p.ai.t -= dt) <= 0) { const want = d.rev ? (d.dir + 2) % 4 : d.dir; G.swipe(p, G.odds(0.8, 0.9, 0.97) ? want : (want + 2) % 4) } },
}

export const con: Mini = {
  id: 'con', name: 'Ném Còn', rule: 'Kéo ngón tay xuống để lấy đà rồi thả. Còn lọt vòng trên cây nêu là ăn.', icon: 'drag', kind: 'ffa', time: 30, look: 'field', medals: [3, 6, 9], cam: [8.5, 18, -1.5],
  setup(G) { G.line(4.5, 2.2, PI); G.d.ring = G.add('conring', 0, -2); G.d.ring.y = 5 },
  step(G, dt) {
    const d = G.d, amp = min(5, 1 + G.t * 0.14); d.ring.x = sin(G.t * (0.8 + G.t * 0.012)) * amp; d.ring.y = 5 + sin(G.t * 1.9) * min(1, G.t * 0.04)
    for (const p of G.p) {
      const [x, y, down] = pointer(p), v = p.v
      if (down) { v.from ??= [x, y]; v.pull = [x - v.from[0], y - v.from[1]] }
      else if (v.from) {
        const [dx, dy] = v.pull ?? [0, 0]; v.from = null
        if (dy > 0.08 && (v.cd ?? 0) < G.t) { v.cd = G.t + 1.3; const o = G.add('conball', p.x, p.z, { c: p.color }); o.y = 1.4; o.v = 0; (d.fly ??= []).push({ o, p, x0: p.x, aim: p.x - clamp(dx * 22, -11, 11), pow: clamp(dy / 0.4, 0.1, 1.3), t: 0, done: false }); G.sfx('swish', p); v.sw = G.t + 0.3 }
      }
      p.pose = (v.sw ?? 0) > G.t ? 'throwIt' : v.from ? 'crouch' : 'idle'
      p.car = (v.cd ?? 0) < G.t ? 'ball' : ''
    }
    for (const f of [...(d.fly ?? [])]) {
      f.t += dt / 1.1; const k = f.t, o: Obj = f.o
      // Lực đúng 0.75 thì quả còn đi ngang tầm vòng đúng lúc tới cây nêu
      o.x = f.x0 + (f.aim - f.x0) * k; o.z = 4.5 - 6.5 * k; o.y = 1.4 + (f.pow * 4.8 - 0) * k + sin(min(1, k) * PI) * 2.2
      if (!f.done && k >= 1) { f.done = true; const off = hypot(o.x - d.ring.x, o.y - d.ring.y); if (off < 1.15) { G.gain(f.p, off < 0.55 ? 2 : 1); G.sfx(off < 0.55 ? 'win' : 'ok', o); G.buzz(f.p, 80) } else G.pop(o, f.pow < 0.65 ? 'Non tay!' : f.pow > 0.85 ? 'Quá tay!' : 'Lệch!', '#ffffff') }
      if (k > 1.5) { G.del(o); d.fly.splice(d.fly.indexOf(f), 1) }
    }
  },
  pad: (G, p) => ({ ui: 'drag', hint: 'Kéo xuống lấy đà, lệch trái thì còn bay sang phải. Thả tay để ném', big: (p.v.cd ?? 0) > G.t ? '...' : '', meter: p.v.from ? clamp((p.v.pull?.[1] ?? 0) / 0.52, 0, 1) : 0, zone: [0.52, 0.64], draw: p.v.from ? [{ x: p.v.from[0], y: p.v.from[1], k: 'line', x2: p.in.d[0], y2: p.in.d[1], c: p.color }] : [{ x: 0.5, y: 0.2, k: 'dot', c: p.color, s: 0.08 }, { x: 0.5, y: 0.55, k: 'text', t: '↓', c: '#b8402e', s: 0.32 }] }),
  bot(G, p, dt) {
    if ((p.v.cd ?? 0) > G.t) return
    if (!p.ai.m) { p.ai.m = 1; p.in.d = [0.5, 0.3, 1]; p.ai.t = [1.1, 0.7, 0.45][G.lvl]; const ahead = G.t + p.ai.t + 1.1, rx = sin(ahead * (0.8 + ahead * 0.012)) * min(5, 1 + ahead * 0.14), ry = 5 + sin(ahead * 1.9) * min(1, ahead * 0.04); p.ai.tx = clamp((p.x - rx) / 22 + G.err(0.11), -0.5, 0.5); p.ai.ty = (ry - 1.4) / 4.8 * 0.4 + G.err(0.11) }
    else if ((p.ai.t -= dt) > 0) p.in.d = [0.5 + p.ai.tx, 0.3 + p.ai.ty, 1]; else { p.in.d = [0.5 + p.ai.tx, 0.3 + p.ai.ty, 0]; p.ai.m = 0 }
  },
}

const pond = (x: number, y: number): P2 => [(x - 0.5) * 17, (y - 0.5) * 10.5]
export const ech: Mini = {
  id: 'ech', name: 'Soi Ếch Đêm', rule: 'Rê ngón tay để lia đèn. Giữ đèn trên con ếch để bắt, chớ soi phải rắn.', icon: 'drag', kind: 'ffa', time: 30, look: 'dark', medals: [8, 13, 18], cam: [18.5, 8.5, 1.1],
  setup(G) { G.d.next = 0; G.p.forEach((p, i) => { p.x = lane(i, G.p.length); p.z = 5.8; p.ry = PI; p.v.o = G.add('beam', p.x * 0.5, 0, { c: p.color }) }) },
  step(G, dt) {
    G.d.next -= dt
    const frogs = G.o.filter((o) => o.k === 'frog' || o.k === 'snake')
    if (G.d.next <= 0 && frogs.length < 3 + G.p.length * 0.8) { G.d.next = max(0.2, 0.7 - G.p.length * 0.06); G.add(G.r() < 0.17 ? 'snake' : 'frog', G.range(-7.8, 7.8), G.range(-4.6, 4.6), { v: G.range(2.5, 5) }) }
    for (const o of [...frogs]) if ((o.v! -= dt) <= 0) G.del(o)
    for (const p of G.p) {
      const [x, y, down] = pointer(p), [wx, wz] = pond(x, y), o: Obj = p.v.o
      o.x += (wx - o.x) * min(1, dt * 14); o.z += (wz - o.z) * min(1, dt * 14); o.s = down ? 1 : 0.55
      p.st = max(0, p.st - dt)
      const q = down && p.st <= 0 ? G.o.find((q) => (q.k === 'frog' || q.k === 'snake') && hypot(q.x - o.x, q.z - o.z) < 1) : undefined
      if (q && p.v.on === q.id) p.v.held += dt; else { p.v.on = q?.id ?? 0; p.v.held = 0 }
      if (q && p.v.held > (q.k === 'snake' ? 0.55 : 0.4)) { G.del(q); if (q.k === 'frog') { G.gain(p, 1); G.sfx('pickup', q as any); G.buzz(p, 40) } else { G.gain(p, -2); p.st = 1.4; G.sfx('hurt', q as any); G.buzz(p, [200, 60, 200]) } p.v.on = 0 }
      p.pose = p.st > 0 ? 'dizzy' : 'idle'
    }
  },
  pad: (G, p) => ({ ui: 'drag', hint: 'Nhìn TV: rê đèn màu của bạn, giữ yên trên ếch', big: p.st > 0 ? 'Rắn!' : '', draw: [{ x: p.in.d[0], y: p.in.d[1], k: 'ring', s: 0.09, c: p.color }] }),
  bot(G, p, dt) {
    if (G.think(p, dt, [0.9, 0.55, 0.35])) { const o: Obj = p.v.o; const q = G.o.filter((q) => (q.k === 'frog' || (q.k === 'snake' && G.odds(0.08, 0.02, 0))) && !G.p.some((r) => r !== p && r.v.on === q.id)).sort((a, b) => hypot(a.x - o.x, a.z - o.z) - hypot(b.x - o.x, b.z - o.z))[0]; if (q) { p.ai.tx = q.x + G.err(0.8); p.ai.ty = q.z + G.err(0.8) } }
    const k = min(1, dt * [3, 5, 8][G.lvl]), [px, py] = p.in.d; p.in.d = [px + (p.ai.tx / 17 + 0.5 - px) * k, py + (p.ai.ty / 10.5 + 0.5 - py) * k, 1]
  },
}

const ING = [['Lá dong', '🍃'], ['Gạo nếp', '🌾'], ['Đỗ xanh', '🫘'], ['Thịt', '🥓'], ['Lạt buộc', '🎗️'], ['Tiêu', '🧂']]
export const goi: Mini = {
  id: 'goi', name: 'Gói Bánh Chưng', rule: 'Bấm nguyên liệu đúng thứ tự trên tấm bảng ở TV. Sai là gói lại.', icon: 'pick', kind: 'ffa', time: 32, look: 'yard', medals: [5, 8, 11],
  setup(G) { G.line(2.5, 2.3, 0); const recipe = () => [0, ...G.shuffle([1, 2, 3, G.r() < 0.5 ? 1 : 2, ...(G.r() < 0.5 ? [5] : [])]), 4]; G.d.rec = [recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe(), recipe()]; for (const p of G.p) { p.v.n = 0; p.v.k = 0; p.v.btn = G.shuffle([0, 1, 2, 3, 4, 5]); p.v.o = G.add('cake', p.x, 3.6); p.v.o.s = 0.1 } },
  step(G) {
    for (const p of G.p) {
      const v = p.v, rec = G.d.rec[v.n % G.d.rec.length]
      if (p.pk >= 0 && p.pk < 6 && (v.lock ?? 0) < G.t) {
        if (v.btn[p.pk] === rec[v.k]) { v.k++; G.sfx('wrap', p); v.sw = G.t + 0.2; if (v.k >= rec.length) { v.k = 0; v.n++; G.gain(p, 1); G.sfx('ok', p); G.buzz(p, 80); v.btn = G.shuffle(v.btn) } } else { v.k = 0; v.lock = G.t + 0.8; G.sfx('glass', p); G.buzz(p, 150) }
      }
      p.pose = (v.sw ?? 0) > G.t ? 'jab' : (v.lock ?? 0) > G.t ? 'sad' : 'idle'; p.txt = (v.lock ?? 0) > G.t ? 'Nhầm!' : ''
      v.o.s = 0.25 + v.k * 0.14; v.o.t = String(p.score)
    }
  },
  pad: (G, p) => { const rec: number[] = G.d.rec[p.v.n % G.d.rec.length]; return { ui: 'pick', cols: 3, hint: msg('Bước {0}/{1}', p.v.k + 1, rec.length), big: (p.v.lock ?? 0) > G.t ? 'Nhầm!' : '', draw: rec.map((r, i): Dot => ({ x: (i + 0.5) / rec.length, y: 0.5, k: 'text', t: ING[r][1], s: 0.1, c: i < p.v.k ? '#5ae07a' : i === p.v.k ? '#ffd23f' : '#666' })), items: p.v.btn.map((b: number) => ({ t: ING[b][0], big: ING[b][1] })) } },
  bot(G, p, dt) { if (!G.think(p, dt, [0.85, 0.55, 0.36]) || (p.v.lock ?? 0) > G.t) return; const rec = G.d.rec[p.v.n % G.d.rec.length]; G.choose(p, G.odds(0.9, 0.95, 0.99) ? p.v.btn.indexOf(rec[p.v.k]) : G.int(0, 5)) },
}

export const ga: Mini = {
  id: 'ga', name: 'Đếm Gà Trong Sân', rule: 'Nhìn kỹ đàn gà chạy, đừng đếm lẫn vịt. Hết giờ thì chọn số.', icon: 'eye', kind: 'ffa', time: 40, look: 'yard', medals: [4, 7, 10],
  setup(G) { G.line(5.6, 2.2, PI); G.d.phase = 0; G.d.till = 0.5; G.d.round = 0 },
  step(G, dt) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase === 0 && d.round >= 4) G.over = true
      else if (d.phase === 0) {
        d.phase = 1; d.round++; d.till = G.t + 4.5; d.n = G.int(5, 7 + d.round * 2); G.o = []
        for (let i = 0; i < d.n + G.int(2, 2 + d.round * 2); i++) G.add(i < d.n ? 'chicken' : 'duck', G.range(-7.5, 7.5), G.range(-4.5, 3), { v: G.range(0, 6.28) })
        G.note = 'Đếm gà!'; G.big = ''; for (const p of G.p) p.v.a = undefined
      } else if (d.phase === 1) {
        d.phase = 2; d.till = G.t + 5.5; d.ask = G.t; G.o = []; G.note = 'Bao nhiêu con gà?'
        for (const p of G.p) { const lo = max(0, d.n - G.int(0, 3)); p.v.opt = [lo, lo + 1, lo + 2, lo + 3]; p.ai.n = -1 }
      } else {
        d.phase = 0; d.till = G.t + 2; G.note = msg('Có {0} con gà', d.n); G.big = String(d.n)
        for (const p of G.p) if (p.v.a === d.n) { const fast = p.v.at - d.ask < 2.2; G.gain(p, fast ? 3 : 2); p.pose = 'cheer' } else { p.pose = 'sad'; if (p.v.a !== undefined && abs(p.v.a - d.n) === 1) G.gain(p, 1) }
        G.sfx('bell')
      }
    }
    for (const o of G.o) { o.v! += (G.r() - 0.5) * dt * 8; o.x += cos(o.v!) * dt * 2.2; o.z += sin(o.v!) * dt * 2.2; if (abs(o.x) > 8) { o.x = clamp(o.x, -8, 8); o.v = PI - o.v! } if (o.z > 3.4 || o.z < -5) { o.z = clamp(o.z, -5, 3.4); o.v = -o.v! } o.r = atan2(cos(o.v!), sin(o.v!)) }
    if (d.phase === 2) for (const p of G.p) if (p.pk >= 0 && p.pk < 4 && p.v.a === undefined) { p.v.a = p.v.opt[p.pk]; p.v.at = G.t; G.sfx('click') }
    for (const p of G.p) p.txt = d.phase === 2 && p.v.a !== undefined ? '✔' : d.phase === 0 && p.v.a !== undefined ? String(p.v.a) : ''
  },
  pad: (G, p) => (G.d.phase === 2 ? { ui: 'pick', cols: 4, hint: 'Bao nhiêu con gà?', items: p.v.opt.map((n: number) => ({ t: String(n), on: p.v.a === n, off: p.v.a !== undefined && p.v.a !== n })) } : { ui: 'wait', hint: G.d.phase === 1 ? 'Nhìn TV mà đếm!' : 'Xem đáp án trên TV' }),
  bot(G, p, dt) { if (G.d.phase !== 2 || p.v.a !== undefined) return; if (p.ai.n !== G.d.round) { p.ai.n = G.d.round; p.ai.t = G.range(1, [4, 3, 2.2][G.lvl]) } if ((p.ai.t -= dt) <= 0) { let i = p.v.opt.indexOf(G.d.n); if (!G.odds(0.45, 0.65, 0.85)) i = G.int(0, 3); G.choose(p, i) } },
}

const LAMPS = [['#ff5a4a', '●'], ['#ffc12e', '▲'], ['#4ab0ff', '■'], ['#5ae07a', '★']]
export const den: Mini = {
  id: 'den', name: 'Nhớ Đèn Lồng', rule: 'Đèn sáng theo thứ tự nào thì bấm lại đúng thứ tự ấy. Sai là tắt đèn.', icon: 'pick', kind: 'ffa', time: 60, look: 'night', medals: [4, 6, 8],
  setup(G) { G.line(3.5, 2.2, 0); G.d.l = LAMPS.map((c, i) => G.add('biglantern', (i - 1.5) * 3.4, -1.5, { c: c[0], t: c[1] })); G.d.seq = [G.int(0, 3), G.int(0, 3)]; G.d.phase = 0; G.d.till = 0.8 },
  step(G) {
    const d = G.d, gap = max(0.42, 0.75 - d.seq.length * 0.035)
    for (const o of d.l) o.s = 0.85
    if (d.phase === 0 && G.t >= d.till) { d.seq.push(G.int(0, 3)); d.phase = 1; d.start = G.t; d.i = -1; G.note = 'Nhìn kỹ...'; for (const p of G.p) p.v.k = 0 }
    else if (d.phase === 1) {
      const i = floor((G.t - d.start) / gap), u = (G.t - d.start) / gap - i
      if (i < d.seq.length) { if (u < 0.72) { d.l[d.seq[i]].s = 1.35; if (i !== d.i) { d.i = i; G.sfx(['beep', 'tick', 'bell', 'ok'][d.seq[i]]) } } } else { d.phase = 2; d.till = G.t + 1.5 + d.seq.length * 0.9; G.note = 'Tới lượt bạn!' }
    } else if (d.phase === 2) {
      for (const p of G.live()) if (p.pk >= 0 && p.pk < 4 && p.v.k < d.seq.length) {
        if (d.seq[p.v.k] === p.pk) { p.v.k++; G.sfx('click'); if (p.v.k === d.seq.length) { p.score = d.seq.length; p.pose = 'cheer'; G.pop(p, 'Đủ!') } } else { G.kill(p); G.sfx('down', p) }
      }
      if (G.t >= d.till || G.live().every((p) => p.v.k >= d.seq.length)) { for (const p of G.live()) if (p.v.k < d.seq.length) G.kill(p); d.phase = 0; d.till = G.t + 1.3; G.note = ''; if (!G.live().length || (G.live().length === 1 && G.p.length > 1)) G.over = true }
    }
    for (const p of G.live()) p.txt = d.phase === 2 ? `${p.v.k}/${d.seq.length}` : ''
  },
  pad: (G, p) => (p.out ? { ui: 'wait', hint: 'Đèn của bạn đã tắt' } : { ui: 'pick', cols: 4, hint: G.d.phase === 2 ? msg('Bấm lại {0} đèn', G.d.seq.length) : 'Nhìn đèn trên TV', items: LAMPS.map(([c, s]) => ({ t: s, c, off: G.d.phase !== 2 })) }),
  bot(G, p, dt) { if (G.d.phase !== 2 || p.out || p.v.k >= G.d.seq.length || !G.think(p, dt, [0.6, 0.42, 0.3])) return; const miss = G.r() < [0.035, 0.016, 0.006][G.lvl] * max(1, G.d.seq.length - 3); G.choose(p, miss ? (G.d.seq[p.v.k] + 1) % 4 : G.d.seq[p.v.k]) },
}

const SYM = ['🐔', '🐸', '🐟', '🌸', '🍉', '🥁', '🪁', '🏮', '🐘', '🌙', '⭐', '🍠', '🐃', '🎋', '🦆', '🍚']
export const trung: Mini = {
  id: 'trunghinh', name: 'Trúng Phóc Hình', rule: 'Thẻ trên điện thoại chỉ có một hình giống thẻ trên TV. Bấm nhanh!', icon: 'pick', kind: 'ffa', time: 32, look: 'yard', medals: [9, 14, 19],
  setup(G) { G.line(3, 2.3, 0); G.d.till = 0.3; G.d.round = 0 },
  step(G) {
    const d = G.d
    if (G.t >= d.till) {
      d.round++; d.till = G.t + 4; d.first = 0; const deck = G.shuffle(SYM.map((_, i) => i)); d.mid = deck.slice(0, 5); G.o = G.o.filter((o) => o.k !== 'sign')
      d.mid.forEach((s: number, i: number) => G.add('sign', (i - 2) * 2.3, -2, { t: SYM[s] }))
      G.p.forEach((p, k) => { const hit = d.mid[G.int(0, 4)], rest = G.shuffle(deck.slice(5)).slice(0, 5); p.v.card = G.shuffle([hit, ...rest]); p.v.hit = hit; p.v.done = false; void k })
      G.sfx('card')
    }
    for (const p of G.p) {
      if (p.v.card && p.pk >= 0 && p.pk < 6 && !p.v.done && (p.v.lock ?? 0) < G.t) { if (p.v.card[p.pk] === p.v.hit) { p.v.done = true; const n = d.first++ === 0 ? 3 : d.first <= max(2, G.p.length / 2) ? 2 : 1; G.gain(p, n); G.sfx('ok', p); p.pose = 'cheer' } else { p.v.lock = G.t + 1.2; p.score = max(0, p.score - 1); G.sfx('glass', p); G.buzz(p, 150); p.pose = 'sad' } }
      p.txt = p.v.done ? '✔' : (p.v.lock ?? 0) > G.t ? '✖' : ''
    }
    if (G.p.every((p) => p.v.done)) d.till = min(d.till, G.t + 0.7)
  },
  pad: (G, p) => ({ ui: 'pick', cols: 3, hint: p.v.done ? 'Đúng rồi, chờ lượt mới' : 'Hình nào cũng có trên TV?', big: (p.v.lock ?? 0) > G.t ? 'Trật!' : '', items: (p.v.card ?? []).map((s: number) => ({ t: SYM[s], off: p.v.done || (p.v.lock ?? 0) > G.t })) }),
  bot(G, p, dt) { if (p.ai.n !== G.d.round) { p.ai.n = G.d.round; p.ai.t = [2.6, 1.8, 1.15][G.lvl] + G.err(0.8) } if (p.v.done) return; if ((p.ai.t -= dt) <= 0) { p.ai.t = 1; G.choose(p, G.odds(0.85, 0.93, 0.99) ? p.v.card.indexOf(p.v.hit) : G.int(0, 5)) } },
}
export const TOUCH: Mini[] = [tohe, tre, con, ech, goi, ga, den, trung]

