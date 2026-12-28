import { help } from '@arcade/sdk'
export default help({
  opts: {
    place: {
      dinh: ['Đêm hội ở sân đình, tiếng vang vừa phải. Hợp nhạc dân gian và chơi chung đông người.', 'A festival night in the village yard with a moderate echo. Good for folk tunes and a full group.'],
      cafe: ['Góc quán ấm cúng, tiếng gần và ít vang. Hợp nhạc nhẹ.', 'A cosy cafe corner with close sound and little echo. Good for mellow music.'],
      lights: ['Sân khấu lớn đèn rực, tiếng vang dài như đi diễn thật.', 'A big lit stage with a long echo, like a real show.'],
      river: ['Ngồi bờ sông, tiếng vọng lại thưa và xa.', 'By the river, with a soft and distant echo.'],
      studio: ['Phòng kín gần như không vang, nghe rõ từng nốt. Hợp để tập.', 'A dry closed room where every note is clear. Good for practice.'],
    },
    groove: { _: ['Máy đánh trống giữ nhịp theo điệu bạn chọn. Trong buổi chơi trưởng ban vẫn đổi được.', 'A drum machine keeps time in the style you pick. The band leader can change it while playing.'] },
  },
  guide: [
    [['Việc cần làm', 'What to do'],
      ['Chọn nhạc cụ là điện thoại biến thành nhạc cụ đó, đổi lúc nào cũng được.', 'Pick an instrument and your phone becomes it. Switch at any time.'],
      ['Chơi tự do, không tính điểm, không thắng thua.', 'Play freely, with no score and no winner.'],
      ['Chưa biết nhạc thì cứ để khoá giọng Bấm đâu cũng hợp.', 'If you do not read music, keep the key lock on Always fits.']],
    [['Điều khiển', 'Controls'],
      ['Lặp: thu vài ô nhịp rồi tự phát lại, đổi nhạc cụ chơi chồng lên.', 'Loop: record a few bars that repeat, then switch instrument and play over them.'],
      ['Diễn: solo, pháo giấy, cúi chào, chọn tiếng ra TV hay điện thoại, tự động đệm.', 'Perform: solo, confetti, bow, send sound to TV or phone, and auto-play.'],
      ['Ban nhạc: trưởng ban chọn bài, giọng, nhịp, trống nền, sân khấu và thu cả ban.', 'Band: the leader picks the song, key, tempo, backing beat, venue, and records everyone.']],
    [['Mẹo', 'Tips'],
      ['Bật Gợi ý nốt khi chọn bài để thấy nốt cần bấm.', 'Turn on Note hints with a song to see which notes to press.'],
      ['Đeo tai nghe thì cho tiếng ra điện thoại, nghe tức thì.', 'Wearing headphones? Send the sound to your phone to hear it instantly.']],
  ],
})
