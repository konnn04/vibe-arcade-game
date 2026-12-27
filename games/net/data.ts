export type Sport = 'bad' | 'pic' | 'vol'
export const SPORTS: Sport[] = ['bad', 'pic', 'vol']
/** Kiểu cú. Cầu lông và pickleball dùng bốn cú đầu, bóng chuyền dùng phần sau. */
export type Kind = 'clear' | 'smash' | 'drop' | 'drive' | 'pass' | 'set' | 'spike' | 'tip' | 'block' | 'over'
/** L, W: nửa dài, nửa rộng sân (mét). kit: vạch giao ngắn, vạch bếp hoặc vạch ba mét. back: vạch giao dài. */
export interface Court { L: number; W: number; net: number; kit: number; back: number }
export const courtOf = (s: Sport, per: number): Court => (s === 'bad' ? { L: 6.7, W: per > 1 ? 3.05 : 2.6, net: 1.55, kit: 1.98, back: per > 1 ? 5.94 : 6.7 } : s === 'pic' ? { L: 6.7, W: 3.05, net: 0.9, kit: 2.13, back: 6.7 } : { L: per > 3 ? 8.6 : per > 2 ? 7.8 : 7.1, W: per > 3 ? 4.4 : per > 2 ? 4.1 : 3.8, net: 2.15, kit: 3, back: 99 })
/** Sức cản, trọng lực, độ nảy đứng, độ giữ tốc khi nảy, bán kính. Cầu lông có vận tốc rơi giới hạn quanh 7 m/s. */
export const PHYS: Record<Sport, { k: number; g: number; rest: number; fr: number; r: number; wind: number }> = {
  bad: { k: 0.17, g: 9.8, rest: 0.02, fr: 0.2, r: 0.09, wind: 1 }, pic: { k: 0.026, g: 9.8, rest: 0.62, fr: 0.76, r: 0.08, wind: 0.55 }, vol: { k: 0.01, g: 9.8, rest: 0.6, fr: 0.75, r: 0.17, wind: 0.5 },
}
/** [thấp nhất, cao nhất khi bật nhảy, ưa nhất, tầm với khi đứng đất] của điểm chạm. */
export const ZONE: Record<Sport, Partial<Record<Kind, [number, number, number, number]>>> = {
  bad: { clear: [0.12, 2.35, 2.15, 2.25], drop: [0.12, 2.35, 2.15, 2.25], drive: [0.35, 2.3, 1.7, 2.25], smash: [1.75, 3, 2.8, 2.25] },
  pic: { drive: [0.15, 2, 0.95, 2.05], drop: [0.12, 2, 0.8, 2.05], clear: [0.12, 2, 0.75, 2.05], smash: [1.45, 2.8, 2.4, 2.05] },
  vol: { pass: [0.22, 1.5, 0.85, 1.6], set: [1.3, 2.35, 1.85, 1.95], spike: [2.25, 3.05, 2.8, 1.8], tip: [2.2, 3, 2.75, 1.8], over: [0.3, 2.2, 1.4, 1.95] },
}
/** Sức riêng từng con thú: chạy, lực, độ chuẩn, bật nhảy, sải tay. */
export const TRAIT = [
  { sp: 1.04, pw: 0.98, ct: 1.12, jp: 1.05, rc: 1 }, { sp: 0.96, pw: 1.04, ct: 1.15, jp: 0.95, rc: 1.04 }, { sp: 1.03, pw: 0.98, ct: 1.08, jp: 1, rc: 1 }, { sp: 1.06, pw: 0.94, ct: 1, jp: 1.25, rc: 0.97 },
  { sp: 1.09, pw: 0.97, ct: 1, jp: 1.02, rc: 1 }, { sp: 0.96, pw: 1.12, ct: 0.95, jp: 0.96, rc: 1.03 }, { sp: 0.93, pw: 1.08, ct: 1, jp: 0.9, rc: 1.13 }, { sp: 1.02, pw: 1.08, ct: 0.97, jp: 1.06, rc: 1 },
]
/** Chiêu theo con thú, cùng thứ tự với tám con thú của sảnh. */
export const SPECIAL = [
  { n: 'Cú Lượn', d: 'Bóng uốn lượn trên đường bay' }, { n: 'Rơi Chì', d: 'Qua lưới là rơi thẳng xuống' }, { n: 'Ảo Ảnh', d: 'Ba bóng giả, giấu điểm rơi' }, { n: 'Nhảy Mây', d: 'Bật rất cao, đập cắm sân' },
  { n: 'Bứt Tốc', d: 'Chạy nhanh trong 6 giây' }, { n: 'Húc Văng', d: 'Ai đỡ cũng bị đẩy lùi' }, { n: 'Dậm Đất', d: 'Bên kia đứng không vững' }, { n: 'Vồ Lửa', d: 'Cú đập lửa cực nhanh' },
]
export const VENUES = [{ n: 'Nhà thi đấu', music: 'race' }, { n: 'Sân đình', music: 'garden' }, { n: 'Biển Nha Trang', music: 'happy' }, { n: 'Sân thượng chung cư', music: 'arcade' }, { n: 'Công viên bờ hồ', music: 'works' }]
/** Tính cách đội: thích đập, bỏ nhỏ, phông; sv là độ liều khi giao. */
export interface Style { at: number; nt: number; lb: number; sv: number }
export interface Side { name: string; col: string; sk: number; pets: number[]; venue: number; tip: string; st: Style }
export const TEAMS: Side[] = [
  { name: 'Đội Mình', col: '#ff5340', sk: 0.5, pets: [0, 1, 2, 3], venue: 0, tip: '', st: { at: 0, nt: 0, lb: 0, sv: 0 } },
  { name: 'Hội Phông Sâu', col: '#ffb01f', sk: 0.12, pets: [1, 6, 1, 6], venue: 1, tip: 'Cứ phông bổng về cuối sân, đừng nóng vội', st: { at: -0.3, nt: -0.2, lb: 0.9, sv: 0 } },
  { name: 'Xóm Bỏ Nhỏ', col: '#e77bd0', sk: 0.2, pets: [0, 2, 0, 3], venue: 4, tip: 'Rất hay bỏ nhỏ sát lưới, nhớ lên lưới sớm', st: { at: -0.1, nt: 0.9, lb: 0, sv: 0.1 } },
  { name: 'Lò Giao Hiểm', col: '#18a8c8', sk: 0.32, pets: [2, 0, 4, 2], venue: 0, tip: 'Giao rất gắt, đứng lùi lại một chút', st: { at: 0.2, nt: 0.1, lb: 0, sv: 1 } },
  { name: 'Bức Tường Voi', col: '#8a90a8', sk: 0.45, pets: [6, 1, 6, 5], venue: 3, tip: 'Đỡ dai như tường, phải kéo họ chạy', st: { at: -0.4, nt: 0.2, lb: 0.5, sv: 0 } },
  { name: 'Băng Trâu Húc', col: '#d8583a', sk: 0.58, pets: [5, 7, 5, 4], venue: 1, tip: 'Bóng bổng là đập, đừng phông ngắn', st: { at: 0.9, nt: -0.2, lb: -0.2, sv: 0.5 } },
  { name: 'Gió Biển', col: '#2fc0a0', sk: 0.75, pets: [4, 3, 2, 0], venue: 2, tip: 'Đổi nhịp liên tục, nhanh rồi chậm', st: { at: 0.4, nt: 0.5, lb: 0.2, sv: 0.4 } },
  { name: 'Tuyển Rừng Già', col: '#f0d040', sk: 0.95, pets: [7, 3, 6, 2], venue: 0, tip: 'Đội mạnh nhất giải, không có điểm yếu rõ', st: { at: 0.5, nt: 0.3, lb: 0, sv: 0.6 } },
]
export const EVEN: Style = { at: 0.15, nt: 0.15, lb: 0.1, sv: 0.3 }
export const TIERS = ['Cúp Phường', 'Cúp Thành Phố', 'Cúp Muôn Thú'], ROUNDS = ['Tứ kết', 'Bán kết', 'Chung kết']
export type Fun = '' | 'grow' | 'wind' | 'net' | 'turbo' | 'moon'
export const FUNS: { v: Exclude<Fun, ''>; n: string; d: string }[] = [
  { v: 'grow', n: 'Bóng lớn dần', d: 'Mỗi cú đánh bóng lại to ra' }, { v: 'wind', n: 'Gió giật', d: 'Gió đổi hướng mỗi pha, nhìn lá cờ' }, { v: 'net', n: 'Lưới lên xuống', d: 'Canh lúc lưới thấp mà đánh' }, { v: 'turbo', n: 'Càng đánh càng nhanh', d: 'Loạt đánh càng dài bóng càng nhanh' }, { v: 'moon', n: 'Mặt trăng', d: 'Bóng bay lơ lửng, nhảy rất cao' },
]
export const RED = '#ff5340', BLUE = '#2f8bff'
