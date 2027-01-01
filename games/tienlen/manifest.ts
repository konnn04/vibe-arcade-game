import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { TABLES } from './rules'
import './en'

const open = (o: Options) => !onLadder(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tienlen', title: 'Tiến Lên', tagline: 'Miền Nam hoặc miền Bắc: chặt heo, cóng, tới trắng', accent: '#1f6a4c', orientation: 'portrait', usesTilt: false, kind: 'card', tags: "bài", minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 3 : 4), maxSeats: () => 4, toss: true, phoneView: () => false,
  howto: ['Mỗi người 13 lá, ai hết bài trước thì về nhất', 'Đánh lẻ, đôi, ba lá, sảnh; chặn bằng bộ cùng loại lớn hơn', 'Heo lớn nhất, chỉ thua tứ quý và đôi thông', 'Bốn đôi thông được chặt bất cứ lúc nào', 'Chưa đánh lá nào mà có người về nhất là bị cóng'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'open', choices: [{ value: 'open', label: 'Bàn thường' }, ladderChoice()] }, ladderOption(),
    { id: 'law', when: open, label: 'Luật', scene: true, default: 'nam', choices: [{ value: 'nam', label: 'Miền Nam' }, { value: 'bac', label: 'Miền Bắc' }] },
    { id: 'set', when: open, label: 'Độ dài', default: '1', choices: [{ value: '1', label: 'Một ván' }, { value: '5', label: 'Năm ván' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'white', label: 'Tới trắng', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '15', label: '15 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
