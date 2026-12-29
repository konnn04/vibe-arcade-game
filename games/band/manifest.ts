import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'band', title: 'Ban Nhạc Xóm', tagline: 'Mỗi điện thoại là một nhạc cụ, cả nhà thành ban nhạc', accent: '#8a3a2a', orientation: 'landscape', usesTilt: false, kind: 'party', tags: "nhạc piano đàn guitar trống sáo kèn violon ban nhạc tự do sandbox", minPlayers: 1, maxPlayers: () => 6, maxSeats: () => 6, phoneView: () => false,
  howto: ['Chọn nhạc cụ, điện thoại biến thành nhạc cụ đó', 'Chơi tự do, không điểm, đổi nhạc cụ lúc nào cũng được', 'Chưa biết nhạc? Nốt sáng là nốt hợp giọng, bấm nốt nào cũng êm tai', 'Thu một đoạn cho lặp lại rồi chơi chồng lên', 'Đeo tai nghe thì cho tiếng ra điện thoại, nghe tức thì'],
  options: [
    { id: 'place', label: 'Sân khấu', scene: true, default: 'dinh', choices: [{ value: 'dinh', label: 'Sân đình đêm hội' }, { value: 'cafe', label: 'Quán cà phê' }, { value: 'lights', label: 'Sân khấu lớn' }, { value: 'river', label: 'Bờ sông' }, { value: 'studio', label: 'Phòng thu' }] },
    { id: 'groove', label: 'Trống nền', default: 'none', choices: [{ value: 'none', label: 'Không' }, { value: 'ballad', label: 'Chậm' }, { value: 'pop', label: 'Pop' }, { value: 'funk', label: 'Funk' }, { value: 'bossa', label: 'Bossa' }, { value: 'dan', label: 'Dân gian' }] },
  ],
} satisfies GameManifest as GameManifest
