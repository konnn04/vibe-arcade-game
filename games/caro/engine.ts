/** Đọc thế caro. Bàn là mảng n×n, 0 trống, k là nét của phe k. */
export type Board = number[]
export const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const
/** Thế một nét tạo ra trên một đường. */
export const TWO = 1, OPEN2 = 2, THREE = 3, OPEN3 = 4, FOUR = 5, OPEN4 = 6, FIVE = 7
const at = (b: Board, n: number, x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? -1 : b[y * n + x])

/** Đường năm đi qua ô c. capped: năm ô mà hai đầu đều bị phe khác chặn thì không tính (mép giấy không phải là chặn). */
export function lineAt(b: Board, n: number, c: number, need = 5, capped = false): number[] | null {
  const p = b[c], x = c % n, y = (c / n) | 0; if (!p) return null
  for (const [dx, dy] of DIRS) {
    let i = 0, j = 0; while (at(b, n, x - dx * (i + 1), y - dy * (i + 1)) === p) i++; while (at(b, n, x + dx * (j + 1), y + dy * (j + 1)) === p) j++
    if (i + j + 1 < need) continue
    if (capped && at(b, n, x - dx * (i + 1), y - dy * (i + 1)) > 0 && at(b, n, x + dx * (j + 1), y + dy * (j + 1)) > 0) continue
    return Array.from({ length: i + j + 1 }, (_, k) => (y + dy * (k - i)) * n + x + dx * (k - i))
  }
  return null
}

// Mười ô quanh ô đang xét (năm mỗi bên), mỗi ô: 0 trống, 1 của mình, 2 của người khác, 3 ngoài giấy
const memo = [new Uint8Array(4 ** 10), new Uint8Array(4 ** 10)]
const five = (l: number[], capped: boolean) => { let i = 5, j = 5; while (i > 0 && l[i - 1] === 1) i--; while (j < 10 && l[j + 1] === 1) j++; return j - i >= 4 && !(capped && i > 0 && j < 10 && l[i - 1] === 2 && l[j + 1] === 2) }
/** Có mấy ô mà đặt thêm một nét là thành năm, tính cả đường không đi qua giữa. */
function fives(l: number[], capped: boolean) {
  let k = 0
  for (let e = 1; e < 10; e++) if (!l[e]) { l[e] = 1; let i = e, j = e; while (i > 0 && l[i - 1] === 1) i--; while (j < 10 && l[j + 1] === 1) j++; if (i <= 5 && j >= 5 && j - i >= 4 && !(capped && i > 0 && j < 10 && l[i - 1] === 2 && l[j + 1] === 2)) k++; l[e] = 0 }
  return k
}
function classify(l: number[], capped: boolean) {
  if (five(l, capped)) return FIVE
  const f = fives(l, capped); if (f > 1) return OPEN4; if (f) return FOUR
  let o3 = 0, t3 = 0, o2 = false
  for (let e = 1; e < 10; e++) if (!l[e]) { l[e] = 1; const g = fives(l, capped); if (g > 1) o3++; else if (g) t3++; if (!g && !o2) for (let h = 1; h < 10; h++) if (!l[h]) { l[h] = 1; if (fives(l, capped) > 1) o2 = true; l[h] = 0; if (o2) break } l[e] = 0 }
  if (o3) return OPEN3; if (t3) return THREE; if (o2) return OPEN2
  let own = 0, room = 1; for (const s of [-1, 1]) for (let k = 1; k < 5; k++) { const v = l[5 + s * k]; if (v > 1) break; room++; own += v }
  return room >= 5 && own ? TWO : 0
}
const L = Array(11).fill(0)
export function threat(b: Board, n: number, c: number, p: number, d: number, capped: boolean) {
  const [dx, dy] = DIRS[d], x = c % n, y = (c / n) | 0; let key = 0
  for (let k = -5; k <= 5; k++) { if (!k) { L[5] = 1; continue } const v = at(b, n, x + dx * k, y + dy * k), q = v < 0 ? 3 : v === 0 ? 0 : v === p ? 1 : 2; L[k + 5] = q; key = key * 4 + q }
  const M = memo[capped ? 1 : 0]; return (M[key] ||= classify(L, capped) + 1) - 1
}
const W = [0, 12, 110, 140, 900, 1000, 90000, 1e6]
/** Giá trị của ô c nếu phe p đánh vào: năm, bốn hở, đôi bốn, bốn ba, đôi ba… */
export function worth(b: Board, n: number, c: number, p: number, capped: boolean) {
  let v = 0, f = 0, t = 0; for (let d = 0; d < 4; d++) { const k = threat(b, n, c, p, d, capped); v += W[k]; if (k === FOUR) f++; if (k === OPEN3) t++ }
  if (v < 90000) { if (f > 1 || (f && t)) v += 60000; else if (t > 1) v += 18000 }
  return v
}
/** Chặn chỉ gấp khi bên kia sắp có bốn hở; thế nhỏ thì cứ công, không thì hai bên chặn nhau tới kín giấy. */
export const guard = (v: number) => (v >= 90000 ? v * 0.92 : v >= 60000 ? v * 0.8 : v >= 18000 ? v * 0.6 : v * 0.42)
export const best = (b: Board, n: number, p: number, capped: boolean) => { let m = 0; for (const c of near(b, n)) m = Math.max(m, worth(b, n, c, p, capped)); return m }
/** Ô trống cách nét có sẵn không quá hai ô. */
export function near(b: Board, n: number, r = 2) {
  const out: number[] = []; let any = false
  for (let c = 0; c < b.length; c++) { if (b[c]) { any = true; continue } const x = c % n, y = (c / n) | 0; let hit = false; for (let j = Math.max(0, y - r); j <= Math.min(n - 1, y + r) && !hit; j++) for (let i = Math.max(0, x - r); i <= Math.min(n - 1, x + r); i++) if (b[j * n + i]) { hit = true; break } if (hit) out.push(c) }
  return any ? out : [((n / 2) | 0) * n + ((n / 2) | 0)]
}
/** Các ô phe p đánh vào là thắng ngay. */
export const wins = (b: Board, n: number, p: number, capped: boolean, C = near(b, n, 1)) => C.filter((c) => { for (let d = 0; d < 4; d++) if (threat(b, n, c, p, d, capped) === FIVE) return true; return false })

