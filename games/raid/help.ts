import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      camp: ['Đánh lần lượt mười hai màn dài, qua màn này mới mở màn kế. Cả nhóm chung một đội.', 'Twelve long missions in order, each unlocking the next. Everyone is one team.'],
      rand: ['Màn ghép ngẫu nhiên, mỗi lần một kiểu. Hợp khi đã thuộc chiến dịch hoặc muốn chơi nhanh.', 'A randomly built mission, different every time. Good once you know the campaign.'],
    },
    mission: { _: ['Qua màn nào thì mở màn kế.', 'Beating a mission unlocks the next one.'] },
    swap: {
      on: ['Cứu bạn trong lồng thì người cứu đổi sang nhân vật khác.', 'Whoever opens a cage switches to a different hero.'],
      off: ['Giữ nguyên nhân vật đã chọn suốt màn.', 'Keep your chosen hero for the whole mission.'],
    },
    life: {
      hearts: ['Mỗi nhân vật có vài tim, hết tim mới gục.', 'Each hero has a few hearts before going down.'],
      one: ['Trúng một phát là gục. Khó hơn nhiều.', 'One hit puts you down. Much harder.'],
    },
    level: {
      _: ['Càng khó thì địch càng trâu. Ác mộng mở sau khi qua màn cuối.', 'Harder means tougher enemies. Nightmare unlocks after the last mission.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đi hết màn: phá máy phát và dẹp tiếp viện để mở cổng thép, rồi hạ trùm nếu có.', 'Push through: wreck the generators and clear reinforcements to open steel gates, then beat any boss.'],
      ['Cả đội dùng chung quỹ tim. Cứu bạn trong lồng được thêm một tim.', 'The team shares a pool of hearts. Freeing a caged friend adds one.']],
    [['Việc cần làm', 'What to do'],
      ['Đất, gạch, gỗ đều phá được, mất chân đỡ là sập.', 'Dirt, brick and wood all break, and unsupported parts collapse.'],
      ['Đồng đội gục thì tới đứng cạnh để cứu.', 'Stand next to a downed teammate to revive them.'],
      ['Tới trại thì mỗi người chọn một món nâng cấp.', 'At each camp, everyone picks one upgrade.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để đi và ngắm tám hướng. Nút Bắn hoặc Chém để đánh.', 'Left stick moves and aims eight ways. Shoot or Slash attacks.'],
      ['Nhảy: bám tường thì đẩy cần chếch lên hoặc nhảy liên tục để leo.', 'Jump: on a wall, push diagonally up or keep jumping to climb.'],
      ['Đá đào đất, hất địch và bật đạn ngược lại. Chiêu dùng được khi còn lượt.', 'Kick digs, shoves enemies and returns bullets. Special works while you have charges.']],
    [['Nhân vật', 'Characters'],
      ['Xạ Thủ Đậu bắn liên thanh, ném bom dưa. Thợ Nổ Bắp bắn chùm tầm gần.', 'Pea Gunner is rapid fire with a melon bomb. Corn Popper blasts up close.'],
      ['Pháo Thủ Dưa phá công trình nhanh nhất. Kiếm Khách máu dày, chém bật đạn.', 'Melon Cannoneer wrecks structures fastest. Blade is sturdy and slashes bullets back.'],
      ['Kỹ Sư Tia bắn xuyên cả hàng. Thợ Lò Trứng ném vòng cung, đặt được ụ súng.', 'Ray Engineer pierces whole lines. Egg Lobber lobs over cover and places a turret.']],
    [['Mẹo', 'Tips'],
      ['Địch nấp trên cao thì bắn sập chỗ chúng đứng.', 'If enemies sit up high, shoot out what they stand on.'],
      ['Đi cùng nhau, ai tụt lại quá xa bị kéo về và mất tim.', 'Stick together, falling too far behind costs a heart.']],
  ],
})
