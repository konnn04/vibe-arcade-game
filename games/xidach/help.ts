import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      open: ['Bàn thường, mọi người thay nhau làm cái. Ai nhiều điểm nhất thì thắng.', 'A normal table where players take turns as dealer. Most points wins.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    trick: {
      on: ['Có lá mánh dùng một lần: nhìn trước, đổi lá, bùa đỡ, gấp đôi.', 'One time trick cards: peek, redraw, charm and double.'],
      off: ['Xì dách thuần, chỉ có rút và dằn.', 'Pure blackjack, just draw or stand.'],
    },
    turns: { _: ['Càng nhiều lần làm cái thì ván càng dài.', 'More turns as dealer means a longer game.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Gần 21 nút hơn nhà cái mà không vượt.', 'Get closer to 21 than the dealer without going over.'],
      ['Hai bên cùng quắc thì hoà. Chỉ chơi điểm, mỗi người bắt đầu với 100.', 'If both bust it is a draw. Points only, everyone starts with 100.']],
    [['Lượt chơi', 'On your turn'],
      ['Nhà con đặt điểm, rút thêm hoặc dằn. Đủ 16 nút mới được dằn.', 'Players bet, then draw or stand. You need 16 to stand.'],
      ['Nhà cái đủ 15 nút mới được xét, xét từng người hoặc xét hết.', 'The dealer needs 15 to check, one player at a time or all.']],
    [['Lá đặc biệt', 'Special cards'],
      ['Xì bàng là hai lá xì, ăn gấp 3. Xì dách và ngũ linh ăn gấp 2.', 'Two aces pay triple. Blackjack and five card hands pay double.'],
      ['Nhìn trước biết lá sắp rút, Đổi lá trả lá cuối lấy lá khác.', 'Peek shows your next card, Redraw swaps your last one.'],
      ['Bùa đỡ: thua vòng này không mất điểm. Gấp đôi: nhân đôi điểm đặt.', 'Charm: losing this round costs nothing. Double: doubles your bet.']],
    [['Mẹo', 'Tips'],
      ['Đang 17, 18 nút thì dằn cho chắc.', 'At 17 or 18, standing is usually safest.']],
  ],
})
