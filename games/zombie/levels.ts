import { rng, type Options, type Rng } from '@arcade/sdk'
import { MISSIONS, missionOf, PROP, type Leg } from './campaign'
import { FH, SILL, type Block, type House, type Kind, type Paint, type Ramp, type Slab, type Spot, type World } from './world'

/** Bản đồ chiến dịch: bề ngang, chiều dài một khu và nhà an toàn giữa hai khu. */
export const WIDE = 48, AREA = 46, SAFE = 8
type Side = 's' | 'n' | 'w' | 'e'
interface Plan {
  fl?: number; flat?: boolean; style?: number; safe?: boolean
  /** Cửa rộng hai mét: phía và khoảng cách từ góc tây hoặc nam. */
  doors: string[]
  /** Vách trong nhà: 'x' là vách dọc tại x, 's' là vách ngang tại s; rồi đoạn từ, tới, và các chỗ chừa lối. */
  parts?: ['x' | 's', number, number, number, number[]][]
  /** Thang ở mé tây hay mé đông; tầng kế đổi bên. */
  stair?: 'w' | 'e'
  windows?: boolean; bare?: boolean
}
/** Khu của một chặng trong thế giới. Toạ độ z giảm dần về phía bắc. */
export interface Area { south: number; north: number; posts: Spot[]; open: Spot[]; rooms: Spot[]; safe: { x: number; z: number; w: number; d: number }; inDoor: number; outDoor: number; lane: [number, number] }
export interface Level extends World { areas: Area[]; start: Spot }

class Make {
  blocks: Block[] = []; slabs: Slab[] = []; ramps: Ramp[] = []; houses: House[] = []; rooms: Spot[] = []; paint: Paint[] = []; gates: number[][] = []
  posts: Spot[] = []; open: Spot[] = []
  constructor(readonly W: number, readonly L: number, readonly r: Rng) {}
  z(s: number) { return this.L / 2 - s }
  /** Khối theo tâm (x, s), chân ở y. */
  put(k: Kind, x: number, s: number, w: number, d: number, h: number, y = 0, b = -1, door = 0) { this.blocks.push({ k, x, z: this.z(s), w, d, h, y, b, door }) }
  road(x0: number, s0: number, x1: number, s1: number, c: string, k?: Paint['k']) { this.paint.push({ x: (x0 + x1) / 2, z: this.z((s0 + s1) / 2), w: x1 - x0, d: s1 - s0, c, k }) }
  spot(x: number, s: number, y = 0, b = -1): Spot { return { x, z: this.z(s), y, b } }
  car(x: number, s: number, turn = false) { turn ? this.put('car', x, s, 4.6, 2.2, 1.5) : this.put('car', x, s, 2.2, 4.6, 1.5) }
  crate(x: number, s: number, h = 1.7) { this.put('crate', x, s, h > 1.5 ? 1.8 : 1.4, h > 1.5 ? 1.8 : 1.4, h) }
  barrel(x: number, s: number) { this.put('barrel', x, s, 0.9, 0.9, 1.2) }
  tree(x: number, s: number) { this.put('tree', x, s, 0.9, 0.9, 6) }

