import type { GameManifest } from '@arcade/sdk'
import './en'
const F = ['Mở màn', 'Bến nước', 'Vuốt nhanh', 'Lá cọ', 'Trùm Gấu', 'Lửa tím', 'Đai vàng', 'Tia sét', 'Bóng mèo', 'Trùm Cọp']
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'fight', title: 'Võ Đài Thú', tagline: 'Mười hai võ sĩ, liên hoàn, đỡ, vật, tuyệt chiêu và đấu đội', accent: '#a82f3c', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "đối kháng đánh nhau võ", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đấm liền ba cái là hất tung, bấm Chiêu để nối tiếp', 'Giữ Đỡ để chặn; ngồi đỡ chặn quét chân, đứng đỡ chặn đòn bổ; đỡ mãi thì vỡ thế', 'Đỡ + Đấm là vật, phá được thế đỡ; bấm vật đúng lúc để thoát', 'Chiêu, Tiến + Chiêu, Lùi + Chiêu là ba chiêu; đầy nộ thì Xuống + Chiêu ra tuyệt chiêu', 'Đỡ + Chiêu cường hoá; đang bị đánh bấm Chiêu để thoát đòn', 'Đấu đội: bấm Đổi để đồng đội vào sân, Xuống + Đổi gọi hỗ trợ'],
  resume: (s): Record<string, string> => ({ sv: JSON.stringify(s) }),
  teams: (o) => (o.mode === 'team' ? { n: 2, size: 4, even: true } : null),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'versus', choices: [{ value: 'versus', label: 'Giữ võ đài' }, { value: 'tower', label: 'Leo tháp 10 tầng' }, { value: 'team', label: 'Đấu đội' }, { value: 'train', label: 'Luyện tập', mark: (s) => `✓ ${Object.keys(s).filter((k) => /^k\d+_\d$/.test(k)).length}/48` }] },
    { id: 'size', label: 'Mỗi đội', scene: true, default: '2', when: (o) => o.mode === 'team', choices: [{ value: '2', label: '2 con' }, { value: '3', label: '3 con' }] },
    { id: 'sets', label: 'Thắng khi được', default: '1', when: (o) => o.mode === 'team', choices: [{ value: '1', label: '1 hiệp' }, { value: '2', label: '2 hiệp' }] },
    { id: 'dummy', label: 'Hình nộm', default: 'stand', when: (o) => o.mode === 'train', choices: [{ value: 'stand', label: 'Đứng yên' }, { value: 'block', label: 'Đỡ đòn' }, { value: 'attack', label: 'Đánh trả' }, { value: 'jump', label: 'Nhảy' }, { value: 'bot', label: 'Đấu thật' }] },
    { id: 'goal', label: 'Thắng khi được', default: '3', when: (o) => !o.mode || o.mode === 'versus', choices: [{ value: '2', label: '2 trận' }, { value: '3', label: '3 trận' }, { value: '5', label: '5 trận' }] },
    { id: 'floor', label: 'Bắt đầu từ tầng', default: '1', when: (o) => o.mode === 'tower', choices: F.map((label, i) => ({ value: String(i + 1), label, locked: (s) => i > (s.floor ?? 0) })) },
    { id: 'health', label: 'Máu mỗi lớp', default: '125', when: o => o.mode !== 'train', choices: ['100', '125', '150', '200'].map(value => ({ value, label: value + '%' })) },
    { id: 'layers', label: 'Số lớp máu', default: '1', when: o => o.mode !== 'train', choices: ['1', '2', '3'].map(value => ({ value, label: '×' + value })) },
    { id: 'regen', label: 'Hồi máu', default: '2', when: o => o.mode !== 'train', choices: [{ value: '0', label: 'Tắt' }, { value: '2', label: '2 HP/s' }, { value: '5', label: '5 HP/s' }] },
    { id: 'arena', label: 'Võ đài', scene: true, default: 'mix', choices: [{ value: 'mix', label: 'Đổi mỗi trận' }, { value: 'roof', label: 'Sân thượng đêm' }, { value: 'dock', label: 'Cầu cảng' }, { value: 'dojo', label: 'Sân đình thu' }, { value: 'lava', label: 'Lòng núi lửa' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
