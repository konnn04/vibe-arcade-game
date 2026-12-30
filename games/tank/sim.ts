import { clamp, damp, EventLog, msg, pick, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { ci, cj, COLS, cx, cz, HX, HZ, MAP_IDS, MAPS, ROWS, T, type MapId } from './maps'
import { BOSSY, chapterOf, CHAPTERS, PER, STAGES, UP_IDS, UPS, type Up } from './campaign'

export type Mode = 'ffa' | 'team' | 'coop'
export type Kind = 'hero' | 'gray' | 'sniper' | 'rush' | 'miner' | 'heavy' | 'mortar' | 'split' | 'bit' | 'ghost' | 'medic' | 'boss' | 'siege' | 'hive'
export type Buff = 'tri' | 'rico' | 'rocket' | 'shield' | 'speed' | 'mine' | 'heal'
export interface Tank { id: string; k: Kind; team: number; x: number; z: number; h: number; t: number; hp: number; max: number; mv: number; sh: boolean; b: Buff | ''; bt: number; mines: number; inv: boolean; /** Xe tàng hình đang ẩn. */ hid?: boolean }
export interface Shell { id: number; x: number; z: number; h: number; k: 'n' | 'rico' | 'rocket' }
export interface Mine { id: number; x: number; z: number; t: number; own: string }
/** Đạn cối đang bay, rơi xuống vòng tròn báo trước. */
export interface Bomb { id: number; x: number; z: number; t: number; sx: number; sz: number }
export interface Drop { id: number; k: Buff; x: number; z: number }
export interface TankGame { mode: Mode; phase: 'ready' | 'play' | 'end' | 'shop' | 'over'; bombs: Bomb[]; /** Nâng cấp của từng người. */ ups: Record<string, Partial<Record<Up, number>>>; /** Số người còn đang chọn nâng cấp. */ wait: number; round: number; need: number; map: MapId; t: number; tanks: Tank[]; shells: Shell[]; mines: Mine[]; drops: Drop[]; /** Ô gạch đã vỡ. */ gone: number[]; ring: number; wins: number[]; kills: Record<string, number>; lives: number; left: number; note: Text; ev: GameEvent[] }

export const KIND: Record<Kind, { hp: number; sp: number; cd: number; shells: number; bounce: number; r: number; v: number }> = {
  hero: { hp: 4, sp: 5.4, cd: 0.55, shells: 4, bounce: 1, r: 0.78, v: 13 },
  gray: { hp: 1, sp: 2.8, cd: 1.7, shells: 1, bounce: 1, r: 0.78, v: 9 },
  sniper: { hp: 1, sp: 1.4, cd: 2.1, shells: 2, bounce: 2, r: 0.78, v: 17 },
  rush: { hp: 1, sp: 5.2, cd: 0.9, shells: 2, bounce: 0, r: 0.74, v: 11 },
  miner: { hp: 2, sp: 4.2, cd: 1.6, shells: 1, bounce: 1, r: 0.78, v: 10 },
  heavy: { hp: 4, sp: 2.2, cd: 1.3, shells: 3, bounce: 1, r: 0.9, v: 11 },
  mortar: { hp: 2, sp: 1.8, cd: 3.4, shells: 1, bounce: 0, r: 0.82, v: 9 },
  split: { hp: 2, sp: 3, cd: 1.6, shells: 1, bounce: 1, r: 0.88, v: 10 },
  bit: { hp: 1, sp: 4.8, cd: 1.3, shells: 1, bounce: 0, r: 0.56, v: 10 },
  ghost: { hp: 1, sp: 3.6, cd: 1.9, shells: 2, bounce: 1, r: 0.78, v: 13 },
  medic: { hp: 2, sp: 3.4, cd: 3, shells: 1, bounce: 0, r: 0.8, v: 8 },
  siege: { hp: 26, sp: 1.5, cd: 2.6, shells: 3, bounce: 1, r: 1.5, v: 10 },
  hive: { hp: 26, sp: 2, cd: 1.6, shells: 6, bounce: 1, r: 1.5, v: 10 },
  boss: { hp: 26, sp: 2.4, cd: 1.5, shells: 14, bounce: 1, r: 1.5, v: 11 },
}
const RING_AT = 55
const SHOP = 16
const FALL = 1.5
const SR = 0.17
interface Brain { mx: number; mz: number; aim: number; fire: boolean; mine: boolean; cd: number; mineP: number; think: number; way: number; stuck: number; lx: number; lz: number; foe: string; inv: number; off: boolean; bot: boolean; spawn: number; seen: number; heal: number }
interface SX { v: number; b: number; own: string; team: number; life: number; safe: number }

export class TankSim implements GameHost<TankGame> {
  state: TankGame
  private ev = new EventLog()
  private r: Rng
  private br = new Map<string, Brain>()
  private sx = new Map<number, SX>()
  private grid: string[] = []
  private hpw = new Map<number, number>()
  private ids = 0
  private dropT = 6
  private field = new Int16Array(COLS * ROWS)
  private ringHurt = 0
  private order: MapId[]
  private ended = false
  private skill: number
  private first = 0
  private offers = new Map<string, Up[]>()
  private seq = 0
  private owed = 0
  private streak = new Map<string, number>()

  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    const mode = (ctx.options.mode ?? 'ffa') as Mode
    this.skill = { easy: 0, mid: 1, hard: 2 }[ctx.options.level ?? 'mid'] ?? 1
    this.order = shuffle(this.r, [...MAP_IDS])
    const teams = mode === 'ffa' ? ctx.players.length : mode === 'team' ? 2 : 1
    this.state = { mode, phase: 'ready', round: 0, bombs: [], ups: {}, wait: 0, need: mode === 'coop' ? STAGES.length : Number(ctx.options.wins) || 3, map: 'yard', t: 0, tanks: [], shells: [], mines: [], drops: [], gone: [], ring: 0, wins: Array(teams).fill(0), kills: Object.fromEntries(ctx.players.map((p) => [p.id, 0])), lives: 3, left: 0, note: '', ev: this.ev.list }
    for (const p of ctx.players) this.brain(p.id, p.bot)
    if (mode === 'coop') {
      const c = chapterOf(ctx.options)
      this.first = (c - 1) * PER
      this.state.round = this.state.wins[0] = this.first
      // Vào giữa chừng thì được chọn bù nâng cấp của các chương trước
      this.owed = (c - 1) * 3
    }
    if (this.owed) { this.state.map = STAGES[this.first].map; this.load(this.state.map); this.shop() } else this.start()
  }
  private up(id: string, k: Up) { return this.state.ups[id]?.[k] ?? 0 }
  private shop() {
    const s = this.state
    s.phase = 'shop'; s.t = 0; s.note = msg('Chọn nâng cấp trên điện thoại')
    s.shells = []; s.mines = []; s.drops = []; s.bombs = []
    this.seq++; this.owed--
    for (const p of this.ctx.players) this.offers.set(p.id, shuffle(this.r, UP_IDS.filter((k) => this.up(p.id, k) < UPS[k].max)).slice(0, 3))
    s.wait = this.offers.size
    this.ev.push('shop')
  }
  private choose(id: string, k: Up | undefined) {
    const o = this.offers.get(id)
    if (!o || (k && !o.includes(k))) return
    if (k) { const u = (this.state.ups[id] ??= {}); u[k] = (u[k] ?? 0) + 1; this.ctx.sound(id, 'item') }
    this.offers.delete(id)
    this.state.wait = this.offers.size
  }
  private brain(id: string, bot: boolean): Brain { const b = { mx: 0, mz: 0, aim: 0, fire: false, mine: false, cd: 0.6, mineP: this.br.get(id)?.mineP ?? 0, think: this.r() * 0.4, way: this.r() * 6, stuck: 0, lx: 0, lz: 0, foe: '', inv: 0, spawn: 5, seen: 0, heal: 0, off: this.br.get(id)?.off ?? false, bot }; this.br.set(id, b); return b }

  private start() {
    const s = this.state, co = s.mode === 'coop'
    s.round++
    const st = STAGES[(s.round - 1) % STAGES.length]
    s.map = co ? st.map : ((this.ctx.options.map ?? 'mix') === 'mix' ? this.order[(s.round - 1) % this.order.length] : this.ctx.options.map) as MapId
    this.load(s.map)
    Object.assign(s, { phase: 'ready', t: 0, tanks: [], shells: [], mines: [], drops: [], bombs: [], gone: [], ring: 0, note: msg(co ? 'Ải {0}' : 'Ván {0}', s.round) })
    this.sx.clear(); this.hpw.clear()
    this.dropT = 5; this.ringHurt = 0
    const at = (c: string): [number, number] => { for (let j = 0; j < ROWS; j++) { const i = this.grid[j].indexOf(c); if (i >= 0) return [cx(i), cz(j)] } return [0, 0] }
    // Đấu đơn và đội: hai bên xen kẽ; hợp sức: tất cả ở bên trái.
    const ffa = 'aDcBbCdA', L4 = 'abcd', R4 = 'DCBA', cnt = [0, 0]
    this.ctx.players.forEach((p, i) => {
      const team = s.mode === 'ffa' ? i : s.mode === 'team' ? p.team ?? i % 2 : 0
      let [x, z] = s.mode === 'ffa' ? at(ffa[i]) : at((team ? R4 : L4)[cnt[team] % 4])
      if (s.mode !== 'ffa' && cnt[team] >= 4) x += team ? -T : T
      if (s.mode !== 'ffa') cnt[team]++
      const t = this.add(p.id, 'hero', team, x, z, p.bot)
      if (co) { t.hp = t.max += this.up(p.id, 'armor'); t.mines += this.up(p.id, 'mine') * 2; t.sh = !!this.up(p.id, 'guard') }
    })
    if (co) {
      const n = this.ctx.players.length
      const spots: [number, number][] = []
      for (let j = 0; j < ROWS; j++) for (let i = 13; i < COLS; i++) if (/[.A-D]/.test(this.grid[j][i])) spots.push([cx(i), cz(j)])
      shuffle(this.r, spots)
      const used: [number, number][] = []
      for (const [k, c] of Object.entries(st.foes) as [Kind, number][]) for (let q = 0; q < (BOSSY.includes(k) ? c : Math.round(c * (0.75 + n * 0.25))); q++) {
        const sp = spots.find(([x, z]) => used.every(([a, b]) => Math.hypot(a - x, b - z) > 3) && (!BOSSY.includes(k) || !this.blocked(x, z, 1.6))) ?? spots[0]
        used.push(sp)
        const t = this.add('e' + ++this.ids, k, 9, sp[0], sp[1], true)
        if (BOSSY.includes(k)) t.hp = t.max = Math.round((16 + n * 6) * (1 + (s.round - 1) * 0.015))
      }
    }
    this.ev.push('round')
  }
  private load(m: MapId) { this.grid = MAPS[m] }
  private add(id: string, k: Kind, team: number, x: number, z: number, bot: boolean) {
    const h = x < 0 ? Math.PI / 2 : -Math.PI / 2
    const t: Tank = { id, k, team, x, z, h, t: h, hp: KIND[k].hp, max: KIND[k].hp, mv: 0, sh: false, b: '', bt: 0, mines: k === 'hero' ? 2 : k === 'miner' ? 3 : 0, inv: false }
    this.state.tanks.push(t)
    this.brain(id, bot).aim = h
    return t
  }
  private cell(i: number, j: number) { if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return '#'; const c = this.grid[j][i]; return c === 'o' && this.state.gone.includes(j * COLS + i) ? '.' : c }
  private wall(c: string, shell: boolean) { return c === '#' || c === 'o' || (!shell && c === '~') }
  private blocked(x: number, z: number, r: number) {
    if (Math.abs(x) > HX - r || Math.abs(z) > HZ - r) return true
    for (let j = cj(z - r); j <= cj(z + r); j++) for (let i = ci(x - r); i <= ci(x + r); i++) if (this.wall(this.cell(i, j), false)) { const dx = x - clamp(x, cx(i) - 1, cx(i) + 1), dz = z - clamp(z, cz(j) - 1, cz(j) + 1); if (dx * dx + dz * dz < r * r - 1e-6) return true }
    return false
  }
  private push(o: { x: number; z: number }, r: number) {
    o.x = clamp(o.x, -HX + r, HX - r); o.z = clamp(o.z, -HZ + r, HZ - r)
    for (let k = 0; k < 2; k++) for (let j = cj(o.z - r); j <= cj(o.z + r); j++) for (let i = ci(o.x - r); i <= ci(o.x + r); i++) {
      if (!this.wall(this.cell(i, j), false)) continue
      const px = clamp(o.x, cx(i) - 1, cx(i) + 1), pz = clamp(o.z, cz(j) - 1, cz(j) + 1)
      const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz)
      if (d >= r) continue
      if (d > 1e-6) { o.x += (dx / d) * (r - d); o.z += (dz / d) * (r - d) } else o.x += o.x < cx(i) ? -0.2 : 0.2
    }
  }

  input(id: string, d: any) {
    const b = this.br.get(id)
    if (!b || b.bot || !d) return
    if (this.state.phase === 'shop' && typeof d.u === 'string') { const [q, k] = d.u.split(':'); if (Number(q) === this.seq && k) this.choose(id, k as Up) }
    const n = (v: any) => clamp(Number(v) || 0, -1, 1)
    b.mx = n(d.mx); b.mz = n(d.my)
    const ax = n(d.ax), az = n(d.ay), l = Math.hypot(ax, az)
    if (l > 0.25) b.aim = Math.atan2(ax, az)
    b.fire = l > 0.7 || !!d.f
    const k = Number(d.n) || 0
    if (k > b.mineP) { if (b.mineP || k === 1) b.mine = true; b.mineP = k }
  }
  setOnline(id: string, on: boolean) { const b = this.br.get(id); if (b) b.off = !on }
  hud(id: string) {
    const s = this.state, t = s.tanks.find((x) => x.id === id)
    const team = t?.team ?? 0
    return { shop: s.phase === 'shop' ? { seq: this.seq, left: Math.ceil(SHOP - s.t), offers: (this.offers.get(id) ?? []).map((k) => ({ k, n: this.up(id, k) })) } : null, ups: s.ups[id] ?? {}, hp: t?.hp ?? 0, max: t?.max ?? KIND.hero.hp, mines: t?.mines ?? 0, b: t?.b ?? '', phase: s.phase, round: s.round, kills: s.kills[id] ?? 0, wins: s.wins[s.mode === 'coop' ? 0 : team] ?? 0, need: s.need, mode: s.mode, lives: s.lives, left: s.left }
  }
  snapshot(): TankGame {
    const s = this.state
    return { ...s, t: round(s.t), ring: round(s.ring), tanks: s.tanks.map((t) => ({ ...t, x: round(t.x), z: round(t.z), h: round(t.h, 1e3), t: round(t.t, 1e3), mv: round(t.mv), bt: round(t.bt, 10) })), bombs: s.bombs.map((q) => ({ ...q, x: round(q.x), z: round(q.z), t: round(q.t) })), shells: s.shells.map((q) => ({ ...q, x: round(q.x), z: round(q.z), h: round(q.h, 1e3) })), mines: s.mines.map((m) => ({ ...m, t: round(m.t, 10) })), ev: this.ev.list.slice(-26) }
  }

  step(dt: number) {
    const s = this.state
    s.t += dt
    if (s.phase === 'over') { if (s.t > 3.5 && !this.ended) { this.ended = true; this.finish() } return }
    if (s.phase === 'shop') {
      for (const p of this.ctx.players) { const b = this.br.get(p.id), o = this.offers.get(p.id); if (o && (s.t > SHOP || ((p.bot || b?.off) && s.t > 1.2))) this.choose(p.id, o.length ? pick(this.r, o) : undefined) }
      if (!this.offers.size && s.t > 1) { if (this.owed > 0) this.shop(); else this.start() }
      return
    }
    if (s.phase === 'ready') { if (s.t > 3) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('go') } return }
    if (s.phase === 'end' && s.t > 3) return this.next()
    for (const t of s.tanks) if (t.k === 'ghost' || t.k === 'medic' || t.k === 'hive') this.trick(t, dt)
    this.bfs()
    for (const t of s.tanks) {
      const b = this.br.get(t.id)!
      if (t.hp <= 0) continue
      if (s.phase === 'play' && (b.bot || b.off)) this.think(t, b, dt)
      const K = KIND[t.k], sp = K.sp * (t.b === 'speed' ? 1.5 : 1) * (1 + this.up(t.id, 'engine') * 0.14)
      const l = Math.min(1, Math.hypot(b.mx, b.mz))
      if (l > 0.12) {
        const want = Math.atan2(b.mx, b.mz)
        // Tăng chạy được cả hai chiều: quay đầu nào gần hơn.
        const d0 = wrapAngle(want - t.h), rev = Math.abs(d0) > Math.PI / 2, d = rev ? wrapAngle(d0 + Math.PI) : d0
        t.h = wrapAngle(t.h + clamp(d, -7 * dt, 7 * dt))
        const go = Math.max(0, Math.cos(d)) ** 2 * l * sp * (rev ? -1 : 1)
        t.mv = damp(t.mv, go, 10, dt)
      } else t.mv = damp(t.mv, 0, 14, dt)
      t.x += Math.sin(t.h) * t.mv * dt; t.z += Math.cos(t.h) * t.mv * dt
      this.push(t, K.r)
      t.t = wrapAngle(t.t + clamp(wrapAngle(b.aim - t.t), -11 * dt, 11 * dt))
      if (t.b && t.b !== 'mine' && (t.bt -= dt) <= 0) { t.b = ''; t.bt = 0 }
      b.inv = Math.max(0, b.inv - dt); t.inv = b.inv > 0
      b.cd -= dt
      if (s.phase !== 'play') continue
      if (b.fire && b.cd <= 0) this.shoot(t, b)
      if (b.mine) { b.mine = false; if (t.mines > 0) { t.mines--; s.mines.push({ id: ++this.ids, x: t.x, z: t.z, t: 9, own: t.id }); this.ev.push('lay', { x: t.x, z: t.z }) } }
      for (let i = s.drops.length - 1; i >= 0; i--) { const d = s.drops[i]; if (t.team !== 9 && Math.hypot(d.x - t.x, d.z - t.z) < K.r + 0.7) { s.drops.splice(i, 1); this.take(t, d.k) } }
    }
    // Hai xe không đi xuyên nhau
    for (let i = 0; i < s.tanks.length; i++) for (let j = i + 1; j < s.tanks.length; j++) {
      const a = s.tanks[i], c = s.tanks[j]
      if (a.hp <= 0 || c.hp <= 0) continue
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || 0.01, r = KIND[a.k].r + KIND[c.k].r
      if (d < r) { const p = (r - d) / 2; a.x -= (dx / d) * p; a.z -= (dz / d) * p; c.x += (dx / d) * p; c.z += (dz / d) * p; this.push(a, KIND[a.k].r); this.push(c, KIND[c.k].r) }
    }
    this.fly(dt)
    for (let i = s.mines.length - 1; i >= 0; i--) {
      const m = s.mines[i]
      m.t -= dt
      const own = s.tanks.find((t) => t.id === m.own)
      const near = m.t < 8 && s.tanks.some((t) => t.hp > 0 && t.id !== m.own && (s.mode === 'ffa' || t.team !== own?.team) && Math.hypot(t.x - m.x, t.z - m.z) < 1.9)
      if (near && m.t > 0.35) m.t = 0.35
      if (m.t <= 0) { s.mines.splice(i, 1); this.boom(m.x, m.z, 2.9 + this.up(m.own, 'mine') * 0.6, m.own, 2) }
    }
    for (let i = s.bombs.length - 1; i >= 0; i--) { const m = s.bombs[i]; if ((m.t -= dt) <= 0) { s.bombs.splice(i, 1); this.boom(m.x, m.z, 1.9, 'foe', 1) } }
    if (s.phase === 'play') {
      if ((this.dropT -= dt) <= 0) { this.dropT = 7 + this.r() * 4; if (s.drops.length < 3) this.drop() }
      if (s.mode !== 'coop' && s.t > RING_AT) {
        s.ring = Math.min(1, (s.t - RING_AT) / 40)
        const [rx, rz] = [HX - s.ring * (HX - 4), HZ - s.ring * (HZ - 4)]
        if ((this.ringHurt -= dt) <= 0) { this.ringHurt = 1.4; for (const t of s.tanks) if (t.hp > 0 && (Math.abs(t.x) > rx || Math.abs(t.z) > rz)) this.hurt(t, 1, '', true) }
      }
      this.check()
    }
  }
  /** Tài riêng: xe tàng hình ẩn hiện, xe thợ hồi máu cho bạn, tổ ong đẻ xe con. */
  private trick(t: Tank, dt: number) {
    const s = this.state, b = this.br.get(t.id)!
    if (t.hp <= 0) return
    if (t.k === 'ghost') { b.seen = Math.max(0, b.seen - dt); t.hid = b.seen <= 0 && !s.tanks.some((o) => o.hp > 0 && o.team === 0 && Math.hypot(o.x - t.x, o.z - t.z) < 4.5) }
    if (s.phase !== 'play') return
    if (t.k === 'medic' && (b.heal -= dt) <= 0) {
      const o = s.tanks.find((q) => q !== t && q.team === 9 && q.hp > 0 && q.hp < q.max && Math.hypot(q.x - t.x, q.z - t.z) < 9)
      b.heal = o ? 2.4 : 0.4
      if (o) { o.hp++; this.ev.push('mend', { x: round(o.x), z: round(o.z), a: t.id }) }
    }
    if (t.k === 'hive' && (b.spawn -= dt) <= 0) {
      b.spawn = 6.5
      if (s.tanks.filter((q) => q.k === 'bit' && q.hp > 0).length < 4 + this.ctx.players.length) for (const a of [-1, 1]) { const q = this.add('e' + ++this.ids, 'bit', 9, t.x + a * 1.9, t.z, true); this.push(q, KIND.bit.r) }
      this.ev.push('hatch', { x: round(t.x), z: round(t.z) })
    }
  }
  private take(t: Tank, k: Buff) {
    if (k === 'heal') t.hp = Math.min(t.max, t.hp + 1)
    else if (k === 'shield') t.sh = true
    else if (k === 'mine') t.mines = Math.min(5, t.mines + 2)
    else { t.b = k; t.bt = k === 'rocket' ? 12 : 9 }
    this.ev.push('take', { x: t.x, z: t.z, a: t.id, b: k })
    this.ctx.sound(t.id, 'item')
  }
  private drop() {
    const f: [number, number][] = []
    for (let j = 0; j < ROWS; j++) for (let i = 2; i < COLS - 2; i++) if (this.cell(i, j) === '.' && (this.state.mode !== 'coop' || i < 14) && this.field[j * COLS + i] > 2) f.push([cx(i), cz(j)])
    if (!f.length) return
    const [x, z] = pick(this.r, f)
    this.state.drops.push({ id: ++this.ids, k: pick(this.r, ['tri', 'rico', 'rocket', 'shield', 'speed', 'mine', 'heal'] as const), x, z })
  }
  private shoot(t: Tank, b: Brain) {
    const s = this.state, B = KIND[t.k], u = (k: Up) => this.up(t.id, k)
    const K = { ...B, cd: B.cd * (1 - u('load') * 0.18), shells: B.shells + u('shell'), v: B.v * (1 + u('shell') * 0.12), bounce: B.bounce + u('bounce') }
    if (t.k === 'mortar' || t.k === 'siege') {
      // Cối bắn cầu vồng qua tường, vòng đỏ báo trước chỗ rơi
      const foe = s.tanks.find((o) => o.id === b.foe && o.hp > 0)
      if (foe) {
        b.cd = K.cd * [1.3, 1, 0.8][this.skill]
        for (let i = 0; i < (t.k === 'siege' ? 4 : 1); i++) { const a = this.r() * 6.283, d = i ? 2 + this.r() * 2.5 : 0; s.bombs.push({ id: ++this.ids, x: clamp(foe.x + Math.sin(foe.h) * foe.mv * 0.6 + Math.sin(a) * d, 1 - HX, HX - 1), z: clamp(foe.z + Math.cos(foe.h) * foe.mv * 0.6 + Math.cos(a) * d, 1 - HZ, HZ - 1), t: FALL + i * 0.15, sx: t.x, sz: t.z }) }
        this.ev.push('lob', { x: round(t.x), z: round(t.z) })
      }
      if (t.k === 'mortar') return
    }
    const mine = s.shells.filter((q) => this.sx.get(q.id)!.own === t.id).length
    const k: Shell['k'] = t.b === 'rocket' ? 'rocket' : t.b === 'rico' || t.k === 'sniper' ? 'rico' : 'n'
    const angs = t.k === 'boss' ? [-0.5, -0.25, 0, 0.25, 0.5] : t.k === 'hive' ? [-0.18, 0.18] : t.b === 'tri' ? [-0.2, 0, 0.2] : [0]
    if (mine + (t.b === 'tri' ? 0 : angs.length) > K.shells + (t.b === 'tri' ? 5 : 0)) return
    const m = K.r + 0.35, mx = t.x + Math.sin(t.t) * m, mz = t.z + Math.cos(t.t) * m
    if (this.wall(this.cell(ci(mx), cj(mz)), true) || Math.abs(mx) > HX || Math.abs(mz) > HZ) return
    b.cd = K.cd * (k === 'rocket' ? 2 : 1)
    b.seen = 1.4
    for (const a of angs) {
      const id = ++this.ids
      s.shells.push({ id, x: mx, z: mz, h: t.t + a, k })
      this.sx.set(id, { v: k === 'rocket' ? 15 : K.v * (k === 'rico' && t.k === 'hero' ? 1.2 : 1), b: k === 'rocket' ? 0 : k === 'rico' && t.k === 'hero' ? 4 + u('bounce') : K.bounce, own: t.id, team: t.team, life: 6, safe: 0.12 })
    }
    this.ev.push('fire', { x: round(mx), z: round(mz), a: round(t.t, 1e3), b: k })
    if (!b.bot) this.ctx.vibrate(t.id, 25)
  }
  private fly(dt: number) {
    const s = this.state
    for (let i = s.shells.length - 1; i >= 0; i--) {
      const q = s.shells[i], x = this.sx.get(q.id)!
      x.life -= dt; x.safe -= dt
      let dead = x.life <= 0
      for (let sub = 0; sub < 2 && !dead; sub++) {
        const st = (x.v * dt) / 2
        let vx = Math.sin(q.h) * st, vz = Math.cos(q.h) * st
        const hit = (nx: number, nz: number) => {
          if (Math.abs(nx) > HX - SR || Math.abs(nz) > HZ - SR) return -2
          const c = cj(nz) * COLS + ci(nx)
          return this.wall(this.cell(ci(nx), cj(nz)), true) ? c : -1
        }
        const hx = hit(q.x + vx, q.z), hz = hit(q.x, q.z + vz), hb = hit(q.x + vx, q.z + vz)
        if (hx !== -1 || hz !== -1 || hb !== -1) {
          const w = hx >= 0 ? hx : hz >= 0 ? hz : hb
          if (w >= 0 && this.grid[Math.floor(w / COLS)][w % COLS] === 'o') this.crack(w, q.k === 'rocket' ? 3 : 1)
          if (q.k === 'rocket') { this.boom(q.x, q.z, 2.3, x.own, 1); dead = true; break }
          if (x.b-- <= 0) { this.ev.push('puff', { x: round(q.x), z: round(q.z) }); dead = true; break }
          if (hx !== -1) vx = -vx
          if (hz !== -1) vz = -vz
          if (hx === -1 && hz === -1) { vx = -vx; vz = -vz }
          q.h = Math.atan2(vx, vz); x.safe = 0
          this.ev.push('ping', { x: round(q.x), z: round(q.z) })
        }
        q.x += vx; q.z += vz
        for (const t of s.tanks) {
          if (t.hp <= 0 || (x.safe > 0 && t.id === x.own) || Math.hypot(t.x - q.x, t.z - q.z) > KIND[t.k].r + SR) continue
          dead = true
          // Đạn đồng đội chạm vào thì chỉ tắt, không gây hại; đạn dội trúng mình thì vẫn đau.
          if (q.k === 'rocket') this.boom(q.x, q.z, 2.3, x.own, 1)
          else if (t.id === x.own || s.mode === 'ffa' || t.team !== x.team) this.hurt(t, 1, x.own)
          else this.ev.push('puff', { x: round(q.x), z: round(q.z) })
          break
        }
        for (let m = s.mines.length - 1; m >= 0 && !dead; m--) if (Math.hypot(s.mines[m].x - q.x, s.mines[m].z - q.z) < 0.6) { s.mines[m].t = 0; dead = true }
        for (const o of s.shells) if (!dead && o !== q && Math.hypot(o.x - q.x, o.z - q.z) < SR * 2.2 && this.sx.get(o.id)!.own !== x.own) { dead = true; this.sx.get(o.id)!.life = 0; this.ev.push('puff', { x: round(q.x), z: round(q.z) }) }
      }
      if (dead) { this.sx.delete(q.id); const k = s.shells.indexOf(q); if (k >= 0) s.shells.splice(k, 1) }
    }
  }
  private crack(w: number, n: number) {
    const h = (this.hpw.get(w) ?? 3) - n
    this.hpw.set(w, h)
    const x = cx(w % COLS), z = cz(Math.floor(w / COLS))
    if (h <= 0 && !this.state.gone.includes(w)) { this.state.gone.push(w); this.ev.push('break', { x, z, a: w }) } else this.ev.push('crack', { x, z, a: w })
  }
  private boom(x: number, z: number, r: number, own: string, dmg: number) {
    const s = this.state, ot = s.tanks.find((t) => t.id === own)
    this.ev.push('boom', { x: round(x), z: round(z), a: r })
    for (const t of s.tanks) if (t.hp > 0 && Math.hypot(t.x - x, t.z - z) < r + KIND[t.k].r * 0.5 && (t.id === own || s.mode === 'ffa' || t.team !== (own === 'foe' ? 9 : ot?.team))) this.hurt(t, dmg, own)
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (this.cell(i, j) === 'o' && Math.hypot(cx(i) - x, cz(j) - z) < r + 0.6) this.crack(j * COLS + i, 3)
    for (const m of s.mines) if (m.t > 0.12 && Math.hypot(m.x - x, m.z - z) < r) m.t = 0.12
  }
  private hurt(t: Tank, n: number, by: string, raw = false) {
    const b = this.br.get(t.id)!
    if (b.inv > 0 && !raw) return
    if (t.sh && !raw) { t.sh = false; b.inv = 0.4; this.ev.push('block', { x: t.x, z: t.z }); return }
    t.hp -= n
    b.inv = t.k === 'hero' ? 0.9 : 0.05
    this.ctx.vibrate(t.id, t.hp > 0 ? 120 : [200, 60, 300])
    if (t.hp > 0) { this.ev.push('hit', { x: t.x, z: t.z, a: t.id }); return }
    t.hp = 0
    this.ev.push('die', { x: round(t.x), z: round(t.z), a: t.id, b: by })
    if (by && by !== t.id && by in this.state.kills) {
      this.state.kills[by]++
      const f = this.up(by, 'fix'), n = (this.streak.get(by) ?? 0) + 1, o = this.state.tanks.find((q) => q.id === by)
      this.streak.set(by, n)
      if (f && n % (4 - f) === 0 && o && o.hp > 0) o.hp = Math.min(o.max, o.hp + 1)
    }
    if (t.k === 'split') for (const a of [-1, 1]) { const q = this.add('e' + ++this.ids, 'bit', 9, t.x + Math.cos(t.h) * a * 0.7, t.z - Math.sin(t.h) * a * 0.7, true); this.push(q, KIND.bit.r); this.br.get(q.id)!.inv = 0.4 }
  }
  private check() {
    const s = this.state, live = s.tanks.filter((t) => t.hp > 0)
    s.left = live.filter((t) => t.team === 9).length
    if (s.mode === 'coop') {
      s.left = s.tanks.filter((t) => t.hp > 0 && t.team === 9).length
      if (!live.some((t) => t.team === 0)) { s.lives--; this.close(msg(s.lives > 0 ? 'Cả đội gục, làm lại ải này' : 'Hết lượt'), false) }
      else if (!s.left) {
        s.wins[0]++
        const c = s.round / PER
        // Hết chương: lưu sao theo số lượt còn lại, mở chương sau, thêm một lượt
        if (Number.isInteger(c)) { this.ctx.setSave('c' + c, Math.min(3, s.lives), 'max'); if (c < CHAPTERS.length) s.lives = Math.min(4, s.lives + 1) }
        this.close(Number.isInteger(c) ? msg('Xong chương {0}!', msg(CHAPTERS[c - 1])) : msg('Qua ải {0}!', s.round), true)
      }
      return
    }
    const teams = [...new Set(live.map((t) => t.team))]
    if (teams.length > 1) return
    if (!teams.length) return this.close(msg('Hoà ván này'), false)
    s.wins[teams[0]]++
    const n = this.ctx.players.filter((p, i) => (s.mode === 'ffa' ? i : p.team ?? i % 2) === teams[0]).map((p) => p.name)
    this.close(msg('{0} thắng ván này', s.mode === 'team' ? msg(teams[0] ? 'Đội Xanh' : 'Đội Đỏ') : n[0]), true)
  }
  private close(note: Text, ok: boolean) { const s = this.state; s.phase = 'end'; s.t = 0; s.note = note; this.ev.push(ok ? 'win' : 'fail') }
  private next() {
    const s = this.state
    if (s.mode === 'coop') {
      if (s.lives <= 0 || s.wins[0] >= s.need) { s.phase = 'over'; s.t = 0; return }
      const won = s.wins[0] === s.round
      s.round = s.wins[0]
      if (won && s.round % 2 === 0) { this.owed = 1; return this.shop() }
      return this.start()
    }
    if (Math.max(...s.wins) >= s.need) { s.phase = 'over'; s.t = 0; return }
    this.start()
  }
  private finish() {
    const s = this.state, P = this.ctx.players
    const team = (i: number) => (s.mode === 'ffa' ? i : s.mode === 'team' ? P[i].team ?? i % 2 : 0)
    const best = Math.max(...s.wins), key = (i: number) => s.wins[team(i)] * 1000 + s.kills[P[i].id]
    const ids = P.map((_, i) => i).sort((a, b) => key(b) - key(a))
    const w = P[ids[0]]
    const at = Math.min(CHAPTERS.length, Math.floor(s.wins[0] / PER) + 1)
    this.ctx.end({
      ...(s.mode === 'coop' && best < s.need && { next: { chap: String(at) }, nextText: at > chapterOf(this.ctx.options) ? 'Chơi tiếp chương này' : 'Thử lại' }),
      title: s.mode === 'coop' ? (best >= s.need ? msg('Phá đảo cả {0} ải!', s.need) : msg('Dừng ở ải {0}', best + 1)) : s.mode === 'team' ? msg('{0} thắng!', msg(s.wins[1] > s.wins[0] ? 'Đội Xanh' : 'Đội Đỏ')) : msg('{0} thắng!', w.name),
      rows: ids.map((i) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: s.mode === 'coop' ? 1 + ids.filter((q) => s.kills[P[q].id] > s.kills[P[i].id]).length : s.mode === 'team' ? (s.wins[team(i)] === best ? 1 : 2) : 1 + ids.filter((q) => key(q) > key(i)).length, detail: s.mode === 'coop' ? msg('hạ {0} xe', s.kills[P[i].id]) : msg('{0} ván, hạ {1} xe', s.wins[team(i)], s.kills[P[i].id]) })),
    })
  }

  // ---- Máy ----
  private bfsT = 0
  /** Khoảng cách theo ô tới xe gần nhất của từng phe; tính lại vài lần mỗi giây. */
  private maps = new Map<number, Int16Array>()
  private bfs() {
    if (this.bfsT-- > 0) return
    this.bfsT = 14
    const teams = new Set(this.state.tanks.map((t) => t.team)), q = new Int32Array(COLS * ROWS)
    const run = (from: Tank[], out: Int16Array) => {
      out.fill(999)
      let h = 0, n = 0
      for (const t of from) { const c = cj(t.z) * COLS + ci(t.x); if (out[c]) { out[c] = 0; q[n++] = c } }
      while (h < n) { const c = q[h++], i = c % COLS, j = (c - i) / COLS; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = b * COLS + a; if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !this.wall(this.cell(a, b), false) && out[k] > out[c] + 1) { out[k] = out[c] + 1; q[n++] = k } } }
    }
    run(this.state.tanks.filter((t) => t.hp > 0), this.field)
    for (const m of teams) { let f = this.maps.get(m); if (!f) this.maps.set(m, (f = new Int16Array(COLS * ROWS))); run(this.state.tanks.filter((t) => t.hp > 0 && t.team !== m), f) }
  }
  /** Bắn thử một tia có dội tường, trả về xe đầu tiên trúng. */
  private trace(t: Tank, a: number, bounce: number, max = 34) {
    let x = t.x + Math.sin(a) * KIND[t.k].r, z = t.z + Math.cos(a) * KIND[t.k].r, vx = Math.sin(a) * 0.3, vz = Math.cos(a) * 0.3
    const W = (X: number, Z: number) => Math.abs(X) > HX - SR || Math.abs(Z) > HZ - SR || this.wall(this.cell(ci(X), cj(Z)), true)
    for (let d = 0; d < max; d += 0.3) {
      const hx = W(x + vx, z), hz = W(x, z + vz)
      if (hx || hz || W(x + vx, z + vz)) { if (bounce-- <= 0) return null; if (hx) vx = -vx; if (hz) vz = -vz; if (!hx && !hz) { vx = -vx; vz = -vz } }
      x += vx; z += vz
      for (const o of this.state.tanks) if (o.hp > 0 && (d > 1.2 || o !== t) && Math.hypot(o.x - x, o.z - z) < KIND[o.k].r * 0.85) return { o, d }
    }
    return null
  }
  private think(t: Tank, b: Brain, dt: number) {
    const s = this.state, foe = t.team === 9 || s.mode !== 'coop' ? this.skill : 2, K = KIND[t.k]
    const foes = s.tanks.filter((o) => o.hp > 0 && o.team !== t.team)
    if (!foes.length) { b.fire = false; b.mx = b.mz = 0; return }
    b.think -= dt; b.way += dt
    if (b.think <= 0) {
      b.think = 0.2 + this.r() * 0.15
      const near = foes.reduce((a, c) => (Math.hypot(c.x - t.x, c.z - t.z) < Math.hypot(a.x - t.x, a.z - t.z) ? c : a))
      b.foe = near.id
      const d = Math.hypot(near.x - t.x, near.z - t.z), fv = K.v * (t.b === 'rico' ? 1.2 : 1)
      const lead = foe * 0.5 * (d / fv), nb = near.mv
      const direct = Math.atan2(near.x + Math.sin(near.h) * nb * lead - t.x, near.z + Math.cos(near.h) * nb * lead - t.z)
      const err = [0.17, 0.07, 0.025][foe]
      let best: number | null = null
      const ok = (a: number, bo: number) => { const h = this.trace(t, a, bo); return h && h.o.team !== t.team ? h.d : 0 }
      if (ok(direct, 0)) best = direct
      else if (foe > 0 || t.k === 'sniper') { let bd = 99; const n = t.k === 'sniper' ? 40 : 18; for (let i = 0; i < n; i++) { const a = this.r() * 6.283, q = ok(a, K.bounce); if (q && q < bd) { bd = q; best = a } } }
      b.fire = false
      if (best !== null) { b.aim = best + (this.r() - 0.5) * 2 * err; b.fire = d < 26 && this.r() < [0.35, 0.65, 0.95][foe] } else b.aim = Math.atan2(near.x - t.x, near.z - t.z)
      if (t.k === 'mortar' || t.k === 'siege') { b.fire = d < 30; if (t.k === 'mortar') b.aim = Math.atan2(near.x - t.x, near.z - t.z) }
      // Đường đi
      const f = this.maps.get(t.team)!, i = ci(t.x), j = cj(t.z), here = f[j * COLS + i]
      let mx = 0, mz = 0
      const keep = t.k === 'sniper' ? 9 : t.k === 'rush' || t.k === 'bit' ? 0 : t.k === 'mortar' || t.k === 'siege' ? 10 : t.k === 'medic' ? 8 : BOSSY.includes(t.k) ? 3 : 4
      const drop = t.team !== 9 ? s.drops.find((q) => Math.hypot(q.x - t.x, q.z - t.z) < 9 && this.clear(t, q)) : undefined
      if (drop) { mx = drop.x - t.x; mz = drop.z - t.z }
      else if (here > keep || best === null) {
        let v = here
        for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && c >= 0 && a < COLS && c < ROWS && f[c * COLS + a] < v) { v = f[c * COLS + a]; mx = cx(a) - t.x; mz = cz(c) - t.z }
        if (here >= 900) { const w = Math.atan2(near.x - t.x, near.z - t.z); b.aim = w; b.fire = true }
      } else { const a = Math.atan2(near.x - t.x, near.z - t.z) + Math.PI / 2 * (Math.sin(b.way * 0.8 + t.x) > 0 ? 1 : -1); mx = Math.sin(a); mz = Math.cos(a); if (this.blocked(t.x + mx * 1.3, t.z + mz * 1.3, K.r)) { mx = -mx; mz = -mz } }
      if (s.ring > 0 && (Math.abs(t.x) > (HX - s.ring * (HX - 4)) - 2.5 || Math.abs(t.z) > (HZ - s.ring * (HZ - 4)) - 2)) { mx = -t.x; mz = -t.z }
      // Né đạn và mìn
      if (foe > 0) for (const q of s.shells) {
        const x = this.sx.get(q.id)!; if (x.team === t.team && s.mode !== 'ffa') continue
        const dx = t.x - q.x, dz = t.z - q.z, al = dx * Math.sin(q.h) + dz * Math.cos(q.h), off = dx * Math.cos(q.h) - dz * Math.sin(q.h)
        if (al > 0 && al < 8 && Math.abs(off) < K.r + 0.5 && this.r() < [0, 0.55, 0.95][foe]) { const sgn = off >= 0 ? 1 : -1; mx = Math.cos(q.h) * sgn; mz = -Math.sin(q.h) * sgn; if (this.blocked(t.x + mx, t.z + mz, K.r)) { mx = -mx; mz = -mz } break }
      }
      if (t.team === 0) for (const m of s.bombs) if (Math.hypot(m.x - t.x, m.z - t.z) < 2.6 && this.r() < 0.8) { mx = t.x - m.x || 1; mz = t.z - m.z }
      for (const m of s.mines) if (Math.hypot(m.x - t.x, m.z - t.z) < 3.4) { mx = t.x - m.x || 1; mz = t.z - m.z }
      const l = Math.hypot(mx, mz) || 1
      b.mx = mx / l; b.mz = mz / l
      b.stuck = Math.hypot(t.x - b.lx, t.z - b.lz) < 0.05 && (mx || mz) ? b.stuck + 1 : 0
      b.lx = t.x; b.lz = t.z
      if (b.stuck > 3) { const a = this.r() * 6.28; b.mx = Math.sin(a); b.mz = Math.cos(a); b.think = 0.5; b.stuck = 0 }
      if (t.mines > 0 && d < 5 && this.r() < (t.k === 'miner' ? 0.12 : 0.025)) b.mine = true
    }
  }
  private clear(a: { x: number; z: number }, o: { x: number; z: number }) { const d = Math.hypot(o.x - a.x, o.z - a.z), n = Math.ceil(d / 0.5); for (let i = 1; i < n; i++) if (this.blocked(a.x + ((o.x - a.x) * i) / n, a.z + ((o.z - a.z) * i) / n, 0.7)) return false; return true }
}
