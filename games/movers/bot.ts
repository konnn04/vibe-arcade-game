/** Máy chơi: rủ nhau đủ người, cầm đúng đầu, đưa đồ theo đường đã tính rồi xếp lên xe. Người thật cầm món nặng thì chạy tới đỡ. */
import { obb, overlap } from './geo'
import { gripsOf, has, def, KIND, shape, type Grip } from './items'
import { fieldOf, walkable, walkTo, type Pose } from './plan'
import { compact } from './sim'
import { speedOf, type Item, type Mover, type MoverSim } from './sim'

const { abs, hypot, max, min, ceil, PI, atan2, sin, cos } = Math
export interface Job {
  it: Item; crew: number[]; grips: Grip[]; t: number; carry: number; slot: Pose | null; best: number; since: number; tries: number; wiggle: number; wx: number; wz: number; assist: boolean; inside: number
}
export interface Bot { mx: number; my: number; jump: boolean; job: Job | null; px: number; pz: number; idle: number; rest: number; win: number }
const newBot = (): Bot => ({ mx: 0, my: 0, jump: false, job: null, px: 0, pz: 0, idle: 0, rest: 0, win: -1 })
const skip = new WeakMap<Item, number>()

function walk(S: MoverSim, p: Mover, b: Bot, x: number, z: number, near = 0.15) {
  if (hypot(x - p.x, z - p.z) <= near) { b.mx = b.my = 0; b.idle = 0; return true }
  const w = walkTo(S.L, p.x, p.z, x, z), dx = w.x - p.x, dz = w.z - p.z, l = hypot(dx, dz) || 1
  b.mx = dx / l; b.my = dz / l
  return false
}
/** Kẹt chân thì nhảy, kẹt lâu thì lệch hướng một chút. */
function unjam(S: MoverSim, p: Mover, b: Bot, dt: number) {
  if (p.hold >= 0 || (!b.mx && !b.my)) { b.idle = 0; return }
  b.idle += dt
  if (hypot(p.x - b.px, p.z - b.pz) > 0.5) { b.px = p.x; b.pz = p.z; b.idle = 0; return }
  if (b.idle > 1) b.jump = true
  if (b.idle > 1.8) { const a = atan2(b.my, b.mx) + (S.r() - 0.5) * 2.4; b.mx = cos(a); b.my = sin(a) }
  if (b.idle > 3) b.idle = 0.5
}
/** Chọn điểm cầm: trải đều, người đầu tiên đứng phía sau hướng đi. */
function pickGrips(S: MoverSim, it: Item, n: number, taken: Grip[]): Grip[] {
  const open = gripsOf(it.k, it.o).filter((g) => !taken.includes(g))
  // Bỏ các điểm cầm mà chỗ đứng nằm trong tường
  const good = open.filter((g) => { const a = S.anchor(it, g); return walkable(S.L, a.x + a.nx * 0.3, a.z + a.nz * 0.3) })
  const all = good.length >= n ? good : open, out: Grip[] = [], sh = shape(it.k, it.o), long = sh.w >= sh.d
  const score = (g: Grip) => min(...[...taken, ...out].map((q) => hypot(g.x - q.x, g.z - q.z)), 9) + ((long ? g.nx : g.nz) ? 0.6 : 0)
  for (let i = 0; i < n && all.length; i++) { let best = 0; for (let j = 1; j < all.length; j++) if (score(all[j]) > score(all[best])) best = j; out.push(all.splice(best, 1)[0]) }
  return out
}
/** Chỗ trống trên thùng xe: ưu tiên nằm sàn, hết sàn mới chồng lên. */
export function slotFor(S: MoverSim, it: Item, taken: Pose[] = []): Pose {
  const T = S.truck(it.team), s = shape(it.k, it.o), right = S.mode !== 'duel' || it.team === 0
  const others = S.items.filter((o) => o !== it && o.gone <= 0 && !o.h.length && S.inTruck(o.x, o.z, it.team))
  const boxOf = (o: Item) => { const q = shape(o.k, o.o), c = abs(cos(o.a)), n = abs(sin(o.a)); return { o: obb(o.x, o.z, c * q.w + n * q.d, n * q.w + c * q.d), top: o.y + q.h, y: o.y } }
  const boxes = others.map(boxOf)
  let best: Pose | null = null, bs = 1e9
  for (const a of [0, PI / 2]) {
    const w = a ? s.d : s.w, d = a ? s.w : s.d
    for (let z = T.z0 + d / 2 + 0.03; z <= T.z1 - d / 2; z += 0.17) for (let x = T.x0 + w / 2 + 0.03; x <= T.x1 - w / 2; x += 0.17) {
      const me = obb(x, z, w + 0.04, d + 0.04)
      let top = 0, soft = 0
      for (const q of boxes) if (overlap(me, q.o)) { top = max(top, q.top); soft = 1 }
      if (taken.some((t) => hypot(t.x - x, t.z - z) < (w + d) / 3)) top += 3
      if (top + s.h > 2.4) continue
      // Sâu trong xe trước, chừa lối phía đuôi
      const sc = soft * 100 + top * 20 + (right ? T.x1 - x : x - T.x0) + abs(z - (z < (T.z0 + T.z1) / 2 ? T.z0 : T.z1)) * 0.3
      if (sc < bs) { bs = sc; best = { x, z, a, o: it.o } }
    }
  }
  return best ?? { x: (T.x0 + T.x1) / 2, z: (T.z0 + T.z1) / 2, a: it.a, o: it.o }
}