/** Tìm chuỗi bốn liên tục dẫn tới thắng, ngắn nhất trong giới hạn. foe chỉ được chặn. */
export function* chain(b: Board, n: number, p: number, foe: number, depth: number, capped: boolean, cap = { left: 60000 }): Generator<void, number[] | null> {
  for (let k = 1; k <= depth; k++) { const r: number[] | null = yield* dig(b, n, p, foe, k, capped, cap); if (r) return r; if (cap.left <= 0) return null }
  return null
}
function* dig(b: Board, n: number, p: number, foe: number, k: number, capped: boolean, cap: { left: number }): Generator<void, number[] | null> {
  const C = near(b, n), w = wins(b, n, p, capped, C); cap.left -= C.length; if ((cap.left & 1023) < C.length) yield; if (w.length) return [w[0]]; if (k < 2 || cap.left <= 0) return null
  const fw = wins(b, n, foe, capped, C); if (fw.length > 1) return null
  const M = (fw.length ? fw : C).flatMap((c) => { let q = 0; for (let d = 0; d < 4; d++) q = Math.max(q, threat(b, n, c, p, d, capped)); return q === FOUR || q === OPEN4 ? [{ c, v: worth(b, n, c, p, capped) }] : [] }).sort((x, y) => y.v - x.v)
  for (const { c } of M) {
    b[c] = p; const t = wins(b, n, p, capped); let r: number[] | null = null
    if (t.length > 1 && !wins(b, n, foe, capped).length) r = k >= 2 ? [c, t[0], t[0]] : null
    else if (t.length === 1) { b[t[0]] = foe; if (!lineAt(b, n, t[0], 5, capped)) { const s: number[] | null = yield* dig(b, n, p, foe, k - 1, capped, cap); if (s) r = [c, t[0], ...s] } b[t[0]] = 0 }
    b[c] = 0; if (r) return r
  }
  return null
}

