import { clamp, EventLog, msg, rng, type GameHost, type HostCtx, type Rng, type Save, type Text } from '@arcade/sdk'
import { think, type Brain } from './bot'
import * as C from './data'
import { along, arenaOf, GOALS, nearLane, REGIONS, shared, STAGES, stageWaves, TOWER_AT, TRAP_AT, versusArena, wave, type Arena, type Group, type StageDef } from './stages'
import { F, type Foe, type Hero, type Shot, type Soldier, type Tower, type TowerGame, type Trap, type Zone, type ZoneKind } from './types'

const { hypot, atan2, cos, sin, abs, min, max, floor, ceil, round, PI } = Math
const num = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0)
/** Chỉ để bài đo cân bằng vặn thử. */
export const TUNE = { hp: 1 }
export const DIFF = { easy: { hp: 0.72, coin: 1.15, lives: 25 }, mid: { hp: 1, coin: 1, lives: 20 }, hard: { hp: 1.32, coin: 0.95, lives: 15 } }
/** Gói quân gửi sang làng bạn trong chế độ đối đầu. */
export const PACKS = [{ k: 1, n: 8, cost: 60, inc: 6 }, { k: 2, n: 4, cost: 110, inc: 11 }, { k: 3, n: 4, cost: 130, inc: 12 }, { k: 7, n: 5, cost: 160, inc: 14 }, { k: 5, n: 3, cost: 200, inc: 17 }, { k: 9, n: 4, cost: 210, inc: 18 }, { k: 6, n: 3, cost: 220, inc: 18 }, { k: 11, n: 1, cost: 280, inc: 22 }]
/** Điều kiện ác dần của Vô tận. */
export const AFFIX = { armor: 'Giáp dày', swift: 'Chạy nhanh', horde: 'Đàn đông', thick: 'Da trâu', regen: 'Tự lành', shade: 'Ma che mắt', poor: 'Mùa đói', brittle: 'Tháp giòn', wings: 'Trời đầy cánh', rage: 'Trùm dữ' } as const
type Affix = keyof typeof AFFIX
/** Số tháp mở ở chiến dịch: màn i (từ 0) dùng được những loại nào. */
export const towersAt = (stage: number) => C.TOWERS.map((_, t) => t).filter((t) => TOWER_AT[t] <= stage)
export const trapsAt = (stage: number) => C.TRAPS.map((_, t) => t).filter((t) => TRAP_AT[t] <= stage)

export function arenaFor(mode: string, map: number, players: number, nl = 0): Arena {
  if (mode === 'versus') return versusArena(map)
  const d: StageDef = STAGES[map], a = arenaOf(d, REGIONS[floor(map / 4)], nl ? (nl <= 2 ? 1 : nl === 3 ? 3 : 8) : players)
  return a
}

export class TowerSim implements GameHost<TowerGame> {
  state: TowerGame
  A: Arena
  r: Rng
  heroes: Hero[]
  foes: Foe[] = []
  towers: Tower[] = []
  sols: Soldier[] = []
  traps: Trap[] = []
  zones: Zone[] = []
  shots: Shot[] = []
  log = new EventLog()
  brains = new Map<number, Brain>()
  diff: (typeof DIFF)['mid']
  mode: string
  map: number
  n: number
  eco: 'own' | 'shared'
  sellAny: boolean
  pool = 0
  unlocked: number[]
  trapsOpen: number[]
  private nid = 1
  private input_ = new Map<string, { mx: number; mz: number; a: boolean; seq: number }>()
  private plan: Group[][] = []
  /** Giặc chờ ra cửa. */
  queue: { at: number; k: number; lane: number; boss?: number; team: number }[] = []
  waveT = 0
  private relicSeq = 0
  offers: { seq: number; left: number; k: string[] }[] = []
  private picks = 0
  affix = new Set<Affix>()
  /** Đối đầu: quân đã mua chờ đợt tới, và lương thêm mỗi đợt. */
  private sends: number[][] = [[], []]
  private income = [0, 0]
  private gateT = 0
  private gimT = 18
  private tideT = 20
  private over = false
  private endT = 0
  /** Đếm để xét huy hiệu và mục tiêu phụ. */
  stats = { combos: 0, lostLives: 0, downs: 0, sold: 0, early: 0, trapKills: 0, men: 0, towers: 0, bossDown: false, iron: false }
  private plateT = 0
  private riceOn = false
  private feats = new Set<string>()

  constructor(private ctx: HostCtx, private save: Save = {}, day = 0) {
    const o = ctx.options
    this.mode = ['camp', 'endless', 'daily', 'versus'].includes(o.mode) ? o.mode : 'camp'
    const seed = this.mode === 'daily' ? day * 7919 + 17 : ctx.seed
    this.r = rng(seed)
    this.n = ctx.players.length
    this.diff = DIFF[o.level as 'mid'] ?? DIFF.mid
    this.map = this.mode === 'camp' ? clamp((Number(o.stage) || 1) - 1, 0, STAGES.length - 1) : this.mode === 'daily' ? day % STAGES.length : this.mode === 'versus' ? (Number(o.duel) || 1) - 1 : clamp((Number(o.map) || 1) - 1, 0, STAGES.length - 1)
    this.A = arenaFor(this.mode, this.map, this.n)
    this.eco = o.eco === 'shared' && this.mode !== 'versus' ? 'shared' : 'own'
    this.sellAny = o.sell === 'any'
    this.unlocked = this.mode === 'camp' ? towersAt(this.map) : C.TOWERS.map((_, i) => i)
    this.trapsOpen = this.mode === 'camp' ? trapsAt(this.map) : C.TRAPS.map((_, i) => i)
    if (this.mode === 'daily') {
      // Thử thách hôm nay: chỉ tám loại tháp, hai điều kiện ác ngay từ đầu
      const all = this.unlocked.slice()
      while (all.length > 8) all.splice(floor(this.r() * all.length), 1)
      this.unlocked = all
      this.addAffix(); this.addAffix()
    }
    const lives = this.mode === 'versus' ? 30 : this.diff.lives
    const start = round((300 + 110 * this.n) * this.diff.coin * (1 + this.map * 0.012) + (this.mode === 'camp' ? this.map * 12 : 120))
    this.heroes = ctx.players.map((p, i) => ({ id: p.id, i, name: p.name, color: p.color, bot: p.bot, online: p.online, team: this.mode === 'versus' ? i % 2 : 0, cls: -1, x: 0, z: 0, yaw: 0, hp: 1, mhp: 1, st: 'up', downT: 0, rev: 0, lv: 1, xp: 0, pts: 0, sk: [1, 1, 1], tal: [-1, -1], cd: [0, 0, 0], coins: 0, mods: C.zeroMods(), relics: {}, kills: 0, dmg: 0, saves: 0, downs: 0, built: 0, swing: 0, cast: 0, castK: 0, mv: 0, guard: 0, inv: 0, storm: 0, call: -1, callT: 0, rice: 0, vote: false }))
    if (this.eco === 'shared') this.pool = start
    else for (const h of this.heroes) h.coins = round(start / this.teamSize(h.team))
    this.state = { t: 0, phase: 'pick', mode: this.mode, map: this.map, nl: this.A.lanes.length, day, wave: 0, waves: 0, timer: 25, lives: this.mode === 'versus' ? [lives, lives] : [lives], maxLives: lives, heroes: this.heroes, en: [], sol: [], shot: [], towers: this.towers, traps: this.traps, zones: this.zones, boss: null, plates: [], pots: [], rice: 0, need: 0, horse: null, gate: 0, tide: 0, dark: 0, next: [], nextBoss: -1, left: 0, total: 0, from: [], lost: ctx.players.map(() => 0), mods: [], pool: this.pool, banner: '', ev: this.log.list }
    this.state.waves = this.mode === 'camp' ? STAGES[this.map].waves : 0
    if (this.mode === 'camp') this.plan = stageWaves(this.map, this.A.lanes.length, this.countK)
    this.state.mods = [...this.affix]
    // Không có người thì khỏi chờ chọn tướng
    for (const h of this.heroes) if (h.bot) this.pickCls(h, this.freeCls(h))
    if (this.heroes.every((h) => h.cls >= 0)) this.startBuild(20)
  }

  // ------------------------------------------------------------ Hệ số theo số người
  teamSize(team: number) { return max(1, this.heroes ? this.heroes.filter((h) => h.team === team).length : this.n) }
  private get perTeam() { return this.mode === 'versus' ? ceil(this.n / 2) : this.n }
  /** Số giặc theo số người. */
  get countK() { return 0.5 + 0.25 * this.perTeam }
  /** Máu giặc cộng thêm khi đông người, vì tướng cũng đông. */
  private get hpK() { const n = this.perTeam; return n <= 1 ? 0.85 : n === 2 ? 1 : 1.15 + (n - 3) * 0.22 }
  private get incomeK() { return 0.66 + 0.17 * this.perTeam }

  // ------------------------------------------------------------ Tiền
  money(h: Hero) { return this.eco === 'shared' ? this.pool : h.coins }
  pay(h: Hero, c: number) { if (this.money(h) < c) return false; if (this.eco === 'shared') this.pool -= c; else h.coins -= c; return true }
  private give(h: Hero, c: number) { if (this.eco === 'shared') this.pool += c; else h.coins += c; if (this.money(h) >= 1000) this.feat('rich') }
  /** Chia tiền cho cả đội, người ra tay được thêm một chút. */
  private bounty(team: number, c: number, killer?: Hero) {
    const list = this.heroes.filter((h) => h.team === team)
    if (!list.length) return
    for (const h of list) this.give(h, (c / list.length) * (1 + h.mods.coin) * (killer === h ? 1.3 : 1))
  }
  cost(h: Hero, t: number) { return round((C.TOWERS[t].cost * (1 - min(0.4, h.mods.disc))) / 5) * 5 }
  upPrice(h: Hero, w: Tower) { return round((C.upCost(w.t, w.lv) * (1 - min(0.4, h.mods.disc))) / 5) * 5 }
  trapPrice(h: Hero, t: number) { return round((C.TRAPS[t].cost * (h.cls === 4 ? 0.6 : 1) * (1 - min(0.4, h.mods.disc))) / 5) * 5 }

  // ------------------------------------------------------------ Tướng
  private freeCls(h: Hero) {
    // Máy chọn vai còn thiếu, ưu tiên đội hình cân bằng
    const order = [1, 0, 3, 5, 2, 6, 4, 7], used = this.heroes.filter((x) => x.team === h.team && x.cls >= 0).map((x) => x.cls)
    const off = floor(this.r() * 8)
    return order.find((c) => !used.includes(c)) ?? order[off]
  }
  pickCls(h: Hero, c: number) {
    if (h.cls >= 0 || !C.HEROES[c]) return
    h.cls = c
    this.refresh(h)
    h.hp = h.mhp
    this.home(h)
  }
  /** Tính lại chỉ số từ tài năng, bảo vật, thành thạo. */
  refresh(h: Hero) {
    const m = C.zeroMods(), D = C.HEROES[h.cls]
    C.addMods(m, C.masteryMods(this.mastery(h)))
    if (h.tal[0] >= 0) C.addMods(m, D.t4[h.tal[0]].m)
    if (h.tal[1] >= 0) C.addMods(m, D.t8[h.tal[1]].m)
    for (const [k, n] of Object.entries(h.relics)) C.addMods(m, C.RELICS[k].m, n)
    // Sở trường riêng của từng vai
    if (h.cls === 2) C.addMods(m, { disc: 0.12, tdmg: 0.08 })
    if (h.cls === 4) C.addMods(m, { trap: 0.4 })
    if (h.cls === 5) C.addMods(m, { revive: 1 })
    h.mods = m
    const old = h.mhp
    h.mhp = round(D.hp * (1 + m.hp + (h.lv - 1) * 0.08))
    if (old > 1) h.hp += max(0, h.mhp - old)
    for (const w of this.towers) if (w.own === h.i) { const k = w.hp / w.mhp; w.mhp = this.towerHp(w.t, w.lv, h); w.hp = w.mhp * k }
  }
  mastery(h: Hero) { return h.bot || h.cls < 0 ? 0 : C.masteryOf(this.save[`x:${h.name}:${h.cls}`] ?? 0) }
  /** Chỗ đứng đầu trận: quanh cổng làng phe mình. */
  private home(h: Hero) {
    const l = this.A.lanes[this.mode === 'versus' ? h.team : h.i % this.A.lanes.length], q = along(l, l.len - 4 - floor(h.i / this.A.lanes.length) * 1.3, ((h.i % 3) - 1) * 0.9)
    h.x = q.x; h.z = q.z; h.yaw = atan2(-q.dx, -q.dz)
  }
  private xpGain(h: Hero, x: number) {
    if (h.lv >= C.MAXLV) return
    h.xp += x * (1 + h.mods.xp)
    while (h.lv < C.MAXLV && h.xp >= C.xpNeed(h.lv)) {
      h.xp -= C.xpNeed(h.lv); h.lv++; h.pts++
      this.refresh(h); h.hp = min(h.mhp, h.hp + h.mhp * 0.35)
      this.log.push('level', { x: h.x, z: h.z, a: h.i })
      if (h.lv >= C.MAXLV) this.feat('level')
    }
  }

