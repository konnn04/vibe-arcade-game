import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { TABLES } from './rules'
import './en'

const open = (o: Options) => !onLadder(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'xidach', title: 'Xì Dách', tagline: 'Gần 21 nhất thì ăn, mỗi người làm cái một lần', accent: '#7a2436', orientation: 'portrait', usesTilt: false, kind: 'card', tags: "bài blackjack", minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 3 : 8), maxSeats: () => 8, toss: true, phoneView: () => false,
  howto: ['Rút bài sao cho gần 21 nút mà không vượt', 'Nhà con đủ 16 nút mới được dằn, nhà cái đủ 15 mới được xét', 'Xì bàng (hai lá xì) ăn gấp 3, xì dách và ngũ linh ăn gấp 2', 'Hai bên cùng quắc thì hoà', 'Lá mánh dùng một lần: nhìn trước, đổi lá, bùa đỡ, gấp đôi', 'Chỉ chơi điểm, mỗi người bắt đầu với 100'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'open', choices: [{ value: 'open', label: 'Bàn thường' }, ladderChoice()] }, ladderOption(),
    { id: 'trick', when: open, label: 'Lá mánh', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'turns', when: open, label: 'Mỗi người làm cái', default: '1', choices: [{ value: '1', label: 'Một lần' }, { value: '2', label: 'Hai lần' }, { value: '3', label: 'Ba lần' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