const goalOf = (S: MoverSim, it: Item) => (S.mode === 'movein' ? it.home : undefined)
function wanted(S: MoverSim, it: Item) {
  if (it.gone > 0 || it.fall || (S.mode === 'movein' ? it.ok : it.in)) return false
  if (S.mode === 'movein') return it.req
  return it.req || it.k === KIND.gift || has(def(it.k), 'a')
}
const free = (S: MoverSim, i: number) => { const p = S.P[i]; return S.isBot(p) && p.st <= 0 && p.dry <= 0 && !S.bots[i].job && S.bots[i].rest <= 0 }
function join(S: MoverSim, it: Item, crew: number[], assist: boolean) {
  const grips = pickGrips(S, it, crew.length, it.h.map((h) => h.g))
  const job: Job = { it, crew: crew.slice(0, grips.length), grips, t: 0, carry: 0, slot: null, best: 1e9, since: 0, tries: 0, wiggle: 0, wx: 0, wz: 0, assist, inside: 0 }
  // Ai gần đầu nào thì cầm đầu đó
  const rest = [...job.crew]
  job.crew = grips.map((g) => { const a = S.anchor(it, g); rest.sort((i, j) => hypot(S.P[i].x - a.x, S.P[i].z - a.z) - hypot(S.P[j].x - a.x, S.P[j].z - a.z)); return rest.shift()! })
  for (const i of job.crew) S.bots[i].job = job
}
function quit(S: MoverSim, job: Job, rest = 0) {
  for (const i of job.crew) { const p = S.P[i], b = S.bots[i]; if (p.hold === job.it.i) S.drop(p); b.job = null; b.mx = b.my = 0; b.rest = rest }
  job.it.drive = null
}

