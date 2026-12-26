/** Bàn 9 × 10, ô = y * 9 + x, Đỏ ở dưới (y 5 tới 9). Quân Đỏ dương, Đen âm.
 * 1 Tướng 2 Sĩ 3 Tượng 4 Mã 5 Xe 6 Pháo 7 Tốt; 8, 9: sĩ, tượng đã lật trong cờ úp, đi khắp bàn.
 * 12..17: quân úp, đi theo chỗ đang đứng. 22..27: quân úp máy đã đi thử, chưa biết là gì. */
export type Board = Int8Array | number[]
export const START = [5, 4, 3, 2, 1, 2, 3, 4, 5], X = (s: number) => s % 9, Y = (s: number) => (s / 9) | 0
export const NAMES = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt', 'Sĩ', 'Tượng']
export const initial = () => { const b = Array<number>(90).fill(0); START.forEach((p, x) => { b[x] = -p; b[81 + x] = p }); for (const x of [1, 7]) { b[18 + x] = -6; b[63 + x] = 6 } for (let x = 0; x < 9; x += 2) { b[27 + x] = -7; b[54 + x] = 7 } return b }
const VAL = Array<number>(28).fill(0); [0, 10000, 115, 110, 275, 600, 290, 40, 130, 150].forEach((v, i) => (VAL[i] = v)); for (let i = 12; i < 18; i++) { VAL[i] = 205; VAL[i + 10] = 235 }
/** Điểm chỗ đứng nhìn từ phía Đỏ. */
const PST: number[][] = Array.from({ length: 28 }, (_, c) => Array.from({ length: 90 }, (_, s) => { const x = X(s), y = Y(s), t = c % 10, m = 4 - Math.abs(x - 4), up = 9 - y; if (!t || (c > 9 && c < 20)) return 0; if (t === 7) return y > 4 ? (y === 6 ? 0 : 6) + (x === 4 ? 4 : 0) : 40 + m * 9 + (y >= 1 && y <= 3 ? 24 : y === 0 ? -14 : 6); if (t === 4) return m * 5 + Math.min(up, 7) * 4 - (y === 9 ? 14 : 0) + (y >= 1 && y <= 4 ? 10 : 0); if (t === 5) return Math.min(up, 6) * 2 + m * 2 + (y === 1 ? 8 : 0); if (t === 6) return (x === 4 ? 16 : m * 2) + (y === 7 ? 4 : y < 3 ? 6 : 0); if (t === 1) return y === 9 ? 6 : -14 * (9 - y); if (t === 2) return x === 4 ? 8 : 0; if (t === 3) return x === 4 ? 10 : 0; return m * 2 }))
export const worth = (c: number, s: number) => (c > 0 ? VAL[c] + PST[c][s] : c < 0 ? -(VAL[-c] + PST[-c][89 - s]) : 0)
const HJ = [[1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1], [2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0]], D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const palace = (x: number, y: number, red: boolean) => x > 2 && x < 6 && (red ? y > 6 && y < 10 : y < 3 && y >= 0)

