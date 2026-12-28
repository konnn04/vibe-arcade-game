/** Ba bản đồ dựng bằng hình chữ nhật trên lưới ô 1×1. Không đụng DOM. */
export const W = 48, H = 34
/** 0 sàn, 1 tường (che mắt), 2 nước (không đi, nhìn qua được), 3 đồ thấp (không đi, nhìn qua), 4 bụi (đi được, nấp được). */
export const FLOOR = 0, WALL = 1, WATER = 2, LOW = 3, BUSH = 4
export type Game = 'day' | 'ong' | 'loai' | 'muc' | 'do' | 'nghieng' | 'quet' | 'quat' | 'so' | 'can' | 'khoa' | 'hai' | 'cheo' | 'khau' | 'dau' | 'dem' | 'quay' | 'nhip' | 'khieng' | 'congtac'
export interface Spot { x: number; y: number; g: Game; name: string }
export interface Room { x: number; y: number; w: number; h: number; name: string; col: string }
export interface GameMap {
  id: string; name: string; bg: number; grid: Uint8Array; rooms: Room[]; spots: Spot[]
  /** Việc hai bước: chỗ đầu rồi chỗ sau. */ chains: [number, number][]
  /** Việc hai con cùng làm. */ pairs: [number, number][]
  table: [number, number]; vents: { x: number; y: number; g: number }[]; hides: [number, number][]
  /** Ô cửa theo từng phòng, vịt đóng được. */ doors: { room: number; cells: number[] }[]
  lights: [number, number]; comms: [number, number]; crisis: [[number, number], [number, number]]; crisisName: string; crisisT: number
  cams: number[]; ventName: string; hazName: string
  waves?: [number, number, number, number][]; cartY?: number; belt?: [number, number, number, number]; roller?: [number, number, number, number]; lever?: [number, number]
  look: { sky: string; wall: string; top: string; water: string; path: string }
}
type R4 = [number, number, number, number]
interface Def extends Omit<GameMap, 'grid' | 'rooms' | 'spots' | 'doors'> {
  rooms: [number, number, number, number, string, string][]; paths: R4[]; walls?: R4[]; low?: R4[]; water?: R4[]; bush?: R4[]
  spots: [number, number, Game, string][]; doors: [number, number, number, number, number][]
}
function build(d: Def): GameMap {
  const grid = new Uint8Array(W * H).fill(d.bg), fill = ([x, y, w, h]: R4, v: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < W - 1 && j < H - 1) grid[j * W + i] = v }
  for (const [x, y, w, h] of d.rooms) fill([x, y, w, h], FLOOR)
  for (const p of d.paths) fill(p, FLOOR)
  for (const p of d.water ?? []) fill(p, WATER)
  for (const p of d.walls ?? []) fill(p, WALL)
  for (const p of d.low ?? []) fill(p, LOW)
  for (const p of d.bush ?? []) fill(p, BUSH)
  const rooms = d.rooms.map(([x, y, w, h, name, col]) => ({ x, y, w, h, name, col }))
  const doors = d.doors.map(([room, x, y, w, h]) => { const cells: number[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { fill([i, j, 1, 1], FLOOR); cells.push(j * W + i) } return { room, cells } })
  // Chỗ đặt việc, nút, đường tắt luôn phải đứng được
  const spots = d.spots.map(([x, y, g, name]) => ({ x: x + 0.5, y: y + 0.5, g, name }))
  const c = (p: [number, number]): [number, number] => [p[0] + 0.5, p[1] + 0.5]
  for (const p of [d.lights, d.comms, ...d.crisis, ...d.hides, ...(d.lever ? [d.lever] : []), ...d.vents.map((v) => [v.x, v.y] as [number, number]), ...d.spots.map((s) => [s[0], s[1]] as [number, number])]) if (grid[p[1] * W + p[0]] !== BUSH) grid[p[1] * W + p[0]] = FLOOR
  return { ...d, grid, rooms, spots, doors, table: c(d.table), vents: d.vents.map((v) => ({ x: v.x + 0.5, y: v.y + 0.5, g: v.g })), hides: d.hides.map(c), lights: c(d.lights), comms: c(d.comms), crisis: [c(d.crisis[0]), c(d.crisis[1])], lever: d.lever && c(d.lever) }
}
const v = (x: number, y: number, g: number) => ({ x, y, g })