  /** Nhà vào được: tường mỏng có cửa sổ leo qua, cầu thang giữa các tầng. (x0, s0) là góc tây nam, số nguyên. */
  house(x0: number, s0: number, w: number, d: number, o: Plan) {
    const fl = o.fl ?? 1, b = this.houses.length, x1 = x0 + w, s1 = s0 + d, cx = x0 + w / 2, cs = s0 + d / 2
    this.houses.push({ x: cx, z: this.z(cs), w, d, fl, flat: !!o.flat, style: o.style ?? b % 5, safe: !!o.safe })
    const up = Math.min(o.flat ? fl : fl - 1, 2), first = o.stair ?? 'w', sideOf = (L: number) => (L % 2 ? (first === 'w' ? 'e' : 'w') : first), T = 0.24
    // Thang tránh vách ngang; vách nào cắt qua thang thì chừa ra
    const cuts = (o.parts ?? []).filter((q) => q[0] === 's').map((q) => q[1] - s0), mid = Math.max(2, Math.floor((d - 5) / 2))
    const at0 = [...Array(Math.max(1, d - 8)).keys()].map((i) => i + 2).sort((a, z) => Math.abs(a - mid) - Math.abs(z - mid)), steps0 = at0.find((q) => q + 7 <= d && cuts.every((c) => c < q - 1 || c > q + 6)) ?? at0.find((q) => q + 7 <= d && cuts.every((c) => (c < q - 1 || c > q) && (c < q + 5 || c > q + 6))) ?? mid
    const parts: NonNullable<Plan['parts']> = (o.parts ?? []).map(([ax, at, a, z, g]) => {
      if (ax === 'x' || !up || at <= s0 + steps0 || at >= s0 + steps0 + 5) return [ax, at, a, z, g]
      const w0 = up > 1 || first === 'w', e0 = up > 1 || first === 'e'
      return [ax, at, w0 && a === x0 ? x0 + 2 : a, e0 && z === x1 ? x1 - 2 : z, g]
    })
    const doors = o.doors.map((t) => [t[0] as Side, Number(t.slice(1).replace('*', '')), t.endsWith('*')] as const)
    const line = (ax: 'x' | 's', at: number, a: number, z: number, y: number, h: number, k: Kind, door = 0) => { if (z - a > 0.01) ax === 's' ? this.put(k, (a + z) / 2, at, z - a, T, h, y, b, door) : this.put(k, at, (a + z) / 2, T, z - a, h, y, b, door) }
    /** Một bức tường có các lỗ [vị trí, kiểu]. */
    const wall = (ax: 'x' | 's', at: number, a: number, z: number, y: number, holes: [number, 'door' | 'win' | 'gate', number?][]) => {
      let p = a
      for (const [h, k, id] of holes.sort((q, v) => q[0] - v[0])) {
        line(ax, at, p, h, y, FH, 'w'); p = h + 2
        if (k === 'win') { line(ax, at, h, h + 2, y, SILL, 'sill'); line(ax, at, h, h + 2, y + 2.2, FH - 2.2, 'top') } else { line(ax, at, h, h + 2, y + 2.3, FH - 2.3, 'top'); if (k === 'gate') line(ax, at, h, h + 2, y, 2.3, 'gate', id) }
      }
      line(ax, at, p, z, y, FH, 'w')
    }
    for (let L = 0; L < fl; L++) {
      const y = L * FH
      for (const sd of ['s', 'n', 'w', 'e'] as Side[]) {
        const ax = sd === 's' || sd === 'n' ? 's' : 'x', at = sd === 's' ? s0 : sd === 'n' ? s1 : sd === 'w' ? x0 : x1, a = ax === 's' ? x0 : s0, len = ax === 's' ? w : d
        const holes: [number, 'door' | 'win' | 'gate', number?][] = L ? [] : doors.filter((q) => q[0] === sd).map(([, p, g]) => [a + p, g ? 'gate' : 'door', g ? this.gate(sd, a + p, at) : 0])
        const steps = (L <= up - 1 && sideOf(L) === sd) || (L && L <= up && sideOf(L - 1) === sd)
        if (o.windows !== false && !steps) for (let p = ax === 's' ? 3 : 2; p + 2 <= len - 2; p += 4) if (holes.every((h) => Math.abs(h[0] - a - p) > 2) && !parts.some((q) => q[0] !== ax && q[1] > a + p - 0.5 && q[1] < a + p + 2.5)) holes.push([a + p, 'win'])
        wall(ax, at, a, a + len, y, holes)
      }
      for (const [ax, at, a, z, gaps] of parts) wall(ax === 'x' ? 'x' : 's', at, a, z, y, gaps.map((g) => [g, 'door']))
    }
    // Cầu thang và sàn các tầng
    const holes: ([number, number, number, number] | null)[] = [null]
    for (let L = 0; L < up; L++) {
      const west = sideOf(L) === 'w', rx = west ? x0 : x1 - 2, rs = s0 + steps0, north = L % 2 === 0, y = L * FH, inner = west ? rx + 2 : rx
      this.ramps.push({ x: rx + 1, z: this.z(rs + 2.5), w: 2, d: 5, y, dx: 0, dz: north ? -1 : 1, b })
      line('x', inner, rs, rs + 5, y, FH, 'side'); line('x', inner, rs, rs + 5, y + FH, 1, 'rail')
      line('s', north ? rs + 5 : rs, rx, rx + 2, y, 2.55, 'side'); line('s', north ? rs : rs + 5, rx, rx + 2, y + FH, 1, 'rail')
      holes[L + 1] = [rx, rs, rx + 2, rs + 5]
    }
    for (let L = 1; L <= fl; L++) {
      const q = holes[L], y = L * FH, slab = (a: number, c: number, e: number, f: number) => { if (e > a && f > c) this.slabs.push({ x: (a + e) / 2, z: this.z((c + f) / 2), w: e - a, d: f - c, y, b }) }
      if (!q) slab(x0, s0, x1, s1)
      else { if (q[0] > x0) slab(x0, s0, q[0], s1); if (q[2] < x1) slab(q[2], s0, x1, s1); slab(q[0], s0, q[2], q[1]); slab(q[0], q[3], q[2], s1) }
    }
    if (o.flat) for (const [ax, at, a, z] of [['s', s0, x0, x1], ['s', s1, x0, x1], ['x', x0, s0, s1], ['x', x1, s0, s1]] as const) line(ax, at, a, z, fl * FH, 0.75, 'rail')
    // Phòng: chia theo vách, mỗi phòng một chỗ đứng giữa và ít đồ đạc sát góc
    const xs = [x0, ...parts.filter((p) => p[0] === 'x').map((p) => p[1]), x1].sort((a, z) => a - z), ss = [s0, ...parts.filter((p) => p[0] === 's').map((p) => p[1]), s1].sort((a, z) => a - z)
    for (let L = 0; L < fl; L++) for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ss.length; j++) {
      const a = xs[i], e = xs[i + 1], c = ss[j], f = ss[j + 1]
      if (e - a < 3 || f - c < 3) continue
      const mx = Math.floor((a + e) / 2) + 0.5, ms = Math.floor((c + f) / 2) + 0.5
      if (!o.safe) this.rooms.push(this.spot(mx, ms, L * FH, b))
      if (o.bare || o.safe || e - a < 5 || f - c < 5) continue
      // Góc nào cách xa cửa, thang và cửa sổ thì kê đồ
      for (const [px, ps] of [[a + 1, f - 0.9], [e - 1, c + 0.9], [e - 1, f - 0.9], [a + 1, c + 0.9]]) {
        if (this.r() > 0.62) continue
        const k = (['table', 'shelf', 'bed'] as const)[Math.floor(this.r() * 3)], [fw, fd, fh] = k === 'shelf' ? [1.5, 0.6, 1.9] : k === 'bed' ? [1.3, 1.5, 0.7] : [1.5, 1, 0.85]
        const X0 = px - 1.6, X1 = px + 1.6, S0 = ps - 1.6, S1 = ps + 1.6, y = L * FH
        if (this.ramps.some((q) => q.b === b && Math.abs(q.x - px) < 2.6 && Math.abs(q.z - this.z(ps)) < 4.6)) continue
        const near = this.blocks.some((q) => q.b === b && q.y === y + 2.3 && q.k === 'top' && q.x + q.w / 2 > X0 && q.x - q.w / 2 < X1 && this.L / 2 - q.z + q.d / 2 > S0 && this.L / 2 - q.z - q.d / 2 < S1)
        if (!near) this.put(k, px, ps, fw, fd, fh, y, b)
      }
    }
    return b
  }
  private gate(sd: Side, p: number, at: number) { const id = this.gates.length + 1; this.gates.push(sd === 's' || sd === 'n' ? [p + 1, this.z(at)] : [at, this.z(p + 1)]); return id }
  /** Tường rào kín, chỉ đi vòng được qua chỗ chừa. */
  fence(x0: number, s: number, x1: number, h = 2.6) { this.put('fence', (x0 + x1) / 2, s, x1 - x0, 0.5, h) }
  fenceV(x: number, s0: number, s1: number, h = 2.6) { this.put('fence', x, (s0 + s1) / 2, 0.5, s1 - s0, h) }
  water(x0: number, s0: number, x1: number, s1: number) { this.put('water', (x0 + x1) / 2, (s0 + s1) / 2, x1 - x0, s1 - s0, 0.6) }
  /** Rải đồ chắn ngẫu nhiên lên chỗ trống, không chạm nhà, lối giữa hay đồ nhiệm vụ. */
  litter(s: number, n: number, kinds: Kind[], lane = 1.6) {
    for (let i = 0, t = 0; i < n && t < n * 12; t++) {
      const x = Math.round((this.r() - 0.5) * (WIDE - 8)), q = s + 4 + Math.round(this.r() * (AREA - 8)), z = this.z(q)
      if (Math.abs(x) < lane + 1 || this.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 + 2.6 && Math.abs(b.z - z) < b.d / 2 + 2.6) || this.houses.some((h) => Math.abs(h.x - x) < h.w / 2 + 2.6 && Math.abs(h.z - z) < h.d / 2 + 2.6) || this.posts.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue
      const k = kinds[Math.floor(this.r() * kinds.length)]
      i++
      if (k === 'car') this.car(x, q, this.r() > 0.5); else if (k === 'crate') { this.crate(x, q); if (this.r() > 0.5) this.crate(x + 1.9, q + 0.3, 1.3) } else if (k === 'barrel') this.barrel(x, q); else if (k === 'tree') this.tree(x, q); else if (k === 'hay') this.put('hay', x, q, 1.9, 1.7, 1.7); else if (k === 'tomb') this.put('tomb', x, q, 1.3, 0.6, 1.5); else if (k === 'tube') this.put('tube', x, q, 1.4, 1.4, 2.8); else if (k === 'conc') this.r() > 0.5 ? this.put('conc', x, q, 4, 0.8, 1.1) : this.put('conc', x, q, 0.8, 4, 1.1)
    }
  }
}

