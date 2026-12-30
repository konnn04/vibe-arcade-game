import { help } from '@arcade/sdk'
export default help({
  opts: {
    map: {
      dao: ['Phố cổ Hà Nội, Sài Gòn, Hội An, ruộng bậc thang Sa Pa, vịnh Hạ Long và Miền Tây.', 'Old Hanoi, Saigon, Hoi An, the Sa Pa terraces, Ha Long Bay and the Mekong.'],
      gio: ['Kinh thành Huế, cao ốc Đà Nẵng, rừng thông Đà Lạt, tháp Chăm, buôn làng Tây Nguyên và cồn cát Mũi Né.', 'Imperial Hue, the Da Nang skyline, Da Lat pine hills, Cham towers, highland villages and the Mui Ne dunes.'],
    },
    mode: {
      solo: ['Mỗi người một phe. Bị loại là hết lượt.', 'Every player for themselves. No revives.'],
      squad: ['Cứ bốn người vào phòng theo thứ tự sẽ thành một đội. Máy bù chỗ trống.', 'Players join squads of four in room order. Bots fill empty seats.'],
      lone: ['Mỗi người chơi tự đấu với các tổ máy bốn người và những người chơi khác.', 'Face squads of up to four bots and other solo players on your own.'],
    },
    size: {
      '64': ['64 đấu thủ, bao gồm máy. Phù hợp máy chủ yếu hơn.', '64 contestants including bots. Recommended for slower hosts.'],
      '100': ['100 đấu thủ, bao gồm máy. Giao tranh dày hơn trên cùng đảo.', '100 contestants including bots. More encounters on the same island.'],
    },
    length: {
      short: ['Khoảng 6 phút, bo thu nhanh.', 'About 6 minutes with a fast-closing zone.'],
      mid: ['Khoảng 10 phút, đủ giờ lùng đồ trước khi chạy bo.', 'About 10 minutes, with time to loot before you move.'],
      long: ['Khoảng 15 phút, đi chậm, nhặt kỹ.', 'About 15 minutes for slow, careful play.'],
    },
    level: {
      easy: ['Máy phản ứng chậm, bắn kém chính xác.', 'Bots react slowly and miss more often.'],
      mid: ['Máy biết giữ khoảng cách, lấy đồ và né khí độc.', 'Bots keep their distance, loot and avoid gas.'],
      hard: ['Máy phát hiện xa và ngắm nhanh hơn.', 'Bots spot you farther away and aim faster.'],
    },
  },
  guide: [
    [['Xem trên TV', 'Watching on TV'],
      ['Tự động chọn cảnh hay, Bám người theo một đấu thủ, Tự do bay bằng W A S D, chuột xoay, Shift bay nhanh. Bấm M mở bản đồ, lăn chuột để phóng.', 'Auto picks the action, Follow sticks with one contestant, and Free lets you fly with W A S D, mouse look and Shift for speed. Press M for the map and scroll to zoom.'],
      ['Bấm tên trong danh sách để xem người đó. Ai còn sống xếp trên, rồi tới số lần hạ.', 'Click a name in the list to watch that player. Survivors come first, then the most eliminations.']],
    [['Đồ đạc', 'Gear'],
      ['Vào trận chỉ có súng lục và vài băng đạn. Hộp đạn có màu theo cỡ: vàng cho tiểu liên và súng lục, xanh lá cho súng trường, đỏ cho hoa cải, xanh dương cho súng ngắm.', 'You start with a pistol and a little ammo. Ammo boxes are colour coded: yellow for SMGs and pistols, green for rifles, red for shotguns, blue for snipers.'],
      ['Lại gần đồ hay hòm đồ thì hiện danh sách, chạm món nào lấy món đó. Lấy đồ cần chỉ lấy đạn hợp súng, thuốc, nước, giáp tốt hơn và ba lô.', 'Walk up to loot or a loot box to see a list, then tap what you want. Take what I need grabs only matching ammo, medkits, drinks, better armor and a backpack.'],
      ['Nút ba lô mở túi đồ để dùng, đổi súng hoặc vứt bớt. Túi chứa 100, nhặt ba lô được thêm 80.', 'The backpack button opens your bag to use items, swap guns or drop things. It holds 100, or 80 more with a backpack.'],
      ['Bom lửa vỡ khi chạm đất và cháy 7 giây, bỏng cả người ném. Bom khói che tầm nhìn 15 giây, máy cũng không thấy bạn, và dập được lửa.', 'Fire bombs shatter on landing and burn for 7 seconds, hurting the thrower too. Smoke blocks sight for 15 seconds, even for bots, and puts out fire.'],
      ['Hộp cứu thương mất gần 4 giây, hồi 65 máu. Nước tăng lực mất hơn 2 giây, hồi dần trong 45 giây và chạy nhanh hơn. Bắn, nhảy hoặc trúng đạn thì hỏng.', 'A medkit takes almost 4 seconds and heals 65. An energy drink takes over 2 seconds, then heals slowly for 45 seconds and speeds you up. Firing, jumping or getting hit cancels it.']],
    [['Nghiêng đầu', 'Leaning'],
      ['Giữ nút Ngắm rồi kéo sang trái hoặc phải để nghiêng đầu, buông tay vẫn nghiêng. Kéo ngược lại hoặc tắt ngắm thì đứng thẳng. Nép sau tường mà nghiêng thì chỉ ló đầu ra.', 'Hold Aim and drag left or right to lean. You stay leaning after you let go. Drag back or stop aiming to straighten up. Lean from behind a wall to show only your head.']],
    [['Cài đặt', 'Settings'],
      ['Nút bánh răng cạnh bản đồ nhỏ chỉnh kiểu, cỡ, màu hồng tâm, tốc độ xoay, ngắm bằng nghiêng máy, giữ Bắn để ngắm, tự bắn và tự nhặt đạn. Mỗi điện thoại nhớ cài đặt riêng.', 'The gear by the minimap sets the crosshair, turn speed, gyro aiming, hold-to-aim, auto-fire and ammo auto-pickup. Each phone remembers its own settings.']],
    [['Đổ bộ', 'Drop in'],
      ['Máy bay đi từ tây sang đông. Dù mở chậm giúp đáp nhanh, mở sớm để đi xa.', 'The plane flies west to east. Open late for a fast landing or early to travel farther.'],
      ['Khi sát đất, dù tự mở. Nút nhảy khi đang rơi từ mái cũng bung dù.', 'The chute opens automatically near the ground. Jump during a fall from a roof to open it.']],
    [['Xe cộ', 'Vehicles'],
      ['Xe trúng đạn sẽ bốc khói rồi cháy, máu xe tự hao dần. Hết máu thì đếm ngược 5 giây rồi nổ, kịp nhảy ra và chạy xa là sống.', 'A damaged vehicle smokes, then burns and keeps losing health. At zero it explodes after 5 seconds, so jump out and run.'],
      ['Tông xe vào đối thủ để gây sát thương. Hàng rào thì xe ủi gãy được.', 'Ram opponents to hurt them. Vehicles also smash through fences.']],
    [['Bản đồ', 'Map'],
      ['Đảo Nắng Gió: đồi cát Mũi Né trống trải, hợp súng ngắm. Hải đăng và cao ốc Đà Nẵng là chỗ cao nhất. Tháp Chăm và nhà rông có đồ bên trong.', 'Sunwind Island: the open Mui Ne dunes suit snipers. The lighthouse and Da Nang towers are the highest spots. Cham towers and the communal house hold loot.'],
      ['Đảo Mắt Bão: phía bắc có Hồ Gươm, Khuê Văn Các, Cột cờ và cầu Long Biên. Phía nam có chợ Bến Thành, nhà thờ Đức Bà, Bitexco và Landmark 81.', 'Storm Eye Island: the north has Hoan Kiem Lake, Khue Van Cac, the Flag Tower and Long Bien Bridge. The south has Ben Thanh Market, Notre-Dame, Bitexco and Landmark 81.'],
      ['Bên rìa đảo là phố cổ Hội An, ruộng bậc thang Sa Pa, vịnh Hạ Long và chợ nổi Miền Tây.', 'Around the edges are Hoi An old town, the Sa Pa rice terraces, Ha Long Bay and the Mekong floating market.'],
      ['Chạm bản đồ nhỏ để mở bản đồ lớn. Thùng tiếp tế thả dù đều đặn và có cột sáng, ai cũng thấy.', 'Tap the minimap for the full map. Supply crates parachute in regularly with a beam of light everyone can see.']],
    [['Sống sót', 'Survive'],
      ['Vòng trắng là nơi an toàn kế tiếp. Vùng đỏ báo nơi tên lửa sắp rơi. Nhà trúng tên lửa có thể sập.', 'White marks the next safe zone. Red warns of incoming missiles. Buildings may collapse on impact.'],
      ['Tiến sát vật phẩm, xe hoặc thang để thấy nút thao tác. Xe máy nhanh hơn ô tô.', 'Approach loot, a vehicle or a ladder to interact. Motorbikes are faster than cars.'],
      ['Giữ nút cứu trong 3 giây cạnh người ngã hoặc 5 giây tại trạm để hồi sinh một người đã bị loại. Mỗi trạm chỉ dùng một lần.', 'Hold for 3 seconds by a downed ally or 5 seconds at a station to redeploy an eliminated ally. Each station works once.']],
  ],
})

