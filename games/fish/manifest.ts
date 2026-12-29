import type { GameManifest } from '@arcade/sdk'
import './en'
import { REGIONS, STAGES } from './data'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'fish', title: 'Mùa Nước Nổi', tagline: 'Bắn cá miền Tây, đầy khoang thì thắng', accent: '#1f8f86', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "ban ca săn cá lưới xuồng sông nước miền tây chợ nổi", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Giữ nút Bắn rồi kéo để xoay nòng, chấm sáng chỉ hướng đạn', 'Lưới nhỏ đỡ hao đạn, lưới to dành cho cá lớn; bắt được cá thì đạn hồi thêm', 'Xiên xuyên qua cả hàng cá, Mồi gọi cá lại một chỗ, Sấm đầy thì đánh chín con', 'Ốc nổ, trê điện, rùa ngủ gật và chép vàng đều có phép riêng khi bắt được', 'Trùm nháy đỏ là sắp húc xuồng: cùng bắn dồn để chặn', 'Đi chặng: gom điểm, bắt đúng loài, giữ bè cá, hạ trùm qua bốn vùng sông nước'],
  resume: (s): Record<string, string> => (s.f ? { stage: String(Math.min(STAGES.length, s.f + 1)) } : {}),
  options: [
    { id: 'mode', label: 'Chế độ', default: 'race', choices: [{ value: 'race', label: 'Đua điểm' }, { value: 'team', label: 'Chia đội' }, { value: 'trip', label: 'Đi chặng' }] },
    { id: 'reg', label: 'Vùng', scene: true, default: 'any', when: (o) => o.mode !== 'trip', choices: [{ value: 'any', label: 'Tuỳ con nước' }, ...REGIONS.map((r, i) => ({ value: String(i), label: r.name }))] },
    { id: 'time', label: 'Thời gian', default: '3', when: (o) => o.mode !== 'trip', choices: [{ value: '2', label: '2 phút' }, { value: '3', label: '3 phút' }, { value: '5', label: '5 phút' }] },
    { id: 'stage', label: 'Chặng', scene: true, default: '1', when: (o) => o.mode === 'trip', choices: STAGES.map((q, i) => ({ value: String(i + 1), label: q.goal.t === 'boss' ? ['Sấu', 'Hô', 'Lươn', 'Rồng'][['sau', 'hochua', 'luontinh', 'rong'].indexOf(q.goal.k)] : `${i + 1}`, locked: (s) => (s.f ?? 0) < i, mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) })) },
    { id: 'level', label: 'Máy chơi', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
