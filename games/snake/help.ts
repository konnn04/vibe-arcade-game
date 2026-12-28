import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      battle: ['Mỗi người một rắn, con cuối cùng còn sống thắng ván. Kéo dài thì vườn thu hẹp dần.', 'One snake each, last one alive takes the round. The garden closes in if it drags on.'],
      feast: ['Hai phút ăn thật nhiều, chết thì mất chút điểm rồi quay lại. Ai nhiều điểm nhất thắng.', 'Two minutes of eating. Dying costs a few points and you return. Most points wins.'],
      quest: ['Cả nhóm cùng qua 20 vườn: ăn đủ trái, tìm chìa, quây nhím. Chung số mạng.', 'Clear twenty gardens together: eat enough, find keys, trap hedgehogs. Lives are shared.'],
    },
    stage: { _: ['Qua vườn nào thì mở vườn kế.', 'Clearing a garden unlocks the next.'] },
    garden: {
      mix: ['Mỗi ván một vườn khác.', 'A different garden each round.'],
      open: ['Không có tường bên trong, dễ nhất.', 'No inner walls, the easiest.'],
      wrap: ['Đi qua mép này là ra mép kia.', 'Leave one edge and come out the other.'],
      rooms: ['Tường chia vườn thành các luống.', 'Walls split the garden into beds.'],
      spiral: ['Hàng rào dài ngoằn ngoèo, dễ bị dồn.', 'Long winding fences where you can get cornered.'],
      holes: ['Chui vào hang này chui ra hang khác.', 'Dive into one hole and pop out of another.'],
      pillars: ['Nhiều cột đá rải rác.', 'Lots of scattered stone pillars.'],
      maze: ['Đường hẹp như mê cung.', 'Narrow maze like paths.'],
      cross: ['Vừa xuyên mép vừa có hang chui.', 'Wrapping edges plus tunnel holes.'],
    },
    items: {
      on: ['Có ớt, nam châm, bóng ma, kéo, sao.', 'Chilli, magnet, ghost, scissors and stars appear.'],
      off: ['Chỉ có trái cây, thuần tay lái.', 'Fruit only, pure steering.'],
    },
    level: { _: ['Khó thì rắn chạy nhanh hơn và máy khôn hơn.', 'Harder means faster snakes and smarter bots.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đâm vào tường hay thân rắn là thua.', 'Run into a wall or a snake body and you are out.'],
      ['Đụng đầu nhau thì rắn dài hơn thắng.', 'In a head on crash the longer snake wins.']],
    [['Điều khiển', 'Controls'],
      ['Vuốt trên điện thoại để rẽ, không cần nhấc tay.', 'Swipe on the phone to turn without lifting your finger.'],
      ['Giữ Tăng tốc để vượt lên, nhưng thân ngắn dần. Quá ngắn thì không tăng tốc được.', 'Hold Boost to surge ahead, but you shrink. Too short and you cannot boost.']],
    [['Vật phẩm', 'Items'],
      ['Táo dài thêm một, dưa thêm ba, hạt vàng thêm hai. Chuột thêm sáu.', 'Apples add one length, melons three, gold seeds two. A mouse adds six.'],
      ['Ớt cay chạy nhanh, nam châm hút trái, bóng ma đi xuyên.', 'Chilli speeds you up, the magnet pulls fruit, the ghost passes through.'],
      ['Kéo cắt đuôi rắn khác, sao nhân đôi điểm.', 'Scissors snip another tail, the star doubles points.']],
    [['Mẹo', 'Tips'],
      ['Quây kín nhím bằng thân mình để bắt.', 'Loop your body fully around a hedgehog to catch it.'],
      ['Rắn thua để lại hạt vàng, tranh thủ ăn.', 'A fallen snake leaves gold seeds, grab them.']],
  ],
})
