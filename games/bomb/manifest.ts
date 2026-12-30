import type { GameManifest } from '@arcade/sdk'
import './en'
import { BOSSES, MAPS, STAGES } from './maps'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'bomb', title: 'Bom Nước Xóm Nhỏ', tagline: 'Đặt bom nước, nhốt bạn vào bong bóng', accent: '#1f9fd0', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "boom đặt bom bomber bnb bong bóng nước mê cung", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đặt bom nước rồi chạy: nước bắn ra bốn phía', 'Trúng nước thì mắc trong bong bóng; đồng đội chạm vào là cứu, địch chạm vào là thua', 'Mắc bóng thì dùng kim chọc để tự thoát', 'Phá thùng để nhặt đồ: thêm bom, nước mạnh, giày chạy, giày đá, kim, áo phao', 'Đẩy được thùng gỗ sáng màu, có giày đá thì đá được cả bom', 'Hợp sức: cả đội dẹp quái qua 20 ải, cứ 5 ải gặp một trùm'],
  resume: (s): Record<string, string> => (s.f ? { stage: String(Math.min(STAGES, s.f + 1)) } : {}),
  teams: (o) => (o.mode === 'team' ? { n: 2, size: 4, even: true, both: true } : null),
  options: [
    { id: 'mode', label: 'Chế độ', default: 'ffa', choices: [{ value: 'ffa', label: 'Loạn đả' }, { value: 'team', label: 'Chia đội' }, { value: 'coop', label: 'Hợp sức' }] },
    { id: 'map', label: 'Sàn', scene: true, default: 'any', when: (o) => o.mode !== 'coop', choices: [{ value: 'any', label: 'Đổi mỗi ván' }, ...MAPS.map((m, i) => ({ value: String(i), label: m.name }))] },
    { id: 'need', label: 'Thắng', default: '3', when: (o) => o.mode !== 'coop', choices: [{ value: '2', label: '2 ván' }, { value: '3', label: '3 ván' }, { value: '5', label: '5 ván' }] },
    { id: 'stage', label: 'Ải', scene: true, default: '1', when: (o) => o.mode === 'coop', choices: Array.from({ length: STAGES }, (_, i) => ({ value: String(i + 1), label: i % 5 === 4 ? BOSSES[(i - 4) / 5] : `${i + 1}`, locked: (s) => (s.f ?? 0) < i })) },
    { id: 'level', label: 'Máy chơi', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
