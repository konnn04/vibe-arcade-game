import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      camp: ['Cả nhóm cùng săn qua mười hai màn, đủ điểm chung mới qua. Ba màn có trùm.', 'The group hunts through twelve stages and must reach a shared score. Three stages have bosses.'],
      duel: ['Mỗi vòng một luật khác nhau, vòng chót nhân đôi điểm. Ai nhiều điểm nhất thắng.', 'Every round has a different rule and the last one counts double. Highest score wins.'],
      team: ['Chia hai đội Đỏ và Xanh, cộng điểm cả đội.', 'Red against Blue, with everyone’s points added up.'],
    },
    stage: { _: ['Qua một màn thì mở màn sau. Điểm càng cao càng nhiều sao.', 'Clear a stage to unlock the next. Higher scores earn more stars.'] },
    rounds: { _: ['Mỗi vòng khoảng một phút, tính cả lúc đọc luật.', 'Each round takes about a minute including the rule card.'] },
    aid: {
      _: ['Đạn được phép lệch bao nhiêu mà vẫn tính trúng.', 'How far off a shot can be and still count.'],
      easy: ['Hợp trẻ nhỏ và người mới.', 'Good for small kids and first timers.'],
      mid: ['Lệch một chút vẫn trúng.', 'A near miss still hits.'],
      hard: ['Phải chạm đúng con vịt.', 'You must hit the duck itself.'],
    },
    bots: { _: ['Máy ngắm nhanh và chuẩn tới đâu.', 'How fast and accurate the bots are.'] },
  },
  guide: [
    [['Cầm súng', 'Holding the gun'],
      ['Cầm dọc điện thoại, đầu máy chĩa vào TV, ngón cái đặt lên nút đỏ.', 'Hold the phone upright and point its top edge at the TV with your thumb on the red button.'],
      ['Muốn ngắm bằng cách chĩa máy thì vào phòng bằng kết nối bảo mật, ở mục nghiêng máy lúc nhập tên.', 'Pointing needs the secure connection, found in the tilt section where you type your name.'],
      ['Tâm ngắm bị lệch thì chĩa vào giữa TV rồi bấm Về giữa.', 'If the crosshair drifts, point at the middle of the TV and press Centre.'],
      ['Không có cảm biến thì vuốt ngón tay trên màn hình để ngắm.', 'Without a sensor, drag on the screen to aim.']],
    [['Ghi điểm', 'Scoring'],
      ['Cứ năm phát trúng liền nhau thì điểm nhân thêm nửa lần, tới gấp ba. Bắn trượt là mất chuỗi.', 'Every five hits in a row adds half a multiplier, up to triple. One miss resets it.'],
      ['Trúng ngay giữa con vịt được thêm 40 điểm.', 'A dead centre hit adds 40 points.'],
      ['Bắn vịt con hoặc gà nhà bị trừ điểm.', 'Shooting ducklings or hens costs points.']],
    [['Ba khẩu súng', 'Three guns'],
      ['Súng Nút Chai sáu phát, bắn nhanh.', 'The Cork Gun has six quick shots.'],
      ['Súng Hoa Cải hai phát, trúng nhiều con một lúc.', 'The Scatter Gun has two shots that hit several ducks.'],
      ['Súng Ngắm ba phát, phải chuẩn nhưng điểm nhân rưỡi.', 'The Sharpshooter has three precise shots worth half as much again.']],
    [['Để ý', 'Watch for'],
      ['Trứng bay vào màn hình mà không bắn vỡ thì cả nhóm mất chuỗi và bị che mắt.', 'An egg that reaches the screen blinds everyone and breaks all combos.'],
      ['Thùng quà cho đạn liên thanh, nhân đôi điểm, đạn pháo hoa hoặc làm vịt buồn ngủ.', 'Gift crates give rapid fire, double points, firework shots or sleepy ducks.'],
      ['Bom nổ trúng mọi con ở gần, kể cả trùm.', 'Bombs hit everything nearby, bosses included.']],
  ],
})
