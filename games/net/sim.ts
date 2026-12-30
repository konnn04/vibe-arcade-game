import { clamp, EventLog, msg, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { act, spot, type Mind } from './brain'
import { BLUE, courtOf, EVEN, FUNS, PHYS, RED, ROUNDS, SPORTS, TEAMS, TRAIT, VENUES, ZONE, type Court, type Fun, type Kind, type Sport, type Style } from './data'
import { fire, loft, trace, type Air, type Path, type Shape, type Vec } from './fly'
import { Board, ruleOf } from './rules'

/** Cú vung đang chờ chạm bóng: chạm lúc tc tại (x, y, z). q: 3 hoàn hảo, 2 tốt, 1 được, 0 sớm, -1 muộn. */
export interface Swing { k: Kind; t0: number; tc: number; x: number; y: number; z: number; q: number; ch: number; j: number; n: number; sp: boolean; dv: number; b: number }
/** act: 0 thường, 1 vung, 2 nhào, 3 loạng choạng, 4 chắn, 5 cầm bóng giao. a: hướng mặt. */
export interface Man { i: number; id: string; slot: number; name: string; t: number; x: number; y: number; z: number; vx: number; vy: number; a: number; act: number; at: number; sw: Swing | null; ch: number; ck: Kind | ''; en: number; arm: boolean; fast: number; bs: number; pts: number }
export interface Crate { x: number; y: number; hp: number; gold: boolean }
export interface NetGame {
  sport: Sport; mode: 'match' | 'cup' | 'crate' | 'keep' | 'party'; fun: Fun; venue: number; per: number; cam: 'side' | 'end'; C: Court; phase: 'intro' | 'serve' | 'rally' | 'point' | 'over'; t: number; now: number; m: Man[]
  b: { x: number; y: number; z: number; r: number; hold: number; fx: number; v: number; n: number }; land: { x: number; y: number; t: number; own: number } | null; cues: { i: number; x: number; y: number; z: number; t: number }[]; H: number; wind: [number, number]
  sc: [number, number]; sets: [number, number]; log: [number, number][]; to: number; best: number; sv: { t: number; m: number; r: number; n: number; box: number; pw: number }; turn: number; hits: number; touch: number; gp: number; mp: boolean
  col: [string, string]; name: [Text, Text]; note: Text; sub: Text; call: string; won: number; rep: boolean; tr: { left: number; score: number; combo: number; lives: number; best: number; crates: Crate[] } | null; br: number[][] | null; rd: number; bench: string[]; ev: GameEvent[]
}
interface In { sx: number; sy: number; b: string; e: boolean; as: boolean; cur: string; ht: number; oe: boolean; want: number; wk: string }
export interface Meet { x: number; y: number; z: number; t: number; miss: number; b: number }
const { hypot, abs, min, max, sin, sign, PI } = Math, NPC = ['Bi', 'Tí', 'Na', 'Su', 'Mun', 'Bơ', 'Bin', 'Mây'], blank = (as: boolean): In => ({ sx: 0, sy: 0, b: '', e: false, as, cur: '', ht: 0, oe: false, want: 0, wk: '' })
export const sdOf = (t: number) => (t ? 1 : -1), rsOf = (t: number) => (t ? -1 : 1)
/** Bấm trước lúc chạm bao lâu thì hoàn hảo. */
export const leadOf = (k: Kind) => (k === 'smash' ? 0.2 : k === 'spike' || k === 'tip' ? 0.28 : 0.11)
const STY: Record<'bad' | 'pic', Partial<Record<Kind, Shape>>> = {
  bad: { clear: { th: 0.92, v: 120, m: 0.6 }, drop: { th: 0.06, v: 30, m: 0.11 }, smash: { th: -0.75, v: 31, m: 0.07 }, drive: { th: -0.12, v: 23, m: 0.13 } }, pic: { clear: { th: 0.98, v: 40, m: 0.9 }, drop: { th: 0.34, v: 14, m: 0.1 }, smash: { th: -0.7, v: 23, m: 0.08 }, drive: { th: -0.1, v: 17, m: 0.12 } },
}
const TIPS: Record<Sport, string[]> = {
  bad: ['Điểm chẵn giao từ ô phải, điểm lẻ giao từ ô trái, luôn đánh chéo sân', 'Kéo đối thủ lên lưới bằng bỏ nhỏ, rồi phông sâu ra sau', 'Giữ Đập khi cầu còn cao để nhảy đập. Thả đúng lúc vòng tròn khép', 'Cầu rơi thấp thì đừng đập, hãy phông để có thời gian về giữa sân'],
  pic: ['Hai lần nảy: cú giao và cú trả đều phải để bóng nảy một lần', 'Vùng bếp sát lưới: đứng trong đó thì không được đánh bóng chưa nảy', 'Đánh dink thấp vào bếp để đối thủ không đập được', 'Sau cú thứ ba, tiến lên sát vạch bếp là chỗ dễ ăn điểm nhất'],
  vol: ['Mỗi bên tối đa ba chạm: đỡ, chuyền, đập', 'Không ai được chạm bóng hai lần liền', 'Đứng sát lưới bấm Chắn đúng lúc bên kia đập', 'Lúc chuyền, gạt cần sang trái hoặc phải để chọn chỗ cho người đập'],
}
export class NetSim implements GameHost<NetGame> {
  state: NetGame; bd: Board; r: Rng; mind: Mind[] = []; sk: [number, number]; st: [Style, Style]; path!: Path; pi = 0; lt = 0; last = -1; tgt = -1; own = -1
  /** Số đo để chỉnh nhịp: tổng số cú đánh của các pha đã xong. */
  stat = { rallies: 0, hits: 0, secs: 0, longest: 0, calls: {} as Record<string, number> }
  private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private hs = 0; private fxN = 0; private ended = false; private roster: [string[], string[]] = [[], []]; private lock: number[] = []; private svT = 0; private after: 'serve' | 'over' | 'feed' = 'serve'; private feedT = 0; private feedN = 0; private slam = -9; private blk = -9; private served = 0; private rallyT = 0; private fixFun: Fun = ''; private toss: { b: string; q: number; t: number; T: number; x: number; y: number; z: number } | null = null
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, sport = (SPORTS.includes(o.sport as Sport) ? o.sport : 'bad') as Sport, mode = (['match', 'cup', 'crate', 'keep', 'party'].includes(o.mode) ? o.mode : 'match') as NetGame['mode'], train = mode === 'crate' || mode === 'keep'; this.r = rng(ctx.seed)
    const per = sport === 'vol' ? clamp(Number(o.team) || 2, 2, 4) : o.size === '2' ? 2 : 1, lv = { easy: 0.12, mid: 0.48, hard: 0.86 }[o.level ?? 'mid'] ?? 0.48, tier = clamp(Number(o.tier) || 1, 1, 3), rd = mode === 'cup' ? clamp(Number(o.leg) || 0, 0, 2) : 0
    // Nhánh đấu: 0 là đội mình, 1..7 xếp yếu tới mạnh; cùng một hạt giống thì cả giải không đổi
    const cs = Number(ctx.carry) || ctx.seed, br = mode === 'cup' ? bracket(cs) : null, foe = br ? TEAMS[br[rd][1]] : null
    this.sk = foe ? [lv, clamp([0.02, 0.3, 0.6][tier - 1] + foe.sk * 0.42 + rd * 0.04, 0, 1.05)] : [lv, lv]; this.st = [EVEN, foe?.st ?? EVEN]
    const venue = foe ? foe.venue : clamp(Number(o.venue) || 0, 0, VENUES.length - 1), hs = P.filter((p) => !p.bot), co = mode === 'cup' || mode === 'crate' || (o.side === 'co' && mode !== 'keep')
    const as = o.help !== 'off'; for (const p of P) { this.inp.set(p.id, blank(as)); if (!p.online) this.off.add(p.id) }
    // Chia đội: chung phe thì người thật vào đội trái, không thì xen kẽ; máy chỉ lấp chỗ trống
    for (const p of hs) this.roster[!co && p.team !== undefined ? p.team : co || this.roster[0].length <= this.roster[1].length ? 0 : 1].push(p.id); for (const p of P) if (p.bot) { const a = this.roster[0].length, b = this.roster[1].length, t = a < per && (a <= b || b >= per) ? 0 : 1; if (this.roster[t].length < per) this.roster[t].push(p.id) }
    const m: Man[] = []; for (const t of [0, 1]) for (let k = 0; k < per; k++) m.push({ i: m.length, id: '', slot: 0, name: '', t, x: 0, y: 0, z: 0, vx: 0, vy: 0, a: 0, act: 0, at: 0, sw: null, ch: 0, ck: '', en: 0, arm: false, fast: 0, bs: 0, pts: 0 })
    const used = new Set(P.map((p) => p.slot)); for (const q of m) { const k = q.i % per, id = this.roster[q.t][k]; if (id) this.seat(q, id); else { let s = foe && q.t ? foe.pets[k] : (q.i * 5 + 1 + (cs % 12)) % 12; if (!foe || !q.t) { for (let g = 0; g < 12 && used.has(s); g++) s = (s + 1) % 12; used.add(s) } q.slot = s; q.name = NPC[(s + (foe ? 3 : 0)) % 8] } }
    this.mind = m.map(() => ({ re: 0, k: '', ax: 0, ay: 0, te: 0, n: -1, hold: 0, bx: 0, by: 0, read: 0, fake: 0 })); this.lock = m.map(() => 0); this.bd = new Board(ruleOf(sport, per, mode === 'cup' && rd === 2 && o.len !== 'full' ? 'mid' : o.len ?? 'short', o.score ?? 'side'), this.r() < 0.5 ? 0 : 1); this.fixFun = mode === 'party' && FUNS.some((f) => f.v === o.fun) ? (o.fun as Fun) : ''
    const both = hs.some((p) => this.roster[0].includes(p.id)) && hs.some((p) => this.roster[1].includes(p.id)), _ = (this.behind = o.view === 'phone'), cam = o.cam === 'side' || o.cam === 'end' ? o.cam : sport === 'vol' || both || !hs.length ? 'side' : 'end', C = courtOf(sport, per), save = Number(o.best) || 0
    this.state = { sport, mode, fun: '', venue, per, cam, C, phase: 'intro', t: 0, now: 0, m, b: { x: 0, y: 0, z: 1, r: PHYS[sport].r, hold: 0, fx: 0, v: 0, n: 0 }, land: null, cues: [], H: C.net, wind: [0, 0], sc: [0, 0], sets: [0, 0], log: [], to: this.bd.to, best: this.bd.r.best, sv: { t: 0, m: 0, r: 0, n: 0, box: 1, pw: -1 }, turn: 0, hits: 0, touch: 0, gp: -1, mp: false, col: [RED, foe?.col ?? BLUE], name: [msg(mode === 'cup' ? 'Đội Mình' : train ? 'Đội Tập' : 'Đội Đỏ'), msg(foe?.name ?? 'Đội Xanh')], note: foe ? msg('{0}: gặp {1}', msg(ROUNDS[rd]), msg(foe.name)) : mode === 'crate' ? 'Đập trúng thùng!' : mode === 'keep' ? 'Giữ cầu lâu nhất!' : VENUES[venue].n, sub: foe?.tip ?? '', call: '', won: -1, rep: false, tr: train ? { left: mode === 'crate' ? 75 : 0, score: 0, combo: 0, lives: 3, best: save, crates: [] } : null, br, rd, bench: [], ev: this.ev.list }
    this.path = trace({ x: -1, y: 0, z: 1 }, { x: 0, y: 0, z: 0 }, this.air(), 0); this.setup(true); if (mode === 'crate') this.crates()
  }
  // ---- Người chơi
  private seat(q: Man, id: string) { const p = this.ctx.players.find((o) => o.id === id)!; q.id = id; q.slot = p.slot; q.name = p.name; q.en = 0; q.arm = false }
  bot(m: Man) { return !m.id || this.off.has(m.id) || !!this.ctx.players.find((p) => p.id === m.id)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank(q.as)) }
  input(id: string, d: any) { const q = this.inp.get(id); if (!q || !d || typeof d !== 'object') return; const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.sx = n(d.x); q.sy = n(d.y); q.b = 'abcd'.includes(d.b) && typeof d.b === 'string' ? d.b : ''; q.e = !!d.e; if (typeof d.as === 'boolean') q.as = d.as }
  snapshot() { return this.state }
  /** Cần gạt theo màn hình đổi sang hướng trên sân. */
  /** Hình trên điện thoại luôn đứng sau lưng đội mình, nên cần cũng xoay theo phía sân của từng người. */
  private behind = false
  stick(id: string): [number, number] { const q = this.inp.get(id); if (!q) return [0, 0]; if (this.behind) return this.state.m.find((m) => m.id === id)?.t ? [q.sy, -q.sx] : [-q.sy, q.sx]; return this.state.cam === 'end' ? [-q.sy, q.sx] : [q.sx, q.sy] }
  hud(id: string) {
    const s = this.state, m = s.m.find((q) => q.id === id); if (!m) { for (const t of [0, 1]) { const k = this.roster[t].indexOf(id); if (k >= 0) return { bench: k - s.per + 1, t, col: s.col[t], sc: s.sc, phase: s.phase } } return null }
    const srv = s.phase === 'serve' && s.sv.m === m.i, near = abs(m.x) < s.C.kit - 0.4, mine = s.phase === 'rally' && s.turn === m.t
    return { bench: 0, sport: s.sport, t: m.t, col: s.col[m.t], sc: s.sc, phase: s.phase, srv, tc: s.sport === 'vol' ? (mine ? s.touch : -1) : 0, near, own: mine && s.cues.some((c) => c.i === m.i), en: Math.round(m.en * 20), arm: m.arm, slot: m.slot, as: this.inp.get(id)!.as, tr: s.tr ? [s.tr.score, s.tr.lives, Math.ceil(s.tr.left)] : null, fast: m.fast > 0 }
  }
  // ---- Bóng
  air(o: Partial<Air> = {}): Air { const s = this.state, p = PHYS[s?.sport ?? 'bad'], big = s ? s.b.r / p.r : 1, moon = s?.fun === 'moon' ? 0.55 : 1; return { k: p.k * (big > 1 ? 1 + (big - 1) * 0.12 : 1) * (moon < 1 ? 0.8 : 1), g: p.g * moon, rest: p.rest, fr: p.fr, r: s ? s.b.r : p.r, wx: s ? s.wind[0] * p.wind : 0, wy: s ? s.wind[1] * p.wind : 0, cv: 0, top: 0, heavy: false, W: s?.C.W ?? 3, net: (t) => this.netAt(t), ...o } }
  netAt(t: number) { const s = this.state; return s && s.fun === 'net' ? s.C.net * (0.95 + 0.3 * sin(t * 0.9)) : s?.C.net ?? 1.5 }
  spd(m: Man) { return (this.state.sport === 'vol' ? 5.3 : 5.1) * TRAIT[(m.slot) % 8].sp * (m.fast > 0 ? 1.45 : 1) * (this.state.mode === 'keep' ? 1 : 1 - min(0.38, max(0, this.state.hits - (this.state.sport === 'bad' ? 9 : 14)) * (this.state.sport === 'bad' ? 0.02 : 0.012))) * (this.state.venue === 2 && this.state.sport === 'vol' ? 0.95 : 1) * (this.bot(m) ? 0.84 + this.skill(m.t) * 0.16 : 1) }
  /** Trình độ hiện tại; máy vừa và dễ nới tay một chút khi dẫn xa, gắng hơn khi bị dẫn. */
  skill(t: number) { const b = this.sk[t], d = this.state.sc[t] - this.state.sc[1 - t]; return b > 0.85 ? b : clamp(b - clamp(d, -5, 5) * 0.022, 0, 1) }
  reach(m: Man, k: Kind) { return (this.state.sport === 'vol' ? (k === 'spike' || k === 'tip' ? 0.75 : k === 'set' ? 0.7 : 0.85) : this.state.sport === 'bad' ? 1.12 : 1.05) * TRAIT[(m.slot) % 8].rc * (this.state.sport === 'vol' && k === 'pass' && this.state.b.v > 14 ? 0.78 : 1) + (this.state.b.r - PHYS[this.state.sport].r) }
  jump(m: Man) { return TRAIT[(m.slot) % 8].jp * (this.state.fun === 'moon' ? 1.5 : 1) * (m.arm && m.slot % 8 === 3 ? 1.7 : 1) }
  /** Có được đánh quả này không: đúng bên, đúng người đỡ giao, chưa ai trong đội đang vung. */
  may(m: Man) { const s = this.state; if (s.phase !== 'rally' || s.turn !== m.t || m.act === 3 || m.sw) return false; if (s.sport === 'vol') { if (this.last === m.i && s.touch > 0) return false } else if (s.hits === 1 && s.per > 1 && s.mode !== 'crate' && s.sv.r !== m.i) return false; return !s.m.some((q) => q !== m && q.t === m.t && q.sw) }
  /** Điểm chạm tốt nhất trên đường bay cho kiểu cú k. f: hệ số tốc độ chạy tới. */
  meet(m: Man, k: Kind, f = 0.95): Meet | null {
    const s = this.state, P = this.path, Z = ZONE[s.sport][k], sd = sdOf(m.t), K = s.C.kit; if (!Z) return null
    const R = this.reach(m, k), v = this.spd(m) * f, js = (Z[1] - Z[3]) * this.jump(m), hi = max(Z[3], Z[3] + js), pref = Z[2] > Z[3] ? min(hi - 0.05, Z[2] + (this.jump(m) - 1) * 0.5) : Z[2], pic = s.sport === 'pic'; let best: Meet | null = null, bc = 1e9
    for (let i = this.pi + 1; i < min(P.x.length, this.pi + 200); i += i - this.pi > 40 ? 2 : 1) {
      const x = P.x[i], y = P.y[i], z = P.z[i], b = P.b[i]; if (b > (pic ? 1 : 0)) break
      if (x * sd < 0.06 || z < Z[0] || z > hi) continue
      // Hai lần nảy: cú giao và cú trả phải chạm đất rồi mới được đánh
      if (pic && !b && s.hits <= 2 && s.mode !== 'crate') continue
      const t = (i - this.pi) / 60, ax = abs(x), kit = pic && !b; if (kit && (ax < K - 0.75 || (K + 0.06 - abs(m.x)) / (v * 0.8) > t - 0.05)) continue
      const wx = kit ? sd * max(ax, K + 0.08) : x, d = hypot(wx - m.x, y - m.y), miss = max(0, d - R - v * max(0, t - 0.04)), c = abs(z - pref) + miss * 6 + t * 0.32 + max(0, d - R) * 0.06; if (c < bc) { bc = c; best = { x, y, z, t, miss, b } }
    }
    return best
  }
  /** Chỗ đứng để đánh điểm c bằng cú k. */
  stand(m: Man, c: Meet, k: Kind): [number, number] {
    const s = this.state, sd = sdOf(m.t), rs = rsOf(m.t), over = c.z > 1.6; let x = c.x + sd * 0.4, y = c.y
    if (s.sport === 'vol') { if (k === 'set') x = c.x + sd * 0.12; else if (k === 'pass' || k === 'over') x = c.x + sd * 0.36; else y -= rs * 0.22 } else y -= over ? rs * 0.25 : (sign(c.y - m.y) || rs) * 0.55
    if (s.sport === 'pic' && !c.b) x = sd * max(abs(x), s.C.kit + 0.08); return [sd * max(0.3, abs(x)), y]
  }
  base(k: Kind | ''): Kind { const s = this.state; return k || (s.sport === 'pic' ? 'drive' : s.sport === 'bad' ? 'clear' : s.touch === 0 ? 'pass' : s.touch === 1 ? 'set' : this.tgt >= 0 ? 'spike' : 'over') }
  /** Ai trong đội nên đánh quả này. */
  private assign(t: number) {
    const s = this.state; s.cues = []; if (t < 0) { this.own = -1; return } let b = -1, bc = 1e9
    for (const m of s.m) { if (m.t !== t || (s.sport === 'vol' ? this.last === m.i && s.touch > 0 : s.hits === 1 && s.per > 1 && s.mode !== 'crate' && s.sv.r !== m.i)) continue; const k = this.base(''), c = this.meet(m, k) ?? (s.sport === 'vol' ? this.meet(m, 'pass') : null), v = c ? c.miss * 4 + hypot(c.x - m.x, c.y - m.y) * 0.32 - (this.bot(m) ? 0 : 0.5) - (this.tgt === m.i ? 4 : 0) : 50; if (v < bc) { bc = v; b = m.i } }
    this.own = b
  }
  private cue() {
    const s = this.state; s.cues = []; if (s.phase !== 'rally') return
    for (const m of s.m) { if (m.t !== s.turn || !m.id || this.bot(m) || (m.i !== this.own && s.per > 1 && !m.ck)) continue; const k = this.base(m.ck); if (!this.may(m) && !m.sw) continue; const c = m.sw ? { x: m.sw.x, y: m.sw.y, z: m.sw.z, t: m.sw.tc - s.now } : this.meet(m, k, 0.6) ?? this.meet(m, this.base(''), 0.6) ?? (s.sport === 'vol' ? this.meet(m, 'pass', 0.6) : null); if (c) s.cues.push({ i: m.i, x: c.x, y: c.y, z: c.z, t: s.now + c.t - leadOf(k) }) }
  }
  private go(path: Path, n = 1) { const s = this.state; this.path = path; this.pi = 0; s.b.n += n; const L = path.land; s.land = L && (path.cross >= 0 || s.sport === 'vol') ? { x: L.x, y: L.y, t: s.now + L.i / 60, own: s.turn } : null; this.pos() }
  private pos() { const s = this.state, P = this.path, i = min(this.pi, P.x.length - 1), j = max(0, i - 1); s.b.x = P.x[i]; s.b.y = P.y[i]; s.b.z = P.z[i]; if (i > 0) s.b.v = hypot(P.x[i] - P.x[j], P.y[i] - P.y[j], P.z[i] - P.z[j]) * 60 }
  // ---- Vòng lặp
  step(dt: number) {
    const s = this.state; s.t += dt; if (this.hs > 0) { this.hs -= dt; return } s.now += dt; s.H = this.netAt(s.now); this.fxN += dt
    for (const m of s.m) { m.at += dt; m.fast = max(0, m.fast - dt); this.lock[m.i] = max(0, this.lock[m.i] - dt) }
    if (s.phase === 'over') { this.walk(dt, true); this.pi++; this.pos(); if (s.t > 4.2 && !this.ended) { this.ended = true; this.finish() } return }
    if (s.phase === 'intro') { this.walk(dt, true); this.hold(); if (s.t > (s.mode === 'cup' ? 4.4 : 2.6)) { s.phase = s.mode === 'crate' ? 'rally' : 'serve'; s.t = 0; s.note = ''; s.sub = s.mode === 'crate' ? '' : TIPS[s.sport][0]; this.ev.push('whistle'); if (s.mode === 'crate') this.feedT = 0.4 } return }
    if (s.phase === 'point') { this.walk(dt, s.t > 1.3 && this.after !== 'over'); this.pi++; this.pos(); const T = this.after === 'feed' ? 0.7 : s.rep ? 6 : 2.3; if (s.t > T) this.next(); return }
    if (s.tr && s.mode === 'crate') { s.tr.left -= dt; if (s.tr.left <= 0) return this.over(0) }
    if (s.phase === 'serve') { if (!this.toss) this.walk(dt, true); this.hold(); this.serving(dt); return }
    this.rallyT += dt; if (s.mode === 'crate' && s.turn < 0) { this.feedT -= dt; if (this.feedT <= 0) this.feed(); this.walk(dt, false); this.pi++; this.pos(); return }
    this.walk(dt, false); this.fly(); this.cue()
  }
  private hold() { const s = this.state, m = s.m[s.sv.m]; if (s.mode === 'crate') { s.b.x = s.C.L; s.b.y = 0; s.b.z = 1.2; return } s.b.hold = m.i; const o = rsOf(m.t); if (this.toss) { const T = this.toss, k = min(1, T.t / T.T), vol = s.sport === 'vol'; s.b.hold = k > 0.15 ? -1 : m.i; s.b.x = m.x - sdOf(m.t) * (0.42 - (vol ? 0.07 : 0) * k); s.b.y = m.y - o * 0.24 * (1 - k); s.b.z = 1.05 + (T.z - 1.05) * k + sin(k * PI) * (vol ? 0.9 : 0.05); return } s.b.x = m.x - sdOf(m.t) * 0.42; s.b.y = m.y - o * 0.24; s.b.z = 1.05; s.b.v = 0 }
  /** Đi lại của mọi người. home: đang về chỗ, không ai đánh. */
  private walk(dt: number, home: boolean) {
    const s = this.state
    for (const m of s.m) {
      let wx = 0, wy = 0; const human = !this.bot(m), sv = s.phase === 'serve' && s.sv.m === m.i, q = human ? this.inp.get(m.id)! : null; if (human) this.mind[m.i].re -= dt; m.bs = max(0, m.bs - dt)
      if (m.act === 2 && m.at > 0.8) m.act = 0; if (m.act === 3 && m.at > 0.75) m.act = 0; if (m.act === 1 && !m.sw && m.at > 0.32) m.act = 0; if (m.act === 4) { m.z = max(0, 0.95 * this.jump(m) * (1 - ((m.at - 0.32) / 0.32) ** 2)); if (m.at > 0.64) { m.act = 0; m.z = 0 } }
      const v = this.spd(m); let sp = v
      if (m.sw) { const w = m.sw, T = max(0.02, w.tc - s.now), [tx, ty] = this.stand(m, { ...w, t: T, miss: 0, b: w.b }, w.k); wx = (tx - m.x) / T; wy = (ty - m.y) / T; sp = v * (w.dv > 0 ? 2.2 : 1.25); if (w.j > 0) m.z = w.j * max(0, 1 - ((s.now - w.tc) / 0.32) ** 2) }
      else if (m.act === 1 || m.act === 0) {
        if (m.z > 0) m.z = max(0, m.z - dt * 5); const goal = home ? this.place(m) : spot(this, m)
        if (human && !home) { const [ax, ay] = this.stick(m.id), l = hypot(ax, ay), busy = !!q!.cur; const auto = q!.as && (busy || l < 0.2); if (auto) { [wx, wy] = this.to(m, goal, v) } else { const k = busy ? 0.55 : 1; wx = ax * v * k; wy = ay * v * k } this.keys(m, q!, dt) } else { [wx, wy] = this.to(m, goal, home ? v * 0.75 : v); if (!human && !home) act(this, m, dt) }
      } else if (m.act === 2) { wx = m.vx * 0.9; wy = m.vy * 0.9 } else if (m.act === 4) { const [, ay] = human ? this.stick(m.id) : [0, 0]; wy = ay * 1.2 }
      const l = hypot(wx, wy); if (l > sp) { wx *= sp / l; wy *= sp / l } const k = 1 - Math.exp(-(m.sw ? 26 : m.act === 2 ? 3 : 10.5) * dt); m.vx += (wx - m.vx) * k; m.vy += (wy - m.vy) * k; m.x += m.vx * dt; m.y += m.vy * dt
      const sd = sdOf(m.t); m.x = sd * clamp(m.x * sd, sv ? s.C.kit : 0.32, s.C.L + 3); m.y = clamp(m.y, -s.C.W - 2.4, s.C.W + 2.4); m.a = m.t ? PI : 0
    }
    for (const a of s.m) for (const b of s.m) if (a.i < b.i && a.t === b.t) { const dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy); if (l < 0.62 && l > 1e-3) { const k = (0.62 - l) / 2 / l; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k } }
  }
  private to(m: Man, [x, y]: [number, number], v: number): [number, number] { const dx = x - m.x, dy = y - m.y, l = hypot(dx, dy); return l < 0.04 ? [0, 0] : [(dx / l) * min(v, l * 8), (dy / l) * min(v, l * 8)] }
  /** Nút trên tay cầm: giữ là lấy đà, thả là vung. */
  private keys(m: Man, q: In, dt: number) {
    const s = this.state; if (q.e && !q.oe) this.special(m); q.oe = q.e; const b = q.b; q.want = max(0, q.want - dt)
    if (s.sport === 'vol' && b === 'd' && q.cur !== 'd') { q.cur = 'd'; q.ht = 0; if (abs(m.x) < s.C.kit - 0.6 && s.turn !== m.t) this.block(m); else this.dive(m); return } if (s.sport === 'vol' && q.cur === 'd') { if (b !== 'd') q.cur = ''; return }
    if (b) { if (q.cur !== b && q.cur !== 'x') { q.cur = b; q.ht = 0 } q.ht += dt } const c = q.cur
    if (!c || c === 'x') { m.ch = 0; m.ck = ''; if (!b) { q.cur = ''; if (q.want > 0 && q.wk && this.may(m)) { const k = this.kind(m, q.wk), n = this.meet(m, k, 0.6); if (n && n.miss <= 0 && n.t <= leadOf(k) + 0.02) { q.want = 0; this.swing(m, k, 1) } } } return }
    const k = this.kind(m, c); m.ck = k; m.ch = clamp((q.ht - 0.14) / 0.55, 0, 1)
    if (!b) { q.cur = ''; m.ck = ''; if (!this.may(m)) { m.ch = 0; return } const n = this.meet(m, k, 0.6); if (q.as && n && n.t > leadOf(k) + 0.3) { q.want = 1.2; q.wk = c; m.ch = 0; return } this.swing(m, k); return }
    if (this.may(m)) { const n = this.meet(m, k, 0.6); if (n && n.miss <= 0 && n.t <= max(0.04, leadOf(k) - 0.075)) { q.cur = 'x'; this.swing(m, k, 1) } }
  }
  /** Nút a, b, c, d thành kiểu cú theo môn và tình huống. */
  private kind(m: Man, b: string): Kind {
    const s = this.state; if (s.sport === 'bad') return ({ a: 'clear', b: 'smash', c: 'drop', d: 'drive' } as const)[b as 'a']; if (s.sport === 'pic') return ({ a: 'drive', b: 'smash', c: 'drop', d: 'clear' } as const)[b as 'a']
    if (b === 'a') { if (s.touch >= 2) return 'over'; if (s.touch === 1 && this.meet(m, 'set', 0.7)?.miss === 0) return 'set'; return 'pass' } const k = b === 'c' ? 'tip' : 'spike'; return this.meet(m, k, 0.8) || s.turn !== m.t ? k : 'over'
  }
  /** Vung vợt. q0: ép chất lượng (tự đánh hộ). */
  swing(m: Man, k: Kind, q0?: number) {
    const s = this.state, sport = s.sport; if (!this.may(m)) return false; let c = this.meet(m, k, 0.6); if ((!c || c.miss > 0.2) && (k === 'smash' || k === 'spike' || k === 'tip')) { const alt: Kind = sport === 'vol' ? (s.touch >= 2 ? 'over' : 'pass') : sport === 'pic' ? 'drive' : 'drive', n = this.meet(m, alt, 0.6) ?? this.meet(m, sport === 'vol' ? 'pass' : 'clear', 0.6); if (n && (!c || n.miss < c.miss)) { c = n; k = sport === 'vol' ? (s.touch >= 2 ? 'over' : 'pass') : alt } }
    if (!c) { this.whiff(m); return false } const L = leadOf(k), far = c.miss > 0; if (far && (c.miss > (sport === 'vol' ? 1.5 : 0.95) || c.t > 0.75)) { if (c.t < 0.5) this.whiff(m); return false }
    const heavy = sport === 'vol' ? k === 'pass' && s.b.v > 14 : sport === 'pic' && s.b.v > 10.5 && s.hits > 4 && this.bot(m), er = c.t - L, Z = ZONE[sport][k]!, fair = abs(er) < 0.058 ? 3 : abs(er) < 0.125 ? 2 : er > 0 ? (er > 0.75 ? -9 : 0) : -1; let q = q0 ?? fair; if (q === -9) return false; if (far) q = min(q, this.bot(m) ? 0 : 1); if (heavy && q >= 2 && this.r() < 0.65) q = sport === 'vol' ? 2 : 0
    const fire = m.arm && m.en >= 1 && m.slot % 8 !== 4; m.sw = { k, t0: s.now, tc: s.now + max(0.034, c.t), x: c.x, y: c.y, z: c.z, q, ch: m.ch, j: max(0, c.z - Z[3]), n: s.b.n, sp: fire, dv: far ? c.miss : 0, b: c.b }; m.act = far ? 2 : 1; m.at = 0; m.ch = 0; m.ck = ''; if (far) this.ev.push('dive', { x: m.x, y: m.y }); else if (m.sw.j > 0.25) this.ev.push('jump', { x: m.x, y: m.y }); return true
  }
  private whiff(m: Man) { if (this.lock[m.i] > 0) return; m.act = 1; m.at = 0; this.lock[m.i] = 0.4; this.ev.push('whiff', { x: m.x, y: m.y, a: m.i }) }
  block(m: Man) { if (m.act || m.sw || this.lock[m.i] > 0) return; m.act = 4; m.at = 0; this.lock[m.i] = 0.9; this.ev.push('jump', { x: m.x, y: m.y }) }
  private dive(m: Man) { if (m.act > 1 || m.sw || this.lock[m.i] > 0) return; const c = this.may(m) ? this.meet(m, 'pass', 0.6) : null; if (c && c.miss < 1.7 && c.t < 0.8) { if (this.swing(m, 'pass', c.miss > 0 ? 0 : 1)) return } const [ax, ay] = this.stick(m.id), l = hypot(ax, ay); if (l < 0.3) return; m.act = 2; m.at = 0; m.vx = (ax / l) * 7; m.vy = (ay / l) * 7; this.lock[m.i] = 1; this.ev.push('dive', { x: m.x, y: m.y }) }
  special(m: Man) { if (m.en < 1 || m.arm) return; if (m.slot % 8 === 4) { m.en = 0; m.fast = 6; this.ev.push('arm', { x: m.x, y: m.y, a: m.i, b: 4 }); return } m.arm = true; this.ev.push('arm', { x: m.x, y: m.y, a: m.i, b: m.slot % 8 % 8 }) }
  gain(m: Man, v: number) { const a = m.en; m.en = min(1, m.en + v * (this.state.mode === 'party' ? 1.5 : 1)); if (a < 1 && m.en >= 1 && m.id) { this.ctx.vibrate(m.id, [40, 40, 40]); this.ctx.sound(m.id, 'ok') } }
  /** Bóng đi thêm một nhịp: chạm người, tay chắn, đất. */
  private fly() {
    const s = this.state; this.pi++; const P = this.path, i = this.pi
    for (const m of s.m) if (m.sw && s.now >= m.sw.tc - 0.009) { const w = m.sw; m.sw = null; m.act = w.dv > 0 ? 2 : 1; m.at = w.dv > 0 ? 0.25 : 0; if (w.n === s.b.n && s.phase === 'rally' && s.turn === m.t) { this.strike(m, w); return } }
    if (i >= P.x.length) { this.pos(); if (s.phase === 'rally') this.point(1 - this.lt, 'short'); return } this.pos()
    if (i === P.net) { this.ev.push(P.cord ? 'cord' : 'net', { x: P.x[i], y: P.y[i], z: P.z[i] }); if (s.b.fx) s.b.fx = 0 }
    if (i === P.cross && s.sport === 'vol' && this.blocked(i)) return
    if (i === P.cross && s.b.fx === 7) { for (const m of s.m) if (m.t !== this.lt) { if (m.sw) m.sw = null; m.act = 3; m.at = 0.2 } this.ev.push('quake', { x: s.b.x, y: s.b.y }) }
    if (s.mode === 'crate' && s.b.x > 0 && this.lt === 0 && s.hits > 1) { for (const c of s.tr!.crates) if (c.hp > 0 && abs(c.x - s.b.x) < 0.62 + s.b.r && abs(c.y - s.b.y) < 0.62 + s.b.r && s.b.z < 1 + s.b.r) return this.crack(c) }
    if (P.b[i] > P.b[i - 1]) this.ground(P.b[i], P.x[i], P.y[i])
  }
  private ground(n: number, x: number, y: number) {
    const s = this.state, C = s.C, r = s.b.r, ht = this.lt, side = x < 0 ? 0 : 1, inn = abs(x) <= C.L + r * 0.6 && abs(y) <= C.W + r * 0.6; this.ev.push('bounce', { x, y, a: s.sport, b: inn ? 1 : 0 }); if (s.phase !== 'rally') return
    if (s.mode === 'crate') { if (this.lt === 1 && s.sport === 'pic' && n === 1) return; s.tr!.combo = 0; this.ev.push('miss', { x, y }); return this.pause() }
    const serve = s.hits === 1
    if (s.sport === 'pic' && n > 1) return this.point(ht, 'twice')
    if (side === ht) return this.point(1 - ht, serve ? 'fault' : this.path.net >= 0 ? 'net' : s.sport === 'vol' ? 'drop' : 'short')
    if (!inn) return this.point(1 - ht, serve && s.sport !== 'vol' ? 'fault' : this.blk > s.now - 2.5 && s.sport === 'vol' ? 'tool' : 'out')
    if (serve && s.sport !== 'vol') { const o = abs(x), b = s.sv.box * rsOf(ht) * -1; if (o < C.kit - r || (s.sport === 'bad' && o > C.back + r) || y * b < -r) return this.point(1 - ht, o < C.kit ? 'shortserve' : 'fault') }
    if (s.sport === 'pic') return
    this.point(ht, serve ? 'ace' : this.blk > s.now - 1.5 && this.last >= 0 && s.touch === 0 && s.sport === 'vol' && this.blk > this.slam ? 'roof' : 'in')
  }
  // ---- Chạm bóng
  private strike(m: Man, w: Swing) {
    const s = this.state, C = s.C, sport = s.sport, sd = sdOf(m.t), T = TRAIT[(m.slot) % 8], M = this.mind[m.i], bot = this.bot(m), p: Vec = { x: s.b.x, y: s.b.y, z: max(s.b.z, s.b.r + 0.05) }, inc = s.b.v, g = () => (this.r() + this.r() + this.r() - 1.5) / 0.55, wasFx = s.b.fx
    if (sport === 'pic' && !this.path.b[min(this.pi, this.path.b.length - 1)] && abs(m.x) < C.kit - 0.02 && s.mode !== 'crate') { this.lt = m.t; this.last = m.i; this.ev.push('hit', { ...p, a: 'drop', b: { q: 0, m: m.i, v: 0, sp: 0 } }); return this.point(1 - m.t, 'kitchen') }
    let [ax, ay] = bot ? [M.ax, M.ay] : this.stick(m.id); if (!bot) { ax *= -sd; if (hypot(ax, ay) < 0.2) { ax = 0; ay = clamp((m.y / C.W) * 0.35 + (this.r() - 0.5) * 0.3, -0.5, 0.5) } }
    let k = w.k, q = w.q; const ch = w.ch, hard = inc > (sport === 'bad' ? 11 : sport === 'pic' ? 11.5 : 11) && w.k !== 'smash', slowT = s.fun === 'turbo' ? 1 + min(1, s.hits * 0.055) : 1
    if (wasFx === 6) { m.vx = sd * 7; m.act = 3; m.at = 0; q = min(q, 0); this.ev.push('ram', { x: m.x, y: m.y }) }
    const base = q >= 3 ? 0.1 : q === 2 ? 0.28 : q === 1 ? 0.36 : 0.72, err = (base * (1 + min(1, w.dv) * 0.5) + (hard ? 0.24 : 0)) / T.ct * (1 + (s.mode === 'keep' ? min(5, max(0, s.hits - 40) * 0.03) : bot ? min(4, max(0, s.hits - 9) * 0.08) : min(7, max(0, s.hits - (sport === 'bad' ? 9 : 14)) * (sport === 'bad' ? 0.3 : 0.12)))), mg = q >= 3 ? 0.24 : q === 2 ? 0.42 : q === 1 ? 0.55 : 0.7, dir = -sd
    s.hits++; this.last = m.i; this.lt = m.t; this.tgt = -1; s.b.fx = 0; if (s.fun === 'grow') s.b.r = min(PHYS[sport].r * 4, PHYS[sport].r * (1 + s.hits * 0.16)); let fx = 0, res: { path: Path } | null = null
    const o: Partial<Air> = {}; if (w.sp) { fx = (m.slot % 8) + 1; m.en = 0; m.arm = false; if (fx === 1) o.cv = sport === 'bad' ? 22 : 15; if (fx === 2) o.heavy = true }
    const pow = (0.84 + max(0, q) * 0.055 + ch * 0.17) * T.pw * slowT * (s.mode === 'keep' ? 1 : 1 + min(0.45, max(0, s.hits - 10) * 0.022)) * (fx === 8 ? 1.4 : fx === 4 ? 1.2 : fx ? 1.12 : 1)
    if (sport === 'vol') res = this.volley(m, w, p, ax, ay, err, mg, pow, inc, o, fx, g)
    else {
      if (fx && (k === 'clear' || k === 'drop') && p.z > 1.5) k = 'smash'; const y = clamp(ay * (C.W - mg), -C.W + mg, C.W - mg); let x = 0; const S = { ...STY[sport][k]! }, dn = abs(p.x)
      if (sport === 'bad') { x = k === 'clear' ? C.L - 0.5 - mg * 0.6 + min(0, ax) * 1.1 - (hard && s.mode !== 'keep' ? 1.5 - max(0, q) * 0.25 : 0) : k === 'drop' ? 1.35 + mg * 0.7 + max(0, ax) * 1 - max(0, -ax) * 0.35 : k === 'smash' ? clamp(4.5 + ax * 1.5, 2.6, C.L - mg) : clamp(5 + ax * 1.1, 3, C.L - mg); if (k === 'drop') { S.th = dn < 2.4 ? 0.75 : p.z < 1.5 ? 0.5 : 0.06; if (dn < 2.4) x = 1 + mg * 0.5 + max(0, ax) } if (k === 'clear' && p.z < 1.2) S.th = 1.02 }
      else { x = k === 'clear' ? C.L - 0.5 - mg * 0.6 + min(0, ax) * 1.4 : k === 'drop' ? 1.3 + mg * 0.4 + ax * 0.6 : k === 'smash' ? clamp(4.6 + ax * 1.5, 2.6, C.L - mg) : clamp(5.2 + ax * 1.1, 3, C.L - mg); if (k === 'drive') o.top = 2.6; if (k === 'drop') { S.th = dn < 3.2 ? 0.62 : 0.42; o.top = -0.6 } }
      S.v *= k === 'clear' || k === 'drop' ? 1 : pow; S.m = max(-0.4, S.m + (q <= 0 && k !== 'clear' ? g() * 0.13 + (q < 0 ? -0.05 : 0.06) : hard ? g() * 0.07 : 0)); if (q === 0) S.th += 0.09
      if (s.mode === 'keep' && bot) x = clamp(x, 2.5, 4.6); const e = err * (k === 'drop' ? 0.55 : k === 'smash' ? 0.85 : 1), H = this.netAt(s.now + 0.35); res = fire(p, dir * max(0.5, x + g() * e * 0.8), y + g() * e, H, S, this.air(o), s.now, 0.9); s.turn = 1 - m.t
    }
    const v = hypot(res.path.x[1] - res.path.x[0], res.path.y[1] - res.path.y[0], res.path.z[1] - res.path.z[0]) * 60; if (sport === 'vol' && res.path.cross >= 0) { s.turn = 1 - m.t; s.touch = 0; this.tgt = -1 } s.b.fx = fx; this.go(res.path); if (k === 'smash' || k === 'spike') this.slam = s.now
    this.gain(m, (q >= 3 ? 0.15 : q === 2 ? 0.07 : 0.03) + (w.dv > 0 ? 0.08 : 0) + (hard ? 0.05 : 0)); const big = k === 'smash' || k === 'spike'; this.hs = fx ? 0.12 : q >= 3 ? (big ? 0.085 : 0.045) : big ? 0.03 : 0
    if (s.mode === 'keep') { s.tr!.score++; s.tr!.combo = s.hits }
    this.ev.push('hit', { ...p, a: k, b: { q, m: m.i, v: Math.round(v * 3.6 * (sport === 'bad' ? 2.1 : 1.5)), sp: fx } }); if (m.id && !bot) { this.ctx.vibrate(m.id, fx ? [60, 30, 90] : q >= 3 ? [30, 20, 50] : big ? 45 : 22); if (q >= 3) this.ctx.sound(m.id, 'tick') } this.heed()
  }
  /** Bóng chuyền: đỡ và chuyền là tâng tới một điểm, đập và bỏ nhỏ là đánh qua lưới. */
  private volley(m: Man, w: Swing, p: Vec, ax: number, ay: number, err: number, mg: number, pow: number, inc: number, o: Partial<Air>, fx: number, g: () => number): { path: Path } {
    const s = this.state, C = s.C, sd = sdOf(m.t), bot = this.bot(m), M = this.mind[m.i]; s.touch++; const left = s.touch >= 3, mates = s.m.filter((q) => q.t === m.t && q !== m); let k = w.k
    if ((k === 'pass' || k === 'set') && left) k = 'over'
    if (k === 'pass') { const e = err * 1.25 + max(0, inc - 8) * 0.17 * (w.q >= 3 ? 0.35 : w.q === 2 ? 0.7 : 1), y = clamp(m.y * 0.25 + (bot ? 0 : ay * 1.6), -C.W + 1, C.W - 1); return loft(p, sd * max(0.55, 1.25 + g() * e), y + g() * e, 1.9, 4.1 + (inc > 10 ? 0.5 : 0), this.air(), s.now) }
    if (k === 'set') {
      // Chọn người đập: gạt cần sang bên nào thì bóng tới bên đó
      const want = bot ? M.ay : abs(ay) > 0.3 ? sign(ay) : 0, y = want ? want * (C.W - 0.95) : clamp(m.y * 0.4, -1, 1), T = mates.map((q) => ({ q, v: hypot(q.x - sd * 2.4, (q.y - y) * 1.1) - (this.bot(q) ? 0 : 1.1) })).sort((a, b) => a.v - b.v)[0]?.q ?? m, quick = bot ? M.fake > 0 : ax > 0.55, e = err * 0.62; this.tgt = T.i
      return loft(p, sd * max(0.6, 0.95 + g() * e * 0.6), y + g() * e, 2.75, quick ? 3.25 : 4.3 + (this.state.fun === 'moon' ? 1 : 0), this.air(), s.now)
    }
    const y = clamp(ay * (C.W - mg), -C.W + mg, C.W - mg), H = this.netAt(s.now + 0.1)
    if (k === 'over' || (p.z < 2.15 && !fx)) return fire(p, -sd * clamp(C.L - 1.4 + ax * 1.2 + g() * err, 2.5, C.L + 0.6), y * 0.85 + g() * err, H, { th: 0.72, v: 20, m: 0.5 }, this.air(o), s.now, 0.9)
    if (k === 'tip') return fire(p, -sd * max(0.8, 2.3 + ax * 0.8 + g() * err * 0.5), y * 0.8 + g() * err * 0.6, H, { th: 0.3, v: 9, m: 0.35 }, this.air(o), s.now, 0.9)
    return fire(p, -sd * clamp(C.L * 0.68 + ax * C.L * 0.2 + g() * err * 0.9, 2, C.L + 0.8), y + g() * err * 0.9, H, { th: -0.9, v: (bot ? 18.5 + this.skill(m.t) * 6.5 : 22.5) * pow, m: 0.1 + (w.q <= 0 ? g() * 0.13 : 0) }, this.air({ ...o, top: 2 }), s.now, 0.9)
  }
  /** Tay chắn trên lưới. */
  private blocked(i: number) {
    const s = this.state, y = s.b.y, z = s.b.z; if (this.slam < s.now - 0.5 || s.hits < 2) return false
    for (const m of s.m) {
      if (m.t === this.lt || m.act !== 4 || abs(m.x) > 1 || m.at < 0.1 || m.at > 0.56) continue; const [, ay] = this.bot(m) ? [0, 0] : this.stick(m.id), c = m.y + ay * 0.25, d = y - c, top = m.z + 1.95; if (abs(d) > 0.56 || z > top) continue
      const sd = sdOf(m.t), P = this.path, vy = (P.y[i] - P.y[i - 1]) * 60, good = 1 - abs(m.at - 0.32) / 0.24, dead = this.r(), strong = s.b.fx > 0, a = this.air(); let v: Vec; const foe = this.last
      if (!strong && abs(d) < 0.34 && dead < 0.45 + good * 0.45) v = { x: -sd * (4.5 + this.r() * 2), y: vy * 0.3, z: -4 - this.r() * 2 }; else if (abs(d) > 0.3 && dead < 0.62) v = { x: sd * (1.5 + this.r() * 3), y: (sign(d) || 1) * (5 + this.r() * 3), z: 3 + this.r() * 2 }; else v = { x: sd * (2.6 + this.r() * 2), y: vy * 0.25 + (this.r() - 0.5) * 2, z: 4.6 + this.r() * 1.6 }
      s.b.fx = 0; this.lt = m.t; this.last = m.i; this.blk = s.now; const stuff = v.x * sd < 0; s.turn = stuff ? 1 - m.t : m.t; s.touch = stuff ? 0 : s.venue === 2 ? 1 : 0; this.go(trace({ x: sd * -0.02 + (stuff ? -sd * 0.1 : sd * 0.1), y, z }, v, a, s.now)); if (!stuff && s.touch === 0) this.last = -1
      this.gain(m, stuff ? 0.22 : 0.1); this.hs = stuff ? 0.09 : 0.04; this.ev.push('block', { x: 0, y, z, a: m.i, b: { q: stuff ? 3 : 1, foe } }); if (m.id && !this.bot(m)) this.ctx.vibrate(m.id, stuff ? [40, 20, 70] : 30); this.heed(); return true
    }
    return false
  }
  /** Bóng vừa đổi hướng: chia việc, đặt thời gian phản xạ cho máy. */
  private heed() {
    const s = this.state; for (const m of s.m) if (m.sw && m.sw.n !== s.b.n) { m.sw = null; if (m.act === 1) m.act = 0 }
    this.assign(s.turn); const quick = this.slam === s.now || this.blk === s.now
    for (const m of s.m) { const M = this.mind[m.i], sk = this.skill(m.t); M.re = !this.bot(m) ? (quick ? 0.3 : 0.22) : (quick ? 0.33 - sk * (s.sport === 'vol' ? 0.07 : 0.12) : 0.34 - sk * 0.2) * (0.8 + this.r() * 0.4); M.k = ''; M.n = s.b.n; M.read = this.r() }
  }
  // ---- Giao
  private setup(jump = false) {
    const s = this.state, B = this.bd, per = s.per; this.toss = null; s.sc = [...B.sc]; s.sets = [...B.sets]; s.log = B.log; s.to = B.to; s.gp = B.point; s.mp = B.matchPoint >= 0; s.sv = { t: B.t, m: B.t * per + B.i, r: (1 - B.t) * per + (s.sport === 'vol' ? 0 : B.recv), n: B.n, box: B.box, pw: -1 }; s.hits = 0; s.touch = 0; s.b.hold = s.sv.m; s.b.fx = 0; s.b.r = PHYS[s.sport].r; s.land = null; s.cues = []; s.rep = false; s.won = -1; s.call = ''; this.own = -1; this.tgt = -1; this.svT = 0.7 + this.r() * 0.7; this.lt = B.t; this.last = s.sv.m; this.rallyT = 0; this.blk = this.slam = -9
    for (const m of s.m) { m.sw = null; m.ch = 0; m.ck = ''; m.z = 0; if (m.act !== 0) m.act = 0; if (jump) [m.x, m.y] = this.place(m) } for (const q of this.inp.values()) { q.cur = q.b ? 'x' : ''; q.want = 0 }
    s.bench = [0, 1].flatMap((t) => this.roster[t].slice(per)); const n = B.sc[0] + B.sc[1] + B.sets[0] + B.sets[1]
    if (s.mode === 'party') { const k = this.fixFun || FUNS[Math.floor(n / 3) % FUNS.length].v; if (k !== s.fun) { s.fun = k; const f = FUNS.find((q) => q.v === k)!; s.note = f.n; s.sub = f.d; this.ev.push('fun', { a: k }) } } s.wind = s.fun === 'wind' ? [(this.r() - 0.5) * 5, (this.r() - 0.5) * 5] : [0, 0]
  }
  /** Chỗ đứng lúc chờ giao. */
  place(m: Man): [number, number] {
    const s = this.state, C = s.C, sd = sdOf(m.t), rs = rsOf(m.t), k = m.i % s.per, srv = s.sv.m === m.i, rc = s.sv.r === m.i, box = s.sv.box * rs
    if (s.mode === 'crate') return m.t ? [sd * (C.L + 2.4), (k - (s.per - 1) / 2) * 1.2] : s.sport === 'vol' ? [sd * (2.6 + (k % 2) * 1.6), (k - (s.per - 1) / 2) * 2] : [sd * 3.8, s.per > 1 ? (k ? -1.4 : 1.4) : 0]
    if (s.sport === 'vol') { if (srv) return [sd * (C.L + 0.6), rs * C.W * 0.45]; const n = s.per, F: Record<number, [number, number][]> = { 2: [[0.62, 0.45], [0.62, -0.45]], 3: [[0.3, 0], [0.7, 0.5], [0.7, -0.5]], 4: [[0.24, 0.3], [0.52, -0.62], [0.62, 0.5], [0.85, -0.05]] }, f = F[n][(k + this.bd.sc[m.t]) % n] ?? F[n][0], [x, y] = f; return [sd * C.L * (m.t === s.sv.t && n > 2 && x > 0.5 ? x : x), rs * y * C.W] }
    if (s.sport === 'bad') return srv ? [sd * (C.kit + 0.35), box * 0.55] : rc ? [sd * (C.kit + (s.per > 1 ? 1 : 1.6)), box * (s.per > 1 ? 1.2 : 1)] : m.t === s.sv.t ? [sd * 4.5, -box * 0.5] : [sd * 4.7, -box * 1.3]
    return srv ? [sd * (C.L + 0.4), box * 1.5] : rc ? [sd * (C.L + 0.25), box * 1.5] : m.t === s.sv.t ? [sd * (C.L + 0.1), -box * 1.5] : [sd * (C.kit + 0.35), -box * 1.4]
  }
  private serving(dt: number) {
    const s = this.state, m = s.m[s.sv.m]; if (this.toss) { const T = this.toss; T.t += dt; if (T.b === 'b' && s.sport === 'vol') m.z = max(0, 0.95 * (1 - ((T.t - T.T) / 0.32) ** 2)); if (T.t >= T.T) { this.toss = null; m.sw = null; this.serve(m, T.b, T.q) } return }
    const ready = s.t > 0.5 && s.m.every((q) => { const [x, y] = this.place(q); return hypot(q.x - x, q.y - y) < 0.35 }); if (!ready && s.t < 2.6) return; m.act = 5
    if (this.bot(m) || s.t > 9) { this.svT -= dt; if (this.svT > 0 && s.t <= 9) return; const sk = this.skill(m.t), st = this.st[m.t], b = this.r(), M = this.mind[m.i]; M.ay = (this.r() - 0.5) * 2; M.ax = this.r() * 0.6; const k = s.sport === 'bad' ? (s.per > 1 ? (b < 0.72 - st.lb * 0.2 ? 'c' : 'a') : b < 0.5 + st.lb * 0.2 ? 'a' : b < 0.9 ? 'c' : 'd') : s.sport === 'pic' ? (b < 0.75 ? 'a' : 'd') : b < 0.3 + st.sv * 0.4 + sk * 0.15 ? 'b' : 'a', e = this.r(); return this.throwUp(m, k, s.mode === 'keep' ? 2 : e < 0.12 + sk * 0.4 ? 3 : e > 0.965 - st.sv * 0.03 ? 0 : 2) }
    // Thanh lực chạy qua lại: thả trong vùng sáng là hoàn hảo
    const q = this.inp.get(m.id)!; if (q.e && !q.oe) this.special(m); q.oe = q.e; if (q.cur === 'x') { if (!q.b) q.cur = ''; return }
    if (q.b) { if (!q.cur) q.ht = 0; q.cur = q.b; q.ht += dt; const c = (q.ht / 0.85) % 2; s.sv.pw = c < 1 ? c : 2 - c; return } if (q.cur) { const p = s.sv.pw, k = q.cur; q.cur = ''; this.throwUp(m, k, p > 0.7 && p < 0.88 ? 3 : p >= 0.88 ? 0 : p > 0.35 ? 2 : 1) }
  }
  private throwUp(m: Man, b: string, q: number) { const s = this.state, vol = s.sport === 'vol', z = vol ? (b === 'b' ? 2.75 : 2.05) : s.sport === 'bad' ? 1.02 : 0.8, T = vol ? 0.62 : 0.2, x = m.x - sdOf(m.t) * (vol ? 0.35 : 0.48), y = m.y + (vol ? 0 : rsOf(m.t) * 0.25); s.sv.pw = -1; this.toss = { b, q, t: 0, T, x, y, z }; m.act = 1; m.at = 0; m.sw = { k: vol ? 'spike' : 'drive', t0: s.now, tc: s.now + T, x, y, z, q, ch: 0, j: 0, n: -9, sp: false, dv: 0, b: 0 } }
  private serve(m: Man, b: string, q: number) {
    const s = this.state, C = s.C, sd = sdOf(m.t), bot = this.bot(m), M = this.mind[m.i]; let [ax, ay] = bot ? [M.ax, M.ay] : this.stick(m.id); if (!bot) ax *= -sd; const g = () => (this.r() + this.r() + this.r() - 1.5) / 0.55, er = q >= 3 ? 0.08 : q === 2 ? 0.2 : q === 1 ? 0.25 : 0.62; m.act = 1; m.at = 0; s.sv.pw = -1; s.phase = 'rally'; s.t = 0; this.rallyT = 0; s.b.hold = -1; s.hits = 1; s.touch = 0; this.lt = m.t; this.last = m.i; s.turn = 1 - m.t; s.note = ''; s.sub = ''; this.served++
    const side = -s.sv.box * rsOf(m.t) * -1, by = -side; let k: Kind = 'clear', p: Vec, res: { path: Path }; const o: Partial<Air> = {}, fx = m.arm && m.en >= 1 && m.slot % 8 !== 4 && s.sport === 'vol' && b === 'b' ? (m.slot % 8) + 1 : 0
    // Ô nhận nằm chéo: người giao đứng bên y dương thì bóng rơi bên y âm
    const half = C.W / 2, ty = by * clamp(half + ay * by * half * 0.72, 0.32, C.W - 0.3) + g() * er
    if (s.sport === 'vol') { const jumpS = b === 'b'; p = { x: m.x - sd * 0.35, y: m.y, z: jumpS ? 2.75 : 2.05 }; m.z = 0; if (fx) { m.en = 0; m.arm = false; if (fx === 1) o.cv = 14; if (fx === 2) o.heavy = true } k = jumpS ? 'spike' : 'pass'; const tx = -sd * (C.L - (q >= 3 ? 1 : 1.7) + min(0, ax) * 2 + g() * er * (jumpS ? 2 : 1.4)); res = fire(p, tx, clamp(ay * (C.W - 0.6), -C.W + 0.5, C.W - 0.5) + g() * er * 1.3, this.netAt(s.now + 0.5), jumpS ? { th: -0.04, v: 15.5 + q * 0.6 + (fx ? 4 : 0), m: q ? 0.2 : 0.02 } : { th: 0.3, v: 15, m: 0.45 }, this.air({ ...o, cv: o.cv ?? (jumpS ? 0 : 4), top: jumpS ? 3 : 0 }), s.now, 0.9); if (jumpS) m.act = 1 }
    else if (s.sport === 'bad') { p = { x: m.x - sd * 0.5, y: m.y + rsOf(m.t) * 0.2, z: 1.02 }; const long = b === 'a' || b === 'b'; k = long ? 'clear' : b === 'd' ? 'drive' : 'drop'; const tx = long ? C.back - 0.4 : b === 'd' ? C.back - 0.9 : C.kit + 0.42; res = fire(p, -sd * (tx + g() * er * 0.8), ty, this.netAt(s.now + 0.3), { th: long ? 0.98 : b === 'd' ? 0.42 : 0.3, v: 90, m: long ? 0.8 : b === 'd' ? 0.4 : q >= 3 ? 0.05 : q ? 0.16 : 0.02 }, this.air(), s.now, 0.9) }
    else { p = { x: m.x - sd * 0.45, y: m.y + rsOf(m.t) * 0.3, z: 0.8 }; const lob = b === 'd' || b === 'c'; k = lob ? 'clear' : 'drive'; res = fire(p, -sd * (C.L - (lob ? 0.8 : 1) + g() * er), ty, this.netAt(s.now + 0.5), { th: lob ? 0.7 : 0.2, v: lob ? 20 : 14.5, m: lob ? 0.8 : 0.24 }, this.air({ top: lob ? 0 : 1.2 }), s.now, 0.9) }
    s.b.fx = fx; this.go(res.path); this.ev.push('hit', { ...p, a: k, b: { q, m: m.i, v: 0, sp: fx, sv: 1 } }); if (m.id && !bot) this.ctx.vibrate(m.id, q >= 3 ? [30, 20, 40] : 20); this.gain(m, q >= 3 ? 0.08 : 0.02); this.heed()
  }
  // ---- Điểm
  private point(t: number, call: string) {
    const s = this.state, k = this.last >= 0 ? s.m[this.last] : null; s.phase = 'point'; s.t = 0; s.won = t; s.call = call; s.cues = []; this.stat.rallies++; this.stat.hits += s.hits; this.stat.secs += this.rallyT; this.stat.longest = max(this.stat.longest, s.hits); this.stat.calls[call] = (this.stat.calls[call] ?? 0) + 1; for (const m of s.m) { m.ch = 0; m.ck = ''; if (m.act === 5) m.act = 0 }
    if (k && k.t === t) { if (['in', 'ace', 'twice', 'tool', 'roof'].includes(call)) { k.pts++; this.gain(k, 0.14) } } for (const m of s.m) if (m.t !== t) this.gain(m, 0.06)
    if (s.mode === 'keep') { const T = s.tr!; T.lives--; T.best = max(T.best, s.hits); T.combo = 0; s.note = CALLS[call]; s.sub = msg('Loạt vừa rồi: {0} lần chạm', s.hits); this.after = T.lives > 0 ? 'serve' : 'over'; this.ev.push('point', { x: s.b.x, y: s.b.y, a: t, b: call }); return }
    const was = this.bd.t, r = this.bd.win(t); this.after = r === 'match' ? 'over' : 'serve'; s.sc = r === 'set' || r === 'match' ? [...this.bd.log[this.bd.log.length - 1]] : [...this.bd.sc]; s.sets = [...this.bd.sets]; s.rep = r === 'match' || r === 'set' || s.hits >= 16 || (call === 'roof' && this.r() < 0.35); s.note = CALLS[call]
    s.sub = r === 'match' ? msg('{0} thắng trận!', s.name[t]) : r === 'set' ? msg('{0} thắng ván!', s.name[t]) : r === 'second' ? 'Mất lượt giao thứ nhất, đồng đội giao tiếp' : r === 'side' && s.sport === 'pic' && this.bd.r.side ? 'Đổi giao, chưa ai có điểm' : was !== t ? msg('Điểm và quyền giao cho {0}', s.name[t]) : msg('Điểm cho {0}', s.name[t]); this.ev.push('point', { x: s.b.x, y: s.b.y, a: t, b: call })
  }
  private pause() { const s = this.state; s.phase = 'point'; s.t = 0; s.won = -1; s.note = ''; s.sub = ''; s.cues = []; this.after = 'feed' }
  private next() {
    const s = this.state; if (this.after === 'over') return this.over(s.won); if (this.after === 'feed') { s.phase = 'rally'; s.t = 0; s.turn = -1; this.feedT = 0.35; for (const m of s.m) if (m.sw) m.sw = null; return }
    // Đông người: người chờ vào thay sau mỗi bốn điểm
    const n = this.stat.rallies; for (const t of [0, 1]) { const R = this.roster[t]; if (R.length > s.per && n % 4 === 0) { const k = (n / 4 - 1) % s.per, out = R[k]; R[k] = R[s.per]; R.splice(s.per, 1); R.push(out); const q = s.m[t * s.per + k]; this.seat(q, R[k]); q.x = sdOf(t) * (s.C.L + 1); q.y = -s.C.W - 1.6; this.ev.push('sub', { a: q.i }) } }
    s.note = ''; s.sub = ''; s.phase = 'serve'; s.t = 0; this.setup(); s.sub = s.sub || (this.served < 6 ? TIPS[s.sport][this.served % TIPS[s.sport].length] : ''); if (s.mp) this.ev.push('mp')
  }
  private over(t: number) { const s = this.state; s.phase = 'over'; s.t = 0; s.won = t; s.cues = []; s.note = s.tr ? (s.mode === 'crate' ? msg('Hết giờ! {0} điểm', s.tr.score) : msg('Loạt dài nhất: {0} lần chạm', s.tr.best)) : msg('{0} thắng!', s.name[t]); s.sub = ''; if (s.mode === 'cup' && t === 0 && s.rd === 2) s.note = 'Vô địch!'; this.ev.push('over', { a: t }) }
  private finish() {
    const s = this.state, o = this.ctx.options, all = this.ctx.players, tr = s.tr, tier = clamp(Number(o.tier) || 1, 1, 3), won = s.won === 0
    if (tr) { const v = s.mode === 'crate' ? tr.score : tr.best; this.ctx.setSave(s.mode + '_' + s.sport, v, 'max'); return this.ctx.end({ title: s.note, rows: all.map((p) => ({ id: p.id, name: p.name, color: p.color, rank: 1, detail: msg('{0} điểm', v) })) }) }
    const pts = new Map<string, number>(); for (const m of s.m) if (m.id) pts.set(m.id, m.pts); const rows = all.filter((p) => this.roster[0].includes(p.id) || this.roster[1].includes(p.id)).map((p) => ({ id: p.id, name: p.name, color: p.color, rank: (this.roster[0].includes(p.id) ? 0 : 1) === s.won ? 1 : 2, detail: msg('{0} cú ăn điểm', pts.get(p.id) ?? 0) })).sort((a, b) => a.rank - b.rank)
    const L = this.bd.log, title = msg('{0} {1} - {2} {3}', s.name[0], this.bd.r.best > 1 ? s.sets[0] : L[0][0], this.bd.r.best > 1 ? s.sets[1] : L[0][1], s.name[1])
    if (s.mode !== 'cup') return this.ctx.end({ title, rows }); const carry = String(Number(this.ctx.carry) || this.ctx.seed)
    if (!won) return this.ctx.end({ title, rows, next: { leg: String(s.rd) }, nextText: 'Đánh lại trận này', carry }); if (s.rd < 2) return this.ctx.end({ title, rows, next: { leg: String(s.rd + 1) }, nextText: ROUNDS[s.rd + 1], carry })
    this.ctx.setSave('cup_' + s.sport, tier, 'max'); this.ctx.end({ title: msg('Vô địch {0}!', msg(['Cúp Phường', 'Cúp Thành Phố', 'Cúp Muôn Thú'][tier - 1])), rows, next: { leg: '0', tier: String(min(3, tier + 1)) }, nextText: tier < 3 ? 'Lên cúp cao hơn' : 'Bảo vệ ngôi vô địch' })
  }
  // ---- Luyện tập đập thùng
  private crates() { const s = this.state, C = s.C, T = s.tr!, all: [number, number][] = []; for (const x of [0.28, 0.55, 0.82]) for (const y of [-0.72, 0, 0.72]) all.push([C.L * x, C.W * y]); shuffle(this.r, all); T.crates = all.slice(0, 5).map(([x, y], i) => ({ x, y, hp: 1, gold: i === 0 })) }
  private feed() {
    const s = this.state, C = s.C, a = this.r, k = this.feedN++, me = s.m[s.sport === 'vol' ? k % s.per : 0]; s.b.r = PHYS[s.sport].r; s.b.fx = 0; s.hits = 1; this.lt = 1; this.last = -1; s.turn = 0; s.touch = 0; this.tgt = -1; for (const m of s.m) { m.sw = null; m.act = 0 }
    if (s.sport === 'vol') { s.touch = 2; this.tgt = me.i; const y = (a() - 0.5) * 2 * (C.W - 1); this.go(loft({ x: -0.6, y: y > 0 ? -C.W - 0.4 : C.W + 0.4, z: 1.6 }, -0.95, y, 2.75, 4.4, this.air(), s.now).path) }
    else { const y = (a() - 0.5) * 2 * (C.W - 0.7), hi = a() < 0.55; this.go(fire({ x: C.L - 0.2, y: 0, z: 1.3 }, -(hi ? 4.4 + a() : 3 + a() * 2), y, C.net, s.sport === 'bad' ? { th: hi ? 0.95 : 0.35, v: 60, m: 0.5 } : { th: hi ? 0.9 : 0.3, v: 24, m: 0.4 }, this.air(), s.now).path) }
    this.ev.push('feed', { x: s.b.x, y: s.b.y, z: s.b.z }); this.heed(); if (s.sport === 'vol') this.own = me.i
  }
  private crack(c: Crate) { const s = this.state, T = s.tr!; c.hp = 0; T.combo++; const slam = this.slam > s.now - 1.5, v = (c.gold ? 3 : 1) * (slam ? 2 : 1) * 10 + min(5, T.combo - 1) * 5; T.score += v; this.hs = 0.07; const m = s.m[this.last]; if (m) { m.pts++; this.gain(m, 0.12); if (m.id && !this.bot(m)) this.ctx.vibrate(m.id, [30, 20, 60]) } this.ev.push('crack', { x: c.x, y: c.y, a: v, b: c.gold }); if (T.crates.every((q) => !q.hp)) { this.crates(); T.left += 6; this.ev.push('wave') } this.pause() }
}
export const CALLS: Record<string, string> = { in: 'Trong sân!', out: 'Ngoài sân!', net: 'Vướng lưới!', short: 'Chưa qua lưới!', drop: 'Rơi xuống sân nhà!', fault: 'Giao lỗi!', shortserve: 'Giao quá ngắn!', twice: 'Nảy hai lần!', kitchen: 'Lỗi vùng bếp!', ace: 'Giao ăn điểm!', tool: 'Chạm tay chắn, ra ngoài!', roof: 'Chắn ghi điểm!' }
/** Nhánh tám đội: mỗi vòng liệt kê các đội còn lại, đội mình luôn là số 0. Đối thủ của mình là phần tử thứ hai. */
export function bracket(seed: number) {
  const r = rng(seed ^ 0x51ed), low = shuffle(r, [1, 2, 3]), high = shuffle(r, [4, 5, 6, 7]), a = [0, low[0], low[1], low[2], ...high], win = (x: number, y: number) => (r() < 0.5 + (TEAMS[y].sk - TEAMS[x].sk) * 0.9 ? y : x), b = [0, win(a[2], a[3]), win(a[4], a[5]), win(a[6], a[7])], c = [0, win(b[2], b[3])]; return [a, b, c]
}
