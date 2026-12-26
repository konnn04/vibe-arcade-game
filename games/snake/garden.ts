/** Vườn 36 x 20 ô. Mỗi vườn là các khối tường [x, y, rộng, cao], tự đối xứng nếu cần. */
export const W = 36, H = 20, N = W * H
export type Rect = [number, number, number, number]
export interface Garden { id: string; name: string; th: 'grass' | 'sand' | 'night' | 'snow'; wrap?: boolean; r: Rect[]; sym?: 'x' | 'xy'; holes?: [number, number][] }
export const GARDENS: Garden[] = [
  { id: 'open', name: 'Bãi cỏ trống', th: 'grass', r: [] },
  { id: 'wrap', name: 'Vườn không bờ', th: 'grass', wrap: true, r: [[11, 6, 3, 1], [11, 6, 1, 3]], sym: 'xy' },
  { id: 'rooms', name: 'Bốn luống rau', th: 'grass', r: [[17, 0, 2, 7], [0, 9, 13, 2]], sym: 'xy' },
  { id: 'spiral', name: 'Hàng rào xoắn', th: 'sand', r: [[5, 4, 20, 1], [5, 4, 1, 8], [10, 15, 21, 1], [30, 7, 1, 9], [11, 9, 14, 1]] },
  { id: 'holes', name: 'Hang chuột chũi', th: 'sand', r: [[0, 6, 8, 1], [12, 0, 1, 6]], sym: 'xy', holes: [[3, 2], [32, 17], [32, 2], [3, 17], [17, 5], [18, 14]] },
  { id: 'pillars', name: 'Vườn cột đá', th: 'snow', r: [[4, 3, 2, 2], [10, 3, 2, 2], [15, 7, 2, 2], [4, 7, 2, 1], [10, 7, 1, 2]], sym: 'xy' },
  { id: 'maze', name: 'Mê cung bí ngô', th: 'night', r: [[3, 3, 7, 1], [3, 3, 1, 5], [7, 6, 1, 4], [12, 0, 1, 5], [11, 7, 6, 1], [15, 3, 3, 1]], sym: 'xy' },
  { id: 'cross', name: 'Ngã tư đèn lồng', th: 'night', wrap: true, r: [[0, 6, 9, 1], [12, 0, 1, 5]], sym: 'xy', holes: [[5, 9], [30, 9]] },
]
export interface Built { g: Garden; wall: Uint8Array; holes: number[]; doors: number[] }
export const at = (x: number, y: number) => y * W + x
/** Cổng: hai cột chắn chia vườn làm ba, mở khi đủ chìa. */
export function build(id: string, gate = false): Built {
  const g = GARDENS.find((q) => q.id === id)!, wall = new Uint8Array(N), doors: number[] = []
  for (const [x, y, w, h] of g.r) for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (const [a, b] of g.sym === 'xy' ? [[i, j], [W - 1 - i, j], [i, H - 1 - j], [W - 1 - i, H - 1 - j]] : [[i, j]]) wall[at(a, b)] = 1
  if (gate) for (let y = 0; y < H; y++) { const c = at(26, y); if (y > 7 && y < 12) doors.push(c); wall[c] = 1; for (const x of [25, 27]) if (y > 7 && y < 12) wall[at(x, y)] = 0 }
  return { g, wall, holes: (g.holes ?? []).map(([x, y]) => at(x, y)).filter((c) => !wall[c]), doors }
}
export type FoeK = 'hog' | 'mole' | 'boss'
export interface Level { name: string; g: string; need: number; keys?: number; hog?: number; mole?: number; boss?: boolean; v: number; dark?: boolean; intro: string }
export const LEVELS: Level[] = [
  { name: 'Bữa sáng ngoài vườn', g: 'open', need: 20, v: 6, intro: 'Cùng ăn đủ trái là qua, đừng đâm vào nhau' }, { name: 'Con nhím đầu tiên', g: 'open', need: 20, hog: 1, v: 6.2, intro: 'Quây kín con nhím bằng thân rắn để bắt nó' }, { name: 'Bốn luống rau', g: 'rooms', need: 28, hog: 2, v: 6.4, intro: 'Mỗi người lo một luống' }, { name: 'Chìa khoá nhà kho', g: 'open', need: 12, keys: 3, hog: 1, v: 6.4, intro: 'Nhặt đủ chìa để mở cổng, trái ngon ở phía trong' },
  { name: 'Nhím Chúa', g: 'open', need: 0, boss: true, hog: 1, v: 6.6, intro: 'Cả đội quây kín Nhím Chúa ba lần' },
  { name: 'Vườn không bờ', g: 'wrap', need: 34, hog: 2, v: 6.8, intro: 'Đi qua mép này là ra mép kia' }, { name: 'Hang chuột chũi', g: 'holes', need: 30, mole: 2, v: 6.8, intro: 'Chuột chũi trồi lên chặn đường, chui hang để thoát' }, { name: 'Hàng rào xoắn', g: 'spiral', need: 34, hog: 2, v: 7, intro: 'Đường hẹp, nhường nhau mà đi' }, { name: 'Đêm rằm', g: 'rooms', need: 30, hog: 2, dark: true, v: 6.8, intro: 'Trời tối, mắt rắn soi được một quãng' },
  { name: 'Nhím Chúa trở lại', g: 'wrap', need: 0, boss: true, hog: 2, v: 7, intro: 'Nó chạy nhanh hơn và biết đi qua mép vườn' },
  { name: 'Vườn cột đá', g: 'pillars', need: 38, hog: 3, v: 7.2, intro: 'Dùng cột đá làm một phần vòng vây' }, { name: 'Kho hạt mùa đông', g: 'pillars', need: 16, keys: 4, mole: 2, v: 7.2, intro: 'Bốn chìa giấu quanh các cột' }, { name: 'Mê cung bí ngô', g: 'maze', need: 38, hog: 2, mole: 1, v: 7.2, intro: 'Nhìn trước hai ngã rẽ' }, { name: 'Ngã tư đèn lồng', g: 'cross', need: 40, hog: 3, v: 7.4, intro: 'Hai hang nối hai phía vườn' },
  { name: 'Nhím Chúa và bầy chũi', g: 'holes', need: 0, boss: true, mole: 2, v: 7.4, intro: 'Chuột chũi canh giúp nó, để ý mặt đất' },
  { name: 'Đêm trong mê cung', g: 'maze', need: 34, hog: 2, dark: true, v: 7.4, intro: 'Đi sát nhau cho sáng đường' }, { name: 'Cát chảy', g: 'spiral', need: 18, keys: 5, hog: 2, mole: 2, v: 7.6, intro: 'Năm chìa, đường vòng rất xa' }, { name: 'Mùa bội thu', g: 'open', need: 80, hog: 4, v: 7.8, intro: 'Rất nhiều trái, rắn sẽ rất dài' }, { name: 'Đèn tắt ở ngã tư', g: 'cross', need: 44, hog: 3, mole: 2, dark: true, v: 7.6, intro: 'Tối om, nghe tiếng kêu mà tránh' },
  { name: 'Trận cuối ngoài vườn', g: 'pillars', need: 0, boss: true, hog: 3, mole: 2, v: 8, intro: 'Nhím Chúa gọi cả bầy, cả đội cùng quây' },
]
