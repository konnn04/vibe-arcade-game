import type { HoleDef } from '../geo'
import { FAIR } from './fair'
import { HILLS } from './hills'
import { RIVER } from './river'
import { TOWN } from './town'

export interface Course { id: string; name: string; note: string; music: string; holes: HoleDef[] }
export const COURSES: Course[] = [
  { id: 'river', name: 'Miệt Vườn Sông Nước', note: 'Cầu khỉ, xuồng chở bóng, dòng chảy', music: 'garden', holes: RIVER },
  { id: 'hills', name: 'Đồi Chè Cao Nguyên', note: 'Dốc, gió đèo, máng trượt', music: 'happy', holes: HILLS },
  { id: 'town', name: 'Phố Cổ Mái Ngói', note: 'Xe máy, cửa sắt, ống máng, mái nhà', music: 'lounge', holes: TOWN },
  { id: 'fair', name: 'Hội Chợ Tết', note: 'Vòng lộn, pháo đại, múa lân', music: 'funk', holes: FAIR },
]
