/** Súng bắn sơn. spr: độ tản khi bắn hông, ads: khi ngắm, kick: giật lên mỗi phát, far: bắt đầu giảm lực từ đây (m). */
export interface Gun { name: string; note: string; dmg: number; head: number; rate: number; mag: number; load: number; spr: number; ads: number; grow: number; kick: number; far: number; pel: number; auto: boolean; zoom: number; walk: number; snd: string; geo: string; /** Có ống ngắm che cả màn hình. */ scope?: boolean; /** Mỗi lần bóp cò ra mấy viên, rồi nghỉ bao lâu (giây). */ burst?: number; rest?: number
  /** Nòng phải quay bao lâu mới ra đạn (giây). */ wind?: number
  /** Đạn nổ: bán kính và sức công phá ở tâm. */ blast?: [r: number, dmg: number]
  /** Bắn không ra tiếng, địch ở xa không biết từ đâu. */ hush?: boolean }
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
  { name: 'Bói Cá', note: 'Tiểu liên bắn nhanh nhất, chỉ hợp đánh sát', dmg: 13, head: 1.35, rate: 15, mag: 28, load: 1.6, spr: 0.036, ads: 0.02, grow: 0.004, kick: 0.007, far: 11, pel: 1, auto: true, zoom: 1.25, walk: 1.08, snd: 'smg', geo: 'boica' },
  { name: 'Gõ Kiến', note: 'Súng trường nặng tay, giật mạnh, vài phát là gục', dmg: 29, head: 1.6, rate: 6, mag: 30, load: 2.3, spr: 0.034, ads: 0.0085, grow: 0.006, kick: 0.019, far: 30, pel: 1, auto: true, zoom: 1.5, walk: 0.97, snd: 'rifle', geo: 'gokien' },
  { name: 'Nỏ Thần', note: 'Bắn êm ru, ba mũi tên một lượt lắp, trúng đầu là hạ', dmg: 94, head: 1.9, rate: 0.95, mag: 3, load: 2.8, spr: 0.03, ads: 0.002, grow: 0, kick: 0.02, far: 60, pel: 1, auto: false, zoom: 2.2, walk: 1.02, snd: 'bow', geo: 'no', hush: true },
  { name: 'Phượng Hoàng', note: 'Súng ngắm hạng nặng, một phát xuyên cả giáp', dmg: 195, head: 1.6, rate: 0.7, mag: 5, load: 3.2, spr: 0.08, ads: 0.0004, grow: 0, kick: 0.085, far: 110, pel: 1, auto: false, zoom: 4.2, walk: 0.9, snd: 'sniper', geo: 'phuong', scope: true },
  { name: 'Voi Chiến', note: 'Sáu nòng quay, 150 viên, nòng quay đủ nhanh mới ra đạn', dmg: 18, head: 1.3, rate: 18, mag: 150, load: 5, spr: 0.038, ads: 0.017, grow: 0.0016, kick: 0.006, far: 26, pel: 1, auto: true, zoom: 1.35, walk: 0.8, snd: 'rifle', geo: 'voi', wind: 0.6 },
  { name: 'Hỏa Long', note: 'Đạn nổ, quét sạch người núp sau tường', dmg: 42, head: 1, rate: 1.7, mag: 6, load: 3.4, spr: 0.018, ads: 0.005, grow: 0, kick: 0.05, far: 99, pel: 1, auto: false, zoom: 1.5, walk: 0.95, snd: 'launch', geo: 'long', blast: [4.6, 92] },
  { name: 'Kim Quy', note: 'Súng trường mạ vàng, mạnh, êm tay, băng 40 viên', dmg: 28, head: 1.6, rate: 9.6, mag: 40, load: 1.8, spr: 0.024, ads: 0.0035, grow: 0.003, kick: 0.0085, far: 42, pel: 1, auto: true, zoom: 1.8, walk: 1.02, snd: 'rifle', geo: 'kim' },
]
// Theo thứ tự GUNS. Cóc Tía chỉ xuất hiện ở sân tự do.
export const PRICE = [900, 1600, 1000, 2400, 2000, 0, 0, 1800, 1400, 1700, 700, 800, 1900, 1500, 3500, 3000, 3700, 3200]
export const MAIN = [11, 0, 1, 8, 12, 4, 10, 2, 9, 7, 13, 3], PISTOL = 5, TOAD = 6, NADES = 2, MAXHP = 100
/** Súng xịn: chỉ mở cuối trận. Chế độ tự chọn tốn một vé, cứ KILLS lần hạ được một vé. */
export const ELITE = [17, 15, 16, 14], KILLS = 3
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
