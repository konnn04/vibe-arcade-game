/** Trò đấu trí, giấu bài và nói dối: điện thoại giữ bí mật riêng, TV là sân chung. */
import { msg, type Text } from '@arcade/sdk'
import type { Arena, Mini, Pl } from '../core'

const { min, max, floor, PI, abs } = Math

/** Ô ăn quan rút gọn: 0 và 6 là quan, 1-5 và 7-11 là dân. Trả về số quân ăn được khi bốc ô i đi theo chiều dir. */
export function sow(board: number[], i: number, dir: number) {
  const b = [...board]; let at = i, got = 0
  for (let guard = 0; guard < 20; guard++) {
    let n = b[at]; b[at] = 0; while (n-- > 0) { at = (at + dir + 12) % 12; b[at]++ }
    const next = (at + dir + 12) % 12
    if (b[next] && next % 6 !== 0) { at = next; continue }
    let e = next
    while (!b[e] && b[(e + dir + 12) % 12]) { const c = (e + dir + 12) % 12; got += b[c]; b[c] = 0; e = (c + dir + 12) % 12 }
    break
  }
  return got
}
const moves = (b: number[]) => [1, 2, 3, 4, 5].flatMap((i) => [-1, 1].map((d) => ({ i, d, got: b[i] ? sow(b, i, d) : -1 })))
export const quan: Mini = {
  id: 'oquan', name: 'Ô Ăn Quan Chớp Nhoáng', rule: 'Cả làng cùng một thế cờ: chọn ô và chiều rải sao cho ăn được nhiều nhất.', icon: 'pick', kind: 'ffa', time: 48, look: 'yard', medals: [20, 35, 50], cam: [15, 8, 0.6],
  setup(G) { G.line(5.3, 2.2, PI); G.d.round = 0; G.d.till = 0.2; G.d.phase = 0 },
  step(G) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase !== 1) {
        if (d.round >= 4) { G.over = true; return }
        d.round++; d.phase = 1; d.till = G.t + 9
        let b: number[] = []; for (let k = 0; k < 40; k++) { b = [G.int(3, 8), ...[...Array(5)].map(() => G.int(0, 4)), G.int(3, 8), ...[...Array(5)].map(() => G.int(0, 4))]; const g = moves(b).map((m) => m.got); if (Math.max(...g) >= 6 && g.filter((x) => x === Math.max(...g)).length <= 2) break }
        d.b = b; G.o = []
        for (let i = 0; i < 12; i++) { const x = i === 0 ? -6.3 : i === 6 ? 6.3 : i < 6 ? -6.3 + i * 2.1 : 6.3 - (i - 6) * 2.1, z = i === 0 || i === 6 ? -0.5 : i < 6 ? 0.8 : -1.8; G.add(i % 6 ? 'odan' : 'quanpit', x, z, { v: b[i], t: (i % 6 && i < 6 ? String.fromCharCode(64 + i) + ': ' : '') + b[i] }) }
        for (const p of G.p) { p.v.a = undefined; p.txt = '' }
        G.note = msg('Thế cờ {0}/4: rải từ ô A tới E', d.round)
      } else {
        d.phase = 2; d.till = G.t + 3
        const best = moves(d.b).reduce((a, m) => (m.got > a.got ? m : a))
        for (const p of G.p) { const m = p.v.a === undefined ? null : moves(d.b)[p.v.a]; const got = max(0, m?.got ?? 0); G.gain(p, got); p.txt = m ? msg('{0} quân', got) : '...'; p.pose = got === best.got ? 'cheer' : got ? 'idle' : 'sad' }
        G.note = msg('Nước hay nhất: ô {0}, rải sang {1}, ăn {2} quân', String.fromCharCode(64 + best.i), best.d > 0 ? 'phải' : 'trái', best.got); G.sfx('stone')
      }
    }
    if (d.phase === 1) { for (const p of G.p) if (p.pk >= 0 && p.pk < 10 && p.v.a === undefined) { p.v.a = p.pk; p.txt = '✔'; G.sfx('click') } if (G.p.every((p) => p.v.a !== undefined)) d.till = min(d.till, G.t + 0.3) }
  },
  pad: (G, p) => (G.d.phase === 1 ? { ui: 'pick', cols: 2, hint: 'Chọn ô rồi chiều rải', items: [...Array(10)].map((_, k) => ({ t: (k & 1 ? '' : '◀ ') + String.fromCharCode(65 + (k >> 1)) + (k & 1 ? ' ▶' : ''), on: p.v.a === k, off: p.v.a !== undefined })) } : { ui: 'wait', hint: 'Xem kết quả trên TV' }),
  bot(G, p, dt) { if (G.d.phase !== 1 || p.v.a !== undefined) return; if (p.ai.n !== G.d.round) { p.ai.n = G.d.round; p.ai.t = G.range(2, [7, 6, 4][G.lvl]) } if ((p.ai.t -= dt) <= 0) { const M = moves(G.d.b), sorted = M.map((_, i) => i).filter((i) => M[i].got >= 0).sort((a, b) => M[b].got - M[a].got); G.choose(p, G.odds(0.25, 0.55, 0.9) ? sorted[0] : G.pickOf(sorted)) } },
}
export const loc: Mini = {
  id: 'chialoc', name: 'Chia Lộc Đình Làng', rule: 'Chọn một mâm lộc. Ai chung mâm phải chia nhau, nên đoán xem người khác đi đâu.', icon: 'pick', kind: 'ffa', time: 42, look: 'yard', medals: [20, 30, 42],
  setup(G) { G.ring(4.5, 3); G.d.round = 0; G.d.till = 0.2; G.d.phase = 0 },
  step(G, dt) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase !== 1) {
        if (d.round >= 5) { G.over = true; return }
        d.round++; d.phase = 1; d.till = G.t + 6; const n = G.p.length
        d.val = [G.int(2, 4), G.int(5, 7), G.int(8, 10), G.int(12, 16)].map((v) => v + floor(n / 3)); G.o = []
        d.val.forEach((v: number, i: number) => G.add('tray', (i - 1.5) * 4.4, -2.5, { v, t: String(v), s: 0.7 + v / 22 }))
        for (const p of G.p) { p.v.a = undefined; p.txt = '' } G.note = msg('Lượt {0}/5: chọn mâm lộc', d.round)
      } else {
        d.phase = 2; d.till = G.t + 2.8
        d.val.forEach((v: number, i: number) => { const l = G.p.filter((p) => p.v.a === i); for (const p of l) G.gain(p, floor(v / l.length)) })
        for (const p of G.p) p.txt = p.v.a === undefined ? '?' : ''; G.note = 'Mở mâm!'; G.sfx('payout')
      }
    }
    for (const p of G.p) {
      if (d.phase === 1 && p.pk >= 0 && p.pk < 4) { p.v.a = p.pk; p.txt = '✔'; G.sfx('click') }
      // Chỉ lúc mở mâm mọi người mới chạy tới chỗ mình chọn
      if (d.phase === 2 && p.v.a !== undefined) { const l = G.p.filter((q) => q.v.a === p.v.a), i = l.indexOf(p); G.steer(p, (p.v.a - 1.5) * 4.4 + (i - (l.length - 1) / 2) * 0.85, -0.6 + (i % 2) * 0.7, 0.15) } else if (d.phase === 1) { const i = G.p.indexOf(p); G.steer(p, (i - (G.p.length - 1) / 2) * 2, 3.2, 0.2) } else p.in.x = p.in.y = 0
      G.walk(p, dt, 8, 9, 5.5); if (d.phase === 1 && abs(p.vx) + abs(p.vz) < 1) p.ry = PI
    }
    if (d.phase === 1 && G.p.every((p) => p.v.a !== undefined)) d.till = min(d.till, G.t + 1.2)
  },
  pad: (G, p) => (G.d.phase === 1 ? { ui: 'pick', cols: 4, hint: 'Đừng để lộ, người bên cạnh đang nhìn đấy', items: G.d.val.map((v: number, i: number) => ({ t: String(v), big: '🧧', on: p.v.a === i })) } : { ui: 'wait', hint: 'Xem mâm trên TV' }),
  bot(G, p, dt) { if (G.d.phase !== 1) return; if (p.ai.n !== G.d.round) { p.ai.n = G.d.round; p.ai.t = G.range(0.8, 4.5) } if ((p.ai.t -= dt) <= 0) { p.ai.t = 99; const w: number[] = G.d.val.map((v: number) => Math.pow(v, [2.4, 1.4, 1][G.lvl])); let u = G.r() * w.reduce((a, b) => a + b, 0), i = 0; while (u > w[i]) u -= w[i++]; G.choose(p, i) } },
}

