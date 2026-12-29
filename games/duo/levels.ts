/** Màn chơi ghép từ các câu đố. Mỗi câu đố sinh ra cả địa hình lẫn lời giải cho máy,
 *  nên máy vừa làm bạn chơi được vừa kiểm tra được là màn nào cũng qua được. Đi tới là -z. */
export type Style = 'pad' | 'step' | 'wall' | 'gate' | 'bridge' | 'lift' | 'cart' | 'glow' | 'veil' | 'ledge' | 'block' | 'beam' | 'leaf' | 'ice'
export interface Solid {
  id: string; k: Style; x: number; /** Mặt trên. */ y: number; z: number; w: number; h: number; d: number
  /** Trượt tới vị trí lệch khi cờ bật; loop thì chạy đi chạy lại. */
  mv?: { dx: number; dy: number; dz: number; f: string; sp: number; loop?: boolean; /** Giây nghỉ ở hai đầu, mặc định 1.6. */ wait?: number; /** Cờ này bật thì khối dừng hẳn ở tỉ lệ p. */ stop?: { f: string; p: number } }
  /** Khối kim loại trên ray, chịu lực hút và đẩy. */
  cart?: { ax: 'x' | 'z'; min: number; max: number; home: number }
  /** Khối đá đẩy được theo rãnh dọc, từ z tới end. el là hệ của người đẩy, chỉ để tô màu. */
  push?: { end: number; el: 0 | 1 }
}
/** Hồ trên mặt sàn. el: 0 lửa, 1 nước, 2 nhựa độc. Có cờ f thì khi cờ bật hồ đổi sang hệ kia. */
export interface Pool { x: number; y: number; z: number; w: number; d: number; el: 0 | 1 | 2; f?: string }
export interface Lever { x: number; y: number; z: number; f: string }
/** Hàng vòi phun: phun per giây rồi nghỉ per giây, lệch pha ph. */
export interface Jet { x: number; y: number; z: number; w: number; el: 0 | 1 | 2; per: number; ph: number }
export const jetOn = (j: Jet, t: number) => (t + j.ph) % (2 * j.per) < j.per
/** Còn bao nhiêu giây nữa vòi mới phun lại; đang phun thì là 0. */
export const jetRest = (j: Jet, t: number) => { const k = (t + j.ph) % (2 * j.per); return k < j.per ? 0 : 2 * j.per - k }
export interface Plate { x: number; y: number; z: number; need: 'any' | 'stone'; f: string; latch: boolean; /** Chỉ vai này đè được. */ who?: 0 | 1 }
export interface Mill { x: number; y: number; z: number; f: string; /** Chương 5: vai nào làm nó chạy, 0 lửa nhóm lò, 1 nước tưới sen. */ role?: 0 | 1; /** Nồi hơi nhận cả hai bên, không vẽ riêng. */ pot?: boolean }
export interface Flame { x: number; y: number; z: number; len: number; off: string }
export interface Spinner { x: number; y: number; z: number; r: number; sp: number; off: string; /** Kim của trùm: chỉ quay ở hiệp này. */ wave?: number }
export interface GhostAt { x: number; y: number; z: number; zone: string; z0: number; z1: number; /** Bầy của trùm: chỉ hiện ở hiệp này. */ wave?: number }
export interface Star { x: number; y: number; z: number; /** Chương 5: chỉ vai này nhặt được. */ el?: 0 | 1 }
export interface Check { x: number; y: number; z: number; at: [number, number] }
/** Đoạn bị đuổi: cả hai qua vạch z0 thì khối lăn xuất hiện, dừng ở z1. */
export interface Chase { z0: number; z1: number; y: number; sp: number; f: string }
/** Bè chở cả hai: đủ hai người đứng lên thì chạy. */
export interface Ride { id: string; f: string }
/** Sân đấu nhỏ giữa đường, không bắt buộc. */
export interface Mini { y: number; z: number; kind: 'stars' | 'tag' | 'hill' }
/** Trùm cuối chương: đủ need[i] thì mất một máu; hết máu thì cờ f bật. */
export interface Boss { x: number; y: number; z: number; z0: number; z1: number; need: string[]; hold: number; f: string; kind: number }
export type Step = {
  /** Trùm đã mất từng này máu thì bỏ qua bước. */ till?: number } & (
  | { use: [number, number] }
  | { go: [number, number]; act?: boolean }
  | { hold: string; face?: [number, number]; act?: boolean }
  | { follow: number; until: string }
  | { hunt: string }
  | { flip: string; v: boolean }
  | { shove: string })
export interface Level { n: number; ch: number; name: string; solids: Solid[]; plates: Plate[]; mills: Mill[]; flames: Flame[]; spins: Spinner[]; ghosts: GhostAt[]; stars: Star[]; checks: Check[]; latches: { f: string; out: string; t: number }[]; steps: [Step[], Step[]]; goal: { x: number; y: number; z: number }; tips: { z: number; t: string; h: string }[]; chases: Chase[]; rides: Ride[]; minis: Mini[]; boss?: Boss; pools: Pool[]; levers: Lever[]; jets: Jet[]; pots: { x: number; y: number; z: number; f: string }[]; /** Cờ của từng chặng giữa hai điểm lưu, để chương 5 dựng lại chặng khi có người ngã. */ secs: string[][] }

export const CHAPTERS = [
  { name: 'Vườn sau nhà', a: 'Thổi gió', b: 'Hoá đá', ha: 'Giữ nút để thổi: quay chong chóng ở trước mặt', hb: 'Giữ nút để hoá đá: rất nặng, không sợ lửa, bạn nhảy lên đầu sẽ bật thật cao' },
  { name: 'Xưởng nam châm', a: 'Hút', b: 'Đẩy', ha: 'Giữ nút để hút khối kim loại về phía mình', hb: 'Giữ nút để đẩy khối kim loại ra xa mình' },
  { name: 'Gác mái đêm', a: 'Đèn lồng', b: 'Hoá bóng', ha: 'Giữ nút để thắp đèn: cầu sáng hiện ra, ma đứng im', hb: 'Giữ nút để hoá bóng: xuyên màn sương và đập tan con ma đang đứng im' },
  { name: 'Tháp đồng hồ trên mây', a: 'Ngưng giờ', b: 'Lướt gió', ha: 'Giữ nút để ngưng giờ: bệ chạy, cửa sập và kim quay đứng yên', hb: 'Nhảy rồi giữ nút để bung dù: rơi thật chậm, bay thật xa' },
  { name: 'Đền Hai Dòng', a: 'Thổi lửa', b: 'Phun nước', ha: 'Lội được dung nham, nhặt ngọc đỏ, giữ nút để nhóm lò than. Chạm nước là tắt', hb: 'Lội được nước, nhặt ngọc xanh, giữ nút để tưới đài sen. Chạm dung nham là bốc hơi' },
  { name: 'Đầm nấm khổng lồ', a: 'Khổng lồ', b: 'Tí hon', ha: 'Giữ nút để thành khổng lồ: rất nặng, bế bạn tí hon lên, thả nút là ném đi', hb: 'Giữ nút để tí hon: chui lỗ chuột, đứng được trên lá, để người khổng lồ bế ném' },
  { name: 'Đỉnh núi tuyết', a: 'Đổi chỗ', b: 'Đắp băng', ha: 'Bấm nút: hai người đổi chỗ cho nhau, dù cách tường hay vực', hb: 'Bấm nút: đắp một khối băng trước mặt, trên vực thành bệ, trên đất thành bậc trèo' },
] as const
const NAMES = ['Bước chân đầu tiên', 'Người nặng, người nhẹ', 'Đường hầm lửa', 'Chuyến xe kim loại', 'Cửa hai chiều', 'Đĩa quay', 'Cây cầu ánh sáng', 'Căn phòng nhiều mắt', 'Về tới mái nhà', 'Chiếc đồng hồ lười', 'Gió trên tháp cao', 'Mười hai giờ đêm', 'Hai bờ nóng lạnh', 'Lò than và đài sen', 'Dòng chảy đổi màu', 'Nồi hơi ngủ quên', 'Chuyến bè qua hồ nhựa', 'Bậc đá gọi hơi nước', 'Hành lang vòi phun', 'Trái tim ngôi đền', 'Hạt đậu và người khổng lồ', 'Chiếc lá mong manh', 'Ném thật xa', 'Vua ếch đầm lầy', 'Đổi chỗ trong tuyết', 'Thành băng', 'Bão tuyết đuổi sau', 'Người tuyết khổng lồ', 'Đèo gió đổi chiều', 'Đường về qua sông băng'] as const
export const LEVELS = NAMES.length
/** Màn mở sẵn, chưa chơi màn trước cũng vào được: mở đầu chương Lửa và Nước. */
export const FREE = 13
/** Các chương mở sẵn: vào thẳng được. */
export const OPEN = [13, 21, 25]
/** Chương (từ 0) của một màn. */
export const chapterOf = (n: number) => (n <= 12 ? Math.floor((n - 1) / 3) : n <= 20 ? 4 : n <= 24 ? 5 : 6)
export const BOSSES = ['Bù nhìn rơm', 'Người sắt rỉ', 'Ma chúa', 'Cú đồng hồ', 'Rùa dung nham', 'Vua ếch', 'Người tuyết'] as const
/** Màn cuối của chuyến về nhà; sau đó là chương Lửa và Nước. */
export const HOME = 12
export const levelName = (n: number) => NAMES[n - 1]

