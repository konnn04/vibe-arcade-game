import type { GameManifest } from '@arcade/sdk'
import { MISSIONS } from './campaign'
import './en'

const surv = (o: Record<string, string>) => o.mode === 'surv'

export default {
  id: 'zombie',
  title: 'Đêm Zombie',
  tagline: 'Chiến dịch 12 màn, hoặc cầm cự từng đợt',
  accent: '#3f8f3a',
  orientation: 'landscape',
  usesTilt: true,
  minPlayers: 1,
  maxPlayers: (o) => (o.cam === 'split' ? 4 : 8),
  maxSeats: () => 8,
  phoneView: (o) => o.cam === 'phone',
  howto: ['Cần trái để chạy, cần phải để ngắm, súng tự bắn khi trúng tầm', 'Đồng đội gục thì đứng cạnh để cứu', 'Nhặt thùng tiếp tế để đổi súng'],
  // Mở lại game thì trỏ sẵn vào màn đầu tiên chưa qua.
  resume: (s) => ({ mission: String(Math.min(MISSIONS.length, MISSIONS.findIndex((_, i) => !s['m' + (i + 1)]) + 1 || MISSIONS.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'camp', choices: [{ value: 'camp', label: 'Chiến dịch' }, { value: 'surv', label: 'Sinh tồn' }] },
    { id: 'mission', label: 'Màn chơi', scene: true, default: '1', when: (o) => !surv(o), choices: MISSIONS.map((m, i) => ({ value: String(i + 1), label: m.name, locked: (s) => i > 0 && !s['m' + i] })) },
    { id: 'cam', label: 'Góc nhìn', default: 'shared', choices: [{ value: 'shared', label: 'Chung một camera (8)' }, { value: 'split', label: 'Chia màn hình (4)' }, { value: 'phone', label: 'Trên điện thoại (8)' }] },
    { id: 'map', label: 'Bản đồ', scene: true, when: surv, default: 'town', choices: [{ value: 'town', label: 'Thị trấn' }, { value: 'grave', label: 'Nghĩa trang' }, { value: 'farm', label: 'Nông trại' }, { value: 'harbor', label: 'Bến cảng' }, { value: 'bridge', label: 'Cây cầu' }, { value: 'lab', label: 'Phòng lab' }] },
    { id: 'waves', label: 'Số đợt', when: surv, default: '5', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '10', label: '10' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
