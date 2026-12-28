/** Vật lý bóng lăn, bước cố định, tất định: mọi vật động là hàm của thời gian nên chạy trước để ngắm hay cho máy tính vẫn ra y hệt. */
import { BR, CUP, WALL, type Hole, type Obj } from './geo'

export const STEP = 1 / 240, G = 9.8, VMAX = 13
export const speedOf = (p: number) => 0.7 + (VMAX - 0.7) * Math.max(0, Math.min(1, p)) ** 1.35

export interface Ball {
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  /** 0 đứng yên, 1 đang lăn, 2 đã vào lỗ, 3 đang bị giữ (ống, pháo, vòng), 4 rơi nước hoặc ra ngoài. */
  st: 0 | 1 | 2 | 3 | 4
  air: boolean
  /** Thời gian lăn từ cú đánh. */
  run: number
  /** Đồng hồ dò kẹt. */
  wt: number; wx: number; wy: number
  /** Đang bị giữ: còn bao lâu và đi đâu. */
  hold: { t: number; dur: number; o: number; x: number; y: number; vx: number; vy: number; vz: number; z: number } | null
  /** Chỗ đứng an toàn lần cuối, rơi thì quay về đây. */
  lx: number; ly: number
  /** Đếm số lần dội thành của cú này. */
  bounces: number
  mod: Mods
}
export interface Mods { r: number; mass: number; ghost?: boolean; sticky?: boolean; magnet?: boolean; ice?: boolean; wide?: boolean; gust?: [number, number] | null }
export const plain = (): Mods => ({ r: BR, mass: 1 })
export function makeBall(h: Hole, x: number, y: number): Ball {
  return { x, y, z: h.height(x, y) + BR, vx: 0, vy: 0, vz: 0, st: 0, air: false, run: 0, wt: 0, wx: x, wy: y, hold: null, lx: x, ly: y, bounces: 0, mod: plain() }
}
export function shoot(b: Ball, a: number, p: number, k = 1) {
  const v = speedOf(p) * k
  b.vx = Math.sin(a) * v; b.vy = Math.cos(a) * v; b.vz = 0
  b.st = 1; b.run = 0; b.wt = 0; b.wx = b.x; b.wy = b.y; b.lx = b.x; b.ly = b.y; b.bounces = 0; b.air = false
}
export type Emit = (k: string, x: number, y: number, z: number, v?: number) => void
const { hypot, sin, cos, abs, min, max, PI } = Math
const ROLL = { grass: [1.5, 0.32], sand: [5.5, 2.2], mud: [8, 4], ice: [0.25, 0.06] } as const
const frac = (v: number) => v - Math.floor(v)
/** Đi - về mượt: 0 → 1 → 0 trong một chu kỳ. */
export const pingpong = (t: number) => { const u = frac(t), v = u < 0.5 ? u * 2 : 2 - u * 2; return v * v * (3 - 2 * v) }

/** Vị trí vật động tại giờ t. */
export function walkerAt(o: Extract<Obj, { k: 'walker' }>, t: number): [number, number, number] {
  let total = 0
  const n = o.p.length, len = o.p.map((p, i) => { const q = o.p[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); total += l; return l })
  let s = frac((t * o.v) / total + (o.ph ?? 0)) * total
  for (let i = 0; i < n; i++) {
    if (s <= len[i] || i === n - 1) { const p = o.p[i], q = o.p[(i + 1) % n], k = s / (len[i] || 1); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2(q[0] - p[0], q[1] - p[1])] }
    s -= len[i]
  }
  return [o.p[0][0], o.p[0][1], 0]
}
export function slideAt(o: Extract<Obj, { k: 'slide' }>, t: number): [number, number] {
  const k = pingpong(t / o.T + (o.ph ?? 0))
  return [o.x1 + (o.x2 - o.x1) * k, o.y1 + (o.y2 - o.y1) * k]
}
export function boatAt(o: Extract<Obj, { k: 'boat' }>, t: number): [number, number] {
  // Đậu lại hai đầu một lúc cho kịp lên
  const u = frac(t / o.T + (o.ph ?? 0)), leg = u < 0.5 ? u * 2 : 2 - u * 2, k = max(0, min(1, (leg - 0.22) / 0.56)), e = k * k * (3 - 2 * k)
  return [o.x1 + (o.x2 - o.x1) * e, o.y1 + (o.y2 - o.y1) * e]
}
export const gateUp = (o: Extract<Obj, { k: 'gate' }>, t: number) => frac(t / o.T + (o.ph ?? 0)) < o.duty
export const cannonAim = (o: Extract<Obj, { k: 'cannon' }>, t: number) => Math.atan2(o.tx - o.x, o.ty - o.y) + sin((t / o.T) * PI * 2) * o.sweep

