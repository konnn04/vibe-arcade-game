import type { LadderTable, Text } from '@arcade/sdk'

/** Mười trò của quán. Bốn họ: bài món nhậu, xúc xắc gáo dừa, xì tố đạn bông, máy kéo và vòng quay. */
export type Play = 'mon' | 'ot' | 'loan' | 'dai' | 'loandai' | 'xx' | 'xxdo' | 'to' | 'may' | 'vong'
export const PLAYS: { id: Play; name: string; tip: string }[] = [
  { id: 'mon', name: 'Gọi Món', tip: 'Úp 1 tới 3 lá, nói là món của bàn. Người kế tin hay bắt?' },
  { id: 'ot', name: 'Lá Ớt', tip: 'Ai bắt trúng lá Ớt thì cả bàn lãnh đủ. Đủ 4 lá là mở được Nồi Lẩu' },
  { id: 'loan', name: 'Loạn Quán', tip: 'Bắt trúng thì được bắn kẻ xạo. Coi chừng Chủ Quán và Đập Bàn' },
  { id: 'dai', name: 'Tiệc Dài', tip: 'Bảy lá giữ qua nhiều vòng, món của bàn có thể là Bia' },
  { id: 'loandai', name: 'Loạn Tới Bến', tip: 'Đập Bàn là cả quán nổ súng. Bị bắt xạo thì đấu cò' },
  { id: 'xx', name: 'Gáo Dừa', tip: 'Đoán tổng số nút trong mọi gáo. Cược sau phải cao hơn cược trước' },
  { id: 'xxdo', name: 'Gáo Một Nút', tip: 'Mặt một thay được mọi mặt, và có quyền hô Đúng Y' },
  { id: 'to', name: 'Xì Tố Đạn', tip: 'Theo là nạp thêm một viên. Bỏ hay thua đều phải bóp cò' },
  { id: 'may', name: 'Máy Kéo', tip: 'Khoe số trái tim trong máy của mình. Ai sai thì quay Nón Số Phận' },
  { id: 'vong', name: 'Vòng Quay Lớn', tip: 'Khoe một cửa, đặt lén một cửa. Mười vòng, ô bom nhiều dần' },
]
export const isCards = (p: Play) => p === 'mon' || p === 'ot' || p === 'loan' || p === 'dai' || p === 'loandai'
export const isDice = (p: Play) => p === 'xx' || p === 'xxdo'
export const isWild = (p: Play) => p === 'loan' || p === 'loandai'
/** 0 Ốc, 1 Ghẹ, 2 Tôm, 3 Bia (thay mọi món), 4 Đập Bàn, 5 Chủ Quán, 6 Ớt. */
export const DISH = ['Ốc', 'Ghẹ', 'Tôm', 'Bia', 'Đập Bàn', 'Chủ Quán', 'Ớt']
export const OT = 6, BIA = 3, SLAM = 4, BOSS = 5
/** Bộ bài theo số người: đủ chia, giữ tỉ lệ món và lá thay gần như nhau. */
export function deckOf(p: Play, n: number): { deck: number[]; hand: number } {
  const many = (...k: number[]) => k.flatMap((c, i) => Array<number>(c).fill(i))
  if (isWild(p)) { const hand = p === 'loan' ? 3 : 5, sp = Math.max(1, Math.round((n * hand) / 12)), e = Math.ceil((n * hand - sp * 2) / 2); return { deck: many(e, e, 0, 0, sp, sp), hand } }
  if (p === 'dai') { const w = Math.max(4, n), e = Math.max(8, n * 2); return { deck: many(e, e, e, w), hand: 7 } }
  const w = n <= 4 ? 2 : n <= 6 ? 3 : 4, e = Math.max(6, Math.ceil((n * 5 - w) / 3)); return { deck: many(e, e, e, w), hand: 5 }
}
export const isTrue = (c: number, table: number) => c === table || c === OT || (c === BIA && table !== BIA)

/** Luật nhà: số ngăn và số viên trong ổ, số ly ớt chịu được, số ô tim trên nón tám ô. */
export const HOUSE: Record<string, { size: number; bul: number; cups: number; tim: number }> = { std: { size: 6, bul: 1, cups: 2, tim: 3 }, fast: { size: 4, bul: 1, cups: 1, tim: 2 }, hard: { size: 6, bul: 2, cups: 2, tim: 1 } }
export const FATE = 8, POT = 8, WIN_PTS = 5
/** Ô thứ c trên nón có phải tim không: rải đều quanh nón. */
export const timCell = (c: number, tim: number) => Math.floor((c * tim) / FATE) !== Math.floor(((c + 1) * tim) / FATE)
/** Vòng Quay Lớn: 12 ô, 4 cửa xen kẽ. */
export const CELLS = 12, ROUNDS = 10
export const doorOf = (cell: number) => cell % 4
export const bombs = (round: number) => Math.min(8, 1 + Math.floor(round * 0.75))

