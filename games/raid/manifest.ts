import type { GameManifest } from '@arcade/sdk'
import './en'
import { MISSIONS } from './world'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'raid', title: 'Biệt Đội Phá Rào', tagline: 'Cùng nhau đào, phá, cứu bạn qua 12 màn dài', accent: '#4f7a3a', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "bắn súng đồng đội chạy và bắn co-op", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đất, gạch, gỗ đều phá được, mất chân đỡ là sập', 'Phá máy phát, dẹp tiếp viện thì cổng thép mới mở', 'Cứu bạn trong lồng để cả đội thêm một tim và bạn đổi sang nhân vật mới', 'Đồng đội gục thì tới đứng cạnh để cứu', 'Đẩy cần chếch lên khi bám tường để leo, hoặc nhảy liên tục', 'Nút Đá đào được đất, hất địch và bật đạn ngược lại', 'Mỗi trại cho chọn một món nâng cấp'],
  resume: (s) => ({ mission: String(Math.min(MISSIONS.length, MISSIONS.findIndex((_, i) => !s['m' + (i + 1)]) + 1 || MISSIONS.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'camp', choices: [{ value: 'camp', label: 'Chiến dịch' }, { value: 'rand', label: 'Màn ngẫu nhiên' }] },
    { id: 'mission', label: 'Màn chơi', scene: true, default: '1', when: (o) => o.mode !== 'rand', choices: MISSIONS.map((m, i) => ({ value: String(i + 1), label: m.name, locked: (s) => i > 0 && !s['m' + i], mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) })) },
    { id: 'swap', label: 'Cứu bạn thì', default: 'on', choices: [{ value: 'on', label: 'Đổi nhân vật' }, { value: 'off', label: 'Giữ nhân vật' }] },
    { id: 'life', label: 'Máu', default: 'hearts', choices: [{ value: 'hearts', label: 'Nhiều tim' }, { value: 'one', label: 'Trúng là gục' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }, { value: 'night', label: 'Ác mộng', locked: (s) => !s.m12 }] },
  ],
} satisfies GameManifest as GameManifest