  // ------------------------------------------------------------ Lệnh từ tay cầm
  input(id: string, d: any) {
    const h = this.heroes.find((x) => x.id === id)
    if (!h || !d || typeof d !== 'object') return
    let s = this.input_.get(id)
    if (!s) this.input_.set(id, (s = { mx: 0, mz: 0, a: false, seq: 0 }))
    s.mx = num(d.mx, -1, 1); s.mz = num(d.my, -1, 1); s.a = !!d.a
    const c = d.c
    if (!Array.isArray(c) || typeof c[0] !== 'number' || !(c[0] > 0) || c[0] === s.seq) return
    s.seq = c[0]
    this.command(h, String(c[1]), num(c[2], -1e6, 1e6), typeof c[3] === 'string' ? c[3].slice(0, 24) : '')
  }
  setOnline(id: string, on: boolean) {
    const h = this.heroes.find((x) => x.id === id)
    if (!h) return
    h.online = on
    this.input_.delete(id)
    if (!on && h.cls < 0) this.pickCls(h, this.freeCls(h))
  }
  command(h: Hero, v: string, a: number, s = '') {
    if (this.over) return
    const st = this.state, i = floor(a)
    if (v === 'pick') { if (st.phase === 'pick') this.pickCls(h, i); return }
    if (h.cls < 0) return
    if (v === 'call') { if (C.CALLS[i] && h.callT <= 0) { h.call = i; h.callT = 3; this.log.push('call', { x: h.x, z: h.z, a: h.i }) } return }
    if (v === 'rank') { if (h.pts > 0 && i >= 0 && i < 3 && h.sk[i] < 4) { h.sk[i]++; h.pts-- } return }
    if (v === 'tal') { const slot = h.lv >= 8 && h.tal[0] >= 0 && h.tal[1] < 0 ? 1 : h.lv >= 4 && h.tal[0] < 0 ? 0 : -1; if (slot !== -1 && (i === 0 || i === 1)) { h.tal[slot] = i; this.refresh(h) } return }
    if (v === 'relic') { this.takeRelic(h, i, s); return }
    if (v === 'skip') { if (st.phase === 'build' && st.timer > 1) { h.vote = !h.vote; this.checkVote() } return }
    if (v === 'gift') { const t = this.heroes[i]; if (t && t !== h && t.team === h.team && this.eco === 'own' && h.coins >= 1) { const c = min(floor(h.coins), 100); h.coins -= c; this.give(t, c); this.feat('saver'); this.log.push('gift', { x: t.x, z: t.z, a: c }) } return }
    if (v === 'send') { const p = PACKS[i]; if (this.mode === 'versus' && p && st.wave >= 1 && this.pay(h, p.cost)) { this.sends[1 - h.team].push(i); this.income[h.team] += p.inc; this.log.push('send', { a: h.team, b: p.k }) } return }
    if (h.st !== 'up') return
    if (v === 'skill') { if (i >= 0 && i < 3 && h.cd[i] <= 0 && st.phase !== 'pick') this.skill(h, i); return }
    if (v === 'build') this.build(h, i)
    else if (v === 'up') this.upgrade(h, i)
    else if (v === 'sell') this.sell(h)
    else if (v === 'prio') { const w = this.towerNear(h); if (w) w.prio = (w.prio + 1) % C.TARGETS.length }
    else if (v === 'fix') this.repair(h)
    else if (v === 'trap') this.layTrap(h, i)
    else if (v === 'gate') this.useGate(h)
  }

  // ------------------------------------------------------------ Xây
  /** Chỗ xây gần tướng nhất, trong tầm với. */
  slotNear(h: Hero) {
    let best = -1, bd = 2.7
    this.A.slots.forEach((q, i) => { const d = hypot(q.x - h.x, q.z - h.z); if (d < bd && (this.mode !== 'versus' || (q.z < 0) === (h.team === 0))) { bd = d; best = i } })
    return best
  }
  towerNear(h: Hero) { const s = this.slotNear(h); return s < 0 ? undefined : this.towers.find((w) => w.slot === s) }
  private towerHp(t: number, lv: number, h: Hero) { return round(C.TOWERS[t].hp * (1 + 0.25 * (lv - 1)) * (1 + h.mods.thp) * (this.affix.has('brittle') ? 0.6 : 1)) }
  build(h: Hero, t: number) {
    const slot = this.slotNear(h)
    if (slot < 0 || !C.TOWERS[t] || !this.unlocked.includes(t) || this.towers.some((w) => w.slot === slot) || !this.pay(h, this.cost(h, t))) return false
    const q = this.A.slots[slot], w: Tower = { id: this.nid++, t, lv: 1, br: 0, slot, x: q.x, z: q.z, own: h.i, team: h.team, hp: 1, mhp: 1, cd: 0.4, prio: t === 7 ? 3 : 0, yaw: 0, off: 0, fire: 0, spent: this.cost(h, t), pulse: 0, n: 0 }
    w.mhp = w.hp = this.towerHp(t, 1, h)
    this.towers.push(w); h.built++; this.stats.towers++
    if (t === C.T_MEN) { this.stats.men++; this.muster(w) }
    this.log.push('build', { x: q.x, z: q.z, a: t })
    return true
  }
  upgrade(h: Hero, br: number) {
    const w = this.towerNear(h)
    if (!w || w.team !== h.team || w.lv >= 5) return false
    // Cấp 3 lên 4 phải chọn một trong hai nhánh
    if (w.lv === 3 && br !== 1 && br !== 2) return false
    const c = this.upPrice(h, w)
    if (!this.pay(h, c)) return false
    if (w.lv === 3) w.br = br
    w.lv++; w.spent += c
    const owner = this.heroes[w.own]
    w.mhp = w.hp = this.towerHp(w.t, w.lv, owner)
    if (w.t === C.T_MEN) this.muster(w)
    if (w.lv >= 5) this.feat('builder')
    this.log.push('upgrade', { x: w.x, z: w.z, a: w.lv })
    return true
  }
  sell(h: Hero) {
    const w = this.towerNear(h)
    if (!w || w.team !== h.team || (w.own !== h.i && !this.sellAny)) return false
    // Tiền bán luôn về túi người đã xây, không ai lấy của ai được
    this.give(this.heroes[w.own], round(w.spent * 0.7))
    this.stats.sold++
    this.removeTower(w)
    this.log.push('sell', { x: w.x, z: w.z })
    return true
  }
  private removeTower(w: Tower) {
    this.towers.splice(this.towers.indexOf(w), 1)
    for (let i = this.sols.length - 1; i >= 0; i--) if (this.sols[i].tw === w.id) this.sols.splice(i, 1)
  }
  repair(h: Hero) {
    const w = this.towerNear(h)
    if (!w || w.team !== h.team || w.hp >= w.mhp) return false
    const c = h.cls === 2 ? 0 : ceil(w.spent * 0.25 * (1 - w.hp / w.mhp))
    if (!this.pay(h, c)) return false
    w.hp = w.mhp; w.off = 0
    this.log.push('fix', { x: w.x, z: w.z })
    return true
  }
  /** Điểm trên đường dưới chân tướng, để đặt bẫy. */
  pathSpot(h: Hero) {
    let best: { lane: number; s: number; d: number } | null = null
    this.A.lanes.forEach((l, lane) => { if (this.mode === 'versus' && lane !== h.team) return; const q = nearLane(l, h.x, h.z); if (q.d < 1.5 && q.s > 1.5 && q.s < l.len - 2 && (!best || q.d < best.d)) best = { lane, s: q.s, d: q.d } })
    return best as { lane: number; s: number; d: number } | null
  }
  layTrap(h: Hero, t: number) {
    const p = this.pathSpot(h), T = C.TRAPS[t]
    if (!p || !T || !this.trapsOpen.includes(t)) return false
    const q = along(this.A.lanes[p.lane], p.s)
    if (this.traps.some((o) => hypot(o.x - q.x, o.z - q.z) < 1.7) || this.traps.filter((o) => o.own === h.i).length >= 8 || !this.pay(h, this.trapPrice(h, t))) return false
    const left = T.key === 'rao' ? round(500 * (1 + h.mods.trap) * (1 + this.state.wave * 0.12)) : T.charges === 1 ? 1 : round(T.charges * (1 + h.mods.trap))
    this.traps.push({ id: this.nid++, t, x: q.x, z: q.z, lane: p.lane, s: p.s, left, max: left, own: h.i, team: h.team, cd: 0 })
    this.log.push('trap', { x: q.x, z: q.z, a: t })
    return true
  }
  useGate(h: Hero) {
    const g = this.A.gate
    if (!g || this.gateT > 0 || hypot(g.x - h.x, g.z - h.z) > 3) return false
    this.state.gate ^= 1; this.gateT = 12
    this.log.push('gate', { x: g.x, z: g.z, a: this.state.gate })
    return true
  }
  private muster(w: Tower) {
    const B = w.br ? (w.br === 1 ? C.TOWERS[w.t].a : C.TOWERS[w.t].b) : null, n = B?.men ?? 2, owner = this.heroes[w.own]
    // Đứng ở đoạn đường gần sân nhất
    let best = { d: 1e9, s: 0, lane: 0 }
    this.A.lanes.forEach((l, lane) => { const q = nearLane(l, w.x, w.z); if (q.d < best.d) best = { ...q, lane } })
    for (let i = this.sols.length - 1; i >= 0; i--) if (this.sols[i].tw === w.id) this.sols.splice(i, 1)
    for (let i = 0; i < n; i++) {
      const q = along(this.A.lanes[best.lane], best.s + (i - (n - 1) / 2) * 0.75, ((i % 2) - 0.5) * 0.8)
      const hp = round(150 * C.LV_DMG[w.lv] ** 0.8 * (B?.mhp ?? 1) * (1 + owner.mods.thp * 0.5))
      this.sols.push({ id: this.nid++, kind: B?.bow ? 1 : 0, tw: w.id, own: w.own, team: w.team, x: w.x, z: w.z, hx: q.x, hz: q.z, hp, mhp: hp, dmg: C.TOWERS[w.t].dmg, cd: 0, yaw: 0, back: 0, life: -1, held: 0 })
    }
  }
  private summon(h: Hero, kind: number, hp: number, dmg: number, life: number) {
    const a = this.r() * 6.3
    this.sols.push({ id: this.nid++, kind, tw: -1, own: h.i, team: h.team, x: h.x, z: h.z, hx: kind === 3 ? h.x : h.x + cos(a) * 1.5, hz: kind === 3 ? h.z : h.z + sin(a) * 1.5, hp, mhp: hp, dmg, cd: 0, yaw: h.yaw, back: 0, life, held: 0 })
  }