/** Sàn dưới điểm (x, y): sân hoặc xuồng. null là không có gì đỡ. */
function support(h: Hole, x: number, y: number, t: number, z: number): { h: number; vx: number; vy: number } | null {
  let best: { h: number; vx: number; vy: number } | null = h.sdf(x, y) <= 0 ? { h: h.height(x, y), vx: 0, vy: 0 } : null
  const os = h.def.o
  if (os) for (const o of os) {
    if (o.k !== 'boat') continue
    const [bx, by] = boatAt(o, t)
    if (abs(x - bx) > o.w / 2 || abs(y - by) > o.d / 2 || o.h > z + 0.12) continue
    if (best && best.h >= o.h - 0.01) continue
    const [nx, ny] = boatAt(o, t + STEP)
    best = { h: o.h, vx: (nx - bx) / STEP, vy: (ny - by) / STEP }
  }
  return best
}
/** Dội khỏi mặt có pháp tuyến n, mặt đang chạy với vận tốc (ux, uy). */
function bounce(b: Ball, nx: number, ny: number, e: number, ux = 0, uy = 0) {
  const vn = (b.vx - ux) * nx + (b.vy - uy) * ny
  if (vn >= 0) return 0
  b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny
  // Mất một chút vận tốc dọc thành
  b.vx = ux + (b.vx - ux) * 0.985; b.vy = uy + (b.vy - uy) * 0.985
  return -vn
}
/** Va một đoạn thẳng dày th. */
function segHit(b: Ball, x1: number, y1: number, x2: number, y2: number, th: number, e: number, ux = 0, uy = 0) {
  const ex = x2 - x1, ey = y2 - y1, l2 = ex * ex + ey * ey || 1
  const t = max(0, min(1, ((b.x - x1) * ex + (b.y - y1) * ey) / l2)), px = x1 + ex * t, py = y1 + ey * t
  let dx = b.x - px, dy = b.y - py, d = hypot(dx, dy)
  const R = b.mod.r + th
  if (d >= R) return -1
  if (d < 1e-6) { dx = -ey; dy = ex; d = hypot(dx, dy); }
  dx /= d; dy /= d
  b.x = px + dx * R; b.y = py + dy * R
  return bounce(b, dx, dy, e, ux, uy)
}
function circleHit(b: Ball, x: number, y: number, r: number, e: number, ux = 0, uy = 0, kick = 0) {
  let dx = b.x - x, dy = b.y - y, d = hypot(dx, dy)
  const R = r + b.mod.r
  if (d >= R) return -1
  if (d < 1e-6) { dx = 0; dy = -1; d = 1 }
  dx /= d; dy /= d
  b.x = x + dx * R; b.y = y + dy * R
  const k = bounce(b, dx, dy, e, ux, uy)
  if (kick && k > 0.05) { const vn = b.vx * dx + b.vy * dy; if (vn < kick) { b.vx += dx * (kick - vn); b.vy += dy * (kick - vn) } }
  return k
}

