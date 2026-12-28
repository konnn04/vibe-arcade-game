/** Dựng màn từ bản đồ chữ: tường, cửa, dốc, nước, thùng xe, rồi tự bày đồ vào phòng. Luật chơi, máy chơi, hình 3D dùng chung. */
import { rng, shuffle, type Rng } from '@arcade/sdk'
import { obb, overlap, type Obb } from './geo'
import { def, has, ITEMS, KIND, shape } from './items'
import { DUELS, MINIS, STAGES, worldOf, WORLDS, type Stage, type Theme } from './maps'

export interface Box { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; k: 'wall' | 'lintel' | 'glass' | 'sill' | 'fence' | 'cab' | 'board' | 'step' | 'rail'; win?: number }
export interface Truck { x0: number; z0: number; x1: number; z1: number; team: number }
export interface Spawned { k: number; x: number; z: number; a: number; o: number; room: number; req: boolean }
export interface Level {
  key: string; name: string; tip: string; theme: Theme; music: string; W: number; H: number; g: string[]
  boxes: Box[]; windows: { x: number; z: number }[]; trucks: Truck[]; spawns: { x: number; z: number; team: number }[]; items: Spawned[]
  cur: [number, number]; wave: number; wind: number; bikes: number; lanes: number[]; ghost: number; crack: number; roll: number
  lift: { x: number; z: number }[]; goals: string[]; boss: boolean
}
export type Mode = 'coop' | 'duel' | 'movein' | 'daily' | 'endless' | 'mini'
export interface Spec { mode: Mode; lv: number; seed: number; n: number }
export const keyOf = (s: Spec) => [s.mode, s.lv, s.seed, s.n].join('|')
export const specOf = (key: string): Spec => { const [mode, lv, seed, n] = key.split('|'); return { mode: mode as Mode, lv: +lv, seed: +seed, n: +n } }

export const UP = 1
const isRoom = (c: string) => (c >= '1' && c <= '9') || (c >= 'a' && c <= 'i')
export const roomOf = (c: string) => (c >= '1' && c <= '9' ? +c : c >= 'a' && c <= 'i' ? c.charCodeAt(0) - 96 : 0)
export const isUp = (c: string) => c === '+' || c === 'u' || (c >= 'a' && c <= 'i')
const RAMP: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }
export const cellAt = (L: Level, x: number, z: number) => L.g[Math.floor(z)]?.[Math.floor(x)] ?? '#'
/** Độ cao thang tời theo thời gian: đứng dưới, đi lên, đứng trên, đi xuống. */
export function liftH(t: number) { const c = t % 14; return c < 4 ? 0 : c < 7 ? ((c - 4) / 3) * UP : c < 11 ? UP : (1 - (c - 11) / 3) * UP }
export function floorH(L: Level, x: number, z: number, t = 0): number {
  const c = cellAt(L, x, z)
  if (isUp(c)) return UP
  if (c === '~') return -1
  if (c === 'E') return liftH(t)
  const r = RAMP[c]
  if (!r) return 0
  // Cả dãy ô dốc liền nhau là một con dốc
  const [dx, dz] = r; let back = 0, fwd = 0, cx = Math.floor(x), cz = Math.floor(z)
  while (L.g[cz - dz * (back + 1)]?.[cx - dx * (back + 1)] === c) back++
  while (L.g[cz + dz * (fwd + 1)]?.[cx + dx * (fwd + 1)] === c) fwd++
  const f = dx ? (dx > 0 ? x - cx : cx + 1 - x) : dz > 0 ? z - cz : cz + 1 - z
  return (UP * (back + f)) / (back + fwd + 1)
}

/** Gộp các ô cùng loại thành hình chữ nhật lớn cho vật không vấp vào khe. */
function merge(g: string[], test: (c: string) => boolean, y0: number, y1: number, k: Box['k']): Box[] {
  const W = g[0].length, used = g.map(() => Array<boolean>(W).fill(false)), out: Box[] = []
  for (let z = 0; z < g.length; z++) for (let x = 0; x < W; x++) {
    if (used[z][x] || !test(g[z][x])) continue
    let w = 1; while (x + w < W && !used[z][x + w] && test(g[z][x + w])) w++
    let d = 1; for (; z + d < g.length; d++) { let ok = true; for (let i = 0; i < w; i++) if (used[z + d][x + i] || !test(g[z + d][x + i])) ok = false; if (!ok) break }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used[z + j][x + i] = true
    out.push({ x0: x, z0: z, x1: x + w, z1: z + d, y0, y1, k })
  }
  return out
}