/** Như chain nhưng dùng cả ba hở: bên kia được chọn mọi cách chặn, cách nào cũng phải thua. */
export function* press(b: Board, n: number, p: number, foe: number, k: number, capped: boolean, cap = { left: 40000 }): Generator<void, number> {
  const C = near(b, n), w = wins(b, n, p, capped, C); cap.left -= C.length; if ((cap.left & 1023) < C.length) yield; if (w.length) return w[0]; if (k < 1 || cap.left <= 0) return -1
  const fw = wins(b, n, foe, capped, C); if (fw.length > 1) return -1
  const M = (fw.length ? fw : C).flatMap((c) => { let q = 0; for (let d = 0; d < 4; d++) q = Math.max(q, threat(b, n, c, p, d, capped)); return q >= OPEN3 ? [{ c, q, v: worth(b, n, c, p, capped) }] : [] }).sort((x, y) => y.v - x.v).slice(0, 7)
  for (const { c, q } of M) {
    b[c] = p; let ok = false; const t = wins(b, n, p, capped), f = wins(b, n, foe, capped).length
    if (!f && t.length > 1) ok = true
    else if (t.length === 1) { b[t[0]] = foe; ok = !lineAt(b, n, t[0], 5, capped) && (yield* press(b, n, p, foe, k - 1, capped, cap)) >= 0; b[t[0]] = 0 }
    else if (!f && q === OPEN3) { const D = near(b, n).filter((e) => { for (let d = 0; d < 4; d++) if (threat(b, n, e, p, d, capped) >= FOUR || threat(b, n, e, foe, d, capped) >= FOUR) return true; return false }); ok = D.length > 0; for (const e of D) { b[e] = foe; ok = (yield* press(b, n, p, foe, k - 1, capped, cap)) >= 0; b[e] = 0; if (!ok) break } }
    b[c] = 0; if (ok) return c; if (cap.left <= 0) return -1
  }
  return -1
}

