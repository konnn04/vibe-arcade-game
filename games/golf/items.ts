/** Đồ phá nhau của chế độ tiệc và đồ trang trí mở khoá dần. */
export interface Item { id: string; name: string; note: string; color: string; /** Nhắm vào người khác. */ curse?: boolean }
export const ITEMS: Item[] = [
  { id: 'magnet', name: 'Nam châm', note: 'Cú tới bị lỗ hút vào', color: '#e0342b' },
  { id: 'rocket', name: 'Pháo thăng thiên', note: 'Cú tới mạnh gấp rưỡi', color: '#ff7a1a' },
  { id: 'ghost', name: 'Bóng ma', note: 'Cú tới đi xuyên vật cản', color: '#b9c4ff' },
  { id: 'sticky', name: 'Keo mạch nha', note: 'Cú tới chạm thành là dính lại', color: '#e8b32a' },
  { id: 'jump', name: 'Lò xo', note: 'Bật nhảy, bấm lúc bóng đang lăn cũng được', color: '#22b070' },
  { id: 'wide', name: 'Miệng cống', note: 'Lỗ của bạn to ra một cú', color: '#4a4a6a' },
  { id: 'big', name: 'Trái banh tạ', note: 'Bóng to đùng, húc văng mọi người', color: '#8a5a2a' },
  { id: 'boom', name: 'Pháo cối', note: 'Nổ, thổi bay bóng ở gần', color: '#d02a6a' },
  { id: 'freeze', name: 'Đá cây', note: 'Đóng băng người đang dẫn đầu', color: '#48c0f0', curse: true },
  { id: 'gust', name: 'Gió chướng', note: 'Thổi lệch bóng của mọi người khác', color: '#70d0c0', curse: true },
  { id: 'swap', name: 'Tráo chỗ', note: 'Đổi chỗ với người gần lỗ nhất', color: '#8a4ad0', curse: true },
  { id: 'slip', name: 'Vỏ chuối', note: 'Cú tới của người khác trơn như băng', color: '#e8d020', curse: true },
  { id: 'dizzy', name: 'Rượu nếp', note: 'Người khác ngắm bị chao', color: '#c06a9a', curse: true },
  { id: 'shield', name: 'Lá chuối che', note: 'Đỡ một lần bị phá', color: '#3a9a3a' },
]
export const itemOf = (id: string) => ITEMS.find((i) => i.id === id)

export type Slot = 'skin' | 'trail' | 'hat'
/** need: [số lỗ đã vào, số cú một gậy, số sao] phải đạt. */
export interface Deco { id: string; name: string; need: [number, number, number] }
export const DECOS: Record<Slot, Deco[]> = {
  skin: [
    { id: 'plain', name: 'Trơn', need: [0, 0, 0] }, { id: 'stripe', name: 'Sọc khăn rằn', need: [0, 0, 0] }, { id: 'dots', name: 'Chấm bi', need: [5, 0, 0] },
    { id: 'melon', name: 'Dưa hấu', need: [15, 0, 0] }, { id: 'eye', name: 'Mắt cá', need: [0, 1, 0] }, { id: 'lotus', name: 'Hoa sen', need: [0, 0, 8] }, { id: 'gold', name: 'Vàng ròng', need: [100, 5, 0] },
  ],
  trail: [
    { id: 'none', name: 'Không', need: [0, 0, 0] }, { id: 'dust', name: 'Bụi đất', need: [0, 0, 0] }, { id: 'bubble', name: 'Bong bóng', need: [10, 0, 0] },
    { id: 'petal', name: 'Hoa mai', need: [30, 0, 0] }, { id: 'spark', name: 'Pháo bông', need: [0, 3, 0] }, { id: 'rain', name: 'Cầu vồng', need: [0, 0, 20] },
  ],
  hat: [
    { id: 'none', name: 'Không', need: [0, 0, 0] }, { id: 'flag', name: 'Cờ đuôi nheo', need: [0, 0, 0] }, { id: 'non', name: 'Nón lá', need: [3, 0, 0] },
    { id: 'scarf', name: 'Khăn rằn', need: [20, 0, 0] }, { id: 'lantern', name: 'Lồng đèn', need: [50, 0, 0] }, { id: 'crown', name: 'Vương miện', need: [0, 10, 0] }, { id: 'star', name: 'Ngôi sao', need: [0, 0, 30] },
  ],
}
export const unlocked = (slot: Slot, have: [number, number, number]) => DECOS[slot].filter((d) => d.need.every((n, i) => have[i] >= n)).map((d) => d.id)
