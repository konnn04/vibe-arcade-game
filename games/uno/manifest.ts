import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'uno', title: 'Bài Uno', tagline: 'Cùng màu hoặc cùng số, nhớ hô khi còn một lá', accent: '#2b3f78', orientation: 'portrait', usesTilt: false, minPlayers: 2,
  maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đánh lá cùng màu hoặc cùng số với lá giữa bàn', 'Không có thì rút một lá', 'Còn hai lá thì bấm hô UNO, quên là bị bắt phạt 2 lá', 'Lá +2 và +4 chồng được lên nhau, người cuối rút hết'],
  options: [
    { id: 'set', label: 'Độ dài', default: '1', choices: [{ value: '1', label: 'Một ván' }, { value: '3', label: 'Ba ván' }] },
    { id: 'stack', label: 'Chồng lá phạt', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '20', choices: [{ value: '15', label: '15 giây' }, { value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }] },
  ],
} satisfies GameManifest as GameManifest
