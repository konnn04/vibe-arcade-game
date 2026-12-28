import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      tour: ['Hết chip là nghỉ, mù tăng dần. Người cuối cùng còn chip thì vô địch. Kiểu chơi chuẩn.', 'Out of chips means out, and blinds rise over time. The last player with chips wins. The standard way.'],
      free: ['Chơi đủ số ván, hết chip mua lại được, mù giữ nguyên. Ai lãi nhiều nhất thì thắng.', 'Play a set number of hands, rebuy if you run out, fixed blinds. Biggest profit wins.'],
      fast: ['Như Giải đấu nhưng chip ít hơn, mù gấp đôi sau mỗi bốn ván. Cho lúc rảnh ít.', 'A tournament with fewer chips and blinds doubling every four hands. For when time is short.'],
      short: ['Bỏ lá 2 tới 5, ai cũng đặt ante, không có mù. Thùng ăn cù lũ. Bài to ra nhiều.', 'No 2s to 5s, everyone antes and there are no blinds. A flush beats a full house. Big hands show up often.'],
      omaha: ['Mỗi người bốn lá tẩy, phải dùng đúng hai lá. Tố tối đa bằng pot. Cho người đã quen poker.', 'Four hole cards and you must use exactly two. Raises are capped at the pot. For experienced players.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    ante: {
      _: ['Ante là tiền cọc ai cũng phải bỏ trước mỗi ván.', 'An ante is a small forced bet everyone posts before each hand.'],
      on: ['Pot có sẵn tiền, đáng tranh hơn.', 'There is money in the pot from the start, so it is worth fighting for.'],
      off: ['Chỉ mù nhỏ và mù lớn phải đặt.', 'Only the small and big blinds are forced.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Ghép bộ năm lá mạnh nhất từ bài của bạn và bài chung.', 'Make the best five card hand from your cards and the shared ones.'],
      ['Hoặc tố cho người khác bỏ hết, khỏi cần khoe bài.', 'Or bet so that everyone else folds, with no need to show.'],
      ['Mạnh dần: đôi, hai đôi, sám, sảnh, thùng, cù lũ, tứ quý, thùng phá sảnh.', 'From weak to strong: pair, two pair, trips, straight, flush, full house, quads, straight flush.']],
    [['Lượt chơi', 'On your turn'],
      ['Bỏ: rời ván. Xem: không đặt thêm. Theo: đặt cho bằng. Tố: nâng mức cược.', 'Fold leaves the hand. Check bets nothing. Call matches the bet. Raise pushes it higher.'],
      ['Mù là tiền hai người bắt buộc đặt trước khi chia bài.', 'Blinds are the forced bets two players post before the deal.'],
      ['Tất tay thì chỉ ăn được phần mình theo nổi, phần dư thành pot phụ.', 'If you are all in you can only win what you covered, the rest forms a side pot.']],
    [['Điều khiển', 'Controls'],
      ['Chạm giữ vào bài để hé xem, hoặc bấm Để ngửa.', 'Hold your cards to peek, or tap Keep open.'],
      ['Kéo thanh hoặc bấm 1/2 pot, Pot để chọn số tố.', 'Drag the slider or tap 1/2 pot or Pot to size a raise.'],
      ['Chưa tới lượt có thể chọn trước Xem hoặc Bỏ. Hết giờ nghĩ thì bấm Thêm 30 giây.', 'Before your turn you can pre-choose check or fold. Need more time, tap the extra 30 seconds button.']],
    [['Mẹo', 'Tips'],
      ['Bài yếu thì bỏ sớm cho đỡ tốn.', 'Fold weak hands early and save your chips.'],
      ['Chip chỉ để chơi cho vui, không nạp, không đổi thưởng.', 'Chips are just for fun, no purchases and no prizes.']],
  ],
})
