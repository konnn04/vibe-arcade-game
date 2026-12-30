import { help } from '@arcade/sdk'
export default help({
  opts: {
    map: {
      24: ['Bàn nhỏ, gặp nhau liên tục, ván nhanh.', 'A small board where you keep bumping into each other. Quick games.'],
      32: ['Bàn vừa, cân bằng nhất.', 'A medium board, the most balanced.'],
      40: ['Bàn đầy đủ như cờ tỷ phú quen thuộc, ván dài.', 'The full size board you know, for long games.'],
    },
    rules: {
      classic: ['Mua đất, đấu giá, xây nhà. Chơi tới khi còn một người, hoặc ai giàu nhất khi hết vòng.', 'Buy, bid and build until one player is left, or the richest wins when rounds end.'],
      festival: ['Như cổ điển, thêm một cách thắng nhanh: ai đủ ba bộ màu trước là thắng ngay.', 'Same as classic, plus a quick win: the first to own three colour sets wins at once.'],
    },
    rounds: { _: ['Hết số vòng này thì ai có tài sản lớn nhất thắng.', 'When these rounds are over the richest player wins.'] },
    speed: { _: ['Hoạt cảnh trên TV chạy nhanh hay chậm.', 'How fast the action plays on the TV.'] },
    time: { _: ['Để hết giờ thì máy đi nốt lượt giúp.', 'If you run out of time a bot finishes the turn for you.'] },
    level: { _: ['Máy chơi khôn đến đâu.', 'How clever the bots are.'] },
    money: { _: ['Tiền mỗi người có lúc bắt đầu.', 'What everyone starts with.'] },
    auction: { on: ['Không mua thì cả bàn trả giá.', 'Land nobody buys goes to auction.'], off: ['Không mua thì đất vẫn để trống.', 'Land you skip stays free.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Làm mọi người khác phá sản, hoặc giàu nhất khi hết vòng. Tài sản gồm tiền, đất và nhà.', 'Bankrupt everyone else, or be the richest when rounds end. Cash, land and buildings all count.']],
    [['Lượt chơi', 'On your turn'],
      ['Bấm Tung xúc xắc trên điện thoại. Đổ đôi được tung tiếp, ba lần liền thì ra đảo.', 'Press Roll on your phone. Doubles roll again, three in a row sends you to the island.'],
      ['Đất trống thì mua hoặc bỏ qua cho cả bàn đấu giá. Đất người khác thì trả tiền thuê.', 'Buy free land or let everyone bid for it. On someone else\'s land you pay rent.'],
      ['Đủ bộ một màu thì tiền thuê đất trống gấp đôi và được xây nhà.', 'A whole colour doubles its bare rent and lets you build.'],
      ['Mở Tài sản để xây, bán hoặc cầm cố. Bấm Trao đổi để đổi đất với người khác.', 'Open Manage to build, sell or mortgage. Press Trade to swap land with others.']],
    [['Ô đặc biệt', 'Special spaces'],
      ['Khởi hành: đi qua được lĩnh lương. Thẻ: rút một thẻ may rủi. Thuế: nộp tiền.', 'Start: collect a salary when you pass. Cards: draw a lucky or unlucky card. Tax: pay up.'],
      ['Sân bay: trả tiền vé để bay tới ô bất kỳ. Lễ hội: chọn một ô đất của mình để tăng tiền thuê.', 'Airport: pay to fly to any space. Festival: raise the rent on one of your spaces.'],
      ['Ở đảo: trả tiền, dùng thẻ, hoặc thử đổ đôi.', 'On the island: pay, use a card, or try for doubles.']],
    [['Mẹo', 'Tips'],
      ['Giữ ít tiền mặt để trả tiền thuê.', 'Keep some cash for rent.'],
      ['Chạm vào tên ai trên điện thoại để xem họ có đất gì.', 'Tap a player on your phone to see what they own.']],
  ],
})