/** Chiều cao tường chắn: nhảy cao nhất chỉ 2,2 nên vẫn không trèo qua được, mà bớt che tầm nhìn. */
const WH = 2.6
/** Bề ngang sàn: rộng để hai người có chỗ xoay xở. */
export const WIDE = 15
class Build {
  l: Level
  z = 0
  y = 0
  n = 0
  constructor(n: number) { this.l = { n, ch: chapterOf(n), name: NAMES[n - 1], solids: [], plates: [], mills: [], flames: [], spins: [], ghosts: [], stars: [], checks: [], latches: [], steps: [[], []], goal: { x: 0, y: 0, z: 0 }, tips: [], pools: [], levers: [], jets: [], pots: [], secs: [], chases: [], rides: [], minis: [] } }
  id(p: string) { return p + ++this.n }
  solid(k: Style, x: number, y: number, z: number, w: number, h: number, d: number, o: Partial<Solid> = {}) { const s: Solid = { id: o.id ?? this.id(k), k, x, y, z, w, h, d, ...o }; this.l.solids.push(s); return s.id }
  a(...s: Step[]) { this.l.steps[0].push(...s) }
  b(...s: Step[]) { this.l.steps[1].push(...s) }
  star(x: number, y: number, z: number) { this.l.stars.push({ x, y: this.y + y, z }) }
  /** Bục nghỉ, cũng là điểm lưu. */
  rest(d = 7) {
    this.solid('pad', 0, this.y, this.z - d / 2, WIDE, 3, d)
    // Cứ hai bục nghỉ lại có một đảo giấu sao bên hông
    if (this.l.ch !== 4 && this.l.checks.length % 2) { const s = this.l.checks.length % 4 === 1 ? 1 : -1, z = this.z - d / 2; this.solid('step', s * 9.2, this.y, z, 1.8, 0.8, 1.8); this.solid('step', s * 12, this.y, z, 3, 0.8, 3); this.star(s * 12, 1, z) }
    this.l.checks.push({ x: 0, y: this.y, z: this.z - Math.min(2.4, d / 2), at: [this.l.steps[0].length, this.l.steps[1].length] })
    this.z -= d
  }
  pad(d: number, w = WIDE) { this.solid('pad', 0, this.y, this.z - d / 2, w, 3, d) }
  tip(t: string, h: string) { this.l.tips.push({ z: this.z + 6, t, h }) }
  /** Tường ngang có cửa ở giữa; trả về mã của cửa. */
  door(z: number, f: string, gate = true) {
    for (const s of [-1, 1]) this.solid('wall', s * 4.6, this.y + WH, z, 5.8, WH, 0.8)
    return gate ? this.solid('gate', 0, this.y + WH - 0.2, z, 3.4, WH - 0.2, 0.6, { mv: { dx: 0, dy: -WH + 0.1, dz: 0, f, sp: 4 } }) : ''
  }