/** Chợ nổi: nước bao quanh, nhìn xa qua mặt sông, chỉ đi được trên ghe và cầu ván. Vịt lặn từ chỗ này sang chỗ kia. */
const choNoi = build({
  id: 'song', name: 'Chợ nổi Ngã Bảy', bg: WATER, ventName: 'Lặn', hazName: 'Sóng tràn cầu ván', crisisName: 'Neo bè đứt, giữ cả hai dây neo!', crisisT: 45,
  rooms: [
    [18, 12, 12, 10, 'Bến Đình', '#c9975c'], [3, 3, 11, 7, 'Ghe Trái Cây', '#b7793f'], [20, 2, 8, 6, 'Chòi Canh', '#a98a62'], [34, 3, 11, 7, 'Ghe Hủ Tiếu', '#b06a45'],
    [2, 13, 10, 9, 'Bè Cá', '#8f9a6a'], [36, 13, 10, 9, 'Đài Loa', '#8d7fa8'], [3, 25, 11, 7, 'Trạm Máy Nổ', '#7d8794'], [18, 26, 12, 6, 'Kho Gạo', '#bfa25a'], [34, 25, 11, 7, 'Ghe Hoa', '#b8667c'],
  ],
  paths: [[14, 4, 6, 2], [28, 4, 6, 2], [23, 8, 2, 4], [6, 10, 2, 3], [40, 10, 2, 3], [12, 16, 6, 2], [30, 16, 6, 2], [6, 22, 2, 3], [40, 22, 2, 3], [23, 22, 2, 4], [14, 28, 4, 2], [30, 28, 4, 2], [14, 20, 4, 2], [30, 12, 6, 2], [14, 20, 2, 9]],
  walls: [[6, 5, 4, 2], [38, 5, 4, 2], [23, 3, 2, 1], [5, 16, 3, 2], [40, 16, 3, 2], [7, 28, 3, 1], [23, 29, 2, 2], [38, 28, 3, 2]],
  low: [[19, 13, 2, 2], [27, 19, 2, 2], [4, 8, 2, 1], [11, 4, 2, 1], [43, 8, 1, 1], [3, 20, 2, 1], [44, 19, 1, 2], [19, 30, 3, 1], [27, 27, 2, 1]],
  bush: [[3, 3, 2, 2], [43, 3, 2, 2], [2, 13, 2, 2], [44, 13, 2, 2], [3, 30, 2, 2], [43, 30, 2, 2], [28, 12, 2, 2], [18, 20, 2, 2]],
  table: [23, 16],
  spots: [
    [5, 7, 'loai', 'Phân loại trái cây'], [12, 8, 'can', 'Cân xoài cho khách'], [21, 6, 'do', 'Dò ống nhòm canh sông'], [26, 3, 'khoa', 'Mở tủ pháo hiệu'],
    [36, 8, 'muc', 'Múc nước lèo'], [43, 4, 'quat', 'Quạt bếp hủ tiếu'], [9, 14, 'khau', 'Vá lưới cá'], [4, 19, 'dem', 'Đếm cá trong lồng'],
    [38, 14, 'day', 'Nối dây loa'], [44, 20, 'nhip', 'Gõ kẻng báo giờ chợ'], [5, 26, 'ong', 'Nối ống dầu'], [12, 30, 'quay', 'Quay máy nổ'],
    [20, 27, 'so', 'Xếp bao gạo theo số'], [28, 30, 'nghieng', 'Khiêng thúng gạo qua ván'], [36, 30, 'hai', 'Cắt hoa vừa nở'], [42, 26, 'dau', 'Buộc thẻ giá'],
    [20, 20, 'quet', 'Quét lá lục bình'], [27, 13, 'cheo', 'Chèo ghe vào bến'],
    [8, 9, 'khieng', 'Khiêng sọt dừa'], [34, 9, 'khieng', 'Đỡ đầu sọt bên kia'], [11, 21, 'khieng', 'Kéo chài đầu này'], [36, 21, 'khieng', 'Kéo chài đầu kia'],
  ],
  chains: [[7, 4], [12, 5], [16, 11]], pairs: [[18, 19], [20, 21]],
  vents: [v(12, 3, 0), v(3, 17, 0), v(35, 3, 1), v(44, 16, 1), v(13, 31, 2), v(29, 31, 2), v(18, 12, 3), v(44, 31, 3)],
  hides: [[3, 4], [44, 4], [2, 14], [45, 14], [4, 31], [44, 30]],
  doors: [[1, 14, 4, 1, 2], [3, 33, 4, 1, 2], [0, 23, 11, 2, 1], [0, 23, 22, 2, 1]],
  lights: [4, 27], comms: [43, 13], crisis: [[10, 3], [40, 31]], cams: [0, 2, 7],
  waves: [[23, 8, 2, 4], [12, 16, 6, 2], [30, 16, 6, 2], [23, 22, 2, 4]],
  look: { sky: '#8fd0e8', wall: '#7a5236', top: '#a9754a', water: '#3c8ea8', path: '#a97f52' },
})

