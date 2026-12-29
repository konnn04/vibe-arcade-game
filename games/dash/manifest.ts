import type { GameManifest } from '@arcade/sdk'
import './en'
import { MAPS } from './course'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'dash', title: 'Vượt Ải Chợ Nổi', tagline: 'Đại hội hai mươi sáu bài thi chợ nổi, tranh vương miện', accent: '#1f7f7c', orientation: 'landscape', usesTilt: false, kind: 'party', tags: "vượt chướng ngại vật", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Nhảy rồi bổ nhào để bay xa hơn', 'Giữ Nắm khi chạm mép sàn để đu lên', 'Nắm để ghì bạn khác, bổ nhào trúng thì họ ngã', 'Rơi xuống nước thì phao đưa về mốc gần nhất', 'Bị bỏ xa quá phao cũng kéo bạn lên', 'Đại hội vương miện: ba vòng loại dần rồi chung kết', 'Bị loại thì ngồi khán đài ném bóng nước, đoán nhà vô địch', 'Xu và vương miện mở mũ, áo, hoạ tiết trong Tủ đồ', 'Chế độ một bài có huy chương theo thời gian'],
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'points', choices: [{ value: 'points', label: 'Hội thi cộng điểm' }, { value: 'knock', label: 'Loại dần' }, { value: 'show', label: 'Đại hội vương miện' }, { value: 'one', label: 'Một bài, tính giờ' }] },
    { id: 'rounds', label: 'Số bài thi', default: '5', when: (o) => o.mode === 'points', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '8', label: '8' }] },
    { id: 'map', label: 'Bài thi', scene: true, default: 'tre', when: (o) => o.mode === 'one', choices: MAPS.map((m) => ({ value: m.id, label: m.name, mark: (s) => (s['t' + m.id] ? '★'.repeat(s['m' + m.id] ?? 0) + ' ' + (s['t' + m.id] / 100).toFixed(1) : '') })) },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
