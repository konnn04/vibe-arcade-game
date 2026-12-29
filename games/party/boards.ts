/** Năm bàn hội: đồ thị các ô trong không gian, mỗi bàn một mối nguy riêng. */
import { rng, type Rng } from '@arcade/sdk'

export type Tile = 'start' | 'plus' | 'heal' | 'trap' | 'item' | 'event' | 'land' | 'shop' | 'cache' | 'duel'
export interface Node { x: number; y: number; z: number; k: Tile; next: number[]; /** Đi tới ô này bằng cầu, bên dưới không có đất. */ air?: boolean; /** Có miếu hồi sinh. */ grave?: boolean }
export type BoardId = 'lang' | 'song' | 'nui' | 'ma' | 'mix'
export interface Board { id: BoardId; name: string; about: string; /** Tên chuyện xảy ra ở ô chấm hỏi. */ danger: string; nodes: Node[]; spots: number[]; /** Số rương mở cùng lúc. */ chests: number; blobs: [x: number, z: number, r: number, y: number][] }
const { cos, sin, PI, round, hypot } = Math
const r2 = (v: number) => round(v * 100) / 100
const N = (x: number, y: number, z: number, k: Tile, next: number[] = [], e: Partial<Node> = {}): Node => ({ x: r2(x), y: r2(y), z: r2(z), k, next, ...e })
/** Trộn loại ô theo nhịp: cứ vài ô lại có một chỗ đáng dừng. */
const BEAT: Tile[] = ['plus', 'land', 'item', 'trap', 'plus', 'event', 'land', 'heal', 'plus', 'land', 'item', 'plus', 'trap', 'land', 'event', 'plus', 'heal', 'land', 'plus', 'duel', 'land', 'item']
type At = (u: number) => [number, number, number]
/** Vòng kín n ô theo một đường cong, chia đều theo quãng đường để khúc cua gắt không dồn ô. */
function loop(n: number, f: At, base = 0, shift = 0): Node[] { const M = 600, len = [0]; for (let k = 1; k <= M; k++) { const a = f((k - 1) / M), b = f(k / M); len.push(len[k - 1] + hypot(b[0] - a[0], b[2] - a[2])) } const even = (u: number) => len.findIndex((v) => v >= u * len[M]) / M; return [...Array(n)].map((_, i) => { const [x, y, z] = f(even(i / n)); return N(x, y, z, BEAT[(i + shift) % BEAT.length], [base + ((i + 1) % n)]) }) }
/** Lối tắt từ ô a tới ô b, cong lên giữa chừng. */
function link(l: Node[], a: number, b: number, kinds: Tile[], lift = 0, air = false, bend = 0) {
  const A = l[a], B = l[b], first = l.length, L = hypot(B.x - A.x, B.z - A.z) || 1, px = -(B.z - A.z) / L, pz = (B.x - A.x) / L
  kinds.forEach((k, i) => { const u = (i + 1) / (kinds.length + 1), s = sin(u * PI); l.push(N(A.x + (B.x - A.x) * u + px * bend * s, A.y + (B.y - A.y) * u + lift * s, A.z + (B.z - A.z) * u + pz * bend * s, k, [i + 1 < kinds.length ? first + i + 1 : b], air ? { air } : {})) })
  l[a].next.push(first); return first
}
const mark = (l: Node[], m: Partial<Record<Tile, number[]>>, graves: number[]) => { for (const [k, v] of Object.entries(m)) for (const i of v!) l[i].k = k as Tile; for (const i of graves) l[i].grave = true; return l }

