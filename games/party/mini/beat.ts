/** Trò bấm nút, canh nhịp, lắc và nghiêng. Máy được châm chước độ trễ Wi-Fi: xét sớm hơn LAG giây. */
import { clamp, msg } from '@arcade/sdk'
import { TEAM, teams, teamOf, type Mini } from '../core'

export const LAG = 0.07
const { abs, min, max, sin, PI, floor, round, hypot } = Math
/** Chỗ đứng của người thứ i khi mỗi người một làn. */
export const lane = (i: number, n: number) => (i - (n - 1) / 2) * min(2.5, 17 / max(1, n))

export const trong: Mini = {
  id: 'trong', name: 'Trống Hội', rule: 'Nốt chạm vạch thì gõ: trống cái bên trái, trống con bên phải.', icon: 'two', kind: 'ffa', time: 32, look: 'night', medals: [40, 65, 85], cam: [9, 12, -0.5],
  setup(G) {
    G.line(4.3, 2.4, PI); const beat = 0.5; G.d.notes = []; let t = 2.4
    while (t < 30) { const u = G.r(); G.d.notes.push({ t, s: G.r() < 0.5 ? 0 : 1 }); t += beat * (u < 0.15 && t > 12 ? 0.5 : u < 0.75 ? 1 : 2) }
    G.add('lineh', 0, 2.2, { c: 'mark' }); G.add('bigdrum', -3, 2.2, { c: '#e8402e' }); G.add('bigdrum', 3, 2.2, { c: '#ffc12e', s: 0.75 })
  },
  step(G, dt) {
    const N = G.d.notes
    for (const o of G.o.filter((o) => o.k === 'note')) G.del(o)
    N.forEach((n: any, i: number) => { const k = n.t - G.t; if (k > -0.15 && k < 2) G.add('note', n.s ? 3 : -3, 2.2 - k * 5, { c: n.s ? '#ffc12e' : '#ff5a4a', s: n.s ? 0.8 : 1 }).id = 1000 + i })
    for (const p of G.p) {
      p.v.hit ??= {}
      for (const [s, n] of [[0, p.da], [1, p.db]] as const) for (let c = 0; c < n; c++) {
        let best = -1, bd = 0.2; N.forEach((q: any, i: number) => { const e = abs(G.t - LAG - q.t); if (q.s === s && !p.v.hit[i] && e < bd) { bd = e; best = i } })
        if (best < 0) { p.v.combo = 0; p.pose = 'sad'; p.st = 0.3; continue }
        p.v.hit[best] = 1; const good = bd < 0.09; p.v.combo = (p.v.combo ?? 0) + 1; p.score += good ? 2 : 1; p.v.sw = G.t + 0.18; p.txt = p.v.combo > 3 ? msg('{0} liền!', p.v.combo) : good ? 'Chuẩn!' : 'Được'
        G.sfx(s ? 'brick' : 'wood', p)
      }
      p.st = max(0, p.st - dt); if ((p.v.sw ?? 0) > G.t) p.pose = 'smash'; else if (p.st <= 0) p.pose = 'idle'
    }
    const beat = floor(G.t / 0.5); if (beat !== G.d.beat) { G.d.beat = beat; G.sfx('tick') }
  },
  pad: () => ({ ui: 'two', a: 'Tùng', b: 'Cắc', hint: 'Nhìn TV, gõ khi nốt chạm vạch trắng' }),
  bot(G, p) {
    p.v.plan ??= {}
    G.d.notes.forEach((q: any, i: number) => { const k = (p.v.plan[i] ??= G.odds(0.7, 0.86, 0.96) ? q.t + LAG + G.err(0.16) : -1); if (k > 0 && G.t >= k) { p.v.plan[i] = -1; if (q.s) G.tapB(p); else G.tapA(p) } })
  },
}

