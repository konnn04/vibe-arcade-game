import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      ffa: ['Ai cũng là đối thủ. Người cuối cùng còn mạng thì thắng. Hợp nhóm thích chơi xỏ nhau.', 'Everyone is a rival. The last player with lives wins. For groups who love backstabbing.'],
      team: ['Ngồi xen kẽ thành hai đội, hạ hết đội kia thì thắng.', 'Players alternate into two teams. Knock out the other team to win.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần, mỗi bàn một kiểu luật. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder, each with its own rules. Win to unlock the next.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    set: {
      '1': ['Một ván duy nhất, tự chọn số mạng và đồ nghề.', 'A single game, with lives and items as you set them.'],
      '3': ['Ba ván, mạng và đồ nghề tăng dần, ván sau nhiều điểm hơn.', 'Three games with more lives and items each time, and later games are worth more.'],
    },
    items: {
      on: ['Mỗi lần nạp đạn được phát thêm đồ nghề.', 'Everyone gets items each time the gun is loaded.'],
      off: ['Không có đồ, chỉ còn trí nhớ và may rủi.', 'No items, just memory and luck.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Sống sót tới cuối, hoặc đội bạn là đội còn lại.', 'Be the last one alive, or be on the last team standing.'],
      ['Chơi ba ván thì cộng điểm cả ba.', 'In the three game set, points from all three count.']],
    [['Lượt chơi', 'On your turn'],
      ['Lúc nạp, nhớ số đạn thật và đạn giả. Thứ tự trong súng đã bị xáo.', 'When the gun is loaded, remember how many shells are live and blank. Their order is shuffled.'],
      ['Chọn bắn người khác hoặc tự bắn mình.', 'Choose to shoot someone else or yourself.'],
      ['Tự bắn mà đạn giả thì được đi tiếp.', 'Shoot yourself with a blank and you go again.'],
      ['Hết giờ thì súng tự bắn một đối thủ bất kỳ.', 'Run out of time and the gun fires at a random opponent.']],
    [['Điều khiển', 'Controls'],
      ['Chạm tên người để bắn họ, hoặc bấm Tự bắn mình.', 'Tap a name to shoot them, or tap Shoot yourself.'],
      ['Chạm món đồ để xem công dụng rồi bấm Dùng. Dùng đồ không mất lượt.', 'Tap an item to read it, then tap Use. Using items does not end your turn.']],
    [['Vật phẩm', 'Items'],
      ['Kính lúp xem viên trong nòng. Điện thoại lạ báo một viên phía sau. Cả hai chỉ mình bạn thấy.', 'The magnifier shows the chambered shell. The burner phone reveals a later one. Only you see these.'],
      ['Nước ngọt bỏ viên hiện tại. Máy đảo đổi thật thành giả và ngược lại.', 'Soda ejects the current shell. The inverter swaps live and blank.'],
      ['Cưa cho phát tới đau gấp đôi. Còng tay làm một người mất lượt.', 'The saw doubles the next shot. Handcuffs make someone miss a turn.'],
      ['Băng cá nhân hồi 1 mạng. Viên thuốc lạ hên thì hồi 2, xui thì mất 1. Găng tay lấy ngẫu nhiên một món của người khác.', 'A bandage heals 1. The strange pill heals 2 or costs 1. The sticky glove takes a random item from someone.']],
    [['Mẹo', 'Tips'],
      ['Đạn giả còn nhiều thì tự bắn để giữ lượt.', 'When blanks outnumber live shells, shooting yourself keeps your turn.'],
      ['Nòng gần chắc đạn thật thì cưa súng rồi hãy bắn.', 'If the shell is surely live, saw the gun before firing.']],
  ],
})
