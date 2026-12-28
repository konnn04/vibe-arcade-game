import { tr, type Text } from '@arcade/sdk'
import { STATUES } from './data'
import { dps, GUNS, RARE, type Elem, type GunKind } from './guns'

/** Loại vũ khí nói gọn trong hai chữ, để nhìn nhãn là biết cách đánh. */
const KIND: Record<GunKind, string> = { shot: 'Bắn đạn', charge: 'Giữ để gồng', beam: 'Tia liên tục', flame: 'Phun gần', lob: 'Ném nổ', mine: 'Đặt bẫy', boomer: 'Ném rồi bay về', chain: 'Sét lan', sweep: 'Chém rộng', thrust: 'Đâm xa', slam: 'Bổ choáng', summon: 'Gọi trợ thủ', home: 'Đạn tự đuổi', rail: 'Xuyên cả phòng', hole: 'Hút quái', top: 'Con quay', pulse: 'Nổ quanh mình', wind: 'Thổi bay' }
const EL: Record<Elem, string> = { '': '', fire: 'cháy', ice: 'đóng băng', shock: 'giật điện', bane: 'độc', wet: 'làm ướt' }
export const kindOf = (g: number): Text[] => { const G = GUNS[g]; return [KIND[G.k], ...(G.el ? [EL[G.el]] : [])] }
/** Nhãn của một món nằm đất: k 0 là vũ khí, 1 bình thuốc, 2 pin. */
export function itemLabel(k: number, gun: number, lv: number, cost: number) {
  const pay = cost ? `<em>${cost} ${tr('xu')}</em>` : ''
  if (k === 1) return `<b style="color:#ff9ab0">${tr('Bình thuốc')}</b><small>${tr('+3 máu')}</small>${pay}`
  if (k === 2) return `<b style="color:#8ad8ff">${tr('Pin')}</b><small>${tr('+90 năng lượng')}</small>${pay}`
  const G = GUNS[gun]; return `<b style="color:${RARE[G.q]}">${tr(G.name)}${lv ? ' +' + lv : ''}</b><small>${kindOf(gun).map((t) => tr(t)).join(', ')} · ${Math.round(dps(gun, lv))} ${tr('sát thương/giây')}</small>${pay}`
}
/** Tên, công dụng, màu của đồ cố định trong phòng. */
export const OBJ_LABEL = (t: number, v: number): [string, string, string] => t === 0 ? ['Rương', 'Đứng cạnh để mở, ai cũng có phần', '#ffd86a'] : t === 2 ? [STATUES[v].name, STATUES[v].note, STATUES[v].col] : t === 3 ? ['Lò rèn', 'Nâng cấp hoặc ghép hai vũ khí', '#ffa04a'] : t === 4 ? ['Bệ thử thách', 'Bấm Nhặt để bắt đầu, thắng có thưởng lớn', '#d0a0ff'] : ['Cổng xuống tầng', 'Dọn hết phòng rồi cả nhóm đứng vào đây', '#8af0ff']