  // ------------------------------------------------------------ Đánh
  private visible(f: Foe) { return !f.under && (f.vis > 0 || !(f.boss < 0 && C.FOES[f.k].tags.includes('stealth'))) }
  /** Một đòn trúng giặc: tổ hợp nguyên tố, giáp, khiên. */
  hit(f: Foe, dmg: number, el: C.Elem, own: number, pierce = false, quiet = false) {
    if (f.dead || (f.under && el !== 'magic')) return
    const h = this.heroes[own]
    let k = 1
    if (el === 'shock' && f.wet > 0) { k *= 2.2; this.combo('shock', f) }
    if (el === 'fire' && f.oil > 0) { f.oil = 0; this.blaze(f, dmg, own); this.combo('blaze', f) }
    else if (el === 'fire' && f.wet > 0) { f.wet = 0; k *= 0.7; this.slowDown(f, 0.3, 1.5); this.combo('steam', f) }
    if ((el === 'stone' || el === 'blade') && f.ice > 0) { f.ice = 0; f.stun = 0; k *= 2.5; this.combo('shatter', f) }
    if (el === 'stone' && f.root > 0) { k *= 1.5; if (!quiet) this.combo('pin', f) }
    if (el === 'fire' && f.boss < 0 && C.FOES[f.k].tags.includes('fireproof')) k *= 0.25
    if (!pierce) k *= 1 - f.armor * (f.melt > 0 ? 0.35 : 1) * (el === 'fire' || el === 'poison' || el === 'shock' ? 0.3 : el === 'magic' ? 0.5 : 1)
    if (f.mark > 0) k *= 1.25
    if (f.ward > 0) k *= 0.08
    dmg *= k
    if (f.sh > 0 && el !== 'poison') {
      const m = el === 'stone' ? 2.2 : el === 'fire' ? 1.3 : 1, take = min(f.sh, dmg * m)
      f.sh -= take; dmg -= take / m
      if (f.sh <= 0) this.log.push('break', { x: f.x, z: f.z })
    }
    const d = min(f.hp, dmg)
    f.hp -= d
    if (h) { h.dmg += d; f.by = own }
    // Ma Vương còn giữ lại một phần máu cho tới khi Gióng ra trận
    if (f.boss === 9 && !f.clone && !this.stats.iron && f.hp < f.mhp * 0.35) { f.hp = f.mhp * 0.35; this.askRice() }
    if (f.hp <= 0.01) this.kill(f, h)
  }
  private combo(c: C.Combo, f: Foe) {
    this.stats.combos++
    if (this.stats.combos === 100) this.feat('combo')
    // Đừng rải chữ quá dày
    if (this.state.t - this.lastCombo > 0.45) { this.lastCombo = this.state.t; this.log.push('combo', { x: f.x, z: f.z, a: c }) }
  }
  private lastCombo = 0
  private blaze(at: Foe, dmg: number, own: number) {
    this.log.push('blaze', { x: at.x, z: at.z })
    for (const o of this.foes) if (!o.dead && hypot(o.x - at.x, o.z - at.z) < 2.3) { o.burn = 3; o.burnD = max(o.burnD, 20 + dmg * 0.5); if (o !== at) { o.oil = 0; this.hit(o, 24 + dmg, 'fire', own, false, true) } else o.hp = max(1, o.hp - 30 - dmg) }
  }
  slowDown(f: Foe, k: number, t: number) { if (f.boss >= 0) k *= 0.4; if (k >= f.slowK || f.slow <= 0) { f.slowK = k; f.slow = max(f.slow, t) } }
  private stunFoe(f: Foe, t: number) { f.stun = max(f.stun, f.boss >= 0 ? t * 0.3 : t) }
  private knock(f: Foe, d: number) { if (f.boss < 0 && C.FOES[f.k].size < 1.5) f.s = max(0, f.s - d) }
  private kill(f: Foe, h?: Hero) {
    if (f.dead) return
    f.dead = true
    const boss = f.boss >= 0, th = boss ? 30 : C.FOES[f.k].threat
    this.log.push(boss ? 'bossdown' : 'die', { x: f.x, z: f.z, a: f.k, b: boss ? f.boss : C.FOES[f.k].size })
    if (f.clone) return
    const coin = (boss ? 180 : th * 4.8) * (this.incomeK / (boss ? 1 : this.countK)) * this.diff.coin * (this.affix.has('poor') ? 0.75 : 1) * (1 + this.drumIncome(f))
    this.bounty(f.team, coin, h)
    const xp = (boss ? 160 : th * 4) / this.countK
    for (const o of this.heroes) if (o.team === f.team) this.xpGain(o, xp * (o === h ? 1.3 : hypot(o.x - f.x, o.z - f.z) < 9 ? 1 : 0.75))
    if (h) { h.kills++; if (h.kills === 250) this.feat('slayer') }
    if (boss) { this.stats.bossDown = true; this.feat('boss'); this.state.plates = []; this.riceOn = false; this.state.pots = [] }
    else if (f.k === C.F_SPLIT) for (let i = 0; i < 2; i++) this.spawn(C.F_IMP, f.lane, f.team, f.s - 0.4 + i * 0.8)
  }
  private drumIncome(f: Foe) { let k = 0; for (const w of this.towers) if (w.t === C.T_DRUM && w.br === 2 && hypot(w.x - f.x, w.z - f.z) < C.TOWERS[w.t].range) k = max(k, C.TOWERS[w.t].b.income!); return k }

  /** Giặc trúng đòn được, gần điểm (x, z) trong bán kính r. */
  near(x: number, z: number, r: number, team: number, air = true) { return this.foes.filter((f) => !f.dead && f.team === team && (air || f.fly <= 0) && this.visible(f) && hypot(f.x - x, f.z - z) <= r + (f.boss >= 0 ? 1 : 0)) }
  /** Đám đông nhất trong tầm. */
  cluster(x: number, z: number, range: number, r: number, team: number) {
    const list = this.near(x, z, range, team)
    let best: Foe | null = null, n = 0
    for (let i = 0; i < list.length; i += list.length > 40 ? 3 : 1) { const f = list[i]; let c = f.boss >= 0 ? 5 : 1; for (const o of list) if (hypot(o.x - f.x, o.z - f.z) < r) c++; if (c > n) { n = c; best = f } }
    return best
  }
  private area(x: number, z: number, r: number, team: number, dmg: number, el: C.Elem, own: number, fx?: (f: Foe) => void, air = true) { for (const f of this.near(x, z, r, team, air)) { fx?.(f); if (dmg > 0) this.hit(f, dmg, el, own, false, true) } }
  private shoot(kind: number, x0: number, y0: number, z0: number, f: Foe | { x: number; z: number }, dur: number, fn: () => void) {
    const id = 'id' in f ? (f as Foe).id : 0
    this.shots.push({ id: this.nid++, kind, x0, y0, z0, x1: f.x, y1: 'fly' in f ? (f as Foe).fly + 0.6 : 0.3, z1: f.z, t: 0, dur, foe: id, fn })
  }
  private zone(k: ZoneKind, x: number, z: number, r: number, t: number, own: number, team: number, dps = 0, dx = 0, dz = 0, len = 0) {
    if (this.zones.length > 40) this.zones.shift()
    this.zones.push({ id: this.nid++, k, x, z, r, t, max: t, dps, own, dx, dz, len, team })
  }
  private healHero(h: Hero, v: number) { if (h.st === 'up') h.hp = min(h.mhp, h.hp + v) }

  /** Sát thương một chiêu theo cấp và bậc. */
  private power(h: Hero, i: number) { return 0.55 * (1 + (h.sk[i] - 1) * 0.35 + (h.lv - 1) * 0.06) * (1 + (i === 2 ? h.mods.ult : h.mods.skill)) }
  private skill(h: Hero, i: number) {
    const D = C.HEROES[h.cls], k = this.power(h, i), T = h.team, x = h.x, z = h.z, I = h.i
    const aim = this.cluster(x, z, 11, 2.6, T), ax = aim?.x ?? x + sin(h.yaw) * 4, az = aim?.z ?? z + cos(h.yaw) * 4
    if (aim) h.yaw = atan2(ax - x, az - z)
    const fx = (n: string, a = 0, X = ax, Z = az) => this.log.push('sk', { x: X, z: Z, a: n, b: a })
    switch (h.cls * 3 + i) {
      // Tráng Sĩ
      case 0: this.area(x, z, 3, T, 65 * k, 'blade', I, (f) => { this.stunFoe(f, 1); this.knock(f, 1.2) }, false); fx('sweep', 3, x, z); break
      case 1: h.guard = 6; this.healHero(h, h.mhp * 0.2 * k); for (const f of this.near(x, z, 5, T, false)) if (f.boss < 0) { this.stunFoe(f, 0.6); this.slowDown(f, 0.5, 4) } fx('shout', 5, x, z); break
      case 2: h.storm = 4.5 * min(1.4, k); h.guard = h.storm; fx('bamboo', 4, x, z); break
      // Cung Thủ
      case 3: for (let j = 0; j < 4; j++) this.shoot(0, ax, 9 + j, az - 2, { x: ax, z: az }, 0.35 + j * 0.18, () => this.area(ax, az, 2.6, T, 26 * k, 'arrow', I)); fx('volley', 2.6); break
      case 4: { const list = this.near(x, z, 10, T).sort((a, b) => b.hp - a.hp).slice(0, 3); for (const f of list) this.shoot(5, x, 1.4, z, f, 0.25, () => { this.hit(f, 55 * k, 'fire', I); f.burn = 4; f.burnD = max(f.burnD, 14 * k) }); if (!list.length) h.cd[i] = 1; break }
      case 5: for (let j = 0; j < 3; j++) this.shoot(0, x, 10, z, { x, z }, 0.4 + j * 0.5, () => { this.log.push('sk', { x, z, a: 'sky', b: 30 }); for (const f of this.foes) if (f.team === T && !f.dead && this.visible(f)) this.hit(f, 34 * k, 'arrow', I, true, true) }); break
      // Thợ Rèn
      case 6: this.summon(h, 3, 200 * k, 20 * k, 14); fx('turret', 0, x, z); break
      case 7: for (const w of this.towers) if (w.team === T && hypot(w.x - x, w.z - z) < 6) { w.hp = w.mhp; w.off = 0; w.pulse = max(w.pulse, 6 * min(1.5, k)) } fx('hammer', 6, x, z); break
      case 8: for (const w of this.towers) if (w.team === T) { w.hp = w.mhp; w.off = 0; w.pulse = 8 * min(1.6, k) } fx('forge', 30, x, z); break
      // Thầy Pháp
      case 9: this.zone('rain', ax, az, 3.4, 5 * min(1.5, k), I, T, 6 * k); fx('rain', 3.4); break
      case 10: { let from = { x, z } as { x: number; z: number }, list = this.near(ax, az, 7, T); const n = 4 + h.sk[1]; for (let j = 0; j < n && list.length; j++) { list.sort((a, b) => hypot(a.x - from.x, a.z - from.z) - hypot(b.x - from.x, b.z - from.z)); const f = list.shift()!; this.log.push('zap', { x: from.x, z: from.z, a: f.x, b: f.z }); this.hit(f, 52 * k, 'shock', I); this.stunFoe(f, 0.3); from = f } break }
      case 11: this.area(ax, az, 5, T, 220 * k, 'stone', I, (f) => this.stunFoe(f, 3), false); fx('mount', 5); break
      // Thợ Săn
      case 12: this.area(ax, az, 3, T, 20 * k, 'blade', I, (f) => { f.root = max(f.root, f.boss >= 0 ? 1 : 3 * min(1.4, k)); f.vis = 5; if (f.boss < 0 && f.fly > 0) f.fly = -0.01 }); fx('net', 3); break
      case 13: for (let j = 0; j < 2; j++) this.summon(h, 2, 160 * k, 16 * k, 14); fx('dog', 0, x, z); break
      case 14: for (const l of this.A.lanes.filter((_, j) => this.mode !== 'versus' || j === T)) for (let s = l.len * 0.25; s < l.len - 4; s += 7) { const q = along(l, s); this.shoot(3, x, 5, z, q, 0.6 + this.r() * 0.5, () => { this.log.push('boom', { x: q.x, z: q.z, a: 1.4 }); this.area(q.x, q.z, 2.2, T, 90 * k, 'fire', I, (f) => this.stunFoe(f, 1)) }) } break
      // Bà Lang
      case 15: for (const o of this.heroes) if (o.team === T && hypot(o.x - x, o.z - z) < 6) this.healHero(o, 70 * k); for (const w of this.towers) if (hypot(w.x - x, w.z - z) < 6) w.hp = min(w.mhp, w.hp + 80 * k); for (const s of this.sols) if (hypot(s.x - x, s.z - z) < 6) s.hp = s.mhp; fx('leaf', 6, x, z); break
      case 16: this.zone('smoke', ax, az, 3.2, 6, I, T, 12 * k); fx('smoke', 3.2); break
      case 17: for (const o of this.heroes) if (o.team === T) { if (o.st !== 'up') { this.rise(o); h.saves++ } o.hp = o.mhp; o.inv = 3 * min(1.6, k) } for (const w of this.towers) if (w.team === T) w.hp = min(w.mhp, w.hp + w.mhp * 0.4); fx('pill', 30, x, z); break
      // Tiều Phu
      case 18: { const f = this.near(x, z, 3.5, T, false).sort((a, b) => b.hp - a.hp)[0]; if (f) { h.yaw = atan2(f.x - x, f.z - z); f.melt = 6; f.sh = 0; this.hit(f, 190 * k, 'blade', I) } else h.cd[i] = 1; fx('axe', 1.5, f?.x ?? x, f?.z ?? z); break }
      case 19: for (const [j, d] of [[0, 7], [1, 7]]) { const q = { x: x + sin(h.yaw) * d, z: z + cos(h.yaw) * d }; this.shoot(6, j ? q.x : x, 1, j ? q.z : z, j ? { x, z } : q, 0.45 + j * 0.45, () => { for (const f of this.near((x + q.x) / 2, (z + q.z) / 2, d / 2 + 1, T)) { const t = clamp(((f.x - x) * (q.x - x) + (f.z - z) * (q.z - z)) / (d * d), 0, 1); if (hypot(f.x - x - (q.x - x) * t, f.z - z - (q.z - z) * t) < 1.5) this.hit(f, 50 * k, 'blade', I, false, true) } }) } break
      case 20: h.storm = 6 * min(1.4, k); h.inv = h.storm; fx('storm', 3.5, x, z); break
      // Đô Vật
      case 21: { const f = this.near(x, z, 4, T, false).filter((o) => o.boss < 0).sort((a, b) => b.hp - a.hp)[0]; if (f) { f.s = max(0, f.s - 9 - h.sk[0]); this.stunFoe(f, 1.5); this.hit(f, 70 * k, 'stone', I); this.log.push('sk', { x: f.x, z: f.z, a: 'throw', b: 1 }) } else h.cd[i] = 1; break }
      case 22: { for (let j = 0; j < 6; j++) { const q = { x: clamp(h.x + sin(h.yaw), -22, 22), z: clamp(h.z + cos(h.yaw), -12, 12) }; h.x = q.x; h.z = q.z; this.area(q.x, q.z, 1.4, T, 16 * k, 'stone', I, (f) => { this.knock(f, 0.45); this.stunFoe(f, 0.5) }, false) } fx('dash', 2, h.x, h.z); break }
      case 23: this.area(x, z, 7, T, 90 * k, 'stone', I, (f) => this.stunFoe(f, 3.5), false); fx('quake', 7, x, z); break
    }
    if (h.cd[i] !== 1) h.cd[i] = D.sk[i].cd * (1 - min(0.5, h.mods.cdr + (h.sk[i] - 1) * 0.06))
    h.cast = 0.5; h.castK = i
    this.ctx.sound(h.id, i === 2 ? 'boost' : 'click')
  }

