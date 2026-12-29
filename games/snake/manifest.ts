import type { GameManifest } from '@arcade/sdk'
import './en'
import { GARDENS, LEVELS } from './garden'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'snake', title: 'Vườn Rắn Ham Ăn', tagline: 'Tranh trái cây, cắt đuôi nhau hoặc cùng quây nhím', accent: '#4a8a3a', orientation: 'landscape', usesTilt: false, kind: 'party', tags: "rắn săn mồi", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Vuốt trên điện thoại để rẽ, không cần nhấc tay', 'Đâm vào tường hay thân rắn là thua', 'Đụng đầu nhau thì rắn dài hơn thắng', 'Giữ Tăng tốc để vượt lên, nhưng thân ngắn dần', 'Trong 20 vườn, quây kín nhím bằng thân rắn để bắt', 'Rắn thua để lại hạt vàng cho cả vườn'],
  resume: (s) => ({ stage: String(Math.min(LEVELS.length, LEVELS.findIndex((_, i) => !s['m' + (i + 1)]) + 1 || LEVELS.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'battle', choices: [{ value: 'battle', label: 'Sinh tồn' }, { value: 'feast', label: 'Tiệc trái cây', mark: (s) => (s.feast ? '★ ' + s.feast : '') }, { value: 'quest', label: '20 vườn, cùng đội' }] },
    { id: 'stage', label: 'Vườn số', scene: true, default: '1', when: (o) => o.mode === 'quest', choices: LEVELS.map((m, i) => ({ value: String(i + 1), label: m.name, locked: (s) => i > 0 && !s['m' + i], mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) })) },
    { id: 'garden', label: 'Vườn', scene: true, default: 'mix', when: (o) => o.mode !== 'quest', choices: [{ value: 'mix', label: 'Đổi mỗi ván' }, ...GARDENS.map((g) => ({ value: g.id, label: g.name }))] },
    { id: 'wins', label: 'Số ván thắng', default: '3', when: (o) => o.mode === 'battle', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'items', label: 'Vật phẩm', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
