import { pick, shuffle, type Options, type Rng } from '@arcade/sdk'

export type Role = 'dan' | 'tientri' | 'baove' | 'phuthuy' | 'thosan' | 'cupid' | 'gialang' | 'nguyen' | 'codong' | 'rinh' | 'lytruong' | 'ongdo' | 'soi' | 'soichua' | 'soicon' | 'caotinh' | 'khung' | 'satnhan' | 'thoisao'
/** lang: dân làng; soi: phe sói; rieng: đánh một mình. */
export type Camp = 'lang' | 'soi' | 'rieng'
/** goal: cách thắng; desc: phép của vai. */
export interface RoleInfo { name: string; camp: Camp; goal: string; desc: string }
const LANG = 'Tìm ra sói và treo cho hết.', SOI = 'Giữ bí mật và cắn dân, tới khi phe sói đông bằng phe còn lại.'

export const ROLES: Record<Role, RoleInfo> = {
  dan: { name: 'Dân Làng', camp: 'lang', goal: LANG, desc: 'Bạn không có phép. Nghe cho kỹ, cãi cho đúng, bỏ phiếu cho trúng.' },
  tientri: { name: 'Thầy Bói', camp: 'lang', goal: LANG, desc: 'Mỗi đêm soi một người để biết người đó có phải sói không.' },
  baove: { name: 'Tuần Đinh', camp: 'lang', goal: LANG, desc: 'Mỗi đêm bảo vệ một người, kể cả chính bạn. Không được bảo vệ một người hai đêm liền.' },
  phuthuy: { name: 'Bà Lang', camp: 'lang', goal: LANG, desc: 'Bạn có một thuốc cứu người bị sói cắn và một thuốc độc. Mỗi thứ chỉ dùng một lần.' },
  thosan: { name: 'Thợ Săn', camp: 'lang', goal: LANG, desc: 'Khi bạn chết, bạn được bắn theo một người.' },
  cupid: { name: 'Bà Mối', camp: 'lang', goal: LANG, desc: 'Đêm đầu bạn se duyên cho hai người. Một người chết thì người kia chết theo. Nếu hai người khác phe và sống tới cuối, đôi đó thắng cùng bạn.' },
  gialang: { name: 'Già Làng', camp: 'lang', goal: LANG, desc: 'Lần đầu bị sói cắn bạn không chết. Nhưng nếu làng treo bạn, dân làng mất hết phép.' },
  nguyen: { name: 'Kẻ Mang Lời Nguyền', camp: 'lang', goal: LANG, desc: 'Nếu bị sói cắn, bạn không chết mà biến thành sói và sang phe sói.' },
  codong: { name: 'Cô Đồng', camp: 'lang', goal: LANG, desc: 'Mỗi đêm gọi hồn một người đã chết để biết họ là vai gì.' },
  rinh: { name: 'Cô Bé Rình Cửa', camp: 'lang', goal: LANG, desc: 'Ban đêm bạn có thể hé cửa để nhìn thấy một con sói. Nhưng sói có thể thấy bạn và cắn bạn.' },
  lytruong: { name: 'Lý Trưởng', camp: 'lang', goal: LANG, desc: 'Ban ngày bạn có thể đóng triện để lộ vai. Từ đó phiếu của bạn tính hai.' },
  ongdo: { name: 'Ông Đồ', camp: 'lang', goal: LANG, desc: 'Mỗi đêm so hai người để biết họ cùng phe hay khác phe.' },
  soi: { name: 'Sói', camp: 'soi', goal: SOI, desc: 'Mỗi đêm cùng bầy chọn một người để cắn. Ban ngày giả làm dân.' },
  soichua: { name: 'Sói Đầu Đàn', camp: 'soi', goal: SOI, desc: 'Cắn người cùng bầy. Một lần trong ván, bạn được biến người bị cắn thành sói thay vì giết.' },
  soicon: { name: 'Sói Con', camp: 'soi', goal: SOI, desc: 'Cắn người cùng bầy. Nếu bạn chết, đêm sau cả bầy được cắn hai người.' },
  caotinh: { name: 'Cáo Tinh', camp: 'soi', goal: SOI, desc: 'Bạn biết ai là sói. Mỗi đêm đánh hơi một người xem họ có phép không. Thầy Bói soi bạn sẽ ra người thường.' },
  khung: { name: 'Thằng Khùng', camp: 'rieng', goal: 'Bị cả làng treo. Được treo là bạn thắng.', desc: 'Hãy làm cho làng nghi bạn. Khi bị treo, đêm đó bạn kéo theo một người đã bỏ phiếu treo bạn.' },
  satnhan: { name: 'Kẻ Sát Nhân', camp: 'rieng', goal: 'Sống tới khi làng chỉ còn bạn và nhiều nhất một người.', desc: 'Vào đêm 1, 3, 5... bạn được giết một người. Không ai biết bạn là ai, kể cả sói.' },
  thoisao: { name: 'Người Thổi Sáo', camp: 'rieng', goal: 'Làm mọi người còn sống đều bị mê tiếng sáo.', desc: 'Mỗi đêm thổi mê hai người. Người bị mê vẫn sống và chơi bình thường.' },
}
export const ALL = Object.keys(ROLES) as Role[]
/** Vai bật tắt được khi Tự chọn (dân và sói thường được thêm cho đủ). */
export const CUSTOM = ALL.filter((r) => r !== 'dan' && r !== 'soi')
export const isWolf = (r: Role) => r === 'soi' || r === 'soichua' || r === 'soicon'
/** Vai có phép của làng: Cáo Tinh đánh hơi ra, Già Làng bị treo thì mất. */
export const hasPower = (r: Role) => r !== 'dan' && r !== 'nguyen' && ROLES[r].camp === 'lang'

