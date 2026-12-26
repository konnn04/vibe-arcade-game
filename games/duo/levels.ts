/** Màn chơi ghép từ các câu đố. Mỗi câu đố sinh ra cả địa hình lẫn lời giải cho máy,
 *  nên máy vừa làm bạn chơi được vừa kiểm tra được là màn nào cũng qua được. Đi tới là -z. */
export type Style = 'pad' | 'step' | 'wall' | 'gate' | 'bridge' | 'lift' | 'cart' | 'glow' | 'veil' | 'ledge'
export interface Solid {
  id: string; k: Style; x: number; /** Mặt trên. */ y: number; z: number; w: number; h: number; d: number
  /** Trượt tới vị trí lệch khi cờ bật; loop thì chạy đi chạy lại. */
  mv?: { dx: number; dy: number; dz: number; f: string; sp: number; loop?: boolean; /** Giây nghỉ ở hai đầu, mặc định 1.6. */ wait?: number; /** Cờ này bật thì khối dừng hẳn ở tỉ lệ p. */ stop?: { f: string; p: number } }
  /** Khối kim loại trên ray, chịu lực hút và đẩy. */
  cart?: { ax: 'x' | 'z'; min: number; max: number; home: number }
}
export interface Plate { x: number; y: number; z: number; need: 'any' | 'stone'; f: string; latch: boolean }
export interface Mill { x: number; y: number; z: number; f: string }
export interface Flame { x: number; y: number; z: number; len: number; off: string }
export interface Spinner { x: number; y: number; z: number; r: number; sp: number; off: string }
export interface GhostAt { x: number; y: number; z: number; zone: string; z0: number; z1: number }
export interface Star { x: number; y: number; z: number }
export interface Check { x: number; y: number; z: number; at: [number, number] }
export type Step =
  | { go: [number, number]; act?: boolean }
  | { hold: string; face?: [number, number]; act?: boolean }
  | { follow: number; until: string }
  | { hunt: string }
export interface Level { n: number; ch: number; name: string; solids: Solid[]; plates: Plate[]; mills: Mill[]; flames: Flame[]; spins: Spinner[]; ghosts: GhostAt[]; stars: Star[]; checks: Check[]; latches: { f: string; out: string; t: number }[]; steps: [Step[], Step[]]; goal: { x: number; y: number; z: number }; tips: { z: number; t: string }[] }

export const CHAPTERS = [
  { name: 'Vườn sau nhà', a: 'Thổi gió', b: 'Hoá đá', ha: 'Giữ nút để thổi: quay chong chóng ở trước mặt', hb: 'Giữ nút để hoá đá: rất nặng, không sợ lửa, bạn nhảy lên đầu sẽ bật thật cao' },
  { name: 'Xưởng nam châm', a: 'Hút', b: 'Đẩy', ha: 'Giữ nút để hút khối kim loại về phía mình', hb: 'Giữ nút để đẩy khối kim loại ra xa mình' },
  { name: 'Gác mái đêm', a: 'Đèn lồng', b: 'Hoá bóng', ha: 'Giữ nút để thắp đèn: cầu sáng hiện ra, ma đứng im', hb: 'Giữ nút để hoá bóng: xuyên màn sương và đập tan con ma đang đứng im' },
  { name: 'Tháp đồng hồ trên mây', a: 'Ngưng giờ', b: 'Lướt gió', ha: 'Giữ nút để ngưng giờ: bệ chạy, cửa sập và kim quay đứng yên', hb: 'Nhảy rồi giữ nút để bung dù: rơi thật chậm, bay thật xa' },
] as const
const NAMES = ['Bước chân đầu tiên', 'Người nặng, người nhẹ', 'Đường hầm lửa', 'Chuyến xe kim loại', 'Cửa hai chiều', 'Đĩa quay', 'Cây cầu ánh sáng', 'Căn phòng nhiều mắt', 'Về tới mái nhà', 'Chiếc đồng hồ lười', 'Gió trên tháp cao', 'Mười hai giờ đêm'] as const
export const LEVELS = NAMES.length
export const levelName = (n: number) => NAMES[n - 1]

