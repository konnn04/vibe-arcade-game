import type { Rng } from '@arcade/sdk'
import { chordTones, KIT, ladder, SPEC, strumNotes, type Chord, type Inst, type Mode } from './music'
/** Một nốt đệm: phách trong ô, độ dài, cao độ, độ mạnh; s: quạt dây xuống (1) hoặc lên (-1). */
export interface Hit { b: number; d: number; m: number; v: number; s?: number }
export interface CompCtx { style: string; sig: 3 | 4; key: number; mode: Mode; chord: (b: number) => Chord; bar: number; lvl: number; r: Rng; mem: { m: number } }
/** Chuỗi 16 ô (nửa phách của 2 ô nhịp là quá dài, nên mỗi ký tự là một phần tư phách). X mạnh, x vừa, o nhẹ. */
const GRID: Record<string, Record<string, string>> = {
  ballad: { 0: 'X.....x.X.......', 1: '....X.......X...', 3: 'x.o.x.o.x.o.x.o.' }, pop: { 0: 'X..x....X.x.....', 1: '....X.......X..o', 3: 'x.x.x.x.x.x.x.x.' }, funk: { 0: 'X..x..x...x..x..', 1: '....X..o.o..X..o', 3: 'x.xxx.xxx.xxx.x.' },
  bossa: { 0: 'X..xx..xX..xx..x', 2: 'x..x..x...x..x..', 3: 'xoxoxoxoxoxoxoxo' }, dan: { 0: 'X...X.x.X...X...', 2: 'x.x...x.x.x.x...', 5: '......x.......x.', 6: '..........x...x.' }, valse: { 0: 'X...........', 1: '....x...x...', 3: 'x...x...x...' },
}
const FEST: Record<string, string> = { 0: 'X..x..X.X..x....', 1: '..o..o....o.o.o.', 2: '............x.x.', 3: 'x...x...x...x...', 6: '..x...x...x...x.' }, FEST3: Record<string, string> = { 0: 'X.......x...', 1: '....x.....o.', 3: '....x...x...' }
const near = (tones: number[], lo: number, hi: number) => { const o: number[] = []; for (let m = lo; m <= hi; m++) if (tones.includes(m % 12)) o.push(m); return o }
const V: Record<string, number> = { X: 1, x: 0.72, o: 0.4 }

