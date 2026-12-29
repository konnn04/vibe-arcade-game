import type { GameManifest } from '@arcade/sdk'
import './en'
import { DUELS, LEVELS } from './maps'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'cook', title: 'Bếp Xóm Đỏ Lửa', tagline: 'Cả nhà chung một bếp, khách đang đợi', accent: '#e0503a', orientation: 'landscape', usesTilt: false, kind: 'team', tags: "nấu ăn đầu bếp overcooked nhà hàng món việt phở bánh mì cook kitchen", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Nhìn phiếu trên màn hình: lấy đồ, thái, nấu, bày ra đĩa rồi giao', 'Nút Lấy: nhặt, đặt, bỏ vào nồi, bày lên đĩa. Nút Làm: thái, rửa, dập lửa, hoặc ném đồ sống cho bạn', 'Đồ chín thì cầm đĩa tới nồi hoặc chảo mà múc', 'Nồi để quá lửa sẽ cháy và lan ra bàn bên, lấy bình chữa cháy mà dập', 'Giao đúng thứ tự phiếu thì tiền thưởng nhân lên tới bốn lần', 'Thi bếp: hai đội cùng thực đơn, ai nhiều điểm hơn thì thắng'],
  resume: (s): Record<string, string> => { let i = 1; while (i < LEVELS.length && s['s' + i]) i++; return i > 1 ? { stage: String(i) } : {} },
  options: [
    { id: 'mode', label: 'Kiểu chơi', default: 'coop', choices: [{ value: 'coop', label: 'Hợp sức' }, { value: 'duel', label: 'Thi bếp' }, { value: 'endless', label: 'Ca không nghỉ' }] },
    { id: 'stage', label: 'Màn', scene: true, default: '1', when: (o) => o.mode !== 'duel', choices: LEVELS.map((l, i) => ({ value: String(i + 1), label: l.name, locked: (s) => i > 0 && !s['s' + i], mark: (s) => '★'.repeat(s['s' + (i + 1)] ?? 0) })) },
    { id: 'map', label: 'Bếp', scene: true, default: '0', when: (o) => o.mode === 'duel', choices: DUELS.map((l, i) => ({ value: String(i), label: l.name })) },
    { id: 'level', label: 'Phụ bếp máy', default: 'mid', choices: [{ value: 'easy', label: 'Chậm' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Nhanh' }] },
  ],
} satisfies GameManifest as GameManifest
