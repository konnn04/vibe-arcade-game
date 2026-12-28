import { help, type Pair } from '@arcade/sdk'

/** Mỗi màn một lời tả: cảnh, giặc đáng ngại và chúa trùm. */
const stages: Pair[] = [
  ['Một đường vào làng, dễ nhất. Nên chơi trước để quen tay.', 'One road into the village, the easiest. Play it first to learn the controls.'],
  ['Trùm đầu tiên: Trâu Thần húc thẳng. Thấy vệt đỏ thì chạy ngang ra.', 'First boss: the Divine Buffalo charges straight. When you see the red streak, step aside.'],
  ['Có cổng tre: đóng lại để giặc đi đường vòng dài hơn.', 'Has a bamboo gate: shut it to send foes the long way round.'],
  ['Trùm Hổ Tinh: né vòng đỏ, chia nhau đứng lên bệ sáng.', 'Boss Tiger Spirit: dodge the red ring, split up onto the glowing plates.'],
  ['Bến sông có thuỷ triều: nước dâng thì ai ở trũng cũng ướt, sét rất mạnh.', 'A tidal wharf: when water rises everyone in the hollows is wet and lightning is brutal.'],
  ['Trùm Thuồng Luồng: sóng quét cả dải đất, tránh sang chỗ cao.', 'Boss River Serpent: waves sweep a whole strip, get clear of it.'],
  ['Ba đường cùng lúc, phải chia người mà giữ.', 'Three roads at once, so split up to hold them.'],
  ['Trùm Ngư Tinh: cả đội chia nhau đạp bệ cùng lúc.', 'Boss Fish Fiend: the whole team must stand on separate plates together.'],
  ['Chuột Chũi đào ngầm, có đá lở. Gốc Đa lôi được giặc lên.', 'Moles tunnel underground and rocks slide. The Banyan drags them up.'],
  ['Trùm Mộc Tinh: rễ trồi dưới chân, đừng đứng yên.', 'Boss Tree Demon: roots burst underfoot, keep moving.'],
  ['Voi Quỷ phá tháp, mang theo giáp dày. Có cổng tre.', 'Demon elephants smash towers and wear heavy armour. Has a bamboo gate.'],
  ['Trùm Chằn Tinh phun lửa thành vệt dài.', 'Boss Ogre Serpent breathes long lines of fire.'],
  ['Đêm sương: cần đèn hoặc trống mới thấy giặc tàng hình.', 'A misty night: you need lanterns or drums to see stealthy foes.'],
  ['Trùm Đại Bàng biết bay: cần nỏ và cung.', 'Boss Great Eagle flies: bring crossbows and archers.'],
  ['Đêm, thuỷ triều và cổng tre cùng một chỗ.', 'Night, tide and a bamboo gate all in one place.'],
  ['Trùm Hồ Tinh hoá nhiều bóng, bóng thật có đuôi sáng.', 'Boss Nine-Tailed Fox makes copies, the real one trails light.'],
  ['Giữ lò rèn ở giữa, giặc đánh từ ba phía.', 'Guard the forge in the middle, foes come from three sides.'],
  ['Trùm Tướng Quỷ giáp rất dày: xuyên giáp, sét, dầu sôi.', 'Boss Demon General has very thick armour: piercing, lightning, boiling oil.'],
  ['Bốn phía đều có giặc. Một trận rất căng.', 'Foes on all four sides. A very tense battle.'],
  ['Trận cuối: hạ Ma Vương bằng cách mang cơm cho Gióng.', 'The final battle: beat the Demon King by bringing rice to Giong.'],
]