/** Câu nói nhanh. mood để hình diễn: 0 cười đểu, 1 tức, 2 sợ, 3 chỉ tay. */
export const LINES: { t: string; mood: 0 | 1 | 2 | 3 }[] = [
  { t: 'Thề luôn!', mood: 0 }, { t: 'Xạo quá nha!', mood: 3 }, { t: 'Tin tui đi mà', mood: 0 }, { t: 'Run rồi kìa', mood: 3 }, { t: 'Dám bắt không?', mood: 1 }, { t: 'Trời đất ơi!', mood: 2 }, { t: 'Há há há!', mood: 0 }, { t: 'Chủ quán ơi, cứu!', mood: 2 },
]
/** Tên sòng của tay xì tố, từ yếu tới mạnh. */
export const HANDS = ['Mậu thầu', 'Đôi', 'Hai đôi', 'Ba lá', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh']
/** Mã lá: hạng * 4 + chất, hạng 0 là lá 3 và 12 là lá 2 (theo @arcade/cards). Xì tố thì 2 nhỏ nhất. */
const pr = (c: number) => ((c >> 2) + 1) % 13
export function power(cards: number[]): number {
  const cnt = Array<number>(13).fill(0), suit: number[][] = [[], [], [], []]
  for (const c of cards) { cnt[pr(c)]++; suit[c & 3].push(pr(c)) }
  const run = (has: (r: number) => boolean) => { for (let h = 12; h >= 3; h--) { let k = 0; while (k < 5 && has((h - k + 13) % 13)) k++; if (k === 5) return h } return -1 }
  const val = (cat: number, ks: number[]) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 13 + (ks[i] ?? 0); return v }
  const fl = suit.find((s) => s.length >= 5), by = [...cnt.keys()].filter((r) => cnt[r]).sort((a, b) => cnt[b] - cnt[a] || b - a)
  if (fl) { const s = new Set(fl), h = run((r) => s.has(r)); if (h >= 0) return val(8, [h]) }
  const kick = (used: number[], n: number) => [...cnt.keys()].filter((r) => cnt[r] && !used.includes(r)).sort((a, b) => b - a).slice(0, n)
  if (cnt[by[0]] === 4) return val(7, [by[0], ...kick([by[0]], 1)])
  if (cnt[by[0]] === 3 && cnt[by[1]] >= 2) return val(6, [by[0], by[1]])
  if (fl) return val(5, [...fl].sort((a, b) => b - a).slice(0, 5))
  const st = run((r) => cnt[r] > 0); if (st >= 0) return val(4, [st])
  if (cnt[by[0]] === 3) return val(3, [by[0], ...kick([by[0]], 2)])
  if (cnt[by[0]] === 2 && cnt[by[1]] === 2) return val(2, [by[0], by[1], ...kick([by[0], by[1]], 1)])
  if (cnt[by[0]] === 2) return val(1, [by[0], ...kick([by[0]], 3)])
  return val(0, kick([], 5))
}
export const rankName = (p: number) => HANDS[Math.floor(p / 13 ** 5)]

/** Tính cách của máy: hay xạo, hay nghi, hay nói. */
export interface Soul { lie: number; doubt: number; talk: number }
export const SOULS: Soul[] = [{ lie: 0.25, doubt: 0.62, talk: 0.25 }, { lie: 0.75, doubt: 0.5, talk: 0.6 }, { lie: 0.5, doubt: 0.36, talk: 0.45 }, { lie: 0.4, doubt: 0.55, talk: 0.15 }, { lie: 0.6, doubt: 0.68, talk: 0.7 }, { lie: 0.15, doubt: 0.42, talk: 0.3 }, { lie: 0.85, doubt: 0.6, talk: 0.5 }, { lie: 0.45, doubt: 0.47, talk: 0.35 }]
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Tay đôi, gọi món cho quen', o: { play: 'mon' } },
  { foes: 2, skill: 0, note: 'Gáo dừa, nghe tiếng lắc mà đoán', o: { play: 'xx' } },
  { foes: 3, skill: 0, note: 'Có lá Ớt, bắt bừa là khổ cả bàn', o: { play: 'ot' } },
  { foes: 2, skill: 1, note: 'Máy kéo, nhìn ô mở của họ', o: { play: 'may' } },
  { foes: 3, skill: 1, note: 'Mặt một thay mọi mặt', o: { play: 'xxdo' } },
  { foes: 3, skill: 1, note: 'Bắt trúng được bắn người', o: { play: 'loan' } },
  { foes: 2, skill: 1, note: 'Xì tố, cược bằng đạn', o: { play: 'to' } },
  { foes: 3, skill: 2, note: 'Bảy lá, đối thủ nhớ bài', o: { play: 'dai' } },
  { foes: 4, skill: 2, note: 'Đập bàn là cả quán nổ súng', o: { play: 'loandai' } },
  { foes: 3, skill: 2, note: 'Hai viên trong ổ sáu ngăn', o: { play: 'ot', house: 'hard' } },
]
export type { Text }
