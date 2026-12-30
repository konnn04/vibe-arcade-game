/** Tầng, thú, bùa, tượng, vườn nhà. Không đụng DOM hay three. */
export interface Theme { name: string; floor: [string, string, string]; wall: string; top: string; dark: string; fog: string; sun: string; sky: string; glow: string; pit: string; mud: string; music: string }
export const THEMES: Theme[] = [
  { name: 'Hang Phong Nha', floor: ['#6e7688', '#7c8598', '#5f6779'], wall: '#59607a', top: '#8790a8', dark: '#171a2a', fog: '#1c2136', sun: '#cfe0ff', sky: '#6a86c8', glow: '#7ae0ff', pit: '#1d5a80', mud: '#4a90a8', music: 'action' },
  { name: 'Rừng Tre Ma', floor: ['#7f8a4e', '#8d9a58', '#717c45'], wall: '#55703a', top: '#86a850', dark: '#101c16', fog: '#17281f', sun: '#e8ffc8', sky: '#5a9a78', glow: '#b8ff7a', pit: '#1f4a38', mud: '#6a5a34', music: 'night' },
  { name: 'Lăng Đất Nung', floor: ['#b88560', '#c69470', '#a57452'], wall: '#96583c', top: '#cc8a5c', dark: '#23130f', fog: '#331c16', sun: '#ffe0b0', sky: '#c88a5a', glow: '#ffc85a', pit: '#3a1c14', mud: '#8a6a48', music: 'battle' },
  { name: 'Lò Rèn Ông Táo', floor: ['#5e5860', '#6a646c', '#524c54'], wall: '#4a3c44', top: '#7c5a54', dark: '#1a0f10', fog: '#2a1614', sun: '#ffd0a0', sky: '#c0603a', glow: '#ff8a3a', pit: '#e8501a', mud: '#7a3a24', music: 'siege' },
  { name: 'Thủy Cung', floor: ['#4a8a94', '#569aa2', '#407c88'], wall: '#2f6a80', top: '#5fb0b4', dark: '#0a1a2a', fog: '#0f2c40', sun: '#c8fff4', sky: '#3a9ab8', glow: '#6affea', pit: '#0a3a5e', mud: '#c8b888', music: 'action' },
]
export interface Skill { name: string; note: string; ico: string; cd: number }
export interface Pet { name: string; note: string; hp: number; ar: number; en: number; sp: number; crit: number; /** Hợp với loại vũ khí nào, máy chọn theo. */ love: 'gun' | 'melee' | 'magic'; sk: [Skill, Skill]; cost: number }
const k = (name: string, note: string, ico: string, cd: number): Skill => ({ name, note, ico, cd })
/** Thứ tự khớp mười hai con thú trong kit3d. */
export const PETS: Pet[] = [
  { name: 'Mèo Mướp', note: 'Nhanh, chí mạng cao. Hạ quái bằng chí mạng thì chiêu hồi nhanh hơn', hp: 6, ar: 5, en: 150, sp: 6.5, crit: 0.15, love: 'melee', cost: 0, sk: [k('Bóng Mèo', 'Để lại một cái bóng dụ quái, bản thân tàng hình ba giây, đòn đầu tiên đau gấp ba', 'cat', 11), k('Vồ Chớp', 'Lướt xuyên quái, cào mọi kẻ trên đường. Hạ được con nào thì dùng lại ngay', 'claw', 7)] },
  { name: 'Gấu Trúc', note: 'Trâu bò, hồi máu cho cả đội', hp: 8, ar: 6, en: 150, sp: 5.7, crit: 0.05, love: 'magic', cost: 0, sk: [k('Vườn Trúc', 'Trồng một khóm trúc: đứng trong thì hồi giáp, mỗi hai giây thêm một máu', 'leaf', 17), k('Mo Nang', 'Úp mo nang lên cả nhóm đứng gần: bốn giây đạn quái dội ngược lại', 'dome', 15)] },
  { name: 'Cáo Lửa', note: 'Phép thuật. Đòn đốt cháy của cáo đau hơn một nửa', hp: 6, ar: 5, en: 210, sp: 6, crit: 0.05, love: 'magic', cost: 0, sk: [k('Chín Đuôi', 'Chín đốm lửa bay ra tự tìm quái, đốt cháy', 'fire', 10), k('Vòng Lửa', 'Vẽ một vòng lửa quanh mình, quái bước qua là bỏng nặng', 'ring', 12)] },
  { name: 'Thỏ Tếu', note: 'Nhảy giỏi, lăn né hồi nhanh gấp rưỡi', hp: 5, ar: 6, en: 170, sp: 6.6, crit: 0.08, love: 'gun', cost: 0, sk: [k('Mưa Cà Rốt', 'Nhảy lên cao, cà rốt rơi xuống như mưa rồi đáp xuống đánh rầm', 'carrot', 11), k('Pháo Tết', 'Ném một bánh pháo lăn theo quái, nổ lép bép tám lần', 'nade', 10)] },
  { name: 'Cún Vàng', note: 'Bạn tốt: cứu đồng đội nhanh gấp đôi', hp: 7, ar: 5, en: 160, sp: 6.1, crit: 0.05, love: 'gun', cost: 180, sk: [k('Sủa Vang', 'Sủa một tiếng: xoá đạn quanh mình, quái gần đó choáng', 'horn', 10), k('Gọi Bầy', 'Gọi ba chú cún con chạy ra cắn quái', 'paw', 15)] },
  { name: 'Trâu Mộng', note: 'Giáp dày nhất, đi chậm. Vỡ giáp thì hồi sớm hơn', hp: 8, ar: 8, en: 140, sp: 5.4, crit: 0.03, love: 'melee', cost: 220, sk: [k('Húc', 'Lao thẳng, bất tử khi lao, hất văng và làm choáng', 'horns', 8), k('Giậm Đất', 'Giậm nứt đất: choáng cả vùng rộng và hồi ba giáp', 'quake', 13)] },
  { name: 'Voi Con', note: 'Quái bị ướt chậm hơn, dính điện đau hơn', hp: 8, ar: 5, en: 190, sp: 5.6, crit: 0.05, love: 'magic', cost: 260, sk: [k('Vòi Rồng', 'Phun nước mạnh theo hướng ngắm, đẩy lùi và xoá đạn', 'wave', 9), k('Mưa Rào', 'Gọi mưa: đồng đội trong mưa hồi năng lượng, quái thì ướt sũng', 'rain', 16)] },
  { name: 'Cọp Rằn', note: 'Càng ít máu càng đánh đau', hp: 6, ar: 6, en: 160, sp: 6.2, crit: 0.08, love: 'gun', cost: 300, sk: [k('Chúa Rừng', 'Nổi cơn thịnh nộ năm giây: bắn nhanh gấp rưỡi, không tốn năng lượng', 'crown', 15), k('Tiếng Gầm', 'Đánh dấu mọi con quái trong phòng: sáu giây tới chúng chịu thêm bốn phần mười sát thương', 'mark', 14)] },
  { name: 'Chuột Nhắt', note: 'Nhỏ xíu: cứ sáu đòn thì có một đòn trượt qua người', hp: 5, ar: 5, en: 170, sp: 6.8, crit: 0.1, love: 'gun', cost: 320, sk: [k('Rải Bẫy', 'Rải bốn cái bẫy gai quanh mình, quái lại gần là nổ gai', 'mark', 11), k('Chui Hang', 'Chui vụt qua chân quái, biến mất hai giây và hồi hai giáp', 'roll', 9)] },
  { name: 'Heo Đất', note: 'Nhặt thêm một phần tư xu', hp: 9, ar: 6, en: 140, sp: 5.6, crit: 0.04, love: 'melee', cost: 340, sk: [k('Lăn Ú', 'Cuộn tròn lăn rất xa, bất tử khi lăn, tông văng cả đám', 'ring', 9), k('Đập Heo', 'Nổ tung một vòng tiền xu, đồng đội đứng gần hồi ba giáp', 'coin', 13)] },
  { name: 'Khỉ Gậy', note: 'Bắn và chém nhanh hơn một phần tám', hp: 6, ar: 6, en: 160, sp: 6.4, crit: 0.07, love: 'melee', cost: 360, sk: [k('Múa Gậy', 'Quay gậy ba giây: đánh mọi con quanh mình và gạt hết đạn, vẫn chạy được', 'sword', 11), k('Mưa Chuối', 'Mười hai quả chuối bay toả ra, nảy tường ba lần', 'bounce', 10)] },
  { name: 'Gà Trống', note: 'Chiêu hồi nhanh hơn một phần bảy', hp: 6, ar: 5, en: 200, sp: 6.1, crit: 0.05, love: 'magic', cost: 380, sk: [k('Bầy Gà', 'Gọi ba chú gà chạy ra mổ quái', 'paw', 14), k('Gáy Sáng', 'Gáy một tiếng: xoá đạn, đốt cháy quái quanh mình, đồng đội gần hồi năng lượng', 'horn', 13)] },
]
export const VARIANT_COST = 160

