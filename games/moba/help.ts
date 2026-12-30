import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      full: ['Hai đường lính, rừng rộng và có Thuồng Luồng giữa sông. Trận đầy đủ cho nhóm muốn đấu lâu.', 'Two lanes, a wide jungle and the river serpent. The full match for a longer fight.'],
      quick: ['Một đường thẳng, gặp nhau ngay, không có Thuồng Luồng. Cho trận ngắn hoặc người mới.', 'One straight lane, instant fighting and no river serpent. For a short match or beginners.'],
    },
    side: {
      mix: ['Người chơi chia đều hai làng, thiếu thì máy bù.', 'Players are split between both villages and bots fill the gaps.'],
      one: ['Mọi người chung một làng, đấu với máy.', 'Everyone joins one village against bots.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Phá chòi canh từ ngoài vào trong, rồi phá trống đồng của làng kia.', 'Break the watchtowers from the outside in, then smash the enemy bronze drum.'],
      ['Trận kéo dài quá thì hai trống tự nứt, làng đang lép vế nứt nhanh hơn.', 'If the match drags on both drums start cracking, faster for the village that is behind.']],
    [['Việc cần làm', 'What to do'],
      ['Chọn tướng rồi bấm Chốt.', 'Pick a hero and tap Lock in.'],
      ['Đánh nhát cuối lên lính rơm để được nhiều vàng, lên cấp thì bấm dấu + nâng chiêu.', 'Land the last hit on straw soldiers for more gold, and tap + to upgrade skills when you level.'],
      ['Đừng vào tầm chòi địch khi không có lính rơm đi trước.', 'Do not walk into an enemy tower without straw soldiers in front.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để chạy, giữ nút đánh để đánh kẻ gần nhất.', 'Left stick to move, hold the attack button to hit the nearest enemy.'],
      ['Chiêu: chạm là tự ngắm, giữ rồi kéo để chọn hướng, kéo vào dấu × để huỷ.', 'Skills: tap to auto aim, hold and drag to aim yourself, drag onto the × to cancel.'],
      ['Hồi sức hồi một phần máu. Về làng đứng chờ vài giây để về.', 'Heal restores some health. Recall takes you home after a few seconds.'],
      ['Bấm túi vàng để mở Cửa hàng, mua lúc nào cũng được.', 'Tap your gold to open the Shop, you can buy at any time.']],
    [['Nhân vật', 'Characters'],
      ['Mèo Mun sát thủ, Thỏ Ná bắn xa, Cáo Lửa phép thuật.', 'Shade Cat is the assassin, Slingshot Bunny shoots from range, Fire Fox casts fire.'],
      ['Trâu Đồng đỡ đòn, Cún Cờ kéo địch về, Voi Nước làm chậm.', 'Bronze Buffalo tanks, Flag Dog hooks enemies in, Water Elephant slows them.'],
      ['Thầy Lang Trúc chữa và che chắn, Cọp Rằn đánh gần và tự hồi máu.', 'Doc Bamboo heals and shields, Stripe Tiger brawls and drains health.'],
      ['Chuột Nhắt đặt bẫy, Heo Đất che chắn, Khỉ Gậy nhảy vào nhảy ra, Gà Trống giáng tia nắng từ xa.', 'Tiny Mouse lays traps, Piggy Bank shields the team, Staff Monkey jumps in and out, Rooster calls sunbeams from afar.']],
    [['Mẹo', 'Tips'],
      ['Nấp trong bụi cỏ thì địch không thấy.', 'Hide in the bushes and enemies cannot see you.'],
      ['Quái rừng cho bùa một lúc: đòn đánh đau và làm chậm, hoặc hồi chiêu nhanh hơn.', 'Jungle camps grant a temporary buff: stronger slowing attacks, or faster skills.'],
      ['Hạ Thuồng Luồng thì cả làng mạnh lên một lúc.', 'Killing the river serpent powers up your whole village for a while.']],
  ],
})
