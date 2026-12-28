/**
 * Máy chơi. Chỉ được dùng: cái chính nó đang thấy (sim.see, q.fx), điều cả làng đã biết (state.who, lời khai, phá hoại),
 * bản đồ, và phần của riêng nó (việc, hồi chiêu; vịt thì biết đồng bọn). Không đọc vị trí hay vai của con khác.
 */
import { pick, type Rng } from '@arcade/sdk'
import { KILL_RANGE, REPORT_RANGE, ri, ROLES, USE_RANGE } from './kit'
import { roomAt } from './maps'
import type { Bird, Claim, GooseSim, Sight } from './sim'

const { hypot, max, min } = Math
/** Làm mỗi loại việc mất chừng này giây, gần bằng người thật. */
const DUR: Record<string, number> = { day: 5, ong: 6, loai: 5, muc: 4, do: 4, nghieng: 5, quet: 4, quat: 5, so: 5, can: 4, khoa: 5, hai: 4, cheo: 4, khau: 4, dau: 4, dem: 4, quay: 4, nhip: 6 }
type Seen = { t: number; x: number; y: number; room: number }

export class Brain {
  private sus: number[]; private trust: number[]; private last: (Seen | null)[]; private trail: [number, number][] = []
  private path: [number, number][] = []; private goal: [number, number] | null = null; private why = ''; private think = 0; private sight: Sight = { birds: [], bodies: [] }; private fx = 0
  private work = 0; private wait = 0; private idle = 0; private stuck = 0; private px = 0; private py = 0; private flee = 0; private hunt = -1; private huntT = 0; private abT = 0; private helpT = 0; private sabT: number
  private plan: { t: number; k: number; a: number; r: number }[] = []; private voteAt = 0; private ask: { k: number; n: number } | null = null; private bodyRoom = -1; private seenAt: (Seen | null)[] = []
  constructor(private sim: GooseSim, private skill: number, private r: Rng) {
    const n = sim.state.who.length
    this.sus = Array(n).fill(0); this.trust = Array(n).fill(0); this.last = Array(n).fill(null); this.sabT = 15 + r() * 20
  }
  reset() { this.path = []; this.goal = null; this.why = ''; this.work = 0; this.wait = 0 }

  private go(x: number, y: number, why: string) {
    if (this.goal && this.why === why && hypot(this.goal[0] - x, this.goal[1] - y) < 0.7 && this.path.length) return
    this.goal = [x, y]; this.why = why; this.path = []
  }
  private walk(q: Bird, dt: number) {
    const p = q.inp; p.mx = p.my = 0
    if (!this.goal) return
    if (!q.alive) { const dx = this.goal[0] - q.x, dy = this.goal[1] - q.y, d = hypot(dx, dy); if (d > 0.4) { p.mx = dx / d; p.my = dy / d } return }
    if (!this.path.length) this.path = this.sim.G.path(q.x, q.y, this.goal[0], this.goal[1])
    while (this.path.length && hypot(this.path[0][0] - q.x, this.path[0][1] - q.y) < 0.22) this.path.shift()
    const w = this.path[0]; if (!w) return
    const dx = w[0] - q.x, dy = w[1] - q.y, d = hypot(dx, dy); p.mx = dx / d; p.my = dy / d
    // Kẹt (cửa đóng, đông quá) thì tìm đường khác, vẫn kẹt thì đổi ý
    if ((this.stuck += dt) > 1) { if (hypot(q.x - this.px, q.y - this.py) < 0.4) { this.path = []; p.mx = this.r() - 0.5; p.my = this.r() - 0.5; if (this.r() < 0.3) { this.goal = null; this.why = '' } } this.stuck = 0; this.px = q.x; this.py = q.y }
  }

