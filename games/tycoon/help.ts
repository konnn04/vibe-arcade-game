import { help } from '@arcade/sdk'
export default help({
  opts: {
    map: {
      lang: ['Bàn nhỏ 24 ô, gặp nhau liên tục, ván nhanh.', 'A small 24 square board where you keep bumping into each other. Quick games.'],
      cho: ['Bàn vừa 32 ô, cân bằng nhất.', 'A medium 32 square board, the most balanced.'],
      dao: ['Bàn lớn 40 ô, nhiều sạp, ván dài.', 'A big 40 square board with more stalls and longer games.'],
    },
    rounds: { _: ['Hết số vòng thì ai gia tài lớn nhất thắng. Tới người cuối cùng là chơi đến khi còn một nhà chưa sập tiệm.', 'At the round limit the richest wins. Last one standing plays until only one is not bankrupt.'] },
    roles: {
      on: ['Đầu ván mỗi người chọn một nghề có lợi thế riêng.', 'Everyone picks a trade with its own perk at the start.'],
      off: ['Ai cũng như nhau.', 'Everyone is equal.'],
    },
    level: { _: ['Máy chơi khôn đến đâu.', 'How clever the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Hết vòng, ai có gia tài lớn nhất là thắng: tiền cộng đất và nhà.', 'When rounds end, the biggest fortune wins: cash plus land and buildings.'],
      ['Thiếu tiền trả thì bán nhà hoặc cầm đất, không đủ thì sập tiệm.', 'Short of cash, sell buildings or pawn land, or go bust.']],
    [['Lượt chơi', 'On your turn'],
      ['Đi bộ đổ một xúc xắc, đi xe đổ hai. Đổ đôi được đi tiếp, ba lần liền thì kẹt cầu.', 'Walk rolls one die, Ride rolls two. Doubles move again, three in a row jams you.'],
      ['Ghé đất trống thì mua, không mua thì cả bàn đấu giá.', 'Land on an empty plot to buy it, otherwise everyone bids for it.'],
      ['Khách ghé sạp của bạn phải trả tiền. Trong lượt mình bạn xây thêm và rủ đổi đất được.', 'Visitors to your stall pay you. On your turn you can build and offer trades.'],
      ['Kẹt cầu thì trả tiền, dùng thẻ, hoặc thử đổ đôi.', 'Stuck on the bridge? Pay, use a card, or try for doubles.']],
    [['Vật phẩm', 'Items'],
      ['Đủ trọn một phường thì phí đất trống gấp đôi và xây được tới lầu.', 'Own a whole ward to double bare land fees and build up to towers.'],
      ['Ghé bến thì đi đò sang bến khác, nhiều bến thì thu nhiều hơn.', 'At a dock you can ferry to another one. Owning more docks earns more.'],
      ['Sân Đình: treo lồng đèn cho một sạp để thu gấp đôi. Quán Nước: nhặt được tiền.', 'Shrine Yard: hang a lantern to double one stall. Tea Stall: find some cash.'],
      ['Cứ vài vòng khu phố lại có biến: mưa, lễ hội, giảm giá xây.', 'Every few rounds the town changes: rain, festivals, cheap building.']],
    [['Mẹo', 'Tips'],
      ['Giữ ít tiền mặt phòng khi ghé sạp người khác.', 'Keep some cash for other people\'s stalls.']],
  ],
})
