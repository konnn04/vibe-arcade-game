import type { GameManifest, GameOption, Options } from '@arcade/sdk'
import { ACH, CUSTOM, ROLES } from './rules'
import './en'

const own = (o: Options) => o.set === 'tuy', yn = [{ value: '0', label: 'Không' }, { value: '1', label: 'Có' }]
/** Mỗi vai một công tắc, chỉ hiện khi trưởng phòng chọn Tự chọn. */
const picks: GameOption[] = CUSTOM.map((r) => ({ id: 'r_' + r, label: ROLES[r].name, desc: ROLES[r].desc, group: 'Vai trong bộ bài', when: own, default: r === 'tientri' || r === 'baove' || r === 'phuthuy' ? '1' : '0', choices: yn }))

export default {
  id: 'wolf',
  title: 'Ma Sói',
  tagline: 'Đêm làng cổ, ai là sói đội lốt người',
  accent: '#3b3f8f',
  orientation: 'portrait',
  usesTilt: false, kind: 'party', tags: "ma soi werewolf mafia lang co an vai bo phieu tien tri",
  minPlayers: 1,
  maxPlayers: () => 8,
  maxSeats: () => 8,
  phoneView: () => false,
  howto: ['Vai của bạn chỉ có trên điện thoại: giữ thẻ để xem, đừng cho ai thấy', 'Đêm: ai cũng chọn người rồi bấm Xong, kể cả dân thường, nên không ai đoán được vai', 'Ngày: bàn cãi, bấm câu nói để khai, đề cử rồi bỏ phiếu treo hay tha', 'Làng thắng khi hết sói. Sói thắng khi đông bằng phe còn lại'],
  options: [
    { id: 'set', label: 'Bộ vai', default: 'coban', choices: [{ value: 'coban', label: 'Cơ bản' }, { value: 'roinao', label: 'Rối não' }, { value: 'honloan', label: 'Hỗn loạn' }, { value: 'tuy', label: 'Tự chọn vai' }] },
    { id: 'size', label: 'Số dân trong làng', scene: true, default: 'auto', choices: [{ value: 'auto', label: 'Tự chia' }, ...['6', '7', '8', '9', '10', '12', '14', '16'].map((v) => ({ value: v, label: v }))] },
    { id: 'wolves', label: 'Số sói', default: 'auto', choices: [{ value: 'auto', label: 'Tự chia' }, ...['1', '2', '3', '4'].map((v) => ({ value: v, label: v }))] },
    ...picks,
    { id: 'talk', label: 'Thời gian bàn cãi', default: '90', choices: [{ value: '60', label: '1 phút' }, { value: '90', label: '1 phút rưỡi' }, { value: '150', label: '2 phút rưỡi' }, { value: '240', label: '4 phút' }] },
    { id: 'vote', label: 'Bỏ phiếu', default: 'open', choices: [{ value: 'open', label: 'Công khai' }, { value: 'secret', label: 'Kín' }] },
    { id: 'tie', label: 'Đề cử hoà phiếu', default: 'none', choices: [{ value: 'none', label: 'Không ai bị xử' }, { value: 'draw', label: 'Bốc thăm một người' }] },
    { id: 'reveal', label: 'Lật vai người chết', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'events', label: 'Biến cố trong làng', default: 'off', choices: [{ value: 'off', label: 'Không' }, { value: 'on', label: 'Có' }] },
    { id: 'series', label: 'Số ván tính điểm', default: '1', choices: [{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }] },
    { id: 'ach', label: 'Thành tích đã mở', default: 'x', choices: [{ value: 'x', label: 'Của làng', mark: (s) => `${ACH.filter((a) => s['a_' + a.id]).length}/${ACH.length}` }] },
  ],
} satisfies GameManifest as GameManifest
