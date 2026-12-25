import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'tienlen', title: 'Tiến Lên', tagline: 'Luật miền Nam: chặt heo, cóng, tới trắng', accent: '#1f6a4c', orientation: 'portrait', usesTilt: false, minPlayers: 2,
  maxPlayers: () => 4, maxSeats: () => 4, phoneView: () => false,
  howto: ['Mỗi người 13 lá, ai hết bài trước thì về nhất', 'Đánh lẻ, đôi, ba lá, sảnh; chặn bằng bộ cùng loại lớn hơn', 'Heo lớn nhất, chỉ thua tứ quý và đôi thông', 'Bốn đôi thông được chặt bất cứ lúc nào', 'Chưa đánh lá nào mà có người về nhất là bị cóng'],
  options: [
    { id: 'set', label: 'Độ dài', default: '1', choices: [{ value: '1', label: 'Một ván' }, { value: '5', label: 'Năm ván' }] },
    { id: 'white', label: 'Tới trắng', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '15', label: '15 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