export const khe: Mini = {
  id: 'khe', name: 'Hái Khế Sợ Bão', rule: 'Hái tiếp thì được thêm khế, nhưng bão tới lần hai là mất sạch. Biết lúc mà về.', icon: 'two', kind: 'ffa', time: 75, look: 'field', medals: [16, 26, 38],
  setup(G) { G.add('startree', 0, -3.2); G.d.round = 0; G.d.till = 0.5; G.d.phase = 0; G.line(3, 2, PI) },
  step(G, dt) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase === 0) { if (d.round >= 3) { G.over = true; return } d.round++; d.phase = 1; d.till = G.t + 3; d.wind = [0, 0, 0]; d.pot = 0; d.step = 0; for (const p of G.p) { p.v.in = true; p.v.bag = 0; p.v.stay = true } G.note = msg('Vườn {0}/3', d.round); G.big = '' }
      else if (d.phase === 1) {
        // Ai chọn về thì đem phần mình đi trước khi rung cây
        const home = G.p.filter((p) => p.v.in && !p.v.stay)
        for (const p of home) { p.v.in = false; const share = floor(d.pot / home.length); G.gain(p, p.v.bag + share); p.v.bag = 0 }
        if (home.length) d.pot %= home.length
        const stay = G.p.filter((p) => p.v.in)
        if (!stay.length) { d.phase = 0; d.till = G.t + 2; G.note = 'Cả làng đã về' }
        else {
          d.step++; const u = G.r(), storm = d.step > 1 && u < 0.3
          if (storm) { const k = G.int(0, 2); d.wind[k]++; const name = ['Gió lốc', 'Mưa đá', 'Sấm sét'][k]; G.sfx('thunder'); if (d.wind[k] >= 2) { G.note = msg('{0} lần hai! Mất sạch', name); for (const p of stay) { p.v.in = false; p.v.bag = 0; G.buzz(p, 300); G.pop(p, 'Mất!', '#ff6a5a') } d.phase = 0; d.till = G.t + 2.5 } else { G.note = msg('{0}! Lần nữa là mất hết', name); d.till = G.t + 3 } G.big = '⛈' }
          else { const n = G.int(2, 6 + d.round) + d.step; for (const p of stay) p.v.bag += floor(n / stay.length); d.pot += n % stay.length; G.note = msg('Rụng {0} quả khế', n); G.big = '⭐'; G.sfx('item'); d.till = G.t + 3 }
          for (const p of stay) p.v.stay = true
        }
      }
    }
    for (const p of G.p) {
      if (p.v.in && d.phase === 1) { if (p.da) { p.v.stay = true; G.sfx('click') } if (p.db) { p.v.stay = false; G.sfx('click') } }
      const i = G.p.indexOf(p); G.steer(p, p.v.in ? (i - (G.p.length - 1) / 2) * 1.4 : (i - (G.p.length - 1) / 2) * 2, p.v.in ? -1 : 4.4, 0.15); G.walk(p, dt, 7, 9, 5.5); if (abs(p.vx) + abs(p.vz) < 1) p.ry = p.v.in ? PI : 0
      p.txt = p.v.in ? msg('giỏ {0}', p.v.bag) : ''
    }
  },
  pad: (G, p) => (p.v.in && G.d.phase === 1 ? { ui: 'two', a: 'Hái tiếp', b: 'Về nhà', big: p.v.stay ? 'Ở lại' : 'Đang về', hint: msg('Trong giỏ {0} quả', p.v.bag) } : { ui: 'wait', hint: p.v.in ? 'Sắp vào vườn' : 'Bạn đã về, ngồi xem' }),
  bot(G, p, dt) { if (!p.v.in || G.d.phase !== 1) return; if (p.ai.n !== G.d.round * 100 + G.d.step) { p.ai.n = G.d.round * 100 + G.d.step; p.ai.t = G.range(0.5, 2) } if ((p.ai.t -= dt) <= 0) { p.ai.t = 99; const risk = G.d.wind.filter((w: number) => w > 0).length, want = p.v.bag * (0.02 + risk * 0.05) + G.d.step * 0.02 + G.err(0.3); if (want > [0.75, 0.55, 0.45][G.lvl]) G.tapB(p); else G.tapA(p) } },
}

