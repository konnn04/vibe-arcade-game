import { clamp, wrapAngle, type Rng } from '@arcade/sdk'
import { GUNS, PISTOL, TOAD } from './kit'
import { eyeOf } from './sim'
import type { FpsSim, Man, Self } from './sim'
import { Nav, navOf } from './world'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** Tầm đánh ưa thích của từng khẩu. */
const LIKE = [7, 13, 3.5, 21, 12, 8, 10, 19, 13, 4, 10, 6, 14, 18, 26, 12, 13, 16]
/** Máy chơi bằng đúng các nút của người: có góc nhìn, có thời gian phản xạ, tay ngắm có sai số giảm dần. */
export class Brain {
  private task = -1
  /** Đang đối mặt địch, không chạy nhanh. */ busy = false; private slip = 0; private lie = 0
  private path: number[] = []; private goal = -1; private foe = -1; private seen = 0; private lost = 9; private lx = 0; private ly = 0; private lz = 0; private t = 0; private ex = 0; private ey = 0; private tx = 0; private ty = 0; private et = 0; private side = 1; private st = 0; private burst = 0; private stuck = 0; private px = 0; private pz = 0; private rec = 0; private nadeT = 4; private crouch = 0; private alert = 0; private gx = 0
  constructor(public sk: number, private r: Rng) {}
  reset() { this.task = -1; this.nadeT = 4; this.st = this.gx = this.burst = 0; this.path = []; this.goal = -1; this.foe = -1; this.seen = 0; this.lost = 9; this.t = 0; this.stuck = 0; this.rec = 0; this.alert = 0 }
  private spin = 0; /** Muốn ném xa bao nhiêu mét. */ far = 0
  kick(k: number) { this.rec += k * (1.25 - this.sk * 0.8) }
  hurt(by: Man) { if (this.foe !== by.i && this.lost > 0.6) { this.foe = by.i; this.lx = by.x; this.ly = by.y; this.lz = by.z; this.lost = 0.7; this.seen = 0; this.alert = 2 } }
  private go(N: Nav, m: Man, to: number, S: FpsSim) { this.goal = to; const a = N.near(m.x, m.y, m.z), wild = this.r() * 9; this.path = N.path(a, to, (n) => abs(sin(n * 0.013 + wild)) * 0.5); void S }
  think(S: FpsSim, m: Man, q: Self, dt: number) {
    const s = S.state, N = navOf(s.map), W = S.W, n = q.inp, sk = this.sk, r = this.r, ey = m.y + eyeOf(m); this.t -= dt; this.lost += dt; this.st -= dt; this.nadeT -= dt; this.alert -= dt; this.rec *= Math.exp(-(3 + sk * 5) * dt); n.f = n.a = n.c = n.l = false; this.slip -= dt; this.lie -= dt
    const b0 = s.bomb, gun0 = GUNS[m.w]
    // Nhìn quanh bốn tới tám lần một giây
    if (this.t <= 0) {
      this.t = 0.24 - sk * 0.11; let best = 1e9, bf = -1
      for (const o of s.m) { if (o === m || o.st || o.gl || (s.mode !== 'ffa' && o.t === m.t)) continue; const l = hypot(o.x - m.x, o.z - m.z), off = abs(wrapAngle(atan2(o.x - m.x, o.z - m.z) - m.yaw)), hear = l < (o.mo ? 11 : 7) && o.mv > 3 && !(o.cr && !o.mo); if ((off > 1.05 && !hear && o.i !== this.foe) || l > 46) continue; if (!S.sees(m.x, ey, m.z, o.x, o.y + (o.cr === 2 ? 0.35 : o.cr ? 0.8 : 1.3), o.z)) continue; const v = l * (o.i === this.foe ? 0.65 : 1) + off * 4; if (v < best) { best = v; bf = o.i } }
      if (bf >= 0) { if (bf !== this.foe || this.lost > 1.2) { this.seen = 0; this.et = 0; const far = hypot(s.m[bf].x - m.x, s.m[bf].z - m.z); if (m.mo === 1 && far < 16 && r() < 0.15 + sk * 0.35) this.slip = 0.5; else if (!b0 && far > 17 && (gun0.scope || gun0.geo === 'lmg') && r() < 0.3) this.lie = 2 + r() * 3 } this.foe = bf; this.lost = 0 } else if (this.foe >= 0 && s.m[this.foe].st) { this.foe = -1; this.lost = 9 }
    }
    const f = this.foe >= 0 ? s.m[this.foe] : null, eye = !!f && this.lost < 0.3 && !f.st; this.busy = eye; if (eye) { this.seen += dt; this.lx = f!.x; this.ly = f!.y; this.lz = f!.z } else this.seen = max(0, this.seen - dt * 0.7)
    let wy = m.yaw, wp = 0, mx = 0, my = 0
    const L = hypot(this.lx - m.x, this.lz - m.z), gun = GUNS[m.w], like = LIKE[m.w]
    const b = s.bomb
    n.use = false
    if (b && S.actionSite(m) >= 0 && (!eye || b.actor === m.i || s.left < 7)) {
      n.use = true; n.mx = n.my = 0; this.path = []
      return
    }
    if (eye) {
      const o = f!, l = max(0.5, L); this.et -= dt
      // Sai số ngắm: đổi hướng vài lần mỗi giây, càng nhìn lâu càng nhỏ
      if (this.et <= 0) { this.et = 0.22 + r() * 0.25; const big = (0.105 * (1 - sk) ** 1.3 + 0.016) * max(0.35, 1.25 - this.seen * (0.35 + sk * 0.8)) * (o.mv > 3 ? 1.25 : 1); const a = r() * 6.283, e = 0.35 + r() * 0.65; this.tx = cos(a) * e * big; this.ty = sin(a) * e * big * 0.6 }
      const k = 1 - Math.exp(-9 * dt); this.ex += (this.tx - this.ex) * k; this.ey += (this.ty - this.ey) * k
      const lead = m.w === TOAD ? l / 27 : 0, oq = S.me[o.i], ax = o.x + oq.vx * lead, az = o.z + oq.vz * lead, aim = o.y + (m.w === TOAD ? 0.3 + l * l * 0.0042 : (o.cr === 2 ? 0.28 : o.cr ? 0.6 : sk > 0.7 ? 1.15 : 0.95)); wy = atan2(ax - m.x, az - m.z) + this.ex; wp = atan2(aim - ey, l) + this.ey + this.rec
      const react = 0.52 - sk * 0.34, on = hypot(wrapAngle(atan2(o.x - m.x, o.z - m.z) - m.yaw), 0) < 0.07 + 0.5 / l + (gun.pel > 1 ? 0.06 : 0), can = this.seen > react && on
      n.a = (l > 9 || !!gun.scope) && gun.pel < 2; if (can && !(gun.scope && (this.seen < react + 0.35 || !m.ads))) { this.burst -= dt; if (this.burst < -(0.16 + (1 - sk) * 0.4)) this.burst = gun.auto ? 0.35 + r() * 0.5 + (l < 8 ? 0.5 : 0) : 0.3; n.f = gun.auto ? this.burst > 0 : (this.gx -= dt) <= 0; if (!gun.auto && n.f) this.gx = 0.1 + (1 - sk) * 0.35 * r() }
      if (this.st <= 0) { this.st = 0.35 + r() * 0.8; this.side = r() < 0.5 ? -1 : 1; this.crouch = l > 8 && r() < 0.16 + sk * 0.1 ? 1 : 0; if (r() < 0.05 + sk * 0.06 && l < 10) n.j++ }
      n.c = !!this.crouch || this.slip > 0; if (this.lie > 0) { n.l = true; n.c = false } mx = this.side * (0.45 + sk * 0.5); my = l > like * 1.35 ? -0.8 : l < like * 0.55 ? 0.7 : 0; if (m.w === TOAD && l < 4.5) { my = 1; n.f = false; if (l < 3.5) n.w++ }
      if (m.hp < 32 && sk > 0.3) my = max(my, 0.8)
      if (this.lie > 0) mx = my = 0
      // Đừng đi giật lùi xuống kênh hay húc tường: thử trước nửa mét
      const c = cos(m.yaw), z = sin(m.yaw), dx = (z * -my - c * mx), dz = (c * -my + z * mx); if (W.hit(m.x + dx * 0.7, m.y + 0.55, m.z + dz * 0.7, 1) ) { this.side *= -1; mx = -mx; if (W.hit(m.x - dx * 0.7, m.y + 0.55, m.z - dz * 0.7, 1)) mx = 0 } else if (W.floor(m.x + dx * 0.8, m.y + 0.1, m.z + dz * 0.8) < m.y - 1) { mx = -mx * 0.5; my = min(0, my) }
      // Yếu máu thì thả khói che mình, địch nấp lì một chỗ thì ném lửa ép ra
      if (this.nadeT <= 0 && this.seen > 0.7 && abs(o.y - m.y) < 2 && (q.sp[1] > 0 && m.hp < 45 && l > 7 && r() < 0.02 + sk * 0.03 || q.sp[0] > 0 && l > 6 && l < 13 && r() < 0.007 + sk * 0.012 + (o.mv < 1 ? 0.012 : 0))) { const fog = q.sp[1] > 0 && m.hp < 45; this.far = fog ? min(5, l * 0.45) : l; if (fog) n.s++; else n.b++; this.nadeT = 8 + r() * 8 }
      if (q.nade > 0 && this.nadeT <= 0 && l > 6 && l < 15 && this.seen > 0.8 && abs(o.y - m.y) < 2 && r() < 0.012 + sk * 0.012) { this.far = l; n.g++; this.nadeT = 9 + r() * 10 }
      if (q.mag[m.w] <= 0 && m.w !== PISTOL && m.w !== TOAD && l < 9 && sk > 0.4 && q.mag[PISTOL] > 0 && q.cd <= 0) n.w++
      this.path = []
    } else {
      // Đi tới mục tiêu: nhu yếu phẩm, vòng chiếm, chỗ địch vừa đứng, hoặc đi tuần
      const i = N.near(m.x, m.y, m.z)
      if (m.w === PISTOL && q.main !== PISTOL && this.lost > 1) n.w++
      if (this.lost > 1.4 && q.mag[m.w] < gun.mag * 0.6 && m.w !== TOAD && q.rel <= 0) n.r++
      if (b) {
        // Hai nhóm thủ chia nhau A và B. Đổi đích ngay khi rơi hoặc đặt bom.
        const task = b.site >= 0 ? 2 + b.site : b.carrier < 0 ? 1 : 0
        if (task !== this.task) { this.task = task; this.path = [] }
      }
      if (!this.path.length || this.stuck > 0.7) {
        let to = -1; const it = W.map.item, near = (k: string, d: number) => { let b = d, o = -1; it.forEach((v, j) => { if (v.k === k && s.it[j]) { const l = hypot(v.x - m.x, v.z - m.z) + abs(v.y - m.y) * 2; if (l < b) { b = l; o = j } } }); return o }
        const med = m.hp < 60 ? near('med', 26) : -1, toad = q.toad ? -1 : near('coc', 9 + sk * 14), nd = q.nade < 1 ? near('nade', 14) : -1, w = med >= 0 ? med : toad >= 0 && r() < 0.5 ? toad : nd
        if (b) {
          const attack = m.t === b.attack, planted = b.site >= 0
          const rank = s.m.filter(o => o.t === m.t && o.i < m.i).length
          const p = W.map.sites[attack ? (b.round + s.map) % 2 : rank % 2]
          const recover = attack && !planted && b.carrier < 0
          const target = planted || recover ? b : p
          const guard = planted ? attack || (b.actor >= 0 && b.actor !== m.i) : !recover && m.i !== b.carrier
          to = N.near(target.x, target.y, target.z)
          if (guard) {
            // Chọn chỗ canh nhìn được sân, chừa lối cho người giữ nút.
            for (let j = 0; j < 6; j++) {
              const a = r() * 6.283, d = 2.4 + r() * 3.8
              const k = N.near(target.x + d * cos(a), target.y, target.z + d * sin(a))
              if (W.sees(N.x[k], N.y[k] + 1.3, N.z[k], target.x, target.y + 0.6, target.z)) { to = k; break }
            }
          }
          if (this.stuck > 0.7) { n.j++; this.stuck = 0 }
        } else if (this.stuck > 0.7) { to = N.main[Math.floor(r() * N.main.length)]; n.j++; this.stuck = 0 } else if (w >= 0) to = N.near(it[w].x, it[w].y, it[w].z)
        else if (s.zone && r() < 0.85) { const Z = W.map.zone[s.zone.k], a = r() * 6.283, d = Math.sqrt(r()) * (Z.r - 0.7); to = N.near(Z.x + cos(a) * d, Z.y, Z.z + sin(a) * d) }
        else if (this.foe >= 0 && this.lost < 5) { to = N.near(this.lx, this.ly, this.lz); this.lost = max(this.lost, 3) }
        else { let bv = -1e9; for (let k = 0; k < 5; k++) { const c = N.main[Math.floor(r() * N.main.length)]; let v = -hypot(N.x[c] - m.x, N.z[c] - m.z) * 0.15 + r() * 6 + N.y[c] * 0.6; for (const o of s.m) if (!o.st && o.t !== m.t) v -= hypot(N.x[c] - o.x, N.z[c] - o.z) * 0.28; if (v > bv) { bv = v; to = c } } }
        if (to >= 0 && to !== i) this.go(N, m, to, S)
      }
      if (this.path.length) {
        while (this.path.length > 1 && hypot(N.x[this.path[0]] - m.x, N.z[this.path[0]] - m.z) < 0.42) this.path.shift()
        const a = this.path[0], d = hypot(N.x[a] - m.x, N.z[a] - m.z); if (this.path.length === 1 && d < 0.6) this.path = []
        const far = this.path[min(this.path.length - 1, 4)] ?? a, want = atan2(N.x[a] - m.x, N.z[a] - m.z), k = wrapAngle(want - m.yaw); mx = -sin(k); my = -cos(k)
        if (N.y[a] > m.y + 0.55 && q.gr && d < 1.3) n.j++
        wy = this.alert > 0 || this.lost < 3 ? atan2(this.lx - m.x, this.lz - m.z) : atan2(N.x[far] - m.x, N.z[far] - m.z) + sin(s.t * 0.9 + m.i) * 0.35; wp = this.alert > 0 || this.lost < 3 ? atan2(this.ly + 1 - ey, max(1, L)) : clamp((N.y[far] - m.y) * 0.12, -0.3, 0.3)
      } else if (b && (b.carrier === m.i || b.carrier < 0)) {
        const p = b.carrier < 0 ? b : W.map.sites[(b.round + s.map) % 2]
        const a = atan2(p.x - m.x, p.z - m.z) - m.yaw
        mx = -sin(a); my = -cos(a)
      } else wy = m.yaw + sin(s.t * 0.7 + m.i * 2) * 0.06
      this.stuck = this.path.length && hypot(m.x - this.px, m.z - this.pz) < 1.2 * dt ? this.stuck + dt : max(0, this.stuck - dt * 2); this.burst = 0
      if (s.zone && this.path.length === 0) n.c = r() < 0 || (sin(s.t * 0.4 + m.i) > 0.3)
    }
    this.px = m.x; this.pz = m.z
    // Xoay có đà và có trần tốc độ như tay người, không giật phắt sang mục tiêu
    const turn = (eye ? 5 + sk * 4 : 4) * dt, top = eye ? 2.3 + sk * 1.9 : 2.6, cap = top * dt, dy = wrapAngle(wy - m.yaw); this.spin += (clamp(dy * (eye ? 5 + sk * 3 : 4), -top, top) - this.spin) * min(1, dt * 10); m.yaw = wrapAngle(m.yaw + this.spin * dt); m.pitch = clamp(m.pitch + clamp((wp - m.pitch) * min(1, turn), -cap, cap), -1.3, 1.3); n.mx = mx; n.my = my
  }
}