export const keo: Mini = {
  id: 'keo', name: 'Kéo Co', rule: 'Gõ đúng nhịp trống để cả đội giật một lượt thật mạnh.', icon: 'tap', kind: 'team', time: 28, look: 'yard', medals: [14, 22, 28], cam: [10, 13, 0],
  setup(G) { teams(G); G.d.x = 0; G.d.v = 0; G.d.ts = [0, 0]; G.add('lineh', 0, 0, { c: 'mark', r: PI / 2 }); G.d.rope = G.add('rope', 0, 0); G.d.drum = G.add('bigdrum', 0, -3.5, { c: '#e8402e' }) },
  step(G, dt) {
    const d = G.d, period = 0.75, ph = ((G.t - LAG) % period) / period, off = min(ph, 1 - ph) * period
    const beat = floor(G.t / period); if (beat !== d.beat) { d.beat = beat; G.sfx('wood') }
    d.drum.s = 1 + max(0, 0.25 - (G.t % period)) * 1.4
    let f = 0
    for (let t = 0; t < 2; t++) {
      const l = teamOf(G, t)
      l.forEach((p, i) => {
        if (p.da) { const on = off < 0.14 && p.v.last !== round((G.t - LAG) / period), pw = on ? 1 : 0.18; if (on) p.v.last = round((G.t - LAG) / period); p.score += pw; p.v.pull = G.t + 0.25; p.txt = on ? 'Hò!' : ''; f += ((t ? 1 : -1) * pw) / l.length; if (on) G.buzz(p, 30) }
        p.x = (t ? 1 : -1) * (2 + i * min(1.6, 7 / max(1, l.length))) + d.x; p.z = i % 2 ? 0.35 : -0.35; p.ry = t ? -PI / 2 : PI / 2; p.pose = (p.v.pull ?? 0) > G.t ? 'crouch' : 'idle'
      })
    }
    d.v += f * 2.4; d.v *= Math.exp(-3 * dt); d.x = clamp(d.x + d.v * dt, -4, 4); d.rope.x = d.x
    d.ts = [-d.x, d.x]; if (abs(d.x) >= 3) { G.over = true; G.note = msg('{0} kéo đổ đối thủ!', TEAM[d.x > 0 ? 1 : 0]); G.sfx('win') }
  },
  pad: (G, p) => ({ ui: 'tap', a: 'Kéo!', hint: 'Gõ cùng nhịp trống, đừng gõ loạn', big: TEAM[p.tm], meter: 1 - ((G.t % 0.75) / 0.75), zone: [0, 0.18] }),
  bot(G, p) { p.v.at ||= (floor(G.t / 0.75) + 1) * 0.75 + LAG + G.err([0.4, 0.26, 0.18][G.lvl]); if (G.t >= p.v.at) { p.v.at = 0; G.tapA(p) } },
}

export const cot: Mini = {
  id: 'cot', name: 'Leo Cột Mỡ', rule: 'Bấm trái phải luân phiên để leo. Cột loé vàng là đang trơn, dừng tay.', icon: 'two', kind: 'ffa', time: 30, look: 'field', medals: [16, 26, 33], cam: [7, 14, 0],
  setup(G) { G.line(0.6, 2.4, 0); G.p.forEach((p, i) => { G.add('pole', p.x, 0); p.v.next = 2 + i * 0.3; G.add('envelope', p.x, 0, { s: 1.4 }).y = 7 }) },
  step(G, dt) {
    for (const p of G.p) {
      const v = p.v; if (v.h === 30) { p.pose = 'cheer'; continue }
      v.h ??= 0; v.slick = G.t > v.next && G.t < v.next + 0.9
      if (G.t > v.next + 0.9) v.next = G.t + G.range(1.6, 3.6)
      const press = (side: number) => {
        if (v.slick && G.t - v.next > LAG + 0.12) { v.h = max(0, v.h - 1.4); G.sfx('rub', p); G.buzz(p, 80) }
        else if (v.last !== side) v.h = min(30, v.h + 0.55)
        else v.h = max(0, v.h - 0.5)
        v.last = side
      }
      for (let i = 0; i < p.da; i++) press(0); for (let i = 0; i < p.db; i++) press(1)
      v.h = max(0, v.h - dt * 0.35); p.y = v.h * 0.21; p.pose = 'hang'; p.score = max(p.score, round(v.h * 10) / 10); p.txt = v.slick ? 'Trơn!' : ''
      if (v.h >= 30) { p.score = 30 + round(G.left); G.sfx('win', p); G.pop(p, 'Tới đỉnh!') }
    }
    for (const o of G.o) if (o.k === 'pole') o.c = G.p.find((p) => p.x === o.x)?.v.slick ? '#ffd23f' : ''
    if (G.p.every((p) => p.v.h >= 30)) G.over = true
  },
  pad: (_, p) => ({ ui: 'two', a: 'Tay trái', b: 'Tay phải', big: p.v.slick ? 'Trơn! Dừng!' : '', meter: (p.v.h ?? 0) / 30 }),
  bot(G, p, dt) { if (!G.think(p, dt, [0.26, 0.18, 0.12])) return; if (p.v.slick && G.odds(0.45, 0.8, 0.95)) return; p.v.side = 1 - (p.v.side ?? 0); if (p.v.side) G.tapB(p); else G.tapA(p) },
}

