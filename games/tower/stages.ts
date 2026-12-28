// Bản đồ 20 màn: đường đi, chỗ xây, cơ quan và đợt giặc. Mọi thứ sinh từ số cố định nên máy nào cũng giống nhau.
import { rng, type Rng } from '@arcade/sdk'
import { BOSSES, FOES } from './data'

const { hypot, max, min, abs, round } = Math
export const HX = 23, HZ = 12.5
export type P = [number, number]

export interface Region { name: string; story: string; ground: string; ground2: string; path: string; edge: string; sky: string; fog: string; sun: string; decor: 'rice' | 'river' | 'forest' | 'marsh' | 'peak'; music: string; night?: boolean }
export const REGIONS: Region[] = [
  { name: 'Làng Phù Đổng', story: 'Gió đen kéo đến đồng làng, cậu bé Gióng còn nằm trong nôi.', ground: '#6fb046', ground2: '#c8c250', path: '#d8b070', edge: '#9a7a40', sky: '#9ad0f0', fog: '#cfe8c0', sun: '#fff0d0', decor: 'rice', music: 'battle' },
  { name: 'Bờ Sông Cái', story: 'Nước lên từng con, thuỷ quái theo sóng mà vào.', ground: '#5a9a62', ground2: '#88b868', path: '#cfb888', edge: '#8a7a50', sky: '#a8d8e8', fog: '#bfe0e0', sun: '#f4f8ff', decor: 'river', music: 'tense' },
  { name: 'Núi Rừng Ba Vì', story: 'Đá lở ầm ầm, cây cổ thụ cũng hoá yêu.', ground: '#4a7a3a', ground2: '#6a8a40', path: '#b89870', edge: '#6a5230', sky: '#c8d8a8', fog: '#9ab890', sun: '#ffe8b0', decor: 'forest', music: 'siege' },
  { name: 'Đầm Dạ Trạch', story: 'Đêm đầm lầy, ma trơi dẫn đường cho bầy yêu.', ground: '#3a5a58', ground2: '#4a6a60', path: '#8a8078', edge: '#4a4440', sky: '#1a2448', fog: '#26345a', sun: '#a8c0ff', decor: 'marsh', music: 'night', night: true },
  { name: 'Núi Sóc', story: 'Dân làng nấu cơm, đúc ngựa sắt. Gióng sắp vươn vai.', ground: '#a08a48', ground2: '#b8743a', path: '#d0a878', edge: '#7a4a30', sky: '#f0a868', fog: '#e8b888', sun: '#ffd0a0', decor: 'peak', music: 'battle' },
]

export interface Gate { lane: number; alt: number; x: number; z: number }
export interface StageDef {
  name: string; line: string; lanes: P[][]; waves: number; pool: number[]; boss?: number
  /** Vùng nước dâng theo con triều. */ tide?: [number, number, number][]
  /** Đá lở xuống đường. */ rocks?: boolean; night?: boolean
  /** Cổng tre: tướng đứng đây đóng mở để lùa giặc sang đường dài. */ gate?: Gate
  goal: Goal
  /** Máu giặc riêng của màn, chỉnh theo bài đo cân bằng. */ hp: number
}
export const GOALS = { nodown: 'Không tướng nào gục', few: 'Chỉ dùng nhiều nhất 10 tháp', nosell: 'Không bán tháp nào', early: 'Gọi đợt sớm ít nhất 3 lần', healthy: 'Làng không mất quá 3 máu', trap: 'Bẫy hạ ít nhất 25 giặc', combo: 'Gây ít nhất 40 lần combo', men: 'Không dùng Sân Đinh' } as const
export type Goal = keyof typeof GOALS

