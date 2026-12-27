/** Nhạc lý và thư viện bài. Không đụng DOM hay three. Giờ tính bằng phách, cao độ là số MIDI (60 = Đô giữa). */
export const INST = ['piano', 'organ', 'violin', 'nhi', 'trumpet', 'sax', 'flute', 'sao', 'guitar', 'bass', 'tranh', 'drums', 'hoi'] as const
export type Inst = (typeof INST)[number]
/** kind: kiểu tay cầm. lo..hi: tầm âm. rel: nhả tiếng (giây). ring: buông tay vẫn ngân. hold: tiếng kéo dài theo tay. mono: mỗi lúc một nốt. gain: cân độ to. mid: quãng tám mở đầu. */
export interface Spec { name: string; kind: 'keys' | 'bow' | 'wind' | 'guitar' | 'bass' | 'tranh' | 'kit'; lo: number; hi: number; mid: number; rel: number; ring?: boolean; hold?: boolean; mono?: boolean; gain: number }
export const SPEC: Record<Inst, Spec> = {
  piano: { name: 'Piano', kind: 'keys', lo: 24, hi: 98, mid: 60, rel: 0.16, gain: 1 },
  organ: { name: 'Organ', kind: 'keys', lo: 36, hi: 96, mid: 60, rel: 0.09, hold: true, gain: 0.62 },
  violin: { name: 'Vĩ cầm', kind: 'bow', lo: 55, hi: 96, mid: 67, rel: 0.16, hold: true, mono: true, gain: 0.95 },
  nhi: { name: 'Nhị hồ', kind: 'bow', lo: 60, hi: 84, mid: 62, rel: 0.15, hold: true, mono: true, gain: 0.9 },
  trumpet: { name: 'Kèn trumpet', kind: 'wind', lo: 52, hi: 84, mid: 60, rel: 0.09, hold: true, mono: true, gain: 0.85 },
  sax: { name: 'Saxophone', kind: 'wind', lo: 46, hi: 80, mid: 60, rel: 0.1, hold: true, mono: true, gain: 0.85 },
  flute: { name: 'Sáo tây', kind: 'wind', lo: 60, hi: 96, mid: 72, rel: 0.1, hold: true, mono: true, gain: 0.85 },
  sao: { name: 'Sáo trúc', kind: 'wind', lo: 70, hi: 93, mid: 72, rel: 0.1, hold: true, mono: true, gain: 0.85 },
  guitar: { name: 'Guitar', kind: 'guitar', lo: 40, hi: 84, mid: 52, rel: 0.12, ring: true, gain: 0.95 },
  bass: { name: 'Guitar bass', kind: 'bass', lo: 28, hi: 50, mid: 28, rel: 0.09, gain: 1.1 },
  tranh: { name: 'Đàn tranh', kind: 'tranh', lo: 47, hi: 86, mid: 55, rel: 0.2, ring: true, gain: 1.15 },
  drums: { name: 'Trống bộ', kind: 'kit', lo: 0, hi: 9, mid: 0, rel: 0.05, ring: true, gain: 1 },
  hoi: { name: 'Trống hội', kind: 'kit', lo: 0, hi: 6, mid: 0, rel: 0.05, ring: true, gain: 1 },
}
/** Mặt gõ: số thứ tự là "cao độ" của trống. s là bản thu [nhẹ, mạnh]. */
export interface Piece { n: string; s: [string, string]; x: number; y: number; r: number }
export const KIT: Record<'drums' | 'hoi', Piece[]> = {
  drums: [
    { n: 'Trống cái', s: ['kick_s', 'kick_h'], x: 0.5, y: 0.78, r: 0.21 }, { n: 'Trống lẫy', s: ['snare_s', 'snare_h'], x: 0.3, y: 0.66, r: 0.19 }, { n: 'Gõ vành', s: ['stick', 'stick'], x: 0.145, y: 0.82, r: 0.13 },
    { n: 'Hi-hat', s: ['hh_c', 'hh_c'], x: 0.115, y: 0.47, r: 0.17 }, { n: 'Hi-hat mở', s: ['hh_o', 'hh_o'], x: 0.2, y: 0.17, r: 0.145 }, { n: 'Tom cao', s: ['htom', 'htom'], x: 0.41, y: 0.28, r: 0.175 }, { n: 'Tom trầm', s: ['ltom', 'ltom'], x: 0.7, y: 0.66, r: 0.195 },
    { n: 'Crash', s: ['crash', 'crash'], x: 0.59, y: 0.2, r: 0.165 }, { n: 'Ride', s: ['ride', 'ride'], x: 0.82, y: 0.3, r: 0.185 }, { n: 'Chuông ride', s: ['bell', 'bell'], x: 0.9, y: 0.74, r: 0.13 },
  ],
  hoi: [
    { n: 'Mặt trống', s: ['tam_s', 'tam_h'], x: 0.36, y: 0.52, r: 0.25 }, { n: 'Mép trống', s: ['vanh_s', 'vanh_h'], x: 0.36, y: 0.52, r: 0.4 }, { n: 'Tang trống', s: ['tang_l', 'tang_r'], x: 0.1, y: 0.8, r: 0.16 },
    { n: 'Mõ', s: ['mo', 'mo'], x: 0.68, y: 0.72, r: 0.2 }, { n: 'Chũm choẹ', s: ['choe', 'choe'], x: 0.67, y: 0.27, r: 0.2 }, { n: 'Cồng', s: ['cong', 'cong'], x: 0.87, y: 0.32, r: 0.21 }, { n: 'Phách', s: ['phach', 'phach'], x: 0.89, y: 0.78, r: 0.17 },
  ],
}
export type Mode = 'major' | 'minor' | 'bac' | 'nam' | 'free'
export const SCALE: Record<Mode, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], bac: [0, 2, 5, 7, 9], nam: [0, 3, 5, 7, 10], free: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
export const MODES: Record<Mode, string> = { major: 'Trưởng', minor: 'Thứ', bac: 'Ngũ cung Bắc', nam: 'Ngũ cung Nam', free: 'Đủ 12 nốt' }
export const NOTE = ['Đô', 'Đô♯', 'Rê', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], LET = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
const mod = (a: number, n: number) => ((a % n) + n) % n
export const inScale = (m: number, key: number, mode: Mode) => SCALE[mode].includes(mod(m - key, 12))
/** Nốt gần nhất nằm trong thang âm; bằng nhau thì chọn nốt thấp. */
export function snap(m: number, key: number, mode: Mode) { for (let d = 0; d < 7; d++) { if (inScale(m - d, key, mode)) return m - d; if (inScale(m + d, key, mode)) return m + d } return m }
/** Các nốt trong thang âm từ lo tới hi. */
export const ladder = (lo: number, hi: number, key: number, mode: Mode) => { const o: number[] = []; for (let m = lo; m <= hi; m++) if (inScale(m, key, mode)) o.push(m); return o }