export const noidoi: Mini = {
  id: 'noithach', name: 'Nói Thách Chợ Phiên', rule: 'Xem hàng của mình rồi rao giá, thật hay thách tuỳ bạn. Sau đó vạch mặt người nói dối.', icon: 'pick', kind: 'ffa', time: 70, look: 'yard', medals: [8, 14, 20],
  setup(G) { G.ring(4.8, 3.4); for (const p of G.p) G.add('stall', p.x * 1.25, p.z * 1.25, { c: p.color }); G.d.round = 0; G.d.till = 0.3; G.d.phase = 0 },
  step(G) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase === 0 || d.phase === 3) {
        if (d.round >= 3) { G.over = true; return }
        d.round++; d.phase = 1; d.till = G.t + 8; for (const p of G.p) { p.v.real = G.int(1, 6); p.v.say = undefined; p.v.vote = undefined; p.txt = '' } G.note = msg('Phiên {0}/3: rao giá đi!', d.round); G.big = ''
      } else if (d.phase === 1) {
        d.phase = 2; d.till = G.t + 9; for (const p of G.p) { p.v.say ??= p.v.real; p.txt = msg('Rao {0}', p.v.say) } G.note = 'Ai đang nói thách? Chỉ mặt đi'; G.sfx('bell')
      } else {
        d.phase = 3; d.till = G.t + 4.5
        for (const p of G.p) { const q = G.p[p.v.vote]; if (q) { if (q.v.say > q.v.real) { G.gain(p, 3); q.v.caught = true } else { p.score = max(0, p.score - 1); G.gain(q, 1) } } }
        for (const p of G.p) { const lie = p.v.say > p.v.real; if (!p.v.caught) G.gain(p, floor(p.v.say / 2) + (lie ? 1 : 0)); p.txt = lie ? msg('Thách! Thật ra {0}', p.v.real) : msg('Thật {0}', p.v.real); p.pose = p.v.caught ? 'sad' : 'cheer'; p.v.caught = false }
        G.note = 'Lật hàng!'; G.sfx('payout')
      }
    }
    for (const p of G.p) {
      if (d.phase === 1 && p.pk >= 0 && p.pk < 6) { p.v.say = p.pk + 1; p.txt = '✔'; G.sfx('click') }
      if (d.phase === 2 && p.pk >= 0 && p.pk < G.p.length && G.p[p.pk] !== p) { p.v.vote = p.pk; G.sfx('click') }
      if (d.phase !== 3) p.pose = 'idle'
    }
    if (d.phase === 1 && G.p.every((p) => p.v.say !== undefined)) d.till = min(d.till, G.t + 0.6)
  },
  pad(G, p) {
    if (G.d.phase === 1) return { ui: 'pick', cols: 6, big: msg('Hàng của bạn đáng {0}', p.v.real), hint: 'Rao giá bao nhiêu? Được ăn theo giá rao', items: [1, 2, 3, 4, 5, 6].map((n) => ({ t: String(n), on: p.v.say === n })) }
    if (G.d.phase === 2) return { ui: 'pick', cols: 4, hint: 'Đúng kẻ nói thách được 3, oan thì mất 1', items: G.p.map((q) => ({ t: q.name as Text, c: q.color, off: q === p, on: p.v.vote === G.p.indexOf(q) })) }
    return { ui: 'wait', hint: 'Xem lật hàng trên TV' }
  },
  bot(G, p, dt) {
    const d = G.d, key = d.round * 10 + d.phase
    if (p.ai.n !== key) { p.ai.n = key; p.ai.t = G.range(1, 6) }
    if ((p.ai.t -= dt) > 0) return; p.ai.t = 99
    if (d.phase === 1) G.choose(p, (p.v.real < 4 && G.r() < 0.55 ? G.int(p.v.real + 1, 6) : p.v.real) - 1)
    else if (d.phase === 2 && G.r() < 0.75) { const l = G.p.map((q, i) => ({ q, i })).filter(({ q }) => q !== p && (q.v.say ?? 0) >= [2, 4, 4][G.lvl]); if (l.length) G.choose(p, G.pickOf(l).i) }
  },
}