/** Phố cổ: nhà ống hẹp, ngõ ngoắt ngoéo, tầm nhìn ngắn. Xe ba gác lao dọc phố chính. */
const phoCo = build({
  id: 'pho', name: 'Phố cổ Hàng Vịt', bg: WALL, ventName: 'Chui cống', hazName: 'Xe ba gác đổ dốc', crisisName: 'Bếp than bén lửa, bơm cả hai giếng!', crisisT: 45,
  rooms: [
    [19, 12, 10, 9, 'Sân Đình', '#b9a184'], [1, 5, 6, 9, 'Quán Phở', '#b5714a'], [11, 6, 6, 8, 'Hiệu Thuốc Bắc', '#7e8f5c'], [18, 6, 4, 5, 'Tiệm May', '#a86a8a'], [27, 6, 9, 8, 'Chùa Vịt', '#b8944a'],
    [41, 5, 6, 9, 'Bưu Điện', '#5f8a96'], [1, 21, 6, 9, 'Giếng Cổ', '#7a8a7a'], [11, 21, 8, 7, 'Trạm Điện', '#7b7f92'], [27, 21, 9, 7, 'Lò Than', '#9a5f52'], [41, 21, 6, 9, 'Gác Xép', '#8a735c'],
  ],
  paths: [[1, 16, 46, 3], [8, 2, 2, 30], [38, 2, 2, 30], [23, 2, 2, 10], [23, 21, 2, 11], [8, 2, 32, 2], [8, 30, 32, 2], [7, 10, 1, 2], [10, 9, 1, 2], [22, 7, 1, 2], [25, 9, 2, 2], [36, 9, 2, 2], [40, 9, 1, 2], [7, 24, 1, 2], [10, 24, 1, 2], [25, 24, 2, 2], [36, 24, 2, 2], [40, 24, 1, 2], [19, 11, 2, 1], [3, 14, 2, 2], [43, 14, 2, 2], [3, 19, 2, 2], [43, 19, 2, 2]],
  walls: [[3, 8, 2, 4], [13, 9, 2, 2], [30, 9, 1, 2], [33, 9, 1, 2], [43, 8, 2, 3], [3, 24, 2, 2], [14, 24, 2, 1], [31, 23, 1, 3], [43, 24, 2, 2], [14, 16, 1, 1], [34, 18, 1, 1]],
  low: [[1, 5, 2, 1], [16, 6, 1, 3], [18, 6, 1, 2], [29, 6, 5, 1], [41, 13, 3, 1], [11, 27, 3, 1], [35, 21, 1, 2], [45, 29, 2, 1], [20, 13, 1, 1], [27, 19, 1, 1]],
  bush: [[5, 5, 2, 2], [11, 12, 2, 2], [34, 6, 2, 2], [1, 28, 2, 2], [17, 26, 2, 2], [41, 28, 2, 2], [28, 12, 1, 2], [45, 5, 2, 2]],
  table: [23, 16],
  spots: [
    [2, 7, 'muc', 'Múc nước dùng phở'], [5, 12, 'quet', 'Quét sàn quán'], [12, 7, 'can', 'Cân thuốc bắc'], [15, 12, 'khoa', 'Mở ngăn kéo thuốc'],
    [20, 9, 'khau', 'Khâu áo bà ba'], [28, 7, 'nhip', 'Gõ mõ tụng kinh'], [35, 12, 'dem', 'Đếm nén nhang'], [42, 6, 'dau', 'Đóng dấu thư'],
    [45, 12, 'loai', 'Chia thư theo phố'], [5, 22, 'quay', 'Quay gàu giếng cổ'], [12, 22, 'day', 'Nối dây điện'], [17, 22, 'ong', 'Thông ống nước'],
    [28, 26, 'quat', 'Quạt lò than tổ ong'], [34, 22, 'so', 'Xếp than theo số'], [42, 22, 'do', 'Dò đài bán dẫn'], [45, 25, 'nghieng', 'Bưng mâm xuống gác'],
    [21, 19, 'hai', 'Hái trầu trong sân'], [26, 13, 'cheo', 'Đạp xích lô giao hàng'],
    [8, 6, 'khieng', 'Căng dây đèn lồng'], [39, 6, 'khieng', 'Giữ đầu dây bên kia'], [8, 28, 'khieng', 'Khiêng tủ chè'], [39, 28, 'khieng', 'Đỡ chân tủ bên kia'],
  ],
  chains: [[9, 0], [2, 4], [13, 12]], pairs: [[18, 19], [20, 21]],
  vents: [v(1, 13, 0), v(1, 21, 0), v(46, 9, 1), v(46, 26, 1), v(11, 6, 2), v(35, 27, 2), v(35, 6, 3), v(11, 21, 3), v(24, 3, 3)],
  hides: [[5, 6], [12, 12], [34, 7], [1, 28], [18, 26], [42, 28]],
  doors: [[2, 10, 9, 1, 2], [4, 36, 9, 2, 2], [4, 25, 9, 2, 2], [7, 10, 24, 1, 2], [8, 36, 24, 2, 2], [8, 25, 24, 2, 2], [1, 7, 10, 1, 2], [5, 40, 9, 1, 2]],
  lights: [17, 27], comms: [46, 7], crisis: [[2, 29], [40, 3]], cams: [0, 4, 6], cartY: 17,
  look: { sky: '#3b3560', wall: '#c9b08a', top: '#8a4b3a', water: '#2f5a70', path: '#8d8478' },
})