export const STAGES: StageDef[] = [
  // ---- Làng Phù Đổng
  { name: 'Đầu Làng', line: 'Lũ tiểu yêu dò đường vào làng.', lanes: [[[-23, -5], [-12, -5], [-7, 4], [2, 5], [7, -3], [15, -3], [19, 2], [23, 2]]], waves: 6, pool: [0, 1], goal: 'healthy', hp: 1.9 },
  { name: 'Ruộng Lúa Chín', line: 'Con trâu làng trúng gió độc, mắt đỏ ngầu.', lanes: [[[-23, -8], [-8, -8], [-3, -1], [8, -1], [13, 1], [23, 1]], [[-23, 8], [-11, 8], [-6, 2], [-3, -1], [8, -1], [13, 1], [23, 1]]], waves: 7, pool: [0, 1, 2, 3], boss: 0, goal: 'nodown', hp: 2.1 },
  { name: 'Cổng Tre', line: 'Đóng cổng tre, lùa giặc đi đường vòng.', lanes: [[[-23, 0], [-12, 0], [-6, -2], [6, -2], [12, 2], [23, 2]], [[-23, 0], [-12, 0], [-9, 8], [2, 8.5], [8, 6], [12, 2], [23, 2]]], gate: { lane: 0, alt: 1, x: -8, z: -1 }, waves: 8, pool: [0, 1, 2, 3, 7], goal: 'few', hp: 2.4 },
  { name: 'Miếu Đầu Đình', line: 'Hổ Tinh mò về bắt trâu bò.', lanes: [[[-23, -9], [-14, -9], [-12, -2], [-4, -1], [2, -7], [10, -7], [13, 0], [23, 0]], [[-23, 9], [-10, 9], [-5, 3], [4, 3], [9, 7], [13, 0], [23, 0]]], waves: 8, pool: [0, 1, 2, 3, 5, 7], boss: 1, goal: 'nosell', hp: 2.2 },
  // ---- Bờ Sông Cái
  { name: 'Bến Đò', line: 'Nước lớn: giặc và tướng đều ướt, sét đánh đau gấp bội.', lanes: [[[-23, -6], [-15, -6], [-11, 5], [-2, 5], [1, -5], [10, -5], [13, 4], [23, 4]]], tide: [[-6, 4, 5], [6, -4, 5]], waves: 7, pool: [0, 1, 2, 6, 14], goal: 'combo', hp: 2 },
  { name: 'Bãi Bồi', line: 'Thuồng Luồng trườn lên từ xoáy nước.', lanes: [[[-23, -8], [-6, -8], [-1, -2], [9, -2], [15, 2], [23, 2]], [[-4, 12.5], [-4, 7], [3, 5], [9, -2], [15, 2], [23, 2]]], tide: [[0, 2, 5.5], [-12, -7, 4]], waves: 8, pool: [1, 2, 3, 4, 6, 14], boss: 2, goal: 'nodown', hp: 2.3 },
  { name: 'Đê Vỡ', line: 'Ba khúc sông, ba toán giặc.', lanes: [[[-23, -9], [-4, -9], [3, -4], [14, -4], [17, 0], [23, 0]], [[-23, 0], [-13, 0], [-7, 3], [3, 1], [11, 1], [17, 0], [23, 0]], [[-23, 9], [-6, 9], [1, 7], [12, 7], [17, 0], [23, 0]]], tide: [[-8, -6, 4], [-2, 8, 4], [8, -1, 4]], waves: 8, pool: [0, 1, 2, 5, 7, 13], goal: 'early', hp: 2.2 },
  { name: 'Ghềnh Ngư Tinh', line: 'Cá thần há miệng nuốt cả thuyền bè.', lanes: [[[-23, -7], [-13, -7], [-9, 0], [-1, 1], [3, -6], [13, -6], [16, 0], [23, 0]], [[-23, 7], [-9, 7], [-1, 1], [5, 7], [13, 7], [16, 0], [23, 0]]], tide: [[-1, 1, 5], [10, 6, 4], [-14, -4, 4]], waves: 9, pool: [1, 2, 4, 5, 6, 13, 14], boss: 3, goal: 'healthy', hp: 1.65 },
  // ---- Núi Rừng Ba Vì
  { name: 'Đường Mòn', line: 'Chuột Chũi đào hầm dưới chân.', lanes: [[[-23, 9], [-17, 9], [-17, -8], [-7, -8], [-7, 6], [3, 6], [3, -7], [13, -7], [13, 3], [23, 3]]], rocks: true, waves: 8, pool: [0, 2, 3, 10, 7], goal: 'trap', hp: 2.7 },
  { name: 'Rừng Lim', line: 'Mộc Tinh vươn rễ khắp cánh rừng.', lanes: [[[-23, -8], [-12, -8], [-8, -1], [2, 0], [8, -6], [16, -5], [18, 2], [23, 2]], [[-6, 12.5], [-6, 7], [2, 0], [8, 7], [15, 7], [18, 2], [23, 2]]], rocks: true, waves: 9, pool: [2, 4, 5, 10, 11, 1], boss: 4, goal: 'nodown', hp: 1.7 },
  { name: 'Khe Núi', line: 'Voi Quỷ húc đổ mọi thứ trên đường.', lanes: [[[-23, -9], [-2, -9], [2, -2], [12, -2], [15, 3], [23, 3]], [[-23, 2], [-14, 2], [-9, 8], [6, 8], [15, 3], [23, 3]]], gate: { lane: 0, alt: 1, x: -15, z: -6 }, rocks: true, waves: 9, pool: [2, 3, 8, 11, 13, 15], goal: 'men', hp: 1.3 },
  { name: 'Hang Chằn Tinh', line: 'Trăn yêu phun lửa, Thạch Sanh từng qua đây.', lanes: [[[-23, -9], [-16, -9], [-12, 0], [-5, 3], [4, -3], [12, -3], [15, 3], [23, 3]], [[-23, 9], [-12, 9], [-5, 3], [4, 9], [12, 8], [15, 3], [23, 3]], [[6, -12.5], [6, -8], [12, -3], [15, 3], [23, 3]]], rocks: true, waves: 10, pool: [1, 2, 4, 5, 6, 10, 15], boss: 5, goal: 'combo', hp: 1.65 },
  // ---- Đầm Dạ Trạch
  { name: 'Đầm Sương', line: 'Trong đêm, không đèn thì không thấy ma.', lanes: [[[-23, -7], [-10, -7], [-6, 2], [4, 3], [7, -5], [17, -5], [19, 1], [23, 1]], [[-23, 8], [-13, 8], [-6, 2], [4, 3], [10, 8], [18, 7], [19, 1], [23, 1]]], night: true, waves: 8, pool: [0, 1, 9, 14, 7], goal: 'few', hp: 1.9 },
  { name: 'Ổ Đại Bàng', line: 'Đại Bàng Tinh cắp đá ném xuống làng.', lanes: [[[-23, 6], [-12, 6], [-8, -4], [0, -5], [5, 4], [14, 4], [17, -2], [23, -2]], [[-2, -12.5], [-2, -9], [8, -7], [14, -7], [17, -2], [23, -2]]], night: true, waves: 9, pool: [2, 7, 8, 9, 3, 12], boss: 6, goal: 'healthy', hp: 1.55 },
  { name: 'Cù Lao Ma', line: 'Đóng cổng để giặc lội vòng qua đầm.', lanes: [[[-23, -2], [-14, -2], [-8, -4], [4, -4], [9, 2], [23, 2]], [[-23, -2], [-14, -2], [-12, 7], [-1, 8], [9, 2], [23, 2]], [[2, -12.5], [2, -8], [8, -8], [12, 2], [23, 2]]], gate: { lane: 0, alt: 1, x: -11, z: -3 }, night: true, tide: [[-6, 7, 4]], waves: 9, pool: [1, 9, 10, 12, 13, 14], goal: 'early', hp: 1.9 },
  { name: 'Hang Hồ Tinh', line: 'Cáo chín đuôi hoá trăm bóng.', lanes: [[[-23, -9], [-13, -9], [-9, -1], [-1, 0], [3, -7], [11, -7], [13, 0], [23, 0]], [[-23, 9], [-13, 9], [-9, -1], [-1, 0], [3, 7], [11, 7], [13, 0], [23, 0]]], night: true, waves: 10, pool: [3, 5, 6, 9, 12, 14, 15], boss: 7, goal: 'nodown', hp: 1.55 },
  // ---- Núi Sóc
  { name: 'Lò Rèn Ngựa Sắt', line: 'Giữ lò rèn: ngựa sắt sắp xong.', lanes: [[[-23, -8], [-12, -8], [-8, -3], [-1, -3], [0, 0]], [[23, 8], [12, 8], [8, 3], [1, 3], [0, 0]], [[-23, 8], [-12, 8], [-8, 3], [-1, 3], [0, 0]]], waves: 9, pool: [2, 4, 5, 8, 11, 15], goal: 'nosell', hp: 0.9 },
  { name: 'Đèo Gió', line: 'Tướng Quỷ Đầu Sắt dẫn quân vượt đèo.', lanes: [[[-23, -9], [-9, -9], [-5, -2], [5, -2], [8, 4], [23, 4]], [[-23, 3], [-14, 3], [-10, 8], [0, 8], [8, 4], [23, 4]], [[4, -12.5], [4, -8], [14, -6], [16, 4], [23, 4]]], rocks: true, waves: 10, pool: [4, 5, 6, 8, 11, 12, 15], boss: 8, goal: 'combo', hp: 0.77 },
  { name: 'Chân Núi Sóc', line: 'Cả bầy kéo đến từ bốn phía.', lanes: [[[-23, -9], [-11, -9], [-7, -2], [0, 0]], [[23, -9], [11, -9], [7, -2], [0, 0]], [[-23, 9], [-11, 9], [-7, 2], [0, 0]], [[23, 9], [11, 9], [7, 2], [0, 0]]], night: false, waves: 10, pool: [1, 3, 7, 9, 10, 11, 13, 15], goal: 'trap', hp: 0.9 },
  { name: 'Trận Thánh Gióng', line: 'Ma Vương đích thân xuất trận. Nấu cơm cho Gióng!', lanes: [[[-23, -9], [-12, -9], [-7, -3], [2, -3], [8, 0], [23, 0]], [[-23, 0], [-14, 0], [-7, 3], [2, 3], [8, 0], [23, 0]], [[-23, 9], [-10, 9], [-2, 8], [8, 6], [14, 0], [23, 0]]], rocks: true, waves: 10, pool: [0, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15], boss: 9, goal: 'nodown', hp: 0.85 },
]
export const regionOf = (stage: number) => REGIONS[Math.floor(stage / 4)]
/** Tháp và bẫy mở dần theo màn chiến dịch. */
export const TOWER_AT = [0, 0, 1, 2, 3, 4, 3, 6, 1, 5, 8, 9], TRAP_AT = [0, 0, 3, 5, 7]

