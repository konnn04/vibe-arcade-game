import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'fruit', title: 'Chém Hoa Quả', tagline: 'Vuốt điện thoại, trái cây trên TV xẻ đôi', accent: '#d8382c', orientation: 'landscape', usesTilt: false, kind: 'action', tags: 'chem trai cay hoa qua fruit ninja dao kiem camera ban tay', minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false, cam: (o) => o.ctl === 'cam',
  teams: (o) => (o.mode === 'team' ? { n: 2, size: 4, even: true } : null),
  howto: ['Vuốt trên điện thoại, lưỡi dao của bạn quét đúng chỗ đó trên TV', 'Một nhát trúng từ ba trái trở lên được thưởng thêm', 'Đừng chạm bom: mất điểm và dao mẻ một lúc', 'Dừa và sầu riêng vỏ cứng, phải chém vài nhát'],
  options: [
    { id: 'mode', label: 'Chế độ', default: 'duel', choices: [{ value: 'duel', label: 'Đấu điểm' }, { value: 'team', label: 'Hai đội' }, { value: 'coop', label: 'Cùng giữ vườn' }] },
    { id: 'ctl', label: 'Điều khiển', scene: true, default: 'touch', choices: [{ value: 'touch', label: 'Vuốt' }, { value: 'cam', label: 'Cam điện thoại' }] },
    { id: 'time', label: 'Thời gian', default: '90', when: (o) => o.mode !== 'coop', choices: [{ value: '60', label: '1 phút' }, { value: '90', label: '1 phút rưỡi' }, { value: '150', label: '2 phút rưỡi' }] },
    { id: 'aid', label: 'Dao to', default: 'mid', choices: [{ value: 'easy', label: 'To' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Mảnh' }] },
    { id: 'bots', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