  hop(n = 4, move = false) {
    const w: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const x = i % 2 ? 1.7 : -1.7, z = this.z - 2 - 1.6 - i * 5
      if (move && i === 1) { this.solid('lift', 0, this.y, z, 3.6, 0.6, 3.4, { mv: { dx: 0, dy: 1.3, dz: 0, f: '', sp: 0.8, loop: true } }); w.push([0, z]) } else { this.solid('step', x, this.y, z, 3.4, 0.8, 3.2); w.push([x, z]) }
    }
    const [sx, sz] = w[n - 1]
    this.solid('step', -sx * 2.6, this.y + 0.9, sz + 2.4, 1.8, 0.8, 1.8)
    this.star(-sx * 2.6, 1.9, sz + 2.4)
    for (const q of w) { this.a({ go: q }); this.b({ go: q }) }
    this.z -= 2 + n * 5 - 0.2
    this.a({ go: [-1.5, this.z - 1.6] }); this.b({ go: [1.5, this.z - 1.6] })
  }
  both() {
    const z = this.z, p = this.id('p'), q = this.id('q'), k = this.id('k')
    this.tip('Mỗi người đứng lên một nút', 'Hai nút phải được đè cùng một lúc, rồi cùng chạy qua cửa')
    this.pad(10)
    this.l.plates.push({ x: -3.6, y: this.y, z: z - 3.5, need: 'any', f: p, latch: false }, { x: 3.6, y: this.y, z: z - 3.5, need: 'any', f: q, latch: false })
    this.l.latches.push({ f: `${p}&${q}`, out: k, t: 0.4 })
    const g = this.door(z - 7, k)
    this.a({ go: [-3.6, z - 3.5] }, { hold: k, act: false }, { go: [-0.6, z - 5.3] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - 9] })
    this.b({ go: [3.6, z - 3.5] }, { hold: k, act: false }, { go: [0.6, z - 5.3] }, { hold: 'at:' + g, act: false }, { go: [0.6, z - 9] })
    this.z -= 10
  }
  /** Cùng mở cổng rồi đổi làn để giữ cặp nút thứ hai. */
  doubleGate(side: number) {
    this.tip('Hai cổng liên tiếp', 'Cùng giữ hai nút, qua cổng rồi đổi bên cho nhau.')
    this.pad(21)
    for (const sign of [side, -side]) {
      const p = this.id('left'), q = this.id('right'), k = this.id('pair')
      const z = this.z, x = 4.6 * sign
      this.l.plates.push({ x, y: this.y, z: z - 4, need: 'any', who: 0, f: p, latch: false },
        { x: -x, y: this.y, z: z - 4, need: 'any', who: 1, f: q, latch: false })
      this.l.latches.push({ f: p + '&' + q, out: k, t: 0.5 })
      const gate = this.door(z - 7.5, k)
      for (const role of [0, 1] as const) {
        const dir = (role ? -1 : 1) * sign
        this.s(role, { go: [dir * 4.6, z - 4] }, { hold: k, act: false }, { go: [dir * 0.55, z - 6] }, { hold: 'at:' + gate, act: false }, { go: [dir * 0.55, z - 9.2] })
      }
      this.z -= 10.5
    }
  }
  millBridge(len = 9) {
    const m = this.id('m'), k = this.id('k'), z = this.z
    this.tip('Thổi chong chóng để nâng cầu, bạn kia qua trước', 'Người thổi quay mặt về chong chóng và giữ nút; bạn kia chạy qua rồi đứng lên nút bên kia để khoá cầu')
    this.pad(5)
    this.l.mills.push({ x: 4.4, y: this.y, z: z - 2.6, f: m })
    const e = z - 5, br = this.solid('bridge', 0, this.y - 7, e - len / 2, 3, 0.6, len, { mv: { dx: 0, dy: 7, dz: 0, f: `${m}|${k}`, sp: 9 } })
    this.star(0, 1, e - len / 2)
    this.y += 0
    this.z = e - len
    this.pad(6)
    this.l.plates.push({ x: 0, y: this.y, z: this.z - 3, need: 'any', f: k, latch: true })
    this.a({ go: [1, z - 2.6] }, { hold: k, face: [4.4, z - 2.6] }, { go: [0, e + 0.9] }, { hold: 'at:' + br, act: false }, { go: [0, this.z - 2] })
    this.b({ go: [0, e + 0.9] }, { hold: 'at:' + br, act: false }, { go: [0, this.z - 3] })
    this.z -= 6
  }
  heavyGate() {
    const h = this.id('h'), k = this.id('k'), z = this.z
    this.tip('Nút có hình quả tạ cần người thật nặng', 'Người nặng đứng lên nút quả tạ và giữ nút khả năng cho bạn qua cửa')
    this.pad(13)
    this.l.plates.push({ x: -3.4, y: this.y, z: z - 4, need: 'stone', f: h, latch: false }, { x: 3.2, y: this.y, z: z - 11, need: 'any', f: k, latch: true })
    const g = this.door(z - 8, `${h}|${k}`)
    this.star(-3.6, 1, z - 11)
    // Người nặng: người đá ở chương đầu, người khổng lồ ở đầm nấm
    const big = this.l.ch === 5 ? 0 : 1
    this.s(1 - big, { go: [0, z - 6.2] }, { hold: 'at:' + g, act: false }, { go: [0, z - 10] }, { go: [3.2, z - 11] })
    this.s(big, { go: [-3.4, z - 4] }, { hold: k }, { go: [0, z - 6.2] }, { hold: 'at:' + g, act: false }, { go: [0, z - 10] })
    this.z -= 13
  }
  /** Lên bậc cao: một người lên trước rồi gọi thang cho người kia. */
  private ledge(z: number, k: string) {
    const up = 3.6
    this.solid('ledge', 0, this.y + up, z - 13, WIDE, 6.6, 10)
    const lift = this.solid('lift', -3.7, this.y + 0.12, z - 6.6, 2.4, 0.3, 2.4, { mv: { dx: 0, dy: up - 0.12, dz: 0, f: k, sp: 2.2, loop: true } })
    this.l.plates.push({ x: 3, y: this.y + up, z: z - 11, need: 'any', f: k, latch: true })
    return lift
  }
  boost() {
    const k = this.id('k'), z = this.z
    this.tip('Nhảy lên đầu người đá để bật lên cao', 'Người đá đứng yên trước bậc; bạn nhảy lên đầu để bật lên, rồi giẫm nút gọi thang')
    this.pad(8)
    const lift = this.ledge(z, k)
    this.star(3.8, 4.4, z - 5.5)
    this.a({ go: [0, z - 2.6] }, { hold: 'stone', act: false }, { go: [0, z - 10.4] }, { go: [3, z - 11] })
    this.b({ go: [0, z - 6.9] }, { hold: k }, { go: [-1.4, z - 6.4] }, { hold: 'low:' + lift, act: false }, { go: [-3.7, z - 6.6] }, { hold: 'at:' + lift, act: false }, { go: [-3.7, z - 10.4] })
    this.y += 3.6
    this.z -= 18
    this.a({ go: [1, this.z + 2] }); this.b({ go: [-1, this.z + 2] })
  }
  windLift() {
    const k = this.id('k'), m = this.id('m'), z = this.z
    this.tip('Gió quay chong chóng thì thang chạy lên', 'Thổi chong chóng để nâng thang cho bạn; bạn lên trên rồi giẫm nút gọi thang lớn')
    this.pad(8)
    this.l.mills.push({ x: -4.6, y: this.y, z: z - 3, f: m })
    const l2 = this.solid('lift', 1.6, this.y + 0.12, z - 6.6, 2.6, 0.3, 2.4, { mv: { dx: 0, dy: 3.48, dz: 0, f: m, sp: 2.4 } })
    const lift = this.ledge(z, k)
    this.star(-3.6, 4.6, z - 11)
    this.b({ go: [1.6, z - 4.4] }, { go: [1.6, z - 6.6] }, { hold: 'at:' + l2, act: false }, { go: [1.6, z - 10.4] }, { go: [3, z - 11] })
    this.a({ go: [-1.4, z - 3] }, { hold: k, face: [-4.6, z - 3] }, { go: [-1.4, z - 6.4] }, { hold: 'low:' + lift, act: false }, { go: [-3.7, z - 6.6] }, { hold: 'at:' + lift, act: false }, { go: [-3.7, z - 10.4] })
    this.y += 3.6
    this.z -= 18
    this.a({ go: [-1, this.z + 2] }); this.b({ go: [1, this.z + 2] })
  }
  flame(len = 13) {
    const k = this.id('k'), z = this.z
    this.tip('Người đá đi trước chắn lửa, người kia nép sát sau lưng', 'Giữ nút hoá đá và đi chậm, bạn đi sát ngay sau lưng tới tận cái nút')
    this.pad(4)
    this.solid('step', 0, this.y, z - 4 - len / 2, 3, 1, len)
    for (const s of [-1, 1]) this.solid('wall', s * 1.8, this.y + 2.2, z - 4 - len / 2, 0.6, 3.2, len)
    this.z = z - 4 - len
    this.l.flames.push({ x: 0, y: this.y, z: this.z - 0.4, len: len + 0.2, off: k })
    this.l.plates.push({ x: 0, y: this.y, z: this.z + 1.4, need: 'any', f: k, latch: true })
    this.pad(6)
    this.star(3.6, 1, this.z - 3)
    this.b({ go: [0, z - 2.6] }, { go: [0, this.z + 1.2], act: true }, { hold: k }, { go: [1.2, this.z - 3] })
    this.a({ go: [0, z - 1] }, { follow: 1.15, until: k }, { go: [-1.2, this.z - 3] })
    this.z -= 6
  }
  cartGap(len = 11) {
    const z = this.z, e = z - 4
    this.tip('Một người đẩy xe đi, người kia hút xe về', 'Một người lên xe, người kia đẩy. Qua rồi thì người ở bờ kia hút xe lại')
    this.pad(4)
    const near = e - 1.7, far = e - len + 1.7
    const c = this.solid('cart', 0, this.y, near, 3, 0.8, 3, { cart: { ax: 'z', min: far, max: near, home: near } })
    this.star(-3, 1.4, e - len / 2)
    this.solid('step', -3, this.y + 0.2, e - len / 2, 1.6, 0.6, 1.6)
    this.z = e - len
    this.a({ go: [0, e + 0.8] }, { hold: 'home:' + c, act: false }, { go: [0, near] }, { hold: 'end:' + c, act: false }, { go: [2.4, this.z - 2] }, { hold: 'on:' + c, act: false }, { hold: 'past:' + this.z, face: [0, near] })
    this.b({ go: [2, e + 1.6] }, { hold: 'on:' + c, act: false }, { hold: 'past:' + this.z, face: [0, far] }, { go: [0, e + 0.8] }, { hold: 'home:' + c, act: false }, { go: [0, near] }, { hold: 'end:' + c, act: false }, { go: [-2, this.z - 2] })
  }
  magnetDoor() {
    const z = this.z
    this.tip('Người hút mở cửa từ bên này, người đẩy giữ cửa từ bên kia', 'Đứng lệch sang một bên rồi hút khối cửa về phía đó; bạn qua trước rồi giữ cửa cho mình')
    this.pad(13)
    this.door(z - 8, '', false)
    const c = this.solid('cart', 0, this.y + 2.8, z - 7.2, 3.6, 2.8, 0.7, { cart: { ax: 'x', min: -3.6, max: 0, home: 0 } })
    this.star(-4, 1, z - 11.4)
    this.a({ go: [-4.7, z - 5.4] }, { hold: 'past:' + (z - 9), face: [0, z - 7.2] }, { go: [0, z - 5.6] }, { hold: 'open:' + c, act: false }, { go: [0, z - 10.4] })
    this.b({ go: [0.6, z - 5.6] }, { hold: 'open:' + c, act: false }, { go: [0.6, z - 10] }, { go: [4.4, z - 9.6] }, { hold: 'past:' + (z - 9), face: [0, z - 7.2] })
    this.z -= 13
  }
  spinner(t = 5, sp = 1.5) {
    const p = this.id('p'), q = this.id('q'), k = this.id('k'), z = this.z, c = z - 6.2
    this.tip('Đứng trên hai nút và nhảy qua thanh quay', 'Cả hai đứng nút, thấy thanh sắp tới thì nhảy tại chỗ')
    this.solid('pad', 0, this.y, c, 12, 1, 12.4)
    this.l.spins.push({ x: 0, y: this.y, z: c, r: 5.4, sp, off: k })
    this.l.plates.push({ x: -3.2, y: this.y, z: c, need: 'any', f: p, latch: false }, { x: 3.2, y: this.y, z: c, need: 'any', f: q, latch: false })
    this.l.latches.push({ f: `${p}&${q}`, out: k, t })
    this.z -= 12.4
    this.pad(5)
    const g = this.door(this.z - 1.5, k)
    this.star(0, 2.1, c)
    this.a({ go: [-3.2, c] }, { hold: k, act: false }, { go: [-0.6, this.z + 0.6] }, { hold: 'at:' + g, act: false }, { go: [-0.6, this.z - 3.6] })
    this.b({ go: [3.2, c] }, { hold: k, act: false }, { go: [0.6, this.z + 0.6] }, { hold: 'at:' + g, act: false }, { go: [0.6, this.z - 3.6] })
    this.z -= 5
  }
  glow(len = 12) {
    const z = this.z, e = z - 4
    this.tip('Cầu chỉ có thật ở gần ngọn đèn, hãy đi sát nhau', 'Người cầm đèn đi trước thật chậm, bạn bám sát trong vòng sáng')
    this.pad(4)
    for (let f = 0; f < len; f += 2) this.solid('glow', Math.sin(f * 0.5) * 1.1, this.y, e - f - 1, 3.2, 0.4, 2)
    this.z = e - len
    this.star(Math.sin(len * 0.25) * 1.1, 1, e - len / 2)
    const way: [number, number][] = []
    for (let f = 0; f < len; f += 2) way.push([Math.sin(f * 0.5) * 1.1, e - f - 1])
    this.a({ go: [0, e + 0.8] }, { hold: 'near', act: false }, ...way.map((q) => ({ go: q, act: true })), { go: [0, this.z - 3], act: true }, { hold: 'past:' + (this.z - 0.5) })
    this.b({ go: [0, e + 2] }, { hold: 'lit', act: false }, { follow: 1.3, until: 'past:' + (this.z - 1.5) }, { go: [1.6, this.z - 1.6] })
  }
  veil() {
    const k = this.id('k'), z = this.z
    this.tip('Bóng đi xuyên màn sương được, nhưng phải hiện hình mới đè được nút', 'Người bóng giữ nút đi qua màn tím, sang bên kia thả nút rồi mới đứng lên nút')
    this.pad(13)
    this.solid('wall', -3.6, this.y + WH, z - 8, 3.8, WH, 0.8)
    this.solid('wall', 5.1, this.y + WH, z - 8, 0.8, WH, 0.8)
    this.solid('wall', 2, this.y + WH, z - 8, 0.6, WH, 0.8)
    for (const s of [-1, 1]) this.solid('wall', s * 6.5, this.y + WH, z - 8, 2, WH, 0.8)
    this.solid('veil', 3.5, this.y + WH - 0.2, z - 8, 2.4, WH - 0.2, 0.5)
    const g = this.solid('gate', 0, this.y + WH - 0.2, z - 8, 3.4, WH - 0.2, 0.6, { mv: { dx: 0, dy: -WH + 0.1, dz: 0, f: k, sp: 4 } })
    this.l.plates.push({ x: 3.4, y: this.y, z: z - 11, need: 'any', f: k, latch: true })
    this.star(-3.6, 1, z - 11)
    this.a({ go: [0, z - 6] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - 11] })
    this.b({ go: [3.5, z - 6] }, { go: [3.5, z - 9.4], act: true }, { go: [3.4, z - 11] })
    this.z -= 13
  }
  ghosts(n = 3) {
    const f = this.id('g'), z = this.z, d = 17
    this.tip('Đèn làm ma đứng im, bóng chạm vào là ma tan', 'Người đèn đứng giữa để ma lại gần rồi đóng băng; người bóng chạm vào từng con')
    this.pad(d, 13)
    for (const s of [-1, 1]) this.solid('wall', s * 6.2, this.y + 2, z - d / 2, 0.6, 2, d - 1)
    for (let i = 0; i < n; i++) this.l.ghosts.push({ x: ((i % 3) - 1) * 3.4, y: this.y, z: z - 11 - Math.floor(i / 3) * 2.4, zone: f, z0: z - 1.5, z1: z - d + 1.5 })
    const g = this.door(z - d + 1, f)
    this.star(4.4, 1, z - 13)
    this.a({ go: [0, z - 5], act: true }, { hold: f }, { go: [-0.6, z - d + 2.8] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - d - 1.6] })
    this.b({ go: [1.2, z - 3] }, { hunt: f }, { go: [0.6, z - d + 2.8] }, { hold: 'at:' + g, act: false }, { go: [0.6, z - d - 1.6] })
    this.z -= d
  }
  /** Vực rộng chỉ người có dù bay qua được; bên kia có nút nâng cầu cho bạn. */
  glide(len = 7.2) {
    const k = this.id('k'), z = this.z, e = z - 4
    this.tip('Bung dù bay qua vực rồi hạ cầu cho bạn', 'Nhảy sát mép rồi giữ luôn nút khả năng tới khi sang bờ kia')
    this.pad(4)
    const br = this.solid('bridge', 0, this.y - 7, e - len / 2, 3, 0.6, len, { mv: { dx: 0, dy: 7, dz: 0, f: k, sp: 7 } })
    this.star(0, 1.9, e - len * 0.5)
    this.z = e - len
    this.pad(6)
    this.l.plates.push({ x: 0, y: this.y, z: this.z - 3, need: 'any', f: k, latch: true })
    this.b({ go: [0, e + 1.6] }, { go: [0, this.z - 1.4], act: true }, { go: [0, this.z - 3] }, { go: [1.6, this.z - 4.4] })
    this.a({ go: [0, e + 0.9] }, { hold: 'at:' + br, act: false }, { go: [0, this.z - 2] })
    this.z -= 6
  }
  /** Các bệ chạy ngang ngược chiều nhau, chỉ thẳng hàng trong nháy mắt. */
  clockWalk(n = 3) {
    const k = this.id('k'), z = this.z, e = z - 4, way: [number, number][] = []
    this.tip('Ngưng giờ đúng lúc các bệ thẳng hàng', 'Đợi các bệ vào giữa lối đi mới giữ nút, giữ tới khi bạn qua và giẫm nút')
    this.pad(4)
    let id = ''
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, c = e - 2.4 - i * 4; way.push([0, c]); id = this.solid('lift', s * 4.6, this.y, c, 3.4, 0.6, 3, { mv: { dx: -s * 9.2, dy: 0, dz: 0, f: '', sp: 7.5, loop: true, wait: 0.15, stop: { f: k, p: 0.5 } } }) }
    this.star(0, 1, way[n >> 1][1])
    this.z = e - n * 4 - 0.8
    this.pad(6)
    this.l.plates.push({ x: 0, y: this.y, z: this.z - 3, need: 'any', f: k, latch: true })
    this.a({ go: [-1.4, e + 1.4] }, { hold: 'mid:' + id, act: false }, { hold: k }, { go: [0, e + 0.8] }, { hold: 'mid:' + id, act: false }, ...way.map((q) => ({ go: q })), { go: [-1.4, this.z - 2] })
    this.b({ go: [0, e + 0.8] }, { hold: 'lit', act: false }, ...way.map((q) => ({ go: q })), { go: [0, this.z - 3] }, { go: [1.6, this.z - 4.4] })
    this.z -= 6
  }
  /** Cửa sập liên hồi: ngưng giờ lúc cửa đang mở cho bạn chui qua. */
  clockGate() {
    const k = this.id('k'), z = this.z
    this.tip('Cửa sập liên hồi: ngưng giờ lúc cửa đang mở', 'Nhìn cửa hạ xuống hẳn rồi hãy giữ nút')
    this.pad(13)
    this.door(z - 7, '', false)
    const g = this.solid('gate', 0, this.y + WH - 0.2, z - 7, 3.4, WH - 0.2, 0.6, { mv: { dx: 0, dy: -WH + 0.1, dz: 0, f: '', sp: 13, loop: true, wait: 0.12, stop: { f: k, p: 1 } } })
    this.l.plates.push({ x: 3.2, y: this.y, z: z - 10.5, need: 'any', f: k, latch: true })
    this.star(-3.8, 1, z - 10.5)
    this.a({ go: [-2.6, z - 3.4] }, { hold: 'sunk:' + g, act: false }, { hold: k }, { go: [0, z - 4.6] }, { hold: 'sunk:' + g, act: false }, { go: [-0.6, z - 11] })
    this.b({ go: [0, z - 5.4] }, { hold: 'lit', act: false }, { go: [0, z - 9.4] }, { go: [3.2, z - 10.5] }, { go: [1.4, z - 11.8] })
    this.z -= 13
  }
  /** Kim đồng hồ quay quá nhanh để nhảy né, phải ngưng giờ mới qua được. */
  clockHand() {
    const k = this.id('k'), z = this.z, c = z - 6.2
    this.tip('Kim quay quá nhanh: ngưng giờ rồi hãy đi', 'Giữ nút lúc kim nằm dọc theo lối đi để chừa đường cho bạn')
    this.solid('pad', 0, this.y, c, 12, 1, 12.4)
    this.l.spins.push({ x: 0, y: this.y, z: c, r: 5.1, sp: 5.2, off: k })
    this.z -= 12.4
    this.pad(5)
    this.l.plates.push({ x: 3, y: this.y, z: this.z - 2.6, need: 'any', f: k, latch: true })
    this.star(0, 1.9, c)
    this.a({ go: [-5.2, z - 0.6] }, { hold: 'hand', act: false }, { hold: k }, { go: [-3, c] }, { go: [-1, this.z - 2.6] })
    this.b({ go: [5.2, z - 0.6] }, { hold: 'lit', act: false }, { go: [4.6, c] }, { go: [3, this.z - 2.6] }, { go: [1.4, this.z - 3.6] })
    this.z -= 5
  }
  /** Vực rất rộng có một bệ chạy giữa chừng: người này ngưng bệ, người kia bay hai chặng. */
  timeGlide() {
    const k = this.id('k'), z = this.z, e = z - 4, gap = 6.8, c = e - gap - 1.7
    this.tip('Ngưng bệ ở giữa vực rồi bay hai chặng', 'Ngưng giờ khi bệ ở chính giữa; người dù bay tới bệ, nhảy tiếp rồi bung dù lần nữa')
    this.pad(4)
    const m = this.solid('lift', -5.2, this.y, c, 3.8, 0.6, 3.4, { mv: { dx: 10.4, dy: 0, dz: 0, f: '', sp: 5.5, loop: true, wait: 0.15, stop: { f: k, p: 0.5 } } })
    this.z = e - gap * 2 - 3.4
    const br = [e - gap / 2, this.z + gap / 2].map((q) => this.solid('bridge', 0, this.y - 7, q, 3, 0.6, gap, { mv: { dx: 0, dy: 7, dz: 0, f: k, sp: 7 } }))
    this.star(0, 1.9, e - gap / 2)
    this.pad(6)
    this.l.plates.push({ x: 0, y: this.y, z: this.z - 3, need: 'any', f: k, latch: true })
    this.a({ go: [-2, e + 1.4] }, { hold: 'mid:' + m, act: false }, { hold: k }, { go: [0, e + 0.9] }, { hold: 'at:' + br[1], act: false }, { hold: 'mid:' + m, act: false }, { go: [0, this.z - 2] })
    this.b({ go: [0, e + 1.6] }, { hold: 'lit', act: false }, { go: [0, c], act: true }, { go: [0, this.z - 1.4], act: true }, { go: [0, this.z - 3] }, { go: [1.6, this.z - 4.4] })
    this.z -= 6
  }
  // ---- Chương 5: vai 0 là lửa, vai 1 là nước
  /** Lời giải cho vai r. */
  s(r: number, ...s: Step[]) { this.l.steps[r].push(...s) }
  pool(x: number, z: number, w: number, d: number, el: 0 | 1 | 2, f?: string) { this.l.pools.push({ x, y: this.y, z, w, d, el, f }) }
  gem(el: 0 | 1, x: number, z: number, y = 1) { this.l.stars.push({ x, y: this.y + y, z, el }) }
  /** Từng hàng ô: F dung nham, W nước, G nhựa độc. Mỗi người tìm đường theo ô của mình. */
  tiles(rows: string[], len = 6.8) {
    this.tip('Đỏ đi đường lửa, xanh đi đường nước, màu tím thì ai cũng phải tránh', 'Mỗi người chỉ bước lên ô cùng màu với mình ở từng hàng')
    const dry = 2.8, d = dry + rows.length * (len + dry)
    this.pad(d, 11)
    rows.forEach((row, i) => {
      const w = 11 / row.length, z = this.z - dry - i * (len + dry) - len / 2
      ;[...row].forEach((c, k) => {
        const x = -5.5 + w * (k + 0.5), el = 'FWG'.indexOf(c) as 0 | 1 | 2
        this.pool(x, z, w, len, el)
        if (el < 2) { this.s(el, { go: [x, z + len / 2 + 1.3] }, { go: [x, z - len / 2 - 1.2] }); if (i === rows.length - 1 || i === 0) this.gem(el as 0 | 1, x, z) }
      })
    })
    this.z -= d
  }
  /** Rãnh nhựa độc chắn ngang, ai cũng phải nhảy. */
  goo(n = 2, wide = 2.4) {
    const dry = 2.7, d = 2 + n * (wide + dry), z = this.z
    this.tip('Nhựa tím hại cả hai, hãy nhảy qua', 'Lấy đà và nhảy sát mép rãnh')
    this.pad(d, 11)
    for (let i = 0; i < n; i++) { const c = z - 2 - wide / 2 - i * (wide + dry); this.pool(0, c, 11, wide, 2); for (const r of [0, 1] as const) { this.s(r, { go: [r ? 2 : -2, c + wide / 2 + 1.2] }, { go: [r ? 2 : -2, c - wide / 2 - dry / 2] }); if (i === n - 1) this.gem(r, r ? 2 : -2, c, 1.9) } }
    this.z -= d
  }
  /** Hồ lớn đổi dòng: người đi trước giẫm nút bên kia thì hồ hợp với người đi sau. */
  swap(first: 0 | 1, len = 8) {
    const f = this.id('f'), z = this.z, c = z - 2.6 - len / 2, e = z - 2.6 - len, next = (1 - first) as 0 | 1
    this.tip('Qua được rồi thì giẫm nút để hồ đổi dòng cho bạn', 'Người cùng màu hồ qua trước rồi đứng yên trên nút cho tới khi bạn qua')
    this.pad(len + 7.6, 11)
    this.pool(0, c, 11, len, first, f)
    const i = this.l.pools.length - 1
    this.l.plates.push({ x: 3.4, y: this.y, z: e - 2.6, need: 'any', f, latch: false })
    this.gem(first, -2.4, c); this.gem(next, 0.6, c)
    this.s(first, { go: [-2.4, z - 1.2] }, { go: [-2.4, e - 1.2] }, { go: [3.4, e - 2.6] }, { hold: 'past:' + (e - 0.6), act: false }, { go: [1.6, e - 4] })
    this.s(next, { go: [0.6, z - 1.2] }, { hold: `pool:${i}:${next}`, act: false }, { go: [0.6, e - 1.4] }, { go: [-1.6, e - 4] })
    this.z = e - 5
  }
  /** Hai hành lang song song, mỗi người giẫm nút mở đường cho người kia. kind: cửa đá hay hồ đổi dòng. */
  relay(n = 2, kind: 'gate' | 'pool' = 'gate') {
    const z = this.z, step = kind === 'gate' ? 7 : 9.8, d = (kind === 'gate' ? 11 : 12.6) + step * (n - 1) + (kind === 'gate' ? 0 : 0.8), X = [-2.9, 2.9]
    this.tip(kind === 'gate' ? 'Đứng trên nút thì cửa bên kia mở, thay nhau mà tiến' : 'Đứng trên nút thì hồ bên kia đổi dòng, thay nhau mà tiến', 'Một người đứng nút cho bạn tiến, bạn tới nút của mình thì đến lượt bạn giữ')
    this.pad(d, kind === 'gate' ? WIDE : 11)
    this.solid('wall', 0, this.y + 3, z - d / 2, 0.6, 3, d - 1)
    for (let i = 0; i < n; i++) {
      const g = z - 4.6 - i * step, pa = this.id('p'), pb = this.id('p'), far = kind === 'gate' ? g - 3.9 : g - 6.9
      this.l.plates.push({ x: X[0], y: this.y, z: i ? g + 2.9 : z - 2.4, need: 'any', f: pa, latch: false }, { x: X[1], y: this.y, z: far, need: 'any', f: pb, latch: false })
      const w = [0, 1].map((r) => {
        const x = X[r], el = r as 0 | 1, f = r ? pa : pb
        if (kind === 'gate') { this.pool(x, g - 1.7, 5.1, 2, el); this.gem(el, x + (r ? 1.5 : -1.5), g - 1.7); return 'at:' + this.solid('gate', x, this.y + WH - 0.2, g, 5.1, WH - 0.2, 0.6, { mv: { dx: 0, dy: -WH + 0.1, dz: 0, f, sp: 5 } }) }
        this.pool(x, g - 2.4, 5.1, 6.4, (1 - r) as 0 | 1, f); this.gem(el, x, g - 2.4); return `pool:${this.l.pools.length - 1}:${r}`
      })
      if (kind === 'gate') for (const q of [-1, 1]) this.solid('wall', q * 6.48, this.y + WH, g, 2.05, WH, 0.8)
      const wait = kind === 'gate' ? g + 1.2 : g + 1.6
      this.a({ go: [X[0], i ? g + 2.9 : z - 2.4] }, { hold: 'past:' + (far + 1.4), act: false }, { go: [X[0], wait] }, { hold: w[0], act: false }, { go: [X[0], far] })
      this.b({ go: [X[1], wait] }, { hold: w[1], act: false }, { go: [X[1], far] }, { hold: 'past:' + (far + 1.4), act: false })
    }
    this.z -= d
  }
  /** Vực có hai cầu: lò than nâng cầu bên này, đài sen nâng cầu bên kia. first là người qua trước. */
  brazier(len = 9, first: 0 | 1 = 1) {
    const m = this.id('m'), k = this.id('m'), z = this.z, e = z - 5, last = (1 - first) as 0 | 1
    this.tip(first ? 'Nhóm lò than thì cầu nổi lên, bạn qua rồi tưới sen cho mình' : 'Tưới đài sen thì cầu nổi lên, bạn qua rồi nhóm lò cho mình', first ? 'Quay mặt về lò và giữ nút; bạn qua cầu rồi quay lại tưới sen bên kia' : 'Quay mặt về đài sen và giữ nút; bạn qua cầu rồi nhóm lò bên kia')
    this.pad(5)
    const br = this.solid('bridge', 0, this.y - 7, e - len / 2, 3, 0.6, len, { mv: { dx: 0, dy: 7, dz: 0, f: `${m}|${k}`, sp: 9 } })
    this.l.mills.push({ x: 4.3, y: this.y, z: z - 2.6, f: m, role: last })
    this.gem(first, 0, e - len * 0.3); this.gem(last, 0, e - len * 0.7)
    this.z = e - len
    this.pad(6)
    this.l.mills.push({ x: -4.3, y: this.y, z: this.z - 3, f: k, role: first })
    this.s(last, { go: [1.6, z - 2.6] }, { hold: 'past:' + (this.z - 0.6), face: [4.3, z - 2.6] }, { go: [0, e + 0.9] }, { hold: 'lit', act: false }, { hold: 'at:' + br, act: false }, { go: [0, this.z - 1.6] }, { go: [1.4, this.z - 4.6] })
    this.s(first, { go: [0, e + 0.9] }, { hold: 'at:' + br, act: false }, { go: [0, this.z - 1.6] }, { go: [-1.6, this.z - 3] }, { hold: 'past:' + (this.z - 0.6), face: [-4.3, this.z - 3] }, { go: [-1.4, this.z - 4.6] })
    this.z -= 6
  }
  /** Một rãnh đá: hồ của ai người nấy đẩy. */
  private block(x: number, z: number, end: number, el: 0 | 1, w = 4) {
    this.pool(x, (z + 1.7 + end + 1.4) / 2, w, z + 1.7 - end - 1.4, el)
    return this.solid('block', x, this.y + 1.5, z, 2, 1.5, 2, { push: { end, el } })
  }
  /** Mỗi người đẩy một khối đá qua hồ của mình, đè đủ hai nút thì cửa mở. */
  blocks(len = 5) {
    const p = this.id('p'), q = this.id('p'), k = this.id('k'), z = this.z, s = z - 3.6, e = s - len
    this.tip('Đẩy khối đá theo rãnh tới đè lên nút', 'Đứng sau khối đá và đi thẳng tới, mỗi người một khối')
    this.pad(len + 10, 11)
    ;[p, q].forEach((f, r) => {
      const x = r ? 3.3 : -3.3, id = this.block(x, s, e, r as 0 | 1)
      this.l.plates.push({ x, y: this.y, z: e, need: 'any', f, latch: false })
      this.gem(r as 0 | 1, r ? 0.7 : -0.7, e - 0.2, 1)
      this.s(r, { go: [x, z - 1.2] }, { shove: id }, { go: [x, s - len + 2.2] }, { go: [r ? 0.8 : -0.8, e + 1.6] }, { hold: k, act: false })
    })
    this.l.latches.push({ f: `${p}&${q}`, out: k, t: 0.3 })
    const g = this.door(e - 3, k)
    this.a({ go: [-0.6, e - 1.4] }, { hold: 'at:' + g, act: false }, { go: [-0.6, e - 5] })
    this.b({ go: [0.6, e - 1.4] }, { hold: 'at:' + g, act: false }, { go: [0.6, e - 5] })
    this.z = e - 6.4
  }
  /** Bậc cao: người này đẩy đá làm bệ cho người kia trèo lên gọi thang. */
  climb(el: 0 | 1, len = 4.4) {
    const k = this.id('k'), z = this.z, up = 3, face = z - 2.8 - len - 1, up2 = (1 - el) as 0 | 1
    this.tip('Đẩy khối đá sát vách để bạn trèo lên, rồi bạn thả thang xuống', 'Đẩy đá chạm vách; bạn nhảy lên đá rồi nhảy tiếp lên bậc cao')
    this.pad(len + 4, 11)
    const id = this.block(3.2, z - 2.8, face + 1, el, 4.4)
    this.solid('ledge', 0, this.y + up, face - 5, 11, 6, 10)
    const lift = this.solid('lift', -3.7, this.y + 0.12, face + 1.4, 2.4, 0.3, 2.4, { mv: { dx: 0, dy: up - 0.12, dz: 0, f: k, sp: 2.2, loop: true } })
    this.gem(up2, 3.2, face + 1, 2.6); this.gem(el, 3.2, (z - 2.8 + face + 1) / 2 + 0.6)
    this.y += up
    this.l.plates.push({ x: 0, y: this.y, z: face - 4, need: 'any', f: k, latch: true })
    this.s(el, { go: [3.2, z - 0.8] }, { shove: id }, { go: [3.2, face + 3.6] }, { go: [-1, face + 1.9] }, { hold: 'low:' + lift, act: false }, { go: [-3.7, face + 1.4] }, { hold: 'at:' + lift, act: false }, { go: [-3.7, face - 2] }, { go: [-1.4, face - 7.4] })
    this.s(up2, { go: [0, face + 1] }, { hold: 'pushed:' + id, act: false }, { go: [3.2, face + 1] }, { go: [3.2, face - 2] }, { go: [0, face - 4] }, { go: [1.4, face - 7.4] })
    this.z = face - 10
  }
  /** Bè đá trên hồ nhựa: hai cần gạt hai bờ gọi cùng một chiếc bè. */
  ferry(len = 12, first: 0 | 1 = 1) {
    const f = this.id('f'), z = this.z, e = z - 4, w = e - len, last = 1 - first
    this.tip('Đứng cạnh cần gạt rồi bấm nút: bè chạy sang bờ kia', 'Một người lên bè, người kia gạt cần; sang rồi thì gạt cần bên kia cho bạn')
    this.pad(len + 9, 11)
    this.pool(0, e - len / 2, 11, len, 2)
    const b = this.solid('lift', 0, this.y + 0.25, e - 1.2, 3.6, 0.3, 2.8, { mv: { dx: 0, dy: 0, dz: -(len - 2.4), f, sp: 4.2 } })
    this.l.levers.push({ x: 4, y: this.y, z: e + 1.4, f }, { x: -4, y: this.y, z: w - 1.4, f })
    this.gem(first, 0, e - len * 0.4, 1.3); this.gem(last as 0 | 1, 0, e - len * 0.62, 1.3)
    this.s(last, { go: [2.9, e + 1.4] }, { hold: 'on:' + b, act: false }, { flip: f, v: true }, { hold: 'p1:' + b, act: false }, { go: [0, e + 1] }, { hold: 'p0:' + b, act: false }, { go: [0, e - 1.2] }, { hold: 'p1:' + b, act: false }, { go: [0, w - 1.6] }, { go: [1.6, w - 3.6] })
    this.s(first, { go: [0, e + 1] }, { hold: 'p0:' + b, act: false }, { go: [0, e - 1.2] }, { hold: 'p1:' + b, act: false }, { go: [0, w - 1.4] }, { go: [-2.9, w - 1.4] }, { flip: f, v: false }, { hold: 'on:' + b, act: false }, { hold: 'p0:' + b, act: false }, { flip: f, v: true }, { go: [-1.6, w - 3.6] })
    this.z = w - 5
  }
  /** Nồi hơi: lửa đun, nước châm cùng lúc thì hơi đẩy thang lên tầng trên. */
  steam(t = 2.4) {
    const a = this.id('m'), b = this.id('m'), k = this.id('k'), z = this.z, c = z - 5, up = 3.6
    this.tip('Một người đun, một người châm nước, cùng lúc thì nồi hơi chạy', 'Hai người đứng hai bên nồi, quay mặt vào nhau và giữ nút cùng lúc')
    this.pad(11, 11)
    this.l.mills.push({ x: 0, y: this.y, z: c, f: a, role: 0, pot: true }, { x: 0, y: this.y, z: c, f: b, role: 1, pot: true })
    this.l.pots.push({ x: 0, y: this.y, z: c, f: k })
    this.l.latches.push({ f: `${a}&${b}`, out: k, t })
    this.solid('wall', 0, this.y + 2.6, c, 2.2, 2.6, 2.2, { id: this.id('pot') })
    this.pool(-3.6, c, 3.4, 3, 0); this.pool(3.6, c, 3.4, 3, 1)
    const lift = this.solid('lift', 0, this.y + 0.12, z - 9.4, 5, 0.3, 2.8, { mv: { dx: 0, dy: up - 0.12, dz: 0, f: k, sp: 2.2, loop: true, wait: 2 } })
    this.solid('ledge', 0, this.y + up, z - 15.2, 11, 6.6, 8.6)
    for (const r of [0, 1] as const) { const x = r ? 3 : -3; this.gem(r, x * 1.5, c); this.s(r, { go: [x, z - 1.4] }, { go: [x, c] }, { hold: k, face: [0, c] }, { go: [x, c - 2.4] }, { hold: 'low:' + lift, act: false }, { go: [r ? 1.3 : -1.3, z - 9.4] }, { hold: 'at:' + lift, act: false }, { go: [r ? 1.3 : -1.3, z - 13] }) }
    this.y += up
    this.z = z - 19.5
  }
  /** Các hàng vòi phun theo nhịp. Chữ F, W, G là loại vòi. */
  vents(rows: string, per = 1.9) {
    const z = this.z, step = 4.4, d = 3 + rows.length * step
    this.tip('Vòi phun theo nhịp: vòi cùng hệ thì cứ đi, vòi khác hệ thì đợi tắt', 'Đếm nhịp: vòi vừa tắt là chạy qua ngay')
    this.pad(d, 11)
    ;[...rows].forEach((c, i) => {
      const y = z - 3 - i * step, el = 'FWG'.indexOf(c) as 0 | 1 | 2, n = this.l.jets.length
      this.l.jets.push({ x: 0, y: this.y, z: y, w: 12.4, el, per, ph: (i * 1.3) % (2 * per) })
      for (const r of [0, 1] as const) { const x = r ? 2 : -2; this.s(r, { go: [x, y + 1.7] }); if (el !== r) this.s(r, { hold: 'jet:' + n, act: false }); this.s(r, { go: [x, y - 1.7] }); if (i === rows.length - 1) this.gem(r, x * 1.9, y - 1.6) }
    })
    this.z -= d
  }
  // ---- Đoạn dùng chung mọi chương: rượt đuổi, đi bè, sân đấu, trùm
  /** Khối lăn đuổi phía sau: chạy qua chuỗi bục, rơi hay bị đè là cả hai làm lại. */
  chase(n = 6) {
    const f = this.id('c'), z = this.z, e = z - 7, way: [number, number][] = []
    this.tip('Chạy mau, khối lăn đang đuổi theo!', 'Nhảy sát mép từng bục, đừng đứng lại chờ sao')
    this.pad(7)
    for (let i = 0; i < n; i++) { const x = i % 2 ? 1.5 : -1.5, c = e - 2.2 - 2.1 - i * 6.3; this.solid('step', x, this.y, c, 6.4, 0.8, 4.2); way.push([x, c]); if (i % 3 === 1) this.star(x * 2.4, 1, c) }
    this.z = e - n * 6.3 - 2.2
    this.pad(9)
    this.l.chases.push({ z0: z - 4, z1: this.z - 4, y: this.y, sp: 3.3, f })
    for (const r of [0, 1] as const) this.s(r, { go: [r ? 1 : -1, z - 5.6] }, ...way.map(([x, c]) => ({ go: [x + (r ? 0.9 : -0.9), c] as [number, number] })), { go: [r ? 1.2 : -1.2, this.z - 5.5] })
    this.z -= 9
  }
  /** Bè chở cả hai qua vực dài, dọc đường phải nhảy qua xà. */
  ride(len = 20) {
    const f = this.id('r'), z = this.z, e = z - 5
    this.tip('Cả hai cùng lên bè rồi nhảy qua các thanh chắn', 'Đủ hai người bè mới chạy; thấy thanh chắn tới gần thì nhảy tại chỗ')
    this.pad(5)
    const id = this.solid('lift', 0, this.y, e - 2.6, 5.4, 0.6, 5, { mv: { dx: 0, dy: 0, dz: -(len - 5.2), f, sp: 2.6 } })
    this.l.rides.push({ id, f })
    for (let q = e - 8, i = 0; q > e - len + 2; q -= 6.5, i++) { this.solid('beam', 0, this.y + 0.55, q, 6.2, 0.45, 0.45); this.star(i % 2 ? 1.6 : -1.6, 2.1, q) }
    this.z = e - len
    this.pad(6)
    for (const r of [0, 1] as const) this.s(r, { go: [r ? 1.2 : -1.2, e - 2.8] }, { hold: 'at:' + id, act: false }, { go: [r ? 1.2 : -1.2, this.z - 3] })
    this.z -= 6
  }
  /** Sân rộng có hai nút xuất phát ở hai góc: muốn thi thì cùng đứng lên, không thì đi thẳng. */
  mini(kind: Mini['kind']) {
    const z = this.z
    this.tip('Sân đấu nhỏ: hai người cùng đứng lên hai ô góc để thi, hoặc đi tiếp', 'Không bắt buộc: cứ đi thẳng là qua')
    this.solid('pad', 0, this.y, z - 7, 21, 3, 14)
    this.l.minis.push({ y: this.y, z: z - 7, kind })
    this.z -= 14
    for (const r of [0, 1] as const) this.s(r, { go: [r ? 1.3 : -1.3, this.z + 1.5] })
  }
  // ---- Chương Đầm nấm: vai 0 khổng lồ, vai 1 tí hon
  /** Lỗ chuột chỉ người tí hon chui lọt. */
  hole() {
    const k = this.id('k'), z = this.z, w = z - 8
    this.tip('Người tí hon chui qua lỗ chuột rồi bấm nút mở cửa', 'Giữ nút để nhỏ lại, chui lỗ bên trái rồi đứng lên nút phía sau tường')
    this.pad(13)
    this.solid('wall', -5.65, this.y + WH, w, 3.7, WH, 0.8); this.solid('wall', -1.95, this.y + WH, w, 0.5, WH, 0.8); this.solid('wall', -3, this.y + WH, w, 1.6, WH - 0.85, 0.8); this.solid('wall', 4.6, this.y + WH, w, 5.8, WH, 0.8)
    const g = this.solid('gate', 0, this.y + WH - 0.2, w, 3.4, WH - 0.2, 0.6, { mv: { dx: 0, dy: -WH + 0.1, dz: 0, f: k, sp: 4 } })
    this.l.plates.push({ x: -3, y: this.y, z: z - 11, need: 'any', f: k, latch: true })
    this.star(-5.5, 1, z - 11)
    this.a({ go: [0, z - 5] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - 11.5] })
    this.b({ go: [-3, z - 6] }, { go: [-3, z - 9.6], act: true }, { go: [-3, z - 11] }, { hold: 'at:' + g, act: false }, { go: [0.8, z - 12] })
    this.z -= 13
  }
  /** Lời giải cho một cú bế ném: A đứng ở (x, z) quay về -z, B đứng ngay trước mặt. */
  private toss1(x: number, z: number, land: number) {
    this.s(1, { go: [x, z - 1.2] }, { hold: 'carried', act: true }, { hold: 'me:' + land, act: true })
    this.s(0, { go: [x, z] }, { hold: 'carry', face: [x, z - 30] }, { hold: 'thrown', act: false })
  }
  /** Cửa đóng kín: bế bạn ném qua tường để bấm nút bên kia. */
  toss() {
    const k = this.id('k'), z = this.z, w = z - 8
    this.tip('Người khổng lồ bế bạn tí hon rồi ném qua tường', 'Tí hon giữ nút cho nhỏ lại; khổng lồ đứng ngay sau, giữ nút để bế, quay mặt vào tường rồi thả nút')
    this.pad(17)
    const g = this.door(w, k)
    this.l.plates.push({ x: 3.6, y: this.y, z: z - 12.6, need: 'any', f: k, latch: true })
    this.star(-4.5, 1, z - 12.5)
    this.toss1(3.6, z - 3.4, w - 1)
    this.b({ go: [3.6, z - 12.6] }, { hold: k, act: false }, { go: [0.8, z - 14] })
    this.a({ hold: 'at:' + g, act: false }, { go: [-0.6, z - 14] })
    this.z -= 17
  }
  /** Vực quá rộng để nhảy: ném bạn sang rồi bạn hạ cầu. */
  tossGap(len = 6.4) {
    const k = this.id('k'), z = this.z, e = z - 5
    this.tip('Vực rộng quá: ném bạn tí hon sang để hạ cầu', 'Đứng gần mép, bế bạn lên rồi quay mặt sang bờ kia và thả nút')
    this.pad(5)
    const br = this.solid('bridge', 0, this.y - 7, e - len / 2, 3, 0.6, len, { mv: { dx: 0, dy: 7, dz: 0, f: k, sp: 7 } })
    this.star(0, 3.4, e - len / 2)
    this.z = e - len
    this.pad(9)
    this.l.plates.push({ x: 3.4, y: this.y, z: this.z - 5, need: 'any', f: k, latch: true })
    this.toss1(0, e + 1.4, e - len - 0.3)
    this.b({ go: [3.4, this.z - 5] }, { hold: k, act: false }, { go: [1.2, this.z - 7] })
    this.a({ hold: 'at:' + br, act: false }, { go: [-1.2, this.z - 7] })
    this.z -= 9
  }
  /** Cầu lá chỉ chịu nổi người tí hon. */
  leafBridge(len = 8) {
    const k = this.id('k'), z = this.z, e = z - 5
    this.tip('Chiếc lá chỉ chịu nổi người tí hon', 'Giữ nút cho nhỏ, đi hết chiếc lá bên trái rồi giẫm nút hạ cầu cho bạn')
    this.pad(5)
    this.solid('leaf', -3, this.y, e - len / 2, 2.6, 0.3, len)
    const br = this.solid('bridge', 2, this.y - 7, e - len / 2, 3, 0.6, len, { mv: { dx: 0, dy: 7, dz: 0, f: k, sp: 7 } })
    this.star(-3, 0.9, e - len / 2)
    this.z = e - len
    this.pad(7)
    this.l.plates.push({ x: -3, y: this.y, z: this.z - 3, need: 'any', f: k, latch: true })
    this.b({ go: [-3, e + 0.9] }, { go: [-3, this.z - 1.6], act: true }, { go: [-3, this.z - 3] }, { hold: k, act: false }, { go: [-1.2, this.z - 5] })
    this.a({ go: [2, e + 1] }, { hold: 'at:' + br, act: false }, { go: [2, this.z - 1.5] }, { go: [1.4, this.z - 5] })
    this.z -= 7
  }
  // ---- Chương Đỉnh tuyết: vai 0 đổi chỗ, vai 1 đắp băng
  /** Vực không thể nhảy qua nếu không có bệ băng: A qua, đổi chỗ, B đắp lại cho A. */
  iceGap(len = 8) {
    const z = this.z, e = z - 5, far = e - len, c1 = e - 2.9, c2 = far + 2.9
    this.tip('Đắp băng làm bệ, bạn qua rồi đổi chỗ cho nhau', 'Người đắp đứng sát mép. Bạn qua tới bờ kia bấm đổi chỗ, rồi đắp một bệ nữa cho bạn')
    this.pad(5)
    this.star(0, 2, e - len / 2)
    this.z = far
    this.pad(8)
    this.s(1, { go: [0, e + 0.7] }, { use: [0, e - 20] }, { hold: 'past:' + (far - 0.6), act: false }, { hold: 'me:' + (far + 0.2), act: false }, { go: [0, far - 0.7] }, { use: [0, far + 20] }, { hold: 'past:' + (far - 0.9), act: false }, { go: [1.4, far - 4.5] })
    this.s(0, { go: [0, e + 2.6] }, { hold: 'block:' + c1, act: false }, { go: [0, c1] }, { go: [0, far - 1.6] }, { use: [0, far - 30] }, { hold: 'block:' + c2, act: false }, { go: [0, c2] }, { go: [0, far - 2.2] }, { go: [-1.4, far - 4.5] })
    this.z -= 8
  }
  /** Tường chắn ngang không cửa: đắp bậc cho bạn trèo, rồi bạn đổi chỗ cho mình. */
  iceWall() {
    const z = this.z, w = z - 8, c = w + 1.85
    this.tip('Tường không có cửa: đắp băng làm bậc mà trèo', 'Đắp bậc sát tường, bạn trèo qua trước rồi bấm đổi chỗ; sau đó bạn trèo nốt')
    this.pad(14)
    this.solid('wall', 0, this.y + WH, w, WIDE, WH, 0.8)
    this.star(-4.5, 1, z - 11)
    this.s(1, { go: [0, c + 3.6] }, { use: [0, z - 30] }, { hold: 'me:' + (w - 1), act: false }, { go: [1.4, z - 11.5] })
    this.s(0, { go: [0, z - 1] }, { hold: 'block:' + c, act: false }, { go: [0, c] }, { go: [0, w - 2.6] }, { use: [0, w - 30] }, { hold: 'past:' + (w - 1), act: false }, { go: [0, c] }, { go: [0, w - 2.6] }, { go: [-1.4, z - 11.5] })
    this.z -= 14
  }
  /** Nút chỉ người đổi chỗ đè được nằm sau cửa: bạn đi vào trước, rồi đổi chỗ. */
  swapGate() {
    const p = this.id('p'), k = this.id('k'), z = this.z, w = z - 8
    this.tip('Nút xanh bên kia cửa chỉ người đổi chỗ đè được', 'Một người đứng giữ cửa cho bạn vào trong, rồi người đó bấm đổi chỗ')
    this.pad(15)
    const g = this.door(w, `${p}|${k}`)
    this.l.plates.push({ x: -4, y: this.y, z: z - 3.6, need: 'any', f: p, latch: false }, { x: 3.6, y: this.y, z: z - 11.4, need: 'any', f: k, latch: true, who: 0 })
    this.star(-4.5, 1, z - 12)
    this.s(0, { go: [-4, z - 3.6] }, { hold: 'past:' + (z - 10.3), act: false }, { use: [-4, z - 30] }, { go: [3.6, z - 11.4] }, { hold: k, act: false }, { go: [-1, z - 13] })
    this.s(1, { go: [0, z - 6] }, { hold: 'at:' + g, act: false }, { go: [1.4, z - 11] }, { hold: 'back:' + (z - 6), act: false }, { hold: k, act: false }, { go: [0.8, z - 6] }, { go: [0.8, z - 13] })
    this.z -= 15
  }
  // ---- Trùm cuối chương: ba hiệp, mỗi hiệp một thế khác
  boss() {
    const z = this.z, ch = this.l.ch, y = this.y, bz = z - 13, f = this.id('B'), need: string[] = []
    const T = ['Đè nút quả tạ và thổi chong chóng cùng lúc để bắn trùm', 'Đẩy xe sắt vào trùm khi bạn giữ nút phá khiên', 'Đèn và bóng hợp sức quét sạch bầy ma của trùm', 'Ngưng kim quay để bạn đứng lên nút đang sáng', 'Nhóm lò và tưới sen cùng lúc để bắn hơi vào trùm', 'Bế bạn tí hon ném trúng đầu trùm', 'Đắp băng và đổi chỗ để đè đủ hai nút']
    this.tip(T[ch], 'Vòng đỏ dưới chân là sắp bị giẫm: chạy ra khỏi vòng rồi làm tiếp')
    this.pad(23, 17)
    for (const s of [-1, 1]) this.solid('wall', s * 8.2, y + 0.9, z - 10.5, 0.6, 0.9, 19)
    const at = (i: number) => (p: Step) => ({ ...p, till: i + 1 } as Step)
    const P = (x: number, pz: number, fl: string, o: Partial<Plate> = {}) => this.l.plates.push({ x, y: o.y ?? y, z: pz, need: 'any', f: fl, latch: false, ...o })
    for (let i = 0; i < 3; i++) {
      const s = i % 2 ? -1 : 1, t = at(i), A = (...q: Step[]) => this.s(0, ...q.map(t)), B = (...q: Step[]) => this.s(1, ...q.map(t)), done: Step = { hold: 'boss:' + (i + 1), act: false }
      const a = this.id('n'), b = this.id('n')
      if (ch === 0) {
        const pz = z - 5 - i * 3.6
        P(s * 4.6, pz, a, { need: 'stone' }); this.l.mills.push({ x: -s * 6.8, y, z: pz, f: b })
        need.push(`${a}&${b}`)
        A({ go: [-s * 3.6, pz] }, { hold: 'boss:' + (i + 1), face: [-s * 6.8, pz] })
        B({ go: [s * 4.6, pz] }, { hold: 'boss:' + (i + 1) })
      } else if (ch === 1) {
        const home = z - 4.4
        if (!i) { this.solid('cart', 0, y + 1.1, home, 2.6, 1.1, 2, { id: f + 'c', cart: { ax: 'z', min: bz + 2.4, max: home, home } }); this.star(0, 2.4, z - 8) }
        P(s * 5.6, z - 8 - i * 2.4, a); need.push(`${a}&far:${f}c`)
        A({ go: [s * 5.6, z - 8 - i * 2.4] }, done)
        B({ go: [0, z - 2] }, { hold: a, act: false }, { hold: 'boss:' + (i + 1), face: [0, bz] }, { hold: 'home:' + f + 'c', act: false })
      } else if (ch === 2) {
        for (let k = 0; k < 2 + i; k++) this.l.ghosts.push({ x: (k - (1 + i) / 2) * 3, y, z: bz + 3.2, zone: a, z0: z - 1, z1: z - 21, wave: i })
        need.push(a)
        A({ go: [0, z - 8], act: true }, { hold: 'boss:' + (i + 1) })
        B({ go: [1.2, z - 5] }, { hunt: a }, done)
      } else if (ch === 3) {
        const cx = s * 4.6, pz = z - 5.4 - i * 2.6
        this.l.spins.push({ x: cx, y, z: pz, r: 3.2, sp: 4.6, off: f, wave: i })
        P(cx - s * 2.1, pz, a); need.push(a)
        A({ go: [-s * 2, pz] }, { hold: 'hand', act: false }, { hold: 'boss:' + (i + 1) })
        B({ go: [s * 0.6, pz] }, { hold: 'lit', act: false }, { go: [cx - s * 2.1, pz] }, done)
      } else if (ch === 4) {
        const pz = z - 5 - i * 5
        this.l.mills.push({ x: -6.6, y, z: pz, f: a, role: 0 }, { x: 6.6, y, z: pz, f: b, role: 1 })
        need.push(`${a}&${b}`)
        A({ go: [-4.2, pz] }, { hold: 'boss:' + (i + 1), face: [-6.6, pz] })
        B({ go: [4.2, pz] }, { hold: 'boss:' + (i + 1), face: [6.6, pz] })
      } else if (ch === 5) {
        const ax = i ? (i === 1 ? -7 : 7) : 0, azz = i ? bz : bz + 7.2, ux = -Math.sign(ax), uz = i ? 0 : -1
        need.push('toss')
        const via: Step[] = i === 1 ? [{ go: [-7, bz + 5] }] : i === 2 ? [{ go: [-7, bz + 5] }, { go: [7, bz + 5] }] : []
        A(...via); B(...via)
        B({ go: [ax + ux * 1.2, azz + uz * 1.2] }, { hold: 'carried', act: true }, { hold: 'boss:' + (i + 1), act: true })
        A({ go: [ax, azz] }, { hold: 'carry', face: [0, bz] }, { hold: 'thrown', act: false }, done)
      } else {
        // Hiệp lẻ: nút trên cột cao; hiệp giữa: nút trong chuồng, đắp bậc trèo vào rồi đổi chỗ
        need.push(`${a}&${b}`)
        if (i !== 1) {
          const cx = i ? 5 : -5, cz = i ? z - 5.2 : z - 9.6, block = cz + 1.8
          if (!this.l.solids.some((q) => q.id === f + 'p' + cx)) this.solid('wall', cx, y + 3, cz, 2.6, 3, 2.6, { id: f + 'p' + cx })
          P(cx, cz, a, { y: y + 3, who: 0 }); P(-cx, cz, b, { who: 1 })
          B({ go: [cx, block + 3.6] }, { use: [cx, cz - 20] }, { go: [cx * 0.4, z - 5.6] }, { go: [-cx, cz] }, done)
          A({ go: [cx * 0.4, z - 3] }, { hold: 'block:' + block, act: false }, { go: [cx, block + 2.4] }, { go: [cx, block] }, { go: [cx, cz] }, done)
        } else {
          const cx = 5, cz = z - 15.4, block = cz + 3.5
          for (const [dx, dz, ww, dd] of [[-1.8, 0, 0.6, 4.2], [1.8, 0, 0.6, 4.2], [0, -1.8, 3, 0.6], [0, 1.8, 3, 0.6]]) this.solid('wall', cx + dx, y + WH, cz + dz, ww, WH, dd)
          P(cx, cz, a, { who: 0 }); P(-5, cz, b, { who: 1 })
          B({ go: [cx, block + 3.6] }, { use: [cx, cz - 20] }, { go: [cx, block + 2.3] }, { go: [cx, block] }, { go: [cx, cz] }, { hold: 'out:' + (cx - 1.5), act: false }, { go: [-5, cz] }, done)
          A({ go: [0, z - 7] }, { hold: 'caged:' + cz, act: false }, { use: [0, cz] }, { go: [cx, cz] }, done)
        }
      }
    }
    this.l.boss = { x: 0, y, z: bz, z0: z - 1.5, z1: z - 21, need, hold: ch === 3 ? 0.7 : 0.35, f, kind: ch }
    this.solid('wall', 0, y + 2.4, bz, 2.6, 2.4, 2.6, { id: 'pot' + f })
    this.z -= 23
    this.pad(5)
    const g = this.door(this.z - 1.5, f)
    for (const s of [-1, 1]) this.solid('wall', s * 8, y + WH, this.z - 1.5, 1.1, WH, 0.8)
    this.star(0, 1, this.z - 3.6)
    for (const r of [0, 1] as const) { const x = r ? 0.7 : -0.7; this.s(r, { go: [r ? 3 : -3, z - 18.5] }, { go: [x, this.z + 0.2] }, { hold: 'at:' + g, act: false }, { go: [x, this.z - 3.6] }) }
    this.z -= 5
  }
  end() {
    if (this.l.ch === 4) {
      this.solid('pad', 0, this.y, this.z - 5, WIDE, 3, 10)
      this.l.goal = { x: 0, y: this.y, z: this.z - 5 }
      this.a({ go: [-2.6, this.z - 5] }); this.b({ go: [2.6, this.z - 5] })
      return this.l
    }
    this.solid('pad', 0, this.y, this.z - 5, WIDE, 3, 10)
    this.l.goal = { x: 0, y: this.y, z: this.z - 6 }
    this.a({ go: [-0.7, this.z - 6] }); this.b({ go: [0.7, this.z - 6] })
    return this.l
  }
}