const AREAS: Record<Leg['c'], (m: Make, s: number, v: number) => void> = {
  // Phố hai dãy nhà; v0 bị xe chắn ngang nên phải đi xuyên nhà hoặc vòng ngõ sau
  street(m, s, v) {
    const dirt = v === 2
    if (!dirt) { m.road(-7, s, 7, s + AREA, '#8d879c', 'tile'); m.road(-5, s, 5, s + AREA, '#4b475c', 'stripe') } else m.road(-4, s, 4, s + AREA, '#8a7050')
    m.house(-20, s + 2, 11, 11, { doors: ['e2', 'n5'], fl: 2, stair: 'w' })
    m.house(-20, s + 16, 11, 14, { doors: ['e1', 'e11', 'w6'], fl: 2, flat: true, stair: 'w', parts: [['s', s + 23, -20, -9, [-13]]] })
    m.house(-19, s + 33, 10, 10, { doors: ['e4', 's5'], fl: 1 })
    m.house(9, s + 3, 10, 10, { doors: ['w4', 'n4'], fl: 1 })
    m.house(9, s + 16, 12, 14, { doors: ['w1', 'w11', 'e6'], fl: v === 1 ? 1 : 2, stair: 'e', parts: [['s', s + 23, 9, 21, [14]]] })
    m.house(9, s + 33, 11, 11, { doors: ['w3', 's4'], fl: 2, flat: true, stair: 'e' })
    if (v === 0) { m.put('bus', -3.4, s + 23, 10.6, 2.6, 3); m.car(5.4, s + 23.3, true); m.put('fence', 8.4, s + 23, 1.4, 0.5, 2.6); m.fence(-24, s + 31, -21.4) }
    else if (v === 2) { m.put('wall', -5.5, s + 14, 5, 0.6, 1.1); m.put('wall', 5.5, s + 31, 5, 0.6, 1.1) }
    m.posts.push(m.spot(0, s + 12)); m.open.push(m.spot(0, s + 8), m.spot(-6, s + 31), m.spot(6, s + 40), m.spot(-22, s + 14), m.spot(22, s + 31))
    m.litter(s, 11, ['car', 'crate', 'barrel'], v === 1 ? 3 : 1.6)
  },
  // Quảng trường quanh một toà nhà lớn hai tầng, bốn mặt có cửa
  square(m, s, v) {
    m.road(-24, s, 24, s + AREA, ['#8d8798', '#5a5868', '#6f7684', '#9db2b7'][v % 4], 'tile')
    m.house(-11, s + 17, 22, 18, { doors: ['s4', 's16', 'n10', 'w8', 'e8'], fl: 2, flat: v !== 1, stair: 'w', style: v === 3 ? 6 : 5, parts: [['x', 0, s + 17, s + 35, [s + 20, s + 30]], ['s', s + 26, -11, 11, [-7, 6]]] })
    m.house(-22, s + 3, 8, 9, { doors: ['e3', 'n3'], fl: 2, stair: 'w' }); m.house(14, s + 3, 8, 9, { doors: ['w3', 'n3'], fl: 1 })
    m.house(-22, s + 36, 8, 9, { doors: ['e3', 's3'], fl: 1 }); m.house(14, s + 36, 8, 9, { doors: ['w3', 's3'], fl: 2, flat: true, stair: 'e' })
    m.posts.push(m.spot(0, s + 9)); m.open.push(m.spot(-16, s + 15), m.spot(16, s + 26), m.spot(-17, s + 30), m.spot(5, s + 40), m.spot(-6, s + 5))
    m.litter(s, 13, v === 3 ? ['tube', 'crate', 'conc'] : ['crate', 'barrel', 'car', 'conc'])
  },
  // Toà nhà rộng chắn hết đường: chỉ có cách đi xuyên qua
  school(m, s, v) {
    m.road(-24, s, 24, s + 9, '#7a7666', 'tile'); m.road(-24, s + 36, 24, s + AREA, '#6a7a58')
    const a = s + 10
    m.house(-19, a, 38, 25, { doors: ['s6', 's18', 's30', 'n8', 'n28'], fl: 2, flat: v === 0, stair: 'w', style: v ? 7 : 5, parts: [['s', a + 10, -19, 19, [-15, -5, 4, 14]], ['s', a + 15, -19, 19, [-10, 0, 9]], ['x', -8, a, a + 10, [a + 6]], ['x', 6, a, a + 10, [a + 3]], ['x', -4, a + 15, a + 25, [a + 20]], ['x', 8, a + 15, a + 25, [a + 18]]] })
    m.fence(-24, s + 20, -19.1); m.fence(19.1, s + 20, 24)
    m.posts.push(m.spot(0, s + 5)); m.open.push(m.spot(-15, s + 5), m.spot(15, s + 5), m.spot(-12, s + 41), m.spot(12, s + 40))
    m.litter(s, 7, v ? ['tomb', 'tree', 'crate'] : ['crate', 'barrel', 'car'])
  },
  farm(m, s, v) {
    m.road(-22, s + 2, -9, s + 16, '#5a4a2a', 'plank'); m.road(10, s + 30, 23, s + 45, '#5a4a2a', 'plank'); m.road(-3, s, 3, s + AREA, '#a08258')
    if (v === 0) m.house(-8, s + 17, 16, 15, { doors: ['s7', 'n7', 'w6'], fl: 2, stair: 'e', style: 8 })
    else { m.house(8, s + 16, 14, 14, { doors: ['w6', 's6', 'n6'], fl: 2, stair: 'e', style: 8 }); m.house(-21, s + 18, 10, 11, { doors: ['e4', 's4'], fl: 2, stair: 'w' }) }
    m.house(12, s + 3, 9, 10, { doors: ['w4', 'n4'], fl: v ? 1 : 2, stair: 'e' }); m.house(-21, s + 34, 11, 9, { doors: ['e3', 's5'], fl: 1 })
    for (const [x, q] of v ? [[21, 40], [-6, 6]] : [[14, 24], [-15, 24], [18, 26]]) m.put('silo', x, s + q, 4, 4, 9)
    m.put('wall', -14, s + 17, 9, 0.6, 1.1); m.put('wall', 14, s + 33, 8, 0.6, 1.1)
    m.posts.push(m.spot(0, v ? s + 22 : s + 9)); m.open.push(m.spot(-15, s + 8), m.spot(16, s + 38), m.spot(-3, s + 38), m.spot(20, s + 18))
    m.litter(s, 14, ['hay', 'hay', 'barrel', 'crate', 'tree'])
  },
  grave(m, s) {
    m.road(-2, s, 2, s + AREA, '#7d7362', 'tile'); m.road(-20, s + 13, 20, s + 16, '#7d7362', 'tile'); m.road(-20, s + 31, 20, s + 34, '#7d7362', 'tile')
    m.house(-7, s + 18, 14, 12, { doors: ['s6', 'n6', 'e5'], fl: 2, stair: 'w', style: 7 })
    m.put('crypt', -17, s + 23, 7, 6, 4); m.put('crypt', 17, s + 9, 7, 6, 4); m.put('crypt', 17, s + 40, 7, 6, 4)
    m.house(10, s + 19, 9, 10, { doors: ['w4', 's3'], fl: 1, style: 7 })
    for (let i = 0; i < 4; i++) for (const x of [-20, -16, -12, -7, 7, 11]) for (const q of [5, 38]) if (m.r() > 0.25 && !(x > 8 && q > 30)) m.put('tomb', x + (i % 2) * 0.8, s + q + i * 2.4 - 2, 1.3, 0.6, 1.5)
    m.posts.push(m.spot(-17, s + 14.5), m.spot(12, s + 14.5), m.spot(12, s + 33)); m.open.push(m.spot(0, s + 8), m.spot(-10, s + 34), m.spot(20, s + 24), m.spot(-21, s + 32))
    m.litter(s, 9, ['tree', 'tomb', 'tree', 'barrel'])
  },
  // Mặt cầu hẹp giữa hai bên nước
  bridge(m, s, v) {
    const e = 12
    m.road(-e, s, e, s + AREA, '#5a5868'); m.road(-5, s, 5, s + AREA, '#5a5868', 'stripe')
    m.water(-24, s, -e, s + AREA); m.water(e, s, 24, s + AREA)
    if (v === 0 || v === 2) { m.water(-7, s + 21, 7, s + 26); m.road(-12, s + 21, -7, s + 26, '#8a6a48', 'plank'); m.road(7, s + 21, 12, s + 26, '#8a6a48', 'plank') }
    m.house(v % 2 ? -12 : 3, s + (v === 2 ? 27 : 29), 9, v === 2 ? 10 : 11, { doors: [v % 2 ? 'e4' : 'w4', 's3', 'n4'], fl: 2, flat: true, stair: v % 2 ? 'w' : 'e', style: 6 })
    if (v !== 1) { m.put('box', -6, s + 12, 2.6, 7.2, 2.8); m.put('box', 7, s + 15, 7.2, 2.6, 2.8) } else { m.put('box', 8, s + 12, 2.6, 7.2, 2.8); m.put('box', 8, s + 36, 2.6, 7.2, 5.4) }
    m.posts.push(m.spot(0, s + (v === 3 ? 18 : 7))); m.open.push(m.spot(-8, s + 5), m.spot(8, s + 24), m.spot(-9, s + 24), m.spot(0, s + 40), m.spot(9, s + 42))
    for (let i = 0, t = 0; i < 9 && t < 90; t++) { const x = Math.round((m.r() - 0.5) * 18), q = s + 4 + m.r() * 38, z = m.z(q); if (Math.abs(x) < (v === 1 ? 3.4 : 1.8) || m.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 + 3.4 && Math.abs(b.z - z) < b.d / 2 + 3.4) || m.houses.some((h) => Math.abs(h.x - x) < h.w / 2 + 3.2 && Math.abs(h.z - z) < h.d / 2 + 3.2) || m.posts.some((p) => Math.hypot(p.x - x, p.z - z) < 6.5)) continue; i++; m.r() > 0.35 ? m.car(x, q, m.r() > 0.6) : m.barrel(x, q) }
  },
  yard(m, s, v) {
    m.road(-24, s, 24, s + AREA, '#6f7684', 'tile'); for (const x of [-12, 12]) m.road(x - 0.1, s, x + 0.1, s + AREA, '#e8b83a')
    const row = (q: number, xs: number[], h = 2.8) => xs.forEach((x) => m.put('box', x, s + q, 7.2, 2.6, h))
    const col = (x: number, qs: number[], h = 2.8) => qs.forEach((q) => m.put('box', x, s + q, 2.6, 7.2, h))
    if (v === 0) {
      row(6, [-14, 0, 15], 5.4); col(-20, [14, 23]); col(-8, [13], 5.4); col(6, [14]); col(19, [13, 24], 5.4); row(20, [-13, 12]); row(28, [-2, 20]); col(-14, [30, 40], 5.4); col(-6, [36]); row(40, [2, 19]); col(9, [34])
      m.house(-3, s + 13, 8, 10, { doors: ['s3', 'n3'], fl: 2, flat: true, stair: 'w', style: 6 })
    } else {
      m.house(-12, s + 18, 24, 16, { doors: ['s4', 's18', 'n11', 'w7', 'e7'], fl: 2, stair: 'w', style: 6, parts: [['x', 3, s + 18, s + 34, [s + 21, s + 29]]] })
      row(7, [-16, 14], 5.4); col(-20, [16, 26, 36], 5.4); col(19, [18, 29]); row(40, [-8, 12]); row(12, [-7])
    }
    m.posts.push(m.spot(v ? 3 : -1, s + (v ? 9 : 25))); m.open.push(m.spot(-17, s + 10), m.spot(14, s + 36), m.spot(-17, s + 35), m.spot(1, s + 10), m.spot(22, s + 8))
    m.litter(s, 8, ['crate', 'barrel', 'crate'])
  },
  // Khu nhà thí nghiệm: hành lang và phòng, chắn hết bề ngang
  lab(m, s, v) {
    m.road(-24, s, 24, s + AREA, '#a9bcc0', 'tile')
    const a = s + 4, S1 = a + 38
    const parts: Plan['parts'] = v === 1
      ? [['x', -6, a, S1, [a + 4, a + 17, a + 32]], ['x', 6, a, S1, [a + 9, a + 24, a + 33]], ['s', a + 13, -21, -6, [-15]], ['s', a + 25, -21, -6, [-12]], ['s', a + 13, 6, 21, [14]], ['s', a + 25, 6, 21, [10]], ['s', a + 20, -6, 6, [-1]]]
      : [['s', a + 11, -21, 21, [-17, -1, 13]], ['s', a + 16, -21, 21, [-9, 6, 17]], ['s', a + 27, -21, 21, [-15, 0, 12]], ['x', -7, a, a + 11, [a + 5]], ['x', 8, a, a + 11, [a + 3]], ['x', -3, a + 16, a + 27, [a + 21]], ['x', 11, a + 16, a + 27, [a + 19]], ['x', v ? 4 : -9, a + 27, S1, [a + 32]]]
    m.house(-21, a, 42, 38, { doors: ['s8', 's20', 's34', 'n10', 'n20', 'n32'], fl: 2, flat: v === 2, stair: v === 1 ? 'e' : 'w', style: 6, windows: false, parts })
    m.fence(-24, s + 24, -21.1); m.fence(21.1, s + 24, 24)
    m.posts.push(m.spot(-12, a + 19), m.spot(13, a + 19)); m.open.push(m.spot(-12, s + 2), m.spot(12, s + 2), m.spot(0, s + 44))
  },
  forest(m, s, v) {
    m.road(-3, s, 3, s + AREA, '#8a7050')
    const f = v % 2 ? -1 : 1, X = (x: number, w: number) => (f > 0 ? x : -x - w)
    m.house(X(6, 12), s + 14, 12, 12, { doors: [f > 0 ? 'w5' : 'e5', 'n5'], fl: 2, stair: f > 0 ? 'e' : 'w', style: 9 })
    m.house(X(-20, 9), s + 29, 9, 10, { doors: [f > 0 ? 'e4' : 'w4', 's3'], fl: v ? 2 : 1, stair: f > 0 ? 'w' : 'e', style: 9 })
    m.house(X(-18, 8), s + 5, 8, 9, { doors: [f > 0 ? 'e3' : 'w3'], fl: 1, style: 9 })
    m.put('wall', -6 * f, s + 22, 7, 0.6, 1.1); m.put('wall', 5 * f, s + 33, 6, 0.6, 1.1)
    m.posts.push(m.spot(0, s + 24)); m.open.push(m.spot(-14 * f, s + 22), m.spot(16 * f, s + 6), m.spot(14 * f, s + 36), m.spot(-4, s + 42))
    m.litter(s, 34, ['tree', 'tree', 'tree', 'tree', 'hay', 'crate'], 2.4)
  },
  // Sân đánh trùm: trống giữa, nhà nhỏ và vật chắn quanh rìa
  arena(m, s, v) {
    m.road(-24, s, 24, s + AREA, ['#5a566a', '#7a6a3c', '#4a4038', '#5f6876', '#8d98a4'][v] ?? '#5a566a', v === 1 || v === 2 ? undefined : 'tile')
    m.house(-22, s + 4, 9, 10, { doors: ['e4', 'n3'], fl: 2, flat: true, stair: 'w' }); m.house(13, s + 4, 9, 10, { doors: ['w4', 'n3'], fl: 1 })
    m.house(-22, s + 30, 9, 10, { doors: ['e4', 's3'], fl: 1 }); m.house(13, s + 30, 9, 10, { doors: ['w4', 's3'], fl: 2, flat: true, stair: 'e' })
    for (const [x, q, t] of [[-7, 14, 0], [7, 14, 0], [-7, 30, 0], [7, 30, 0], [-12, 22, 1], [12, 22, 1]]) t ? m.put('conc', x, s + q, 0.8, 5, 1.1) : m.put('conc', x, s + q, 5, 0.8, 1.1)
    m.barrel(-4, s + 6); m.barrel(4, s + 6); m.barrel(-10, s + 38); m.barrel(10, s + 38)
    m.posts.push(m.spot(0, s + 22)); m.open.push(m.spot(0, s + 32), m.spot(-15, s + 20), m.spot(15, s + 20), m.spot(0, s + 6))
  },
}

