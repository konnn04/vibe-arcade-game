export interface Food { name: string; chop?: boolean; cook?: 'pot' | 'pan'; col: string }
export const FOODS: Food[] = [
  { name: 'Rau thơm', chop: true, col: '#4fae3a' }, { name: 'Dưa leo', chop: true, col: '#8ac45c' }, { name: 'Bánh mì', col: '#e0983c' }, { name: 'Thịt heo', chop: true, cook: 'pan', col: '#f08a8a' }, { name: 'Tôm', cook: 'pot', col: '#ff8a5a' },
  { name: 'Bún', cook: 'pot', col: '#fff4dc' }, { name: 'Bánh tráng', col: '#f2e8d8' }, { name: 'Gạo', cook: 'pot', col: '#ffffff' }, { name: 'Trứng', cook: 'pan', col: '#ffc83a' }, { name: 'Cá', chop: true, cook: 'pot', col: '#6a9cb8' },
  { name: 'Cà chua', chop: true, col: '#ee3a28' }, { name: 'Thịt bò', chop: true, col: '#c82c3c' }, { name: 'Đậu đỏ', cook: 'pot', col: '#a02a30' }, { name: 'Dừa', chop: true, col: '#fffaf0' }, { name: 'Đá', col: '#c8ecff' },
]
export const DISHES: { name: string; f: number[] }[] = [
  { name: 'Gỏi dưa leo', f: [1, 0] }, { name: 'Bánh mì trứng', f: [2, 8] }, { name: 'Bánh mì thịt', f: [2, 3, 1] }, { name: 'Gỏi cuốn', f: [6, 4, 0] }, { name: 'Phở bò', f: [5, 11, 0] }, { name: 'Bún chả', f: [5, 3, 0] },
  { name: 'Cơm tấm', f: [7, 3, 1] }, { name: 'Cơm tấm trứng', f: [7, 3, 8] }, { name: 'Canh chua', f: [9, 10, 0] }, { name: 'Chè đậu đỏ', f: [12, 13, 14] }, { name: 'Bánh tráng trứng', f: [6, 8, 0] },
]
export const CRATE = 'rlmtouygeckxjni', PLATE = 20, POT = 21, PAN = 22, EXT = 23, DIRTY = 24
export type Theme = 'hem' | 'pho' | 'cho' | 'cuoi' | 'tau'
export const CHAPTERS: { name: string; th: Theme }[] = [{ name: 'Bếp Đầu Hẻm', th: 'hem' }, { name: 'Vỉa Hè Phố Cổ', th: 'pho' }, { name: 'Chợ Nổi', th: 'cho' }, { name: 'Tiệc Cưới Nhà Quê', th: 'cuoi' }, { name: 'Toa Bếp Bắc Nam', th: 'tau' }]
/** Ký tự: # bàn, B thớt, O bếp nồi, N bếp chảo, P đĩa, W bồn rửa, D đĩa dơ, T thùng rác, V quầy giao, E bình chữa cháy, X vách, ~ nước, = và ! đường xe, 1 2 ván nổi, 3 4 cửa, + chỗ nối khi đi một mình, >v<^ băng chuyền, chữ thường là thùng đồ. */
export interface Level { name: string; tip: string; d: number[]; m: string[]; gap: number; time: number; cat?: boolean; par: number[] }
const L = (name: string, tip: string, d: number[], gap: number, time: number, map: string, cat = false): Level => ({ name, tip, d, gap, time, cat, m: map.trim().split(/\s+/), par: [] })
export const LEVELS: Level[] = [
  L('Mở hàng', 'Thái rau, thái dưa, bày ra đĩa rồi giao', [0], 20, 150, `#BB#rr#ll#BB# V...........P V...........# #..@.##.@...# #....##.....# #..@....@...# #...........T ####B####B###`),
  L('Trứng chiên giòn', 'Chảo chín thì lấy đĩa hứng, để lâu là cháy', [0, 1], 20, 165, `#B#B#rl#m#e## V...........N V...........# #.@..####.@.N P....#BB#...# #.@.......@.# T...........# ####E###m#e##`),
  L('Bàn dài giữa bếp', 'Mỗi người lo một bên, chuyền đồ qua bàn giữa', [1, 2], 22, 180, `##ttBB##l#E## V.....#.....N V..@..#..@..N P.....#.....# #..@..#..@..N T...........# #.....#.....# ##mm#B###ee##`),
  L('Mèo nhà bên', 'Đừng để thịt cá ngoài bàn, mèo rình đó', [2, 10], 23, 180, `#t#BB###BB#t# V...........N V.@..lr..@..N P....ym.....# #....BB.....N #.@..##..@..# T...........# ##e#E######e#`, true),
  L('Qua đường', 'Xe tới có đèn báo, đợi xe qua hẵng chạy', [5], 24, 180, `#t#BB#r##BB## #...........N T..@.....@..N ============= ============= V..@.....@..O V...........O #P###E##uu###`),
  L('Hai bên một phố', 'Phở cần bún trụng, bò thái và rau', [4, 5], 24, 190, `#xx#B###B#rr# #.....V.....# #..@.....@..# ============= #..@.....@..# O.....##....N O.....##....N #uu#TP##E#tt#`),
  L('Đại lộ', 'Ném đồ qua đường cho lẹ', [6, 5], 24, 190, `#gg#O!!O#uu## #....!!.....# N..@.!!..@..B N....!!.....B #....!!.....# V..@.!!..@..# V....!!.....T ##P#E!!##tlr#`),
  L('Giờ tan tầm', 'Hết đĩa sạch thì phải rửa đĩa dơ', [4, 6], 25, 210, `#xr#BB#BB#tl# #...........# O..@.....@..N ============= O....###....N ============= V..@.....@..W V...........P #T#gg#E#uu#D#`),
  L('Hai chiếc ghe', 'Ván nổi lúc có lúc không, coi chừng rớt sông', [3], 24, 190, `#oo##~~~#BB## O....~~~....# #..@.111..@.r O....~~~....r #....222....V T..@.~~~..@.V #....~~~....# #E#BB~~~yy#P#`),
  L('Canh chua miền Tây', 'Cá phải thái rồi mới nấu', [3, 8], 25, 200, `#cc#B~~~#kk## O....~~~....B #..@.222..@.B O....~~~....# #....~~~....V O..@.111..@.V T....~~~....# #oo#E~~~yyrP#`),
  L('Ba ghe liền', 'Người ở ghe giữa lo bày đĩa và giao', [4, 8], 25, 210, `#uu#~###~#xc# O..#~V.P~#..B O.@.1...2.@.B #...~.@.~...# O...~...~...k #.@.2...1.@.r T..#~V..~#..# #E##~###~#BB#`),
  L('Chợ sớm mưa rào', 'Sàn ướt trơn lắm, đừng lướt gần mép nước', [3, 4, 8], 26, 230, `#oo#~~~~~#uu# O...~#E#~...O O.@.1...2.@.O #...~B@B~...# r...~B.B~...T #.@.2...1.@.V x...~###~...V #cky~~~~~DWP#`),
  L('Băng chuyền', 'Đặt đồ lên băng chuyền để gửi xuống bếp dưới', [6], 25, 200, `#tt#BB#BB#ll# #...........# #..@.....@..e >>>>>>+<<<<<< N...........O N..@.....@..O N...........# #V#P##E##Tgg#`),
  L('Chè cho nhà gái', 'Đậu nấu, dừa thái, đá để sau cùng', [9, 6], 25, 210, `#jj#OOO#ggE## #...........# #..@.....@..T >>>>>>+<<<<<< B...........N B..@.....@..N i...........# #V#P#nn#tl#B#`),
  L('Vòng quanh mâm', 'Băng chuyền chạy vòng, đứng đâu cũng với tới', [7, 9], 26, 220, `#tB#gOOg#jOn# #...........# N.@.>>>>v.@.B N...^XXXv...B N...^<<<<...i #.@.......@.# T...........# #eE#VV#D##WP#`),
  L('Cỗ hai mươi mâm', 'Băng chuyền giữa chạy thẳng ra quầy giao', [2, 6, 9], 27, 240, `#mm#BB##tt#l# #.....+.....B N.@...#...@.O N.....#.....N N.....v.....O #.@...v...@.j T.....v.....i #nE#g#VV#DWP#`),
  L('Toa nối toa', 'Cửa toa mở đóng theo nhịp, canh mà chạy', [4, 5], 26, 210, `#uu#X#BB#Xrr# O...X....X..# O.@.3..@.4..V O...X....X..V #...X....X..# N.@.4..@.3.@P N...X....X..# #T##X#xt#X#E#`),
  L('Toa giữa', 'Băng chuyền nối ba toa, dùng nó khi cửa đóng', [7, 2, 3], 27, 230, `#gg#X#mm#X#y# O...X....X..B O.@.4..@.3..B N...X....X..# N...>>>>>>..V #.@.3..@.4.@V T...X....X..# #oeEX#tl#XrP#`),
  L('Tàu đêm', 'Khách đông, rửa đĩa liên tay', [4, 8, 9], 27, 240, `#ux#X#jj#X#c# O...X....X..B O.@.3..@.4..B O...X....X..B V...X.nk.X..r V.@.4.ii.3.@# T...X....X..D #E##X#OO#XWP#`),
  L('Ga cuối', 'Tất cả mọi thứ, thêm một chú mèo đi tàu', [4, 5, 3, 10], 27, 260, `#uu#X#BB#X#o# O...X....X..y O.@.3..@.4..r O...X....X..# N...>>>>>>..V N.@.4..@.3.@V T...X....X..D #eE#X#xt#XWP#`, true),
]
export const DUELS: Level[] = [
  L('Xe bánh mì', '', [1, 2], 20, 180, `#mm#BBE#tl# V.........N V..@...@..N P.........N #...###...# T..@...@..B #.........# ######ee###`),
  L('Hàng phở', '', [4, 5], 22, 200, `#uu#BB#BB## O.........V O..@...@..V O...xr....P N...tr....# N..@...@..# #.........T ###E#######`),
  L('Cơm trưa', '', [6, 3], 22, 210, `#gg#oo#BB## O.........V O..@.y.@..V N....r....P N....l....# #..@.t.@..B T.........# ###E#######`),
]
/** Điểm ba sao của từng màn khi có hai đầu bếp, đo bằng máy chơi thử. */
const PAR = [690, 590, 420, 430, 310, 400, 310, 370, 360, 320, 260, 300, 460, 480, 670, 520, 320, 260, 360, 300]
LEVELS.forEach((l, i) => { const p = PAR[i] ?? 300; l.par = [0.35, 0.65, 1].map((k) => Math.round((p * k) / 10) * 10) })
/** Đông người thì khách gọi dồn hơn, nên mốc sao cũng cao hơn. */
export const crowd = (n: number) => [0.55, 0.55, 1, 1.25, 1.45, 1.6, 1.75, 1.85, 1.95][n] ?? 1
const HANDS = [0.6, 0.6, 1, 1.3, 1.55, 1.75, 1.9, 2, 2.1]
export const goals = (lv: number, n: number) => LEVELS[lv].par.map((p) => Math.round((p * (HANDS[n] ?? 1)) / 10) * 10)
export const starsOf = (lv: number, n: number, score: number) => goals(lv, n).filter((p) => score >= p).length
