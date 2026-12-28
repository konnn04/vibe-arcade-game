import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      open: ['Ván bài thường với bạn bè và máy, ai hết bài trước thì thắng.', 'A normal game with friends and bots. First to empty their hand wins.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    house: {
      none: ['Luật cơ bản.', 'Basic rules.'],
      seven: ['Đánh số 7 được đổi bài với một người, đánh số 0 cả bàn chuyền bài.', 'Play a 7 to swap hands with someone, a 0 passes every hand along.'],
      hunt: ['Không có lá đánh được thì rút liên tục tới khi có.', 'With nothing playable, keep drawing until you can.'],
      all: ['Bật cả hai luật trên, ván loạn hơn.', 'Both rules on, for a wilder game.'],
    },
    stack: {
      on: ['Đè lá +2, +4 lên nhau, người cuối rút hết.', 'Pile +2 and +4 cards, and the last one draws them all.'],
      off: ['Trúng lá phạt là rút ngay.', 'Draw the penalty at once.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đánh hết bài trên tay trước mọi người.', 'Empty your hand before anyone else.']],
    [['Lượt chơi', 'On your turn'],
      ['Đánh lá cùng màu hoặc cùng số với lá giữa bàn.', 'Play a card matching the colour or number on the pile.'],
      ['Không có thì rút một lá.', 'If you cannot, draw one.'],
      ['Còn hai lá thì bấm Hô LÁ CUỐI, quên là bị bắt phạt 2 lá.', 'With two cards, press LAST CARD or get caught and draw 2.'],
      ['Thấy người khác quên hô thì bấm Bắt.', 'Spot someone who forgot? Press Catch.']],
    [['Lá đặc biệt', 'Special cards'],
      ['Lá cấm lượt, đổi chiều, +2, đổi màu và đổi màu cộng 4.', 'Skip, reverse, +2, wild and wild draw four.']],
    [['Mẹo', 'Tips'],
      ['Giữ lá đổi màu cho lúc bí.', 'Save wild cards for when you are stuck.']],
  ],
})
