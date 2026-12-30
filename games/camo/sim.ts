import { clamp, EventLog, msg, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { kindAt } from '../hide/kit'
import { MAPS, type Box, type GameMap, type Obj } from '../hide/maps'
import { body, mapNo, navOf, R, TALL, walk, worldOf, type Nav, type World } from '../hide/world'
import { stock } from './big'
import { Hider, Seeker } from './bot'
import { CR, paceOf, prowl, speedOf, type Crawler } from './move'
import { BUCKET, CHASE, CHIRP, CMODE, DAB, DASH, encode, GUN, HIDET, HP, MAXDAB, NUDGE, okPaint, PAGE, RUN, SC, SHOWT, SPEED, STANCE, TAUNT, UPMAX, WASH, WHITE, type Mode } from './kit'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** st của người trốn: 0 đang trốn, 1 đã bị bắt. ok: đã chốt chỗ. */
export interface Who { i: number; id: string; slot: number; name: string; col: string; ro: 0 | 1; st: number; pts: number; ok: number }
export interface Hunter { i: number; x: number; y: number; z: number; yaw: number; pitch: number; mv: number; gr: number; am: number; ac: number; sp: number; zm: number }
/** Người trốn trên sân. ps: dáng, lk: đang nép, hp: còn chịu được mấy phát. */
export interface Guest { i: number; x: number; y: number; z: number; yaw: number; ps: number; lk: number; mv: number; hp: number; /** Đang bám tường. */ on: number }
export interface Page { i: number; v: number; n: number; at: number; s: string }
export interface CamoGame {
  mode: Mode; map: number; seed: number; phase: 'hide' | 'hunt' | 'show' | 'over'; t: number; left: number; hideT: number; rd: number; rds: number; who: Who[]; h: Hunter[]; b: Guest[]; note: Text; win: number; rv: { i: number; m: number }[]; ev: GameEvent[]; /** Màn chính xem gì. */ all: number
  pg: Page[]
  /** Chỉ có trên máy chính, không gửi đi: chỗ mọi người lúc đang trốn và các nét sơn. */ sec?: Guest[]; pa?: string[]
}
interface Inp { mx: number; my: number; f: boolean; j: number; lk: boolean; fa: number; ps: number; up: number; g: number; t: number; b: number; ru: number; ask: boolean; zm: boolean }
const blank = (): Inp => ({ mx: 0, my: 0, f: false, j: 0, lk: false, fa: 0, ps: 0, up: 0, g: 0, t: 0, b: 0, ru: 0, ask: false, zm: false })
export interface Self extends Crawler { /** Mặt quay hướng nào, đứng yên bao lâu, tốc độ, mốc bấm Xong của hiệp này. */ face: number; still: number; mv: number; rdy: number; inp: Inp; last: Inp; first: boolean; yaw: number; pitch: number; lk: boolean; ps: number; up: number; hp: number; dash: number; safe: number; tc: number; wt: number; cd: number; am: number; bk: number; paint: string; ver: number; hot: number; match: number; nerve: number; pts: number; got: number; sp: number; lj: number; wash: [number, number]; ask: boolean; back: number }
const NPC = ['Tí', 'Sửu', 'Mão', 'Thìn']

export class CamoSim implements GameHost<CamoGame> {
  state: CamoGame; me: Self[]; W: World; N: Nav; map: GameMap; r: Rng; block = new Set<number>(); hideT: number
  private ev = new EventLog(); private seek: Seeker[]; private hide: Hider[]; private off = new Set<string>(); private turn: number[] = []; private want: number; private time: number; private chase = false; private ended = false; private ptr = 0; private gain = new Map<number, { v: number; n: number }>()
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, mode = (CMODE as readonly string[]).includes(o.mode) ? (o.mode as Mode) : 'co', map = mapNo(o.map); this.r = rng(ctx.seed); this.map = MAPS[map]; this.W = worldOf(map); this.N = navOf(map); this.time = clamp(Number(o.time) || 150, 40, 400); this.hideT = clamp(Number(o.hide) || HIDET, 15, 240)
    const who: Who[] = P.map((p, i) => ({ i, id: p.id, slot: p.slot, name: p.name, col: p.color, ro: 1, st: 0, pts: 0, ok: 0 })); for (let i = who.length; i < 4; i++) who.push({ i, id: '', slot: [8, 3, 10, 1, 9, 6, 11, 2, 0, 4, 5, 7].find((s) => !who.some((w) => w.slot === s))!, name: NPC[i], col: ['#ff8a3a', '#58c0a0', '#b08aff', '#f0c040'][i], ro: 1, st: 0, pts: 0, ok: 0 })
    const n = who.length; this.want = mode === 'nguoc' ? n - 1 : clamp(Number(o.hs) || (mode === 'co' && n > 5 ? 2 : 1), 1, max(1, n - 2)); const sk = { de: 0.2, vua: 0.5, kho: 0.85 }[o.sk] ?? 0.5
    this.seek = who.map(() => new Seeker(clamp(sk + (this.r() - 0.5) * 0.2, 0, 1), this.r)); this.hide = who.map(() => new Hider(clamp(sk + (this.r() - 0.5) * 0.3, 0, 1), this.r))
    this.me = who.map(() => ({ ...body(), on: false, wa: 0, face: 0, still: 0, mv: 0, rdy: 0, inp: blank(), last: blank(), first: true, yaw: 0, pitch: 0, lk: false, ps: 0, up: 0, hp: HP, dash: 0, safe: 0, tc: 0, wt: 0, cd: 0, am: GUN.tank, bk: 0, paint: '', ver: 0, hot: 0, match: -1, nerve: 0, pts: 0, got: 0, sp: 0, lj: 0, wash: [0, 0], ask: false, back: 0 }))
    this.state = { mode, map, seed: 0, phase: 'hide', t: 0, left: this.time, hideT: this.hideT, rd: 0, rds: o.rds === 'du' ? Math.ceil(n / (mode === 'nguoc' ? 1 : this.want)) : clamp(Number(o.rds) || 3, 1, 8), who, h: [], b: [], note: '', win: -1, rv: [], ev: this.ev.list, all: o.screen === 'lo' ? 1 : 0, pg: [] }; this.round()
  }
  bot(i: number) { const w = this.state.who[i]; return !w.id || this.off.has(w.id) || !!this.ctx.players.find((p) => p.id === w.id)?.bot }
  private buzz(i: number, v: number | number[]) { if (!this.bot(i)) this.ctx.vibrate(this.state.who[i].id, v) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const w = this.state.who.find((q) => q.id === id); if (!w) return; const q = this.me[w.i]; q.first = true; q.inp = { ...q.last, mx: 0, my: 0, f: false }; if (!q.lk) this.hide[w.i].reset(); this.seek[w.i].reset() }
  input(id: string, d: any) {
    const w = this.state.who.find((q) => q.id === id); if (!w || !d || typeof d !== 'object' || this.off.has(id)) return; const q = this.me[w.i], p = q.inp, n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), c = (v: any, o: number) => (Number.isSafeInteger(v) && v >= 0 ? v : o)
    // Nét sơn đi riêng: cắt danh sách về chỗ `at` rồi nối thêm, nên gửi lại bao nhiêu lần cũng ra một kết quả
    if (Array.isArray(d.pt)) { const [sp, at, s] = d.pt; if (sp === q.sp && w.ro && !w.st && okPaint(s) && Number.isSafeInteger(at) && at >= 0 && at * DAB <= q.paint.length && at * DAB + s.length <= MAXDAB * DAB) { if (at * DAB < q.paint.length) q.ver++; q.paint = q.paint.slice(0, at * DAB) + s; q.hot = 1 } return }
    if (Number.isFinite(d.ma)) q.match = clamp(Math.round(d.ma), 0, 100)
    if (d.mx === undefined && d.f === undefined) return
    Object.assign(p, { mx: n(d.mx), my: n(d.my), f: !!d.f, zm: !!d.zm, lk: !!d.lk && d.sp === q.sp, ask: !!d.ask, j: c(d.j, p.j), g: c(d.g, p.g), t: c(d.t, p.t), b: c(d.b, p.b), ru: c(d.ru, p.ru), ps: clamp(c(d.ps, p.ps), 0, STANCE.length - 1) }); if (Number.isFinite(d.fa)) p.fa = wrapAngle(d.fa % 1000); if (Number.isFinite(d.up)) p.up = clamp(d.up, 0, UPMAX)
    if (d.sp === q.sp && Number.isFinite(d.y) && Number.isFinite(d.p)) { q.yaw = wrapAngle(d.y % 1000); q.pitch = clamp(d.p, -1.4, 1.4); const h = this.state.h.find((e) => e.i === w.i); if (h) { h.yaw = q.yaw; h.pitch = q.pitch } }
    if (q.first) { q.first = false; q.last = { ...p } }
  }

  private round() {
    const s = this.state, n = s.who.length; s.rd++; s.phase = 'hide'; s.t = 0; s.left = this.time; s.note = ''; s.win = -1; s.rv = []; s.h = []; s.b = []; s.pg = []; this.chase = false; this.ptr = 0
    if (!this.turn.length) this.turn = s.who.map((w) => (this.bot(w.i) ? 0.5 : 0) + this.r() * 0.3); const pick = [...s.who].sort((a, b) => this.turn[a.i] - this.turn[b.i]).slice(0, min(this.want, n - 1)); pick.forEach((w) => (this.turn[w.i] += 1))
    s.seed = Math.floor(this.r() * 2 ** 31); const all = stock(s.map, s.seed); this.W.put(all); this.jam(all)
    for (const w of s.who) { const hunt = pick.includes(w); w.st = 0; w.ok = 0; w.ro = hunt ? 0 : 1; const q = this.me[w.i]; this.fresh(q); this.hide[w.i].reset(); this.seek[w.i].reset(); if (hunt) this.hunter(w.i); else { const c = this.N.main.filter((a) => !this.block.has(a) && this.N.y[a] < 1 && hypot(this.N.x[a] - this.map.base[0], this.N.z[a] - this.map.base[1]) < 8), a = c[Math.floor(this.r() * c.length)] ?? this.N.main[0]; this.place(q, this.N.x[a], this.N.y[a], this.N.z[a]); q.yaw = this.r() * 6 } }
    this.ev.push('hide', { a: s.rd })
  }
  private fresh(q: Self) { Object.assign(q, { on: false, still: 0, mv: 0, rdy: q.inp.ru, r: CR, tall: TALL * SC, hp: HP, dash: 0, safe: 0, tc: 0, wt: CHIRP * (0.5 + this.r() * 0.6), cd: 0, am: GUN.tank, bk: 0, lk: false, ps: 0, up: 0, paint: '', hot: 0, match: -1, nerve: 0, back: 0 }); q.ver++; q.sp++; q.inp.lk = false }
  private place(q: Self, x: number, y: number, z: number) { Object.assign(q, { x, y, z, vx: 0, vy: 0, vz: 0, gr: true, on: false, still: 0 }) }
  private hunter(i: number, at?: [number, number, number]) {
    const s = this.state, q = this.me[i], [bx, bz] = this.map.base, N = this.N; let x = bx, z = bz, y = 0; if (at) [x, y, z] = at; else { const f = N.main.filter((a) => !this.block.has(a) && !s.h.some((h) => h.i !== i && hypot(h.x - N.x[a], h.z - N.z[a]) < 0.9)).sort((a, b) => hypot(N.x[a] - bx, N.z[a] - bz) - hypot(N.x[b] - bx, N.z[b] - bz))[0]; if (f !== undefined) { x = N.x[f]; z = N.z[f]; y = N.y[f] } }
    q.r = R; q.tall = TALL; q.lk = false; q.am = GUN.tank; this.place(q, x, y, z); q.yaw = atan2(-x, -z); q.pitch = 0; s.h = s.h.filter((h) => h.i !== i); s.h.push({ i, x, y, z, yaw: q.yaw, pitch: 0, mv: 0, gr: 1, am: q.am, ac: 0, sp: ++q.sp, zm: 0 })
  }
  private jam(all: Obj[]) { const N = this.N; this.block.clear(); const tall = all.filter((o) => kindAt(o.k).h > 0.42); for (const n of N.main) for (const o of tall) { const l = kindAt(o.k).r + R - 0.08; if (abs(N.x[n] - o.x) < l && abs(N.z[n] - o.z) < l && o.y < N.y[n] + 1.5 && o.y + kindAt(o.k).h > N.y[n] + 0.42) { this.block.add(n); break } } }
  private hunt() {
    const s = this.state; for (const w of s.who) if (w.ro) { const q = this.me[w.i]; w.ok = 1; if (this.bot(w.i)) this.hide[w.i].settle(this, q); else if (q.match < 0) q.match = q.paint ? 45 : 10; q.last = { ...q.inp } }
    s.h.forEach((h) => { this.hunter(h.i); this.seek[h.i].reset() }); s.phase = 'hunt'; s.t = 0; this.ev.push('go')
  }
  /** Tường gần nhất quanh một điểm: hướng quay lưng vào và khoảng cách. */
  wall(x: number, y: number, z: number, far = 1.1): { yaw: number; d: number; box: Box } | null { let o = null as null | { yaw: number; d: number; box: Box }; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, h = this.rayBox(x, y + 0.75, z, sin(a), 0, cos(a), o ? o.d : far); if (h && h.box.y1 - h.box.y0 > 0.9) o = { yaw: wrapAngle(a + Math.PI), d: h.t, box: h.box } } return o }
  rayBox(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) { let T = far, box: Box | null = null; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); for (const b of this.W.box) { const ax = (b.x0 - x) * ix, bx = (b.x1 - x) * ix, ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy, az = (b.z0 - z) * iz, bz = (b.z1 - z) * iz, a = max(min(ax, bx), min(ay, by), min(az, bz)), e = min(max(ax, bx), max(ay, by), max(az, bz)); if (a > 0 && a < e && a < T && b.m) { T = a; box = b } } return box ? { t: T, box } : null }

  /** Đang lội nước: sơn không bám, không nép được. */
  wade(x: number, y: number, z: number) { const w = this.map.water; return !!w && y < w.y - 0.05 && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 }

  step(dt: number) {
    const s = this.state; s.t += dt
    if (s.phase === 'over') { if (s.t > 5 && !this.ended) { this.ended = true; this.finish() } return }
    if (s.phase === 'show') { for (const h of s.h) h.mv *= 0.9; if (s.t > max(4, min(SHOWT, s.rv.length * 4 + 1))) { if (s.rd >= s.rds) { s.phase = 'over'; s.t = 0; const b = [...s.who].sort((a, b) => b.pts - a.pts)[0]; s.note = msg('{0} là tắc kè chúa!', b.name); this.ev.push('over', { a: b.i }) } else this.round() } return }
    for (const w of s.who) if (w.ro && !w.st) this.sneak(w, dt); for (const h of [...s.h]) this.stalk(h, dt)
    const guests = s.who.filter((w) => w.ro && !w.st).map((w): Guest => { const q = this.me[w.i]; return { i: w.i, x: round(q.x), y: round(q.y + q.up), z: round(q.z), yaw: round(q.face), ps: q.ps, lk: q.lk ? 1 : 0, mv: round(q.mv, 10), hp: q.hp, on: q.on ? 1 : 0 } })
    s.pa = this.me.map((q) => q.paint)
    if (s.phase === 'hide') { s.sec = guests; s.b = []; const hid = s.who.filter((w) => w.ro); if (s.t >= this.hideT || (s.t > 6 && hid.every((w) => this.bot(w.i) ? w.ok : this.me[w.i].inp.ru > this.me[w.i].rdy))) this.hunt(); return }
    s.sec = undefined; s.b = guests; s.left -= dt; for (const w of s.who) { const q = this.me[w.i]; if (w.st && q.back > 0 && (q.back -= dt) <= 0 && s.mode === 'lay') { w.ro = 0; w.st = 0; this.fresh(q); this.hunter(w.i, [q.x, q.y, q.z]); this.seek[w.i].reset(); this.ev.push('join', { a: w.i }) } }
    if (!this.chase && s.left <= CHASE) { this.chase = true; this.ev.push('chase') }
    if (s.left <= 0 || !guests.length) this.close(guests.length)
  }
  private close(alive: number) {
    const s = this.state; s.phase = 'show'; s.t = 0; s.left = max(0, s.left); s.win = alive ? 1 : 0; s.note = alive ? (alive === 1 ? 'Còn một con tắc kè chưa lộ!' : msg('Còn {0} con tắc kè chưa lộ!', alive)) : 'Tìm ra hết tắc kè!'
    s.rv = s.b.map((b) => ({ i: b.i, m: this.me[b.i].match })).sort((a, b) => a.m - b.m); for (const v of s.rv) this.me[v.i].pts += 40 + Math.round(max(0, v.m) * 0.2); if (!alive) for (const h of s.h) this.me[h.i].pts += 20
    for (const w of s.who) { w.pts = Math.round(this.me[w.i].pts); this.buzz(w.i, 60) } this.ev.push('close', { a: s.win })
  }
  private finish() { const s = this.state, rows = s.who.filter((w) => w.id).sort((a, b) => b.pts - a.pts), P = this.ctx.players; this.ctx.end({ title: s.note, rows: rows.map((w) => ({ id: w.id, name: w.name, color: P.find((p) => p.id === w.id)!.color, rank: 1 + rows.findIndex((q) => q.pts === w.pts), detail: msg('{0} điểm, bắt {1} con', w.pts, this.me[w.i].got) })) }) }

  // ---- Người trốn
  private sneak(w: Who, dt: number) {
    const s = this.state, i = w.i, q = this.me[i], hunt = s.phase === 'hunt'; if (this.bot(i)) this.hide[i].think(this, q, dt); const n = q.inp, o = q.last, bot = this.bot(i); q.dash -= dt; q.safe -= dt; q.tc -= dt; q.lj -= dt; if (!bot) this.roam(w, q, dt); else {
    if (q.on) { q.on = false; q.gr = false } if (n.lk && !q.lk && q.gr && !this.wade(q.x, q.y, q.z)) { q.lk = true; q.vx = q.vz = 0; } else if (!n.lk && q.lk) { q.lk = false; q.up = 0; q.r = CR }
    w.ok = q.lk ? 1 : 0; q.ps = q.lk ? n.ps : 0
    if (q.lk) {
      // Đã nép: chỉ nhích từng chút, bám tường thì leo lên xuống
      const P = STANCE[n.ps]; q.r = 0.14; if (hypot(n.mx, n.my) > 0.05) walk(this.W, q, n.mx, n.my, q.yaw, NUDGE, false, dt); else q.vx = q.vz = 0; let up = P.wall ? n.up : 0; if (up > 0) { const bx = -sin(n.fa), bz = -cos(n.fa); if (!this.W.hit(q.x + bx * 0.45, q.y + up + 0.5, q.z + bz * 0.45, 0.4, 0.06, true)) up = min(up, q.up) } q.up += clamp(up - q.up, -2.5 * dt, 2.5 * dt); while (q.up > 0 && this.W.hit(q.x, q.y + q.up + 0.4, q.z, TALL * SC - 0.5, 0.1, true)) { q.up = max(0, q.up - 0.05); if (q.up === 0) break }
    } else { if (n.j !== o.j) q.lj = 0.14; const J = q.lj > 0 && q.gr; if (J) q.lj = 0; walk(this.W, q, n.mx, n.my, q.yaw, RUN * (q.dash > 0 ? 1.35 : 1), J, dt); if (q.y < -4) this.place(q, ...this.far()) } q.mv = hypot(q.vx, q.vz); q.face = q.lk ? n.fa : q.yaw }
    if (hunt) {
      const load = s.who.filter((e) => e.ro && !e.st).length / max(1, s.h.length); q.wt -= dt; if (q.wt <= 0) { q.wt = CHIRP * (s.left < CHASE ? 0.5 : clamp(1.7 / load, 0.6, 1.4)); this.chirp(q, 2.2); this.buzz(i, 40) }
      if (n.t !== o.t && q.tc <= 0) { q.tc = TAUNT; const d = min(...s.h.map((h) => hypot(h.x - q.x, h.z - q.z)), 40), v = d < 5 ? 10 : d < 10 ? 6 : 3; q.pts += v; this.say(i, v); this.chirp(q, 1.1) }
      // Gan lì: thợ săn nhìn ngay mặt mà không nhận ra
      let eye = false; for (const h of s.h) { const d = hypot(h.x - q.x, h.z - q.z); if (d < 9 && abs(wrapAngle(atan2(q.x - h.x, q.z - h.z) - h.yaw)) < 0.5 && this.W.sees(h.x, h.y + 1.42, h.z, q.x, q.y + q.up + 0.7, q.z)) { eye = true; break } } q.pts += dt * (eye ? 2.5 : 0.25); if (eye && (q.nerve += dt) > 4) { q.nerve = 0; this.say(i, 10) }
    }
    q.hot = max(0, q.hot - dt); q.last = { ...n }
  }
  /** Người thật: chạy, đổi dáng, bám tường lúc nào cũng được. Đang cầm cọ thì đứng yên. */
  private roam(w: Who, q: Self, dt: number) {
    const n = q.inp, o = q.last, held = n.lk && (q.gr || q.on) && !this.wade(q.x, q.y, q.z); if (n.j !== o.j) q.lj = 0.14; const J = q.lj > 0 && (q.gr || q.on) && !held; if (J) q.lj = 0; q.r = CR; q.up = 0
    prowl(this.W, q, held ? 0 : n.mx, held ? 0 : n.my, q.yaw, RUN * paceOf(STANCE[n.ps].go, q.dash > 0), n.g !== o.g, J, dt); if (q.y < -4) this.place(q, ...this.far())
    q.mv = speedOf(q); q.still = q.mv > 0.2 || !(q.gr || q.on) ? 0 : q.still + dt; q.lk = q.still > 0.15; q.ps = n.ps; q.face = n.fa; w.ok = q.lk ? 1 : 0
  }
  private say(i: number, v: number) { this.gain.set(i, { v, n: (this.gain.get(i)?.n ?? 0) + 1 }) }
  private chirp(q: Self, j: number) { const a = this.r() * 6.283, l = Math.sqrt(this.r()) * j, x = round(q.x + cos(a) * l, 10), z = round(q.z + sin(a) * l, 10); this.ev.push('chirp', { x, y: round(q.y + q.up + 0.6, 10), z }); for (const h of this.state.h) if (this.bot(h.i)) this.seek[h.i].hear(h, x, q.y, z) }
  private far(): [number, number, number] { let b = this.N.main[0], bv = -1; for (let k = 0; k < 14; k++) { const a = this.N.main[Math.floor(this.r() * this.N.main.length)]; if (this.block.has(a)) continue; const v = min(...this.state.h.map((h) => hypot(h.x - this.N.x[a], h.z - this.N.z[a])), 30); if (v > bv) { bv = v; b = a } } return [this.N.x[b], this.N.y[b], this.N.z[b]] }
  /** Các quả cầu bao thân, đã đặt vào thế giới. */
  balls(i: number) { const q = this.me[i], P = STANCE[q.ps], a = q.face, s = sin(a), c = cos(a); return P.ball.map(([x, y, z, r]) => [q.x + (c * x + s * z) * SC, q.y + q.up + y * SC, q.z + (-s * x + c * z) * SC, r * SC] as const) }

  // ---- Thợ săn
  private stalk(h: Hunter, dt: number) {
    const s = this.state, q = this.me[h.i], look = s.phase === 'hide'; q.cd -= dt; q.lj -= dt; q.bk = max(0, q.bk - dt); h.ac = max(0, h.ac - dt)
    if (this.bot(h.i)) this.seek[h.i].think(this, h, q, dt); const n = q.inp, o = q.last; if (n.j !== o.j) q.lj = 0.14; const J = q.lj > 0 && q.gr; if (J) q.lj = 0; walk(this.W, q, n.mx, n.my, h.yaw, SPEED * (n.zm ? 0.6 : 1), J, dt); if (q.y < -4) this.place(q, ...this.far()); h.x = q.x; h.y = q.y; h.z = q.z; h.gr = q.gr ? 1 : 0; h.mv = hypot(q.vx, q.vz); h.zm = n.zm ? 1 : 0
    const [bx, bz] = this.map.base; if (hypot(h.x - bx, h.z - bz) < GUN.well && q.am < GUN.tank && q.cd <= 0) { q.am++; q.cd = GUN.fill; if (q.am === GUN.tank) this.ev.push('full', { a: h.i }) } h.am = q.am
    if (!look) { if (n.f && q.cd <= 0) { if (q.am > 0) this.shoot(h, q); else if (!o.f) { this.ev.push('dry', { a: h.i }); q.cd = 0.4 } } if (n.b !== o.b && q.bk <= 0) this.splash(h, q) } q.last = { ...n }
  }
  private shoot(h: Hunter, q: Self) {
    const s = this.state, bot = this.bot(h.i), ey = h.y + 1.42, sp = bot ? 0.014 : h.zm ? 0.002 : 0.006 + min(1, h.mv / SPEED) * 0.014, a = this.r() * 6.283, yaw = h.yaw + cos(a) * sp * this.r(), p = h.pitch + sin(a) * sp * this.r(), dx = sin(yaw) * cos(p), dy = sin(p), dz = cos(yaw) * cos(p); q.cd = 1 / GUN.rate; q.am--; h.am = q.am
    let T = this.W.ray(h.x, ey, h.z, dx, dy, dz, GUN.far).t, who = -1, part = 1; for (const o of this.W.dyn) { const t = slab(o, h.x, ey, h.z, dx, dy, dz); if (t > 0 && t < T) T = t }
    for (const w of s.who) if (w.ro && !w.st) this.balls(w.i).forEach(([x, y, z, r], k) => { const ox = x - h.x, oy = y - ey, oz = z - h.z, t = ox * dx + oy * dy + oz * dz; if (t < 0) return; const d2 = ox * ox + oy * oy + oz * oz - t * t, R2 = (r + (bot ? 0 : 0.03)) ** 2; if (d2 > R2) return; const u = t - Math.sqrt(R2 - d2); if (u < T + 0.25 && (who < 0 || u < T)) { T = min(T, u); who = w.i; part = k } })
    this.ev.push('shot', { x: round(h.x + dx * T), y: round(ey + dy * T), z: round(h.z + dz * T), a: h.i, b: who }); if (who >= 0) this.wet(who, h, part, true)
  }
  /** Tạt nước ra trước: không bắt được ai nhưng ai ướt thì trôi sơn. */
  private splash(h: Hunter, q: Self) { q.bk = BUCKET.cd; h.ac = 0.6; this.ev.push('splash', { a: h.i, x: h.x, y: h.y + 1, z: h.z, b: round(h.yaw) }); for (const w of this.state.who) { if (!w.ro || w.st) continue; const e = this.me[w.i], d = hypot(e.x - h.x, e.z - h.z); if (d < BUCKET.far && abs(e.y + e.up - h.y) < 2.4 && abs(wrapAngle(atan2(e.x - h.x, e.z - h.z) - h.yaw)) < BUCKET.arc && this.W.sees(h.x, h.y + 1.3, h.z, e.x, e.y + e.up + 0.7, e.z)) for (let k = 0; k < 3; k++) this.wet(w.i, h, k, false) } }
  private wet(i: number, h: Hunter, part: number, hit: boolean) {
    const s = this.state, q = this.me[i], w = s.who[i], [x, y, z] = WASH[part] ?? WASH[1]; if (q.safe > 0 && hit) return
    q.wash = [q.wash[0] + 1, part]; if (this.bot(i)) this.stain(q, encode({ x, y, z, r: 0.27, c: WHITE, g: 0.4, dot: false })); q.match = max(0, q.match - 18); this.hide[i].scare = 1; if (!hit) { this.buzz(i, 60); return }
    const g = this.me[h.i]; g.am = min(GUN.tank, g.am + GUN.back); q.hp--; this.buzz(i, [80, 40, 120]); this.ev.push('hit', { x: round(q.x), y: round(q.y + q.up + 0.8), z: round(q.z), a: h.i, b: i }); if (q.hp > 0) { q.safe = 0.55; q.dash = DASH; if (q.on) { q.on = false; q.gr = false } return }
    g.got++; g.pts += 50; this.say(h.i, 50); for (const e of s.h) if (e !== h) this.me[e.i].pts += 8; w.st = 1; w.ok = 0; q.lk = q.on = false; q.inp.lk = false; q.sp++; q.back = 4; this.buzz(h.i, [30, 30, 30, 30, 90]); this.ev.push('caught', { x: round(q.x), y: round(q.y + q.up), z: round(q.z), a: h.i, b: i })
  }
  /** Thêm nét cho máy hoặc cho vết nước. */
  stain(q: Self, d: string) { if (q.paint.length + d.length > MAXDAB * DAB) return; q.paint += d; q.hot = 1 }

  // ---- Gửi đi
  private pages(): Page[] {
    const s = this.state, l: [number, number][] = []; if (s.phase === 'hide' || s.phase === 'over') return []; const at: [number, number][] = []; for (const w of s.who) { const q = this.me[w.i]; if (!q.paint || !(w.ro || w.st)) continue; const n = Math.ceil(q.paint.length / DAB / PAGE); for (let k = 0; k < n; k++) at.push([w.i, k]); if (q.hot > 0) l.push([w.i, n - 1]) }
    if (at.length) for (let k = 0; k < (s.phase === 'hunt' && s.t < 6 ? 4 : 1); k++) l.push(at[this.ptr++ % at.length]); return l.slice(0, 5).map(([i, k]) => { const q = this.me[i]; return { i, v: q.ver, n: q.paint.length / DAB, at: k, s: q.paint.slice(k * PAGE * DAB, (k + 1) * PAGE * DAB) } })
  }
  snapshot(): CamoGame { const s = this.state, { sec: _, pa: __, ...pub } = s; return { ...pub, who: s.who.map((w) => ({ ...w })), h: s.h.map((h) => ({ ...h, x: round(h.x), y: round(h.y), z: round(h.z), yaw: round(h.yaw, 1000), pitch: round(h.pitch, 1000), mv: round(h.mv, 10), ac: round(h.ac) })), b: s.b.map((b) => ({ ...b })), pg: this.pages(), t: round(s.t), left: round(s.left), ev: [...s.ev] } }
  hud(id: string) {
    const s = this.state, w = s.who.find((q) => q.id === id); if (!w) return null; const q = this.me[w.i], g = this.gain.get(w.i), top = { ph: s.phase, sp: q.sp, pts: Math.floor(q.pts), g: g ? [g.n, g.v] : [0, 0] }
    if (!w.ro) return { ro: 0, ...top, st: 0, am: q.am, bk: Math.ceil(q.bk), wait: s.phase === 'hide' ? Math.ceil(max(0, this.hideT - s.t)) : 0 }
    const near = s.phase === 'hunt' ? min(...s.h.map((h) => hypot(h.x - q.x, h.y - q.y, h.z - q.z)), 99) : 99
    return { ro: 1, ...top, st: w.st, wait: s.phase === 'hide' ? Math.ceil(max(0, this.hideT - s.t)) : 0, at: [round(q.x), round(q.y), round(q.z)], on: q.on ? 1 : 0, wa: round(q.wa), lk: q.lk, hp: q.hp, tc: Math.ceil(max(0, q.tc)), dash: q.dash > 0, wash: q.wash, n: q.paint.length / DAB, ready: q.inp.ru > q.rdy, near: near < 5 ? 3 : near < 9 ? 2 : near < 14 ? 1 : 0, back: s.mode === 'lay' && w.st ? Math.ceil(q.back) : 0, mates: s.phase === 'hide' ? s.who.filter((e) => e.ro && !e.st && e !== w).map((e) => { const p = this.me[e.i]; return [e.i, round(p.x, 10), round(p.y + p.up, 10), round(p.z, 10), round(p.face, 10), p.ps, p.lk ? 1 : 0, round(p.mv, 10), p.on ? 1 : 0] }) : [], full: q.inp.ask ? q.paint : '' }
  }
}
function slab(b: Box, x: number, y: number, z: number, dx: number, dy: number, dz: number) { const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), ax = (b.x0 - x) * ix, bx = (b.x1 - x) * ix, ay = (b.y0 - y) * iy, by = (b.y1 - y) * iy, az = (b.z0 - z) * iz, bz = (b.z1 - z) * iz, a = max(min(ax, bx), min(ay, by), min(az, bz)), e = min(max(ax, bx), max(ay, by), max(az, bz)); return a < e ? a : -1 }
