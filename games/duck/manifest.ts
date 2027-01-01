import type { GameManifest } from '@arcade/sdk'
import './en'
import { STAGES } from './data'
const camp = (o: Record<string, string>) => (o.mode ?? 'camp') === 'camp'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'duck', title: 'Trùm Bắn Vịt', tagline: 'Điện thoại là súng, chĩa lên TV mà bắn', accent: '#2f8a4a', orientation: 'portrait', usesTilt: true, kind: 'action', tags: "bắn vịt duck hunt súng ngắm con quay hội chợ", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false, cam: (o) => o.ctl === 'cam',
  howto: ['Cầm dọc điện thoại, chĩa đầu máy vào TV như cầm súng', 'Bấm nút đỏ để bắn, chĩa lên trời để nạp đạn', 'Tâm ngắm bị lệch thì chĩa vào giữa TV rồi bấm Về giữa', 'Bắn trúng liền tay thì điểm nhân lên, tới gấp ba', 'Đừng bắn vịt con và gà nhà, bắn thùng quà để lấy đồ xịn', 'Máy không có cảm biến thì vuốt trên màn hình để ngắm'],
  resume: (s) => ({ stage: String(Math.min(STAGES.length, STAGES.findIndex((_, i) => !s['s' + (i + 1)]) + 1 || STAGES.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'camp', choices: [{ value: 'camp', label: 'Đi săn 12 màn' }, { value: 'duel', label: 'Đấu điểm' }, { value: 'team', label: 'Hai đội' }] },
    { id: 'stage', label: 'Màn', scene: true, default: '1', when: camp, choices: STAGES.map((q, i) => ({ value: String(i + 1), label: q.name, desc: q.rule, locked: (s) => i > 0 && !s['s' + i], mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) })) },
    { id: 'rounds', label: 'Số vòng', default: '4', when: (o) => !camp(o), choices: ['3', '4', '5', '7'].map((v) => ({ value: v, label: v })) },
    { id: 'ctl', label: 'Điều khiển', default: 'touch', choices: [{ value: 'touch', label: 'Chĩa máy hoặc vuốt' }, { value: 'cam', label: 'Cam điện thoại' }] },
    { id: 'aid', label: 'Nới tay ngắm', default: 'mid', choices: [{ value: 'easy', label: 'Rộng' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Không' }] },
    { id: 'bots', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
