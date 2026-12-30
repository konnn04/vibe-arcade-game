import { clamp, EventLog, lerp, msg, pick, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Save, type Text } from '@arcade/sdk'
import { aimAt, cast, fire, melee, stepAllies, stepShots } from './arms'
import { drive } from './bot'
import { CHARM_IDS, CHARMS, DIFF, GARDEN, lengthOf, PETS, QUESTS, STATUES, VARIANT_COST, type CharmId, type SetId } from './data'
import { act, brain, stepZones } from './foeai'
import { BOSS0, BOSS_OF, BOSSES, ELITES, FI, FOE_ALL, FOES, type Act, type Foe } from './foes'
import { at, H, makeFloor, roomAt, solid, T, W, type Floor, type Spec } from './gen'
import { dps, FUSE_COST, fuseOf, GI, GUNS, isMelee, lvMul, MAX_LV, STARTERS, type Elem } from './guns'
import { bi, BULS, endOf, pack, spot, type BulName, type Pt, type Vol } from './pat'

const { hypot, min, max, floor, ceil, sin, cos, atan2, PI, abs } = Math
export interface HV { id: string; k: number; v: number; x: number; y: number; a: number; mv: number; st: 0 | 1 | 2; hp: number; mh: number; ar: number; ma: number; en: number; me: number; g: number; lv: number; /** 0 không, 1 bắn, 2 chém, 3 lăn, 4 chiêu, 5 đập tay. */ ac: number; at: number; cg: number; rv: number; bl: number; /** 1 tàng hình, 2 thịnh nộ, 4 khiên, 8 đang tiếp đất, 16 hết đạn, 32 vừa trúng đòn. */ f: number; c: number; n: number }
export interface Game {
  t: number; ph: 'camp' | 'play' | 'pick' | 'over'; tm: number; fl: Spec; no: number; of: number; rm: string; lives: number; win: number
  h: HV[]; m: number[]; v: number[]; j: number[]; z: number[]; a: number[]; o: number[]; d: number[]; br: string
  bs: [number, number, number] | null; wv: [number, number]; tr: [number, number] | null; ev: GameEvent[]; dn: GameEvent[]
}
export const STRIDE = { m: 9, j: 7, z: 8, a: 6, o: 4, d: 7 }
/** Một loạt đạn trên máy chính. */
export interface Shot extends Vol { team: 0 | 1; d: number; pierce: number; bounce: number; boom: number; el: Elem; crit: number; push: number; grow: number; split: number; ghost: boolean; hits: Map<number, Set<number>> | null; who: HP | null; slow: boolean }
export interface Proj { id: number; k: number; x: number; y: number; a: number; h: number; v: number; team: 0 | 1; who: HP | null; d: number; r: number; sp: number; turn: number; t: number; life: number; boom: number; el: Elem; pierce: number; hits: Set<number>; tx: number; ty: number; sx: number; sy: number; bounce: number; hp: number }
export interface Ally { id: number; k: number; x: number; y: number; a: number; who: HP; t: number; life: number; hp: number; d: number; cd: number; tgt: number; t0?: number }
export interface Zone { id: number; k: number; x: number; y: number; r: number; a: number; w: number; t: number; T: number; /** Của con thú nào hay con quái nào. */ who: HP | null; foe: FO | null; d: number; el: Elem; cv: number; tick: number; go?: () => void }
export interface FO { id: number; k: number; D: Foe; x: number; y: number; vx: number; vy: number; a: number; hp: number; mh: number; el: number; sh: number; st: number; t: number; act: Act | null; ang: number; tx: number; ty: number; rep: number; cds: number[]; think: number; room: number; burn: number; burnD: number; burnBy: HP | null; ice: number; froz: number; bane: number; baneBy: HP | null; wet: number; stun: number; mark: number; mad: number; hide: number; haste: number; dmg: number; crit: boolean; dmgT: number; zz: Zone[]; ph: number; rest: number; small: boolean; hitBy: Set<string>; sx: number; sy: number; hop: number; born: number; gold: number }
export interface Slot { g: number; lv: number }
/** Người chơi trên máy chính. */
export interface HP {
  id: string; i: number; name: Text; bot: boolean; auto: boolean; k: number; v: number; ok: boolean; start: number
  x: number; y: number; a: number; mv: number; st: 0 | 1 | 2; hp: number; mh: number; ar: number; ma: number; en: number; me: number
  guns: Slot[]; cur: number; cool: number; chg: number; heat: number; combo: number; reload: number
  mx: number; my: number; ax: number; ay: number; fire: boolean; was: boolean; nSk: number; nW: number; nU: number; nR: number; nC: number; qSk: boolean; qW: boolean; qU: boolean; qR: boolean; init: boolean
  inv: number; roll: number; ra: number; rcd: number; cd: number; ch: number; calm: number; regen: number; bleed: number; rev: number; ghost: number; ac: number; at: number; hurt: number
  hide: number; amb: boolean; rage: number; shield: number; free: number; gold2: number; dash: number; dashA: number; dashHit: Set<number> | null; air: number; /** Khỉ múa gậy: còn mấy giây, nhịp đánh, sát thương. */ spin: number; spinT: number; spinD: number; slow: number; burn: number; bane: number; t0: number
  charms: CharmId[]; god: number; luck: number; saved: boolean; streak: number; streakT: number; shots: number; swapN: number; got: Set<string>; offer: CharmId[]; seq: number; rr: boolean
  coins: number; kills: number; dealt: number; saves: number; taken: number; combos: number; tgt: number; clean: boolean
  /** Phần của máy chơi. */ think: number; gx: number; gy: number; lx: number; ly: number; idle: number; wait: number; aimOk: boolean
}
export interface Item { id: number; /** 0 súng, 1 máu, 2 pin. */ k: number; g: number; lv: number; x: number; y: number; grp: number; by: Set<number>; age: number; cost: number; stall: number }
interface FObj { k: string; x: number; y: number; r: number; v: number; st: number; cost: number }

export class DungeonSim implements GameHost<Game> {
  t = 0; r: Rng; hs: HP[] = []; foes: FO[] = []; shots: Shot[] = []; projs: Proj[] = []; allies: Ally[] = []; zones: Zone[] = []; items: Item[] = []; objs: FObj[] = []
  ev = new EventLog(); dn = new EventLog()
  F!: Floor; spec!: Spec
  /** Ô đang bị chặn thêm: cửa sập, thùng còn nguyên. */
  block = new Uint8Array(W * H); brkAt = new Int16Array(W * H).fill(-1); brk: number[] = []; rooms: number[] = []; active = -1
  /** Đạn quái đang bay, dựng lại mỗi nhịp: để né, chém, sượt. */
  fb: { v: Shot; i: number; x: number; y: number; vx: number; vy: number }[] = []
  ph: Game['ph'] = 'camp'; tm = 60; depth = 0; lives = 2; D: (typeof DIFF)['mid']; win = 0
  private ids = 1; private wave = 0; private waves = 0; private waveT = 0; private spawnN = 0; private slowmo = 0; private endT = 0; private done = false; private portalT = 0; private wipeT = 0
  trial: { mod: number; left: number } | null = null; boss: FO | null = null
  private bossHurt = false; flow = new Int16Array(W * H).fill(-1); private flowT = 0; private themes: number[]; private bosses: number[]
  private len: { ch: number; st: number }; private grpN = 1; private snap: Game | null = null; private kills = 0; private bossN = 0; private rooms3 = 0
  demo: boolean
  constructor(public ctx: HostCtx, public save: Save = {}) {
    const o = ctx.options, day = new Date(), seed = o.mode === 'daily' ? day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate() : ctx.seed
    this.r = rng(seed); this.D = DIFF[(o.level as keyof typeof DIFF) ?? 'mid'] ?? DIFF.mid; this.lives = this.D.lives; this.len = lengthOf(o); this.demo = ctx.players.every((p) => p.bot)
    this.themes = this.len.ch === 3 ? [pick(this.r, [0, 1]), pick(this.r, [2, 3]), 4] : [0, 1, 2, 3, 4]
    this.bosses = Array.from({ length: 5 }, (_, i) => pick(this.r, BOSS_OF[i]))
    ctx.players.forEach((p, i) => { const h = this.hero(p.id, i, p.name, p.bot, p.slot % PETS.length); this.hs.push(h) })
    this.tm = this.demo ? 0.1 : ctx.players.some((p) => !p.bot) ? 75 : 1
    this.spec = this.specOf(0); this.load()
    for (const h of this.hs) if (h.bot) { const l = PETS.map((_, k) => k).filter((k) => this.owns(k, h)); h.k = pick(this.r, l); h.v = this.save['b' + h.k] ? +(this.r() < 0.5) : 0; h.ok = true }
  }
  private hero(id: string, i: number, name: string, bot: boolean, k: number): HP {
    return { id, i, name, bot, auto: false, k, v: 0, ok: false, start: 0, x: 0, y: 0, a: 0, mv: 0, st: 0, hp: 6, mh: 6, ar: 5, ma: 5, en: 100, me: 100, guns: [], cur: 0, cool: 0, chg: 0, heat: 0, combo: 0, reload: 0, mx: 0, my: 0, ax: 0, ay: 0, fire: false, was: false, nSk: 0, nW: 0, nU: 0, nR: 0, nC: 0, qSk: false, qW: false, qU: false, qR: false, init: false, inv: 0, roll: 0, ra: 0, rcd: 0, cd: 0, ch: 1, calm: 9, regen: 0, bleed: 0, rev: 0, ghost: 0, ac: 0, at: 9, hurt: 0, hide: 0, amb: false, rage: 0, shield: 0, free: 0, gold2: 0, dash: 0, dashA: 0, dashHit: null, air: 0, spin: 0, spinT: 0, spinD: 0, slow: 0, burn: 0, bane: 0, t0: 0, charms: [], god: -1, luck: 0, saved: false, streak: 0, streakT: 0, shots: 0, swapN: 0, got: new Set(), offer: [], seq: 0, rr: false, coins: 0, kills: 0, dealt: 0, saves: 0, taken: 0, combos: 0, tgt: 0, clean: true, think: this.r(), gx: 0, gy: 0, lx: 0, ly: 0, idle: 0, wait: 0, aimOk: false }
  }
  /** Con thú đang chọn ở sảnh thì người đó luôn được dùng. */
  owns(k: number, h: HP) { return !PETS[k].cost || !!this.save['h' + k] || this.ctx.players[h.i]?.slot % PETS.length === k }
  id() { return ++this.ids }
  has(h: HP, c: CharmId) { return h.charms.includes(c) }
  set(h: HP, s: SetId) { let n = 0; for (const c of h.charms) if (CHARMS[c].set === s) n++; return n > 2 }
  up() { return this.hs.filter((h) => h.st === 0) }
  tell(h: HP, p: number | number[], s?: string) { if (h.bot) return; this.ctx.vibrate(h.id, p); if (s) this.ctx.sound(h.id, s) }
  say(k: string, h: { x: number; y: number }, a?: unknown, b?: unknown) { this.ev.push(k, { x: round(h.x), y: round(h.y), a, b }) }
  private put(k: string, v: number, best?: 'max') { this.save[k] = best ? max(this.save[k] ?? 0, v) : v; this.ctx.setSave(k, v, best) }
  quest(i: number, n = 1) { if (this.demo) return; const q = QUESTS[i], o = this.save[q.id] ?? 0; if (o >= q.n) return; this.put(q.id, min(q.n, o + n)); if (o + n >= q.n) { this.put('s', (this.save.s ?? 0) + q.pay); this.ev.push('quest', { a: i, b: q.pay }) } }