export const banh: Mini = {
  id: 'banhda', name: 'Nướng Bánh Đa', rule: 'Ba bếp của bạn trên TV: bánh vàng thì gắp ra, đừng để cháy.', icon: 'pick', kind: 'ffa', time: 30, look: 'night', medals: [18, 28, 37], cam: [13, 9, 0.5],
  setup(G) { G.line(4.4, 2.5, PI); for (const p of G.p) p.v.c = [0, 1, 2].map((j) => ({ k: -G.r(), sp: G.range(0.16, 0.34), o: G.add('cracker', p.x, 2.4 - j * 2.2, { c: '#f4ead0', s: min(1, 8 / G.p.length) }), no: j })) },
  step(G, dt) {
    for (const p of G.p) {
      for (const c of p.v.c) {
        c.k += dt * c.sp
        c.o.c = c.k < 0.45 ? '#f4ead0' : c.k < 0.7 ? '#f4d27a' : c.k < 1 ? '#e8992a' : c.k < 1.18 ? '#a8582a' : '#2a1a14'
        c.o.t = String(c.no + 1); c.o.y = c.k > 0.45 && c.k < 1 ? 0.15 : 0
        if (c.k > 1.7) { c.k = -G.r() * 0.6; c.sp = G.range(0.16, 0.36); G.gain(p, -1); G.sfx('flame', p) }
      }
      if (p.pk >= 0 && p.pk < 3) {
        const c = p.v.c[p.pk]; if (c.k < 0.3) continue
        const k = c.k - LAG * c.sp, n = k < 0.55 ? 0 : k < 0.7 ? 1 : k < 1 ? 2 : k < 1.18 ? 1 : -1
        G.gain(p, n); G.sfx(n > 0 ? 'item' : 'wrap', p); c.k = -G.r() * 0.5; c.sp = G.range(0.18, 0.4); p.v.sw = G.t + 0.3
        if (n === 2) G.buzz(p, 40)
      }
      p.pose = (p.v.sw ?? 0) > G.t ? 'jab' : 'idle'
    }
  },
  pad: () => ({ ui: 'pick', cols: 3, hint: 'Nhìn bếp của bạn trên TV: số 1 gần bạn nhất là trên cùng', items: [{ t: '1', big: '🔥' }, { t: '2', big: '🔥' }, { t: '3', big: '🔥' }] }),
  bot(G, p, dt) { if (!G.think(p, dt, [0.6, 0.35, 0.2])) return; const i = p.v.c.findIndex((c: any) => c.k > [0.6, 0.72, 0.76][G.lvl] + G.err(0.25)); if (i >= 0) G.choose(p, i) },
}

export const sang: Mini = {
  id: 'sang', name: 'Sàng Gạo', rule: 'Lắc điện thoại đều tay. Nhanh quá gạo văng, chậm quá không sạch.', icon: 'shake', kind: 'ffa', time: 24, look: 'field', medals: [10, 15, 19],
  setup(G) { G.line(1, 2.4, 0); for (const p of G.p) p.v.o = G.add('sieve', p.x, 2.3) },
  step(G, dt) {
    for (const p of G.p) {
      const v = p.v; v.rate = (v.rate ?? 0) * Math.exp(-1.6 * dt) + p.dk * 1.6
      // Vùng đẹp đổi theo đợt: lúc khoan lúc nhặt
      const fast = floor(G.t / 6) % 2 === 1, lo = fast ? 6 : 3.2, hi = fast ? 9.5 : 6
      v.lo = lo; v.hi = hi
      if (v.rate >= lo && v.rate <= hi) { p.score += dt; p.txt = 'Đều tay!'; v.o.c = '#ffffff' } else if (v.rate > hi) { p.score = max(0, p.score - dt * 0.4); p.txt = 'Văng gạo!'; v.o.c = '#ff7a5a'; if (G.r() < dt * 8) G.sfx('dice', p) } else { p.txt = v.rate > 0.5 ? 'Nhanh lên' : ''; v.o.c = '' }
      v.o.x = p.x + (v.rate > 0.5 ? sin(G.t * v.rate * 5) * min(0.3, v.rate * 0.05) : 0); p.pose = v.rate > 0.5 ? 'throwIt' : 'idle'
    }
    G.note = floor(G.t / 6) % 2 === 1 ? 'Sàng nhanh!' : 'Sàng khoan thai'
  },
  pad: (_, p) => ({ ui: 'shake', hint: 'Lắc (hoặc gõ nút) giữ kim trong vùng xanh', meter: min(1, (p.v.rate ?? 0) / 12), zone: [(p.v.lo ?? 3.2) / 12, (p.v.hi ?? 6) / 12] }),
  bot(G, p, dt) { const mid = ((p.v.lo ?? 3) + (p.v.hi ?? 6)) / 2; p.ai.t -= dt; if (p.ai.t <= 0) { if (p.ai.m <= 0) { p.ai.m = 1; p.ai.tx = mid + G.err(3) } p.in.k++; p.ai.t = 1 / max(1.5, p.ai.tx); if (G.r() < 0.12) p.ai.m = 0 } },
}