/** Hợp âm: r là số nửa cung tính từ chủ âm, q là loại. */
export interface Chord { r: number; q: 'M' | 'm' | '7' | 'd' }
const TONES = { M: [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], d: [0, 3, 6] }
const ch = (s: string): Chord[] => s.split(' ').map((x) => { const q = x.slice(-1), n = x.length > 1 && 'm7d'.includes(q); return { r: Number(n ? x.slice(0, -1) : x), q: (n ? q : 'M') as Chord['q'] } })
export const chordName = (c: Chord, key: number) => LET[mod(c.r + key, 12)] + { M: '', m: 'm', '7': '7', d: '°' }[c.q]
export const chordTones = (c: Chord, key: number) => TONES[c.q].map((t) => mod(c.r + key + t, 12))
/** Bảy hợp âm hợp giọng, để bày nút trên guitar. */
export const family = (mode: Mode): Chord[] => (mode === 'minor' || mode === 'nam' ? ch('0m 3 5m 7m 8 10 7') : ch('0 2m 4m 5 7 9m 77'))
export const PROG: Record<string, { name: string; c: Chord[]; minor?: boolean }> = {
  axis: { name: 'Bốn hợp âm vui', c: ch('0 7 9m 5') }, doo: { name: 'Tuổi thơ', c: ch('0 9m 5 7') }, jazz: { name: 'Quán khuya', c: ch('2m 77 0 9m') }, folk: { name: 'Đồng quê', c: ch('0 0 5 7') }, blues: { name: 'Blues 12 ô', c: ch('07 07 07 07 57 57 07 07 77 57 07 77') },
  sad: { name: 'Mưa buồn', c: ch('0m 8 3 10'), minor: true }, epic: { name: 'Lên đường', c: ch('0m 10 8 7'), minor: true }, river: { name: 'Bờ sông', c: ch('0m 5m 0m 10'), minor: true },
}
export const STYLES: Record<string, string> = { none: 'Không', ballad: 'Chậm', pop: 'Pop', funk: 'Funk', bossa: 'Bossa', dan: 'Dân gian' }

