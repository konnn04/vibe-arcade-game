import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      duel: ['Ai cũng chém chung một màn, hết giờ ai nhiều điểm nhất thắng.', 'Everyone slices on the same screen. Most points when time runs out wins.'],
      team: ['Chia hai đội Đỏ và Xanh, cộng điểm cả đội.', 'Red against Blue, with everyone’s points added up.'],
      coop: ['Cả nhà chung ba tim. Rơi một trái hoặc chạm bom là mất một tim, càng lâu trái bay càng dồn.', 'Everyone shares three hearts. A dropped fruit or a touched bomb costs one, and the waves keep getting busier.'],
    },
    ctl: {
      _: ['Cách điều khiển lưỡi dao.', 'How you move the blade.'],
      touch: ['Vuốt trên màn hình điện thoại. Máy nào cũng chơi được.', 'Swipe on the phone screen. Works on every phone.'],
      cam: ['Dựng điện thoại lên, cam trước nhìn bàn tay bạn, vung tay để chém. Cần mở kết nối bảo mật; hình không rời khỏi điện thoại.', 'Stand the phone up, let the front camera see your hand and swing to slice. Needs the secure connection, and the picture never leaves the phone.'],
    },
    time: { _: ['Giữa trận có Sầu Riêng Vua ra cho cả nhà xúm vào chém.', 'The King Durian shows up at half time for everyone to hack at.'] },
    aid: {
      _: ['Lưỡi dao lệch bao nhiêu mà vẫn tính trúng.', 'How far off a slice can be and still count.'],
      easy: ['Hợp trẻ nhỏ và người mới.', 'Good for small kids and first timers.'],
      mid: ['Sượt sát trái là trúng.', 'A close graze still cuts.'],
      hard: ['Phải đi qua đúng trái.', 'You must pass through the fruit.'],
    },
    bots: { _: ['Máy chém nhanh và né bom giỏi tới đâu.', 'How fast the bots slice and how well they dodge bombs.'] },
  },
  guide: [
    [['Cách chém', 'Slicing'],
      ['Khung trên điện thoại chính là màn hình TV. Nhìn TV và vuốt nhanh qua trái cây.', 'The frame on your phone is the TV screen. Watch the TV and swipe quickly through the fruit.'],
      ['Chạm yên một chỗ không chém được, phải vuốt.', 'Holding still does nothing. You have to swipe.']],
    [['Chơi bằng cam', 'Playing with the camera'],
      ['Dựng điện thoại trước mặt, cách bạn nửa mét tới một mét, chỗ đủ sáng.', 'Stand the phone half a metre to a metre in front of you in good light.'],
      ['Giữ bàn tay trong khung nét đứt. Đưa chậm là rê, vung nhanh là chém.', 'Keep your hand inside the dashed frame. Moving slowly only hovers, a quick swing slices.']],
    [['Ghi điểm', 'Scoring'],
      ['Liền tay từ ba trái trở lên được thưởng, càng nhiều trái thưởng càng lớn.', 'Three or more fruits in quick succession earn a bonus that grows fast.'],
      ['Chém ngay giữa trái được thêm 5 điểm.', 'A cut through the middle adds 5 points.'],
      ['Chanh nhỏ nhưng nhiều điểm. Dừa phải chém 2 nhát, sầu riêng 3 nhát.', 'Limes are small but worth more. Coconuts take 2 cuts and durians 3.']],
    [['Trái đặc biệt', 'Special fruit'],
      ['Xoài đá làm mọi thứ chậm lại 5 giây.', 'The frozen mango slows everything for 5 seconds.'],
      ['Cam vàng nhân đôi điểm của người chém trong 8 giây.', 'The golden orange doubles your points for 8 seconds.'],
      ['Táo pháo làm trái cây rơi như mưa.', 'The firecracker apple brings a rain of fruit.']],
    [['Để ý', 'Watch for'],
      ['Chạm bom thì mất 40 điểm và dao mẻ một giây rưỡi.', 'Touching a bomb costs 40 points and dulls your blade for a second and a half.']],
  ],
})