export const xay: Mini = {
  id: 'xay', name: 'Xay Bột Làm Bánh', rule: 'Vuốt vòng tròn để quay cối. Quay vội quá là bột văng.', icon: 'circle', kind: 'ffa', time: 24, look: 'yard', medals: [22, 33, 43],
  setup(G) { G.line(0, 2.4, 0); for (const p of G.p) { p.v.o = G.add('mill', p.x, 2.2); p.v.turn = 0 } },
  step(G, dt) {
    for (const p of G.p) {
      const [x, y, down] = p.in.d, v = p.v; let w = 0
      if (down) { const a = Math.atan2(y - 0.5, x - 0.5); if (v.a !== undefined && hypot(x - 0.5, y - 0.5) > 0.08) { w = a - v.a; w -= Math.round(w / (PI * 2)) * PI * 2 } v.a = a } else v.a = undefined
      // Gói tin tới theo nhịp nên làm mượt tốc độ trước khi xét
      v.w = (v.w ?? 0) * Math.exp(-6 * dt) + w * 6
      const sp = v.w / (PI * 2)
      if (sp > 2.6) { p.txt = 'Chậm lại!'; v.spill = G.t + 0.3; if (G.r() < dt * 6) G.sfx('dice', p) } else p.txt = (v.spill ?? 0) > G.t ? 'Chậm lại!' : ''
      if (w > 0 && sp <= 2.6) { v.turn += min(w, 1.2) / (PI * 2); v.o.r += w }
      const s = floor(v.turn); if (s > p.score) { G.gain(p, s - p.score); G.sfx('stone', p) }
      p.pose = down ? 'throwIt' : 'idle'
    }
  },
  pad: (_, p) => ({ ui: 'drag', hint: 'Vuốt vòng theo chiều kim đồng hồ', big: p.txt, draw: [{ x: 0.5, y: 0.5, k: 'ring', s: 0.32, c: '#ffd23f' }, { x: 0.5, y: 0.5, k: 'text', t: String(p.score), s: 0.14 }] }),
  bot(G, p, dt) { p.ai.tx += dt * PI * 2 * [1, 1.5, 2][G.lvl] * (0.8 + G.r() * 0.4); p.in.d = [0.5 + Math.cos(p.ai.tx) * 0.3, 0.5 + Math.sin(p.ai.tx) * 0.3, 1] },
}

