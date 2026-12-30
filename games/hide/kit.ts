import { clamp } from '@arcade/sdk'

/** Một loại đồ vật có thể nhập vào. w, d, h: khổ thật của mẫu 3D; col: các màu có trên bản đồ. */
export interface Kind { id: string; name: string; w: number; d: number; h: number; hp: number; spd: number; /** Bán kính va chạm. */ r: number; col: string[] }
const DO = ['#d8382c', '#2f7fd8'], NHUA = ['#d8382c', '#2f8fd8', '#2fa56a'], VAI = ['#c2407a', '#3f6fb8', '#d89a2a'], QUA = ['#e8842a', '#d8453a', '#8fb84a'], RIENG = ['#ffffff']
const k = (id: string, name: string, w: number, d: number, h: number, col = RIENG): Kind => { const q = Math.cbrt(w * d * h); return { id, name, w, d, h, col, r: clamp(Math.min(w, d) * 0.4 + Math.max(w, d) * 0.1, 0.12, 0.42), hp: Math.round(clamp(20 + q * 120, 40, 140) / 5) * 5, spd: Math.round(clamp(6.9 - q * 2.7, 4.3, 6.2) * 10) / 10 } }
export const KINDS: Kind[] = [
  k('thung', 'Thúng trái cây', 0.76, 0.74, 0.32, QUA), k('non', 'Nón lá', 0.5, 0.5, 0.22, ['#d85a8a', '#3f8fd8']), k('ga', 'Bình ga', 0.34, 0.34, 0.56, ['#4a86c8', '#d8382c', '#8f969c']), k('ghe', 'Ghế nhựa', 0.34, 0.34, 0.43, ['#d8382c', '#2f6fd8']), k('dua', 'Dưa hấu', 0.47, 0.35, 0.34), k('can', 'Cân đồng hồ', 0.4, 0.39, 0.36, ['#3f9a6a', '#d8452f']),
  k('xop', 'Thùng xốp', 0.6, 0.43, 0.37), k('bao', 'Bao gạo', 0.52, 0.37, 0.6, ['#d8382c', '#2f7f4a']), k('ca', 'Chậu cá', 0.76, 0.74, 0.2, NHUA), k('nai', 'Nải chuối', 0.49, 0.38, 0.23), k('longga', 'Lồng gà', 0.77, 0.77, 0.56), k('ket', 'Két nước ngọt', 0.42, 0.3, 0.34, ['#d8382c', '#e8a020', '#2f6fd8']), k('xo', 'Xô nhựa', 0.38, 0.38, 0.3, NHUA),
  k('bapcai', 'Bắp cải', 0.52, 0.47, 0.41), k('thanlo', 'Bếp than tổ ong', 0.45, 0.38, 0.54), k('rau', 'Bó rau', 0.21, 0.32, 0.38), k('choi', 'Chổi', 0.36, 0.34, 1.15, DO), k('quanggi', 'Quang gánh', 1.25, 0.41, 0.74, QUA),
  k('denlong', 'Đèn lồng', 0.5, 0.47, 0.62, ['#d8382c', '#e8a020', '#3f8fb8']), k('xedap', 'Xe đạp', 0.52, 1.59, 0.95, ['#2f6f8a', '#a83a2e']), k('chum', 'Chum sành', 0.64, 0.62, 0.74), k('chauhoa', 'Chậu hoa giấy', 0.51, 0.52, 0.76, ['#e0407a', '#f0803a']), k('don', 'Đôn gỗ', 0.34, 0.34, 0.44), k('longchim', 'Lồng chim', 0.35, 0.34, 0.54, ['#e8b020', '#4f9ad8']), k('lu', 'Lư hương', 0.57, 0.38, 0.56), k('gom', 'Bình gốm', 0.37, 0.33, 0.44, ['#2f5fa8', '#3f8a5a']),
  k('vai', 'Chồng vải', 0.48, 0.64, 0.29, VAI), k('ruong', 'Rương gỗ', 0.65, 0.43, 0.38), k('trong', 'Trống con', 0.49, 0.48, 0.44, ['#c0302a']), k('nghe', 'Nghê đá', 0.36, 0.55, 0.65), k('hoadang', 'Hoa đăng', 0.4, 0.4, 0.22, ['#f06a9a', '#f0a030']), k('sot', 'Sọt tre', 0.53, 0.54, 0.48, QUA),
  k('xemay', 'Xe máy', 0.66, 1.67, 1.2, ['#3f8f8a', '#c83a30', '#e8dcc0']), k('thungda', 'Thùng đá', 0.79, 0.46, 0.63, ['#2f6fc8', '#d8452f']), k('baninox', 'Bàn inox', 0.8, 0.6, 0.97, ['#d8382c', '#3f9a5a']), k('gheinox', 'Ghế inox', 0.32, 0.32, 0.46), k('bienhieu', 'Biển hiệu', 0.5, 0.48, 0.81, ['#c8302a', '#2f7f4a']), k('binhnuoc', 'Bình nước', 0.3, 0.29, 0.5, DO), k('noicom', 'Nồi cơm điện', 0.36, 0.38, 0.36, ['#e8a0a8', '#8fc0a8']), k('quat', 'Quạt đứng', 0.44, 0.38, 1.24, ['#3f9ac8', '#58a868']),
  k('thungrac', 'Thùng rác', 0.48, 0.49, 0.65, ['#3f8a4a', '#d88a2a']), k('coctieu', 'Cọc tiêu', 0.36, 0.36, 0.6), k('lopxe', 'Chồng vỏ xe', 0.58, 0.58, 0.41), k('mu', 'Mũ bảo hiểm', 0.31, 0.36, 0.2, ['#d8382c', '#2f6fd8', '#e8b020']), k('tra', 'Ấm trà', 0.48, 0.32, 0.31, ['#8a4a34', '#3f7a9a']), k('loa', 'Loa kẹo kéo', 0.4, 0.38, 0.76, ['#c83a4a', '#3f8fd8']), k('tulanh', 'Tủ lạnh con', 0.5, 0.52, 0.89, ['#7fb8b0', '#d8d4c4']),
  k('mai', 'Chậu mai', 0.67, 0.62, 1.28), k('dao', 'Chậu đào', 0.71, 0.67, 1.31), k('banhchung', 'Bánh chưng', 0.43, 0.21, 0.22, ['#e8d8a0', '#d8453a']), k('rom', 'Đống rơm', 1.26, 1.26, 1.33), k('mamqua', 'Mâm ngũ quả', 0.41, 0.41, 0.5), k('noibanh', 'Nồi bánh chưng', 0.77, 0.64, 0.72), k('goi', 'Gối thêu', 0.44, 0.3, 0.2, VAI), k('coi', 'Cối đá', 0.49, 0.5, 0.86), k('daulan', 'Đầu lân', 0.63, 0.56, 0.61, ['#d8302a', '#e8a020']), k('hopmut', 'Hộp mứt', 0.38, 0.37, 0.19, ['#d8302a', '#e8a838']), k('chieu', 'Chiếu cuộn', 0.97, 0.19, 0.19, DO), k('ghetruc', 'Ghế trúc', 0.46, 0.42, 1.02), k('phao', 'Dây pháo', 0.24, 0.24, 0.7), k('chunuoc', 'Lu nước', 0.77, 0.7, 0.71),
  k('duaxiem', 'Dừa xiêm', 0.51, 0.46, 0.46), k('khom', 'Khóm', 0.38, 0.34, 0.4), k('phaotron', 'Phao cứu sinh', 0.61, 0.61, 0.17, ['#e85a2a', '#d8382c']), k('candau', 'Can nhựa', 0.3, 0.21, 0.47, ['#e8b020', '#3f7fd8', '#e8e4d8']), k('luoi', 'Đống lưới', 0.56, 0.46, 0.26, ['#e8842a']), k('lop', 'Lọp tép', 0.4, 0.38, 0.76), k('mia', 'Bó mía', 0.23, 0.23, 1.22), k('cam', 'Thùng cam', 0.48, 0.35, 0.31, ['#f08a2a', '#b8c83a', '#d8503a']), k('lu2', 'Khạp mắm', 0.5, 0.49, 0.55, ['#c83a3a', '#3f7fa8']), k('denbao', 'Đèn bão', 0.24, 0.2, 0.43, ['#c83a30', '#3f7f5a']), k('bongbi', 'Bí đỏ', 0.57, 0.29, 0.44),
  k('banhoc', 'Bàn học', 1, 0.44, 0.74, ['#3f7fb8', '#5a9a6a']), k('ghehoc', 'Ghế học trò', 0.38, 0.36, 0.83, ['#3f7fb8', '#5a9a6a']), k('cap', 'Cặp sách', 0.34, 0.32, 0.45, ['#d8453a', '#3f6fc8', '#e870a0']), k('diacau', 'Quả địa cầu', 0.35, 0.33, 0.44), k('bong', 'Quả bóng', 0.23, 0.23, 0.24), k('trongtruong', 'Trống trường', 0.7, 0.58, 1, ['#c0302a']), k('vo', 'Chồng vở', 0.27, 0.33, 0.23, ['#d8705a', '#8a6ac8']), k('ghedai', 'Ghế đá', 1.3, 0.4, 0.85, ['#d8382c', '#2f7f4a']), k('kebong', 'Kệ bóng', 0.5, 0.34, 1, ['#3f7fb8']), k('bangcon', 'Bảng con', 0.66, 0.36, 0.86),
]
/** Đồ riêng của game khác dùng chung bản đồ, đánh số nối tiếp sau KINDS. */
export const EXTRA: Kind[] = []
export const kindAt = (k: number) => KINDS[k] ?? EXTRA[k - KINDS.length]
export const KNO: Record<string, number> = Object.fromEntries(KINDS.map((q, i) => [q.id, i]))

