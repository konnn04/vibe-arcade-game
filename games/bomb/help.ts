import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      ffa: ['Ai cũng là địch, người còn khô cuối cùng thắng ván. Đủ số ván thì vô địch.', 'Everyone is an enemy, last one dry takes the round. Reach the target to win.'],
      team: ['Hai đội đấu nhau, đồng đội cứu nhau ra khỏi bong bóng được.', 'Two teams fight, and teammates can free each other from bubbles.'],
      coop: ['Cả đội dẹp quái qua 20 ải, cứ 5 ải gặp một trùm. Chung số mạng.', 'Clear monsters through twenty stages with a boss every five. Lives are shared.'],
    },
    map: { _: ['Mỗi sàn bố trí thùng và tường một kiểu.', 'Each floor has its own layout of crates and walls.'] },
    stage: { _: ['Qua ải nào thì mở ải kế.', 'Clearing a stage unlocks the next.'] },
    level: { _: ['Máy chơi giỏi đến đâu.', 'How skilled the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đặt bom nước cho địch dính nước, rồi chạm vào bong bóng hoặc chờ nó vỡ.', 'Soak rivals with water bombs, then touch their bubble or wait for it to burst.'],
      ['Kéo dài quá thì sàn bị lấp dần từ ngoài vào.', 'If a round drags on, the floor fills in from the edges.']],
    [['Điều khiển', 'Controls'],
      ['Cần để đi. Đặt bom rồi chạy, nước bắn ra bốn phía.', 'Stick to move. Bomb, then run: water blasts in four directions.'],
      ['Mắc bong bóng thì bấm Kim để tự thoát. Đồng đội chạm vào cũng cứu được.', 'Stuck in a bubble? Press Pin to break free. A teammate can also free you by touch.']],
    [['Vật phẩm', 'Items'],
      ['Phá thùng để nhặt đồ.', 'Break crates to find items.'],
      ['Thêm bom, nước mạnh, giày chạy giúp đặt nhiều, bắn xa, chạy nhanh.', 'Extra bombs, stronger water and running shoes: more bombs, longer reach, faster feet.'],
      ['Giày đá thì đá được bom. Kim để tự thoát, áo phao đỡ nước.', 'Kick boots let you boot bombs. The pin frees you and the life vest guards against water.']],
    [['Mẹo', 'Tips'],
      ['Đặt bom xong phải có đường chạy.', 'Always have an escape route before you drop a bomb.'],
      ['Đẩy được thùng gỗ sáng màu để chặn đường.', 'Push the light wooden crates to block paths.']],
  ],
})
