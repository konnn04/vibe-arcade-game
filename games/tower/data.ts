// Bảng số của Thủ Thành Làng Gióng: tướng, tháp, bẫy, giặc, bảo vật, huy hiệu. Không đụng DOM hay three.

/** Chỉ số cộng dồn từ tài năng, bảo vật, thành thạo. Số là phần trăm cộng thêm (0.2 = +20%) trừ khi ghi khác. */
export interface Mods { dmg: number; rate: number; range: number; hp: number; speed: number; cdr: number; coin: number; tdmg: number; trange: number; trate: number; thp: number; disc: number; trap: number; revive: number; crit: number; regen: number /* máu mỗi giây */; skill: number; ult: number; splash: number; burn: number; wet: number; poison: number; slow: number; xp: number; leech: number }
export const zeroMods = (): Mods => ({ dmg: 0, rate: 0, range: 0, hp: 0, speed: 0, cdr: 0, coin: 0, tdmg: 0, trange: 0, trate: 0, thp: 0, disc: 0, trap: 0, revive: 0, crit: 0, regen: 0, skill: 0, ult: 0, splash: 0, burn: 0, wet: 0, poison: 0, slow: 0, xp: 0, leech: 0 })
export const addMods = (a: Mods, b: Partial<Mods>, k = 1) => { for (const q in b) (a as any)[q] += (b as any)[q] * k; return a }

// ---------------------------------------------------------------- Giặc
export type Tag = 'fly' | 'stealth' | 'armor' | 'shield' | 'healer' | 'swarm' | 'tunnel' | 'siege' | 'fast' | 'fireproof' | 'water' | 'split' | 'boss'
export const TAG_NAME: Record<Tag, string> = { fly: 'Bay', stealth: 'Tàng hình', armor: 'Giáp dày', shield: 'Khiên chắn', healer: 'Tự chữa lành', swarm: 'Bầy đàn', tunnel: 'Đào đất', siege: 'Phá tháp', fast: 'Chạy nhanh', fireproof: 'Kỵ lửa', water: 'Ở nước', split: 'Tách đôi', boss: 'Chúa trùm' }
export const TAG_TIP: Record<Tag, string> = { fly: 'Cần Nỏ, Ong hoặc Đèn Trời', stealth: 'Cần Đèn Trời, Trống Đồng hoặc Thợ Săn soi ra', armor: 'Dùng xuyên giáp, sét, dầu sôi', shield: 'Đá tảng và gương đồng phá khiên nhanh', healer: 'Hạ trước, hoặc cho ong đốt', swarm: 'Đánh lan: đá, lửa, sét', tunnel: 'Rễ đa và trống ép chúng ngoi lên', siege: 'Chặn lại và hạ sớm kẻo mất tháp', fast: 'Làm chậm bằng nước, dầu, rào', fireproof: 'Đừng dùng lửa', water: 'Nước không làm chậm được', split: 'Chết thì đẻ ra hai con nhỏ', boss: 'Né vùng đỏ, chia nhau phá trụ' }
export interface Foe { name: string; hp: number; spd: number; armor?: number; shield?: number; tags: Tag[]; threat: number; dmg: number; lives: number; size: number; col: string; fly?: number }
export const FOES: Foe[] = [
  { name: 'Tiểu Yêu', hp: 70, spd: 1.7, tags: [], threat: 1, dmg: 6, lives: 1, size: 0.9, col: '#7ac24a' },
  { name: 'Dế Quỷ', hp: 32, spd: 2.2, tags: ['swarm'], threat: 0.45, dmg: 3, lives: 1, size: 0.6, col: '#c8a040' },
  { name: 'Lâu La Hắc Phong', hp: 160, spd: 1.35, tags: [], threat: 2, dmg: 10, lives: 1, size: 1.05, col: '#8a4a9a' },
  { name: 'Cáo Tinh', hp: 110, spd: 3.1, tags: ['fast'], threat: 2, dmg: 7, lives: 1, size: 0.95, col: '#e8803a' },
  { name: 'Cua Giáp Sắt', hp: 300, spd: 1.05, armor: 0.65, tags: ['armor'], threat: 4, dmg: 14, lives: 2, size: 1.15, col: '#8a96a8' },
  { name: 'Lính Khiên Mây', hp: 180, spd: 1.2, shield: 220, tags: ['shield'], threat: 4, dmg: 12, lives: 2, size: 1.1, col: '#b89050' },
  { name: 'Thầy Mo Ngải', hp: 170, spd: 1.2, tags: ['healer'], threat: 4, dmg: 6, lives: 1, size: 1, col: '#3ac8a0' },
  { name: 'Dơi Quỷ', hp: 80, spd: 2.1, tags: ['fly'], threat: 2, dmg: 5, lives: 1, size: 0.85, col: '#6a50b0', fly: 2.4 },
  { name: 'Quạ Sắt', hp: 260, spd: 1.5, armor: 0.45, tags: ['fly', 'armor'], threat: 5, dmg: 10, lives: 2, size: 1.15, col: '#46506a', fly: 2.8 },
  { name: 'Ma Trơi', hp: 130, spd: 1.8, tags: ['stealth'], threat: 3, dmg: 9, lives: 1, size: 0.9, col: '#8ae8ff' },
  { name: 'Chuột Chũi Tinh', hp: 200, spd: 1.6, tags: ['tunnel'], threat: 3.5, dmg: 9, lives: 1, size: 1, col: '#9a7058' },
  { name: 'Voi Quỷ Phá Thành', hp: 700, spd: 0.85, armor: 0.3, tags: ['siege', 'armor'], threat: 9, dmg: 30, lives: 4, size: 1.6, col: '#a05a50' },
  { name: 'Trâu Điên', hp: 420, spd: 2, tags: ['fast'], threat: 6, dmg: 22, lives: 3, size: 1.35, col: '#5a4a50' },
  { name: 'Nấm Yêu', hp: 240, spd: 1.15, tags: ['split'], threat: 4, dmg: 9, lives: 2, size: 1.15, col: '#d85a8a' },
  { name: 'Ma Da', hp: 220, spd: 1.5, tags: ['water'], threat: 4.5, dmg: 12, lives: 2, size: 1, col: '#3a8ab0' },
  { name: 'Quỷ Lửa', hp: 320, spd: 1.45, tags: ['fireproof'], threat: 4.5, dmg: 16, lives: 2, size: 1.15, col: '#e8482a' },
]
export const F_IMP = 0, F_SPLIT = 13

