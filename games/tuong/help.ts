import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      open: ['Một ván cờ tướng giữa hai phe. Đông người thì mỗi người đi một nước.', 'A game of Chinese chess between two sides. With more players, teammates take turns.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
      quiz: ['Giải thế cờ: chiếu liên tục tới chiếu hết trong số nước cho phép.', 'Solve puzzles: keep checking until mate within the move limit.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    quiz: { _: ['Giải được thế nào thì mở thế kế. Ít sai và không xin gợi ý thì nhiều sao.', 'Each solved puzzle unlocks the next. Fewer mistakes and no hints earn more stars.'] },
    kind: {
      std: ['Cờ tướng đúng luật quen thuộc.', 'Standard Chinese chess.'],
      up: ['Quân nằm sấp đi theo chỗ đang đứng, đi một nước rồi mới lật ra quân thật.', 'Pieces start face down, move as their starting spot would, then flip to reveal themselves.'],
    },
    clock: { _: ['Tổng thời gian suy nghĩ của mỗi bên.', 'Total thinking time for each side.'] },
    look: {
      wood: ['Quân tròn khắc chữ Hán như bàn cờ thật.', 'Round wooden pieces with characters, like a real set.'],
      fig: ['Quân tạc thành hình, dễ nhận khi chưa đọc được chữ.', 'Carved figures, easier if you cannot read the characters.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Ăn hết đường của Tướng bên kia là thắng.', 'Leave the enemy General no way out to win.'],
      ['Chiếu dai một thế ba lần là thua.', 'Repeating the same check three times loses.']],
    [['Điều khiển', 'Controls'],
      ['Chạm quân rồi chạm ô sáng để đi.', 'Tap a piece, then a highlighted spot.'],
      ['Có Xin hoà, Xin thua. Đấu với máy thì thêm Gợi ý và Đi lại.', 'You can Offer draw or Resign. Against bots you also get Hint and Undo.']],
    [['Nhân vật', 'Characters'],
      ['Xe đi thẳng bao xa cũng được. Mã đi chữ nhật, bị cản chân thì kẹt.', 'The Chariot moves any distance in a line. The Horse moves in an L and can be blocked.'],
      ['Pháo đi như Xe nhưng ăn phải nhảy qua đúng một quân.', 'The Cannon moves like a Chariot but must jump exactly one piece to capture.'],
      ['Tượng đi chéo hai ô, không qua sông. Sĩ và Tướng ở trong cung.', 'The Elephant moves two diagonally and cannot cross the river. Advisors and the General stay in the palace.'],
      ['Tốt đi thẳng, qua sông được đi ngang.', 'Soldiers move forward, and sideways once across the river.']],
    [['Mẹo', 'Tips'],
      ['Ra Xe sớm, đừng để Tướng trống trải.', 'Develop your Chariots early and keep your General covered.']],
  ],
})