/** Bấm hợp âm guitar: ngăn của từng dây (dây trầm trước), -1 là không gảy. */
export const TUNE = [40, 45, 50, 55, 59, 64], BASS = [28, 33, 38, 43]
export function frets(c: Chord, key: number): number[] {
  const t = chordTones(c, key), root = t[0]; let from = 0, best = 99
  TUNE.slice(0, 3).forEach((o, i) => { const f = mod(root - o, 12); if (f < 5 && f + i * 0.4 < best) { best = f + i * 0.4; from = i } }); if (best === 99) { from = 0 }
  const base = mod(root - TUNE[from], 12)
  return TUNE.map((o, i) => { if (i < from) return -1; if (i === from) return base; const lo = Math.max(0, base > 4 ? base : 0); for (let f = lo; f < lo + 5; f++) if (t.includes(mod(o + f, 12))) return f; return -1 })
}
export const strumNotes = (c: Chord, key: number) => frets(c, key).map((f, i) => (f < 0 ? -1 : TUNE[i] + f))

/** Bài mẫu: chỉ có giai điệu, toàn bài cổ thuộc phạm vi công cộng hoặc khúc tự soạn. cb: số phách mỗi hợp âm. */
export interface Song { id: string; name: string; by: string; key: number; mode: Mode; sig: 3 | 4; bpm: number; style: string; cb: number; c: Chord[]; mel: [b: number, d: number, m: number][]; len: number }
const NM: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
/** "e4 e4*2 r/ f#4." → [phách, độ dài, nốt]. * nhân, / nửa phách, // phần tư, . chấm dôi. */
export function melody(s: string) {
  let b = 0; const o: [number, number, number][] = []
  for (const x of s.trim().split(/\s+/)) { const m = x.match(/^(r|[a-g])(#|b)?(\d)?(?:\*([\d.]+)|(\/+))?(\.)?$/); if (!m) throw new Error('nốt lạ: ' + x); const d = (m[4] ? Number(m[4]) : m[5] ? 0.5 ** m[5].length : 1) * (m[6] ? 1.5 : 1); if (m[1] !== 'r') o.push([b, d, NM[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (Number(m[3]) + 1)]); b += d }
  return { o, len: b }
}
const S = (id: string, name: string, by: string, key: number, mode: Mode, sig: 3 | 4, bpm: number, style: string, cb: number, c: string, mel: string): Song => { const q = melody(mel); return { id, name, by, key, mode, sig, bpm, style, cb, c: ch(c), mel: q.o, len: q.len } }
const ODE = 'e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4', EL = 'e5/ d#5/ e5/ b4/ d5/ c5/ a4 r/ c4/ e4/ a4/ b4 r/ e4/'
export const SONGS: Song[] = [
  S('ode', 'Khúc Hoan Ca', 'Beethoven', 0, 'major', 4, 104, 'pop', 4, '0 7 0 7 0 7 0 7 7 7 7 7 0 7 0 0', `${ODE} e4. d4/ d4*2 ${ODE} d4. c4/ c4*2 d4 d4 e4 c4 d4 e4/ f4/ e4 c4 d4 e4/ f4/ e4 d4 c4 d4 g3*2 ${ODE} d4. c4/ c4*2`),
  S('sao', 'Ngôi Sao Nhỏ', 'Dân ca Pháp', 0, 'major', 4, 96, 'ballad', 2, '0 0 5 0 5 0 7 0 0 5 0 7 0 5 0 7 0 0 5 0 5 0 7 0', 'c4 c4 g4 g4 a4 a4 g4*2 f4 f4 e4 e4 d4 d4 c4*2 g4 g4 f4 f4 e4 e4 d4*2 g4 g4 f4 f4 e4 e4 d4*2 c4 c4 g4 g4 a4 a4 g4*2 f4 f4 e4 e4 d4 d4 c4*2'),
  S('kien', 'Dậy Đi Thầy Ơi', 'Dân ca Pháp', 0, 'major', 4, 108, 'pop', 4, '0', 'c4 d4 e4 c4 c4 d4 e4 c4 e4 f4 g4*2 e4 f4 g4*2 g4/ a4/ g4/ f4/ e4 c4 g4/ a4/ g4/ f4/ e4 c4 c4 g3 c4*2 c4 g3 c4*2'),
  S('canon', 'Canon Cung Rê', 'Pachelbel', 2, 'major', 4, 84, 'ballad', 2, '0 7 9m 4m 5 0 5 7', 'f#5*2 e5*2 d5*2 c#5*2 b4*2 a4*2 b4*2 c#5*2 d5*2 c#5*2 b4*2 a4*2 g4*2 f#4*2 g4*2 e4*2 d5 f#5 a5 g5 f#5 d5 f#5 e5 d5 b4 d5 a4 g4 b4 a4 g4'),
  S('elise', 'Thư Gửi Elise', 'Beethoven', 9, 'free', 3, 132, 'none', 3, '0m 0m 0m 7 0m 0m 0m 7 0m 0m 0m 0m 7 0m 0m 0m 7 0m', `r*2 e5/ d#5/ ${EL} g#4/ b4/ c5 r/ e4/ e5/ d#5/ ${EL} c5/ b4/ a4*3 r*2 e5/ d#5/ ${EL} g#4/ b4/ c5 r/ e4/ e5/ d#5/ ${EL} c5/ b4/ a4*3`),
  S('ao', 'Tay Áo Xanh', 'Dân ca Anh', 9, 'free', 3, 112, 'ballad', 3, '0m 0m 0m 10 7m 0m 8 7 7 0m 0m 10 7m 0m 7 0m 0m 3 3 10 7m 0m 8 7 7 3 3 10 7m 0m 7 0m 0m', 'r*2 a4 c5*2 d5 e5. f5/ e5 d5*2 b4 g4. a4/ b4 c5*2 a4 a4. g#4/ a4 b4*2 g#4 e4*2 a4 c5*2 d5 e5. f5/ e5 d5*2 b4 g4. a4/ b4 c5. b4/ a4 g#4. f#4/ g#4 a4*3 a4*3 g5*3 g5. f#5/ e5 d5*2 b4 g4. a4/ b4 c5*2 a4 a4. g#4/ a4 b4*2 g#4 e4*3 g5*3 g5. f#5/ e5 d5*2 b4 g4. a4/ b4 c5. b4/ a4 g#4. f#4/ g#4 a4*3 a4*3'),
  S('auld', 'Ngày Xưa Thân Ái', 'Dân ca Scotland', 0, 'major', 4, 88, 'ballad', 4, '0 0 7 0 5 0 7 5 0 0 7 0 5 0 7 5 0', 'r*3 g3 c4. c4/ c4 e4 d4. c4/ d4 e4 c4. c4/ e4 g4 a4*3 a4 g4. e4/ e4 c4 d4. c4/ d4 e4 c4. a3/ a3 g3 c4*3 a4 g4. e4/ e4 c4 d4. c4/ d4 a4 g4. e4/ e4 g4 a4*3 c5 g4. e4/ e4 c4 d4. c4/ d4 e4 c4. a3/ a3 g3 c4*4'),
  S('chuong', 'Chuông Xe Trượt', 'J. Pierpont, 1857', 0, 'major', 4, 126, 'pop', 4, '0 0 0 0 5 0 7 7 0 0 0 0 5 0 7 0', 'e4 e4 e4*2 e4 e4 e4*2 e4 g4 c4. d4/ e4*4 f4 f4 f4. f4/ f4 e4 e4 e4/ e4/ e4 d4 d4 e4 d4*2 g4*2 e4 e4 e4*2 e4 e4 e4*2 e4 g4 c4. d4/ e4*4 f4 f4 f4. f4/ f4 e4 e4 e4/ e4/ g4 g4 f4 d4 c4*4'),
  S('nhai', 'Hoa Nhài', 'Dân ca Trung Hoa', 0, 'bac', 4, 84, 'dan', 4, '0 0 0 0 0 5 0 0 0 0 7 5 7 5', 'e4 e4/ g4/ a4/ c5/ c5/ a4/ g4 g4/ a4/ g4*2 e4 e4/ g4/ a4/ c5/ c5/ a4/ g4 g4/ a4/ g4*2 g4 g4 g4 e4/ g4/ a4 a4 g4*2 e4 d4/ e4/ g4 e4/ d4/ c4 c4/ d4/ c4*2 e4/ d4/ c4/ e4/ d4. e4/ g4 a4/ c5/ g4*2 d4 e4/ g4/ d4/ e4/ c4/ a3/ g3*3 a3/ c4/ d4. e4/ c4/ d4/ c4/ a3/ g3*4'),
  S('hoi', 'Sân Đình Mở Hội', 'Khúc tự soạn, điệu Bắc', 7, 'bac', 4, 112, 'dan', 4, '0 0 5 7 0 5 7 0', 'g4 g4/ a4/ c5 d5 e5/ d5/ c5/ d5/ a4*2 c5 c5/ d5/ e5 c5 d5/ c5/ a4/ g4/ d4*2 g4/ a4/ c5 a4/ g4/ e4 d4 e4/ g4/ a4 c5 d5/ c5/ d5/ e5/ d5 a4 c5/ a4/ g4 g4*2'),
  S('ru', 'Ru Bờ Sông', 'Khúc tự soạn, điệu Nam', 9, 'nam', 3, 84, 'ballad', 3, '0m 0m 5m 0m 3 10 5m 0m', 'a4*2 c5 e5*3 d5*2 c5 a4*3 c5*2 d5 g4*2 a4 d4 e4 g4 a4*3'),
]
// Bài "Hoa Nhài" có nốt Mi ngoài điệu Bắc (Đô Rê Fa Sol La) nên thang âm là ngũ cung trưởng dựng trên Sol
for (const s of SONGS) if (s.id === 'nhai') { s.key = 7; s.c = ch('5 5 5 5 5 10 5 5 5 5 0 10 0 10') }
