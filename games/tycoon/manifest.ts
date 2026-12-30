import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tycoon', title: 'Cờ Tỷ Phú', tagline: 'Đi khắp Việt Nam, mua đất, xây khách sạn', accent: '#2a8a9c', orientation: 'portrait', usesTilt: false, kind: 'board', tags: 'monopoly business tour mua đất xúc xắc', minPlayers: 2, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Tung hai xúc xắc rồi đi, đổ đôi được đi tiếp', 'Dừng ở đất trống thì mua, không mua thì cả bàn đấu giá', 'Ai dừng ở đất của bạn phải trả tiền thuê', 'Đủ bộ một màu thì xây nhà, bốn nhà lên khách sạn', 'Thiếu tiền thì bán nhà hoặc cầm cố đất, hết đường thì phá sản', 'Người cuối cùng còn tiền, hoặc giàu nhất khi hết vòng, là người thắng'],
  options: [
    { id: 'map', label: 'Bàn cờ', scene: true, default: '32', choices: [{ value: '24', label: 'Nhỏ, 24 ô' }, { value: '32', label: 'Vừa, 32 ô' }, { value: '40', label: 'Lớn, 40 ô' }] },
    { id: 'rules', label: 'Luật chơi', default: 'classic', choices: [{ value: 'classic', label: 'Cổ điển' }, { value: 'festival', label: 'Lễ hội' }] },
    { id: 'rounds', label: 'Độ dài', default: '35', choices: [{ value: '20', label: '20 vòng' }, { value: '35', label: '35 vòng' }, { value: '80', label: '80 vòng' }] },
    { id: 'speed', label: 'Nhịp ván', default: 'normal', choices: [{ value: 'slow', label: 'Chậm' }, { value: 'normal', label: 'Vừa' }, { value: 'fast', label: 'Nhanh' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'money', label: 'Tiền ban đầu', default: '1500', choices: [{ value: '1000', label: '1.000K' }, { value: '1500', label: '1.500K' }, { value: '2000', label: '2.000K' }] },
    { id: 'auction', label: 'Đấu giá', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'place', label: 'Cảnh xung quanh', scene: true, default: 'halong', choices: [{ value: 'halong', label: 'Vịnh Hạ Long' }, { value: 'phuquoc', label: 'Biển Phú Quốc' }, { value: 'kebang', label: 'Phong Nha – Kẻ Bàng' }, { value: 'bangioc', label: 'Thác Bản Giốc' }, { value: 'city', label: 'Thành phố' }, { value: 'countryside', label: 'Đồng lúa quê' }, { value: 'hills', label: 'Núi đồi' }, { value: 'highland', label: 'Cao nguyên' }] },
    { id: 'skin', label: 'Kiểu bàn cờ', scene: true, default: 'diamond_isometric', choices: [{ value: 'diamond_isometric', label: 'Ban ngày' }, { value: 'festival_night', label: 'Đêm hội' }, { value: 'classic_square', label: 'Bàn gỗ vuông' }] },
  ],
} satisfies GameManifest as GameManifest
