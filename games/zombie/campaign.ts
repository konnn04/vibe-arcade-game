import { msg, type Options, type Text } from '@arcade/sdk'

export type Prop = 'gen' | 'radio' | 'truck' | 'boat' | 'heli' | 'seal' | 'core' | 'barn'
export type Item = 'can' | 'med' | 'key' | 'part'
export type Sky = 'night' | 'dawn' | 'blood' | 'storm'
/** Chiêu của trùm: lao tới, phun loạt axit, gọi bầy. */
export type Move = 'charge' | 'volley' | 'summon'
export type Stage = { t: string } & (
  | { k: 'waves'; n: number }
  | { k: 'hold'; at: [number, number]; sec: number }
  | { k: 'fetch'; item: Item; items: [number, number][] }
  | { k: 'defend'; prop: number; sec: number }
  | { k: 'reach'; at: [number, number] }
  | { k: 'boss'; moves: Move[] }
)
export interface Mission { ch: number; name: string; story: string; map: string; sky: Sky; lv: number; gun: 'pistol' | 'smg' | 'shotgun' | 'rifle'; start: [number, number]; props: { k: Prop; x: number; z: number }[]; stages: Stage[] }

export const CHAPTERS = ['Thị trấn mất điện', 'Nông trại im lặng', 'Bến cảng', 'Nguồn dịch']
/** Bề ngang, bề sâu, chiều cao phần cứng của đồ nhiệm vụ. */
export const PROP: Record<Prop, [number, number, number]> = { gen: [2, 1.4, 1.5], radio: [1.6, 1.6, 5], truck: [2.6, 6, 2.6], boat: [3, 7, 1.8], heli: [2.4, 5, 2.4], seal: [1.4, 1.4, 1.8], core: [2.6, 2.6, 4], barn: [1.2, 1.2, 1.6] }

