import type { GameManifest, Options, Save } from '@arcade/sdk'
import './en'
import { FUNS, TIERS, VENUES } from './data'
const nm = { bad: 'Cầu lông', pic: 'Pickleball', vol: 'Bóng chuyền' }, train = (o: Options) => o.mode === 'crate' || o.mode === 'keep', rec = (k: string) => (s: Save) => { const v = Math.max(...['bad', 'pic', 'vol'].map((q) => s[k + '_' + q] ?? 0)); return v ? '★ ' + v : '' }
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'net', title: 'Sân Lưới', tagline: 'Cầu lông, pickleball, bóng chuyền', accent: '#18a0a8', orientation: 'landscape', usesTilt: false, kind: 'team', tags: "cau long badminton pickleball pickle ball bong chuyen volleyball bai bien tennis the thao vot dap luoi", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: (o) => (o.sport === 'vol' ? (Number(o.team) || 2) * (o.mode === 'crate' || o.mode === 'cup' ? 1 : 2) : (o.size === '2' ? 2 : 1) * (o.mode === 'crate' || o.mode === 'cup' ? 1 : 2)), phoneView: (o) => o.view === 'phone',
  howto: ['Chạy tới vòng tròn báo điểm rơi. Bật Tự chạy thì thú tự tới chỗ, bạn chỉ lo đánh', 'Giữ nút để lấy đà, thả đúng lúc vòng tròn khép lại là cú Hoàn hảo. Giữ luôn thì thú tự đánh', 'Gạt cần lúc đánh để chọn góc và độ sâu', 'Mỗi nút một kiểu cú: đập, phông, bỏ nhỏ, tạt. Bóng chuyền thì đỡ, chuyền, đập, chắn', 'Đánh hay làm đầy thanh hứng khởi, đầy thì bấm Chiêu. Mỗi con thú có chiêu riêng', 'Đông hơn số chỗ trên sân thì thay người sau mỗi bốn pha'],
  resume: (s): Options => { const v = Math.max(s.cup_bad ?? 0, s.cup_pic ?? 0, s.cup_vol ?? 0); return v ? { tier: String(Math.min(3, v + 1)) } : ({} as Options) },
  teams: (o) => ((o.mode === 'match' || o.mode === 'party') && o.side !== 'co' ? { n: 2, size: 8, even: true } : null),
  options: [
    { id: 'sport', label: 'Môn', scene: true, default: 'bad', choices: (['bad', 'pic', 'vol'] as const).map((v) => ({ value: v, label: nm[v], mark: (s) => '★'.repeat(s['cup_' + v] ?? 0) })) },
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'match', choices: [{ value: 'match', label: 'Đấu giao hữu' }, { value: 'cup', label: 'Giải cúp' }, { value: 'party', label: 'Tiệc luật vui' }, { value: 'crate', label: 'Đập trúng thùng', mark: rec('crate') }, { value: 'keep', label: 'Giữ bóng lâu nhất', mark: rec('keep') }] },
    { id: 'tier', label: 'Hạng cúp', default: '1', when: (o) => o.mode === 'cup', choices: TIERS.map((label, i) => ({ value: String(i + 1), label, locked: (s) => i > Math.max(s.cup_bad ?? 0, s.cup_pic ?? 0, s.cup_vol ?? 0) })) },
    { id: 'fun', label: 'Luật vui', default: 'mix', when: (o) => o.mode === 'party', choices: [{ value: 'mix', label: 'Đổi liên tục' }, ...FUNS.map((f) => ({ value: f.v, label: f.n }))] },
    { id: 'size', label: 'Đơn hay đôi', default: '1', when: (o) => o.sport !== 'vol', choices: [{ value: '1', label: 'Đánh đơn' }, { value: '2', label: 'Đánh đôi' }] },
    { id: 'team', label: 'Số người mỗi đội', scene: true, default: '2', when: (o) => o.sport === 'vol', choices: [{ value: '2', label: '2 người' }, { value: '3', label: '3 người' }, { value: '4', label: '4 người' }] },
    { id: 'side', label: 'Chia đội', default: 'vs', when: (o) => o.mode === 'match' || o.mode === 'party', choices: [{ value: 'vs', label: 'Đấu với nhau' }, { value: 'co', label: 'Cùng đội đấu máy' }] },
    { id: 'venue', label: 'Sân', scene: true, default: '0', when: (o) => o.mode !== 'cup', choices: VENUES.map((v, i) => ({ value: String(i), label: v.n })) },
    { id: 'len', label: 'Độ dài', default: 'short', when: (o) => !train(o), choices: [{ value: 'short', label: 'Ván nhanh' }, { value: 'mid', label: 'Một ván đủ' }, { value: 'full', label: 'Ba ván thắng hai' }] },
    { id: 'score', label: 'Cách tính điểm', default: 'side', when: (o) => o.sport === 'pic' && !train(o), choices: [{ value: 'side', label: 'Bên giao mới có điểm' }, { value: 'rally', label: 'Pha nào cũng có điểm' }] },
    { id: 'level', label: 'Máy chơi', default: 'mid', when: (o) => o.mode !== 'cup', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'help', label: 'Tự chạy tới bóng', default: 'on', choices: [{ value: 'on', label: 'Bật' }, { value: 'off', label: 'Tắt' }] },
    { id: 'view', label: 'Hình hiện ở đâu', scene: true, default: 'tv', choices: [{ value: 'tv', label: 'Chỉ trên TV' }, { value: 'phone', label: 'Cả trên điện thoại' }] },
    { id: 'cam', label: 'Góc máy', default: 'auto', choices: [{ value: 'auto', label: 'Tự chọn' }, { value: 'side', label: 'Nhìn ngang sân' }, { value: 'end', label: 'Sau lưng đội trái' }] },
  ],
} satisfies GameManifest as GameManifest
