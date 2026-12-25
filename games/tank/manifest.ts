import type { GameManifest } from '@arcade/sdk'
import './en'

const coop = (o: Record<string, string>) => o.mode === 'coop'
export default {
  id: 'tank',
  title: 'Bắn Tăng',
  tagline: 'Đạn dội tường, mìn và xe tăng đồ chơi',
  accent: '#d86a1f',
  orientation: 'landscape',
  usesTilt: false,
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Cần trái lái xe, cần phải ngắm; kéo hết cỡ là bắn', 'Đạn dội tường một lần, dội trúng mình cũng mất máu', 'Đặt mìn rồi chạy; gạch vỡ được, nhặt hộp để có đạn lạ'],
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'ffa', choices: [{ value: 'ffa', label: 'Đấu đơn' }, { value: 'team', label: 'Chia hai đội' }, { value: 'coop', label: 'Hợp sức 12 ải' }] },
    { id: 'map', label: 'Bản đồ', scene: true, when: (o) => !coop(o), default: 'mix', choices: [{ value: 'mix', label: 'Đổi mỗi ván' }, { value: 'yard', label: 'Sân gạch' }, { value: 'desert', label: 'Sa mạc' }, { value: 'snow', label: 'Xứ tuyết' }, { value: 'toy', label: 'Phòng đồ chơi' }] },
    { id: 'wins', label: 'Thắng khi được', when: (o) => !coop(o), default: '3', choices: [{ value: '2', label: '2 ván' }, { value: '3', label: '3 ván' }, { value: '5', label: '5 ván' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
