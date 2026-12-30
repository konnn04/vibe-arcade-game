import { clamp, EventLog, msg, rng, round, shuffle, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { Hider, Seeker } from './bot'
import { CHASE, COC, GUN, HIDE, HIDET, HMODE, KINDS, moreOf, paceOf, PHAT, RUA, SHOWT, SPEED, THUONG, TOOL, type Mode } from './kit'
import { MAPS, type GameMap, type Obj } from './maps'
import { body, deal, mapNo, navOf, R, rayObj, TALL, walk, worldOf, type Body, type Nav, type World } from './world'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** Danh sách công khai. st của người trốn: 0 đang trốn, 1 đã bị bắt. Không có vị trí, không có hình đang mượn. */
export interface Who { i: number; id: string; slot: number; name: string; col: string; ro: 0 | 1; st: number; pts: number }
/** st: 0 đang săn, 1 đi rửa chén trừ nợ, 2 bịt mắt đếm. ac: việc tay đang làm (1 ném bom tiêu, 2 cầm gà dò, 3 quăng nơm), at: đã bao lâu. */
export interface Hunter { i: number; x: number; y: number; z: number; yaw: number; pitch: number; mv: number; gr: number; hp: number; ht: number; bl: number; st: number; ac: number; at: number; sp: number }
export interface Fake { i: number; id: number; k: number; c: number; x: number; y: number; z: number; r: number; yaw: number; mv: number; hp: number; max: number }
export interface Reveal { i: number; id: number; x: number; y: number; z: number; k: number }
export interface HideGame {
  mode: Mode; map: number; phase: 'hide' | 'hunt' | 'show' | 'over'; t: number; left: number; rd: number; rds: number; who: Who[]; h: Hunter[]; sh: { id: number; k: number; x: number; y: number; z: number }[]; note: Text; win: number; rv: Reveal[]; ev: GameEvent[]
  /** Màn chính xem gì: 1 toàn cảnh, 0 góc thợ săn. */ all: number
  /** Chỉ có trên máy chính: mọi món đang bày, thật giả lẫn lộn, rỗng trong lúc đang trốn. */ objs: Obj[]
  /** Chỉ có trên máy chính khi màn chính xem toàn cảnh. Không bao giờ gửi đi. */ sec?: { o: Obj[]; f: Fake[] }
  /** Gói gửi đi: o là toàn bộ đồ (vài lần mỗi giây), mv là những món vừa đổi chỗ. */ o?: number[] | null; mv?: number[]
}
interface Inp { mx: number; my: number; f: boolean; l: boolean; r: number; j: number; m: number; mk: number; d: number; b: number; t: number; g: number; e: number; n: number }
const blank = (): Inp => ({ mx: 0, my: 0, f: false, l: false, r: 0, j: 0, m: 0, mk: 0, d: 0, b: 0, t: 0, g: 0, e: 0, n: 0 })
/** Phần riêng của từng người, không nằm trong state. */
export interface Self extends Body { inp: Inp; last: Inp; first: boolean; yaw: number; pitch: number; o: Obj | null; hp: number; max: number; morph: number; dec: number; flour: number; dash: number; wt: number; tc: number; net: number; pep: number; nom: number; det: number; dcd: number; lv: number; buzz: number; cd: number; lock: number; bl: number; wash: number; back: number; pts: number; live: number; got: number; aid: Map<number, number>; lj: number; sp: number; safe: number }
const NPC = ['Cà Rốt', 'Su Su', 'Bí Ngô', 'Mắm Ruốc', 'Đậu Phộng', 'Khoai Mì', 'Bắp Non']

export class HideSim implements GameHost<HideGame> {
  state: HideGame; me: Self[]; W: World; N: Nav; map: GameMap; time: number; /** Mọi món đang bày, kể cả lúc thợ săn còn bịt mắt. */ all: Obj[] = []; block = new Set<number>(); seed = 0
  private decoy = new Map<number, { i: number; t: number }>(); private r: Rng; private ev = new EventLog(); private born = new Map<number, number>(); private clock = 0; private seek: Seeker[]; private hide: Hider[]; private off = new Set<string>(); private turn: number[] = []; private want: number; /** Nhịp tự huýt sáo: một thợ săn phải tìm càng nhiều người, bản đồ càng rộng thì huýt càng dày. */ private pace = 1; private more = 0; private nades: { id: number; k: number; i: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }[] = []; private late: { t: number; f(): void }[] = []; private ids = 0; private dirty = true; private still = new Map<number, { x: number; y: number; z: number; r: number; k: number; t: number }>(); private snaps = 0; private ended = false; private chase = false
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, mode = (HMODE as readonly string[]).includes(o.mode) ? (o.mode as Mode) : 'co', map = mapNo(o.map); this.r = rng(ctx.seed); this.map = MAPS[map]; this.W = worldOf(map); this.N = navOf(map); this.time = clamp(Number(o.time) || 120, 40, 400) * (mode === 'doi' ? 1.5 : 1)
    const who: Who[] = P.map((p, i) => ({ i, id: p.id, slot: p.slot, name: p.name, col: p.color, ro: 1, st: 0, pts: 0 })); for (let i = who.length; i < 4; i++) who.push({ i, id: '', slot: [8, 3, 10, 1, 9, 6, 11, 2, 0, 4, 5, 7].find((s) => !who.some((w) => w.slot === s))!, name: NPC[i], col: ['#ff8a3a', '#58c0a0', '#b08aff', '#f0c040'][i % 4], ro: 1, st: 0, pts: 0 })
    const n = who.length, auto = mode === 'lay' ? (n > 6 ? 2 : 1) : n > 4 ? 2 : 1; this.want = clamp(Number(o.hs) || auto, 1, max(1, n - 2)); const sk = { de: 0.2, vua: 0.5, kho: 0.85 }[o.sk] ?? 0.5
    this.seek = who.map(() => new Seeker(clamp(sk + (this.r() - 0.5) * 0.2, 0, 1), this.r)); this.hide = who.map(() => new Hider(sk, this.r))
    const rds = o.rds === 'du' ? Math.ceil(n / this.want) : clamp(Number(o.rds) || 3, 1, 8)
    this.me = who.map(() => ({ ...body(), inp: blank(), last: blank(), first: true, yaw: 0, pitch: 0, o: null, hp: 1, max: 1, morph: 0, dec: 0, flour: 0, dash: 0, wt: 0, tc: 0, net: 0, pep: 0, nom: 0, det: 0, dcd: 0, lv: 0, buzz: 0, cd: 0, lock: 0, bl: 0, wash: 0, back: 0, pts: 0, live: 0, got: 0, aid: new Map(), lj: 0, sp: 0, safe: 0 }))
    this.state = { mode, map, phase: 'hide', t: 0, left: this.time, rd: 0, rds, who, h: [], sh: [], note: '', win: -1, rv: [], ev: this.ev.list, all: o.screen === 'all' ? 1 : 0, objs: [] }; this.round()
  }
  bot(i: number) { const w = this.state.who[i]; return !w.id || this.off.has(w.id) || !!this.ctx.players.find((p) => p.id === w.id)?.bot }
  fakeId(id: number) { return this.decoy.has(id) || this.me.some((q) => q.o?.id === id) }
  private log(k: string, e: Omit<GameEvent, 'i' | 'k'> = {}) { this.ev.push(k, e); this.born.set(this.ev.list[this.ev.list.length - 1].i, this.clock) }
  private buzz(i: number, v: number | number[]) { if (!this.bot(i)) this.ctx.vibrate(this.state.who[i].id, v) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const w = this.state.who.find((q) => q.id === id); if (!w) return; const q = this.me[w.i]; q.first = true; q.inp = { ...q.last, mx: 0, my: 0, f: false }; this.hide[w.i].reset(); this.seek[w.i].reset() }
  input(id: string, d: any) {
    const w = this.state.who.find((q) => q.id === id); if (!w || !d || typeof d !== 'object' || this.off.has(id)) return; const q = this.me[w.i], p = q.inp, n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), c = (v: any, o: number) => (Number.isSafeInteger(v) && v >= 0 ? v : o)
    Object.assign(p, { mx: n(d.mx), my: n(d.my), f: !!d.f, l: !!d.l, j: c(d.j, p.j), m: c(d.m, p.m), mk: c(d.mk, p.mk), d: c(d.d, p.d), b: c(d.b, p.b), t: c(d.t, p.t), g: c(d.g, p.g), e: c(d.e, p.e), n: c(d.n, p.n) }); if (Number.isFinite(d.r)) p.r = round(wrapAngle(d.r % 1000))
    if (d.sp === q.sp && Number.isFinite(d.y) && Number.isFinite(d.p)) { q.yaw = wrapAngle(d.y % 1000); q.pitch = clamp(d.p, -1.4, 1.4); const h = this.state.h.find((e) => e.i === w.i); if (h && !h.st) { h.yaw = q.yaw; h.pitch = q.pitch } }
    // Gói đầu tiên chỉ để biết các bộ đếm đang ở đâu
    if (q.first) { q.first = false; q.last = { ...p } }
  }

  // ---- Hiệp
  private round() {
    const s = this.state, n = s.who.length; s.rd++; s.phase = 'hide'; s.t = 0; s.left = this.time; s.note = ''; s.win = -1; s.rv = []; s.sh = []; s.h = []; s.objs = []; this.nades = []; this.late = []; this.decoy.clear(); this.still.clear(); this.chase = false
    // Ai săn ít nhất thì tới lượt; người thật được săn trước máy
    if (!this.turn.length) this.turn = s.who.map((w) => (this.bot(w.i) ? 0.5 : 0) + this.r() * 0.3); const pick = [...s.who].sort((a, b) => this.turn[a.i] - this.turn[b.i]).slice(0, min(this.want, n - 1)); pick.forEach((w) => (this.turn[w.i] += 1)); this.more = moreOf(pick.length, n - pick.length, s.map); this.pace = s.mode === 'co' ? paceOf((n - pick.length) / pick.length, s.map) : 1
    this.seed = Math.floor(this.r() * 2 ** 31); this.all = deal(s.map, this.seed); this.dirty = true; this.jam()
    for (const w of s.who) { const hunt = pick.includes(w); w.st = 0; w.ro = hunt ? 0 : 1; const q = this.me[w.i]; this.fresh(q); this.hide[w.i].reset(); this.seek[w.i].reset(); if (hunt) this.hunter(w.i, 2); else { const c = this.N.main.filter((a) => !this.block.has(a) && this.N.y[a] < 1 && hypot(this.N.x[a] - this.map.base[0], this.N.z[a] - this.map.base[1]) < 8), a = c[Math.floor(this.r() * c.length)] ?? this.N.main[0]; this.place(q, this.N.x[a], this.N.y[a], this.N.z[a]); q.yaw = this.r() * 6 } }
    this.log('hide', { a: s.rd })
  }
  private fresh(q: Self) { Object.assign(q, { o: null, r: R, tall: TALL, hp: 50, max: 50, morph: HIDE.morph, dec: HIDE.decoy, flour: HIDE.flour, dash: 0, wt: HIDE.whistle * this.pace * (0.6 + this.r() * 0.5), tc: 0, net: 0, pep: TOOL.pep, nom: TOOL.net, det: 0, dcd: 4, lv: 0, cd: 0, lock: 0, bl: 0, wash: 0, back: 0, live: 0, safe: 0 }); q.aid.clear(); q.sp++ }
  private place(q: Self, x: number, y: number, z: number) { Object.assign(q, { x, y, z, vx: 0, vy: 0, vz: 0, gr: true }) }
  private hunter(i: number, st: number, at?: [number, number, number]) {
    const s = this.state, q = this.me[i], [bx, bz] = this.map.base; let x = bx, z = bz; if (!at) { const N = this.N, f = N.main.filter((a) => !this.block.has(a) && !s.h.some((h) => h.i !== i && hypot(h.x - N.x[a], h.z - N.z[a]) < 0.9)).sort((a, b) => hypot(N.x[a] - bx, N.z[a] - bz) - hypot(N.x[b] - bx, N.z[b] - bz))[0]; if (f !== undefined) { x = N.x[f]; z = N.z[f] } } q.o = null; q.r = R; q.tall = TALL
    if (at) [x, , z] = at; this.place(q, x, at ? at[1] : max(-1.5, this.W.floor(x, 1, z)), z); q.yaw = atan2(-x, -z); q.pitch = 0; s.h = s.h.filter((h) => h.i !== i); s.h.push({ i, x, y: q.y, z, yaw: q.yaw, pitch: 0, mv: 0, gr: 1, hp: COC, ht: 0, bl: 0, st, ac: 0, at: 0, sp: ++q.sp })
  }
  /** Ô đi lại nào đang vướng đồ cao, để máy vòng tránh. */
  private jam() { const N = this.N; this.block.clear(); const tall = this.all.filter((o) => KINDS[o.k].h > 0.42); for (const n of N.main) for (const o of tall) { const l = KINDS[o.k].r + R - 0.08; if (abs(N.x[n] - o.x) < l && abs(N.z[n] - o.z) < l && o.y < N.y[n] + 1.5 && o.y + KINDS[o.k].h > N.y[n] + 0.42) { this.block.add(n); break } } }
  private newId() { for (;;) { const id = 1 + Math.floor(this.r() * 9000); if (!this.all.some((o) => o.id === id)) return id } }
  private hunt() {
    const s = this.state; for (const w of s.who) if (w.ro && !this.me[w.i].o) this.auto(w.i)
    // Đánh số lại và xáo thứ tự, để danh sách không cho biết món nào vào sau
    const pool = shuffle(this.r, [...this.all]); for (const o of pool) o.id = 0; for (const o of pool) o.id = this.newId(); this.all = pool; s.objs = this.all; this.still.clear(); this.snaps = 0; s.phase = 'hunt'; s.t = 0; this.dirty = true; for (const h of s.h) h.st = 0; for (const q of this.me) { q.wt = HIDE.whistle * this.pace * (0.55 + this.r() * 0.6); q.last = { ...q.inp } } this.log('go')
  }
  /** Chưa kịp chọn hình thì mượn đại món gần nhất. */
  private auto(i: number) { const q = this.me[i]; let b: Obj | null = null, bd = 1e9; for (const o of this.all) if (!this.fakeId(o.id)) { const d = hypot(o.x - q.x, o.z - q.z) + abs(o.y - q.y) * 2; if (d < bd) { bd = d; b = o } } if (b) this.become(i, b.k, b.c) }
  private become(i: number, k: number, c: number) {
    const q = this.me[i], K = KINDS[k], fit = (r: number, h: number) => { const id = q.o?.id ?? -1; this.W.skip = id; for (const [dx, dz] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) if (abs(q.x + dx) < this.map.W - 0.2 && abs(q.z + dz) < this.map.H - 0.2 && !this.W.hit(q.x + dx, q.y + 0.03, q.z + dz, h, r)) { q.x += dx; q.z += dz; this.W.skip = -1; return true } this.W.skip = -1; return false }
    if (!fit(K.r, K.h * 0.94)) return false; const f = q.max ? q.hp / q.max : 1; q.r = K.r; q.tall = K.h * 0.94; q.max = K.hp; q.hp = max(1, Math.round(K.hp * (q.o ? f : 1))); if (q.o) { q.o.k = k; q.o.c = c } else { q.o = { id: this.newId(), k, c, x: q.x, y: q.y, z: q.z, r: round(q.inp.r) }; this.all.push(q.o) } this.sync(q); this.dirty = true; return true
  }
  private sync(q: Self) { const o = q.o!; const x = round(q.x), y = round(q.y), z = round(q.z); if (o.x !== x || o.y !== y || o.z !== z) { o.x = x; o.y = y; o.z = z; this.dirty = true } }
  private drop(id: number) { const i = this.all.findIndex((o) => o.id === id); if (i >= 0) this.all.splice(i, 1); this.dirty = true }

  step(dt: number) {
    const s = this.state; s.t += dt; this.clock += dt; if (this.born.size > 200) for (const [k, v] of this.born) if (this.clock - v > 1) this.born.delete(k)
    if (this.dirty) { this.W.put(this.all); this.dirty = false }
    if (s.phase === 'over') { if (s.t > 4 && !this.ended) { this.ended = true; this.finish() } return }
    if (s.phase === 'show') { for (const h of s.h) h.mv *= 0.9; if (s.t > SHOWT) { if (s.rd >= s.rds) { s.phase = 'over'; s.t = 0; const b = [...s.who].sort((a, b) => b.pts - a.pts)[0]; s.note = msg('{0} giỏi nhất chợ!', b.name); this.log('over', { a: b.i }) } else this.round() } return }
    for (const l of this.late) l.t -= dt; const due = this.late.filter((l) => l.t <= 0); this.late = this.late.filter((l) => l.t > 0); for (const l of due) l.f()
    for (const w of s.who) if (w.ro && !w.st) this.sneak(w.i, dt); for (const h of [...s.h]) this.stalk(h, dt)
    if (s.phase === 'hide') { if (s.t >= HIDET) this.hunt() } else {
      s.left -= dt; for (const w of s.who) { const q = this.me[w.i]; if (w.ro && w.st) { q.tc -= dt; this.ghost(w.i) } if (q.back > 0 && (q.back -= dt) <= 0) this.turnHunter(w.i) } this.fly(dt)
      for (const [id, d] of this.decoy) if ((d.t -= dt) <= 0) { d.t = 17 + this.r() * 14; const o = this.all.find((q) => q.id === id); if (o) this.whistle(o.x, o.y, o.z, 1.6) }
      if (!this.chase && s.left <= CHASE) { this.chase = true; this.log('chase'); for (const q of this.me) q.wt = min(q.wt, 2 + this.r() * HIDE.chase * min(1, this.pace)) }
      const alive = s.who.filter((w) => w.ro && !w.st).length; if (s.left <= 0 || (!alive && s.mode !== 'doi' && !this.me.some((q) => q.back > 0 && s.mode === 'doi'))) this.close(alive)
    }
    if (s.all) s.sec = { o: s.phase === 'hide' ? this.all : [], f: s.who.filter((w) => w.ro && !w.st).map((w) => { const q = this.me[w.i]; return { i: w.i, id: q.o?.id ?? 0, k: q.o?.k ?? -1, c: q.o?.c ?? 0, x: q.x, y: q.y, z: q.z, r: q.o?.r ?? 0, yaw: q.yaw, mv: hypot(q.vx, q.vz), hp: q.hp, max: q.max } }) }
  }
  private close(alive: number) {
    const s = this.state; s.phase = 'show'; s.t = 0; s.left = max(0, s.left); s.sec = undefined; s.sh = []; s.win = s.mode === 'doi' ? -1 : alive ? 1 : 0; s.note = s.mode === 'doi' ? 'Hết giờ!' : alive ? (alive === 1 ? 'Còn một người chưa bị tìm ra!' : msg('Còn {0} người chưa bị tìm ra!', alive)) : 'Thợ săn tìm ra hết!'
    s.rv = s.who.filter((w) => w.ro && !w.st).map((w) => { const q = this.me[w.i]; return { i: w.i, id: q.o!.id, x: round(q.x), y: round(q.y), z: round(q.z), k: q.o!.k } }); if (s.mode !== 'doi') for (const v of s.rv) this.me[v.i].pts += 15 + (s.rv.length === 1 ? 10 : 0); if (!alive && s.mode !== 'doi') for (const h of s.h) this.me[h.i].pts += 8
    for (const w of s.who) { w.pts = Math.round(this.me[w.i].pts); this.buzz(w.i, 60) } this.log('close', { a: s.win })
  }
  private finish() {
    const s = this.state, rows = s.who.filter((w) => w.id).sort((a, b) => b.pts - a.pts), P = this.ctx.players
    this.ctx.end({ title: s.note, rows: rows.map((w) => ({ id: w.id, name: w.name, color: P.find((p) => p.id === w.id)!.color, rank: 1 + rows.findIndex((q) => q.pts === w.pts), detail: msg('{0} điểm, bắt {1} món', w.pts, this.me[w.i].got) })) })
  }

  // ---- Người trốn
  private sneak(i: number, dt: number) {
    const s = this.state, q = this.me[i], hunt = s.phase === 'hunt'; if (this.bot(i)) this.hide[i].think(this, q, dt); const n = q.inp, o = q.last; q.tc -= dt; q.dash -= dt; q.net -= dt; q.safe -= dt; q.lj -= dt
    if (n.m !== o.m && (!hunt || !q.o || q.morph > 0)) { const k = n.mk >> 3, c = n.mk & 7; if (KINDS[k] && c < KINDS[k].col.length && !(q.o?.k === k && q.o.c === c)) { const near = this.all.some((e) => e.k === k && e.c === c && e !== q.o && hypot(e.x - q.x, e.z - q.z) < HIDE.reach + 1.2 && abs(e.y - q.y) < 3.2); if (near) { const had = !!q.o; if (this.become(i, k, c)) { if (hunt && had) q.morph--; this.buzz(i, [20, 30, 40]) } else this.buzz(i, 90) } } }
    if (n.j !== o.j) q.lj = 0.14; const rooted = q.net > 0, still = n.l || rooted, jump = q.lj > 0 && q.gr && !still; if (jump) q.lj = 0
    const K = q.o ? KINDS[q.o.k] : null, spd = (K ? K.spd : HIDE.animal) * (q.dash > 0 ? 1.45 : 1); this.W.skip = q.o?.id ?? -1; walk(this.W, q, still ? 0 : n.mx, still ? 0 : n.my, q.yaw, spd, jump, dt); this.W.skip = -1; if (still && q.gr) q.vx = q.vz = 0
    if (q.y < -4) this.place(q, ...this.far(0)); if (q.o) { if (!rooted && q.o.r !== n.r) { q.o.r = n.r; this.dirty = true } this.sync(q) }
    if (hunt && q.o) {
      q.live += dt; q.pts += dt * (s.mode === 'doi' ? 0.33 : 0.2); q.wt -= dt; if (q.wt <= 0) { q.wt = (s.left <= CHASE ? HIDE.chase * min(1, this.pace) : HIDE.whistle * this.pace); this.whistle(q.x, q.y, q.z, 1.5); this.buzz(i, 40) }
      if (n.t !== o.t && q.tc <= 0) { q.tc = HIDE.taunt; q.wt = max(q.wt, HIDE.whistle * this.pace * 0.75); const d = min(...s.h.filter((h) => !h.st).map((h) => hypot(h.x - q.x, h.z - q.z)), 40), v = d < 6 ? 8 : d < 12 ? 5 : 3; q.pts += v; this.log('taunt', { x: round(q.x + (this.r() - 0.5) * 1.4), y: round(q.y + 0.5), z: round(q.z + (this.r() - 0.5) * 1.4) }); this.ears(q.x, q.y, q.z); this.say(i, v) }
      if (n.d !== o.d && q.dec > 0) { q.dec--; const id = this.newId(); this.all.push({ ...q.o, id }); this.decoy.set(id, { i, t: 6 + this.r() * 8 }); this.dirty = true; this.buzz(i, 25) }
      if (n.b !== o.b && q.flour > 0) { q.flour--; q.dash = HIDE.dash; q.net = 0; this.log('flour', { x: round(q.x), y: round(q.y + 0.6), z: round(q.z) }); for (const h of s.h) if (hypot(h.x - q.x, h.z - q.z) < HIDE.flourR && abs(h.y - q.y) < 2.2) { this.me[h.i].bl = HIDE.blind; this.buzz(h.i, [60, 40, 60]) } }
    }
    q.last = { ...n }
  }
  private say(i: number, v: number) { this.gain.set(i, { v, n: (this.gain.get(i)?.n ?? 0) + 1 }) }
  private gain = new Map<number, { v: number; n: number }>()
  /** Người bị bắt vẫn góp vui: huýt vu vơ một chỗ nào đó cho thợ săn chạy lạc. */
  private ghost(i: number) { const q = this.me[i], n = q.inp, s = this.state; if (this.bot(i) && q.tc <= 0 && this.r() < 0.002) n.t++; if (n.t !== q.last.t && q.tc <= 0 && !q.back && s.mode === 'co') { q.tc = HIDE.ghost; q.pts += 1; const a = this.N.main[Math.floor(this.r() * this.N.main.length)]; this.whistle(this.N.x[a], this.N.y[a], this.N.z[a], 0.5) } q.last = { ...n } }
  /** Tiếng huýt vọng ra lệch vài bước, đủ để đoán khu chứ không chỉ mặt. */
  private whistle(x: number, y: number, z: number, j: number) { const a = this.r() * 6.283, l = Math.sqrt(this.r()) * j, X = round(x + cos(a) * l, 10), Z = round(z + sin(a) * l, 10); this.log('whistle', { x: X, y: round(y + 0.5, 10), z: Z }); this.ears(X, y, Z) }
  private ears(x: number, y: number, z: number) { for (const h of this.state.h) if (this.bot(h.i)) this.seek[h.i].hear(h, x, y, z) }
  private far(from: number): [number, number, number] { let b = this.N.main[0], bv = -1; for (let k = 0; k < 14; k++) { const a = this.N.main[Math.floor(this.r() * this.N.main.length)]; if (this.block.has(a)) continue; const v = min(...this.state.h.filter((h) => h.i !== from).map((h) => hypot(h.x - this.N.x[a], h.z - this.N.z[a])), 30) + this.r() * 5; if (v > bv) { bv = v; b = a } } return [this.N.x[b], this.N.y[b], this.N.z[b]] }

  // ---- Thợ săn
  private stalk(h: Hunter, dt: number) {
    const s = this.state, q = this.me[h.i]; q.cd -= dt; q.lj -= dt; if (h.ac && (h.at += dt) > (h.ac === 2 ? TOOL.detT : 0.7)) { h.ac = 0; h.at = 0 } q.bl = max(0, q.bl - dt); h.bl = round(q.bl)
    if (s.phase === 'hide') { h.st = 2; q.last = { ...q.inp }; return }
    if (h.st === 2 && (q.wash -= dt) <= 0) h.st = 0; if (h.st === 1 && (q.wash -= dt) <= 0) { h.st = 0; h.hp = 65; h.ht = 0; this.log('back', { a: h.i }) }
    if (h.st) { q.last = { ...q.inp }; h.mv = 0; q.vx = q.vz = 0; q.det = 0; return }
    if (this.bot(h.i)) this.seek[h.i].think(this, h, q, dt); const n = q.inp, o = q.last; if (n.j !== o.j) q.lj = 0.14; const jump = q.lj > 0 && q.gr; if (jump) { q.lj = 0; this.log('jump', { a: h.i }) }
    const spd = SPEED * (q.bl > 0 ? 0.45 : 1); walk(this.W, q, n.mx, n.my, h.yaw, spd, jump, dt); if (q.y < -4) this.place(q, ...this.far(h.i)); h.x = q.x; h.y = q.y; h.z = q.z; h.gr = q.gr ? 1 : 0; h.mv = hypot(q.vx, q.vz)
    q.lock -= dt; h.ht = max(0, h.ht - GUN.cool * dt * (q.lock > 0 ? 1.1 : n.f ? 0.5 : 1)); if (n.f && q.cd <= 0 && q.lock <= 0 && h.ac !== 2) this.shoot(h, q)
    if (n.g !== o.g && q.pep > 0 && !h.ac) { q.pep--; h.ac = 1; h.at = 0; this.toss(h, 1, 12, 0.2) } if (n.n !== o.n && q.nom > 0 && !h.ac) { q.nom--; h.ac = 3; h.at = 0; this.toss(h, 3, 13, 0.12) }
    q.dcd -= dt; if (n.e !== o.e && q.dcd <= 0 && !h.ac) { q.det = TOOL.detT; q.dcd = TOOL.det + TOOL.detT; q.buzz = 0; h.ac = 2; h.at = 0; this.log('det', { a: h.i }) }
    // Gà dò: chỉ cho biết gần hay xa, rung ở tay người cầm
    if (q.det > 0) { q.det -= dt; let d = 99; for (const w of s.who) if (w.ro && !w.st) { const e = this.me[w.i]; d = min(d, hypot(e.x - h.x, (e.y - h.y) * 1.4, e.z - h.z)) } q.lv = q.det <= 0 ? 0 : d < 3 ? 4 : d < 5.5 ? 3 : d < 9 ? 2 : d < TOOL.detFar ? 1 : 0; q.buzz -= dt; if (q.lv && q.buzz <= 0) { q.buzz = [0, 1.1, 0.65, 0.36, 0.2][q.lv]; this.buzz(h.i, 20 + q.lv * 12) } } else q.lv = 0
    q.last = { ...n }
  }
  private shoot(h: Hunter, q: Self) {
    const s = this.state, bot = this.bot(h.i), ey = h.y + 1.42, sp = bot ? 0.012 : 0.006 + min(1, h.mv / SPEED) * 0.012, a = this.r() * 6.283, yaw = h.yaw + cos(a) * sp * this.r(), p = h.pitch + sin(a) * sp * this.r(), dx = sin(yaw) * cos(p), dy = sin(p), dz = cos(yaw) * cos(p); q.cd = 1 / GUN.rate; h.ht += GUN.heat
    let T = this.W.ray(h.x, ey, h.z, dx, dy, dz, GUN.far).t, who: Obj | null = null; for (const o of this.all) { const t = rayObj(o, h.x, ey, h.z, dx, dy, dz, bot ? 0.02 : 0.05); if (t >= 0 && t < T) { T = t; who = o } }
    const at = { x: round(h.x + dx * T), y: round(ey + dy * T), z: round(h.z + dz * T) }; this.log('shot', { ...at, a: h.i, b: who?.id ?? 0 })
    if (who) { const id = who.id, v = this.me.findIndex((e) => e.o?.id === id), d = this.decoy.get(id)
      if (v >= 0) this.wound(v, h, GUN.dmg); else if (d) { this.decoy.delete(id); this.drop(id); this.me[d.i].pts += 4; this.say(d.i, 4); this.log('fake', { ...at, a: h.i, b: who.k * 8 + who.c }); this.tell(id, -9); this.wrong(h) } else { this.log('wrong', { ...at, a: h.i, b: id }); this.tell(id, -9); this.wrong(h) } }
    if (h.ht >= 1) { h.ht = 1; q.lock = GUN.lock; this.log('hot', { a: h.i }); this.buzz(h.i, [50, 40, 90]) }
  }
  private tell(id: number, v: number) { for (const h of this.state.h) if (this.bot(h.i)) this.seek[h.i].learn(id, v) }
  /** Bắn nhầm đồ nhà người ta: trừ tiền cọc, hết tiền thì đi rửa chén. */
  private wrong(h: Hunter) { h.hp = max(0, h.hp - PHAT); h.ht = min(1, h.ht + GUN.wrong); this.buzz(h.i, 70); if (h.hp <= 0) { h.st = 1; this.me[h.i].wash = RUA; h.ac = 0; this.log('wash', { a: h.i }) } }
  private wound(v: number, h: Hunter, d: number) {
    const s = this.state, q = this.me[v], o = q.o!; if (q.safe > 0) { this.log('wrong', { x: o.x, y: o.y + 0.3, z: o.z, a: h.i, b: o.id }); return } q.hp -= d; q.aid.set(h.i, (q.aid.get(h.i) ?? 0) + d); this.hide[v].hurt = 1.5; this.log('hit', { x: o.x, y: round(o.y + KINDS[o.k].h * 0.6), z: o.z, a: h.i, b: o.id }); this.tell(o.id, 6); this.buzz(v, 60); if (q.hp > 0) return
    const w = s.who[v], g = this.me[h.i], at: [number, number, number] = [q.x, q.y, q.z]; g.got++; if (s.mode === 'co') s.left += this.more; g.pts += s.mode === 'doi' ? 10 : 12; h.hp = min(COC, h.hp + THUONG); this.say(h.i, 12); for (const [i, x] of q.aid) if (i !== h.i && x >= 20) this.me[i].pts += 4
    this.log('caught', { x: h.i, y: v, a: o.k * 8 + o.c, b: [round(q.x), round(q.y), round(q.z), s.mode === 'co' ? this.more : 0] }); this.drop(o.id); this.still.delete(o.id); q.o = null; w.st = 1; q.tc = 3; q.sp++; this.buzz(v, [90, 50, 160]); this.buzz(h.i, [30, 30, 30, 30, 90]); q.r = R; q.tall = TALL
    if (s.mode === 'lay' && s.who.some((e) => e.ro && !e.st)) q.back = 4
    if (s.mode === 'doi') { q.back = 0; const f = this.far(h.i); s.who[h.i].ro = 1; s.who[h.i].st = 0; s.h = s.h.filter((e) => e !== h); this.fresh(g); this.place(g, ...f); g.yaw = this.r() * 6; g.safe = 4; this.auto(h.i); this.hide[h.i].reset(); this.turnHunter(v, at) }
  }
  private turnHunter(i: number, at?: [number, number, number]) { const s = this.state, w = s.who[i], q = this.me[i]; if (s.phase !== 'hunt') return; q.back = 0; w.ro = 0; w.st = 0; this.fresh(q); this.hunter(i, 2, at); q.wash = at ? 5 : 1.5; this.seek[i].reset(); this.log('join', { a: i }) }
  private toss(h: Hunter, k: number, v: number, up: number) { const p = h.pitch + up, c = cos(p), q = this.me[h.i]; this.nades.push({ id: ++this.ids, k, i: h.i, x: h.x + sin(h.yaw) * 0.25, y: h.y + 1.35, z: h.z + cos(h.yaw) * 0.25, vx: sin(h.yaw) * c * v + q.vx * 0.4, vy: sin(p) * v, vz: cos(h.yaw) * c * v + q.vz * 0.4, t: 0 }); this.log('toss', { a: h.i, b: k }) }
  private fly(dt: number) {
    const s = this.state; this.nades = this.nades.filter((f) => {
      f.t += dt; f.vy -= 15 * dt; const l = hypot(f.vx, f.vy, f.vz), h = this.W.ray(f.x, f.y, f.z, f.vx / l, f.vy / l, f.vz / l, l * dt + 0.1); if (h.n >= 0 && (f.k === 1 || h.n === 2 || h.n < 2 || h.n > 3)) { if (f.k === 1 || h.n === 2) { f.k === 1 ? this.pepper(f) : this.netting(f); return false } f.vx *= -0.2; f.vz *= -0.2; return f.t < 4 } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; return f.y > -5
    }); s.sh = this.nades.map(({ id, k, x, y, z }) => ({ id, k, x, y, z }))
  }
  private pepper(f: { x: number; y: number; z: number; i: number }) { const y = f.y + 0.3; this.log('pep', { x: round(f.x), y: round(f.y), z: round(f.z), a: f.i }); this.late.push({ t: 0.75, f: () => { for (const w of this.state.who) { const o = this.me[w.i].o; if (!w.ro || w.st || !o || hypot(o.x - f.x, o.y - f.y, o.z - f.z) > TOOL.pepR || !this.W.sees(f.x, y, f.z, o.x, o.y + KINDS[o.k].h * 0.7, o.z)) continue; this.log('sneeze', { x: o.x, y: round(o.y + KINDS[o.k].h), z: o.z, b: o.id }); this.tell(o.id, 4); this.buzz(w.i, [40, 40, 120]) } } }) }
  private netting(f: { x: number; y: number; z: number; i: number }) { const got: number[] = []; for (const w of this.state.who) { const q = this.me[w.i], o = q.o; if (!w.ro || w.st || !o || q.safe > 0 || hypot(o.x - f.x, o.z - f.z) > TOOL.netR || abs(o.y - f.y) > 1.4) continue; q.net = TOOL.netT; got.push(o.id); this.tell(o.id, 5); this.buzz(w.i, [120, 60, 120]) } this.log('net', { x: round(f.x), y: round(this.W.floor(f.x, f.y + 0.2, f.z, 0.1, true)), z: round(f.z), a: f.i, b: got }) }

  // ---- Gửi đi
  private pack(l: Iterable<Obj>) { const a: number[] = []; for (const o of l) a.push(o.id, o.k * 8 + o.c, Math.round(o.x * 100), Math.round(o.y * 100), Math.round(o.z * 100), Math.round(o.r * 100)); return a }
  snapshot(): HideGame {
    const s = this.state, now = this.clock, full = this.snaps++ % 10 === 0, mv: Obj[] = [], fresh = !this.still.size; for (const o of s.objs) { const e = this.still.get(o.id); if (!e) this.still.set(o.id, { x: o.x, y: o.y, z: o.z, r: o.r, k: o.k * 8 + o.c, t: fresh ? -9 : now }); else { if (e.x !== o.x || e.y !== o.y || e.z !== o.z || e.r !== o.r || e.k !== o.k * 8 + o.c) Object.assign(e, { x: o.x, y: o.y, z: o.z, r: o.r, k: o.k * 8 + o.c, t: now }); if (now - e.t < 0.5) mv.push(o) } }
    const { objs: _, sec: __, ...pub } = s; return { ...pub, objs: undefined as any, o: full ? this.pack(s.objs) : null, mv: this.pack(mv), who: s.who.map((w) => ({ ...w })), h: s.h.map((h) => ({ ...h, x: round(h.x), y: round(h.y), z: round(h.z), yaw: round(h.yaw, 1000), pitch: round(h.pitch, 1000), mv: round(h.mv, 10), ht: round(h.ht), at: round(h.at) })), sh: s.sh.map((q) => ({ ...q, x: round(q.x), y: round(q.y), z: round(q.z) })), t: round(s.t), left: round(s.left), ev: s.ev.filter((e) => now - (this.born.get(e.i) ?? 0) < 0.45) }
  }
  /** Thợ săn chỉ nhận chuyện của tay mình. Phe trốn mới được biết số bày đồ và chỗ của đồng bọn. */
  hud(id: string) {
    const s = this.state, w = s.who.find((q) => q.id === id); if (!w) return null; const q = this.me[w.i], g = this.gain.get(w.i), top = { ph: s.phase, sp: q.sp, pts: Math.floor(q.pts), g: g ? [g.n, g.v] : [0, 0] }
    if (!w.ro) { const h = s.h.find((e) => e.i === w.i); return { ro: 0, ...top, st: h?.st ?? 2, hp: h?.hp ?? 0, wait: s.phase === 'hide' ? Math.ceil(HIDET - s.t) : Math.ceil(max(0, q.wash)), lock: q.lock > 0, pep: q.pep, nom: q.nom, det: q.det > 0, dcd: Math.ceil(max(0, q.dcd)), lv: q.lv } }
    const near = s.phase === 'hunt' ? min(...s.h.filter((h) => !h.st).map((h) => hypot(h.x - q.x, h.y - q.y, h.z - q.z)), 99) : 99, mates = s.who.filter((e) => e.ro && !e.st && e !== w).map((e) => { const p = this.me[e.i]; return [e.i, p.o?.id ?? 0, p.o ? p.o.k * 8 + p.o.c : -1, round(p.x), round(p.y), round(p.z), p.o ? p.o.r : round(p.yaw), round(hypot(p.vx, p.vz), 1)] })
    return { ro: 1, ...top, st: w.st, seed: s.phase === 'hide' ? this.seed : 0, wait: s.phase === 'hide' ? Math.ceil(HIDET - s.t) : 0, me: q.o?.id ?? 0, k: q.o ? q.o.k * 8 + q.o.c : -1, at: [round(q.x), round(q.y), round(q.z)], hp: max(0, q.hp), max: q.max, morph: q.morph, dec: q.dec, flour: q.flour, tc: Math.ceil(max(0, q.tc)), wt: s.phase === 'hunt' ? Math.ceil(max(0, q.wt)) : 0, net: q.net > 0, dash: q.dash > 0, near: near < 5 ? 3 : near < 9 ? 2 : near < 14 ? 1 : 0, back: Math.ceil(q.back), mates, dk: [...this.decoy].filter(([, d]) => d.i === w.i).map(([k]) => k) }
  }
}
