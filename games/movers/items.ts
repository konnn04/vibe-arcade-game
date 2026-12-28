/** Danh mục đồ đạc. Kích thước tính bằng mét, khi đặt đứng thẳng. Không đụng DOM hay three. */
export interface Part { x: number; z: number; y: number; w: number; d: number; h: number }
export interface Def {
  id: string; name: string; parts: Part[]
  /** Số người cần để nhấc bổng. */ need: number
  /** Giá (nghìn đồng). */ val: number
  /** 0 là không vỡ, 1 là chạm nhẹ đã sứt. */ fr: number
  /** s trơn, r lăn, a con vật, p cắm điện, n không lật được, l có đồ rơi ra, w chứa nước, b nảy, g phải nhẹ tay, i tan chảy. */ f: string
  col: string
}
const box = (w: number, d: number, h: number): Part[] => [{ x: 0, z: 0, y: 0, w, d, h }]
const D = (id: string, name: string, w: number, d: number, h: number, need: number, val: number, fr: number, f: string, col: string, parts?: Part[]): Def => ({ id, name, parts: parts ?? box(w, d, h), need, val, fr, f, col })
export const ITEMS: Def[] = [
  D('box', 'Thùng carton', 0.6, 0.6, 0.5, 1, 50, 0.1, '', '#c89858'),
  D('books', 'Thùng sách', 0.6, 0.5, 0.5, 1.5, 80, 0, '', '#a8743c'),
  D('stool', 'Ghế đẩu nhựa', 0.42, 0.42, 0.45, 0.5, 20, 0, '', '#e8483a'),
  D('chair', 'Ghế tựa', 0.5, 0.5, 0.95, 0.7, 90, 0.15, '', '#8a5230'),
  D('table', 'Bàn gỗ', 1.4, 0.8, 0.75, 2, 300, 0.1, '', '#9a6038'),
  D('trays', 'Bàn inox xếp', 0.85, 0.85, 0.7, 1, 120, 0, 'r', '#c8d0dc'),
  D('sofa', 'Ghế sofa dài', 2.1, 0.85, 0.85, 2, 500, 0.1, '', '#3a9a8a'),
  D('lsofa', 'Sofa chữ L', 2.1, 1.75, 0.8, 3, 900, 0.1, '', '#d86a4a', [{ x: 0, z: -0.45, y: 0, w: 2.1, d: 0.85, h: 0.8 }, { x: 0.65, z: 0.425, y: 0, w: 0.8, d: 0.9, h: 0.8 }]),
  D('wardrobe', 'Tủ quần áo', 1.5, 0.65, 2.0, 3, 700, 0.25, 'l', '#7a4a2a'),
  D('fridge', 'Tủ lạnh', 0.75, 0.75, 1.8, 3, 800, 0.35, 'l', '#e8eef4'),
  D('washer', 'Máy giặt', 0.75, 0.72, 0.95, 2.5, 600, 0.35, 'p', '#f0f0f0'),
  D('tv', 'Tivi màn phẳng', 1.3, 0.28, 0.8, 1, 900, 0.9, 'p', '#26262e'),
  D('fan', 'Quạt cây', 0.5, 0.5, 1.3, 0.5, 60, 0.3, 'p', '#5ab0e8'),
  D('cooker', 'Nồi cơm điện', 0.42, 0.42, 0.36, 0.5, 80, 0.3, 'p', '#e86a7a'),
  D('bed', 'Giường gỗ', 2.0, 1.4, 0.55, 3.5, 700, 0.1, '', '#a86a3a'),
  D('mattress', 'Nệm bông gòn', 1.9, 1.3, 0.26, 2, 250, 0, 'b', '#f0d8e0'),
  D('mat', 'Chiếu cuộn', 1.5, 0.3, 0.3, 0.6, 30, 0, 'r', '#c8b850'),
  D('ladder', 'Thang tre', 2.6, 0.5, 0.16, 1, 60, 0, '', '#c8a050'),
  D('pole', 'Sào phơi đồ', 3.0, 0.18, 0.18, 0.8, 40, 0, '', '#8aa04a'),
  D('jar', 'Lu nước', 0.82, 0.82, 0.95, 2.5, 200, 0.6, 'r', '#8a5a40'),
  D('tank', 'Bồn nước inox', 1.6, 0.9, 0.9, 3.5, 450, 0.2, 'wr', '#b8c4d0'),
  D('aquarium', 'Bể cá vàng', 1.2, 0.55, 0.7, 2, 600, 0.9, 'wn', '#7ad0e8'),
  D('altar', 'Bàn thờ tổ', 1.4, 0.7, 1.2, 2.5, 1500, 0.6, 'ng', '#8a2a1a'),
  D('censer', 'Lư hương đồng', 0.36, 0.36, 0.4, 0.5, 400, 0.8, 'g', '#c89a3a'),
  D('bonsai', 'Bonsai cụ tổ', 0.88, 0.88, 1.1, 3, 2000, 0.6, '', '#4a8a3a'),
  D('piano', 'Đàn piano cũ', 1.6, 0.8, 1.3, 4, 3000, 0.4, 'n', '#2a1c1c'),
  D('zither', 'Đàn tranh', 1.7, 0.36, 0.22, 1, 700, 0.7, '', '#b8763a'),
  D('bicycle', 'Xe đạp', 1.7, 0.45, 1.0, 1, 200, 0.2, '', '#2f7fe8'),
  D('moto', 'Xe máy cà tàng', 1.8, 0.6, 1.1, 3, 1200, 0.3, 'r', '#c83a2a'),
  D('mirror', 'Gương đứng', 0.9, 0.2, 1.6, 1, 300, 1, '', '#a8d8e8'),
  D('painting', 'Tranh thêu', 1.2, 0.14, 0.8, 0.6, 350, 0.7, '', '#e8c050'),
  D('vase', 'Bình gốm lớn', 0.55, 0.55, 0.9, 1, 500, 0.9, 'r', '#5a8ac8'),
  D('dishes', 'Chồng bát sứ', 0.5, 0.5, 0.45, 0.8, 150, 1, '', '#f8f4ec'),
  D('birdcage', 'Lồng chim', 0.55, 0.55, 0.7, 0.5, 300, 0.5, '', '#d8a840'),
  D('chicken', 'Gà mái mơ', 0.4, 0.55, 0.45, 0.5, 100, 0, 'a', '#f0c070'),
  D('pig', 'Heo ỉ', 0.6, 0.95, 0.65, 1.5, 400, 0, 'a', '#f098a0'),
  D('cat', 'Mèo mướp', 0.32, 0.55, 0.36, 0.3, 90, 0, 'a', '#e89a3a'),
  D('dog', 'Chó mực', 0.36, 0.72, 0.56, 0.7, 150, 0, 'a', '#3a3440'),
  D('rice', 'Bao gạo', 0.8, 0.55, 0.36, 1.5, 120, 0, '', '#e8dcc0'),
  D('icebox', 'Thùng đá', 0.8, 0.55, 0.55, 1.2, 70, 0, 's', '#e85a3a'),
  D('ice', 'Cây đá lạnh', 1.1, 0.45, 0.45, 1.5, 60, 0, 'si', '#bce8ff'),
  D('melon', 'Trái dưa hấu', 0.4, 0.4, 0.38, 0.5, 40, 0.8, 'r', '#3a9a4a'),
  D('cakepot', 'Nồi bánh chưng', 0.85, 0.85, 0.9, 2, 300, 0.1, 'w', '#6a7080'),
  D('mai', 'Cây mai Tết', 0.88, 0.88, 1.7, 2, 1200, 0.8, '', '#ffd020'),
  D('kumquat', 'Chậu quất', 0.8, 0.8, 1.2, 1.5, 500, 0.5, '', '#ff8a1a'),
  D('sewing', 'Máy may đạp chân', 1.0, 0.55, 0.9, 1.5, 350, 0.3, '', '#3a3a48'),
  D('safe', 'Két sắt', 0.82, 0.76, 0.95, 3.5, 2500, 0, '', '#4a5a6a'),
  D('statue', 'Tượng ông Phúc', 0.6, 0.55, 1.3, 2.5, 900, 0.6, '', '#d8c090'),
  D('speaker', 'Loa kéo karaoke', 0.55, 0.5, 1.0, 1, 250, 0.3, 'r', '#2a2a34'),
  D('mortar', 'Cối đá', 0.8, 0.8, 0.75, 3.5, 150, 0, 'r', '#8a8a90'),
  D('clock', 'Đồng hồ quả lắc', 0.65, 0.45, 2.1, 2, 1100, 0.7, '', '#6a3a1a'),
  D('gate', 'Cổng làng gỗ', 3.4, 0.5, 1.85, 4, 4000, 0.3, 'g', '#a8382a'),
  D('hut', 'Cả cái chòi lá', 2.6, 2.2, 1.6, 5, 3500, 0.2, '', '#b89a4a'),
  // Đồ rơi ra từ tủ, không bắt buộc
  D('veg', 'Rau trong tủ lạnh', 0.3, 0.3, 0.2, 0.3, 30, 0, '', '#5ac04a'),
  D('drawer', 'Ngăn kéo', 0.6, 0.4, 0.22, 0.4, 60, 0.2, '', '#a8703a'),
  // Đồ của trò nhỏ và quà bí mật
  D('gift', 'Hũ vàng giấu kỹ', 0.42, 0.42, 0.42, 0.5, 888, 0.5, '', '#ffc820'),
]
export const KIND: Record<string, number> = Object.fromEntries(ITEMS.map((d, i) => [d.id, i]))
export const def = (k: number) => ITEMS[k]
export const has = (d: Def, c: string) => d.f.includes(c)

