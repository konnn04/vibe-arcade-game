import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'camo', title: 'Tắc Kè Đổi Màu', tagline: 'Nép vào tường, tô người cho tiệp màu, nín thở', accent: '#58a83a', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "trốn tìm tắc kè hoa tô màu sơn chameleon camouflage paint hide seek nguỵ trang meccha", pad: true, minPlayers: 4, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => true,
  howto: ['Chạy tìm chỗ nép, chọn Dáng rồi bấm Tô. Vừa giữ dáng vừa đi được', 'Bấm Hút màu rồi chạm vào bức tường, sau đó quẹt lên người. Kéo ra ngoài thân để xoay, chụm hai ngón để phóng to', 'Đồng hồ Độ ẩn cho biết đứng xa nhìn vào còn lộ bao nhiêu', 'Tô xong bấm Khóa sơn để đi lại và nhìn quanh. Đứng cạnh tường thì bấm Bám tường để bò lên cao', 'Thợ săn bắn súng nước. Trúng một phát thì trôi sơn, chạy ngay còn kịp; trúng phát nữa là bị bắt', 'Bắn trật là hao nước, hết nước phải về giếng múc. Tạt xô nước làm trôi sơn cả một góc'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'co', choices: [{ value: 'co', label: 'Kinh điển' }, { value: 'lay', label: 'Lây nhiễm' }, { value: 'nguoc', label: 'Cả làng tìm một' }] },
    { id: 'map', label: 'Bản đồ', scene: true, default: '0', choices: [{ value: '0', label: 'Chợ quê' }, { value: '1', label: 'Phố cổ đêm rằm' }, { value: '2', label: 'Hẻm cơm tấm' }, { value: '3', label: 'Nhà ba gian ngày Tết' }, { value: '4', label: 'Chợ nổi' }, { value: '5', label: 'Trường làng' }] },
    { id: 'screen', label: 'Màn chính', scene: true, default: 'xa', choices: [{ value: 'xa', label: 'Toàn cảnh, không chỉ chỗ' }, { value: 'lo', label: 'Toàn cảnh, lộ chỗ trốn' }] },
    { id: 'hide', label: 'Giờ trốn và tô', default: '75', choices: [{ value: '50', label: '50 giây' }, { value: '75', label: '75 giây' }, { value: '110', label: '110 giây' }, { value: '150', label: '150 giây' }] },
    { id: 'time', label: 'Giờ đi tìm', default: '150', choices: [{ value: '100', label: '100 giây' }, { value: '150', label: '150 giây' }, { value: '210', label: '210 giây' }] },
    { id: 'hs', label: 'Số thợ săn', default: '0', when: (o) => o.mode !== 'nguoc', choices: [{ value: '0', label: 'Tự chia' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
    { id: 'rds', label: 'Số hiệp', default: '3', choices: [{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }, { value: 'du', label: 'Đủ vòng' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
  ],
} satisfies GameManifest
