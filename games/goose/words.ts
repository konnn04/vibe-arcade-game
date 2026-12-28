/** Câu lời khai, dùng cho TV và điện thoại. */
import { tr } from '@arcade/sdk'
import { ROLES } from './kit'
import type { GameMap } from './maps'
import type { Claim, Who } from './sim'

export const CLAIMS = ['Tôi ở {0}', 'Tôi thấy {0} ở {1}', 'Tôi nghi {0}', 'Tôi bênh {0}', 'Tôi đi cùng {0}', 'Tôi là {0}', 'Chưa đủ chứng cứ'] as const
export function claimText(c: Claim, who: Who[], M: GameMap) {
  const room = () => tr(M.rooms[c.r]?.name ?? ''), other = () => who[c.a]?.name ?? ''
  if (c.k === 0) return tr('Tôi ở {0}', room())
  if (c.k === 1) return tr('Tôi thấy {0} ở {1}', other(), room())
  if (c.k === 5) return tr('Tôi là {0}', tr(ROLES[c.r]?.name ?? ''))
  if (c.k === 6) return tr('Chưa đủ chứng cứ')
  return tr(CLAIMS[c.k], other())
}
