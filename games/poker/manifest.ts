import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { TABLES } from './rules'
import './en'

const open = (o: Options) => !onLadder(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'poker', title: 'Poker', tagline: "Texas Hold'em chip ảo: đọc bài, canh pot, dám tất tay", accent: '#1f6a4c', orientation: 'portrait', usesTilt: false, kind: 'card', tags: "bài xì tố texas holdem omaha poker tố", minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 6 : 8), maxSeats: () => 8, toss: true, phoneView: () => false,
  howto: ['Ghép bộ năm lá mạnh nhất từ bài tẩy trên điện thoại và bài chung trên bàn', 'Mỗi vòng: bỏ, xem, theo hoặc tố; tố ít nhất bằng lần tố trước', "Thùng phá sảnh > tứ quý > cù lũ > thùng > sảnh > sám > hai đôi > đôi", 'Tất tay thì chỉ ăn được phần chip mình theo nổi, phần dư thành pot phụ', 'Chip ảo, chơi cho vui, không nạp, không đổi thưởng'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'tour', choices: [{ value: 'tour', label: 'Giải đấu' }, { value: 'free', label: 'Bàn tự do' }, { value: 'fast', label: 'Nhanh' }, { value: 'short', label: 'Short deck 6+' }, { value: 'omaha', label: 'Omaha giới hạn pot' }, ladderChoice()] }, ladderOption(),
    { id: 'chips', when: open, label: 'Chip khởi đầu', default: '1500', choices: [{ value: '1000', label: '1000' }, { value: '1500', label: '1500' }, { value: '3000', label: '3000' }, { value: '5000', label: '5000' }] },
    { id: 'hands', when: (o) => o.mode === 'free', label: 'Số ván', default: '15', choices: [{ value: '8', label: '8' }, { value: '15', label: '15' }, { value: '30', label: '30' }, { value: '60', label: '60' }] },
    { id: 'ante', when: (o) => open(o) && o.mode !== 'short', label: 'Ante', default: 'off', choices: [{ value: 'off', label: 'Không' }, { value: 'on', label: 'Có' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '15', label: '15 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
