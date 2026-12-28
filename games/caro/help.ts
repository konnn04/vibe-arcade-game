import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      duel: ['Hai phe X và O thay nhau đánh, đủ năm nét thẳng hàng là thắng ván.', 'X and O take turns, five in a row wins the game.'],
      free: ['Mỗi người một kiểu nét riêng, ai cũng là đối thủ. Từ bốn người thì chỉ cần bốn ô.', 'Everyone has their own mark. With four or more players, four in a row is enough.'],
      flash: ['Ai cũng đánh cùng lúc, bốn ô thẳng hàng ăn điểm. Nét cũ mờ dần. Nhanh và loạn.', 'Everyone draws at once, four in a row scores, and old marks fade. Fast and messy.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
      quiz: ['Tìm chuỗi nước thắng trong số nước cho phép.', 'Find the winning sequence within the move limit.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    quiz: { _: ['Giải được thế nào thì mở thế kế. Ít sai và không xin gợi ý thì nhiều sao.', 'Each solved puzzle unlocks the next. Fewer mistakes and no hints earn more stars.'] },
    size: { _: ['Giấy càng to càng nhiều đường đi.', 'A bigger page means more room to plan.'] },
    cap: {
      0: ['Năm nét bị chặn cả hai đầu vẫn thắng.', 'Five blocked at both ends still wins.'],
      1: ['Luật chặn hai đầu: bị bịt cả hai đầu thì chưa thắng.', 'Blocked rule: a five capped at both ends does not win.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Xếp đủ số nét thẳng hàng: ngang, dọc hay chéo đều được.', 'Line up enough marks across, down or diagonally.'],
      ['Caro chớp tính điểm, hết giờ ai nhiều nhất thắng. Cuối trận điểm nhân đôi.', 'Flash gomoku counts points, highest at time up wins. Points double near the end.']],
    [['Điều khiển', 'Controls'],
      ['Chạm ô để ướm, chạm lần nữa hoặc bấm Đánh để đánh.', 'Tap a square to preview, then tap again or press Draw.'],
      ['Đấu với máy thì có Gợi ý và Đi lại.', 'Against bots you get Hint and Undo.']],
    [['Việc cần làm', 'What to do'],
      ['Đấu phe: người cùng phe thay nhau đánh.', 'In team play, teammates take turns.'],
      ['Caro chớp: chiếm ngôi sao thì tẩy sạch nét người khác quanh đó.', 'In Flash gomoku, claim the star to wipe nearby rival marks.']],
    [['Mẹo', 'Tips'],
      ['Tạo hai đường bốn hoặc bốn kèm ba cùng lúc là khó đỡ.', 'Making two threats at once is very hard to stop.'],
      ['Thấy đối thủ có ba nét thoáng thì chặn ngay.', 'Block an open three at once.']],
  ],
})
