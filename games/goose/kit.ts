/** Luật tĩnh: phe, vai, kiểu chơi, bộ vai gợi ý, mũ, huy hiệu. Không đụng DOM. */
import { shuffle, type Rng } from '@arcade/sdk'

export type Team = 'g' | 'd' | 'n'
export interface Role { id: string; name: string; team: Team; desc: string; /** Chữ trên nút tài riêng. */ act?: string; /** Nút cần chọn một con đứng gần. */ aim?: boolean; cd?: number; uses?: number; kill?: boolean }
export const ROLES: Role[] = [
  { id: 'ngong', name: 'Ngỗng Thường', team: 'g', desc: 'Làm việc cho xong, để ý ai lảng vảng, bỏ phiếu đúng người' },
  { id: 'thamtu', name: 'Ngỗng Thám Tử', team: 'g', desc: 'Ngửi một con đứng gần để biết nó đã từng ra tay chưa', act: 'Ngửi', aim: true, cd: 28 },
  { id: 'thaylang', name: 'Ngỗng Thầy Lang', team: 'g', desc: 'Đắp lá cho một con, cú ra tay kế tiếp vào nó bị chặn', act: 'Đắp lá', aim: true, cd: 25, uses: 3 },
  { id: 'thoong', name: 'Ngỗng Thợ Ống', team: 'g', desc: 'Đi được đường tắt của vịt, mỗi trận sửa ngay một lần phá hoại', act: 'Sửa ngay', uses: 1 },
  { id: 'codong', name: 'Ngỗng Cô Đồng', team: 'g', desc: 'Thấy hồn ma, mỗi buổi họp được một hồn mách vai thật của nó' },
  { id: 'hove', name: 'Ngỗng Hộ Vệ', team: 'g', desc: 'Chọn một con để canh, đứng gần thì lãnh đòn thay', act: 'Canh', aim: true, cd: 15 },
  { id: 'tuandinh', name: 'Ngỗng Tuần Đinh', team: 'g', desc: 'Được ra tay. Hạ nhầm ngỗng thì mình cũng nằm xuống', kill: true },
  { id: 'yen', name: 'Chim Yến Hót', team: 'g', desc: 'Bị hạ thì hót vang, bốn giây sau cả làng được gọi tới' },
  { id: 'truong', name: 'Ngỗng Trưởng Thôn', team: 'g', desc: 'Lá phiếu của bạn tính bằng hai, không ai biết' },
  { id: 'landau', name: 'Ngỗng Lần Dấu', team: 'g', desc: 'Đánh dấu một con, thấy mũi tên chỉ hướng nó hai mươi giây', act: 'Lần dấu', aim: true, cd: 35 },
  { id: 'vit', name: 'Vịt Gian', team: 'd', desc: 'Hạ ngỗng lúc không ai thấy, giả vờ làm việc, đổ tội cho con khác', kill: true },
  { id: 'khoamo', name: 'Vịt Khoá Mỏ', team: 'd', desc: 'Khoá mỏ một con: buổi họp tới nó không được khai gì', act: 'Khoá mỏ', aim: true, cd: 25, kill: true },
  { id: 'hoatrang', name: 'Vịt Hoá Trang', team: 'd', desc: 'Lấy mẫu lông một con rồi giả làm nó mười tám giây', act: 'Lấy mẫu', aim: true, cd: 30, kill: true },
  { id: 'donxac', name: 'Vịt Dọn Xác', team: 'd', desc: 'Giấu mất chỗ nằm của nạn nhân, không ai báo được', act: 'Dọn', cd: 25, kill: true },
  { id: 'phaotep', name: 'Vịt Pháo Tép', team: 'd', desc: 'Nhét pháo tép vào túi một con. Nó phải chuyền đi trước khi nổ', act: 'Nhét pháo', aim: true, cd: 40, kill: true },
  { id: 'namvung', name: 'Vịt Nằm Vùng', team: 'd', desc: 'Dò ra vai của một con đứng gần, thấy phiếu ngay khi người ta bỏ', act: 'Dò vai', aim: true, cd: 30, kill: true },
  { id: 'tatden', name: 'Vịt Tắt Đèn', team: 'd', desc: 'Hắt bùn vào mắt một con, mười giây nó gần như mù', act: 'Hắt bùn', aim: true, cd: 30, kill: true },
  { id: 'phanbua', name: 'Vịt Phán Bừa', team: 'd', desc: 'Lúc họp, đoán vai một con: đúng thì nó gục, sai thì bạn gục', uses: 2, kill: true },
  { id: 'nganngo', name: 'Ngan Ngơ', team: 'n', desc: 'Phe lẻ. Làm sao cho cả làng bỏ phiếu đuổi mình là thắng' },
  { id: 'cuvo', name: 'Cú Vọ', team: 'n', desc: 'Phe lẻ. Tha đủ số nạn nhân về tổ là thắng', act: 'Tha đi', cd: 4 },
  { id: 'uyen', name: 'Đôi Uyên Ương', team: 'n', desc: 'Hai con thương nhau: một con gục thì con kia gục theo, cùng sống tới cuối là thắng' },
  { id: 'dieuhau', name: 'Diều Hâu', team: 'n', desc: 'Phe lẻ. Một mình một vuốt, sống sót cuối cùng là thắng', kill: true },
]
export const ri = (id: string) => ROLES.findIndex((r) => r.id === id)
export const TEAM_NAME: Record<Team, string> = { g: 'Phe Ngỗng', d: 'Phe Vịt Gian', n: 'Phe Lẻ' }

export type Mode = 'co' | 'dem' | 'lay' | 'nhanh'
export const MODES: Mode[] = ['co', 'dem', 'lay', 'nhanh']
/** Người chơi tối đa và số ghế máy bù cho đủ. */
export const SEATS = 8, FILL = 6

