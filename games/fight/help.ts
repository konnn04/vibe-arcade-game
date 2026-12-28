import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      versus: ['Đấu một chọi một, ai thắng ở lại, người kế vào thách đấu. Đủ số trận thắng là vô địch.', 'One on one, the winner stays and the next challenger steps in. Reach the win target.'],
      tower: ['Lần lượt đánh máy qua mười tầng, có trùm. Hợp chơi một mình hoặc chuyền máy.', 'Fight bots up ten floors with bosses. Good solo or taking turns.'],
      team: ['Hai đội, mỗi đội vài con thú, đổi vào ra và gọi hỗ trợ.', 'Two teams of fighters who tag in and out and call assists.'],
      train: ['Tập đánh với hình nộm và làm thử thách liên hoàn.', 'Practise on a dummy and try combo challenges.'],
    },
    arena: { _: ['Chỉ khác khung cảnh, luật đánh như nhau.', 'Scenery only, the rules are the same.'] },
    dummy: {
      stand: ['Đứng im để tập đòn.', 'Stands still for practising moves.'],
      block: ['Chỉ đỡ, tập phá thế.', 'Only blocks, so practise breaking guard.'],
      attack: ['Đánh trả liên tục, tập đỡ.', 'Keeps attacking, so practise defence.'],
      jump: ['Nhảy liên tục, tập đón trên không.', 'Keeps jumping, so practise anti air.'],
      bot: ['Đánh như máy thật.', 'Fights like a real bot.'],
    },
    level: { _: ['Máy đánh giỏi đến đâu.', 'How skilled the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Đánh cho đối thủ cạn máu, hoặc còn nhiều máu hơn khi hết giờ.', 'Drain your rival, or have more health when time runs out.']],
    [['Điều khiển', 'Controls'],
      ['Cần để đi, lên là nhảy, xuống là ngồi. Đấm liền ba cái hất tung, bấm Chiêu nối tiếp.', 'Stick to move, up jumps, down crouches. Three Punches launch, then Special to follow up.'],
      ['Giữ Đỡ để chặn: ngồi đỡ chặn quét chân, đứng đỡ chặn đòn bổ. Đỡ mãi thì vỡ thế.', 'Hold Block: crouch for sweeps, stand for overheads. Block too long and your guard breaks.'],
      ['Đỡ và Đấm cùng lúc là vật, phá được đỡ. Bấm vật đúng lúc để thoát.', 'Block plus Punch throws through guard. Throw at the right moment to escape.'],
      ['Đầy nộ thì Xuống và Chiêu ra tuyệt chiêu.', 'With full rage, Down plus Special unleashes your ultimate.']],
    [['Nhân vật', 'Characters'],
      ['Mèo Chớp nhanh, Gấu Thép đòn nặng và lì, Thỏ Lò Xo nhảy cao.', 'Flash Cat is fast, Steel Bear hits hard and endures, Spring Bunny jumps high.'],
      ['Voi Bong Bóng khống chế từ xa, Cáo Ảo Ảnh lừa đòn, Trâu Vô Địch vật giỏi.', 'Bubble Elephant controls space, Mirage Fox tricks, Champion Buffalo grapples.'],
      ['Cún Thông Thái đánh xa gài bẫy, Cọp Điện phóng sét chính xác.', 'Wise Pup zones and traps, Volt Tiger shoots precise lightning.']],
    [['Mẹo', 'Tips'],
      ['Đang bị đánh thì bấm Chiêu để thoát đòn.', 'While being hit, press Special to break out.'],
      ['Đỡ xong đối thủ hở thì phản công.', 'Punish openings right after you block.']],
  ],
})
