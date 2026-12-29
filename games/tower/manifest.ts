import type { GameManifest, Save } from '@arcade/sdk'
import './en'
import { FEATS } from './data'
import { STAGES } from './stages'

const camp = (o: Record<string, string>) => o.mode === 'camp'
const total = (s: Save, p: string) => STAGES.reduce((a, _, i) => a + (s[p + (i + 1)] ?? 0), 0)
/** Màn đại diện cho mỗi vùng, dùng làm bản đồ Vô tận. */
const MAPS = [3, 7, 10, 16, 19]

export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tower',
  title: 'Thủ Thành Làng Gióng',
  tagline: 'Cùng dựng tháp, cầm quân giữ làng trước giặc Hắc Phong',
  accent: '#c8572a',
  orientation: 'landscape',
  usesTilt: false, kind: 'team', tags: "tower defense thủ thành phòng thủ tháp thánh gióng kingdom rush co-op", pad: true,
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Đẩy cần để chạy, tướng tự đánh giặc trong tầm, giữ nút Đánh để đánh nhanh hơn', 'Đứng lên ô đất có vòng màu của bạn rồi bấm Xây để dựng tháp, bấm tiếp để nâng cấp', 'Đứng giữa đường bấm Bẫy để đặt chông, rào, dầu', 'Đồng đội gục thì đứng cạnh để cứu', 'Xem đợt sắp tới trên TV: giặc bay, tàng hình, giáp dày cần đúng loại tháp', 'Sét đánh giặc ướt, lửa gặp dầu bùng cháy, đá đập vỡ băng', 'Chúa trùm báo trước bằng vùng đỏ: né ra, rồi chia nhau đạp các bệ sáng'],
  // Mở lại game thì trỏ sẵn vào màn đầu tiên chưa qua.
  resume: (s) => ({ stage: String(Math.min(STAGES.length, STAGES.findIndex((_, i) => !s['s' + (i + 1)]) + 1 || STAGES.length)) }),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'camp', choices: [
      { value: 'camp', label: 'Chiến dịch', mark: (s) => `★ ${total(s, 's')}/${STAGES.length * 3}` },
      { value: 'endless', label: 'Vô tận', mark: (s) => `◆ ${Object.keys(FEATS).filter((k) => s['a_' + k]).length}/${Object.keys(FEATS).length}` },
      { value: 'daily', label: 'Thử thách hôm nay', mark: (s) => { const best = Math.max(0, ...Object.keys(s).filter((k) => /^d\d+$/.test(k)).map((k) => s[k])); return best ? `▲ ${best}` : '' } },
      { value: 'versus', label: 'Đối đầu hai làng' },
    ] },
    { id: 'stage', label: 'Màn chơi', scene: true, default: '1', when: camp, choices: STAGES.map((d, i) => ({ value: String(i + 1), label: d.name, locked: (s) => i > 0 && !s['s' + i], mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) + (s['o' + (i + 1)] ? '◆' : '') + (s['h' + (i + 1)] ? '▲' : '') })) },
    { id: 'map', label: 'Bản đồ', scene: true, default: '3', when: (o) => o.mode === 'endless', choices: MAPS.map((i) => ({ value: String(i), label: STAGES[i - 1].name, mark: (s) => (s['e' + i] ? `▲ ${s['e' + i]}` : '') })) },
    { id: 'duel', label: 'Bản đồ', scene: true, default: '1', when: (o) => o.mode === 'versus', choices: [{ value: '1', label: 'Đồng làng' }, { value: '2', label: 'Bến sông' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'eco', label: 'Tiền', default: 'own', when: (o) => o.mode !== 'versus', choices: [{ value: 'own', label: 'Túi riêng' }, { value: 'shared', label: 'Quỹ chung' }] },
    { id: 'sell', label: 'Bán tháp', default: 'own', choices: [{ value: 'own', label: 'Chỉ tháp của mình' }, { value: 'any', label: 'Ai bán cũng được' }] },
  ],
} satisfies GameManifest as GameManifest
