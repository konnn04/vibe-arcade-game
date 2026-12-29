import type { GameManifest, GameOption } from '@arcade/sdk'
import './en'
import { FILL, ROLES, SEATS } from './kit'
const onoff = [{ value: 'off', label: 'Tắt' }, { value: 'on', label: 'Bật' }]
const own = (o: Record<string, string>) => o.set === 'tu' && o.mode !== 'dem' && o.mode !== 'lay', social = (o: Record<string, string>) => o.mode !== 'dem', adv = (o: Record<string, string>) => o.adv === 'on'
/** Bộ vai tự chọn: mỗi vai một công tắc. */
const picks: GameOption[] = ROLES.filter((r) => r.id !== 'ngong').map((r) => ({ id: 'r_' + r.id, label: r.name, desc: r.desc, group: 'Vai trong ván', default: ['thamtu', 'thaylang', 'vit'].includes(r.id) ? 'on' : 'off', when: own, choices: onoff }))
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'goose', title: 'Ngỗng Thật Vịt Gian', tagline: 'Làm việc làng, coi chừng vịt trà trộn, rồi họp mà cãi', accent: '#2f9ec4', orientation: 'landscape', usesTilt: true, pad: true, kind: 'party', tags: 'ngỗng vịt ma sói suy luận xã hội goose duck among us social deduction kẻ giả mạo chợ nổi phố cổ', minPlayers: FILL, maxPlayers: () => SEATS, maxSeats: () => SEATS, phoneView: () => true,
  howto: ['Đi theo vệt vàng dưới chân tới chỗ làm việc, bấm nút xanh để làm', 'Phe Ngỗng thắng khi thanh Việc làng đầy, hoặc khi đuổi sạch vịt gian', 'Vịt gian giả vờ làm việc, rình lúc vắng để hạ ngỗng cho tới khi đông bằng nhau', 'Thấy con gục thì bấm Báo. Cả làng về họp, cãi nhau rồi bỏ phiếu đuổi một con', 'Lúc làm việc thì giữ im lặng. Đừng ngó điện thoại người khác'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'co', choices: [{ value: 'co', label: 'Kinh điển' }, { value: 'nhanh', label: 'Nhanh gọn' }, { value: 'dem', label: 'Săn trong đêm' }, { value: 'lay', label: 'Cúm vịt lây lan' }] },
    { id: 'map', label: 'Bản đồ', scene: true, default: '0', choices: [{ value: '0', label: 'Chợ nổi Ngã Bảy' }, { value: '1', label: 'Phố cổ Hàng Vịt' }, { value: '2', label: 'Xưởng trà Đèo Mây' }] },
    { id: 'set', label: 'Bộ vai', default: 'goiy', when: (o) => o.mode !== 'dem' && o.mode !== 'lay', choices: [{ value: 'goiy', label: 'Gợi ý theo số con' }, { value: 'moi', label: 'Tân thủ' }, { value: 'loan', label: 'Loạn làng' }, { value: 'tu', label: 'Tự chọn' }] },
    ...picks,
    { id: 'rds', label: 'Số ván', default: '1', choices: [{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
    { id: 'adv', label: 'Tuỳ chỉnh thêm', default: 'off', choices: onoff },
    { id: 'ducks', label: 'Số vịt', default: 'auto', when: (o) => adv(o) && o.mode !== 'dem' && o.mode !== 'lay', choices: [{ value: 'auto', label: 'Tự chia' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
    { id: 'tasks', label: 'Số việc', default: 'vua', when: adv, choices: [{ value: 'it', label: 'Ít' }, { value: 'vua', label: 'Vừa' }, { value: 'nhieu', label: 'Nhiều' }] },
    { id: 'kcd', label: 'Vịt chờ giữa hai cú', default: 'auto', when: adv, choices: [{ value: 'auto', label: 'Tự cân' }, { value: '18', label: '18 giây' }, { value: '30', label: '30 giây' }, { value: '45', label: '45 giây' }] },
    { id: 'talk', label: 'Giờ cãi', default: '45', when: (o) => adv(o) && social(o) && o.mode !== 'nhanh', choices: [{ value: '30', label: '30 giây' }, { value: '45', label: '45 giây' }, { value: '75', label: '75 giây' }, { value: '120', label: '2 phút' }] },
    { id: 'eject', label: 'Đuổi xong thì lộ', default: 'vai', when: (o) => adv(o) && social(o), choices: [{ value: 'vai', label: 'Vai thật' }, { value: 'phe', label: 'Chỉ phe' }, { value: 'an', label: 'Giấu kín' }] },
    { id: 'anon', label: 'Bỏ phiếu kín', group: 'Luật phụ', default: 'off', when: (o) => adv(o) && social(o), choices: onoff },
    { id: 'cam', label: 'Camera làng trên TV', group: 'Luật phụ', default: 'on', when: (o) => adv(o) && social(o), choices: onoff },
    { id: 'screen', label: 'TV chiếu toàn cảnh', group: 'Luật phụ', default: 'off', when: adv, choices: onoff },
  ],
} satisfies GameManifest as GameManifest
