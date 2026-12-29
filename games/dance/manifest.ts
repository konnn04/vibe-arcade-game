import type { GameManifest, OptionChoice, Save } from '@arcade/sdk'
import './en'
import { add, bind, boot, remove } from './own'
import { LANES, LEVELS, MODS, padOf, PADS, SONGS, TOUR } from './songs'
const free = (o: Record<string, string>) => o.mode !== 'tour'
const best = (id: string) => (s: Save) => { const b = Math.max(0, ...Object.values(LEVELS).map((l) => s[`a_${id}_${l}`] ?? 0)); return b ? b + '%' : '' }
const songs: OptionChoice[] = SONGS.map((q) => ({ value: q.id, label: q.name, mark: best(q.id) }))
bind(songs)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'dance', title: 'Vũ Hội Ngón Tay', tagline: 'Hai ngón tay là hai chân, nhảy đúng nhịp', accent: '#7a2a78', orientation: 'landscape', way: (o, me) => { const pad = padOf(o.pad, me?.control); return pad === 'taiko' ? 'landscape' : pad !== 'lane' ? 'portrait' : o.hold === 'up' ? 'portrait' : o.hold === 'side' ? 'landscape' : LANES[free(o) ? LEVELS[o.level] ?? 0 : TOUR[Number(o.night ?? 1) - 1]?.lvl ?? 0] > 3 ? 'portrait' : 'landscape' }, usesTilt: false, kind: 'party', tags: "nhạc nhảy rhythm ngón tay", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false, boot,
  howto: ['Tự do cho phép mỗi người chọn kiểu nút riêng trước khi bắt đầu', 'Trống Taiko cầm ngang như osu!: đỏ gõ giữa, xanh gõ vành, nốt to gõ hai tay, dải vàng gõ liên tục', 'Kiểu Thảm chín ô: cầm dọc điện thoại, hai ngón cái làm hai chân', 'Vòng sáng thu nhỏ khít ô nào thì dậm đúng ô đó', 'Ô có vòng cung thì giữ tới khi cung chạy hết, hai ô sáng thì dậm cả hai', 'Kiểu Làn chạy: bốn làn thì cầm dọc, ít làn thì cầm ngang, giày tới vòng tròn thì dậm', 'Dải dài thì giữ, dải uốn có mũi tên thì giữ rồi miết sang làn bên', 'Nhảy chuẩn đầy thanh Cao hứng thì điểm nhân đôi', 'Tivi trễ tiếng cũng không sao, game tự bù theo nhịp của bạn'],
  resume: (s) => ({ night: String(Math.min(TOUR.length, TOUR.findIndex((_, i) => !s['n' + (i + 1)]) + 1 || TOUR.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'score', choices: [{ value: 'score', label: 'Đấu điểm' }, { value: 'tour', label: 'Lưu diễn 12 đêm' }, { value: 'crew', label: 'Chung sức' }, { value: 'last', label: 'Loại dần' }] },
    { id: 'pad', label: 'Kiểu nút', scene: true, default: 'mat', individual: 'free', choices: [...Object.entries(PADS).map(([value,label]) => ({ value, label })), { value: 'free', label: 'Tự do' }] },
    { id: 'hold', label: 'Cầm máy', default: 'auto', when: (o) => o.pad === 'lane' || o.pad === 'free', choices: [{ value: 'auto', label: 'Tự chọn' }, { value: 'up', label: 'Dọc' }, { value: 'side', label: 'Ngang' }] },
    { id: 'night', label: 'Đêm diễn', scene: true, default: '1', when: (o) => !free(o), choices: TOUR.map((n, i) => ({ value: String(i + 1), label: n.name, locked: (s) => i > 0 && !s['n' + i], mark: (s) => '★'.repeat(s['n' + (i + 1)] ?? 0) })) },
    { id: 'song', label: 'Bài nhạc', scene: true, default: 'still', when: free, choices: songs, add: { label: 'Thêm nhạc của bạn', accept: 'audio/*,.mp3,.m4a,.ogg,.wav', note: 'Chọn một tệp nhạc trong máy này, game tự tìm nhịp và dựng bản nhảy.', run: add, remove } },
    { id: 'level', label: 'Độ khó', scene: true, default: 'easy', when: free, choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }, { value: 'expert', label: 'Cực khó' }] },
    { id: 'mod', label: 'Thử thách', scene: true, default: 'none', when: free, choices: [{ value: 'none', label: 'Không' }, ...Object.entries(MODS).map(([value, label]) => ({ value, label }))] },
    { id: 'bots', label: 'Máy nhảy', default: 'mid', choices: [{ value: 'easy', label: 'Vụng' }, { value: 'mid', label: 'Khá' }, { value: 'hard', label: 'Siêu' }] },
  ],
} satisfies GameManifest as GameManifest