  private suspect(k: number, v: number) { this.sus[k] = max(-30, min(220, this.sus[k] + v)) }
  private perceive(q: Bird, dt: number) {
    const sim = this.sim, M = sim.map, t = sim.clock
    this.sight = sim.see(q.i)
    const room = roomAt(M, q.x, q.y); if (room >= 0 && this.trail[this.trail.length - 1]?.[1] !== room) { this.trail.push([t, room]); if (this.trail.length > 8) this.trail.shift() }
    for (const b of this.sight.birds) if (!b.ghost) {
      this.last[b.k] = { t, x: b.x, y: b.y, room: roomAt(M, b.x, b.y) }
      // Đi cạnh nhau mà vẫn lành thì tin nhau hơn
      if (hypot(b.x - q.x, b.y - q.y) < 3.5) this.trust[b.k] = min(30, this.trust[b.k] + dt * 0.5)
    }
    for (const f of q.fx) if (f.n > this.fx) {
      this.fx = f.n
      if (f.a < 0 || f.a === q.i || q.team === 'd') continue
      // Máy vụng có lúc nhìn mà không để ý
      if (this.r() > 0.55 + this.skill * 0.45) continue
      if (f.k === 'kill') { this.suspect(f.a, 200); if (q.alive) this.why = '' } else if (f.k === 'vent') this.suspect(f.a, 110); else if (f.k === 'eat') this.suspect(f.a, 120); else if (f.k === 'lever') this.suspect(f.a, 25)
    }
  }

  private spot(q: Bird, i: number) { return this.sim.map.spots[i] }
  private others(q: Bird) { return this.sight.birds.filter((b) => !b.ghost && !(q.team === 'd' && this.sim.me[b.k].team === 'd')) }

  play(q: Bird, dt: number) {
    const sim = this.sim, s = sim.state, M = sim.map, role = ROLES[q.role].id
    if ((this.think -= dt) <= 0) { const step = 0.2; this.think = step; this.perceive(q, step); this.decide(q, step) }
    if (this.why.startsWith('task') && this.goal) {
      const i = Number(this.why.slice(4)), p = M.spots[i], near = hypot(p.x - q.x, p.y - q.y) < USE_RANGE - 0.35
      if (near) {
        q.inp.mx = q.inp.my = 0
        if (p.g === 'khieng') { q.inp.h = i; if ((this.wait += dt) > 14) { q.inp.h = -1; this.wait = 0; this.why = ''; this.idle = 3 + this.r() * 4 } return }
        if (q.doing !== i) { sim.cmd(q, 'use', i); this.work = DUR[p.g] * (1.3 - this.skill * 0.4) + this.r() * 2; if (q.doing !== i) { this.why = ''; this.goal = null } return }
        if ((this.work -= dt) <= 0) { sim.cmd(q, 'done', i); this.why = ''; this.goal = null; this.idle = this.r() * 1.2 }
        return
      }
    }
    if (this.why.startsWith('fix') && this.goal && hypot(this.goal[0] - q.x, this.goal[1] - q.y) < 1) {
      q.inp.mx = q.inp.my = 0
      const h = Number(this.why.slice(3))
      if (s.sab?.k === 'nguy') { q.inp.h = h; return }
      if (s.sab && q.doing < 0) { sim.cmd(q, 'fix'); this.work = 4 + this.r() * 3 } else if (s.sab && (this.work -= dt) <= 0) { sim.cmd(q, 'done', q.doing); this.why = '' }
      if (!s.sab) this.why = ''
      return
    }
    if (!this.why.startsWith('task')) this.wait = 0
    q.inp.h = -1
    void role
    this.walk(q, dt)
  }

