import type { GameManifest } from '@arcade/sdk'
import './en'
import { LEVELS, levelName, OPEN } from './levels'

export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'duo',
  title: 'Hai Đứa',
  tagline: 'Phiêu lưu cho đúng hai người, thiếu một là kẹt',
  accent: '#e0567a',
  orientation: 'landscape',
  usesTilt: false, kind: 'team', tags: "hai người giải đố co-op lửa và nước fire water đền", pad: true,
  minPlayers: 2,
  maxPlayers: () => 2,
  maxSeats: () => 2,
  phoneView: () => false,
  howto: ['Mỗi người một khả năng riêng, đổi mới theo từng chương', 'Giữ nút khả năng để giúp bạn mình đi qua', 'Cùng đứng vào vòng sáng cuối màn để qua màn'],
  resume: (s) => ({ mission: String(Array.from({ length: LEVELS }, (_, i) => i + 1).find((n) => !s['m' + n]) ?? LEVELS) }),
  options: [
    { id: 'mission', label: 'Màn chơi', scene: true, default: '1', choices: Array.from({ length: LEVELS }, (_, i) => ({ value: String(i + 1), label: levelName(i + 1), locked: (s) => i > 0 && !OPEN.includes(i + 1) && !s['m' + i] })) },
    { id: 'role', label: 'Vai', default: 'same', choices: [{ value: 'same', label: 'Theo chỗ ngồi' }, { value: 'swap', label: 'Đổi vai cho nhau' }] },
  ],
} satisfies GameManifest as GameManifest
