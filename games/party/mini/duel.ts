/** Đấu tay đôi và hợp sức từng cặp. Lẻ người thì dân làng vào cho đủ cặp. */
import { msg } from '@arcade/sdk'
import type { Arena, Mini, Pl } from '../core'
import { LAG } from './beat'

const { abs, min, max, floor, PI, sin } = Math
/** Xếp cặp và chỗ đứng: tối đa hai hàng, mỗi hàng hai sới. */
function pairs(G: Arena, gap = 1.4) {
  const l = G.shuffle([...G.p]), n = Math.ceil(l.length / 2), out: [Pl, Pl][] = []
  for (let k = 0; k < n; k++) {
    const a = l[k * 2], b = l[k * 2 + 1], cx = n === 1 ? 0 : (k % 2 ? 4.6 : -4.6), cz = n <= 2 ? 0.5 : k < 2 ? -2 : 3
    out.push([a, b]); for (const [p, s] of [[a, -1], [b, 1]] as const) { p.x = cx + s * gap; p.z = cz; p.ry = s < 0 ? PI / 2 : -PI / 2; p.v.pair = k; p.v.cx = cx; p.v.side = s }
  }
  return out
}
const foe = (G: Arena, p: Pl): Pl => { const [a, b] = G.d.pairs[p.v.pair]; return a === p ? b : a }
const NAMES = ['Đẩy', 'Thủ', 'Nhử'], FACE = ['💪', '🛡️', '🎭']
/** 0 Đẩy thắng Nhử, 1 Thủ thắng Đẩy, 2 Nhử thắng Thủ. */
export const beats = (a: number, b: number) => (a === 0 && b === 2) || (a === 1 && b === 0) || (a === 2 && b === 1)

export const vat: Mini = {
  id: 'vat', name: 'Đấu Vật Đoán Thế', rule: 'Đẩy thắng Nhử, Nhử thắng Thủ, Thủ thắng Đẩy. Đẩy bạn ra khỏi sới.', icon: 'pick', kind: 'duel', time: 55, look: 'yard', medals: [3, 5, 7],
  setup(G) { G.d.pairs = pairs(G, 0.8); G.d.till = 0.3; G.d.phase = 0; G.d.round = 0; for (const [a, b] of G.d.pairs) { G.add('ring', a.v.cx, a.z, { s: 2.9, c: '#f4d9a0' }); a.v.pos = b.v.pos = 0; a.v.sta = b.v.sta = 3 } },
  step(G, dt) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase !== 1) {
        if (d.round >= 8 || d.pairs.every(([a]: Pl[]) => a.v.done)) { G.over = true; return }
        d.round++; d.phase = 1; d.till = G.t + 4; for (const p of G.p) { p.v.a = undefined; if (!p.v.done) p.txt = '' } G.note = msg('Hiệp {0}', d.round)
      } else {
        d.phase = 2; d.till = G.t + 1.8; G.note = ''; G.sfx('hit')
        for (const [a, b] of d.pairs as [Pl, Pl][]) {
          if (a.v.done) continue
          for (const p of [a, b]) { p.v.a ??= 1; if (p.v.a === 0) p.v.sta--; else p.v.sta = min(3, p.v.sta + (p.v.a === 1 ? 1 : 0)); p.txt = FACE[p.v.a]; p.pose = p.v.a === 0 ? 'jab' : p.v.a === 1 ? 'crouch' : 'throwIt' }
          const w = beats(a.v.a, b.v.a) ? a : beats(b.v.a, a.v.a) ? b : null
          if (w) { const l = w === a ? b : a; G.gain(w, 1); a.v.pos += (w === a ? 1 : -1) * (w.v.a === 0 ? 1.1 : 0.75); b.v.pos = a.v.pos; l.pose = 'dizzy' }
          if (abs(a.v.pos) >= 2) { const win = a.v.pos > 0 ? a : b; G.gain(win, 3); a.v.done = b.v.done = true; win.pose = 'cheer'; (win === a ? b : a).pose = 'limp'; G.sfx('win') }
        }
      }
    }
    for (const p of G.p) {
      if (d.phase === 1 && !p.v.done && p.pk >= 0 && p.pk < 3 && (p.pk !== 0 || p.v.sta > 0)) { p.v.a = p.pk; p.txt = '✔'; G.sfx('click') }
      if (d.phase === 1 && !p.v.done) p.pose = 'idle'
      const x = p.v.cx + p.v.side * 0.8 + (p.v.pos ?? 0); p.x += (x - p.x) * min(1, dt * 8)
    }
    if (d.phase === 1 && G.p.every((p) => p.v.a !== undefined || p.v.done)) d.till = min(d.till, G.t + 0.4)
  },
  pad: (G, p) => (p.v.done ? { ui: 'wait', hint: 'Sới của bạn đã phân thắng bại' } : G.d.phase === 1 ? { ui: 'pick', cols: 3, big: msg('Sức: {0}', '●'.repeat(max(0, p.v.sta)) || '○'), hint: msg('Đấu với {0}', foe(G, p).name), items: NAMES.map((t, i) => ({ t, big: FACE[i], on: p.v.a === i, off: i === 0 && p.v.sta <= 0 })) } : { ui: 'wait', hint: 'Xem đòn trên TV' }),
  bot(G, p, dt) {
    if (G.d.phase !== 1 || p.v.done) return
    if (p.ai.n !== G.d.round) { p.ai.n = G.d.round; p.ai.t = G.range(0.6, 2.8) }
    if ((p.ai.t -= dt) > 0) return; p.ai.t = 99
    const f = foe(G, p); let a = G.int(0, 2)
    // Khôn thì biết đối thủ hết sức sẽ không đẩy được
    if (G.lvl && f.v.sta <= 0 && G.odds(0, 0.5, 0.8)) a = 2
    if (a === 0 && p.v.sta <= 0) a = 1
    G.choose(p, a)
  },
}