export interface Src { name: string; tip: string; map: string[]; rooms: Record<string, string>; extra?: Record<string, string>; theme: Theme; music: string; st?: Partial<Stage> }
const flip = (r: string) => [...r].reverse().join('').replace(/[<>]/g, (c) => (c === '<' ? '>' : '<'))
export function sourceOf(s: Spec): Src {
  if (s.mode === 'duel') {
    const D = DUELS[s.lv] ?? DUELS[0]
    // Nửa phải là bản gương, phòng đổi sang chữ số khác để bày riêng
    return { name: D.name, tip: 'Đội nào chất đủ đồ lên xe trước thì thắng, được phép phá đám', map: D.half.map((r) => r + flip(r).replace(/[1-4]/g, (c) => String(+c + 4))), rooms: { ...D.rooms, ...Object.fromEntries(Object.entries(D.rooms).map(([k, v]) => [String(+k + 4), v])) }, theme: (['pho', 'cho', 'doi'] as const)[s.lv] ?? 'pho', music: 'action', st: { bikes: D.bikes, wind: D.wind } }
  }
  if (s.mode === 'mini') { const M = MINIS[s.lv] ?? MINIS[0]; return { name: M.name, tip: M.tip, map: M.map, rooms: M.rooms as Record<string, string>, theme: (['cho', 'doi', 'song', 'tapthe'] as const)[s.lv] ?? 'pho', music: 'arcade' } }
  if (s.mode === 'daily' || s.mode === 'endless') return generate(s.seed, s.mode === 'daily' ? 2 : s.lv)
  const i = Math.max(0, Math.min(STAGES.length - 1, s.lv)), S = STAGES[i], w = WORLDS[worldOf(i)]
  return { name: S.name, tip: S.tip, map: S.map, rooms: S.rooms, extra: s.n >= 5 ? S.extra : undefined, theme: w.theme, music: S.boss ? 'boss' : w.music, st: S }
}

