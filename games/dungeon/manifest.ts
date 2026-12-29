import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'dungeon', title: 'Hầm Ngục Thú Bông', tagline: 'Cả nhóm xuống hầm bắn quái, nhặt vũ khí lạ, hạ trùm', accent: '#7a4ad0', orientation: 'landscape', usesTilt: false, pad: true, kind: 'action', tags: "hầm ngục dungeon bắn súng roguelike shooter boss trùm thú bông co-op", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8,
  phoneView: (o) => o.cam === 'phone',
  howto: ['Đẩy cần để chạy. Giữ Bắn là tự ngắm con gần nhất, kéo nút để tự chọn hướng', 'Vào phòng thì cửa sập, dọn sạch quái mới mở. Rương ai cũng có phần', 'Giáp tự hồi khi không trúng đòn, máu thì không. Né đạn, đừng đỡ', 'Vũ khí cận chiến chém bay được đạn của quái', 'Đồng đội gục thì tới đứng cạnh để cứu', 'Qua mỗi tầng chọn một lá bùa. Gộp hai vũ khí ở lò rèn để ra món mạnh hơn'],
  options: [
    { id: 'cam', label: 'Cách chơi', scene: true, default: 'tv', choices: [{ value: 'tv', label: 'Chơi trên màn lớn' }, { value: 'phone', label: 'Chơi trên điện thoại' }] },
    { id: 'mode', label: 'Chế độ', scene: true, default: 'run', choices: [{ value: 'run', label: 'Chuyến đi' }, { value: 'daily', label: 'Hầm hôm nay' }, { value: 'rush', label: 'Đấu trùm liên tiếp', locked: (s) => !s.w }, { value: 'endless', label: 'Xuống mãi', locked: (s) => !s.w, mark: (s) => (s.e ? String(s.e) : '') }] },
    { id: 'len', label: 'Độ dài', default: 'quick', when: (o) => o.mode === 'run' || o.mode === 'daily', choices: [{ value: 'quick', label: 'Ba chương, 15 đến 20 phút' }, { value: 'full', label: 'Năm chương, 35 đến 45 phút' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }, { value: 'hell', label: 'Ác mộng', locked: (s) => !s.w }] },
  ],
} satisfies GameManifest as GameManifest