/** Xưởng trà trên núi: đồi chè rộng nhiều bụi để nấp, băng chuyền đẩy người và máy vò chè nguy hiểm. */
const xuongTra = build({
  id: 'tra', name: 'Xưởng trà Đèo Mây', bg: WALL, ventName: 'Chui hầm chuột', hazName: 'Máy vò chè', crisisName: 'Lò sấy quá nhiệt, vặn cả hai van!', crisisT: 50,
  rooms: [
    [18, 13, 12, 8, 'Sân Phơi', '#c9a76a'], [2, 2, 14, 11, 'Đồi Chè Đông', '#6f9a48'], [33, 2, 13, 11, 'Đồi Chè Tây', '#5f8f4a'], [19, 2, 11, 8, 'Xưởng Vò', '#8c8a84'],
    [2, 17, 11, 8, 'Lò Sấy', '#a5694a'], [35, 17, 11, 8, 'Kho Trà', '#9a7a52'], [2, 28, 10, 5, 'Chuồng Trâu', '#8a7048'], [16, 24, 17, 9, 'Suối Đá', '#8fa0a0'], [37, 28, 9, 5, 'Nhà Máy Điện', '#70809a'],
  ],
  paths: [[16, 6, 3, 2], [30, 6, 3, 2], [23, 10, 3, 3], [8, 13, 2, 4], [39, 13, 2, 4], [13, 19, 5, 2], [30, 19, 5, 2], [23, 21, 2, 3], [6, 25, 2, 3], [41, 25, 2, 3], [12, 30, 4, 2], [33, 30, 4, 2], [13, 15, 5, 2], [30, 15, 5, 2], [34, 13, 2, 4], [12, 13, 2, 3]],
  water: [[16, 28, 7, 2], [26, 28, 7, 2]],
  walls: [[6, 20, 3, 2], [39, 20, 4, 1], [39, 23, 4, 1], [19, 24, 2, 2], [30, 31, 2, 2], [23, 15, 1, 1]],
  low: [[20, 5, 9, 1], [19, 2, 1, 2], [28, 2, 2, 1], [2, 17, 1, 3], [44, 17, 2, 2], [2, 28, 2, 2], [44, 28, 2, 1], [27, 19, 2, 1], [18, 13, 2, 1]],
  bush: [[4, 4, 9, 1], [4, 7, 9, 1], [4, 10, 9, 1], [35, 4, 9, 1], [35, 7, 9, 1], [35, 10, 9, 1], [17, 32, 3, 1], [28, 24, 3, 1]],
  table: [24, 17],
  spots: [
    [3, 3, 'hai', 'Hái búp chè non'], [13, 11, 'quet', 'Vơ lá già'], [44, 3, 'hai', 'Tỉa chè đúng lứa'], [34, 11, 'dem', 'Đếm gùi chè'],
    [20, 8, 'so', 'Chỉnh trục máy vò'], [28, 8, 'day', 'Nối dây mô tơ'], [4, 23, 'quat', 'Canh lửa lò sấy'], [11, 18, 'ong', 'Nối ống khói'],
    [36, 23, 'can', 'Cân trà khô'], [44, 24, 'dau', 'Dán tem hộp trà'], [10, 31, 'muc', 'Múc cám cho trâu'], [5, 32, 'cheo', 'Dắt trâu ra bãi'],
    [17, 26, 'nghieng', 'Gánh nước qua đá'], [31, 26, 'khau', 'Đan lại giỏ tre'], [38, 32, 'quay', 'Quay tua bin nước'], [45, 31, 'khoa', 'Mở tủ cầu dao'],
    [20, 19, 'loai', 'Nhặt cọng khỏi trà'], [29, 14, 'nhip', 'Đánh trống gọi ăn trưa'],
    [14, 3, 'khieng', 'Khiêng sọt chè lên xe'], [33, 3, 'khieng', 'Đỡ sọt đầu kia'], [12, 24, 'khieng', 'Kéo cưa gỗ đầu này'], [35, 18, 'khieng', 'Kéo cưa gỗ đầu kia'],
  ],
  chains: [[0, 6], [16, 8], [3, 4]], pairs: [[18, 19], [20, 21]],
  vents: [v(2, 2, 0), v(12, 17, 0), v(45, 2, 1), v(45, 19, 1), v(19, 9, 2), v(45, 32, 2), v(16, 24, 2), v(2, 32, 3), v(32, 24, 3)],
  hides: [[5, 4], [11, 7], [6, 10], [42, 4], [36, 7], [41, 10], [18, 32], [29, 24]],
  doors: [[3, 23, 10, 3, 1], [3, 18, 6, 1, 2], [4, 8, 16, 2, 1], [5, 39, 16, 2, 1], [4, 13, 19, 1, 2], [5, 34, 19, 1, 2]],
  lights: [39, 31], comms: [3, 30], crisis: [[3, 21], [45, 12]], cams: [0, 3, 7],
  belt: [20, 4, 9, 1], roller: [22, 6, 5, 2], lever: [29, 7],
  look: { sky: '#a9cbe0', wall: '#6d6458', top: '#8a9a6a', water: '#4a94a8', path: '#b39a72' },
})

export const MAPS: GameMap[] = [choNoi, phoCo, xuongTra]
export const mapNo = (v: unknown) => Math.max(0, MAPS.findIndex((m, i) => String(i) === v || m.id === v))
export const roomAt = (m: GameMap, x: number, y: number) => m.rooms.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)
