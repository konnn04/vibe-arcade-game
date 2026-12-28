import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      coop: ['Cả nhà chung một bếp, giao món trước khi hết giờ để lấy sao và mở màn sau.', 'Everyone shares one kitchen. Serve before time runs out to earn stars and unlock stages.'],
      duel: ['Chia hai đội, hai bếp cùng thực đơn, đội nhiều điểm hơn thắng.', 'Two teams, two kitchens, one menu. The higher score wins.'],
      endless: ['Không giới hạn giờ, lỡ năm phiếu là đóng bếp. Xem trụ được bao lâu.', 'No time limit, but five missed orders closes the kitchen. See how long you last.'],
    },
    stage: { _: ['Được ít nhất một sao thì mở màn kế.', 'Earn at least one star to unlock the next stage.'] },
    level: { _: ['Tay nghề của phụ bếp máy.', 'How quick the bot helpers are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Nhìn phiếu trên màn hình và giao đúng món trước khi khách bỏ về.', 'Watch the order tickets and serve each dish before the customer leaves.'],
      ['Giao đúng thứ tự phiếu thì tiền thưởng nhân lên tới bốn lần.', 'Serving tickets in order multiplies the tip, up to four times.']],
    [['Việc cần làm', 'What to do'],
      ['Lấy đồ, thái, nấu, bày ra đĩa rồi giao.', 'Fetch, chop, cook, plate and serve.'],
      ['Đồ chín thì cầm đĩa tới nồi hoặc chảo mà múc.', 'When food is done, bring a plate to the pot or pan.'],
      ['Nồi để quá lửa sẽ cháy và lan, lấy bình chữa cháy mà dập.', 'An overcooked pot catches fire and spreads. Grab the extinguisher.']],
    [['Điều khiển', 'Controls'],
      ['Cần để đi. Lấy: nhặt, đặt, bỏ vào nồi, bày lên đĩa.', 'Stick to move. Take picks up, puts down, fills pots and plates.'],
      ['Làm: thái, rửa, dập lửa, hoặc ném đồ sống cho bạn.', 'Work chops, washes, puts out fires, or throws raw food to a friend.'],
      ['Lướt để chạy nhanh một đoạn.', 'Dash for a quick burst.']],
    [['Mẹo', 'Tips'],
      ['Chia việc: một người thái, một người canh bếp, một người giao và rửa.', 'Split the work: one chops, one watches the stove, one serves and washes.']],
  ],
})