// ---------------------------------------------------------------- Đường đi
export interface Lane { p: P[]; acc: number[]; len: number }
export const mkLane = (p: P[]): Lane => { const acc = [0]; for (let i = 1; i < p.length; i++) acc.push(acc[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, acc, len: acc[acc.length - 1] } }
/** Toạ độ tại quãng đường s, lệch ngang off. */
export function along(l: Lane, s: number, off = 0): { x: number; z: number; dx: number; dz: number } {
  let i = 1
  while (i < l.p.length - 1 && l.acc[i] < s) i++
  const [ax, az] = l.p[i - 1], [bx, bz] = l.p[i], L = l.acc[i] - l.acc[i - 1] || 1, t = (s - l.acc[i - 1]) / L, dx = (bx - ax) / L, dz = (bz - az) / L
  return { x: ax + (bx - ax) * t - dz * off, z: az + (bz - az) * t + dx * off, dx, dz }
}
/** Khoảng cách từ một điểm tới một đường, kèm quãng đường gần nhất. */
export function nearLane(l: Lane, x: number, z: number) {
  let best = 1e9, s = 0
  for (let i = 1; i < l.p.length; i++) {
    const [ax, az] = l.p[i - 1], [bx, bz] = l.p[i], vx = bx - ax, vz = bz - az, t = max(0, min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))), d = hypot(x - ax - vx * t, z - az - vz * t)
    if (d < best) { best = d; s = l.acc[i - 1] + t * (l.acc[i] - l.acc[i - 1]) }
  }
  return { d: best, s }
}
/** Đoạn đầu hai đường trùng nhau dài bao nhiêu: trước mốc đó còn đổi đường được. */
export function shared(a: P[], b: P[]) { let s = 0, i = 1; for (; i < a.length && i < b.length && a[i][0] === b[i][0] && a[i][1] === b[i][1]; i++) s += hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); return s }

