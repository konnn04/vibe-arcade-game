/** Bộ phân tích nhạc: tìm nhịp độ, phách đầu và chỗ nhấn, để dựng bản nhảy cho bất kỳ bài nào. Chạy được cả trong trình duyệt lẫn Node. */
export interface Track {
  /** Nhịp mỗi phút. */ bpm: number
  /** Giây của phách mạnh đầu tiên trong tệp nhạc. */ off: number
  /** Mỗi nốt móc kép một chữ số: tiếng trầm (trống cái) mạnh cỡ nào. */ lo: string
  /** Tiếng trung và cao (giai điệu, trống con). */ hi: string
  /** Cao độ 0..9 tại đó. */ pit: string
  /** Tiếng tại đó ngân bao nhiêu móc kép, 0..g (16). Bài thêm từ bản cũ không có. */ len?: string
  /** Mỗi bốn ô nhịp một chữ: c lắng, A vừa, B cao trào. */ form: string
  /** 0..1, nhịp có đều từ đầu tới cuối không. */ sure: number
}
const N = 1024, HOP = 256, HZ = 22050
/** FFT cơ số 2 tại chỗ. */
function fft(re: Float32Array, im: Float32Array, cs: Float32Array, sn: Float32Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, st = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const c = cs[k * st], s = sn[k * st], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y } }
}
/** Đưa về 22 kHz, một kênh. */
export function mono(ch: Float32Array[], sr: number) {
  const k = sr / HZ, n = Math.floor(ch[0].length / k), x = new Float32Array(n), w = Math.max(1, Math.round(k))
  for (let i = 0; i < n; i++) { const p = Math.floor(i * k); let v = 0; for (const c of ch) for (let j = 0; j < w; j++) v += c[p + j] ?? 0; x[i] = v / w / ch.length }
  return x
}
/** Biên độ của nhịp f (Hz) trong đường nhấn, và pha của nó. */
function comb(e: Float32Array, f: number, a = 0, b = e.length): [number, number] { let x = 0, y = 0; const w = 2 * Math.PI * f * HOP / HZ; for (let i = a; i < b; i++) { x += e[i] * Math.cos(w * i); y -= e[i] * Math.sin(w * i) } return [Math.hypot(x, y) / (b - a), Math.atan2(y, x)] }
const digit = (v: number) => String(Math.max(0, Math.min(9, Math.round(v * 9))))

