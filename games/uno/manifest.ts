import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { TABLES } from './rules'
import './en'

const open = (o: Options) => !onLadder(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'uno', title: 'Lá Cuối', tagline: 'Cùng màu hoặc cùng số, nhớ hô khi còn một lá', accent: '#2b3f78', orientation: 'portrait', usesTilt: false, kind: 'card', tags: "bài uno", minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 4 : 8), maxSeats: () => 8, toss: true, phoneView: () => false,
  howto: ['Đánh lá cùng màu hoặc cùng số với lá giữa bàn', 'Không có thì rút một lá', 'Còn hai lá thì bấm hô lá cuối, quên là bị bắt phạt 2 lá', 'Lá +2 và +4 chồng được lên nhau, người cuối rút hết'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'open', choices: [{ value: 'open', label: 'Bàn thường' }, ladderChoice()] }, ladderOption(),
    { id: 'set', when: open, label: 'Độ dài', default: '1', choices: [{ value: '1', label: 'Một ván' }, { value: '3', label: 'Ba ván' }] },
    { id: 'house', when: open, label: 'Luật thêm', default: 'none', choices: [{ value: 'none', label: 'Không' }, { value: 'seven', label: 'Số 7 đổi bài, số 0 xoay bài' }, { value: 'hunt', label: 'Rút tới khi có' }, { value: 'all', label: 'Cả hai' }] },
    { id: 'cards', when: open, label: 'Số lá đầu ván', default: '7', choices: [{ value: '5', label: '5' }, { value: '7', label: '7' }, { value: '10', label: '10' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'stack', label: 'Chồng lá phạt', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '20', choices: [{ value: '15', label: '15 giây' }, { value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }] },
  ],
} satisfies GameManifest as GameManifest