  private decide(q: Bird, dt: number) {
    const sim = this.sim, s = sim.state, M = sim.map, role = ROLES[q.role].id, bad = q.team === 'd' || role === 'dieuhau'
    this.abT -= dt; this.flee -= dt; this.sabT -= dt; this.idle -= dt
    if (!q.alive) {
      // Hồn ma vẫn làm cho xong việc, lâu lâu nghịch một chút
      if (this.r() < 0.02) sim.cmd(q, 'haunt')
      if (q.bet < 0 && this.r() < 0.05) sim.cmd(q, 'bet', q.team === 'g' ? 0 : q.team === 'd' ? 1 : 2)
      return this.task(q)
    }
    if (q.vent >= 0) {
      const spots = M.vents.map((_, k) => k).filter((k) => k !== q.vent && M.vents[k].g === M.vents[q.vent].g)
      if (this.r() < 0.25) { if (spots.length && this.r() < 0.6) sim.cmd(q, 'vent', pick(this.r, spots)); else if (!this.others(q).length || this.r() < 0.2) sim.cmd(q, 'vent', -1) }
      return
    }
    // Tài riêng cần bám theo mục tiêu một lúc
    if (q.cast) { const c = q.cast, b = c.body ? undefined : this.sight.birds.find((b) => !b.ghost && b.k === c.k); if (b) this.go(b.x, b.y, 'cast'); else { this.goal = null; this.why = '' } return }
    // Thám tử đọc kết quả của chính mình
    if (this.ask) { const a = this.ask, got = q.info.find(([n, t]) => n > a.n && typeof t !== 'string')?.[1]; if (got && typeof got !== 'string') { this.ask = null; if (got.m.includes('máu gà')) this.suspect(a.k, 90); else if (got.m.includes('sạch sẽ')) this.suspect(a.k, -25) } }
    const others = this.others(q), here = (b: { x: number; y: number }) => hypot(b.x - q.x, b.y - q.y)
    const nearest = [...others].sort((a, b) => here(a) - here(b))[0]
    if (q.bomb) { if (nearest) { if (here(nearest) <= KILL_RANGE) sim.cmd(q, 'pass', nearest.k); else this.go(nearest.x, nearest.y, 'pass') } else this.go(M.table[0], M.table[1], 'pass'); return }

    // Săn đêm: thấy thợ săn là chạy
    if (s.mode === 'dem' && q.team === 'g') {
      const h = others.find((b) => b.k === s.hunter)
      if (h) {
        this.flee = 4
        const far = [...M.spots].sort((a, b) => (hypot(b.x - h.x, b.y - h.y) - hypot(b.x - q.x, b.y - q.y) * 0.8) - (hypot(a.x - h.x, a.y - h.y) - hypot(a.x - q.x, a.y - q.y) * 0.8))[0]
        if (this.why !== 'flee') this.go(far.x, far.y, 'flee')
        const hide = M.hides.find((p) => hypot(p[0] - q.x, p[1] - q.y) < 1 && hypot(p[0] - h.x, p[1] - h.y) > 3)
        if (hide && this.r() < this.skill * 0.5 && !q.hidden) sim.cmd(q, 'hide')
        return
      }
      if (q.hidden) { if (this.r() < 0.04) sim.cmd(q, 'hide'); return }
      if (this.flee > 0 && this.why === 'flee') return
    }

    const body = this.sight.bodies[0]
    if (body) {
      this.bodyRoom = roomAt(M, body.x, body.y)
      const d = here(body)
      if (role === 'cuvo' || role === 'donxac') { if (q.ab <= 0 && (role === 'cuvo' ? others.length <= (this.r() < 0.1 ? 1 : 0) : !others.length)) { if (d <= KILL_RANGE) { sim.cmd(q, 'abil'); this.flee = 6 } else this.go(body.x, body.y, 'eat'); return } } else if (!bad) {
        if (d <= REPORT_RANGE - 0.3) return sim.cmd(q, 'report')
        return this.go(body.x, body.y, 'body')
      } else if (this.flee <= 0 && d <= REPORT_RANGE && others.length && this.r() < 0.15) return sim.cmd(q, 'report')
      else if (this.flee <= 0 && others.length && this.r() < 0.1) return this.go(body.x, body.y, 'selfreport')
    }

    // Ra tay
    if (sim.canKill(q) && q.cd <= 0.3 && this.flee <= 0) {
      const vigil = role === 'tuandinh'
      const prey = others.filter((b) => !vigil || this.sus[b.k] >= 100).sort((a, b) => here(a) - here(b))[0]
      if (prey) {
        const eyes = others.filter((b) => b.k !== prey.k && hypot(b.x - prey.x, b.y - prey.y) < 7).length
        // Khéo thì chờ đúng lúc vắng; săn đêm và nhiễm bệnh thì khỏi cần giấu
        const bold = s.mode === 'dem' || s.mode === 'lay' || vigil || eyes === 0 || (this.r() < 0.012 * (1.2 - this.skill))
        if (bold) {
          if (here(prey) <= KILL_RANGE) {
            if (role === 'hoatrang' && q.sample >= 0 && q.ab <= 0 && prey.k !== q.sample) sim.cmd(q, 'abil')
            sim.cmd(q, 'kill', prey.k)
            if (q.cd > 1) { this.afterKill(q); return }
          }
          return this.go(prey.x, prey.y, 'prey')
        }
      } else if (bad) {
        // Không thấy ai thì lần theo chỗ vừa gặp
        const l = this.last.map((v, k) => ({ v, k })).filter((e) => e.v && !s.who[e.k].out && e.k !== q.i && sim.clock - e.v.t < 9 && !(q.team === 'd' && sim.me[e.k].team === 'd')).sort((a, b) => b.v!.t - a.v!.t)[0]
        if (l && this.r() < 0.6) return this.go(l.v!.x, l.v!.y, 'stalk')
      }
    }

    if (this.abT <= 0 && q.ab <= 0 && ROLES[q.role].act && s.mode !== 'lay') this.useAbility(q)

    if (bad && s.mode !== 'lay' && this.sabT <= 0) {
      this.sabT = 12 + this.r() * 22
      if (s.mode !== 'dem') { const roll = this.r(); if (roll < 0.32) sim.cmd(q, 'sab', 2); else if (roll < 0.66) sim.cmd(q, 'sab', 0); else if (roll < 0.8) sim.cmd(q, 'sab', 1); else { const room = roomAt(M, q.x, q.y); sim.cmd(q, 'sab', 3, room) } } else sim.cmd(q, 'sab', 0)
    }
    if (bad && M.lever && M.roller && !s.roll && hypot(M.lever[0] - q.x, M.lever[1] - q.y) < USE_RANGE) { const [x, y, w, h] = M.roller; if (others.some((b) => b.x >= x && b.x < x + w && b.y >= y && b.y < y + h)) sim.cmd(q, 'lever') }

    if (s.sab && !bad) {
      if (s.sab.k === 'nguy') { const k = this.helpSide(q), p = M.crisis[k]; return this.go(p[0], p[1], 'fix' + (100 + k)) }
      // Đèn và loa: chỉ vài con đi sửa
      if ((q.i + s.sab.k.length) % 3 === 0 || (s.sab.k === 'den' && this.skill > 0.5 && q.i % 2 === 0)) { const p = s.sab.k === 'den' ? M.lights : M.comms; return this.go(p[0], p[1], 'fix0') }
    } else if (this.why.startsWith('fix')) this.why = ''

    if (!bad && s.mode !== 'dem' && q.calls > 0 && sim.callCd <= 0 && !s.sab && max(...this.sus.map((v, k) => (s.who[k].out ? 0 : v))) >= 150 - this.skill * 40) {
      if (hypot(M.table[0] - q.x, M.table[1] - q.y) < 1.9) return sim.cmd(q, 'call')
      return this.go(M.table[0], M.table[1], 'call')
    }

    // Thấy con đang chờ ở việc hai người thì ra đỡ một tay
    this.helpT -= dt
    const waiting = !this.why.startsWith('task') || this.spot(q, Number(this.why.slice(4))).g !== 'khieng' ? this.sight.birds.find((b) => b.busy && !b.ghost && M.pairs.some((pr) => pr.some((i) => hypot(M.spots[i].x - b.x, M.spots[i].y - b.y) < 1.3))) : undefined
    if (waiting && this.helpT <= 0) {
      const at = M.pairs.flatMap((pr) => pr.map((i, k) => [i, pr[1 - k]])).find(([i]) => hypot(M.spots[i].x - waiting.x, M.spots[i].y - waiting.y) < 1.3)!
      if (here(M.spots[at[1]]) < 16 && this.r() < 0.5) { this.helpT = 25; const p = M.spots[at[1]]; this.go(p.x, p.y, 'task' + at[1]); return }
    }
    this.task(q)
  }

