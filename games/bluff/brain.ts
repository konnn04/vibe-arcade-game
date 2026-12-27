import { pick } from '@arcade/sdk'
import { CELLS, deckOf, doorOf, isCards, isDice, isTrue, isWild, OT, POT, power, SLAM } from './rules'
import type { BluffSim } from './sim'

export interface Move { a: string; v?: number; c?: number[]; to?: number }
/** C(n, k) dạng xác suất: rút h lá từ U lá có K lá đúng, có ít nhất n lá đúng. */
function atLeast(U: number, K: number, h: number, n: number) {
  if (n <= 0) return 1
  let p = 0; const lf = (x: number) => { let v = 0; for (let i = 2; i <= x; i++) v += Math.log(i); return v }, C = (a: number, b: number) => (b < 0 || b > a ? -Infinity : lf(a) - lf(b) - lf(a - b)), all = C(U, h)
  for (let k = n; k <= Math.min(h, K); k++) p += Math.exp(C(K, k) + C(U - K, h - k) - all)
  return Math.min(1, p || 0)
}
const binom = (n: number, p: number, k: number) => { if (k <= 0) return 1; let q = (1 - p) ** n, s = 0; for (let i = 0; i <= n; i++) { if (i >= k) s += q; q *= ((n - i) / (i + 1)) * (p / (1 - p)) } return Math.min(1, s) }

