import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'stick', title: 'Người Que Ẩu Đả', tagline: 'Ván vài giây, súng rơi từ trời, giơ khiên bật đạn', accent: '#e0532f', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "stick fight stickman đánh nhau que", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đánh văng hoặc bắn gục mọi người khác là thắng ván', 'Giữ nút Đánh rồi kéo để ngắm; trúng đầu đau gấp đôi', 'Giơ khiên đúng lúc thì đạn bật ngược lại, giơ lâu thì khiên vỡ', 'Vũ khí rơi từ trời, chạm là nhặt; ném vào mặt cũng rất đau', 'Bám tường rồi nhảy để leo, đừng rơi xuống vực', 'Tháp: cả đội leo 20 tầng, cứ 5 tầng gặp một trùm'],
  resume: (s): Record<string, string> => (s.f ? { floor: String(Math.min(16, Math.floor(s.f / 5) * 5 + 1)) } : {}),
  options: [
    { id: 'mode', label: 'Chế độ', default: 'ffa', choices: [{ value: 'ffa', label: 'Loạn đả' }, { value: 'team', label: 'Chia đội' }, { value: 'tower', label: 'Leo tháp cùng nhau' }] },
    { id: 'need', label: 'Thắng', default: '8', when: (o) => o.mode !== 'tower', choices: [{ value: '5', label: '5 ván' }, { value: '8', label: '8 ván' }, { value: '15', label: '15 ván' }] },
    { id: 'floor', label: 'Bắt đầu từ', default: '1', when: (o) => o.mode === 'tower', choices: [1, 6, 11, 16].map((f) => ({ value: String(f), label: `${f}/20`, locked: (s) => (s.f ?? 0) < f - 1 })) },
    { id: 'level', label: 'Máy chơi', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
