import type { GameManifest } from '@arcade/sdk'
import './en'
import { REGIONS } from './data'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'angler', title: 'Vua Chài', tagline: 'Tay không lên đảo, câu cá bán lấy tiền, hạ trùm để mở đảo mới', accent: '#1d8fb0', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "câu cá bắn cá nướng cá nấu ăn bán cá fishing how to fish co-op súng trùm đảo", pad: true, minPlayers: 1, maxPlayers: () => 4, maxSeats: () => 4, phoneView: () => true,
  howto: ['Lên đảo tay không: nhặt sò ốc ở mép nước, bán ở Quầy cá rồi mua cần tre', 'Cầm cần, giữ Quăng lấy đà rồi thả. Phao chìm thì bấm Giật', 'Giữ Kéo để quay dây. Cá giật mạnh thì thả tay kẻo đứt', 'Cá dính câu treo trên cần. Quay vào bờ, bấm Thả cá hoặc đổi vũ khí thì nó mới rơi xuống và chạy', 'Mỗi đảo mở thêm đồ: đảo 2 có thau cá độ, đảo 3 có lò nướng, đảo 4 có bếp nấu', 'Nhặt cá, cầm trên tay đứng sát lò là tự chín, bước ra xa là ngừng', 'Bán lấy tiền mua dao, súng, mồi. Bạn có bốn ô đồ nghề, qua đảo mới mua thêm được', 'Thau cá độ: thả cá vào đỏ, đen hoặc xanh lá', 'Đủ tiền ghe thì ra cầu tàu thổi tù và gọi trùm', 'Hạ trùm xong, nhặt vật nó rớt đem nộp Ông Tư thì mới đi đảo sau được'],
  resume: (s): Record<string, string> => (s.r ? { reg: String(Math.min(REGIONS.length - 1, s.r)) } : {}),
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'trip', choices: [{ value: 'trip', label: 'Ra khơi' }, { value: 'free', label: 'Câu tự do' }, { value: 'duel', label: 'Đua vua chài' }] },
    { id: 'reg', label: 'Vùng biển', scene: true, default: '0', choices: REGIONS.map((r, i) => ({ value: String(i), label: r.name })) },
    { id: 'time', label: 'Thời gian', default: '6', when: (o) => o.mode !== 'trip', choices: [{ value: '4', label: '4 phút' }, { value: '6', label: '6 phút' }, { value: '10', label: '10 phút' }] },
    { id: 'hard', label: 'Độ khó', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
