import type { GameManifest } from '@arcade/sdk'
import { CHAPTERS } from './campaign'
import './en'

const coop = (o: Record<string, string>) => o.mode === 'coop'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tank',
  title: 'Bắn Tăng',
  tagline: 'Đạn dội tường, mìn và xe tăng đồ chơi',
  accent: '#d86a1f',
  orientation: 'landscape',
  usesTilt: false, kind: 'action', tags: "xe tăng", pad: true,
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Cần trái lái xe; bấm nút Bắn để bắn, giữ rồi kéo để ngắm', 'Đạn dội tường một lần, dội trúng mình cũng mất máu', 'Đặt mìn rồi chạy; gạch vỡ được, nhặt hộp để có đạn lạ', 'Hợp sức: cứ hai ải được chọn một nâng cấp cho xe; vòng đỏ dưới đất là chỗ đạn cối rơi'],
  resume: (s) => ({ chap: String(CHAPTERS.findIndex((_, i) => !s['c' + (i + 1)]) + 1 || CHAPTERS.length) }),
  teams: (o) => (o.mode === 'team' ? { n: 2, size: 4, even: true, both: true } : null),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'ffa', choices: [{ value: 'ffa', label: 'Đấu đơn' }, { value: 'team', label: 'Chia hai đội' }, { value: 'coop', label: 'Hợp sức 24 ải', mark: (s) => `★ ${CHAPTERS.reduce((a, _, i) => a + (s['c' + (i + 1)] ?? 0), 0)}/${CHAPTERS.length * 3}` }] },
    { id: 'chap', label: 'Bắt đầu từ chương', scene: true, when: coop, default: '1', choices: CHAPTERS.map((c, i) => ({ value: String(i + 1), label: c, locked: (s) => i > 0 && !s['c' + i], mark: (s) => '★'.repeat(s['c' + (i + 1)] ?? 0) })) },
    { id: 'map', label: 'Bản đồ', scene: true, when: (o) => !coop(o), default: 'mix', choices: [{ value: 'mix', label: 'Đổi mỗi ván' }, { value: 'yard', label: 'Sân gạch' }, { value: 'desert', label: 'Sa mạc' }, { value: 'snow', label: 'Xứ tuyết' }, { value: 'toy', label: 'Phòng đồ chơi' }, { value: 'port', label: 'Bến cảng đêm' }, { value: 'forge', label: 'Lò rèn' }] },
    { id: 'wins', label: 'Thắng khi được', when: (o) => !coop(o), default: '3', choices: [{ value: '2', label: '2 ván' }, { value: '3', label: '3 ván' }, { value: '5', label: '5 ván' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
