import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      score: ['Ai nấy nhảy, hết bài ai nhiều điểm nhất thì thắng. Kiểu cơ bản.', 'Everyone dances, highest score when the song ends wins. The basic mode.'],
      tour: ['Cả nhóm đi mười hai đêm diễn, mỗi đêm một yêu cầu. Đạt mới mở đêm sau.', 'The group plays twelve nights, each with its own goal. Meet it to unlock the next.'],
      crew: ['Cả nhóm chia nhau một bài, chung thanh năng lượng. Hụt nhiều cạn năng lượng là thua cả.', 'The group splits one song and shares an energy bar. Too many misses and everyone loses.'],
      last: ['Cứ một đoạn người điểm thấp nhất rời sàn, ai trụ lại cuối thì thắng.', 'Every so often the lowest scorer leaves the floor. Last one dancing wins.'],
    },
    night: { _: ['Mỗi đêm định sẵn bài, độ khó và yêu cầu: độ chuẩn, chuỗi liên tiếp hoặc số lần hụt tối đa.', 'Each night sets the song, level and goal: accuracy, combo, or a limit on misses.'] },
    song: {
      _: ['Bài càng nhanh càng khó.', 'Faster songs are harder.'],
      dep: ['Disco vui, nhịp vừa. Dễ làm quen.', 'Cheerful mid tempo disco. Easy to get into.'],
      che: ['Chậm và nhẹ nhất. Hợp người mới.', 'The slowest and gentlest. Good for beginners.'],
      cho: ['Lắc lư, nhịp vừa phải.', 'A swaying mid tempo tune.'],
      cao: ['Cha cha rộn ràng, bắt đầu cần nhanh chân.', 'A lively cha cha where your feet need to move.'],
      mua: ['Nhịp nhanh, giai điệu đêm mưa.', 'A quick rainy night melody.'],
      trong: ['Trống làng pha điện tử, nhanh.', 'Village drums gone electronic, and fast.'],
      vit: ['Rất nhanh, cho người đã quen tay.', 'Very fast, for practised hands.'],
      phao: ['Nhanh nhất, thử thách cao nhất.', 'The fastest and toughest.'],
    },
    mod: {
      none: ['Nhảy bình thường.', 'Plain dancing.'],
      fast: ['Giày lao tới nhanh hơn, ít thời gian nhìn.', 'Shoes rush in faster with less time to read them.'],
      hide: ['Giày mờ dần trước khi tới vạch, phải nhớ nhịp.', 'Shoes fade before reaching the line, so remember the beat.'],
      sway: ['Sàn lắc qua lắc lại.', 'The floor sways from side to side.'],
      blink: ['Đèn chớp tắt, lúc thấy lúc không.', 'The lights flicker so you lose sight now and then.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Dậm đúng nhịp để lấy điểm, chuỗi dài được thêm điểm.', 'Stomp on the beat to score, and long combos add more.'],
      ['Nhảy chuẩn đầy thanh Cao hứng thì điểm nhân đôi một lúc.', 'Accurate dancing fills Fever, which doubles your points for a while.']],
    [['Điều khiển', 'Controls'],
      ['Đặt điện thoại nằm ngang, dùng hai ngón tay làm chân.', 'Lay the phone sideways and use two fingers as your feet.'],
      ['Giày chạy tới vòng tròn thì dậm đúng làn.', 'Tap the lane when a shoe reaches the circle.'],
      ['Giày có đuôi thì giữ tới hết đuôi. Giày có vệt trắng thì miết ngón sang.', 'Hold tailed shoes to the end. Slide your finger for shoes with a white streak.'],
      ['Hai giày cùng lúc thì dậm cả hai chân.', 'Two shoes at once means both feet.']],
    [['Mẹo', 'Tips'],
      ['Nghe nhạc mà dậm, đừng chỉ nhìn.', 'Listen to the music, do not just watch.'],
      ['Tivi trễ tiếng cũng không sao, game tự bù theo nhịp của bạn.', 'A laggy TV is fine, the game adjusts to your timing.']],
  ],
})
