import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { TABLES } from './sim'
import './en'

const open = (o: Options) => !onLadder(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'buckshot',
  title: 'Vòng Quay Đạn',
  tagline: 'Một khẩu súng săn, đạn thật lẫn đạn giả',
  accent: '#7a2438',
  orientation: 'portrait',
  usesTilt: false, kind: 'party', tags: "súng cân não",
  minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 5 : 8),
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Nhớ số đạn thật và đạn giả lúc nạp', 'Tới lượt: bắn người khác, hoặc tự bắn mình', 'Tự bắn trúng đạn giả thì được đi tiếp', 'Kính lúp và điện thoại lạ chỉ báo riêng cho bạn'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'ffa', choices: [{ value: 'ffa', label: 'Mạnh ai nấy chơi' }, { value: 'team', label: 'Chia hai đội' }, ladderChoice()] }, ladderOption(),
    { id: 'set', when: open, label: 'Độ dài', default: '1', choices: [{ value: '1', label: 'Một ván' }, { value: '3', label: 'Ba ván, khó dần' }] },
    { id: 'hp', label: 'Số mạng', default: '4', when: (o) => open(o) && o.set !== '3', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }] },
    { id: 'items', label: 'Đồ nghề', default: 'on', when: (o) => open(o) && o.set !== '3', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
