import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'zombie',
  title: 'Đêm Zombie',
  tagline: 'Cùng nhau sống sót qua từng đợt',
  accent: '#3f8f3a',
  orientation: 'landscape',
  usesTilt: true,
  minPlayers: 1,
  maxPlayers: (o) => (o.cam === 'split' ? 4 : 8),
  maxSeats: () => 8,
  phoneView: (o) => o.cam === 'phone',
  howto: ['Cần trái để chạy, cần phải để ngắm, súng tự bắn khi trúng tầm', 'Đồng đội gục thì đứng cạnh để cứu', 'Nhặt thùng tiếp tế để đổi súng'],
  options: [
    { id: 'cam', label: 'Góc nhìn', default: 'shared', choices: [{ value: 'shared', label: 'Chung một camera (8)' }, { value: 'split', label: 'Chia màn hình (4)' }, { value: 'phone', label: 'Trên điện thoại (8)' }] },
    { id: 'map', label: 'Bản đồ', default: 'town', choices: [{ value: 'town', label: 'Thị trấn' }, { value: 'grave', label: 'Nghĩa trang' }] },
    { id: 'waves', label: 'Số đợt', default: '5', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '10', label: '10' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