/** Thợ săn: súng ống thụt bằng tre bắn đạn cà na. Bắn nhầm đồ thật thì mất tiền cọc và nóng ống. */
export const GUN = { rate: 4.4, dmg: 15, far: 34, heat: 0.085, cool: 0.42, wrong: 0.2, lock: 2.2 }
export const COC = 100, PHAT = 9, THUONG = 45, RUA = 7
/** Bom tiêu làm đồ giả hắt xì, gà đất dò gần xa, nơm tre úp đứng một chỗ. */
export const TOOL = { pep: 2, net: 2, det: 11, pepR: 4.6, netR: 1.7, netT: 3.2, detT: 5, detFar: 13 }
/** Người trốn. */
export const HIDE = { morph: 3, decoy: 2, flour: 1, flourR: 5.4, blind: 2.6, dash: 2.4, whistle: 27, chase: 13, taunt: 7, ghost: 14, reach: 5.5, animal: 5.8 }
export const SPEED = 5.1, HMODE = ['co', 'lay', 'doi'] as const
export type Mode = (typeof HMODE)[number]
export const HIDET = 25, SHOWT = 7, CHASE = 30
/** Cân hai phe, đo bằng máy đấu máy. Bản đồ dễ tìm (Phố cổ, Nhà ba gian) thì huýt thưa, Trường làng khó tìm nhất thì huýt dày. */
const SCHOOL = 5, CALM = [1, 1.5, 1, 2, 1, 0.5]
/** Nhịp tự huýt sáo. load: số người trốn trên mỗi thợ săn. */
export const paceOf = (load: number, map: number) => clamp((1.8 / load) ** 1.3 * CALM[map], 0.25, 3)
/** Số giây thợ săn được thêm mỗi lần bắt trúng: chỉ khi mỗi người phải tìm từ ba người trở lên, hoặc ở Trường làng. */
export const moreOf = (hunters: number, hiders: number, map: number) => Math.round((hiders / hunters >= 3 ? Math.min(45, 32 * (hiders / hunters - 2)) : 0) / hunters ** 2 + (map === SCHOOL ? 20 / hunters : 0))
