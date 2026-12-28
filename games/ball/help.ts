import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      match: ['Đá một trận tính giờ, hai đội ghi bàn. Hoà thì ai ghi bàn vàng trước thắng.', 'A timed match between two teams. If level, the golden goal wins.'],
      cup: ['Cả nhóm một đội, hạ từng đội máy để đoạt cúp. Đối thủ càng sau càng khó.', 'Everyone on one team, beating bot sides one by one for the cup. Each is tougher.'],
      pen: ['Chỉ sút phạt đền: người sút chọn góc, người bắt đoán hướng.', 'Penalties only: the taker picks a corner, the keeper guesses.'],
    },
    cup: { _: ['Thắng đội nào thì mở đội kế.', 'Beat a side to unlock the next.'] },
    pitch: {
      0: ['Sân đất, bóng lăn và nảy vừa phải.', 'A dirt patch with average roll and bounce.'],
      1: ['Sân cứng, bóng lăn xa và nảy cao.', 'A hard court where the ball runs far and bounces high.'],
      2: ['Sân cỏ, người chạy nhanh hơn chút.', 'Grass, where players run a bit faster.'],
      3: ['Cát, bóng lăn chậm, ít nảy, chạy cũng nặng.', 'Sand: slow roll, little bounce, heavy legs.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đội ghi nhiều bàn hơn khi hết giờ thì thắng.', 'The side with more goals at full time wins.'],
      ['Bóng dội tường lưới, không có ném biên nên chơi liên tục.', 'The ball bounces off the fence, so there are no throw ins and play never stops.']],
    [['Điều khiển', 'Controls'],
      ['Cần để chạy. Giữ Chạy để tăng tốc, hết hơi thì đợi hồi.', 'Stick to move. Hold Sprint to speed up, then wait for stamina to return.'],
      ['Có bóng: Chuyền theo hướng cần gạt, giữ lâu thì chuyền bổng. Giữ Sút lấy đà rồi thả.', 'With the ball: Pass where the stick points, hold for a lofted pass. Hold Shoot to charge, then release.'],
      ['Không bóng: Xoạc để cướp, Gọi để đồng đội máy chuyền cho.', 'Without it: Slide to tackle, Call to get a pass from a bot mate.']],
    [['Vật phẩm', 'Items'],
      ['Chuyền và cướp bóng làm đầy thanh lửa. Đầy thì cú sút kế là Sút lửa.', 'Passing and tackling fill the fire meter. When full, your next shot is a fire shot.']],
    [['Mẹo', 'Tips'],
      ['Chuyền nhiều nhanh hơn một mình rê bóng.', 'Passing beats dribbling alone.'],
      ['Đừng xoạc bừa, hụt là mất vị trí.', 'Do not slide blindly, a miss leaves you out of place.']],
  ],
})