/** Bùa: chọn một trong ba sau mỗi tầng. Ba lá cùng bộ thì được thưởng thêm. */
export type SetId = 'lua' | 'bong' | 'sung' | 'chieu' | 'ban'
export const SETS: Record<SetId, { name: string; note: string; col: string }> = {
  lua: { name: 'Bộ Nguyên Tố', note: 'Đủ ba lá: quái dính hai thứ khác nhau thì nổ', col: '#ff8a3a' },
  bong: { name: 'Bộ Nhồi Bông', note: 'Đủ ba lá: thêm hai giáp, giáp hồi nhanh hơn nữa', col: '#ff8ab0' },
  sung: { name: 'Bộ Thiện Xạ', note: 'Đủ ba lá: mười phát thì có một phát đau gấp ba', col: '#ffd23a' },
  chieu: { name: 'Bộ Thầy Pháp', note: 'Đủ ba lá: dùng chiêu xong bắn không tốn năng lượng hai giây', col: '#b48aff' },
  ban: { name: 'Bộ Bạn Bè', note: 'Đủ ba lá: vật gọi ra khoẻ gấp rưỡi, đồng đội gần được thêm tốc bắn', col: '#6ae08a' },
}
export interface Charm { name: string; note: string; set: SetId; ico: string }
const c = (name: string, note: string, set: SetId, ico: string): Charm => ({ name, note, set, ico })
export const CHARMS = {
  bong: c('Nhồi Thêm Bông', 'Thêm ba máu tối đa, hồi ba máu', 'bong', 'heart'), giap: c('Áo Mo Cau', 'Thêm hai giáp', 'bong', 'shield'), hoi: c('Chỉ Khâu Nhanh', 'Giáp hồi sớm hơn một giây và nhanh gấp rưỡi', 'bong', 'needle'), gai: c('Bụng Pháo', 'Vỡ giáp thì nổ tung, xoá đạn quanh mình', 'bong', 'nade'), lao: c('Mèo Chín Mạng', 'Mỗi tầng một lần: đòn chí tử chỉ còn một máu', 'bong', 'cat'), hut: c('Kẹo Mạch Nha', 'Hạ quái có một phần mười hai cơ hội hồi một máu', 'bong', 'candy'), chan: c('Dép Lốp', 'Chạy nhanh hơn, lăn né hồi nhanh hơn', 'bong', 'shoe'),
  chay: c('Que Diêm', 'Đòn đánh có cơ hội đốt cháy, miễn nhiễm lửa', 'lua', 'fire'), lanh: c('Cục Đá Lạnh', 'Đòn đánh có cơ hội làm lạnh, miễn nhiễm băng', 'lua', 'ice'), dien: c('Tĩnh Điện', 'Đòn đánh có cơ hội giật sang con bên cạnh', 'lua', 'bolt'), doc: c('Lá Ngón', 'Đòn đánh có cơ hội gây độc, miễn nhiễm độc', 'lua', 'leaf'), dam: c('Bồi Thêm', 'Quái đang cháy, lạnh, độc hay ướt chịu thêm ba phần mười sát thương', 'lua', 'mark'), no: c('Thuốc Nổ Ướt', 'Mọi vụ nổ rộng hơn ba phần mười và đau hơn', 'lua', 'boom'),
  nay: c('Tường Cao Su', 'Đạn nảy tường thêm một lần', 'sung', 'bounce'), xuyen: c('Mũi Nhọn', 'Đạn xuyên thêm một con', 'sung', 'arrow'), nhanh: c('Tay Chai', 'Bắn và chém nhanh hơn một phần sáu', 'sung', 'speed'), chi: c('Mắt Cú', 'Thêm một phần bảy cơ hội chí mạng', 'sung', 'aim'), de: c('Đạn Đẻ Con', 'Trúng quái có cơ hội đẻ ra một viên tự tìm mục tiêu', 'sung', 'split'), doi: c('Đổi Tay', 'Vừa đổi vũ khí thì ba phát đầu đau gấp đôi', 'sung', 'swap'), gong: c('Hít Sâu', 'Gồng nhanh gấp rưỡi, gồng đầy đau hơn', 'sung', 'charge'), chem: c('Vung Rộng', 'Cận chiến rộng hơn, đạn bị chém bật ngược về quái', 'sung', 'sword'),
  cd: c('Trà Đặc', 'Chiêu hồi nhanh hơn một phần tư', 'chieu', 'tea'), hai: c('Hai Lượt', 'Tích được thêm một lượt chiêu', 'chieu', 'two'), ha: c('Đà Thắng', 'Mỗi con quái gục làm chiêu hồi thêm gần một giây', 'chieu', 'skull'), pin: c('Bình To', 'Thêm sáu mươi năng lượng, nhặt được nhiều hơn', 'chieu', 'battery'), tiet: c('Khéo Tay', 'Ba phát thì có một phát không tốn năng lượng', 'chieu', 'drop'), luot: c('Sượt Vai', 'Đạn sượt qua người thì hồi năng lượng và chiêu', 'chieu', 'graze'), manh: c('Bùa Đỏ', 'Chiêu mạnh hơn một nửa', 'chieu', 'star'),
  bup: c('Búp Bê Rơm', 'Một con búp bê bay theo bắn phụ', 'ban', 'doll'), tinh: c('Tình Thân', 'Đứng gần đồng đội thì cả hai đánh đau hơn. Chơi một mình thì tính cả vật gọi ra', 'ban', 'hands'), cuu: c('Hộp Cứu Thương', 'Cứu đồng đội nhanh gấp đôi, cứu xong cả hai được khiên', 'ban', 'medkit'), giau: c('Lợn Đất', 'Nhặt thêm bốn phần mười xu, mua rẻ hơn một phần năm', 'ban', 'coin'), bay: c('Bạn Của Bầy', 'Vật gọi ra ở lại lâu hơn và đánh đau hơn', 'ban', 'paw'), chuoi: c('Hăng Máu', 'Hạ quái liên tiếp thì bắn nhanh dần', 'ban', 'flag'),
} satisfies Record<string, Charm>
export type CharmId = keyof typeof CHARMS
export const CHARM_IDS = Object.keys(CHARMS) as CharmId[]

