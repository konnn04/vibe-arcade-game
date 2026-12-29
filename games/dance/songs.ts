import type { Track } from './analyze'
import { REC } from './tracks'
/** Mỗi bài là một bản thu cùng nhịp và chỗ nhấn đã phân tích sẵn; bản nhảy dựng từ đó. */
export interface Song { id: string; name: string; by: string; file: string; tr: Track; bpm: number; form: string; color: [string, string]; hard: number }
export const SONGS: Song[] = []
/** Bài thu sẵn từ kết quả phân tích. */
export const recorded = (id: string, name: string, by: string, file: string, tr: Track, color: [string, string], hard: number): Song => ({ id, name, by, file, tr, color, hard, bpm: tr.bpm, form: tr.form })
for (const r of REC) SONGS.push(recorded(...r))
export const song = (id?: string) => SONGS.find((s) => s.id === id) ?? SONGS[0]
export const stepOf = (s: Song) => 60 / s.bpm / 4
export const BARS = 4
export const lengthOf = (s: Song) => s.form.length * BARS * 16 * stepOf(s)
export interface Note { t: number; l: number; /** Giây phải giữ. */ d: number; /** Làn trước đó nếu là bước lướt. */ s: number; /** Ô nhịp. */ b: number; /** Người phải nhảy khi chung sức, -1 là tất cả. */ w: number }
export const LANES = [2, 3, 4]
/** Bản nhảy: mức 0 chỉ phách chính với hai làn, mức 2 gần như đủ giai điệu với bốn làn. */
export function chart(s: Song, lvl: number, crew = 0, mat = false): Note[] { const n = beats(s, s.tr, lvl, crew); return mat ? spread(n, s) : n }
/** Chọn bước từ chỗ nhấn của bài thu sẵn: mỗi ô nhịp lấy vài tiếng mạnh nhất, đoạn cao trào thì dày hơn. */
function beats(s: Song, r: Track, lvl: number, crew: number): Note[] {
  const n = LANES[lvl], st = stepOf(s), grid = [4, 2, 1][lvl], out: Note[] = [], ks: { k: number; v: number; p: number }[] = []; let lane = 0, pp = 0, dir = 1
  for (let b = 1; b < r.form.length * 4; b++) {
    const q = r.form[b >> 2], want = { c: [2, 3, 5], A: [3, 5, 8], B: [4, 7, 11] }[q as 'A']![lvl], c: { k: number; v: number; p: number }[] = []
    for (let j = 0; j < 16; j += grid) { const k = b * 16 + j, v = Number(r.lo[k]) * (j % 4 ? 0.5 : 0.9) + Number(r.hi[k]) + (j % 4 === 0 ? 2.5 : j % 2 === 0 ? 1 : 0) + (j === 0 ? 2 : 0); if (v > 4.6) c.push({ k, v, p: Number(r.pit[k]) }) }
    ks.push(...c.sort((x, y) => y.v - x.v).slice(0, want).sort((x, y) => x.k - y.k))
  }
  ks.forEach((m, i) => {
    const g = m.k - (ks[i - 1]?.k ?? m.k - 16), f = (ks[i + 1]?.k ?? m.k + 16) - m.k, bar = Math.floor(m.k / 16), q = r.form[bar >> 2], w = crew > 1 ? (q === 'B' && bar % 4 > 1 ? -1 : Math.floor(bar / 2) % crew) : -1; if (g === 1 && i > 2 && m.k - ks[i - 3].k === 3) return
    if (m.p !== pp) dir = m.p > pp ? 1 : -1; pp = m.p; let l = n === 2 ? lane ^ 1 : g >= 6 && m.k % 32 === 0 ? lane : lane + dir; if (l < 0) l = 1; if (l >= n) l = n - 2; lane = l
    const d = f >= 6 ? Math.min(f - 3, 12) * st : 0; out.push({ t: m.k * st, l, d, s: -1, b: bar, w }); if (q === 'B' && lvl && m.k % (lvl > 1 ? 16 : 32) === 0) out.push({ t: m.k * st, l: (l + (n > 2 ? 2 : 1)) % n, d, s: -1, b: bar, w })
  })
  return out
}
/** Rải bước ra thảm chín ô cho hai ngón cái: tay nào giữ nửa bên đó, hai tay thay phiên, mỗi hai ô nhịp lặp lại một kiểu đi. */
export const SIDE = [[0, 3, 6, 1, 4], [2, 5, 8, 7, 4]]
function spread(src: Note[], s: Song): Note[] {
  const at = [3, 5], st = stepOf(s), free = [0, 0]; let hand = 0, last = -9; const N = (a: number, b: number) => Math.max(Math.abs(a % 3 - b % 3), Math.abs(Math.floor(a / 3) - Math.floor(b / 3)))
  let salt = 7; for (const c of s.id) salt = (salt * 31 + c.charCodeAt(0)) % 9973
  return src.map((n, i) => {
    const k = Math.round(n.t / st), pair = src[i - 1]?.t === n.t || src[i + 1]?.t === n.t, h = (src[i - 1]?.t === n.t ? 1 - hand : free[1 - hand] <= n.t + 0.01 ? 1 - hand : hand), rnd = ((k % 32) * 7 + (Math.floor(k / 128) + salt) * 13 + n.l * 5) % 11, o = SIDE[h].filter((q) => (!pair || q !== 4) && q !== at[1 - h] && (n.t - last < st * 2.5 ? N(q, at[h]) <= 1 : true) && (q !== at[h] || n.t - last > st * 3)), l = o[rnd % o.length] ?? (h ? 5 : 3)
    hand = h; at[h] = l; free[h] = n.t + n.d + st; last = n.t; return { ...n, l, s: -1 }
  })
}
export type Mod = '' | 'fast' | 'hide' | 'sway' | 'blink'
export const MODS: Record<Exclude<Mod, ''>, string> = { fast: 'Nốt chạy nhanh', hide: 'Nốt tan trước vạch', sway: 'Sàn lắc lư', blink: 'Đèn chập chờn' }
export interface Night { name: string; song: string; lvl: number; k: 'acc' | 'combo' | 'miss'; v: number; mod: Mod }
/** Chuyến lưu diễn, mỗi đêm một sân khấu và một yêu cầu. */
export const TOUR: Night[] = [
  { name: 'Sân nhà văn hoá', song: 'still', lvl: 0, k: 'acc', v: 50, mod: '' }, { name: 'Quán chè đầu hẻm', song: 'slampe', lvl: 0, k: 'combo', v: 15, mod: '' }, { name: 'Chợ sớm', song: 'omw', lvl: 0, k: 'acc', v: 65, mod: '' }, { name: 'Bãi cỏ sau trường', song: 'bouncer', lvl: 0, k: 'miss', v: 12, mod: 'fast' },
  { name: 'Mái hiên đêm mưa', song: 'flame', lvl: 1, k: 'acc', v: 60, mod: '' }, { name: 'Sân đình', song: 'moon', lvl: 1, k: 'combo', v: 30, mod: '' }, { name: 'Đám cưới trên ghe', song: 'still', lvl: 1, k: 'acc', v: 72, mod: 'sway' }, { name: 'Đồng vịt', song: 'dawn', lvl: 1, k: 'miss', v: 22, mod: '' },
  { name: 'Hội chợ mất điện', song: 'omw', lvl: 2, k: 'acc', v: 66, mod: 'blink' }, { name: 'Sương trên đồi', song: 'slampe', lvl: 2, k: 'combo', v: 45, mod: 'hide' }, { name: 'Đua với cơn bão', song: 'flame', lvl: 2, k: 'acc', v: 74, mod: 'fast' }, { name: 'Đêm pháo bông', song: 'techno', lvl: 2, k: 'acc', v: 80, mod: '' },
]
