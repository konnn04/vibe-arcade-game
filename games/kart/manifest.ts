import type { GameManifest } from '@arcade/sdk'
import { TRACK_NAME, TRACKS } from './track'
import { stageOf, TOUR } from './tour'
import './en'

const tour = (o: Record<string, string>) => o.mode === 'tour'
const RIVALS = ['Tèo', 'Bông', 'Cà Pháo', 'Mít Ướt', 'Sấm Sét', 'Ốc Tiêu', 'Ba Khía']

const phone = (o: Record<string, string>) => o.display === 'phone'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'kart',
  title: 'Đua Kart',
  tagline: 'Trượt cua, nhặt vật phẩm, về nhất',
  accent: '#e8432f',
  orientation: 'landscape',
  usesTilt: true, kind: 'race', tags: "đua xe", pad: true,
  minPlayers: 1,
  maxPlayers: (o) => (phone(o) ? 8 : 4),
  maxSeats: () => 8,
  phoneView: phone,
  howto: ['Xe tự chạy, bạn chỉ cần lái', 'Giữ nút Trượt khi vào cua, thả ra để tăng tốc', 'Đâm vào hộp quà để lấy vật phẩm', 'Bám sát sau xe khác để được gió đẩy', 'Bấm Trượt đúng lúc đếm số 1 để xuất phát nhanh', 'Năm loại xe chạy khác nhau, chọn trên điện thoại trước khi xuất phát'],
  resume: (s) => ({ stage: String(TOUR.findIndex((_, i) => !s['r' + (i + 1)]) + 1 || TOUR.length) }),
  cast: (o) => (tour(o) ? RIVALS.slice(0, stageOf(o).foes) : null),
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'race', choices: [{ value: 'race', label: 'Đua một trận' }, { value: 'cup', label: 'Giải đấu' }, { value: 'tour', label: 'Hành trình', mark: (s) => `★ ${TOUR.reduce((a, _, i) => a + (s['r' + (i + 1)] ?? 0), 0)}/${TOUR.length * 3}` }] },
    { id: 'stage', label: 'Chặng số', scene: true, default: '1', when: tour, choices: TOUR.map((q, i) => ({ value: String(i + 1), label: q.name, locked: (s) => i > 0 && !s['r' + i], mark: (s) => '★'.repeat(s['r' + (i + 1)] ?? 0) })) },
    { id: 'cup', label: 'Cúp', scene: true, default: 'sun', when: (o) => o.mode === 'cup', choices: [{ value: 'sun', label: 'Cúp Nắng (3 chặng)' }, { value: 'night', label: 'Cúp Đêm (3 chặng)' }, { value: 'new', label: 'Cúp Mới (4 chặng)' }, { value: 'all', label: 'Cúp Lớn (5 chặng)' }] },
    { id: 'track', label: 'Đường đua', scene: true, default: 'bay', when: (o) => o.mode !== 'cup' && !tour(o), choices: TRACKS.map((id) => ({ value: id, label: TRACK_NAME[id], mark: (s) => (s['t_' + id] ? (s['t_' + id] / 100).toFixed(2) + ' s' : '') })) },
    { id: 'mirror', label: 'Lật gương', scene: true, default: 'off', when: (o) => !tour(o), choices: [{ value: 'off', label: 'Không' }, { value: 'on', label: 'Có' }] },
    { id: 'laps', when: (o) => !tour(o), label: 'Số vòng', default: '3', choices: [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'display', label: 'Hình hiện ở đâu', default: 'tv', choices: [{ value: 'tv', label: 'TV chia màn hình (4 người)' }, { value: 'phone', label: 'Trên điện thoại (8 người)' }] },
    { id: 'level', when: (o) => !tour(o), label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
