import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      camp: ['Mười hai màn có nhiệm vụ: cầm cự, tìm đồ, giữ điểm, hạ trùm. Qua màn mới mở màn sau.', 'Twelve missions: hold out, fetch items, defend and beat bosses. Each unlocks the next.'],
      surv: ['Cầm cự từng đợt thây ma, xong mỗi đợt chọn một kỹ năng.', 'Survive zombie waves and pick a skill after each one.'],
    },
    mission: { _: ['Qua màn nào thì mở màn kế.', 'Beating a mission unlocks the next one.'] },
    cam: {
      shared: ['Cả nhóm chung một góc nhìn từ trên trên TV.', 'Everyone shares one view from above on the TV.'],
      split: ['TV chia ô, mỗi người một góc nhìn sau lưng. Tối đa bốn người.', 'Split screen on the TV with a view behind each player. Up to four.'],
      phone: ['Mỗi người nhìn trên điện thoại mình, vuốt để xoay.', 'Each player sees their own view on the phone and swipes to look.'],
    },
    waves: { _: ['Vô tận thì chơi tới khi cả đội gục.', 'Endless goes on until the whole team falls.'] },
    level: { _: ['Càng khó thây ma càng đông và trâu.', 'Harder means more and tougher zombies.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Chiến dịch: làm xong nhiệm vụ hiện trên màn hình.', 'Campaign: finish the objective shown on screen.'],
      ['Sinh tồn: sống qua hết số đợt.', 'Survival: outlast all the waves.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để chạy. Giữ Bắn rồi kéo để vừa ngắm vừa bắn.', 'Left stick to run. Hold Fire and drag to aim while shooting.'],
      ['Lựu đạn để dọn đám đông.', 'Use Grenade to clear a crowd.']],
    [['Việc cần làm', 'What to do'],
      ['Đồng đội gục thì đứng cạnh để cứu trước khi hết giờ.', 'Stand by a downed teammate to revive them before time runs out.'],
      ['Nhặt thùng tiếp tế để đổi súng.', 'Grab supply crates to swap weapons.']],
    [['Vũ khí', 'Weapons'],
      ['Tiểu liên xả nhanh, súng săn mạnh tầm gần, súng trường bắn xa đau.', 'The SMG sprays, the shotgun rules up close, the rifle hits hard at range.'],
      ['Phóng lựu nổ cả đám, súng phun lửa đốt tầm ngắn.', 'The rocket blows up groups, the flamethrower burns at short range.']],
    [['Mẹo', 'Tips'],
      ['Đứng gần nhau và chừa đường lui.', 'Stay close and keep a way out.']],
  ],
})
