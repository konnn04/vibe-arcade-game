import type { GameManifest } from '@arcade/sdk'
import { MISSIONS } from './campaign'
import './en'

const surv = (o: Record<string, string>) => o.mode === 'surv'

export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'zombie',
  title: 'Đêm Zombie',
  tagline: 'Chiến dịch 12 màn, hoặc cầm cự từng đợt',
  accent: '#3f8f3a',
  orientation: 'landscape',
  usesTilt: true, kind: 'action', tags: "bắn súng thây ma", pad: true,
  minPlayers: 1,
  maxPlayers: (o) => (o.cam === 'split' ? 4 : 8),
  maxSeats: () => 8,
  phoneView: (o) => o.cam === 'phone',
  howto: ['Cần trái để chạy, giữ nút Bắn rồi kéo để vừa ngắm vừa bắn', 'Đồng đội gục thì đứng cạnh để cứu', 'Nhặt thùng tiếp tế để đổi súng', 'Sinh tồn: xong mỗi đợt được chọn một kỹ năng trên điện thoại'],
  // Mở lại game thì trỏ sẵn vào màn đầu tiên chưa qua.
  resume: (s) => ({ mission: String(Math.min(MISSIONS.length, MISSIONS.findIndex((_, i) => !s['m' + (i + 1)]) + 1 || MISSIONS.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'camp', choices: [{ value: 'camp', label: 'Chiến dịch', mark: (s) => `★ ${MISSIONS.reduce((a, _, i) => a + (s['m' + (i + 1)] ?? 0), 0)}/${MISSIONS.length * 3}` }, { value: 'surv', label: 'Sinh tồn' }] },
    { id: 'mission', label: 'Màn chơi', scene: true, default: '1', when: (o) => !surv(o), choices: MISSIONS.map((m, i) => ({ value: String(i + 1), label: m.name, locked: (s) => i > 0 && !s['m' + i], mark: (s) => '★'.repeat(s['m' + (i + 1)] ?? 0) })) },
    { id: 'cam', label: 'Góc nhìn', default: 'shared', choices: [{ value: 'shared', label: 'Chung một camera (8)' }, { value: 'split', label: 'Chia màn hình (4)' }, { value: 'phone', label: 'Trên điện thoại (8)' }] },
    { id: 'map', label: 'Bản đồ', scene: true, when: surv, default: 'town', choices: Object.entries({ town: 'Thị trấn', grave: 'Nghĩa trang', farm: 'Nông trại', harbor: 'Bến cảng', bridge: 'Cây cầu', lab: 'Phòng lab' }).map(([value, label]) => ({ value, label, mark: (s) => (s['w_' + value] ? `▲ ${s['w_' + value]}` : '') })) },
    { id: 'waves', label: 'Số đợt', when: surv, default: '5', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '10', label: '10' }, { value: '0', label: 'Vô tận' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
