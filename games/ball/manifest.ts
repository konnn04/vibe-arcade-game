import type { GameManifest } from '@arcade/sdk'
import './en'
import { CUP, PITCHES } from './data'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'ball', title: 'Bóng Phủi Xóm Mình', tagline: 'Đá banh mini, một trận vài phút', accent: '#22a85a', orientation: 'landscape', usesTilt: false, kind: 'team', tags: "đá banh bóng đá sút football soccer fifa penalty luân lưu mini", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Có bóng: Chuyền tới bạn theo hướng cần gạt, giữ lâu thì chuyền bổng. Giữ Sút để lấy đà rồi thả', 'Không có bóng: Xoạc để cướp, hoặc Gọi bóng để đồng đội máy chuyền cho bạn', 'Giữ Chạy để tăng tốc, hết hơi thì đợi hồi', 'Bóng dội tường lưới, không có ném biên nên chơi liên tục', 'Chuyền và cướp bóng làm đầy thanh lửa. Đầy thanh thì cú sút kế tiếp là Sút lửa', 'Luân lưu: người sút chọn góc, người bắt đoán hướng, lần lượt từng người'],
  resume: (s): Record<string, string> => { let i = 1; while (i < CUP.length && s['c' + i]) i++; return i > 1 ? { cup: String(i) } : {} },
  teams: (o) => (o.mode !== 'cup' ? { n: 2, size: 8, even: true } : null),
  options: [
    { id: 'mode', label: 'Kiểu chơi', default: 'match', choices: [{ value: 'match', label: 'Đá giao hữu' }, { value: 'cup', label: 'Cúp Xóm' }, { value: 'pen', label: 'Luân lưu' }] },
    { id: 'cup', label: 'Đối thủ', scene: true, default: '1', when: (o) => o.mode === 'cup', choices: CUP.map((c, i) => ({ value: String(i + 1), label: c.name, locked: (s) => i > 0 && !s['c' + i], mark: (s) => (s['c' + (i + 1)] ? '★' : '') })) },
    { id: 'pitch', label: 'Sân', scene: true, default: '0', when: (o) => o.mode !== 'cup', choices: PITCHES.map((p, i) => ({ value: String(i), label: p.name })) },
    { id: 'size', label: 'Số người mỗi đội', default: '4', when: (o) => o.mode !== 'pen', choices: [{ value: '3', label: '3 người' }, { value: '4', label: '4 người' }, { value: '5', label: '5 người' }] },
    { id: 'time', label: 'Thời gian', default: '180', when: (o) => o.mode === 'match', choices: [{ value: '120', label: '2 phút' }, { value: '180', label: '3 phút' }, { value: '300', label: '5 phút' }, { value: '480', label: '8 phút' }] },
    { id: 'level', label: 'Máy chơi', default: 'mid', when: (o) => o.mode !== 'cup', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