export interface Brain { /** Số nước ép bằng ba hở và bốn; dv là để thủ. */ vct?: number; dv?: number; /** Tỉ lệ lỡ tay. */ slip: number; /** Số bốn liên tục nhìn được khi công và khi thủ. */ vcf: number; def: number; /** Tính trước mấy nước. */ ply: number; wide: number }
export const BRAINS: Brain[] = [
  { slip: 0.42, vcf: 0, def: 0, ply: 0, wide: 6 }, { slip: 0.3, vcf: 0, def: 0, ply: 0, wide: 6 }, { slip: 0.2, vcf: 0, def: 0, ply: 0, wide: 6 }, { slip: 0.12, vcf: 2, def: 0, ply: 0, wide: 6 }, { slip: 0.07, vcf: 3, def: 2, ply: 0, wide: 6 },
  { slip: 0.03, vcf: 4, def: 3, ply: 1, wide: 7 }, { slip: 0, vcf: 5, def: 4, vct: 2, ply: 1, wide: 7 }, { slip: 0, vcf: 7, def: 5, vct: 3, dv: 2, ply: 1, wide: 8 }, { slip: 0, vcf: 9, def: 6, vct: 4, dv: 4, ply: 1, wide: 8 }, { slip: 0, vcf: 12, def: 9, vct: 6, dv: 5, ply: 1, wide: 10 },
]
/** Chọn nước cho phe p. foes theo thứ tự tới lượt. Dừng giữa chừng được để không khựng hình. */
export function* think(b: Board, n: number, p: number, foes: number[], capped: boolean, B: Brain, rnd: () => number): Generator<void, number> {
  b = [...b]; const C = near(b, n), mine = wins(b, n, p, capped, C); if (mine.length) return mine[0]
  for (const f of foes) { const w = wins(b, n, f, capped, C); if (w.length && !(B.slip && rnd() < B.slip * 0.35)) return w.sort((x, y) => worth(b, n, y, p, capped) - worth(b, n, x, p, capped))[0] }
  const S = C.map((c) => ({ c, v: worth(b, n, c, p, capped) * 1.08 + Math.max(...foes.map((f, i) => guard(worth(b, n, c, f, capped)) * (i ? 0.85 : 1))) + centre(c, n) + rnd() * 6 })).sort((x, y) => y.v - x.v); yield
  if (B.slip && rnd() < B.slip) { const T = B.slip > 0.15 ? S.slice(0, 12) : S.slice(0, 7).filter((q) => q.v > S[0].v * 0.04); return T[Math.floor(rnd() * T.length)].c }
  if (foes.length > 1) return S[0].c
  const foe = foes[0]; if (B.vcf) { const r: number[] | null = yield* chain(b, n, p, foe, B.vcf, capped); if (r) return r[0] }
  if (B.vct) { const r: number = yield* press(b, n, p, foe, B.vct, capped); if (r >= 0) return r }
  let T = S.slice(0, B.wide)
  if (B.def) { const r: number[] | null = yield* chain(b, n, foe, p, B.def, capped, { left: 30000 }); if (r) { const pool = [...new Set([...r, ...S.slice(0, 14).map((q) => q.c)])].filter((c) => !b[c]), ok: typeof S = []; for (const c of pool) { b[c] = p; const q: number[] | null = yield* chain(b, n, foe, p, B.def, capped, { left: 12000 }); b[c] = 0; if (!q) ok.push(S.find((z) => z.c === c) ?? { c, v: 0 }); if (ok.length >= B.wide) break } if (ok.length) T = ok.sort((x, y) => y.v - x.v) } }
  if (B.ply && T.length > 1) { const U: typeof T = []; for (const q of T) { b[q.c] = p; U.push({ c: q.c, v: q.v - 0.9 * (yield* reply(b, n, foe, p, B.ply - 1, capped, Math.min(6, B.wide))) }); b[q.c] = 0 } T = U.sort((x, y) => y.v - x.v) }
  // Bỏ những nước để hở cho bên kia ép thắng
  if (B.dv) for (const q of T) { b[q.c] = p; const r: number = yield* press(b, n, foe, p, B.dv, capped, { left: 9000 }); b[q.c] = 0; if (r < 0) return q.c }
  return T[0].c
}
function* reply(b: Board, n: number, p: number, foe: number, d: number, capped: boolean, wide: number): Generator<void, number> {
  const S = near(b, n).map((c) => ({ c, v: worth(b, n, c, p, capped) * 1.08 + guard(worth(b, n, c, foe, capped)) })).sort((x, y) => y.v - x.v); yield; if (!S.length) return 0; if (!d || S[0].v > 9e5) return S[0].v
  let top = -Infinity; for (const q of S.slice(0, wide)) { b[q.c] = p; const v: number = q.v - 0.9 * (yield* reply(b, n, foe, p, d - 1, capped, wide)); b[q.c] = 0; if (v > top) top = v } return top
}
const centre = (c: number, n: number) => 6 - Math.max(Math.abs((c % n) - (n - 1) / 2), Math.abs(((c / n) | 0) - (n - 1) / 2)) * 0.7

/** Caro chớp: bốn ô thẳng hàng là ăn điểm, nên chỉ cần đếm cửa sổ bốn ô. */
export function quick(b: Board, n: number, p: number, rnd: () => number, sharp: number, block = 1) {
  let top = -1, pick = -1
  for (let c = 0; c < b.length; c++) if (!b[c]) { let v = rnd() * (3 + (1 - sharp) * 60); const x = c % n, y = (c / n) | 0
    for (const [dx, dy] of DIRS) for (let s = -3; s <= 0; s++) { let own = 0, other = 0, who = 0, bad = false; for (let k = s; k < s + 4; k++) { if (!k) continue; const q = at(b, n, x + dx * k, y + dy * k); if (q < 0) { bad = true; break } if (q === p) own++; else if (q) { if (who && who !== q) bad = true; who = q; other++ } } if (bad) continue; if (!other) v += [1, 8, 60, 900][own]; else if (!own) v += [0, 1, 25 * sharp * block, 420 * sharp * block][other] }
    if (v > top) { top = v; pick = c } }
  return pick
}
