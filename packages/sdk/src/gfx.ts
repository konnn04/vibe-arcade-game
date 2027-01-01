/** Cài đặt đồ hoạ, lưu riêng trên từng máy vì TV và mỗi điện thoại mạnh yếu khác nhau. */
export interface Gfx {
  preset: 'auto' | 'low' | 'high' | 'cine' | 'ultra' | 'own'
  /** Máy yếu như TV: vật liệu rẻ, khối ít cạnh, không phản chiếu, không biên dịch shader giữa trận. */
  lite: boolean
  /** Hình khối, bề mặt và ánh sáng chi tiết ở mức Siêu cao. */
  detail: boolean
  /** Tỉ lệ số điểm ảnh vẽ thật so với mức chuẩn của game. */
  scale: number
  /** Tự hạ khi máy vẽ không kịp. */
  adapt: boolean
  aa: 'off' | 'fxaa' | 'msaa'
  /** 0 là chạy theo tần số màn hình. */
  fps: number
  meter: boolean
  /** 0 tắt, 1 thấp, 2 như game đặt, 3 nét, 4 nét và mép mềm dần. */
  shadow: number
  /** Ánh sáng toả quanh chỗ sáng. */
  bloom: number
  /** Bóng khe ở góc tường, chân đồ vật. */
  ao: boolean
  /** Mặt bóng soi cảnh xung quanh. */
  mirror: boolean
  /** Tia nắng xuyên qua mây, tán cây, khung cửa. */
  rays: boolean
  /** Xoá phông ở cảnh phim, game tự đặt điểm nét. */
  dof: boolean
  /** Tầm nhìn xa so với mức game đặt. */
  far: number
  /** Cỡ chữ, thanh máu, bản đồ nhỏ và nút bấm. */
  ui: number
  blur: number
  grain: number
  bright: number
}
const base: Omit<Gfx, 'preset'> = { lite: false, detail: false, scale: 1, adapt: true, aa: 'msaa', fps: 0, meter: false, shadow: 2, bloom: 0, ao: false, mirror: false, rays: false, dof: false, far: 1, ui: 1, blur: 0, grain: 0, bright: 1 }
const low: typeof base = { ...base, lite: true, scale: 0.65, aa: 'off', shadow: 0, far: 0.7 }
/** Trình duyệt trên TV: chip đồ hoạ yếu hơn điện thoại nhiều lần, nên mức Tự động chính là mức Thấp. */
export const isTv = (ua: string) => /tizen|smart-?tv|web0s|webos.*tv|bravia|google ?tv|android tv|\bAFT[A-Z]|hbbtv|netcast|viera|roku|crkey/i.test(ua)
export const PRESETS: Record<Exclude<Gfx['preset'], 'own'>, typeof base> = {
  auto: typeof navigator !== 'undefined' && isTv(navigator.userAgent ?? '') ? low : base,
  low,
  high: { ...base, scale: 1.25, shadow: 3, bloom: 1, ao: true },
  cine: { ...base, scale: 1.25, shadow: 3, bloom: 2, ao: true, mirror: true, rays: true, dof: true, far: 1.5, blur: 1, grain: 1 },
  ultra: { ...base, detail: true, scale: 1.5, adapt: false, shadow: 4, bloom: 2, ao: true, mirror: true, rays: true, dof: true, far: 2 },
}
const LIM: Record<string, unknown[]> = { scale: [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2], aa: ['off', 'fxaa', 'msaa'], fps: [0, 30, 45, 60, 90, 120], shadow: [0, 1, 2, 3, 4], far: [0.5, 0.7, 1, 1.5, 2, 3], ui: [0.7, 0.8, 0.9, 1, 1.15, 1.3], bloom: [0, 1, 2], blur: [0, 1, 2], grain: [0, 1, 2], bright: [0.8, 0.9, 1, 1.1, 1.2, 1.3] }
export const gfxChoices = (k: keyof Gfx) => LIM[k] ?? [false, true]

/** Nhận dữ liệu từ bộ nhớ hoặc từ điện thoại trưởng phòng: giá trị lạ thì bỏ. */
export function mixGfx(old: Gfx, d: any): Gfx {
  if (!d || typeof d !== 'object') return old
  if (d.preset && d.preset !== 'own') return Object.prototype.hasOwnProperty.call(PRESETS, d.preset) ? { ...PRESETS[d.preset as 'auto'], meter: old.meter, ui: old.ui, fps: old.fps, bright: old.bright, preset: d.preset } : old
  const g: any = { ...old }
  for (const k of Object.keys(base)) if (k in d && gfxChoices(k as keyof Gfx).includes(d[k]) && d[k] !== g[k]) { g[k] = d[k]; if (!['meter', 'ui', 'fps', 'bright'].includes(k)) g.preset = 'own' }
  if (d.preset === 'own') g.preset = 'own'
  return g
}
const KEY = 'arcade-gfx'
let now: Gfx = { preset: 'auto', ...PRESETS.auto }
try { now = mixGfx(now, JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { /* ẩn danh hoặc chạy ngoài trình duyệt */ }
const subs = new Set<() => void>()
export const getGfx = () => now
export const onGfx = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function setGfx(d: Partial<Gfx>) {
  const n = mixGfx(now, d); if (n === now) return
  now = n
  try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* ẩn danh */ }
  subs.forEach((f) => f())
}
/** Khử răng cưa, mặt bóng và độ chi tiết gắn vào lúc tạo cảnh, đổi thì phải dựng lại cảnh. */
export const gfxBuild = (g: Gfx) => `${g.aa === 'msaa'}${g.mirror}${g.detail}${g.lite}`

/** Chặn tốc độ khung hình: trả thời gian đã dồn khi tới lượt vẽ, chưa tới thì trả -1. */
export class Pace {
  static frames = 0
  /** Mã chạy mất bao nhiêu mili giây mỗi khung hình, lấy trung bình. */
  static cost = 0
  private due = 0
  private sum = 0
  go(t: number, dt: number) {
    this.sum += dt
    const cap = now.fps
    if (cap) {
      const gap = 1000 / cap
      // Chừa nửa nhịp màn hình để 60 trên màn 60 Hz không bị rớt còn 30
      if (t < this.due - 4) return -1
      this.due = t - this.due > gap ? t + gap : this.due + gap
    }
    const d = Math.min(this.sum, 0.1); this.sum = 0; Pace.frames++
    return d
  }
}