export function think(S: MoverSim, dt: number) {
  while (S.bots.length < S.P.length) S.bots.push(newBot())
  if (!S.P.some((p) => S.isBot(p))) return
  for (const b of S.bots) b.rest = max(0, b.rest - dt)
  const jobs = new Set<Job>()
  S.P.forEach((p, i) => { const b = S.bots[i]; b.mx = b.my = 0; if (b.job && (!S.isBot(p) || p.st > 0 || p.dry > 0)) { const j = b.job; b.job = null; j.crew = j.crew.filter((c) => c !== i); if (p.hold === j.it.i && S.isBot(p)) S.drop(p) } if (b.job) jobs.add(b.job) })
  for (const j of jobs) if (!j.crew.length) jobs.delete(j)

  if (S.phase === 'tie') {
    for (const j of jobs) quit(S, j)
    S.P.forEach((p, i) => { if (!S.isBot(p)) return; const b = S.bots[i], T = S.truck(p.team); if (walk(S, p, b, T.x0 - 0.5, T.z0 + 0.6 + (i % 4) * 0.9, 0.35) && b.rest <= 0) { b.rest = 1; S.tie = min(1, S.tie + 0.45 / min(4, S.crew())) } unjam(S, p, b, dt) })
    return
  }
  // Đập kính giải toả: mỗi máy nhận một ô cửa
  if (S.mode === 'mini' && S.lv === 3) {
    S.P.forEach((p, i) => {
      if (!S.isBot(p)) return
      const b = S.bots[i], W = S.L.windows
      if (b.win < 0 || S.broke.has(b.win)) { let bd = 1e9; b.win = -1; W.forEach((w, k) => { if (S.broke.has(k) || S.bots.some((o) => o !== b && o.win === k)) return; const d = hypot(w.x + 0.5 - p.x, w.z + 0.5 - p.z); if (d < bd) { bd = d; b.win = k } }) }
      if (b.win < 0) return
      const w = W[b.win], near = walk(S, p, b, w.x + 0.5, w.z + 0.5, 1.05)
      if (near && b.rest <= 0) { p.a = atan2(w.z + 0.5 - p.z, w.x + 0.5 - p.x); b.rest = 0.7; S['slap'](p) }
      unjam(S, p, b, dt)
    })
    return
  }
  // Người vừa rớt mạng còn đang cầm đồ: máy cầm thay thì buông ra rồi nhận việc như thường
  S.P.forEach((p, i) => { if (p.hold >= 0 && S.isBot(p) && !S.bots[i].job) S.drop(p) })

  // Người thật đang cần thêm tay
  for (const it of S.items) {
    if (!it.h.length || S.strength(it) >= it.need || !it.h.some((h) => !S.isBot(S.P[h.p]))) continue
    const coming = [...jobs].filter((j) => j.it === it).reduce((n, j) => n + j.crew.filter((c) => S.P[c].hold !== it.i).length, 0)
    const lack = ceil(it.need - S.strength(it) - 0.01) - coming
    if (lack <= 0) continue
    const team = S.P[it.h[0].p].team
    const help = S.P.map((_, i) => i).filter((i) => S.P[i].team === team && S.isBot(S.P[i]) && S.P[i].st <= 0 && (!S.bots[i].job || S.P[S.bots[i].job!.crew[0]].hold < 0)).sort((a, b) => hypot(S.P[a].x - it.x, S.P[a].z - it.z) - hypot(S.P[b].x - it.x, S.P[b].z - it.z)).slice(0, lack)
    if (help.length) { for (const i of help) if (S.bots[i].job) { jobs.delete(S.bots[i].job!); quit(S, S.bots[i].job!) } join(S, it, help, true); jobs.add(S.bots[help[0]].job!) }
  }
  // Việc mới: món gần cửa dọn trước cho thoáng
  for (const team of S.mode === 'duel' ? [0, 1] : [0]) {
    for (;;) {
      const idle = S.P.map((_, i) => i).filter((i) => S.P[i].team === team && free(S, i) && S.P[i].hold < 0)
      if (!idle.length) break
      const T = S.truck(team), tx = (T.x0 + T.x1) / 2, tz = (T.z0 + T.z1) / 2
      const list = S.items.filter((it) => it.team === team && wanted(S, it) && !it.h.length && it.y < 2.6 && (skip.get(it) ?? 0) < S.time && ![...jobs].some((j) => j.it === it))
      if (!list.length) break
      const score = (it: Item) => (S.mode === 'movein' ? -hypot(it.home.x - tx, it.home.z - tz) : hypot(it.x - tx, it.z - tz)) + (it.req ? 0 : 30)
      list.sort((a, b) => score(a) - score(b))
      const busy = [...jobs].some((j) => S.P[j.crew[0]].team === team)
      const it = list.find((it) => ceil(it.need - 0.01) <= idle.length) ?? (busy ? null : list[0])
      if (!it) break
      const n = min(idle.length, max(1, ceil(it.need - 0.01)))
      join(S, it, idle.sort((a, b) => hypot(S.P[a].x - it.x, S.P[a].z - it.z) - hypot(S.P[b].x - it.x, S.P[b].z - it.z)).slice(0, n), false)
      const j = S.bots[idle[0]].job; if (!j) break; jobs.add(j)
    }
  }
  for (const j of jobs) run(S, j, dt)
  S.P.forEach((p, i) => {
    if (!S.isBot(p)) return
    const b = S.bots[i]
    // Rảnh thì đứng ra ngoài sân cho đỡ vướng
    if (!b.job && p.st <= 0 && p.dry <= 0) { const list = S.L.spawns.filter((s) => S.mode !== 'duel' || s.team === p.team), s = list[i % list.length]; walk(S, p, b, s.x + (i >= list.length ? 0.6 : 0), s.z, 0.6) }
    unjam(S, p, b, dt)
  })
}