class Build {
  l: Level
  z = 0
  y = 0
  n = 0
  constructor(n: number) { this.l = { n, ch: Math.floor((n - 1) / 3), name: NAMES[n - 1], solids: [], plates: [], mills: [], flames: [], spins: [], ghosts: [], stars: [], checks: [], latches: [], steps: [[], []], goal: { x: 0, y: 0, z: 0 }, tips: [] } }
  id(p: string) { return p + ++this.n }
  solid(k: Style, x: number, y: number, z: number, w: number, h: number, d: number, o: Partial<Solid> = {}) { const s: Solid = { id: o.id ?? this.id(k), k, x, y, z, w, h, d, ...o }; this.l.solids.push(s); return s.id }
  a(...s: Step[]) { this.l.steps[0].push(...s) }
  b(...s: Step[]) { this.l.steps[1].push(...s) }
  star(x: number, y: number, z: number) { this.l.stars.push({ x, y: this.y + y, z }) }
  /** Bục nghỉ, cũng là điểm lưu. */
  rest(d = 7) {
    this.solid('pad', 0, this.y, this.z - d / 2, 11, 3, d)
    this.l.checks.push({ x: 0, y: this.y, z: this.z - Math.min(2.4, d / 2), at: [this.l.steps[0].length, this.l.steps[1].length] })
    this.z -= d
  }
  pad(d: number, w = 11) { this.solid('pad', 0, this.y, this.z - d / 2, w, 3, d) }
  tip(t: string) { this.l.tips.push({ z: this.z + 6, t }) }
  /** Tường ngang có cửa ở giữa; trả về mã của cửa. */
  door(z: number, f: string, gate = true) {
    for (const s of [-1, 1]) this.solid('wall', s * 3.6, this.y + 3.2, z, 3.8, 3.2, 0.8)
    return gate ? this.solid('gate', 0, this.y + 3, z, 3.4, 3, 0.6, { mv: { dx: 0, dy: -3.1, dz: 0, f, sp: 4 } }) : ''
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
    this.tip('Mỗi người đứng lên một nút')
    this.pad(10)
    this.l.plates.push({ x: -3.6, y: this.y, z: z - 3.5, need: 'any', f: p, latch: false }, { x: 3.6, y: this.y, z: z - 3.5, need: 'any', f: q, latch: false })
    this.l.latches.push({ f: `${p}&${q}`, out: k, t: 0.4 })
    const g = this.door(z - 7, k)
    this.a({ go: [-3.6, z - 3.5] }, { hold: k, act: false }, { go: [-0.6, z - 5.3] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - 9] })
    this.b({ go: [3.6, z - 3.5] }, { hold: k, act: false }, { go: [0.6, z - 5.3] }, { hold: 'at:' + g, act: false }, { go: [0.6, z - 9] })
    this.z -= 10
  }
  millBridge(len = 9) {
    const m = this.id('m'), k = this.id('k'), z = this.z
    this.tip('Thổi chong chóng để nâng cầu, bạn kia qua trước')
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
    this.tip('Nút có hình quả tạ cần người thật nặng')
    this.pad(13)
    this.l.plates.push({ x: -3.4, y: this.y, z: z - 4, need: 'stone', f: h, latch: false }, { x: 3.2, y: this.y, z: z - 11, need: 'any', f: k, latch: true })
    const g = this.door(z - 8, `${h}|${k}`)
    this.star(-3.6, 1, z - 11)
    this.a({ go: [0, z - 6.2] }, { hold: 'at:' + g, act: false }, { go: [0, z - 10] }, { go: [3.2, z - 11] })
    this.b({ go: [-3.4, z - 4] }, { hold: k }, { go: [0, z - 6.2] }, { hold: 'at:' + g, act: false }, { go: [0, z - 10] })
    this.z -= 13
  }
  /** Lên bậc cao: một người lên trước rồi gọi thang cho người kia. */
  private ledge(z: number, k: string) {
    const up = 3.6
    this.solid('ledge', 0, this.y + up, z - 13, 11, 6.6, 10)
    const lift = this.solid('lift', -3.7, this.y + 0.12, z - 6.6, 2.4, 0.3, 2.4, { mv: { dx: 0, dy: up - 0.12, dz: 0, f: k, sp: 2.2, loop: true } })
    this.l.plates.push({ x: 3, y: this.y + up, z: z - 11, need: 'any', f: k, latch: true })
    return lift
  }
  boost() {
    const k = this.id('k'), z = this.z
    this.tip('Nhảy lên đầu người đá để bật lên cao')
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
    this.tip('Gió quay chong chóng thì thang chạy lên')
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
    this.tip('Người đá đi trước chắn lửa, người kia nép sát sau lưng')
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
    this.tip('Một người đẩy xe đi, người kia hút xe về')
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
    this.tip('Người hút mở cửa từ bên này, người đẩy giữ cửa từ bên kia')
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
    this.tip('Đứng trên hai nút và nhảy qua thanh quay')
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
    this.tip('Cầu chỉ có thật ở gần ngọn đèn, hãy đi sát nhau')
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
    this.tip('Bóng đi xuyên màn sương được, nhưng phải hiện hình mới đè được nút')
    this.pad(13)
    this.solid('wall', -3.6, this.y + 3.2, z - 8, 3.8, 3.2, 0.8)
    this.solid('wall', 5.1, this.y + 3.2, z - 8, 0.8, 3.2, 0.8)
    this.solid('wall', 2, this.y + 3.2, z - 8, 0.6, 3.2, 0.8)
    this.solid('veil', 3.5, this.y + 3, z - 8, 2.4, 3, 0.5)
    const g = this.solid('gate', 0, this.y + 3, z - 8, 3.4, 3, 0.6, { mv: { dx: 0, dy: -3.1, dz: 0, f: k, sp: 4 } })
    this.l.plates.push({ x: 3.4, y: this.y, z: z - 11, need: 'any', f: k, latch: true })
    this.star(-3.6, 1, z - 11)
    this.a({ go: [0, z - 6] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - 11] })
    this.b({ go: [3.5, z - 6] }, { go: [3.5, z - 9.4], act: true }, { go: [3.4, z - 11] })
    this.z -= 13
  }
  ghosts(n = 3) {
    const f = this.id('g'), z = this.z, d = 17
    this.tip('Đèn làm ma đứng im, bóng chạm vào là ma tan')
    this.pad(d, 13)
    for (const s of [-1, 1]) this.solid('wall', s * 6.2, this.y + 2, z - d / 2, 0.6, 2, d - 1)
    for (let i = 0; i < n; i++) this.l.ghosts.push({ x: ((i % 3) - 1) * 3.4, y: this.y, z: z - 11 - Math.floor(i / 3) * 2.4, zone: f, z0: z - 1.5, z1: z - d + 1.5 })
    const g = this.door(z - d + 1, f)
    for (const s of [-1, 1]) this.solid('wall', s * 5.8, this.y + 3.2, z - d + 1, 1.2, 3.2, 0.8)
    this.star(4.4, 1, z - 13)
    this.a({ go: [0, z - 5], act: true }, { hold: f }, { go: [-0.6, z - d + 2.8] }, { hold: 'at:' + g, act: false }, { go: [-0.6, z - d - 1.6] })
    this.b({ go: [1.2, z - 3] }, { hunt: f }, { go: [0.6, z - d + 2.8] }, { hold: 'at:' + g, act: false }, { go: [0.6, z - d - 1.6] })
    this.z -= d
  }
  /** Vực rộng chỉ người có dù bay qua được; bên kia có nút nâng cầu cho bạn. */
  glide(len = 7.2) {
    const k = this.id('k'), z = this.z, e = z - 4
    this.tip('Bung dù bay qua vực rồi hạ cầu cho bạn')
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
    this.tip('Ngưng giờ đúng lúc các bệ thẳng hàng')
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
    this.tip('Cửa sập liên hồi: ngưng giờ lúc cửa đang mở')
    this.pad(13)
    this.door(z - 7, '', false)
    const g = this.solid('gate', 0, this.y + 3, z - 7, 3.4, 3, 0.6, { mv: { dx: 0, dy: -3.1, dz: 0, f: '', sp: 13, loop: true, wait: 0.12, stop: { f: k, p: 1 } } })
    this.l.plates.push({ x: 3.2, y: this.y, z: z - 10.5, need: 'any', f: k, latch: true })
    this.star(-3.8, 1, z - 10.5)
    this.a({ go: [-2.6, z - 3.4] }, { hold: 'sunk:' + g, act: false }, { hold: k }, { go: [0, z - 4.6] }, { hold: 'sunk:' + g, act: false }, { go: [-0.6, z - 11] })
    this.b({ go: [0, z - 5.4] }, { hold: 'lit', act: false }, { go: [0, z - 9.4] }, { go: [3.2, z - 10.5] }, { go: [1.4, z - 11.8] })
    this.z -= 13
  }
  /** Kim đồng hồ quay quá nhanh để nhảy né, phải ngưng giờ mới qua được. */
  clockHand() {
    const k = this.id('k'), z = this.z, c = z - 6.2
    this.tip('Kim quay quá nhanh: ngưng giờ rồi hãy đi')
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
    this.tip('Ngưng bệ ở giữa vực rồi bay hai chặng')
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
  end() {
    this.solid('pad', 0, this.y, this.z - 5, 11, 3, 10)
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
]
export function buildLevel(n: number): Level {
  const b = new Build(n)
  for (const f of PLAN[n - 1]) { b.rest(6); f(b) }
  return b.end()
}
