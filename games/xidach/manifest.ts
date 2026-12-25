import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'xidach', title: 'Xì Dách', tagline: 'Gần 21 nhất thì ăn, mỗi người làm cái một lần', accent: '#7a2436', orientation: 'portrait', usesTilt: false, minPlayers: 2,
  maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Rút bài sao cho gần 21 nút mà không vượt', 'Nhà con đủ 16 nút mới được dằn, nhà cái đủ 15 mới được xét', 'Xì bàng (hai lá xì) ăn gấp 3, xì dách và ngũ linh ăn gấp 2', 'Hai bên cùng quắc thì hoà', 'Chỉ chơi điểm, mỗi người bắt đầu với 100'],
  options: [
    { id: 'turns', label: 'Mỗi người làm cái', default: '1', choices: [{ value: '1', label: 'Một lần' }, { value: '2', label: 'Hai lần' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
