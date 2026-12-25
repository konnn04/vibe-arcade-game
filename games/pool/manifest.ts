import type { GameManifest } from '@arcade/sdk'
import './en'

const carom = (o: Record<string, string>) => o.mode === 'carom'
export default {
  id: 'pool',
  title: 'Bida 3D',
  tagline: 'Bida lỗ 8 bi, 9 bi và bida phăng',
  accent: '#0f7a62',
  orientation: 'portrait',
  usesTilt: false,
  minPlayers: 2,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Vuốt trên điện thoại để ngắm, vuốt chậm để chỉnh thật kỹ', 'Kéo thanh lực xuống rồi thả tay để đánh', 'Chạm vào bi trắng để chọn điểm đánh: xoáy trên, dưới, trái, phải'],
  options: [
    { id: 'mode', label: 'Thể loại', scene: true, default: '8', choices: [{ value: '8', label: 'Lỗ 8 bi' }, { value: '9', label: 'Lỗ 9 bi' }, { value: 'carom', label: 'Bida phăng' }] },
    { id: 'rule', label: 'Luật phăng', when: carom, default: 'free', choices: [{ value: 'free', label: 'Tự do' }, { value: '3', label: 'Ba băng' }] },
    { id: 'race', label: 'Thắng khi được', when: (o) => !carom(o), default: '1', choices: [{ value: '1', label: '1 ván' }, { value: '2', label: '2 ván' }, { value: '3', label: '3 ván' }] },
    { id: 'points', label: 'Thắng khi được', when: carom, default: '10', choices: [{ value: '5', label: '5 điểm' }, { value: '10', label: '10 điểm' }, { value: '20', label: '20 điểm' }] },
    { id: 'aid', label: 'Đường ngắm', default: 'long', choices: [{ value: 'long', label: 'Dài' }, { value: 'short', label: 'Ngắn' }, { value: 'off', label: 'Tắt' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '60', choices: [{ value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }, { value: '120', label: '2 phút' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
