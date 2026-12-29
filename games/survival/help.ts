import { help } from '@arcade/sdk'
export default help({
  opts: {
    mode: {
      solo: ['Mỗi người một phe. Bị loại là hết lượt.', 'Every player for themselves. No revives.'],
      squad: ['Cứ bốn người vào phòng theo thứ tự sẽ thành một đội. Máy bù chỗ trống.', 'Players join squads of four in room order. Bots fill empty seats.'],
      lone: ['Mỗi người chơi tự đấu với các tổ máy bốn người và những người chơi khác.', 'Face squads of up to four bots and other solo players on your own.'],
    },
    size: {
      '64': ['64 đấu thủ, bao gồm máy. Phù hợp máy chủ yếu hơn.', '64 contestants including bots. Recommended for slower hosts.'],
      '100': ['100 đấu thủ, bao gồm máy. Giao tranh dày hơn trên cùng đảo.', '100 contestants including bots. More encounters on the same island.'],
    },
    level: {
      easy: ['Máy phản ứng chậm, bắn kém chính xác.', 'Bots react slowly and miss more often.'],
      mid: ['Máy biết giữ khoảng cách, lấy đồ và né khí độc.', 'Bots keep their distance, loot and avoid gas.'],
      hard: ['Máy phát hiện xa và ngắm nhanh hơn.', 'Bots spot you farther away and aim faster.'],
    },
  },
  guide: [
    [['Đổ bộ', 'Drop in'],
      ['Máy bay đi từ tây sang đông. Dù mở chậm giúp đáp nhanh, mở sớm để đi xa.', 'The plane flies west to east. Open late for a fast landing or early to travel farther.'],
      ['Khi sát đất, dù tự mở. Nút nhảy khi đang rơi từ mái cũng bung dù.', 'The chute opens automatically near the ground. Jump during a fall from a roof to open it.']],
    [['Bản đồ', 'Map'],
      ['Phía bắc có Hồ Gươm, Khuê Văn Các, Cột cờ và cầu Long Biên. Phía nam có chợ Bến Thành, nhà thờ Đức Bà, Bitexco và Landmark 81.', 'The north has Hoan Kiem Lake, Khue Van Cac, the Flag Tower and Long Bien Bridge. The south has Ben Thanh Market, Notre-Dame, Bitexco and Landmark 81.'],
      ['Bên rìa đảo là phố cổ Hội An, ruộng bậc thang Sa Pa, vịnh Hạ Long và chợ nổi Miền Tây.', 'Around the edges are Hoi An old town, the Sa Pa rice terraces, Ha Long Bay and the Mekong floating market.'],
      ['Chạm bản đồ nhỏ để mở bản đồ lớn. Thùng tiếp tế thả dù đều đặn và có cột sáng, ai cũng thấy.', 'Tap the minimap for the full map. Supply crates parachute in regularly with a beam of light everyone can see.']],
    [['Sống sót', 'Survive'],
      ['Vòng trắng là nơi an toàn kế tiếp. Vùng đỏ báo nơi tên lửa sắp rơi. Nhà trúng tên lửa có thể sập.', 'White marks the next safe zone. Red warns of incoming missiles. Buildings may collapse on impact.'],
      ['Tiến sát vật phẩm, xe hoặc thang để thấy nút thao tác. Xe máy nhanh hơn ô tô.', 'Approach loot, a vehicle or a ladder to interact. Motorbikes are faster than cars.'],
      ['Giữ nút cứu trong 3 giây cạnh người ngã hoặc 5 giây tại trạm để hồi sinh một người đã bị loại. Mỗi trạm chỉ dùng một lần.', 'Hold for 3 seconds by a downed ally or 5 seconds at a station to redeploy an eliminated ally. Each station works once.']],
  ],
})