export const MISSIONS: Mission[] = [
  {
    ch: 0, name: 'Đêm đầu tiên', map: 'town', sky: 'night', lv: 1, gun: 'pistol', start: [0, 6], props: [{ k: 'gen', x: 0, z: -4.5 }],
    story: 'Cả thị trấn vừa mất điện. Ngoài đường có tiếng bước chân, nhưng không phải của người.',
    stages: [{ k: 'waves', n: 2, t: 'Sống sót qua đợt đầu' }, { k: 'fetch', item: 'can', items: [[-14, -14], [14, 14], [-14, 15]], t: 'Tìm xăng cho máy phát điện' }, { k: 'hold', at: [0, -4.5], sec: 30, t: 'Đứng cạnh máy phát để khởi động' }],
  },
  {
    ch: 0, name: 'Trạm xá', map: 'town', sky: 'storm', lv: 2, gun: 'pistol', start: [12, 6], props: [{ k: 'truck', x: -6, z: 1 }],
    story: 'Đèn đã sáng. Loa trạm xá báo còn thuốc rải rác quanh phố và một xe cứu thương nổ máy được.',
    stages: [{ k: 'fetch', item: 'med', items: [[15, -15], [-14, -15], [-15, 14], [8, 20]], t: 'Gom thuốc quanh thị trấn' }, { k: 'defend', prop: 0, sec: 55, t: 'Bảo vệ xe cứu thương' }, { k: 'waves', n: 1, t: 'Dọn đường cho xe chạy' }],
  },
  {
    ch: 0, name: 'Cổng nghĩa trang', map: 'grave', sky: 'night', lv: 3, gun: 'smg', start: [0, 27], props: [],
    story: 'Đường ra khỏi thị trấn đi xuyên nghĩa trang. Có thứ gì rất lớn vừa chui lên khỏi mặt đất.',
    stages: [{ k: 'reach', at: [16, 5], t: 'Băng qua hàng mộ phía đông' }, { k: 'waves', n: 2, t: 'Cầm cự giữa nghĩa trang' }, { k: 'boss', moves: ['charge'], t: 'Hạ Kẻ Đào Mộ' }],
  },
  {
    ch: 1, name: 'Cánh đồng khô', map: 'farm', sky: 'dawn', lv: 4, gun: 'smg', start: [0, 20], props: [{ k: 'radio', x: 13, z: 4 }],
    story: 'Nông trại có cột phát thanh cũ. Sửa được nó thì có thể gọi người còn sống.',
    stages: [{ k: 'fetch', item: 'part', items: [[-20, -10], [22, -14], [-12, 24], [24, 20]], t: 'Tìm linh kiện radio' }, { k: 'hold', at: [13, 4], sec: 40, t: 'Giữ cột phát thanh khi dò sóng' }, { k: 'waves', n: 2, t: 'Chúng nghe thấy tín hiệu rồi' }],
  },
  {
    ch: 1, name: 'Giữ kho thóc', map: 'farm', sky: 'night', lv: 5, gun: 'shotgun', start: [0, 0], props: [{ k: 'truck', x: 0, z: 5 }],
    story: 'Có người trả lời: một gia đình đang trốn trong xe tải giữa sân. Đêm nay phải giữ được họ.',
    stages: [{ k: 'waves', n: 1, t: 'Quét sạch sân trước' }, { k: 'defend', prop: 0, sec: 80, t: 'Bảo vệ gia đình trong xe tải' }, { k: 'fetch', item: 'can', items: [[-22, -14], [22, -22], [22, 14]], t: 'Đổ đầy bình xăng xe tải' }, { k: 'reach', at: [0, 27], t: 'Rút theo xe ra cổng nam' }],
  },
  {
    ch: 1, name: 'Ba hầm mộ', map: 'grave', sky: 'blood', lv: 6, gun: 'smg', start: [0, 27], props: [{ k: 'seal', x: -15.5, z: 0 }, { k: 'seal', x: 15.5, z: 10 }, { k: 'seal', x: 5, z: -20 }],
    story: 'Chúng bò lên từ ba hầm mộ. Bịt cả ba lại, rồi đối mặt với thứ đẻ ra chúng.',
    stages: [{ k: 'hold', at: [-15.5, 0], sec: 24, t: 'Bịt hầm phía tây' }, { k: 'hold', at: [15.5, 10], sec: 24, t: 'Bịt hầm phía đông' }, { k: 'hold', at: [5, -20], sec: 28, t: 'Bịt hầm phía bắc' }, { k: 'boss', moves: ['volley'], t: 'Hạ Mẹ Axit' }],
  },
  {
    ch: 2, name: 'Cầu gãy', map: 'bridge', sky: 'storm', lv: 7, gun: 'rifle', start: [0, 27], props: [{ k: 'gen', x: 0, z: 2 }],
    story: 'Bến cảng ở bên kia sông. Cây cầu dài đầy xe bỏ lại, và chỉ có một đường đi.',
    stages: [{ k: 'reach', at: [0, 10], t: 'Vượt đoạn cầu đầu' }, { k: 'hold', at: [0, 2], sec: 38, t: 'Khởi động tời nâng nhịp cầu' }, { k: 'waves', n: 1, t: 'Chặn bầy đuổi theo' }, { k: 'reach', at: [0, -26], t: 'Chạy sang bờ bên kia' }],
  },
  {
    ch: 2, name: 'Mê cung container', map: 'harbor', sky: 'night', lv: 8, gun: 'smg', start: [0, 0], props: [{ k: 'boat', x: 0, z: -24 }],
    story: 'Còn một chiếc tàu nhỏ nguyên vẹn. Chìa khoá và phụ tùng nằm đâu đó giữa các dãy container.',
    stages: [{ k: 'fetch', item: 'key', items: [[-26, 0], [26, 0], [-12, 26], [12, 26], [0, 13]], t: 'Tìm chìa khoá và phụ tùng' }, { k: 'defend', prop: 0, sec: 85, t: 'Bảo vệ tàu khi nổ máy' }],
  },
  {
    ch: 2, name: 'Thuỷ triều đen', map: 'harbor', sky: 'blood', lv: 9, gun: 'shotgun', start: [0, 0], props: [],
    story: 'Tàu chưa kịp rời bến thì nước đen tràn lên. Thứ gì đó đang gọi cả bầy từ dưới biển.',
    stages: [{ k: 'waves', n: 3, t: 'Chặn ba đợt từ biển vào' }, { k: 'boss', moves: ['summon', 'charge'], t: 'Hạ Kẻ Gọi Bầy' }],
  },
  {
    ch: 3, name: 'Phòng thí nghiệm', map: 'lab', sky: 'night', lv: 10, gun: 'smg', start: [0, 27], props: [{ k: 'gen', x: 0, z: 0 }],
    story: 'Bên kia vịnh là nơi mọi chuyện bắt đầu. Cửa chính khoá bằng bốn thẻ từ.',
    stages: [{ k: 'fetch', item: 'key', items: [[-22, 22], [22, 22], [-22, -4], [22, -4]], t: 'Tìm bốn thẻ từ' }, { k: 'hold', at: [0, 0], sec: 40, t: 'Mở khoá cửa trung tâm' }, { k: 'reach', at: [0, -24], t: 'Vào khu lõi' }],
  },
  {
    ch: 3, name: 'Lõi phản ứng', map: 'lab', sky: 'blood', lv: 11, gun: 'rifle', start: [0, 0], props: [{ k: 'core', x: 0, z: -8 }, { k: 'gen', x: -22, z: -22 }, { k: 'gen', x: 22, z: -22 }],
    story: 'Muốn huỷ mẫu virus phải tắt hai máy bơm, rồi giữ lõi nguyên vẹn tới khi nó đốt sạch mọi thứ.',
    stages: [{ k: 'hold', at: [-22, -22], sec: 28, t: 'Tắt máy bơm phía tây' }, { k: 'hold', at: [22, -22], sec: 28, t: 'Tắt máy bơm phía đông' }, { k: 'defend', prop: 0, sec: 90, t: 'Giữ lõi tới khi đốt xong' }],
  },
  {
    ch: 3, name: 'Bình minh', map: 'town', sky: 'dawn', lv: 12, gun: 'rifle', start: [0, 6], props: [{ k: 'heli', x: 0, z: 0 }],
    story: 'Trực thăng cứu hộ hẹn đón ở thị trấn, nơi mọi thứ bắt đầu. Chỉ cần sống tới lúc mặt trời lên.',
    stages: [{ k: 'waves', n: 2, t: 'Dọn bãi đáp' }, { k: 'defend', prop: 0, sec: 75, t: 'Bảo vệ trực thăng đang nạp nhiên liệu' }, { k: 'boss', moves: ['charge', 'volley', 'summon'], t: 'Hạ Bệnh Nhân Số 0' }, { k: 'reach', at: [0, 5], t: 'Lên trực thăng' }],
  },
]
export const missionOf = (o: Options) => (o.mode === 'camp' ? MISSIONS[Number(o.mission) - 1] ?? MISSIONS[0] : null)

export interface Goal { k: Stage['k']; x: number; z: number; r: number; v: number; hp: number; n: number; max: number; items: { id: number; x: number; z: number }[] }
export function goalText(m: Mission, stage: number, g: Goal | null): Text {
  const st = m.stages[Math.min(stage, m.stages.length - 1)]
  return g && g.max > 1 ? msg('{0} ({1}/{2})', msg(st.t), g.n, g.max) : msg(st.t)
}
