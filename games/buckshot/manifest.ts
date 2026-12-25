import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'buckshot',
  title: 'Vòng Quay Đạn',
  tagline: 'Một khẩu súng săn, đạn thật lẫn đạn giả',
  accent: '#7a2438',
  orientation: 'portrait',
  usesTilt: false,
  minPlayers: 2,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Nhớ số đạn thật và đạn giả lúc nạp', 'Tới lượt: bắn người khác, hoặc tự bắn mình', 'Tự bắn trúng đạn giả thì được đi tiếp', 'Đồ nghề của bạn chỉ hiện trên điện thoại này'],
  options: [
    { id: 'hp', label: 'Số mạng', default: '4', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }] },
    { id: 'items', label: 'Đồ nghề', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
