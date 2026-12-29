import type { GameManifest } from '@arcade/sdk'
import { PUZZLES } from './puzzles'
import './en'

const carom = (o: Record<string, string>) => o.mode === 'carom', quiz = (o: Record<string, string>) => o.mode === 'quiz'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'pool',
  title: 'Bida 3D',
  tagline: 'Bida lỗ 8 bi, 9 bi và bida phăng',
  accent: '#0f7a62',
  orientation: 'portrait',
  usesTilt: false, kind: 'board', tags: "bida bi-a",
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Vuốt trên điện thoại để ngắm, vuốt chậm để chỉnh thật kỹ', 'Kéo thanh lực xuống rồi thả tay để đánh', 'Chạm vào bi trắng để chọn điểm đánh: xoáy trên, dưới, trái, phải'],
  resume: (s) => ({ stage: String(PUZZLES.findIndex((_, i) => !s['q' + (i + 1)]) + 1 || PUZZLES.length) }),
  options: [
    { id: 'mode', label: 'Thể loại', scene: true, default: '8', choices: [{ value: '8', label: 'Lỗ 8 bi' }, { value: '9', label: 'Lỗ 9 bi' }, { value: 'carom', label: 'Bida phăng' }, { value: 'quiz', label: 'Giải thế bi', mark: (s) => `★ ${PUZZLES.reduce((a, _, i) => a + (s['q' + (i + 1)] ?? 0), 0)}/${PUZZLES.length * 3}` }] },
    { id: 'stage', label: 'Thế số', scene: true, default: '1', when: quiz, choices: PUZZLES.map((p, i) => ({ value: String(i + 1), label: `${i + 1}`, locked: (s) => i > 1 && !s['q' + i] && !s['q' + (i - 1)], mark: (s) => '★'.repeat(s['q' + (i + 1)] ?? 0) })) },
    { id: 'rule', label: 'Luật phăng', when: carom, default: 'free', choices: [{ value: 'free', label: 'Tự do' }, { value: '3', label: 'Ba băng' }] },
    { id: 'race', label: 'Thắng khi được', when: (o) => !carom(o) && !quiz(o), default: '1', choices: [{ value: '1', label: '1 ván' }, { value: '2', label: '2 ván' }, { value: '3', label: '3 ván' }] },
    { id: 'points', label: 'Thắng khi được', when: carom, default: '10', choices: [{ value: '5', label: '5 điểm' }, { value: '10', label: '10 điểm' }, { value: '20', label: '20 điểm' }] },
    { id: 'aid', label: 'Đường ngắm', default: 'long', choices: [{ value: 'long', label: 'Dài' }, { value: 'short', label: 'Ngắn' }, { value: 'off', label: 'Tắt' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '60', choices: [{ value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }, { value: '120', label: '2 phút' }] },
    { id: 'level', when: (o) => !quiz(o), label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