const LOCKS = ['🔥', '💧', '🍀']
export const phao: Mini = {
  id: 'phao', name: 'Chuyền Pháo Nổ Chậm', rule: 'Cầm pháo thì bấm đúng khoá rồi vuốt đẩy sang người bên cạnh trước khi nổ.', icon: 'swipe', kind: 'ffa', time: 90, look: 'night', medals: [20, 35, 50],
  setup(G) { G.ring(5.6, 3.8); G.d.bomb = G.add('firecracker', 0, 0); G.d.hold = -1; G.d.till = 1 },
  step(G, dt) {
    const d = G.d, L = G.live()
    const give = (p: Pl) => { d.hold = G.p.indexOf(p); p.v.key = G.int(0, 2); p.v.open = false; p.v.got = G.t; G.buzz(p, [150, 80, 150]) }
    if (d.hold < 0) { if (G.t >= d.till && L.length) { d.fuse = G.t + G.range(7, 14); give(G.pickOf(L)); G.note = 'Pháo đã châm!'; G.sfx('lock') } return }
    const h = G.p[d.hold]; d.bomb.x += (h.x * 0.82 - d.bomb.x) * min(1, dt * 12); d.bomb.z += (h.z * 0.82 - d.bomb.z) * min(1, dt * 12); d.bomb.y = 2.6
    const tick = floor(G.t / max(0.18, min(0.8, (d.fuse - G.t) / 10))); if (tick !== d.tick) { d.tick = tick; G.sfx('tick') }
    for (const p of L) p.txt = p === h ? '💣' : ''
    if (p_in(h, G)) { const i = L.indexOf(h); if (!h.v.open) { if (h.pk >= 0) { if (h.pk === h.v.key) { h.v.open = true; G.sfx('click') } else { h.v.key = G.int(0, 2); h.v.got = G.t; G.buzz(h, 200) } } } if (h.v.open && (h.sw === 1 || h.sw === 3)) { const q = L[(i + (h.sw === 1 ? -1 : 1) + L.length) % L.length]; if (q !== h) { h.score += 1; G.sfx('swish', h); give(q) } } }
    for (const p of L) p.score += dt
    if (G.t >= d.fuse) {
      const q = G.p[d.hold]; G.kill(q); q.txt = ''; G.sfx('boom', q); G.ev.push('boom', { x: q.x, y: 1, z: q.z }); d.hold = -1; d.till = G.t + 2; d.bomb.y = -5; G.note = msg('{0} dính pháo!', q.name)
      if (G.live().length <= 1) G.over = true
    }
  },
  pad(G, p) {
    if (p.out) return { ui: 'wait', hint: 'Bạn dính pháo rồi' }
    if (G.d.hold !== G.p.indexOf(p)) return { ui: 'wait', big: 'An toàn', hint: 'Canh chừng người cầm pháo' }
    return p.v.open ? { ui: 'swipe', big: '💣', hint: 'Vuốt trái hoặc phải để đẩy đi!' } : { ui: 'pick', cols: 3, big: msg('Khoá: {0}', LOCKS[p.v.key]), hint: 'Bấm đúng khoá để mở', items: LOCKS.map((t) => ({ t })) }
  },
  bot(G, p, dt) { if (G.d.hold !== G.p.indexOf(p)) return; if (!G.think(p, dt, [0.8, 0.5, 0.3])) return; if (!p.v.open) G.choose(p, G.odds(0.85, 0.95, 0.99) ? p.v.key : G.int(0, 2)); else G.swipe(p, G.r() < 0.5 ? 1 : 3) },
}
/** Người vừa nhận pháo cần một nhịp để nhìn, khỏi bấm nhầm theo đà. */
const p_in = (p: Pl, G: Arena) => G.t - p.v.got > 0.25
export const MIND: Mini[] = [quan, loc, khe, noidoi, phao]

