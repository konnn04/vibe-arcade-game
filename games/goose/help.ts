import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      co: ['Ngỗng làm việc và tìm vịt, vịt lén hạ ngỗng. Họp, cãi rồi bỏ phiếu. Nên chơi kiểu này trước.', 'Geese do chores and look for the duck, the duck strikes in secret. Meet, argue, vote. Start here.'],
      nhanh: ['Như Kinh điển nhưng ít việc hơn, chạy nhanh hơn, họp ngắn. Một ván chừng năm phút.', 'Like Classic with fewer chores, faster birds and short meetings. About five minutes a round.'],
      dem: ['Cả làng biết ai là thợ săn. Ngỗng chạy, nấp và làm việc cho trời mau sáng. Không có họp.', 'Everyone knows who the hunter is. Geese run, hide and do chores to bring the dawn. No meetings.'],
      lay: ['Vịt không hạ mà lây cúm: con nào dính thì thành vịt luôn. Giữ được một con khoẻ tới hết giờ là ngỗng thắng.', 'The duck infects instead of striking, and every victim turns duck. Keep one goose healthy until time runs out.'],
    },
    map: {
      _: ['Bản đồ nào cũng có việc để làm, chỗ nấp, đường tắt của vịt và một mối nguy riêng.', 'Every map has chores, hiding spots, duck shortcuts and one danger of its own.'],
      0: ['Ghe và bè nối nhau bằng cầu ván, nhìn được xa qua mặt nước. Sóng tràn cầu làm bạn choáng.', 'Boats joined by plank bridges with long views over water. Waves on the planks stun you.'],
      1: ['Ngõ hẹp, nhà ống, chỉ thấy gần nên dễ bị rình. Xe ba gác lao dọc phố chính.', 'Narrow lanes and short sight lines, easy to be ambushed. A cargo trike races down the main street.'],
      2: ['Đồi chè rộng, nhiều bụi để nấp. Máy vò chè có cần gạt, đứng dưới là bị ép.', 'Wide tea hills with plenty of bushes. The tea roller has a lever: do not stand under it.'],
    },
    set: {
      _: ['Bộ vai quyết định có những tài riêng nào trong ván.', 'The role set decides which special powers are in play.'],
      goiy: ['Tự chọn vai vừa sức với số con trong làng.', 'Picks roles that suit the number of birds.'],
      moi: ['Chỉ thêm Thám Tử và Thầy Lang. Hợp với nhóm chơi lần đầu.', 'Adds only the Detective and the Herbalist. Good for a first game.'],
      loan: ['Bốc ngẫu nhiên từ mọi vai, có cả phe lẻ. Cho nhóm đã quen luật.', 'Draws from every role, loners included. For groups who know the rules.'],
      tu: ['Tự bật từng vai ở ô Vai trong ván.', 'Turn roles on yourself under Roles in play.'],
    },
    rds: { _: ['Chơi nhiều ván thì điểm được cộng dồn, cuối cùng ai nhiều điểm nhất là vô địch làng.', 'Over several rounds points add up and the top bird becomes village champion.'] },
    sk: { _: ['Máy khéo tới đâu: vịt máy biết chờ lúc vắng, ngỗng máy biết nhớ ai ở đâu.', 'How clever the bots are: duck bots wait for an empty room, goose bots remember who was where.'] },
    adv: { _: ['Mở thêm số vịt, số việc, giờ họp và luật phụ. Không mở thì game tự cân.', 'Shows duck count, chores, meeting time and house rules. Leave it off and the game balances itself.'] },
    ducks: { _: ['Để Tự chia thì tám con mới có hai vịt. Vịt luôn ít hơn nửa làng.', 'Auto gives two ducks only with eight birds. Ducks are always fewer than half.'] },
    tasks: { _: ['Nhiều việc thì ngỗng khó thắng bằng cách làm việc hơn.', 'More chores make it harder for geese to win by working.'] },
    kcd: { _: ['Hạ xong một con, vịt phải đợi chừng này mới hạ tiếp được.', 'After a strike the duck must wait this long before the next one.'] },
    talk: { _: ['Thời gian khai và cãi trước khi bỏ phiếu.', 'Time to make claims and argue before voting.'] },
    eject: { vai: ['Đuổi xong là biết ngay con đó vai gì.', 'You learn the exact role of the ejected bird.'], phe: ['Chỉ biết là ngỗng, vịt hay phe lẻ.', 'You only learn goose, duck or loner.'], an: ['Không ai biết gì, phải tự đoán tiếp.', 'Nobody learns anything. Keep guessing.'] },
    anon: { _: ['Không ai biết con nào bầu cho con nào.', 'Nobody sees who voted for whom.'] },
    cam: { _: ['TV chiếu vài phòng, chỉ thấy bóng đen không tên và trễ vài giây.', 'The TV shows a few rooms with nameless shadows, a few seconds late.'] },
    screen: { _: ['TV chiếu mọi con và lộ hết vai. Chỉ bật khi TV dành cho người ngồi xem, không cho người chơi.', 'The TV shows every bird and all roles. Only for spectators, never for players.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'], ['Ngỗng: làm đầy thanh Việc làng, hoặc đuổi sạch vịt.', 'Geese: fill the village work bar, or throw out every duck.'], ['Vịt: hạ ngỗng tới khi hai bên đông bằng nhau, hoặc để một vụ Phá lớn hết giờ.', 'Ducks: strike until both sides are equal, or let a big sabotage run out.'], ['Phe lẻ: mỗi con một cách thắng riêng, ghi trên thẻ vai.', 'Loners: each has its own way to win, written on the role card.']],
    [['Đi làm việc', 'Doing chores'], ['Vệt vàng dưới chân dẫn tới việc gần nhất. Tới nơi thì bấm nút xanh.', 'The yellow trail leads to the nearest chore. Press the green button when you arrive.'], ['Chạm bản đồ nhỏ để xem mọi việc và chọn việc khác.', 'Tap the small map to see all chores and pick another one.'], ['Việc có hình bàn tay cần hai con cùng giữ ở hai chỗ.', 'Chores with a hand icon need two birds holding two spots.'], ['Làng có chuyện thì vệt đổi sang đỏ: bỏ việc, đi sửa trước.', 'When something breaks the trail turns red: drop your chore and fix it first.']],
    [['Khi có con gục', 'When someone falls'], ['Lại gần rồi bấm Báo để gọi cả làng về họp.', 'Get close and press Report to call everyone to a meeting.'], ['Nghi ai mà chưa có bằng chứng thì ra bàn giữa làng gõ kẻng, mỗi con một lần.', 'Suspicious without proof? Ring the bell at the middle table, once per bird.'], ['Gục rồi thành hồn ma: vẫn làm việc, trêu người sống, nhưng đừng mách.', 'Fallen birds become ghosts: keep working and play pranks, but do not tell.']],
    [['Buổi họp', 'Meetings'], ['Khai mình ở đâu trước, rồi chạm thẻ một con để nói về nó.', 'Say where you were first, then tap a bird to say something about it.'], ['Lời khai hiện trên TV cho cả làng đọc. Nói xạo cũng được.', 'Claims show on the TV for everyone. Lying is allowed.'], ['Bỏ phiếu: đông phiếu nhất thì bị đuổi, hoà thì không ai đi.', 'Vote: the most votes gets thrown out, a tie means nobody goes.']],
    [['Dùng tài riêng', 'Using your power'], ['Nút tím là tài riêng. Con đang được nhắm có vòng tím dưới chân.', 'The purple button is your power. The bird it targets has a purple ring.'], ['Bấm rồi đứng gần nó tới khi vòng quanh nút chạy đầy.', 'Press, then stay close until the ring around the button fills.'], ['Kết quả hiện trên thẻ và được ghi vào sổ tay để đọc lại lúc họp.', 'The result shows on a card and is kept in your notebook for the meeting.']],
    [['Mẹo cho vịt', 'Tips for ducks'], ['Bản đồ vẫn chỉ việc giả cho bạn. Đứng làm đủ lâu cho giống thật.', 'The map still points to fake chores. Stand there long enough to look real.'], ['Cắt điện rồi hãy ra tay: ngỗng chỉ thấy được sát bên.', 'Cut the power before you strike: geese can barely see.'], ['Nút Phá mở bảng phá hoại, ở đó khoá cửa được từng phòng.', 'The Sabotage button also lets you lock the doors of a room.']],
  ],
})
