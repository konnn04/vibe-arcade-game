import { msg, type Options, type Text } from '@arcade/sdk'

export type Prop = 'gen' | 'radio' | 'truck' | 'boat' | 'heli' | 'seal' | 'core'
export type Item = 'can' | 'med' | 'key' | 'part'
export type Sky = 'night' | 'dawn' | 'blood' | 'storm'
/** Chiêu của trùm: lao tới, phun loạt axit, gọi bầy. */
export type Move = 'charge' | 'volley' | 'summon'
/** Khu đất của một chặng; levels.ts dựng nhà cửa cho từng loại. */
export type Chunk = 'street' | 'square' | 'school' | 'farm' | 'grave' | 'bridge' | 'yard' | 'lab' | 'forest' | 'arena'
/** Việc phải làm trong chặng. at là số thứ tự chỗ đặt đồ nhiệm vụ của khu đó. */
export type Task = { t: string } & (
  | { k: 'fetch'; item: Item; n: number }
  | { k: 'hold'; at: number; sec: number }
  | { k: 'defend'; at: number; sec: number }
  | { k: 'nest'; n: number }
  | { k: 'escort' }
  | { k: 'boss'; moves: Move[] }
  | { k: 'reach'; rush?: boolean }
)
export interface Leg { c: Chunk; v: number; name: string; props?: Prop[]; tasks: Task[] }
export interface Mission { name: string; story: string; look: string; sky: Sky; lv: number; end: Prop; legs: Leg[] }

/** Bề ngang, bề sâu, chiều cao phần cứng của đồ nhiệm vụ. */
export const PROP: Record<Prop, [number, number, number]> = { gen: [2, 1.4, 1.5], radio: [1.6, 1.6, 5], truck: [2.6, 6, 2.6], boat: [3, 7, 1.8], heli: [2.4, 5, 2.4], seal: [1.4, 1.4, 1.8], core: [2.6, 2.6, 4] }

