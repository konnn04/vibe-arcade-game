import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'tycoon', title: 'Phố Chợ Phát Tài', tagline: 'Mua sạp, xây lầu, làm giàu cả phố', accent: '#22566a', orientation: 'portrait', usesTilt: false, kind: 'board', tags: "cờ tỷ phú", minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Đi bộ đổ một xúc xắc, đi xe đổ hai', 'Ghé đất trống thì mua, không mua thì cả bàn đấu giá', 'Khách ghé sạp của bạn phải trả tiền', 'Giữ trọn một phường thì được xây tới lầu', 'Ghé bến thì đi đò sang bến khác, ghé sân đình thì treo lồng đèn', 'Hết vòng, ai có gia tài lớn nhất là thắng'],
  options: [
    { id: 'map', label: 'Khu phố', scene: true, default: 'cho', choices: [{ value: 'lang', label: 'Làng Ven Hồ (24 ô)' }, { value: 'cho', label: 'Chợ Hai Bờ (32 ô)' }, { value: 'dao', label: 'Đảo Mùa Gió (40 ô)' }] },
    { id: 'rounds', label: 'Độ dài', default: '15', choices: [{ value: '10', label: '10 vòng' }, { value: '15', label: '15 vòng' }, { value: '25', label: '25 vòng' }, { value: '40', label: '40 vòng' }, { value: '0', label: 'Tới người cuối cùng' }] },
    { id: 'roles', label: 'Nghề riêng', default: 'on', choices: [{ value: 'on', label: 'Có' }, { value: 'off', label: 'Không' }] },
    { id: 'time', label: 'Thời gian mỗi lượt', default: '30', choices: [{ value: '20', label: '20 giây' }, { value: '30', label: '30 giây' }, { value: '60', label: '60 giây' }] },
    { id: 'level', label: 'Độ khó', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
