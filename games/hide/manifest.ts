import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'hide', title: 'Đồ Vật Trốn Tìm', tagline: 'Biến thành cái chum, cái nón mà trốn thợ săn', accent: '#2fa56a', orientation: 'landscape', usesTilt: false, kind: 'action', tags: 'trốn tìm đồ vật prop hunt hide seek biến hình thợ săn chợ quê hội an tết chợ nổi', pad: true, minPlayers: 4, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => true,
  howto: ['Người trốn ngắm một món đồ rồi bấm Biến, đứng vào hàng, bấm Đứng im để khớp hướng. Khoá rồi thì gạt cần để bay camera đi ngó thợ săn', 'Lâu lâu người trốn tự huýt sáo. Bấm Trêu thì lộ chỗ nhưng được điểm, thợ săn càng gần càng nhiều', 'Bị lộ thì tung bột cho thợ săn mù rồi chạy, hoặc để lại hàng nhái đánh lừa', 'Thợ săn bắn nhầm đồ thật mất tiền cọc, hết cọc phải đi rửa chén', 'Bom tiêu làm đồ giả hắt xì, gà dò rung khi có người trốn ở gần, nơm tre úp đứng một chỗ', 'Màn chính chọn Góc thợ săn thì ai nhìn cũng được. Toàn cảnh lộ hết chỗ trốn, thợ săn đừng ngó'],
  options: [
    { id: 'mode', label: 'Kiểu chơi', scene: true, default: 'co', choices: [{ value: 'co', label: 'Kinh điển' }, { value: 'lay', label: 'Lây nhiễm' }, { value: 'doi', label: 'Đảo vai' }] },
    { id: 'map', label: 'Bản đồ', scene: true, default: '0', choices: [{ value: '0', label: 'Chợ quê' }, { value: '1', label: 'Phố cổ đêm rằm' }, { value: '2', label: 'Hẻm cơm tấm' }, { value: '3', label: 'Nhà ba gian ngày Tết' }, { value: '4', label: 'Chợ nổi' }, { value: '5', label: 'Trường làng' }] },
    { id: 'screen', label: 'Màn chính', scene: true, default: 'hunter', choices: [{ value: 'hunter', label: 'Góc thợ săn' }, { value: 'all', label: 'Toàn cảnh, lộ chỗ trốn' }] },
    { id: 'time', label: 'Thời gian săn', default: '120', choices: [{ value: '90', label: '1 phút rưỡi' }, { value: '120', label: '2 phút' }, { value: '150', label: '2 phút rưỡi' }, { value: '180', label: '3 phút' }] },
    { id: 'hs', label: 'Số thợ săn', default: 'auto', choices: [{ value: 'auto', label: 'Tự chia' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
    { id: 'rds', label: 'Số hiệp', default: '3', choices: [{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }, { value: 'du', label: 'Ai cũng được săn' }] },
    { id: 'sk', label: 'Máy chơi', default: 'vua', choices: [{ value: 'de', label: 'Dễ' }, { value: 'vua', label: 'Vừa' }, { value: 'kho', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