/** Nước đi giả hợp lệ, mã = từ * 90 + tới. */
export function gen(b: Board, red: boolean, caps = false, out: number[] = []) {
  for (let s = 0; s < 90; s++) {
    const p = b[s]; if (!p || p > 0 !== red) continue; const c = red ? p : -p, t = c % 10, x = X(s), y = Y(s), free = c > 20
    const put = (nx: number, ny: number) => { const q = b[ny * 9 + nx]; if (q ? q > 0 !== red : !caps) out.push(s * 90 + ny * 9 + nx) }
    if (t === 5 || t === 6) for (const [dx, dy] of D4) { let nx = x + dx, ny = y + dy, scr = false; while (nx >= 0 && nx < 9 && ny >= 0 && ny < 10) { const q = b[ny * 9 + nx]; if (t === 5) { if (q) { if (q > 0 !== red) out.push(s * 90 + ny * 9 + nx); break } if (!caps) out.push(s * 90 + ny * 9 + nx) } else if (!scr) { if (q) scr = true; else if (!caps) out.push(s * 90 + ny * 9 + nx) } else if (q) { if (q > 0 !== red) out.push(s * 90 + ny * 9 + nx); break } nx += dx; ny += dy } }
    else if (t === 4) { for (const [dx, dy, lx, ly] of HJ) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 9 && ny >= 0 && ny < 10 && !b[(y + ly) * 9 + x + lx]) put(nx, ny) } }
    else if (t === 7) { const f = red ? -1 : 1; if (y + f >= 0 && y + f < 10) put(x, y + f); if (red ? y < 5 : y > 4) { if (x > 0) put(x - 1, y); if (x < 8) put(x + 1, y) } }
    else if (t === 1) { for (const [dx, dy] of D4) if (palace(x + dx, y + dy, red)) put(x + dx, y + dy); for (let ny = y + (red ? -1 : 1); ny >= 0 && ny < 10; ny += red ? -1 : 1) { const q = b[ny * 9 + x]; if (q) { if (q === (red ? -1 : 1)) out.push(s * 90 + ny * 9 + x); break } } }
    else if (t === 2 || t === 8) { for (const [dx, dy] of DG) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 9 && ny >= 0 && ny < 10 && (t === 8 || free || palace(nx, ny, red))) put(nx, ny) } }
    else for (const [dx, dy] of DG) { const nx = x + dx * 2, ny = y + dy * 2; if (nx >= 0 && nx < 9 && ny >= 0 && ny < 10 && !b[(y + dy) * 9 + x + dx] && (t === 9 || free || (red ? ny > 4 : ny < 5))) put(nx, ny) }
  }
  return out
}
export const kingAt = (b: Board, red: boolean) => { const k = red ? 1 : -1; for (let s = red ? 63 : 0; s < (red ? 90 : 27); s++) if (b[s] === k) return s; return -1 }
/** Bên này có đang bị chiếu không, tính cả hai tướng đối mặt. */
export function checked(b: Board, red: boolean) {
  const k = kingAt(b, red); if (k < 0) return true; const x = X(k), y = Y(k), T = (q: number) => (q > 0 !== red && q ? Math.abs(q) % 10 : 0)
  for (const [dx, dy] of D4) { let nx = x + dx, ny = y + dy, n = 0; while (nx >= 0 && nx < 9 && ny >= 0 && ny < 10) { const q = b[ny * 9 + nx]; if (q) { const t = T(q); if (!n && (t === 5 || (t === 1 && dx === 0))) return true; if (n && t === 6) return true; if (++n > 1) break } nx += dx; ny += dy } }
  for (const [dx, dy] of HJ) { const nx = x + dx, ny = y + dy; if (nx < 0 || nx > 8 || ny < 0 || ny > 9 || T(b[ny * 9 + nx]) !== 4) continue; const lx = Math.abs(dx) === 2 ? nx - dx / 2 : nx, ly = Math.abs(dy) === 2 ? ny - dy / 2 : ny; if (!b[ly * 9 + lx]) return true }
  const f = red ? -1 : 1; for (const [nx, ny] of [[x, y + f], [x - 1, y], [x + 1, y]]) if (nx >= 0 && nx < 9 && ny >= 0 && ny < 10) { const q = b[ny * 9 + nx]; if (T(q) === 7 && (nx === x || (red ? ny > 4 : ny < 5))) return true }
  for (const [dx, dy] of DG) { const nx = x + dx, ny = y + dy; if (nx < 0 || nx > 8 || ny < 0 || ny > 9) continue; const q = b[ny * 9 + nx], t = T(q), c = Math.abs(q); if (t === 8 || (t === 2 && c > 20)) return true; const mx = nx + dx, my = ny + dy; if (q || mx < 0 || mx > 8 || my < 0 || my > 9) continue; const u = T(b[my * 9 + mx]); if (u === 9 || (u === 3 && Math.abs(b[my * 9 + mx]) > 20)) return true }
  return false
}
export const after = (c: number) => { const a = Math.abs(c); return a > 9 && a < 20 ? c + (c > 0 ? 10 : -10) : c }
export const legal = (b: Board, red: boolean) => gen(b, red).filter((m) => { const f = (m / 90) | 0, t = m % 90, p = b[f], q = b[t]; if (Math.abs(q) === 1) return false; b[t] = after(p); b[f] = 0; const ok = !checked(b, red); b[f] = p; b[t] = q; return ok })