export const STATUES = [
  { name: 'Tượng Ông Táo', note: 'Dùng chiêu thì toả một vòng lửa', col: '#ff7a3a' },
  { name: 'Tượng Rùa Vàng', note: 'Dùng chiêu thì hồi hai giáp', col: '#ffd23a' },
  { name: 'Tượng Cô Tiên', note: 'Dùng chiêu thì cả đội hồi hai mươi năng lượng', col: '#8ad8ff' },
  { name: 'Tượng Thần Gió', note: 'Dùng chiêu thì thổi bay đạn quanh mình', col: '#a8f0c8' },
  { name: 'Tượng Bà Kho', note: 'Dùng chiêu thì năm giây tới quái rơi gấp đôi xu', col: '#ffb0e0' },
  { name: 'Tượng Ông Bụt', note: 'Gục thì tự đứng dậy một lần', col: '#fff0c0' },
]
/** Vườn nhà: nâng chỉ số nhẹ cho cả đội, mỗi món ba bậc. */
export const GARDEN = [
  { id: 'u0', name: 'Cây Khế', note: 'Mỗi bậc thêm một máu tối đa', ico: 'heart', cost: [60, 160, 360] },
  { id: 'u1', name: 'Giếng Làng', note: 'Mỗi bậc thêm mười lăm năng lượng', ico: 'battery', cost: [50, 130, 300] },
  { id: 'u2', name: 'Chuồng Gà', note: 'Mỗi bậc bắt đầu với thêm mười lăm xu', ico: 'coin', cost: [40, 110, 260] },
  { id: 'u3', name: 'Bếp Lửa', note: 'Mỗi bậc hồi chiêu nhanh hơn một phần hai mươi', ico: 'fire', cost: [70, 180, 380] },
  { id: 'u4', name: 'Ao Sen', note: 'Mỗi bậc thêm một phần năm hạt sen sau chuyến đi', ico: 'leaf', cost: [80, 200, 420] },
]
export const QUESTS = [
  { id: 'q0', name: 'Hạ 300 con quái', n: 300, pay: 60 }, { id: 'q1', name: 'Hạ 10 trùm', n: 10, pay: 100 }, { id: 'q2', name: 'Cứu đồng đội 10 lần', n: 10, pay: 60 }, { id: 'q3', name: 'Ghép 5 món ở lò rèn', n: 5, pay: 80 },
  { id: 'q4', name: 'Tìm ra 5 phòng ẩn', n: 5, pay: 80 }, { id: 'q5', name: 'Chém trả 200 viên đạn', n: 200, pay: 70 }, { id: 'q6', name: 'Qua 8 phòng thử thách', n: 8, pay: 90 }, { id: 'q7', name: 'Hạ trùm không trúng đòn', n: 1, pay: 120 },
]
export const DIFF = { easy: { hp: 0.75, dmg: 0.7, sp: 0.86, n: 0.85, lives: 3, pay: 0.7 }, mid: { hp: 1, dmg: 1, sp: 1, n: 1.1, lives: 2, pay: 1 }, hard: { hp: 1.45, dmg: 1.5, sp: 1.15, n: 1.4, lives: 1, pay: 1.5 }, hell: { hp: 2.1, dmg: 2, sp: 1.32, n: 1.7, lives: 0, pay: 2.2 } }
export type Level = keyof typeof DIFF
/** Số chương và số tầng mỗi chương theo chế độ. */
export const lengthOf = (o: Record<string, string>) => (o.mode === 'rush' ? { ch: 8, st: 1 } : o.mode === 'endless' ? { ch: 999, st: 2 } : o.len === 'full' ? { ch: 5, st: 3 } : { ch: 3, st: 2 })