/** Máy chỉ dùng thứ một người ngồi ở ghế đó cũng biết: bài của mình, lá đã lật, tật lộ ra và tiếng tăm của từng người. */
export function brain(g: BluffSim, i: number): Move {
  const s = g.state, r = g.r, soul = g.soul(i), sk = g.skill, fog = (r() - 0.5) * [0.5, 0.22, 0.08][sk], al = g.alive(), foes = al.filter((j) => j !== i)
  /** Mức ngờ một người trước khi nhìn tới bài. */
  const fame = (j: number) => 0.3 + Math.min(0.2, g.stats[j].caught * 0.07) + (sk ? (g.tells[j] ? 0.2 : -0.06) : 0)
  if (s.phase === 'all') {
    if (g.asking === 'aim') { const low = [...foes].sort((a, b) => s.seats[a].hp - s.seats[b].hp || s.seats[a].left - s.seats[b].left); return { a: 'aim', v: r() < 0.45 ? low[0] : pick(r, foes) } }
    const tip = g.tip.get(i), danger = [0, 1, 2, 3].map((d) => s.cells.filter((b, c) => b && doorOf(c) === d).length / (CELLS / 4))
    if (g.asking === 'say') return { a: 'door', v: tip && r() < 0.55 ? pick(r, [0, 1, 2, 3].filter((d) => !tip.includes(d))) : Math.floor(r() * 4) }
    // Cửa ít bom, ít người khoe, và nằm trong lời rỉ tai
    const val = (d: number) => (tip ? (tip.includes(d) ? 1.4 : 0) : 0.7) * (1 - danger[d] * (s.seats[i].left < 4 ? 1.5 : 1.1)) - al.filter((j) => j !== i && s.seats[j].boast === d).length * 0.07 + r() * 0.35 + (s.seats[i].boast === d ? 0.3 - soul.lie * 0.5 : 0)
    const best = [0, 1, 2, 3].sort((a, b) => val(b) - val(a))[0], sus = foes.filter((j) => danger[s.seats[j].boast] > 0.6)
    return { a: 'door', v: best, to: r() < 0.3 + soul.doubt * 0.4 ? pick(r, sus.length ? sus : foes) : -1 }
  }
  if (isCards(s.play)) {
    const h = g.hands[i], last = g.last.at(-1), T = s.table, { deck } = deckOf(s.play, al.length), good = h.flatMap((c, k) => (isTrue(c, T) && c !== OT ? [k] : [])), bad = h.flatMap((c, k) => (!isTrue(c, T) && c < 4 ? [k] : [])), sp = h.flatMap((c, k) => (c === 4 || c === 5 ? [k] : [])), hot = h.indexOf(OT)
    if (last) {
      const seen = sk === 2 ? g.seen : [], known = [...h, ...seen], U = deck.length - known.length, K = deck.filter((c) => isTrue(c, T)).length - known.filter((c) => isTrue(c, T)).length
      const had = Math.min(U, s.seats[last.by].n + last.cards.length), lieP = (n: number, j: number) => 1 - atLeast(U, Math.max(0, K), had, n) * (1 - fame(j) - (n > 1 ? 0.06 * n : 0))
      const p = lieP(last.cards.length, last.by) + fog, out = s.seats[last.by].n === 0 ? 0.1 : 0, risk = 1 / Math.max(1, s.seats[i].left)
      const need = soul.doubt + risk * 0.22 - out - (good.length ? 0 : 0.1) + (s.play === 'ot' && last.cards.length === 1 ? 0.06 : 0)
      if ((s.play === 'ot' || s.play === 'dai') && g.loose >= 4) { const parts = g.last.slice(-4), lies = parts.reduce((a, q) => a * lieP(q.cards.length, q.by), 1); const ok = s.play === 'ot' ? lies : parts.reduce((a, q) => a * (1 - lieP(q.cards.length, q.by)), 1); if (ok > 0.42 - fog) return { a: 'pot' } }
      if (g.must(i) || p > need) return { a: 'call' }
    }
    if (isWild(s.play)) return { a: 'play', c: [sp.length && r() < (h[sp[0]] === SLAM ? 0.3 : 0.45) ? sp[0] : good.length && r() > soul.lie * 0.6 ? pick(r, good) : bad.length ? pick(r, bad) : Math.floor(r() * h.length)] }
    if (hot >= 0 && r() < 0.4 + soul.lie * 0.2) return { a: 'play', c: [hot] }
    const lie = !good.length || (bad.length > 0 && r() < soul.lie * 0.55)
    if (lie && bad.length) { const n = r() < 0.62 ? 1 : r() < 0.8 ? 2 : 3, c = bad.slice(0, n); if (n > 1 && good.length && r() < 0.4) c[c.length - 1] = good[0]; return { a: 'play', c } }
    if (good.length) return { a: 'play', c: good.slice(0, 1 + Math.floor(r() * Math.min(3, good.length))) }
    return { a: 'play', c: [Math.max(0, hot)] }
  }
  if (isDice(s.play)) {
    const me = g.dice[i], tot = g.dice.flat().length, wild = s.play === 'xxdo', n = tot - me.length, own = (f: number) => me.filter((d) => d === f || (wild && d === 1)).length, pf = (f: number) => (wild && f > 1 ? 1 / 3 : 1 / 6), P = (c: number, f: number) => binom(n, pf(f), c - own(f)), b = s.bid
    const opts: { n: number; f: number; p: number }[] = []
    for (let f = 1; f <= 6; f++) { const c0 = b ? (f > b.f ? b.n : b.n + 1) : Math.max(1, own(f) + Math.floor(n * pf(f)) - 1); for (const c of [c0, c0 + 1]) if (c <= tot) opts.push({ n: c, f, p: P(c, f) - (c > c0 ? 0.08 : 0) + (r() < soul.lie * 0.4 ? r() * 0.35 : 0) }) }
    opts.sort((x, y) => y.p - x.p); const o = opts[0]
    if (b) {
      // Người cược hẳn có vài viên mặt đó, nên tin thêm một chút
      const pt = Math.min(1, P(b.n - (r() < 0.6 ? 1 : 0), b.f)) * (g.tells[b.by] && sk ? 0.72 : 1) + fog, eq = wild ? P(b.n, b.f) - P(b.n + 1, b.f) : 0
      if (eq > 0.24 && pt > 0.35 && r() < 0.3) return { a: 'exact' }
      if (!o || pt < 0.52 - soul.doubt * 0.35 || (o.p < 0.28 && 1 - pt > o.p)) return { a: 'call' }
    }
    return { a: 'bid', c: [o.n, o.f] }
  }
  if (s.play === 'to') {
    const mine = g.hands[i], q = s.seats[i], opp = g.inHand().length - 1
    const equity = (h: number[]) => { const deck = [...Array(52).keys()].filter((c) => !h.includes(c) && !s.board.includes(c)); let w = 0; const N = 50; for (let k = 0; k < N; k++) { for (let x = 0; x < opp * 2 + 5; x++) { const y = x + Math.floor(r() * (deck.length - x)); [deck[x], deck[y]] = [deck[y], deck[x]] } const bd = [...s.board, ...deck.slice(opp * 2, opp * 2 + 5 - s.board.length)], v = power([...h, ...bd]); let ok = 1; for (let o = 0; o < opp; o++) { const z = power([deck[o * 2], deck[o * 2 + 1], ...bd]); if (z > v) { ok = 0; break } } w += ok } return w / N }
    if (g.swap) { const sw = g.swap, val = sw.opts.map((c) => equity(mine.map((x, k) => (k === sw.i ? c : x)))); return { a: 'take', v: val.indexOf(Math.max(...val)) } }
    const e = Math.max(0, Math.min(1, equity(mine) + fog)), fin = s.all ? POT * 0.95 : 4, stay = ((1 - e) * fin) / POT, drop = q.bet / POT
    if (!g.swapped[i] && e < 0.55 && r() < 0.5) return { a: 'swap', v: ((mine[0] >> 2) + 1) % 13 < ((mine[1] >> 2) + 1) % 13 ? 0 : 1 }
    if (stay > drop + 0.12 + soul.lie * 0.18) return g.coward[i] && drop >= 0.2 ? { a: 'coward' } : { a: 'fold' }
    if (!s.all && !g.swapped[i] && (e > 0.86 || r() < soul.lie * 0.05) && r() < 0.6) return { a: 'allin' }
    return { a: 'stay' }
  }
  const c = s.claim
  if (c) { const known = s.seats[c.by].peek === 0 ? 1 : 0, p = binom(3, 0.42, c.n - known) * (1 - fame(c.by) * 0.5) + (c.n < 2 ? 0.15 : 0) + fog; return { a: p < 0.62 - soul.doubt * 0.45 ? 'call' : 'trust' } }
  const m = g.hearts(i), open = s.seats[i].peek === 0
  if (m < 2 && g.again[i] && r() < 0.35) return { a: 'again' }
  if (r() < soul.lie * 0.55 && m < 3) return { a: 'claim', v: m + 1 + (open && r() < 0.25 ? 1 : 0) }
  return m ? { a: 'claim', v: m } : r() < 0.35 ? { a: 'claim', v: 1 } : { a: 'pass' }
}