const go = 'Chạy tới nhà an toàn', rush = 'Báo động! Chạy, đừng dừng lại'
export const MISSIONS: Mission[] = [
  {
    name: 'Thị trấn mất điện', look: 'town', sky: 'night', lv: 1, end: 'truck',
    story: 'Cả thị trấn vừa mất điện. Ngoài đường có tiếng bước chân, nhưng không phải của người.',
    legs: [
      { c: 'street', v: 0, name: 'Phố chặn xe', tasks: [{ k: 'reach', t: go }] },
      { c: 'square', v: 0, name: 'Khu chợ', props: ['gen'], tasks: [{ k: 'fetch', item: 'can', n: 3, t: 'Lục các nhà tìm xăng' }, { k: 'hold', at: 0, sec: 30, t: 'Đứng cạnh máy phát để khởi động' }, { k: 'reach', t: go }] },
      { c: 'school', v: 0, name: 'Trường học', tasks: [{ k: 'nest', n: 2, t: 'Phá ổ thây ma trong trường' }, { k: 'reach', t: go }] },
      { c: 'street', v: 1, name: 'Đại lộ', tasks: [{ k: 'escort', t: 'Đi cạnh xe cứu thương để xe chạy' }, { k: 'reach', t: go }] },
      { c: 'arena', v: 0, name: 'Bến xe', tasks: [{ k: 'boss', moves: ['charge'], t: 'Hạ Kẻ Đào Mộ' }, { k: 'reach', t: 'Lên xe rời thị trấn' }] },
    ],
  },
  {
    name: 'Nông trại im lặng', look: 'farm', sky: 'dawn', lv: 3, end: 'truck',
    story: 'Nông trại có cột phát thanh cũ. Sửa được nó thì có thể gọi người còn sống.',
    legs: [
      { c: 'forest', v: 0, name: 'Bìa rừng', tasks: [{ k: 'reach', t: go }] },
      { c: 'farm', v: 0, name: 'Kho thóc', props: ['radio'], tasks: [{ k: 'fetch', item: 'part', n: 3, t: 'Tìm linh kiện radio' }, { k: 'hold', at: 0, sec: 35, t: 'Giữ cột phát thanh khi dò sóng' }, { k: 'reach', t: go }] },
      { c: 'street', v: 2, name: 'Xóm bỏ hoang', tasks: [{ k: 'nest', n: 3, t: 'Phá ổ thây ma trong xóm' }, { k: 'reach', t: go }] },
      { c: 'farm', v: 1, name: 'Sân gia đình', props: ['truck'], tasks: [{ k: 'defend', at: 0, sec: 60, t: 'Bảo vệ gia đình trong xe tải' }, { k: 'reach', rush: true, t: rush }] },
      { c: 'arena', v: 1, name: 'Bãi quây gia súc', tasks: [{ k: 'boss', moves: ['volley'], t: 'Hạ Mẹ Axit' }, { k: 'reach', t: 'Lên xe tải đi tiếp' }] },
    ],
  },
  {
    name: 'Ba hầm mộ', look: 'grave', sky: 'blood', lv: 5, end: 'truck',
    story: 'Chúng bò lên từ ba hầm mộ. Bịt cả ba lại, rồi đối mặt với thứ đẻ ra chúng.',
    legs: [
      { c: 'forest', v: 1, name: 'Đường mòn', tasks: [{ k: 'nest', n: 2, t: 'Phá ổ thây ma trong rừng' }, { k: 'reach', t: go }] },
      { c: 'grave', v: 0, name: 'Nghĩa trang cũ', props: ['seal', 'seal', 'seal'], tasks: [{ k: 'hold', at: 0, sec: 20, t: 'Bịt hầm thứ nhất' }, { k: 'hold', at: 1, sec: 20, t: 'Bịt hầm thứ hai' }, { k: 'hold', at: 2, sec: 24, t: 'Bịt hầm thứ ba' }, { k: 'reach', t: go }] },
      { c: 'school', v: 1, name: 'Tu viện', tasks: [{ k: 'fetch', item: 'key', n: 3, t: 'Tìm chìa khoá cổng sau' }, { k: 'reach', t: go }] },
      { c: 'forest', v: 2, name: 'Rừng đỏ', tasks: [{ k: 'reach', rush: true, t: rush }] },
      { c: 'arena', v: 2, name: 'Hố chôn', tasks: [{ k: 'boss', moves: ['summon', 'volley'], t: 'Hạ Kẻ Gọi Bầy' }, { k: 'reach', t: 'Lên xe tải đi tiếp' }] },
    ],
  },
  {
    name: 'Cầu gãy', look: 'bridge', sky: 'storm', lv: 7, end: 'boat',
    story: 'Bến cảng ở bên kia sông. Cây cầu dài đầy xe bỏ lại, và chỉ có một đường đi.',
    legs: [
      { c: 'street', v: 0, name: 'Phố ven sông', tasks: [{ k: 'reach', t: go }] },
      { c: 'bridge', v: 0, name: 'Nhịp cầu đầu', props: ['gen'], tasks: [{ k: 'hold', at: 0, sec: 38, t: 'Khởi động tời nâng nhịp cầu' }, { k: 'reach', t: go }] },
      { c: 'bridge', v: 1, name: 'Giữa cầu', tasks: [{ k: 'escort', t: 'Đi cạnh xe cứu thương để xe chạy' }, { k: 'reach', t: go }] },
      { c: 'square', v: 1, name: 'Trạm thu phí', tasks: [{ k: 'fetch', item: 'med', n: 4, t: 'Gom thuốc cho người bị thương' }, { k: 'nest', n: 2, t: 'Phá ổ chặn đường' }, { k: 'reach', t: go }] },
      { c: 'bridge', v: 2, name: 'Nhịp cầu cuối', tasks: [{ k: 'reach', rush: true, t: 'Chạy ra tàu, cầu sắp sập' }] },
    ],
  },
  {
    name: 'Bến cảng', look: 'harbor', sky: 'night', lv: 9, end: 'boat',
    story: 'Còn một chiếc tàu nguyên vẹn. Chìa khoá và phụ tùng nằm đâu đó giữa các dãy container.',
    legs: [
      { c: 'yard', v: 0, name: 'Mê cung container', tasks: [{ k: 'nest', n: 3, t: 'Phá ổ giữa bãi container' }, { k: 'reach', t: go }] },
      { c: 'square', v: 2, name: 'Khu văn phòng', tasks: [{ k: 'fetch', item: 'key', n: 4, t: 'Tìm chìa khoá và phụ tùng' }, { k: 'reach', t: go }] },
      { c: 'yard', v: 1, name: 'Kho hàng', props: ['gen'], tasks: [{ k: 'hold', at: 0, sec: 45, t: 'Bật cần cẩu mở lối' }, { k: 'reach', rush: true, t: rush }] },
      { c: 'bridge', v: 3, name: 'Cầu tàu', props: ['boat'], tasks: [{ k: 'defend', at: 0, sec: 75, t: 'Bảo vệ tàu khi nổ máy' }, { k: 'reach', t: go }] },
      { c: 'arena', v: 3, name: 'Bến nước đen', tasks: [{ k: 'boss', moves: ['summon', 'charge'], t: 'Hạ Thuỷ Quái' }, { k: 'reach', t: 'Xuống tàu' }] },
    ],
  },
  {
    name: 'Nguồn dịch', look: 'lab', sky: 'blood', lv: 11, end: 'heli',
    story: 'Bên kia vịnh là nơi mọi chuyện bắt đầu. Huỷ mẫu virus rồi sống tới lúc mặt trời lên.',
    legs: [
      { c: 'lab', v: 0, name: 'Khu tiếp đón', tasks: [{ k: 'fetch', item: 'key', n: 4, t: 'Tìm bốn thẻ từ' }, { k: 'reach', t: go }] },
      { c: 'lab', v: 1, name: 'Phòng bơm', props: ['gen', 'gen'], tasks: [{ k: 'hold', at: 0, sec: 28, t: 'Tắt máy bơm thứ nhất' }, { k: 'hold', at: 1, sec: 28, t: 'Tắt máy bơm thứ hai' }, { k: 'reach', t: go }] },
      { c: 'lab', v: 2, name: 'Khu nuôi mẫu', tasks: [{ k: 'nest', n: 4, t: 'Phá bốn ổ mẹ' }, { k: 'reach', rush: true, t: rush }] },
      { c: 'square', v: 3, name: 'Lõi phản ứng', props: ['core'], tasks: [{ k: 'defend', at: 0, sec: 85, t: 'Giữ lõi tới khi đốt xong' }, { k: 'reach', t: go }] },
      { c: 'arena', v: 4, name: 'Bãi đáp', tasks: [{ k: 'boss', moves: ['charge', 'volley', 'summon'], t: 'Hạ Bệnh Nhân Số 0' }, { k: 'reach', t: 'Lên trực thăng' }] },
    ],
  },
]
export const missionOf = (o: Options) => (o.mode === 'camp' ? MISSIONS[Number(o.mission) - 1] ?? MISSIONS[0] : null)

export interface Goal { k: Task['k']; x: number; y: number; z: number; r: number; v: number; hp: number; n: number; max: number; items: { id: number; x: number; y: number; z: number }[] }
export function goalText(m: Mission, leg: number, task: number, g: Goal | null): Text {
  const l = m.legs[Math.min(leg, m.legs.length - 1)], st = l.tasks[Math.min(task, l.tasks.length - 1)]
  return g && g.max > 1 ? msg('{0} ({1}/{2})', msg(st.t), g.n, g.max) : msg(st.t)
}