/** Soạn phần đệm cho một ô nhịp. lvl 0 nhẹ, 1 vừa, 2 sôi. */
export function comp(inst: Inst, c: CompCtx): Hit[] {
  const o: Hit[] = [], { sig, r, lvl, key } = c, st = sig === 3 ? 'valse' : c.style === 'none' ? 'ballad' : c.style, L = 0.5 + lvl * 0.17, T = (b: number) => chordTones(c.chord(b), key), put = (b: number, d: number, m: number, v: number, s?: number) => o.push({ b, d, m, v: Math.min(1, v * L * (0.93 + r() * 0.14)), ...(s ? { s } : {}) }), last = c.bar % 4 === 3
  const spans: [number, number][] = []; for (let b = 0; b < sig; ) { let e = b + 1; const k = c.chord(b); while (e < sig && c.chord(e).r === k.r && c.chord(e).q === k.q) e++; spans.push([b, e - b]); b = e }
  switch (SPEC[inst].kind) {
    case 'kit': {
      if (inst === 'hoi') { for (const [p, g] of Object.entries(sig === 3 ? FEST3 : FEST)) [...g].forEach((x, i) => { if (V[x] && (lvl > 0 || x !== 'o')) put(i / 4, 0.2, Number(p), V[x]) }); if (last && lvl > 0) put(0, 1, r() < 0.5 ? 4 : 5, 0.8); break }
      const g = GRID[st], fill = last && lvl > 0 && sig === 4
      for (const [p, s] of Object.entries(g)) [...s].forEach((x, i) => { if (!V[x] || (lvl === 0 && x === 'o') || (fill && i >= 12)) return; const q = p === '3' && lvl === 2 && st !== 'dan' ? 8 : Number(p); put(i / 4, 0.2, q === 3 && i % 8 === 6 && lvl === 2 ? 4 : q, V[x] * (p === '3' ? 0.75 : 1)) })
      if (fill) [1, 1, 5, 5, 6, 6].slice(0, 2 + lvl * 2).forEach((p, i, a) => put(3 + i / a.length, 0.2, p, 0.65 + i * 0.07)); if (c.bar % 8 === 0 && lvl > 0) put(0, 2, 7, 0.75)
      break
    }
    case 'bass': for (const [b, d] of spans) {
      const t = T(b), root = near([t[0]], 28, 40)[0], fifth = near([t[2]], root + 1, root + 11)[0] ?? root
      if (sig === 3) { put(b, 1.8, root, 0.95); if (lvl > 1 && d > 2) put(b + 2, 0.8, fifth, 0.7); continue }
      if (st === 'funk') { const p = [0, 0.75, 1.5, 2.5, 3.25]; p.filter((x) => x < d).forEach((x, i) => put(b + x, 0.35, i === 2 ? root + 12 : i === 4 ? fifth : root, 0.9)) }
      else if (st === 'bossa') for (let x = 0; x < d; x += 2) { put(b + x, 1.3, x % 4 ? fifth : root, 0.9); if (x + 1.5 < d) put(b + x + 1.5, 0.45, x % 4 ? fifth : root, 0.65) }
      else if (st === 'pop' && lvl > 0) for (let x = 0; x < d; x += 0.5) put(b + x, 0.42, x === d - 0.5 && lvl > 1 ? fifth : root, x % 1 ? 0.65 : 0.9)
      else { put(b, Math.min(1.8, d), root, 0.95); if (d > 2) put(b + 2, 1.7, fifth, 0.75) }
    } break
    case 'guitar': for (const [b, d] of spans) {
      const s = strumNotes(c.chord(b), key).filter((m) => m >= 0), all = (x: number, dir: number, v: number) => { const q = dir > 0 ? s : s.slice(-4).reverse(); q.forEach((m, i) => put(b + x + i * 0.018, 1.6, m, v * (1 - i * 0.03), dir)) }
      if (lvl === 0 || st === 'ballad' || sig === 3) { const seq = sig === 3 ? [0, 2, 3, 4, 3, 2] : [0, 2, 3, 4, 5, 4, 3, 2]; for (let i = 0; i < d * 2; i++) put(b + i / 2, 1.4, s[Math.min(seq[i % seq.length], s.length - 1)], i ? 0.62 : 0.85) }
      else { const P: [number, number, number][] = st === 'funk' ? [[0, 1, 0.8], [0.75, -1, 0.5], [1.5, 1, 0.7], [2.25, -1, 0.5], [2.5, 1, 0.8], [3.5, -1, 0.6]] : st === 'bossa' ? [[0, 1, 0.7], [1.5, 1, 0.65], [2.5, 1, 0.7], [3.5, 1, 0.55]] : [[0, 1, 0.85], [1, 1, 0.65], [1.5, -1, 0.5], [2.5, -1, 0.55], [3, 1, 0.75], [3.5, -1, 0.5]]; for (const [x, dir, v] of P) if (x < d) all(x, dir, v * 0.8) }
    } break
    case 'keys': for (const [b, d] of spans) {
      const t = T(b), top = near(t, 58, 71).slice(0, 3), root = near([t[0]], 40, 51)[0]
      if (inst === 'organ') { [root, ...top].forEach((m, i) => put(b, d * 0.97, m, i ? 0.5 : 0.55)); continue }
      put(b, d * 0.95, root, 0.75)
      if (lvl === 0 || st === 'ballad') { const q = near(t, 60, 77), seq = [0, 1, 2, 3, 2, 1, 2, 1]; for (let i = 1; i < d * 2; i++) put(b + i / 2, 0.8, q[seq[i % 8] % q.length], 0.5) }
      else { const P = sig === 3 ? [1, 2] : st === 'funk' ? [0.75, 1.5, 2.75] : st === 'bossa' ? [0, 1.5, 3] : st === 'dan' ? [0.5, 1.5, 2.5, 3.5] : [0, 1, 2, 3]; for (const x of P) if (x < d) top.forEach((m) => put(b + x, st === 'funk' ? 0.25 : 0.6, m, 0.5)); if (lvl > 1 && d > 2) put(b + 2, 1, root + 12 > 56 ? root : root + 12, 0.55) }
    } break
    case 'tranh': for (const [b, d] of spans) {
      const q = near(T(b), 55, 82); if (b === 0 && c.bar % 2 === 0) q.slice(0, 8).forEach((m, i) => put(i * 0.07, 2, m, 0.45 + i * 0.03)); else put(b, 1.5, q[0], 0.6)
      for (let x = 1; x < d; x += lvl > 1 ? 0.5 : 1) if (r() < 0.8) put(b + x, 1, q[2 + Math.floor(r() * Math.min(5, q.length - 2))], 0.5)
    } break
    case 'bow': { let m = c.mem.m || 69; for (const [b, d] of spans) { const q = near(T(b), 62, 81); m = q.reduce((a, x) => (Math.abs(x - m) < Math.abs(a - m) ? x : a), q[0]); if (r() < 0.35) m = q[Math.min(q.length - 1, q.indexOf(m) + 1)]; put(b, d * 0.96, m, 0.55) } c.mem.m = m; break }
    case 'wind': {
      // Câu thổi thưa: hai ô chơi, hai ô nghỉ lấy hơi
      if (c.bar % 4 > 1 && lvl < 2) break
      const S = SPEC[inst], lad = ladder(Math.max(S.lo, 62), Math.min(S.hi, 86), key, c.mode === 'free' ? 'minor' : c.mode); let i = c.mem.m || Math.floor(lad.length / 2), b = r() < 0.4 ? 0.5 : 0
      while (b < sig - 0.1) { const d = Math.min(sig - b, r() < 0.4 ? 0.5 : r() < 0.7 ? 1 : 2); if (b % 1 === 0) { const t = T(Math.floor(b)), k = lad.map((m, j) => ({ j, e: Math.abs(j - i) + (t.includes(m % 12) ? 0 : 9) })).sort((x, y) => x.e - y.e)[0]; i = k.j } else i = Math.max(1, Math.min(lad.length - 2, i + (r() < 0.5 ? -1 : 1))); put(b, d * 0.93, lad[i], 0.6); b += d; if (r() < 0.12) b += 0.5; i = Math.max(1, Math.min(lad.length - 2, i + Math.round((r() - 0.5) * 4))) }
      c.mem.m = i
    }
  }
  return o.filter((h) => h.m !== undefined && h.b < sig && (SPEC[inst].kind !== 'kit' || h.m < KIT[inst as 'drums'].length))
}
