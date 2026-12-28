import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      coop: ['24 căn nhà từ phố cổ tới chợ Tết. Cả nhóm khiêng hết đồ lên xe tải trước khi hết giờ, càng nhanh càng nhiều sao. Hợp lần đầu.', '24 houses from the old quarter to the Tet market. Carry everything onto the truck before time runs out, faster means more stars. Start here.'],
      duel: ['Hai đội, hai căn nhà giống hệt nhau. Đội nào chất đủ đồ lên xe trước thì thắng, được chạy sang đập cho đội kia choáng.', 'Two teams, two mirrored houses. The first team to load everything wins, and you may run across to smack the others dizzy.'],
      movein: ['Làm ngược lại: đồ đang ở trên xe và ngoài sân, bưng vào đúng chỗ đánh dấu trong nhà.', 'The other way round: the furniture starts on the truck and in the yard, carry it in to the marked spots.'],
      daily: ['Mỗi ngày một căn nhà mới, cả ngày ai chơi cũng gặp đúng căn đó. Đua giờ cho vui.', 'A new house every day, the same for everyone all day. Race for the best time.'],
      endless: ['Dọn hết căn này tới căn khác, giờ thưởng ít dần. Trụ được càng nhiều căn càng giỏi.', 'House after house, with less bonus time each round. See how many you can clear.'],
      mini: ['Bốn trò ngắn khoảng một phút, tính điểm: ném thùng, lùa heo gà, chạy đá, đập kính.', 'Four short one-minute games for points: box toss, animal roundup, ice run, window smashing.'],
    },
    map: { _: ['Mỗi 3 màn là một vùng mới có trò mới. Màn cuối mỗi vùng là chuyến dọn lớn. Số sao hiện cạnh tên.', 'Every 3 stages is a new area with new tricks. The last one in each area is a big haul. Stars show next to the name.'] },
    venue: {
      '0': ['Hai nhà sát vách, chung một bức tường, sân xe ở hai đầu.', 'Two houses side by side, with trucks at both ends.'],
      '1': ['Hai dãy nhà quay lưng, đường đi vòng xa hơn.', 'Two rows of houses back to back, with longer routes.'],
      '2': ['Sân rộng, có gió giật, đồ nhẹ dễ bay.', 'Open yards with gusts of wind that push light things around.'],
    },
    arena: {
      '0': ['Đứng sau rào ném thùng vào xe, vào càng nhiều càng nhiều điểm.', 'Throw boxes over the fence into the truck for points.'],
      '1': ['Bắt heo, gà, mèo chạy loạn bỏ lên xe.', 'Catch the runaway pigs, chickens and cats and load them.'],
      '2': ['Khiêng đá lạnh lên xe trước khi tan, đá trơn trượt.', 'Load ice blocks before they melt. They are slippery.'],
      '3': ['Đập hết kính và đồ sứ trong 30 giây cho hả giận.', 'Smash all the glass and crockery in 30 seconds.'],
    },
    assist: {
      none: ['Chơi đúng luật gốc.', 'Play by the standard rules.'],
      time: ['Giờ và mốc huy chương rộng thêm hơn một nửa.', 'Time limit and medal times are more than half again as long.'],
      light: ['Món nặng cần ít hơn một người.', 'Heavy things need one person fewer.'],
      both: ['Vừa thêm giờ vừa đồ nhẹ, hợp nhà có trẻ nhỏ.', 'More time and lighter things, good for young kids.'],
    },
    skip: {
      off: ['Thua thì dọn lại căn đó.', 'If you lose, you retry that house.'],
      on: ['Thua vẫn được bấm qua màn kế.', 'If you lose, you can still move on.'],
    },
  },
  guide: [
    [['Việc cần làm', 'Your job'],
      ['Khiêng hết đồ có mũi tên vàng lên thùng xe tải trước khi hết giờ.', 'Carry everything with a yellow arrow into the truck bed before time runs out.'],
      ['Đủ đồ rồi thì cả nhóm ra xe bấm Buộc dây, rồi xe mới chạy.', 'Once everything is loaded, go to the truck and tap Tie down before it drives off.'],
      ['Chằng ẩu hay chất lòi ra ngoài thì đồ rớt dọc đường, bị cộng giờ.', 'Sloppy ties or things hanging over the edge fall off and add time.']],
    [['Khiêng đồ', 'Carrying'],
      ['Tới gần là thấy tên món và cần mấy người. Đỏ là còn thiếu người.', 'Get close to see the name and how many people it needs. Red means you need more hands.'],
      ['Ai cầm đầu nào thì kéo đầu đó. Cùng kéo một hướng thì đi nhanh, kéo ngược nhau thì xoay.', 'Each carrier pulls their own end. Pull the same way to move, opposite ways to turn.'],
      ['Sofa không qua cửa thì xoay cho đúng chiều, hoặc bấm Lật để dựng đứng.', 'If the sofa will not fit through a door, turn it or tap Flip to stand it up.'],
      ['Một mình vẫn lê được món nặng, chỉ là rất chậm.', 'You can still drag heavy things alone, just very slowly.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để đi. Cầm / Thả, Ném hay Đập, Nhảy, Lật ở bên phải.', 'Left stick to move. Grab or Drop, Throw or Smack, Jump and Flip are on the right.'],
      ['Giữ Lật hơn một giây khi đang cầm thì món đồ quay về chỗ cũ, dùng khi bị kẹt.', 'Hold Flip for over a second while carrying to send the item back, for when it is stuck.'],
      ['Gom đủ sao sẽ mở đồ nghề, đổi trước khi cầm đồ bằng nút ở giữa.', 'Collect stars to unlock gear, switch it with the middle button when your hands are empty.']],
    [['Coi chừng', 'Watch out'],
      ['Đồ dễ vỡ va mạnh là sứt, vỡ thì bị cộng giờ.', 'Fragile things chip when bumped. A broken one adds time.'],
      ['Đồ cắm điện phải bấm Rút phích trước khi khiêng đi.', 'Unplug electrical things before carrying them off.'],
      ['Xe máy, sóng, gió, ma và pháo tuỳ vùng sẽ phá đám.', 'Motorbikes, waves, wind, ghosts and firecrackers get in the way, depending on the area.']],
  ],
})
