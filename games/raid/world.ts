import { clamp, rng, type Rng } from '@arcade/sdk'

/** Ô: 0 trống, 1 đất, 2 đá, 3 gạch, 4 thép (không phá được), 5 gỗ, 6 bệ bay cố định, 7 thuốc nổ, 8 ván mỏng, 9 nước thải, 12 cổng. */
export const T = { air: 0, dirt: 1, rock: 2, brick: 3, steel: 4, wood: 5, hover: 6, tnt: 7, plank: 8, acid: 9, gate: 12 } as const
export const THP: Record<number, number> = { 1: 2, 2: 5, 3: 3, 5: 2, 7: 1, 8: 2 }
export const solid = (t: number) => t > 0 && t !== 8 && t !== 9
export const H = 42
export type Theme = 'field' | 'sand' | 'snow' | 'town' | 'swamp' | 'forge'
export type Foe = 'grunt' | 'shield' | 'bomber' | 'sniper' | 'heavy' | 'bee' | 'turret' | 'hound'
export type Boss = 'drill' | 'queen' | 'crab' | 'king'
export type Sec = 'hills' | 'fort' | 'tunnel' | 'bridge' | 'tower' | 'base' | 'chase' | 'mine' | 'camp'
export interface Mission { name: string; intro: string; th: Theme; secs: Sec[]; boss?: Boss; foes: Foe[]; seed: number; dark?: boolean }
const F = (...f: Foe[]) => f
export const MISSIONS: Mission[] = [
  { name: 'Mở hàng rào', intro: 'Phá máy phát điện để mở cổng, cứu bạn bị nhốt', th: 'field', seed: 11, foes: F('grunt', 'grunt', 'hound'), secs: ['hills', 'fort', 'camp', 'hills', 'bridge', 'camp', 'fort', 'hills', 'camp', 'mine', 'tower'] },
  { name: 'Kho thóc mất cắp', intro: 'Quân rỉ sét giấu thóc trong hầm', th: 'field', seed: 23, foes: F('grunt', 'shield', 'hound', 'bomber'), secs: ['tunnel', 'fort', 'camp', 'tower', 'hills', 'camp', 'mine', 'fort', 'camp', 'bridge', 'hills', 'tunnel'] },
  { name: 'Máy Khoan Háu Đói', intro: 'Thứ gì đó đang đào dưới chân bạn', th: 'field', seed: 37, foes: F('grunt', 'bomber', 'hound', 'shield'), secs: ['mine', 'tunnel', 'camp', 'chase', 'fort', 'camp', 'tunnel', 'mine', 'camp', 'fort'], boss: 'drill' },
  { name: 'Hẻm đá đỏ', intro: 'Coi chừng tia ngắm từ trên cao', th: 'sand', seed: 41, foes: F('grunt', 'sniper', 'hound'), secs: ['bridge', 'hills', 'camp', 'tower', 'bridge', 'camp', 'fort', 'hills', 'fort', 'camp', 'tower', 'mine'] },
  { name: 'Chuyến tàu bỏ hoang', intro: 'Máy nghiền đuổi sát, đừng dừng lại', th: 'sand', seed: 53, foes: F('grunt', 'bee', 'bomber', 'turret'), secs: ['base', 'chase', 'camp', 'mine', 'tower', 'camp', 'chase', 'base', 'camp', 'fort', 'bridge'] },
  { name: 'Tổ Ong Chúa Sắt', intro: 'Nghe tiếng vo ve thì tìm chỗ nấp', th: 'swamp', seed: 67, foes: F('bee', 'grunt', 'sniper', 'bomber'), secs: ['bridge', 'tunnel', 'camp', 'tower', 'bridge', 'camp', 'hills', 'fort', 'camp', 'tunnel', 'tower'], boss: 'queen' },
  { name: 'Đèo tuyết', intro: 'Đường cao, gió lạnh, địch đông', th: 'snow', seed: 71, foes: F('grunt', 'shield', 'sniper', 'hound'), secs: ['hills', 'tower', 'camp', 'bridge', 'fort', 'camp', 'tower', 'hills', 'base', 'camp', 'mine', 'bridge'] },
  { name: 'Hầm mỏ đóng băng', intro: 'Trong hầm tối, mỗi thùng thuốc nổ là một ngọn đèn', th: 'snow', seed: 83, dark: true, foes: F('grunt', 'heavy', 'bomber', 'turret'), secs: ['mine', 'tunnel', 'camp', 'chase', 'mine', 'camp', 'tunnel', 'base', 'camp', 'fort', 'mine'] },
  { name: 'Cua Thép Vịnh Lạnh', intro: 'Nó nặng, nhưng cái mai đã nứt', th: 'swamp', seed: 97, foes: F('shield', 'bee', 'sniper', 'heavy'), secs: ['bridge', 'base', 'camp', 'tunnel', 'bridge', 'camp', 'tower', 'fort', 'camp', 'hills', 'base'], boss: 'crab' },
  { name: 'Phố ống khói', intro: 'Leo mái nhà, xuyên tường gạch', th: 'town', seed: 101, foes: F('grunt', 'shield', 'sniper', 'heavy', 'bee'), secs: ['fort', 'tower', 'camp', 'base', 'fort', 'camp', 'chase', 'tower', 'fort', 'camp', 'tunnel', 'base'] },
  { name: 'Lò đúc không ngủ', intro: 'Phá dây chuyền trước khi quân mới ra lò', th: 'forge', seed: 113, foes: F('heavy', 'turret', 'bomber', 'shield', 'hound'), secs: ['base', 'mine', 'camp', 'base', 'chase', 'camp', 'tunnel', 'tower', 'base', 'camp', 'fort', 'mine'] },
  { name: 'Ngai vàng Vua Rỉ', intro: 'Đi hết con đường này là về nhà', th: 'forge', seed: 127, foes: F('grunt', 'shield', 'sniper', 'heavy', 'bee', 'bomber', 'turret'), secs: ['fort', 'base', 'camp', 'chase', 'tower', 'camp', 'mine', 'base', 'fort', 'camp', 'tower', 'base'], boss: 'king' },
]
export interface Spawn { k: Foe | 'cage' | 'gen' | 'crate' | Boss; x: number; y: number }
export interface Gate { x: number; y: number; /** Máy phát phải phá: chỉ số trong spawn. */ gens: number[] }
export interface Camp { x: number; y: number }
export interface World { W: number; c: Uint8Array; sp: Spawn[]; gates: Gate[]; camps: Camp[]; chase: { x0: number; x1: number }[]; arena: { x0: number; x1: number; y: number } | null; pad: Camp; th: Theme; dark: boolean }
export const at = (w: World, x: number, y: number) => (x < 0 || x >= w.W ? T.steel : y < 0 ? T.steel : y >= H ? 0 : w.c[y * w.W + x])

