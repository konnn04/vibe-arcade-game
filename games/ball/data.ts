/** Nửa dài, nửa rộng sân, nửa rộng và chiều cao khung thành, tính bằng mét. */
export const LX = 16, LY = 9.5, GY = 2.3, GZ = 2.1
export interface Pitch { name: string; /** Bóng lăn chậm dần. */ roll: number; bounce: number; spd: number; k: 'dat' | 'xom' | 'co' | 'bien' }
export const PITCHES: Pitch[] = [
  { name: 'Bãi đất cuối xóm', roll: 0.75, bounce: 0.6, spd: 1, k: 'dat' }, { name: 'Sân khu tập thể', roll: 0.45, bounce: 0.74, spd: 1.03, k: 'xom' },
  { name: 'Sân cỏ đèn đêm', roll: 0.62, bounce: 0.62, spd: 1.06, k: 'co' }, { name: 'Bãi biển', roll: 1.25, bounce: 0.38, spd: 0.92, k: 'bien' },
]
export interface Side { name: string; col: string; sk: number; pitch: number; tip: string }
export const CUP: Side[] = [
  { name: 'Đội Lớp Bên', col: '#ffb01f', sk: 0.12, pitch: 0, tip: 'Khởi động nhẹ nhàng' }, { name: 'Xóm Ao Sen', col: '#22b573', sk: 0.26, pitch: 0, tip: 'Hay chuyền ngắn' }, { name: 'Hội Khu Tập Thể', col: '#a050f0', sk: 0.38, pitch: 1, tip: 'Sân cứng, bóng nảy cao' }, { name: 'Phố Ga', col: '#18a8c8', sk: 0.5, pitch: 1, tip: 'Chạy không biết mệt' },
  { name: 'Đoàn Hải Sản', col: '#ff7a3a', sk: 0.6, pitch: 3, tip: 'Trên cát bóng lăn rất chậm' }, { name: 'Lò Võ Đầu Làng', col: '#e83a7a', sk: 0.72, pitch: 2, tip: 'Xoạc bóng rất rát' }, { name: 'Tuyển Huyện', col: '#e8c020', sk: 0.86, pitch: 2, tip: 'Thủ môn bắt dính như keo' }, { name: 'Các Anh Khoá Trên', col: '#f2ead8', sk: 1, pitch: 2, tip: 'Trận chung kết' },
]
export const RED = '#ff4b3e', BLUE = '#2f8bff'