/** Một bước STEP cho một bóng tại giờ t. */
export function stepBall(h: Hole, b: Ball, t: number, emit?: Emit) {
  if (b.st === 2 || b.st === 4) return
  if (b.hold) {
    const q = b.hold
    q.t -= STEP
    if (q.t > 0) return
    b.hold = null; b.x = q.x; b.y = q.y; b.z = q.z; b.vx = q.vx; b.vy = q.vy; b.vz = q.vz; b.st = 1; b.air = q.vz > 0; b.wx = b.x; b.wy = b.y; b.wt = 0
    emit?.('pop', b.x, b.y, b.z)
    return
  }
  const R = b.mod.r, moving = b.st === 1, os = h.def.o
  const under = support(h, b.x, b.y, t, b.z - R)
  // Bóng đứng yên chỉ thức dậy khi có vật đẩy, sàn chạy hoặc đang lún
  if (!moving && !under) { b.st = 1; b.air = true }
  if (moving) b.run += STEP
  let bx = 0, by = 0
  if (b.air || !under) {
    b.air = true
    b.vz -= G * STEP
  } else {
    bx = under.vx; by = under.vy
    // Dốc: chỉ tính phía không phải vách
    const e = 0.06, h0 = under.h
    let gx = 0, gy = 0
    if (!bx && !by) {
      const l = h.height(b.x - e, b.y), r = h.height(b.x + e, b.y), d = h.height(b.x, b.y - e), u = h.height(b.x, b.y + e)
      const sl = abs(h0 - l) < 0.12, sr = abs(r - h0) < 0.12, sd = abs(h0 - d) < 0.12, su = abs(u - h0) < 0.12
      gx = sl && sr ? (r - l) / (2 * e) : sr ? (r - h0) / e : sl ? (h0 - l) / e : 0
      gy = sd && su ? (u - d) / (2 * e) : su ? (u - h0) / e : sd ? (h0 - d) / e : 0
    }
    const k = (G * 5) / 7 / (1 + gx * gx + gy * gy)
    let ax = -gx * k, ay = -gy * k
    const water = !bx && !by ? h.zone(b.x, b.y, 'water') : null
    if (water) { b.st = 4; emit?.('splash', b.x, b.y, h0, hypot(b.vx, b.vy)); return }
    const surf = b.mod.ice ? 'ice' : h.zone(b.x, b.y, 'sand') ? 'sand' : h.zone(b.x, b.y, 'mud') ? 'mud' : h.zone(b.x, b.y, 'ice') ? 'ice' : 'grass'
    const [c, q] = ROLL[surf]
    const flow = h.zone(b.x, b.y, 'flow'), wind = h.zone(b.x, b.y, 'wind')
    if (wind) { ax += wind.dx!; ay += wind.dy! }
    if (b.mod.gust) { ax += b.mod.gust[0]; ay += b.mod.gust[1] }
    if (flow) { ax += (flow.dx! - b.vx) * 3; ay += (flow.dy! - b.vy) * 3 }
    let rx = b.vx - bx, ry = b.vy - by
    const sp = hypot(rx, ry), pull = hypot(ax, ay)
    if (b.st === 0) {
      // Đứng yên: ma sát nghỉ giữ lại nếu lực đẩy yếu
      if (pull < c * 0.95 && !flow && sp < 0.05) { b.vx = bx; b.vy = by; b.x += bx * STEP; b.y += by * STEP; ax = ay = 0 }
      else b.st = 1
    }
    if (b.st === 1) {
      rx += ax * STEP; ry += ay * STEP
      const s2 = hypot(rx, ry)
      // Trên xuồng thì ma sát kéo bóng theo xuồng
      const cut = (bx || by ? 6 : c + q * s2 + (b.run > 16 ? (b.run - 16) * 1.5 : 0)) * STEP
      if (s2 <= cut) { rx = 0; ry = 0 } else { rx -= (rx / s2) * cut; ry -= (ry / s2) * cut }
      b.vx = rx + bx; b.vy = ry + by
    }
    const boost = h.zone(b.x, b.y, 'boost')
    if (boost && b.st === 1) {
      const along = b.vx * boost.dx! + b.vy * boost.dy!, want = hypot(boost.dx!, boost.dy!)
      if (along < want * want * 0.92) { if (along < 0.3) emit?.('boost', b.x, b.y, b.z); b.vx += boost.dx! * 5 * STEP; b.vy += boost.dy! * 5 * STEP }
    }
    const jp = h.zone(b.x, b.y, 'jump')
    if (jp && b.st === 1 && hypot(b.vx, b.vy) > 1) { b.air = true; b.vz = jp.dy ?? 4; emit?.('spring', b.x, b.y, b.z) }
  }
  // Hút nam châm và miệng lỗ
  const cd = hypot(b.x - h.def.cup[0], b.y - h.def.cup[1]), cr = b.mod.wide ? CUP * 1.75 : CUP
  if (b.mod.magnet && cd < 2.6 && cd > 0.05 && b.st === 1) { const k = 9 * (1 - cd / 3) * STEP / cd; b.vx += (h.def.cup[0] - b.x) * k; b.vy += (h.def.cup[1] - b.y) * k }
  if (cd < cr && abs(b.z - R - h.cupH) < 0.22 && R <= BR * 1.5) {
    const sp = hypot(b.vx, b.vy), edge = cd / cr
    if ((sp < 4.2 * (1 - 0.62 * edge) && cd < cr - 0.05) || (edge < 0.45 && sp < 5.4)) {
      b.st = 2; b.vx = b.vy = b.vz = 0; b.air = false; b.x = h.def.cup[0]; b.y = h.def.cup[1]; b.z = h.cupH - 0.05
      emit?.('cup', b.x, b.y, h.cupH, sp)
      return
    }
    // Mép lỗ kéo bóng lệch đi: đi nhanh quá thì vòng miệng rồi văng ra
    if (cd > 0.01) {
      const k = (16 * edge * STEP) / cd
      b.vx += (h.def.cup[0] - b.x) * k; b.vy += (h.def.cup[1] - b.y) * k
      if (sp > 1 && b.wt >= 0 && edge > 0.5 && (b.x - h.def.cup[0]) * b.vx + (b.y - h.def.cup[1]) * b.vy > 0 && edge < 0.6) emit?.('lip', b.x, b.y, b.z, sp)
      if (b.st === 0) b.st = 1
    }
  }
  const px = b.x, py = b.y, h0 = under?.h ?? 0
  if (b.st === 1 || b.air) { b.x += b.vx * STEP; b.y += b.vy * STEP }
  const now = support(h, b.x, b.y, t + STEP, b.z - R)
  if (b.air) {
    b.z += b.vz * STEP
    if (now && b.z - R <= now.h) {
      if (now.h - (b.z - R) > 0.16 && now.h > h.height(px, py) - 10) {
        // Đâm vào vách đứng
        const sx = support(h, b.x, py, t, b.z - R), sy = support(h, px, b.y, t, b.z - R)
        const fx = !!sx && sx.h - (b.z - R) > 0.16, fy = !!sy && sy.h - (b.z - R) > 0.16
        if (fx || !fy) b.vx *= -0.5
        if (fy || !fx) b.vy *= -0.5
        b.x = px; b.y = py
      } else {
        b.z = now.h + R
        if (b.vz < -2.2) { emit?.('land', b.x, b.y, now.h, -b.vz); b.vz *= -0.32; b.vx *= 0.82; b.vy *= 0.82 } else { b.vz = 0; b.air = false }
      }
    }
  } else if (b.st === 1) {
    if (!now || now.h < b.z - R - 0.07) { b.air = true; b.vz = max(-1, min(6, b.vz)) }
    else if (now.h > b.z - R + 0.11) {
      // Bậc cao: coi như thành
      const sx = support(h, b.x, py, t, b.z - R), sy = support(h, px, b.y, t, b.z - R)
      const fx = !!sx && sx.h > b.z - R + 0.11, fy = !!sy && sy.h > b.z - R + 0.11
      if (fx || !fy) b.vx *= -0.7
      if (fy || !fx) b.vy *= -0.7
      b.x = px; b.y = py
      emit?.('wall', b.x, b.y, b.z, hypot(b.vx, b.vy))
    } else {
      b.z = now.h + R
      // Vận tốc dọc để lên hết dốc thì bay
      b.vz = (now.h - h0) / STEP
      if (abs(b.vz) > 9) b.vz = 0
    }
  } else if (now) b.z = now.h + R

  // Thành
  const near = h.near(b.x, b.y)
  for (let i = 0; i < near.length; i++) {
    const s = h.segs[near[i]]
    if (b.z - R > s.z + WALL || b.z + R < s.z - 0.25) continue
    const k = segHit(b, s.x1, s.y1, s.x2, s.y2, s.post ? 0.09 : 0.02, b.mod.sticky ? 0 : 0.76)
    if (k < 0) continue
    if (b.st === 0 && k > 0) b.st = 1
    if (k > 0.5) { b.bounces++; emit?.('wall', b.x, b.y, b.z, k) }
    if (b.mod.sticky && k >= 0) { b.vx = b.vy = 0; b.mod.sticky = false; emit?.('stick', b.x, b.y, b.z) }
  }
  if (os) for (let i = 0; i < os.length; i++) {
    const o = os[i]
    switch (o.k) {
      case 'bumper': {
        if (b.mod.ghost || abs(b.z - R - h.height(o.x, o.y)) > 0.5) break
        if (circleHit(b, o.x, o.y, o.r, 0.8, 0, 0, 3.4) > 0.05) { b.st = 1; b.bounces++; emit?.('bump', o.x, o.y, b.z, i) }
        break
      }
      case 'post': {
        if (abs(b.z - R - h.height(o.x, o.y)) > 0.55) break
        const k = circleHit(b, o.x, o.y, o.r, 0.72)
        if (k > 0.4) { b.st = 1; b.bounces++; emit?.('wall', b.x, b.y, b.z, k) }
        break
      }
      case 'spin': {
        if (b.mod.ghost || hypot(b.x - o.x, b.y - o.y) > o.len + 0.5 || abs(b.z - R - h.height(o.x, o.y)) > 0.45) break
        for (let j = 0; j < o.n; j++) {
          const a = (o.ph ?? 0) + o.v * t + (j / o.n) * PI * 2, ex = o.x + sin(a) * o.len, ey = o.y + cos(a) * o.len
          const tt = max(0, min(1, ((b.x - o.x) * (ex - o.x) + (b.y - o.y) * (ey - o.y)) / (o.len * o.len))), rr = tt * o.len
          if (segHit(b, o.x, o.y, ex, ey, 0.09, 0.6, cos(a) * o.v * rr, -sin(a) * o.v * rr) >= 0) { b.st = 1; emit?.('knock', b.x, b.y, b.z, 1) }
        }
        break
      }
      case 'slide': {
        if (b.mod.ghost) break
        const [x, y] = slideAt(o, t), [x2, y2] = slideAt(o, t + STEP)
        if (hypot(b.x - x, b.y - y) > o.len || abs(b.z - R - h.height(x, y)) > 0.45) break
        const dx = sin(o.a) * o.len / 2, dy = cos(o.a) * o.len / 2
        if (segHit(b, x - dx, y - dy, x + dx, y + dy, 0.14, 0.6, (x2 - x) / STEP, (y2 - y) / STEP) >= 0) { b.st = 1; emit?.('knock', b.x, b.y, b.z, 1) }
        break
      }
      case 'gate': {
        if (b.mod.ghost || !gateUp(o, t) || abs(b.z - R - h.height(o.x1, o.y1)) > 0.45) break
        const k = segHit(b, o.x1, o.y1, o.x2, o.y2, 0.1, 0.6)
        if (k > 0.4) emit?.('wall', b.x, b.y, b.z, k)
        break
      }
      case 'walker': {
        if (b.mod.ghost) break
        const [x, y] = walkerAt(o, t), [x2, y2] = walkerAt(o, t + STEP)
        if (hypot(b.x - x, b.y - y) > o.r + R || abs(b.z - R - h.height(x, y)) > 0.45) break
        const ux = (x2 - x) / STEP, uy = (y2 - y) / STEP
        if (circleHit(b, x, y, o.r, 0.7, abs(ux) < 20 ? ux : 0, abs(uy) < 20 ? uy : 0) > 0.1) { b.st = 1; emit?.('quack', x, y, b.z, i) }
        break
      }
      case 'pipe': {
        if (b.st !== 1 || b.air || hypot(b.x - o.x, b.y - o.y) > 0.36 || abs(b.z - R - h.height(o.x, o.y)) > 0.2) break
        const v = max(2.2, hypot(b.vx, b.vy) * (o.keep ?? 0.85))
        b.hold = { t: o.t ?? 0.8, dur: o.t ?? 0.8, o: i, x: o.ox, y: o.oy, z: h.height(o.ox, o.oy) + R, vx: sin(o.dir) * v, vy: cos(o.dir) * v, vz: 0 }
        b.st = 3; emit?.('pipe', o.x, o.y, b.z)
        return
      }
      case 'loop': {
        if (b.st !== 1 || b.air) break
        const fx = sin(o.dir), fy = cos(o.dir), dx = b.x - o.x, dy = b.y - o.y, along = dx * fx + dy * fy, side = dx * fy - dy * fx
        const v = b.vx * fx + b.vy * fy
        if (abs(side) > 0.55 || along < -0.3 || along > 0 || v <= 0) break
        const dur = (2 * PI * o.r) / max(v, 2)
        if (v >= o.vmin) {
          const out = v * 0.82, ex = o.x + fx * 0.35, ey = o.y + fy * 0.35
          b.hold = { t: dur, dur, o: i, x: ex, y: ey, z: h.height(ex, ey) + R, vx: fx * out, vy: fy * out, vz: 0 }
          emit?.('loop', o.x, o.y, b.z, v)
        } else {
          const back = v * 0.6
          b.hold = { t: dur * 0.9, dur: dur * 0.9, o: i, x: o.x - fx * 0.4, y: o.y - fy * 0.4, z: h.height(o.x - fx * 0.4, o.y - fy * 0.4) + R, vx: -fx * back, vy: -fy * back, vz: 0 }
          emit?.('noloop', o.x, o.y, b.z, v)
        }
        b.x = o.x; b.y = o.y; b.st = 3
        return
      }
      case 'cannon': {
        if (b.st !== 1 || b.air || hypot(b.x - o.x, b.y - o.y) > 0.45) break
        const a = cannonAim(o, t + 0.9), L = hypot(o.tx - o.x, o.ty - o.y), tx = o.x + sin(a) * L, ty = o.y + cos(a) * L
        const z0 = h.height(o.x, o.y) + 0.55, z1 = h.height(tx, ty) + R, v = L / o.t
        b.hold = { t: 0.9, dur: 0.9, o: i, x: o.x + sin(a) * 0.5, y: o.y + cos(a) * 0.5, z: z0, vx: sin(a) * v, vy: cos(a) * v, vz: (z1 - z0) / o.t + (G * o.t) / 2 }
        b.st = 3; b.x = o.x; b.y = o.y; b.z = h.height(o.x, o.y) + 0.4; emit?.('load', o.x, o.y, b.z)
        return
      }
    }
  }

  // Rơi khỏi sân
  if (b.z < min(h.height(b.x, b.y), b.air ? 1e9 : 0) - 1.4 || b.z < -3 || (b.air && !now && b.z < h.height(b.x, b.y) - 1.2)) {
    b.st = 4; emit?.('splash', b.x, b.y, b.z, 2)
    return
  }
  if (b.st !== 1) return
  const sp = hypot(b.vx - bx, b.vy - by)
  b.wt += STEP
  let stuck = false
  if (b.wt > 1.6) { stuck = hypot(b.x - b.wx, b.y - b.wy) < 0.1 && !bx && !by; b.wt = 0; b.wx = b.x; b.wy = b.y }
  // Dừng: đủ chậm mà dốc không kéo nổi, kẹt một chỗ, hoặc lăn quá lâu
  if (!b.air && now && (stuck || b.run > 26 || (sp < 0.07 && !h.zone(b.x, b.y, 'flow') && rest(h, b)))) {
    b.st = 0; b.vx = bx; b.vy = by; b.vz = 0; b.z = now.h + R
    if (!bx && !by) { b.lx = b.x; b.ly = b.y }
    b.mod.sticky = false; b.mod.magnet = false; b.mod.ice = false; b.mod.ghost = false
    emit?.('rest', b.x, b.y, b.z)
  }
}
/** Dốc tại chỗ này có giữ được bóng đứng yên không. */
function rest(h: Hole, b: Ball) {
  const e = 0.06, x = b.x, y = b.y, gx = (h.height(x + e, y) - h.height(x - e, y)) / (2 * e), gy = (h.height(x, y + e) - h.height(x, y - e)) / (2 * e)
  const pull = ((G * 5) / 7) * min(1, hypot(gx, gy))
  const c = h.zone(x, y, 'sand') ? ROLL.sand[0] : h.zone(x, y, 'ice') ? ROLL.ice[0] : h.zone(x, y, 'mud') ? ROLL.mud[0] : ROLL.grass[0]
  return pull < c * 0.95 || abs(gx) > 2 || abs(gy) > 2
}