const PLAN: ((b: Build) => void)[][] = [
  [(b) => b.hop(3), (b) => b.both(), (b) => b.millBridge(), (b) => b.hop(4)],
  [(b) => b.heavyGate(), (b) => b.hop(4), (b) => b.boost(), (b) => b.millBridge(11), (b) => b.both()],
  [(b) => b.windLift(), (b) => b.flame(), (b) => b.boost(), (b) => b.heavyGate(), (b) => b.flame(19)],
  [(b) => b.hop(3), (b) => b.cartGap(), (b) => b.both(), (b) => b.magnetDoor(), (b) => b.cartGap(15)],
  [(b) => b.magnetDoor(), (b) => b.hop(4, true), (b) => b.cartGap(13), (b) => b.magnetDoor(), (b) => b.both()],
  [(b) => b.cartGap(12), (b) => b.spinner(5), (b) => b.magnetDoor(), (b) => b.cartGap(17), (b) => b.spinner(8, 2)],
  [(b) => b.hop(4), (b) => b.glow(), (b) => b.veil(), (b) => b.both(), (b) => b.glow(16)],
  [(b) => b.veil(), (b) => b.ghosts(3), (b) => b.glow(14), (b) => b.hop(4, true), (b) => b.ghosts(4)],
  [(b) => b.glow(16), (b) => b.spinner(6, 1.8), (b) => b.ghosts(5), (b) => b.veil(), (b) => b.hop(5, true), (b) => b.glow(20)],
  [(b) => b.hop(3), (b) => b.glide(6.8), (b) => b.clockWalk(2), (b) => b.both(), (b) => b.clockGate()],
  [(b) => b.clockWalk(3), (b) => b.glide(7.4), (b) => b.clockHand(), (b) => b.hop(4, true), (b) => b.timeGlide()],
  [(b) => b.clockGate(), (b) => b.timeGlide(), (b) => b.clockHand(), (b) => b.glide(7.8), (b) => b.clockWalk(4), (b) => b.both()],
  [(b) => b.tiles(['FW', 'WF']), (b) => b.goo(2), (b) => b.swap(0, 7.6), (b) => b.both()],
  [(b) => b.brazier(9), (b) => b.tiles(['FGW', 'WFG']), (b) => b.blocks(5), (b) => b.brazier(11, 0)],
  [(b) => b.swap(1), (b) => b.relay(2), (b) => b.goo(3), (b) => b.relay(1, 'pool'), (b) => b.swap(0, 11)],
  [(b) => b.steam(2.4), (b) => b.vents('FWF'), (b) => b.climb(0), (b) => b.tiles(['WGF', 'GFW', 'FWG'])],
  [(b) => b.ferry(12), (b) => b.blocks(6.5), (b) => b.relay(2, 'pool'), (b) => b.vents('WFWF', 1.7)],
  [(b) => b.climb(1), (b) => b.steam(3), (b) => b.ferry(14, 0), (b) => b.vents('FGW', 1.7), (b) => b.climb(0, 5.4)],
  [(b) => b.relay(3), (b) => b.vents('GFWG', 1.7), (b) => b.spinner(6, 1.7), (b) => b.brazier(13), (b) => b.tiles(['GFW', 'FWG', 'WGF'], 7)],
  [(b) => b.swap(1, 11), (b) => b.steam(3.4), (b) => b.relay(3, 'pool'), (b) => b.ferry(16), (b) => b.climb(1, 5.4), (b) => b.vents('FWGFW', 1.55), (b) => b.blocks(7)],
]
/** Nửa sau của các màn cũ và hai chương mới. Số thứ tự màn không đổi nên tiến trình đã lưu vẫn đúng. */
const MORE: ((b: Build) => void)[][] = [
  [(b) => b.chase(5), (b) => b.both(), (b) => b.millBridge(10), (b) => b.hop(4)],
  [(b) => b.mini('stars'), (b) => b.heavyGate(), (b) => b.millBridge(), (b) => b.ride(18), (b) => b.boost()],
  [(b) => b.chase(7), (b) => b.windLift(), (b) => b.flame(15), (b) => b.ride(20), (b) => b.boss()],
  [(b) => b.ride(20), (b) => b.magnetDoor(), (b) => b.both(), (b) => b.cartGap(13), (b) => b.chase(6)],
  [(b) => b.mini('hill'), (b) => b.cartGap(14), (b) => b.spinner(5), (b) => b.ride(22), (b) => b.magnetDoor()],
  [(b) => b.chase(8), (b) => b.cartGap(13), (b) => b.magnetDoor(), (b) => b.spinner(7, 1.8), (b) => b.boss()],
  [(b) => b.ride(20), (b) => b.veil(), (b) => b.glow(14), (b) => b.ghosts(3), (b) => b.chase(6)],
  [(b) => b.mini('tag'), (b) => b.glow(16), (b) => b.veil(), (b) => b.ride(22), (b) => b.ghosts(4)],
  [(b) => b.chase(8), (b) => b.veil(), (b) => b.glow(18), (b) => b.boss()],
  [(b) => b.ride(20), (b) => b.clockWalk(3), (b) => b.clockGate(), (b) => b.chase(7), (b) => b.glide(7)],
  [(b) => b.mini('stars'), (b) => b.clockHand(), (b) => b.glide(7.2), (b) => b.ride(22), (b) => b.clockGate()],
  [(b) => b.chase(8), (b) => b.clockWalk(3), (b) => b.timeGlide(), (b) => b.boss()],
  [(b) => b.tiles(['WF', 'FW', 'FW']), (b) => b.chase(6), (b) => b.goo(3), (b) => b.swap(1)],
  [(b) => b.mini('hill'), (b) => b.brazier(11), (b) => b.relay(2), (b) => b.ride(20), (b) => b.blocks(5)],
  [(b) => b.chase(7), (b) => b.relay(2, 'pool'), (b) => b.tiles(['FGW', 'WFG']), (b) => b.ferry(12), (b) => b.boss()],
  [(b) => b.ride(22), (b) => b.brazier(11, 0), (b) => b.steam(), (b) => b.vents('WFW')],
  [(b) => b.mini('tag'), (b) => b.climb(0), (b) => b.chase(7), (b) => b.steam(2.6)],
  [(b) => b.ride(24), (b) => b.ferry(14), (b) => b.vents('GWF', 1.7), (b) => b.tiles(['GWF', 'FGW'])],
  [(b) => b.chase(8), (b) => b.blocks(6), (b) => b.relay(2), (b) => b.brazier(11)],
  [(b) => b.ride(24), (b) => b.climb(0), (b) => b.chase(9), (b) => b.boss()],
  // Đầm nấm khổng lồ
  [(b) => b.hole(), (b) => b.heavyGate(), (b) => b.toss(), (b) => b.leafBridge(), (b) => b.mini('stars'), (b) => b.hole(), (b) => b.chase(5), (b) => b.toss()],
  [(b) => b.leafBridge(), (b) => b.tossGap(), (b) => b.ride(20), (b) => b.hole(), (b) => b.heavyGate(), (b) => b.mini('hill'), (b) => b.tossGap(6.8), (b) => b.leafBridge(10), (b) => b.both()],
  [(b) => b.toss(), (b) => b.hole(), (b) => b.chase(7), (b) => b.tossGap(6.8), (b) => b.heavyGate(), (b) => b.leafBridge(12), (b) => b.ride(22), (b) => b.toss(), (b) => b.hop(4)],
  [(b) => b.hole(), (b) => b.tossGap(6.8), (b) => b.chase(9), (b) => b.leafBridge(12), (b) => b.toss(), (b) => b.ride(22), (b) => b.boss()],
  // Đỉnh núi tuyết
  [(b) => b.iceWall(), (b) => b.iceGap(), (b) => b.swapGate(), (b) => b.both(), (b) => b.mini('tag'), (b) => b.iceWall(), (b) => b.chase(5), (b) => b.iceGap(8.4)],
  [(b) => b.swapGate(), (b) => b.iceGap(), (b) => b.ride(20), (b) => b.iceWall(), (b) => b.spinner(6, 1.6), (b) => b.swapGate(), (b) => b.hop(4, true), (b) => b.iceGap(8.4)],
  [(b) => b.iceWall(), (b) => b.chase(8), (b) => b.swapGate(), (b) => b.mini('stars'), (b) => b.iceGap(8.4), (b) => b.iceWall(), (b) => b.ride(22), (b) => b.spinner(7, 1.8), (b) => b.swapGate()],
  [(b) => b.iceGap(8.4), (b) => b.swapGate(), (b) => b.chase(9), (b) => b.iceWall(), (b) => b.ride(24), (b) => b.boss()],
  [b => b.iceWall(), b => b.iceGap(), b => b.doubleGate(1), b => b.ride(22), b => b.spinner(5), b => b.swapGate(), b => b.mini('hill'), b => b.chase(8), b => b.iceWall(), b => b.iceGap(8.4), b => b.swapGate()],
  [b => b.swapGate(), b => b.ride(24), b => b.iceWall(), b => b.spinner(7, 1.65), b => b.doubleGate(-1), b => b.iceGap(8.4), b => b.chase(9), b => b.mini('stars'), b => b.iceWall(), b => b.swapGate(), b => b.iceGap(), b => b.ride(26)],
]
export function buildLevel(n: number): Level {
  const b = new Build(n)
  const flags = () => [...new Set([...b.l.plates, ...b.l.levers, ...b.l.mills, ...b.l.rides, ...b.l.chases].map((q) => q.f).concat(b.l.latches.map((q) => q.out)))]
  // Giữ nguyên đoạn mở đầu và số màn trong bản lưu. Thêm hai thử thách trước hồi cuối.
  const stages = [...(PLAN[n - 1] ?? []), ...(MORE[n - 1] ?? [])]
  if (n <= 28) {
    const extra: ((b: Build) => void)[] = [
      b => b.millBridge(12), b => b.cartGap(14), b => b.glow(16), b => b.clockWalk(3),
      b => b.vents(n % 2 ? 'FWF' : 'WFW', 2), b => b.leafBridge(11), b => b.iceGap(8.2),
    ]
    stages.splice(stages.length - 2, 0, b => b.doubleGate(n % 2 ? 1 : -1), extra[b.l.ch])
  }
  for (const f of stages) { b.rest(6); const old = flags(); f(b); b.l.secs.push(flags().filter((q) => !old.includes(q))) }
  const l = b.end()
  // Khối băng của người đắp: một khối dùng chung, dời chỗ mỗi lần đắp
  if (l.ch === 6) l.solids.push({ id: 'ice', k: 'ice', x: 0, y: -60, z: 0, w: 2.8, h: 0.5, d: 2.8 })
  return l
}