/** Boss: máu gốc (chưa nhân theo người), chiêu báo trước. */
export interface Boss { name: string; title: string; hp: number; spd: number; armor: number; size: number; col: string; fly?: number; moves: ('slam' | 'charge' | 'leap' | 'wave' | 'summon' | 'rocks' | 'pillars' | 'clones' | 'roots' | 'fire')[]; tip: string; adds: number }
export const BOSSES: Boss[] = [
  { name: 'Trâu Thần Nổi Điên', title: 'Sừng húc đổ cổng làng', hp: 2600, spd: 0.62, armor: 0.2, size: 2.4, col: '#6a4a40', moves: ['charge', 'slam', 'charge', 'summon'], tip: 'Thấy vệt đỏ thì chạy ngang ra', adds: 3 },
  { name: 'Hổ Tinh Rừng Già', title: 'Chúa sơn lâm thành yêu', hp: 4200, spd: 0.7, armor: 0.15, size: 2.5, col: '#e89030', moves: ['leap', 'slam', 'summon', 'leap', 'pillars'], tip: 'Vòng đỏ là chỗ nó vồ. Đứng vào các bệ sáng để phá bùa hộ thân', adds: 3 },
  { name: 'Thuồng Luồng', title: 'Quẫy đuôi dâng nước', hp: 5200, spd: 0.6, armor: 0.25, size: 2.6, col: '#1f8a72', moves: ['wave', 'slam', 'summon', 'wave'], tip: 'Sóng quét cả dải đất, tránh sang chỗ cao', adds: 1 },
  { name: 'Ngư Tinh', title: 'Cá thần nuốt thuyền', hp: 7800, spd: 0.55, armor: 0.3, size: 3.1, col: '#3a6ab8', moves: ['wave', 'pillars', 'leap', 'summon', 'wave'], tip: 'Chia nhau đứng lên bệ sáng cùng lúc để vỡ màng nước', adds: 14 },
  { name: 'Mộc Tinh', title: 'Cây đa ngàn năm thành quỷ', hp: 8200, spd: 0.45, armor: 0.35, size: 3, col: '#5a7a30', moves: ['roots', 'summon', 'slam', 'roots'], tip: 'Rễ trồi dưới chân: đừng đứng yên', adds: 13 },
  { name: 'Chằn Tinh', title: 'Trăn yêu phun lửa', hp: 11000, spd: 0.55, armor: 0.3, size: 3, col: '#4a9a3a', moves: ['fire', 'charge', 'pillars', 'summon', 'fire'], tip: 'Tránh đường lửa, rồi chia nhau phá bùa', adds: 1 },
  { name: 'Đại Bàng Tinh', title: 'Cánh che kín trời', hp: 8600, spd: 0.55, armor: 0.1, size: 3, col: '#8a6030', fly: 3, moves: ['rocks', 'summon', 'leap', 'rocks'], tip: 'Nó bay: cần nỏ và cung. Tránh bóng đá rơi', adds: 7 },
  { name: 'Hồ Tinh Chín Đuôi', title: 'Bóng nào là thật', hp: 13000, spd: 0.65, armor: 0.2, size: 2.8, col: '#f0e8ff', moves: ['clones', 'leap', 'fire', 'pillars', 'clones'], tip: 'Nó hoá nhiều bóng: chia nhau đánh, bóng thật có đuôi sáng', adds: 9 },
  { name: 'Tướng Quỷ Đầu Sắt', title: 'Đầu đàn giặc Hắc Phong', hp: 13500, spd: 0.55, armor: 0.55, size: 2.8, col: '#7a4a58', moves: ['charge', 'summon', 'slam', 'pillars', 'rocks'], tip: 'Giáp rất dày: xuyên giáp, sét, dầu sôi', adds: 4 },
  { name: 'Ma Vương Hắc Phong', title: 'Chúa tể gió đen', hp: 22000, spd: 0.42, armor: 0.3, size: 3.4, col: '#3a2a58', moves: ['fire', 'pillars', 'clones', 'wave', 'summon', 'rocks', 'charge'], tip: 'Mang cơm cho Gióng, gọi ngựa sắt!', adds: 11 },
]

