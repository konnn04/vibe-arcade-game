import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      match: ['Một trận bình thường, chia đội đấu nhau hoặc cùng đấu máy. Bắt đầu từ đây.', 'A normal match, against each other or together against bots. Start here.'],
      cup: ['Cả nhóm một đội, qua tứ kết, bán kết, chung kết. Thắng cúp thì mở hạng cao hơn.', 'Everyone on one team through quarter final, semi final and final. Win to unlock the next tier.'],
      party: ['Trận đấu kèm luật lạ: bóng to dần, gió giật, lưới lên xuống. Chiêu đầy nhanh hơn. Cho vui.', 'A match with silly rules: growing balls, gusts, a moving net. Specials charge faster. Pure fun.'],
      crate: ['Máy phát bóng, bạn đánh sao cho bóng rơi trúng thùng trước khi hết giờ. Thùng vàng ăn gấp ba.', 'Balls are fed to you, land them on the crates before time runs out. The gold crate is worth triple.'],
      keep: ['Cùng nhau giữ bóng qua lại càng lâu càng tốt, rơi là mất một mạng.', 'Work together to keep the rally going. Dropping it costs a life.'],
    },
    fun: {
      mix: ['Cứ vài điểm lại đổi sang luật vui khác.', 'The fun rule changes every few points.'],
      grow: ['Mỗi cú đánh bóng lại to ra.', 'The ball grows with every hit.'],
      wind: ['Gió đổi hướng mỗi pha, nhìn lá cờ.', 'The wind shifts each rally, watch the flag.'],
      net: ['Lưới cứ lên xuống, canh lúc thấp mà đánh.', 'The net moves up and down, hit when it is low.'],
      turbo: ['Loạt đánh càng dài bóng càng nhanh.', 'The longer the rally, the faster the ball.'],
      moon: ['Bóng bay lơ lửng, ai cũng nhảy rất cao.', 'The ball floats and everyone jumps high.'],
    },
    score: {
      side: ['Đúng luật pickleball: chỉ bên đang giao mới ghi điểm.', 'Proper pickleball: only the serving side can score.'],
      rally: ['Thắng pha nào cũng được điểm, trận nhanh hơn.', 'Every rally scores a point, so games are quicker.'],
    },
    side: {
      vs: ['Người chơi chia hai đội đấu nhau.', 'Players split into two teams.'],
      co: ['Người thật chung đội, đấu với máy.', 'All real players on one team against bots.'],
    },
    help: {
      on: ['Con thú tự chạy tới chỗ bóng rơi, bạn chỉ lo đánh.', 'Your animal runs to the ball by itself, you just hit.'],
      off: ['Tự điều khiển chạy tới vòng tròn báo điểm rơi.', 'You run to the landing circle yourself.'],
    },
    view: { _: ['Chọn Cả trên điện thoại thì mỗi người có góc nhìn riêng, đứng sau lưng đội mình. TV vẫn chiếu toàn sân. Hợp khi hai người đấu với nhau.', 'On phones too gives each player their own view from behind their team while the TV shows the whole court. Best when two people play each other.'] },
    cam: { _: ['Góc nhìn trên TV.', 'The camera angle on the TV.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đánh cho bóng rơi trong sân đối phương, hoặc ép họ đánh hỏng.', 'Land the ball in the other court or force them into an error.']],
    [['Việc cần làm', 'What to do'],
      ['Chạy tới vòng tròn báo điểm rơi.', 'Get to the landing circle.'],
      ['Giữ nút để lấy đà, thả đúng lúc vòng tròn khép lại là cú Hoàn hảo. Giữ luôn thì thú tự đánh.', 'Hold a button to wind up and release as the circle closes for a perfect shot. Keep holding and your animal swings on its own.'],
      ['Giao bóng: giữ nút, thả ở vùng vàng.', 'Serving: hold the button and release in the gold zone.'],
      ['Đông hơn số chỗ thì thay người sau mỗi bốn pha.', 'With extra players, subs rotate in every four rallies.']],
    [['Điều khiển', 'Controls'],
      ['Cần để đi, gạt lúc đánh để chọn góc và độ sâu.', 'Stick to move, push it while hitting to choose angle and depth.'],
      ['Cầu lông: Phông, Đập, Bỏ nhỏ, Tạt. Pickleball: Drive, Đập, Dink, Lob.', 'Badminton: Clear, Smash, Drop, Drive. Pickleball: Drive, Smash, Dink, Lob.'],
      ['Bóng chuyền: Đỡ rồi Chuyền, Đập, Bỏ nhỏ, Chắn hoặc Nhào.', 'Volleyball: Dig then Set, Smash, Drop, Block or Dive.'],
      ['Tự chạy bật tắt được ngay trên tay cầm.', 'You can switch auto-run on or off on the controller.']],
    [['Nhân vật', 'Characters'],
      ['Đánh hay làm đầy thanh hứng khởi, đầy thì bấm Chiêu rồi đánh cú kế tiếp.', 'Good play fills your meter. When full, tap Special and hit your next shot.'],
      ['Mỗi con thú một chiêu: bóng lượn, rơi chì, bóng giả, nhảy cao, chạy nhanh, đẩy lùi, dậm đất, đập lửa.', 'Each animal has its own: curving ball, dead drop, fake balls, high jump, sprint, knockback, ground stomp, fire smash.']],
    [['Mẹo', 'Tips'],
      ['Đánh về chỗ đối thủ vừa rời đi.', 'Aim for the spot your opponent just left.'],
      ['Phông sâu cho kịp về giữa sân.', 'A deep clear buys time to get back to the middle.']],
  ],
})
