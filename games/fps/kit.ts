/** Súng bắn sơn. spr: độ tản khi bắn hông, ads: khi ngắm, kick: giật lên mỗi phát, far: bắt đầu giảm lực từ đây (m). */
export interface Gun { name: string; note: string; dmg: number; head: number; rate: number; mag: number; load: number; spr: number; ads: number; grow: number; kick: number; far: number; pel: number; auto: boolean; zoom: number; walk: number; snd: string; geo: string; /** Có ống ngắm che cả màn hình. */ scope?: boolean; /** Mỗi lần bóp cò ra mấy viên, rồi nghỉ bao lâu (giây). */ burst?: number; rest?: number }
export const GUNS: Gun[] = [
  { name: 'Chuồn Chuồn', note: 'Tiểu liên, chạy nhanh, đánh gần', dmg: 14, head: 1.4, rate: 11.5, mag: 32, load: 1.7, spr: 0.034, ads: 0.017, grow: 0.0042, kick: 0.0075, far: 13, pel: 1, auto: true, zoom: 1.25, walk: 1.06, snd: 'smg', geo: 'smg' },
  { name: 'Sếu Đỏ', note: 'Súng trường, tầm nào cũng ổn', dmg: 21, head: 1.5, rate: 7.8, mag: 26, load: 2, spr: 0.03, ads: 0.007, grow: 0.0052, kick: 0.0125, far: 24, pel: 1, auto: true, zoom: 1.55, walk: 1, snd: 'rifle', geo: 'rifle' },
  { name: 'Cú Mèo', note: 'Súng hoa cải, sát mặt là xong', dmg: 11, head: 1.25, rate: 1.25, mag: 6, load: 2.4, spr: 0.075, ads: 0.055, grow: 0, kick: 0.05, far: 7, pel: 9, auto: false, zoom: 1.15, walk: 1, snd: 'shotgun', geo: 'shotgun' },
  { name: 'Đại Bàng', note: 'Súng ngắm, mở ống ngắm rồi hãy bắn', dmg: 82, head: 1.6, rate: 0.85, mag: 5, load: 2.7, spr: 0.075, ads: 0.0006, grow: 0, kick: 0.06, far: 60, pel: 1, auto: false, zoom: 3.4, walk: 0.94, snd: 'sniper', geo: 'sniper', scope: true },
  { name: 'Trâu Rừng', note: 'Liên thanh băng to, nặng và chậm', dmg: 17, head: 1.35, rate: 9.2, mag: 70, load: 3.6, spr: 0.046, ads: 0.013, grow: 0.0022, kick: 0.009, far: 20, pel: 1, auto: true, zoom: 1.4, walk: 0.86, snd: 'rifle', geo: 'lmg' },
  { name: 'Se Sẻ', note: 'Súng lục, rút nhanh', dmg: 24, head: 1.6, rate: 5, mag: 12, load: 1.3, spr: 0.022, ads: 0.008, grow: 0.012, kick: 0.018, far: 15, pel: 1, auto: false, zoom: 1.25, walk: 1.08, snd: 'pistol', geo: 'pistol' },
  { name: 'Cóc Tía', note: 'Phóng bom sơn, nổ rộng', dmg: 105, head: 1, rate: 1, mag: 3, load: 9, spr: 0.012, ads: 0.004, grow: 0, kick: 0.05, far: 99, pel: 1, auto: false, zoom: 1.2, walk: 0.95, snd: 'launch', geo: 'coc' },
  { name: 'Cò Trắng', note: 'Bắn tỉa từng phát, ống ngắm vừa, hai phát là xong', dmg: 51, head: 1.7, rate: 2.7, mag: 10, load: 2.2, spr: 0.052, ads: 0.0016, grow: 0.007, kick: 0.028, far: 45, pel: 1, auto: false, zoom: 2.3, walk: 0.97, snd: 'rifle', geo: 'dmr', scope: true },
  { name: 'Chích Chòe', note: 'Bóp một lần ra ba viên, tầm trung rất chụm', dmg: 25, head: 1.5, rate: 15, mag: 27, load: 1.9, spr: 0.026, ads: 0.005, grow: 0.004, kick: 0.011, far: 26, pel: 1, auto: false, zoom: 1.6, walk: 1.02, snd: 'smg', geo: 'burst', burst: 3, rest: 0.33 },
  { name: 'Bìm Bịp', note: 'Hoa cải liên thanh, giữ cò là quét', dmg: 6.5, head: 1.2, rate: 3.4, mag: 14, load: 3, spr: 0.085, ads: 0.066, grow: 0.004, kick: 0.026, far: 7, pel: 7, auto: true, zoom: 1.15, walk: 0.94, snd: 'shotgun', geo: 'drum' },
  { name: 'Diều Hâu', note: 'Ổ quay nòng to, nhẹ mà đau, bắn chậm', dmg: 58, head: 1.75, rate: 2, mag: 6, load: 1.9, spr: 0.026, ads: 0.005, grow: 0.014, kick: 0.04, far: 18, pel: 1, auto: false, zoom: 1.35, walk: 1.1, snd: 'sniper', geo: 'magnum' },
]
// Theo thứ tự GUNS. Cóc Tía chỉ xuất hiện ở sân tự do.
export const PRICE = [900, 1600, 1000, 2400, 2000, 0, 0, 1800, 1400, 1700, 700]
export const MAIN = [0, 1, 8, 4, 10, 2, 9, 7, 3], PISTOL = 5, TOAD = 6, NADES = 2, MAXHP = 100
export const TEAM = ['#ff4b3e', '#2f8cff']
export interface Round { name: string; col: string; map: number; mode: 'tdm' | 'zone'; sk: number; arms: string; tip: string }
export const CUP: Round[] = [
  { name: 'Hội Tan Học', col: '#ffb61e', map: 0, mode: 'tdm', sk: 0.05, arms: 'all', tip: 'Bắn còn run tay, cứ bình tĩnh' },
  { name: 'Đội Bốc Vác', col: '#22c36b', map: 1, mode: 'tdm', sk: 0.2, arms: 'all', tip: 'Leo lên nóc container là thấy hết' },
  { name: 'Hội Áo Dài', col: '#c25bff', map: 2, mode: 'zone', sk: 0.32, arms: 'all', tip: 'Đứng trong vòng để ghi điểm' },
  { name: 'Tổ Hoa Cải', col: '#ff8a3a', map: 0, mode: 'tdm', sk: 0.45, arms: 'close', tip: 'Cả trận chỉ có súng hoa cải' },
  { name: 'Biệt Đội Cần Cẩu', col: '#19c8d6', map: 1, mode: 'zone', sk: 0.55, arms: 'all', tip: 'Vòng chiếm đổi chỗ liên tục' },
  { name: 'Mắt Diều Hâu', col: '#e8c020', map: 2, mode: 'tdm', sk: 0.6, arms: 'snipe', tip: 'Toàn súng ngắm, đừng đứng yên' },
  { name: 'Hội Pháo Đất', col: '#ff7fb8', map: 0, mode: 'zone', sk: 0.8, arms: 'boom', tip: 'Ai cũng có Cóc Tía' },
  { name: 'Đội Vô Địch', col: '#f4f0e6', map: 1, mode: 'tdm', sk: 1, arms: 'all', tip: 'Trận chung kết' },
]
