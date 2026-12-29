import type { GameManifest } from '@arcade/sdk'
import { CATS } from './bank'
import './en'
import { MODES } from './modes'
import { readWords } from './words'

const g = (o: { mode?: string }) => MODES.find((m) => m.id === o.mode)?.group
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'draw',
  title: 'Vẽ Bậy Đoán Bừa',
  tagline: 'Viết, vẽ, chuyền tay, rồi cười bò khi mở sổ',
  accent: '#c2532f',
  orientation: 'portrait',
  usesTilt: false, kind: 'party', tags: "ve vời đoán chữ tam sao thất bản gartic draw guess hoạ sĩ truyền tay",
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  resume: (s) => ({ words: readWords(s).join('\n') }),
  howto: ['Vẽ và viết trên điện thoại, mỗi người một việc bí mật', 'TV mở sổ từng cuốn, diễn lại từng nét vẽ', 'Thả mặt cười, thả tim bức ưng nhất', 'Xấu cũng được, càng méo càng vui'],
  options: [
    { id: 'mode', label: 'Cách chơi', scene: true, default: 'chuyen', choices: MODES.map((m) => ({ value: m.id as string, label: m.name })) },
    { id: 'len', label: 'Độ dài', default: 'mid', choices: [{ value: 'short', label: 'Ngắn' }, { value: 'mid', label: 'Vừa' }, { value: 'long', label: 'Dài' }] },
    { id: 'time', label: 'Thời gian', default: 'mid', choices: [{ value: 'fast', label: 'Gấp' }, { value: 'mid', label: 'Vừa' }, { value: 'slow', label: 'Thong thả' }] },
    { id: 'pace', label: 'Mở sổ', default: 'hand', when: (o) => g(o) === 'chain', choices: [{ value: 'hand', label: 'Trưởng phòng bấm' }, { value: 'auto', label: 'Tự chạy' }] },
    { id: 'team', label: 'Chia phe', default: 'solo', when: (o) => o.mode === 'doan', choices: [{ value: 'solo', label: 'Ai nấy lo' }, { value: 'team', label: 'Hai đội' }, { value: 'duo', label: 'Hai người cùng vẽ' }] },
    { id: 'cat', label: 'Chủ đề từ', default: 'all', choices: [{ value: 'all', label: 'Trộn hết' }, ...CATS.map((c) => ({ value: c.id, label: c.name }))] },
    { id: 'fill', label: 'Ít người', default: 'on', choices: [{ value: 'on', label: 'Máy chen vào' }, { value: 'off', label: 'Chỉ người thật' }] },
  ],
} satisfies GameManifest as GameManifest