export const dieu: Mini = {
  id: 'thadieu', name: 'Thả Diều Đón Gió', rule: 'Giữ để ghì dây cho diều lên. Căng quá là đứt, nhả ra cho chùng.', icon: 'hold', kind: 'ffa', time: 30, look: 'hill', medals: [90, 130, 160], cam: [7, 19, -2],
  setup(G) { G.line(4, 2.4, PI); for (const p of G.p) { p.v.o = G.add('kitefly', p.x, -1, { c: p.color }); p.v.h = 1; p.v.ten = 0.2 }; G.d.gust = 4 },
  step(G, dt) {
    const d = G.d; if (G.t > d.gust + 2) d.gust = G.t + G.range(2, 4.5)
    const gust = G.t > d.gust; G.note = gust ? 'Gió mạnh! Nhả bớt dây' : G.t > d.gust - 0.9 ? 'Gió sắp nổi...' : ''
    for (const p of G.p) {
      const v = p.v; if ((v.down ?? 0) > G.t) { v.h = max(0, v.h - dt * 6); p.pose = 'sad'; p.txt = 'Đứt dây!' } else {
        const h = p.in.h; v.ten = clamp(v.ten + dt * ((h ? (gust ? 1.1 : 0.28) : -0.8) + (gust && !h ? 0.18 : 0)), 0.05, 1.05)
        v.h = clamp(v.h + dt * (h ? (gust ? 2.6 : 1.5) : -0.9), 0, 8)
        p.score += v.h * dt; p.pose = h ? 'crouch' : 'idle'; p.txt = v.ten > 0.8 ? 'Căng quá!' : ''
        if (v.ten >= 1) { v.down = G.t + 2.5; v.ten = 0.2; G.sfx('cork', p); G.buzz(p, 300) }
      }
      v.o.y = 1 + v.h * 0.5; v.o.x = p.x + sin(G.t * 2 + p.slot) * 0.25; v.o.v = v.ten
    }
  },
  pad: (_, p) => ({ ui: 'tap', a: 'Ghì dây', hint: 'Giữ nút. Thanh đầy là đứt dây!', meter: p.v.ten ?? 0, zone: [0, 0.8] }),
  bot(G, p, dt) { if (!G.think(p, dt, [0.35, 0.2, 0.1])) return; p.in.h = p.v.ten < [0.85, 0.82, 0.86][G.lvl] + G.err(0.25) && !(p.in.h && G.d.gust < G.t && p.v.ten > 0.6 && G.lvl > 0) },
}

export const kheo: Mini = {
  id: 'kheo', name: 'Cà Kheo Lội Ruộng', rule: 'Nghiêng điện thoại để giữ thăng bằng mà bước. Ngã là tụt lại.', icon: 'tilt', kind: 'ffa', time: 28, look: 'field', medals: [24, 32, 38], cam: [12, 12, 0],
  setup(G) { G.p.forEach((p, i) => { p.x = -8; p.z = lane(i, G.p.length) * 0.65; p.ry = PI / 2; p.y = 1; p.v.a = G.err(0.2) + 0.05; p.v.w = 0; G.add('stilts', p.x, p.z).id = 500 + i }); G.add('lineh', 8, 0, { c: 'finish', r: PI / 2 }) },
  step(G, dt) {
    G.p.forEach((p, i) => {
      const v = p.v; if (v.done) return
      if ((v.fall ?? 0) > G.t) { p.pose = 'limp'; p.y = 0 } else {
        const push = sin(G.t * 1.7 + p.slot * 2) * 0.8 + sin(G.t * 3.1 + p.slot) * 0.5
        v.w += dt * (v.a * 2.4 + push * (1.1 + G.t * 0.06) + p.in.x * 4.2); v.w *= Math.exp(-1.6 * dt); v.a += v.w * dt
        p.y = 1; p.pose = 'run'; p.x += dt * 0.62 * (1 + max(0, 0.5 - abs(v.a))); p.txt = abs(v.a) > 0.6 ? 'Á á!' : ''
        if (abs(v.a) > 1) { v.fall = G.t + 1.6; v.a = 0; v.w = 0; p.x = max(-8, p.x - 1.2); G.sfx('splat', p); G.buzz(p, 200) }
      }
      p.score = round((p.x + 8) * 2.5); if (p.x >= 8) { v.done = 1; p.score = 40 + round(G.left); p.y = 0; p.pose = 'cheer'; G.sfx('win', p) }
      const o = G.o.find((o) => o.id === 500 + i)!; o.x = p.x; o.r = v.a * 0.5; o.y = p.y
    })
    if (G.p.every((p) => p.v.done)) G.over = true
  },
  pad: (_, p) => ({ ui: 'tilt', hint: 'Nghiêng (hoặc kéo thanh) ngược chiều đang đổ', meter: clamp(0.5 + (p.v.a ?? 0) / 2, 0, 1), zone: [0.3, 0.7] }),
  bot(G, p, dt) { if (!G.think(p, dt, [0.3, 0.18, 0.08])) return; p.in.x = clamp(-(p.v.a * [1.4, 2.2, 3][G.lvl] + p.v.w * [0.1, 0.5, 0.9][G.lvl]) + G.err(0.5), -1, 1) },
}
export const BEAT: Mini[] = [trong, keo, cot, banh, sang, xay, dieu, kheo]


