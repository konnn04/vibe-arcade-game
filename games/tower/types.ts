// Kiểu dữ liệu của trận đấu, dùng chung giữa luật, máy chơi và hình.
import type { GameEvent } from '@arcade/sdk'
import type { Mods } from './data'

export interface Hero {
  id: string; i: number; name: string; color: string; bot: boolean; online: boolean; team: number
  cls: number; x: number; z: number; yaw: number; hp: number; mhp: number; st: 'up' | 'down'; downT: number; rev: number
  lv: number; xp: number; pts: number; sk: [number, number, number]; tal: [number, number]; cd: [number, number, number]
  coins: number; mods: Mods; relics: Record<string, number>
  kills: number; dmg: number; saves: number; downs: number; built: number
  /** Đang ra đòn / đang dùng chiêu, để vẽ. */ swing: number; cast: number; castK: number; mv: number
  /** Kháng đòn, bất tử, hoá lốc. */ guard: number; inv: number; storm: number
  call: number; callT: number; rice: number; vote: boolean
}
export interface Foe {
  id: number; k: number; lane: number; s: number; off: number; x: number; z: number; yaw: number; hp: number; mhp: number; sh: number; msh: number; spd: number; armor: number
  wet: number; oil: number; burn: number; burnD: number; pois: number; poisD: number; slow: number; slowK: number; root: number; stun: number; mark: number; ice: number; melt: number; vis: number
  under: boolean; cyc: number; atk: number; team: number; boss: number; clone: boolean; bt: number; move: number; ward: number; by: number; dead: boolean; blocked: boolean; fly: number
}
export interface Tower { id: number; t: number; lv: number; br: number; slot: number; x: number; z: number; own: number; team: number; hp: number; mhp: number; cd: number; prio: number; yaw: number; off: number; fire: number; spent: number; pulse: number; n: number }
export interface Soldier { id: number; kind: number /* 0 đinh, 1 cung, 2 chó, 3 nỏ máy */; tw: number; own: number; team: number; x: number; z: number; hx: number; hz: number; hp: number; mhp: number; dmg: number; cd: number; yaw: number; back: number; life: number; held: number }
export interface Trap { id: number; t: number; x: number; z: number; lane: number; s: number; left: number; max: number; own: number; team: number; cd: number }
/** Vùng trên đất. tele > 0: vùng đỏ báo trước, hết giờ mới đánh. */
export interface Zone { id: number; k: ZoneKind; x: number; z: number; r: number; t: number; max: number; dps: number; own: number; dx: number; dz: number; len: number; team: number }
export type ZoneKind = 'rain' | 'fire' | 'smoke' | 'slam' | 'charge' | 'leap' | 'wave' | 'rocks' | 'roots' | 'breath' | 'slide'
export interface Plate { x: number; z: number; k: number }
export interface Shot { id: number; kind: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; dur: number; foe: number; fn?: () => void }

export interface TowerGame {
  t: number; phase: 'pick' | 'build' | 'wave' | 'won' | 'lost'; mode: string; map: number; nl: number; day: number
  wave: number; waves: number; timer: number; lives: number[]; maxLives: number
  heroes: Hero[]
  /** Số tháp mỗi người đã bị phá. */ lost: number[]
  /** Mảng phẳng cho nhẹ, xem STRIDE. */ en: number[]; sol: number[]; shot: number[]
  towers: Tower[]; traps: Trap[]; zones: Zone[]
  boss: { b: number; hp: number; ward: number } | null
  plates: Plate[]; pots: [number, number][]; rice: number; need: number; horse: [number, number, number] | null
  gate: number; tide: number; dark: number
  next: [number, number][]; nextBoss: number
  /** Giặc còn lại của đợt này, tổng của đợt, và số giặc sắp ra ở từng đường. */
  left: number; total: number; from: number[]
  mods: string[]; pool: number; banner: string
  ev: GameEvent[]
}
export const STRIDE = { en: 9, sol: 6, shot: 6 }
/** Cờ trạng thái của giặc trong mảng phẳng. */
export const F = { wet: 1, oil: 2, burn: 4, pois: 8, slow: 16, ice: 32, stun: 64, mark: 128, root: 256, under: 512, hidden: 1024, clone: 2048, ward: 4096, team1: 8192, blocked: 16384, melt: 32768 }
