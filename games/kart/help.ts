import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      race: ['Một chặng trên đường bạn chọn, về đích trước là thắng.', 'One race on the track you pick, first over the line wins.'],
      cup: ['Đua liền nhiều chặng, cộng điểm theo thứ hạng, điểm cao nhất đoạt cúp.', 'Several races back to back with points by placing. Most points takes the cup.'],
      tour: ['Đi qua từng chặng có mục tiêu: thứ hạng, thời gian, số lần bứt tốc hay bắn trúng. Đạt cao nhiều sao.', 'Stages with goals: place, time, boosts or hits. Do better for more stars.'],
    },
    stage: { _: ['Qua chặng nào thì mở chặng kế.', 'Clearing a stage unlocks the next.'] },
    cup: { _: ['Cúp càng nhiều chặng thì càng dài.', 'Cups with more races take longer.'] },
    mirror: {
      off: ['Đường như bình thường.', 'The normal track.'],
      on: ['Đường lật trái phải, khúc quen thành lạ.', 'The track flipped left to right, so familiar turns feel new.'],
    },
    display: {
      tv: ['Cả nhóm xem chung TV chia màn hình, điện thoại chỉ làm tay cầm.', 'Everyone watches a split TV and phones are just controllers.'],
      phone: ['Mỗi người nhìn đường trên điện thoại mình, chơi được tới tám người.', 'Each player sees the road on their own phone, up to eight people.'],
    },
    level: { _: ['Máy đua giỏi đến đâu.', 'How fast the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Chạy đủ số vòng và về đích trước.', 'Complete the laps and cross the line first.']],
    [['Điều khiển', 'Controls'],
      ['Xe tự chạy, bạn chỉ cần lái: nghiêng điện thoại hoặc bấm Rẽ trái, Rẽ phải.', 'The car drives itself, you steer by tilting or with Turn left and Turn right.'],
      ['Giữ Trượt khi vào cua, thả ra để tăng tốc. Có thêm Phanh.', 'Hold Drift through corners and release to boost. There is also Brake.'],
      ['Bấm Trượt đúng lúc đếm số 1 để xuất phát nhanh.', 'Press Drift right on the count of 1 for a fast start.']],
    [['Vật phẩm', 'Items'],
      ['Đâm vào hộp quà để lấy, rồi bấm Dùng vật phẩm.', 'Drive into a gift box, then press Use item.'],
      ['Tăng tốc, khiên, dầu trơn thả phía sau, tên lửa nhắm xe phía trước.', 'Boost, shield, oil slick dropped behind, and a rocket at the car ahead.'],
      ['Người tụt sau dễ được đồ mạnh: tia sét làm choáng xe phía trước, ngôi sao bất khả xâm phạm, trộm đồ.', 'Trailing drivers get stronger items: lightning that hits those ahead, an invincible star, and item theft.']],
    [['Nhân vật', 'Characters'],
      ['Năm loại xe chọn trước khi đua: cân bằng, hạt tiêu vọt nhanh, ông voi nặng và nhanh.', 'Five cars to choose: balanced, a quick light one, and a heavy fast one.'],
      ['Lướt ván trượt tích lực nhanh, tên lửa tăng tốc lâu hơn.', 'The surfer charges drifts fast, the rocket car boosts longer.']],
    [['Mẹo', 'Tips'],
      ['Bám sát sau xe khác để được gió đẩy.', 'Tuck in behind a car to catch its slipstream.']],
  ],
})
