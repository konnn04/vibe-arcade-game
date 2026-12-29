import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import './en'
import { TABLES } from './rules'

const N = 30, cast = ladderCast(TABLES), turn = (o: Options) => o.mode === 'duel' || o.mode === 'free' || !o.mode
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'caro', title: 'Caro Sân Trường', tagline: 'Năm nét thẳng hàng trên trang vở ô ly', accent: '#2458c8', orientation: 'portrait', usesTilt: false, kind: 'board', tags: "co caro cờ ca rô gomoku tic tac toe x o", minPlayers: 2, maxPlayers: () => 8, maxSeats: (o) => (o.mode === 'quiz' || onLadder(o) ? 9 : 8), phoneView: () => false,
  cast: (o) => (o.mode === 'quiz' ? ['Thầy Chủ Nhiệm'] : cast(o)), resume: (s): Options => ({ ...ladderResume(s), quiz: String(Math.min(N, (s.q ?? 0) + 1)) }),
  howto: ['Xếp năm nét thẳng hàng là thắng', 'Chạm ô để ướm, chạm lần nữa để đánh', 'Đấu phe: người cùng phe thay nhau đánh', 'Mỗi người một nét: từ bốn người thì bốn ô thẳng hàng là thắng', 'Caro chớp: ai cũng đánh cùng lúc, bốn ô thẳng hàng ăn điểm', 'Caro chớp: chiếm ngôi sao thì tẩy sạch nét người khác quanh đó'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'duel', choices: [{ value: 'duel', label: 'Đấu X và O' }, { value: 'free', label: 'Mỗi người một nét' }, { value: 'flash', label: 'Caro chớp', mark: (s) => (s.fl ? tr1(s.fl) : '') }, ladderChoice(), { value: 'quiz', label: 'Thế đố', mark: (s) => `★ ${Array.from({ length: N }, (_, i) => s['q' + (i + 1)] ?? 0).reduce((a, b) => a + b, 0)}/${N * 3}` }] }, ladderOption(),
    { id: 'quiz', label: 'Thế số', scene: true, default: '1', when: (o) => o.mode === 'quiz', choices: Array.from({ length: N }, (_, i) => ({ value: String(i + 1), label: String(i + 1), locked: (s) => (s.q ?? 0) < i, mark: (s) => '★'.repeat(s['q' + (i + 1)] ?? 0) })) },
    { id: 'size', label: 'Khổ giấy', scene: true, default: '15', when: turn, choices: [{ value: '13', label: '13 ô' }, { value: '15', label: '15 ô' }, { value: '19', label: '19 ô' }] },
    { id: 'cap', label: 'Chặn hai đầu', default: '0', when: (o) => o.mode === 'duel' || !o.mode, choices: [{ value: '0', label: 'Vẫn tính' }, { value: '1', label: 'Không tính' }] },
    { id: 'games', label: 'Số ván thắng', default: '2', when: turn, choices: [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
    { id: 'clock', label: 'Giờ mỗi nước', default: '30', when: turn, choices: [{ value: '10', label: '10 giây' }, { value: '30', label: '30 giây' }, { value: '0', label: 'Không tính' }] },
    { id: 'time', label: 'Thời gian', default: '90', when: (o) => o.mode === 'flash', choices: [{ value: '60', label: '1 phút' }, { value: '90', label: '1 phút rưỡi' }, { value: '150', label: '2 phút rưỡi' }] },
    { id: 'level', label: 'Trình độ máy', default: 'mid', when: (o) => turn(o) || o.mode === 'flash', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
function tr1(n: number) { return '★ ' + n }