/** Ba cách đặt: 0 đứng thẳng, 1 ngả ra sau (sâu và cao đổi chỗ), 2 dựng đầu (rộng và cao đổi chỗ). */
export interface Shape { parts: Part[]; w: number; d: number; h: number; sym: boolean }
const cache = new Map<number, Shape>()
export function shape(k: number, o: number): Shape {
  const key = k * 3 + o; let s = cache.get(key); if (s) return s
  const raw = ITEMS[k].parts.map((p) => { const cy = p.y + p.h / 2; return o === 1 ? { x: p.x, y: -p.z, z: cy, w: p.w, h: p.d, d: p.h } : o === 2 ? { x: cy, y: -p.x, z: p.z, w: p.h, h: p.w, d: p.d } : { x: p.x, y: cy, z: p.z, w: p.w, h: p.h, d: p.d } })
  const lo = (f: (q: (typeof raw)[0]) => number) => Math.min(...raw.map(f)), hi = (f: (q: (typeof raw)[0]) => number) => Math.max(...raw.map(f))
  const x0 = lo((p) => p.x - p.w / 2), x1 = hi((p) => p.x + p.w / 2), z0 = lo((p) => p.z - p.d / 2), z1 = hi((p) => p.z + p.d / 2), y0 = lo((p) => p.y - p.h / 2), y1 = hi((p) => p.y + p.h / 2), r = (v: number) => Math.round(v * 1000) / 1000
  const parts = raw.map((p) => ({ x: r(p.x - (x0 + x1) / 2), z: r(p.z - (z0 + z1) / 2), y: r(p.y - p.h / 2 - y0), w: p.w, d: p.d, h: p.h }))
  cache.set(key, (s = { parts, w: r(x1 - x0), d: r(z1 - z0), h: r(y1 - y0), sym: parts.length === 1 }))
  return s
}
/** Điểm cầm quanh món đồ: toạ độ trong hệ của món và hướng người đứng ra ngoài. */
export interface Grip { x: number; z: number; nx: number; nz: number }
const grips = new Map<number, Grip[]>()
export function gripsOf(k: number, o: number): Grip[] {
  const key = k * 3 + o; let g = grips.get(key); if (g) return g
  const s = shape(k, o); g = []
  for (const p of s.parts) for (const [nx, nz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const len = nx ? p.d : p.w, side = len > 1.3 ? [-0.3, 0.3] : [0]
    for (const t of side) { const q = { x: p.x + (nx * p.w) / 2 + (nz ? t * p.w : 0), z: p.z + (nz * p.d) / 2 + (nx ? t * p.d : 0), nx, nz }; if (!s.parts.some((o2) => o2 !== p && Math.abs(q.x + nx * 0.05 - o2.x) < o2.w / 2 && Math.abs(q.z + nz * 0.05 - o2.z) < o2.d / 2)) g.push(q) }
  }
  grips.set(key, g); return g
}
