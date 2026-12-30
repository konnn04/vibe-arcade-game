import type { GameManifest, Options } from '@arcade/sdk'
import './en'
import { CUP } from './kit'
const paid = (o: Options) => o.rules === 'buy'
const cup = (o: Options) => !paid(o) && o.mode === 'cup', free = (o: Options) => !cup(o)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'fps', title: 'Đấu Trường Sơn Màu', tagline: 'Bắn súng sơn góc nhìn thứ nhất, ngay trên điện thoại', accent: '#ff6a3a', orientation: 'landscape', usesTilt: true, kind: 'action', tags: "bắn súng fps pubg free fire cs đột kích sơn paintball shooter góc nhìn thứ nhất", pad: true, minPlayers: 4, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => true,
  howto: ['Mỗi người chơi ngay trên điện thoại của mình, TV là khán đài tự tìm chỗ đang đánh nhau', 'Cần trái để đi, đẩy hết cỡ để chạy nhanh, vuốt nửa phải để nhìn, giữ nút Bắn rồi kéo để vừa bắn vừa ngắm', 'Nút Ngồi: chạm để ngồi, giữ để nằm, đang chạy nhanh thì trượt', 'Súng xịn viền vàng chỉ mở cuối trận, mỗi vé lấy một khẩu', 'Dính sơn thì đợi vài giây để vào lại. Riêng Đặt bom phải chờ hiệp sau', 'Đặt bom ở A hoặc B, giữ 3 giây để đặt, 5 giây để gỡ', 'Núp vài giây là tự hồi máu. Cóc Tía ở giữa sân là súng mạnh nhất', 'Nút bánh răng: tốc độ xoay, tự bắn khi đúng tâm, ngắm bằng nghiêng máy'],
  cast: (o) => (cup(o) ? ['Cọp', 'Beo', 'Gấu', 'Sói'] : null),
  resume: (s): Options => { let i = 1; while (i < CUP.length && s['c' + i]) i++; return i > 1 ? { cup: String(i) } : {} },
  teams: (o) => (free(o) && (paid(o) || o.mode !== 'ffa') && o.side !== 'coop' ? { n: 2, size: 8, even: true } : null),
  options: [
    { id: 'rules', label: 'Thể thức', default: 'free', choices: [{ value: 'free', label: 'Bắn tự do' }, { value: 'buy', label: 'Tính tiền · Đặt bom BO5' }] },
    { id: 'mode', when: o => !paid(o), label: 'Kiểu chơi', scene: true, default: 'tdm', choices: [{ value: 'tdm', label: 'Đấu đội' }, { value: 'bomb', label: 'Đặt bom' }, { value: 'zone', label: 'Giữ vòng chiếm' }, { value: 'ffa', label: 'Mạnh ai nấy bắn' }, { value: 'cup', label: 'Cúp Sơn Màu', mark: (s) => `★ ${CUP.reduce((a, _, i) => a + (s['c' + (i + 1)] ?? 0), 0)}/${CUP.length * 3}` }] },
    { id: 'cup', label: 'Đối thủ', scene: true, default: '1', when: cup, choices: CUP.map((c, i) => ({ value: String(i + 1), label: c.name, locked: (s) => i > 0 && !s['c' + i], mark: (s) => '★'.repeat(s['c' + (i + 1)] ?? 0) })) },
    { id: 'map', label: 'Sân', scene: true, default: '0', when: free, choices: [{ value: '0', label: 'Chợ Làng' }, { value: '1', label: 'Bến Container' }, { value: '2', label: 'Phố Đèn Lồng' }, { value: '3', label: 'Xóm Lò Gốm' }] },
    { id: 'side', label: 'Chia phe', default: 'mix', when: (o) => free(o) && (paid(o) || o.mode !== 'ffa'), choices: [{ value: 'mix', label: 'Chia đều' }, { value: 'coop', label: 'Người đấu máy' }] },
    { id: 'arms', label: 'Súng', default: 'all', when: o => free(o) && !paid(o), choices: [{ value: 'all', label: 'Tự chọn' }, { value: 'lucky', label: 'Hên xui' }, { value: 'snipe', label: 'Toàn súng ngắm' }, { value: 'close', label: 'Toàn hoa cải' }, { value: 'pistol', label: 'Toàn súng lục' }, { value: 'boom', label: 'Toàn Cóc Tía' }] },
    { id: 'time', label: 'Thời gian', default: '240', when: (o) => free(o) && !paid(o) && o.mode !== 'bomb', choices: [{ value: '180', label: '3 phút' }, { value: '240', label: '4 phút' }, { value: '360', label: '6 phút' }, { value: '600', label: '10 phút' }] },
    { id: 'level', label: 'Máy chơi', default: 'mid', when: free, choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
