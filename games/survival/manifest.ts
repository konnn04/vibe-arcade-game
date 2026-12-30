import type { GameManifest } from '@arcade/sdk'
import './en'

export default {
  id: 'survival', title: 'Đấu Trường Sơn Màu: Sinh Tồn', tagline: 'Đổ bộ Đảo Mắt Bão, thoát màn khí độc từ du thuyền',
  contributors: ['Konnn04'], accent: '#14857c', orientation: 'landscape', usesTilt: true, kind: 'action',
  tags: "bắn súng sơn đảo sinh tồn nhảy dù battle royale squad paintball fps",
  minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, cast: () => [], phoneView: () => true,
  howto: [
    'Du thuyền Mắt Bão tổ chức cuộc săn, phun khí độc và bắn tên lửa vào đảo.',
    'Chọn lúc nhảy, kéo cần để lượn. Bung và cắt dù nhiều lần, đáp xuống mái nhà để lấy lợi thế.',
    'Cần trái di chuyển, kéo bên phải để nhìn. Giữ Bắn và kéo để ngắm.',
    'Có hai đảo: Mắt Bão với Hà Nội, Sài Gòn, Hội An, Hạ Long, và Nắng Gió với Huế, Đà Nẵng, Đà Lạt, Mũi Né. Nhà nào cũng vào được để nhặt đồ.',
    'Mang được hai súng, chạm ô súng để đổi. Lại gần đồ thì hiện danh sách, chạm món nào lấy món đó.',
    'Hạ đối thủ thì lục hòm đồ họ để lại. Hộp cứu thương hồi máu ngay, nước tăng lực hồi dần và chạy nhanh hơn.',
    'Đẩy cần hết cỡ về trước để chạy nhanh, đang chạy mà bấm Ngồi thì trượt.',
    'Dùng thang lên mái hoặc lái xe chạy bo, xe qua được cầu.',
    'Tránh vùng đỏ, vào vòng trắng trước khi khí độc tràn tới. Đội cuối cùng còn đứng thắng.',
    'Giữ nút cứu bên cạnh đồng đội ngã hoặc gọi họ trở lại tại trạm dấu cộng.',
  ],
  options: [
    { id: 'map', label: 'Bản đồ', default: 'dao', choices: [{ value: 'dao', label: 'Đảo Mắt Bão' }, { value: 'gio', label: 'Đảo Nắng Gió' }] },
    { id: 'mode', label: 'Kiểu chơi', default: 'solo', choices: [
      { value: 'solo', label: 'Đơn đấu' }, { value: 'squad', label: 'Đội bốn người' }, { value: 'lone', label: 'Một mình đấu đội' },
    ] },
    { id: 'size', label: 'Quy mô trận', default: '64', choices: [{ value: '64', label: '64 đấu thủ' }, { value: '100', label: '100 đấu thủ' }] },
    { id: 'length', label: 'Độ dài trận', default: 'mid', choices: [{ value: 'short', label: 'Ngắn' }, { value: 'mid', label: 'Vừa' }, { value: 'long', label: 'Dài' }] },
    { id: 'level', label: 'Máy chơi', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest

