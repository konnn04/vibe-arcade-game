import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      tdm: ['Hai đội bắn nhau, hạ một đối thủ được một điểm. Đội tới mốc điểm trước hoặc hơn khi hết giờ thì thắng.', 'Two teams, one point per takedown. First to the target score, or ahead when time runs out, wins.'],
      zone: ['Đội giữ được vòng chiếm thì có điểm, hai đội cùng đứng trong vòng thì không ai được. Vòng đổi chỗ liên tục.', 'Your team scores while it holds the zone, nobody scores if both teams are inside. The zone keeps moving.'],
      ffa: ['Không chia đội, gặp ai bắn nấy. Ai hạ nhiều nhất thì thắng.', 'No teams, shoot anyone you meet. Most takedowns wins.'],
      cup: ['Cả nhóm chung một phe đấu lần lượt tám đội máy. Thắng trận này mới mở trận sau, thắng đậm được nhiều sao.', 'Everyone teams up against eight bot squads in turn. Win to unlock the next match, win big for more stars.'],
    },
    cup: { _: ['Mỗi đối thủ có sân, kiểu đánh và độ khó riêng, càng về sau càng gắt.', 'Each opponent has its own arena, rules and skill level, and they get tougher as you go.'] },
    side: {
      mix: ['Người và máy được chia đều hai đội.', 'Players and bots are split evenly between the two teams.'],
      coop: ['Người thật cùng một đội, đấu với đội máy.', 'All real players on one team against a team of bots.'],
    },
    arms: {
      all: ['Mỗi lần vào sân được chọn một khẩu chính, kèm súng lục.', 'Choose a main gun each time you spawn, plus a pistol.'],
      lucky: ['Súng chính được phát ngẫu nhiên mỗi lần vào sân.', 'You get a random main gun every time you spawn.'],
      snipe: ['Ai cũng cầm súng ngắm Đại Bàng.', 'Everyone carries the Eagle sniper rifle.'],
      close: ['Ai cũng cầm súng hoa cải Cú Mèo, phải áp sát.', 'Everyone carries the Owl shotgun, so get close.'],
      pistol: ['Chỉ có súng lục Se Sẻ.', 'Sparrow pistols only.'],
      boom: ['Ai cũng có Cóc Tía phóng bom sơn. Hết đạn thì dùng súng lục.', 'Everyone gets the Red Toad paint launcher. Out of shots, you use the pistol.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Bắn đối thủ cho hết máu để ghi điểm. Ở Giữ vòng chiếm thì phải đứng trong vòng.', 'Drain an opponent’s health to score. In Hold the zone you have to stand in the circle.'],
      ['Dính sơn hết máu thì đợi vài giây rồi vào lại, lúc đó đổi súng được.', 'When you are taken out, wait a few seconds to respawn. You can change guns then.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để chạy, vuốt nửa bên phải để nhìn.', 'Left stick to run, swipe the right half to look.'],
      ['Giữ nút Bắn rồi kéo để vừa bắn vừa xoay. Ngắm, Nhảy, Ngồi, Nạp đạn, Bom sơn.', 'Hold Fire and drag to shoot while turning. Aim, Jump, Crouch, Reload, Paint bomb.'],
      ['Súng có ống ngắm: giữ nút Bắn để mở ngắm, thả ra thì bắn. Chạm nhanh thì bắn ngay. Đang giữ mà bấm Ngắm là thôi không bắn.', 'Scoped guns: hold Fire to open the scope and release to shoot. A quick tap fires at once. Press Aim while holding to cancel.'],
      ['Chạm hình súng để đổi súng. Nút bánh răng chỉnh tốc độ xoay, tự bắn, ngắm bằng nghiêng máy.', 'Tap the gun picture to switch guns. The gear button sets turn speed, auto-fire and tilt aiming.']],
    [['Vũ khí', 'Weapons'],
      ['Chuồn Chuồn chạy nhanh đánh gần, Sếu Đỏ tầm nào cũng ổn, Trâu Rừng băng to nhưng nặng.', 'Dragonfly is quick and close range, Red Crane works at any range, Buffalo has a big magazine but is heavy.'],
      ['Cú Mèo sát mặt là xong. Đại Bàng nên mở ngắm rồi hãy bắn.', 'Owl finishes anyone up close. Scope in before firing the Eagle.'],
      ['Cóc Tía trên sân là súng phóng bom sơn, nổ rộng. Hộp cứu thương và bom sơn cũng nhặt được trên sân.', 'The Red Toad on the field launches paint bombs with a wide blast. Health kits and paint bombs can be picked up too.']],
    [['Mẹo', 'Tips'],
      ['Núp vài giây không trúng đạn là máu tự hồi.', 'Stay out of fire for a few seconds and your health comes back.'],
      ['Ngồi xuống và bấm Ngắm thì đạn chụm hơn.', 'Crouching and aiming tightens your spread.'],
      ['Bắn trúng đầu đau hơn.', 'Headshots hurt more.']],
  ],
})
