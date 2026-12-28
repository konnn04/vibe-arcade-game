/** Bản đồ các màn. Ký tự: # tường, W cửa sổ, D cửa đi, . nền nhà, 1-9 phòng, a-i phòng trên gác, + sàn gác, < > ^ v dốc đi lên theo hướng đó,
 *  , sân, - rào thấp, T thùng xe, C đầu xe, ~ nước sâu, : nước ngập, = đường xe chạy, E thang tời, P chỗ xuất phát. */
export type Theme = 'pho' | 'ngap' | 'tapthe' | 'cho' | 'song' | 'doi' | 'ma' | 'tet'
export interface Stage {
  name: string; tip: string; map: string[]; rooms: Record<string, string>
  /** Đồ thêm khi từ 5 người trở lên. */ extra?: Record<string, string>
  cur?: [number, number]; wave?: number; wind?: number; bikes?: number; ghost?: number; crack?: number
  /** Xe tải lăn bánh, biên độ mét. */ roll?: number
  lift?: boolean; goals: [string, string, string]; boss?: boolean
}
export const WORLDS: { name: string; theme: Theme; music: string }[] = [
  { name: 'Nhà Ống Phố Cổ', theme: 'pho', music: 'happy' }, { name: 'Hẻm Ngập', theme: 'ngap', music: 'funk' }, { name: 'Chung Cư Tập Thể', theme: 'tapthe', music: 'works' },
  { name: 'Chợ Đêm', theme: 'cho', music: 'arcade' }, { name: 'Miệt Sông Nước', theme: 'song', music: 'garden' }, { name: 'Đồi Gió Hú', theme: 'doi', music: 'happy1' },
  { name: 'Biệt Thự Ma', theme: 'ma', music: 'horror' }, { name: 'Chạy Tết', theme: 'tet', music: 'race' },
]
const join = (house: string, yard: string[]) => house.split('|').map((r, i) => r + yard[i])
/** Sân trước và xe tải, ghép vào bên phải mỗi căn nhà. */
const YARD = [',,,,,,,,', ',,,,,,,,', ',,,,,,,,', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,,,,,,,', ',,,P,P,,', ',,P,P,P,', ',,,P,P,,', ',,,,,,,,']
const wet = (c: string) => YARD.map((r) => r.replace(/^,,/, c + c))
const ROAD = YARD.map((r) => '=' + r.slice(1).replace(/^,/, '='))
const RIVER = YARD.map((r, i) => (i >= 6 && i <= 10 ? ',,' + r.slice(2) : '~~' + r.slice(2)))
const CANAL = YARD.map((r, i) => (i >= 6 && i <= 9 ? ',,' + r.slice(2) : '~~' + r.slice(2)))
const MOVING = [',,,,,,,,', ',,,,,,,,', ',,,,,,,,', ',,,,,,,,', ',,TTTTT,', ',,TTTTT,', ',,TTTTT,', ',,TTTTT,', ',,,,,,,,', ',,,P,P,,', ',,P,P,P,', ',,,P,P,,', ',,,,,,,,']
/** Đường băng đồng cho chòi và cổng làng. */
const FIELD = [',,,,,,,,', ',,,,,,,,', ',TTTTTTC', ',TTTTTTC', ',TTTTTTC', ',TTTTTTC', ',TTTTTTC', ',TTTTTTC', ',TTTTTTC', ',,,P,P,,', ',,P,P,P,', ',,,P,P,,', ',,,,,,,,']

const H = {
  studio: '#############|#11111#22222#|#11111#22222#|W11111#22222W|#11111#22222#|#11111#22222#|#11111D22222#|###DD####DD##|#...........D|#...........D|#...........#|#...........#|#############',
  tube: '#############|#1111#222222#|#1111#222222W|#1111D222222#|#1111#222222#|##D######DD##|#...........D|#...........D|##D######DD##|#3333#444444#|#3333#444444W|#3333#444444#|#############',
  piano: '#############|#11111111111#|#11111111111W|#11111111111#|#11111111111#|#####DD######|#222#..#3333#|#222D..D3333#|#222#..#3333W|#222#..DD###W|#222#.......D|#222#.......D|#############',
  alley: '#############|#1111#222222#|#1111#222222W|#1111D222222#|#1111#222222#|##DD####DD###|::::::::::::D|::::::::::::D|##DD####DD###|#3333#444444#|#3333D444444#|#3333#444444#|#############',
  soaked: '#############|#11111:22222#|#11111:22222W|#11111D22222#|#11111:22222#|###DD#####D##|#:::::::::::D|#:::::::::::D|#:::::::::::D|###DD####DD##|#3333:::4444#|#3333:::4444#|#############',
  plank: '#############|#11111#22222#|#11111#22222#|#11111D22222#|##DD######DD#|~~..~~~~~~..~|~~..~~~~~~..~|~~.........,,|~~.........,,|##DD#~~~##..#|#3333#~~#44.#|#3333#~~#444#|#########444#',
  upstairs: '#############|#aaaaa#bbbbb#|#aaaaauubbbbW|#aaaaa#bbbbb#|##uu#####uu##|#+++++++++++#|#+++++++++++#|#^^#######^^#|#^^#33333#^^#|#..D33333D..D|#..#33333#..D|#..#33333#..#|#############',
  lift: '#############|#aaaaa#bbbbb#|#aaaaauubbbbW|#aaaaa#bbbbb#|##uu#####uu##|#++++++++EE##|#++++++++EE##|#^^######..##|#^^#3333#..##|#..D3333D...D|#..#3333#...D|#..#3333#...#|#############',
  tower: '#############|#aaaaaauubbb#|#aaaaaa##bbb#|#aaaaaa##bbbW|#aaaaaauubbb#|#+++#####+++#|#+++++++++EE.|#^^######+EE.|#^^#333#..EE.|#^^#333D.....|#...D33D....D|#...#33#....D|#############',
  stall: '#############|#1111,,22222#|#1111,,22222#|#1111,,22222#|##DD#,,##DD##|,,,,,,,,,,,,,|,,,,,,,,,,,,,|,,,,,,,,,,,,,|,,,,,,,,,,,,,|##DD##,,#DD##|#3333#,,#444#|#3333#,,#444#|#############',
  cross: '#########,,,,|#1111111#,,,,|#1111111D==,,|#1111111#==,,|#1111111#==,,|#####DD##==,,|#22222..D==,,|#22222..D==,,|#22222..#==,,|####DD###==,,|#33333333==,,|#33333333==,,|#########==,,',
  shop: '#############|#1111#2222#3#|#1111D2222D3W|#1111#2222#3#|##DD###DD#DD#|#...........D|#...........D|#...........#|##DD###DD#DD#|#4444#5555#6#|#4444#5555#6#|#4444D5555D6#|#############',
  chase: '#############|#11111#22222#|#11111#22222#|#11111D22222#|##DD#####DD##|#...........D|#...........D|#...........D|##DD#####DD##|#33333#44444#|#33333#44444#|#33333D44444#|#############',
  boat: '~~~~~~~~~~~~~|~##########~~|~#11111#222#~|~W11111D222#~|~#11111#222#~|~###DD###DD#~|~,,,,,,,,,,,,|~,,,,,,,,,,,,|~###DD###DD#~|~#3333#4444#~|~#3333D4444W~|~##########~~|~~~~~~~~~~~~~',
  bridges: '~~~~~~~~~~~~~|~#####~~####~|~#111#~~#22#~|~#111D,,D22#~|~#111#~~#22#~|~##DD#~~#DD#~|~~,,~~~~~,,~~|~~,,,,,,,,,,,|~~,,~~~~~,,,,|~#DD##~~#DD#~|~#3333,,4444~|~#3333~~4444~|~~~~~~~~~~~~~',
  barn: '-------------|-1111111----,|-1111111,,,,,|-1111111,,,,,|-11111,,,,,,,|---,,,,,--,,,|,,,,,,,,,,,,,|,,,,,,,,,,,,,|--,,,----,,,,|-222222-,,,,,|-222222,,,,,,|-222222-,,,,,|--------,,,,,',
  field: ',,,,,,,,,,,,,|,11111,,,,,,,|,11111,,,,--,|,11111,,,,,,,|,11111,,,,,,,|,,,,,,,,,,,,,|,,,,,,,,,,,,,|,,--,,,,,,,,,|,,,,,,,,,,,,,|,222222,,,--,|,222222,,,,,,|,222222,,,,,,|,,,,,,,,,,,,,',
  villa: '#############|#1111#222222#|#1111#222222#|#1111DD22222W|#1111#222222#|###DD###DD###|#555........D|#555#..#....D|###########DD|#3333#444444#|#3333DD44444W|#3333#444444#|#############',
  crypt: '#############|#111#22222#3#|W111D22222D3W|#111#22222#3#|##DD##DD##DD#|#...........#|#..######...D|#...........D|##DD##DD##DD#|#444#55555#6#|W444D55555D6W|#444#55555#6#|#############',
  attic: '#############|#aaaaaa#1111#|#aaaaaaD1111W|#aaaaaa#1111#|#++++++#1111#|#<<###D##DD##|#<<#........D|#<<#........D|#...#DD##DD##|#...#222#333#|#...#222#333W|#...D222D333#|#############',
  tethouse: '#############|#111111#2222#|#111111D2222W|#111111#2222#|###DD######DD|#...........D|#...........D|#...........D|##DD####DD###|#3333#444444#|#3333D444444W|#3333#444444#|#############',
  market: '#############|#11,,22,,333#|#11,,22,,333#|#11,,22,,333#|#DD,,DD,,DD##|,,,,,,,,,,,,,|,,,,,,,,,,,,,|,,,,,,,,,,,,,|#DD,,DD,,DD##|#44,,55,,666#|#44,,55,,666#|#44,,55,,666#|#############',
  temple: ',,,,,,,,,,,,,|,#########,,,|,#1111111#,,,|,#1111111DD,,|,#1111111DD,,|,#1111111#,,,|,####DD###,,,|,,,,,,,,,,,,,|,--,,,,,--,,,|,222222,,,,,,|,222222,,,,,,|,222222,,,,,,|,,,,,,,,,,,,,',
}
const S = (name: string, tip: string, map: string[], rooms: Record<string, string>, goals: Stage['goals'], o: Partial<Stage> = {}): Stage => ({ name, tip, map, rooms, goals, ...o })
export const STAGES: Stage[] = [
  // 1. Nhà ống
  S('Phòng trọ đầu đời', 'Đứng sát món đồ rồi bấm Cầm, khiêng ra thùng xe', join(H.studio, YARD), { 1: 'box*3 stool*2 fan mat', 2: 'tv chair cooker table' }, ['whole', 'nowin', 'throw'], { extra: { 1: 'box*2 books', 2: 'chair rice' } }),
  S('Ba gian một hẻm', 'Món dài và cao thì bấm Lật để chui qua cửa', join(H.tube, YARD), { 1: 'sofa fan', 2: 'wardrobe table', 3: 'washer box*2', 4: 'bicycle books mirror' }, ['whole', 'glass', 'nodrag'], { extra: { 1: 'box*2', 2: 'chair*2', 3: 'cooker rice' } }),
  S('Đàn piano của cụ Bảy', 'Cây đàn cần bốn người, đi thật khéo qua hành lang', join(H.piano, YARD), { 1: 'piano painting censer', 2: 'bed', 3: 'sofa vase' }, ['whole', 'nowin', 'nodrag'], { extra: { 1: 'zither chair', 3: 'fan dishes' }, boss: true }),
  // 2. Hẻm ngập
  S('Mưa đầu mùa', 'Nước ngập làm hỏng đồ điện nếu kéo lê, hãy nhấc bổng', join(H.alley, wet(':')), { 1: 'tv fan box*2', 2: 'mattress stool*2', 3: 'fridge cooker', 4: 'chicken jar books' }, ['whole', 'pets', 'nodrag'], { cur: [0, 0.35], extra: { 1: 'box*2', 2: 'chair*2', 4: 'icebox' } }),
  S('Cầu ván qua kênh', 'Rơi xuống kênh thì đồ quay về chỗ cũ, người bơi vào bờ', join(H.plank, CANAL), { 1: 'pig box*2', 2: 'aquarium speaker', 3: 'washer mat', 4: 'dog rice' }, ['pets', 'dry', 'whole'], { extra: { 1: 'box books', 2: 'stool*2', 3: 'melon*2' } }),
  S('Rước bàn thờ qua hẻm ngập', 'Bàn thờ phải đi thật chậm, nước xiết đẩy lệch đó', join(H.soaked, wet(':')), { 1: 'altar censer painting', 2: 'jar vase', 3: 'bed', 4: 'tank zither' }, ['whole', 'nospill', 'glass'], { cur: [0.2, 0.6], extra: { 1: 'dishes chair', 2: 'birdcage', 3: 'box*3' }, boss: true }),
  // 3. Chung cư
  S('Cầu thang khu B', 'Lên xuống cầu thang: cẩn thận kẻo đồ trượt khỏi mép', join(H.upstairs, YARD), { 1: 'sofa tv table', 2: 'box*2 fan', 3: 'washer sewing jar' }, ['whole', 'gift', 'nodrag'], { extra: { 1: 'chair*2 books', 3: 'mortar' } }),
  S('Thang tời kêu kẽo kẹt', 'Đặt đồ lên bàn tời, tời tự chạy lên xuống', join(H.lift, YARD), { 1: 'wardrobe fan', 2: 'bed box*2', 3: 'bicycle mortar dishes' }, ['whole', 'nowin', 'gift'], { lift: true, extra: { 1: 'books*2', 2: 'chair*2', 3: 'icebox' } }),
  S('Két sắt tầng ba', 'Két nặng trịch, đồng hồ cao quá cửa phải ngả ra', join(H.tower, YARD), { 1: 'safe clock painting', 2: 'mattress vase', 3: 'piano' }, ['whole', 'glass', 'nodrag'], { lift: true, extra: { 1: 'statue books', 2: 'tv fan' }, boss: true }),
  // 4. Chợ đêm
  S('Dọn sạp chè', 'Xe máy phóng qua chợ, đèn báo trước thì đứng lại', join(H.stall, ROAD), { 1: 'trays stool*3 dishes', 2: 'icebox ice cooker', 3: 'speaker table', 4: 'melon*3 rice' }, ['safe', 'whole', 'throw'], { bikes: 4.5, extra: { 1: 'stool*2 chair', 3: 'box*3', 4: 'jar' } }),
  S('Qua đường giờ tan tầm', 'Đợi dòng xe ngớt rồi hãy băng qua', join(H.cross, YARD), { 1: 'fridge tv box', 2: 'sofa mirror', 3: 'moto aquarium' }, ['safe', 'whole', 'nowin'], { bikes: 2.6, extra: { 1: 'box*2 fan', 2: 'birdcage books', 3: 'rice*2' } }),
  S('Đuổi theo xe tải', 'Bác tài quên kéo phanh, xe cứ lăn tới lăn lui', join(H.chase, MOVING), { 1: 'box*3 tv', 2: 'table chair*2', 3: 'washer rice', 4: 'dog speaker jar' }, ['clean', 'pets', 'throw'], { roll: 2, bikes: 7, extra: { 1: 'books*2', 2: 'stool*2', 3: 'mattress' }, boss: true }),
  // 5. Sông nước
  S('Nhà bè chú Năm', 'Sóng lắc thì đồ trượt, giữ chặt và đừng đứng sát mép', join(H.boat, RIVER), { 1: 'mattress table jar', 2: 'chicken chicken rice', 3: 'fan cooker icebox', 4: 'bicycle melon*2' }, ['pets', 'dry', 'whole'], { wave: 2.2, extra: { 1: 'stool*3', 3: 'box*2' } }),
  S('Bến sông mùa nước nổi', 'Cầu ván hẹp, món dài thì đi dọc theo cầu', join(H.bridges, RIVER), { 1: 'wardrobe zither', 2: 'sewing vase', 3: 'ladder pole mat', 4: 'fridge tv' }, ['dry', 'whole', 'gift'], { wave: 1.8, extra: { 1: 'box*2', 3: 'books*2', 4: 'speaker' } }),
  S('Đàn heo lên ghe', 'Heo chạy tán loạn, lùa vào thùng xe cho đủ', join(H.boat, RIVER), { 1: 'pig pig pig', 2: 'tank', 3: 'pig rice rice', 4: 'mortar jar' }, ['pets', 'dry', 'nospill'], { wave: 3, extra: { 1: 'pig dog', 3: 'chicken*2' }, boss: true }),
  // 6. Đồi gió
  S('Trại gà trên đồi', 'Gió giật thổi bay đồ nhẹ, đặt đồ sau rào cho chắc', join(H.barn, YARD), { 1: 'chicken*4 rice jar', 2: 'table ladder mattress dog' }, ['pets', 'clean', 'throw'], { wind: 4, extra: { 1: 'chicken*2 box*2', 2: 'pig' } }),
  S('Nhà gỗ sườn đồi', 'Canh lúc lặng gió hãy bê tấm gương', join(H.field, YARD), { 1: 'bed mirror painting wardrobe', 2: 'sofa lsofa box*2 bonsai' }, ['whole', 'clean', 'nodrag'], { wind: 5, extra: { 1: 'chair*3', 2: 'fan mat books' } }),
  S('Khiêng cả cái chòi', 'Cả đội quây quanh cái chòi mà khiêng băng đồng', join(H.field, FIELD), { 1: 'hut', 2: 'jar chicken chicken ladder' }, ['pets', 'nodrag', 'clean'], { wind: 4.5, extra: { 1: 'box*3', 2: 'mortar pig' }, boss: true }),
  // 7. Biệt thự ma
  S('Đêm đầu ở biệt thự', 'Đồ bị ma nhập sẽ tự nhảy, bấm Đập cho nó tỉnh', join(H.villa, YARD), { 1: 'mirror clock', 2: 'table chair*3 painting', 3: 'bed cat', 4: 'statue vase', 5: 'box books' }, ['whole', 'pets', 'nowin'], { ghost: 7, extra: { 2: 'censer', 3: 'box*2', 4: 'dishes fan' } }),
  S('Gác xép cót két', 'Ma thích trêu đồ trên gác, khiêng xuống cho lẹ', join(H.attic, YARD), { 1: 'mirror sewing zither', 2: 'piano', 3: 'wardrobe cat', 4: 'vase birdcage' }, ['whole', 'glass', 'gift'], { ghost: 6, extra: { 1: 'books*2', 2: 'chair*2', 3: 'box*2' } }),
  S('Đồng hồ điểm mười hai giờ', 'Tượng, đồng hồ và cái két: ma không muốn dọn đi đâu', join(H.crypt, YARD), { 1: 'statue censer', 2: 'clock piano', 3: 'vase', 4: 'safe', 5: 'bed mirror', 6: 'cat painting' }, ['whole', 'pets', 'nodrag'], { ghost: 4.5, extra: { 2: 'chair*2 dishes', 5: 'lsofa' }, boss: true }),
  // 8. Tết
  S('Hai mươi ba tháng Chạp', 'Tết tới nơi rồi, pháo nổ đùng đoàng, giữ chậu mai cho kỹ', join(H.tethouse, ROAD), { 1: 'mai sofa tv', 2: 'cakepot rice', 3: 'kumquat speaker', 4: 'table dishes melon*2' }, ['whole', 'safe', 'nospill'], { crack: 6, bikes: 5, extra: { 1: 'chair*3', 3: 'chicken*2', 4: 'stool*3' } }),
  S('Chợ hoa giao thừa', 'Mai quất đầy chợ, xe đông, pháo nổ', join(H.market, ROAD), { 1: 'mai', 2: 'kumquat', 3: 'kumquat melon*2', 4: 'mai', 5: 'cakepot vase', 6: 'bonsai birdcage' }, ['whole', 'safe', 'throw'], { crack: 5, bikes: 3.5, extra: { 1: 'box*2', 2: 'rice*2', 5: 'dishes' } }),
  S('Rước cổng làng', 'Cổng dài hơn hai người nằm: đi dọc qua cửa đình', join(H.temple, FIELD), { 1: 'gate', 2: 'altar censer mai statue' }, ['whole', 'nodrag', 'clean'], { crack: 8, extra: { 1: 'painting zither', 2: 'kumquat*2 cakepot' }, boss: true }),
]
/** Thi dọn nhà: nửa trái, nửa phải là bản lật gương. */
const HALF = (s: string) => s.split('|')
export const DUELS: { name: string; half: string[]; rooms: Record<string, string>; bikes?: number; wind?: number }[] = [
  { name: 'Hai nhà chung vách', half: HALF('#########,,,,|#1111111#,,,,|#1111111W,,,,|#1111111#TTTT|###DD####TTTT|#...........T|#.....,,,,TTT|#.....,,,TTTT|###DD####TTTT|#2222222#,,,,|#2222222DP,P,|#2222222#,P,P|#########,,,,'), rooms: { 1: 'sofa tv box*3 chicken', 2: 'table washer fan jar stool*2' } },
  { name: 'Xóm trên xóm dưới', half: HALF('#############|#11111#2222,,|#11111D2222,,|#11111#2222,,|##DD####DD#,,|,,,,,,,,TTTTT|,,,,,,,,TTTTT|,,,,,,,,TTTTT|##DD####DD#,,|#33333#4444,,|#33333D4444,,|#33333#4444PP|##########,,,'), rooms: { 1: 'wardrobe box*2 cooker', 2: 'mattress pig', 3: 'fridge books mirror', 4: 'sewing speaker melon' }, bikes: 6 },
  { name: 'Đồi bên này bên kia', half: HALF(',,,,,,,,,,,,,|,11111,,,,,,,|,11111,,TTTTT|,11111,,TTTTT|,,,,,,,,TTTTT|,,--,,,,TTTTT|,,,,,,,,TTTTT|,,,,,,,,,,,,,|,,,,,--,,,,,,|,222222,,PPPP|,222222,,,,,,|,222222,,,,,,|,,,,,,,,,,,,,'), rooms: { 1: 'piano vase box*2 chair', 2: 'bed tank dog birdcage rice' }, wind: 4 },
]
export const MINIS = [
  { name: 'Ném thùng vào xe', tip: 'Đứng sau rào, giữ Ném rồi thả cho thùng bay vào thùng xe', time: 60, map: join('#############|#...........#|#.1111......-|#.1111......-|#.1111......-|#.1111......-|#.1111......-|#.1111......-|#.1111......-|#.1111......-|#...........#|#...........#|#############', YARD), rooms: { 1: 'box*8 books*4 stool*4' }, refill: true },
  { name: 'Lùa heo gà', tip: 'Bắt heo, gà, mèo bỏ lên xe, càng nhiều càng tốt', time: 60, map: join(H.barn, YARD), rooms: { 1: 'chicken*4 pig cat', 2: 'pig dog chicken*3 cat' }, refill: true },
  { name: 'Chạy đá giữa trưa', tip: 'Đá tan dần dưới nắng, đưa lên xe cho nhanh', time: 75, map: join(H.field, YARD), rooms: { 1: 'ice*4 icebox', 2: 'ice*4 icebox' }, refill: true },
  { name: 'Đập kính giải toả', tip: 'Nhà sắp phá, đập hết cửa kính trong ba mươi giây', time: 30, map: join('#############|W..W..W..W..#|#.111#..#...#|W.111W..W...W|#...##..##..#|W..W......W.W|#...........#|W..W......W.W|#...##..##..#|W.111W..W...W|#.111#..#...#|W..W..W..W..#|#############', YARD), rooms: { 1: 'vase*4 dishes*4' }, refill: false },
]
export const GOALS: Record<string, string> = { whole: 'Không món nào sứt mẻ', glass: 'Đập vỡ hết cửa kính', nowin: 'Không làm vỡ cửa kính nào', nodrag: 'Không kéo lê món nặng', pets: 'Chở đủ cả thú cưng', safe: 'Không ai bị tông, bị pháo', dry: 'Không ai và không món nào rơi xuống nước', nospill: 'Không làm đổ nước', clean: 'Không món nào rơi khỏi xe', throw: 'Ném trúng thùng xe hai món', gift: 'Tìm và chở hũ vàng giấu kỹ' }
/** Đồ nghề: đổi chút sức này lấy chút kia. tier: số bậc tủ đồ cần mở. */
export const GEAR = [
  { id: 'none', name: 'Tay không', tip: 'Không hơn không kém', str: 1, spd: 1, thr: 1, reach: 0.75, tier: 0 },
  { id: 'gloves', name: 'Găng tay bám', tip: 'Khoẻ hơn, ném yếu hơn', str: 1.3, spd: 1, thr: 0.75, reach: 0.75, tier: 0 },
  { id: 'sandals', name: 'Dép tổ ong', tip: 'Chạy nhanh hơn, khiêng yếu hơn', str: 0.85, spd: 1.22, thr: 1, reach: 0.75, tier: 0 },
  { id: 'rope', name: 'Dây đai vải', tip: 'Cầm được từ xa, ném yếu hơn', str: 1.05, spd: 0.96, thr: 0.8, reach: 1.45, tier: 1 },
  { id: 'belt', name: 'Đai lưng võ sư', tip: 'Ném rất xa, đi chậm hơn', str: 1.1, spd: 0.9, thr: 1.45, reach: 0.75, tier: 1 },
  { id: 'hat', name: 'Nón lá nghĩa tình', tip: 'Đồ bạn cầm ít sứt hơn, đi chậm hơn', str: 1, spd: 0.9, thr: 1, reach: 0.75, tier: 2 },
  { id: 'helmet', name: 'Nón bảo hộ', tip: 'Không bị choáng, khiêng và chạy kém chút', str: 0.92, spd: 0.94, thr: 1, reach: 0.75, tier: 2 },
  { id: 'trolley', name: 'Xe đẩy hàng', tip: 'Một mình kéo đồ nặng khoẻ gấp rưỡi, không ném được', str: 1.6, spd: 0.85, thr: 0, reach: 0.75, tier: 3 },
]
/** Số sao cần để mở mỗi bậc tủ đồ. */
export const TIERS = [0, 8, 22, 40]
export const worldOf = (i: number) => Math.floor(i / 3)
/** Thành tích báo cuối màn. */
export const BADGES: Record<string, string> = { piano: 'Đàn còn nguyên tiếng', whole: 'Không một vết xước', zoo: 'Người chăn heo giỏi', toss: 'Ném đôi ăn ý', gold: 'Nhanh như chớp', triple: 'Làm trọn thử thách', glass: 'Tan hoang cửa kính', hut: 'Khiêng cả cơ ngơi', gift: 'Tìm ra hũ vàng' }
