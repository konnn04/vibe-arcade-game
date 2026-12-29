import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'ludo', title: 'Cờ Cá Ngựa', tagline: 'Đá nhau về chuồng, bàn nở tới tám cánh', accent: '#8a4a2c', orientation: 'portrait', usesTilt: false, kind: 'board', tags: "cờ cá ngựa", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đổ được 1 hoặc 6 thì đưa ngựa ra quân', 'Đổ được 6 thì đi thêm lượt, ba lần 6 liền thì mất lượt', 'Dừng đúng ô có ngựa địch thì đá nó về sân', 'Luật dân gian: không được nhảy qua đầu ngựa khác', 'Đi hết vòng thì lên chuồng, ai về đủ ngựa trước là thắng', 'Dừng ở ô sao để nhặt thẻ phép'],
  options: [
    { id: 'horses', label: 'Số ngựa mỗi người', scene: true, default: '2', choices: [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }] },
    { id: 'magic', label: 'Thẻ phép', scene: true, default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'jump', label: 'Nhảy qua đầu ngựa', default: 'no', choices: [{ value: 'no', label: 'Không' }, { value: 'free', label: 'Được' }] },
    { id: 'team', label: 'Chia đội', default: 'off', choices: [{ value: 'off', label: 'Không' }, { value: 'on', label: 'Hai người đối diện' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '20', choices: [{ value: '10', label: '10 giây' }, { value: '20', label: '20 giây' }, { value: '40', label: '40 giây' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
