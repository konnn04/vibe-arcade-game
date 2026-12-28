import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      ffa: ['Ai cũng là địch, xe còn lại cuối cùng thắng ván. Đủ số ván thì vô địch.', 'Everyone is an enemy, last tank standing takes the round. Reach the target to win.'],
      team: ['Hai đội đấu nhau, đội nào còn xe thì thắng ván.', 'Two teams, the side with a tank left takes the round.'],
      coop: ['Cả đội phá 24 ải máy, cứ hai ải chọn nâng cấp. Chung số lượt làm lại.', 'Clear 24 stages together with an upgrade every two. Retries are shared.'],
    },
    chap: { _: ['Qua chương nào thì mở chương kế.', 'Clearing a chapter unlocks the next.'] },
    map: { _: ['Mỗi bản đồ xếp tường và nước một kiểu. Đạn bay qua được nước, xe thì không.', 'Each map has its own walls and water. Shells cross water but tanks cannot.'] },
    level: { _: ['Máy bắn giỏi đến đâu.', 'How sharp the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Bắn nổ hết xe địch.', 'Blow up every enemy tank.'],
      ['Đấu lâu quá thì sàn thu hẹp dần.', 'Long rounds make the arena shrink.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái lái xe. Bấm Bắn để bắn, giữ rồi kéo để ngắm.', 'Left stick drives. Tap Fire to shoot, hold and drag to aim.'],
      ['Mìn: đặt rồi chạy đi.', 'Mine: drop it and drive off.']],
    [['Vật phẩm', 'Items'],
      ['Gạch vỡ được, nhặt hộp để có đạn chùm ba, đạn nảy, pháo, khiên, tốc độ, mìn hay hồi máu.', 'Bricks break. Boxes give triple shot, bouncing shells, rockets, shield, speed, mines or health.']],
    [['Mẹo', 'Tips'],
      ['Đạn dội tường một lần, dội trúng mình cũng mất máu.', 'Shells bounce once, and your own rebound hurts too.'],
      ['Vòng đỏ dưới đất là chỗ đạn cối rơi.', 'A red circle marks where a mortar will land.']],
  ],
})
