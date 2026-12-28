import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      race: ['Mỗi người một xuồng, hết giờ ai nhiều điểm nhất thắng. 30 giây cuối điểm nhân đôi.', 'One boat each, most points at time up wins. The last 30 seconds score double.'],
      team: ['Chia hai đội, cộng điểm cả đội. Đội nhiều hơn thắng.', 'Two teams with combined points. The higher total wins.'],
      trip: ['Cả nhóm qua từng chặng có mục tiêu: gom điểm, bắt đúng loài, giữ bè cá, hạ trùm.', 'The group clears stages with goals: score points, catch a species, guard the fish raft, beat a boss.'],
    },
    reg: {
      _: ['Mỗi vùng có loại cá riêng.', 'Each region has its own fish.'],
      any: ['Chọn ngẫu nhiên một vùng.', 'A random region.'],
      0: ['Nhiều cá nhỏ, dễ bắt nhất.', 'Plenty of small fish, the easiest.'],
      1: ['Có cá tra, tôm, ghe qua lại che đạn.', 'Catfish and shrimp, with passing boats blocking shots.'],
      2: ['Nhiều lươn, cá lóc, trê, có gỗ trôi.', 'Eels, snakeheads and catfish among drifting logs.'],
      3: ['Cá to và hiếm hơn, khó mà lời.', 'Bigger and rarer fish, harder but richer.'],
    },
    stage: { _: ['Qua chặng nào thì mở chặng kế.', 'Clearing a stage unlocks the next.'] },
    level: { _: ['Máy chơi giỏi đến đâu.', 'How skilled the bots are.'] },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Bắn lưới bắt cá lấy điểm. Bắt được cá thì đạn hồi thêm.', 'Net fish for points. Each catch gives ammo back.']],
    [['Điều khiển', 'Controls'],
      ['Giữ Bắn rồi kéo để xoay nòng, chấm sáng chỉ hướng đạn.', 'Hold Fire and drag to aim. The dots show the path.'],
      ['Đổi cỡ lưới: lưới nhỏ đỡ hao đạn, lưới to cho cá lớn.', 'Change net size: small saves ammo, big is for large fish.'],
      ['Xiên xuyên cả hàng cá, Mồi gọi cá lại, Sấm đầy thì đánh chín con.', 'Spear pierces a line, Bait draws fish in, a full Storm zaps nine.']],
    [['Vật phẩm', 'Items'],
      ['Ốc nổ làm nổ cá xung quanh, trê điện giật lan sang mấy con.', 'The bomb snail blasts nearby fish, the electric catfish chains to others.'],
      ['Rùa ngủ gật làm cả đàn đứng yên, chép vàng cho bạn thưởng điểm một lúc.', 'The sleepy turtle freezes the school, the golden carp boosts your points for a while.']],
    [['Mẹo', 'Tips'],
      ['Trùm nháy đỏ là sắp húc xuồng, cùng bắn dồn để chặn.', 'A boss flashing red is about to ram. Focus fire to stop it.'],
      ['Đừng tốn lưới to cho cá con.', 'Do not waste big nets on small fry.']],
  ],
})
