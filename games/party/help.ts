import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      board: ['Đi trên bàn cờ, gom xu mua cờ hội, cuối mỗi lượt đấu một trò. Nhiều cờ nhất thì thắng. Cho buổi chơi dài.', 'Move around the board, earn coins to buy festival flags, and play a game each turn. Most flags wins. For a long session.'],
      free: ['Chơi đúng một trò rồi xem huy chương. Hợp để làm quen hoặc phá kỷ lục.', 'Play a single game and see your medal. Good for learning or chasing records.'],
      tour: ['Chơi liền mấy trò, thứ hạng mỗi trò đổi thành điểm. Tổng điểm cao nhất thì vô địch.', 'Several games in a row, each placing earns points. The highest total is champion.'],
      coop: ['Cả nhóm cùng vượt năm ải, chung ba tim. Qua hết trước khi cạn tim là thắng, không ai đấu ai.', 'The whole group clears five stages with three shared hearts. No one competes against each other.'],
      quick: ['Trò vài giây nối nhau, càng lúc càng nhanh, mỗi người bốn mạng, cứ mười trò có trùm.', 'Few-second games back to back, getting faster, four lives each, and a boss every tenth game.'],
    },
    board: {
      lang: ['Ngày đêm thay phiên. Ban đêm cờ rẻ hơn nhưng ô xui mất gấp đôi.', 'Day and night take turns. At night flags are cheaper but bad tiles cost double.'],
      song: ['Hai vòng nối nhau bằng ghe. Con nước đổi mỗi lượt, lối này mở thì lối kia đóng.', 'Two loops joined by boats. The tide changes every turn, opening some crossings and closing others.'],
      nui: ['Rồng phun lửa từng sườn núi, đứng đó là mất xu. Có cáp treo trả xu để đi tắt.', 'The dragon burns one side of the mountain at a time and costs you coins there. Pay for the cable car shortcut.'],
    },
    game: { _: ['Chọn một trò cụ thể, hoặc để Ngẫu nhiên. Luật hiện trước khi chơi và được tập thử.', 'Pick a specific game or leave it random. The rules appear first and you can practise.'] },
    level: { _: ['Độ giỏi của máy khi chơi cùng.', 'How good the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Ở Hội cờ, ai nhiều cờ nhất thắng, bằng cờ thì xét xu. Cuối hội còn có giải thưởng thêm.', 'In the board mode most flags wins, coins break ties. Bonus awards are given at the end.'],
      ['Ở các chế độ khác, chơi giỏi từng trò để lấy điểm hoặc giữ mạng.', 'In other modes, do well in each game to score or keep your lives.']],
    [['Việc cần làm', 'What to do'],
      ['Chọn xúc xắc, cả làng đi cùng lúc. Tới lá cờ và đủ xu thì mua.', 'Choose a die and everyone moves at once. Reach the flag with enough coins to buy it.'],
      ['Trước mỗi trò đọc luật, tập thử rồi bấm Sẵn sàng.', 'Before each game, read the rule, practise, then tap Ready.'],
      ['Ô thách đấu cho bạn chọn người so tài tay đôi lấy xu.', 'A duel tile lets you pick someone for a head to head, with coins on the line.'],
      ['Người đứng cuối được lộc làng và mua rẻ hơn ở hàng xén.', 'Whoever is last gets a handout and cheaper prices at the shop.']],
    [['Điều khiển', 'Controls'],
      ['Mỗi trò hiện đúng nút cần dùng: cần gạt, nút bấm, vuốt, kéo, nghiêng hoặc lắc máy.', 'Each game shows just the controls it needs: stick, buttons, swipe, drag, tilt or shake.'],
      ['Máy không có cảm biến thì kéo nút tròn hoặc gõ liên tục thay cho nghiêng, lắc.', 'Without motion sensors, drag the round knob or tap repeatedly instead of tilting or shaking.']],
    [['Vật phẩm', 'Items'],
      ['Bảo bối giúp bạn đi xa hơn, đi thẳng tới cờ, hoặc chơi xỏ người khác. Cầm tối đa ba món.', 'Items move you further, take you to the flag, or mess with others. You can hold three.'],
      ['Bùa hộ mệnh tự chặn một lần xui. Bẫy chuột đặt tại chỗ, ai đi qua mất xu cho bạn.', 'The charm blocks one piece of bad luck. The trap sits where you are and takes coins from whoever passes.'],
      ['Xúc xắc tre đi đều, xúc xắc rùa đi ngắn nhưng được thêm xu, xúc xắc hổ được ăn cả ngã về không.', 'The bamboo die is steady, the turtle die is short but pays coins, the tiger die is all or nothing.']],
    [['Mẹo', 'Tips'],
      ['Chợ chớp nhoáng cho biết việc cần làm trong vài chữ, đọc nhanh rồi làm ngay.', 'Quick mode tells you the task in a few words, so read fast and act.'],
      ['Thắng nhiều trò thì mở thêm mũ hội.', 'Winning more games unlocks festival hats.']],
  ],
})