function village(): Board {
  const l = loop(38, (u) => { const a = PI / 2 + u * PI * 2, R = 1 + 0.12 * sin(a * 3 + 0.6); return [cos(a) * 21 * R, 0.5 + 0.9 * sin(a * 2 + 1), sin(a) * 15.5 * R] })
  link(l, 6, 25, ['event', 'plus', 'shop', 'land', 'item', 'trap', 'plus'], 1.2); link(l, 14, 34, ['land', 'cache', 'trap', 'heal', 'land'], 0.6, false, 3)
  return { id: 'lang', name: 'Làng Đình Trâu Điên', about: 'Giẫm ô chấm hỏi là trâu lồng lên, húc cả đoạn đường phía trước', danger: 'Trâu lồng!', nodes: mark(l, { start: [0], shop: [9, 28], cache: [20] }, [5, 18, 30, 41]), spots: [4, 11, 17, 23, 29, 35, 42, 48], chests: 1, blobs: [[0, 0, 5.5, 1.1], [-13, -9, 3, 0.7], [15, 9, 3, 0.7]] }
}
function river(): Board {
  const l = loop(32, (u) => { const a = PI / 2 + u * PI * 2; return [cos(a) * 21.5, 0.35 + 1.15 * Math.max(0, sin(a * 3)), sin(a) * 14.5] })
  const base = l.length; l.push(...loop(12, (u) => { const a = -PI / 2 + u * PI * 2; return [cos(a) * 7.4, 1.7, sin(a) * 5] }, base, 5))
  link(l, 4, base + 5, ['plus', 'land'], 0.8, true); link(l, 15, base + 8, ['item', 'trap'], 0.6, true); link(l, 25, base + 2, ['land', 'plus'], 0.6, true); link(l, base + 6, 1, ['heal', 'plus'], 0.5, true, 2); link(l, base + 11, 19, ['event', 'plus'], 0.6, true); link(l, base + 3, 29, ['plus', 'item'], 0.5, true, 2)
  return { id: 'song', name: 'Chợ Nổi Nước Dâng', about: 'Ô chấm hỏi gọi nước dâng, ai đứng chỗ thấp là bị cuốn', danger: 'Nước dâng!', nodes: mark(l, { start: [0], shop: [7, 21, base + 9], cache: [base, 12] }, [2, 10, 22, base + 4]), spots: [6, 11, 18, 23, 28, base + 1, base + 7, base + 10], chests: 1, blobs: [[0, 0, 4.4, 1.7], [21, -10, 3, 0.8], [-21, 10, 3, 0.8]] }
}
function mountain(): Board {
  // Bốn bậc thềm xếp như khán đài: bậc sau cao hơn bậc trước nên không ô nào khuất. Leo zíc zắc lên rồi về bằng cầu mé trái
  const l: Node[] = [], Z = [14.5, 6, -3, -12], Y = [0.4, 1.9, 3.8, 6]
  for (let r = 0; r < 4; r++) {
    const d = r % 2 ? -1 : 1
    for (let i = 0; i < 11; i++) { const x = d * (-18 + i * 3.6); l.push(N(x, Y[r] + sin(x * 0.2 + r) * 0.25, Z[r] + sin(x * 0.19 + r * 1.7) * 1.1, BEAT[l.length % BEAT.length], [l.length + 1])) }
    if (r < 3) l.push(N(d * 21, (Y[r] + Y[r + 1]) / 2, (Z[r] + Z[r + 1]) / 2, BEAT[l.length % BEAT.length], [l.length + 1]))
  }
  l[46].next = []; link(l, 46, 0, ['item', 'plus', 'land', 'event', 'plus', 'heal'], 1.4, true, 8); link(l, 5, 18, ['land', 'trap'], 0.2); link(l, 16, 31, ['cache', 'trap'], 0.2); link(l, 29, 42, ['heal', 'plus'], 0.2)
  return { id: 'nui', name: 'Núi Rồng Phun Lửa', about: 'Rồng ngủ trên đỉnh. Giẫm ô chấm hỏi là nó phun lửa vào chỗ đông người', danger: 'Rồng phun lửa!', nodes: mark(l, { start: [0], shop: [10, 33], cache: [44] }, [3, 19, 30, 41]), spots: [8, 14, 21, 27, 34, 38, 45, 49], chests: 1, blobs: [[0, -19.5, 3.2, 10]] }
}
function haunted(): Board {
  const l = loop(40, (u) => { const a = PI / 2 + u * PI * 2; return [sin(a * 2) * 9 + cos(a) * 15, 0.7 + 0.6 * sin(a * 3), sin(a) * 15] }, 0, 7)
  link(l, 8, 28, ['trap', 'land', 'item', 'trap'], 0.4); link(l, 16, 37, ['cache', 'heal', 'trap', 'land'], 0.5); link(l, 32, 3, ['plus', 'shop', 'land'], 0.4, true)
  return { id: 'ma', name: 'Nghĩa Địa Đêm Rằm', about: 'Ông Kẹ lảng vảng trên đường, cuối mỗi vòng lại vồ người gần nhất', danger: 'Ông Kẹ hiện hình!', nodes: mark(l, { start: [0], shop: [13, 25] }, [6, 15, 24, 34]), spots: [5, 11, 19, 23, 30, 36, 42, 46], chests: 2, blobs: [[0, 6, 3, 0.8], [-10, -8, 2.6, 0.8], [11, -7, 2.6, 0.8]] }
}
/** Bàn ngẫu nhiên: vòng méo, lối tắt và ô xáo theo hạt giống nên ván nào cũng khác. */
function wild(seed: number): Board {
  const r: Rng = rng(seed ^ 0x51f3), k = [r() * 6, r() * 6, r() * 6], n = 34 + Math.floor(r() * 7), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const l = loop(n, (u) => { const a = PI / 2 + u * PI * 2, R = 1 + 0.13 * sin(a * 2 + k[0]) + 0.11 * sin(a * 3 + k[1]); return [cos(a) * 21 * R, 1 + 1.1 * sin(a * 2 + k[2]), sin(a) * 15 * R] }, 0, int(0, 21))
  const pool: Tile[] = ['plus', 'land', 'trap', 'item', 'heal', 'land', 'event', 'plus']
  for (let i = 0; i < 3; i++) { const a = int(2, 9) + Math.floor((i * n) / 3), b = (a + int(12, 17)) % n; if (l[a % n].next.length > 1) continue; const c = [...Array(int(3, 5))].map(() => pool[int(0, pool.length - 1)]); if (i === 0) c[1] = 'cache'; link(l, a % n, b, c, 0.5 + r() * 1.6, r() < 0.5, (r() - 0.5) * 6) }
  for (let i = 1; i < n; i++) if (r() < 0.35) l[i].k = pool[int(0, pool.length - 1)]
  const at = (u: number) => Math.floor(u * n)
  return { id: 'mix', name: 'Cõi Hỗn Mang', about: 'Đường đi xáo lại mỗi ván, ô chấm hỏi gọi mưa thiên thạch', danger: 'Thiên thạch rơi!', nodes: mark(l, { start: [0], shop: [at(0.3), at(0.72)], cache: [at(0.5)] }, [at(0.1), at(0.38), at(0.6), at(0.88)]), spots: [at(0.12), at(0.22), at(0.34), at(0.45), at(0.56), at(0.67), at(0.79), at(0.9)], chests: 1, blobs: [] }
}
export const BOARDS: Board[] = [village(), river(), mountain(), haunted(), wild(7)]
export const boardById = (id: string, seed = 7) => (id === 'mix' ? wild(seed) : BOARDS.find((b) => b.id === id) ?? BOARDS[0])