  private basic(h: Hero, held: boolean) {
    const D = C.HEROES[h.cls]
    if (h.swing > 0) return
    const range = D.range * (1 + h.mods.range)
    let best: Foe | null = null, bd = range
    for (const f of this.foes) {
      if (f.dead || f.team !== h.team || !this.visible(f) || (f.fly > 0.5 && !D.air)) continue
      const d = hypot(f.x - h.x, f.z - h.z) - (f.boss >= 0 ? 1.2 : 0)
      if (d < bd) { bd = d; best = f }
    }
    if (!best) return
    const f = best, m = h.mods
    // Không giữ nút thì vẫn tự đánh nhưng chậm hơn
    h.swing = 1 / (D.rate * (1 + m.rate) * (held ? 1 : 0.6))
    h.yaw = atan2(f.x - h.x, f.z - h.z)
    const crit = this.r() < m.crit, dmg = D.dmg * 0.42 * (1 + m.dmg + (h.lv - 1) * 0.08) * (crit ? 2 : 1)
    const after = (o: Foe) => {
      if (m.burn > 0) { o.burn = 3; o.burnD = max(o.burnD, m.burn) }
      if (m.wet > 0) o.wet = max(o.wet, 2.5)
      if (m.poison > 0) { o.pois = 3; o.poisD = max(o.poisD, m.poison) }
      if (m.slow > 0) this.slowDown(o, m.slow, 1.2)
    }
    const land = () => {
      const sp = D.splash * (1 + m.splash)
      after(f); this.hit(f, dmg, D.elem, h.i)
      if (sp > 0) for (const o of this.near(f.x, f.z, sp, h.team, D.air)) if (o !== f) { after(o); this.hit(o, dmg * 0.55, D.elem, h.i, false, true) }
      if (m.leech > 0) this.healHero(h, dmg * m.leech)
    }
    if (D.range > 3) this.shoot(D.elem === 'arrow' ? 0 : D.elem === 'poison' ? 4 : D.elem === 'blade' ? 6 : 7, h.x, 1.3, h.z, f, 0.16, land)
    else land()
    this.log.push('swing', { x: h.x, z: h.z, a: h.i, b: D.range > 3 ? 1 : 0 })
  }

  private hurtHero(h: Hero, d: number) {
    if (h.st !== 'up' || h.inv > 0 || this.over) return
    h.hp -= d * (h.guard > 0 ? 0.4 : 1) * (h.cls === 0 ? 0.75 : 1)
    if (h.hp > 0) return
    h.hp = 0; h.st = 'down'; h.downT = 12 + h.lv * 0.6; h.rev = 0; h.storm = 0; h.downs++; h.rice = 0
    this.stats.downs++
    this.log.push('down', { x: h.x, z: h.z, a: h.i })
    this.ctx.vibrate(h.id, [120, 60, 120])
  }
  private rise(h: Hero) { h.st = 'up'; h.hp = h.mhp * 0.6; h.inv = max(h.inv, 2); h.rev = 0; this.log.push('rise', { x: h.x, z: h.z, a: h.i }) }

  private heroStep(dt: number) {
    for (const h of this.heroes) {
      if (h.cls < 0) continue
      const auto = h.bot || !h.online
      let mx = 0, mz = 0, held = false
      if (auto) {
        let b = this.brains.get(h.i)
        if (!b) this.brains.set(h.i, (b = { t: this.r() * 0.3, x: h.x, z: h.z, want: 'idle', slot: -1, what: 0, still: false }))
        const c = think(this, h, b, dt); mx = c.mx; mz = c.mz; held = c.a
      } else { const s = this.input_.get(h.id); if (s) { mx = s.mx; mz = s.mz; held = s.a } }
      h.swing -= dt; h.cast -= dt; h.callT -= dt; h.guard -= dt; h.inv -= dt
      for (let i = 0; i < 3; i++) h.cd[i] = max(0, h.cd[i] - dt)
      // Máy tự cộng điểm, người quên thì cũng tự cộng khi dồn nhiều
      if (h.pts > (auto ? 0 : 3)) { const i = [2, 0, 1].find((j) => h.sk[j] < 4); if (i === undefined) h.pts = 0; else { h.sk[i]++; h.pts-- } }
      if (auto && ((h.lv >= 4 && h.tal[0] < 0) || (h.lv >= 8 && h.tal[1] < 0))) this.command(h, 'tal', (h.i + h.cls) % 2)
      if (h.st !== 'up') {
        h.mv = 0
        const helper = this.heroes.find((o) => o !== h && o.team === h.team && o.st === 'up' && hypot(o.x - h.x, o.z - h.z) < 1.8)
        if (helper) { h.rev += (dt * (1 + helper.mods.revive)) / 2.6; if (h.rev >= 1) { helper.saves++; if (helper.saves === 5) this.feat('medic'); this.rise(h) } } else h.rev = max(0, h.rev - dt * 0.3)
        if (h.st === 'down') { h.downT -= dt; if (h.downT <= 0) { this.home(h); this.rise(h) } }
        continue
      }
      h.hp = min(h.mhp, h.hp + (h.mods.regen + h.mhp * (this.state.phase === 'build' ? 0.06 : 0.006)) * dt)
      const D = C.HEROES[h.cls], l = hypot(mx, mz)
      let spd = D.spd * (1 + h.mods.speed) * (h.storm > 0 ? 1.15 : 1)
      if (this.state.tide && this.A.tide.some((q) => hypot(q[0] - h.x, q[1] - h.z) < q[2])) spd *= h.cls === 7 ? 0.9 : 0.72
      h.mv = 0
      if (l > 0.12) {
        const k = min(1, l) / l
        h.x = clamp(h.x + mx * k * spd * dt, -22.6, 22.6)
        h.z = clamp(h.z + mz * k * spd * dt, -12.2, 12.2)
        if (this.mode === 'versus') h.z = h.team === 0 ? min(h.z, -0.5) : max(h.z, 0.5)
        h.yaw = atan2(mx, mz); h.mv = min(1, l)
      }
      // Đứng sát thì ai cũng thấy giặc ẩn; Thợ Săn đánh hơi được từ xa
      const sense = h.cls === 4 ? 6.5 : 2.6
      for (const f of this.foes) if (f.team === h.team && abs(f.x - h.x) < sense && abs(f.z - h.z) < sense) f.vis = max(f.vis, 0.2)
      if (h.storm > 0) {
        h.storm -= dt
        for (const f of this.near(h.x, h.z, 3.2, h.team, h.cls === 6)) this.hit(f, (h.cls === 6 ? 100 : 75) * this.power(h, 2) * dt, 'blade', h.i, h.cls === 6, true)
      } else if (this.state.phase !== 'pick') this.basic(h, held)
      // Cơm cho Gióng: nhặt ở bếp rồi mang tới đền
      if (this.riceOn) {
        const S = this.state
        if (!h.rice) { const j = S.pots.findIndex((p) => hypot(p[0] - h.x, p[1] - h.z) < 1.4); if (j >= 0) { S.pots.splice(j, 1); h.rice = 1; this.log.push('rice', { x: h.x, z: h.z }) } }
        else { const g = this.shrine(); if (hypot(g.x - h.x, g.z - h.z) < 2.4) { h.rice = 0; S.rice++; this.log.push('fed', { x: g.x, z: g.z, a: S.rice }); if (S.rice >= S.need) this.iron() } }
      }
    }
  }
  /** Đền Gióng nằm ở cổng làng. */
  shrine() { return this.A.goals[0] }
  private askRice() {
    if (this.riceOn || this.state.horse) return
    this.riceOn = true
    const S = this.state
    S.rice = 0; S.need = 2 + min(this.n, 6)
    this.log.push('askrice')
    this.potsFill()
  }
  private potsFill() {
    const S = this.state, have = S.pots.length + this.heroes.filter((h) => h.rice).length
    for (let i = have; i < min(S.need - S.rice, 3); i++) {
      const l = this.A.lanes[floor(this.r() * this.A.lanes.length)], q = along(l, l.len * (0.25 + this.r() * 0.45), this.r() < 0.5 ? -2 : 2)
      S.pots.push([round(clamp(q.x, -21, 21) * 10) / 10, round(clamp(q.z, -11, 11) * 10) / 10])
    }
  }
  private iron() {
    this.riceOn = false
    this.state.pots = []
    for (const h of this.heroes) h.rice = 0
    this.stats.iron = true
    this.ride = { lane: 0, s: this.A.lanes[0].len }
    this.feat('iron')
    this.log.push('iron')
  }
  private ride: { lane: number; s: number } | null = null
  private ironStep(dt: number) {
    const S = this.state, R = this.ride
    if (!R) { S.horse = null; return }
    const l = this.A.lanes[R.lane]
    R.s -= dt * 17
    if (R.s <= 0) { R.lane++; if (R.lane >= this.A.lanes.length) { this.ride = null; S.horse = null; return } R.s = this.A.lanes[R.lane].len; return }
    const q = along(l, R.s)
    S.horse = [q.x, q.z, atan2(-q.dx, -q.dz)]
    for (const f of this.foes) if (!f.dead && !f.under && hypot(f.x - q.x, f.z - q.z) < 4) {
      if (f.boss >= 0) { if (!this.burnt.has(f.id)) { this.burnt.add(f.id); f.ward = 0; f.hp -= f.mhp * 0.2; f.stun = 4; if (f.hp <= 0) this.kill(f) } }
      else this.hit(f, 3000, 'fire', -1, true, true)
    }
    if (this.r() < dt * 14) this.zone('fire', q.x, q.z, 1.8, 3, -1, 0, 60)
  }
  private burnt = new Set<number>()