export interface Spot { x: number; z: number }
export interface Arena { lanes: Lane[]; slots: Spot[]; goals: Spot[]; tide: [number, number, number][]; rocks: boolean; night: boolean; gate: Gate | null; region: Region; name: string; line: string; /** Đối đầu: đường nào giữ làng phe nào. */ team: number[] }
/** Chỗ xây tự rải hai bên đường, ưu tiên nơi bắn được nhiều khúc đường nhất. */
export function slotsOf(lanes: Lane[], cap: number, goals: Spot[]): Spot[] {
  const pts: Spot[] = [], cand: (Spot & { v: number })[] = []
  for (const l of lanes) for (let s = 0; s < l.len; s += 0.8) pts.push(along(l, s))
  for (const l of lanes) for (let s = 2.5; s < l.len - 2; s += 1.1) for (const off of [-2.5, 2.5, -3.3, 3.3]) {
    const q = along(l, s, off)
    if (abs(q.x) > HX - 1.8 || abs(q.z) > HZ - 1.6 || lanes.some((o) => nearLane(o, q.x, q.z).d < 2.2) || goals.some((g) => hypot(g.x - q.x, g.z - q.z) < 3.6)) continue
    cand.push({ x: round(q.x * 10) / 10, z: round(q.z * 10) / 10, v: pts.filter((p) => hypot(p.x - q.x, p.z - q.z) < 5.2).length })
  }
  const out: Spot[] = []
  while (out.length < cap) {
    let best = -1, bv = -1e9
    cand.forEach((c, i) => { let v = c.v; for (const o of out) { const d = hypot(o.x - c.x, o.z - c.z); if (d < 2.7) return; if (d < 6.5) v -= (6.5 - d) * 2.2 } if (v > bv) { bv = v; best = i } })
    if (best < 0) break
    out.push({ x: cand[best].x, z: cand[best].z })
  }
  return out
}
const goalsOf = (lanes: Lane[]) => lanes.reduce<Spot[]>((a, l) => { const [x, z] = l.p[l.p.length - 1]; if (!a.some((g) => g.x === x && g.z === z)) a.push({ x, z }); return a }, [])
export function arenaOf(d: StageDef, region: Region, players = 8): Arena {
  // Ít người thì đóng bớt cửa: một người chỉ phải giữ tối đa hai đường
  const lanes = d.lanes.slice(0, players <= 2 ? max(2, d.gate ? 2 : 0) : players <= 4 ? 3 : 4).map(mkLane), goals = goalsOf(lanes)
  return { lanes, goals, slots: slotsOf(lanes, min(30, 14 + lanes.length * 4), goals), tide: d.tide ?? [], rocks: !!d.rocks, night: !!d.night, gate: d.gate && d.gate.alt < lanes.length ? d.gate : null, region, name: d.name, line: d.line, team: lanes.map(() => 0) }
}
/** Đối đầu: hai làng, mỗi bên một nửa bản đồ, soi gương nhau qua giữa. */
export function versusArena(map: number): Arena {
  const shapes: P[][] = [[[23, -7], [12, -7], [8, -3], [0, -4], [-5, -9], [-13, -9], [-16, -4], [-23, -4]], [[23, -5], [14, -9], [4, -9], [2, -3], [-9, -3], [-11, -8], [-23, -8]]]
  const a = shapes[map % 2], b = a.map(([x, z]) => [x, -z] as P), lanes = [mkLane(a), mkLane(b)], goals = goalsOf(lanes)
  return { lanes, goals, slots: slotsOf(lanes, 30, goals), tide: [], rocks: false, night: false, gate: null, region: REGIONS[map % 2 ? 1 : 0], name: 'Hai Làng', line: 'Giữ làng mình, thả giặc sang làng bạn.', team: [0, 1] }
}