/** Tìm nước theo từng lát nhỏ để không khựng hình: gọi run nhiều lần tới khi done. */
export class Search {
  best = 0; score = 0; depth = 0; done = false; nodes = 0
  private b: Int8Array; private root: { m: number; v: number }[]; private i = 0; private d = 1; private a = -1e6; private pick = 0; private cap = 0; private stop = false; private hist = new Int32Array(8100); private cur: { m: number; v: number }[] = []
  constructor(b: Board, private red: boolean, private o: { nodes: number; max: number; /** Chấm điểm đúng cho mọi nước, để chọn lệch có chừng mực. */ wide?: boolean; avoid?: (m: number) => number }) { this.b = Int8Array.from(b); this.root = legal(this.b, red).map((m) => ({ m, v: 0 })); if (this.root.length < 2) this.done = true; this.best = this.root[0]?.m ?? 0 }
  run(slice = 9000) {
    const lim = this.nodes + slice; while (!this.done && this.nodes < lim) {
      const r = this.root[this.i], s0 = this.base(); this.cap = this.nodes + 60000; this.stop = false; const f = (r.m / 90) | 0, t = r.m % 90, p = this.b[f], q = this.b[t], n = after(p); this.b[t] = n; this.b[f] = 0
      let v = -this.ab(this.d - 1, -1e6, this.o.wide ? 1e6 : -this.a, this.red ? -(s0 - worth(p, f) - worth(q, t) + worth(n, t)) : s0 - worth(p, f) - worth(q, t) + worth(n, t), !this.red, 1); this.b[f] = p; this.b[t] = q; if (this.stop) { this.done = true; break } v -= this.o.avoid?.(r.m) ?? 0
      this.cur.push({ m: r.m, v }); if (v > this.a) { this.a = v; this.pick = r.m } this.i++
      if (this.i >= this.root.length) { this.best = this.pick; this.score = this.a; this.depth = this.d; this.root = this.cur.sort((x, y) => y.v - x.v); this.cur = []; this.i = 0; this.a = -1e6; this.d++; if (this.d > this.o.max || this.nodes > this.o.nodes || Math.abs(this.score) > 9000) this.done = true }
      else if (this.nodes > this.o.nodes * 1.6) this.done = true
    }
    return this.done
  }
  /** Các nước đầu bảng sau lần tìm trọn vẹn cuối, để máy yếu chọn lệch. */
  get list() { return this.root }
  private base() { let v = 0; for (let s = 0; s < 90; s++) if (this.b[s]) v += worth(this.b[s], s); return v }
  /** v: thế cờ nhìn từ bên đang tới lượt. */
  private ab(d: number, a: number, z: number, v: number, red: boolean, ply: number): number {
    if (++this.nodes > this.cap) { this.stop = true; return 0 } const q = d <= 0; if (q) { if (v >= z || ply > 16) return v; if (v > a) a = v }
    const b = this.b, L = gen(b, red, q), K = L.map((m) => { const c = Math.abs(b[m % 90]); return c ? 1e7 + VAL[c] * 16 - VAL[Math.abs(b[(m / 90) | 0])] : this.hist[m] }), sg = red ? 1 : -1; if (!q && !L.length) return -9999 + ply
    for (let i = 0; i < L.length; i++) {
      let j = i; for (let k = i + 1; k < L.length; k++) if (K[k] > K[j]) j = k; if (j !== i) { const m = L[i], k = K[i]; L[i] = L[j]; K[i] = K[j]; L[j] = m; K[j] = k }
      const m = L[i], f = (m / 90) | 0, t = m % 90, p = b[f], e = b[t]; if (e === 1 || e === -1) return 9999 - ply; const n = after(p); if (q && VAL[Math.abs(e)] + v + 80 < a) continue
      b[t] = n; b[f] = 0; const nv = v + sg * (worth(n, t) - worth(p, f) - worth(e, t)); let r: number
      if (i > 3 && d > 2 && !e) { r = -this.ab(d - 2, -a - 1, -a, -nv, !red, ply + 1); if (r > a) r = -this.ab(d - 1, -z, -a, -nv, !red, ply + 1) } else r = -this.ab(d - 1, -z, -a, -nv, !red, ply + 1)
      b[f] = p; b[t] = e; if (this.stop) return 0; if (r > a) { a = r; if (a >= z) { if (!e) this.hist[m] += d * d; return a } }
    }
    return a
  }
}

const play = (b: Board, m: number) => { const f = (m / 90) | 0, t = m % 90, q = b[t], p = b[f]; b[t] = p; b[f] = 0; return () => { b[f] = p; b[t] = q } }
export const mated = (b: Board, red: boolean) => !legal(b, red).length
/** Cờ thế: Đỏ chiếu liên tục và chiếu hết trong đúng ngần này nước. Trả các nước đầu đúng. */
export function mates(b: Board, n: number, lim = { n: 60000 }): number[] { const out: number[] = []; for (const m of legal(b, true)) { const u = play(b, m), ok = checked(b, false) && held(b, n - 1, lim); u(); if (ok) out.push(m); if (lim.n < 0) return [] } return out }
/** Đen vừa bị chiếu: mọi đường chạy đều bị chiếu hết trong n nước nữa. */
function held(b: Board, n: number, lim: { n: number }): boolean { if (--lim.n < 0) return false; const L = legal(b, false); if (!L.length) return true; if (n <= 0) return false; for (const r of L) { const u = play(b, r); let ok = false; for (const m of legal(b, true)) { const w = play(b, m); ok = checked(b, false) && held(b, n - 1, lim); w(); if (ok) break } u(); if (!ok) return false } return true }
/** Nước đỡ lâu nhất của Đen; null khi Đỏ đã đi trật, Đen thoát được. */
export function defend(b: Board, n: number): number | null { let best = -1, at = -1; for (const r of legal(b, false)) { const u = play(b, r); let k = 1; while (k <= n && !mates(b, k).length) k++; u(); if (k > n) return null; if (k > at) { at = k; best = r } } return best }

/** Ghi nước đi kiểu dân ta: "Pháo 2 bình 5", "Mã trước tiến 3". */
export function notation(b: Board, m: number): [name: string, col: string, act: string, to: string] {
  const f = (m / 90) | 0, t = m % 90, p = b[f], red = p > 0, c = Math.abs(p) % 10, col = (x: number) => (red ? 9 - x : x + 1), dy = (Y(f) - Y(t)) * (red ? 1 : -1), act = !dy ? 'bình' : dy > 0 ? 'tiến' : 'thoái', line = [1, 5, 6, 7].includes(c)
  let tag = String(col(X(f))); if (c !== 1) for (let y = 0; y < 10; y++) if (y !== Y(f) && b[y * 9 + X(f)] === p) tag = (red ? Y(f) < y : Y(f) > y) ? 'trước' : 'sau'
  return [NAMES[c], tag, act, String(dy && line ? Math.abs(dy) : col(X(t)))]
}