// ---------------------------------------------------------------- Tháp
export type Elem = 'arrow' | 'stone' | 'water' | 'shock' | 'oil' | 'fire' | 'poison' | 'magic' | 'blade'
/** Sửa đổi của một nhánh; các số thay thế hoặc nhân lên số gốc. */
export interface Branch { name: string; note: string; col: string; dmg?: number; rate?: number; range?: number; splash?: number; shots?: number; pierce?: boolean; detect?: boolean; air?: boolean; stun?: number; freeze?: number; knock?: number; chain?: number; slow?: number; burn?: number; melt?: number; ground?: number; buff?: number; haste?: number; income?: number; heal?: number; men?: number; mhp?: number; bow?: boolean; strip?: number; root?: number; venom?: number }
export interface Tower { key: string; name: string; note: string; cost: number; dmg: number; rate: number; range: number; elem: Elem; air: boolean; splash: number; col: string; a: Branch; b: Branch; hp: number }
export const TOWERS: Tower[] = [
  { key: 'no', name: 'Nỏ Thần', note: 'Bắn nhanh một mục tiêu, trúng cả giặc bay', cost: 90, dmg: 24, rate: 1.3, range: 6, elem: 'arrow', air: true, splash: 0, col: '#d8a040', hp: 260,
    a: { name: 'Liên Châu', note: 'Mỗi lượt bắn ba mũi tên', col: '#ffd23a', shots: 3, dmg: 0.82 },
    b: { name: 'Xuyên Giáp', note: 'Tầm xa, xuyên giáp, soi được giặc tàng hình', col: '#c0d0e8', pierce: true, detect: true, range: 1.45, dmg: 2.6, rate: 0.6 } },
  { key: 'da', name: 'Máy Bắn Đá', note: 'Đá rơi đánh lan, không với tới giặc bay', cost: 130, dmg: 40, rate: 0.5, range: 6.2, elem: 'stone', air: false, splash: 1.7, col: '#9aa0a8', hp: 320,
    a: { name: 'Đá Tảng', note: 'Đá to làm choáng, đập vỡ khiên và băng', col: '#c8c0b0', dmg: 1.7, rate: 0.85, splash: 1.15, stun: 0.9 },
    b: { name: 'Hoả Thạch', note: 'Đá lửa đốt cháy, châm bùng vũng dầu', col: '#ff7a2a', burn: 22, splash: 1.3, rate: 1.05 } },
  { key: 'nuoc', name: 'Chum Nước', note: 'Tạt nước: giặc ướt đi chậm, sét đánh đau gấp bội', cost: 80, dmg: 8, rate: 1.1, range: 4.6, elem: 'water', air: false, splash: 1.5, col: '#3aa8e0', hp: 260,
    a: { name: 'Băng Giá', note: 'Thỉnh thoảng đóng băng cả đám', col: '#bff0ff', freeze: 1.4, slow: 0.45 },
    b: { name: 'Sóng Thần', note: 'Sóng đẩy lùi giặc về phía cửa rừng', col: '#2a70d0', knock: 1.7, dmg: 2.6, splash: 1.3, rate: 0.75 } },
  { key: 'set', name: 'Cột Sấm', note: 'Sét lan giữa các giặc, đánh giặc ướt cực mạnh', cost: 150, dmg: 36, rate: 0.75, range: 5.4, elem: 'shock', air: true, splash: 0, col: '#b47aff', hp: 260,
    a: { name: 'Sấm Dây Chuyền', note: 'Sét nhảy qua rất nhiều giặc', col: '#d8b0ff', chain: 7, rate: 1.2 },
    b: { name: 'Thiên Lôi', note: 'Một tia cực mạnh, giật choáng cả chúa trùm', col: '#ffe95a', dmg: 3.6, rate: 0.55, stun: 0.6, range: 1.15 } },
  { key: 'dau', name: 'Lò Dầu', note: 'Hắt dầu: giặc trơn chậm, gặp lửa thì bùng cháy', cost: 85, dmg: 6, rate: 0.7, range: 4.8, elem: 'oil', air: false, splash: 1.8, col: '#6a5030', hp: 260,
    a: { name: 'Nhựa Đặc', note: 'Dính chân, chậm hẳn', col: '#3a2a18', slow: 0.62, splash: 1.25 },
    b: { name: 'Dầu Sôi', note: 'Gây bỏng và làm chảy giáp', col: '#e0a020', dmg: 4, melt: 0.4, rate: 1.1 } },
  { key: 'duoc', name: 'Đuốc Thiêng', note: 'Phun lửa gần, đốt cháy cả đám', cost: 120, dmg: 16, rate: 2, range: 3.8, elem: 'fire', air: false, splash: 1.3, col: '#ff6a2a', hp: 280,
    a: { name: 'Hoả Long', note: 'Rồng lửa vươn xa, với tới giặc bay', col: '#ff3a3a', range: 1.55, dmg: 1.6, air: true },
    b: { name: 'Than Hồng', note: 'Để lại bãi than cháy trên đường', col: '#ffb02a', ground: 26, burn: 12 } },
  { key: 'trong', name: 'Trống Trận', note: 'Tiếng trống giục tháp và tướng quanh đó đánh nhanh hơn', cost: 140, dmg: 0, rate: 0, range: 4.6, elem: 'magic', air: false, splash: 0, col: '#d8402a', hp: 340,
    a: { name: 'Trống Đồng', note: 'Tăng sát thương và soi giặc tàng hình', col: '#c88a2a', buff: 0.3, haste: 0.2, detect: true },
    b: { name: 'Trống Giục', note: 'Đánh rất nhanh, hạ giặc trong vùng được thêm xu', col: '#ff5a5a', haste: 0.45, income: 0.35 } },
  { key: 'ong', name: 'Tổ Ong Vò', note: 'Ong đốt độc: chặn hồi máu, chui qua khiên', cost: 110, dmg: 11.5, rate: 1.4, range: 5, elem: 'poison', air: true, splash: 0, col: '#f0c020', hp: 240,
    a: { name: 'Ong Bắp Cày', note: 'Nọc cực độc, khắc giặc to và thầy mo', col: '#e06a10', venom: 3, dmg: 1.5 },
    b: { name: 'Đàn Ong Dữ', note: 'Đốt năm giặc cùng lúc', col: '#ffe040', shots: 5, dmg: 0.9 } },
  { key: 'linh', name: 'Sân Đinh', note: 'Trai làng ra đứng chặn đường', cost: 120, dmg: 15, rate: 1, range: 3.6, elem: 'blade', air: false, splash: 0, col: '#4aa050', hp: 380,
    a: { name: 'Đô Vật Làng', note: 'Ba chàng to khoẻ, chặn được cả voi', col: '#c85a30', men: 3, mhp: 2.8, dmg: 1.6 },
    b: { name: 'Du Kích Cung', note: 'Bốn tay cung vừa chặn vừa bắn xa', col: '#2a8a60', men: 4, bow: true, range: 1.35, dmg: 1.2 } },
  { key: 'den', name: 'Đèn Trời', note: 'Soi giặc ẩn, đánh dấu cho giặc nhận thêm sát thương', cost: 100, dmg: 14, rate: 0.9, range: 5.6, elem: 'magic', air: true, splash: 0, col: '#ffb060', hp: 240,
    a: { name: 'Hoa Đăng', note: 'Nổ trên trời, hạ cả bầy giặc bay', col: '#ff7090', splash: 2.2, dmg: 2.6 },
    b: { name: 'Gương Đồng', note: 'Tia sáng xé khiên và giáp', col: '#ffe890', strip: 90, pierce: true, rate: 1.7 } },
  { key: 'da2', name: 'Gốc Đa', note: 'Rễ quấn chân và lôi giặc đào đất lên', cost: 135, dmg: 10, rate: 0.35, range: 4.4, elem: 'magic', air: false, splash: 1.6, col: '#4a7a3a', hp: 420,
    a: { name: 'Rễ Trói', note: 'Trói lâu hơn, rộng hơn', col: '#7ab85a', root: 2.6, splash: 1.5, rate: 1.1 },
    b: { name: 'Rễ Gai', note: 'Rễ đâm sát thương lớn', col: '#a0602a', dmg: 8, root: 1 } },
  { key: 'thoc', name: 'Kho Thóc', note: 'Cuối mỗi đợt nộp xu cho chủ', cost: 160, dmg: 0, rate: 0, range: 3.5, elem: 'magic', air: false, splash: 0, col: '#e8c050', hp: 300,
    a: { name: 'Chợ Làng', note: 'Thu nhiều xu và chia bớt cho cả đội', col: '#ffd84a', income: 2 },
    b: { name: 'Bếp Cơm', note: 'Hồi máu và hồi chiêu cho tướng đứng gần', col: '#ff9a5a', heal: 14 } },
]
export const T_DRUM = 6, T_HIVE = 7, T_MEN = 8, T_LANTERN = 9, T_ROOT = 10, T_BARN = 11
/** Cấp 1..3 là gốc, 4 là chọn nhánh, 5 là tối thượng của nhánh. */
export const LV_DMG = [0, 1, 1.7, 2.6, 3.8, 5.5]
export const upCost = (t: number, lv: number) => Math.round((TOWERS[t].cost * [0, 0.8, 1.2, 1.9, 2.6][lv]) / 5) * 5
export const TARGETS = ['Đầu hàng', 'Máu dày', 'Gần nhất', 'Nguy hiểm']

