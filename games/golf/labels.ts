/** Tên và tác dụng của vật cản, mặt sân: lại gần thì tự giới thiệu, TV và điện thoại dùng cùng một tên. */
import { msg, type Text } from '@arcade/sdk'
import type { Hole, Obj, Shape, ZoneKind } from './geo'
import { boatAt, slideAt, walkerAt } from './physics'

export interface Mark { key: string; x: number; y: number; name: Text; tip: Text }
type Words = [name: Text, tip: Text]
const LOOK: Record<string, Text> = {
  drum: msg('Trống hội'), jar: msg('Lu nước'), pot: msg('Nồi đất'), melon: msg('Dưa hấu'), tea: msg('Bụi chè'), candy: msg('Kẹo mút'), ice: msg('Đá cây'), palm: msg('Cây dừa'),
  chimney: msg('Ống khói'), log: msg('Khúc gỗ'), rock: msg('Tảng đá'), lantern: msg('Lồng đèn'), stump: msg('Cọc gỗ'),
}
const WALKER: Record<string, Words> = {
  duck: [msg('Đàn vịt'), msg('đụng là lệch hướng')], bike: [msg('Xe máy'), msg('chờ xe qua rồi đánh')], cat: [msg('Mèo'), msg('đụng là lệch hướng')], lion: [msg('Lân múa'), msg('húc bóng văng ra')],
}
const ZONE: Record<ZoneKind, Words> = {
  sand: [msg('Bãi cát'), msg('bóng chậm hẳn lại')], ice: [msg('Mặt băng'), msg('trơn, bóng trôi xa')], mud: [msg('Vũng bùn'), msg('dính, khó thoát')], water: [msg('Nước'), msg('rơi là phạt 1 gậy')],
  flow: [msg('Dòng chảy'), msg('cuốn bóng theo mũi tên')], boost: [msg('Tấm tăng tốc'), msg('lăn qua là vọt đi')], jump: [msg('Bệ nhảy'), msg('đủ nhanh thì bay qua')], wind: [msg('Gió'), msg('đẩy bóng theo mũi tên')],
}
const mid = (s: Shape): [number, number] => (s.k === 'path' ? [(s.p[0][0] + s.p[s.p.length - 1][0]) / 2, (s.p[0][1] + s.p[s.p.length - 1][1]) / 2] : [s.x, s.y])

function of(o: Obj, t: number): [number, number, Words] | null {
  if (o.k === 'bumper') return [o.x, o.y, [LOOK[o.look ?? ''] ?? msg('Cục nảy'), msg('chạm là bật mạnh')]]
  if (o.k === 'post') return o.look === 'hub' ? null : [o.x, o.y, [LOOK[o.look ?? ''] ?? msg('Cọc'), msg('chạm là dội lại')]]
  if (o.k === 'spin') return [o.x, o.y, [o.look === 'mill' ? msg('Cối xay gió') : o.look === 'wheel' ? msg('Guồng nước') : o.look === 'ride' ? msg('Đu quay') : msg('Cánh quạt'), msg('canh khe hở mà đánh')]]
  if (o.k === 'slide') return [...slideAt(o, t), [msg('Thanh chắn chạy'), msg('đợi nó tránh ra')]]
  if (o.k === 'gate') return [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, [msg('Cửa sập'), msg('chờ cửa mở')]]
  if (o.k === 'walker') { const [x, y] = walkerAt(o, t); return [x, y, WALKER[o.look] ?? [msg('Vật cản'), msg('đụng là lệch hướng')]] }
  if (o.k === 'boat') return [...boatAt(o, t), [msg('Xuồng'), msg('lăn lên để qua sông')]]
  if (o.k === 'pipe') return [o.x, o.y, [msg('Ống chui'), msg('vào đây, ra chỗ khác')]]
  if (o.k === 'loop') return [o.x, o.y, [msg('Vòng nhào lộn'), msg('đánh mạnh mới qua')]]
  if (o.k === 'cannon') return [o.x, o.y, [msg('Pháo'), msg('lăn vào để được bắn đi')]]
  return null
}
export function marks(h: Hole, t: number): Mark[] {
  const out: Mark[] = []
  for (const o of h.def.o ?? []) { const m = of(o, t); if (m) out.push({ key: JSON.stringify(m[2][0]), x: m[0], y: m[1], name: m[2][0], tip: m[2][1] }) }
  for (const z of h.def.z ?? []) { const [x, y] = mid(z.s), w = ZONE[z.k]; out.push({ key: JSON.stringify(w[0]), x, y, name: w[0], tip: w[1] }) }
  return out
}
export const BOX: Words = [msg('Hộp quà'), msg('lăn qua để nhặt đồ')]
export const LANTERN: Words = [msg('Đèn lồng'), msg('lăn qua để thêm sao')]
/** Mỗi loại một nhãn, cái gần nhất trong tầm của một trong các điểm `at`. */
export function near(list: Mark[], at: [number, number][], reach: number): Mark[] {
  const best = new Map<string, [number, Mark]>()
  for (const m of list) {
    const d = Math.min(...at.map(([x, y]) => Math.hypot(m.x - x, m.y - y)))
    if (d <= reach && d < (best.get(m.key)?.[0] ?? 1e9)) best.set(m.key, [d, m])
  }
  return [...best.values()].sort((a, b) => a[0] - b[0]).map((v) => v[1])
}