  // ---- Tầng
  private specOf(d: number): Spec {
    const { ch, st } = this.len, c = floor(d / st), s = d % st, rush = this.ctx.options.mode === 'rush'
    return { seed: (this.r() * 2 ** 31) | 0, ch: rush ? BOSSES[c % BOSSES.length].th : this.themes[c % this.themes.length], st: s, boss: s === st - 1, n: this.hs.length, rush: rush || undefined, ...(ch > 900 && s === st - 1 ? { boss: true } : {}) }
  }
  /** Quái mạnh dần theo tầng; chế độ dài thì tăng chậm hơn. */
  scale() { const k = this.len.ch === 5 ? 0.2 : this.len.ch === 8 ? 0.34 : 0.38, d = this.depth; return (1 + d * k) * (d > 7 && this.len.ch > 900 ? 1.09 ** (d - 7) : 1) }
  private load() {
    this.F = makeFloor(this.spec); this.block.fill(0); this.brkAt.fill(-1); this.brk = this.F.brk.map((b) => (b.k === 1 ? 1 : 1)); this.F.brk.forEach((b, i) => { this.brkAt[at(b.x, b.y)] = i; this.block[at(b.x, b.y)] = 1 })
    this.rooms = this.F.rooms.map(() => 0); this.active = -1; this.foes = []; this.shots = []; this.projs = []; this.zones = []; this.items = []; this.allies = []; this.boss = null; this.trial = null; this.portalT = 0; this.flow.fill(-1)
    this.objs = this.F.objs.map((o) => ({ ...o, st: 0, cost: 0 }))
    for (const o of this.objs) {
      if (o.k === 'stall') { const q = this.quality(0.6), gun = this.rollGun(q), cheap = o.v < 2 ? 22 + GUNS[gun].q * 20 : 20; this.items.push({ id: this.id(), k: o.v < 2 ? 0 : o.v - 1, g: o.v < 2 ? gun : 0, lv: 0, x: o.x, y: o.y, grp: 0, by: new Set(), age: 0, cost: round(cheap * (1 + this.depth * 0.06), 1), stall: 1 }) }
      if (o.k === 'statue') o.cost = 20 + this.depth * 3
    }
    const s = this.F.rooms[0]
    this.hs.forEach((h, i) => { const a = (i / this.hs.length) * 6.283, d = this.hs.length > 1 ? 2.2 : 0; Object.assign(h, { x: s.cx + cos(a) * d, y: s.cy + sin(a) * d * 0.8, inv: 1.5, saved: false, tgt: 0, chg: 0, dash: 0, air: 0, roll: 0, shield: 0 }); if (this.has(h, 'bup')) this.doll(h) })
    this.enter(0)
  }
  doll(h: HP) { this.allies.push({ id: this.id(), k: 5, x: h.x - 1, y: h.y, a: 0, who: h, t: 0, life: 1e9, hp: 9, d: 4, cd: 0, tgt: 0 }) }
  private begin() {
    this.ph = 'play'; this.tm = 0
    for (const h of this.hs) {
      const P = PETS[h.k], u = (i: number) => this.save[GARDEN[i].id] ?? 0
      h.mh = h.hp = P.hp + u(0); h.ma = h.ar = P.ar; h.me = P.en + u(1) * 15; h.en = h.me; h.coins = u(2) * 15; h.guns = [{ g: GI[STARTERS[h.start][0]], lv: 0 }]; if (h.start) h.guns.push({ g: GI.ong, lv: 0 }); else h.guns.push({ g: GI.choi, lv: 0 })
      if (h.bot) { h.guns[0] = { g: GI[pick(this.r, P.love === 'melee' ? ['giao', 'ong'] : P.love === 'magic' ? ['nuoc', 'na'] : ['dua', 'ong', 'cung'])], lv: 0 } }
    }
    this.ev.push('floor', { a: 0 })
  }
  private enter(i: number) {
    const q = this.F.rooms[i]; if (this.rooms[i] === 3) return
    this.rooms[i] = 3
    for (const o of q.to) if (!this.rooms[o] && this.F.rooms[o].k !== 'hidden') this.rooms[o] = 1
    if (i) this.ev.push('room', { a: q.k })
  }
  /** Sập cửa, kéo đồng đội còn ở ngoài vào. */
  private lock(i: number, trial = false) {
    const q = this.F.rooms[i]; this.enter(i); this.rooms[i] = 2; this.active = i; this.wave = 0; this.waves = trial ? 3 : q.waves; this.waveT = q.k === 'boss' ? 1.4 : 0.35; this.spawnN = 0
    this.doors(q, 1); this.ev.push('lock', { x: q.cx, y: q.cy, a: q.k })
    const inside = this.hs.filter((h) => h.st === 0 && roomAt(this.F, h.x, h.y, 0.4) === i), to = inside[0] ?? { x: q.cx, y: q.cy }
    for (const h of this.hs) if (roomAt(this.F, h.x, h.y, 0.4) !== i) this.warp(h, to)
    for (const a of this.allies) if (roomAt(this.F, a.x, a.y) !== i) { a.x = a.who.x; a.y = a.who.y }
    for (const h of this.hs) { h.clean = true; this.tell(h, q.k === 'boss' ? [120, 80, 200] : 60) }
    this.bossHurt = false
  }
  warp(h: HP, to: { x: number; y: number }) { const p = this.clear(to.x, to.y, 1.4); this.say('warp', h); h.x = p.x; h.y = p.y; h.inv = max(h.inv, 0.6); this.say('warp', h) }
  private doors(q: Floor['rooms'][0], v: 0 | 1) { for (let y = q.y0 - 1; y <= q.y1; y++) for (let x = q.x0 - 1; x <= q.x1; x++) if (this.F.t[at(x, y)] === T.door) this.block[at(x, y)] = v }
  /** Chỗ trống gần (x, y) nhất trong bán kính tăng dần. */
  clear(x: number, y: number, d = 0) { for (let k = 0; k < 40; k++) { const a = this.r() * 6.283, l = d * (0.4 + this.r() * 0.6) + k * 0.12, X = x + cos(a) * l, Y = y + sin(a) * l; if (!this.hit(X, Y, 0.42)) return { x: X, y: Y } } return { x, y } }
  /** Ô chặn người đi (0) hay chặn kẻ bay và đạn (1). */
  stop(x: number, y: number, fly: 0 | 1) { const i = at(x, y), v = this.F.t[i]; return solid(v) || (!fly && v === T.pit) || (this.block[i] === 1 && (this.brkAt[i] < 0 || !fly)) }
  hit(x: number, y: number, r: number, fly: 0 | 1 = 0) { return this.stop(x - r, y - r, fly) || this.stop(x + r, y - r, fly) || this.stop(x - r, y + r, fly) || this.stop(x + r, y + r, fly) }
  /** Đi có trượt dọc tường. Trả về true nếu bị chặn. */
  slide(e: { x: number; y: number }, dx: number, dy: number, r: number, fly: 0 | 1 = 0) {
    const n = max(1, ceil(max(abs(dx), abs(dy)) / 0.3)); let bump = false
    for (let i = 0; i < n; i++) { if (!this.hit(e.x + dx / n, e.y, r, fly)) e.x += dx / n; else bump = true; if (!this.hit(e.x, e.y + dy / n, r, fly)) e.y += dy / n; else bump = true }
    return bump
  }
  /** Tia thẳng tới tường gần nhất. */
  ray(x: number, y: number, a: number, far: number) { const c = cos(a) * 0.25, s = sin(a) * 0.25; let d = 0; while (d < far) { x += c; y += s; d += 0.25; if (this.stop(x, y, 1)) return d - 0.2 } return far }
  sees(ax: number, ay: number, bx: number, by: number) { const d = hypot(bx - ax, by - ay); return this.ray(ax, ay, atan2(by - ay, bx - ax), d) >= d - 0.3 }

