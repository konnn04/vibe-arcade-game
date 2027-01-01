import { ladderCast, ladderChoice, ladderOption, ladderResume, onLadder, type GameManifest, type Options } from '@arcade/sdk'
import { isCards, PLAYS, TABLES, type Play } from './rules'
import './en'

const open = (o: Options) => !onLadder(o), slot = (o: Options) => o.mode === 'may' || o.mode === 'to' || o.mode === 'vong'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'bluff',
  title: 'Quán Nói Xạo',
  tagline: 'Mười trò nói dối ở quán ốc đêm',
  accent: '#17685f',
  orientation: 'portrait',
  usesTilt: false, kind: 'party', tags: "noi xao boc phet nói dối xì tố xúc xắc liar bluff poker dice",
  minPlayers: 2,
  cast: ladderCast(TABLES), resume: ladderResume,
  maxPlayers: (o) => (onLadder(o) ? 4 : 8),
  maxSeats: () => 8,
  toss: true, phoneView: () => false,
  howto: ['Bài, xúc xắc, ô máy chỉ hiện trên điện thoại của bạn', 'Nói thật hay nói xạo đều được, miễn người ta tin', 'Bắt trúng kẻ xạo thì họ bị phạt, bắt sai thì bạn bị', 'Nhìn kỹ màn hình: ai xạo hay lộ tật'],
  options: [
    { id: 'mode', label: 'Trò chơi', scene: true, default: 'mon', choices: [...PLAYS.map((p) => ({ value: p.id as string, label: p.name })), ladderChoice()] }, ladderOption(),
    { id: 'house', label: 'Luật nhà', default: 'std', when: (o) => open(o) && !slot(o) || o.mode === 'may' || o.mode === 'vong', choices: [{ value: 'std', label: 'Chuẩn' }, { value: 'fast', label: 'Nhanh' }, { value: 'hard', label: 'Khắc nghiệt' }] },
    { id: 'lives', label: 'Số mạng', default: '3', when: open, choices: [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }, { value: '5', label: '5' }] },
    { id: 'tell', label: 'Lộ tật khi xạo', default: 'on', when: (o) => open(o) && (isCards(o.mode as Play) || o.mode === 'xx' || o.mode === 'xxdo' || o.mode === 'may'), choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'level', when: open, label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '15', label: '15 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
  ],
} satisfies GameManifest as GameManifest