export interface Trap { key: string; name: string; note: string; cost: number; charges: number; col: string }
export const TRAPS: Trap[] = [
  { key: 'chong', name: 'Hố Chông', note: 'Đâm giặc đi qua, dùng được nhiều lần', cost: 45, charges: 22, col: '#c8a850' },
  { key: 'rao', name: 'Rào Tre', note: 'Chặn đường, giặc phải phá mới đi được', cost: 50, charges: 1, col: '#7ab84a' },
  { key: 'vungdau', name: 'Vũng Dầu', note: 'Giặc dẫm vào thì dính dầu, chờ lửa', cost: 35, charges: 30, col: '#5a4020' },
  { key: 'phao', name: 'Pháo Nổ', note: 'Nổ to một lần, choáng cả đám', cost: 60, charges: 1, col: '#e8302a' },
  { key: 'bay', name: 'Bẫy Sập', note: 'Nuốt chửng giặc nhỏ và vừa, vài lần thì đầy', cost: 70, charges: 4, col: '#8a5a34' },
]

export const COMBOS = { shock: 'Điện giật!', blaze: 'Bùng cháy!', shatter: 'Vỡ băng!', steam: 'Bốc hơi', pin: 'Trói rồi giã!' }
export type Combo = keyof typeof COMBOS

