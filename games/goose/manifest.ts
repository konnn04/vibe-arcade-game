import type { GameManifest, GameOption } from '@arcade/sdk'
import './en'
import { FILL, ROLES, SEATS } from './kit'
const onoff = [{ value: 'off', label: 'Tắt' }, { value: 'on', label: 'Bật' }]
const own = (o: Record<string, string>) => o.set === 'tu' && o.mode !== 'dem' && o.mode !== 'lay', social = (o: Record<string, string>) => o.mode !== 'dem'
/** Bộ vai tự chọn: mỗi vai một công tắc. */
const picks: GameOption[] = ROLES.filter((r) => r.id !== 'ngong').map((r) => ({ id: 'r_' + r.id, label: r.name, desc: r.desc, group: 'Vai trong ván', default: ['thamtu', 'thaylang', 'vit'].includes(r.id) ? 'on' : 'off', when: own, choices: onoff }))
export default {
  id: 'goose', title: 'Ngỗng Thật Vịt Gian', tagline: 'Làm việc làng, coi chừng vịt trà trộn, rồi họp mà cãi', accent: '#2f9ec4', orientation: 'landscape', usesTilt: true, pad: true, kind: 'party', tags: 'ngỗng vịt ma sói suy luận xã hội goose duck among us social deduction kẻ giả mạo chợ nổi phố cổ', minPlayers: FILL, maxPlayers: () => SEATS, maxSeats: () => SEATS, phoneView: () => true,
  howto: ['Đi quanh làng bằng điện thoại của mình. Bạn chỉ thấy những gì không bị tường che', 'Ngỗng làm việc trên điện thoại cho đầy thanh Việc làng. Vịt giả vờ làm y như vậy', 'Vịt hạ ngỗng lúc vắng. Thấy ai gục thì bấm Báo, hoặc ra bàn giữa làng gọi họp', 'Lúc họp mới được nói. Khai nhanh trên điện thoại, cãi cho đã rồi bỏ phiếu', 'Loa, điện, neo bè hỏng thì cùng đi sửa. Phá lớn cần hai con giữ hai chốt', 'Gục rồi vẫn làm việc giúp làng, nghịch ngợm và đoán phe thắng. Đừng mách!', 'Đừng ngó điện thoại người khác'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'co', choices: [{ value: 'co', label: 'Kinh điển' }, { value: 'nhanh', label: 'Nhanh gọn' }, { value: 'dem', label: 'Săn trong đêm' }, { value: 'lay', label: 'Cúm vịt lây lan' }] },
    { id: 'map', label: 'Bản đồ', scene: true, default: '0', choices: [{ value: '0', label: 'Chợ nổi Ngã Bảy' }, { value: '1', label: 'Phố cổ Hàng Vịt' }, { value: '2', label: 'Xưởng trà Đèo Mây' }] },
    { id: 'set', label: 'Bộ vai', default: 'goiy', when: (o) => o.mode !== 'dem' && o.mode !== 'lay', choices: [{ value: 'goiy', label: 'Gợi ý theo số con' }, { value: 'moi', label: 'Tân thủ' }, { value: 'loan', label: 'Loạn làng' }, { value: 'tu', label: 'Tự chọn' }] },
    ...picks,
    { id: 'ducks', label: 'Số vịt', default: 'auto', when: (o) => o.mode !== 'dem' && o.mode !== 'lay', choices: [{ value: 'auto', label: 'Tự chia' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
    { id: 'tasks', label: 'Số việc', default: 'vua', choices: [{ value: 'it', label: 'Ít' }, { value: 'vua', label: 'Vừa' }, { value: 'nhieu', label: 'Nhiều' }] },
    { id: 'kcd', label: 'Vịt chờ giữa hai cú', default: 'auto', choices: [{ value: 'auto', label: 'Tự cân' }, { value: '18', label: '18 giây' }, { value: '30', label: '30 giây' }, { value: '45', label: '45 giây' }] },
    { id: 'talk', label: 'Giờ cãi', default: '45', when: (o) => social(o) && o.mode !== 'nhanh', choices: [{ value: '30', label: '30 giây' }, { value: '45', label: '45 giây' }, { value: '75', label: '75 giây' }, { value: '120', label: '2 phút' }] },
    { id: 'eject', label: 'Đuổi xong thì lộ', default: 'vai', when: social, choices: [{ value: 'vai', label: 'Vai thật' }, { value: 'phe', label: 'Chỉ phe' }, { value: 'an', label: 'Giấu kín' }] },
    { id: 'anon', label: 'Phiếu', default: 'off', when: social, choices: [{ value: 'off', label: 'Lộ ai bầu' }, { value: 'on', label: 'Kín' }] },
    { id: 'cam', label: 'Camera làng trên TV', default: 'on', when: social, choices: [{ value: 'on', label: 'Bật' }, { value: 'off', label: 'Tắt' }] },
    { id: 'screen', label: 'Màn chính', default: 'safe', choices: [{ value: 'safe', label: 'Giữ bí mật' }, { value: 'all', label: 'Toàn cảnh, lộ hết vai' }] },
    { id: 'rds', label: 'Số ván', default: '1', choices: [{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
