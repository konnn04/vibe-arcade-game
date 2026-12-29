import type { GameManifest, Save } from '@arcade/sdk'
import './en'
import { MINIS } from './mini'
import { BOARDS } from './boards'
const stars = (s: Save, id: string) => (s['r_' + id] !== undefined ? '★'.repeat(s['m_' + id] ?? 0) + ' ' + s['r_' + id] : '')
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'party', title: 'Hội Làng Trăm Trò', tagline: 'Choảng nhau giành cúp trên bàn hội 3D, xen giữa hơn bốn mươi trò', accent: '#c8402e', orientation: 'landscape', usesTilt: true, kind: 'party', tags: "party mario minigame warioware tiệc tùng hội làng trò chơi dân gian", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Hội choảng: tới lượt thì dùng một món đồ nghề, rồi đổ xúc xắc để đi', 'Mang đủ xu tới rương vàng để đổi cúp, nhiều cúp nhất là thắng', 'Hết máu là đo ván, rơi xu ra đường cho người khác nhặt', 'Mỗi vòng kết thúc bằng một trò, hạng cao thì được xu và đi trước', 'Đất trống chiếm được: thu xu hoặc hút máu ai giẫm vào', 'Khi người khác ngắm bắn, đoán Trúng hay Trượt để kiếm xu'],
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'board', choices: [{ value: 'board', label: 'Hội choảng' }, { value: 'free', label: 'Chơi từng trò' }, { value: 'tour', label: 'Giải đấu' }, { value: 'coop', label: 'Cả làng góp sức', mark: (s) => (s.coop ? '♥'.repeat(s.coop) : '') }, { value: 'quick', label: 'Chợ chớp nhoáng', mark: (s) => (s.quick ? '★ ' + s.quick : '') }] },
    { id: 'board', label: 'Bàn hội', scene: true, default: 'lang', when: (o) => o.mode === 'board', choices: BOARDS.map((b) => ({ value: b.id, label: b.name, mark: (s) => (s['b_' + b.id] ? '✔' : '') })) },
    { id: 'turns', label: 'Số vòng', default: '8', when: (o) => o.mode === 'board', choices: [{ value: '5', label: '5 vòng' }, { value: '8', label: '8 vòng' }, { value: '12', label: '12 vòng' }, { value: '20', label: '20 vòng' }] },
    { id: 'pace', label: 'Nhịp chơi', default: 'slow', when: (o) => o.mode === 'board', choices: [{ value: 'slow', label: 'Thong thả' }, { value: 'mid', label: 'Vừa' }, { value: 'fast', label: 'Nhanh' }] },
    { id: 'goal', label: 'Thắng sớm', default: '0', when: (o) => o.mode === 'board', choices: [{ value: '0', label: 'Không' }, { value: '3', label: '3 cúp' }, { value: '5', label: '5 cúp' }] },
    { id: 'game', label: 'Trò', scene: true, default: 'rand', when: (o) => o.mode === 'free', choices: [{ value: 'rand', label: 'Ngẫu nhiên' }, ...MINIS.map((m) => ({ value: m.id, label: m.name, mark: (s: Save) => stars(s, m.id) }))] },
    { id: 'count', label: 'Số trò', default: '5', when: (o) => o.mode === 'tour', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '8', label: '8' }, { value: '12', label: '12' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