// ---------------------------------------------------------------- Đợt giặc
export interface Group { k: number; n: number; lane: number; gap: number; at: number; boss?: number }
/**
 * Một đợt: budget là tổng độ nguy hiểm; loại mới nhất của màn được xuất hiện nhiều hơn.
 * scale là hệ số số lượng theo số người, áp ở đây để đợt ít người vẫn đủ loại.
 */
export function wave(r: Rng, pool: number[], budget: number, lanes: number, w: number, scale: number): Group[] {
  const out: Group[] = [], open = pool.slice(0, max(2, min(pool.length, 2 + Math.ceil(w * 0.8)))), kinds = w === 0 ? 1 : min(3, 1 + Math.floor(r() * 2) + (w > 4 ? 1 : 0)), first = Math.floor(r() * lanes)
  let at = 0
  for (let i = 0; i < kinds; i++) {
    const k = i === 0 && w > 0 ? open[open.length - 1] : open[Math.floor(r() * open.length)], f = FOES[k]
    const n = max(1, round((budget / kinds / f.threat) * scale)), swarm = f.tags.includes('swarm')
    // Đàn đông thì chia ra hai cửa cho đỡ dồn cục
    const split = lanes > 1 && n > 6 ? 2 : 1
    for (let s = 0; s < split; s++) out.push({ k, n: Math.ceil(n / split), lane: (first + i + s) % lanes, gap: swarm ? 0.28 : min(1.5, max(0.35, f.threat * 0.3 / max(0.6, scale))), at: at + s * 0.6 })
    at += 3.5 + r() * 2.5
  }
  return out
}
export function stageWaves(i: number, lanes: number, scale: number): Group[][] {
  const d = STAGES[i], r = rng(977 + i * 131)
  return Array.from({ length: d.waves }, (_, w) => {
    const last = w === d.waves - 1, base = (12 + i * 0.9) * (1 + w * 0.36 + w * w * 0.012)
    const g = wave(r, d.pool, base * (last ? (d.boss === undefined ? 1.35 : 0.6) : 1), lanes, w, scale)
    if (last && d.boss !== undefined) g.push({ k: 0, n: 1, lane: 0, gap: 1, at: 5, boss: d.boss })
    return g
  })
}
export const stageBoss = (i: number) => { const b = STAGES[i].boss; return b === undefined ? null : BOSSES[b] }