  /** Chọn một trong hai chốt cứu nguy: ai gần chốt nào đi chốt đó, chia đôi nếu chưa thấy ai. */
  private helpSide(q: Bird) {
    const [a, b] = this.sim.map.crisis
    const held = (p: [number, number]) => this.sight.birds.some((o) => !o.ghost && hypot(o.x - p[0], o.y - p[1]) < USE_RANGE)
    if (held(a) && !held(b)) return 1
    if (held(b) && !held(a)) return 0
    return q.i % 2
  }
  private task(q: Bird) {
    const sim = this.sim, M = sim.map
    if (this.why.startsWith('task')) { const i = Number(this.why.slice(4)); if (M.spots[i].g === 'khieng' || q.tasks.some((t) => !t.done && sim.at(t) === i)) return }
    if (this.why === 'prey' || this.why === 'stalk' || this.why === 'flee' || this.why === 'cast') this.why = ''
    if (this.idle > 0 && !this.why) return
    if ((this.why === 'wander' || this.why === 'body' || this.why === 'call' || this.why === 'eat' || this.why === 'selfreport') && this.goal && this.path.length) return
    const left = q.tasks.filter((t) => !t.done)
    if (left.length && this.r() < 0.93) {
      // Việc gần thì làm trước, có chút ngẫu hứng
      const t = left.map((t) => ({ t, d: hypot(M.spots[sim.at(t)].x - q.x, M.spots[sim.at(t)].y - q.y) + this.r() * 14 + (t.kind === 2 ? 6 : 0) })).sort((a, b) => a.d - b.d)[0].t, i = sim.at(t)
      return this.go(M.spots[i].x, M.spots[i].y, 'task' + i)
    }
    const p = pick(this.r, M.spots); this.go(p.x, p.y, 'wander')
  }
  private afterKill(q: Bird) {
    const sim = this.sim, M = sim.map
    this.flee = 7 + this.r() * 5
    const v = M.vents.findIndex((p) => hypot(p.x - q.x, p.y - q.y) <= 1.1)
    if (v >= 0 && q.team === 'd' && this.r() < this.skill) return sim.cmd(q, 'vent')
    const far = M.spots.filter((p) => hypot(p.x - q.x, p.y - q.y) > 12), p = pick(this.r, far.length ? far : M.spots)
    this.why = ''; this.go(p.x, p.y, 'wander')
    if (this.r() < 0.35) sim.cmd(q, 'sab', 3, roomAt(M, q.x, q.y))
  }
  private useAbility(q: Bird) {
    const sim = this.sim, s = sim.state, role = ROLES[q.role].id, o = this.others(q).filter((b) => hypot(b.x - q.x, b.y - q.y) < 2.1)
    this.abT = 1 + this.r() * 2
    if (role === 'thoong') { if (s.sab && (s.sab.k === 'nguy' ? s.sab.t < 20 : this.r() < 0.3)) sim.cmd(q, 'abil'); return }
    if (role === 'hoatrang' && q.sample >= 0) { if (this.r() < 0.15) sim.cmd(q, 'abil'); return }
    if (!o.length) return
    let k = pick(this.r, o).k
    if (role === 'thaylang' || role === 'hove') k = [...o].sort((a, b) => this.trust[b.k] - this.sus[b.k] - (this.trust[a.k] - this.sus[a.k]))[0].k
    if (role === 'thamtu' || role === 'landau') k = [...o].sort((a, b) => this.sus[b.k] - this.sus[a.k])[0].k
    const before = q.info.length ? q.info[q.info.length - 1][0] : 0
    sim.cmd(q, 'abil', k)
    if (role === 'thamtu') this.ask = { k, n: before }
  }

