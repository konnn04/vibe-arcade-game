import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import './en'
import { TABLES } from './rules'

const duel = (o: Options) => !onLadder(o) && o.mode !== 'quiz', N = 40, cast = ladderCast(TABLES)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tuong', title: 'Cờ Tướng Sân Đình', tagline: 'Cờ tướng, cờ úp và bốn mươi thế cờ', accent: '#8a2f22', orientation: 'portrait', usesTilt: false, kind: 'board', tags: "co tuong cờ tướng cờ úp cờ thế xiangqi chess", minPlayers: 2, maxPlayers: () => 8, maxSeats: (o) => (duel(o) ? 8 : 9), phoneView: () => false,
  cast: (o) => (o.mode === 'quiz' ? ['Ông Đồ'] : cast(o)), resume: (s): Options => ({ ...ladderResume(s), quiz: String(Math.min(N, (s.q ?? 0) + 1)) }),
  howto: ['Ăn hết đường của Tướng bên kia là thắng', 'Chạm quân rồi chạm ô sáng để đi', 'Đông người thì chia hai phe, mỗi người đi một nước', 'Cờ úp: quân nằm sấp đi theo chỗ đang đứng, đi rồi mới lật', 'Cờ thế: chiếu liên tục tới khi chiếu hết', 'Chiếu dai một thế ba lần là thua'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'open', choices: [{ value: 'open', label: 'Đánh cờ' }, ladderChoice(), { value: 'quiz', label: 'Cờ thế', mark: (s) => `★ ${Array.from({ length: N }, (_, i) => s['q' + (i + 1)] ?? 0).reduce((a, b) => a + b, 0)}/${N * 3}` }] }, ladderOption(),
    { id: 'quiz', label: 'Thế số', scene: true, default: '1', when: (o) => o.mode === 'quiz', choices: Array.from({ length: N }, (_, i) => ({ value: String(i + 1), label: String(i + 1), locked: (s) => (s.q ?? 0) < i, mark: (s) => '★'.repeat(s['q' + (i + 1)] ?? 0) })) },
    { id: 'kind', label: 'Loại cờ', scene: true, default: 'std', when: duel, choices: [{ value: 'std', label: 'Cờ thường' }, { value: 'up', label: 'Cờ úp' }] },
    { id: 'clock', label: 'Giờ mỗi bên', default: '10', when: duel, choices: [{ value: '5', label: '5 phút' }, { value: '10', label: '10 phút' }, { value: '20', label: '20 phút' }, { value: '0', label: 'Không tính' }] },
    { id: 'level', label: 'Trình độ máy', default: 'mid', when: duel, choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'look', label: 'Quân cờ', scene: true, default: 'wood', choices: [{ value: 'wood', label: 'Quân gỗ chữ' }, { value: 'fig', label: 'Quân hình' }] },
  ],
} satisfies GameManifest as GameManifest
