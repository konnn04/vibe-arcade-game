/**
 * Chỉ đường và bản đồ nhỏ. Chỉ đọc bản đồ và gói tin riêng của chính người cầm máy (việc, chỗ sửa, đường tắt),
 * không bao giờ đọc tới danh sách con đang thấy hay chỗ nằm của nạn nhân, nên không thể lộ người khác.
 */
import { ROLES, USE_RANGE, type Mode } from './kit'
import { roomAt, type GameMap } from './maps'

export interface Goal { id: string; x: number; y: number; name: string; room: string; red: boolean; kind: number }
export interface Mark { k: 'task' | 'goal' | 'table' | 'hide' | 'vent' | 'sab' | 'held'; x: number; y: number }
/** Phần gói tin mà bản đồ nhỏ được phép dùng. */
export interface Own { x?: number; y?: number; role: number; alive: boolean; tk?: number[][]; sb?: [string, number, number, number]; mates?: number[] }

export const roomName = (M: GameMap, x: number, y: number) => M.rooms[roomAt(M, x, y)]?.name ?? 'Lối đi'
/** Đi được đường tắt: vịt (trừ săn đêm) và Thợ Ống. */
export const digs = (role: number, mode: Mode) => (ROLES[role].team === 'd' && mode !== 'dem') || ROLES[role].id === 'thoong'

/** Chỗ phải tới khi làng có chuyện. held: chốt đã có con giữ thì chỉ sang chốt kia. */
export function urgent(M: GameMap, h: Own, x: number, y: number): Goal | null {
  if (!h.sb || !h.alive || ROLES[h.role].team === 'd') return null
  const [k, , a, b] = h.sb, at = (id: string, p: [number, number], name: string): Goal => ({ id, x: p[0], y: p[1], name, room: roomName(M, p[0], p[1]), red: true, kind: 0 })
  if (k === 'den') return at('den', M.lights, 'Bật lại cầu dao')
  if (k === 'loa') return at('loa', M.comms, 'Dò lại loa làng')
  const d = M.crisis.map((p) => Math.hypot(p[0] - x, p[1] - y)), on = d.findIndex((v) => v <= USE_RANGE), n = on >= 0 ? on : a && !b ? 1 : b && !a ? 0 : d[0] <= d[1] ? 0 : 1
  return at('nguy' + n, M.crisis[n], 'Giữ chốt cứu làng')
}
export function taskGoal(M: GameMap, h: Own, i: number): Goal | null {
  const t = h.tk?.[i]; if (!t || t[3]) return null
  const p = M.spots[t[1]]
  return { id: `t${i}:${t[1]}`, x: p.x, y: p.y, name: p.name, room: roomName(M, p.x, p.y), red: false, kind: t[0] }
}
/** Việc nên làm trước: gần nhất theo đường đi, việc hai con thì để sau một chút. */
export function nextTask(M: GameMap, h: Own, len: (x: number, y: number) => number) {
  let best = -1, bd = 1e9
  h.tk?.forEach((t, i) => { if (t[3]) return; const p = M.spots[t[1]], d = len(p.x, p.y) + (t[0] === 2 ? 10 : 0); if (d < bd) { bd = d; best = i } })
  return best
}
/** Mọi dấu trên bản đồ, trừ chính mình. */
export function marks(M: GameMap, h: Own, goal: Goal | null, mode: Mode): Mark[] {
  const out: Mark[] = [{ k: 'table', x: M.table[0], y: M.table[1] }]
  for (const [x, y] of M.hides) out.push({ k: 'hide', x, y })
  if (digs(h.role, mode)) for (const v of M.vents) out.push({ k: 'vent', x: v.x, y: v.y })
  for (const t of h.tk ?? []) if (!t[3]) { out.push({ k: 'task', x: M.spots[t[1]].x, y: M.spots[t[1]].y }); if (t[0] === 2) out.push({ k: 'task', x: M.spots[t[4]].x, y: M.spots[t[4]].y }) }
  if (h.sb) (h.sb[0] === 'den' ? [M.lights] : h.sb[0] === 'loa' ? [M.comms] : M.crisis).forEach((p, i) => out.push({ k: h.sb![0] === 'nguy' && h.sb![2 + i] ? 'held' : 'sab', x: p[0], y: p[1] }))
  if (goal) out.push({ k: 'goal', x: goal.x, y: goal.y })
  return out
}
export const pathLen = (x: number, y: number, p: [number, number][]) => { let d = 0; for (const [a, b] of p) { d += Math.hypot(a - x, b - y); x = a; y = b } return d }
