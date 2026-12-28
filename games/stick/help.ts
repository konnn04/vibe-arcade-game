import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      ffa: ['Ai cũng là địch, người còn đứng cuối cùng thắng ván. Đủ số ván thì vô địch.', 'Everyone is an enemy, last one standing takes the round. Reach the target to win.'],
      team: ['Hai đội đấu nhau, đội nào còn người đứng thì thắng ván.', 'Two teams fight, the side with someone left standing takes the round.'],
      tower: ['Cả đội cùng leo 20 tầng đánh máy, cứ 5 tầng gặp một trùm. Chung số mạng.', 'Climb twenty floors together against bots with a boss every five. Lives are shared.'],
    },
    floor: { _: ['Đã leo tới đâu thì bắt đầu lại được từ mốc đó.', 'Restart from checkpoints you have reached.'] },
    level: { _: ['Máy đánh giỏi đến đâu.', 'How skilled the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đánh văng hoặc bắn gục mọi người khác.', 'Knock everyone else off the map or shoot them down.'],
      ['Kéo dài quá thì dung nham dâng lên.', 'If a round drags on, lava rises.']],
    [['Điều khiển', 'Controls'],
      ['Cần để chạy. Giữ Đánh hoặc Bắn rồi kéo để ngắm, trúng đầu đau gấp đôi.', 'Stick to run. Hold Attack or Shoot and drag to aim. Headshots hurt double.'],
      ['Nhảy: bám tường rồi nhảy để leo.', 'Jump: cling to walls and jump to climb.'],
      ['Khiên giơ đúng lúc thì đạn bật ngược, giơ lâu thì vỡ. Ném để quăng vũ khí.', 'A well timed Shield reflects bullets, held too long it breaks. Throw hurls your weapon.']],
    [['Vũ khí', 'Weapons'],
      ['Vũ khí rơi từ trời, chạm là nhặt, hết đạn hay hết lượt thì mất.', 'Weapons fall from the sky. Touch to grab, gone when the ammo or uses run out.'],
      ['Kiếm chém đau, gậy bóng chày đánh văng xa.', 'The sword hits hard, the bat sends people flying.'],
      ['Súng máy xả nhanh, súng hoa cải mạnh tầm gần, súng tia ít đạn mà rất đau.', 'The SMG sprays fast, the shotgun rules up close, the rail gun has few but deadly shots.'],
      ['Pháo và súng phóng lựu nổ lan, cẩn thận tự dính.', 'Rockets and grenades explode, so mind your own feet.']],
    [['Mẹo', 'Tips'],
      ['Đứng gần mép là dễ bị đẩy rơi.', 'Near the edge you are easy to push off.']],
  ],
})
