import type { GameManifest, Save } from '@arcade/sdk'
import './en'
import { DUELS, MINIS, STAGES, TIERS } from './maps'

const stars = (s: Save) => STAGES.reduce((n, _, i) => n + (s['m' + (i + 1)] ?? 0), 0)
/** Màn đầu tiên chưa xong (hay đã bỏ qua thì coi như qua). */
const nextStage = (s: Save) => { let i = 1; while (i < STAGES.length && s['m' + i] !== undefined) i++; return i }
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'movers', title: 'Chuyển Nhà Cấp Tốc', tagline: 'Cả nhóm khiêng tủ, lùa heo, chạy cho kịp chuyến xe', accent: '#e8a020', orientation: 'landscape', usesTilt: false, kind: 'team', tags: 'chuyển nhà khiêng đồ hợp tác vật lý moving out movers co-op physics sofa tủ lạnh xe tải dọn nhà', pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Lại gần món đồ rồi bấm Cầm. Đẩy cần về đâu thì kéo món đó về phía đó', 'Món nặng cần hai, ba người cầm ở các đầu và cùng kéo một hướng', 'Kẹt cửa thì xoay bằng cách kéo ngược nhau, hoặc bấm Lật để ngả hay dựng đứng món đồ', 'Giữ nút Ném rồi thả để quăng. Món nặng thì mọi người cùng thả một lúc', 'Đủ đồ rồi thì ra xe bấm Buộc dây, chằng ẩu là rớt dọc đường'],
  resume: (s): Record<string, string> => {
    const d = new Date(), day = String(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate())
    const done = STAGES.map((_, i) => i + 1).filter((n) => s['t' + n]).join(',')
    let kit = 0; while (kit + 1 < TIERS.length && stars(s) >= TIERS[kit + 1]) kit++
    const n = nextStage(s)
    return { day, done, kit: String(kit), ...(n > 1 ? { map: String(n) } : {}) }
  },
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'coop', choices: [{ value: 'coop', label: 'Hành trình' }, { value: 'duel', label: 'Đấu hai đội' }, { value: 'movein', label: 'Dọn vào nhà mới' }, { value: 'daily', label: 'Nhà hôm nay' }, { value: 'endless', label: 'Ca không nghỉ' }, { value: 'mini', label: 'Trò nhỏ' }] },
    { id: 'map', label: 'Màn', scene: true, default: '1', when: (o) => o.mode === 'coop' || o.mode === 'movein', choices: STAGES.map((l, i) => ({ value: String(i + 1), label: l.name, locked: (s: Save) => i > 0 && s['m' + i] === undefined, mark: (s: Save) => '★'.repeat(s['m' + (i + 1)] ?? 0) })) },
    { id: 'venue', label: 'Sân đấu', scene: true, default: '0', when: (o) => o.mode === 'duel', choices: DUELS.map((l, i) => ({ value: String(i), label: l.name })) },
    { id: 'arena', label: 'Trò', scene: true, default: '0', when: (o) => o.mode === 'mini', choices: MINIS.map((l, i) => ({ value: String(i), label: l.name, mark: (s: Save) => (s['k' + i] ? String(s['k' + i]) : '') })) },
    { id: 'assist', label: 'Trợ giúp', default: 'none', choices: [{ value: 'none', label: 'Không' }, { value: 'time', label: 'Thêm giờ' }, { value: 'light', label: 'Đồ nhẹ hơn' }, { value: 'both', label: 'Cả hai' }] },
    { id: 'skip', label: 'Được bỏ qua màn', default: 'off', when: (o) => o.mode === 'coop', choices: [{ value: 'off', label: 'Không' }, { value: 'on', label: 'Có' }] },
  ],
} satisfies GameManifest as GameManifest
