import type { GameManifest, Options, Save } from '@arcade/sdk'
import { COURSES } from './courses'
import './en'

const is = (...m: string[]) => (o: Options) => m.includes(o.mode)
const medal = (v: number) => ['', 'Đồng', 'Bạc', 'Vàng'][v] ?? ''
const starsOf = (s: Save, c: string) => Array.from({ length: 9 }, (_, i) => s[`s_${c}_${i}`] ?? 0).reduce((a, b) => a + b, 0)
const bestOf = (s: Save, c: string) => Array.from({ length: 9 }, (_, i) => s[`r_${c}_${i}`]).filter((v) => v !== undefined)
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'golf',
  title: 'Mini Golf Miền Tây',
  tagline: 'Kéo, thả, lăn qua cầu khỉ, xuồng ghe và hội chợ Tết',
  accent: '#1f9a6a',
  orientation: 'portrait',
  usesTilt: false, kind: 'party', tags: "golf gôn mini golf đánh bóng lỗ with your friends golf it",
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: (o) => o.view !== 'tv',
  howto: ['Kéo ngón tay xuống để lấy lực, thả ra là đánh; kéo về chỗ cũ là huỷ', 'Vuốt ngang để ngắm, vuốt dọc để đổi tầm nhìn', 'Ít gậy nhất là thắng. Rơi nước mất thêm một gậy'],
  // Số lỗ đã vào, số cú một gậy, số sao: để mở khoá bóng, vệt và nón
  resume: (s) => ({
    u: [s.holes ?? 0, s.aces ?? 0, s.stars ?? 0].join(','),
    rec: COURSES.map((c) => Array.from({ length: 9 }, (_, i) => s[`r_${c.id}_${i}`] ?? 0).join('.')).join(','),
  }),
  options: [
    { id: 'mode', label: 'Thể loại', default: 'stroke', choices: [{ value: 'stroke', label: 'Đấu gậy' }, { value: 'skins', label: 'Ăn xu từng lỗ' }, { value: 'race', label: 'Đua tới lỗ' }, { value: 'party', label: 'Tiệc phá nhau' }, { value: 'team', label: 'Đồng đội' }, { value: 'stars', label: 'Thử thách sao', mark: (s) => `★ ${COURSES.reduce((a, c) => a + starsOf(s, c.id), 0)}/${COURSES.length * 27}` }, { value: 'tour', label: 'Hành trình', mark: (s) => `${COURSES.filter((c) => s['m_' + c.id]).length}/${COURSES.length}` }] },
    { id: 'course', label: 'Sân', scene: true, default: 'river', choices: [...COURSES.map((c) => ({ value: c.id, label: c.name, mark: (s: Save) => [medal(s['m_' + c.id]), bestOf(s, c.id).length ? `★ ${starsOf(s, c.id)}` : ''].filter(Boolean).join(' ') })), { value: 'day', label: 'Sân hôm nay' }, { value: 'rand', label: 'Sân ngẫu nhiên' }] },
    { id: 'holes', label: 'Số lỗ', when: (o) => !is('stars', 'tour')(o), default: '9', choices: [{ value: '3', label: '3 lỗ' }, { value: '6', label: '6 lỗ' }, { value: '9', label: '9 lỗ' }, { value: '18', label: '18 lỗ' }] },
    { id: 'start', label: 'Từ lỗ', scene: true, when: (o) => (o.holes === '3' || o.holes === '6') && !is('stars', 'tour')(o) && COURSES.some((c) => c.id === o.course), default: '0', choices: [{ value: '0', label: '1' }, { value: '3', label: '4' }, { value: '6', label: '7' }] },
    { id: 'flow', label: 'Cách đánh', when: (o) => o.mode !== 'team', default: 'all', choices: [{ value: 'all', label: 'Cùng lúc' }, { value: 'turn', label: 'Theo lượt' }] },
    { id: 'clash', label: 'Bóng đụng nhau', when: (o) => o.mode !== 'team', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'strokes', label: 'Tối đa mỗi lỗ', when: (o) => o.mode !== 'race', default: '8', choices: [{ value: '6', label: '6 gậy' }, { value: '8', label: '8 gậy' }, { value: '12', label: '12 gậy' }] },
    { id: 'time', label: 'Thời gian mỗi lỗ', default: '90', choices: [{ value: '60', label: '60 giây' }, { value: '90', label: '90 giây' }, { value: '150', label: '150 giây' }] },
    { id: 'aid', label: 'Đường ngắm', default: 'long', choices: [{ value: 'long', label: 'Dài' }, { value: 'short', label: 'Ngắn' }, { value: 'off', label: 'Tắt' }] },
    { id: 'view', label: 'Hình hiện ở đâu', default: 'phone', choices: [{ value: 'tv', label: 'Chỉ trên TV' }, { value: 'phone', label: 'Cả trên điện thoại' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
