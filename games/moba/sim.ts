import { clamp, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { Bot } from './bot'
import { arenaOf, ATK_UP, BAG, HEROES, HP_UP, ITEMS, MAXLV, POW_UP, sizeOf, skillDmg, TEAM_NAME, xpNeed, type Arena } from './data'

const { hypot, atan2, cos, sin, abs, min, max, floor, PI } = Math
/** h tướng, m lính rơm, t chòi, c trống đồng, j thú rừng (sub 0 lợn, 1 cua, 2 thuồng luồng). */
export interface Unit { id: number; kind: 'h' | 'm' | 't' | 'c' | 'j'; sub: number; t: number; x: number; y: number; r: number; hp: number; mhp: number; atk: number; arm: number; range: number; as: number; spd: number; a: number; cd: number; stun: number; slow: number; slowT: number; sh: number; shT: number; tgt: Unit | null; look: number; dead: boolean; /** Đang ra đòn, để vẽ. */ hitT: number; lane: number; step: number; hx: number; hy: number; heat: number; mv: number }
export interface Hero extends Unit { p: number; pid: string; name: string; h: number; lv: number; xp: number; gold: number; earn: number; sk: [number, number, number]; pts: number; ptT: number; cds: [number, number, number]; items: number[]; ac: number; at: number; inv: number; rage: number; haste: number; hasteK: number; asT: number; asK: number; dmgT: number; bon: number; arT: number; dash: { vx: number; vy: number; t: number; k: number; hit: Set<number> } | null; seq: { k: number; n: number; t: number; tgt: Hero | null; a: number } | null; safe: number; rec: number; respawn: number; k: number; d: number; as2: number; by: Map<number, number>; aura: number; ward: number; heal: number; hurt: number; red: number; blue: number; seen: number; bush: number; spree: number; lead: number }
interface Shot { id: number; k: number; x: number; y: number; vx: number; vy: number; v: number; tgt: Unit | null; life: number; r: number; dmg: number; src: Unit; pierce: boolean; hit: Set<number>; sk: number }
interface Zone { id: number; k: number; x: number; y: number; r: number; t: number; T: number; src: Hero; rank: number; tick: number; /** Mã chiêu cho các vùng nổ chung. */ c: number }
export interface In { mx: number; my: number; f: boolean; s: [number, number, number][]; r: [number, number]; b: [number, number]; k: number; e: number; p: number; ok: boolean }
export const blank = (): In => ({ mx: 0, my: 0, f: false, s: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r: [0, 0], b: [0, 0], k: 0, e: 0, p: -1, ok: false })
export interface HV { id: number; h: number; t: number; x: number; y: number; a: number; v: number; hp: number; mh: number; sh: number; lv: number; ac: number; at: number; /** 1 choáng, 2 chậm, 4 tàng hình, 8 hoá to, 16 về làng, 32 cờ, 64 trong bụi, 128 địch thấy, 256 tre lành, 512 giáp đồng, 1024 bùa lửa, 2048 bùa cua */ f: number; rs: number; k: number; d: number; s: number; g: number; i: number[] }
export interface MobaGame { ph: 'pick' | 'play' | 'over'; t: number; left: number; h: HV[]; /** Lính: id, loại + phe×3, x, y, %máu, góc. */ m: number[]; /** Thú: id, loại, x, y, %máu, góc. */ j: number[]; /** Chòi và trống: %máu từng cái, xếp cố định. */ s: number[]; /** Đạn: id, loại, x, y, góc. */ p: number[]; /** Vùng: id, loại, x, y, bán kính, tiến độ, phe. */ z: number[]; ks: [number, number]; g: [number, number]; ev: GameEvent[]; boss: number; note: Text; win: number; sud: number; pk: number[][] }
export const STRIDE = { m: 6, j: 6, p: 5, z: 7 }
const turn = (a: number, b: number) => ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, R1 = (v: number) => Math.round(v * 10) / 10, R2 = (v: number) => Math.round(v * 100) / 100
/** Tên máy tự lấp được dịch, tên người chơi giữ nguyên. */
const nm = (h: Hero): Text => (h.pid ? h.name : msg(h.name))
const NPC = ['Còi', 'Sún', 'Bi', 'Tẹt', 'Ròm', 'Cu Tỏi', 'Mập', 'Xoăn']
export const PICK = 30, SHOTS = { arrow: 0, fire: 1, bolt: 2, pebble: 3, marble: 4, hook: 5, wisp: 6, straw: 7, core: 8, leaf: 9, water: 10, mouse: 11, egg: 12 }
const BASIC = [0, SHOTS.leaf, SHOTS.wisp, SHOTS.pebble, 0, 0, SHOTS.water, 0, SHOTS.pebble, 0, 0, SHOTS.egg]

export class MobaSim implements GameHost<MobaGame> {
  A: Arena; r: Rng; phase: MobaGame['ph'] = 'pick'; clock = 0; pickT = 0; heroes: Hero[] = []; units: Unit[] = []; towers: Unit[] = []; cores: Unit[] = []; shots: Shot[] = []; zones: Zone[] = []; camps: { x: number; y: number; k: number; u: Unit | null; t: number }[] = []; kills: [number, number] = [0, 0]; win = -1; buffT = [0, 0]; skill: number
  private inp = new Map<string, In>(); private old = new Map<string, { s: number[]; r: number; b: number; k: number; e: number }>(); private off = new Set<string>(); private bots: Bot[]; private ids = 100; private ev: (GameEvent & { at: number })[] = []; private evN = 0; private wave = 0; private waveT = 6; private overT = 0; private ended = false; private note: Text = ''; private noteT = 0; private pack: MobaGame | null = null; private picks: { h: number; ok: boolean; t: number }[] = []; private first = false; private told = 0
  constructor(public ctx: HostCtx) {
    const o = ctx.options, n = sizeOf(o); this.A = arenaOf(o); this.r = rng(ctx.seed); this.skill = { easy: 0.1, mid: 0.5, hard: 1 }[o.level] ?? 0.5
    for (const p of ctx.players) { this.inp.set(p.id, blank()); this.old.set(p.id, { s: [0, 0, 0], r: 0, b: 0, k: 0, e: 0 }); if (!p.online) this.off.add(p.id) }
    // Chia phe: chung làng thì người một bên, máy lấp bên kia trước
    const T: typeof ctx.players[] = [[], []]; if (o.side === 'one') { for (const p of ctx.players) if (!p.bot && T[0].length < n) T[0].push(p); for (const p of ctx.players) if (p.bot) (T[1].length < n ? T[1] : T[0]).push(p) } else { const hs = [...ctx.players.filter((p) => !p.bot), ...ctx.players.filter((p) => p.bot)]; hs.forEach((p, i) => { const t = p.team ?? i % 2; T[T[t].length < n ? t : 1 - t].push(p) }) }
    let q = 0; for (const t of [0, 1]) for (let i = 0; i < n; i++) { const p = T[t][i]; this.heroes.push(this.mkHero(p?.id ?? '', p?.name ?? NPC[q++ % 8], t)) }
    this.picks = this.heroes.map((_, i) => ({ h: -1, ok: false, t: 1.5 + (i % n) * 1.3 + this.r() })); this.bots = this.heroes.map((h) => new Bot(this, h))
    const A = this.A; for (const t of [0, 1]) { const q = t ? -1 : 1; A.tw.forEach((l, lane) => l.forEach((s, step) => { const u = this.mk('t', step, t, s.x * q, s.y, 1.5, 3000 + step * 900, 125 + step * 25, 8.2, 0.85); u.lane = lane; u.step = step; this.towers.push(u) })); const c = this.mk('c', 0, t, -A.core * q, 0, 3, 5200, 150, 8.5, 1); this.cores.push(c) }
    this.camps = [...A.camps.map((c) => ({ ...c, u: null as Unit | null, t: 28 })), ...(A.boss ? [{ ...A.boss, k: 2, u: null as Unit | null, t: 130 }] : [])]
  }
  private mk(kind: Unit['kind'], sub: number, t: number, x: number, y: number, r: number, hp: number, atk: number, range: number, as: number, spd = 0): Unit { const u: Unit = { id: this.ids++, kind, sub, t, x, y, r, hp, mhp: hp, atk, arm: 0, range, as, spd, a: t ? PI : 0, cd: 0, stun: 0, slow: 0, slowT: 0, sh: 0, shT: 0, tgt: null, look: 0, dead: false, hitT: 9, lane: 0, step: 0, hx: x, hy: y, heat: 0, mv: 0 }; this.units.push(u); return u }
  private mkHero(pid: string, name: string, t: number): Hero { const u = this.mk('h', 0, t, 0, 0, 0.55, 1, 1, 2, 1, 6); this.units.pop(); return Object.assign(u, { p: this.heroes.length, pid, name, h: -1, lv: 1, xp: 0, gold: 350, earn: 0, sk: [0, 0, 0] as [number, number, number], pts: 1, ptT: 0, cds: [0, 0, 0] as [number, number, number], items: [], ac: 0, at: 9, inv: 0, rage: 0, haste: 0, hasteK: 0, asT: 0, asK: 0, dmgT: 0, bon: 0, arT: 0, dash: null, seq: null, safe: 0, rec: 0, respawn: 0, k: 0, d: 0, as2: 0, by: new Map<number, number>(), aura: 0, ward: 0, heal: 0, hurt: 99, red: 0, blue: 0, seen: 0, bush: -1, spree: 0, lead: 0 }) }
  push(k: string, e: Omit<GameEvent, 'i' | 'k'> = {}) { this.ev.push({ i: ++this.evN, k, ...e, at: this.tick }); if (this.ev.length > 40) this.ev.shift() }
  private tick = 0
  auto(h: Hero) { return !h.pid || this.off.has(h.pid) || !!this.ctx.players.find((p) => p.id === h.pid)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()) }
  input(id: string, d: any) {
    const q = this.inp.get(id); if (!q || !d || typeof d !== 'object') return; const f = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), n = (v: any) => (Number.isInteger(v) && v >= 0 ? v : 0)
    q.mx = f(d.mx); q.my = f(d.my); q.f = !!d.f; for (const i of [0, 1, 2]) { const s = d.s?.[i]; q.s[i] = [n(s?.[0]), f(s?.[1]), f(s?.[2])] } q.r = [n(d.r?.[0]), n(d.r?.[1])]; q.b = [n(d.b?.[0]), n(d.b?.[1])]; q.k = n(d.k); q.e = n(d.e); q.p = Number.isInteger(d.p) && d.p >= 0 && d.p < HEROES.length ? d.p : -1; q.ok = !!d.ok
  }

  // ---- Chọn tướng
  private taken(i: number, h: number) { const t = this.heroes[i].t; return this.picks.some((p, k) => k !== i && this.heroes[k].t === t && p.h === h) }
  private botPick(i: number) { const t = this.heroes[i].t, have = this.picks.filter((p, k) => p.h >= 0 && k !== i && this.heroes[k].t === t).map((p) => HEROES[p.h].kind), free = HEROES.map((_, h) => h).filter((h) => !this.taken(i, h)), fresh = free.filter((h) => !have.includes(HEROES[h].kind)); const L = fresh.length ? fresh : free; return L[floor(this.r() * L.length)] }
  private picking(dt: number) {
    this.pickT += dt; const hum = this.heroes.map((h) => !this.auto(h)), any = hum.some(Boolean); let all = true
    this.heroes.forEach((h, i) => { const p = this.picks[i]; if (hum[i]) { const q = this.inp.get(h.pid)!; if (!p.ok && q.p >= 0 && q.p !== p.h && !this.taken(i, q.p)) { p.h = q.p; this.push('pick') } if (q.ok && p.h >= 0 && p.h === q.p) p.ok = true; if (!p.ok) all = false } else if (!p.ok) { if (this.pickT > (any ? p.t : 0)) { p.h = p.h >= 0 ? p.h : this.botPick(i); p.ok = true } else all = false } })
    if (all || this.pickT > PICK) { this.heroes.forEach((_, i) => { if (this.picks[i].h < 0) this.picks[i].h = this.botPick(i) }); this.begin() }
  }
  private begin() {
    this.phase = 'play'; this.heroes.forEach((h, i) => { h.h = this.picks[i].h; h.lead = i; this.units.push(h); this.stats(h); h.hp = h.mhp; this.home(h) }); this.say(msg('Phá trống đồng của làng kia để thắng'), 4); this.push('start')
  }
  private say(t: Text, s = 3.5) { this.note = t; this.noteT = s }
  private home(h: Hero) { const q = h.t ? 1 : -1, i = this.heroes.filter((o) => o.t === h.t).indexOf(h); h.x = q * this.A.home; h.y = (i - (sizeOf(this.ctx.options) - 1) / 2) * 1.8; h.a = h.t ? PI : 0 }
  /** Tính lại chỉ số theo cấp và đồ. */
  stats(h: Hero) {
    const D = HEROES[h.h], L = h.lv - 1, it = h.items.map((i) => ITEMS[i]), sum = (k: 'atk' | 'as' | 'arm' | 'hp' | 'spd') => it.reduce((a, q) => a + (q[k] ?? 0), 0), old = h.mhp, big = h.rage > 0 ? skillDmg(D.sk[2], max(1, h.sk[2])) : 0
    h.mhp = D.hp + HP_UP * L + sum('hp') + big; if (h.mhp !== old) h.hp = h.hp > 0 ? min(h.mhp, max(1, h.hp + max(0, h.mhp - old))) : h.hp; h.atk = D.atk + ATK_UP * L + sum('atk'); h.arm = min(0.6, D.arm + sum('arm') + L * 0.006); h.range = D.range; h.as = D.as * (1 + sum('as') + L * 0.02); h.spd = D.spd * (1 + sum('spd')); h.r = h.rage > 0 ? 0.8 : 0.55
  }
  pow(h: Hero) { return 1 + (h.lv - 1) * POW_UP + h.items.reduce((a, i) => a + (ITEMS[i].pow ?? 0), 0) + (h.atk - HEROES[h.h].atk) * 0.0035 }
  cdr(h: Hero) { return 1 - h.items.reduce((a, i) => a + (ITEMS[i].cdr ?? 0), 0) - (h.blue > 0 ? 0.15 : 0) }

  step(dt: number) {
    this.tick += dt; this.pack = null; if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note = ''
    if (this.phase === 'pick') return this.picking(dt)
    if (this.phase === 'over') { this.overT += dt; for (const h of this.heroes) h.at += dt; if (this.overT > 5 && !this.ended) { this.ended = true; this.finish() } return }
    this.clock += dt; const A = this.A
    for (const k of [0, 1]) this.buffT[k] = max(0, this.buffT[k] - dt)
    if ((this.waveT -= dt) <= 0) { this.waveT = 22; this.spawn() }
    for (const c of this.camps) if (!c.u && (c.t -= dt) <= 0) this.camp(c)
    if (this.told < 1 && this.clock > A.rally) { this.told = 1; this.say('Trống thúc! Lính rơm mạnh gấp bội'); this.push('rally') }
    if (this.told < 2 && this.clock > A.sudden) { this.told = 2; this.say('Trống đồng đang nứt! Đánh nhanh lên'); this.push('rally') }
    if (this.clock > A.sudden) { const k = this.edge(); for (const c of this.cores) { const slow = c.t === k ? 0.62 : 1; this.lose(c, c.mhp * 0.011 * slow * dt, null) } if (this.phase !== 'play') return }
    this.sight()
    for (const u of this.units) { if (u.dead) continue; u.hitT += dt; u.stun = max(0, u.stun - dt); if (u.slowT > 0 && (u.slowT -= dt) <= 0) u.slow = 0; if (u.shT > 0 && (u.shT -= dt) <= 0) u.sh = 0; u.cd -= dt }
    for (const h of this.heroes) this.drive(h, dt)
    for (const u of this.units) if (!u.dead) { if (u.kind === 'm') this.minion(u, dt); else if (u.kind === 'j') this.beast(u, dt); else if (u.kind !== 'h') this.tower(u, dt); if (this.phase !== 'play') return }
    this.fly(dt); this.area(dt)
    if (this.units.some((u) => u.dead && u.kind !== 'h')) this.units = this.units.filter((u) => !u.dead || u.kind === 'h')
  }
  /** Phe đang trội hơn, dùng để trống của họ nứt chậm hơn: trận luôn có kết quả. */
  edge() { const v = (t: number) => this.towers.filter((q) => q.t === t && !q.dead).length * 3 + this.kills[t] * 0.35 + this.cores[t].hp / this.cores[t].mhp + this.heroes.filter((h) => h.t === t).reduce((a, h) => a + h.earn, 0) / 4000, d = v(0) - v(1); return d > 0 ? 0 : d < 0 ? 1 : this.ctx.seed % 2 }

  // ---- Lính, thú, chòi
  private spawn() {
    const w = this.wave++, late = this.clock > this.A.rally, m = this.clock / 60
    this.A.lanes.forEach((L, lane) => { for (const t of [0, 1]) { const buff = this.buffT[t] > 0 ? 1.3 : 1, k = (late ? 1.7 : 1) * buff, at = t ? L[L.length - 1] : L[0], add = (sub: number, i: number) => { const u = this.mk('m', sub, t, at.x + (t ? 1 : -1) * (i * 1.1 - 3.5), at.y + (i % 2 ? 0.7 : -0.7), sub === 2 ? 0.8 : 0.45, [270, 185, 620][sub] * (1 + m * 0.1) * k, [13, 19, 34][sub] * (1 + m * 0.09) * k, [1.5, 5.6, 7.4][sub], [0.9, 0.75, 0.5][sub], 4.3); u.lane = lane; u.step = t ? L.length - 2 : 1; u.arm = sub === 2 ? 0.2 : 0 } ; for (let i = 0; i < 3; i++) add(0, i); for (let i = 3; i < 5; i++) add(1, i); if (w % 3 === 2 || late) add(2, 5) } })
    if (w === 0) this.say('Lính rơm xuất trận')
  }
  private camp(c: MobaSim['camps'][number]) { const m = this.clock / 60, b = c.k === 2; const u = this.mk('j', c.k, 2, c.x, c.y, b ? 1.7 : 0.9, b ? 3400 + m * 260 : 760 + m * 70, b ? 95 + m * 6 : 34 + m * 4, b ? 4.6 : 2.2, b ? 0.75 : 0.8, 4.6); u.arm = b ? 0.15 : 0; u.a = c.k ? 0 : PI; c.u = u; if (b) { this.say('Thuồng Luồng nổi lên giữa sông'); this.push('boss', { x: c.x, y: c.y }) } }
  foe(u: Unit, v: Unit) { return u.t !== v.t && !v.dead }
  /** Mục tiêu đang đánh được: chưa ẩn mình, chưa được chòi trước che. */
  open(v: Unit, t: number) { if (v.dead) return false; if (v.kind === 'h') { const h = v as Hero; return h.safe <= 0 && !!(h.seen & (1 << t)) } if (v.kind === 't') return v.step === 0 || !this.towers.some((q) => q.t === v.t && q.lane === v.lane && q.step < v.step && !q.dead); if (v.kind === 'c') return this.A.lanes.some((_, l) => !this.towers.some((q) => q.t === v.t && q.lane === l && !q.dead)); return true }
  dist(u: { x: number; y: number }, v: { x: number; y: number }) { return hypot(u.x - v.x, u.y - v.y) }
  private minion(u: Unit, dt: number) {
    if (u.stun > 0) { u.mv = 0; return } const L = this.A.lanes[u.lane], d = u.t ? -1 : 1
    if ((u.look -= dt) <= 0) { u.look = 0.25 + this.r() * 0.1; let b: Unit | null = null, bs = 7; for (const v of this.units) { if (v.t === u.t || v.dead || v.kind === 'j' || !this.open(v, u.t)) continue; const l = this.dist(u, v) - v.r + (v.kind === 'h' ? 1.8 : v.kind === 'm' ? 0 : -1); if (l < bs) { bs = l; b = v } } u.tgt = b }
    const T = u.tgt; u.mv = 0; if (T && !T.dead && this.dist(u, T) < 9) { const l = this.dist(u, T) - T.r; u.a += turn(u.a, atan2(T.y - u.y, T.x - u.x)) * min(1, dt * 10); if (l <= u.range) { this.strike(u, T); return } this.go(u, T.x, T.y, dt) }
    else { u.tgt = null; const w = L[clamp(u.step, 0, L.length - 1)]; if (this.dist(u, w) < 2.2 && u.step + d >= 0 && u.step + d < L.length) u.step += d; this.go(u, w.x, w.y, dt) }
    for (const v of this.units) if (v !== u && v.kind === 'm' && !v.dead) { const dx = u.x - v.x, dy = u.y - v.y, l = dx * dx + dy * dy, q = u.r + v.r + 0.12; if (l < q * q && l > 1e-6) { const s = Math.sqrt(l), k = min(0.05, (q - s) * 0.5) / s; u.x += dx * k; u.y += dy * k } }
  }
  private go(u: Unit, x: number, y: number, dt: number) { const l = hypot(x - u.x, y - u.y); if (l < 0.05) return; const a = atan2(y - u.y, x - u.x); u.a += turn(u.a, a) * min(1, dt * 9); const v = u.spd * (1 - u.slow); u.x += ((x - u.x) / l) * v * dt; u.y += ((y - u.y) / l) * v * dt; u.mv = 1; this.block(u) }
  private beast(u: Unit, dt: number) {
    if (u.stun > 0) return; const T = u.tgt, home = hypot(u.x - u.hx, u.y - u.hy); u.mv = 0
    if (!T || T.dead || this.dist(u, T) > 10 || home > 7.5 || (T.kind === 'h' && !this.open(T, 2) && !((T as Hero).seen & 4))) { u.tgt = null; if (home > 0.4) { this.go(u, u.hx, u.hy, dt); u.hp = min(u.mhp, u.hp + u.mhp * 0.2 * dt) } else if (u.hp < u.mhp && (u.heat += dt) > 4) u.hp = min(u.mhp, u.hp + u.mhp * 0.15 * dt); return }
    u.heat = 0; const l = this.dist(u, T) - T.r; u.a += turn(u.a, atan2(T.y - u.y, T.x - u.x)) * min(1, dt * 6); if (l > u.range) return this.go(u, T.x, T.y, dt); if (u.cd > 0) return; u.cd = 1 / u.as; u.hitT = 0; this.push('bite', { x: R1(u.x), y: R1(u.y), a: u.sub })
    if (u.sub === 2) { for (const h of this.heroes) if (h.respawn <= 0 && this.dist(h, u) < u.range + 1.2 && abs(turn(u.a, atan2(h.y - u.y, h.x - u.x))) < 1.1) this.hit(u, h, u.atk) } else this.hit(u, T, u.atk)
  }
  private tower(u: Unit, dt: number) {
    if ((u.look -= dt) <= 0 || (u.tgt && (u.tgt.dead || this.dist(u, u.tgt) > u.range + u.tgt.r))) {
      u.look = 0.2; const inR = (v: Unit) => v.t !== u.t && v.kind !== 'j' && !v.dead && this.open(v, u.t) && this.dist(u, v) <= u.range + v.r; if (u.tgt && !inR(u.tgt)) { u.tgt = null; u.heat = 0 }
      // Địch đánh tướng nhà trong tầm chòi thì chòi quay sang bắn kẻ đó
      const bad = this.heroes.find((h) => inR(h) && this.heroes.some((o) => o.t === u.t && o.hurt < 1 && (o.by.get(h.p) ?? 99) > this.clock - 0.9 && this.dist(o, u) < u.range + 2)); if (bad && u.tgt !== bad) { u.tgt = bad; u.heat = 0 }
      if (!u.tgt) { let b: Unit | null = null, bs = 99; for (const v of this.units) if (inR(v)) { const s = this.dist(u, v) + (v.kind === 'h' ? 20 : 0); if (s < bs) { bs = s; b = v } } u.tgt = b; u.heat = 0 }
    }
    if (u.tgt && u.cd <= 0) { u.cd = 1 / u.as; u.hitT = 0; const h = u.tgt.kind === 'h'; this.shot(u.kind === 'c' ? SHOTS.core : SHOTS.bolt, u, u.tgt, u.atk * (1 + this.clock / 600) * (h ? 1 + u.heat * 0.4 : u.tgt.kind === 'm' ? 1.35 : 1), 17); if (h) u.heat = min(4, u.heat + 1); this.push('tower', { x: u.x, y: u.y }) }
  }
  private strike(u: Unit, T: Unit) { if (u.cd > 0) return; u.cd = 1 / u.as; u.hitT = 0; if (u.sub === 0) this.hit(u, T, u.atk); else this.shot(SHOTS.straw, u, T, u.atk * (u.sub === 2 && (T.kind === 't' || T.kind === 'c') ? 2 : 1), u.sub === 2 ? 11 : 14) }

  // ---- Đường đi
  block(u: Unit) {
    const A = this.A; for (const [x, y, r] of A.rocks) { const dx = u.x - x, dy = u.y - y, q = r + u.r * 0.8, l = dx * dx + dy * dy; if (l < q * q) { const s = Math.sqrt(l) || 1e-3; u.x = x + (dx / s) * q; u.y = y + (dy / s) * q } }
    if (u.kind !== 'm') for (const v of [...this.towers, ...this.cores]) if (!v.dead) { const dx = u.x - v.x, dy = u.y - v.y, q = v.r + u.r * 0.7, l = dx * dx + dy * dy; if (l < q * q) { const s = Math.sqrt(l) || 1e-3; u.x = v.x + (dx / s) * q; u.y = v.y + (dy / s) * q } }
    u.x = clamp(u.x, -A.HX + 0.6, A.HX - 0.6); u.y = clamp(u.y, -A.HY + 0.6, A.HY - 0.6)
  }
  private sight() {
    for (const h of this.heroes) { h.bush = this.A.bush.findIndex(([x, y]) => hypot(h.x - x, h.y - y) < 2.3) }
    for (const h of this.heroes) { h.seen = 1 << h.t; if (h.respawn > 0) continue; const loud = h.hitT < 1.2 || h.at < 0.8 && h.ac > 0, ghost = h.inv > 0; for (const t of [0, 1]) { if (t === h.t) continue; let see = false; for (const u of this.units) { if (u.t !== t || u.dead || (u.kind === 'h' && (u as Hero).respawn > 0)) continue; const l = this.dist(u, h); if (ghost ? l < 1.6 && u.kind === 'h' : h.bush >= 0 && !loud ? u.kind === 'h' && ((u as Hero).bush === h.bush || l < 2) : l < 13) { see = true; break } } if (see) h.seen |= 1 << t } if (!ghost) h.seen |= 4 }
  }

  // ---- Tướng
  private drive(h: Hero, dt: number) {
    h.gold += dt * 2.2; h.earn += dt * 2.2; h.at += dt; h.hurt += dt; for (const i of [0, 1, 2]) h.cds[i] = max(0, h.cds[i] - dt); h.ward = max(0, h.ward - dt); h.heal = max(0, h.heal - dt)
    for (const k of ['inv', 'haste', 'asT', 'dmgT', 'arT', 'safe', 'red', 'blue'] as const) h[k] = max(0, h[k] - dt); if (h.rage > 0 && (h.rage -= dt) <= 0) { h.rage = 0; this.stats(h) }
    const auto = this.auto(h), bot = this.bots[h.p]; if (auto) bot.shop()
    if (h.pts > 0 && ((h.ptT += dt) > (auto ? 0.5 : 9))) this.rank(h, bot.wantRank())
    const q = auto ? null : this.inp.get(h.pid)!, o = q && this.old.get(h.pid)!
    if (q && o) { if (q.r[0] !== o.r) { o.r = q.r[0]; if (o.r) this.rank(h, q.r[1]) } if (q.b[0] !== o.b) { o.b = q.b[0]; if (o.b) this.buy(h, q.b[1]) } }
    if (h.respawn > 0) { if ((h.respawn -= dt) <= 0) { h.respawn = 0; h.hp = h.mhp; h.dead = false; this.home(h); h.inv = 0; h.safe = 1.5; this.push('spawn', { x: h.x, y: h.y, a: h.p }) } if (q && o) { q.s.forEach((s, i) => (o.s[i] = s[0])); o.k = q.k; o.e = q.e } return }
    h.lead += dt; const fx = (h.t ? 1 : -1) * this.A.home; if (hypot(h.x - fx, h.y) < 6) h.hp = min(h.mhp, h.hp + h.mhp * 0.16 * dt); else h.hp = min(h.mhp, h.hp + h.mhp * (h.hurt > 6 ? 0.012 : 0.004) * (this.buffT[h.t] > 0 ? 2 : 1) * dt)
    if (h.aura > 0) { h.aura -= dt; const v = skillDmg(HEROES[h.h].sk[2], h.sk[2]) * this.pow(h) * dt; for (const f of this.heroes) if (f.t === h.t && f.respawn <= 0 && this.dist(f, h) < 5.2) { f.hp = min(f.mhp, f.hp + v); f.arT = max(f.arT, 0.2) } }
    if (h.dash) { const D = h.dash; h.x += D.vx * dt; h.y += D.vy * dt; h.mv = 1; this.dashHit(h); const X = h.x, Y = h.y; if (D.k !== 21) this.block(h); if (h.dash && ((D.t -= dt) <= 0 || (D.k === 15 && hypot(h.x - X, h.y - Y) > 0.3))) { h.dash = null; this.block(h); if (D.k === 21) this.leapEnd(h) } if (q && o) q.s.forEach((s, i) => (o.s[i] = s[0])); return }
    if (h.seq) this.combo(h, dt)
    if (h.stun > 0) { h.mv = 0; h.rec = 0; return }
    let mx = 0, my = 0, f = false
    if (q && o) { mx = q.mx; my = q.my; f = q.f; q.s.forEach((s, i) => { if (s[0] !== o.s[i]) { o.s[i] = s[0]; if (s[0]) this.cast(h, i, s[1], s[2]) } }); if (q.k !== o.k) { o.k = q.k; if (o.k) this.recall(h) } if (q.e !== o.e) { o.e = q.e; if (o.e) this.quickHeal(h) } }
    else { const b = bot.think(dt); mx = b.mx; my = b.my; f = b.f }
    if (h.dash || h.respawn > 0) return
    const l = min(1, hypot(mx, my)); if (h.rec > 0) { if (l > 0.3 || f) { h.rec = 0 } else { if ((h.rec -= dt) <= 0) { h.rec = 0; this.push('home', { x: R1(h.x), y: R1(h.y) }); this.home(h); h.hp = max(h.hp, h.mhp * 0.6) } h.mv = 0; return } }
    let T = f ? this.pickTarget(h) : null; if (T) { const d = this.dist(h, T) - T.r; if (d <= h.range) { if (h.cd <= 0) this.basic(h, T); if (h.hitT < 0.22) h.a += turn(h.a, atan2(T.y - h.y, T.x - h.x)) * min(1, dt * 20) } else if (l < 0.15) { mx = (T.x - h.x) / (d + T.r); my = (T.y - h.y) / (d + T.r) } }
    const L = min(1, hypot(mx, my)); h.mv = L > 0.12 ? L : 0; if (h.mv) { const a = atan2(my, mx), v = h.spd * (0.45 + 0.55 * L) * (1 - h.slow) * (1 + (h.haste > 0 ? h.hasteK : 0)) * (h.hitT < 0.18 ? 0.45 : 1); const x0 = h.x, y0 = h.y; h.x += cos(a) * v * dt; h.y += sin(a) * v * dt; this.block(h); if (h.hitT > 0.22) h.a += turn(h.a, a) * min(1, dt * 15)
      // Vướng đá: trượt nhẹ theo mép để không bị kẹt
      if (hypot(h.x - x0, h.y - y0) < v * dt * 0.35) { const s = h.lead % 4 < 2 ? 1 : -1; h.x += cos(a + s * PI / 2) * v * dt * 0.7; h.y += sin(a + s * PI / 2) * v * dt * 0.7; this.block(h) } }
  }
  pickTarget(h: Hero): Unit | null { let b: Unit | null = null, bs = 1e9; const R = h.range + 2.6; for (const v of this.units) { if (v.t === h.t || !this.open(v, h.t)) continue; const l = this.dist(h, v) - v.r; if (l > R) continue; const inR = l <= h.range, s = (inR ? 0 : 40) + (v.kind === 'h' ? (v.hp / v.mhp) * 6 + l * 0.6 : v.kind === 'm' ? 14 + (v.hp <= h.atk ? -6 : (v.hp / v.mhp) * 5) + l * 0.4 : v.kind === 'j' ? 12 + l : 17); if (s < bs) { bs = s; b = v } } return b }
  private basic(h: Hero, T: Unit) {
    h.cd = 1 / (h.as * (1 + (h.asT > 0 ? h.asK : 0) + (h.rage > 0 ? 0.5 : 0))); h.hitT = 0; let d = h.atk; if (h.bon > 0) { d += h.bon; h.bon = 0; this.push('crit', { x: R1(T.x), y: R1(T.y) }) } h.inv = 0; if (T.kind === 't' || T.kind === 'c') d *= 0.9
    if (h.range > 3) this.shot(BASIC[h.h], h, T, d, 19); else this.hit(h, T, d); this.push('atk', { x: R1(h.x), y: R1(h.y), a: h.h })
  }
  private shot(k: number, src: Unit, tgt: Unit, dmg: number, v: number) { this.shots.push({ id: this.ids++, k, x: src.x, y: src.y, vx: 0, vy: 0, v, tgt, life: 3, r: 0.3, dmg, src, pierce: false, hit: new Set(), sk: -1 }) }
  private line(k: number, h: Hero, a: number, v: number, range: number, r: number, dmg: number, pierce: boolean, sk: number) { this.shots.push({ id: this.ids++, k, x: h.x + cos(a) * 0.6, y: h.y + sin(a) * 0.6, vx: cos(a) * v, vy: sin(a) * v, v, tgt: null, life: range / v, r, dmg, src: h, pierce, hit: new Set(), sk }) }
  rank(h: Hero, i: number) { if (h.pts <= 0 || !(i >= 0 && i < 3) || !this.canRank(h, i)) return false; h.sk[i]++; h.pts--; h.ptT = 0; return true }
  canRank(h: Hero, i: number) { return i === 2 ? h.sk[2] < (h.lv >= 8 ? 2 : h.lv >= 4 ? 1 : 0) : h.sk[i] < 4 && h.sk[i] < Math.ceil(h.lv / 2) }
  buy(h: Hero, i: number) { const it = ITEMS[i]; if (!it || h.items.length >= BAG || h.items.includes(i) || h.gold < it.cost) return false; h.gold -= it.cost; h.items.push(i); this.stats(h); if (h.pid) this.ctx.sound(h.pid, 'pickup'); return true }
  recall(h: Hero) { if (h.rec > 0) h.rec = 0; else { h.rec = 4; this.push('recall', { x: R1(h.x), y: R1(h.y) }) } }
  quickHeal(h: Hero) { if (h.heal > 0) return; h.heal = 45; h.hp = min(h.mhp, h.hp + h.mhp * 0.25); h.haste = 1.5; h.hasteK = 0.25; this.push('heal', { x: R1(h.x), y: R1(h.y) }) }

  // ---- Chiêu
  /** Địch gần nhất đáng nhắm, ưu tiên tướng. */
  mark(h: Hero, R: number, only = false): Unit | null { let b: Unit | null = null, bs = 1e9; for (const v of this.units) { if (v.t === h.t || v.kind === 't' || v.kind === 'c' || (only && v.kind !== 'h') || !this.open(v, h.t)) continue; const l = this.dist(h, v); if (l > R + v.r) continue; const s = l + (v.kind === 'h' ? (v.hp / v.mhp) * 3 : 20); if (s < bs) { bs = s; b = v } } return b }
  /** ax, ay: hướng và độ xa -1..1; cả hai bằng 0 thì tự ngắm. */
  cast(h: Hero, i: number, ax: number, ay: number) {
    const rk = h.sk[i], K = HEROES[h.h]?.sk[i]; if (this.phase !== 'play' || !K || !rk || h.cds[i] > 0 || h.stun > 0 || h.dash || h.respawn > 0) return false
    let a = h.a, L = min(1, hypot(ax, ay)) * K.range; const free = hypot(ax, ay) < 0.08, T = free ? this.mark(h, K.range + (K.aim === 'point' ? 1 : 0.6)) : null; if (!free) a = atan2(ay, ax); else if (T) { a = atan2(T.y - h.y, T.x - h.x); L = min(K.range, this.dist(h, T)) } else L = K.range * 0.7
    const x = h.x + cos(a) * L, y = h.y + sin(a) * L, d = skillDmg(K, rk) * this.pow(h) * (h.dmgT > 0 ? 1.2 : 1), code = h.h * 3 + i, near = (R: number, X = h.x, Y = h.y) => this.units.filter((u) => u.t !== h.t && !u.dead && u.kind !== 't' && u.kind !== 'c' && hypot(u.x - X, u.y - Y) < R + u.r && !((u as Hero).safe > 0)), pals = (R: number) => this.heroes.filter((q) => q.t === h.t && q.respawn <= 0 && this.dist(q, h) < R), go = (v: number, len: number, k: number) => (h.dash = { vx: cos(a) * v, vy: sin(a) * v, t: len / v, k, hit: new Set() })
    if (code === 2) { const V = (free ? this.mark(h, K.range, true) : this.heroes.filter((q) => this.foe(h, q) && this.open(q, h.t) && this.dist(h, q) < K.range + 0.5).sort((p, q) => abs(turn(a, atan2(p.y - h.y, p.x - h.x))) - abs(turn(a, atan2(q.y - h.y, q.x - h.x))))[0]) as Hero | null; if (!V || V.kind !== 'h') return false; h.seq = { k: 2, n: 3, t: 0, tgt: V, a }; h.safe = 0.75 }
    else if (code === 0) go(22, K.range, 0); else if (code === 1) { h.inv = 2.2 + rk * 0.25; h.haste = h.inv; h.hasteK = 0.35; h.bon = d }
    else if (code === 3) this.zone(5, x, y, K.r, 0.45, h, rk)
    else if (code === 4) { const f = pals(K.range).sort((p, q) => p.hp / p.mhp - q.hp / q.mhp)[0]; f.sh = max(f.sh, d); f.shT = 3.5; f.haste = 2.5; f.hasteK = 0.2; this.push('shield', { x: R1(f.x), y: R1(f.y) }) }
    else if (code === 5) h.aura = 5
    else if (code === 6) this.line(SHOTS.fire, h, a, 15, K.range, K.r, d, false, code)
    else if (code === 7) this.zone(0, x, y, K.r, 0.8, h, rk)
    else if (code === 8) { const l = near(K.range).filter((u) => u.kind !== 'h' || this.open(u, h.t)).sort((p, q) => (p.kind === 'h' ? 0 : 9) + this.dist(h, p) * 0.3 - (q.kind === 'h' ? 0 : 9) - this.dist(h, q) * 0.3); if (!l.length) return false; const hs = l.filter((u) => u.kind === 'h'), use = hs.length ? [...hs, ...l.filter((u) => u.kind !== 'h').slice(0, 2)] : l; for (let k = 0; k < 9; k++) { const s = { id: this.ids++, k: SHOTS.wisp, x: h.x + cos(k * 0.7) * 1.2, y: h.y + sin(k * 0.7) * 1.2, vx: 0, vy: 0, v: 10 + k * 0.6, tgt: use[k % use.length], life: 3, r: 0.3, dmg: d, src: h as Unit, pierce: false, hit: new Set<number>(), sk: code }; this.shots.push(s) } }
    else if (code === 9) for (let k = -2; k <= 2; k++) this.line(SHOTS.pebble, h, a + k * 0.13, 20, K.range, K.r, d, false, code)
    else if (code === 10) { go(15, K.range, 10); h.asT = 4; h.asK = 0.32 + rk * 0.08 }
    else if (code === 11) this.line(SHOTS.marble, h, a, 30, K.range, K.r, d, true, code)
    else if (code === 12) this.line(SHOTS.hook, h, a, 17, K.range, K.r, d, false, code)
    else if (code === 13) { for (const u of near(K.r)) { this.hit(h, u, d, true); this.slow(u, 0.45, 1.6) } h.sh = max(h.sh, d); h.shT = 3 }
    else if (code === 14) for (const f of pals(K.r)) { f.haste = f.dmgT = f.asT = 5 + rk; f.hasteK = 0.28; f.asK = 0.35 }
    else if (code === 15) go(17, K.range, 15)
    else if (code === 16) { h.sh = max(h.sh, d); h.shT = 4; h.arT = 4; for (const u of near(K.r)) this.slow(u, 0.4, 1.5) }
    else if (code === 17) this.zone(4, h.x, h.y, K.r, 0.45, h, rk)
    else if (code === 18) { for (const u of near(K.range + 0.5)) { const dx = u.x - h.x, dy = u.y - h.y, f = dx * cos(a) + dy * sin(a), s = abs(-dx * sin(a) + dy * cos(a)); if (f > 0 && s < K.r + u.r) { this.hit(h, u, d, true); this.slow(u, 0.35, 1.4); if (u.sub !== 2 || u.kind !== 'j') { u.x += cos(a) * 2.2; u.y += sin(a) * 2.2; this.block(u) } } } }
    else if (code === 19) this.zone(1, x, y, K.r, 4, h, rk)
    else if (code === 20) this.zone(2, x, y, K.r, 2.4, h, rk)
    else if (code === 21) h.seq = { k: 21, n: 3, t: 0, tgt: null, a }
    else if (code === 22) go(max(8, L / 0.38), max(0.5, L), 21)
    else if (code === 23) { h.rage = 7; this.stats(h) }
    else if (code === 24) this.zone(6, x, y, K.r, 14, h, rk, code)
    else if (code === 25) { go(17, K.range, 25); h.inv = 1.1 + rk * 0.2; h.haste = h.inv; h.hasteK = 0.25 }
    else if (code === 26) for (let k = 0; k < 9; k++) { const o = (k % 5) - 2, b = k * 0.55; this.shots.push({ id: this.ids++, k: SHOTS.mouse, x: h.x - sin(a) * o * 0.75 - cos(a) * b, y: h.y + cos(a) * o * 0.75 - sin(a) * b, vx: cos(a) * 11.5, vy: sin(a) * 11.5, v: 11.5, tgt: null, life: (K.range + b) / 11.5, r: K.r, dmg: d, src: h, pierce: true, hit: new Set<number>(), sk: code }) }
    else if (code === 27) go(14, K.range, 27)
    else if (code === 28) for (const f of pals(K.r)) { f.sh = max(f.sh, d * (f === h ? 1.3 : 0.85)); f.shT = 3.5; this.push('shield', { x: R1(f.x), y: R1(f.y) }) }
    else if (code === 29) { this.zone(8, h.x, h.y, K.r, 0.7, h, rk, code); h.sh = max(h.sh, d * 0.6); h.shT = 1.5 }
    else if (code === 30) { for (const u of near(K.range + 0.5)) { const dx = u.x - h.x, dy = u.y - h.y, f = dx * cos(a) + dy * sin(a), q = abs(-dx * sin(a) + dy * cos(a)); if (f > 0 && q < K.r + u.r) { this.hit(h, u, d, true); if (u.sub !== 2 || u.kind !== 'j') { u.stun = max(u.stun, 0.35); u.x += cos(a) * 1.4; u.y += sin(a) * 1.4; this.block(u) } } } }
    else if (code === 31) { go(max(8, L / 0.36), max(0.5, L), 21); h.asT = 4; h.asK = 0.3 + rk * 0.07 }
    else if (code === 32) h.seq = { k: 32, n: 9, t: 0, tgt: null, a }
    else if (code === 33) this.zone(3, x, y, K.r, 0.55, h, rk, code)
    else if (code === 34) { for (const u of near(K.r)) { this.hit(h, u, d, true); this.slow(u, 0.4, 1.8) } for (const f of pals(K.r + 2)) { f.haste = 3.5; f.hasteK = 0.25; for (const k of [0, 1] as const) f.cds[k] = max(0, f.cds[k] - 1.2) } }
    else if (code === 35) for (let k = 0; k < 6; k++) this.zone(7, h.x + cos(a) * (2.4 + k * 2.65), h.y + sin(a) * (2.4 + k * 2.65), K.r, 0.55 + k * 0.13, h, rk, code)
    if (code !== 1 && code !== 25) h.inv = 0; h.cds[i] = K.cd * (i === 2 ? 1 : 1 - (rk - 1) * 0.06) * this.cdr(h); h.ac = i + 1; h.at = 0; h.a = K.aim === 'self' ? h.a : a; h.rec = 0; this.push('cast', { x: R1(h.x), y: R1(h.y), a: code, b: R2(a) }); return true
  }
  private combo(h: Hero, dt: number) {
    const S = h.seq!; if ((S.t -= dt) > 0) return
    if (S.k === 2) { const V = S.tgt!, K = HEROES[0].sk[2]; if (V.respawn > 0) { h.seq = null; return } const a = S.n === 3 ? atan2(h.y - V.y, h.x - V.x) : h.a + 2.4; h.x = V.x + cos(a) * 1.1; h.y = V.y + sin(a) * 1.1; this.block(h); h.a = atan2(V.y - h.y, V.x - h.x); h.hitT = 0; this.push('slash', { x: R1(V.x), y: R1(V.y) }); this.hit(h, V, skillDmg(K, h.sk[2]) * this.pow(h) * (h.dmgT > 0 ? 1.2 : 1), true); S.t = 0.22; if (V.respawn > 0) h.cds[2] *= 0.4 }
    else if (S.k === 32) { const K = HEROES[10].sk[2]; h.hitT = 0; for (const u of this.units) if (u.t !== h.t && !u.dead && u.kind !== 't' && u.kind !== 'c' && this.dist(h, u) < K.r + u.r && !((u as Hero).safe > 0)) this.hit(h, u, skillDmg(K, h.sk[2]) * this.pow(h) * (h.dmgT > 0 ? 1.2 : 1), true); this.push('whirl', { x: R1(h.x), y: R1(h.y) }); S.t = 0.36 }
    else { const K = HEROES[7].sk[0]; h.hitT = 0; let got = 0; for (const u of this.units) if (u.t !== h.t && !u.dead && u.kind !== 't' && u.kind !== 'c' && this.dist(h, u) < K.range + u.r && abs(turn(h.a, atan2(u.y - h.y, u.x - h.x))) < 1) got += this.hit(h, u, skillDmg(K, h.sk[0]) * this.pow(h) * (h.dmgT > 0 ? 1.2 : 1), true) * (u.kind === 'h' ? 0.45 : 0.12); h.hp = min(h.mhp, h.hp + got); this.push('slash', { x: R1(h.x + cos(h.a) * 1.5), y: R1(h.y + sin(h.a) * 1.5) }); S.t = 0.2 }
    if (--S.n <= 0) h.seq = null
  }
  private dashHit(h: Hero) { const D = h.dash!; if (D.k !== 0 && D.k !== 15 && D.k !== 27) return; const K = HEROES[D.k === 27 ? 9 : D.k ? 5 : 0].sk[0], d = skillDmg(K, h.sk[0]) * this.pow(h); for (const u of this.units) { if (u.t === h.t || u.dead || u.kind === 't' || u.kind === 'c' || D.hit.has(u.id) || this.dist(h, u) > K.r + u.r || (u as Hero).safe > 0) continue; D.hit.add(u.id); this.hit(h, u, d, true); if (D.k === 27) this.slow(u, 0.4, 1.5); if (D.k === 15 && (u.kind === 'h' || u.kind === 'j')) { if (u.sub !== 2 || u.kind === 'h') { u.stun = max(u.stun, 0.9); const l = hypot(D.vx, D.vy); u.x += (D.vx / l) * 1.6; u.y += (D.vy / l) * 1.6; this.block(u) } this.push('bash', { x: R1(u.x), y: R1(u.y) }); h.dash = null; return } } }
  private leapEnd(h: Hero) { const K = HEROES[h.h].sk[1]; for (const u of this.units) if (u.t !== h.t && !u.dead && u.kind !== 't' && u.kind !== 'c' && this.dist(h, u) < K.r + u.r && !((u as Hero).safe > 0)) { this.hit(h, u, skillDmg(K, h.sk[1]) * this.pow(h), true); this.slow(u, 0.4, 1.3) } this.push('land', { x: R1(h.x), y: R1(h.y) }) }
  slow(u: Unit, k: number, t: number) { if (u.kind === 't' || u.kind === 'c') return; u.slow = max(u.slow, k); u.slowT = max(u.slowT, t) }
  private zone(k: number, x: number, y: number, r: number, T: number, src: Hero, rank: number, c = 0) { this.zones.push({ id: this.ids++, k, x: clamp(x, -this.A.HX, this.A.HX), y: clamp(y, -this.A.HY, this.A.HY), r, t: 0, T, src, rank, tick: 0, c }) }
  private area(dt: number) {
    for (const z of this.zones) {
      z.t += dt; const h = z.src, foes = () => this.units.filter((u) => u.t !== h.t && !u.dead && u.kind !== 't' && u.kind !== 'c' && hypot(u.x - z.x, u.y - z.y) < z.r + u.r && !((u as Hero).safe > 0)), dmg = (hh: number, i: number) => skillDmg(HEROES[hh].sk[i], z.rank) * this.pow(h), end = z.t >= z.T
      if (z.k === 1) { for (const u of foes()) this.slow(u, 0.45, 0.25); if ((z.tick += dt) > 0.5) { z.tick -= 0.5; for (const u of foes()) this.hit(h, u, dmg(6, 1) * 0.5, true) } }
      else if (z.k === 2) { for (const u of foes()) { const dx = z.x - u.x, dy = z.y - u.y, l = hypot(dx, dy); if (l > 0.3 && !(u.kind === 'j' && u.sub === 2) && !(u as Hero).dash) { const v = min(l, 3.6 * dt); u.x += (dx / l) * v; u.y += (dy / l) * v } this.slow(u, 0.3, 0.2) } if ((z.tick += dt) > 0.4) { z.tick -= 0.4; for (const u of foes()) this.hit(h, u, dmg(6, 2) * 0.4, true) } }
      else if (z.k === 6) { if (z.t > 0.6) { const u = foes()[0]; if (u) { this.hit(h, u, dmg(8, 0), true); if (u.kind !== 'j' || u.sub !== 2) u.stun = max(u.stun, 1.1 + z.rank * 0.08); this.push('snap', { x: R1(z.x), y: R1(z.y) }); z.t = z.T } } }
      else if (end) { if (z.k === 3 || z.k === 7 || z.k === 8) { const H = floor(z.c / 3), i = z.c % 3; for (const u of foes()) { this.hit(h, u, dmg(H, i), true); if (z.k === 3) this.slow(u, 0.38, 1.7); else if (z.k === 8 && (u.kind !== 'j' || u.sub !== 2)) u.stun = max(u.stun, 1.1) } if (z.k === 8) for (const f of this.heroes) if (f.t === h.t && f.respawn <= 0 && hypot(f.x - z.x, f.y - z.y) < z.r + 1) f.hp = min(f.mhp, f.hp + dmg(H, i) * 0.6); this.push('boom', { x: R1(z.x), y: R1(z.y), a: z.k }) }
        else if (z.k === 0) { for (const u of foes()) { this.hit(h, u, dmg(2, 1), true); if (u.kind !== 'j' || u.sub !== 2) u.stun = max(u.stun, 0.9) } this.push('boom', { x: R1(z.x), y: R1(z.y), a: 0 }) }
        else if (z.k === 4) { for (const u of foes()) { this.hit(h, u, dmg(5, 2), true); if (u.kind !== 'j' || u.sub !== 2) u.stun = max(u.stun, 1.3) } this.push('boom', { x: R1(z.x), y: R1(z.y), a: 1 }) }
        else if (z.k === 5) { for (const u of foes()) this.hit(h, u, dmg(1, 0), true); for (const f of this.heroes) if (f.t === h.t && f.respawn <= 0 && hypot(f.x - z.x, f.y - z.y) < z.r + 0.5) f.hp = min(f.mhp, f.hp + dmg(1, 0) * 0.85); this.push('boom', { x: R1(z.x), y: R1(z.y), a: 2 }) } }
    } this.zones = this.zones.filter((z) => z.t < z.T)
  }
  private fly(dt: number) {
    for (const s of this.shots) { s.life -= dt
      if (s.tgt) { const T = s.tgt; if (T.dead || (T.kind === 'h' && (T as Hero).respawn > 0)) { s.life = 0; continue } const dx = T.x - s.x, dy = T.y - s.y, l = hypot(dx, dy), v = s.v * dt; s.vx = (dx / (l || 1)) * s.v; s.vy = (dy / (l || 1)) * s.v; if (l < v + T.r * 0.6) { s.life = 0; this.hit(s.src, T, s.dmg, s.sk >= 0); if (s.k === SHOTS.wisp && s.sk >= 0) this.push('puff', { x: R1(T.x), y: R1(T.y), a: 1 }) } else { s.x += (dx / l) * v; s.y += (dy / l) * v } continue }
      s.x += s.vx * dt; s.y += s.vy * dt; const h = s.src as Hero
      for (const u of this.units) { if (u.t === h.t || u.dead || u.kind === 't' || u.kind === 'c' || s.hit.has(u.id) || (u as Hero).safe > 0 || hypot(u.x - s.x, u.y - s.y) > s.r + u.r) continue; s.hit.add(u.id); this.hit(h, u, s.dmg * (s.k === SHOTS.marble && u.kind !== 'h' ? 0.6 : 1), true)
        if (s.k === SHOTS.hook) { if (!(u.kind === 'j' && u.sub === 2)) { const l = this.dist(u, h), k = max(0, l - 1.3) / l; u.x += (h.x - u.x) * k; u.y += (h.y - u.y) * k; this.block(u); u.stun = max(u.stun, 0.45); this.slow(u, 0.3, 1.2) } this.push('pull', { x: R1(u.x), y: R1(u.y) }) }
        if (s.k === SHOTS.fire) { for (const v of this.units) if (v !== u && v.t !== h.t && !v.dead && v.kind !== 't' && v.kind !== 'c' && this.dist(u, v) < 1.8) this.hit(h, v, s.dmg * 0.6, true); this.push('puff', { x: R1(s.x), y: R1(s.y), a: 1 }) } else this.push('puff', { x: R1(s.x), y: R1(s.y), a: 0 })
        if (!s.pierce) { s.life = 0; break } } }
    this.shots = this.shots.filter((s) => s.life > 0)
  }

  // ---- Máu và phần thưởng
  /** Trả về lượng máu thật sự mất. */
  hit(src: Unit, v: Unit, d: number, skill = false): number {
    if (v.dead || (v as Hero).safe > 0 && v.kind === 'h' || (v.kind === 'h' && (v as Hero).respawn > 0) || !this.foe(src, v)) return 0
    const S = src.kind === 'h' ? (src as Hero) : null, V = v.kind === 'h' ? (v as Hero) : null; if ((v.kind === 't' || v.kind === 'c') && !this.open(v, src.t)) return 0
    if (S) { if (S.dmgT > 0 && !skill) d *= 1.2; if (this.buffT[S.t] > 0) d *= 1.15; if (S.red > 0 && !skill) { d += 8 + S.lv * 2; this.slow(v, 0.15, 1) } if (v.kind === 'j' && v.sub !== 2) d *= 1.15 } if (V && src.kind === 'm') d *= 0.6
    if (v.kind === 't' || v.kind === 'c') { if (!this.units.some((u) => u.kind === 'm' && u.t === src.t && !u.dead && this.dist(u, v) < 9.5)) d *= 0.35; if (this.clock > this.A.rally) d *= 1.35 }
    d *= 1 - min(0.7, v.arm + (V && V.arT > 0 ? 0.18 : 0)); if (v.sh > 0) { const k = min(v.sh, d); v.sh -= k; d -= k }
    if (V) { V.hurt = 0; V.rec = 0; if (S) { V.by.set(S.p, this.clock); S.hurt = min(S.hurt, 3) } if (V.hp - d < V.mhp * 0.25 && V.ward <= 0 && V.items.some((i) => ITEMS[i].save)) { V.ward = 60; V.sh = 180 + V.lv * 22; V.shT = 4; this.push('shield', { x: R1(V.x), y: R1(V.y) }) } }
    if (v.kind === 'j' && (!v.tgt || v.tgt.dead)) v.tgt = src; const real = min(v.hp, d); if (S) { const ls = S.items.reduce((a, i) => a + (ITEMS[i].ls ?? 0), 0) + (S.rage > 0 ? 0.22 : 0); if (ls && v.kind !== 't' && v.kind !== 'c') S.hp = min(S.mhp, S.hp + real * ls * (skill ? 0.4 : 1)) } this.lose(v, d, src); return real
  }
  private lose(v: Unit, d: number, src: Unit | null) { v.hp -= d; if (v.hp > 0) return; v.hp = 0; if (v.kind === 'h') this.fall(v as Hero, src); else { v.dead = true; this.reward(v, src) } }
  private give(h: Hero, g: number, xp: number) { h.gold += g; h.earn += g; if (h.lv >= MAXLV) return; h.xp += xp; while (h.lv < MAXLV && h.xp >= xpNeed(h.lv)) { h.xp -= xpNeed(h.lv); h.lv++; h.pts++; h.ptT = 0; this.stats(h); this.push('level', { x: R1(h.x), y: R1(h.y), a: h.p }) } if (h.lv >= MAXLV) h.xp = 0 }
  private reward(v: Unit, src: Unit | null) {
    const S = src?.kind === 'h' ? (src as Hero) : null, t = src ? src.t : 1 - v.t, near = this.heroes.filter((h) => h.t === t && h.respawn <= 0 && this.dist(h, v) < 11)
    if (v.kind === 'm') { const xp = [30, 28, 62][v.sub], g = [21, 18, 48][v.sub] + floor(this.clock / 60); for (const h of near) this.give(h, h === S ? 0 : g * 0.25, (xp / near.length) * (1 + (near.length - 1) * 0.35)); if (S) { this.give(S, g, 0); this.push('coin', { x: R1(v.x), y: R1(v.y), a: g, b: S.p }) } this.push('mdie', { x: R1(v.x), y: R1(v.y), a: v.t }) }
    else if (v.kind === 'j') { const c = this.camps.find((q) => q.u === v)!; c.u = null; c.t = v.sub === 2 ? 130 : 55; if (v.sub === 2) { this.buffT[t] = 80; for (const h of this.heroes) if (h.t === t) this.give(h, 130, 120); this.say(msg('{0} hạ Thuồng Luồng!', msg(TEAM_NAME[t]))); this.push('bossdie', { x: v.x, y: v.y, a: t }) } else { for (const h of near) this.give(h, h === S ? 78 : 25, 95 / near.length); if (S) { if (v.sub) S.blue = 60; else S.red = 60; this.push('coin', { x: R1(v.x), y: R1(v.y), a: 78, b: S.p }) } this.push('mdie', { x: R1(v.x), y: R1(v.y), a: 2 }) } }
    else if (v.kind === 't') { for (const h of this.heroes) if (h.t !== v.t) this.give(h, 110, 60); this.say(msg('{0} mất một chòi canh', msg(TEAM_NAME[v.t]))); this.push('fallt', { x: v.x, y: v.y, a: v.t }) }
    else { this.win = 1 - v.t; this.phase = 'over'; this.say(msg('{0} thắng!', msg(TEAM_NAME[this.win])), 99); this.push('over', { x: v.x, y: v.y, a: this.win }) }
  }
  private fall(v: Hero, src: Unit | null) {
    let S = src?.kind === 'h' ? (src as Hero) : null; const rec = [...v.by].filter(([, t]) => t > this.clock - 9).sort((a, b) => b[1] - a[1]); if (!S && rec.length) S = this.heroes[rec[0][0]]
    v.d++; v.respawn = 4 + v.lv * 0.9 + this.clock / 60 * 0.9; v.dead = true; v.dash = null; v.seq = null; v.aura = 0; v.rec = 0; v.red = v.blue = 0; if (v.rage > 0) { v.rage = 0; this.stats(v); v.hp = 0 } v.by.clear(); v.sh = 0; v.stun = 0
    const t = 1 - v.t; if (src?.kind !== 'j' || S) this.kills[t]++; const bounty = 150 + v.lv * 12 + min(5, v.spree) * 35 - min(80, max(0, v.d - v.k - 3) * 20); if (S) { S.k++; S.spree++; this.give(S, bounty, 70 + v.lv * 16); for (const [p] of rec) if (p !== S.p) { const h = this.heroes[p]; h.as2++; this.give(h, bounty * 0.5, 50 + v.lv * 9) } }
    this.push('kill', { x: R1(v.x), y: R1(v.y), a: S ? S.p : -1, b: v.p }); if (!this.first && S) { this.first = true; this.give(S, 80, 0); this.say(msg('{0} mở hàng!', nm(S))) } else if (S && S.spree >= 3) this.say(msg('{0} hạ {1} người liền!', nm(S), S.spree)); if (v.pid && !this.auto(v)) this.ctx.vibrate(v.pid, [80, 40, 120]); v.spree = 0
  }
  private finish() {
    const W = this.win, best = [...this.heroes].sort((a, b) => b.k * 3 + b.as2 * 1.5 - b.d + b.earn / 500 - (a.k * 3 + a.as2 * 1.5 - a.d + a.earn / 500))[0], P = this.ctx.players
    for (const h of this.heroes) if (h.pid && !this.auto(h) && h.t === W) this.ctx.setSave('w' + h.h, 1, 'max')
    this.ctx.end({ title: msg('{0} thắng {1} - {2}', msg(TEAM_NAME[W]), this.kills[W], this.kills[1 - W]), rows: this.heroes.filter((h) => P.some((p) => p.id === h.pid)).sort((a, b) => (a.t === W ? 0 : 1) - (b.t === W ? 0 : 1) || b.k * 3 + b.as2 - b.d - (a.k * 3 + a.as2 - a.d)).map((h) => ({ id: h.pid, name: h.name, color: P.find((p) => p.id === h.pid)!.color, rank: h.t === W ? 1 : 2, detail: msg(h === best ? '{0} · {1}/{2}/{3} · hay nhất trận' : '{0} · {1}/{2}/{3}', msg(HEROES[h.h].name), h.k, h.d, h.as2) })) })
  }

  // ---- Gửi đi
  get state(): MobaGame {
    if (this.pack) return this.pack; const f = (h: Hero) => (h.stun > 0 ? 1 : 0) | (h.slow > 0 ? 2 : 0) | (h.inv > 0 ? 4 : 0) | (h.rage > 0 ? 8 : 0) | (h.rec > 0 ? 16 : 0) | (h.dmgT > 0 ? 32 : 0) | (h.bush >= 0 ? 64 : 0) | (h.seen & (1 << (1 - h.t)) ? 128 : 0) | (h.aura > 0 ? 256 : 0) | (h.arT > 0 && h.h === 5 ? 512 : 0) | (h.red > 0 ? 1024 : 0) | (h.blue > 0 ? 2048 : 0)
    const m: number[] = [], j: number[] = []; for (const u of this.units) if (!u.dead) { if (u.kind === 'm') m.push(u.id, u.sub + u.t * 3 + (u.hitT < 0.3 ? 6 : 0), R1(u.x), R1(u.y), Math.ceil((u.hp / u.mhp) * 100), R1(u.a)); else if (u.kind === 'j') j.push(u.id, u.sub + (u.hitT < 0.4 ? 3 : 0), R1(u.x), R1(u.y), Math.ceil((u.hp / u.mhp) * 100), R1(u.a)) }
    const boss = this.camps.find((c) => c.k === 2), sum = (t: number) => Math.round(this.heroes.reduce((a, h) => a + (h.t === t ? h.earn : 0), 0))
    return (this.pack = { ph: this.phase, t: R1(this.clock), left: Math.ceil(PICK - this.pickT), h: this.phase === 'pick' ? [] : this.heroes.map((h) => ({ id: h.p, h: h.h, t: h.t, x: R2(h.x), y: R2(h.y), a: R2(h.a), v: R1(h.mv), hp: Math.ceil(h.hp), mh: Math.round(h.mhp), sh: Math.round(h.sh), lv: h.lv, ac: h.at < 0.7 ? h.ac : h.hitT < 0.45 ? 9 : 0, at: R2(min(h.at < 0.7 ? h.at : h.hitT, 9)), f: f(h), rs: Math.ceil(h.respawn), k: h.k, d: h.d, s: h.as2, g: floor(h.earn), i: h.items })), m, j, s: [...this.towers, ...this.cores].map((u) => Math.ceil((u.hp / u.mhp) * 100)), p: this.shots.flatMap((s) => [s.id, s.k, R1(s.x), R1(s.y), R1(atan2(s.vy, s.vx))]), z: this.zones.flatMap((z) => [z.id, z.k, R1(z.x), R1(z.y), z.r, R2(z.t / z.T), z.src.t]), ks: this.kills, g: [sum(0), sum(1)], ev: this.ev.filter((e) => e.at > this.tick - 0.9).map(({ at: _, ...e }) => e), boss: boss ? (boss.u ? -1 : Math.ceil(boss.t)) : -2, note: this.note, win: this.win, sud: this.clock > this.A.sudden ? 1 : 0, pk: this.phase === 'pick' ? this.picks.map((p) => [p.h, p.ok ? 1 : 0]) : [] })
  }
  snapshot() { return this.state }
  hud(id: string) {
    const h = this.heroes.find((q) => q.pid === id); if (!h) return null
    if (this.phase === 'pick') return { ph: 'pick', left: max(0, Math.ceil(PICK - this.pickT)), p: h.p, t: h.t, mine: this.picks[h.p].h, ok: this.picks[h.p].ok, team: this.heroes.filter((q) => q.t === h.t && q !== h).map((q) => [nm(q), this.picks[q.p].h, this.picks[q.p].ok ? 1 : 0]), taken: this.picks.filter((p, i) => i !== h.p && this.heroes[i].t === h.t && p.h >= 0).map((p) => p.h) }
    const D = HEROES[h.h]; return { ph: this.phase, p: h.p, t: h.t, h: h.h, lv: h.lv, xp: h.lv >= MAXLV ? 100 : floor((h.xp / xpNeed(h.lv)) * 20) * 5, gold: floor(h.gold / 5) * 5, sk: h.sk, up: h.pts > 0 ? [0, 1, 2].map((i) => (this.canRank(h, i) ? 1 : 0)) : [0, 0, 0], cd: h.cds.map((c) => Math.ceil(c)), heal: Math.ceil(h.heal), items: h.items, next: D.buy.find((i) => !h.items.includes(i)) ?? -1, rec: h.rec > 0 ? Math.ceil(h.rec) : 0, rs: Math.ceil(h.respawn), win: this.win, st: h.stun > 0 }
  }
}