/** Dựng màn từ các đoạn. Cùng số màn và hạt giống thì mọi máy ra y hệt nhau. */
export function build(m: Mission, seed: number, hard = 0): World {
  const r: Rng = rng(m.seed * 1000 + seed), W = 40 + m.secs.reduce((a, s) => a + { hills: 50, fort: 46, tunnel: 54, bridge: 48, tower: 40, base: 52, chase: 74, mine: 50, camp: 16 }[s], 0) + (m.boss ? 40 : 0), c = new Uint8Array(W * H)
  const w: World = { W, c, sp: [], gates: [], camps: [], chase: [], arena: null, pad: { x: 0, y: 0 }, th: m.th, dark: !!m.dark }
  const set = (x: number, y: number, t: number) => { if (x >= 0 && x < W && y >= 0 && y < H) c[y * W + x] = t }, get = (x: number, y: number) => at(w, x, y)
  const box = (x0: number, y0: number, x1: number, y1: number, t: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t) }
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), put = (k: Spawn['k'], x: number, y: number) => w.sp.push({ k, x: x + 0.5, y })
  const stone = m.th === 'town' || m.th === 'forge'
  /** Cột đất: mặt trên ở h, đá xen dưới sâu, đáy là thép. */
  const col = (x: number, h: number) => { for (let y = 0; y < h; y++) set(x, y, y === 0 ? T.steel : y < h - 4 && (r() < 0.45 || y < 3) ? T.rock : stone && y === h - 1 ? T.brick : T.dirt) }
  const foe = (x: number, y: number, list: Foe[] = m.foes) => { const k = list[ri(0, list.length - 1)]; if (k === 'bee') put(k, x, y + ri(4, 6)); else put(k, x, y) }
  const top = (x: number) => { let y = H - 1; while (y > 0 && !solid(get(x, y))) y--; return y + 1 }
  const crew = (x0: number, x1: number, n: number, list?: Foe[]) => { n += 1 + hard; for (let i = 0; i < n; i++) { const x = Math.round(x0 + ((i + 0.3 + r() * 0.5) / n) * (x1 - x0)); foe(x, top(x), list) } }
  let x = 0, g = 12, first = 0
  const flat = (n: number, h = g) => { for (let i = 0; i < n; i++) col(x + i, h) }
  /** Cổng thép cao tới trời, chỉ mở khi phá hết máy phát phía trước. */
  const gate = () => {
    const gens = w.sp.map((s, i) => [s, i] as const).filter(([s, i]) => s.k === 'gen' && i >= first).map(([, i]) => i); first = w.sp.length
    flat(4); box(x + 1, 0, x + 1, H - 1, T.steel); box(x + 1, g, x + 1, g + 4, T.gate); if (gens.length) w.gates.push({ x: x + 1, y: g, gens }); else box(x + 1, g, x + 1, H - 1, 0)
    x += 4
  }
  const S: Record<Sec, () => void> = {
    hills() {
      let h = g
      for (let i = 0; i < 46; i++) { if (i % 5 === 4) h = clamp(h + ri(-2, 2), 9, 16); col(x + i, h) }
      // Hai chòi gỗ có lính canh, một hang nhốt bạn dưới đất
      for (const q of [9, 30]) { const X = x + q + ri(0, 3), y = top(X + 2); for (let i = 0; i < 6; i++) for (let k = top(X + i); k < y; k++) set(X + i, k, T.dirt); box(X, y, X, y + 3, T.wood); box(X + 5, y, X + 5, y + 3, T.wood); box(X, y + 4, X + 5, y + 4, T.wood); box(X, y, X, y + 1, 0); box(X + 5, y, X + 5, y + 1, 0); foe(X + 2, y); foe(X + 3, y + 5, m.foes.includes('sniper') ? ['sniper'] : undefined); if (r() < 0.7) set(X + 4, y, T.tnt) }
      const X = x + 21, y = Math.max(4, top(X) - 7); box(X, y, X + 5, y + 2, 0); put('cage', X + 1, y); foe(X + 4, y)
      crew(x + 3, x + 44, 5); put('crate', x + 26, top(x + 26)); g = h; x += 46; gate()
    },
    fort() {
      flat(42); const X = x + 8, f = 3, n = 24
      box(X, g, X + n, g + f * 5, T.brick)
      for (let k = 0; k < f; k++) { box(X + 1, g + k * 5, X + n - 1, g + k * 5 + 3, 0); if (k) for (let i = 1; i < n; i++) set(X + i, g + k * 5 - 1, T.wood); const h = k % 2 ? X + n - 4 : X + 3; if (k) box(h, g + k * 5 - 1, h + 1, g + k * 5 - 1, T.plank); const q = X + 9 + ri(0, 5); box(q, g + k * 5 + 1, q, g + k * 5 + 3, T.brick); foe(X + 6, g + k * 5); foe(X + 14, g + k * 5); foe(X + 19, g + k * 5); if (k !== 1) set(X + ri(10, 17), g + k * 5, T.tnt) }
      box(X, g, X, g + 1, 0); box(X, g + 5, X, g + 7, 0); put('gen', X + n - 2, g + 10); put('cage', X + n - 3, g); if (r() < 0.6) put('gen', X + n - 6, g + 5); put('crate', X + 3, g + 10)
      foe(X + 8, g + 16, ['turret']); foe(X + 17, g + 16); crew(x + 1, x + 7, 2); crew(X + n + 2, x + 41, 2); x += 42; gate()
    },
    tunnel() {
      const h = g + 9; for (let i = 0; i < 50; i++) col(x + i, i < 3 ? g : h)
      for (let i = 0; i < 50; i++) { box(x + i, g, x + i, g + 3 + (Math.sin(i * 0.5) > 0.3 ? 1 : 0), 0); if (i > 5 && i < 45) { const y = g - 7 + Math.round(Math.sin(i * 0.3)); box(x + i, y, x + i, y + 3, 0) } }
      for (const q of [8, 26, 41]) box(x + q, g - 7, x + q + 1, g - 1, 0), box(x + q, g - 1, x + q + 1, g - 1, T.plank)
      for (const q of [15, 33]) { box(x + q, g - 9, x + q + 3, g - 8, T.acid); box(x + q, g - 7, x + q + 3, g - 5, 0) }
      for (const q of [12, 22, 37]) { box(x + q, g, x + q, g + 1 + ri(0, 2), T.wood); set(x + q + 1, g, T.tnt) }
      put('gen', x + 30, top2(x + 30, g - 7)); put('cage', x + 21, top2(x + 21, g - 7)); put('crate', x + 44, g); put('cage', x + 47, h)
      for (const q of [10, 18, 27, 35, 43]) foe(x + q, g); for (const q of [11, 24, 38]) foe(x + q, top2(x + q, g - 7), ['grunt', 'hound']); foe(x + 20, h); foe(x + 34, h)
      x += 50; for (let i = 1; i < 9; i++) box(x - i, g, x - i, g + 9 - i > g ? H - 1 : g, 0); gate()
    },
    bridge() {
      for (let i = 0; i < 44; i++) if (i < 5 || i > 38) col(x + i, g); else { set(x + i, 0, T.steel); box(x + i, 1, x + i, 3, T.acid) }
      for (let i = 5; i <= 38; i++) if (i % 9 !== 8) set(x + i, g - 1, i % 9 === 0 ? T.wood : T.plank)
      for (const q of [12, 21, 30]) { box(x + q, 1, x + q + 1, g - 2, T.brick); box(x + q, g - 1, x + q + 1, g - 1, T.steel); if (q !== 21) { box(x + q - 1, g + 5, x + q + 2, g + 5, T.wood); box(x + q + 1, g + 4, x + q + 1, g, 0); foe(x + q, g + 6, m.foes.includes('sniper') ? ['sniper'] : undefined) } }
      box(x + 19, g + 8, x + 25, g + 8, T.hover); put('cage', x + 21, g + 9); foe(x + 24, g + 9); for (const q of [17, 27]) set(x + q, g + 3 + ri(0, 2), T.plank), set(x + q + 1, g + 5, T.plank)
      put('gen', x + 40, g); for (const q of [9, 15, 24, 33, 41]) foe(x + q, g); if (m.foes.includes('bee')) { put('bee', x + 18, g + 7); put('bee', x + 29, g + 6) } put('crate', x + 21, g); x += 44; gate()
    },
    tower() {
      flat(36); const X = x + 10
      box(X, g, X + 1, g + 17, T.steel); box(X + 14, g, X + 15, g + 17, T.steel); box(X, g, X + 1, g + 2, 0); box(X + 14, g + 13, X + 15, g + 15, 0)
      for (let k = 1; k <= 4; k++) { box(X + 2, g + k * 4, X + 13, g + k * 4, k === 4 ? T.steel : T.wood); const h = k % 2 ? X + 11 : X + 3; box(h, g + k * 4, h + 1, g + k * 4, T.plank) }
      for (let k = 0; k < 4; k++) { foe(X + 5, g + k * 4 + (k ? 1 : 0)); foe(X + 10, g + k * 4 + (k ? 1 : 0)); if (k % 2) set(X + 7, g + k * 4 + 1, T.tnt) }
      box(X + 5, g + 17, X + 10, g + 17, 0); put('gen', X + 7, g + 17); foe(X + 4, g + 17, ['turret']); put('cage', X + 12, g + 9); put('crate', X + 3, g + 13); put('gen', X + 20, g); crew(x + 1, x + 8, 2); crew(X + 17, x + 35, 3); x += 36; gate()
    },
    base() {
      flat(48)
      for (const [q, n, f] of [[6, 14, 2], [26, 16, 3]] as const) { const X = x + q; for (let k = 0; k < f; k++) { const y = g + k * 5; for (const i of [0, n]) box(X + i, y, X + i, y + 4, k ? T.brick : T.rock); box(X, y + 4, X + n, y + 4, T.brick); box(X, y, X, y + 2, 0); box(X + n, y, X + n, y + 2, 0); for (const i of [4, n - 4]) set(X + i, y + 4, T.steel); box(X + (k % 2 ? 2 : n - 3), y + 4, X + (k % 2 ? 3 : n - 2), y + 4, T.plank); foe(X + 4, y); foe(X + n - 5, y, k ? undefined : m.foes.includes('heavy') ? ['heavy'] : undefined); for (let i = 0; i < 3; i++) if (r() < 0.6) set(X + 6 + i, y, T.tnt) } }
      put('gen', x + 36, g + 10); put('gen', x + 14, g + 5); put('cage', x + 32, g + 5); put('cage', x + 23, g); foe(x + 12, g + 10, ['turret']); foe(x + 30, g + 15, ['turret']); foe(x + 38, g + 15); put('crate', x + 33, g + 10); crew(x + 20, x + 25, 1); crew(x + 43, x + 47, 2); x += 48; gate()
    },
    mine() {
      const h = g + 7; for (let i = 0; i < 46; i++) col(x + i, i < 4 || i > 42 ? g : h)
      const room = (X: number, y: number, a: number, b: number) => { box(X, y, X + a, y + b, 0); return X }
      const A = room(x + 5, g, 9, 3), B = room(x + 18, g - 6, 9, 4), C = room(x + 31, g, 9, 4), D = room(x + 17, g + 2, 10, 2)
      for (const [X, y] of [[A + 7, g], [B + 7, g - 6], [C + 6, g], [D + 8, g + 2]]) box(X, y, X, y + 1, T.tnt)
      box(x + 10, h, x + 14, h + 3, T.rock); box(x + 28, h, x + 31, h + 2, T.rock); box(x + 14, g - 3, x + 18, g - 1, 0); box(x + 27, g - 3, x + 31, g - 1, 0)
      put('gen', B + 3, g - 6); put('cage', D + 3, g + 2); put('cage', C + 3, g); put('crate', A + 4, g)
      foe(A + 5, g); foe(B + 5, g - 6); foe(C + 5, g); foe(C + 8, g); foe(D + 6, g + 2, ['grunt', 'hound']); crew(x + 5, x + 41, 6); x += 46; gate()
    },
    chase() {
      const x0 = x + 5; let h = g
      for (let i = 0; i < 74; i++) { if (i % 9 === 8 && i < 64) h = clamp(h + ri(-1, 1) * 2, 10, 15); const pit = i > 12 && i < 62 && i % 16 < 3; if (pit) { set(x + i, 0, T.steel); box(x + i, 1, x + i, 3, T.acid) } else col(x + i, h) }
      for (let i = 15; i < 62; i += 8) { const X = x + i, y = top(X); if (i % 16 === 15) { box(X, y, X + 1, y + 3, T.wood); set(X, y, T.tnt) } else foe(X, y, ['grunt', 'hound', 'bomber']) }
      put('crate', x + 40, top(x + 40)); put('cage', x + 50, top(x + 50)); g = h; w.chase.push({ x0, x1: x + 68 }); x += 74
    },
    camp() { flat(16); w.camps.push({ x: x + 7, y: g }); put('crate', x + 13, g); x += 16 },
  }
  /** Mặt sàn gần y nhất, cho hang có đáy gợn sóng. */
  function top2(X: number, y: number) { while (y > 1 && !solid(get(X, y - 1))) y--; while (solid(get(X, y)) && y < H) y++; return y }
  flat(12); box(0, g, 0, H - 1, T.steel); w.camps.push({ x: 5, y: g }); x = 12
  for (const s of m.secs) S[s]()
  if (m.boss) {
    flat(40); const y = g; w.arena = { x0: x + 3, x1: x + 35, y }
    for (const q of [9, 26]) { box(x + q, y + 4, x + q + 4, y + 4, T.hover) } box(x + 16, y + 8, x + 21, y + 8, T.hover)
    put(m.boss, x + 28, y); x += 40
  }
  flat(W - x); w.pad = { x: x + 9, y: g }; box(W - 1, g, W - 1, H - 1, T.steel)
  // Dọn chỗ đứng: mọi thứ đặt ra phải có hai ô trống và có sàn
  for (const s of w.sp) { const X = Math.floor(s.x); if (s.k === 'bee') { while (solid(get(X, s.y)) && s.y < H - 2) s.y++; continue } while (solid(get(X, s.y)) && s.y < H - 3) s.y++; while (s.y > 1 && !solid(get(X, s.y - 1)) && get(X, s.y - 1) !== T.plank && get(X, s.y - 1) !== T.acid) s.y--; if (solid(get(X, s.y + 1))) set(X, s.y + 1, 0) }
  return w
}
export const randomMission = (seed: number): Mission => { const r = rng(seed), all: Sec[] = ['hills', 'fort', 'tunnel', 'bridge', 'tower', 'base', 'chase', 'mine'], pick = <A>(a: A[]) => a[Math.floor(r() * a.length)], foes: Foe[] = ['grunt', ...(['shield', 'bomber', 'sniper', 'heavy', 'bee', 'turret', 'hound'] as Foe[]).filter(() => r() < 0.55)], s: Sec[] = []; for (let i = 0; i < 8; i++) { let k = pick(all); while (k === s[s.length - 1]) k = pick(all); s.push(k); if (i === 1 || i === 3 || i === 5) s.push('camp') } return { name: 'Lệnh bất ngờ', intro: 'Không ai biết phía trước có gì', th: pick(['field', 'sand', 'snow', 'town', 'swamp', 'forge'] as Theme[]), seed: 1 + Math.floor(r() * 1e5), secs: s, foes, boss: pick(['drill', 'queen', 'crab', 'king'] as Boss[]), dark: r() < 0.2 } }
