/** Phố chợ: mỗi bàn là một vòng phố uốn lượn. Ô: g cổng chợ, 0-7 sạp của phường, d bến đò, n tin đồn, x thuế chợ, j kẹt cầu, f sân đình, t quán nước. */
export const WARDS: { name: string; color: string; price: number; shops: [string, string, string] }[] = [
  { name: 'Xóm Diều', color: '#8bc34a', price: 80, shops: ['Diều Giấy', 'Sáo Trúc', 'Chong Chóng'] },
  { name: 'Ngõ Gốm', color: '#b5714a', price: 110, shops: ['Chén Mẻ', 'Nồi Đất', 'Bình Vôi'] },
  { name: 'Bến Trái Cây', color: '#ff8a3d', price: 140, shops: ['Dưa Hấu', 'Sầu Riêng', 'Mãng Cầu'] },
  { name: 'Làng Lụa', color: '#e07ad0', price: 180, shops: ['Tơ Tằm', 'Khăn Rằn', 'Áo Mưa'] },
  { name: 'Phố Ăn Đêm', color: '#ea4a36', price: 220, shops: ['Bánh Tráng', 'Chè Ba Màu', 'Bún Khói'] },
  { name: 'Xóm Mộc', color: '#35a89c', price: 260, shops: ['Guốc Gỗ', 'Ghe Tí Hon', 'Đàn Bầu'] },
  { name: 'Hẻm Lồng Đèn', color: '#f4c52e', price: 300, shops: ['Đèn Cá', 'Đèn Sao', 'Đèn Kéo Quân'] },
  { name: 'Khu Kim Hoàn', color: '#5a7af0', price: 360, shops: ['Vòng Bạc', 'Trống Đồng', 'Ngọc Trai'] },
]
export const DOCKS = ['Bến Lục Bình', 'Bến Cò Trắng', 'Bến Trăng', 'Bến Gió Chướng']
export type Kind = 'gate' | 'shop' | 'dock' | 'news' | 'tax' | 'jam' | 'fair' | 'tea'
export interface Tile { kind: Kind; name: string; ward: number; price: number }
const LAY: Record<string, string> = {
  lang: 'g00n11d2x2nj33t44n5f5d66n77',
  cho: 'g00n011dx22t33j344n4d55tf6d6n677d7n',
  dao: 'g00n011d1x22n23j33t44d4n55n5f66td6nn77x7t',
}
const K: Record<string, Kind> = { g: 'gate', d: 'dock', n: 'news', x: 'tax', j: 'jam', f: 'fair', t: 'tea' }
const NAME: Record<Kind, string> = { gate: 'Cổng Chợ', shop: '', dock: '', news: 'Tin Đồn', tax: 'Thuế Chợ', jam: 'Kẹt Cầu', fair: 'Sân Đình', tea: 'Quán Nước' }
const make = (s: string) => { const c = Array(8).fill(0); let d = 0; return [...s].map((q): Tile => { if (K[q]) return K[q] === 'dock' ? { kind: 'dock', name: DOCKS[d++], ward: 8, price: 200 } : { kind: K[q], name: NAME[K[q]], ward: -1, price: 0 }; const w = Number(q), i = c[w]++; return { kind: 'shop', name: WARDS[w].shops[i], ward: w, price: WARDS[w].price + i * 10 } }) }
export const BOARDS: Record<string, Tile[]> = Object.fromEntries(Object.entries(LAY).map(([k, v]) => [k, make(v)]))
export const board = (id?: string) => BOARDS[id ?? 'cho'] ?? BOARDS.cho
export interface Spot { x: number; z: number; a: number; w: number }
const SHAPE: Record<string, [number, number, number, number]> = { lang: [2, 0.05, 1.42, 1.72], cho: [2, 0.15, 1.42, 1.72], dao: [3, 0.1, 1.45, 1.72] }
/** Vị trí từng ô, cách đều theo độ dài đường. a: hướng quay mặt vào trong lòng phố. */
export function path(id?: string): Spot[] {
  const n = board(id).length, [k, m, sx, gap] = SHAPE[id ?? 'cho'] ?? SHAPE.cho, M = 1440, P = Array.from({ length: M + 1 }, (_, i) => { const t = Math.PI / 2 + (i / M) * 2 * Math.PI, r = 1 + m * Math.cos(k * (t - Math.PI / 2) + (k === 3 ? Math.PI : k === 2 ? Math.PI : 0)); return [Math.cos(t) * r * sx, Math.sin(t) * r] }), L = [0]
  for (let i = 1; i <= M; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
  const s = (n * gap) / L[M], out: Spot[] = []
  for (let i = 0, q = 0; i < n; i++) { const d = (i / n) * L[M]; while (L[q + 1] < d) q++; const f = (d - L[q]) / (L[q + 1] - L[q]), x = P[q][0] + (P[q + 1][0] - P[q][0]) * f, z = P[q][1] + (P[q + 1][1] - P[q][1]) * f, tx = P[q + 1][0] - P[q][0], tz = P[q + 1][1] - P[q][1]; out.push({ x: x * s, z: z * s, a: Math.atan2(tz, -tx), w: gap }) }
  return out
}
export const LEVEL = ['Đất trống', 'Sạp', 'Quán', 'Tiệm', 'Lầu']
export const FEE = [0.1, 0.35, 0.9, 1.6, 2.4]
export const ROLES = {
  tho: ['Thợ Mộc', 'Xây rẻ hơn 25%'], do: ['Lái Đò', 'Đi đò và ghé bến không mất tiền'], buon: ['Con Buôn', 'Mua đất rẻ hơn 15%'], gac: ['Gác Chợ', 'Không kẹt cầu, không nộp thuế'], rao: ['Người Rao', 'Khách trả thêm 20%'], bat: ['Chủ Vựa', 'Cầm đất được 70%, chuộc không lãi'], xe: ['Phu Xe', 'Đổ xong được đi thêm hoặc bớt 1 ô'], boi: ['Thầy Bói', 'Tin xấu chỉ mất nửa tiền'],
} as const
export type Role = keyof typeof ROLES
export const FAIRS = {
  hot: ['Phường đang đắt khách', 'Khách tới phường này trả gấp đôi'], rain: ['Mưa dầm', 'Mọi sạp thu ít đi 30%'], wood: ['Gỗ về đầy bến', 'Xây rẻ hơn 30%'], feast: ['Lễ hội', 'Qua Cổng Chợ nhận gấp đôi'], calm: ['Nước êm', 'Đi đò miễn phí'], fee: ['Thu phí vệ sinh', 'Mỗi cấp nhà nộp 10 đồng'],
} as const
export type Fair = keyof typeof FAIRS
export type Fx = { m?: number; each?: number; per?: number; go?: number; back?: number; jam?: 1; up?: 1; keep?: 'pass' | 'free'; dock?: 1; poor?: number }
export const NEWS: [string, string, Fx][] = [
  ['Trúng mối lớn', 'Đoàn khách ghé mua sạch hàng', { m: 150 }], ['Ví rơi có chủ', 'Trả lại ví, được cảm ơn', { m: 60 }], ['Vịt đẻ trứng to', 'Bán đấu giá trứng vịt', { m: 100 }], ['Hụi tới lượt', 'Mỗi người góp cho bạn 40', { each: 40 }], ['Nhà báo khen', 'Một sạp được nâng cấp miễn phí', { up: 1 }], ['Người quen mở đường', 'Giữ thẻ này để thoát kẹt cầu', { keep: 'pass' }], ['Phiếu khách quý', 'Giữ thẻ này để khỏi trả tiền một lần', { keep: 'free' }], ['Về cổng nhận lộc', 'Đi thẳng tới Cổng Chợ', { go: 0 }], ['Đò sắp chạy', 'Đi tới bến đò kế tiếp', { dock: 1 }], ['Chợ thương người khó', 'Ít tiền nhất thì nhận 200, còn lại nhận 30', { poor: 200 }],
  ['Khỉ trộm chuối', 'Mất một nải chuối vàng', { m: -50 }], ['Mái tôn bay', 'Sửa mái mất tiền', { m: -90 }], ['Đãi cả xóm', 'Trả mỗi người 25', { each: -25 }], ['Mối ăn cột', 'Mỗi cấp nhà tốn 25 để sửa', { per: 25 }], ['Quên đồ', 'Lùi lại 3 ô', { back: 3 }], ['Bò nằm giữa cầu', 'Bạn bị kẹt cầu', { jam: 1 }], ['Cân thiếu', 'Bị phạt vì cân sai', { m: -120 }],
]