// ---------------------------------------------------------------- Tướng
export interface Skill { name: string; note: string; cd: number; ico: string }
export interface Talent { name: string; note: string; m: Partial<Mods> }
export interface HeroDef { name: string; role: string; note: string; col: string; hp: number; spd: number; dmg: number; rate: number; range: number; elem: Elem; air: boolean; splash: number; sk: [Skill, Skill, Skill]; t4: [Talent, Talent]; t8: [Talent, Talent] }
const T = (name: string, note: string, m: Partial<Mods>): Talent => ({ name, note, m })
export const HEROES: HeroDef[] = [
  { name: 'Tráng Sĩ', role: 'Đỡ đòn', note: 'Trâu bò, đứng chặn giữa đường', col: '#c8402a', hp: 340, spd: 5.4, dmg: 24, rate: 1.4, range: 2.2, elem: 'blade', air: false, splash: 1.2,
    sk: [{ name: 'Quét Gậy Tre', note: 'Quật cả vòng, hất lùi và làm choáng', cd: 9, ico: 'sweep' }, { name: 'Hò Xung Trận', note: 'Kéo giặc về phía mình và giảm sát thương nhận', cd: 16, ico: 'shout' }, { name: 'Nhổ Bụi Tre Làng', note: 'Vung cả bụi tre quét liên hồi', cd: 60, ico: 'bamboo' }],
    t4: [T('Da Đồng', 'Thêm 35% máu, tự hồi máu', { hp: 0.35, regen: 4 }), T('Gậy Sắt', 'Đánh mạnh hơn 30%, lan rộng hơn', { dmg: 0.3, splash: 0.4 })],
    t8: [T('Chân Trụ', 'Hồi chiêu nhanh hơn 25%', { cdr: 0.25 }), T('Sức Trăm Người', 'Chiêu cuối mạnh hơn 50%', { ult: 0.5 })] },
  { name: 'Cung Thủ', role: 'Xạ thủ', note: 'Bắn xa, trúng cả giặc bay', col: '#2a8a50', hp: 190, spd: 5.8, dmg: 22, rate: 1.7, range: 7, elem: 'arrow', air: true, splash: 0,
    sk: [{ name: 'Mưa Tên', note: 'Trút tên xuống đám đông nhất gần đó', cd: 10, ico: 'volley' }, { name: 'Tên Lửa', note: 'Ba mũi tên lửa đốt cháy, châm dầu', cd: 12, ico: 'flame' }, { name: 'Vạn Tiễn', note: 'Bắn mọi giặc trên bản đồ ba lượt', cd: 70, ico: 'sky' }],
    t4: [T('Mắt Ưng', 'Tầm bắn thêm 25%, chí mạng 15%', { range: 0.25, crit: 0.15 }), T('Tay Nhanh', 'Bắn nhanh hơn 35%', { rate: 0.35 })],
    t8: [T('Tên Tẩm Độc', 'Mũi tên gây độc', { poison: 14 }), T('Đài Cao', 'Tháp của bạn bắn xa thêm 15%', { trange: 0.15 })] },
  { name: 'Thợ Rèn', role: 'Thợ xây', note: 'Xây rẻ, sửa nhanh, tháp mạnh', col: '#d87a20', hp: 260, spd: 5.2, dmg: 30, rate: 1, range: 2.1, elem: 'stone', air: false, splash: 0.9,
    sk: [{ name: 'Đe Rèn', note: 'Dựng nỏ máy tạm thời ngay chỗ đứng', cd: 18, ico: 'turret' }, { name: 'Gõ Búa', note: 'Sửa đầy và giục các tháp quanh mình', cd: 16, ico: 'hammer' }, { name: 'Lò Đúc Thần', note: 'Mọi tháp của cả đội bắn gấp đôi', cd: 80, ico: 'forge' }],
    t4: [T('Tay Nghề', 'Xây và nâng tháp rẻ hơn 15%', { disc: 0.15 }), T('Sắt Tốt', 'Tháp của bạn mạnh hơn 20%', { tdmg: 0.2 })],
    t8: [T('Móng Đá', 'Tháp của bạn dày gấp đôi', { thp: 1 }), T('Dây Cót', 'Tháp của bạn bắn nhanh hơn 20%', { trate: 0.2 })] },
  { name: 'Thầy Pháp', role: 'Pháp sư', note: 'Gọi mưa làm sấm, mở màn combo', col: '#5a4ac8', hp: 180, spd: 5.3, dmg: 26, rate: 1, range: 5.5, elem: 'magic', air: true, splash: 0.8,
    sk: [{ name: 'Gọi Mưa', note: 'Mưa làm ướt và chậm cả vùng', cd: 11, ico: 'rain' }, { name: 'Giáng Sét', note: 'Sét đánh chuỗi, cực đau lên giặc ướt', cd: 10, ico: 'bolt' }, { name: 'Sơn Tinh Dâng Núi', note: 'Núi trồi lên giữa đám giặc, đánh choáng', cd: 70, ico: 'mount' }],
    t4: [T('Mưa Dầm', 'Đánh thường cũng làm ướt', { wet: 1 }), T('Bùa Lửa', 'Đánh thường đốt cháy', { burn: 16 })],
    t8: [T('Thiên Văn', 'Hồi chiêu nhanh hơn 25%', { cdr: 0.25 }), T('Pháp Lực', 'Chiêu mạnh hơn 40%', { skill: 0.4, ult: 0.2 })] },
  { name: 'Thợ Săn', role: 'Đặt bẫy', note: 'Bẫy rẻ mà bền, soi được giặc ẩn', col: '#7a6a30', hp: 220, spd: 6.3, dmg: 20, rate: 1.5, range: 4.5, elem: 'blade', air: true, splash: 0,
    sk: [{ name: 'Quăng Lưới', note: 'Trói chặt cả đám, kéo giặc bay xuống', cd: 12, ico: 'net' }, { name: 'Chó Săn', note: 'Gọi chó săn cắn giặc và đánh hơi giặc ẩn', cd: 20, ico: 'dog' }, { name: 'Thiên La Địa Võng', note: 'Rải pháo nổ khắp các đường', cd: 75, ico: 'mines' }],
    t4: [T('Bẫy Kép', 'Bẫy có thêm 60% lượt, rẻ hơn', { trap: 0.6 }), T('Dao Găm', 'Đánh mạnh hơn 35%, chí mạng 20%', { dmg: 0.35, crit: 0.2 })],
    t8: [T('Chân Gió', 'Chạy nhanh hơn 20%, hồi chiêu nhanh hơn', { speed: 0.2, cdr: 0.15 }), T('Tiền Thưởng', 'Nhận thêm 20% xu', { coin: 0.2 })] },
  { name: 'Bà Lang', role: 'Chữa thương', note: 'Giữ cả đội sống, cứu người cực nhanh', col: '#2aa8a0', hp: 210, spd: 5.6, dmg: 22, rate: 1.2, range: 5, elem: 'poison', air: true, splash: 0,
    sk: [{ name: 'Lá Thuốc Nam', note: 'Hồi máu cho đồng đội và tháp quanh mình', cd: 9, ico: 'leaf' }, { name: 'Khói Ngải', note: 'Làn khói độc làm chậm, chặn giặc hồi máu', cd: 13, ico: 'smoke' }, { name: 'Tiên Đan', note: 'Cả đội đầy máu, người gục đứng dậy, bất tử chốc lát', cd: 75, ico: 'pill' }],
    t4: [T('Y Đức', 'Cứu người nhanh gấp đôi, tự hồi máu', { revive: 1, regen: 5 }), T('Thuốc Độc', 'Đánh thường gây độc nặng', { poison: 22 })],
    t8: [T('Bài Thuốc Quý', 'Chiêu mạnh hơn 50%', { skill: 0.5 }), T('Phúc Lộc', 'Cả xu lẫn kinh nghiệm thêm 20%', { coin: 0.2, xp: 0.2 })] },
  { name: 'Tiều Phu', role: 'Phá giáp', note: 'Rìu chém nát giáp sắt, khắc voi', col: '#8a4a28', hp: 290, spd: 5.5, dmg: 48, rate: 0.85, range: 2.4, elem: 'blade', air: false, splash: 0.7,
    sk: [{ name: 'Bổ Củi', note: 'Một rìu trời giáng, phá giáp và khiên', cd: 8, ico: 'axe' }, { name: 'Ném Rìu', note: 'Rìu xoay bay đi rồi quay về', cd: 11, ico: 'boomer' }, { name: 'Đại Phong Phủ', note: 'Hoá lốc rìu quay, không ai cản nổi', cd: 65, ico: 'storm' }],
    t4: [T('Rìu Bén', 'Chí mạng 30%', { crit: 0.3 }), T('Gân Cốt', 'Thêm 30% máu, hút máu khi đánh', { hp: 0.3, leech: 0.08 })],
    t8: [T('Giận Dữ', 'Đánh nhanh hơn 30%', { rate: 0.3 }), T('Đốn Củi Thuê', 'Nhận thêm 25% xu', { coin: 0.25 })] },
  { name: 'Đô Vật', role: 'Khống chế', note: 'Vật, quăng và đẩy lùi giặc', col: '#d03a78', hp: 320, spd: 5.7, dmg: 26, rate: 1.2, range: 2, elem: 'stone', air: false, splash: 0.8,
    sk: [{ name: 'Quăng Giặc', note: 'Túm giặc to nhất ném ngược về sau', cd: 9, ico: 'throw' }, { name: 'Húc Đầu', note: 'Lao tới, hất tung mọi thứ trên đường', cd: 10, ico: 'dash' }, { name: 'Địa Chấn Hội Vật', note: 'Dậm chân, choáng mọi giặc quanh một vùng rộng', cd: 65, ico: 'quake' }],
    t4: [T('Keo Vật', 'Đánh làm chậm giặc', { slow: 0.35 }), T('Lực Điền', 'Thêm 30% máu và sát thương', { hp: 0.3, dmg: 0.2 })],
    t8: [T('Trống Hội', 'Hồi chiêu nhanh hơn 25%', { cdr: 0.25 }), T('Vô Địch Làng', 'Chiêu cuối mạnh hơn 60%', { ult: 0.6 })] },
]
export const MAXLV = 10
export const xpNeed = (lv: number) => 40 + lv * 30

