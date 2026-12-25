import type { GameManifest } from '@arcade/sdk'
import './en'

const phone = (o: Record<string, string>) => o.display === 'phone'
export default {
  id: 'kart',
  title: 'Đua Kart',
  tagline: 'Trượt cua, nhặt vật phẩm, về nhất',
  accent: '#e8432f',
  orientation: 'landscape',
  usesTilt: true,
  minPlayers: 1,
  maxPlayers: (o) => (phone(o) ? 8 : 4),
  maxSeats: () => 8,
  phoneView: phone,
  howto: ['Xe tự chạy, bạn chỉ cần lái', 'Giữ nút Trượt khi vào cua, thả ra để tăng tốc', 'Đâm vào hộp quà để lấy vật phẩm'],
  options: [
    { id: 'track', label: 'Đường đua', default: 'bay', choices: [{ value: 'bay', label: 'Vịnh Dừa' }, { value: 'city', label: 'Phố Đêm' }, { value: 'canyon', label: 'Hẻm Núi Đỏ' }] },
    { id: 'laps', label: 'Số vòng', default: '3', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'display', label: 'Hình hiện ở đâu', default: 'tv', choices: [{ value: 'tv', label: 'TV chia màn hình (4 người)' }, { value: 'phone', label: 'Trên điện thoại (8 người)' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
