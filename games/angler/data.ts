/** Cách cư xử khi bị giật lên bờ. */
export type Mood = 'nhay' | 'can' | 'phun' | 'giat' | 'no' | 'kep' | 'giap'
export interface Species { id: string; name: string; /** Mẫu 3D và độ lệch màu. */ geo: string; hue: number; hp: number; v: number; /** Chiều dài, mét. */ s: number; mood: Mood; /** Sức kéo 0..1. */ pull: number; dmg: number; sea?: 1; rare?: 1 }
const f = (id: string, name: string, geo: string, hue: number, s: number, hp: number, v: number, mood: Mood, pull: number, dmg = 0, x: Partial<Species> = {}): Species => ({ id, name, geo, hue, s, hp, v, mood, pull, dmg, ...x })
export const FISH: Species[] = [
  // Cồn Dừa
  f('linh', 'Cá linh', 'linh', 0, 0.55, 14, 12, 'nhay', 0.1), f('ro', 'Cá rô đồng', 'ro', 0, 0.6, 20, 16, 'nhay', 0.18), f('sac', 'Cá sặc bướm', 'sac', 0, 0.65, 22, 20, 'nhay', 0.2), f('loc', 'Cá lóc', 'loc', 0, 1.05, 44, 38, 'can', 0.42, 8), f('tre', 'Cá trê', 'tre', 0, 1, 40, 34, 'can', 0.38, 9), f('vang', 'Cá chép vàng', 'vang', 0, 0.9, 40, 120, 'nhay', 0.5, 0, { rare: 1 }),
  // Rạn San Hô
  f('mu', 'Cá mú cam', 'ro', -0.16, 1.05, 60, 58, 'can', 0.45, 10), f('noc', 'Cá nóc gai', 'noc', 0, 0.8, 46, 62, 'no', 0.3, 24), f('muc', 'Mực lá', 'muc', 0, 1.1, 50, 66, 'phun', 0.4, 8, { sea: 1 }), f('thu', 'Cá thu', 'thu', 0, 1.4, 70, 74, 'nhay', 0.62), f('cua', 'Cua biển', 'cua', 0, 0.95, 74, 80, 'kep', 0.35, 11, { sea: 1 }), f('duoi', 'Cá đuối vàng', 'duoi', 0, 1.5, 80, 230, 'giat', 0.66, 12, { rare: 1 }),
  // Đầm Sương
  f('bong', 'Cá lóc bông', 'loc', 0.06, 1.5, 120, 120, 'can', 0.62, 14), f('dien', 'Cá trê điện', 'dien', 0, 1.25, 96, 132, 'giat', 0.55, 14), f('luon', 'Lươn khổng lồ', 'luon', 0, 1.9, 110, 140, 'can', 0.6, 13), f('rua', 'Rùa mốc', 'rua', 0, 1.1, 150, 150, 'giap', 0.5, 8), f('oc', 'Ốc nổ', 'oc', 0, 0.8, 80, 128, 'no', 0.28, 30, { sea: 1 }), f('tien', 'Chép ngọc', 'vang', 0.42, 1.1, 90, 420, 'nhay', 0.75, 0, { rare: 1 }),
  // Đảo Núi Lửa
  f('hong', 'Cá hồng lửa', 'ho', -0.02, 1.5, 160, 210, 'phun', 0.62, 13), f('hum', 'Tôm hùm than', 'tom', 0.42, 1.3, 170, 240, 'kep', 0.55, 16, { sea: 1 }), f('noclua', 'Nóc dung nham', 'noc', -0.1, 1.1, 130, 220, 'no', 0.45, 36), f('luonlua', 'Lươn magma', 'luon', -0.08, 2.2, 190, 260, 'can', 0.7, 18), f('mapcon', 'Cá mập con', 'map', 0, 2, 220, 290, 'can', 0.78, 20), f('hoang', 'Cá hồng kim', 'ho', 0.09, 1.5, 180, 800, 'nhay', 0.85, 0, { rare: 1 }),
  // Vịnh Trăng
  f('mapxanh', 'Cá mập xanh', 'map', 0.05, 2.6, 330, 460, 'can', 0.86, 24), f('mucma', 'Mực ma', 'muc', 0.5, 1.8, 260, 430, 'phun', 0.7, 16, { sea: 1 }), f('thubac', 'Cá thu bạc', 'thu', 0.08, 2.1, 280, 420, 'nhay', 0.85), f('duoitrang', 'Cá đuối trăng', 'duoi', 0.45, 2.2, 300, 480, 'giat', 0.8, 20), f('dientim', 'Trê sấm', 'dien', 0.2, 1.7, 280, 450, 'giat', 0.75, 22), f('trang', 'Cá trăng rằm', 'sac', 0.35, 1.6, 260, 1500, 'nhay', 0.95, 0, { rare: 1 }),
]
export const FNO: Record<string, number> = Object.fromEntries(FISH.map((q, i) => [q.id, i]))
export interface Boss { name: string; geo: string; hue: number; s: number; hp: number; dmg: number; bounty: number; spawn: string }
export interface Region { id: string; name: string; tip: string; pool: [string, number][]; quota: number; time: number; cash: number; boss: Boss; seed: number; look: 'dua' | 'san' | 'suong' | 'lua' | 'trang' }
export const REGIONS: Region[] = [
  { id: 'dua', name: 'Cồn Dừa', tip: 'Cá hiền, nước đục. Tập giật cá lên bờ rồi bắn cho trúng.', look: 'dua', seed: 1, quota: 700, time: 420, cash: 0, pool: [['linh', 5], ['ro', 5], ['sac', 4], ['loc', 3], ['tre', 3], ['vang', 0.6]], boss: { name: 'Cụ Tra Dầu', geo: 'tra', hue: 0, s: 7, hp: 900, dmg: 18, bounty: 400, spawn: 'tre' } },
  { id: 'san', name: 'Rạn San Hô', tip: 'Cá nóc phồng lên là sắp nổ. Mực phun mực đen thui.', look: 'san', seed: 4, quota: 2400, time: 330, cash: 500, pool: [['mu', 4], ['noc', 3], ['muc', 3], ['thu', 4], ['cua', 3], ['duoi', 0.7]], boss: { name: 'Mập Sứt Răng', geo: 'map', hue: 0, s: 8, hp: 2200, dmg: 24, bounty: 1100, spawn: 'mu' } },
  { id: 'suong', name: 'Đầm Sương', tip: 'Trê điện giật theo vòng, đứng xa mà bắn. Rùa phải hất lên trời mới thủng mai.', look: 'suong', seed: 7, quota: 8000, time: 340, cash: 1500, pool: [['bong', 4], ['dien', 3], ['luon', 3], ['rua', 3], ['oc', 2.5], ['tien', 0.7]], boss: { name: 'Sấu Đầm Lầy', geo: 'sau', hue: 0, s: 9, hp: 4600, dmg: 28, bounty: 2600, spawn: 'bong' } },
  { id: 'lua', name: 'Đảo Núi Lửa', tip: 'Nước nóng, cá dữ. Nên có súng to trước khi thả câu.', look: 'lua', seed: 11, quota: 17000, time: 350, cash: 3600, pool: [['hong', 4], ['hum', 3], ['noclua', 3], ['luonlua', 3], ['mapcon', 2.5], ['hoang', 0.7]], boss: { name: 'Lươn Tinh', geo: 'luontinh', hue: 0, s: 10, hp: 8800, dmg: 32, bounty: 5200, spawn: 'luonlua' } },
  { id: 'trang', name: 'Vịnh Trăng', tip: 'Con nào cũng to hơn mình. Câu được cá hoá rồng là thành huyền thoại.', look: 'trang', seed: 14, quota: 36000, time: 360, cash: 8000, pool: [['mapxanh', 3], ['mucma', 3], ['thubac', 4], ['duoitrang', 3], ['dientim', 3], ['trang', 0.7]], boss: { name: 'Cá Hoá Rồng', geo: 'rong', hue: 0, s: 11, hp: 16000, dmg: 36, bounty: 12000, spawn: 'mapxanh' } },
]
/** Đồ nghề. 0 là cần câu, còn lại bắn được. lv: mức trong cửa hàng để có. */
export interface Tool { id: string; name: string; gun?: string; dmg: number; rate: number; mag: number; load: number; n: number; spread: number; far: number; zoom?: number; auto?: 1; /** Đánh gần, không có đạn. */ hand?: 1 }
export const TOOLS: Tool[] = [
  { id: 'can', name: 'Cần câu', dmg: 0, rate: 1, mag: 0, load: 0, n: 0, spread: 0, far: 0 },
  { id: 'sung', name: 'Súng ngắn', gun: 'pistol', dmg: 13, rate: 4, mag: 10, load: 1.3, n: 1, spread: 0.012, far: 45 },
  { id: 'hoacai', name: 'Súng hoa cải', gun: 'shotgun', dmg: 13, rate: 1.25, mag: 5, load: 2, n: 8, spread: 0.062, far: 22 },
  { id: 'tieulien', name: 'Tiểu liên', gun: 'smg', dmg: 15, rate: 10, mag: 32, load: 1.9, n: 1, spread: 0.026, far: 38, auto: 1 },
  { id: 'ngam', name: 'Súng ngắm', gun: 'sniper', dmg: 120, rate: 0.95, mag: 5, load: 2.3, n: 1, spread: 0.05, far: 90, zoom: 22 },
  { id: 'lao', name: 'Súng phóng lao', gun: 'dmr', dmg: 70, rate: 0.6, mag: 1, load: 1.5, n: 1, spread: 0.004, far: 34, zoom: 42 },
  { id: 'dao', name: 'Dao phay', dmg: 17, rate: 2.6, mag: 0, load: 0, n: 1, spread: 0, far: 2.3, hand: 1 },
  { id: 'tay', name: 'Tay không', dmg: 6, rate: 2.4, mag: 0, load: 0, n: 1, spread: 0, far: 1.8, hand: 1 },
]
/** Tay không lúc nào cũng có và không chiếm ô. */
export const FIST = 7
/** Cửa hàng. cost: giá từng mức; tool: mua mức một là có đồ nghề. */
export interface Ware { id: string; name: string; what: string; cost: number[]; tool?: number; coop?: 1 }
export const WARES: Ware[] = [
  { id: 'can', name: 'Cần câu', what: 'Mức đầu là cần tre nhỏ, mức sau quay nhanh, dây khó đứt', cost: [25, 110, 420, 1300, 4200], tool: 0 }, { id: 'moi', name: 'Mồi thơm', what: 'Cá cắn nhanh, hay gặp cá hiếm', cost: [70, 320, 1100, 3600] },
  { id: 'hoacai', name: 'Súng hoa cải', what: 'Đứng gần bắn là nát', cost: [320], tool: 2 }, { id: 'lao', name: 'Súng phóng lao', what: 'Đâm thẳng cá dưới nước rồi hất lên bờ', cost: [480], tool: 5 }, { id: 'tieulien', name: 'Tiểu liên', what: 'Bắn liên tục', cost: [1000], tool: 3 }, { id: 'ngam', name: 'Súng ngắm', what: 'Một phát trên không ăn đậm', cost: [1700], tool: 4 },
  { id: 'dan', name: 'Đạn tốt', what: 'Mỗi mức mạnh thêm 35%', cost: [180, 700, 2200, 6500] }, { id: 'min', name: 'Pháo cá', what: 'Ném xuống nước, cả đàn bay lên', cost: [260, 1200] }, { id: 'ao', name: 'Áo phao dày', what: 'Thêm 40 máu mỗi mức', cost: [150, 650, 2400] },
  { id: 'lo', name: 'Than hồng', what: 'Nướng nhanh hơn, lâu cháy hơn', cost: [140, 900], coop: 1 }, { id: 'bep', name: 'Bếp nấu', what: 'Bỏ ba con vào nồi thành món đắt tiền', cost: [450, 2600], coop: 1 },
  { id: 'sung', name: 'Súng ngắn', what: 'Bắn xa, khỏi lại gần cá dữ', cost: [130], tool: 1 }, { id: 'dao', name: 'Dao phay', what: 'Chém gần, mạnh gấp ba tay không', cost: [45], tool: 6 }, { id: 'ba', name: 'Đai đeo', what: 'Thêm một ô đồ nghề, mỗi đảo mở thêm một mức', cost: [200, 800, 2400] },
]
/** Thứ tự bày trong quầy: rẻ và cần trước đứng trước. */
export const SHELF = ['can', 'dao', 'sung', 'moi', 'hoacai', 'ba', 'lao', 'ao', 'dan', 'min', 'tieulien', 'ngam', 'lo', 'bep']
/** Số ô đồ nghề lúc mới lên đảo. */
export const SLOT0 = 4
export const WNO: Record<string, number> = Object.fromEntries(WARES.map((q, i) => [q.id, i]))
/** Món nấu từ ba con: ba con giống nhau, có hải sản, có cá hiếm, hoặc thập cẩm. */
export const DISH = [{ name: 'Cá kho tộ', x: 2.7 }, { name: 'Lẩu thập cẩm', x: 3.1 }, { name: 'Bún nước lèo hải sản', x: 3.5 }, { name: 'Tiệc vua chài', x: 4 }]
export const dishOf = (k: number[]) => (k.some((q) => FISH[q].rare) ? 3 : k.every((q) => q === k[0]) ? 0 : k.some((q) => FISH[q].sea) ? 2 : 1)
/** Nướng: chín vàng từ T1 tới T2 giây, quá T3 là thành than. */
export const GRILL = { t1: 6, t2: 10.5, t3: 16 }
/** Giá tăng dần tới khi chín vàng, để quá lửa thì tụt. */
export const grillX = (t: number, lv: number) => { const a = GRILL.t2 + lv * 2, b = GRILL.t3 + lv * 3; return t < GRILL.t1 ? 1 + 0.9 * (t / GRILL.t1) : t < a ? 1.9 : t < b ? 1.9 - 1.4 * ((t - a) / (b - a)) : 0.35 }
/** Thau cá độ: 15 hốc, 7 đỏ 7 đen 1 xanh lá. */
export const HOLES = 15, PAY = [2, 2, 14], holeCol = (p: number) => (p === 0 ? 2 : p % 2 ? 0 : 1)
export const SPIN = { wait: 4, run: 4.2, show: 1.8 }
/** Sò ốc nhặt trên bãi: giá gốc. */
export const SHELL = [{ name: 'Vỏ sò', v: 4 }, { name: 'Ốc xoắn', v: 6 }, { name: 'Sao biển', v: 9 }], POUCH = 15
/** Đồ nghề của đảo mở dần: đảo 1 chỉ có quầy cá, đảo 2 có thau cá độ, đảo 3 có lò, đảo 4 có bếp. */
export const OPEN = { thau: 1, lo: 2, bep: 3 }, open = (reg: number, k: keyof typeof OPEN) => reg >= OPEN[k]
/** Vật rớt ra khi hạ trùm từng đảo, đem nộp Ông Tư thì được món đồ cho đảo sau. */
export const RELIC = ['Râu Cụ Tra', 'Răng Mập', 'Vảy Sấu', 'Ngọc Lươn'], GIFT = ['Thau cá độ', 'Lò nướng', 'Bếp nấu', 'Đường ra Vịnh Trăng']
export const POT = { cook: 11, stir: 3.2 }
export const CMODE = ['trip', 'free', 'duel'] as const
export type Mode = (typeof CMODE)[number]
export const HPMAX = 100, WALK = 5.4, REACH = 2.1, HOLD = 3
