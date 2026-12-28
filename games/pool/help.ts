import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      8: ['Chia bi trơn và bi khoang. Ăn hết nhóm mình rồi ăn bi 8 là thắng.', 'Solids and stripes. Pot your whole group, then the 8 to win.'],
      9: ['Luôn chạm bi số nhỏ nhất trước, ai ăn bi 9 hợp lệ là thắng ván.', 'Always hit the lowest ball first. Whoever legally pots the 9 wins.'],
      carom: ['Bàn không lỗ: bi cái chạm cả hai bi kia là được một điểm.', 'No pockets: your cue ball must touch both others to score a point.'],
      quiz: ['Một mình giải các thế bi khó dần.', 'Solve increasingly tricky setups on your own.'],
    },
    stage: { _: ['Qua thế này thì mở thế sau, được phép bỏ qua một thế.', 'Solve one to unlock more, and you may skip one.'] },
    rule: {
      free: ['Chạm đủ hai bi là có điểm.', 'Touching both balls scores.'],
      3: ['Bi cái phải chạm băng ít nhất ba lần trước khi trúng bi thứ hai. Rất khó.', 'The cue ball needs three cushions before the second ball. Very hard.'],
    },
    aid: {
      long: ['Đường ngắm dài, dễ canh.', 'A long guide line that makes aiming easy.'],
      short: ['Chỉ thấy một đoạn ngắn.', 'Only a short stretch of line.'],
      off: ['Không có đường ngắm, như bida thật.', 'No line at all, like a real table.'],
    },
    level: { _: ['Máy đánh giỏi đến đâu.', 'How skilled the bots are.'] },
  },
  guide: [
    [['Điều khiển', 'Controls'],
      ['Vuốt trên điện thoại để ngắm, vuốt chậm để chỉnh thật kỹ.', 'Swipe to aim. Swipe slowly for fine adjustments.'],
      ['Kéo thanh lực xuống rồi thả tay để đánh.', 'Pull the power bar down and release to shoot.'],
      ['Chạm vào bi trắng để chọn điểm đánh: xoáy trên, dưới, trái, phải.', 'Tap the cue ball to choose spin: top, back, left or right.']],
    [['Lượt chơi', 'On your turn'],
      ['Ăn bi hợp lệ thì đánh tiếp.', 'A legal pot lets you shoot again.'],
      ['Phạm luật hay hết giờ thì đối thủ được đặt bi cái ở đâu cũng được.', 'A foul or running out of time gives your rival ball in hand.'],
      ['Làm rơi bi 8 sai lúc là thua ván.', 'Potting the 8 at the wrong time loses the game.']],
    [['Mẹo', 'Tips'],
      ['Đánh vừa lực, tính sẵn bi cái dừng ở đâu.', 'Use measured power and plan where the cue ball stops.']],
  ],
})
