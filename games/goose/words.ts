/** Câu chữ dùng chung cho TV và điện thoại: lời khai, mục tiêu từng phe, lý do gục. */
import { tr } from '@arcade/sdk'
import { ROLES, type Mode, type Team } from './kit'
import type { GameMap } from './maps'
import type { Claim, Cut, Who } from './sim'

export const CLAIMS = ['Tôi ở {0}', 'Tôi thấy {0} ở {1}', 'Tôi nghi {0}', 'Tôi bênh {0}', 'Tôi đi cùng {0}', 'Tôi là {0}', 'Chưa đủ chứng cứ'] as const
export function claimText(c: Claim, name: (i: number) => string, M: GameMap) {
  const room = () => tr(M.rooms[c.r]?.name ?? ''), other = () => name(c.a)
  if (c.k === 0) return tr('Tôi ở {0}', room())
  if (c.k === 1) return tr('Tôi thấy {0} ở {1}', other(), room())
  if (c.k === 5) return tr('Tôi là {0}', tr(ROLES[c.r]?.name ?? ''))
  if (c.k === 6) return tr('Chưa đủ chứng cứ')
  return tr(CLAIMS[c.k], other())
}
/** Thắng bằng cách nào, gói trong một câu. */
export function goalOf(role: number, mode: Mode) {
  const r = ROLES[role]
  if (mode === 'dem') return r.team === 'd' ? 'Hạ hết ngỗng trước khi trời sáng' : 'Sống tới lúc trời sáng. Làm việc thì trời sáng nhanh hơn'
  if (mode === 'lay') return r.team === 'd' ? 'Lây cúm cho cả làng trước khi hết giờ' : 'Đừng để bị lây, giữ được một con khoẻ tới hết giờ'
  if (r.team === 'g') return 'Cùng làng xong hết việc, hoặc đuổi sạch vịt gian'
  if (r.team === 'd') return 'Hạ bớt ngỗng cho tới khi vịt đông bằng ngỗng'
  return r.id === 'nganngo' ? 'Làm cho cả làng bỏ phiếu đuổi bạn' : r.id === 'cuvo' ? 'Tha đủ nạn nhân về tổ trước khi ván kết thúc' : 'Là con sống sót cuối cùng'
}
export const SIDE_TIP: Record<Team, string> = { g: 'Làm việc và tìm ra vịt', d: 'Giả vờ làm việc, ra tay lúc vắng', n: 'Bạn chơi một mình một phe' }
export const cutTitle = (c: Cut, name: string) => c.how === 'flu' ? tr('Bạn đã nhiễm cúm vịt!') : c.how === 'kill' && name ? tr('Bạn bị {0} hạ!', name) : tr(({ bomb: 'Pháo tép nổ ngay trong túi bạn!', roll: 'Bạn bị cuốn vào máy vò chè!', love: 'Người thương gục, bạn cũng gục theo', oan: 'Bạn hạ nhầm ngỗng nhà nên gục theo', phan: 'Bạn gục vì một cú phán vai', eject: 'Cả làng đã đuổi bạn' } as Record<string, string>)[c.how] ?? 'Bạn đã gục')
/** Mỗi kiểu phá hoại: tên, chuyện gì xảy ra với ngỗng, và vịt được lợi gì. */
export const SAB = [
  { k: 'den', name: 'Cắt điện', gain: 'Ngỗng chỉ nhìn được rất gần cho tới khi có con sửa' },
  { k: 'loa', name: 'Hỏng loa', gain: 'Ngỗng không thấy danh sách việc, thanh việc bị che' },
  { k: 'nguy', name: 'Phá lớn', gain: 'Phải có hai con giữ hai chốt. Hết giờ thì vịt thắng' },
] as const