function run(S: MoverSim, J: Job, dt: number) {
  const it = J.it; J.t += dt
  if (it.gone > 0 || it.fall || (!J.assist && !wanted(S, it) && !it.h.length)) return quit(S, J)
  // Đỡ người thật: kéo cùng hướng với họ, họ buông thì mình cũng buông
  const human = it.h.find((h) => !S.isBot(S.P[h.p]))
  if (J.assist && !human) return quit(S, J)
  if (human && !J.assist) return quit(S, J)
  J.crew.forEach((i, k) => {
    const p = S.P[i], b = S.bots[i]
    if (p.hold === it.i) return
    let g = J.grips[k]
    if (it.h.some((h) => h.g === g)) g = J.grips[k] = pickGrips(S, it, 1, it.h.map((h) => h.g))[0] ?? g
    const a = S.anchor(it, g), reach = J.t > 9 ? 2.4 : J.t > 5 ? 1.4 : 0.75
    const near = walk(S, p, b, a.x + a.nx * 0.3, a.z + a.nz * 0.3, 0.2)
    if ((near || hypot(a.x - p.x, a.z - p.z) < reach) && abs(it.y - p.y) < 1.4) { S.grab(p, it, g); b.mx = b.my = 0 }
  })
  if (J.t > 18 && !J.crew.some((i) => S.P[i].hold === it.i)) { skip.set(it, S.time + 8); return quit(S, J, 0.5) }
  if (J.assist) {
    const h = S['inp'].get(S.P[human!.p].id)!
    for (const i of J.crew) if (S.P[i].hold === it.i) { const b = S.bots[i]; b.mx = h.mx; b.my = h.my; if (S.P[human!.p].ready > 0 && S.P[i].ready <= 0) S.P[i].ready = 0.3 }
    it.drive = null
    return
  }
  const holding = J.crew.filter((i) => S.P[i].hold === it.i)
  if (!holding.length || (holding.length < J.crew.length && J.t < 7)) { it.drive = { vx: 0, vz: 0, w: 0 }; return }
  J.carry += dt
  if (S.mode === 'mini' && S.lv === 0) {
    // Ném thùng: ra sát rào rồi quăng sang
    const x = S.truck().x0 - 3.6, z = max(3, min(9, it.z)), dx = x - it.x, dz = z - it.z, l = hypot(dx, dz)
    if (l > 0.3 && J.carry < 7) { it.drive = { vx: (dx / l) * 3, vz: (dz / l) * 3, w: 0 }; for (const i of holding) { S.bots[i].mx = dx / l; S.bots[i].my = dz / l } return }
    const p = S.P[holding[0]]; p.a = atan2(6 - it.z, S.truck().x0 + 2.3 - it.x) * 1; p.need = 0.45 + S.r() * 0.4; S['toss'](it, p); return quit(S, J, 0.4)
  }
  const ratio = min(1, S.strength(it) / it.need), fr = def(it.k).fr, V = min(speedOf(ratio), fr > 0.75 ? 1.6 : fr > 0.45 ? 2.1 : 9), goal = goalOf(S, it)
  let target: Pose, cost = 1e9
  const inBed = goal ? false : S.inTruck(it.x, it.z, it.team, 0.35)
  if (inBed || J.inside > 0) {
    // Đã lên xe: trượt tới chỗ đã chọn rồi đặt xuống
    J.inside += dt
    J.slot ??= slotFor(S, it, S.bots.flatMap((b) => (b.job && b.job !== J && b.job.it.team === it.team && b.job.slot ? [b.job.slot] : [])))
    target = J.slot
    const off = S.ox
    if (off) target = { ...target, x: target.x + off - (J.wx ||= off) + 0 }
    cost = hypot(target.x - it.x, target.z - it.z) * 10
    const turn = it.a - target.a, done = hypot(target.x - it.x, target.z - it.z) < 0.14 && abs(atan2(sin(turn * 2), cos(turn * 2))) < 0.25
    if (done || J.inside > 5) { if (!done && !S.inTruck(it.x, it.z, it.team, 0.2)) J.inside = 0; else return quit(S, J, 0.2) }
  } else if (goal && hypot(goal.x - it.x, goal.z - it.z) < 0.6 && it.o === goal.o) {
    target = goal; cost = hypot(goal.x - it.x, goal.z - it.z) * 10
    const turn = (it.a - goal.a) * (shape(it.k, it.o).sym ? 2 : 1)
    if (hypot(goal.x - it.x, goal.z - it.z) < 0.35 && abs(atan2(sin(turn), cos(turn))) < 0.6) return quit(S, J, 0.2)
  } else {
    const F = fieldOf(S.L, it.k, it.team, goal), n = F.next(it, fr > 0.45 ? 2 : compact(it.k, it.o) ? 4 : 3)
    if (!n) { S.reset(it, 'back'); skip.set(it, S.time + 2); return quit(S, J) }
    target = n.pose; cost = n.cost
    if (F.no > 1 && target.o !== it.o) {
      if (!S.tilt(it, target.o)) { const dx = target.x - it.x, dz = target.z - it.z; it.x += dx * min(1, dt * 3); it.z += dz * min(1, dt * 3); J.since += dt * 0.5 }
      it.drive = { vx: 0, vz: 0, w: 0 }
      target = { ...target, o: it.o }
      if (J.since < 2.5) return
    }
  }
  const dx = target.x - it.x, dz = target.z - it.z, l = hypot(dx, dz), sym = shape(it.k, it.o).sym ? PI : PI * 2
  const da = ((((target.a - it.a) % sym) + sym * 1.5) % sym) - sym / 2, sp = min(V, l * 9)
  let vx = l > 0.02 ? (dx / l) * sp : 0, vz = l > 0.02 ? (dz / l) * sp : 0, w = max(-3, min(3, da * 7))
  // Góc lệch nhiều thì xoay cho xong rồi mới đi, khỏi quệt cửa
  if (abs(da) > 0.35) { vx *= 0.35; vz *= 0.35 }
  if (cost < J.best - 1) { J.best = cost; J.since = 0 } else J.since += dt
  // Sắp tới làn xe mà đèn đang báo thì đứng đợi
  if (S.L.lanes.some((x) => abs(it.x - (x + 0.5)) > 0.8 && abs(it.x + vx * 0.7 - (x + 0.5)) <= 1.1 && (S.warn.includes(x) || S.bikes.some((k) => abs(k.x - x - 0.5) < 0.2 && (it.z - k.z) * k.d > -1 && abs(it.z - k.z) < 6)))) { vx = vz = w = 0; J.since = 0 }
  if (J.wiggle > 0) { J.wiggle -= dt; vx = J.wx * V; vz = J.wz * V; w = 0 }
  else if (J.since > 2.2 && !J.slot) {
    J.since = 0; J.tries++; J.best = 1e9
    const a = S.r() * PI * 2; J.wx = cos(a); J.wz = sin(a); J.wiggle = 0.35
    if (J.tries % 3 === 0) S.tilt(it)
    if (J.tries > 7) { S.reset(it, 'back'); skip.set(it, S.time + 4); return quit(S, J) }
  }
  it.drive = { vx, vz, w }
  for (const i of holding) { const b = S.bots[i]; b.mx = vx / V; b.my = vz / V }
  // Đồ cắm điện thì rút trước
  if (it.plug) { it.plug = null; S.emit('unplug', it.x, it.z, it.k) }
}