const cache = new Map<string, Level>()
/** Bản đồ của trận. Host và màn hình tự dựng giống hệt nhau từ cùng tuỳ chọn. */
export function levelOf(o: Options): Level {
  const m = missionOf(o), key = m ? 'm' + MISSIONS.indexOf(m) : 's' + (YARDS[o.map] ? o.map : 'town')
  let l = cache.get(key)
  if (!l) cache.set(key, (l = m ? campaign(key, m.legs, m.look, m.end) : yard(key, YARDS[o.map] ? o.map : 'town')))
  return l
}
function campaign(key: string, legs: Leg[], look: string, end: keyof typeof PROP): Level {
  const L = legs.length * (AREA + SAFE) + 4, m = new Make(WIDE, L, rng(key.charCodeAt(1) * 7 + 5)), areas: Area[] = []
  const safe = (s: number) => {
    const g = m.gates.length
    m.road(-24, s, 24, s + SAFE, '#6a6472', 'tile')
    m.house(-6, s, 12, SAFE, { doors: ['s5*', 'n5*'], fl: 1, flat: true, stair: 'w', safe: true, windows: false, style: 10 })
    m.fence(-24, s + 4, -6.1, 3.2); m.fence(6.1, s + 4, 24, 3.2)
    m.put('shelf', -5, s + 7, 1.5, 0.6, 1.9, 0, m.houses.length - 1); m.put('table', 4.6, s + 4, 1, 1.6, 0.85, 0, m.houses.length - 1)
    return g
  }
  // Nhà xuất phát, rồi mỗi chặng một khu đất và một nhà an toàn ở cuối
  safe(2)
  legs.forEach((leg, i) => {
    const s = 2 + SAFE + i * (AREA + SAFE), r0 = m.rooms.length, last = i === legs.length - 1
    m.posts = []; m.open = []
    AREAS[leg.c](m, s, leg.v)
    for (const [k, p] of (leg.props ?? []).entries()) { const q = m.posts[k], [w, d, h] = PROP[p]; m.blocks.push({ k: 'prop', x: q.x, z: q.z, w, d, h, y: 0, b: -1, door: 0 }) }
    if (last) { const [w, d, h] = PROP[end]; m.blocks.push({ k: 'prop', x: 0, z: m.z(s + AREA - 4), w, d, h, y: 0, b: -1, door: 0 }) } else safe(s + AREA)
    areas.push({ south: m.z(s), north: m.z(s + AREA), posts: m.posts, open: m.open, rooms: m.rooms.slice(r0), safe: last ? { x: 0, z: m.z(s + AREA - 4), w: 11, d: 11 } : { x: 0, z: m.z(s + AREA + SAFE / 2), w: 12, d: SAFE }, inDoor: i * 2 + 2, outDoor: last ? 0 : i * 2 + 3, lane: [m.z(s + 5), m.z(s + AREA - 6)] })
  })
  return { key, W: WIDE, L, look, blocks: m.blocks, slabs: m.slabs, ramps: m.ramps, houses: m.houses, rooms: m.rooms, paint: m.paint, gates: m.gates, areas, start: m.spot(0, 6) }
}