  // ---- Nhập liệu
  input(id: string, d: any) {
    const h = this.hs.find((q) => q.id === id); if (!h || h.bot || !d) return
    const n = (v: unknown) => clamp(Number(v) || 0, -1, 1), c = (v: unknown) => Number(v) || 0
    h.mx = n(d.mx); h.my = n(d.my); h.ax = n(d.ax); h.ay = n(d.ay); h.fire = !!d.f
    if (h.init) { if (c(d.s) > h.nSk) h.qSk = true; if (c(d.w) > h.nW) h.qW = true; if (c(d.u) > h.nU) h.qU = true; if (c(d.r) > h.nR) h.qR = true }
    h.nSk = c(d.s); h.nW = c(d.w); h.nU = c(d.u); h.nR = c(d.r); h.init = true
    if (typeof d.c === 'string') { const i = d.c.indexOf(':'), k = Number(d.c.slice(0, i)); if (k > h.nC) { h.nC = k; this.cmd(h, d.c.slice(i + 1)) } }
  }
  setOnline(id: string, on: boolean) { const h = this.hs.find((q) => q.id === id); if (h) { h.auto = !on; h.init = false; h.mx = h.my = h.ax = h.ay = 0; h.fire = false; h.nC = 0; if (!on) h.ok = true } }
  private pay(n: number) { const s = this.save.s ?? 0; if (s < n) return false; this.put('s', s - n); return true }
  /** Lệnh từ bảng chọn trên điện thoại. */
  private cmd(h: HP, s: string) {
    const [k, a] = s.split(':'), n = Number(a) || 0
    if (this.ph === 'camp') {
      if (k === 'pet' && PETS[n]) { if (this.owns(n, h)) { h.k = n; h.v = 0 } else if (this.pay(PETS[n].cost)) { this.put('h' + n, 1); h.k = n; h.v = 0; this.ev.push('buy', { a: h.i }) } }
      if (k === 'var') { if (!n || this.save['b' + h.k]) h.v = n ? 1 : 0; else if (this.pay(VARIANT_COST)) { this.put('b' + h.k, 1); h.v = 1; this.ev.push('buy', { a: h.i }) } }
      if (k === 'gun' && STARTERS[n]) { if (!STARTERS[n][1] || this.save['g' + n]) h.start = n; else if (this.pay(STARTERS[n][1])) { this.put('g' + n, 1); h.start = n; this.ev.push('buy', { a: h.i }) } }
      if (k === 'up' && GARDEN[n]) { const G = GARDEN[n], l = this.save[G.id] ?? 0; if (l < 3 && this.pay(G.cost[l])) { this.put(G.id, l + 1); this.ev.push('buy', { a: h.i }) } }
      if (k === 'ok') h.ok = !h.ok
      return
    }
    if (this.ph === 'pick') { if (k === 'pick' && Number(s.split(':')[2]) === h.seq && h.offer.includes(a as CharmId)) this.take(h, a as CharmId); if (k === 'rr' && !h.rr && h.coins >= 20 && h.offer.length) { h.coins -= 20; h.rr = true; this.offer(h) } return }
    if (k === 'up' || k === 'fuse') this.forge(h, k, n)
    if (k === 'give') this.give(h)
  }

