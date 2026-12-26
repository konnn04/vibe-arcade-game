import type { GameManifest } from '@arcade/sdk'
import './en'
import { MODS, SONGS, TOUR } from './songs'
const free = (o: Record<string, string>) => o.mode !== 'tour', L: Record<string, number> = { easy: 0, mid: 1, hard: 2 }
export default {
  id: 'dance', title: 'Vũ Hội Ngón Tay', tagline: 'Hai ngón tay là hai chân, nhảy đúng nhịp', accent: '#7a2a78', orientation: 'landscape', usesTilt: false, kind: 'party', tags: "nhạc nhảy rhythm ngón tay", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đặt điện thoại nằm ngang trên bàn, dùng hai ngón tay làm chân', 'Giày chạy tới vòng tròn thì dậm đúng làn', 'Giày có đuôi thì đứng giữ tới hết đuôi', 'Giày có vệt trắng thì miết ngón sang, hai giày thì dậm cả hai chân', 'Nhảy chuẩn đầy thanh Cao hứng thì điểm nhân đôi', 'Tivi trễ tiếng cũng không sao, game tự bù theo nhịp của bạn'],
  resume: (s) => ({ night: String(Math.min(TOUR.length, TOUR.findIndex((_, i) => !s['n' + (i + 1)]) + 1 || TOUR.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'score', choices: [{ value: 'score', label: 'Đấu điểm' }, { value: 'tour', label: 'Lưu diễn 12 đêm' }, { value: 'crew', label: 'Chung sức' }, { value: 'last', label: 'Loại dần' }] },
    { id: 'night', label: 'Đêm diễn', scene: true, default: '1', when: (o) => !free(o), choices: TOUR.map((n, i) => ({ value: String(i + 1), label: n.name, locked: (s) => i > 0 && !s['n' + i], mark: (s) => '★'.repeat(s['n' + (i + 1)] ?? 0) })) },
    { id: 'song', label: 'Bài nhạc', scene: true, default: 'dep', when: free, choices: SONGS.map((q) => ({ value: q.id, label: q.name, mark: (s) => { const b = Math.max(0, ...Object.values(L).map((l) => s[`a_${q.id}_${l}`] ?? 0)); return b ? b + '%' : '' } })) },
    { id: 'level', label: 'Độ khó', scene: true, default: 'easy', when: free, choices: [{ value: 'easy', label: 'Dễ: hai làn' }, { value: 'mid', label: 'Vừa: ba làn' }, { value: 'hard', label: 'Khó: bốn làn' }] },
    { id: 'mod', label: 'Thử thách', scene: true, default: 'none', when: free, choices: [{ value: 'none', label: 'Không' }, ...Object.entries(MODS).map(([value, label]) => ({ value, label }))] },
    { id: 'bots', label: 'Máy nhảy', default: 'mid', choices: [{ value: 'easy', label: 'Vụng' }, { value: 'mid', label: 'Khá' }, { value: 'hard', label: 'Siêu' }] },
  ],
} satisfies GameManifest as GameManifest
