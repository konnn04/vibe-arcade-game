import { help } from '@arcade/sdk'
export default help({
  opts: {
    mission: { _: ['Mỗi chương có cặp khả năng mới. Các chương Lửa và Nước, nấm, tuyết vào thẳng được.', 'Each chapter has a new pair of powers. The fire and water, mushroom and snow chapters are open from the start.'] },
    role: {
      same: ['Người ngồi chỗ đầu lấy khả năng thứ nhất.', 'The first seat takes the first power.'],
      swap: ['Đổi khả năng cho nhau để thử vai kia.', 'Swap powers to try the other role.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Cùng đứng vào vòng sáng cuối màn để qua màn.', 'Both stand in the glowing circle at the end to clear the level.'],
      ['Đúng hai người, thiếu một là kẹt.', 'Exactly two players, one cannot do it alone.']],
    [['Điều khiển', 'Controls'],
      ['Cần để chạy, có nút Nhảy, Gạt cần và Gọi bạn.', 'Stick to run, plus Jump, Pull lever and Call buttons.'],
      ['Giữ nút khả năng để giúp bạn mình đi qua.', 'Hold your ability button to help your partner across.']],
    [['Nhân vật', 'Characters'],
      ['Vườn sau nhà: Thổi gió và Hoá đá. Xưởng nam châm: Hút và Đẩy.', 'Back garden: Gust and Stone. Magnet works: Pull and Push.'],
      ['Gác mái: Đèn lồng và Hoá bóng. Tháp đồng hồ: Ngưng giờ và Lướt gió.', 'Attic: Lantern and Shadow. Clock tower: Time stop and Glide.'],
      ['Đền: lửa và nước. Đầm nấm: khổng lồ và tí hon. Núi tuyết: đổi chỗ và đắp băng.', 'Temple: fire and water. Mushroom marsh: giant and tiny. Snow peak: swap places and build ice.']],
    [['Mẹo', 'Tips'],
      ['Nói cho nhau nghe mình định làm gì.', 'Talk through what you are about to do.'],
      ['Rớt thì quay lại điểm lưu, cứ thử tiếp.', 'Falling returns you to a checkpoint, so just retry.']],
  ],
})