// ---------------------------------------------------------------- Bảo vật giữa các đợt
export interface Relic { name: string; note: string; m: Partial<Mods>; max: number; rare?: boolean }
export const RELICS: Record<string, Relic> = {
  trau: { name: 'Sừng Trâu Vàng', note: 'Tướng đánh mạnh hơn 18%', m: { dmg: 0.18 }, max: 3 },
  no: { name: 'Lẫy Nỏ Kim Quy', note: 'Tháp của bạn mạnh hơn 12%', m: { tdmg: 0.12 }, max: 4 },
  trong: { name: 'Dùi Trống Cái', note: 'Tháp của bạn bắn nhanh hơn 10%', m: { trate: 0.1 }, max: 3 },
  ong: { name: 'Ống Nhòm Tre', note: 'Tháp của bạn bắn xa hơn 8%', m: { trange: 0.08 }, max: 3 },
  quat: { name: 'Quạt Mo', note: 'Chạy nhanh hơn 12%', m: { speed: 0.12 }, max: 2 },
  com: { name: 'Nắm Cơm Nếp', note: 'Thêm 25% máu, tự hồi', m: { hp: 0.25, regen: 2 }, max: 3 },
  cau: { name: 'Trầu Cau', note: 'Hồi chiêu nhanh hơn 12%', m: { cdr: 0.12 }, max: 3 },
  xu: { name: 'Đồng Xu May', note: 'Nhận thêm 12% xu', m: { coin: 0.12 }, max: 3 },
  tho: { name: 'Thước Thợ Cả', note: 'Xây và nâng rẻ hơn 8%', m: { disc: 0.08 }, max: 3 },
  da: { name: 'Bùa Đá Núi', note: 'Tháp của bạn thêm 40% độ bền', m: { thp: 0.4 }, max: 2 },
  chong: { name: 'Bó Chông Nhọn', note: 'Bẫy thêm 30% lượt', m: { trap: 0.3 }, max: 3 },
  lua: { name: 'Hỏa Hổ', note: 'Đòn của tướng đốt cháy', m: { burn: 12 }, max: 2 },
  nuoc: { name: 'Gáo Dừa Thần', note: 'Đòn của tướng làm ướt', m: { wet: 1 }, max: 1 },
  noc: { name: 'Nọc Rắn', note: 'Đòn của tướng gây độc', m: { poison: 10 }, max: 2 },
  ngoc: { name: 'Ngọc Thạch Sanh', note: 'Chiêu cuối mạnh hơn 30%', m: { ult: 0.3 }, max: 2, rare: true },
  guom: { name: 'Gươm Thuận Thiên', note: 'Chí mạng 15%, hút máu 5%', m: { crit: 0.15, leech: 0.05 }, max: 2, rare: true },
  sach: { name: 'Sách Ước', note: 'Kinh nghiệm thêm 30%', m: { xp: 0.3 }, max: 2 },
}
export const RELIC_IDS = Object.keys(RELICS)

