/** Tướng, đồ, bản đồ. Toạ độ: x từ làng Đoài (trái) sang làng Đông (phải), y từ trên xuống. */
export const TEAM = ['#2f8cff', '#ff5a3c'], TEAM_NAME = ['Làng Đoài', 'Làng Đông']
export type Aim = 'dir' | 'point' | 'self'
export interface Skill { name: string; note: string; ico: string; aim: Aim; range: number; /** Bán kính hoặc bề ngang vùng trúng. */ r: number; cd: number; d: number; up: number }
export interface HeroDef { name: string; role: string; note: string; hp: number; atk: number; range: number; as: number; spd: number; arm: number; col: string; sk: [Skill, Skill, Skill]; buy: number[]; /** Vai để máy chọn cho đủ đội. */ kind: 'tank' | 'fight' | 'mage' | 'shoot' | 'help' }
const s = (name: string, note: string, ico: string, aim: Aim, range: number, r: number, cd: number, d: number, up: number): Skill => ({ name, note, ico, aim, range, r, cd, d, up })
/** Thứ tự khớp mười hai con thú trong kit3d. */
export const HEROES: HeroDef[] = [
  { name: 'Mèo Mun', role: 'Sát thủ', note: 'Lẻn sau lưng, hạ mục tiêu yếu máu', kind: 'fight', col: '#6a5a8c', hp: 590, atk: 57, range: 1.9, as: 1.12, spd: 6.7, arm: 0.12, buy: [0, 4, 1, 6, 8, 9], sk: [
    s('Vồ Mồi', 'Lao tới, cào mọi kẻ trên đường', 'pounce', 'dir', 5.6, 1.1, 7, 78, 32), s('Nấp Bóng', 'Tàng hình, chạy nhanh, đòn kế tiếp rất đau', 'ghost', 'self', 0, 0, 13, 70, 32), s('Chín Mạng', 'Áp sát một tướng địch rồi chém ba nhát liền', 'claws', 'dir', 7.5, 1.6, 42, 74, 44)] },
  { name: 'Thầy Lang Trúc', role: 'Hỗ trợ', note: 'Chữa thương và che chắn cho cả nhóm', kind: 'help', col: '#58b04a', hp: 650, atk: 42, range: 6.3, as: 0.85, spd: 6.1, arm: 0.12, buy: [5, 7, 3, 9, 6, 2], sk: [
    s('Thuốc Nam', 'Ném bầu thuốc: địch mất máu, đồng đội hồi máu', 'gourd', 'point', 7.5, 2.6, 6, 66, 30), s('Khiên Tre', 'Che chắn cho đồng đội yếu máu nhất ở gần', 'shield', 'self', 7.5, 0, 10, 105, 50), s('Rừng Trúc Lành', 'Tre mọc quanh mình, hồi máu cả nhóm liên tục', 'bamboo', 'self', 5.2, 5.2, 50, 48, 26)] },
  { name: 'Cáo Lửa', role: 'Pháp sư', note: 'Phép lửa tầm xa, sát thương dồn dập', kind: 'mage', col: '#ff7a2a', hp: 540, atk: 45, range: 6.4, as: 0.85, spd: 6.1, arm: 0.08, buy: [5, 7, 4, 9, 2, 6], sk: [
    s('Cầu Lửa', 'Quả cầu lửa bay thẳng, trúng là nổ', 'fire', 'dir', 9.5, 0.7, 5, 92, 40), s('Đèn Trời', 'Đèn rơi xuống chỗ chọn, làm choáng', 'lantern', 'point', 8, 2.4, 11, 84, 36), s('Chín Đuôi', 'Chín đốm lửa tự tìm địch quanh mình', 'tails', 'self', 8.5, 0, 40, 36, 17)] },
  { name: 'Thỏ Ná', role: 'Xạ thủ', note: 'Bắn xa, càng về cuối trận càng mạnh', kind: 'shoot', col: '#ff9ab8', hp: 530, atk: 54, range: 7.4, as: 1.0, spd: 6.2, arm: 0.08, buy: [0, 1, 6, 8, 4, 9], sk: [
    s('Đạn Chùm', 'Năm viên sỏi xoè hình quạt', 'spread', 'dir', 7, 0.5, 7, 36, 15), s('Nhảy Né', 'Nhảy một bước dài, bắn nhanh hơn trong bốn giây', 'hop', 'dir', 4.6, 0, 10, 0, 0), s('Viên Bi Thép', 'Phát bắn xuyên rất xa, trúng mọi tướng trên đường', 'marble', 'dir', 36, 1, 40, 190, 95)] },
  { name: 'Cún Cờ', role: 'Mở giao tranh', note: 'Kéo địch về phía đội mình', kind: 'tank', col: '#ffb61e', hp: 780, atk: 47, range: 2, as: 0.92, spd: 6.2, arm: 0.2, buy: [3, 2, 4, 9, 7, 0], sk: [
    s('Dây Kéo', 'Ném dây, kéo kẻ đầu tiên trúng về chỗ mình', 'hook', 'dir', 9.2, 0.75, 12, 64, 28), s('Sủa Vang', 'Làm chậm địch xung quanh và tự tạo khiên', 'bark', 'self', 3.6, 3.6, 9, 60, 27), s('Phất Cờ', 'Cả nhóm chạy nhanh, đánh nhanh và đau hơn', 'flag', 'self', 7.5, 7.5, 46, 0, 0)] },
  { name: 'Trâu Đồng', role: 'Đỡ đòn', note: 'Da dày, lao vào giữa đám đông', kind: 'tank', col: '#b8864a', hp: 860, atk: 49, range: 2.1, as: 0.82, spd: 5.9, arm: 0.23, buy: [3, 2, 4, 9, 0, 7], sk: [
    s('Húc', 'Lao thẳng, hất văng và làm choáng kẻ đầu tiên', 'horns', 'dir', 7, 1.2, 11, 70, 30), s('Da Đồng', 'Khiên dày, địch ở gần bị chậm lại', 'armor', 'self', 3.4, 3.4, 12, 135, 62), s('Giậm Đất', 'Giậm một cú, choáng mọi kẻ xung quanh', 'quake', 'self', 4.6, 4.6, 48, 140, 75)] },
  { name: 'Voi Nước', role: 'Khống chế', note: 'Nước và bùn, địch vào là khó ra', kind: 'mage', col: '#4ab8d8', hp: 700, atk: 46, range: 5.4, as: 0.8, spd: 5.8, arm: 0.15, buy: [5, 3, 7, 2, 9, 4], sk: [
    s('Phun Nước', 'Tia nước đẩy lùi và làm chậm', 'jet', 'dir', 8, 1.1, 7, 78, 34), s('Vũng Bùn', 'Vũng bùn làm chậm, gây sát thương dần', 'mud', 'point', 7.5, 2.9, 11, 30, 14), s('Vòi Rồng', 'Cột nước xoáy hút địch vào giữa', 'spout', 'point', 8, 3.7, 48, 62, 34)] },
  { name: 'Cọp Rằn', role: 'Đấu sĩ', note: 'Đánh gần lì lợm, càng đánh càng hồi máu', kind: 'fight', col: '#ff9a3a', hp: 720, atk: 58, range: 2, as: 0.98, spd: 6.3, arm: 0.16, buy: [0, 6, 3, 1, 2, 8], sk: [
    s('Cào Ba Nhát', 'Ba nhát cào trước mặt, hồi máu theo sát thương', 'slash', 'dir', 3.3, 0, 7, 36, 16), s('Nhảy Chụp', 'Nhảy tới chỗ chọn, làm chậm kẻ đứng gần', 'leap', 'point', 6.6, 2.3, 11, 66, 30), s('Chúa Sơn Lâm', 'Hoá to trong bảy giây: máu nhiều, đánh nhanh, hút máu', 'crown', 'self', 0, 0, 50, 260, 160)] },
  { name: 'Chuột Nhắt', role: 'Gài bẫy', note: 'Đặt bẫy giữ đường, chạy trốn rất giỏi', kind: 'shoot', col: '#b8a890', hp: 520, atk: 51, range: 6.6, as: 1.04, spd: 6.5, arm: 0.08, buy: [0, 1, 6, 5, 8, 4], sk: [
    s('Bẫy Chuột', 'Đặt một cái bẫy: ai giẫm phải bị kẹp đứng yên', 'trap', 'point', 7, 1.2, 9, 86, 38), s('Chui Hang', 'Vụt đi một đoạn rồi tàng hình trong chốc lát', 'burrow', 'dir', 5.6, 0, 12, 0, 0), s('Bầy Chuột', 'Chín con chuột ùa theo hướng chọn, gặm mọi kẻ trên đường', 'swarm', 'dir', 15, 0.7, 42, 46, 22)] },
  { name: 'Heo Đất', role: 'Đỡ đòn', note: 'Lăn vào giữa đám đông, che chắn cả nhóm', kind: 'tank', col: '#ff8aa8', hp: 840, atk: 46, range: 2, as: 0.85, spd: 5.9, arm: 0.21, buy: [3, 2, 7, 4, 9, 5], sk: [
    s('Lăn Tròn', 'Lăn xuyên qua mọi kẻ trên đường và làm chậm', 'roll', 'dir', 7.2, 1.3, 9, 68, 30), s('Heo Vàng', 'Khiên cho mình và đồng đội đứng gần', 'piggy', 'self', 5, 5, 13, 85, 42), s('Đập Heo', 'Nhún một nhịp rồi nổ tung: hất choáng địch, hồi máu cả nhóm', 'burst', 'self', 5, 5, 48, 150, 80)] },
  { name: 'Khỉ Gậy', role: 'Đấu sĩ', note: 'Nhảy vào nhảy ra, gậy với tới rất xa', kind: 'fight', col: '#c88a4a', hp: 670, atk: 56, range: 2.5, as: 1.02, spd: 6.4, arm: 0.14, buy: [0, 6, 1, 3, 8, 4], sk: [
    s('Gậy Như Ý', 'Gậy dài vụt ra, đâm xuyên và đẩy lùi', 'staff', 'dir', 6, 0.8, 7, 80, 34), s('Đu Dây', 'Đu tới chỗ chọn, rồi đánh nhanh hơn trong bốn giây', 'vine', 'point', 6.4, 2.1, 11, 58, 26), s('Múa Gậy', 'Vừa chạy vừa quay gậy hơn ba giây, đánh mọi kẻ xung quanh', 'whirl', 'self', 3.4, 3.4, 44, 38, 19)] },
  { name: 'Gà Trống', role: 'Pháp sư', note: 'Trứng thối, tiếng gáy và tia nắng xa', kind: 'mage', col: '#ff6a3a', hp: 560, atk: 46, range: 6, as: 0.88, spd: 6.2, arm: 0.09, buy: [5, 7, 4, 9, 2, 6], sk: [
    s('Trứng Thối', 'Ném trứng vỡ tung toé, làm chậm kẻ dính phải', 'egg', 'point', 8, 2.3, 6, 82, 36), s('Gáy Vang', 'Địch quanh mình bị chậm, đồng đội chạy nhanh', 'crow', 'self', 5, 5, 12, 58, 26), s('Tia Bình Minh', 'Sáu vệt nắng lần lượt giáng xuống theo hướng chọn', 'sun', 'dir', 16, 2.1, 42, 118, 62)] },
]
export interface Item { name: string; note: string; ico: string; cost: number; atk?: number; as?: number; arm?: number; hp?: number; spd?: number; pow?: number; cdr?: number; ls?: number; save?: number }
export const ITEMS: Item[] = [
  { name: 'Dao Phay', note: '+20 sát thương', ico: 'dagger', cost: 300, atk: 20 },
  { name: 'Dây Thun', note: '+30% tốc đánh', ico: 'band', cost: 380, as: 0.3 },
  { name: 'Áo Mo Cau', note: 'Giảm 15% sát thương', ico: 'vest', cost: 450, arm: 0.15 },
  { name: 'Nón Sắt', note: '+320 máu', ico: 'helm', cost: 350, hp: 320 },
  { name: 'Dép Lốp', note: '+12% tốc chạy', ico: 'shoe', cost: 250, spd: 0.12 },
  { name: 'Sách Bùa', note: '+30% sức mạnh chiêu', ico: 'book', cost: 350, pow: 0.3 },
  { name: 'Nanh Vàng', note: 'Hút 16% máu, +10 sát thương', ico: 'fang', cost: 500, ls: 0.16, atk: 10 },
  { name: 'Ấm Trà', note: 'Hồi chiêu nhanh hơn 20%', ico: 'tea', cost: 420, cdr: 0.2 },
  { name: 'Búa Đồng', note: '+45 sát thương', ico: 'hammer', cost: 800, atk: 45 },
  { name: 'Bùa Hộ Thân', note: 'Sắp gục thì hiện khiên, 60 giây một lần', ico: 'charm', cost: 650, save: 1, hp: 120 },
]
export const BAG = 5, MAXLV = 10
export interface Spot { x: number; y: number }
export interface Arena { HX: number; HY: number; /** Đường lính đi, từ trái sang phải. */ lanes: Spot[][]; /** Chòi của làng Đoài, theo từng đường: ngoài rồi trong. */ tw: Spot[][]; core: number; home: number; rocks: [number, number, number][]; bush: [number, number][]; camps: { x: number; y: number; k: 0 | 1 }[]; boss: Spot | null; rally: number; sudden: number }
const flip = <T extends { x: number }>(l: T[]) => [...l, ...l.filter((q) => q.x).map((q) => ({ ...q, x: -q.x }))]
const four = (l: [number, number, number][]) => l.flatMap(([x, y, r]) => [[x, y, r], [-x, y, r], ...(y ? [[x, -y, r], [-x, -y, r]] : [])] as [number, number, number][]).filter((q, i, a) => a.findIndex((p) => p[0] === q[0] && p[1] === q[1]) === i)
export const FULL: Arena = {
  HX: 58, HY: 25, core: 48, home: 54, rally: 420, sudden: 570,
  lanes: [-1, 1].map((k) => [{ x: -48, y: 0 }, { x: -43, y: k * 13 }, { x: -35, y: k * 19.5 }, { x: 35, y: k * 19.5 }, { x: 43, y: k * 13 }, { x: 48, y: 0 }]),
  tw: [-1, 1].map((k) => [{ x: -13, y: k * 19.5 }, { x: -33, y: k * 19 }]),
  rocks: four([[-10, 12, 2.3], [-13, 6, 2], [-19, 12.6, 2.2], [-27, 11.5, 2.4], [-28, 3.6, 2], [-35, 9.5, 2.3], [-14, 0, 1.5], [-37, 0, 1.8]]),
  bush: four([[0, 14.5, 0], [-7, 16.4, 0], [-22, 23.4, 0], [-22.5, 0, 0], [-6.5, 7.5, 0]]).map(([x, y]) => [x, y]),
  camps: flip([{ x: -21, y: -6.5, k: 0 as const }, { x: -21, y: 6.5, k: 1 as const }]), boss: { x: 0, y: 0 },
}
export const QUICK: Arena = {
  HX: 42, HY: 12.5, core: 34, home: 39.5, rally: 180, sudden: 270,
  lanes: [[{ x: -34, y: 0 }, { x: 34, y: 0 }]], tw: [[{ x: -11, y: 0 }, { x: -23, y: 0 }]],
  rocks: four([[-6, 8.6, 1.7], [-15.5, 7.8, 1.9], [-24, 8.4, 2]]), bush: four([[-5, 4.8, 0], [-16, 4.6, 0]]).map(([x, y]) => [x, y]),
  camps: [{ x: 0, y: -9, k: 0 }, { x: 0, y: 9, k: 1 }], boss: null,
}
export const arenaOf = (o: Record<string, string>) => (o.mode === 'quick' ? QUICK : FULL)
export const sizeOf = (o: Record<string, string>) => { const n = Number(o.size) || 3; return Math.max(1, Math.min(4, Math.floor(n))) }
export const skillDmg = (k: Skill, rank: number) => (k.d + k.up * (rank - 1)) * 1.15
/** Máu, đánh tăng theo cấp. */
export const xpNeed = (lv: number) => 70 + lv * 48
export const HP_UP = 64, ATK_UP = 5.2, POW_UP = 0.06
