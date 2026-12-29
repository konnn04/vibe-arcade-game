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
export interface Note { t: number; l: number; /** Giây phải giữ. */ d: number; /** Làn trước đó nếu là bước lướt. */ s: number; /** Ô nhịp. */ b: number; /** Người phải nhảy khi chung sức, -1 là tất cả. */ w: number; /** Taiko: nốt lớn, gõ hai tay được gấp đôi. */ big?: boolean; /** Taiko: 1 nốt dồn, 2 trống lắc cần gõ đủ `need` cái. */ roll?: 1 | 2; need?: number }
export const PADS = { mat: 'Thảm chín ô', lane: 'Làn chạy', taiko: 'Trống Taiko' }
export type Pad = keyof typeof PADS
export function padOf(room?: string, control?: string): Pad {
  const pad = room === 'free' ? control : room
  return pad === 'lane' || pad === 'taiko' ? pad : 'mat'
}
export function screenPad(room: string, players: { bot: boolean; control?: string }[]): Pad {
  if (room !== 'free') return padOf(room)
  const styles = new Set(players.filter((p) => !p.bot).map((p) => padOf(room, p.control)))
  return styles.size === 1 ? [...styles][0] : 'lane'
}
export const LEVELS: Record<string, number> = { easy: 0, mid: 1, hard: 2, expert: 3 }
export const LANES = [2, 3, 4, 4]
export function chart(s: Song, lvl: number, crew = 0, mat = false): Note[] {
  if (lvl === LEVELS.expert) return expert(s, crew, mat)
  const n = beats(s, s.tr, lvl, crew)
  return mat ? spread(n, s) : n
}
/**
 * Trống Taiko dựng từ cùng điểm nhấn với hai kiểu kia: tiếng trầm là mặt đỏ, tiếng cao là vành xanh.
 * Bước đôi thành một nốt lớn, chỗ ngân dài thành nốt dồn hoặc trống lắc, còn lại là nốt thường.
 */