/** Đặt một món vào chỗ trống trong phòng, ưu tiên nép tường. */
function place(L: Level, k: number, cells: [number, number][], r: Rng, taken: { o: Obb; y: number }[], near: number): { x: number; z: number; a: number; o: number } | null {
  const own = new Set(cells.map(([x, z]) => x + ',' + z)), xs = cells.map((c) => c[0]), zs = cells.map((c) => c[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1
  const doors: [number, number][] = []
  L.g.forEach((row, z) => [...row].forEach((c, x) => { if (c === 'D') doors.push([x + 0.5, z + 0.5]) }))
  for (const o of has(def(k), 'n') || def(k).need >= 4 ? [0] : [0, 1, 2]) {
    const sh = shape(k, o)
    if (o && (sh.h > 1.9 || def(k).parts[0].h < 1)) continue
    for (const gap of [near, near * 0.5, 0]) {
      let best: { x: number; z: number; a: number; o: number; s: number } | null = null
      for (const a of [0, Math.PI / 2]) {
        const w = a ? sh.d : sh.w, d = a ? sh.w : sh.d
        for (let z = z0 + d / 2 + 0.02; z <= z1 - d / 2; z += 0.14) for (let x = x0 + w / 2 + 0.02; x <= x1 - w / 2; x += 0.14) {
          let ok = true
          for (let i = Math.floor(x - w / 2); ok && i <= Math.floor(x + w / 2); i++) for (let j = Math.floor(z - d / 2); j <= Math.floor(z + d / 2); j++) if (!own.has(i + ',' + j)) ok = false
          if (!ok || (gap && doors.some(([dx, dz]) => Math.abs(dx - x) < w / 2 + gap && Math.abs(dz - z) < d / 2 + gap))) continue
          const me = obb(x, z, w + 0.12, d + 0.12)
          if (taken.some((t) => overlap(me, t.o))) continue
          // Nép tường hai phía thì chừa được lối đi giữa phòng
          const s = (own.has(Math.floor(x - w / 2 - 0.2) + ',' + Math.floor(z)) ? 0 : 1) + (own.has(Math.floor(x + w / 2 + 0.2) + ',' + Math.floor(z)) ? 0 : 1) + (own.has(Math.floor(x) + ',' + Math.floor(z - d / 2 - 0.2)) ? 0 : 1) + (own.has(Math.floor(x) + ',' + Math.floor(z + d / 2 + 0.2)) ? 0 : 1) + r() * 0.9
          if (!best || s > best.s) best = { x, z, a, o, s }
        }
      }
      if (best) { taken.push({ o: obb(best.x, best.z, best.a ? sh.d : sh.w, best.a ? sh.w : sh.d), y: 0 }); return best }
    }
  }
  return null
}

const parse = (list: string) => list.split(' ').filter(Boolean).flatMap((w) => { const [id, n] = w.split('*'); return Array<number>(+(n ?? 1)).fill(KIND[id]) })
const built = new Map<string, Level>()
export function build(s: Spec): Level {
  const key = keyOf(s); let L = built.get(key); if (L) return L
  L = make(sourceOf(s), s)
  if (built.size > 40) built.delete(built.keys().next().value!)
  built.set(key, L); return L
}
export function make(src: Src, s: Spec): Level {
  const g = src.map, W = g[0].length, H = g.length, st = src.st ?? {}, r = rng(s.seed * 7 + s.lv * 131 + 5)
  const boxes: Box[] = [...merge(g, (c) => c === '#', 0, 3.6, 'wall'), ...merge(g, (c) => c === 'D', 1.95, 3.6, 'lintel'), ...merge(g, (c) => c === '-', 0, 0.75, 'fence'), ...merge(g, (c) => c === 'C', 0, 1.5, 'cab'), ...merge(g, (c) => c === 'u', UP + 1.95, 3.6, 'lintel'), ...merge(g, isUp, -1, UP, 'step')]
  const windows: Level['windows'] = [], lift: Level['lift'] = [], spawns: Level['spawns'] = [], lanes = new Set<number>()
  g.forEach((row, z) => [...row].forEach((c, x) => {
    if (c === 'W') {
      // Cửa sổ trên gác thì bậu cao hơn một tầng
      const base = [g[z][x - 1], g[z][x + 1], g[z - 1]?.[x], g[z + 1]?.[x]].some((q) => q && isUp(q)) ? UP : 0, at = { x0: x, z0: z, x1: x + 1, z1: z + 1 }
      windows.push({ x, z }); boxes.push({ ...at, y0: 0, y1: base + 0.6, k: 'sill' }, { ...at, y0: base + 0.6, y1: base + 1.95, k: 'glass', win: windows.length - 1 }, { ...at, y0: base + 1.95, y1: 3.6, k: 'lintel' })
    }
    if (c === 'E') lift.push({ x, z })
    if (c === 'P') spawns.push({ x: x + 0.5, z: z + 0.5, team: s.mode === 'duel' ? (x < W / 2 ? 0 : 1) : 0 })
    if (c === '=') lanes.add(x)
    // Hông dốc là thành chắn mỏng, để đồ không lách lên từ bên cạnh
    const q = RAMP[c]
    if (q) for (const [dx, dz] of q[0] ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) { const n = g[z + dz]?.[x + dx] ?? '#'; if (!RAMP[n] && !isUp(n) && n !== '#') boxes.push({ x0: x + (dx > 0 ? 0.94 : 0), x1: x + (dx < 0 ? 0.06 : 1), z0: z + (dz > 0 ? 0.94 : 0), z1: z + (dz < 0 ? 0.06 : 1), y0: 0, y1: 0.8, k: 'rail' }) }
  }))
  // Thùng xe: mỗi đội một hình chữ nhật bao các ô T, ba mặt có thành thấp, mặt quay về phía nhà để hở
  const trucks: Truck[] = []
  for (const team of s.mode === 'duel' ? [0, 1] : [0]) {
    let x0 = W, z0 = H, x1 = 0, z1 = 0
    g.forEach((row, z) => [...row].forEach((c, x) => { if (c === 'T' && (s.mode !== 'duel' || (x < W / 2 ? 0 : 1) === team)) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1) } }))
    if (x1 <= x0) continue
    trucks.push({ x0, z0, x1, z1, team })
    const open = s.mode === 'duel' && team === 1 ? 1 : 0
    const b = (bx0: number, bz0: number, bx1: number, bz1: number) => boxes.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, y0: 0, y1: 0.45, k: 'board' })
    b(x0, z0 - 0.12, x1, z0); b(x0, z1, x1, z1 + 0.12)
    const side = open ? x0 - 0.12 : x1
    if (g[z0][open ? x0 - 1 : x1] !== 'C') b(side, z0, side + 0.12, z1)
  }
  if (!spawns.length) spawns.push({ x: trucks[0].x0 - 1, z: trucks[0].z1 + 0.5, team: 0 })
  const cur: [number, number] = st.cur ?? [0, 0]
  const L: Level = { key: keyOf(s), name: src.name, tip: src.tip, theme: src.theme, music: src.music, W, H, g, boxes, windows, trucks, spawns, items: [], cur, wave: st.wave ?? 0, wind: st.wind ?? 0, bikes: st.bikes ?? 0, lanes: [...lanes], ghost: st.ghost ?? 0, crack: st.crack ?? 0, roll: st.roll ?? 0, lift, goals: s.mode === 'coop' ? [...(st.goals ?? [])] : [], boss: !!st.boss }

  const rooms = new Map<number, [number, number][]>()
  g.forEach((row, z) => [...row].forEach((c, x) => { if (isRoom(c)) { const n = roomOf(c); (rooms.get(n) ?? rooms.set(n, []).get(n)!).push([x, z]) } }))
  const want: { k: number; room: number; req: boolean }[] = []
  for (const list of [src.rooms, src.extra ?? {}]) for (const [room, str] of Object.entries(list)) for (const k of parse(str)) want.push({ k, room: +room, req: !(has(def(k), 'a') && L.goals.includes('pets')) })
  if (L.goals.includes('gift')) { const ids = [...rooms.keys()]; want.push({ k: KIND.gift, room: ids[Math.floor(r() * ids.length)], req: false }) }
  // Món to bày trước
  const area = (k: number) => shape(k, 0).w * shape(k, 0).d
  shuffle(r, want).sort((a, b) => area(b.k) - area(a.k))
  const taken: { o: Obb; y: number }[] = []
  for (const q of want) {
    let p = null, room = q.room
    for (const id of [q.room, ...[...rooms.keys()].filter((i) => i !== q.room && (s.mode !== 'duel' || (i > 4) === (q.room > 4)))]) { if (rooms.has(id)) p = place(L, q.k, rooms.get(id)!, r, taken, 0.8); if (p) { room = id; break } }
    if (p) L.items.push({ k: q.k, ...p, room, req: q.req })
  }
  return L
}