/** Tổng số con phe sói theo số người. */
export const wolfCount = (n: number) => (n <= 6 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : n <= 15 ? 4 : 5)

/** Chia vai cho n người. Trả danh sách đã xáo. */
export function deal(o: Options, n: number, r: Rng): Role[] {
  const set = o.set ?? 'coban', w = Math.max(1, Math.min(Math.floor((n - 1) / 2), Number(o.wolves) || wolfCount(n)))
  const vill: Role[] = [], wolf: Role[] = [], solo: Role[] = []
  if (set === 'tuy') {
    for (const id of CUSTOM) if (o['r_' + id] === '1') (ROLES[id].camp === 'lang' ? vill : ROLES[id].camp === 'soi' ? wolf : solo).push(id)
    shuffle(r, vill); shuffle(r, wolf); shuffle(r, solo)
  } else if (set === 'roinao') {
    vill.push('tientri', n <= 6 ? 'nguyen' : 'phuthuy')
    vill.push(...shuffle(r, ['cupid', 'baove', 'gialang', 'ongdo', 'nguyen', 'codong', 'thosan'] as Role[]).filter((x) => !vill.includes(x)))
    vill.length = Math.min(vill.length, Math.max(2, n - w - 3))
    if (n >= 9) wolf.push(pick(r, ['soicon', 'soichua'] as Role[]))
    if (n >= 8) solo.push('khung')
  } else if (set === 'honloan') {
    vill.push(pick(r, ['tientri', 'tientri', 'ongdo'] as Role[]))
    vill.push(...shuffle(r, ALL.filter((x) => ROLES[x].camp === 'lang' && x !== 'dan' && !vill.includes(x))))
    vill.length = Math.min(vill.length, Math.max(2, n - w - (n >= 14 ? 3 : 2)))
    wolf.push(...shuffle(r, ['soichua', 'soicon', 'caotinh'] as Role[]).slice(0, n >= 11 ? 2 : n >= 8 ? 1 : 0))
    if (n >= 8) solo.push(...shuffle(r, ['khung', 'satnhan', 'thoisao'] as Role[]).slice(0, n >= 14 ? 2 : 1))
  } else {
    vill.push('tientri')
    if (n >= 8) vill.push('baove')
    if (n >= 10) vill.push('phuthuy')
    if (n >= 12) vill.push('thosan')
    if (n >= 13) vill.push('cupid')
    if (n >= 15) vill.push('gialang')
    // Làng nhỏ hay làng cơ bản còn quá mạnh thì thêm một người có thể ngả sang sói
    if (n === 6 || n === 8 || n === 9) vill.push('nguyen')
    if (n >= 10) wolf.push('soichua')
    if (n >= 12) wolf.push('soicon')
  }
  const out: Role[] = wolf.slice(0, w)
  while (out.length < w) out.push('soi')
  for (const x of [...solo.slice(0, Math.max(0, n - w - 2)), ...vill]) if (out.length < n) out.push(x)
  while (out.length < n) out.push('dan')
  return shuffle(r, out)
}