export const gay: Mini = {
  id: 'gay', name: 'Đấu Gậy Chờ Trống', rule: 'Trống đỏ nổi lên mới được vụt. Vụt sớm hay nhầm trống xanh là thua hiệp.', icon: 'tap', kind: 'duel', time: 45, look: 'field', medals: [3, 4, 6],
  setup(G) { G.d.pairs = pairs(G, 1.1); G.d.sig = G.add('bigdrum', 0, -4.2, { c: '#777', s: 1.4 }); G.d.phase = 0; G.d.till = 1; G.d.round = 0 },
  step(G) {
    const d = G.d
    if (G.t >= d.till) {
      if (d.phase === 0) { if (d.round >= 7) { G.over = true; return } d.round++; d.phase = 1; d.till = G.t + G.range(1.2, 3.4); d.fake = G.r() < 0.35 ? d.till - G.range(0.5, 1) : 0; d.sig.c = '#777'; G.big = ''; G.note = 'Chờ trống đỏ...'; for (const p of G.p) { p.v.res = ''; p.v.hit = 0; p.txt = '' } }
      else if (d.phase === 1) { d.phase = 2; d.go = G.t; d.till = G.t + 1.3; d.sig.c = '#ff3a2a'; G.big = '💥'; G.note = 'Vụt!'; G.sfx('bell') }
      else {
        d.phase = 0; d.till = G.t + 1.6; d.sig.c = '#777'; G.big = ''
        for (const [a, b] of d.pairs as [Pl, Pl][]) {
          const t = (p: Pl) => (p.v.res === 'early' ? 99 : p.v.hit || 50), w = t(a) < t(b) ? a : t(b) < t(a) ? b : null
          if (w && t(w) < 50) { G.gain(w, 1); const l = w === a ? b : a; w.pose = 'cheer'; l.pose = 'limp' } else if (a.v.res === 'early' && b.v.res !== 'early') G.gain(b, 1); else if (b.v.res === 'early' && a.v.res !== 'early') G.gain(a, 1)
        }
        G.note = ''
      }
    }
    if (d.phase === 1 && d.fake && G.t >= d.fake) { d.fake = 0; d.sig.c = '#3a8aff'; d.blue = G.t + 0.45; G.sfx('wood') }
    if (d.phase === 1 && d.sig.c === '#3a8aff' && G.t > d.blue) d.sig.c = '#777'
    for (const p of G.p) if (p.da && !p.v.res && d.phase > 0) {
      p.pose = 'smash'; G.sfx('swish', p)
      // Ai bấm trước hiệu lệnh quá độ trễ mạng thì mới tính là vội
      if (d.phase === 1) { p.v.res = 'early'; p.txt = 'Vội!' } else { p.v.res = 'ok'; p.v.hit = max(0.01, G.t - d.go - LAG); p.txt = msg('{0} giây', p.v.hit.toFixed(2)) }
    }
  },
  pad: (G, p) => ({ ui: 'tap', a: 'Vụt!', hint: msg('Đấu với {0}. Nhìn trống trên TV', foe(G, p).name), big: p.v.res === 'early' ? 'Vội quá!' : '' }),
  bot(G, p, dt) {
    const d = G.d
    if (d.phase === 2 && !p.v.res) { if (p.ai.n !== d.round) { p.ai.n = d.round; p.ai.t = [0.55, 0.38, 0.27][G.lvl] + G.err(0.18) } if ((p.ai.t -= dt) <= 0) G.tapA(p) }
    else if (d.phase === 1 && !p.v.res && d.sig.c === '#3a8aff' && G.r() < dt * [0.9, 0.35, 0.05][G.lvl]) G.tapA(p)
  },
}