/** Sinh nhà ngẫu nhiên: hai dãy phòng hai bên hành lang. size 0..4. */
const POOL = ['box', 'box', 'box', 'books', 'stool', 'chair', 'chair', 'table', 'trays', 'sofa', 'wardrobe', 'fridge', 'washer', 'tv', 'fan', 'cooker', 'mattress', 'mat', 'jar', 'bonsai', 'mirror', 'painting', 'vase', 'dishes', 'chicken', 'cat', 'dog', 'pig', 'rice', 'icebox', 'sewing', 'statue', 'speaker', 'zither', 'lsofa', 'bed', 'safe', 'kumquat']
export function generate(seed: number, size: number): Src {
  const r = rng(seed * 2654435761 + 11), pickN = (n: number) => Math.floor(r() * n)
  const cols = 2 + (size > 2 ? 1 : 0), rw = 4 + (r() < 0.5 ? 1 : 0), Wh = cols * (rw + 1) + 1
  const rows: string[][] = []
  for (let z = 0; z < 13; z++) rows.push(Array.from({ length: Wh }, (_, x) => (z === 0 || z === 12 || x === 0 || x === Wh - 1 ? '#' : z === 4 || z === 8 ? '#' : z > 4 && z < 8 ? '.' : x % (rw + 1) === 0 ? '#' : String((z < 4 ? 0 : cols) + Math.floor(x / (rw + 1)) + 1))))
  for (let c = 0; c < cols; c++) for (const z of [4, 8]) { const x = 1 + c * (rw + 1) + pickN(rw - 1); rows[z][x] = 'D'; rows[z][x + 1] = 'D'; if (r() < 0.6) rows[z === 4 ? 0 : 12][1 + c * (rw + 1) + pickN(rw)] = 'W' }
  for (const z of [5, 6, 7]) rows[z][Wh - 1] = 'D'
  const yard = [',,,,,,,,', ',,,,,,,,', ',,,,,,,,', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,TTTTTC', ',,,,,,,,', ',,,P,P,,', ',,P,P,P,', ',,,P,P,,', ',,,,,,,,']
  const rooms: Record<string, string> = {}, n = 8 + size * 2 + pickN(3)
  let big = 0
  for (let i = 0; i < n; i++) {
    let id = POOL[pickN(POOL.length)]
    if (def(KIND[id]).need >= 2 && ++big > 3 + size) id = 'box'
    const room = String(1 + (i % (cols * 2))); rooms[room] = (rooms[room] ? rooms[room] + ' ' : '') + id
  }
  const themes = ['pho', 'ngap', 'tapthe', 'cho', 'doi', 'ma', 'tet'] as const, th = themes[pickN(themes.length)]
  return { name: 'Nhà khách quen', tip: 'Căn nhà chưa ai từng dọn, xem kỹ rồi hẵng khiêng', map: rows.map((q, i) => q.join('') + yard[i]), rooms, theme: th, music: WORLDS.find((w) => w.theme === th)!.music, st: { wind: th === 'doi' ? 3 : 0, ghost: th === 'ma' ? 7 : 0, crack: th === 'tet' ? 7 : 0 } }
}
export { ITEMS }
