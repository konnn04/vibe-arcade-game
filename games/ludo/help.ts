import { help } from '@arcade/sdk'
export default help({
  opts: {
    horses: {
      _: ['Một con đã ra quân sẵn từ đầu.', 'One horse starts already on the track.'],
      1: ['Một ngựa, ván chớp nhoáng.', 'One horse for a very quick game.'],
      2: ['Hai ngựa, vừa nhanh vừa có lựa chọn.', 'Two horses, quick but with choices.'],
      3: ['Ba ngựa, nhiều nước để tính.', 'Three horses with more to plan.'],
      4: ['Đủ bốn ngựa như cờ truyền thống, ván dài.', 'The full four of the classic game, and it runs long.'],
    },
    magic: {
      on: ['Có ô sao phát thẻ phép, ván nhiều bất ngờ.', 'Star squares hand out spell cards for more surprises.'],
      off: ['Cá ngựa truyền thống, chỉ có xúc xắc.', 'Traditional ludo, just the die.'],
    },
    jump: {
      no: ['Luật dân gian: không được nhảy qua đầu ngựa khác.', 'Folk rule: you cannot jump over another horse.'],
      free: ['Ngựa đi xuyên qua nhau, đỡ bị kẹt.', 'Horses pass each other, so fewer get stuck.'],
    },
    team: {
      off: ['Mỗi người tự đua.', 'Everyone for themselves.'],
      on: ['Hai người đối diện một đội, cả hai về đủ mới thắng. Cần từ bốn người, số chẵn.', 'Opposite players team up and both must finish. Needs four or more, an even number.'],
    },
    level: { _: ['Máy chơi khôn đến đâu.', 'How clever the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đi hết vòng thì lên chuồng, ai về đủ ngựa trước là thắng.', 'Go round the board into your stable. First to bring every horse home wins.']],
    [['Lượt chơi', 'On your turn'],
      ['Đổ xúc xắc, được 1 hoặc 6 thì đưa ngựa ra quân. Có nhiều ngựa thì chọn con cần đi.', 'Roll: a 1 or 6 brings a horse out. With several horses, pick which to move.'],
      ['Đổ 6 được đi thêm, ba lần 6 liền thì mất lượt.', 'A 6 rolls again, but three in a row loses your turn.'],
      ['Dừng đúng ô có ngựa địch thì đá nó về sân.', 'Land exactly on a rival to kick it back to the yard.']],
    [['Vật phẩm', 'Items'],
      ['Chọn số, Nhân đôi, Ngựa bay, Khiên rơm: giúp mình đi xa hoặc khỏi bị đá.', 'Pick number, Double, Flying horse, Straw shield: move further or stay safe.'],
      ['Mở cổng đưa ngay ngựa ra quân. Gió ngược, Đổi chỗ, Vũng bùn để phá người khác.', 'Open gate brings a horse out. Headwind, Swap and Mud puddle disrupt others.']],
    [['Mẹo', 'Tips'],
      ['Đừng đậu ngay trước ngựa địch.', 'Do not park right in front of a rival.'],
      ['Có nhiều ngựa trên đường thì khó bị kẹt lượt.', 'Keeping several horses out gives you more choices.']],
  ],
})
