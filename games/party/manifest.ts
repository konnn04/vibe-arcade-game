import type { GameManifest, Save } from '@arcade/sdk'
import './en'
import { MINIS } from './mini'
import { BOARDS } from './boards'
const stars = (s: Save, id: string) => (s['r_' + id] !== undefined ? '★'.repeat(s['m_' + id] ?? 0) + ' ' + s['r_' + id] : '')
export default {
  id: 'party', title: 'Hội Làng Trăm Trò', tagline: 'Bàn cờ hội, hơn ba mươi trò và chợ chớp nhoáng cho cả nhà', accent: '#c8402e', orientation: 'landscape', usesTilt: true, kind: 'party', tags: "party mario minigame warioware tiệc tùng hội làng trò chơi dân gian", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Hội cờ: chọn xúc xắc, cả làng đi cùng lúc, gom xu mua cờ hội', 'Mỗi lượt kết thúc bằng một trò chơi, thắng được xu', 'Dùng bảo bối để chơi xỏ nhau, ô thách đấu thì so tài tay đôi', 'Người đứng cuối được lộc làng và giá mềm ở hàng xén', 'Trước mỗi trò được tập thử, bấm Sẵn sàng khi đã quen tay', 'Chợ chớp nhoáng: trò vài giây, càng lúc càng nhanh, cứ mười trò gặp trùm', 'Đạt điểm cao để lấy huy chương, thắng nhiều mở mũ hội'],
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'board', choices: [{ value: 'board', label: 'Hội cờ' }, { value: 'free', label: 'Chơi từng trò' }, { value: 'tour', label: 'Giải đấu' }, { value: 'coop', label: 'Cả làng góp sức', mark: (s) => (s.coop ? '♥'.repeat(s.coop) : '') }, { value: 'quick', label: 'Chợ chớp nhoáng', mark: (s) => (s.quick ? '★ ' + s.quick : '') }] },
    { id: 'board', label: 'Bàn hội', scene: true, default: 'lang', when: (o) => o.mode === 'board', choices: BOARDS.map((b) => ({ value: b.id, label: b.name, mark: (s) => (s['b_' + b.id] ? '✔' : '') })) },
    { id: 'turns', label: 'Số lượt', default: '12', when: (o) => o.mode === 'board', choices: [{ value: '8', label: '8 lượt' }, { value: '12', label: '12 lượt' }, { value: '20', label: '20 lượt' }] },
    { id: 'game', label: 'Trò', scene: true, default: 'rand', when: (o) => o.mode === 'free', choices: [{ value: 'rand', label: 'Ngẫu nhiên' }, ...MINIS.map((m) => ({ value: m.id, label: m.name, mark: (s: Save) => stars(s, m.id) }))] },
    { id: 'count', label: 'Số trò', default: '5', when: (o) => o.mode === 'tour', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '8', label: '8' }, { value: '12', label: '12' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