export function analyze(x: Float32Array, first?: number): Track {
  const F = Math.max(8, Math.floor((x.length - N) / HOP)), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2), win = new Float32Array(N), re = new Float32Array(N), im = new Float32Array(N)
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = -Math.sin(2 * Math.PI * i / N) } for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)
  const lo = new Float32Array(F), hi = new Float32Array(F), en = new Float32Array(F), pit = new Float32Array(F), last = new Float32Array(N / 2)
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < N; i++) { re[i] = x[f * HOP + i] * win[i]; im[i] = 0 } fft(re, im, cs, sn); let top = 0, at = 0
    for (let i = 1; i < N / 2; i++) { const m = Math.hypot(re[i], im[i]), l = Math.log1p(m * 8), d = l - last[i]; last[i] = l; en[f] += m * m; if (d > 0) { if (i < 8) lo[f] += d; else if (i < 380) hi[f] += d / (1 + i / 60) } const v = m * Math.sqrt(i); if (i > 12 && i < 180 && v > top) { top = v; at = i } }
    pit[f] = at ? Math.log2(at / 12) / Math.log2(15) : 0; en[f] = Math.sqrt(en[f])
  }
  // Bỏ nền: chỉ giữ chỗ nhô lên so với nửa giây quanh nó
  const lift = (e: Float32Array) => { const o = new Float32Array(F), W = 22; let s = 0; for (let i = 0; i < F + W; i++) { if (i < F) s += e[i]; if (i > 2 * W) s -= e[i - 2 * W - 1]; const c = i - W; if (c >= 0) o[c] = Math.max(0, e[c] - (s / Math.min(2 * W + 1, i + 1)) * 1.15) } return o }
  const L = lift(lo), H = lift(hi), E = L.map((v, i) => v * 1.3 + H[i])
  // Nhịp độ: tần số mà mọi chỗ nhấn cùng rơi vào, ưu tiên quanh 128
  const rate = (bpm: number) => { const f = bpm / 60; return (comb(E, f)[0] + comb(E, f * 2)[0] * 0.6 + comb(E, f * 4)[0] * 0.3 + comb(L, f)[0] * 0.8) * Math.exp(-((Math.log2(bpm / 128) / 0.62) ** 2) / 2) }
  let bpm = 120, best = 0; for (let b = 84; b <= 190; b += 0.2) { const r = rate(b); if (r > best) { best = r; bpm = b } } for (const st of [0.05, 0.01]) { const c = bpm; for (let b = c - st * 5; b <= c + st * 5; b += st) { const r = rate(b); if (r > best) { best = r; bpm = b } } }
  if (Math.abs(bpm - Math.round(bpm)) < 0.045) bpm = Math.round(bpm)
  const f0 = bpm / 60, beat = 60 / bpm, step = beat / 4, fr = HZ / HOP
  // Pha của phách: gộp cả nhịp đôi cho chắc rồi chọn nửa có tiếng trầm
  const ph = comb(E, f0 * 2)[1], half = 60 / bpm / 2; let t0 = ((-ph / (2 * Math.PI)) * half + half * 4) % half; const at = (e: Float32Array, t: number) => { const i = Math.round(t * fr); let m = 0; for (let k = -1; k <= 1; k++) m = Math.max(m, e[i + k] ?? 0); return m }
  const sumAt = (e: Float32Array, a: number, d: number) => { let s = 0, n = 0; for (let t = a; t < F / fr; t += d) { s += at(e, t); n++ } return s / Math.max(1, n) }
  if (sumAt(L, t0 + half, beat) + sumAt(H, t0 + half, beat) * 0.15 > sumAt(L, t0, beat) + sumAt(H, t0, beat) * 0.15) t0 += half
  // Ô nhịp bắt đầu ở phách nào: chỗ hoà âm và độ to hay đổi nhất
  let bar = 0, bs = -1; for (let b = 0; b < 4; b++) { let s = 0; for (let t = t0 + b * beat; t + beat * 4 < F / fr; t += beat * 4) { const i = Math.round(t * fr), w = Math.round(beat * fr); let p = 0, q = 0; for (let k = 1; k < w; k++) { p += en[i - k] ?? 0; q += en[i + k] ?? 0 } s += Math.abs(Math.log((q + 1) / (p + 1))) + at(L, t) * 0.02 } if (s > bs) { bs = s; bar = b } } t0 += bar * beat
  while (t0 - beat * 4 > -0.02) t0 -= beat * 4
  if (first !== undefined) t0 = first - LAG // biết chắc phách đầu nằm đâu thì khỏi đoán
  const segs = 8, phs = Array.from({ length: segs }, (_, i) => comb(E, f0 * 2, Math.floor((F * i) / segs), Math.floor((F * (i + 1)) / segs))[1]); let cx = 0, cy = 0; for (const p of phs) { cx += Math.cos(p); cy += Math.sin(p) } const sure = Math.hypot(cx, cy) / segs
  const bars = Math.max(4, Math.floor((F / fr - t0) / (beat * 4) / 4) * 4), K = bars * 16, a = new Float32Array(K), b = new Float32Array(K), p = new Float32Array(K); for (let k = 0; k < K; k++) { const t = t0 + k * step, i = Math.round(t * fr); a[k] = at(L, t); b[k] = at(H, t); p[k] = pit[Math.min(F - 1, i + 3)] ?? 0 }
  const cap = (v: Float32Array) => { const s = [...v].filter((q) => q > 0).sort((q, r) => q - r); return s[Math.floor(s.length * 0.93)] || 1 }, ca = cap(a), cb = cap(b)
  const pw = Array.from({ length: bars / 4 }, (_, i) => { let s = 0; const g = Math.round((t0 + i * beat * 16) * fr), n = Math.round(beat * 16 * fr); for (let k = 0; k < n; k++) s += en[g + k] ?? 0; return s / n }), srt = [...pw].sort((q, r) => q - r), mid = srt[Math.floor(srt.length / 2)]
  return { bpm: Math.round(bpm * 100) / 100, off: Math.round((t0 + LAG) * 10000) / 10000, lo: [...a].map((v) => digit(v / ca)).join(''), hi: [...b].map((v) => digit(v / cb)).join(''), pit: [...p].map(digit).join(''), form: pw.map((v) => (v < mid * 0.62 ? 'c' : v >= mid * 1.02 ? 'B' : 'A')).join(''), sure: Math.round(sure * 100) / 100, len: ring(x, bpm, t0 + LAG, K) }
}
/** Khung phân tích nhìn thấy tiếng trước khi tâm khung tới nơi; đo bằng tiếng gõ mẫu trong bài kiểm tra. */
export const LAG = 0.0323
/** Đo độ ngân: tại mỗi móc kép tìm nốt nổi nhất ở dải giọng hát và nhạc cụ, rồi theo đúng cao độ đó tới khi tắt, đổi nốt hoặc bị đánh lại. */
export function ring(x: Float32Array, bpm: number, off: number, K: number): string {
  const M = 2048, B = 190, G = HZ / HOP, st = 15 / bpm, F = Math.max(1, Math.floor((x.length - M) / HOP)), cs = new Float32Array(M / 2), sn = new Float32Array(M / 2), win = new Float32Array(M), re = new Float32Array(M), im = new Float32Array(M), S = new Float32Array(F * B); let out = ''
  for (let i = 0; i < M / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / M); sn[i] = -Math.sin(2 * Math.PI * i / M) } for (let i = 0; i < M; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / M)
  for (let f = 0; f < F; f++) { for (let i = 0; i < M; i++) { re[i] = x[f * HOP + i] * win[i]; im[i] = 0 } fft(re, im, cs, sn); for (let i = 0; i < B; i++) S[f * B + i] = Math.hypot(re[i], im[i]) }
  const near = (f: number, b: number) => { let m = 0; for (let j = -1; j <= 1; j++) m = Math.max(m, S[f * B + b + j] ?? 0); return m }
  for (let k = 0; k < K; k++) {
    const f0 = Math.round((off + k * st) * G - M / HOP / 2), a = f0 + 4, z = Math.round(f0 + st * G); if (a < 0 || z >= F) { out += '0'; continue }
    // Nốt nổi nhất: đỉnh hẹp, nhô khỏi hai bên, nên tiếng trống và tiếng xì không tính
    let best = 0, at = 0; for (let b = 14; b < B - 6; b++) { let v = 0, side = 0; for (let f = a; f <= z; f++) { v += S[f * B + b]; side += S[f * B + b - 5] + S[f * B + b + 5] } if (v > side * 0.9 && v * Math.sqrt(b) > best) { best = v * Math.sqrt(b); at = b } }
    if (!at) { out += '0'; continue }
    let top = 0; for (let f = a; f <= z; f++) top = Math.max(top, near(f, at)); let n = 1, prev = top
    for (; n < 16; n++) { const p = Math.round(f0 + n * st * G), q = Math.round(f0 + (n + 1) * st * G); if (q >= F) break; let v = 0, lo = 1e9; for (let f = p + 2; f <= q; f++) { const e = near(f, at); v = Math.max(v, e); lo = Math.min(lo, e) } if (v < top * 0.34 || v > prev * 1.7) break; prev = Math.max(v, prev * 0.5) }
    out += n.toString(17)
  }
  return out
}