  // ------------------------------------------------------------ Giặc
  spawn(k: number, lane: number, team: number, s = 0, boss = -1, clone = false): Foe {
    const D = C.FOES[k], B = boss >= 0 ? C.BOSSES[boss] : null, w = this.state.wave, affix = this.affix
    // Máu tăng theo màn và theo đợt; Vô tận tăng mãi
    const stage = this.mode === 'camp' ? STAGES[this.map].hp : this.mode === 'versus' ? 1 : 1.12
    const late = this.mode === 'camp' ? 1 + (w - 1) * 0.04 : 1 + max(0, w - 1) * 0.11 + max(0, w - 8) ** 2 * 0.03
    let hp = (B ? B.hp * (0.42 + 0.2 * this.perTeam) * (this.mode === 'camp' ? 1 + max(0, this.map - 3) * 0.02 : late) : D.hp * 1.2 * stage * late * this.hpK) * this.diff.hp * TUNE.hp
    if (affix.has('thick') && !B) hp *= 1.3
    if (B && affix.has('rage')) hp *= 1.4
    if (clone) hp *= 0.1
    hp = round(hp)
    let fly = B ? B.fly ?? 0 : D.fly ?? 0
    if (affix.has('wings') && !B && !fly && this.r() < 0.12) fly = 2
    const f: Foe = { id: this.nid++, k, lane, s: max(0, s), off: B ? 0 : (this.r() - 0.5) * 1.3, x: 0, z: 0, yaw: 0, hp, mhp: hp, sh: 0, msh: 0, spd: B ? B.spd : D.spd * (affix.has('swift') ? 1.2 : 1), armor: B ? B.armor : min(0.8, (D.armor ?? 0) + (affix.has('armor') ? 0.2 : 0)), wet: 0, oil: 0, burn: 0, burnD: 0, pois: 0, poisD: 0, slow: 0, slowK: 0, root: 0, stun: 0, mark: 0, ice: 0, melt: 0, vis: 0, under: false, cyc: this.r() * 3, atk: 0.5, team, boss, clone, bt: 6, move: 0, ward: 0, by: -1, dead: false, blocked: false, fly }
    if (!B && D.shield) f.sh = f.msh = round(D.shield * stage * late * this.hpK * this.diff.hp)
    const q = along(this.A.lanes[lane], f.s, f.off)
    f.x = q.x; f.z = q.z
    this.foes.push(f)
    return f
  }
  private foeStep(dt: number) {
    const tideOn = this.state.tide, gate = this.A.gate
    // Ai đang đỡ đường: trai làng, chó, rào, tướng đỡ đòn
    for (const s of this.sols) s.held = 0
    const tankN = new Map<number, number>()
    for (const f of this.foes) {
      if (f.dead) continue
      const D = C.FOES[f.k], boss = f.boss >= 0
      f.wet -= dt; f.oil -= dt; f.slow -= dt; f.root -= dt; f.stun -= dt; f.mark -= dt; f.ice -= dt; f.melt -= dt; f.vis -= dt; f.ward -= dt
      if (f.burn > 0) { f.burn -= dt; this.dot(f, f.burnD * dt, 'fire') }
      if (f.pois > 0) { f.pois -= dt; this.dot(f, f.poisD * dt, 'poison') }
      if (f.dead) continue
      if (this.affix.has('regen') && f.pois <= 0) f.hp = min(f.mhp, f.hp + f.mhp * (boss ? 0.003 : 0.02) * dt)
      if (f.fly < 0) { f.fly -= dt; if (f.fly < -3) f.fly = D.fly ?? 0 }
      if (!boss && D.tags.includes('tunnel')) { f.cyc -= dt; if (f.cyc <= 0) { f.under = !f.under; f.cyc = f.under ? 3 : 3.5 } if (f.root > 0 || f.vis > 0) f.under = false }
      if (boss) this.bossStep(f, dt)
      else if (D.tags.includes('healer')) {
        f.cyc -= dt
        if (f.cyc <= 0) {
          f.cyc = 1.4
          let any = false
          if (f.pois <= 0 && f.stun <= 0) for (const o of this.foes) if (o !== f && !o.dead && o.team === f.team && o.pois <= 0 && o.hp < o.mhp && hypot(o.x - f.x, o.z - f.z) < 3.2) { o.hp = min(o.mhp, o.hp + (o.boss >= 0 ? o.mhp * 0.004 : 22 + o.mhp * 0.06)); any = true }
          if (any) this.log.push('heal', { x: f.x, z: f.z })
        }
      }
      // Cổng tre đóng: chưa qua ngã ba thì rẽ đường dài
      if (gate && this.state.gate && f.lane === gate.lane && f.s < this.shareLen) f.lane = gate.alt
      const lane = this.A.lanes[f.lane]
      let v = f.spd
      if (f.slow > 0) v *= 1 - f.slowK
      if (tideOn && f.fly <= 0 && this.A.tide.some((q) => hypot(q[0] - f.x, q[1] - f.z) < q[2])) { f.wet = max(f.wet, 1.5); if (!boss) v *= D.tags.includes('water') ? 1.35 : 0.8 }
      if (f.wet > 0 && !boss && !D.tags.includes('water')) v *= 0.85
      if (f.stun > 0 || f.root > 0 || f.ice > 0) v = 0
      f.blocked = false
      f.atk -= dt
      if (f.fly <= 0 && !f.under && v > 0) {
        const bite = () => { f.atk = 1.1; this.log.push('bite', { x: f.x, z: f.z }) }
        const dmg = (boss ? 40 : D.dmg) * (1 + this.state.wave * 0.04)
        for (const s of this.sols) {
          if (s.back > 0 || s.team !== f.team || s.kind === 3 || s.held >= (s.mhp > 300 ? 3 : 1) || abs(s.x - f.x) > 1.1 || abs(s.z - f.z) > 1.1) continue
          s.held++; f.blocked = true; v = 0
          if (f.atk <= 0) { s.hp -= dmg * (boss ? 2 : 1); bite() }
          break
        }
        if (!f.blocked) for (const t of this.traps) {
          if (C.TRAPS[t.t].key !== 'rao' || t.lane !== f.lane || t.team !== f.team || t.s < f.s - 0.2 || t.s - f.s > 1 || t.left <= 0) continue
          f.blocked = true; v = 0
          if (f.atk <= 0) { t.left -= dmg * (boss ? 6 : D.tags.includes('siege') ? 4 : 1); bite() }
          break
        }
        if (!f.blocked && !boss) for (const h of this.heroes) {
          if (h.st !== 'up' || h.team !== f.team || (h.cls !== 0 && h.cls !== 7) || abs(h.x - f.x) > 1.2 || abs(h.z - f.z) > 1.2) continue
          const n = tankN.get(h.i) ?? 0
          if (n >= 3) continue
          tankN.set(h.i, n + 1); f.blocked = true; v = 0
          if (f.atk <= 0) { this.hurtHero(h, dmg); bite() }
          break
        }
        // Voi quỷ thấy tháp thì dừng lại đập
        if (!f.blocked && !boss && D.tags.includes('siege')) {
          const w = this.towers.find((w) => w.team === f.team && hypot(w.x - f.x, w.z - f.z) < 3.8)
          if (w) { v = 0; if (f.atk <= 0) { f.atk = 1.4; w.hp -= dmg * 3; this.log.push('smash', { x: w.x, z: w.z }); if (w.hp <= 0) this.wreck(w) } }
        }
      }
      // Đánh trúng tướng đứng sát bên
      if (f.atk <= 0 && !f.under && f.stun <= 0 && f.ice <= 0) for (const h of this.heroes) if (h.st === 'up' && h.team === f.team && abs(h.x - f.x) < 1.2 && abs(h.z - f.z) < 1.2) { this.hurtHero(h, (boss ? 34 : D.dmg) * (1 + this.state.wave * 0.04)); f.atk = 1.2; break }
      // Đang giáp lá cà thì tàng hình cũng lộ mặt
      if (f.blocked) f.vis = max(f.vis, 1)
      f.s += v * dt
      if (f.s >= lane.len) { this.leak(f); continue }
      const q = along(lane, f.s, f.off)
      // Đổi đường hay hết bị hất thì trôi về vị trí mới cho mượt
      const k = min(1, dt * 14)
      f.x += (q.x - f.x) * k; f.z += (q.z - f.z) * k
      f.yaw = atan2(q.dx, q.dz)
    }
    for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].dead) this.foes.splice(i, 1)
  }
  private shareLen = 0
  private dot(f: Foe, d: number, el: C.Elem) {
    if (el === 'fire' && f.boss < 0 && C.FOES[f.k].tags.includes('fireproof')) return
    if (f.ward > 0) d *= 0.08
    if (f.sh > 0 && el === 'fire') { f.sh -= d; return }
    f.hp -= d
    if (f.boss === 9 && !f.clone && !this.stats.iron && f.hp < f.mhp * 0.35) { f.hp = f.mhp * 0.35; this.askRice() }
    if (f.hp <= 0) this.kill(f, this.heroes[f.by])
  }
  private leak(f: Foe) {
    const boss = f.boss >= 0, cost = f.clone ? 2 : boss ? 8 : C.FOES[f.k].lives, S = this.state
    S.lives[f.team] = max(0, S.lives[f.team] - cost)
    this.stats.lostLives += cost
    this.log.push('leak', { x: f.x, z: f.z, a: cost })
    for (const h of this.heroes) if (h.team === f.team) this.ctx.vibrate(h.id, 60)
    // Chúa trùm quay lại cửa rừng đánh tiếp, không lọt đi mất
    if (boss && !f.clone) { f.s = 0; const q = along(this.A.lanes[f.lane], 0); f.x = q.x; f.z = q.z } else f.dead = true
  }
  private wreck(w: Tower) { const o = this.heroes[w.own]; this.state.lost[w.own]++; this.ctx.vibrate(o.id, [80, 40, 80]); this.log.push('wreck', { x: w.x, z: w.z, a: w.own, b: w.t }); this.removeTower(w) }

  // ------------------------------------------------------------ Chúa trùm
  private bossStep(f: Foe, dt: number) {
    const B = C.BOSSES[f.boss]
    if (f.clone) return
    f.bt -= dt * (this.affix.has('rage') || this.diff.hp > 1 ? 1.25 : 1) * (f.hp < f.mhp * 0.4 ? 1.3 : 1)
    if (f.bt > 0 || f.stun > 1.5) return
    let m = B.moves[f.move++ % B.moves.length]
    if (m === 'pillars' && this.state.plates.length) m = 'slam'
    f.bt = 7.5
    const up = this.heroes.filter((h) => h.st === 'up' && h.team === f.team), lane = this.A.lanes[f.lane], dir = along(lane, f.s)
    const tele = (k: ZoneKind, x: number, z: number, r: number, t: number, dps = 0, dx = 0, dz = 0, len = 0) => this.zone(k, x, z, r, t, f.id, f.team, dps, dx, dz, len)
    this.log.push('move', { x: f.x, z: f.z, a: m })
    if (m === 'slam') tele('slam', f.x, f.z, 4.4, 1.7)
    else if (m === 'charge') { tele('charge', f.x, f.z, 1.6, 1.9, 0, dir.dx, dir.dz, 9); f.stun = 1.9 }
    else if (m === 'leap') { for (const h of this.shuffled(up).slice(0, 3)) tele('leap', h.x, h.z, 2.5, 1.8); if (!up.length) tele('slam', f.x, f.z, 4, 1.7) }
    else if (m === 'wave') tele('wave', clamp(up[0]?.x ?? f.x, -18, 18), 0, 2.8, 2.6)
    else if (m === 'rocks') { const ws = this.shuffled(this.towers.filter((w) => w.team === f.team)).slice(0, 3); for (const w of ws) tele('rocks', w.x, w.z, 1.8, 2); for (const h of up.slice(0, 3)) tele('rocks', h.x, h.z, 1.8, 2.2) }
    else if (m === 'roots') for (const h of up) tele('roots', h.x, h.z, 1.7, 1.4)
    else if (m === 'fire') { const h = up.sort((a, b) => hypot(a.x - f.x, a.z - f.z) - hypot(b.x - f.x, b.z - f.z))[0], x = h?.x ?? f.x + dir.dx, z = h?.z ?? f.z + dir.dz, d = hypot(x - f.x, z - f.z) || 1; tele('breath', f.x, f.z, 1.7, 1.6, 0, (x - f.x) / d, (z - f.z) / d, 11); f.stun = 1.6 }
    else if (m === 'summon') { const n = round(3 + this.perTeam * 0.8); for (let i = 0; i < n; i++) this.spawn(B.adds, f.lane, f.team, f.s - 1.5 + this.r() * 3) }
    else if (m === 'clones') { const n = min(3, 1 + ceil(this.perTeam / 3)); for (let i = 0; i < n; i++) this.spawn(f.k, (f.lane + 1 + i) % this.A.lanes.length, f.team, max(0, f.s - 3 - i * 2.5), f.boss, true).hp *= 1 }
    else if (m === 'pillars') {
      const n = clamp(this.teamSize(f.team), 1, 3)
      this.state.plates = []
      // Bệ sáng rải xa nhau để phải chia người
      const cand = this.shuffled(this.A.slots.filter((q) => (this.mode !== 'versus' || (q.z < 0) === (f.team === 0)) && !this.towers.some((w) => hypot(w.x - q.x, w.z - q.z) < 1)))
      for (const q of cand.length ? cand : this.A.slots) { if (this.state.plates.every((p) => hypot(p.x - q.x, p.z - q.z) > 9)) this.state.plates.push({ x: q.x, z: q.z, k: 0 }); if (this.state.plates.length >= n) break }
      f.ward = 24; this.plateT = 22; f.bt = 11
      this.log.push('ward', { x: f.x, z: f.z })
    }
  }
  private shuffled<T>(a: T[]) { const l = a.slice(); for (let i = l.length - 1; i > 0; i--) { const j = floor(this.r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
  private plateStep(dt: number) {
    const S = this.state
    if (!S.plates.length) return
    const boss = this.foes.find((f) => f.boss >= 0 && !f.clone)
    if (!boss) { S.plates = []; return }
    this.plateT -= dt
    for (const p of S.plates) {
      const on = this.heroes.some((h) => h.st === 'up' && hypot(h.x - p.x, h.z - p.z) < 1.5)
      p.k = clamp(p.k + (on ? dt / 2 : -dt / 14), 0, 1)
    }
    if (S.plates.every((p) => p.k >= 0.95)) { S.plates = []; boss.ward = 0; boss.stun = 5; boss.mark = 8; this.log.push('wardoff', { x: boss.x, z: boss.z }) }
    else if (this.plateT <= 0) { S.plates = []; boss.ward = 0; boss.hp = min(boss.mhp, boss.hp + boss.mhp * 0.08); this.log.push('heal', { x: boss.x, z: boss.z }) }
  }
  /** Vùng đỏ nổ: đánh tướng, làm tháp choáng. */
  private strike(q: Zone) {
    const inside = (x: number, z: number, pad = 0) => {
      if (q.k === 'wave') return abs(x - q.x) < q.r + pad
      if (q.k === 'charge' || q.k === 'breath') { const t = clamp((x - q.x) * q.dx + (z - q.z) * q.dz, 0, q.len); return hypot(x - q.x - q.dx * t, z - q.z - q.dz * t) < q.r + pad }
      return hypot(x - q.x, z - q.z) < q.r + pad
    }
    this.log.push('strike', { x: q.x, z: q.z, a: q.k, b: q.r })
    const slide = q.k === 'slide'
    for (const h of this.heroes) if (h.st === 'up' && inside(h.x, h.z)) { this.hurtHero(h, q.k === 'roots' ? h.mhp * 0.15 : h.mhp * (slide ? 0.35 : 0.55)); if (q.k === 'roots' || q.k === 'wave') h.cast = 0.8 }
    if (slide) { for (const f of this.foes) if (!f.dead && !f.under && f.fly <= 0 && inside(f.x, f.z)) this.hit(f, f.boss >= 0 ? 150 : 260 + this.map * 10, 'stone', -1, true, true); return }
    if (q.k !== 'roots') for (const w of this.towers) if (w.team === q.team && inside(w.x, w.z, 0.6)) { w.off = q.k === 'wave' ? 4 : 5; w.hp -= w.mhp * 0.25; if (w.hp <= 0) this.wreck(w) }
    for (const s of this.sols) if (s.team === q.team && inside(s.x, s.z)) s.hp -= 120
    if (q.k === 'breath') for (let d = 2; d < q.len; d += 2.2) this.zone('fire', q.x + q.dx * d, q.z + q.dz * d, 1.5, 4, -1, 1 - q.team, 0)
    if (q.k === 'breath') for (const t of this.traps) if (inside(t.x, t.z)) t.left = 0
    if (q.k === 'wave') for (const f of this.foes) if (inside(f.x, f.z)) f.wet = 4
    if (q.k === 'charge') { const f = this.foes.find((f) => f.id === q.own); if (f) { f.s = min(this.A.lanes[f.lane].len - 3, f.s + 6); f.stun = 0 } for (const t of this.traps) if (C.TRAPS[t.t].key === 'rao' && inside(t.x, t.z)) t.left = 0 }
  }
  private zoneStep(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const q = this.zones[i]
      q.t -= dt
      if (q.k === 'rain') for (const f of this.near(q.x, q.z, q.r, q.team)) { f.wet = max(f.wet, 2); this.slowDown(f, 0.3, 0.5); this.dot(f, q.dps * dt, 'magic') }
      else if (q.k === 'smoke') for (const f of this.near(q.x, q.z, q.r, q.team)) { f.pois = max(f.pois, 1); f.poisD = max(f.poisD, q.dps); this.slowDown(f, 0.35, 0.5) }
      else if (q.k === 'fire') { if (q.dps > 0) for (const f of this.near(q.x, q.z, q.r, q.team, false)) { if (f.oil > 0) this.hit(f, 1, 'fire', q.own, false, true); f.burn = max(f.burn, 1); f.burnD = max(f.burnD, q.dps) } else if (q.own < 0) for (const h of this.heroes) if (hypot(h.x - q.x, h.z - q.z) < q.r) this.hurtHero(h, 30 * dt) }
      if (q.t <= 0) {
        if (q.k !== 'rain' && q.k !== 'fire' && q.k !== 'smoke') this.strike(q)
        this.zones.splice(i, 1)
      }
    }
  }

  // ------------------------------------------------------------ Tháp
  private towerStep(dt: number) {
    const night = this.state.dark > 0.5
    const lights = night ? this.towers.filter((w) => w.t === C.T_LANTERN || w.t === C.T_DRUM || w.t === 5) : []
    for (const w of this.towers) {
      const D = C.TOWERS[w.t], B = w.br ? (w.br === 1 ? D.a : D.b) : null, owner = this.heroes[w.own]
      w.fire -= dt; w.off -= dt; w.pulse -= dt
      if (w.off > 0) continue
      const lv = C.LV_DMG[min(w.lv, 5)]
      let range = D.range * (B?.range ?? 1) * (1 + owner.mods.trange + (w.lv - 1) * 0.04)
      if (night && !lights.some((o) => hypot(o.x - w.x, o.z - w.z) < 7)) range *= 0.78
      if (w.t === C.T_BARN) { if (B?.heal) for (const h of this.heroes) if (h.team === w.team && h.st === 'up' && hypot(h.x - w.x, h.z - w.z) < range) { this.healHero(h, B.heal * (w.lv - 2) * 0.6 * dt); for (let i = 0; i < 3; i++) h.cd[i] = max(0, h.cd[i] - dt * 0.3) } continue }
      // Trống: giục những gì quanh nó
      if (w.t === C.T_DRUM) {
        if (B?.detect) for (const f of this.foes) if (f.team === w.team && hypot(f.x - w.x, f.z - w.z) < range) { f.vis = max(f.vis, 0.3); f.under = false }
        w.cd -= dt
        if (w.cd <= 0) { w.cd = 1.2; w.fire = 0.3 }
        continue
      }
      let buff = 0, haste = 0
      for (const o of this.towers) if (o.t === C.T_DRUM && o.team === w.team && o.off <= 0) {
        const DB = o.br ? (o.br === 1 ? C.TOWERS[o.t].a : C.TOWERS[o.t].b) : null
        if (hypot(o.x - w.x, o.z - w.z) > C.TOWERS[o.t].range * (1 + (o.lv - 1) * 0.04) + 0.5) continue
        buff = max(buff, DB?.buff ?? 0); haste = max(haste, DB?.haste ?? 0.1 + o.lv * 0.05)
      }
      if (w.t === C.T_MEN) continue
      const detect = !!B?.detect || w.t === C.T_LANTERN
      if (detect) for (const f of this.foes) if (f.team === w.team && hypot(f.x - w.x, f.z - w.z) < range) f.vis = max(f.vis, 0.3)
      w.cd -= dt * (1 + haste + owner.mods.trate) * (w.pulse > 0 ? 2 : 1)
      if (w.cd > 0) continue
      const air = B?.air ?? D.air
      let best: Foe | null = null, bs = -1e9
      for (const f of this.foes) {
        if (f.dead || f.team !== w.team || !this.visible(f) || (f.fly > 0.3 && !air)) continue
        const d = hypot(f.x - w.x, f.z - w.z)
        if (d > range + (f.boss >= 0 ? 1 : 0)) continue
        const left = this.A.lanes[f.lane].len - f.s, tg = f.boss >= 0 ? [] : C.FOES[f.k].tags
        let v = w.prio === 1 ? f.hp + f.sh : w.prio === 2 ? -d : w.prio === 3 ? (tg.includes('healer') ? 300 : tg.includes('siege') ? 250 : f.boss >= 0 ? 200 : f.fly > 0 ? 120 : 0) - left : -left
        // Chum nước, lò dầu chọn con chưa dính
        if ((w.t === 2 && f.wet > 0.5) || (w.t === 4 && f.oil > 0.5)) v -= 200
        if (v > bs) { bs = v; best = f }
      }
      if (!best) { w.cd = 0.1; continue }
      const f = best
      w.cd = 1 / (D.rate * (B?.rate ?? 1))
      w.yaw = atan2(f.x - w.x, f.z - w.z); w.fire = 0.25
      const dmg = D.dmg * 1.35 * (B?.dmg ?? 1) * lv * (1 + buff + owner.mods.tdmg)
      const splash = (B?.splash ?? 1) * D.splash * (1 + (w.lv - 1) * 0.06), own = w.own, team = w.team, muzzle = 2.1
      const blast = (x: number, z: number, r: number, d: number, el: C.Elem, fx?: (o: Foe) => void, flying = false) => { for (const o of this.near(x, z, r, team, flying)) { fx?.(o); if (d > 0) this.hit(o, d, el, own, false, true) } }
      switch (D.key) {
        case 'no': {
          const list = B?.shots ? this.near(w.x, w.z, range, team).sort((a, b) => b.s - a.s).slice(0, B.shots) : [f]
          if (!list.includes(f)) list[0] = f
          for (const o of list) this.shoot(B?.pierce ? 8 : 0, w.x, muzzle, w.z, o, 0.18, () => this.hit(o, dmg, 'arrow', own, B?.pierce))
          break
        }
        case 'da': this.shoot(B?.burn ? 9 : 1, w.x, muzzle + 0.6, w.z, f, 0.75, () => { const x = f.x, z = f.z; this.log.push('rockhit', { x, z, a: splash }); blast(x, z, splash, dmg, 'stone', (o) => { if (B?.stun) this.stunFoe(o, B.stun) }); if (B?.burn) { blast(x, z, splash, 1, 'fire', (o) => { o.burn = 3; o.burnD = max(o.burnD, B.burn! * lv * 0.5) }) } }); break
        case 'nuoc': this.shoot(2, w.x, muzzle, w.z, f, 0.3, () => {
          this.log.push('splash', { x: f.x, z: f.z, a: splash })
          const freeze = B?.freeze && ++w.n % 3 === 0
          blast(f.x, f.z, splash, dmg, 'water', (o) => { o.wet = 4; o.burn = 0; this.slowDown(o, B?.slow ?? 0.25 + w.lv * 0.03, 1.8); if (freeze) { o.ice = o.boss >= 0 ? 0.5 : B!.freeze!; this.log.push('ice', { x: o.x, z: o.z }) } if (B?.knock) this.knock(o, B.knock) })
        }); break
        case 'set': {
          const hops = (B?.chain ?? (B?.stun ? 1 : 2 + floor(w.lv / 2)))
          let from = { x: w.x, z: w.z }, cur: Foe | undefined = f, d = dmg
          const done = new Set<number>()
          for (let i = 0; i < hops && cur; i++) {
            done.add(cur.id)
            this.log.push('zap', { x: from.x, z: from.z, a: cur.x, b: cur.z })
            const wet: boolean = cur.wet > 0
            this.hit(cur, d, 'shock', own, false, i > 0)
            if (B?.stun) this.stunFoe(cur, B.stun)
            from = cur; d *= 0.82
            const c: Foe = cur, reach: number = wet ? 3.6 : 2.6
            cur = this.foes.find((o: Foe) => !o.dead && o.team === team && !done.has(o.id) && this.visible(o) && hypot(o.x - c.x, o.z - c.z) < reach)
          }
          break
        }
        case 'dau': this.shoot(10, w.x, muzzle, w.z, f, 0.45, () => { this.log.push('oil', { x: f.x, z: f.z, a: splash }); blast(f.x, f.z, splash, dmg, B?.melt ? 'fire' : 'oil', (o) => { if (B?.melt) { o.melt = 4; o.burn = 3; o.burnD = max(o.burnD, 12 * lv) } else o.oil = 6; this.slowDown(o, B?.slow ?? 0.3, 2) }) }); break
        case 'duoc': {
          this.log.push('flame', { x: w.x, z: w.z, a: f.x, b: f.z })
          blast(f.x, f.z, splash, dmg, 'fire', (o) => { o.burn = 2; o.burnD = max(o.burnD, (B?.burn ?? 8) * lv * 0.6) }, air)
          if (B?.ground && !this.zones.some((q) => q.k === 'fire' && hypot(q.x - f.x, q.z - f.z) < 1.4)) this.zone('fire', f.x, f.z, 1.5, 3, own, team, B.ground * lv * 0.6)
          break
        }
        case 'ong': {
          const list = B?.shots ? this.near(w.x, w.z, range, team).sort((a, b) => a.pois - b.pois || b.s - a.s).slice(0, B.shots) : [f]
          for (const o of list) this.shoot(4, w.x, muzzle, w.z, o, 0.35, () => { o.pois = 3.5; o.poisD = max(o.poisD, dmg * 0.9 * (B?.venom ?? 1) * (B?.venom && o.boss >= 0 ? 1.4 : 1)); this.hit(o, dmg * 0.6, 'poison', own) })
          break
        }
        case 'den': {
          if (B?.strip) { f.sh = max(0, f.sh - B.strip * lv * 0.5); f.melt = 2 }
          this.shoot(B?.splash ? 11 : 7, w.x, muzzle + 0.7, w.z, f, B?.pierce ? 0.05 : 0.4, () => { f.mark = 3; this.hit(f, dmg, 'magic', own, B?.pierce); if (B?.splash) { this.log.push('boom', { x: f.x, z: f.z, a: 1 }); for (const o of this.near(f.x, f.z, B.splash, team)) if (o !== f) { o.mark = 3; this.hit(o, dmg * 0.7, 'magic', own, false, true) } } })
          break
        }
        case 'da2': {
          const dur = (B?.root ?? 1.3) + w.lv * 0.1
          this.log.push('root', { x: f.x, z: f.z, a: splash })
          blast(f.x, f.z, splash, dmg, 'magic', (o) => { o.under = false; o.root = max(o.root, o.boss >= 0 ? 0.3 : dur) })
          break
        }
      }
    }
  }
  private soldierStep(dt: number) {
    for (let i = this.sols.length - 1; i >= 0; i--) {
      const s = this.sols[i]
      if (s.life >= 0) { s.life -= dt; if (s.life <= 0 || s.hp <= 0) { this.sols.splice(i, 1); continue } }
      const w = s.tw >= 0 ? this.towers.find((t) => t.id === s.tw) : undefined
      if (s.back > 0) { s.back -= dt; if (s.back <= 0) { s.hp = s.mhp; s.x = w?.x ?? s.hx; s.z = w?.z ?? s.hz } continue }
      if (s.hp <= 0) { s.back = 9; this.log.push('die', { x: s.x, z: s.z, a: -1, b: 0.7 }); continue }
      if (w && w.off > 0) continue
      s.cd -= dt
      const owner = this.heroes[s.own], range = s.kind === 1 ? 5 : s.kind === 3 ? 6.5 : 1.5
      let f: Foe | null = null, bd = 1e9
      for (const o of this.foes) {
        if (o.dead || o.team !== s.team || (o.fly > 0.5 && s.kind !== 1 && s.kind !== 3)) continue
        if (s.kind === 2) o.vis = max(o.vis, hypot(o.x - s.x, o.z - s.z) < 3.5 ? 0.3 : 0)
        if (!this.visible(o)) continue
        const d = hypot(o.x - s.x, o.z - s.z)
        if (d < bd) { bd = d; f = o }
      }
      // Trai làng giữ chỗ, chó săn đuổi theo giặc
      let tx = s.hx, tz = s.hz
      if (f && s.kind === 2 && bd < 7) { tx = f.x; tz = f.z } else if (f && s.kind === 0 && hypot(f.x - s.hx, f.z - s.hz) < 1.8) { tx = f.x; tz = f.z }
      const dx = tx - s.x, dz = tz - s.z, l = hypot(dx, dz)
      if (s.kind !== 3 && l > 0.5) { const v = min(l, (s.kind === 2 ? 6.5 : 3.6) * dt); s.x += (dx / l) * v; s.z += (dz / l) * v; s.yaw = atan2(dx, dz) }
      if (s.held === 0) s.hp = min(s.mhp, s.hp + s.mhp * 0.08 * dt)
      if (f && bd <= range && s.cd <= 0) {
        s.cd = s.kind === 3 ? 0.45 : 1
        s.yaw = atan2(f.x - s.x, f.z - s.z)
        const lv = w ? C.LV_DMG[w.lv] * (C.TOWERS[w.t][w.br === 1 ? 'a' : 'b'].dmg ?? 1) ** (w.br ? 1 : 0) : 1
        const dmg = s.dmg * lv * (1 + owner.mods.tdmg), o = f
        if (s.kind === 1 || s.kind === 3) this.shoot(0, s.x, 1.1, s.z, o, 0.16, () => this.hit(o, dmg, 'arrow', s.own, false, true))
        else this.hit(o, dmg, 'blade', s.own, false, true)
      }
    }
  }
  private trapStep(dt: number) {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i], T = C.TRAPS[t.t], owner = this.heroes[t.own]
      t.cd -= dt
      if (T.key !== 'rao' && t.cd <= 0) {
        const on = this.foes.filter((f) => !f.dead && f.team === t.team && f.fly <= 0 && !f.under && hypot(f.x - t.x, f.z - t.z) < 1.3)
        if (on.length) {
          const k = (1 + owner.mods.tdmg + (owner.lv - 1) * 0.08) * (1 + this.state.wave * 0.08)
          if (T.key === 'chong') { t.cd = 0.55; for (const f of on.slice(0, 5)) { this.trapHit(f, 22 * k, 'blade', t.own); t.left-- } }
          else if (T.key === 'vungdau') { t.cd = 0.3; for (const f of on) { if (f.oil <= 0) t.left--; f.oil = 5; this.slowDown(f, 0.35, 1) } }
          else if (T.key === 'phao') { t.left = 0; this.log.push('boom', { x: t.x, z: t.z, a: 1.6 }); for (const f of this.near(t.x, t.z, 2.6, t.team)) { this.stunFoe(f, 1.2); this.trapHit(f, 150 * k, 'fire', t.own) } }
          else if (T.key === 'bay') { const f = on.find((f) => f.boss < 0 && C.FOES[f.k].size < 1.3); if (f) { t.cd = 2.5; t.left--; this.stats.trapKills++; if (owner) owner.kills++; this.log.push('pit', { x: t.x, z: t.z }); f.hp = 0; this.kill(f, owner) } }
        }
      }
      if (t.left <= 0) { this.traps.splice(i, 1); this.log.push('trapout', { x: t.x, z: t.z }) }
    }
  }
  private trapHit(f: Foe, d: number, el: C.Elem, own: number) { const was = f.dead; this.hit(f, d, el, own, false, true); if (!was && f.dead) this.stats.trapKills++ }

  // ------------------------------------------------------------ Đợt
  private startBuild(t: number) {
    const S = this.state
    S.phase = 'build'; S.timer = t
    for (const h of this.heroes) h.vote = false
    this.preview()
  }
  private groups(w: number): Group[] {
    if (this.mode === 'camp') return this.plan[w] ?? []
    // Vô tận và đối đầu: sinh đợt mới theo số đợt, thỉnh thoảng có chúa trùm
    const r = rng(this.ctx.seed * 31 + w * 977 + (this.mode === 'daily' ? this.state.day : 0))
    const pool = this.mode === 'versus' ? [0, 1, 2, 3, 7, 5, 4, 10, 13, 12, 9, 11].slice(0, max(3, 2 + w)) : STAGES[this.map].pool.concat(w > 6 ? [2, 4, 7, 11] : [], w > 12 ? [8, 9, 12, 15] : [])
    const boss = this.mode !== 'versus' && w % 10 === 9
    const g = wave(r, pool, (9 + this.map * 0.1) * (1 + w * 0.3 + w * w * 0.01) * (this.affix.has('horde') ? 1.3 : 1) * (boss ? 0.5 : this.mode === 'versus' ? 0.65 : 1), this.mode === 'versus' ? 1 : this.A.lanes.length, w, this.countK)
    if (boss) g.push({ k: 0, n: 1, lane: 0, gap: 1, at: 5, boss: floor(w / 10) % C.BOSSES.length === 9 ? 9 : (floor(w / 10) * 2 + 1) % C.BOSSES.length })
    return g
  }
  private preview() {
    const S = this.state, m = new Map<number, number>()
    let boss = -1
    const nl = this.A.lanes.length, from: number[] = Array(nl).fill(0)
    for (const g of this.groups(S.wave)) { if (g.boss !== undefined) boss = g.boss; else m.set(g.k, (m.get(g.k) ?? 0) + g.n); if (this.mode === 'versus') { from[0] += g.n; from[1] += g.n } else from[g.lane % nl] += g.n }
    S.from = from
    S.next = [...m].sort((a, b) => b[1] - a[1]); S.nextBoss = boss
  }
  private launch() {
    const S = this.state, groups = this.groups(S.wave)
    S.phase = 'wave'; S.wave++; this.waveT = 0
    this.offers = []
    for (const g of groups) for (let i = 0; i < g.n; i++) {
      const boss = g.boss, k = boss !== undefined ? 0 : g.k
      if (this.mode === 'versus') for (const team of [0, 1]) this.queue.push({ at: g.at + i * g.gap, k, lane: team, team })
      else this.queue.push({ at: g.at + i * g.gap, k, lane: g.lane % this.A.lanes.length, boss, team: 0 })
    }
    if (this.mode === 'versus') for (const team of [0, 1]) { let at = 6; for (const p of this.sends[team]) { const P = PACKS[p]; for (let i = 0; i < P.n; i++) this.queue.push({ at: at + i * 0.4, k: P.k, lane: team, team }); at += 3 } this.sends[team] = [] }
    this.queue.sort((a, b) => a.at - b.at)
    S.total = S.left = this.queue.length
    this.log.push('horn', { a: S.wave })
    const boss = groups.find((g) => g.boss !== undefined)?.boss
    if (boss !== undefined) { this.log.push('intro', { a: boss }); for (const h of this.heroes) this.ctx.vibrate(h.id, [200, 80, 200]) }
    // Vô tận: cứ mười đợt Gióng cần thêm cơm
    if (this.mode !== 'camp' && this.mode !== 'versus' && boss === 9) this.stats.iron = false
    for (const h of this.heroes) this.ctx.sound(h.id, 'wave')
  }
  private checkVote() {
    const S = this.state, humans = this.heroes.filter((h) => !h.bot && h.online)
    if (S.phase !== 'build' || !humans.length || humans.filter((h) => h.vote).length * 2 <= humans.length) return
    // Gọi sớm được thưởng theo số giây còn lại
    const bonus = ceil(S.timer) * 2
    if (this.eco === 'shared') this.pool += bonus * this.n; else for (const h of this.heroes) this.give(h, bonus)
    this.stats.early++
    this.log.push('early', { a: bonus })
    this.launch()
  }
  private addAffix() {
    const left = (Object.keys(AFFIX) as Affix[]).filter((a) => !this.affix.has(a))
    if (!left.length) return
    this.affix.add(left[floor(this.r() * left.length)])
    if (this.state) this.state.mods = [...this.affix]
  }
  private clearWave() {
    const S = this.state
    this.log.push('clear', { a: S.wave })
    for (const h of this.heroes) if (h.st !== 'up') { this.home(h); this.rise(h) }
    for (let t = 0; t < (this.mode === 'versus' ? 2 : 1); t++) this.bounty(t, (30 + S.wave * 5) * this.incomeK + this.income[t])
    for (const w of this.towers) {
      if (w.t !== C.T_BARN) continue
      const v = (16 + w.lv * 10) * (w.br === 1 ? 2 : 1), h = this.heroes[w.own]
      if (w.br === 1) { this.give(h, v * 0.6); this.bounty(w.team, v * 0.4) } else this.give(h, v)
      this.log.push('pay', { x: w.x, z: w.z, a: round(v) })
    }
    if (this.mode !== 'camp' && this.mode !== 'versus') {
      if (S.wave % 5 === 0) { this.addAffix(); this.log.push('affix') }
      if (S.wave === 20) this.feat('endless')
      if (S.wave === 10 && this.mode === 'daily') this.feat('daily')
    }
    if (this.mode === 'camp' && S.wave >= S.waves) return this.finish(true)
    this.startBuild(S.wave % 3 === 2 ? 26 : 20)
    if (S.wave % 3 === 2) this.offerRelics()
  }
  private offerRelics() {
    const seq = ++this.relicSeq
    this.picks++
    for (const h of this.heroes) {
      const left = C.RELIC_IDS.filter((k) => (h.relics[k] ?? 0) < C.RELICS[k].max && (!C.RELICS[k].rare || this.r() < 0.35))
      this.offers[h.i] = { seq, left: 20, k: this.shuffled(left).slice(0, 3) }
      if (h.bot || !h.online) this.takeRelic(h, seq, this.offers[h.i].k[0])
    }
  }
  private takeRelic(h: Hero, seq: number, k: string) {
    const o = this.offers[h.i]
    if (!o || o.seq !== seq || !o.k.includes(k)) return
    h.relics[k] = (h.relics[k] ?? 0) + 1
    delete this.offers[h.i]
    this.refresh(h)
  }
  private gimmicks(dt: number) {
    const S = this.state, A = this.A
    this.gateT -= dt
    if (A.tide.length) { this.tideT -= dt; if (this.tideT <= 0) { S.tide ^= 1; this.tideT = S.tide ? 13 : 20; this.log.push('tide', { a: S.tide }) } }
    if (A.rocks && S.phase === 'wave') {
      this.gimT -= dt
      if (this.gimT <= 0) {
        this.gimT = 17 + this.r() * 8
        const l = A.lanes[floor(this.r() * A.lanes.length)], q = along(l, l.len * (0.2 + this.r() * 0.6))
        this.zone('slide', q.x, q.z, 2.6, 2.4, -1, 0)
        this.log.push('rumble', { x: q.x, z: q.z })
      }
    }
    // Đêm: đợt chẵn trời tối
    const dark = A.night && S.wave % 2 === 0 ? 1 : 0
    S.dark += clamp(dark - S.dark, -dt * 0.5, dt * 0.5)
    if (this.riceOn) { this.potsFill() }
  }

  // ------------------------------------------------------------ Vòng chính
  step(dt: number) {
    const S = this.state
    if (this.over) { this.endT -= dt; return }
    S.t += dt
    if (!this.shareLen && this.A.gate) this.shareLen = shared(this.A.lanes[this.A.gate.lane].p, this.A.lanes[this.A.gate.alt].p)
    if (S.phase === 'pick') {
      S.timer -= dt
      if (S.timer <= 0) for (const h of this.heroes) if (h.cls < 0) this.pickCls(h, this.freeCls(h))
      if (this.heroes.every((h) => h.cls >= 0)) this.startBuild(30)
      this.pack()
      return
    }
    this.gimmicks(dt)
    this.heroStep(dt)
    if (S.phase === 'build') {
      S.timer -= dt
      for (const o of Object.values(this.offers)) if (o) { o.left -= dt; if (o.left <= 0) { const h = this.heroes[this.offers.indexOf(o)]; this.takeRelic(h, o.seq, o.k[0]) } }
      if (S.timer <= 0) this.launch()
    } else if (S.phase === 'wave') {
      this.waveT += dt
      let i = 0
      while (i < this.queue.length && this.queue[i].at <= this.waveT && this.foes.length < 320) { const q = this.queue[i++]; this.spawn(q.k, q.lane, q.team, 0, q.boss ?? -1) }
      if (i) this.queue.splice(0, i)
    }
    this.towerStep(dt)
    this.soldierStep(dt)
    this.trapStep(dt)
    this.zoneStep(dt)
    this.plateStep(dt)
    this.ironStep(dt)
    this.foeStep(dt)
    this.shotStep(dt)
    for (let i = this.towers.length - 1; i >= 0; i--) if (this.towers[i].hp <= 0) this.wreck(this.towers[i])
    if (S.lives.some((l) => l <= 0)) this.finish(this.mode === 'versus')
    else if (S.phase === 'wave' && !this.queue.length && !this.foes.length) this.clearWave()
    // Trận quá lâu thì đối đầu phân thắng bại bằng máu làng
    if (this.mode === 'versus' && S.wave > 18 && !this.over) this.finish(true)
    this.pack()
  }
  private shotStep(dt: number) {
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i]
      s.t += dt
      if (s.foe) { const f = this.foes.find((f) => f.id === s.foe); if (f && !f.dead) { s.x1 = f.x; s.z1 = f.z } }
      if (s.t >= s.dur) { s.fn?.(); this.shots.splice(i--, 1) }
    }
  }
  /** Gói danh sách đông đúc thành mảng phẳng để gửi đi cho nhẹ. */
  private pack() {
    const S = this.state, en = S.en, sol = S.sol, sh = S.shot
    en.length = 0; sol.length = 0; sh.length = 0
    S.left = S.phase === 'wave' ? this.queue.length + this.foes.filter((f) => !f.clone && !f.dead).length : 0
    let boss: Foe | null = null
    for (const f of this.foes) {
      if (f.boss >= 0 && !f.clone) boss = f
      const fl = (f.wet > 0 ? F.wet : 0) | (f.oil > 0 ? F.oil : 0) | (f.burn > 0 ? F.burn : 0) | (f.pois > 0 ? F.pois : 0) | (f.slow > 0 ? F.slow : 0) | (f.ice > 0 ? F.ice : 0) | (f.stun > 0 ? F.stun : 0) | (f.mark > 0 ? F.mark : 0) | (f.root > 0 ? F.root : 0) | (f.under ? F.under : 0) | (!this.visible(f) && !f.under ? F.hidden : 0) | (f.clone ? F.clone : 0) | (f.ward > 0 ? F.ward : 0) | (f.team ? F.team1 : 0) | (f.blocked ? F.blocked : 0) | (f.melt > 0 ? F.melt : 0)
      en.push(f.id, f.boss >= 0 ? 100 + f.boss : f.k, round(f.x * 20) / 20, round(f.z * 20) / 20, ceil((f.hp / f.mhp) * 200) / 200, f.msh ? ceil((max(0, f.sh) / f.msh) * 20) / 20 : 0, fl, round(f.yaw * 20) / 20, round(f.fly * 10) / 10)
    }
    for (const s of this.sols) if (s.back <= 0) sol.push(s.id, s.kind, round(s.x * 20) / 20, round(s.z * 20) / 20, round((s.hp / s.mhp) * 20) / 20, round(s.yaw * 10) / 10)
    for (const s of this.shots) { const k = min(1, s.t / s.dur), arc = s.kind === 1 || s.kind === 9 || s.kind === 10 ? sin(k * PI) * 3.2 : s.kind === 2 || s.kind === 3 ? sin(k * PI) * 1.6 : 0; sh.push(s.id, s.kind, round((s.x0 + (s.x1 - s.x0) * k) * 20) / 20, round((s.y0 + (s.y1 - s.y0) * k + arc) * 10) / 10, round((s.z0 + (s.z1 - s.z0) * k) * 20) / 20, round(atan2(s.x1 - s.x0, s.z1 - s.z0) * 10) / 10) }
    S.boss = boss ? { b: boss.boss, hp: boss.hp / boss.mhp, ward: boss.ward > 0 ? 1 : 0 } : null
    S.pool = this.pool
  }

  // ------------------------------------------------------------ Kết thúc
  private feat(k: C.Feat) {
    if (this.feats.has(k) || !this.heroes.some((h) => !h.bot)) return
    this.feats.add(k)
    if (!this.save['a_' + k]) { this.log.push('feat', { a: k }); this.ctx.setSave('a_' + k, 1, 'max') }
  }
  goalMet() {
    const g = STAGES[this.map].goal, s = this.stats
    return g === 'nodown' ? s.downs === 0 : g === 'few' ? s.towers <= 10 : g === 'nosell' ? s.sold === 0 : g === 'early' ? s.early >= 3 : g === 'healthy' ? s.lostLives <= 3 : g === 'trap' ? s.trapKills >= 25 : g === 'combo' ? s.combos >= 40 : s.men === 0
  }
  private finish(win: boolean) {
    if (this.over) return
    this.over = true
    const S = this.state, humans = this.heroes.filter((h) => !h.bot), camp = this.mode === 'camp', versus = this.mode === 'versus'
    const winner = versus ? (S.lives[0] >= S.lives[1] ? 0 : 1) : -1
    S.phase = win || versus ? 'won' : 'lost'
    const stars = camp && win ? (S.lives[0] >= S.maxLives * 0.9 ? 3 : S.lives[0] >= S.maxLives * 0.5 ? 2 : 1) : 0
    // Điểm thành thạo cho từng người theo tên và vai
    if (humans.length) for (const h of humans) {
      const gain = round(S.wave * 12 + h.kills + h.saves * 15 + h.built * 4 + (win ? 60 : 0))
      const k = `x:${h.name}:${h.cls}`
      this.ctx.setSave(k, (this.save[k] ?? 0) + gain, 'max')
    }
    if (humans.length) {
      if (camp && win) {
        this.ctx.setSave('s' + (this.map + 1), stars, 'max')
        if (this.diff.hp > 1) { this.ctx.setSave('h' + (this.map + 1), stars, 'max'); this.feat('hard') }
        if (this.goalMet()) this.ctx.setSave('o' + (this.map + 1), 1, 'max')
        this.feat('first')
        if (!this.stats.lostLives) this.feat('clean')
        if (!this.stats.downs) this.feat('brave')
      }
      if (this.mode === 'endless') this.ctx.setSave('e' + (this.map + 1), S.wave, 'max')
      if (this.mode === 'daily') this.ctx.setSave('d' + S.day, S.wave, 'max')
      if (versus && humans.some((h) => h.team === winner)) this.feat('versus')
    }
    const title: Text = versus ? msg(winner === 0 ? 'Làng Đỏ thắng!' : 'Làng Xanh thắng!') : camp ? (win ? msg('Giữ được làng! {0}', '★'.repeat(stars)) : msg('Làng thất thủ ở đợt {0}', S.wave)) : msg('Trụ được {0} đợt', S.wave)
    const rank = [...this.heroes].sort((a, b) => (versus ? Number(b.team === winner) - Number(a.team === winner) : 0) || b.dmg - a.dmg)
    const next = camp && win && this.map + 1 < STAGES.length ? { stage: String(this.map + 2) } : undefined
    const goal: Text = camp && win ? (this.goalMet() ? msg(' · Đạt mục tiêu phụ') : '') : ''
    this.ctx.end({ title, rows: rank.map((h, i) => ({ id: h.id, name: h.name, color: h.color, rank: i + 1, detail: msg('{0} cấp {1} · {2} hạ · {3} sát thương{4}', msg(C.HEROES[max(0, h.cls)].name), h.lv, h.kills, round(h.dmg), i ? '' : goal) })), next })
  }

  // ------------------------------------------------------------ Gửi đi
  snapshot(): TowerGame {
    const S = this.state, r = (v: number) => round(v * 100) / 100
    return { ...S, heroes: this.heroes.map((h) => ({ ...h, x: r(h.x), z: r(h.z), yaw: r(h.yaw), mods: undefined as any, relics: undefined as any, coins: floor(h.coins) })), towers: this.towers, ev: this.log.list }
  }
  hud(id: string) {
    const h = this.heroes.find((x) => x.id === id), S = this.state
    if (!h) return null
    if (S.phase === 'pick' || h.cls < 0) return { ph: 'pick', left: ceil(S.timer), cls: h.cls, taken: this.heroes.filter((o) => o !== h && o.cls >= 0 && o.team === h.team).map((o) => [o.cls, o.name, o.color] as [number, string, string]), ms: C.HEROES.map((_, c) => C.masteryOf(this.save[`x:${h.name}:${c}`] ?? 0)) }
    const slot = this.slotNear(h), w = slot >= 0 ? this.towers.find((t) => t.slot === slot) : undefined, path = this.pathSpot(h), g = this.A.gate
    const at = w
      ? { k: 'tower', t: w.t, lv: w.lv, br: w.br, own: w.own === h.i, owner: this.heroes[w.own].name, up: w.lv < 5 ? this.upPrice(h, w) : 0, sell: w.own === h.i || this.sellAny ? round(w.spent * 0.7) : 0, fix: w.hp < w.mhp * 0.98 ? (h.cls === 2 ? 0 : ceil(w.spent * 0.25 * (1 - w.hp / w.mhp))) : -1, prio: w.prio }
      : g && hypot(g.x - h.x, g.z - h.z) <= 3 ? { k: 'gate', closed: S.gate, wait: max(0, ceil(this.gateT)) } : slot >= 0 ? { k: 'slot' } : path ? { k: 'path' } : { k: 'none' }
    const o = this.offers[h.i]
    // Mũi tên trên điện thoại: hướng tới con giặc đã đi sâu nhất
    let far: Foe | null = null, fk = 0
    for (const f of this.foes) { if (f.team !== h.team || f.dead || f.under) continue; const k = f.s / this.A.lanes[f.lane].len; if (k > fk) { fk = k; far = f } }
    const bf = this.foes.find((f) => f.boss >= 0 && !f.clone)
    return {
      ph: S.phase, cls: h.cls, lv: h.lv, xp: h.lv >= C.MAXLV ? 100 : round((h.xp / C.xpNeed(h.lv)) * 100), pts: h.pts, sk: h.sk, cd: h.cd.map(ceil), hp: round((h.hp / h.mhp) * 100), down: h.st === 'up' ? 0 : ceil(h.downT), rev: round(h.rev * 100),
      coins: floor(this.money(h)), shared: this.eco === 'shared', at, tw: this.unlocked.map((t) => [t, this.cost(h, t)]), tr: this.trapsOpen.map((t) => [t, this.trapPrice(h, t)]),
      tal: h.lv >= 4 && h.tal[0] < 0 ? 4 : h.lv >= 8 && h.tal[1] < 0 ? 8 : 0, relic: o ? { seq: o.seq, left: ceil(o.left), k: o.k, have: h.relics } : null,
      wave: S.wave, waves: S.waves, timer: S.phase === 'build' ? ceil(S.timer) : 0, vote: h.vote, votes: this.heroes.filter((x) => x.vote).length, lives: S.lives[h.team], rice: h.rice,
      foes: S.left, total: S.total, max: S.maxLives, lost: S.lost[h.i], next: S.next.slice(0, 3), nextBoss: S.nextBoss,
      boss: bf ? [bf.boss, round((bf.hp / bf.mhp) * 100), bf.ward > 0 ? 1 : 0] : null,
      near: far ? { a: round(Math.atan2(far.x - h.x, -(far.z - h.z)) * 20) / 20, d: round(hypot(far.x - h.x, far.z - h.z)), hot: fk > 0.7 ? 1 : 0 } : null,
      mates: this.heroes.filter((x) => x !== h && x.team === h.team).map((x) => ({ i: x.i, name: x.name, color: x.color, coins: floor(x.coins) })),
      send: this.mode === 'versus' && S.wave >= 1 ? PACKS.map((p) => p.cost) : null,
    }
  }
}
export { GOALS }
