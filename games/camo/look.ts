import { clamp, wrapAngle } from '@arcade/sdk'

const num = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k) ?? d); return Number.isFinite(v) ? v : d } catch { return d } }
export interface Touch { k: 'down' | 'move' | 'up'; id: number; x: number; y: number }
/** Tay cầm và hình 3D nằm chung một trang nên dùng chung chỗ này. */
export const pad = {
  yaw: 0, pitch: 0, sp: -1, mx: 0, my: 0, f: false, j: 0, on: false, zoom: false, hud: null as any, next: 0, sens: clamp(num('camo-sens', 5), 1, 10),
  /** Người trốn đang mở bảng nào: tô, dáng, hay đã đóng sơn để đi. */ tab: 'ngo' as 'to' | 'dang' | 'ngo', /** Vừa bấm bám hay buông tường. */ grab: 0, /** 0 không có tường, 1 có tường cạnh bên, 2 đang bám. */ wall: 0,
  /** Đang cầm cọ: người đứng yên cho dễ vẽ. */ get lock() { return pad.tab === 'to' },
  /** Hướng mặt, dáng, nút xoay đang giữ. */ face: 0, ps: 0, turnBy: 0,
  /** Đồ nghề tô. */ tool: 'co' as 'co' | 'xit' | 'hut', h: 0.08, s: 0.5, v: 0.6, size: 0.09, gloss: 0, mirror: false, recent: [] as number[],
  /** Các chấm sơn đã vẽ, chỗ bắt đầu từng nét, đã gửi tới đâu. */ paint: '', marks: [] as number[], sent: 0, ver: 0,
  /** Ngón tay trên hình, hình 3D đọc rồi xoá. */ touch: [] as Touch[], /** Màu dưới kính hút. */ loupe: null as null | { x: number; y: number; c: number }, /** Độ ẩn 0..100, -1 là chưa đo. */ match: -1, /** Lượt đang giữ nét sơn. */ fresh: -1, /** Hình đang cần ngón tay. */ act: false, set: null as null | ((c: number) => void),
  turn(dx: number, dy: number, k = 1) { const s = (0.0022 + pad.sens * 0.00075) * k * (pad.zoom ? 0.45 : 1); pad.yaw = wrapAngle(pad.yaw - dx * s); pad.pitch = clamp(pad.pitch - dy * s * 0.85, -1.35, 1.3) },
  /** Nhớ màu vừa dùng lên đầu dãy. */
  keep(c: number) { if (pad.recent[0] !== c) pad.recent = [c, ...pad.recent.filter((q) => q !== c)].slice(0, 16) },
  save() { try { localStorage.setItem('camo-sens', String(pad.sens)) } catch { /* chế độ ẩn danh */ } },
}
export function hsv(h: number, s: number, v: number) { const f = (n: number) => { const k = (n + h * 6) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255) }; return (f(5) << 16) | (f(3) << 8) | f(1) }
export function toHsv(c: number): [number, number, number] { const r = (c >> 16) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b); return [d ? (((v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 6) % 6) / 6 : 0, v ? d / v : 0, v] }
export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
