import type { GameManifest } from '@arcade/sdk'
import './en'
import { REGIONS } from './data'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'angler', title: 'Vua Chài', tagline: 'Giật cá lên trời, bắn rớt, nướng rồi bán', accent: '#1d8fb0', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "câu cá bắn cá nướng cá nấu ăn bán cá fishing how to fish co-op súng trùm đảo", pad: true, minPlayers: 1, maxPlayers: () => 4, maxSeats: () => 4, phoneView: () => true,
  howto: ['Cầm cần, giữ Quăng lấy đà rồi thả. Phao chìm thì bấm Giật', 'Giữ Kéo để quay dây. Cá giật mạnh thì thả tay kẻo đứt', 'Cá bay lên bờ là quậy: đổi sang súng bắn cho gục, trúng trên không được giá hơn', 'Nhặt cá, đem nướng cho vàng, hoặc bỏ ba con vào nồi khi đã mua bếp', 'Bán ở quầy cá, lấy tiền mua cần, súng, pháo cá và áo phao', 'Đủ tiền ghe thì ra cầu tàu thổi tù và gọi trùm'],
  resume: (s): Record<string, string> => (s.r ? { reg: String(Math.min(REGIONS.length - 1, s.r)) } : {}),
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'trip', choices: [{ value: 'trip', label: 'Ra khơi' }, { value: 'free', label: 'Câu tự do' }, { value: 'duel', label: 'Đua vua chài' }] },
    { id: 'reg', label: 'Vùng biển', scene: true, default: '0', choices: REGIONS.map((r, i) => ({ value: String(i), label: r.name })) },
    { id: 'time', label: 'Thời gian', default: '6', when: (o) => o.mode !== 'trip', choices: [{ value: '4', label: '4 phút' }, { value: '6', label: '6 phút' }, { value: '10', label: '10 phút' }] },
    { id: 'hard', label: 'Độ khó', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
