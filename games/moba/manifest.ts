import type { GameManifest } from '@arcade/sdk'
import './en'
import { sizeOf } from './data'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'moba', title: 'Trống Đồng Đại Chiến', tagline: 'Hai làng đấu tướng ngay trên điện thoại', accent: '#c8862a', orientation: 'landscape', usesTilt: false, kind: 'team', tags: "moba liên quân liên minh tốc chiến đấu tướng trống đồng chòi lính rơm arena", pad: true, minPlayers: 1,
  maxPlayers: (o) => sizeOf(o) * (o.side === 'one' ? 1 : 2), maxSeats: (o) => sizeOf(o) * 2, phoneView: () => true,
  howto: ['Mỗi người xem trận đấu của mình ngay trên điện thoại, TV là màn tường thuật cho khán giả', 'Đẩy cần để chạy, giữ Đánh để đánh kẻ gần nhất', 'Chiêu: chạm là tự ngắm, giữ rồi kéo để chọn hướng, kéo vào dấu × để huỷ', 'Đánh nhát cuối lên lính rơm được nhiều vàng. Mua đồ lúc nào cũng được', 'Phá chòi theo thứ tự từ ngoài vào, rồi phá trống đồng của làng kia là thắng', 'Đừng vào tầm chòi địch khi không có lính rơm đi trước', 'Nấp trong bụi cỏ thì địch không thấy. Hạ Thuồng Luồng giữa sông, cả làng mạnh lên'],
  teams: (o) => (o.side !== 'one' ? { n: 2, size: sizeOf(o), even: true } : null),
  options: [
    { id: 'mode', label: 'Bản đồ', scene: true, default: 'full', choices: [{ value: 'full', label: 'Hai đường, 8 đến 11 phút' }, { value: 'quick', label: 'Một đường, 5 đến 6 phút' }] },
    { id: 'size', label: 'Số người mỗi đội', scene: true, default: '3', choices: [{ value: '1', label: '1 đấu 1' }, { value: '2', label: '2 đấu 2' }, { value: '3', label: '3 đấu 3' }, { value: '4', label: '4 đấu 4' }] },
    { id: 'side', label: 'Chia phe', default: 'mix', choices: [{ value: 'mix', label: 'Chia đều hai làng' }, { value: 'one', label: 'Chung làng đánh máy' }] },
    { id: 'level', label: 'Máy chơi', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