/** Đụng nhau giữa hai bóng cùng khối lượng tuỳ chỉnh. */
export function collide(a: Ball, b: Ball, emit?: Emit) {
  if (a.st > 1 || b.st > 1 || a.mod.ghost || b.mod.ghost || abs(a.z - b.z) > a.mod.r + b.mod.r) return
  const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy), R = a.mod.r + b.mod.r
  if (d >= R || d < 1e-6) return
  const nx = dx / d, ny = dy / d, ma = a.mod.mass, mb = b.mod.mass, o = R - d
  a.x -= (nx * o * mb) / (ma + mb); a.y -= (ny * o * mb) / (ma + mb); b.x += (nx * o * ma) / (ma + mb); b.y += (ny * o * ma) / (ma + mb)
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  if (rv >= 0) return
  const j = (-(1.85) * rv) / (1 / ma + 1 / mb)
  a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny; b.vx += (j / mb) * nx; b.vy += (j / mb) * ny
  for (const q of [a, b]) if (q.st === 0 && hypot(q.vx, q.vy) > 0.08) { q.st = 1; q.run = 0; q.wt = 0; q.wx = q.x; q.wy = q.y; q.lx = q.x; q.ly = q.y } else if (q.st === 0) { q.vx = q.vy = 0 }
  if (-rv > 0.4) emit?.('clack', a.x + nx * a.mod.r, a.y + ny * a.mod.r, a.z, -rv)
}

/** Chạy riêng một bóng tới khi nó dừng, dùng cho máy tính đường và đường ngắm. */
export function simulate(h: Hole, b: Ball, t: number, maxT = 30, each?: (b: Ball, t: number) => boolean | void, emit?: Emit) {
  for (let n = 0, N = maxT / STEP; n < N; n++) {
    stepBall(h, b, t, emit)
    t += STEP
    if (b.st === 0 || b.st === 2 || b.st === 4) break
    if (each && each(b, t)) break
  }
  return t
}