// ---------------------------------------------------------------- Huy hiệu
export const FEATS = {
  first: ['Giữ Được Làng', 'Thắng trận đầu tiên'], clean: ['Không Sợi Lông Rụng', 'Thắng mà làng không mất máu nào'], brave: ['Chẳng Ai Gục', 'Thắng mà không tướng nào gục'], combo: ['Thầy Phối Hợp', 'Gây 100 lần combo trong một trận'],
  builder: ['Phó Cả', 'Nâng một tháp lên cấp 5'], rich: ['Phú Hộ', 'Có 1000 xu trong túi'], saver: ['Lá Lành Đùm Lá Rách', 'Tặng xu cho đồng đội'], medic: ['Lương Y', 'Cứu đồng đội 5 lần trong một trận'],
  boss: ['Diệt Trùm', 'Hạ một chúa trùm'], iron: ['Ngựa Sắt Phun Lửa', 'Gọi được Thánh Gióng ra trận'], hard: ['Gan Cóc Tía', 'Thắng một màn ở độ Khó'], endless: ['Bền Như Đê', 'Qua đợt 20 chế độ Vô tận'],
  daily: ['Đi Làm Đều', 'Qua đợt 10 thử thách hôm nay'], versus: ['Hơn Một Con Gà', 'Thắng trận đối đầu'], level: ['Lên Tiên', 'Một tướng đạt cấp 10'], slayer: ['Quét Sạch', 'Một người hạ 250 giặc trong một trận'],
} as const
export type Feat = keyof typeof FEATS
export const CALLS = ['Cứu với!', 'Qua đường này!', 'Để tôi lo!', 'Góp xu nào!']
/** Cấp thành thạo từ điểm tích luỹ. */
export const masteryOf = (xp: number) => Math.min(10, Math.floor(Math.sqrt((xp || 0) / 120)))
export const masteryMods = (lv: number): Partial<Mods> => ({ dmg: lv * 0.02, hp: lv * 0.02, tdmg: lv * 0.01, cdr: lv >= 5 ? 0.05 : 0, coin: lv >= 8 ? 0.05 : 0 })