/** Dân máy được thêm cho đủ làng. */
export const NPC = ['Bác Ba', 'Cô Năm', 'Chú Tư', 'Thím Bảy', 'Cậu Út', 'Dì Sáu', 'Anh Hai', 'Chị Mười', 'Ông Tám', 'Bà Chín', 'Mợ Hai', 'Cụ Đồ', 'Thằng Tí', 'Con Mén', 'Dượng Tư', 'Cô Hàng Xén']
export const NPC_COLORS = ['#e2574c', '#4f8fe0', '#e8a13a', '#3fae6e', '#a46bd6', '#e884ad', '#3fb6c2', '#d9d2bd', '#b5763f', '#7c8f3a', '#c94f7c', '#5b6bd0', '#8d8d9a', '#d8683a', '#4a9c8a', '#b0486a']

/** Câu nói công khai. t: cần chọn người; r: cần chọn vai; w: cần chọn Sói/Dân. */
export const SAYS = {
  role: { text: 'Tôi là {0}', r: true },
  soi: { text: 'Đêm qua tôi soi {0}: LÀ SÓI!', t: true },
  sach: { text: 'Đêm qua tôi soi {0}: người lành', t: true },
  nghi: { text: 'Tôi nghi {0} lắm', t: true },
  tin: { text: 'Tôi tin {0}', t: true },
  gac: { text: 'Đêm qua tôi gác cho {0}', t: true },
  cuu: { text: 'Đêm qua tôi cứu {0}', t: true },
  xao: { text: '{0} nói xạo!', t: true },
  dan: { text: 'Tôi là dân lành mà!' },
  tha: { text: 'Đừng treo tôi, treo là làng thiệt đó' },
  khai: { text: 'Ai có phép thì khai đi' },
  cho: { text: 'Từ từ, đừng vội' },
} as const
export type Say = keyof typeof SAYS

/** Câu nhắn đêm, chỉ bầy sói thấy nhau. */
export const CHATS = ['Cắn {0} đi', 'Nghi {0} có phép', 'Đừng cắn {0}', 'Mai cùng đổ tội cho {0}', 'Để tôi giả Thầy Bói', 'Đừng bênh nhau', 'Ừ, làm vậy đi', 'Đợi đã']

/** Biến cố. night: báo lúc chạng vạng; day: báo lúc sáng. */
export const EVENTS = {
  mua: { night: true, name: 'Đêm mưa', desc: 'Mưa to: Thầy Bói và Cô Bé Rình Cửa không thấy được gì.' },
  trangsang: { night: true, name: 'Trăng sáng vằng vặc', desc: 'Thầy Bói thấy rõ tận vai của người bị soi.' },
  cho: { night: false, name: 'Chó sủa râm ran', desc: 'Cả xóm đếm được: còn {0} con sói.' },
  hoi: { night: false, name: 'Hội làng', desc: 'Ngày hội: bàn cãi thêm một phút.' },
  duoc: { night: false, name: 'Đình tắt đuốc', desc: 'Hôm nay bỏ phiếu kín.' },
  quan: { night: false, name: 'Quan huyện ghé làng', desc: 'Quan giục: thời gian bàn cãi chỉ còn một nửa.' },
} as const
export type Happen = keyof typeof EVENTS

/** Thành tích lưu trên máy làm màn hình. */
export const ACH = [
  { id: 'boi', name: 'Thần Bói', desc: 'Thầy Bói soi trúng hai con sói trong một ván' },
  { id: 'gac', name: 'Lá Chắn Làng', desc: 'Tuần Đinh gác đúng nhà sói cắn' },
  { id: 'lang', name: 'Bàn Tay Vàng', desc: 'Bà Lang cứu được một mạng' },
  { id: 'doc', name: 'Thuốc Đúng Bệnh', desc: 'Bà Lang đầu độc trúng sói' },
  { id: 'san', name: 'Mũi Tên Cuối', desc: 'Thợ Săn bắn theo được một con sói' },
  { id: 'soi', name: 'Cừu Non', desc: 'Làm sói, còn sống và thắng' },
  { id: 'khung', name: 'Khùng Thiệt', desc: 'Thằng Khùng được treo' },
  { id: 'yeu', name: 'Sống Chết Có Nhau', desc: 'Đôi tình nhân khác phe cùng thắng' },
  { id: 'don', name: 'Một Mình Một Chợ', desc: 'Thắng khi đánh một mình' },
  { id: 'cai', name: 'Lưỡi Không Xương', desc: 'Bị đưa ra xử mà được tha' },
  { id: 'mat', name: 'Mắt Tinh', desc: 'Ba lần bỏ phiếu treo đúng sói trong một ván' },
  { id: 'lao', name: 'Cây Đa Làng', desc: 'Sống sót qua năm đêm' },
] as const
export type AchId = (typeof ACH)[number]['id']
