import { addEnglish, msg, type Text } from './i18n'
import { packPoints, readPoints } from './points'
import type { GameOption, HostCtx, Options, ResultRow, Save } from './types'

/** Leo mười bàn: mỗi bàn có đối thủ, trình độ và luật riêng. Dùng chung cho các game quanh bàn. */
export interface LadderTable { foes: number; skill: 0 | 1 | 2; /** Số ván phải thắng để qua bàn. */ need?: number; /** Phe người có ai về trong ngần này hạng là thắng ván. Bàn từ bốn người: hạng nhì cũng được. */ top?: number; note: string; o?: Options }
const PLACES = ['Quán cóc đầu hẻm', 'Vỉa hè đêm', 'Sân đình', 'Toa tàu cuối', 'Bến phà', 'Gác xép', 'Phòng trà', 'Du thuyền', 'Lầu cao', 'Bàn Vua']
const RIVALS = ['Cô Ba', 'Chú Tư', 'Bà Năm', 'Cậu Út', 'Dì Sáu', 'Ông Hai', 'Chị Bảy', 'Anh Tám', 'Thầy Chín', 'Vua Bàn']
addEnglish({
  'Leo mười bàn': 'Ten tables', 'Bàn số': 'Table', 'Quán cóc đầu hẻm': 'Alley tea stall', 'Vỉa hè đêm': 'Night pavement', 'Sân đình': 'Village yard', 'Toa tàu cuối': 'Last carriage', 'Bến phà': 'Ferry landing', 'Gác xép': 'The attic', 'Phòng trà': 'Tea room', 'Du thuyền': 'The yacht', 'Lầu cao': 'High floor', 'Bàn Vua': "King's table",
  '{0} · về nhất hoặc nhì là thắng': '{0} · first or second wins', '{0} · phải về nhất': '{0} · finish first',
  'Bàn {0}: {1}': 'Table {0}: {1}', 'Qua bàn {0}! {1}': 'Table {0} cleared! {1}', 'Phe bạn đã hạ Vua Bàn! {0}': 'You beat the King of the Tables! {0}', 'Thua bàn này, thử lại nhé': 'You lost this table, try again', 'Tỉ số {0} - {1}, cần {2} ván thắng': 'Score {0} - {1}, first to {2}', 'Ván tiếp theo': 'Next game', 'Bàn tiếp theo': 'Next table', 'Thử lại': 'Try again',
})
export const onLadder = (o: Options) => o.mode === 'ladder'
export const tableNo = (o: Options) => Math.min(PLACES.length, Math.max(1, Math.floor(Number(o.table)) || 1))
export const ladderChoice = (n = PLACES.length) => ({ value: 'ladder', label: 'Leo mười bàn', mark: (s: Save) => `★ ${PLACES.reduce((a, _, i) => a + (s['b' + (i + 1)] ?? 0), 0)}/${n * 3}` })
export const ladderOption = (): GameOption => ({ id: 'table', label: 'Bàn số', scene: true, default: '1', when: onLadder, choices: PLACES.map((label, i) => ({ value: String(i + 1), label, locked: (s) => i > 0 && !s['b' + i], mark: (s) => '★'.repeat(s['b' + (i + 1)] ?? 0) })) })
export const ladderResume = (s: Save): Options => ({ table: String(PLACES.findIndex((_, i) => !s['b' + (i + 1)]) + 1 || PLACES.length) })
/** Tên đối thủ của bàn đang chọn; bàn cuối luôn có Vua Bàn. */
export const ladderCast = (tables: LadderTable[]) => (o: Options) => {
  if (!onLadder(o)) return null
  const i = tableNo(o) - 1, n = tables[i].foes
  return Array.from({ length: n }, (_, k) => RIVALS[k === 0 ? i : (i + k * 3 + 1) % 9])
}
/** Luật của bàn đè lên tuỳ chọn thường. */
export const ladderRules = (o: Options, tables: LadderTable[]): Options => (onLadder(o) ? { ...o, ...tables[tableNo(o) - 1].o } : o)
export const ladderSkill = (o: Options, tables: LadderTable[]) => (onLadder(o) ? tables[tableNo(o) - 1].skill : ({ easy: 0, mid: 1, hard: 2 }[o.level] ?? 1))
/** Người thật là một phe; ở cảnh nền toàn máy thì ghế đầu đóng vai người. */
export const isUs = (ctx: HostCtx, i: number) => (ctx.players.some((p) => !p.bot) ? !ctx.players[i].bot : i === 0)
export const placeOf = (o: Options): Text => msg('Bàn {0}: {1}', tableNo(o), msg(PLACES[tableNo(o) - 1]))
const topOf = (t: LadderTable) => t.top ?? (t.foes > 2 ? 2 : 1)
/** order: chỉ số người chơi từ hạng nhất xuống. */
export const ladderWon = (ctx: HostCtx, tables: LadderTable[], order: number[]) => order.slice(0, topOf(tables[tableNo(ctx.options) - 1])).some((i) => isUs(ctx, i))
/** Lời giới thiệu bàn: luật riêng và điều kiện thắng. */
export const tableNote = (o: Options, tables: LadderTable[]): Text => { const t = tables[tableNo(o) - 1]; return msg(topOf(t) > 1 ? '{0} · về nhất hoặc nhì là thắng' : '{0} · phải về nhất', msg(t.note)) }
/** Kết thúc một ván của bàn: chưa đủ số ván thắng thì đánh tiếp, đủ thì lưu sao và mở bàn sau. */
export function ladderEnd(ctx: HostCtx, tables: LadderTable[], won: boolean, rows: ResultRow[], stars?: number) {
  const n = tableNo(ctx.options), t = tables[n - 1], need = t.need ?? 1, c = readPoints(ctx.carry)
  const w = (c.get('w') ?? 0) + (won ? 1 : 0), l = (c.get('l') ?? 0) + (won ? 0 : 1)
  if (w >= need) {
    const s = Math.min(3, Math.max(1, stars ?? 3 - l)), last = n === PLACES.length, show = '★'.repeat(s) + '☆'.repeat(3 - s)
    ctx.setSave('b' + n, s, 'max')
    return ctx.end({ title: last ? msg('Phe bạn đã hạ Vua Bàn! {0}', show) : msg('Qua bàn {0}! {1}', n, show), rows, ...(!last && { next: { table: String(n + 1), leg: '0' }, nextText: 'Bàn tiếp theo' }) })
  }
  if (l >= need) return ctx.end({ title: 'Thua bàn này, thử lại nhé', rows, next: { leg: '0' }, nextText: 'Thử lại' })
  ctx.end({ title: msg('Tỉ số {0} - {1}, cần {2} ván thắng', w, l, need), rows, next: { leg: String(w + l) }, nextText: 'Ván tiếp theo', carry: packPoints(new Map([['w', w], ['l', l]])) })
}