  // ---- Lò rèn, đồ đạc
  private near(h: HP, k: string, d = 2.6) { return this.objs.find((o) => o.k === k && hypot(o.x - h.x, o.y - h.y) < d) }
  upCost(g: Slot) { return g.lv >= MAX_LV ? -1 : 24 + GUNS[g.g].q * 7 + g.lv * 26 }
  forge(h: HP, k: string, n: number) {
    if (h.st || !this.near(h, 'forge', 3.2)) return
    if (k === 'up') { const g = h.guns[n], c = g ? this.upCost(g) : -1; if (c < 0 || h.coins < c) return; h.coins -= c; g.lv++; this.say('forge', h, g.g, g.lv); this.tell(h, [30, 40, 60]) }
    else { const f = h.guns.length > 1 ? fuseOf(h.guns[0].g, h.guns[1].g) : -1; if (f < 0 || h.coins < FUSE_COST) return; h.coins -= FUSE_COST; h.guns = [{ g: f, lv: min(MAX_LV, max(h.guns[0].lv, h.guns[1].lv)) }]; h.cur = 0; h.chg = 0; this.quest(3); this.say('fuse', h, f, h.i); this.tell(h, [60, 40, 120]) }
  }
  /** Chia năng lượng cho đồng đội đang cạn đứng gần. */
  private needy(h: HP) { return h.en > 45 ? this.hs.find((o) => o !== h && !o.st && o.en < o.me * 0.3 && hypot(o.x - h.x, o.y - h.y) < 3.5) : undefined }
  give(h: HP) { const o = this.needy(h); if (!o) return; h.en -= 35; o.en = min(o.me, o.en + 45); this.say('give', h, o.i); this.tell(o, 40, 'item') }
  price(h: HP, c: number) { return ceil(c * (this.has(h, 'giau') ? 0.8 : 1)) }
  item(h: HP) { let b: Item | null = null, d = 1.7; for (const q of this.items) { if (q.by.has(h.i) || (q.grp && h.got.has('g' + q.grp)) || (q.k === 1 && h.hp >= h.mh) || (q.k === 2 && h.en >= h.me)) continue; const l = hypot(q.x - h.x, q.y - h.y); if (l < d) { d = l; b = q } } return b }
  takeItem(h: HP, q: Item) {
    const c = q.cost ? this.price(h, q.cost) : 0; if (h.coins < c) { this.tell(h, 20); return false }
    if (q.k === 1 && h.hp >= h.mh) return false
    h.coins -= c; if (c) this.say('coin', h, h.i)
    if (q.k === 0) {
      const old = h.guns.length > 1 ? h.guns[h.cur] : null; if (old) h.guns[h.cur] = { g: q.g, lv: q.lv }; else { h.guns.push({ g: q.g, lv: q.lv }); h.cur = h.guns.length - 1 }
      if (old && (GUNS[old.g].q > 0 || old.lv)) this.items.push({ id: this.id(), k: 0, g: old.g, lv: old.lv, x: h.x, y: h.y + 0.6, grp: 0, by: new Set(h.bot ? [h.i] : []), age: 0, cost: 0, stall: 0 })
      h.chg = 0; h.cool = 0.25; h.swapN = 3
    } else if (q.k === 1) h.hp = min(h.mh, h.hp + 3); else h.en = min(h.me, h.en + 90)
    if (q.grp) h.got.add('g' + q.grp)
    if (q.stall) q.by.add(h.i); else if (!q.grp) this.items = this.items.filter((x) => x !== q); else { q.by.add(-1); this.items = this.items.filter((x) => x !== q) }
    this.say('take', h, q.k ? -q.k : q.g, h.i); this.tell(h, 35, q.k === 1 ? 'heal' : 'item'); return true
  }
  private use(h: HP) {
    const q = this.item(h); if (q && this.takeItem(h, q)) return
    const s = this.near(h, 'statue', 2.4); if (s && !s.st && h.god !== s.v) { const c = this.price(h, s.cost); if (h.coins >= c) { h.coins -= c; h.god = s.v; if (s.v === 5) h.luck = 1; this.say('god', s, s.v, h.i); this.tell(h, [40, 30, 80], 'magic') } else this.tell(h, 20); return }
    const a = this.near(h, 'altar', 2.4); if (a && !a.st && this.active < 0) { a.st = 1; this.trial = { mod: floor(this.r() * 3), left: 60 }; this.lock(a.r, true); this.ev.push('trial', { a: this.trial.mod }); return }
    this.give(h)
  }
  quality(bonus = 0) { const per = this.len.ch === 5 ? 0.26 : 0.52; return clamp(floor(1 + this.depth * per + bonus + (this.r() + this.r() - 1) * 1.7), 1, 5) }
  rollGun(q: number) { const l = GUNS.map((_, i) => i).filter((i) => GUNS[i].q === q); return pick(this.r, l) }
  /** Rương: mỗi người một món, chọn trong số đồ bày ra. */
  chest(x: number, y: number, tier: number) {
    const grp = ++this.grpN, n = tier ? min(8, max(2, this.hs.length)) : this.r() < 0.45 ? 1 + +(this.hs.length > 3) : 0
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.8, p = this.clear(x + cos(a) * (1.4 + n * 0.12), y + sin(a) * (1.3 + n * 0.1), 0.2), q = this.quality(tier * 0.55); this.items.push({ id: this.id(), k: 0, g: this.rollGun(q), lv: this.r() < 0.08 * (tier + this.depth * 0.2) ? 1 : 0, x: p.x, y: p.y, grp, by: new Set(), age: 0, cost: 0, stall: 0 }) }
    if (this.r() < 0.3 + tier * 0.15) { const p = this.clear(x, y + 1.2, 0.6); this.items.push({ id: this.id(), k: 1, g: 0, lv: 0, x: p.x, y: p.y, grp: 0, by: new Set(), age: 0, cost: 0, stall: 0 }) }
    this.loot(x, y, 6 + tier * 7, 40 + tier * 20); this.say('chest', { x, y }, tier)
  }
  /** Xu và năng lượng chia đều cho cả đội, hạt bay về từng người chỉ là hình. */
  loot(x: number, y: number, coin: number, en: number, by?: HP) {
    if (by && by.gold2 > 0) coin *= 2
    for (const h of this.hs) { h.coins += round(coin * (this.has(h, 'giau') ? 1.4 : 1) * (h.k === 9 ? 1.25 : 1), 1); if (!h.st) h.en = min(h.me, h.en + en * (this.has(h, 'pin') ? 1.35 : 1)) }
    this.ev.push('loot', { x: round(x), y: round(y), a: min(9, ceil(coin / 3)), b: min(6, ceil(en / 6)) })
  }

  // ---- Bùa
  private offer(h: HP) { h.seq++; h.offer = shuffle(this.r, CHARM_IDS.filter((c) => !h.charms.includes(c) && (c !== 'cuu' || this.hs.length > 1))).slice(0, 3) }
  take(h: HP, c: CharmId) {
    if (!h.offer.includes(c)) return
    const was = (Object.keys({ lua: 0, bong: 0, sung: 0, chieu: 0, ban: 0 }) as SetId[]).filter((s) => this.set(h, s)); h.offer = []; h.charms.push(c)
    if (c === 'bong') { h.mh += 3; h.hp = min(h.mh, h.hp + 3) } if (c === 'giap') { h.ma += 2; h.ar += 2 } if (c === 'pin') { h.me += 60; h.en += 60 } if (c === 'hai') h.ch++
    const s = CHARMS[c].set; if (this.set(h, s) && !was.includes(s)) { if (s === 'bong') { h.ma += 2; h.ar += 2 } this.ev.push('set', { a: s, b: h.i }) }
    this.tell(h, 50, 'magic')
  }
  cdMul(h: HP) { return (this.has(h, 'cd') ? 0.75 : 1) * (h.k === 11 ? 0.86 : 1) * (1 - 0.05 * (this.save.u3 ?? 0)) }
  charges(h: HP) { return this.has(h, 'hai') ? 2 : 1 }

  // ---- Nhịp chính
  get state(): Game { return (this.snap ??= this.shoot()) }
  snapshot(): Game { return this.state }
  step(dt: number) {
    this.snap = null
    if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.28 }
    this.t += dt
    if (this.ph === 'camp') { this.tm -= dt; const l = this.hs.filter((h) => !h.bot && !h.auto); if (l.length ? l.every((h) => h.ok) : !this.demo) this.tm = min(this.tm, 1.2); if (this.tm <= 0) this.begin(); return }
    if (this.ph === 'pick') { this.pickStep(dt); return }
    if (this.ph === 'over') { if ((this.endT += dt) > 4 && !this.done) this.finish() }
    for (const h of this.hs) { if (h.bot || h.auto) drive(this, h, dt); this.walk(h, dt) }
    this.crowd(); this.fb.length = 0
    stepShots(this, dt); stepAllies(this, dt); stepZones(this, dt)
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.22; if (this.active >= 0) this.field() }
    for (const f of [...this.foes]) if (f.hp > 0) this.foe(f, dt)
    this.foes = this.foes.filter((f) => f.hp > 0)
    if (this.ph === 'play') { this.story(dt); this.team(dt) }
  }
  private walk(h: HP, dt: number) {
    const dn = (k: 'inv' | 'cool' | 'rcd' | 'hide' | 'rage' | 'shield' | 'free' | 'gold2' | 'hurt' | 'slow' | 'streakT' | 'burn' | 'bane') => { if (h[k] > 0) h[k] = max(0, h[k] - dt) }
    for (const k of ['inv', 'cool', 'rcd', 'hide', 'rage', 'shield', 'free', 'gold2', 'hurt', 'slow', 'streakT', 'burn', 'bane'] as const) dn(k)
    h.at += dt; h.calm += dt; if (!h.streakT) h.streak = 0; if (!h.hide) h.amb = false
    const P = PETS[h.k], max1 = this.charges(h); if (h.ch < max1) { h.cd -= dt; if (h.cd <= 0) { h.ch++; h.cd = h.ch < max1 ? P.sk[h.v].cd * this.cdMul(h) : 0; this.tell(h, 25) } }
    if (h.st) { h.mv = 0; h.qSk = h.qW = h.qU = h.qR = false; if (h.st === 1) this.downed(h, dt); return }
    const set = this.set(h, 'bong'), wait = 3.2 - (this.has(h, 'hoi') ? 1 : 0) - (set ? 0.6 : 0) - (h.k === 5 ? 0.7 : 0)
    if (h.calm > wait && h.ar < h.ma && (h.regen += dt * (this.has(h, 'hoi') ? 1.5 : 1)) > 0.62) { h.regen = 0; h.ar = min(h.ma, h.ar + 1) }
    // Cạn thì tự hồi chút ít, không ai phải đứng nhìn
    if (h.en < 20) h.en = min(20, h.en + 2.5 * dt)
    // Cháy và độc bào giáp trước, không bao giờ giết
    if ((h.burn > 0 || h.bane > 0) && floor(h.t0) !== floor((h.t0 += dt))) { if (h.ar > 0) h.ar--; else if (h.hp > 1) h.hp--; h.calm = 0; h.hurt = 0.2 }
    if (h.air > 0) { h.air -= dt; h.mv = 0; if (h.air <= 0) { this.say('slam', h); this.boom(h.x, h.y, 3, 26, h, '', 9); h.inv = max(h.inv, 0.3) } return }
    if (h.spin > 0) { h.spin -= dt; this.wipe(h.x, h.y, 2.7, h); if ((h.spinT -= dt) <= 0) { h.spinT = 0.25; for (const f of [...this.foes]) if (hypot(f.x - h.x, f.y - h.y) < 2.7 + f.D.r) this.harm(f, h.spinD, { who: h, push: 3, a: atan2(f.y - h.y, f.x - h.x) }); this.ev.push('pulse', { x: h.x, y: h.y, a: 2.7, b: h.i }) } }
    if (h.dash > 0) {
      h.dash -= dt; h.inv = max(h.inv, 0.12); const v = h.k === 0 ? 24 : 17; if (this.slide(h, cos(h.dashA) * v * dt, sin(h.dashA) * v * dt, 0.38, 1)) h.dash = min(h.dash, 0.05)
      for (const f of this.foes) if (!h.dashHit!.has(f.id) && hypot(f.x - h.x, f.y - h.y) < f.D.r + 1.1) { h.dashHit!.add(f.id); const p = this.has(h, 'manh') ? 1.5 : 1, dead = this.harm(f, (h.k === 0 ? 24 : 20) * p * this.power(h), { who: h, crit: h.k === 0 ? 0.4 : 0.1, push: h.k === 0 ? 2 : 14, a: h.dashA }); if (h.k === 5) f.stun = max(f.stun, f.D.boss ? 0.3 : 1.4); if (dead && h.k === 0) { h.ch = min(max1, h.ch + 1); this.say('again', h) } }
      if (h.dash <= 0) { h.dashHit = null; if (this.hit(h.x, h.y, 0.36)) { const p = this.clear(h.x, h.y, 0.3); h.x = p.x; h.y = p.y } }
      h.mv = 1; return
    }
    const L = min(1, hypot(h.mx, h.my)), tile = this.F.t[at(h.x, h.y)]
    if (h.qR && h.rcd <= 0 && !h.roll) { h.roll = 0.3; h.ra = L > 0.2 ? atan2(h.my, h.mx) : h.a; h.rcd = (h.k === 3 ? 0.62 : 0.95) * (this.has(h, 'chan') ? 0.7 : 1); h.ac = 3; h.at = 0; h.chg = 0; this.say('roll', h) }
    h.qR = false
    if (h.roll > 0) { h.roll = max(0, h.roll - dt); this.slide(h, cos(h.ra) * 13 * dt, sin(h.ra) * 13 * dt, 0.36); h.inv = max(h.inv, 0.06); h.mv = 1 }
    else {
      const v = P.sp * (this.has(h, 'chan') ? 1.12 : 1) * (tile === T.mud ? 0.6 : 1) * (h.chg > 0 ? 0.78 : 1) * (h.rage ? 1.15 : 1) * (h.hide ? 1.25 : 1) * (h.slow ? 0.6 : 1)
      h.mv = L > 0.12 ? L : 0
      if (h.mv) { const k = L > 0.12 ? 0.35 + 0.65 * L : 0, a = atan2(h.my, h.mx); this.slide(h, cos(a) * v * k * dt, sin(a) * v * k * dt, 0.36) }
    }
    if (tile === T.spike && this.spikes() && !h.inv) this.hurt(h, 1)
    if (h.qSk) { h.qSk = false; if (h.ch > 0 && !h.roll) { if (h.ch === max1) h.cd = P.sk[h.v].cd * this.cdMul(h); h.ch--; h.ac = 4; h.at = 0; cast(this, h); this.bless(h) } }
    if (h.qW) { h.qW = false; if (h.guns.length > 1) { h.cur = 1 - h.cur; h.chg = 0; h.cool = 0.12; h.swapN = 3; this.say('swap', h, h.i) } }
    if (h.qU) { h.qU = false; this.use(h) }
    if (!h.roll) this.attack(h, dt)
  }
  /** Gai nhô lên theo nhịp: 2,4 giây một lượt, nhô 0,8 giây. */
  spikes() { return this.t % 2.4 > 1.6 }
  private bless(h: HP) {
    if (this.set(h, 'chieu')) h.free = max(h.free, 2)
    if (h.god === 0) { const z = this.zone(5, h.x, h.y, 3.2, 1.6, h); z.d = 9; z.el = 'fire' } else if (h.god === 1) h.ar = min(h.ma, h.ar + 2); else if (h.god === 2) for (const o of this.hs) o.en = min(o.me, o.en + 20); else if (h.god === 3) this.wipe(h.x, h.y, 5.5); else if (h.god === 4) h.gold2 = 5
  }
  /** Sát thương nhân theo bùa và tình trạng của người đánh. */
  power(h: HP) {
    let k = 1
    if (h.k === 7) k += 0.45 * (1 - h.hp / h.mh)
    if (this.has(h, 'tinh') && (this.hs.some((o) => o !== h && !o.st && hypot(o.x - h.x, o.y - h.y) < 5) || (this.hs.length < 2 && this.allies.some((a) => a.who === h)))) k += 0.2
    return k
  }
  rate(h: HP) { return (h.k === 10 ? 1.12 : 1) * (this.has(h, 'nhanh') ? 1.17 : 1) * (h.rage ? 1.5 : 1) * (this.has(h, 'chuoi') ? 1 + min(0.4, h.streak * 0.05) : 1) * (this.hs.some((o) => o !== h && !o.st && this.set(o, 'ban') && hypot(o.x - h.x, o.y - h.y) < 6) ? 1.15 : 1) }
  private attack(h: HP, dt: number) {
    const s = h.guns[h.cur], G = GUNS[s.g], drag = hypot(h.ax, h.ay) > 0.25, tgt = aimAt(this, h, G, drag ? atan2(h.ay, h.ax) : null)
    h.tgt = tgt?.id ?? 0; h.aimOk = !!tgt
    const want = tgt ? tgt.a : drag ? atan2(h.ay, h.ax) : h.mv ? atan2(h.my, h.mx) : h.a, on = h.fire || drag
    h.a = wrapAngle(h.a + clamp(wrapAngle(want - h.a), -dt * (on || tgt ? 26 : 13), dt * (on || tgt ? 26 : 13)))
    if (!on) h.heat = max(0, h.heat - dt * 2)
    const close = !isMelee(G) && this.foes.some((f) => hypot(f.x - h.x, f.y - h.y) < f.D.r + 1.15 && !f.hide)
    const cost = h.rage || h.free ? 0 : G.e, dry = h.en < cost
    if (G.chg && !(close && G.k !== 'slam')) {
      if (on && h.cool <= 0 && !dry) { h.chg = min(1, h.chg + (dt / G.chg) * (this.has(h, 'gong') ? 1.5 : 1) * (h.rage ? 1.5 : 1)); if (h.chg >= 1 && !h.was) { h.was = true; this.tell(h, 18) } if (h.bot || h.auto) { if (h.chg >= 1) this.shootNow(h, s, cost) } }
      else if (h.chg > 0) this.shootNow(h, s, cost)
      return
    }
    h.chg = 0
    if (!on || h.cool > 0) return
    if (close) { h.cool = 0.42 / this.rate(h); h.ac = 5; h.at = 0; melee(this, h, h.a, 2, 2.0, 7 + this.depth * 1.6, 5, 0.1); this.say('bash', h, h.i); return }
    if (dry) { h.cool = 0.3; if (h.guns.length > 1 && GUNS[h.guns[1 - h.cur].g].e <= h.en) { h.cur = 1 - h.cur; this.say('swap', h, h.i) } else this.say('empty', h, h.i); return }
    this.shootNow(h, s, cost)
  }
  private shootNow(h: HP, s: Slot, cost: number) {
    const G = GUNS[s.g]; h.shots++; if (!(this.has(h, 'tiet') && h.shots % 3 === 0)) h.en -= cost
    let m = lvMul(s.lv) * this.power(h); if (h.swapN > 0 && this.has(h, 'doi')) m *= 2; if (h.swapN > 0) h.swapN--; if (this.set(h, 'sung') && h.shots % 10 === 0) { m *= 3; this.say('gold', h) } if (h.amb) { m *= 3; h.amb = false; h.hide = 0 }
    h.cool = G.r / this.rate(h); h.ac = isMelee(G) ? 2 : 1; h.at = 0; const c = h.chg; h.chg = 0; h.was = false; fire(this, h, G, m, h.a, c)
  }

  // ---- Đòn trúng
  zone(k: number, x: number, y: number, r: number, life: number, who: HP | null = null, foe: FO | null = null): Zone { const z: Zone = { id: this.id(), k, x, y, r, a: 0, w: 0, t: 0, T: life, who, foe, d: 0, el: '', cv: 0, tick: 0 }; this.zones.push(z); if (foe) foe.zz.push(z); return z }
  vol(b: BulName, x: number, y: number, a: number, n: number, arc: number, sp: number, life: number, team: 0 | 1, own: number, d: number, o: Partial<Shot> = {}): Shot {
    const s: Shot = { id: this.id(), b: bi(b), x, y, t: this.t, n: min(30, n), a, arc, sp, acc: 0, w: 0, gap: 0, life, own, jit: 0, mask: 0, team, d, pierce: 0, bounce: 0, boom: 0, el: '', crit: 0, push: 0, grow: 0, split: 0, ghost: false, hits: null, who: null, slow: false, ...o }
    this.shots.push(s); return s
  }
  /** Xoá đạn quái trong vòng tròn. Trả về số viên đã xoá. */
  wipe(x: number, y: number, r: number, by?: HP, arc = 9, a = 0, back = false) {
    let n = 0
    for (const q of this.fb) { const dx = q.x - x, dy = q.y - y; if (q.v.mask & (1 << q.i) || hypot(dx, dy) > r || abs(wrapAngle(atan2(dy, dx) - a)) > arc / 2) continue; q.v.mask |= 1 << q.i; n++; if (back && by) this.vol('shard', q.x, q.y, atan2(-q.vy, -q.vx), 1, 0, 17, 0.8, 0, by.i, 9 + this.depth * 2, { who: by }) }
    for (const p of this.projs) if (p.team && p.k === 13 && hypot(p.x - x, p.y - y) < r) { p.hp = 0; n++ }
    if (n && by) { this.quest(5, n); this.say('parry', { x, y }, n, by.i) }
    return n
  }
  boom(x: number, y: number, r: number, d: number, who: HP | null, el: Elem = '', push = 7, team: 0 | 1 = 0) {
    if (who && this.has(who, 'no')) { r *= 1.3; d *= 1.2 }
    this.ev.push('boom', { x: round(x), y: round(y), a: round(r), b: el })
    if (team === 0) for (const f of [...this.foes]) { const l = hypot(f.x - x, f.y - y); if (l < r + f.D.r) this.harm(f, d * (l < r * 0.5 ? 1 : 0.75), { who, el, push, a: atan2(f.y - y, f.x - x), blast: true }) }
    else for (const h of this.hs) if (!h.st && hypot(h.x - x, h.y - y) < r + 0.25) { this.hurt(h, d); if (el === 'fire' && !this.has(h, 'chay')) h.burn = max(h.burn, 2.2) }
    this.breakAt(x, y, r, who)
  }
  breakAt(x: number, y: number, r: number, who: HP | null) { for (let j = floor(y - r); j <= y + r; j++) for (let i = floor(x - r); i <= x + r; i++) { const k = this.brkAt[at(i, j)]; if (k >= 0 && hypot(i + 0.5 - x, j + 0.5 - y) < r + 0.4) this.crack(k, who); else if (this.F.t[at(i, j)] === T.crack && hypot(i + 0.5 - x, j + 0.5 - y) < r + 0.5) this.reveal(i, j) } }
  crack(i: number, who: HP | null) {
    if (!this.brk[i]) return
    const b = this.F.brk[i]; this.brk[i] = 0; this.block[at(b.x, b.y)] = 0; this.brkAt[at(b.x, b.y)] = -1; this.say('crack', b, b.k)
    if (b.k === 1) { const z = this.zone(12, b.x, b.y, 2.7, 0.32, who); z.go = () => { this.boom(b.x, b.y, 2.7, 30 * this.scale() ** 0.8, who, 'fire', 11); for (const h of this.hs) if (!h.st && hypot(h.x - b.x, h.y - b.y) < 2.3) this.hurt(h, 2) } }
    else if (b.k === 2) this.loot(b.x, b.y, 3, 4); else if (this.r() < 0.3) this.loot(b.x, b.y, 1, 6)
  }
  private reveal(x: number, y: number) { const q = this.F.rooms.find((o) => o.k === 'hidden'); if (!q || this.rooms[q.i]) return; for (let i = 0; i < W * H; i++) if (this.F.t[i] === T.crack) this.F.t[i] = T.door; this.rooms[q.i] = 1; this.quest(4); this.ev.push('secret', { x, y }) }
  hurt(h: HP, d: number, by?: FO) {
    if (h.st || h.inv > 0 || h.roll > 0 || h.dash > 0 || h.air > 0 || this.ph !== 'play') return false
    if (h.k === 8 && this.r() < 1 / 6) { h.inv = max(h.inv, 0.25); this.say('graze', h); return false }
    if (h.shield > 0) { h.shield = 0; h.inv = 0.6; this.say('block', h); this.tell(h, 40); return true }
    d = max(1, round(d * this.D.dmg * (1 + this.depth * (this.len.ch > 900 ? 0.09 : 0.045)), 1)); h.calm = 0; h.regen = 0; h.taken += d; h.clean = false; this.bossHurt = true; h.hurt = 0.35; h.inv = 0.7
    if (h.ar > 0) { h.ar = max(0, h.ar - d); if (!h.ar) { this.say('armor', h, h.i); if (this.has(h, 'gai')) { this.boom(h.x, h.y, 3.4, 24 * this.scale() ** 0.7, h, '', 12); this.wipe(h.x, h.y, 4.5) } } }
    else h.hp -= d
    this.say('ouch', h, h.i, h.hp <= 2 ? 1 : 0); this.tell(h, h.ar ? 60 : [90, 40, 90])
    if (by && by.el === 5) by.hp = min(by.mh, by.hp + by.mh * 0.12)
    if (h.hp <= 0) {
      if (this.has(h, 'lao') && !h.saved) { h.saved = true; h.hp = 1; h.inv = 2; this.wipe(h.x, h.y, 5); this.say('nine', h, h.i); return true }
      if (h.luck) { h.luck = 0; h.god = -1; h.hp = ceil(h.mh / 2); h.ar = h.ma; h.inv = 2.5; this.wipe(h.x, h.y, 6); this.say('but', h, h.i); return true }
      h.hp = 0; h.st = 1; h.bleed = 18; h.rev = 0; h.chg = 0; this.say('down', h, h.i); this.tell(h, [200, 80, 200], 'down')
    }
    return true
  }
  raise(h: HP, k: number) { h.st = 0; h.hp = max(1, ceil(h.mh * k)); h.ar = ceil(h.ma / 2); h.inv = 2; h.rev = 0; h.calm = 0 }
  private downed(h: HP, dt: number) {
    const pal = this.hs.find((o) => !o.st && hypot(o.x - h.x, o.y - h.y) < 2)
    if (pal) {
      h.rev += (dt / 2.4) * (pal.k === 4 ? 2 : 1) * (this.has(pal, 'cuu') ? 2 : 1)
      if (h.rev >= 1) { this.raise(h, 0.5); pal.saves++; this.quest(2); this.say('saved', h, h.i, pal.i); if (this.has(pal, 'cuu')) h.shield = pal.shield = 6; this.tell(h, 80, 'heal'); this.tell(pal, 40, 'heal') }
    } else { h.rev = max(0, h.rev - dt * 0.4); if ((h.bleed -= dt) <= 0) { h.st = 2; this.say('ghost', h, h.i) } }
    const L = hypot(h.mx, h.my); if (L > 0.2 && h.st === 1) this.slide(h, (h.mx / L) * 1.1 * dt, (h.my / L) * 1.1 * dt, 0.36)
  }
  private team(dt: number) {
    if (this.hs.some((h) => h.st === 0)) { this.wipeT = 0; return }
    if ((this.wipeT += dt) < 1.8) return
    this.wipeT = 0
    if (this.lives > 0) { this.lives--; for (const h of this.hs) this.raise(h, 1); this.shots = this.shots.filter((s) => !s.team); this.projs = this.projs.filter((p) => !p.team); for (const h of this.hs) { h.ar = h.ma; h.inv = 3; h.en = max(h.en, h.me * 0.6) } this.ev.push('candle', { a: this.lives }); return }
    this.over(0)
  }

  // ---- Quái
  add(k: number, x: number, y: number, el = -1, mul = 1): FO {
    const D = FOE_ALL[k], n = this.hs.length, S = this.scale() * this.D.hp, hp = D.hp * mul * S * (D.boss ? (1 + 0.72 * (n - 1)) * (this.len.ch === 5 ? 0.85 : 1) : (1 + 0.16 * (n - 1)) * (el >= 0 ? 2.3 : 1))
    const f: FO = { id: this.id(), k, D, x, y, vx: 0, vy: 0, a: PI / 2, hp, mh: hp, el, sh: el === 1 ? hp * 0.5 : 0, st: 0, t: 0, act: null, ang: 0, tx: x, ty: y, rep: 0, cds: D.acts.map((a) => a.cd * (0.35 + this.r() * 0.5)), think: this.r() * 0.3, room: this.active, burn: 0, burnD: 0, burnBy: null, ice: 0, froz: 0, bane: 0, baneBy: null, wet: 0, stun: 0, mark: 0, mad: 0, hide: 0, haste: 0, dmg: 0, crit: false, dmgT: 0, zz: [], ph: 0, rest: D.boss ? 1.6 : 0, small: mul < 1, hitBy: new Set(), sx: 0, sy: 0, hop: 0, born: 0.35, gold: 0 }
    this.foes.push(f); return f
  }
  /** Trừ máu quái. Trả về true nếu gục. */
  harm(f: FO, d: number, o: { who?: HP | null; el?: Elem; crit?: number; push?: number; a?: number; blast?: boolean; dot?: boolean; quiet?: boolean }) {
    if (f.hp <= 0 || f.born > 0.3) return false
    const h = o.who ?? null, a = o.a ?? 0
    if (f.hide > 0 && !o.dot) { this.say('clink', f); return false }
    // Khiên trước mặt: phải đánh vòng ra sau, trừ khi đang ra đòn
    if (f.D.guard && !o.dot && !o.blast && f.st === 0 && !f.stun && !f.froz && abs(wrapAngle(a + PI - f.a)) < 1) { d *= 0.18; this.say('clink', f) }
    let crit = false, el = o.el ?? ''
    if (h && !o.dot) {
      const c = (o.crit ?? 0) + PETS[h.k].crit + (this.has(h, 'chi') ? 0.14 : 0); if (this.r() < c) { crit = true; d *= 2 }
      if (!el) { const p = 0.14; if (this.has(h, 'chay') && this.r() < p) el = 'fire'; else if (this.has(h, 'lanh') && this.r() < p) el = 'ice'; else if (this.has(h, 'dien') && this.r() < p) el = 'shock'; else if (this.has(h, 'doc') && this.r() < p) el = 'bane' }
      if (this.has(h, 'dam') && (f.burn || f.ice || f.froz || f.bane || f.wet)) d *= 1.3
      f.hitBy.add(h.id)
    }
    if (f.mark > 0) d *= 1.4
    if (f.froz > 0 && o.blast) { d *= 1.6; f.froz = 0; this.combo(f, 1, h) }
    if (el) d = this.element(f, el, d, h)
    if (f.sh > 0) { f.sh -= d; if (f.sh <= 0) { this.say('shell', f); d = -f.sh } else d = 0 }
    f.hp -= d; f.dmg += d; f.crit ||= crit; if (h) h.dealt += min(d, f.hp + d)
    if (o.push && f.D.kb && !f.D.boss && f.st !== 2) { const k = (o.push * (f.D.kb ?? 1)) / (0.6 + f.D.r); f.vx += cos(a) * k; f.vy += sin(a) * k }
    if (h && !o.dot && this.has(h, 'de') && this.r() < 0.18) this.proj(4, f.x, f.y, this.r() * 6.283, h, 4 + this.depth, { sp: 13, turn: 10, life: 1.4 })
    if (f.hp <= 0) { this.kill(f, h); return true }
    return false
  }
  proj(k: number, x: number, y: number, a: number, who: HP | null, d: number, o: Partial<Proj> = {}): Proj { const p: Proj = { id: this.id(), k, x, y, a, h: 0.7, v: 0, team: 0, who, d, r: 0.3, sp: 10, turn: 0, t: 0, life: 2, boom: 0, el: '', pierce: 0, hits: new Set(), tx: 0, ty: 0, sx: x, sy: y, bounce: 0, hp: 1, ...o }; this.projs.push(p); return p }
  private combo(f: FO, k: number, h: HP | null) { this.say('combo', f, k, h?.i ?? 0); if (h) { h.combos++; h.cd = max(0.01, h.cd - 0.5) } }
  /** Nguyên tố tác động lẫn nhau: đồng đội kẻ làm ướt, người giật điện. */
  private element(f: FO, el: Elem, d: number, h: HP | null): number {
    const two = h && this.set(h, 'lua') ? 1 : 0, had = +(f.burn > 0) + +(f.ice > 0 || f.froz > 0) + +(f.bane > 0) + +(f.wet > 0)
    if (el === 'wet') { if (f.burn > 0) { f.burn = 0; f.stun = max(f.stun, 0.5); this.combo(f, 4, h) } f.wet = h?.k === 6 ? 7 : 5 }
    else if (el === 'shock') { if (f.wet > 0) { d *= 1.5; f.wet = 0; this.combo(f, 0, h); for (const o of [...this.foes]) if (o !== f && hypot(o.x - f.x, o.y - f.y) < 3.6) { this.ev.push('arc', { x: round(f.x), y: round(f.y), a: round(o.x), b: round(o.y) }); this.harm(o, d * 0.6, { who: h, dot: true }) } } else if (this.r() < 0.3) f.stun = max(f.stun, f.D.boss ? 0 : 0.35) }
    else if (el === 'ice') { const full = f.wet > 0; f.ice = min(4, f.ice + 1.3); if (!f.D.boss && (full || f.ice > 3.6) && !f.froz) { f.froz = 1.9; f.ice = 0; f.wet = 0; this.say('freeze', f); if (full) this.combo(f, 3, h) } }
    else if (el === 'fire') { if (f.bane > 0) { f.bane = 0; this.combo(f, 2, h); const z = this.zone(12, f.x, f.y, 2.4, 0.05, h); z.go = () => this.boom(z.x, z.y, 2.4, 16 * this.scale() ** 0.8, h, '', 6) } if (f.wet > 0) f.wet = 0; else { f.burn = 3; f.burnD = max(f.burnD, (3.2 + this.depth * 0.9) * (h?.k === 2 ? 1.5 : 1)); f.burnBy = h } if (f.froz) f.froz = 0 }
    else if (el === 'bane') { f.bane = 5; f.baneBy = h }
    if (two && had && this.r() < 0.35) { const z = this.zone(12, f.x, f.y, 2, 0.05, h); z.go = () => this.boom(z.x, z.y, 2, 12 * this.scale() ** 0.8, h, '', 5) }
    return d
  }
  kill(f: FO, h: HP | null) {
    f.hp = 0; for (const z of f.zz) z.T = 0; for (const s of this.shots) if (s.team && s.own === -f.id && s.t > this.t) s.life = -1
    this.flush(f); this.say('die', f, f.k, f.el >= 0 ? 1 : 0); this.kills++
    if (f.el === 2 && !f.small) for (const s of [-1, 1]) { const p = this.clear(f.x + s, f.y, 0.4); this.add(f.k, p.x, p.y, -1, 0.35) }
    if (f.el === 4) this.foeShot(f, { a: 'ring', w: 0, cd: 0, n: 10, b: 'dia', sp: 5 })
    if (f.D.die && !f.small) act(this, f, f.D.die)
    if (this.trial?.mod === 2 && !f.D.boss) { const z = this.zone(0, f.x, f.y, 1.6, 0.7, null, null); z.d = 1; z.go = () => this.boom(z.x, z.y, 1.6, 1, null, 'fire', 0, 1) }
    const n = this.hs.length, c = f.D.cost || 2
    if (f.k === FI.rat) { this.loot(f.x, f.y, 30, 20, h ?? undefined); this.ev.push('rat', {}) } else if (!f.small && f.k !== FI.wasp) this.loot(f.x, f.y, f.D.boss ? 40 : (0.65 * c * (f.el >= 0 ? 2.5 : 1)) / (0.75 + 0.25 * n), f.D.boss ? 90 : (5 + c * 1.5) / (0.6 + 0.4 * n), h ?? undefined)
    if (h) {
      h.kills++; h.streak++; h.streakT = 2.5; if (this.has(h, 'ha')) h.cd = max(0.01, h.cd - 0.85); if (this.has(h, 'hut') && this.r() < 1 / 12 && h.hp < h.mh) { h.hp++; this.say('sip', h) } if (h.k === 0 && f.crit) h.cd = max(0.01, h.cd - 1)
      this.quest(0)
    }
    if (f.D.boss) { this.slowmo = 1.5; this.boss = null; this.shots = this.shots.filter((s) => !s.team); this.projs = this.projs.filter((p) => !p.team); this.zones = this.zones.filter((z) => !z.foe); for (const o of [...this.foes]) if (o !== f && o.hp > 0) this.kill(o, null); this.quest(1); this.bossN++; if (!this.bossHurt) this.quest(7); this.ev.push('bossdie', { x: f.x, y: f.y, a: f.k - BOSS0 }); for (const o of this.hs) this.tell(o, [150, 60, 300]) }
  }
  foeShot(f: FO, a: Act) { act(this, f, a) }
  private flush(f: FO) { if (f.dmg > 0.5) this.dn.push('d', { x: round(f.x), y: round(f.y - f.D.r * 0.5), a: round(f.dmg, 1) || 1, b: f.crit ? 1 : 0 }); f.dmg = 0; f.crit = false; f.dmgT = 0 }
  private foe(f: FO, dt: number) {
    if (f.dmg > 0 && (f.dmgT += dt) > 0.12) this.flush(f)
    for (const k of ['ice', 'froz', 'wet', 'stun', 'mark', 'mad', 'hide', 'haste', 'born'] as const) if (f[k] > 0) f[k] = max(0, f[k] - dt)
    if (f.burn > 0) { f.burn -= dt; if (this.harm(f, f.burnD * dt, { who: f.burnBy, dot: true })) return; if (f.burn <= 0) f.burnD = 0 }
    if (f.bane > 0) { f.bane -= dt; if (this.harm(f, min(f.mh * 0.05, 5 + this.depth * 2) * dt, { who: f.baneBy, dot: true })) return }
    const k = Math.exp(-7 * dt); f.vx *= k; f.vy *= k
    if (abs(f.vx) + abs(f.vy) > 0.2 && !(f.st === 2 && f.act?.a === 'jump')) this.slide(f, f.vx * dt, f.vy * dt, min(0.45, f.D.r * 0.8), f.D.float ? 1 : 0)
    // Tách đôi, nhảy hay dịch chuyển sát tường có thể rơi ra sau cửa khoá: kéo về, không thì phòng chẳng bao giờ xong
    const q = this.F.rooms[this.active]; if (q && !(f.st === 2 && f.act?.a === 'jump') && (f.x < q.x0 || f.y < q.y0 || f.x >= q.x1 || f.y >= q.y1)) { const p = this.clear(max(q.x0 + 1, min(q.x1 - 1, f.x)), max(q.y0 + 1, min(q.y1 - 1, f.y)), 0.1); f.x = p.x; f.y = p.y; f.vx = f.vy = 0 }
    if (f.froz > 0 || f.stun > 0) return
    brain(this, f, dt)
    // Chạm vào là đau, trừ lúc đang nhảy trên không hay còn đang nhú lên
    if (f.D.d && !f.hop && !f.mad && !f.born) for (const h of this.hs) if (!h.st && !h.inv && !h.hide && hypot(h.x - f.x, h.y - f.y) < f.D.r + 0.28 && this.hurt(h, f.D.d, f)) { const a = atan2(h.y - f.y, h.x - f.x); this.slide(h, cos(a) * 0.5, sin(a) * 0.5, 0.36); if (f.el === 4) h.slow = 2; if (f.el === 3 && !this.has(h, 'chay')) h.burn = 2 }
  }
  private crowd() {
    const l = this.foes; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 0.01, r = (a.D.r + b.D.r) * 0.92; if (d < r && !a.D.boss && !b.D.boss) { const k = ((r - d) / d) * 0.25; if (a.D.sp) this.slide(a, -dx * k, -dy * k, 0.3, a.D.float ? 1 : 0); if (b.D.sp) this.slide(b, dx * k, dy * k, 0.3, b.D.float ? 1 : 0) } }
    const u = this.hs; for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { const a = u[i], b = u[j]; if (a.st || b.st) continue; const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 0.01; if (d < 0.7) { const k = ((0.7 - d) / d) * 0.12; this.slide(a, -dx * k, -dy * k, 0.36); this.slide(b, dx * k, dy * k, 0.36) } }
  }
  private qx: number[] = []
  /** Trường đường đi trong phòng đang đánh: quái cứ đi về ô có số nhỏ hơn. */
  private field() {
    const q = this.F.rooms[this.active], f = this.flow, Q = this.qx; for (let y = q.y0; y < q.y1; y++) f.fill(-1, y * W + q.x0, y * W + q.x1); Q.length = 0
    for (const h of this.hs) if (!h.st && !h.hide) { const i = at(h.x, h.y); if (f[i] < 0) { f[i] = 0; Q.push(i) } }
    for (let n = 0; n < Q.length; n++) { const i = Q[n], x = i % W, y = (i / W) | 0; for (const j of [i + 1, i - 1, i + W, i - W]) { const X = j % W, Y = (j / W) | 0; if (X < q.x0 || Y < q.y0 || X >= q.x1 || Y >= q.y1 || f[j] >= 0 || this.stop(X, Y, 0)) continue; void x; void y; f[j] = f[i] + 1; Q.push(j) } }
  }

  // ---- Diễn biến phòng
  private story(dt: number) {
    const F = this.F
    if (this.active < 0) {
      for (const h of this.hs) if (!h.st) { const i = roomAt(F, h.x, h.y, 1.1); if (i < 0) continue; const q = F.rooms[i]; if (this.rooms[i] === 3) continue; if (q.k === 'fight' || q.k === 'elite' || q.k === 'boss') { this.lock(i); return } this.enter(i) }
      // Đi lạc quá xa thì được kéo về với đội
      const l = this.hs.filter((h) => !h.bot && !h.auto && !h.st), lead = l[0] ?? this.up()[0]
      if (lead) for (const h of this.hs) if (h !== lead && hypot(h.x - lead.x, h.y - lead.y) > (this.ctx.options.cam === 'phone' && !h.bot ? 60 : 21)) this.warp(h, lead)
    } else this.fight(dt)
    for (const o of this.objs) {
      if (o.k === 'chest' && !o.st && this.hs.some((h) => !h.st && hypot(h.x - o.x, h.y - o.y) < 1.5)) { o.st = 1; this.chest(o.x, o.y, o.v) }
      if (o.k === 'portal' && this.active < 0) {
        const a = this.hs.filter((h) => !h.st), n = a.filter((h) => hypot(h.x - o.x, h.y - o.y) < 2.6).length, hum = a.filter((h) => !h.bot && !h.auto), hn = hum.filter((h) => hypot(h.x - o.x, h.y - o.y) < 2.6).length
        this.portalT = n && (hum.length ? hn : n) ? this.portalT + dt * (n === a.length || (hum.length && hn === hum.length) ? 1 : 0.2) : max(0, this.portalT - dt * 2)
        o.st = min(1, this.portalT / 1.6); if (o.st >= 1) { this.leave(); return }
      }
    }
    for (const q of [...this.items]) { q.age += dt; if (q.k && !q.cost && q.age > 0.5) for (const h of this.hs) if (!h.st && hypot(h.x - q.x, h.y - q.y) < 0.85 && (q.k === 1 ? h.hp < h.mh : h.en < h.me * 0.8)) { this.takeItem(h, q); break } }
    for (const h of this.hs) if (h.st === 2 && this.active < 0) { h.ghost += dt; if (h.ghost > 1.2) { h.ghost = 0; const p = this.up()[0]; if (p) { this.raise(h, 0.4); this.warp(h, p) } } }
  }
  private fight(dt: number) {
    const q = this.F.rooms[this.active]
    if (this.trial) { this.trial.left = max(0, this.trial.left - dt) }
    if (this.spawnN > 0 || (this.waveT > 0 && (this.waveT -= dt) > 0)) return
    if (this.foes.length > (this.wave < this.waves && q.k !== 'boss' ? min(3, 1 + this.hs.length * 0.3) : 0) || this.zones.some((z) => z.k === 3)) return
    if (this.wave < this.waves) { this.wave++; this.waveT = 0.4; if (q.k === 'boss') this.bossIn(q); else this.spawn(q); return }
    this.clearRoom(q)
  }
  private spawn(q: Floor['rooms'][0]) {
    const n = this.hs.length, d = this.depth, budget = (6.5 + min(12, d * (this.len.ch === 5 ? 0.55 : 1.1)) + this.wave * 0.9) * (0.62 + 0.38 * n) * this.D.n * (this.trial ? 1.15 : 1), th = this.spec.ch, bag: number[] = []
    const pool = FOES.map((f, i) => ({ f, i })).filter(({ f }) => f.th === th && f.cost <= 2 + d + this.wave && f.id !== 'wasp'), old = FOES.map((f, i) => ({ f, i })).filter(({ f }) => f.th < 5 && f.th !== th && f.cost <= 3 && f.id !== 'wasp')
    let left = budget; for (let k = 0; left > 0.5 && bag.length < 26; k++) { const l = d > 2 && this.r() < 0.18 ? old : pool, o = pick(this.r, l); bag.push(o.i); left -= o.f.cost }
    if (this.wave === 1 && !this.trial && this.r() < 0.06) bag.push(FI.rat)
    const nel = q.k === 'elite' ? (this.wave === this.waves ? 1 + floor(n / 3) : +(n > 3)) : this.trial ? +(this.wave === 3) : this.r() < 0.12 + d * 0.03 ? 1 : 0
    bag.forEach((k, i) => this.mark(q, k, i < nel && FOES[k].cost > 1 ? floor(this.r() * ELITES.length) : -1, 0.85 + (i % 5) * 0.09))
    this.ev.push('wave', { a: this.wave, b: this.waves })
  }
  /** Vòng báo trước chỗ quái chui lên. */
  mark(q: Floor['rooms'][0], k: number, el: number, wait: number, near?: { x: number; y: number }) {
    let x = q.cx, y = q.cy
    for (let i = 0; i < 30; i++) { if (near) { const a = this.r() * 6.283, l = 1.5 + this.r() * 3; x = near.x + cos(a) * l; y = near.y + sin(a) * l } else { x = q.x0 + 1.5 + this.r() * (q.x1 - q.x0 - 3); y = q.y0 + 1.5 + this.r() * (q.y1 - q.y0 - 3) } if (!this.hit(x, y, 0.5) && x > q.x0 + 1 && x < q.x1 - 1 && y > q.y0 + 1 && y < q.y1 - 1 && this.hs.every((h) => h.st || hypot(h.x - x, h.y - y) > (near ? 1.5 : 4.5))) break }
    this.spawnN++; const z = this.zone(3, x, y, max(0.7, FOE_ALL[k].r * 1.5), wait); z.go = () => { this.spawnN--; if (this.active < 0) return; const f = this.add(k, z.x, z.y, el); this.say('spawn', z, k, el); if (el >= 0) this.ev.push('elite', { a: k, b: el }); void f }
  }
  private bossIn(q: Floor['rooms'][0]) {
    const c = floor(this.depth / this.len.st), b = this.ctx.options.mode === 'rush' ? c % BOSSES.length : this.len.ch > 900 ? floor(this.r() * BOSSES.length) : this.bosses[this.spec.ch]
    const f = this.add(BOSS0 + b, q.cx, q.cy - 3); f.born = 1.6; this.boss = f; this.ev.push('boss', { x: q.cx, y: q.cy, a: b })
  }
  private clearRoom(q: Floor['rooms'][0]) {
    this.rooms[q.i] = 3; this.active = -1; this.doors(q, 0); this.shots = this.shots.filter((s) => !s.team); this.projs = this.projs.filter((p) => !p.team); this.rooms3++
    for (const h of this.hs) { h.ghost = 1; if (!h.st) h.en = min(h.me, h.en + 12) }
    const tier = this.trial ? (this.trial.left > 0 ? 3 : 1) : q.k === 'boss' ? 3 : q.k === 'elite' ? 2 : 0, p = this.clear(q.cx, q.cy + (q.k === 'boss' ? 2 : 1.6), 0.3)
    if (this.trial) { if (this.trial.left > 0) this.quest(6); this.trial = null }
    this.objs.push({ k: 'chest', x: p.x, y: p.y, r: q.i, v: tier, st: 0, cost: 0 }); this.ev.push('clear', { x: p.x, y: p.y, a: q.k })
    if (q.k === 'boss') for (const h of this.hs) { if (h.st) this.raise(h, 0.6); h.hp = min(h.mh, h.hp + 2) }
  }
  private leave() {
    const last = this.depth + 1 >= this.len.ch * this.len.st
    if (!this.demo && this.ctx.options.mode === 'endless') this.put('e', this.depth + 1, 'max')
    if (!this.demo) this.put('f', this.depth + 1, 'max')
    if (last) { this.over(1); return }
    this.ph = 'pick'; this.tm = 25; for (const h of this.hs) { if (h.st) this.raise(h, 0.5); h.rr = false; h.got.clear(); this.offer(h) }
    this.ev.push('pick', { a: this.depth + 1 })
  }
  private pickStep(dt: number) {
    this.tm -= dt
    for (const h of this.hs) if (h.offer.length && ((h.bot || h.auto) ? this.tm < 23.5 - h.i * 0.2 : this.tm <= 0)) { const own = h.offer.filter((c) => h.charms.filter((x) => CHARMS[x].set === CHARMS[c].set).length % 3 > 0); this.take(h, own.length ? pick(this.r, own) : pick(this.r, h.offer)) }
    if (this.hs.every((h) => !h.offer.length)) this.tm = min(this.tm, 1.2)
    if (this.tm > 0) return
    this.depth++; this.spec = this.specOf(this.depth); this.ph = 'play'; for (const h of this.hs) { h.en = min(h.me, h.en + h.me * 0.5); h.ar = h.ma; h.hp = min(h.mh, h.hp + 1); h.cd = 0; h.ch = this.charges(h) }
    this.load(); this.ev.push('floor', { a: this.depth })
  }
  private over(win: number) { this.ph = 'over'; this.win = win; this.endT = 0; this.ev.push(win ? 'won' : 'lost', {}) }
  private finish() {
    this.done = true
    const m = this.ctx.options.mode, seeds = round((this.kills * 0.12 + this.bossN * 14 + this.rooms3 * 2 + this.depth * 5 + (this.win ? 30 : 0)) * this.D.pay * (1 + 0.2 * (this.save.u4 ?? 0)), 1), score = this.kills * 10 + this.rooms3 * 100 + this.bossN * 800 + this.lives * 300 + this.win * 2000
    if (!this.demo) { this.put('s', (this.save.s ?? 0) + seeds); if (this.win && m !== 'daily') this.put('w', (this.save.w ?? 0) + 1); if (m === 'daily') { const d = this.spec0(); if (this.save.dd !== d) { this.put('dd', d); this.put('dv', score) } else this.put('dv', score, 'max') } }
    const rows = [...this.hs].sort((a, b) => b.dealt - a.dealt).map((h, i) => ({ id: h.id, name: this.ctx.players[h.i].name, color: this.ctx.players[h.i].color, rank: i + 1, detail: msg('{0} sát thương · {1} hạ · {2} lần cứu', round(h.dealt, 1), h.kills, h.saves) }))
    this.ctx.end({ title: this.win ? msg('Thoát khỏi hầm ngục! Thêm {0} hạt sen', seeds) : msg('Gục ở tầng {0}. Mang về {1} hạt sen', this.depth + 1, seeds), rows })
  }
  private spec0() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() }

  // ---- Gửi ra ngoài
  private shoot(): Game {
    const r = round, t = this.t, m: number[] = [], v: number[] = [], j: number[] = [], z: number[] = [], a: number[] = [], o: number[] = [], d: number[] = []
    for (const f of this.foes) m.push(f.id, f.k, r(f.x), r(f.y), r(f.a), r(clamp(f.hp / f.mh, 0, 1), 1000), f.st, (f.burn > 0 ? 1 : 0) | (f.ice > 0 ? 2 : 0) | (f.froz > 0 ? 4 : 0) | (f.bane > 0 ? 8 : 0) | (f.wet > 0 ? 16 : 0) | (f.stun > 0 ? 32 : 0) | (f.mark > 0 ? 64 : 0) | (f.mad > 0 ? 128 : 0) | (f.hide > 0 ? 256 : 0) | (f.haste > 0 ? 512 : 0) | (f.sh > 0 ? 1024 : 0) | (f.small ? 2048 : 0) | ((f.el + 1) << 12), r(f.st === 1 && f.act ? min(1, f.t / (f.act.w || 1)) : f.hop))
    for (const s of this.shots) if (s.life > 0) pack(s, v)
    for (const p of this.projs) j.push(p.id, p.k, r(p.x), r(p.y), r(p.a), r(p.h), p.who ? p.who.i : -1)
    for (const q of this.zones) z.push(q.id, q.k, r(q.x), r(q.y), r(q.r), r(q.a), r(q.w), r(q.T > 0 ? min(1, q.t / q.T) : 1))
    for (const q of this.allies) a.push(q.id, q.k, r(q.x), r(q.y), r(q.a), q.who.i)
    const K = ['chest', 'stall', 'statue', 'forge', 'altar', 'portal', 'keeper']; for (const q of this.objs) o.push(K.indexOf(q.k) * 10 + q.v, r(q.x), r(q.y), r(q.st))
    for (const q of this.items) d.push(q.id, q.k, r(q.x), r(q.y), q.g, q.lv, q.cost)
    let br = ''; for (let i = 0; i < this.brk.length; i += 4) br += ((this.brk[i] ? 1 : 0) | (this.brk[i + 1] ? 2 : 0) | (this.brk[i + 2] ? 4 : 0) | (this.brk[i + 3] ? 8 : 0)).toString(16)
    return {
      t: r(t, 1000), ph: this.ph, tm: r(max(0, this.tm), 10), fl: this.spec, no: this.depth + 1, of: this.len.ch > 900 ? 0 : this.len.ch * this.len.st, rm: this.rooms.join(''), lives: this.lives, win: this.win,
      h: this.hs.map((h) => ({ id: h.id, k: h.k, v: h.v, x: r(h.x), y: r(h.y), a: r(h.a), mv: r(h.mv), st: h.st, hp: h.hp, mh: h.mh, ar: h.ar, ma: h.ma, en: floor(h.en), me: h.me, g: h.guns[h.cur]?.g ?? GI[STARTERS[h.start][0]], lv: h.guns[h.cur]?.lv ?? 0, ac: h.at < 0.9 ? h.ac : 0, at: r(min(h.at, 0.95)), cg: r(h.chg), rv: r(h.rev), bl: ceil(h.bleed), f: (h.hide > 0 ? 1 : 0) | (h.rage > 0 ? 2 : 0) | (h.shield > 0 ? 4 : 0) | (h.air > 0 ? 8 : 0) | (h.guns[h.cur] && h.en < GUNS[h.guns[h.cur].g].e ? 16 : 0) | (h.hurt > 0 ? 32 : 0) | (h.dash > 0 ? 64 : 0) | (h.ok ? 128 : 0) | (h.burn > 0 ? 256 : 0) | (h.offer.length ? 512 : 0), c: h.coins, n: h.kills })),
      m, v, j, z, a, o, d, br, bs: this.boss ? [this.boss.k - BOSS0, r(clamp(this.boss.hp / this.boss.mh, 0, 1), 1000), this.boss.ph] : null, wv: this.active >= 0 ? [this.wave, this.waves] : [0, 0], tr: this.trial ? [this.trial.mod, ceil(this.trial.left)] : null, ev: this.ev.list.slice(-32), dn: this.dn.list.slice(-24),
    }
  }
  hud(id: string) {
    const h = this.hs.find((q) => q.id === id); if (!h) return null
    const base = { ph: this.ph, i: h.i }
    if (this.ph === 'camp') return { ...base, camp: { left: ceil(this.tm), k: h.k, v: h.v, g: h.start, ok: h.ok, s: this.save.s ?? 0, pets: PETS.map((_, k) => (this.owns(k, h) ? 1 : 0)), vars: PETS.map((_, k) => (this.save['b' + k] ? 1 : 0)), guns: STARTERS.map(([, c], k) => (!c || this.save['g' + k] ? 1 : 0)), up: GARDEN.map((g) => this.save[g.id] ?? 0), q: QUESTS.map((q) => this.save[q.id] ?? 0), who: this.hs.filter((o) => !o.bot).map((o) => [o.i, o.k, o.ok ? 1 : 0]) } }
    const it = this.active < 0 || this.items.length ? this.item(h) : null, G = (s?: Slot) => (s ? [s.g, s.lv] : null), gun = h.guns[h.cur]
    let use: { t: Text; c: number; cmp?: [number, number, number, number] } | null = null
    if (!h.st && this.ph === 'play') {
      const st = this.near(h, 'statue', 2.4), al = this.near(h, 'altar', 2.4), nd = this.needy(h)
      if (it) use = { t: it.k === 0 ? GUNS[it.g].name : it.k === 1 ? 'Bình thuốc: hồi ba máu' : 'Pin: hồi chín mươi năng lượng', c: it.cost ? this.price(h, it.cost) : 0, ...(it.k === 0 ? { cmp: [it.g, it.lv, dps(it.g, it.lv), dps(gun.g, gun.lv)] as [number, number, number, number] } : {}) }
      else if (st && h.god !== st.v) use = { t: STATUES[st.v].name, c: this.price(h, st.cost) }
      else if (al && !al.st && this.active < 0) use = { t: 'Bắt đầu thử thách', c: 0 }
      else if (nd) use = { t: msg('Tiếp năng lượng cho {0}', nd.name), c: 0 }
    }
    const fg = !h.st && this.ph === 'play' && this.near(h, 'forge', 3.2) ? { up: h.guns.map((g) => this.upCost(g)), fuse: h.guns.length > 1 ? fuseOf(h.guns[0].g, h.guns[1].g) : -1 } : null
    return {
      ...base, dn: this.hs.filter((o) => o.st === 1 && o !== h).map((o) => o.i), hp: h.hp, mh: h.mh, ar: h.ar, ma: h.ma, en: floor(h.en), me: h.me, g: h.guns.map((s) => G(s)), cur: h.cur, k: h.k, v: h.v, cd: h.ch > 0 ? 0 : ceil(h.cd), ch: h.ch, coin: h.coins, st: h.st, rev: round(h.rev, 10), bleed: ceil(h.bleed), use, forge: fg,
      charms: h.charms, god: h.god, pick: this.ph === 'pick' ? { left: ceil(this.tm), l: h.offer, seq: h.seq, rr: !h.rr } : null, map: { fl: this.spec, rm: this.rooms.join(''), at: this.hs.map((o) => (o.st === 2 ? -1 : roomAt(this.F, o.x, o.y))) }, no: this.depth + 1, of: this.len.ch > 900 ? 0 : this.len.ch * this.len.st, lives: this.lives, win: this.ph === 'over' ? this.win : -1,
    }
  }
}
export type Hud = ReturnType<DungeonSim['hud']>
void lerp; void endOf; void spot; void BULS; export type { Pt }
