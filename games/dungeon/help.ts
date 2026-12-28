import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      run: ['Đi qua từng chương, hạ trùm cuối là thắng. Nên chơi cái này trước, thắng một lần sẽ mở thêm chế độ.', 'Go chapter by chapter and beat the last boss to win. Play this first, one win unlocks more modes.'],
      daily: ['Hầm xếp theo ngày, hôm nay chơi lại vẫn là hầm đó. Để so điểm với nhau.', 'The dungeon is set by the date, so replaying today gives the same one. Good for comparing scores.'],
      rush: ['Tầng nào cũng là trùm, không có phòng quái thường. Cho đội đã quen tay.', 'Every floor is a boss, with no ordinary fight rooms. For teams that know the ropes.'],
      endless: ['Không có đích, xuống được càng sâu càng tốt. Game nhớ tầng sâu nhất.', 'No finish line, just go as deep as you can. The game remembers your best floor.'],
    },
    cam: {
      _: ['Chọn xem hầm ngục ở đâu.', 'Choose where you watch the dungeon.'],
      tv: ['Cả nhóm nhìn chung màn lớn, điện thoại làm tay cầm.', 'Everyone watches the big screen and uses the phone as a controller.'],
      phone: ['Mỗi người có góc nhìn riêng trên điện thoại, đi xa nhau được hơn.', 'Each player gets their own view on the phone and can roam further apart.'],
    },
    level: {
      easy: ['Quái yếu hơn. Cả đội gục vẫn được đứng dậy ba lần.', 'Weaker monsters. The team can be wiped three times and still get up.'],
      mid: ['Mức thường. Có hai lần đứng dậy cho cả đội.', 'The standard level. The team gets two second chances.'],
      hard: ['Quái đông và đau hơn, chỉ một lần đứng dậy. Thưởng nhiều hạt sen hơn.', 'More and harder hitting monsters, one second chance. More lotus seeds as a reward.'],
      hell: ['Không có lần đứng dậy nào, quái rất đau. Thưởng hơn gấp đôi.', 'No second chances and brutal monsters. More than double the reward.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Dọn từng phòng, xuống từng tầng và hạ trùm cuối.', 'Clear the rooms, go down the floors and beat the final boss.'],
      ['Vào phòng quái thì cửa sập, hết quái mới mở.', 'The doors slam shut in a fight room and open once the monsters are gone.'],
      ['Cả đội gục hết và không còn nến thì thua.', 'If the whole team is down with no candles left, you lose.']],
    [['Điều khiển', 'Controls'],
      ['Cần trái để chạy. Giữ Bắn là tự ngắm con gần nhất, kéo nút để tự chọn hướng.', 'Left stick to run. Hold Shoot to aim at the nearest monster, drag the button to aim yourself.'],
      ['Nút chiêu dùng chiêu riêng của con thú. Lăn né để tránh đạn.', 'The skill button uses your pet’s own move. Dodge roll gets you past bullets.'],
      ['Đổi vũ khí giữa hai món đang cầm.', 'Swap weapon switches between the two you carry.'],
      ['Nhặt dùng để lấy đồ, mua hàng, rước tượng, bắt đầu thử thách và chia năng lượng.', 'Pick up also buys items, takes a statue’s blessing, starts a trial and shares energy.']],
    [['Vật phẩm', 'Items'],
      ['Vũ khí: lại gần thì thấy tên, tác dụng và so sức với món đang cầm. Vũ khí cận chiến chém bay được đạn.', 'Weapons: walk up to see the name, effect and how it compares with yours. Melee weapons can knock bullets away.'],
      ['Lò rèn: tốn xu để nâng vũ khí hoặc ghép hai món thành món mạnh hơn.', 'Forge: spend coins to upgrade a weapon or fuse two into a stronger one.'],
      ['Tượng: trả xu để được phù hộ, dùng chiêu thì có thêm tác dụng.', 'Statues: pay coins for a blessing that adds an effect when you use your skill.'],
      ['Bùa: qua mỗi tầng chọn một lá. Đủ ba lá cùng bộ được thưởng thêm.', 'Charms: pick one after each floor. Three from the same set give a bonus.']],
    [['Bạn cùng đội', 'Teammates'],
      ['Giáp tự hồi khi không trúng đòn, máu thì không.', 'Armour refills when you avoid hits, health does not.'],
      ['Đồng đội gục thì tới đứng cạnh để cứu. Để lâu quá họ ngất tới khi dọn xong phòng.', 'Stand next to a downed teammate to revive them. Leave it too long and they stay out until the room is clear.'],
      ['Trước chuyến đi, ở Nhà Bông chọn thú, vũ khí mang theo và dùng hạt sen chăm vườn.', 'Before a trip, pick your pet and starting weapon at the camp and spend lotus seeds on the garden.']],
  ],
})
