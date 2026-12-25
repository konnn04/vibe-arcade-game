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
  howto: ['Xe tự chạy, bạn chỉ cần lái', 'Giữ nút Trượt khi vào cua, thả ra để tăng tốc', 'Đâm vào hộp quà để lấy vật phẩm', 'Bám sát sau xe khác để được gió đẩy', 'Bấm Trượt đúng lúc đếm số 1 để xuất phát nhanh'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'race', choices: [{ value: 'race', label: 'Đua một trận' }, { value: 'cup', label: 'Giải đấu' }] },
    { id: 'cup', label: 'Cúp', scene: true, default: 'sun', when: (o) => o.mode === 'cup', choices: [{ value: 'sun', label: 'Cúp Nắng (3 chặng)' }, { value: 'night', label: 'Cúp Đêm (3 chặng)' }, { value: 'all', label: 'Cúp Lớn (5 chặng)' }] },
    { id: 'track', label: 'Đường đua', scene: true, default: 'bay', when: (o) => o.mode !== 'cup', choices: [{ value: 'bay', label: 'Vịnh Dừa' }, { value: 'city', label: 'Phố Đêm' }, { value: 'canyon', label: 'Hẻm Núi Đỏ' }, { value: 'snow', label: 'Đỉnh Tuyết' }, { value: 'lava', label: 'Lòng Núi Lửa' }] },
    { id: 'laps', label: 'Số vòng', default: '3', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'display', label: 'Hình hiện ở đâu', default: 'tv', choices: [{ value: 'tv', label: 'TV chia màn hình (4 người)' }, { value: 'phone', label: 'Trên điện thoại (8 người)' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
