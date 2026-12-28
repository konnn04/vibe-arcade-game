/** Ba bàn hội: đồ thị các ô, mỗi bàn một luật riêng. */
export type Tile = 'start' | 'plus' | 'minus' | 'shop' | 'event' | 'duel' | 'item'
export interface Node { x: number; z: number; k: Tile; next: number[]; /** Chỉ mở khi triều này. */ tide?: number; toll?: number }
export interface Board { id: string; name: string; about: string; nodes: Node[]; /** Chỗ cắm được cờ hội. */ spots: number[] }
const { cos, sin, PI, round } = Math
const at = (x: number, z: number, k: Tile, next: number[] = [], e: Partial<Node> = {}): Node => ({ x: round(x * 100) / 100, z: round(z * 100) / 100, k, next, ...e })
const RING: Tile[] = ['start', 'plus', 'plus', 'item', 'plus', 'minus', 'event', 'plus', 'shop', 'plus', 'duel', 'plus', 'minus', 'plus', 'event', 'plus', 'item', 'minus', 'plus', 'shop', 'plus', 'event', 'minus', 'plus', 'duel', 'plus']
/** Vòng bầu dục n ô, đi theo chiều kim đồng hồ từ phía gần người xem. */
const ring = (n: number, rx: number, rz: number, base: number, kinds: (i: number) => Tile): Node[] => [...Array(n)].map((_, i) => { const a = PI / 2 + (i / n) * PI * 2; return at(cos(a) * rx, sin(a) * rz, kinds(i), [base + ((i + 1) % n)]) })
/** Lối tắt đi thẳng từ ô a tới ô b qua các ô giữa. */
function path(nodes: Node[], a: number, b: number, kinds: Tile[], e: Partial<Node> = {}) {
  const A = nodes[a], B = nodes[b], first = nodes.length
  kinds.forEach((k, i) => { const u = (i + 1) / (kinds.length + 1); nodes.push(at(A.x + (B.x - A.x) * u, A.z + (B.z - A.z) * u, k, [i + 1 < kinds.length ? first + i + 1 : b], e)) })
  nodes[a].next.push(first)
  return first
}
function village(): Board {
  const n = ring(26, 10.5, 6.4, 0, (i) => RING[i])
  path(n, 4, 17, ['plus', 'event', 'shop', 'minus']); path(n, 11, 23, ['duel', 'plus', 'item'])
  return { id: 'lang', name: 'Làng Đình Ngày Đêm', about: 'Ngày đêm luân phiên: đêm cờ rẻ hơn nhưng ô xui mất gấp đôi', nodes: n, spots: [7, 13, 18, 22, 28, 31] }
}
function river(): Board {
  const n = ring(22, 11, 6.6, 0, (i) => RING[i])
  n.push(...ring(12, 5, 2.7, 22, (i) => (['plus', 'item', 'plus', 'event', 'plus', 'shop', 'plus', 'duel', 'plus', 'event', 'plus', 'minus'] as Tile[])[i]))
  // Ghe nối hai vòng, con nước lên xuống mở cặp này đóng cặp kia
  path(n, 3, 25, ['plus'], { tide: 0 }); path(n, 14, 31, ['plus'], { tide: 0 }); path(n, 8, 28, ['event'], { tide: 1 }); path(n, 19, 22, ['item'], { tide: 1 })
  path(n, 24, 5, ['plus'], { tide: 1 }); path(n, 30, 16, ['plus'], { tide: 1 }); path(n, 27, 11, ['minus'], { tide: 0 }); path(n, 33, 21, ['plus'], { tide: 0 })
  return { id: 'song', name: 'Chợ Nổi Con Nước', about: 'Con nước đổi mỗi lượt, cầu ghe mở chỗ này đóng chỗ kia', nodes: n, spots: [6, 12, 17, 23, 29] }
}
function mountain(): Board {
  const P: [number, number][] = [[-10.5, 6], [-7.5, 6.4], [-4.5, 6], [-1.5, 6.4], [1.5, 6], [4.5, 6.4], [7.5, 6], [10.5, 5], [11, 2], [8, 1], [5, 1.6], [2, 1], [-1, 1.6], [-4, 1], [-7, 1.6], [-10, 0.6], [-10.8, -2.6], [-8.6, -5.2], [-5.6, -6], [-2.6, -5], [0.4, -6], [3.4, -5], [6.4, -6], [9.4, -4.6], [11.6, -1.4], [-12, 3.4]]
  const n = P.map(([x, z], i) => at(x, z, RING[i], [i + 1]))
  n[23].next = [24]; n[24].next = [8]; n[16].next = [17]; n[25].next = [0]; n[15].next = [16, 25]
  // Cáp treo: trả xu để lên thẳng đỉnh
  path(n, 4, 20, ['plus', 'event'], { toll: 5 }); path(n, 12, 2, ['shop'])
  return { id: 'nui', name: 'Núi Rồng Ngủ', about: 'Rồng trở mình phun lửa từng sườn núi, cáp treo trả xu đi tắt', nodes: n, spots: [9, 13, 18, 21, 24, 26] }
}
export const BOARDS = [village(), river(), mountain()]
export const boardById = (id: string) => BOARDS.find((b) => b.id === id) ?? BOARDS[0]