export const cua: Mini = {
  id: 'cua', name: 'Kéo Cưa Lừa Xẻ', rule: 'Hai người một cưa: tới lượt ai người đó vuốt về phía mình, đều tay mới đứt gỗ.', icon: 'swipe', kind: 'coop', time: 28, look: 'field', medals: [35, 60, 85],
  setup(G) { G.d.pairs = pairs(G, 1.7); for (const [a] of G.d.pairs) { const o = G.add('log', a.v.cx, a.z); a.v.log = o; a.v.turn = -1; a.v.n = 0; a.v.lock = 0 } },
  step(G) {
    for (const [a, b] of G.d.pairs as [Pl, Pl][]) {
      for (const p of [a, b]) {
        if (p.sw !== 1 && p.sw !== 3) continue
        const want = p.v.side < 0 ? 3 : 1
        if (a.v.turn !== p.v.side || p.sw !== want || a.v.lock > G.t) { a.v.lock = G.t + 0.5; G.sfx('rub', p); G.buzz(p, 100); p.txt = 'Kẹt cưa!'; continue }
        a.v.turn = -p.v.side; a.v.n++; a.score++; b.score++; G.sfx('pencil', p); p.v.sw = G.t + 0.3; G.buzz(foe(G, p), 25)
        if (a.v.n % 10 === 0) { G.sfx('wood', p); G.pop(a.v.log, 'Đứt một khúc!'); for (const q of [a, b]) q.score += 3 }
      }
      for (const p of [a, b]) { p.pose = (p.v.sw ?? 0) > G.t ? 'crouch' : 'idle'; if (a.v.lock < G.t) p.txt = a.v.turn === p.v.side ? '⇦' : ''; if (a.v.lock < G.t && a.v.turn === p.v.side && p.v.side > 0) p.txt = '⇨' }
      a.v.log.v = a.v.n % 10; a.v.log.r = sin(a.v.turn) * 0.3
    }
    G.d.win = G.p.reduce((n, p) => n + p.score, 0) / G.p.length >= 35
  },
  pad: (G, p) => { const a = G.d.pairs[p.v.pair][0]; return { ui: 'swipe', big: a.v.turn === p.v.side ? (p.v.side < 0 ? '⇦' : '⇨') : '...', hint: a.v.turn === p.v.side ? (p.v.side < 0 ? 'Lượt bạn: vuốt sang trái' : 'Lượt bạn: vuốt sang phải') : msg('Chờ {0} kéo', foe(G, p).name) } },
  bot(G, p, dt) { const a = G.d.pairs[p.v.pair][0]; if (a.v.turn !== p.v.side || a.v.lock > G.t) { p.ai.t = [0.55, 0.35, 0.22][G.lvl] * (0.7 + G.r() * 0.6); return } if ((p.ai.t -= dt) <= 0) G.swipe(p, G.odds(0.92, 0.97, 1) ? (p.v.side < 0 ? 3 : 1) : 0 + (p.v.side < 0 ? 1 : 3)) },
}
export const DUEL: Mini[] = [vat, gay, cua]
