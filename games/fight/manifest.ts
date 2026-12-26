import type { GameManifest } from '@arcade/sdk'
import './en'
const F = ['Mở màn', 'Bến nước', 'Vuốt nhanh', 'Lông vũ', 'Trùm Gấu', 'Lửa tím', 'Đai vàng', 'Máy đấm', 'Bóng mèo', 'Trùm Máy']
export default {
  id: 'fight', title: 'Võ Đài Thú', tagline: 'Tám võ sĩ, combo, đỡ, vật và tuyệt chiêu', accent: '#a82f3c', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "đối kháng đánh nhau võ", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đấm liền ba cái là hất tung, bấm Chiêu để nối tiếp', 'Giữ Đỡ để chặn; ngồi đỡ chặn quét chân, đứng đỡ chặn đòn bổ', 'Đỡ + Đấm là vật, phá được thế đỡ', 'Tiến + Chiêu ra chiêu hai, đầy nộ thì Xuống + Chiêu ra tuyệt chiêu', 'Người thắng giữ sàn, người thua xếp hàng đợi lượt'],
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'versus', choices: [{ value: 'versus', label: 'Giữ võ đài' }, { value: 'tower', label: 'Leo tháp 10 tầng' }] },
    { id: 'goal', label: 'Thắng khi được', default: '3', when: (o) => o.mode !== 'tower', choices: [{ value: '2', label: '2 trận' }, { value: '3', label: '3 trận' }, { value: '5', label: '5 trận' }] },
    { id: 'floor', label: 'Bắt đầu từ tầng', default: '1', when: (o) => o.mode === 'tower', choices: F.map((label, i) => ({ value: String(i + 1), label, locked: (s) => i > (s.floor ?? 0) })) },
    { id: 'arena', label: 'Võ đài', scene: true, default: 'mix', choices: [{ value: 'mix', label: 'Đổi mỗi trận' }, { value: 'roof', label: 'Sân thượng đêm' }, { value: 'dock', label: 'Cầu cảng' }, { value: 'dojo', label: 'Sân đình thu' }, { value: 'lava', label: 'Lòng núi lửa' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
