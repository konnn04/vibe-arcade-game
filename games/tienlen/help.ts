import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      open: ['Ván bài thường với bạn bè và máy, ai hết bài trước thì về nhất.', 'A normal game with friends and bots. First to empty their hand places first.'],
      ladder: ['Đấu lần lượt mười bàn máy khó dần. Thắng mới mở bàn sau.', 'Beat ten bot tables that get harder. Win to unlock the next.'],
    },
    table: { _: ['Qua được bàn nào thì mở bàn kế, thắng đẹp được nhiều sao.', 'Clearing a table unlocks the next, and cleaner wins earn more stars.'] },
    law: {
      nam: ['Luật phổ biến: chặn bằng bộ lớn hơn, có đôi thông để chặt heo.', 'The common rules: beat with a higher set, with pair runs that chop twos.'],
      bac: ['Đôi cùng màu, sảnh cùng chất, chặn phải cùng chất, không có đôi thông.', 'Pairs match colour, runs match suit, follow in suit, no pair runs.'],
    },
    white: {
      on: ['Bài chia ra đặc biệt đẹp thì thắng ngay.', 'A special dealt hand wins at once.'],
      off: ['Đẹp mấy cũng phải đánh.', 'Every hand is played out.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Mỗi người 13 lá, ai hết bài trước thì về nhất.', 'Thirteen cards each, first out takes first place.'],
      ['Chưa đánh lá nào mà có người về nhất là bị cóng.', 'If someone wins before you play a card, you are frozen out.']],
    [['Lượt chơi', 'On your turn'],
      ['Đánh lẻ, đôi, ba lá, sảnh, chặn bằng bộ cùng loại lớn hơn.', 'Play singles, pairs, triples or runs, beating with a higher set of the same kind.'],
      ['Không chặn được hay không muốn thì Bỏ lượt, chờ vòng mới.', 'Cannot or will not beat it? Pass and wait for the next round.']],
    [['Lá đặc biệt', 'Special cards'],
      ['Heo lớn nhất, miền Nam chỉ thua tứ quý và đôi thông.', 'Twos are highest. In Southern rules only four of a kind and pair runs beat them.'],
      ['Bốn đôi thông được chặt bất cứ lúc nào.', 'Four pair run can chop at any time.'],
      ['Cuối ván còn ôm heo hay hàng thì bị trừ điểm.', 'Holding twos or bombs at the end costs points.']],
    [['Mẹo', 'Tips'],
      ['Xả lá lẻ nhỏ sớm, giữ heo để giành vòng.', 'Shed small singles early and keep twos to take rounds.']],
  ],
})