/** Số vịt theo số con. */
export const ducksFor = (n: number) => (n >= 8 ? 2 : 1)

export interface Deal { roles: number[]; /** Cặp uyên ương, rỗng nếu không có. */ love: number[] }
/**
 * Chia vai. set: goiy (theo số người), moi (dễ), loan (bốc từ mọi vai), tu (trưởng phòng bật từng vai qua r_<id>).
 * Luôn có ít nhất một vịt gian và số vịt luôn ít hơn nửa.
 */
export function deal(n: number, o: Record<string, string>, r: Rng): Deal {
  const set = o.set ?? 'goiy', one = (...l: string[]) => l[Math.floor(r() * l.length)]
  let nd = Number(o.ducks) || ducksFor(n); nd = Math.max(1, Math.min(nd, Math.floor((n - 1) / 2)))
  let ducks: string[] = [], good: string[] = [], lone: string[] = [], lovers = false
  if (set === 'moi') { good = ['thamtu', 'thaylang'].slice(0, n > 5 ? 2 : 1) } else if (set === 'loan') {
    ducks = shuffle(r, ROLES.filter((x) => x.team === 'd').map((x) => x.id))
    good = shuffle(r, ROLES.filter((x) => x.team === 'g' && x.id !== 'ngong').map((x) => x.id))
    lone = n >= 5 ? shuffle(r, ['nganngo', 'cuvo', 'dieuhau']).slice(0, n >= 8 && r() < 0.5 ? 2 : 1) : []; lovers = n >= 6 && r() < 0.4
  } else if (set === 'tu') {
    const on = (t: Team) => shuffle(r, ROLES.filter((x) => x.team === t && x.id !== 'ngong' && x.id !== 'uyen' && o['r_' + x.id] === 'on').map((x) => x.id))
    ducks = on('d'); good = on('g'); lone = on('n').slice(0, Math.max(0, n - nd - 2)); lovers = o.r_uyen === 'on' && n >= 5
  } else {
    if (n <= 4) { good = ['thamtu', 'thaylang'] } else if (n === 5) { good = ['thamtu', 'thaylang', 'yen'] } else if (n === 6) { ducks = [one('vit', 'khoamo', 'hoatrang')]; good = ['thamtu', 'thaylang', one('yen', 'thoong', 'landau')]; lone = ['nganngo'] } else if (n === 7) { ducks = shuffle(r, ['vit', one('hoatrang', 'khoamo', 'tatden')]); good = ['thamtu', 'thoong', 'hove', one('truong', 'landau')]; lone = [one('nganngo', 'cuvo')] } else { ducks = shuffle(r, [one('vit', 'phaotep', 'phanbua'), one('khoamo', 'donxac', 'hoatrang', 'namvung')]); good = ['thamtu', 'thaylang', one('thoong', 'hove', 'codong'), one('tuandinh', 'truong', 'yen')]; lone = [one('nganngo', 'cuvo')] }
  }
  while (ducks.length < nd) ducks.push('vit')
  const roles = [...ducks.slice(0, nd), ...lone].slice(0, n - 1)
  for (const g of good) if (roles.length < n) roles.push(g)
  while (roles.length < n) roles.push('ngong')
  const out = shuffle(r, roles.map(ri))
  let love: number[] = []
  if (lovers) { const pool = shuffle(r, out.map((_, i) => i).filter((i) => ROLES[out[i]].team !== 'n')); love = pool.slice(0, 2); if (love.length < 2) love = [] }
  return { roles: out, love }
}

export const HATS = ['Không đội', 'Nón lá', 'Khăn rằn', 'Mũ rơm', 'Hoa sen', 'Khăn đóng', 'Kính râm', 'Mũ đầu bếp', 'Nơ đỏ', 'Vương miện lá']
/** Cấp cần đạt để mở từng mũ. */
export const HAT_LV = [1, 1, 1, 2, 3, 4, 5, 6, 8, 10]
export const levelOf = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 12))
export const BADGES = [
  ['Trận đầu tiên', 'Chơi xong một trận'], ['Ngỗng ngay thẳng', 'Thắng khi ở phe ngỗng'], ['Vịt cao tay', 'Thắng khi làm vịt gian'], ['Ngơ có nghề', 'Thắng bằng vai Ngan Ngơ'],
  ['Phe lẻ xưng hùng', 'Thắng bằng vai phe lẻ'], ['Mắt tinh', 'Hai lần bỏ phiếu trúng vịt trong một trận'], ['Chăm chỉ', 'Xong hết việc của mình'], ['Thợ sửa làng', 'Góp tay sửa một vụ phá hoại'],
  ['Sống dai', 'Sống tới cuối trận'], ['Đánh nhanh', 'Hạ ba con trong một trận'],
] as const
/** Màu người chơi trùng với sảnh; chỉ dùng cho bộ đồ, lông luôn trắng ngà để giống ngỗng. */
export const HUES = ['#ff4b3e', '#2f8cff', '#ffb61e', '#22c36b', '#c25bff', '#ff7fb8', '#19c8d6', '#f4f0e6']

export const R = 0.3, SPEED = 3.3, KILL_RANGE = 1.35, USE_RANGE = 1.45, REPORT_RANGE = 2.6
export const SEE_GOOSE = 6.2, SEE_DUCK = 7.6, SEE_DARK = 2.2
/** Tầm dùng tài riêng lên một con, và số giây phải bám theo nó. */
export const AIM_RANGE = 2.2, CAST_T = 1.6, BODY_T = 1.2
export const REVEAL_T = 10, ALARM_T = 4.5, EJECT_T = 6.5
