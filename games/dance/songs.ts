/** Nhạc tự soạn cho game: mỗi bài là vài câu giai điệu ngắn, hoà âm, bộ gõ và bố cục. Bản nhảy lấy từ chính giai điệu. */
export interface Song { id: string; name: string; bpm: number; root: number; scale: number[]; prog: number[][]; A: string; B: string; C: string; up: number; form: string; drum: keyof typeof DRUM; bass: keyof typeof BASS; wave: OscillatorType; color: [string, string]; hard: number }
// Câu nhạc 2 ô nhịp = 32 nốt móc kép. Số: bậc trong thang âm; - ngân tiếp; . nghỉ
const DRUM = {
  disco: ['k...k...k...k...', '....s.......s...', '..h...h...h...h.'], swing: ['k.....k.k.......', '....s.......s..s', 'h..hh..hh..hh..h'], rain: ['k..k..k...k.k...', '....s.......s...', 'h.h.h.h.h.h.h.hh'],
  cha: ['k.......k.k.....', '....s..s....s.ss', 'h.hhh.h.h.hhh.h.'], village: ['k..k..k.k..k..k.', '......s.......s.', 'h...h...h...h.h.'], chill: ['k.........k.....', '....s.......s...', 'h...h..hh...h...'], break: ['k.k.......k..k..', '....s..s.s..s..s', 'hhh.h.hhh.h.hhh.'], fire: ['k...k...k...k.k.', '....s.......s.ss', 'h.hhh.hhh.hhh.hh'],
}
const BASS = { octave: '0.7.0.7.0.7.0.7.', walk: '0...4...7...4...', push: '0..0..0...0.7...', long: '0-------7---0---', gallop: '0.000.000.000.70' }
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PEN = [0, 3, 5, 7, 10], PMA = [0, 2, 4, 7, 9], DOR = [0, 2, 3, 5, 7, 9, 10]
export const SONGS: Song[] = [
  { id: 'dep', name: 'Dép Lê Disco', bpm: 112, root: 57, scale: PMA, prog: [[0, 9, 5, 7], [5, 7, 0, 9]], A: '0...2.3.4---....3...2.0.1---....', B: '5...4.3.5...4.3.2...3...4-------', C: '0-------2-------3-------1-------', up: 1, form: 'iABABcBo', drum: 'disco', bass: 'octave', wave: 'square', color: ['#ff4fa0', '#ffc12e'], hard: 1 },
  { id: 'che', name: 'Chè Bưởi Mát Lạnh', bpm: 96, root: 60, scale: MAJ, prog: [[0, 5, 9, 7], [5, 4, 9, 7]], A: '4---2...0.2.4---5---4...2-------', B: '7...6.4.5---..4.2.4.5.4.1-------', C: '0---4---7---4---5---3---1-------', up: 2, form: 'iABAcBBo', drum: 'chill', bass: 'long', wave: 'triangle', color: ['#5ad0c0', '#b8f0a0'], hard: 1 },
  { id: 'cho', name: 'Chợ Sớm Lắc Lư', bpm: 106, root: 55, scale: DOR, prog: [[0, 5, 0, 7], [3, 5, 10, 0]], A: '0..2..4.6...4...5..4..2.3-------', B: '7..6..4.7..6..4.2..3..4.0---4---', C: '4-----2-0-------3-----1-4-------', up: -1, form: 'iAABcABo', drum: 'swing', bass: 'walk', wave: 'square', color: ['#ff8a3d', '#ffe27a'], hard: 2 },
  { id: 'cao', name: 'Cào Cào Cha Cha', bpm: 122, root: 57, scale: MIN, prog: [[0, 5, 7, 0], [8, 10, 0, 7]], A: '0...4...3.4.2...1...3...2.3.0...', B: '7.7...5.4...3.4.5.5...4.2...0...', C: '0---3---4---7---5---4---2-------', up: 1, form: 'iABABcBBo', drum: 'cha', bass: 'push', wave: 'triangle', color: ['#8be04a', '#ffd23f'], hard: 2 },
  { id: 'mua', name: 'Đèn Đường Đêm Mưa', bpm: 126, root: 52, scale: MIN, prog: [[0, 8, 3, 10], [8, 10, 0, 0]], A: '7..6..4...2.4...7..6..8...4-----', B: '9...8.7.6..7..4.8...7.6.4..2..0.', C: '4-------6-------7-------6---4---', up: -1, form: 'iABAcBABo', drum: 'rain', bass: 'gallop', wave: 'sawtooth', color: ['#5a7af0', '#c05aff'], hard: 3 },
  { id: 'trong', name: 'Trống Làng Lên Điện', bpm: 132, root: 50, scale: PEN, prog: [[0, 0, 10, 0], [3, 5, 10, 0]], A: '5.5.4.5...3.4...2.2.3.2...0.1...', B: '7..5..7.8...7.5.4..5..4.3...2...', C: '0-------5-------4-------3---2---', up: 1, form: 'iAABAcBBo', drum: 'village', bass: 'push', wave: 'square', color: ['#e8402e', '#ffc12e'], hard: 3 },
  { id: 'vit', name: 'Vịt Chạy Đồng', bpm: 138, root: 55, scale: DOR, prog: [[0, 0, 5, 3], [5, 3, 10, 0]], A: '0.02.24...4.6...5.54.42...2.0...', B: '7.7.67..4.4.24..5.5.45..2.24.4..', C: '7---6---5---4---3---2---4-------', up: 1, form: 'iABAcBABo', drum: 'break', bass: 'octave', wave: 'square', color: ['#ffd23f', '#3fc8ff'], hard: 4 },
  { id: 'phao', name: 'Pháo Bông Cuối Hẻm', bpm: 146, root: 57, scale: MAJ, prog: [[9, 5, 0, 7], [5, 7, 4, 9]], A: '4.4.5.4.2...0.2.4.4.5.7.6-------', B: '9.8.7...7.6.4...5.6.7.6.4.2.1...', C: '2-------4-------5-------6-------', up: -1, form: 'iABABcABBo', drum: 'fire', bass: 'gallop', wave: 'sawtooth', color: ['#ff5a4a', '#5ad0ff'], hard: 4 },
]
export const song = (id?: string) => SONGS.find((s) => s.id === id) ?? SONGS[0]
export const stepOf = (s: Song) => 60 / s.bpm / 4
export const BARS = 4
export const lengthOf = (s: Song) => s.form.length * BARS * 16 * stepOf(s)
interface On { k: number; d: number; n: number; q: string }
/** Giai điệu cả bài: k bước, d bậc, n số bước ngân, q đoạn. */
export function melody(s: Song): On[] {
  const out: On[] = []
  ;[...s.form].forEach((q, i) => { const m = q === 'A' ? s.A : q === 'B' ? s.B : s.C; for (let r = 0; r < 2; r++) for (let j = 0; j < 32; j++) { const c = m[j]; if (c === '.' || c === '-' || ((q === 'i' || q === 'o') && r === (q === 'i' ? 0 : 1))) continue; let n = 1; while (m[j + n] === '-') n++; out.push({ k: i * 64 + r * 32 + j, d: Number(c) + (r && j >= 16 ? s.up : 0), n, q }) } })
  return out
}
export const pitch = (s: Song, d: number) => { const L = s.scale.length, o = Math.floor(d / L); return s.root + 12 + s.scale[d - o * L] + o * 12 }
export interface Snd { t: number; w: 'k' | 's' | 'h' | 'b' | 'l' | 'c' | 'x'; f: number; d: number; v: number }
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
/** Toàn bộ tiếng của bài, xếp theo giờ. */
export function score(s: Song): Snd[] {
  const st = stepOf(s), o: Snd[] = [], [K, S, H] = DRUM[s.drum], B = BASS[s.bass]
  ;[...s.form].forEach((q, i) => { for (let b = 0; b < BARS; b++) { const p = s.prog[q === 'B' ? 1 : 0][b], ch = s.root + p, third = s.scale.some((x) => (x - p + 24) % 12 === 4) ? 4 : 3; for (let j = 0; j < 16; j++) { const t = (i * 64 + b * 16 + j) * st, fill = b === 3 && j >= 12 && q !== 'c'
    if (K[j] === 'k' && q !== 'c') o.push({ t, w: 'k', f: 0, d: 0, v: 1 }); if ((S[j] === 's' && q !== 'c' && (q !== 'i' || b > 1)) || fill) o.push({ t, w: 's', f: 0, d: 0, v: fill ? 0.7 : 1 }); if (H[j] === 'h' && q !== 'o') o.push({ t, w: 'h', f: 0, d: 0, v: q === 'c' ? 0.5 : 1 })
    if (/\d/.test(B[j])) { let n = 1; while (B[j + n] === '-') n++; o.push({ t, w: 'b', f: hz(ch - 24 + Number(B[j])), d: n * st * 0.95, v: 1 }) }
    if (q === 'B' ? j % 8 === 4 : j === 0) for (const x of [0, third, 7]) o.push({ t, w: 'c', f: hz(ch + x), d: q === 'B' ? st * 2 : st * 14, v: q === 'B' ? 1 : 0.6 }) } } if (q === 'B') o.push({ t: i * 64 * st, w: 'x', f: 0, d: 0, v: 1 }) })
  for (const m of melody(s)) o.push({ t: m.k * st, w: 'l', f: hz(pitch(s, m.d)), d: m.n * st * 0.95, v: m.q === 'B' ? 1.1 : 1 })
  return o.sort((a, b) => a.t - b.t)
}
export interface Note { t: number; l: number; /** Giây phải giữ. */ d: number; /** Làn trước đó nếu là bước lướt. */ s: number; /** Ô nhịp. */ b: number; /** Người phải nhảy khi chung sức, -1 là tất cả. */ w: number }
export const LANES = [2, 3, 4]
/** Bản nhảy: mức 0 chỉ phách chính với hai làn, mức 2 gần như đủ giai điệu với bốn làn. */
export function chart(s: Song, lvl: number, crew = 0): Note[] {
  const n = LANES[lvl], st = stepOf(s), gap = [4, 2, 1][lvl], grid = [4, 2, 1][lvl], out: Note[] = []; let last = -99, lane = 0, dir = 1, pd = 0, rep = 0, run = 0
  const on = melody(s); [...s.form].forEach((q, i) => { if (q === 'i') for (let j = 32 - 16; j < 32; j += 8) on.push({ k: i * 64 + j, d: j % 16 ? 1 : 0, n: 1, q }) }); on.sort((a, b) => a.k - b.k)
  // Mức khó: thêm bước đệm vào chỗ trống theo tiếng trống
  if (lvl > 1) { on.push(...on.flatMap((m, i) => { const g = (on[i + 1]?.k ?? m.k + 4) - m.k; return g >= 4 && m.n < 4 && 'AB'.includes(m.q) ? [{ k: m.k + 2, d: m.d + 1, n: 1, q: m.q }] : [] })); on.sort((a, b) => a.k - b.k) }
  for (const m of on) {
    if (m.k % grid || m.k - last < gap || (m.k - last === 1 && run >= 2)) continue; const g = m.k - last; run = g === 1 ? run + 1 : 0; if (m.d !== pd) dir = m.d > pd ? 1 : -1; pd = m.d
    let l = lane + (n === 2 ? 1 : dir); if (n === 2) l = lane ^ 1; if (l < 0) { l = 1; dir = 1 } if (l >= n) { l = n - 2; dir = -1 } if (n > 2 && g >= 6 && m.d % 3 === 0 && rep < 1) { l = lane; rep++ } else rep = 0
    const bar = Math.floor(m.k / 16), hold = m.n >= 6 ? (m.n - 2) * st : 0, slide = lvl > 0 && g <= 2 && !hold && m.q === 'A' && Math.abs(l - lane) === 1 && out.length > 0 && out[out.length - 1].s < 0 && !out[out.length - 1].d, ph = Math.floor(bar / 2), w = crew > 1 ? (m.q === 'B' && bar % 4 > 1 ? -1 : ph % crew) : -1
    out.push({ t: m.k * st, l, d: hold, s: slide ? lane : -1, b: bar, w }); if (m.q === 'B' && m.k % 32 === 0 && lvl + s.hard > 1) out.push({ t: m.k * st, l: (l + (n > 2 ? 2 : 1)) % n, d: hold, s: -1, b: bar, w }); lane = l; last = m.k
  }
  return out
}
export type Mod = '' | 'fast' | 'hide' | 'sway' | 'blink'
export const MODS: Record<Exclude<Mod, ''>, string> = { fast: 'Nốt chạy nhanh', hide: 'Nốt tan trước vạch', sway: 'Sàn lắc lư', blink: 'Đèn chập chờn' }
export interface Night { name: string; song: string; lvl: number; k: 'acc' | 'combo' | 'miss'; v: number; mod: Mod }
/** Chuyến lưu diễn, mỗi đêm một sân khấu và một yêu cầu. */
export const TOUR: Night[] = [
  { name: 'Sân nhà văn hoá', song: 'dep', lvl: 0, k: 'acc', v: 50, mod: '' }, { name: 'Quán chè đầu hẻm', song: 'che', lvl: 0, k: 'combo', v: 15, mod: '' }, { name: 'Chợ sớm', song: 'cho', lvl: 0, k: 'acc', v: 65, mod: '' }, { name: 'Bãi cỏ sau trường', song: 'cao', lvl: 0, k: 'miss', v: 12, mod: 'fast' },
  { name: 'Mái hiên đêm mưa', song: 'mua', lvl: 1, k: 'acc', v: 60, mod: '' }, { name: 'Sân đình', song: 'trong', lvl: 1, k: 'combo', v: 30, mod: '' }, { name: 'Đám cưới trên ghe', song: 'dep', lvl: 1, k: 'acc', v: 72, mod: 'sway' }, { name: 'Đồng vịt', song: 'vit', lvl: 1, k: 'miss', v: 22, mod: '' },
  { name: 'Hội chợ mất điện', song: 'cho', lvl: 2, k: 'acc', v: 66, mod: 'blink' }, { name: 'Sương trên đồi', song: 'che', lvl: 2, k: 'combo', v: 45, mod: 'hide' }, { name: 'Đua với cơn bão', song: 'mua', lvl: 2, k: 'acc', v: 74, mod: 'fast' }, { name: 'Đêm pháo bông', song: 'phao', lvl: 2, k: 'acc', v: 80, mod: '' },
]
