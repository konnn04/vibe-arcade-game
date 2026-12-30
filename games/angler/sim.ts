import { clamp, EventLog, msg, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { Bot } from './bot'
import { CMODE, DISH, dishOf, FISH, FIST, GRILL, grillX, HOLD, holeCol, HOLES, HPMAX, open, PAY, POT, POUCH, REACH, REGIONS, SHELL, SLOT0, SPIN, TOOLS, WALK, WARES, WNO, type Mode } from './data'
import { body, ELDER, EYE, G, HORN, isleOf, LUCK, POTS, regNo, SHOP, walk, type Body, type Isle } from './world'

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math
/** c: 0 sống, 1 nướng, 2 món nấu (k là số món), 3 xương, 4 sò ốc. x: hệ số giá, b: giá lúc còn sống, t: đã nướng mấy giây. */
export interface Item { k: number; s: number; c: number; x: number; v: number; b: number; t: number }
export interface Man { i: number; id: string; slot: number; name: string; col: string; x: number; y: number; z: number; yaw: number; pitch: number; mv: number; gr: number; sw: number; hp: number; mx: number; dn: number; tl: number; ca: number; zm: number; bag: Item[]; /** Con đang cầm trên tay, đang hơ lửa, con treo trên cần, túi sò (số con, tiền). */ hd: number; ck: number; hg: number; sc: [number, number]; got: number; sp: number; /** Phao: x, y, z, 0 bay 1 chờ 2 cắn 3 kéo. */ bob: number[] | null }
/** st: 0 bơi, 1 lại gần mồi, 2 dính câu, 3 trên cạn, 4 treo trên cần. */
export interface Fish { n: number; k: number; x: number; y: number; z: number; yaw: number; s: number; st: number; hp: number; mx: number; /** Báo trước đòn, 0..1. */ w: number; r: number }
interface Beast extends Fish { vx: number; vy: number; vz: number; t: number; cd: number; to: number; combo: number; air: number; gr: boolean; tx: number; tz: number; spd: number; by: number }
export interface Drop { n: number; x: number; y: number; z: number; it: Item }
interface Loose extends Drop { vx: number; vy: number; vz: number; t: number }
export interface Shot { n: number; x: number; y: number; z: number; c: number }
interface Spit extends Shot { vx: number; vy: number; vz: number; t: number; d: number; by: number }
/** Thau cá độ. st: 0 trống, 1 chờ bỏ cá, 2 bi đang quay, 3 xong. */
export interface Luck { st: number; t: number; p: number; in: { a: number; c: number; k: number; w: number }[] }
export interface Pot { ks: Item[]; t: number; q: number; w: number }
/** st: 0 lượn dưới nước, 1 sắp nhảy, 2 bay, 3 mắc cạn. */
export interface Boss { x: number; y: number; z: number; yaw: number; hp: number; mx: number; st: number; t: number; tx: number; tz: number }
/** Vật của trùm. st: 0 chưa có, 1 nằm trên bãi, 2 có người cầm (a), 3 đã nộp Ông Tư. */
export interface Relic { st: number; x: number; z: number; a: number }
export interface AnglerGame { relic: Relic; mode: Mode; reg: number; phase: 'fish' | 'boss' | 'rest' | 'over'; t: number; left: number; cash: number; earn: number; quota: number; lives: number; lv: number[]; men: Man[]; fish: Fish[]; drops: Drop[]; shots: Shot[]; luck: Luck; pots: Pot[]; boss: Boss | null; ok: number; note: Text; win: number; ev: GameEvent[] }
interface Inp { mx: number; my: number; y: number; p: number; f: boolean; z: boolean; u: boolean; j: number; tl: number; r: number; b: number; buy: number; w: number; g: number; gc: number; h: number; hc: number }
const blank = (): Inp => ({ mx: 0, my: 0, y: 0, p: 0, f: false, z: false, u: false, j: 0, tl: 0, r: 0, b: 0, buy: 0, w: 0, g: 0, gc: 0, h: 0, hc: 0 })
export interface Self extends Body { inp: Inp; last: Inp; first: boolean; lv: number[]; /** Đồ nghề đang đeo, mỗi món một ô. */ gear: number[]; cash: number; am: number[]; cd: number; ld: number; bk: number; lj: number; safe: number; calm: number; slow: number; hold: number; used: boolean; line: { n: number; ten: number; d: number; d0: number; sg: boolean; t: number } | null; bt: number; say: [number, Text]; ink: number; kills: number; best: number }
export type Use = '' | 'nhat' | 'so' | 'doi' | 'nau' | 'khuay' | 'muc' | 'ban' | 'thu' | 'cuu' | 'goi' | 'di' | 'vat' | 'nop'
const NPC = ['Tí', 'Mão'], DIVE = -0.5

export class AnglerSim implements GameHost<AnglerGame> {
  state: AnglerGame; me: Self[]; W: Isle; r: Rng; beasts: Beast[] = []; loose: Loose[] = []; spit: Spit[] = []
  private bombs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; by: number }[] = []; private ev = new EventLog(); private bots: Bot[]; private off = new Set<string>(); private id = 1; private ended = false; private spawnT = 0; private span: number; private hard: number
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, mode = (CMODE as readonly string[]).includes(o.mode) ? (o.mode as Mode) : 'trip', reg = regNo(o.reg); this.r = rng(ctx.seed); this.W = isleOf(reg); this.span = clamp(Number(o.time) || 6, 1, 20) * 60; this.hard = { de: 0.75, vua: 1, kho: 1.35 }[o.hard] ?? 1
    const R = REGIONS[reg], cash = mode === 'duel' ? Math.round(R.cash / 2) : R.cash, men = P.map((p, i): Man => ({ i, id: p.id, slot: p.slot, name: p.name, col: p.color, x: 0, y: 1, z: 0, yaw: 0, pitch: 0, mv: 0, gr: 1, sw: 0, hp: HPMAX, mx: HPMAX, dn: 0, tl: FIST, ca: 0, zm: 0, bag: [], hd: 0, ck: 0, hg: 0, sc: [0, 0], got: 0, sp: 0, bob: null })); for (let i = men.length; mode === 'duel' && i < 2; i++) men.push({ i, id: '', slot: [0, 1, 2, 3].find((s) => !men.some((w) => w.slot === s))!, name: NPC[i], col: '#ff8a3a', x: 0, y: 1, z: 0, yaw: 0, pitch: 0, mv: 0, gr: 1, sw: 0, hp: HPMAX, mx: HPMAX, dn: 0, tl: FIST, ca: 0, zm: 0, bag: [], hd: 0, ck: 0, hg: 0, sc: [0, 0], got: 0, sp: 0, bob: null })
    const sk = { de: 0.25, vua: 0.55, kho: 0.85 }[o.sk] ?? 0.55; this.bots = men.map(() => new Bot(sk, this.r)); this.me = men.map(() => ({ ...body(), inp: blank(), last: blank(), first: true, lv: WARES.map((w) => (reg && (w.id === 'can' || w.id === 'sung') ? 1 : 0)), gear: reg ? [0, 1] : [], cash, am: TOOLS.map((t) => t.mag), cd: 0, ld: 0, bk: 0, lj: 0, safe: 0, calm: 9, slow: 0, hold: 0, used: false, line: null, bt: 0, say: [0, ''], ink: 0, kills: 0, best: 0 }))
    this.state = { relic: { st: 0, x: 0, z: 0, a: -1 }, mode, reg, phase: 'fish', t: 0, left: 0, cash, earn: 0, quota: 0, lives: 0, lv: WARES.map(() => 0), men, fish: [], drops: [], shots: [], luck: { st: 0, t: 0, p: 0, in: [] }, pots: [], boss: null, ok: 0, note: '', win: -1, ev: this.ev.list }; this.land(reg)
  }
  get duo() { return this.state.mode === 'duel' }
  bot(i: number) { const w = this.state.men[i]; return !w.id || this.off.has(w.id) || !!this.ctx.players.find((p) => p.id === w.id)?.bot }
  private buzz(i: number, v: number | number[]) { if (!this.bot(i)) this.ctx.vibrate(this.state.men[i].id, v) }
  say(i: number, t: Text) { this.me[i].say = [this.me[i].say[0] + 1, t] }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const w = this.state.men.find((q) => q.id === id); if (!w) return; const q = this.me[w.i]; q.first = true; q.inp = { ...q.last, mx: 0, my: 0, f: false, u: false }; this.bots[w.i].reset() }
  lvl(i: number, id: string) { const k = WNO[id]; return WARES[k].coop ? (this.duo ? (id === 'bep' && !open(this.state.reg, 'bep') ? 0 : 1) : this.state.lv[k]) : this.me[i].lv[k] }
  has(i: number, tl: number) { return tl === FIST || this.me[i].gear.includes(tl) }
  slots(i: number) { return SLOT0 + this.lvl(i, 'ba') }
  purse(i: number) { return this.duo ? this.me[i].cash : this.state.cash }
  input(id: string, d: any) {
    const w = this.state.men.find((q) => q.id === id); if (!w || !d || typeof d !== 'object' || this.off.has(id)) return; const q = this.me[w.i], p = q.inp, n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), c = (v: any, o: number) => (Number.isSafeInteger(v) && v >= 0 ? v : o)
    Object.assign(p, { mx: n(d.mx), my: n(d.my), f: !!d.f, z: !!d.z, u: !!d.u, j: c(d.j, p.j), r: c(d.r, p.r), b: c(d.b, p.b), tl: clamp(c(d.tl, p.tl), 0, TOOLS.length - 1), buy: c(d.buy, p.buy), w: c(d.w, p.w), g: c(d.g, p.g), gc: clamp(c(d.gc, p.gc), 0, 2), h: c(d.h, p.h), hc: c(d.hc, p.hc) }); if (d.sp === w.sp && Number.isFinite(d.y) && Number.isFinite(d.p)) { p.y = wrapAngle(d.y % 1000); p.p = clamp(d.p, -1.4, 1.45) }
    if (q.first) { q.first = false; q.last = { ...p } }
  }

  // ---- Lên đảo mới
  private land(reg: number) {
    const s = this.state, R = REGIONS[reg], n = s.men.length; s.reg = reg; this.W = isleOf(reg); s.phase = 'fish'; s.t = 0; s.left = s.mode === 'trip' ? R.time : this.span; s.quota = s.mode === 'duel' ? 0 : Math.round((R.quota * (0.55 + 0.45 * n) * this.hard) / 10) * 10; s.earn = 0; s.lives = 2 + n; s.boss = null; s.relic = { st: 0, x: 0, z: 0, a: -1 }; s.ok = 0; s.luck = { st: 0, t: 0, p: 0, in: [] }; this.bets = []; s.pots = POTS.map(() => ({ ks: [], t: 0, q: 1, w: 0 })); this.beasts = []; this.loose = []; this.spit = []; this.bombs = []
    s.men.forEach((m, i) => { const q = this.me[i]; m.bag = []; m.hd = m.ck = m.hg = 0; m.sc = [0, 0]; m.dn = 0; m.hp = m.mx = HPMAX + 40 * this.lvl(i, 'ao'); this.place(m, (i % 2 ? 0.6 : -0.6), this.W.pier - 2 - i * 0.8); q.am = TOOLS.map((t) => t.mag); this.bots[i].reset() }); for (let i = 0; i < 9 + n; i++) this.spawn(); for (let i = 0; i < this.shells(); i++) this.shell(); this.ev.push('land', { a: reg })
  }
  private shells() { return (this.state.reg ? 5 : 10) + this.state.men.length * 2 }
  /** Sò ốc dạt vào mép nước. */
  private shell() { const w = this.W; for (let t = 0; t < 12; t++) { const a = this.r() * 6.283, d = w.shore(a) - 0.7 - this.r() * 3.2, x = sin(a) * d, z = cos(a) * d; if (w.rocks.some((o) => hypot(o.x - x, o.z - z) < o.r + 0.5) || (abs(x) < 1.8 && z > 8)) continue; const k = this.r() < 0.5 ? 0 : this.r() < 0.7 ? 1 : 2, v = SHELL[k].v * (1 + this.state.reg); this.loose.push({ n: this.id++, x, y: w.h(x, z) + 0.12, z, vx: 0, vy: 0, vz: 0, t: 1, it: { k, s: 1, c: 4, x: 1, v, b: v, t: 0 } }); return } }
  private place(m: Man, x: number, z: number) { const q = this.me[m.i]; Object.assign(q, { x, z, y: this.W.floor(x, 2, z), vx: 0, vy: 0, vz: 0, gr: true, sw: false, line: null, hold: 0, ld: 0, slow: 0, ink: 0, calm: 9 }); this.drop(m); m.bob = null; m.sp++; m.x = x; m.y = q.y; m.z = z; m.yaw = q.inp.y = z > 9 ? 0 : atan2(-x, -z); m.pitch = q.inp.p = 0; m.ca = 0 }
  private beast(k: number, x: number, y: number, z: number, st: number, s = 1): Beast { const f = FISH[k], hp = Math.round(f.hp * (0.7 + s * 0.3) * this.hard * (this.duo ? 0.8 : 1)); const b: Beast = { n: this.id++, k, x, y, z, yaw: this.r() * 6, s, st, hp, mx: hp, w: 0, r: 0, vx: 0, vy: 0, vz: 0, t: 0, cd: 1 + this.r(), to: -1, combo: 0, air: 0, gr: false, tx: x, tz: z, spd: 0, by: -1 }; this.beasts.push(b); return b }
  private spawn() { const s = this.state, pool = REGIONS[s.reg].pool, luck = max(...s.men.map((m) => this.lvl(m.i, 'moi'))), wt = pool.map(([id, w]) => (FISH.find((f) => f.id === id)!.rare ? w * (1 + luck * 0.5) : w)), k = this.pick(wt), a = this.r() * 6.283, d = this.W.shore(a) + 4 + this.r() * 7, u = this.r(); this.beast(FISH.findIndex((f) => f.id === pool[k][0]), sin(a) * d, DIVE, cos(a) * d, 0, u > 0.95 ? 1.7 : 0.8 + this.r() * 0.5) }
  private pick(w: number[]) { let t = this.r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((t -= w[i]) <= 0) return i; return 0 }

  step(dt: number) {
    const s = this.state; s.t += dt; if (s.phase === 'over') { if (s.t > 6 && !this.ended) { this.ended = true; this.finish() } this.sync(); return }
    s.men.forEach((m) => this.man(m, dt)); for (const b of [...this.beasts]) b.st === 3 ? this.ashore(b, dt) : b.st === 4 ? this.dangle(b) : this.swim(b, dt); this.stuff(dt); this.cook(dt); this.basin(dt); if (s.boss) this.titan(s.boss, dt)
    if ((this.spawnT -= dt) <= 0) { this.spawnT = 1.6; if (this.beasts.filter((b) => b.st < 2).length < 9 + s.men.length) this.spawn(); if (this.loose.filter((d) => d.it.c === 4).length < this.shells()) this.shell() }
    if (s.phase === 'fish') { s.left -= dt; s.ok = s.quota && s.earn >= s.quota ? 1 : 0; if (s.left <= 0) { if (s.mode !== 'trip') this.over(1); else if (s.ok) this.call(); else this.over(0) } }
    else if (s.phase === 'rest') { s.left -= dt; if (s.left <= 0) s.relic.st === 1 || s.relic.st === 2 ? this.hand() : this.sail() }
    this.sync()
  }
  private sync() { const s = this.state; s.fish = this.beasts.map((b) => ({ n: b.n, k: b.k, x: round(b.x), y: round(b.y), z: round(b.z), yaw: round(b.yaw), s: round(b.s), st: b.st, hp: Math.ceil(b.hp), mx: b.mx, w: round(b.w), r: round(b.r) })); s.drops = this.loose.map((d) => ({ n: d.n, x: round(d.x), y: round(d.y), z: round(d.z), it: d.it })); s.shots = [...this.spit.map((d) => ({ n: d.n, x: round(d.x), y: round(d.y), z: round(d.z), c: d.c })), ...this.bombs.map((d, i) => ({ n: -1 - i, x: round(d.x), y: round(d.y), z: round(d.z), c: 9 }))] }
  private over(win: number) { const s = this.state; s.phase = 'over'; s.t = 0; s.win = win; if (this.duo) { const b = [...s.men].sort((a, b) => b.got - a.got)[0]; s.note = msg('{0} là vua chài!', b.name) } else s.note = s.mode === 'free' ? msg('Hết ngày! Cả nhóm kiếm {0} đồng', s.earn) : win ? 'Câu được cá hoá rồng! Cả làng mở hội!' : s.boss ? 'Trùm quậy tan bến cá rồi!' : 'Hết giờ mà chưa đủ tiền ghe!'; this.ev.push('over', { a: win }) }
  private finish() { const s = this.state, rows = s.men.filter((m) => m.id).sort((a, b) => b.got - a.got); this.ctx.end({ title: s.note, rows: rows.map((m) => ({ id: m.id, name: m.name, color: this.ctx.players.find((p) => p.id === m.id)!.color, rank: this.duo ? 1 + rows.findIndex((q) => q.got === m.got) : 1, detail: msg('{0} đồng, hạ {1} con', m.got, this.me[m.i].kills) })) }) }
  private sail() { const s = this.state; if (s.reg >= REGIONS.length - 1) this.over(1); else this.land(s.reg + 1) }

  // ---- Người chơi
  private man(m: Man, dt: number) {
    const s = this.state, q = this.me[m.i], w = this.W; if (this.bot(m.i)) this.bots[m.i].think(this, m, q, dt); const n = q.inp, o = q.last; q.cd -= dt; q.bk = max(0, q.bk - dt); q.lj -= dt; q.safe -= dt; q.calm += dt; q.slow = max(0, q.slow - dt); q.ink = max(0, q.ink - dt)
    if (m.dn > 0) { m.mv = 0; m.ca = 0; const pal = s.men.some((e) => e !== m && !e.dn && this.me[e.i].inp.u && hypot(e.x - m.x, e.z - m.z) < REACH); q.hold = pal ? q.hold + dt : max(0, q.hold - dt); m.dn -= dt; if (q.hold > 1.8) { m.dn = 0; m.hp = m.mx * 0.5; q.safe = 2; q.hold = 0; this.ev.push('up', { a: m.i }) } else if (m.dn <= 0) { m.dn = 0; m.hp = m.mx; q.safe = 3; if (s.phase === 'boss') s.lives--; if (s.lives <= 0 && s.phase === 'boss') { this.over(0); return } this.place(m, m.i % 2 ? 1.2 : -1.2, -3) } q.last = { ...n }; return }
    m.yaw = n.y; m.pitch = n.p; if (q.calm > 6) m.hp = min(m.mx, m.hp + 5 * dt); const zoom = n.z && !!TOOLS[m.tl].zoom && q.ld <= 0; m.zm = zoom ? 1 : 0
    if (n.j !== o.j) q.lj = 0.14; const J = q.lj > 0 && (q.gr || q.sw); if (J) q.lj = 0; walk(w, q, n.mx, n.my, m.yaw, this.speed(m), J, dt); m.x = q.x; m.y = q.y; m.z = q.z; m.mv = hypot(q.vx, q.vz); m.gr = q.gr ? 1 : 0; m.sw = q.sw ? 1 : 0
    if (n.tl !== m.tl && this.has(m.i, n.tl) && !q.line) { this.drop(m); m.tl = n.tl; q.ld = 0; q.cd = max(q.cd, 0.3); m.bob = null; m.ca = 0 }
    if (n.buy !== o.buy) n.w >= 100 ? this.resell(m, n.w - 100) : this.buy(m, n.w); if (n.hc !== o.hc && m.bag[n.h]) m.hd = n.h; if (n.g !== o.g) this.stake(m, n.gc); m.hd = clamp(m.hd, 0, max(0, m.bag.length - 1)); this.roast(m, dt); if (n.b !== o.b && this.lvl(m.i, 'min') && q.bk <= 0) { q.bk = this.lvl(m.i, 'min') > 1 ? 11 : 18; const c = cos(m.pitch + 0.25); this.bombs.push({ x: m.x, y: m.y + EYE, z: m.z, vx: sin(m.yaw) * c * 12, vy: sin(m.pitch + 0.25) * 12 + 2, vz: cos(m.yaw) * c * 12, t: 2.2, by: m.i }); this.ev.push('toss', { a: m.i }) }
    this.use(m, q, dt); if (m.tl === 0) this.rod(m, q, dt); else if (TOOLS[m.tl].hand) this.melee(m, q); else this.gun(m, q, dt); q.last = { ...n }
  }
  speed(m: Man) { const q = this.me[m.i]; return WALK * (m.zm ? 0.55 : 1) * (q.slow > 0 ? 0.5 : 1) * (q.line ? 0.45 : 1) }
  hurt(i: number, d: number, x: number, z: number) { const m = this.state.men[i], q = this.me[i]; if (m.dn || q.safe > 0 || this.state.phase === 'over') return; m.hp -= d; q.calm = 0; q.safe = 0.35; const l = hypot(m.x - x, m.z - z) || 1; q.vx += ((m.x - x) / l) * 5; q.vz += ((m.z - z) / l) * 5; this.ev.push('hurt', { a: i, x: round(x), z: round(z) }); this.buzz(i, 70); if (m.hp <= 0) { m.hp = 0; m.dn = this.state.men.length > 1 ? 12 : 5; q.hold = 0; this.cut(m, q); m.zm = 0; for (const it of m.bag.splice(0, 1)) this.toss(it, m.x, m.y + 1, m.z); const R = this.state.relic; if (R.st === 2 && R.a === i) { const a = atan2(m.x, m.z), l = min(hypot(m.x, m.z), this.W.shore(a) - 2); Object.assign(R, { st: 1, x: round(sin(a) * l), z: round(cos(a) * l), a: -1 }) } this.ev.push('down', { a: i }); this.buzz(i, [100, 50, 200]) } }
  private cut(m: Man, q: Self) { this.drop(m); if (q.line) { const b = this.beasts.find((e) => e.n === q.line!.n); if (b) this.free(b); q.line = null } for (const b of this.beasts) if (b.to === m.i) this.free(b); m.bob = null; m.ca = 0 }
  private free(b: Beast) { b.st = 0; b.to = -1; b.y = DIVE; b.spd = 5; b.cd = 5; const a = atan2(b.x, b.z), d = this.W.shore(a) + 9; b.tx = sin(a) * d; b.tz = cos(a) * d }

  /** Cần câu: giữ để lấy đà, thả ra để quăng, phao chìm thì bấm, rồi giữ để quay dây. */
  private rod(m: Man, q: Self, dt: number) {
    const n = q.inp, o = q.last, w = this.W, tap = n.f && !o.f, lv = max(0, this.lvl(m.i, 'can') - 1)
    if (m.hg) { if (tap) { this.drop(m); q.cd = 0.5 } return }
    if (q.line) {
      const L = q.line, b = this.beasts.find((e) => e.n === L.n); if (!b) { q.line = null; m.bob = null; return } const f = FISH[b.k], pull = min(1.1, f.pull * (0.8 + b.s * 0.2)) * (1 - lv * 0.12)
      if ((L.t -= dt) <= 0) { L.sg = !L.sg; L.t = L.sg ? 0.6 + this.r() * 0.9 * (0.5 + pull) : 0.9 + this.r() * 1.3; if (L.sg) this.buzz(m.i, 30) }
      if (n.f) { L.ten += dt * (L.sg ? 0.5 + pull * 0.95 : 0.1 + pull * 0.16); L.d -= dt * (4 + lv * 1.1) * (L.sg ? 0.3 : 1) * (L.ten > 0.5 && L.ten < 0.88 ? 1.6 : 1) } else { L.ten = max(0, L.ten - dt * 0.8); L.d = min(L.d0 + 4, L.d + dt * (L.sg ? pull * 2.6 : 0.2)) }
      if (L.ten >= 1) { this.free(b); q.line = null; m.bob = null; q.cd = 0.7; this.say(m.i, 'Đứt dây! Cá giật mạnh thì thả tay ra'); this.ev.push('snap', { a: m.i }); this.buzz(m.i, [60, 40, 60]); return }
      const a = atan2(b.x - m.x, b.z - m.z) + sin(this.state.t * 2.3 + b.n) * dt * (L.sg ? 1.2 : 0.4), d = max(1.6, L.d); let X = m.x + sin(a) * d, Z = m.z + cos(a) * d; if (w.h(X, Z) > -0.4) { const k = atan2(X, Z), e = w.shore(k) + 1.2; X = sin(k) * e; Z = cos(k) * e } b.yaw = atan2(X - b.x, Z - b.z) || b.yaw; b.x += (X - b.x) * min(1, dt * 6); b.z += (Z - b.z) * min(1, dt * 6); b.y = -0.45; m.bob = [b.x, 0, b.z, 3]
      if (L.d <= 1.8) { q.line = null; m.bob = null; q.cd = 0.4; b.st = 4; b.to = m.i; b.by = m.i; b.w = 0; m.hg = b.n; this.dangle(b); this.ev.push('hang', { a: m.i, b: b.k, x: round(b.x), y: 0, z: round(b.z) }); this.buzz(m.i, 90) } return
    }
    if (m.bob) {
      if (m.bob[3] === 0) { if ((q.bt -= dt) <= 0) { if (w.floor(m.bob[0], 1, m.bob[2]) > -0.25) { m.bob = null; q.cd = 0.3; this.say(m.i, 'Phao rớt trên cạn, quăng ra nước nhé'); return } m.bob[3] = 1; q.bt = max(0.5, 2.6 - this.lvl(m.i, 'moi') * 0.45) * (0.6 + this.r() * 0.8); this.ev.push('plop', { x: m.bob[0], y: 0, z: m.bob[2] }) } return }
      if (hypot(m.bob[0] - m.x, m.bob[2] - m.z) > 24) { this.cut(m, q); return }
      const b = this.beasts.find((e) => e.to === m.i); if (!b && (q.bt -= dt) <= 0) { const c = this.beasts.filter((e) => e.st === 0 && e.cd <= 0), z = c.sort((a, e) => hypot(a.x - m.bob![0], a.z - m.bob![2]) / (FISH[a.k].rare ? 1 + this.lvl(m.i, 'moi') * 0.4 : 1) - hypot(e.x - m.bob![0], e.z - m.bob![2]) / (FISH[e.k].rare ? 1 + this.lvl(m.i, 'moi') * 0.4 : 1))[0]; if (z) { z.to = m.i; z.st = 1; z.cd = 0 } else q.bt = 0.5 }
      if (tap) { if (b && m.bob[3] === 2) { const good = b.t < 0.35; b.st = 2; b.to = -1; const d = max(4, hypot(b.x - m.x, b.z - m.z)); q.line = { n: b.n, ten: 0.15, d: good ? d * 0.7 : d, d0: d, sg: true, t: 0.8 }; if (good) { b.hp = Math.ceil(b.hp * 0.8); this.say(m.i, 'Giật đẹp!') } this.ev.push('hook', { a: m.i, b: good ? 1 : 0 }); this.buzz(m.i, 60) } else { this.cut(m, q); q.cd = 0.35 } } return
    }
    if (n.f && q.cd <= 0 && !q.sw) m.ca = min(1, m.ca + dt / 1.05); else if (m.ca > 0) { const d = 4 + m.ca * 14, c = max(0.35, cos(m.pitch)); m.bob = [m.x + sin(m.yaw) * d * c, 0, m.z + cos(m.yaw) * d * c, 0]; q.bt = 0.35 + m.ca * 0.4; m.ca = 0; this.ev.push('cast', { a: m.i, x: round(m.bob[0]), z: round(m.bob[2]) }) }
  }
  /** Cá treo lủng lẳng trên ngọn cần, đi đâu theo đó. */
  private dangle(b: Beast) { const m = this.state.men[b.to]; if (!m || m.hg !== b.n) { b.st = 3; b.gr = false; b.vx = b.vy = b.vz = 0; b.t = 0; return } b.x = m.x + sin(m.yaw) * 1.9; b.z = m.z + cos(m.yaw) * 1.9; b.y = m.y + 1; b.yaw = m.yaw; b.t = 0 }
  /** Thả con cá đang treo xuống đất. Trước mặt là nước thì hất vào phía trong. */
  drop(m: Man) {
    if (!m.hg) return; const b = this.beasts.find((e) => e.n === m.hg); m.hg = 0; if (!b) return; let x = m.x + sin(m.yaw) * 3.2, z = m.z + cos(m.yaw) * 3.2; if (this.W.floor(x, m.y + 0.3, z) < 0.15) { const r = hypot(m.x, m.z) || 1, d = max(0, min(r - 1.9, this.W.shore(atan2(m.x, m.z)) - 2.4)); x = (m.x / r) * d; z = (m.z / r) * d }
    const vy = 2.4, y = m.y + 1.1, t = (vy + Math.sqrt(vy * vy + 2 * G * 1)) / G; Object.assign(b, { st: 3, to: -1, by: m.i, y, vx: (x - b.x) / t, vz: (z - b.z) / t, vy, t: 0, air: 1, gr: false, combo: 0, cd: 0.5, w: 0 }); this.ev.push('drop', { a: m.i, b: b.k, x: round(b.x), y: round(y), z: round(b.z) })
  }
  /** Tay không hoặc dao: đánh con gần nhất trước mặt. */
  private melee(m: Man, q: Self) {
    const T = TOOLS[m.tl]; if (!q.inp.f || q.cd > 0) return; q.cd = 1 / T.rate; const s = sin(m.yaw), c = cos(m.yaw), z = 1 + 0.12 * this.lvl(m.i, 'dan'); let b: Beast | null = null, bd = 1e9; for (const e of this.beasts) if (e.st === 3) { const dx = e.x - m.x, dz = e.z - m.z, d = hypot(dx, dz), l = FISH[e.k].s * e.s * 0.35; if (d < T.far + l && abs(e.y - m.y - 0.6) < 2 && (d < 0.9 || (dx * s + dz * c) / d > 0.62) && d < bd) { bd = d; b = e } }
    const B = this.state.boss, hitB = !b && B && B.hp > 0 && hypot(B.x - m.x, B.z - m.z) < T.far + REGIONS[this.state.reg].boss.s * 0.22 && B.y < m.y + 2; this.ev.push('swing', { a: m.i, b: m.tl * 2 + (b || hitB ? 1 : 0), x: round(b?.x ?? m.x + s * 1.4), y: round((b?.y ?? m.y + 0.8) + 0.2), z: round(b?.z ?? m.z + c * 1.4) }); if (b) this.strike(b, T.dmg * z, m, s, c, T); else if (hitB) this.wound(T.dmg * z, m)
  }
  /** Giật cá bay lên trời, rơi xuống bãi. */
  yank(b: Beast, x: number, z: number, by: number, vy = 12.5 + this.r() * 2) { let r = hypot(x, z) || 1, X = x * (1 - 3.6 / r), Z = z * (1 - 3.6 / r); r = hypot(X, Z); const e = this.W.shore(atan2(X, Z)) - 3; if (r > e) { X *= e / r; Z *= e / r } X += (this.r() - 0.5) * 3; Z += (this.r() - 0.5) * 3; const t = (2 * vy) / G; Object.assign(b, { st: 3, to: -1, y: 0, vx: (X - b.x) / t, vz: (Z - b.z) / t, vy, t: 0, air: 1, gr: false, combo: 0, cd: 1.2 + this.r(), by, w: 0 }); this.ev.push('yank', { x: round(b.x), y: 0, z: round(b.z), a: by, b: b.k }) }

  private gun(m: Man, q: Self, dt: number) {
    const n = q.inp, o = q.last, T = TOOLS[m.tl]; if (q.ld > 0) { if ((q.ld -= dt) <= 0) { q.am[m.tl] = T.mag; q.ld = 0 } return }
    if (q.am[m.tl] <= 0 || (n.r !== o.r && q.am[m.tl] < T.mag)) { q.ld = T.load; this.ev.push('load', { a: m.i, b: m.tl }); return } if (!n.f || (!T.auto && o.f && !this.bot(m.i)) || q.cd > 0) return
    q.cd = 1 / T.rate; q.am[m.tl]--; const ey = m.y + EYE - (m.sw ? 0.7 : 0), sp = T.zoom ? (m.zm ? 0.001 : T.spread) : T.spread * (1 + min(1, m.mv / WALK) * 0.6), hits: number[][] = []; const near = this.bot(m.i) ? 0 : 0.07; let hit = 0
    for (let k = 0; k < T.n; k++) { const a = this.r() * 6.283, u = Math.sqrt(this.r()) * sp, y = m.yaw + cos(a) * u, p = m.pitch + sin(a) * u, dx = sin(y) * cos(p), dy = sin(p), dz = cos(y) * cos(p), c = this.trace(m.x, ey, m.z, dx, dy, dz, T.far, near); hits.push([round(m.x + dx * c.t), round(ey + dy * c.t), round(m.z + dz * c.t)]); const far = T.n > 1 ? clamp(1.25 - c.t / T.far, 0.3, 1) : 1, d = T.dmg * far * (1 + 0.35 * this.lvl(m.i, 'dan')); if (c.b) { hit = 1; this.strike(c.b, d, m, dx, dz, T) } else if (c.boss) { hit = 1; this.wound(d, m) } }
    this.ev.push('shot', { a: m.i, b: m.tl * 2 + hit, x: hits[0][0], y: hits[0][1], z: hits[0][2] })
  }
  trace(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, pad = 0) {
    let t = this.W.ray(x, y, z, dx, dy, dz, far), b: Beast | null = null, boss = false; const ball = (X: number, Y: number, Z: number, r: number) => { const ox = X - x, oy = Y - y, oz = Z - z, u = ox * dx + oy * dy + oz * dz; if (u < 0) return 1e9; const d = ox * ox + oy * oy + oz * oz - u * u, R = r * r; return d > R ? 1e9 : u - Math.sqrt(R - d) }
    for (const e of this.beasts) { if (e.st === 4) continue; const l = FISH[e.k].s * e.s, s = sin(e.yaw) * l * 0.25, c = cos(e.yaw) * l * 0.25; for (const k of [1, -1]) { const u = ball(e.x + s * k, e.y + (e.st === 3 ? l * 0.18 : 0.1), e.z + c * k, l * 0.27 + 0.07 + pad); if (u < t) { t = u; b = e } } }
    const B = this.state.boss; if (B && B.hp > 0) { const l = REGIONS[this.state.reg].boss.s; for (const k of [-0.3, 0, 0.3]) { const u = ball(B.x + sin(B.yaw) * l * k, B.y, B.z + cos(B.yaw) * l * k, l * 0.17); if (u < t) { t = u; b = null; boss = true } } } return { t, b, boss }
  }
  private strike(b: Beast, d: number, m: Man, dx: number, dz: number, T: (typeof TOOLS)[number]) {
    const f = FISH[b.k], air = b.st === 3 && !b.gr; if (b.st < 3) { if (T.id === 'lao') { for (const e of this.state.men) if (this.me[e.i].line?.n === b.n) { this.me[e.i].line = null; e.bob = null } b.hp = max(1, b.hp - d); this.yank(b, m.x, m.z, m.i); return } d *= 0.35 }
    if (f.mood === 'giap' && !air) d *= 0.25; if (air) d *= 1.35; b.hp -= d; b.by = m.i; if (b.st === 3) { if (air) b.combo++; b.vy = max(b.vy, 0) + (T.n > 1 ? 1.5 : T.id === 'tieulien' ? 1.7 : T.hand ? 2.4 : 4.4) / (0.7 + f.s * 0.3); b.vy = min(b.vy, 10); b.vx += dx * 0.7; b.vz += dz * 0.7; b.gr = false; b.air = 1 } if (b.hp <= 0) this.slay(b, m.i, air)
  }
  slay(b: Beast, by: number, air: boolean) {
    if (!this.beasts.includes(b)) return; this.beasts = this.beasts.filter((e) => e !== b); const x = (air ? 1.25 : 1) + min(0.6, b.combo * 0.06), v = Math.round(FISH[b.k].v * b.s * b.s * x), it: Item = { k: b.k, s: b.s, c: 0, x, v, b: v, t: 0 }; for (const e of this.state.men) if (this.me[e.i].line?.n === b.n) { this.me[e.i].line = null; e.bob = null }
    this.loose.push({ n: this.id++, x: b.x, y: b.y, z: b.z, vx: b.vx * 0.4, vy: max(2, b.vy), vz: b.vz * 0.4, t: 0, it }); if (by >= 0) { this.me[by].kills++; if (air) this.say(by, b.combo > 2 ? msg('Hất tung x{0}!', b.combo) : 'Hạ trên không!') } this.ev.push('kill', { x: round(b.x), y: round(b.y), z: round(b.z), a: by, b: b.k })
  }
  private toss(it: Item, x: number, y: number, z: number) { this.loose.push({ n: this.id++, x, y, z, vx: (this.r() - 0.5) * 3, vy: 4, vz: (this.r() - 0.5) * 3, t: 0, it }) }

  // ---- Làm việc trên đảo
  /** Bấm nút Dùng ở đây thì được gì. */
  useAt(m: Man): { u: Use; i: number } {
    const s = this.state, near = (p: { x: number; z: number }, r = REACH) => hypot(p.x - m.x, p.z - m.z) < r, raw = m.bag.some((b) => b.c === 0), no = { u: '' as Use, i: 0 }
    const p = s.men.findIndex((e) => e !== m && e.dn > 0 && near(e)); if (p >= 0) return { u: 'cuu', i: p }; if (s.relic.st === 1 && near(s.relic, 2.6)) return { u: 'vat', i: 0 }; if (s.relic.st === 2 && s.relic.a === m.i && near(ELDER, 2.8)) return { u: 'nop', i: 0 }
    if (m.bag.length < HOLD) { let b = -1, bd = REACH; this.loose.forEach((d, i) => { const l = hypot(d.x - m.x, d.z - m.z); if (l < bd && d.it.c < 4 && abs(d.y - m.y) < 2.2 && d.t > 0.35) { bd = l; b = i } }); if (b >= 0) return { u: 'nhat', i: b } }
    if (m.sc[0] < POUCH) { const i = this.loose.findIndex((d) => d.it.c === 4 && hypot(d.x - m.x, d.z - m.z) < REACH); if (i >= 0) return { u: 'so', i } }
    for (let i = 0; i < POTS.length; i++) if (this.lvl(m.i, 'bep') > i && near(POTS[i])) { const P = s.pots[i]; if (P.ks.length === 3) { if (P.t >= POT.cook) return m.bag.length < HOLD ? { u: 'muc', i } : no; return P.w <= 0 ? { u: 'khuay', i } : no } if (raw) return { u: 'nau', i } }
    if (near(SHOP, 2.9) && (m.bag.length || m.sc[0])) return { u: 'ban', i: 0 }; if (this.W.hot(m.x, m.z)) { const i = m.bag.findIndex((b, j) => j !== m.hd && b.c === 0); if (i >= 0) return { u: 'doi', i } } if (open(s.reg, 'thau') && near(LUCK, 2.6) && m.bag[m.hd]?.c < 3) return { u: 'thu', i: 0 }
    if (near(HORN) && s.mode === 'trip') { if (s.phase === 'fish' && s.ok) return { u: 'goi', i: 0 }; if (s.phase === 'rest' && s.relic.st === 3) return { u: 'di', i: 0 } } return no
  }
  private use(m: Man, q: Self, dt: number) {
    if (!q.inp.u) { q.used = false; return } const { u, i } = this.useAt(m), s = this.state; if (!u || u === 'cuu') return
    if (u === 'goi' || u === 'di') { if (q.used) return; if ((q.hold += dt) < 0.7) return; q.hold = 0; q.used = true; u === 'goi' ? this.call() : this.sail(); return }
    const pick = u === 'nhat' || u === 'so'; if (q.used && !pick) return; if (pick && q.used && q.hold > 0) { q.hold -= dt; return } q.used = true; const raw = () => m.bag.splice(m.bag[m.hd]?.c === 0 ? m.hd : m.bag.findIndex((b) => b.c === 0), 1)[0], at = (p: { x: number; z: number }) => ({ x: p.x, y: 1, z: p.z, a: m.i })
    if (u === 'nhat') { q.hold = 0.25; const d = this.loose.splice(i, 1)[0]; m.bag.push(d.it); this.ev.push('pick', { a: m.i, b: d.it.k }) }
    if (u === 'so') { q.hold = 0.22; const d = this.loose.splice(i, 1)[0]; m.sc = [m.sc[0] + 1, m.sc[1] + d.it.v]; this.ev.push('shell', { a: m.i, b: d.it.k }) }
    if (u === 'doi') m.hd = i
    if (u === 'vat') { s.relic.st = 2; s.relic.a = m.i; this.ev.push('relic', { a: m.i, b: s.reg }) }
    if (u === 'nop') this.hand()
    if (u === 'nau') { const P = s.pots[i]; P.ks.push(raw()); if (P.ks.length === 3) { P.t = 0; P.q = 1; P.w = POT.stir } this.ev.push('pot', at(POTS[i])) }
    if (u === 'khuay') { const P = s.pots[i]; P.q = min(1.3, P.q + 0.1); P.w = POT.stir; this.ev.push('stir', at(POTS[i])) }
    if (u === 'muc') { const P = s.pots[i], d = dishOf(P.ks.map((b) => b.k)); const v = Math.round(P.ks.reduce((a, b) => a + b.v, 0) * DISH[d].x * P.q); m.bag.push({ k: d, s: 1, c: 2, x: P.q, v, b: v, t: 0 }); s.pots[i] = { ks: [], t: 0, q: 1, w: 0 }; this.say(m.i, DISH[d].name); this.ev.push('take', { ...at(POTS[i]), b: 1 }) }
    if (u === 'ban') { const v = m.bag.reduce((a, b) => a + b.v, m.sc[1]); m.bag = []; m.sc = [0, 0]; this.pay(m, v); this.ev.push('sell', { a: m.i, b: v }) }
  }
  /** Ông Tư nhận vật của trùm, từ đây mới ra khơi sang đảo sau được. */
  private hand() { const s = this.state; s.relic.st = 3; s.left = 40; this.ev.push('give', { a: s.relic.a, b: s.reg, x: ELDER.x, y: 1, z: ELDER.z }); this.ctx.setSave('r', min(REGIONS.length - 1, s.reg + 1), 'max') }
  private pay(m: Man, v: number) { const s = this.state; if (this.duo) this.me[m.i].cash += v; else s.cash += v; s.earn += v; m.got += v; this.me[m.i].best = max(this.me[m.i].best, v); if (s.phase === 'fish' && s.quota && !s.ok && s.earn >= s.quota) { s.ok = 1; this.ev.push('quota') } }
  price(i: number, w: number) { const W = WARES[w], l = W.coop ? this.state.lv[w] : this.me[i].lv[w]; return l < W.cost.length && !(W.coop && this.duo) ? W.cost[l] : 0 }
  /** Đai đeo mở dần theo đảo: chơi hết đảo đầu mới mua được mức một. */
  lock(i: number, w: number) { const s = this.state, id = WARES[w].id; if ((id === 'lo' || id === 'bep') && !open(s.reg, id)) return true; return WARES[w].id === 'ba' && s.mode === 'trip' && this.me[i].lv[w] >= s.reg + (s.phase === 'rest' ? 1 : 0) }
  buy(m: Man, w: number) { const s = this.state, q = this.me[m.i], W = WARES[w], c = W ? this.price(m.i, w) : 0; if (!W || !c || hypot(SHOP.x - m.x, SHOP.z - m.z) > 4) return false; if (this.purse(m.i) < c) { this.say(m.i, 'Chưa đủ tiền'); return false } if (this.lock(m.i, w)) { this.say(m.i, W.id === 'ba' ? 'Hạ trùm đảo này rồi mới có đai mới' : 'Đảo sau mới có món này'); return false } const fresh = W.tool !== undefined && !q.gear.includes(W.tool); if (fresh && q.gear.length >= this.slots(m.i)) { this.say(m.i, 'Hết ô đeo, bán bớt hoặc mua đai đeo'); return false } if (this.duo) q.cash -= c; else s.cash -= c; if (fresh) { q.gear.push(W.tool!); if (this.bot(m.i) || m.tl === FIST) this.ev.push('gear', { a: m.i, b: W.tool! }) } W.coop ? s.lv[w]++ : q.lv[w]++; if (W.id === 'ao') { m.mx += 40; m.hp += 40 } if (W.tool) q.am[W.tool] = TOOLS[W.tool].mag; if (W.id === 'can' && m.tl === FIST) { m.tl = 0; q.inp.tl = 0 } this.ev.push('buy', { a: m.i, b: w }); return true }
  /** Bán lại đồ nghề lấy bốn phần mười giá để trống ô. */
  private resell(m: Man, w: number) { const q = this.me[m.i], W = WARES[w]; if (!W || !W.tool || !q.gear.includes(W.tool) || hypot(SHOP.x - m.x, SHOP.z - m.z) > 4) return; const v = Math.round(W.cost[0] * 0.4); q.gear = q.gear.filter((t) => t !== W.tool); q.lv[w] = 0; if (this.duo) q.cash += v; else this.state.cash += v; if (m.tl === W.tool) { m.tl = FIST; q.inp.tl = FIST } this.ev.push('buy', { a: m.i, b: w }) }
  /** Cầm cá đứng sát lò là tự chín, bước ra là ngừng. */
  private roast(m: Man, dt: number) {
    m.ck = 0; if (m.dn || m.hg || !m.bag.length || !this.W.hot(m.x, m.z)) return; if (m.bag[m.hd]?.c > 1) { const j = m.bag.findIndex((b) => b.c === 0); if (j < 0) return; m.hd = j }
    const it = m.bag[m.hd], lv = this.lvl(m.i, 'lo'), a = it.t, end = GRILL.t3 + lv * 3, at = { x: round(m.x), y: 1, z: round(m.z), a: m.i }; m.ck = 1; if (a === 0) this.ev.push('sizzle', at); it.t = min(end + 0.1, a + dt * (1 + lv * 0.25)); it.v = Math.round(it.b * grillX(it.t, lv)); if (it.t >= GRILL.t1) it.c = 1
    if (a < GRILL.t1 && it.t >= GRILL.t1) { this.ev.push('ding', at); this.say(m.i, 'Chín vàng! Lùi ra kẻo cháy'); this.buzz(m.i, [40, 40, 40]) } if (a < end && it.t >= end) { this.ev.push('burn', at); this.say(m.i, 'Cháy đen thui!') }
  }
  // ---- Thau cá độ
  private bets: { a: number; c: number; it: Item }[] = []
  stake(m: Man, c: number) { const L = this.state.luck, it = m.bag[m.hd]; if (!open(this.state.reg, 'thau') || m.dn || !it || it.c > 2 || L.st > 1 || hypot(LUCK.x - m.x, LUCK.z - m.z) > 3) return; m.bag.splice(m.hd, 1); m.hd = 0; if (!L.st) { L.st = 1; L.t = SPIN.wait } this.bets.push({ a: m.i, c, it }); L.in = this.bets.map((b) => ({ a: b.a, c: b.c, k: b.it.c === 2 ? 100 + b.it.k : b.it.k, w: -1 })); this.ev.push('stake', { a: m.i, b: c, x: LUCK.x, y: 0.8, z: LUCK.z }) }
  private basin(dt: number) {
    const L = this.state.luck; if (!L.st || (L.t -= dt) > 0) return; if (L.st === 1) { L.st = 2; L.t = SPIN.run; L.p = Math.floor(this.r() * HOLES); this.ev.push('spin', { x: LUCK.x, y: 0.8, z: LUCK.z }); return } if (L.st === 3) { L.st = 0; L.t = 0; L.in = []; this.bets = []; return }
    L.st = 3; L.t = SPIN.show; const col = holeCol(L.p); this.bets.forEach((b, i) => { const w = b.c === col, m = this.state.men[b.a], v = w ? b.it.v * PAY[col] : 1, it: Item = w ? { ...b.it, v, b: b.it.b * PAY[col] } : { ...b.it, k: 0, c: 3, v, b: 1 }, l = hypot(m.x - LUCK.x, m.z - LUCK.z) || 1, d = min(3, max(1.9, l)), t = 0.8; L.in[i].w = w ? 1 : 0; this.loose.push({ n: this.id++, x: LUCK.x, y: 0.9, z: LUCK.z, vx: (((m.x - LUCK.x) / l) * d) / t, vy: 7.5, vz: (((m.z - LUCK.z) / l) * d) / t, t: 0, it }); this.say(b.a, w ? (col === 2 ? 'Trúng xanh! Giá gấp mười bốn' : 'Trúng! Giá gấp đôi') : 'Xui! Còn lại bộ xương'); this.buzz(b.a, w ? [60, 40, 60, 40, 120] : 80); this.ev.push('luck', { a: b.a, b: w ? (col === 2 ? 2 : 1) : 0, x: LUCK.x, y: 1, z: LUCK.z }) })
  }
  private cook(dt: number) { const s = this.state; s.pots.forEach((P, i) => { if (P.ks.length < 3 || P.t >= POT.cook) return; P.t += dt; if ((P.w -= dt) < -1.2) P.q = max(0.6, P.q - dt * 0.06); if (P.t >= POT.cook) this.ev.push('ding', { x: POTS[i].x, y: 1, z: POTS[i].z }) }) }

  // ---- Cá
  private swim(b: Beast, dt: number) {
    b.t += dt; b.cd -= dt; if (b.st === 2) return; const m = b.st === 1 ? this.state.men[b.to] : null; if (b.st === 1 && (!m?.bob || m.bob[3] === 0)) { this.free(b); return }
    if (m?.bob) { const dx = m.bob[0] - b.x, dz = m.bob[2] - b.z, d = hypot(dx, dz); if (m.bob[3] === 2) { if (b.t > 1.15) { m.bob[3] = 1; this.me[m.i].bt = 2.5; this.free(b); this.say(m.i, 'Hụt rồi, cá nhả mồi') } return } b.yaw += wrapAngle(atan2(dx, dz) - b.yaw) * min(1, dt * 5); const v = min(3.2 + this.lvl(m.i, 'moi') * 0.6, 0.6 + d * 1.6); b.x += (dx / (d || 1)) * v * dt; b.z += (dz / (d || 1)) * v * dt; b.y = min(-0.4, b.y + dt * 0.3); if (d < 0.35) { m.bob[3] = 2; b.t = 0; this.ev.push('bite', { a: m.i, x: m.bob[0], y: 0, z: m.bob[2] }); this.buzz(m.i, [40, 30, 90]) } return }
    if (hypot(b.tx - b.x, b.tz - b.z) < 0.8 || b.t > 7) { b.t = 0; const a = atan2(b.x, b.z) + (this.r() - 0.5) * 0.9, d = this.W.shore(a) + 3.4 + this.r() * 7; b.tx = sin(a) * d; b.tz = cos(a) * d; b.spd = 0.7 + this.r() * 0.9 } b.yaw += clamp(wrapAngle(atan2(b.tx - b.x, b.tz - b.z) - b.yaw), -dt * 2.4, dt * 2.4); const X = b.x + sin(b.yaw) * b.spd * dt, Z = b.z + cos(b.yaw) * b.spd * dt; if (this.W.h(X, Z) < -0.7) { b.x = X; b.z = Z } else { const a = atan2(b.x, b.z); b.tx = b.x + sin(a) * 4; b.tz = b.z + cos(a) * 4 } b.y += (DIVE - b.y) * min(1, dt * 2)
  }
  prey(x: number, z: number) { let b: Man | null = null, bd = 1e9; for (const m of this.state.men) { const d = hypot(m.x - x, m.z - z); if (!m.dn && d < bd) { bd = d; b = m } } return { m: b, d: bd } }
  private ashore(b: Beast, dt: number) {
    const f = FISH[b.k], w = this.W, l = f.s * b.s; b.t += dt; b.cd -= dt; if (!b.gr) { b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * (3 + abs(b.vy) * 0.6); const g = w.floor(b.x, b.y + 0.3, b.z) + l * 0.1; if (b.y <= g && b.vy <= 0) { if (g < -0.1) { this.beasts = this.beasts.filter((e) => e !== b); this.ev.push('gone', { x: round(b.x), y: 0, z: round(b.z), a: b.by, b: b.k }); return } if (b.air) this.ev.push('flop', { x: round(b.x), y: round(g), z: round(b.z) }); b.y = g; b.gr = true; b.air = 0; b.vy = b.vx = b.vz = 0; b.r = 0; b.combo = 0; b.cd = max(b.cd, 0.25) } }
    for (const o of w.rocks) { const d = hypot(b.x - o.x, b.z - o.z), q = o.r + l * 0.25; if (d < q && b.y < o.h) { b.x = o.x + ((b.x - o.x) / (d || 1)) * q; b.z = o.z + ((b.z - o.z) / (d || 1)) * q } }
    const { m, d } = this.prey(b.x, b.z), sea = b.t > 22, out = atan2(b.x, b.z); if (f.dmg && f.mood !== 'no' && m && d < 0.55 + l * 0.35 && abs(b.y - m.y) < 1.4 && b.t > 0.9) { this.hurt(m.i, f.dmg * (f.mood === 'can' || f.mood === 'kep' ? 1 : 0.5) * this.hard, b.x, b.z); if (f.mood === 'kep') this.me[m.i].slow = 1.6 }
    if (f.mood === 'no') { b.w = clamp((b.t - 2.2) / 3.6, 0, 1); if (b.w >= 1) { this.boom(b.x, b.y, b.z, 3.4, f.dmg * this.hard, b); return } } if (!b.gr) return
    if (f.mood === 'giat') { if (b.w > 0) { if ((b.w += dt / 0.9) >= 1) { b.w = 0; b.cd = 2.6; this.ev.push('zap', { x: round(b.x), y: round(b.y), z: round(b.z) }); for (const e of this.state.men) if (hypot(e.x - b.x, e.z - b.z) < 3.4 && e.y < b.y + 1.1) this.hurt(e.i, f.dmg * this.hard, b.x, b.z) } return } if (b.cd < 0 && d < 5) { b.w = 0.01; return } }
    if (f.mood === 'phun' && b.cd < 0 && m && d < 13) { b.cd = 2.1; b.yaw = atan2(m.x - b.x, m.z - b.z); this.spout(b.x, b.y + 0.4, b.z, m, 9.5, f.dmg * this.hard, f.sea ? 1 : 2); b.vy = 3; b.gr = false; return }
    if (f.mood === 'kep' && m && !sea) { b.yaw = atan2(m.x - b.x, m.z - b.z) + 1.3; const v = d > 0.7 ? 1.25 : 0; b.x += ((m.x - b.x) / (d || 1)) * v * dt; b.z += ((m.z - b.z) / (d || 1)) * v * dt; b.y = w.floor(b.x, b.y + 0.4, b.z) + l * 0.1; b.r = sin(b.t * 14) * 0.12; return }
    if (b.cd > 0) { b.r = sin(b.t * 18) * 0.25; return } const hunt = f.mood === 'can' && m && !sea, a = hunt ? atan2(m.x - b.x, m.z - b.z) : sea || this.r() < (f.mood === 'nhay' ? 0.55 : 0.25) ? out + (this.r() - 0.5) * 0.7 : this.r() * 6.283, v = hunt ? min(1.9, 0.6 + d * 0.4) : 0.6 + this.r() * 0.7, up = hunt ? 4.4 : f.mood === 'giap' ? 5.4 : 5 + this.r() * 3; b.yaw = a; b.vx = sin(a) * v; b.vz = cos(a) * v; b.vy = up; b.gr = false; b.cd = hunt ? 0.3 + this.r() * 0.35 : 0.25 + this.r() * 0.6; void PI
  }
  private spout(x: number, y: number, z: number, m: Man, v: number, d: number, c: number, off = 0) { const dx = m.x - x, dz = m.z - z, l = hypot(dx, dz) || 1, t = l / v, a = atan2(dx, dz) + off; if (this.spit.length < 40) { this.spit.push({ n: this.id++, x, y, z, c, vx: sin(a) * v, vz: cos(a) * v, vy: (m.y + 0.9 - y) / t + 4.5 * t, t: 0, d, by: -1 }); this.ev.push('spit', { x: round(x), y: round(y), z: round(z), b: c }) } }
  boom(x: number, y: number, z: number, R: number, d: number, src: Beast | null, by = -1) {
    if (src) this.beasts = this.beasts.filter((e) => e !== src); this.ev.push('boom', { x: round(x), y: round(y), z: round(z), b: R }); for (const e of [...this.beasts]) { if (e.st === 4) continue; const l = hypot(e.x - x, e.z - z); if (l > R + 0.6 || abs(e.y - y) > 3) continue; if (e.st < 3) { const m = by >= 0 ? this.state.men[by] : null; for (const q of this.state.men) if (this.me[q.i].line?.n === e.n) { this.me[q.i].line = null; q.bob = null } e.hp = max(1, e.hp - d); this.yank(e, m?.x ?? 0, m?.z ?? 0, by, 11 + this.r() * 4) } else { e.hp -= d; e.vy = 8; e.gr = false; e.air = 1; e.by = by; if (e.hp <= 0) this.slay(e, by, true) } }
    if (src) for (const m of this.state.men) { const l = hypot(m.x - x, m.z - z); if (l < R && abs(m.y - y) < 2.5) this.hurt(m.i, d * (1 - (l / R) * 0.5), x, z) } if (by >= 0 && this.state.boss && hypot(this.state.boss.x - x, this.state.boss.z - z) < R + 3) this.wound(d * 1.5, this.state.men[by])
  }
  private stuff(dt: number) {
    const w = this.W; for (const d of this.loose) { d.t += dt; if (d.it.c === 4) continue; const g = w.floor(d.x, d.y + 0.3, d.z), f = g < -0.15 ? -0.08 : g + 0.12; if (d.y > f || d.vy > 0) { d.vy -= G * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.y = max(f, d.y + d.vy * dt); if (d.y === f) { d.vx = d.vz = 0; d.vy = 0 } } else { d.y = f; if (g < -0.15) { const r = hypot(d.x, d.z) || 1; d.x -= (d.x / r) * dt * 0.5; d.z -= (d.z / r) * dt * 0.5 } } } this.loose = this.loose.filter((d) => d.t < 75 || d.it.c === 4)
    for (const d of [...this.spit]) { d.t += dt; d.vy -= 9 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; let hit = d.y < w.floor(d.x, d.y + 0.2, d.z) || d.y < -0.2 || d.t > 5; for (const m of this.state.men) if (!m.dn && hypot(m.x - d.x, m.z - d.z) < 0.6 && d.y > m.y - 0.1 && d.y < m.y + 1.9) { hit = true; this.hurt(m.i, d.d, d.x - d.vx, d.z - d.vz); if (d.c === 1) this.me[m.i].ink = 2.6 } if (hit) { this.spit = this.spit.filter((e) => e !== d); this.ev.push('pop', { x: round(d.x), y: round(d.y), z: round(d.z), b: d.c }) } }
    for (const d of [...this.bombs]) { d.t -= dt; d.vy -= G * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const g = w.floor(d.x, d.y + 0.3, d.z); if (d.y < g) { d.y = g; d.vy *= -0.3; d.vx *= 0.6; d.vz *= 0.6 } if (d.t <= 0 || (d.y < -0.3 && g < -0.4)) { this.bombs = this.bombs.filter((e) => e !== d); this.boom(d.x, d.y, d.z, 5, 60 * (1 + 0.35 * this.lvl(d.by, 'dan')) * this.lvl(d.by, 'min'), null, d.by) } }
  }

  // ---- Trùm
  private call() { const s = this.state, R = REGIONS[s.reg].boss, hp = Math.round(R.hp * (0.55 + 0.45 * s.men.length) * this.hard); s.phase = 'boss'; s.t = 0; s.left = 0; s.boss = { x: 0, y: -0.7, z: this.W.pier + 14, yaw: PI, hp, mx: hp, st: 0, t: 0, tx: 0, tz: 0 }; this.ang = 0; this.nextJump = 6; this.ev.push('boss', { a: s.reg }) }
  private ang = 0; private nextJump = 6; private from = [0, 0]; private volley = 3
  wound(d: number, m: Man) { const s = this.state, B = s.boss; if (!B || B.hp <= 0) return; B.hp -= d * (B.st === 0 || B.st === 1 ? 0.55 : B.st === 2 ? 1.35 : 1); if (B.hp > 0) return; B.hp = 0; const R = REGIONS[s.reg].boss; s.men.forEach((e) => { e.dn = 0; e.hp = e.mx; }); s.cash += R.bounty; s.earn += R.bounty; s.men.forEach((e) => (e.got += Math.round(R.bounty / s.men.length))); this.ev.push('slain', { x: round(B.x), y: round(B.y), z: round(B.z), a: s.reg }); s.boss = null; this.spit = []; s.phase = 'rest'; s.t = 0; s.left = 7; if (s.reg < REGIONS.length - 1) { s.left = 90; const a = atan2(B.x, B.z), d = min(hypot(B.x, B.z), this.W.shore(a) - 3); let x = sin(a) * d, z = cos(a) * d; if (this.W.rocks.some((o) => hypot(o.x - x, o.z - z) < o.r + 0.6)) { x *= 0.75; z *= 0.75 } s.relic = { st: 1, x: round(x), z: round(z), a: -1 } } }
  private titan(B: Boss, dt: number) {
    const s = this.state, R = REGIONS[s.reg].boss, w = this.W, rage = B.hp < B.mx * 0.45; B.t += dt
    if (B.st === 0) { this.ang += dt * (rage ? 0.42 : 0.3); const d = w.shore(this.ang) + 7.5, X = sin(this.ang) * d, Z = cos(this.ang) * d; const dx = X - B.x, dz = Z - B.z, l = hypot(dx, dz) || 1, v = min(9, l * 2); B.x += (dx / l) * v * dt; B.z += (dz / l) * v * dt; B.yaw += wrapAngle(atan2(dx, dz) - B.yaw) * min(1, dt * 3); B.y += (-0.35 - B.y) * min(1, dt * 3)
      if ((this.volley -= dt) < 0) { this.volley = rage ? 2.4 : 3.6; const { m } = this.prey(B.x, B.z); if (m) for (let k = rage ? -2 : -1; k <= (rage ? 2 : 1); k++) this.spout(B.x, 1, B.z, m, 12, R.dmg * 0.5 * this.hard, s.reg === 3 ? 2 : 3, k * 0.14); if (this.beasts.filter((b) => b.st === 3).length < 2 + s.men.length && this.r() < 0.45) { const b = this.beast(FISH.findIndex((f) => f.id === R.spawn), B.x, 0, B.z, 0); this.yank(b, sin(this.ang) * 9, cos(this.ang) * 9, -1) } }
      if ((this.nextJump -= dt) < 0) { const { m } = this.prey(B.x, B.z), r = m ? hypot(m.x, m.z) || 1 : 1, k = m ? min(1, (w.shore(atan2(m.x, m.z)) - 4) / r) : 0; B.tx = (m?.x ?? 0) * k; B.tz = (m?.z ?? 0) * k; B.st = 1; B.t = 0; this.ev.push('warn', { x: round(B.tx), y: 0, z: round(B.tz) }) } return }
    if (B.st === 1) { B.yaw += wrapAngle(atan2(B.tx - B.x, B.tz - B.z) - B.yaw) * min(1, dt * 5); B.y += (-1.6 - B.y) * min(1, dt * 3); if (B.t > (rage ? 1.1 : 1.5)) { B.st = 2; B.t = 0; this.from = [B.x, B.z]; this.ev.push('leap', { x: round(B.x), y: 0, z: round(B.z) }) } return }
    if (B.st === 2) { const T = 1.5, k = min(1, B.t / T); B.x = this.from[0] + (B.tx - this.from[0]) * k; B.z = this.from[1] + (B.tz - this.from[1]) * k; const g = w.h(B.tx, B.tz) + R.s * 0.15; B.y = -1.6 + (g + 1.6) * k + sin(k * PI) * 7.5; if (k >= 1) { B.st = 3; B.t = 0; B.y = g; this.ev.push('slam', { x: round(B.x), y: round(g), z: round(B.z) }); for (const m of s.men) { const d = hypot(m.x - B.x, m.z - B.z); if (d < 4.6 && m.y < g + 1.6) this.hurt(m.i, R.dmg * 1.6 * (d < 2.6 ? 1.3 : 1) * this.hard, B.x, B.z) } } return }
    for (const m of s.men) if (!m.dn && hypot(m.x - B.x, m.z - B.z) < R.s * 0.24 && m.y < B.y + 1) this.hurt(m.i, R.dmg * 0.6 * this.hard, B.x, B.z)
    if (B.t > (rage ? 4 : 5.5)) { const a = atan2(B.x, B.z) || 0, v = 9; B.yaw += wrapAngle(a - B.yaw) * min(1, dt * 4); B.x += sin(a) * v * dt; B.z += cos(a) * v * dt; B.y = max(-0.5, w.h(B.x, B.z) + 0.5) + abs(sin(B.t * 9)) * 0.8; if (w.h(B.x, B.z) < -1.4) { B.st = 0; B.t = 0; this.ang = a; this.nextJump = (rage ? 5.5 : 8) + this.r() * 3; this.ev.push('gone', { x: round(B.x), y: 0, z: round(B.z), a: -1, b: 0 }) } }
  }

  // ---- Gửi đi
  snapshot(): AnglerGame { const s = this.state; return { ...s, relic: { ...s.relic }, t: round(s.t), left: round(s.left, 10), lv: [...s.lv], men: s.men.map((m) => ({ ...m, x: round(m.x), y: round(m.y), z: round(m.z), yaw: round(m.yaw, 1000), pitch: round(m.pitch, 1000), mv: round(m.mv, 10), hp: Math.ceil(m.hp), dn: round(m.dn, 10), ca: round(m.ca), bag: m.bag.map((b) => ({ ...b, s: round(b.s), x: round(b.x), t: round(b.t, 10) })), sc: [...m.sc] as [number, number], bob: m.bob ? m.bob.map((v) => round(v)) : null })), luck: { ...s.luck, t: round(s.luck.t), in: s.luck.in.map((b) => ({ ...b })) }, pots: s.pots.map((p) => ({ ks: p.ks.map((k) => ({ ...k })), t: round(p.t, 10), q: round(p.q), w: round(p.w, 10) })), boss: s.boss ? { ...s.boss, x: round(s.boss.x), y: round(s.boss.y), z: round(s.boss.z), yaw: round(s.boss.yaw), hp: Math.ceil(s.boss.hp), t: round(s.boss.t) } : null, ev: [...s.ev] } }
  hud(id: string) {
    const s = this.state, m = s.men.find((q) => q.id === id); if (!m) return null; const q = this.me[m.i], u = m.dn ? { u: '' as Use, i: 0 } : this.useAt(m), T = TOOLS[m.tl], up = s.men[u.i]
    return { ph: s.phase, sp: m.sp, at: [round(m.x), round(m.y), round(m.z)], spd: round(this.speed(m)), hp: Math.ceil(m.hp), mx: m.mx, dn: Math.ceil(m.dn), hold: round(u.u === 'cuu' ? this.me[up.i].hold / 1.8 : u.u === 'goi' || u.u === 'di' ? q.hold / 0.7 : 0), tl: m.tl, gear: [...q.gear], cap: this.slots(m.i), hd: m.hd, ck: m.ck, hg: m.hg ? 1 : 0, sc: [...m.sc], loko: this.lvl(m.i, 'lo'), luck: open(s.reg, 'thau') && hypot(LUCK.x - m.x, LUCK.z - m.z) < 2.6 && !m.dn && s.luck.st < 2 && m.bag[m.hd]?.c < 3 ? 1 : 0, lock: WARES.map((_, i) => (this.lock(m.i, i) ? 1 : 0)), am: q.am[m.tl], ld: q.ld > 0 ? round(1 - q.ld / T.load) : 0, bk: this.lvl(m.i, 'min') ? Math.ceil(q.bk) : -1, use: u.u, bag: m.bag.map((b) => ({ k: b.k, c: b.c, v: b.v, t: round(b.t, 10) })), cash: this.purse(m.i), line: q.line ? [round(q.line.ten), round(clamp(1 - q.line.d / q.line.d0, 0, 1)), q.line.sg ? 1 : 0, this.beasts.find((b) => b.n === q.line!.n)?.k ?? 0] : null, bob: m.bob ? m.bob[3] : -1, ca: round(m.ca), shop: hypot(SHOP.x - m.x, SHOP.z - m.z) < 3.6 && !m.dn, lv: WARES.map((w, i) => (w.coop ? s.lv[i] : q.lv[i])), cost: WARES.map((_, i) => this.price(m.i, i)), say: q.say, ink: q.ink > 0 ? 1 : 0 }
  }
}