// Sân của chế độ sinh tồn: vuông 64 mét, zombie tràn vào từ các cửa ở rìa
const YR = 32
export const SPAWNS: number[][] = [[0, -YR + 1.5], [0, YR - 1.5], [-YR + 1.5, -11], [YR - 1.5, 12], [-YR + 1.5, 12], [YR - 1.5, -12], [-11, -YR + 1.5], [11, YR - 1.5]]
export const spawnsOf = (map: string) => (map === 'bridge' ? [[-9, -30.5], [0, -30.5], [9, -30.5], [-9, 30.5], [0, 30.5], [9, 30.5]] : SPAWNS)
/** Toạ độ ở đây là (x, z) thẳng, z dương về phía nam. */
export const YARDS: Record<string, (m: Make) => void> = {
  town(m) {
    const h = (x: number, z: number, w: number, d: number, o: Plan) => m.house(x, 32 - z - d, w, d, o)
    m.road(-14, 0, 14, 64, '#8d879c', 'tile'); m.road(-32, 18, 32, 46, '#8d879c', 'tile'); m.road(-12, 0, 12, 64, '#4b475c'); m.road(-32, 20, 32, 44, '#4b475c')
    h(-27, -27, 12, 11, { doors: ['s6', 'e4'], fl: 2, flat: true, stair: 'w' }); h(15, -27, 12, 11, { doors: ['s3', 'w5'], fl: 2, stair: 'e' }); h(-28, 15, 12, 11, { doors: ['n6', 'e4'], fl: 2, stair: 'w' }); h(16, 15, 12, 11, { doors: ['n4', 'w5'], fl: 2, flat: true, stair: 'e' })
    h(-27, -6, 8, 9, { doors: ['e3', 'n3'], fl: 1 }); h(19, -4, 8, 9, { doors: ['w3', 's3'], fl: 1 })
    for (const [x, z, t] of [[-7, -13, 0], [8, 12, 1], [11, -9, 0], [-12, 9, 1]]) m.car(x, 32 - z, !!t)
    for (const [x, z] of [[-3, 4], [4, -4], [13, 3], [-13, -4], [1, 19], [-2, -22]]) m.crate(x, 32 - z)
    for (const [x, z] of [[6, 5], [-8, -5], [1, -14], [-4, 13]]) m.barrel(x, 32 - z)
    m.put('wall', 0, 41, 5, 0.6, 1.1); m.put('wall', 0, 23, 5, 0.6, 1.1); m.put('wall', -16, 27, 0.6, 5, 1.1)
  },
  grave(m) {
    m.house(-6, 26, 12, 12, { doors: ['s5', 'n5', 'w5', 'e5'], fl: 2, stair: 'w', style: 7 }); m.put('crypt', -21, 52, 7, 6, 4); m.put('crypt', 21, 12, 7, 6, 4)
    for (const a of [-14, 14]) { m.road(-32, 32 + a - 1.4, 32, 32 + a + 1.4, '#7d7362', 'tile'); m.road(a - 1.4, 0, a + 1.4, 64, '#7d7362', 'tile') }
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i && j && !(i === -2 && j === 2) && !(i === 2 && j === -2)) for (const o of [-1.9, 1.9]) m.put('tomb', i * 10.5 + o, 32 + j * 10 + (i % 2), 1.3, 0.6, 1.5)
    for (const [x, z] of [[-16, 1], [16, -2], [2, 18], [-2, -19], [25, -4], [-26, 4], [7, 27], [-9, -27], [26, -26], [-26, 27]]) m.tree(x, 32 - z)
    for (const [x, z] of [[9, 9], [-9, -9], [18, -16], [-18, 16]]) m.barrel(x, 32 - z)
  },
  farm(m) {
    m.road(-3, 0, 3, 64, '#a08258'); m.road(-30, 44, -17, 60, '#5a4a2a', 'plank'); m.road(15, 4, 30, 20, '#5a4a2a', 'plank')
    m.house(-8, 40, 16, 14, { doors: ['s7', 'n7', 'e5'], fl: 2, stair: 'w', style: 8 }); m.house(-28, 10, 10, 11, { doors: ['e4', 'n4'], fl: 2, stair: 'w' }); m.house(19, 31, 9, 10, { doors: ['w4', 's3'], fl: 1 })
    m.put('silo', 13, 50, 4, 4, 9); m.put('silo', -13, 51, 4, 4, 8); m.car(-9, 22); m.car(10, 16, true)
    for (const [x, z] of [[4, 12], [-6, -4], [16, -12], [-17, 4]]) m.barrel(x, 32 - z)
    m.put('wall', -16, 46, 7, 0.6, 1.1); m.put('wall', 18, 21, 0.6, 7, 1.1); m.put('wall', 8, 7, 6, 0.6, 1.1)
    for (const [x, z] of [[-13, -2], [-10.5, -1.5], [7, 1], [20, 24], [-24, -16], [25, -20], [-4, 24], [14, -26], [-25, 28], [18, 6]]) m.put('hay', x, 32 - z, 1.9, 1.7, 1.7)
    for (const [x, z] of [[27, 10], [-28, 4], [-5, -27], [28, 28]]) m.tree(x, 32 - z)
  },
  harbor(m) {
    m.road(-32, 0, 32, 64, '#6f7684', 'tile'); for (const z of [-12, 2, 14.2]) m.road(-30, 32 - z, 30, 32.2 - z, '#e8b83a')
    m.put('silo', -26, 56, 6, 6, 7); m.put('silo', 26, 56, 6, 6, 7); m.house(-6, 46, 12, 11, { doors: ['s5', 'n5', 'e4'], fl: 2, flat: true, stair: 'w', style: 6 })
    for (const [x, z] of [[5, 5], [-5, -9], [21, -8], [-21, 20]]) m.barrel(x, 32 - z)
    for (const [x, z] of [[3, -5], [-7, 4], [10, -17], [-10, -16]]) m.crate(x, 32 - z)
    for (const x of [-17, -9.5, 9.5, 17]) for (const z of [-7, 9, 19.5]) if (!(Math.abs(x) < 10 && z === -7)) m.put('box', x + (z === 9 ? 1.4 : 0), 32 - z, 2.6, 7.2, z === 19.5 ? 5.4 : 2.8)
    m.put('box', 0, 23.5, 7.2, 2.6, 2.8); m.put('box', 0, 11.5, 7.2, 2.6, 2.8); m.put('box', 24.5, 24, 2.6, 7.2, 2.8); m.put('box', -24.5, 24, 2.6, 7.2, 2.8)
  },
  bridge(m) {
    m.road(-14, 0, 14, 64, '#5a5868', 'stripe'); m.water(-32, 0, -14, 64); m.water(14, 0, 32, 64)
    m.house(4, 25, 9, 10, { doors: ['w4', 's3', 'n4'], fl: 2, flat: true, stair: 'e', style: 6 })
    for (const [x, z, w, d] of [[-5, 14, 5, 0.8], [-7, -8, 5, 0.8], [5, -16, 5, 0.8]]) m.put('conc', x, 32 - z, w, d, 1.1)
    for (const [x, z] of [[9, 20], [-9, 6], [9, -9], [-4, -20]]) m.barrel(x, 32 - z)
    for (const [x, z, t] of [[-8, 21, 0], [5, 17, 1], [-10, -1, 0], [-5, 8, 1], [10, -14, 0], [-9, -14, 1], [2, -22, 0], [-10, -25, 0], [9, -24, 1]]) m.car(x, 32 - z, !!t)
  },
  lab(m) {
    m.road(-32, 0, 32, 64, '#a9bcc0', 'tile')
    m.house(-14, 24, 28, 18, { doors: ['s5', 's21', 'n5', 'n21', 'w8', 'e8'], fl: 2, flat: true, stair: 'w', style: 6, parts: [['x', 0, 24, 42, [27, 37]]] })
    for (const x of [-1, 1]) { m.put('conc', x * 20, 14, 0.8, 11, 3); m.put('conc', x * 20, 50, 0.8, 11, 3); m.put('conc', x * 10, 12, 9, 0.8, 3); m.put('conc', x * 10, 52, 9, 0.8, 3); for (const z of [5, 18, 47, 59]) m.put('tube', x * 26, z, 1.4, 1.4, 2.8); m.crate(x * 9, 18); m.crate(x * 18, 32) }
    m.barrel(3, 13); m.barrel(-3, 48)
  },
}
function yard(key: string, map: string): Level {
  const m = new Make(YR * 2, YR * 2, rng(17))
  YARDS[map](m)
  return { key, W: YR * 2, L: YR * 2, look: map, blocks: m.blocks, slabs: m.slabs, ramps: m.ramps, houses: m.houses, rooms: m.rooms, paint: m.paint, gates: [], areas: [], start: { x: 0, y: 0, z: map === 'grave' ? 10 : map === 'lab' ? 13 : 6, b: -1 } }
}
