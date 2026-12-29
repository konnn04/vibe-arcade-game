import { addEnglish } from '@arcade/sdk'
import '../fps/en'
addEnglish({
  'Đảo ghép từ Hà Nội, Sài Gòn, Hội An, Sa Pa, Hạ Long và Miền Tây. Nhà nào cũng vào được để nhặt đồ.': 'The island brings together Hanoi, Saigon, Hoi An, Sa Pa, Ha Long and the Mekong. Enter any house to loot it.',
  'Mang được hai súng, chạm ô súng để đổi. Thùng tiếp tế thả dù có đồ hiếm.': 'Carry two guns and tap the gun slot to swap. Supply crates that parachute in hold rare gear.',
  'Dùng thang lên mái hoặc lái xe chạy bo, xe qua được cầu.': 'Climb ladders to rooftops or drive ahead of the gas. Vehicles can cross bridges.',
  'Đồng đội cần cứu · {0} m': 'Ally down · {0} m',
  'Đấu Trường Sơn Màu: Sinh Tồn': 'Paintball Arena: Survival',
  'Đổ bộ Đảo Mắt Bão, thoát màn khí độc từ du thuyền': 'Drop onto Storm Eye Island and escape the gas released by the yacht',
  'Du thuyền Mắt Bão tổ chức cuộc săn, phun khí độc và bắn tên lửa vào đảo.': 'The Storm Eye yacht runs the hunt, releasing gas and launching missiles at the island.',
  'Chọn lúc nhảy, kéo cần để lượn. Bung và cắt dù nhiều lần, đáp xuống mái nhà để lấy lợi thế.': 'Pick your jump, steer with the stick and alternate between freefall and gliding. Land on a roof for high ground.',
  'Cần trái di chuyển, kéo bên phải để nhìn. Giữ Bắn và kéo để ngắm.': 'Move with the left stick. Drag on the right to look around or drag Fire to aim while shooting.',

  'Tránh vùng đỏ, vào vòng trắng trước khi khí độc tràn tới. Đội cuối cùng còn đứng thắng.': 'Avoid red zones and reach the white circle before the gas arrives. Last team standing wins.',
  'Giữ nút cứu bên cạnh đồng đội ngã hoặc gọi họ trở lại tại trạm dấu cộng.': 'Hold to revive a downed teammate or bring them back at a station marked with a cross.',
  'Đơn đấu': 'Solo', 'Đội bốn người': 'Squads of four', 'Một mình đấu đội': 'Solo vs squads',
  'Quy mô trận': 'Match size', '64 đấu thủ': '64 contestants', '100 đấu thủ': '100 contestants',
  'Mở thùng tiếp tế': 'Open supply crate', 'Bão': 'Storm', 'Đổi súng': 'Swap weapon',
  'Hà Nội': 'Hanoi', 'Sài Gòn': 'Saigon', 'Hội An': 'Hoi An', 'Sa Pa': 'Sa Pa', 'Hạ Long': 'Ha Long', 'Miền Tây': 'Mekong Delta',
  'Việt Nam thu nhỏ: Hà Nội, Sài Gòn, Hội An, Sa Pa, Hạ Long, Miền Tây': 'Vietnam in miniature: Hanoi, Saigon, Hoi An, Sa Pa, Ha Long, the Mekong Delta', 'ĐẢO MẮT BÃO': 'STORM EYE ISLAND',
  'Du thuyền đã chọn bạn. Sống sót đến cuối cùng.': 'The yacht chose you. Be the last one standing.',
  'Cửa đã mở · Tự nhảy sau {0}s': 'Ramp open · Auto-drop in {0}s', 'Độ cao {0} m': 'Altitude {0} m',
  'Tên lửa · {0}s': 'Missiles · {0}s', 'Khí độc! Vào bo': 'Gas! Get inside', 
  '✚ Trạm hồi sinh   ▬ Xe   ■ Tiếp tế   ● Đồng đội': '✚ Recall station   ▬ Vehicle   ■ Supplies   ● Ally',
  'Hạng {0} · {1} lần hạ': 'Place {0} · {1} tags', 'Đội máy {0} sống sót': 'Bot team {0} survived', 'Chiến thắng trên Đảo Mắt Bão!': 'Victory on Storm Eye Island!',
  'Bản đồ đảo': 'Island map', 'Đóng bản đồ': 'Close map', 'Nhảy khỏi máy bay': 'Jump out', 'Bung dù': 'Deploy', 'Cắt dù': 'Cut chute',
  'Chờ cứu · {0}s': 'Awaiting rescue · {0}s', 'Đang theo dõi': 'Spectating', 'Nhặt {0}': 'Pick up {0}', 'Nạp': 'Reload',
  'Lái xe': 'Drive', 'Xuống xe': 'Exit', 'Giữ để cứu': 'Hold to revive', 'Giữ để hồi sinh': 'Hold to recall', 'Dùng thang': 'Use ladder',
  'Nhặt giáp': 'Take armor', 'Lấy hộp cứu thương': 'Take medkit', 'Máy {0}': 'Bot {0}', 'Dùng hộp cứu thương': 'Use medkit',
})
// Biển hiệu trên đảo giữ nguyên tiếng Việt ở cả hai ngôn ngữ
addEnglish(Object.fromEntries(['PHỞ GIA TRUYỀN', 'BÚN CHẢ', 'CƠM TẤM', 'TẠP HÓA', 'SỬA XE MÁY', 'CẮT TÓC', 'THUỐC TÂY', 'TIỆM VÀNG', 'NHÀ SÁCH', 'MAY ĐO', 'GIÀY DÉP', 'HOA TƯƠI', 'ĐIỆN NƯỚC', 'TRÀ SỮA', 'HẢI SẢN', 'CHÈ BA MÀU', 'BÚN BÒ HUẾ', 'TRÀ ĐÁ', 'XÔI CHÈ', '  ★  SỐ ', 'CHỢ BẾN THÀNH', 'BƯU ĐIỆN SÀI GÒN', 'CHÙA CẦU · HỘI AN'].map((s) => [s, s])))