export default help({
  opts: {
    mode: {
      camp: ['20 màn qua 5 vùng, giữ làng qua hết các đợt. Nên chơi trước.', '20 stages across 5 regions. Hold the village through every wave. Start here.'],
      endless: ['Giặc kéo tới mãi và mạnh dần, giữ được bao nhiêu đợt thì tính bấy nhiêu.', 'Foes keep coming and grow stronger. Your score is how many waves you hold.'],
      daily: ['Mỗi ngày một bản đồ và luật ác khác nhau, chỉ có tám loại tháp.', 'A new map and nasty rules every day, with only eight tower types.'],
      versus: ['Chia hai làng, vừa giữ làng mình vừa tốn xu thả giặc sang làng bạn.', 'Two villages. Hold yours while spending coins to send foes to the other.'],
    },
    stage: Object.fromEntries(stages.map((p, i) => [String(i + 1), p])),
    map: {
      '3': ['Cổng Tre: hai đường và một cổng đóng mở được.', 'Bamboo Gate: two roads and a gate you can open or shut.'],
      '7': ['Đê Vỡ: ba đường cùng lúc, hợp phòng đông người.', 'Broken Dyke: three roads at once, good for a crowd.'],
      '10': ['Rừng Lim: đường dài uốn lượn, nhiều chỗ đặt tháp.', 'Ironwood Forest: long winding roads and many tower spots.'],
      '16': ['Hang Hồ Tinh: đánh trong đêm, giặc hay ẩn mình.', 'Fox Spirit Cave: a night fight with sneaky foes.'],
      '19': ['Chân Núi Sóc: giặc đánh từ bốn phía, khó nhất.', 'Foot of Soc Mountain: foes from all sides, the hardest.'],
    },
    duel: {
      '1': ['Đồng làng rộng, đường đi ngắn gọn.', 'Open village fields with a short route.'],
      '2': ['Bến sông, đường uốn khúc nên tháp bắn được lâu hơn.', 'A river wharf with a winding route, so towers get longer to shoot.'],
    },
    level: {
      easy: ['Giặc yếu hơn, nhiều xu hơn, làng 25 máu.', 'Weaker foes, more coins, 25 village health.'],
      mid: ['Chuẩn của game, làng 20 máu.', 'The standard game, 20 village health.'],
      hard: ['Giặc trâu hơn, ít xu, làng 15 máu.', 'Tougher foes, fewer coins, 15 village health.'],
    },
    eco: {
      own: ['Mỗi người một túi xu, tặng nhau được.', 'Everyone has their own coins and can gift them.'],
      shared: ['Cả đội chung một quỹ, ai xây cũng trừ vào đó.', 'One team purse, every build spends from it.'],
    },
    sell: {
      own: ['Chỉ người xây mới bán được tháp đó.', 'Only the builder can sell a tower.'],
      any: ['Ai cũng bán được, tiền vẫn về người xây.', 'Anyone can sell, the coins still go to the builder.'],
    },
  },
  guide: [
    [['Cách thắng', 'How to win'],
      ['Giặc đi theo đường vào làng. Mỗi con lọt vào làm làng mất máu, hết máu là thua.', 'Foes walk the roads into your village. Each one that gets in costs health, and at zero you lose.'],
      ['Sống qua hết số đợt của màn là thắng.', 'Survive every wave of the stage to win.']],
    [['Việc cần làm', 'What to do'],
      ['Chọn tướng trên điện thoại, mỗi tướng ba chiêu.', 'Pick a hero on your phone, each has three skills.'],
      ['Đứng lên ô đất tròn rồi bấm Xây để dựng tháp. Đứng giữa đường thì đặt được bẫy.', 'Stand on a round plot and tap Build to raise a tower. Stand on the road to lay a trap.'],
      ['Xem khung Sắp tới trên TV và mũi tên đỏ trên đường để biết giặc gì, vào từ đâu.', 'Check Coming up on the TV and the red arrows on the roads to see what is coming and from where.'],
      ['Tướng tự đánh giặc trong tầm. Đồng đội gục thì đứng cạnh để cứu.', 'Heroes attack foes in range on their own. Stand beside a fallen friend to revive them.']],
    [['Điều khiển', 'Controls'],
      ['Cần bên trái để chạy. Nút kiếm: đánh nhanh. Ba nút tròn: chiêu.', 'Left stick to run. Sword button: attack faster. Three round buttons: skills.'],
      ['Nút vàng đổi theo chỗ đang đứng: Xây, Bẫy, Nâng cấp hoặc Cổng.', 'The gold button changes with where you stand: Build, Trap, Upgrade or Gate.'],
      ['Gọi sớm: quá nửa số người bấm thì đợt tới ngay, được thêm xu.', 'Call early: once more than half the players tap it, the wave starts at once for bonus coins.']],
    [['Mẹo', 'Tips'],
      ['Giặc bay cần Nỏ, Ong hoặc Đèn Trời. Giặc giáp cần xuyên giáp, sét, dầu sôi.', 'Flyers need Crossbow, Wasps or Sky Lantern. Armour needs piercing, lightning or boiling oil.'],
      ['Chum Nước rồi Cột Sấm, Lò Dầu rồi Đuốc Thiêng: phối hợp đau gấp bội.', 'Water Jar then Thunder Pillar, Oil Cauldron then Sacred Torch: combos hit far harder.'],
      ['Tháp lên cấp 4 phải chọn một trong hai nhánh.', 'At level 4 a tower takes one of two branches.'],
      ['Chúa trùm báo trước bằng vùng đỏ: né ra rồi chia nhau đạp bệ sáng.', 'Bosses warn with red zones: dodge, then split up onto the glowing plates.']],
  ],
})