  // ---- Họp
  meet() {
    const sim = this.sim, s = sim.state, m = s.meet!, q = sim.me[sim.brains.indexOf(this)], role = ROLES[q.role].id, t = sim.clock, M = sim.map
    this.reset(); this.plan = []; this.seenAt = this.last.map((v) => v && { ...v }); this.voteAt = 0.15 + this.r() * 0.6
    const bodyRoom = M.rooms.findIndex((r) => r.name === m.room); this.bodyRoom = bodyRoom
    if (!q.alive) return
    const say = (k: number, a = -1, r = -1) => this.plan.push({ t: 2 + this.r() * min(20, sim.talk * 0.6) + this.plan.length * 1.5, k, a, r })
    const alive = (k: number) => k !== q.i && !s.who[k].out, room = this.trail[this.trail.length - 1]?.[1] ?? 0
    const top = this.sus.map((v, k) => ({ v, k })).filter((e) => alive(e.k)).sort((a, b) => b.v - a.v)[0]
    const nearBody = bodyRoom >= 0 ? this.last.map((v, k) => ({ v, k })).find((e) => e.v && alive(e.k) && e.v.room === bodyRoom && t - e.v.t < 25) : undefined
    // Người chết đã lộ thì khỏi nghi nữa, chuyện cũ nhạt dần
    this.sus = this.sus.map((v, k) => (s.who[k].out ? 0 : v > 90 ? v : v * 0.75))
    if (nearBody && q.team !== 'd') this.suspect(nearBody.k, 16)
    if (q.team === 'd' || role === 'dieuhau') {
      // Khai chỗ khác với chỗ có nạn nhân, lấy một nơi mình từng đi qua
      const alibi = [...this.trail].reverse().find(([, r]) => r !== bodyRoom)?.[1] ?? (bodyRoom + 3) % M.rooms.length
      say(0, -1, this.r() < 0.25 + 0.3 * (1 - this.skill) ? room : alibi)
      const seen = this.last.map((v, k) => ({ v, k })).filter((e) => e.v && alive(e.k) && sim.me[e.k].team !== 'd')
      if (seen.length && this.r() < 0.45) { const e = pick(this.r, seen); say(1, e.k, nearBody && this.r() < 0.6 ? bodyRoom : e.v!.room >= 0 ? e.v!.room : alibi); if (this.r() < 0.55) say(2, e.k) }
      return
    }
    if (role === 'nganngo') { say(0, -1, bodyRoom >= 0 && this.r() < 0.4 ? bodyRoom : room); if (this.r() < 0.4) { const l = s.who.map((_, k) => k).filter(alive); if (l.length) say(2, pick(this.r, l)) } return }
    say(0, -1, room)
    if (top && top.v >= 90) { say(2, top.k); const l = this.last[top.k]; if (l && l.room >= 0) say(1, top.k, l.room) } else if (nearBody) say(1, nearBody.k, bodyRoom); else if (top && top.v >= 30) say(2, top.k)
    const friend = this.trust.map((v, k) => ({ v: v - this.sus[k], k })).filter((e) => alive(e.k)).sort((a, b) => b.v - a.v)[0]
    if (friend && friend.v > 12 && this.r() < 0.5) say(this.r() < 0.5 ? 3 : 4, friend.k)
    if (role === 'thamtu' && top && top.v >= 80) say(5, -1, q.role)
    if (this.plan.length < 2 && this.r() < 0.5) say(6)
  }
  hear(c: Claim) {
    const sim = this.sim, s = sim.state, me = sim.brains.indexOf(this)
    if (c.i === me || !sim.me[me].alive) return
    const w = max(0.2, min(1.4, 0.8 + this.trust[c.i] / 40 - this.sus[c.i] / 150)), t = sim.clock, saw = (k: number) => { const v = this.seenAt[k]; return v && t - v.t < 45 ? v : null }
    if (c.k === 2 && s.who[c.a]) { if (c.a === me) this.suspect(c.i, 18); else this.suspect(c.a, 13 * w) }
    if (c.k === 3 && c.a !== me) this.suspect(c.a, -9 * w)
    if (c.k === 4 && c.a === me && saw(c.i)) this.suspect(c.i, -10)
    if (c.k === 1 && c.a >= 0 && c.a !== me) { if (c.r === this.bodyRoom) this.suspect(c.a, 9 * w); const v = saw(c.a); if (v && v.room >= 0 && v.room !== c.r && t - v.t < 14) this.suspect(c.i, 12) }
    if (c.k === 0) { if (c.r === this.bodyRoom && c.i !== s.meet!.by) this.suspect(c.i, 9); const v = saw(c.i); if (v && v.room >= 0 && v.room !== c.r && t - v.t < 14) this.suspect(c.i, 22 * this.skill + 6) }
  }
  talk(q: Bird, dt: number) {
    const sim = this.sim, s = sim.state, m = s.meet!
    if (m.sub === 'result' || m.sub === 'alarm') return
    for (const p of this.plan) p.t -= dt
    while (this.plan.length && this.plan[0].t <= 0) { const p = this.plan.shift()!; sim.cmd(q, 'claim', p.k, p.a, p.r) }
    if (m.sub !== 'vote' || m.voted.includes(q.i) || m.t > sim.vote * (1 - this.voteAt)) return
    const role = ROLES[q.role].id, alive = s.who.map((_, k) => k).filter((k) => k !== q.i && !s.who[k].out), count = (k: number) => m.claims.filter((c) => c.k === 2 && c.a === k && c.i !== q.i).length - m.claims.filter((c) => c.k === 3 && c.a === k).length * 0.5
    if (role === 'phanbua' && q.uses > 0) { const c = m.claims.find((c) => c.k === 5 && c.r !== ri('ngong') && alive.includes(c.i) && sim.me[c.i].team !== 'd'); if (c) { sim.cmd(q, 'phan', c.i, c.r); if ((s.phase as string) !== 'meet') return } }
    if (role === 'nganngo') return sim.cmd(q, 'vote', count(q.i) >= 1 ? q.i : -1)
    const n = alive.length + 1
    if (q.team === 'd' || role === 'dieuhau') {
      const foes = alive.filter((k) => !(q.team === 'd' && sim.me[k].team === 'd')), best = [...foes].sort((a, b) => count(b) - count(a) + (this.r() - 0.5) * 0.5)[0]
      const mate = q.team === 'd' ? alive.find((k) => sim.me[k].team === 'd' && count(k) >= n / 2) : undefined
      if (mate !== undefined && this.r() < 0.4 * this.skill) return sim.cmd(q, 'vote', mate)
      return sim.cmd(q, 'vote', best !== undefined && (count(best) >= 1 || this.r() < 0.3 || n <= 4) ? best : -1)
    }
    const score = (k: number) => this.sus[k] + count(k) * 9 + (this.r() - 0.5) * 24 * (1.2 - this.skill)
    const best = alive.map((k) => ({ k, v: score(k) })).sort((a, b) => b.v - a.v)[0]
    const need = n >= 6 ? 26 : n >= 4 ? 18 : 6
    sim.cmd(q, 'vote', best && best.v >= need ? best.k : -1)
  }
}