export function padChart(s: Song, level: number, crew: number, pad: Pad): Note[] {
  const notes = chart(s, level, crew, pad === 'mat')
  if (pad !== 'taiko') return notes
  const out: Note[] = [], step = stepOf(s)
  // Bản thu nào cũng thiên trầm hoặc thiên cao, nên so với chính bài đó để đỏ xanh luôn cân
  const deep = (t: number) => { const k = Math.round(t / step); return Number(s.tr.lo[k]) - Number(s.tr.hi[k]) + (k % 8 === 0 ? 1.5 : 0) - Number(s.tr.pit[k]) * 0.1 }
  const mid = notes.map((n) => deep(n.t)).sort((a, b) => a - b)[Math.floor(notes.length * 0.42)]
  let same = 0, rolled = -99
  notes.forEach((n, i) => {
    const old = out.at(-1), k = Math.round(n.t / step)
    if (old && n.t - old.t < 0.02) { if (!old.roll) old.big = true; return }
    const next = notes.slice(i + 1).find((q) => q.t - n.t > 0.02)?.t ?? Infinity, steps = Math.min(Math.round(n.d / step), Math.floor((next - n.t) / step) - 2)
    const q: Note = { t: n.t, l: 0, d: 0, s: -1, b: n.b, w: n.w }
    if (steps >= 5 && k - rolled >= 96) {
      rolled = k; q.d = steps * step; q.roll = steps >= 9 ? 2 : 1
      if (q.roll === 2) q.need = Math.max(4, Math.round(q.d * [3, 4.5, 6, 7.5][level]))
      out.push(q); same = 0; return
    }
    const lo = Number(s.tr.lo[k]), hi = Number(s.tr.hi[k])
    // Năm nốt liền một màu thì đổi cho tay đỡ chán
    q.l = Number(deep(n.t) < mid)
    if (old && !old.roll && old.l === q.l) { if (++same > 4) { q.l ^= 1; same = 0 } } else same = 0
    if (k % 64 === 0 && lo + hi >= 6) q.big = true
    out.push(q)
  })
  return out
}
/** Chọn bước từ chỗ nhấn của bài thu sẵn: mỗi ô nhịp lấy vài tiếng mạnh nhất, đoạn cao trào thì dày hơn. */
function beats(s: Song, r: Track, lvl: number, crew: number): Note[] {
  const n = LANES[lvl], st = stepOf(s), grid = [4, 2, 1][lvl], out: Note[] = [], ks: { k: number; v: number; p: number }[] = []; let lane = 0, pp = 0, dir = 1
  for (let b = 1; b < r.form.length * 4; b++) {
    const q = r.form[b >> 2], want = { c: [2, 3, 5], A: [3, 5, 8], B: [4, 7, 11] }[q as 'A']![lvl], c: { k: number; v: number; p: number }[] = []
    for (let j = 0; j < 16; j += grid) { const k = b * 16 + j, v = Number(r.lo[k]) * (j % 4 ? 0.5 : 0.9) + Number(r.hi[k]) + (j % 4 === 0 ? 2.5 : j % 2 === 0 ? 1 : 0) + (j === 0 ? 2 : 0); if (v > 4.6) c.push({ k, v, p: Number(r.pit[k]) }) }
    ks.push(...c.sort((x, y) => y.v - x.v).slice(0, want).sort((x, y) => x.k - y.k))
  }
  // Độ ngân của tiếng ở đó; bài cũ không đo thì ước từ khoảng trống tới tiếng rõ kế tiếp
  const rings = (k: number) => { if (r.len) return parseInt(r.len[k] ?? '0', 17); let e = 1; while (e < 8 && Number(r.hi[k + e] ?? 9) < 3 && Number(r.lo[k + e] ?? 9) < 7) e++; return e }
  let slid = -99, chain = 0, long = -99, busy = -1, till = -1, from = -1
  ks.forEach((m, i) => {
    const g = m.k - (ks[i - 1]?.k ?? m.k - 16), f = (ks[i + 1]?.k ?? m.k + 16) - m.k, bar = Math.floor(m.k / 16), q = r.form[bar >> 2], w = crew > 1 ? (q === 'B' && bar % 4 > 1 ? -1 : Math.floor(bar / 2) % crew) : -1; if (from < 0 && g === 1 && i > 2 && m.k - ks[i - 3].k === 3) return
    if (m.k >= till) busy = -1; if (busy >= 0 && g === 1) return
    if (m.p !== pp) dir = m.p > pp ? 1 : -1; pp = m.p; let l = n === 2 ? lane ^ 1 : g >= 6 && m.k % 32 === 0 ? lane : lane + dir; if (l < 0) l = 1; if (l >= n) l = n - 2; if (from >= 0 && l === from) l = from ? from - 1 : 1; if (l === busy) l = l + 1 < n && dir > 0 ? l + 1 : l ? l - 1 : l + 1; const s0 = from; lane = l; from = -1
    const R = rings(m.k), nx = ks[i + 1], nb = nx ? Math.floor(nx.k / 16) : 0, same = !!nx && (crew < 2 || Math.floor(nb / 2) === Math.floor(bar / 2)) && !(f === 1 && i > 1 && nx.k - ks[i - 2].k === 3), D = f >= 6 ? Math.min(f - 3, 12) : 0; let d = D, link = false
    // Tiếng ngân liền sang nốt khác cao độ: giữ rồi vuốt sang làn bên. Tiếng ngân dài mà nhạc vẫn dồn: một ngón giữ, ngón kia bấm tiếp.
    if (busy < 0 && same && nx.p !== m.p && f >= [4, 2, 2][lvl] && f <= 8 && R >= Math.min(f - 1, 5) && (s0 >= 0 ? chain < lvl : m.k - slid >= [24, 14, 12][lvl])) { link = true; d = f; chain = s0 >= 0 ? chain + 1 : 0; slid = nx.k; from = l }
    else if (busy < 0 && lvl && f <= 6 && R >= 6 && m.k - long >= 20 && s0 < 0 && (crew < 2 || (m.k + R) >> 5 === m.k >> 5)) { d = Math.min(R, 14); busy = l; till = m.k + d + 1; long = till }
    else if (busy < 0 && !d && f >= 4 && R >= (lvl ? 3 : 4) && !out.at(-1)?.d) d = Math.min(R, f - 2)
    if (busy >= 0 && busy !== l) d = 0
    out.push({ t: m.k * st, l, d: d * st, s: s0, b: bar, w }); if (busy < 0 && !link && s0 < 0 && q === 'B' && lvl && m.k % (lvl > 1 ? 16 : 32) === 0) out.push({ t: m.k * st, l: (l + (n > 2 ? 2 : 1)) % n, d: d * st, s: -1, b: bar, w })
  })
  return out
}
/** Rải bước ra thảm chín ô cho hai ngón cái: tay nào giữ nửa bên đó, hai tay thay phiên, mỗi hai ô nhịp lặp lại một kiểu đi. */
export const SIDE = [[0, 3, 6, 1, 4], [2, 5, 8, 7, 4]]
function spread(src: Note[], s: Song): Note[] {
  const at = [3, 5], st = stepOf(s), free = [0, 0]; let hand = 0, last = -9; const N = (a: number, b: number) => Math.max(Math.abs(a % 3 - b % 3), Math.abs(Math.floor(a / 3) - Math.floor(b / 3)))
  let salt = 7; for (const c of s.id) salt = (salt * 31 + c.charCodeAt(0)) % 9973
  return src.map((n, i) => {
    const k = Math.round(n.t / st), pair = src[i - 1]?.t === n.t || src[i + 1]?.t === n.t, h = n.s >= 0 ? hand : (src[i - 1]?.t === n.t ? 1 - hand : free[1 - hand] <= n.t + 0.01 ? 1 - hand : hand), rnd = ((k % 32) * 7 + (Math.floor(k / 128) + salt) * 13 + n.l * 5) % 11, o = SIDE[h].filter((q) => (!pair || q !== 4) && q !== at[1 - h] && (n.s < 0 || (q !== at[h] && N(q, at[h]) <= 1)) && (n.t - last < st * 2.5 ? N(q, at[h]) <= 1 : true) && (q !== at[h] || n.t - last > st * 3)), l = o[rnd % o.length] ?? (h ? 5 : 3)
    const s0 = n.s < 0 ? -1 : at[h]; hand = h; at[h] = l; free[h] = n.t + n.d + st; last = n.t; return { ...n, l, s: s0 }
  })
}
/** Cực khó dùng chung nhịp cho cả hai kiểu nút. Một bước k bằng 1/4 phách. */
function expert(song: Song, crew: number, mat: boolean): Note[] {
  const r = song.tr, st = stepOf(song), end = r.form.length * BARS * 16
  const steps: number[] = []
  let run = 0
  for (let bar = 1; bar < end / 16; bar++) {
    const part = r.form[bar >> 2], calm = part === 'c', peak = part === 'B'
    const budget = calm ? 7 : peak ? 14 : 11
    // Các bài nhanh có chuỗi ngắn hơn. Chừa chỗ lấy nhịp trước phách mạnh.
    const limit = calm ? 3 : song.bpm > 155 ? 5 : peak ? 8 : 6
    const candidates: { k: number; score: number }[] = []
    for (let j = 0; j < 16; j++) {
      const k = bar * 16 + j, bass = Number(r.lo[k]), high = Number(r.hi[k])
      if (!(bass + high > 0)) continue
      const strength = high + bass * (j % 4 ? 0.65 : 1)
      if (strength < (j % 2 ? (calm ? 4 : peak ? 1.8 : 2.5) : 1)) continue
      candidates.push({ k, score: strength + (j % 4 === 0 ? 5 : j % 2 === 0 ? 2 : 0) })
    }
    const picks = candidates.sort((a, b) => b.score - a.score).slice(0, budget).sort((a, b) => a.k - b.k)
    for (const { k } of picks) {
      if (steps.at(-1) !== k - 1) run = 0
      // Bỏ nhịp yếu trước phách chính thay vì cắt mất phách đó.
      if (run >= limit || (run >= limit - 1 && k % 4 === 3)) continue
      steps.push(k)
      run++
    }
  }

  const owner = (bar: number) => crew < 2 || (r.form[bar >> 2] === 'B' && bar % 4 > 1) ? -1 : Math.floor(bar / 2) % crew
  const out: Note[] = [], pos = mat ? [3, 5] : [0, 3], last = [-99, -99]
  let hand = 0, slide = -1, lastPair = -16, lastSlide = -16
  for (const [i, k] of steps.entries()) {
    const prev = k - (steps[i - 1] ?? 0), next = steps[i + 1] ?? end, gap = next - k
    const b = k >> 4, w = owner(b), part = r.form[b >> 2], pitch = Number(r.pit[k])
    const ring = r.len ? parseInt(r.len[k], 17) : gap
    // Nốt đôi chỉ vào điểm nhấn đủ xa hai nốt lân cận. Không nối vuốt khi đổi người.
    const pair = slide < 0 && part !== 'c' && k % 4 === 0 && prev >= 2 && gap >= 2 &&
      k - lastPair >= (part === 'B' ? 8 : 16) && Number(r.lo[k]) + Number(r.hi[k]) >= 6
    const link = !pair && slide < 0 && k - lastSlide >= 16 && next < end && gap * st >= 0.2 &&
      gap <= 6 && ring >= gap && r.pit[k] !== r.pit[next] && w === owner(next >> 4)
    const hold = link ? gap : !pair && slide < 0 && gap >= 4 && ring >= 3 ? Math.min(ring, gap - 2, 10) : 0
    if (pair) lastPair = k
    if (link) lastSlide = next
    for (let j = 0; j < (pair ? 2 : 1); j++) {
      const h = j ? 1 - hand : hand, from = pos[h]
      let l: number
      if (mat) {
        // Mỗi tay ở một bên. Khi phải đổi ô nhanh hoặc vuốt, chỉ đi sang ô kề.
        const choices = SIDE[h].filter((q) => q !== from && q !== pos[1 - h] && (q !== 4 || (!pair && out.at(-1)?.s !== 4)) &&
          ((slide < 0 && (k - last[h]) * st > 0.35) || Math.abs(Math.floor(q / 3) - Math.floor(from / 3)) <= 1))
        l = choices[(pitch + k % 16 + h) % choices.length]
      } else {
        l = slide >= 0 || (k - last[h]) * st < 0.3 ? from ^ 1 : 2 * h + Number(pitch >= 5)
      }
      out.push({ t: k * st, l, d: hold * st, s: slide, b, w })
      pos[h] = l
      last[h] = k
    }
    slide = link ? pos[hand] : -1
    if (!link) hand = 1 - hand
  }
  return out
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
