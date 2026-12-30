import { clamp, EventLog, msg, rng, round, wrapAngle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { Bombs, FIRE, loft, SMOKE, veiled, type Field, type Lob } from './bombs'
import { Brain } from './bot'
import { legs, SPEED, stride, type Legs } from './move'
import { CUP, ELITE, GUNS, KILLS, MAIN, MAXHP, NADES, PISTOL, PRICE, TEAM, TOAD } from './kit'
import { EYE, EYELIE, EYELOW, MAPS, mapNo, starts, worldOf, type Body, type World } from './world'

/** st: 0 đang đánh, 1 dính sơn chờ vào lại. sp: đếm lần vào sân. gl: đang được che chở. rl: phần trăm nạp đạn. */
export interface Man { id: string; i: number; slot: number; name: string; col: string; t: number; x: number; y: number; z: number; yaw: number; pitch: number; mv: number; hp: number; st: number; /** 0 đứng, 1 ngồi, 2 nằm. */ cr: number; /** 1 đang chạy nhanh, 2 đang trượt. */ mo: number; ads: number; /** Nghiêng đầu, -1 trái tới 1 phải. */ ln: number; w: number; rl: number; sp: number; gl: number; gr: number; k: number; d: number }
export interface Shell { id: number; k: 'nade' | 'coc'; o: number; x: number; y: number; z: number }
/** site = -1 trước khi đặt. carrier = -1 khi bom nằm trên sân. */
export interface Bomb {
  round: number; attack: number; carrier: number; site: number
  x: number; y: number; z: number; actor: number; progress: number
}
const ROUND_TIME = 100, FUSE = 35, WINS = 3
export interface FpsGame { buy: boolean; /** Kho súng xịn đã mở. */ rich: boolean; readyTime: number; mode: 'tdm' | 'ffa' | 'zone' | 'bomb'; bomb: Bomb | null; map: number; phase: 'ready' | 'play' | 'round' | 'over'; t: number; left: number; goal: number; m: Man[]; sh: Shell[]; /** Bom lửa, bom khói đang bay và đang toả. */ lob: Lob[]; field: Field[]; it: number[]; score: [number, number]; name: [Text, Text]; col: [string, string]; zone: { k: number; own: number; left: number } | null; note: Text; win: number; ev: GameEvent[] }
export interface In { use: boolean; mx: number; my: number; f: boolean; a: boolean; c: boolean; /** Nằm. */ l: boolean; /** Bộ đếm lấy súng xịn khi đang sống. */ e: number; j: number; r: number; g: number; w: number; ln: number; /** Bộ đếm ném bom lửa, bom khói. */ b: number; s: number }
export interface Self extends Body { cash: number; inp: In; last: In; legs: Legs; /** Vé súng xịn; đời này đã xài vé chưa; súng thường chọn gần nhất. */ tix: number; paid: boolean; base: number; /** Nòng quay được bao lâu. */ rev: number; mag: number[]; main: number; next: number; toad: number; nade: number; /** Còn mấy bom lửa, bom khói; chờ tới lần cháy kế. */ sp: [number, number]; burn: number; cd: number; rel: number; /** Viên thứ mấy trong loạt. */ bn: number; hot: number; hurt: number; dead: number; safe: number; fuse: number; lj: number; from: number }
interface Fly extends Shell { vx: number; vy: number; vz: number; t: number }
const { hypot, sin, cos, sqrt, max, min, abs, atan2 } = Math, blank = (): In => ({ use: false, mx: 0, my: 0, f: false, a: false, c: false, l: false, e: 0, j: 0, r: 0, g: 0, w: 0, ln: 0, b: 0, s: 0 }), HURL = 20, LAG = 7, HIST = 16
const NPC = ['Bi', 'Su', 'Ken', 'Mun', 'Tom', 'Lem', 'Nu', 'Zin', 'Bo', 'Rit', 'Cola', 'Na']
/** Chúc xuống chân thì ném nhẹ tay, ngang mặt hay ngước lên thì ném hết sức. */
const hand = (p: number) => clamp(1 + p * 0.75, 0.45, 1)
export const eyeOf = (m: { cr: number }) => (m.cr === 2 ? EYELIE : m.cr ? EYELOW : EYE)

export class FpsSim implements GameHost<FpsGame> {
  state: FpsGame; me: Self[] = []; W: World; r: Rng; brains: (Brain | null)[] = []
  private ev = new EventLog(); private born = new Map<number, number>(); private clock = 0; private off = new Set<string>(); private fly: Fly[] = []; private ids = 0; private itT: number[]; private hist: Float32Array[] = []; private tick = 0; private ended = false; private chain: { n: number; t: number }[] = []; private arms: string; private frac = [0, 0]; private total: number
  bombs = new Bombs(() => this.W, (k, q) => k === 'bounce' ? this.log('bounce', { x: q.x, y: q.y, z: q.z }) : this.log('burst', { a: q.o, b: q.k, x: q.x, y: q.y, z: q.z }))
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, buy = o.rules === 'buy', cup = !buy && o.mode === 'cup' ? CUP[clamp((Number(o.cup) || 1) - 1, 0, CUP.length - 1)] : null; this.r = rng(ctx.seed)
    const mode = buy ? 'bomb' : cup ? cup.mode : (['tdm', 'ffa', 'zone', 'bomb'].includes(o.mode) ? o.mode : 'tdm') as FpsGame['mode'], map = cup ? cup.map : mapNo(o.map), sk = cup ? cup.sk : ({ easy: 0.08, mid: 0.42, hard: 0.95 }[o.level ?? 'mid'] ?? 0.42); this.W = worldOf(map); this.arms = buy ? 'pistol' : cup ? cup.arms : o.arms ?? 'all'
    for (const p of P) if (!p.online) this.off.add(p.id)
    const m: Man[] = [], add = (id: string, slot: number, name: string, t: number, col: string, k: number) => { const i = m.length; m.push({ id, i, slot, name, col, t, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, mv: 0, hp: MAXHP, st: 0, cr: 0, mo: 0, ads: 0, ln: 0, w: 0, rl: 0, sp: 0, gl: 1, gr: 1, k: 0, d: 0 }); this.brains.push(new Brain(k, this.r)) }
    if (cup) {
      // Người thật và đồng đội máy một phe; đối thủ mang tên trong danh sách
      const us = P.filter((p) => !p.bot), foe = P.filter((p) => p.bot), n = us.length, need = n > 4 ? Math.ceil(n * 0.8) : 4; us.forEach((p) => add(p.id, p.slot, p.name, 0, TEAM[0], 0.5)); if (!n) add('', 0, NPC[0], 0, TEAM[0], 0.5)
      for (let i = m.length; i < 4; i++) add('', (i * 5 + 1) % 12, NPC[i], 0, TEAM[0], 0.45); for (let i = 0; i < need; i++) add(foe[i]?.id ?? '', (i * 5 + 4) % 12, foe[i]?.name ?? NPC[i + 4], 1, cup.col, clamp(cup.sk + (n > 4 ? 0.15 : 0), 0, 1))
    } else if (mode === 'ffa') P.forEach((p, i) => add(p.id, p.slot, p.name, i, p.color, sk))
    else { const cnt = [0, 0]; for (const p of [...P.filter((q) => !q.bot), ...P.filter((q) => q.bot)]) { const coop = o.side === 'coop', hum = P.filter((q) => !q.bot).length, t = p.team ?? (coop && !p.bot ? 0 : coop && cnt[1] < max(hum, cnt[0]) ? 1 : cnt[1] < cnt[0] ? 1 : 0); cnt[t]++; add(p.id, p.slot, p.name, t, TEAM[t], sk) } for (let k = 0; cnt[0] !== cnt[1]; k++) { const t = cnt[0] < cnt[1] ? 0 : 1; cnt[t]++; add('', (m.length * 5 + 1) % 12, NPC[k], t, TEAM[t], sk) } }
    const team = mode !== 'ffa', time = cup ? 210 : clamp(Number(o.time) || 240, 60, 900); this.itT = this.W.map.item.map(() => 0)
    this.total = time; this.state = { buy, rich: false, readyTime: buy ? 10 : 5, mode, bomb: null, map, phase: 'ready', t: 0, left: mode === 'bomb' ? ROUND_TIME : time, goal: mode === 'bomb' ? WINS : mode === 'zone' ? Math.round(time / 3.6) : Math.round((time / 60) * (team ? 3.2 * sqrt(m.length) : 3.6)), m, sh: [], lob: [], field: [], it: this.itT.map(() => 1), score: [0, 0], name: cup ? [msg('Phe Mình'), msg(cup.name)] : [msg('Đội Đỏ'), msg('Đội Xanh')], col: cup ? [TEAM[0], cup.col] : [TEAM[0], TEAM[1]], zone: mode === 'zone' ? { k: 0, own: -1, left: 40 } : null, note: cup ? cup.tip : MAPS[map].name, win: -1, ev: this.ev.list }
    this.me = m.map((q) => ({ cash: buy ? 1000 : 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gr: true, h: 1.7, inp: blank(), last: blank(), legs: legs(), tix: 0, paid: false, base: 1, rev: 0, mag: GUNS.map((g) => g.mag), main: 1, next: this.gunFor(q.i), toad: 0, nade: NADES, sp: [1, 1], burn: 0, cd: 0, rel: 0, bn: 0, hot: 0, hurt: 9, dead: 0, safe: 0, fuse: 0, lj: 0, from: -1 })); this.chain = m.map(() => ({ n: 0, t: 0 })); this.hist = m.map(() => new Float32Array(HIST * 4)); if (mode === 'bomb') this.setupRound(); else for (const q of m) this.spawn(q)
  }
  bot(m: Man) { return !m.id || this.off.has(m.id) || !!this.ctx.players.find((p) => p.id === m.id)?.bot }
  private gunFor(_: number) { const w = this.arms; return w === 'snipe' ? 3 : w === 'close' ? 2 : w === 'pistol' || w === 'boom' ? PISTOL : MAIN[Math.floor(this.r() * MAIN.length)] }
  private pickable() { return this.arms === 'all' }
  private log(k: string, e: Omit<GameEvent, 'i' | 'k'> = {}) { this.ev.push(k, e); this.born.set(this.ev.list[this.ev.list.length - 1].i, this.clock) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const m = this.state.m.find((q) => q.id === id); if (m) this.me[m.i].inp = { ...this.me[m.i].last } }
  input(id: string, d: any) {
    const m = this.state.m.find((q) => q.id === id); if (!m || !d || typeof d !== 'object' || this.off.has(id)) return; const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), c = (v: any, o: number) => (Number.isSafeInteger(v) && v >= 0 ? v : o), s = this.me[m.i], q = s.inp
    Object.assign(q, { use: !!d.use && d.sp === m.sp, mx: n(d.mx), my: n(d.my), f: !!d.f, a: !!d.a, c: !!d.c, l: !!d.l, ln: Math.round(n(d.ln)), j: c(d.j, q.j), e: c(d.e, q.e), r: c(d.r, q.r), g: c(d.g, q.g), w: c(d.w, q.w), b: c(d.b, q.b), s: c(d.s, q.s) }); if (this.pickable() && (MAIN.includes(d.m) || this.may(s, d.m))) s.next = d.m
    if (this.state.buy && this.state.phase === 'ready' && d.buyRound === this.state.bomb?.round) this.buy(m, d.m)
    if (d.sp === m.sp && m.st === 0 && Number.isFinite(d.y) && Number.isFinite(d.p)) { m.yaw = wrapAngle(d.y % 1000); m.pitch = clamp(d.p, -1.45, 1.45) }
    // Gói đầu tiên chỉ để biết các bộ đếm đang ở đâu
    if (s.fuse === 0) { s.fuse = 1; s.last = { ...q } }
  }
  /** Được lấy khẩu xịn này không: kho đã mở và còn vé, hoặc đời này đã trả vé. */
  private may(q: Self, w: number) { return ELITE.includes(w) && this.state.rich && (q.paid || q.tix > 0) }
  /** Chốt khẩu chính; súng xịn trừ vé, đổi lại súng thường thì trả vé. */
  private equip(q: Self, w: number) {
    if (ELITE.includes(w)) { if (!this.may(q, w)) return q.base; if (!q.paid) { q.paid = true; q.tix-- } return w }
    if (q.paid) { q.paid = false; q.tix++ }
    return (q.base = w)
  }
  /** Cuối trận mới mở kho, ai cũng có sẵn một vé. */
  private late() {
    const s = this.state; if (s.rich || !(s.buy || this.pickable())) return
    const top = s.mode === 'ffa' ? max(...s.m.map((m) => m.k)) : max(...s.score)
    if (s.bomb ? s.bomb.round < 4 : s.left > min(90, this.total * 0.35) && top < s.goal * 0.7) return
    s.rich = true; if (!s.buy) for (const q of this.me) q.tix = max(1, q.tix); this.log('rich')
  }
  // Đổi lựa chọn trong giờ mua hoàn lại đúng giá. Máy chủ kiểm tra cả ví và số hiệp.
  private buy(m: Man, w: number) {
    const q = this.me[m.i]
    if (w === q.main || (w !== PISTOL && !MAIN.includes(w) && !(this.state.rich && ELITE.includes(w)))) return
    const left = q.cash + PRICE[q.main] - PRICE[w]
    if (left < 0) return
    q.cash = left
    m.w = q.main = q.next = w
  }
  snapshot(): FpsGame { const s = this.state; return { ...s, bomb: s.bomb && { ...s.bomb, progress: round(s.bomb.progress, 1000) }, m: s.m.map((m) => ({ ...m, x: round(m.x), y: round(m.y), z: round(m.z), yaw: round(m.yaw, 1000), pitch: round(m.pitch, 1000), mv: round(m.mv, 10), rl: round(m.rl) })), sh: s.sh.map((q) => ({ ...q, x: round(q.x), y: round(q.y), z: round(q.z) })), t: round(s.t), left: round(s.left), score: [Math.floor(s.score[0]), Math.floor(s.score[1])], ev: s.ev.filter((e) => this.clock - (this.born.get(e.i) ?? 0) < 0.45) } }
  hud(id: string) {
    const s = this.state, m = s.m.find((q) => q.id === id)
    if (!m) return null
    const q = this.me[m.i], g = GUNS[m.w], b = s.bomb, site = this.actionSite(m)
    return { rich: s.rich, tix: q.tix, paid: q.paid, need: KILLS - (m.k % KILLS), cash: q.cash, buy: s.buy, round: b?.round, bomb: !!b, action: !b || site < 0 ? '' : b.site < 0 ? 'plant' : 'defuse', site, progress: b?.actor === m.i ? round(b.progress, 100) : 0, ph: s.phase, hp: Math.ceil(m.hp), w: m.w, main: q.main, next: q.next, mag: m.w === TOAD ? q.toad : q.mag[m.w], max: m.w === TOAD ? 3 : g.mag, rl: q.rel > 0, toad: q.toad, nade: q.nade, burn: q.sp[FIRE], fog: q.sp[SMOKE], st: m.st, wait: m.st ? Math.ceil(q.dead) : s.phase === 'ready' ? Math.ceil(s.readyTime - s.t) : 0, pick: s.buy || this.pickable() } }

  private spawn(m: Man) {
    const s = this.state, q = this.me[m.i], side = s.bomb ? Number(m.t !== s.bomb.attack) : m.t
    const all = [0, 1].flatMap(t => starts(this.W.map, t).map(([x, z]) => [x, z, t])); let best = -1e9, at = all[0]
    for (const a of all) { if (s.mode !== 'ffa' && s.phase === 'ready' && a[2] !== side) continue; let v = this.r() * 4 + (s.mode !== 'ffa' && a[2] === side ? 9 : 0); for (const o of s.m) { if (o === m || o.st || (!o.sp && s.phase === 'ready')) continue; const l = hypot(o.x - a[0], o.z - a[1]); if (l < 1.2) v -= 60; if (o.t !== m.t) { v += min(l, 22) * 0.9; if (l < 26 && this.W.sees(o.x, o.y + 1.4, o.z, a[0], 1.2, a[1])) v -= 14 } } if (v > best) { best = v; at = a } }
    Object.assign(q, { x: at[0], y: 0, z: at[1], vx: 0, vy: 0, vz: 0, gr: true, h: 1.7, lj: 0, dead: 0, cd: 0, rel: 0, bn: 0, hot: 0, hurt: 9, nade: NADES, sp: [1, 1], toad: this.arms === 'boom' ? 3 : 0, safe: 2, from: -1, rev: 0 }); q.legs = legs(); q.paid = false; q.main = this.arms === 'lucky' ? this.gunFor(m.i) : this.pickable() && !this.bot(m) ? q.next : this.pickable() ? (this.r() < 0.4 ? this.gunFor(m.i) : q.next) : this.gunFor(m.i); if (this.pickable()) { const r = this.r(); q.main = this.equip(q, this.bot(m) && s.rich && q.tix && r < 0.35 ? ELITE[Math.floor(r / 0.35 * ELITE.length)] : q.main) } q.next = q.main; q.mag = GUNS.map((g) => g.mag)
    m.gr = 1; m.x = q.x; m.y = 0; m.z = q.z; m.yaw = atan2(-at[0], -at[1] * 0.3); m.pitch = 0; m.hp = MAXHP; m.st = 0; m.cr = m.mo = m.ads = m.ln = m.rl = m.mv = 0; m.w = this.arms === 'boom' ? TOAD : q.main; m.gl = 1; m.sp++; this.brains[m.i]?.reset(); this.hist[m.i]?.fill(-99); this.log('spawn', { a: m.i })
  }
  step(dt: number) {
    const s = this.state; s.t += dt; this.clock += dt; this.tick++; if (this.born.size > 200) for (const [k, v] of this.born) if (this.clock - v > 1) this.born.delete(k)
    if (s.phase === 'round') { if (s.t >= 3) this.setupRound(); return }
    if (s.phase === 'ready') { for (const m of s.m) if (this.me[m.i].next !== this.me[m.i].main && this.pickable()) { const q = this.me[m.i]; q.main = q.next = this.equip(q, q.next); m.w = q.main } if (s.t >= s.readyTime) { s.phase = 'play'; s.t = 0; s.note = ''; this.log('go'); for (const q of this.me) q.last = { ...q.inp } } return }
    if (s.phase === 'over') { for (const m of s.m) m.mv *= 0.9; if (s.t > 5 && !this.ended) { this.ended = true; this.finish() } return }
    s.left -= dt; this.late(); for (const m of s.m) this.drive(m, dt)
    for (const a of s.m) for (const b of s.m) if (a.i < b.i && !a.st && !b.st && abs(a.y - b.y) < 1.2) { const dx = b.x - a.x, dz = b.z - a.z, l = hypot(dx, dz); if (l < 0.62 && l > 1e-3) { const k = ((0.62 - l) / l) * 3; this.me[a.i].vx -= dx * k; this.me[a.i].vz -= dz * k; this.me[b.i].vx += dx * k; this.me[b.i].vz += dz * k } }
    for (const m of s.m) { const h = this.hist[m.i], k = (this.tick % HIST) * 4; h[k] = m.x; h[k + 1] = m.y; h[k + 2] = m.z; h[k + 3] = m.cr }
    this.shells(dt); this.bombs.step(dt, s.t); Object.assign(s, this.bombs.snap()); this.items(dt); this.hold(dt)
    for (const m of s.m) { const q = this.me[m.i]; q.burn -= dt; if (m.st || q.burn > 0) continue; const f = this.bombs.heat(m.x, m.y, m.z, s.t), by = f && s.m[f.o]; if (by && (by === m || s.mode === 'ffa' || by.t !== m.t)) { q.burn = 0.35; this.damage(m, by, by === m ? 5 : 9, -3, false) } }
    if (s.bomb) { this.bombStep(s.bomb, dt); return }
    const top = s.mode === 'ffa' ? max(...s.m.map((m) => m.k)) : max(...s.score); if (top >= s.goal || s.left <= 0) this.over()
  }
  private anchor = { x: 0, z: 0 }
  private setupRound() {
    const s = this.state, played = s.score[0] + s.score[1], attack = played < WINS - 1 ? 0 : 1
    const team = s.m.filter(m => m.t === attack)
    const carrier = team[(played - attack * (WINS - 1)) % team.length].i
    s.bomb = { round: played + 1, attack, carrier, site: -1, actor: -1, progress: 0, x: 0, y: 0, z: 0 }
    this.late(); s.phase = 'ready'; s.t = 0; s.left = ROUND_TIME; s.note = ''
    this.fly = []; s.sh = []; this.bombs.clear(); s.lob = []; s.field = []; this.itT.fill(0); s.it.fill(1)
    if (s.buy) this.W.map.item.forEach((item, i) => {
      if (item.k === 'coc') { s.it[i] = 0; this.itT[i] = Infinity }
    })
    for (const m of s.m) m.st = 1
    for (const m of s.m) {
      this.me[m.i].inp.use = false
      this.chain[m.i] = { n: 0, t: 0 }
      this.spawn(m)
      if (s.buy && this.bot(m)) {
        const choices = [...MAIN, ...(s.rich ? ELITE : [])].filter(w => PRICE[w] <= this.me[m.i].cash)
        if (choices.length) this.buy(m, choices[Math.floor(this.r() * choices.length)])
      }
    }
  }
  private roundWon(team: number, reason: string) {
    const s = this.state
    if (s.buy) for (const m of s.m) {
      const q = this.me[m.i]
      q.cash = min(4000, q.cash + (m.t === team ? 1500 : 1800))
    }
    s.score[team]++; s.phase = 'round'; s.t = 0; s.sh = []; this.bombs.clear(); s.lob = []; s.field = []; s.left = max(0, s.left)
    s.note = msg('{0} thắng hiệp', s.name[team])
    this.log(reason, { a: team })
    if (s.score[team] >= s.goal) this.over()
  }
  private inReach(m: Man, b: Bomb) {
    return abs(m.y - b.y) < 1 && hypot(m.x - b.x, m.z - b.z) <= 1.45 &&
      this.W.sees(m.x, m.y + 0.85, m.z, b.x, b.y + 0.25, b.z)
  }
  /** Máy, luật chơi và nút trên điện thoại đều xét cùng một vị trí. */
  actionSite(m: Man) {
    const s = this.state, b = s.bomb
    if (!b || s.phase !== 'play' || m.st || !m.gr) return -1
    if (b.site >= 0) return m.t !== b.attack && this.inReach(m, b) ? b.site : -1
    if (m.i !== b.carrier) return -1
    return this.W.map.sites.findIndex(p => abs(m.y - p.y) < 0.25 && hypot(m.x - p.x, m.z - p.z) <= p.r)
  }
  private bombStep(b: Bomb, dt: number) {
    const s = this.state, atk = b.attack, def = 1 - atk, planted = b.site >= 0
    if (s.left <= 1e-8) {
      if (!planted) return this.roundWon(def, 'timeout')
      this.log('boom', { a: s.m.find(m => m.t === atk)!.i, x: b.x, y: b.y + 0.2, z: b.z, b: 7 })
      return this.roundWon(atk, 'detonate')
    }
    if (!s.m.some(m => !m.st && m.t === def)) return this.roundWon(atk, 'wipe')
    if (!planted && !s.m.some(m => !m.st && m.t === atk)) return this.roundWon(def, 'wipe')
    if (!planted && b.carrier < 0) {
      const mate = s.m.find(m => !m.st && m.t === atk && this.inReach(m, b))
      if (mate) { b.carrier = mate.i; this.log('carry', { a: mate.i }) }
    }
    const active = (m: Man) => this.me[m.i].inp.use && this.me[m.i].hurt > dt && this.actionSite(m) >= 0
    const actor = s.m[b.actor]
    if (actor && (!active(actor) || hypot(actor.x - this.anchor.x, actor.z - this.anchor.z) > 0.25)) {
      b.actor = -1; b.progress = 0
    }
    if (b.actor < 0) {
      const next = s.m.find(m => active(m) && m.mv < 0.5)
      if (!next) return
      b.actor = next.i; this.anchor = { x: next.x, z: next.z }
    }
    b.progress += dt / (planted ? 5 : 3)
    if (b.progress < 1 - 1e-8) return
    const m = s.m[b.actor]
    b.progress = 0; b.actor = -1
    if (planted) return this.roundWon(def, 'defuse')
    b.site = this.actionSite(m); b.carrier = -1
    b.x = m.x; b.y = m.y; b.z = m.z; s.left = FUSE
    this.log('plant', { a: m.i, b: b.site })
  }
  private over() { const s = this.state; s.phase = 'over'; s.t = 0; s.sh = []; this.bombs.clear(); s.lob = []; s.field = []; const d = Math.floor(s.score[0]) - Math.floor(s.score[1]), top = [...s.m].sort((a, b) => b.k - a.k || a.d - b.d)[0]; s.win = s.mode === 'ffa' ? top.i : d > 0 ? 0 : d < 0 ? 1 : -1; s.note = s.mode === 'ffa' ? msg('{0} vô địch!', top.name) : s.win < 0 ? 'Hoà nhau!' : msg('{0} thắng!', s.name[s.win]); this.log('over', { a: s.win }) }
  private finish() {
    const s = this.state, o = this.ctx.options, n = Number(o.cup) || 1, cup = !s.buy && o.mode === 'cup', sort = s.m.filter((m) => m.id).sort((a, b) => (s.mode !== 'ffa' && a.t !== b.t && s.win >= 0 ? (a.t === s.win ? -1 : 1) : 0) || b.k - a.k || a.d - b.d), won = s.win === 0
    const rows = sort.map((m, i) => ({ id: m.id, name: m.name, color: this.ctx.players.find((p) => p.id === m.id)!.color, rank: s.mode === 'ffa' ? 1 + sort.findIndex((q) => q.k === m.k && q.d === m.d) : s.win < 0 || m.t === s.win ? 1 : 2, detail: msg('{0} hạ, {1} lần dính sơn', m.k, m.d), i })).map(({ i: _, ...r }) => r)
    const st = won ? 1 + (s.score[1] < s.score[0] * 0.75 ? 1 : 0) + (s.score[1] < s.score[0] * 0.5 ? 1 : 0) : 0; if (cup && won) this.ctx.setSave('c' + n, st, 'max')
    this.ctx.end({ title: s.mode === 'ffa' ? s.note : msg('{0} {1} - {2} {3}', s.name[0], Math.floor(s.score[0]), Math.floor(s.score[1]), s.name[1]), rows, ...(cup ? (won ? (n < CUP.length ? { next: { cup: String(n + 1) }, nextText: 'Trận kế tiếp' } : {}) : { next: { cup: String(n) }, nextText: 'Đánh lại' }) : {}) })
  }
  private hold(dt: number) {
    const s = this.state, z = s.zone; if (!z) return; const Z = this.W.map.zone[z.k], inn = [0, 0]; for (const m of s.m) if (!m.st && hypot(m.x - Z.x, m.z - Z.z) < Z.r && abs(m.y - Z.y) < 1.7) inn[m.t]++
    const own = inn[0] && inn[1] ? 2 : inn[0] ? 0 : inn[1] ? 1 : -1; if (own !== z.own) { z.own = own; if (own >= 0) this.log('zone', { a: own }) } if (own === 0 || own === 1) { s.score[own] = min(s.goal, s.score[own] + dt) }
    z.left -= dt; if (z.left <= 0) { z.k = (z.k + 1) % this.W.map.zone.length; z.left = 40; z.own = -1; this.log('move', { a: z.k }) }
  }
  private items(dt: number) {
    const s = this.state, L = this.W.map.item; L.forEach((it, i) => {
      if (this.itT[i] > 0) { this.itT[i] -= dt; if (this.itT[i] <= 0) { s.it[i] = 1; if (it.k === 'coc') this.log('toad') } return }
      for (const m of s.m) if (!m.st && hypot(m.x - it.x, m.z - it.z) < 0.95 && abs(m.y - it.y) < 1) { const q = this.me[m.i]; if (it.k === 'med' ? m.hp >= MAXHP : it.k === 'nade' ? q.nade >= 3 && q.sp[0] >= 2 && q.sp[1] >= 2 : q.toad >= 3) continue; if (it.k === 'med') m.hp = min(MAXHP, m.hp + 60); if (it.k === 'nade') { q.nade = min(3, q.nade + 1); q.sp = [min(2, q.sp[0] + 1), min(2, q.sp[1] + 1)] } if (it.k === 'coc') { q.toad = 3; m.w = TOAD; q.rel = 0; q.cd = 0.4 } s.it[i] = 0; this.itT[i] = it.k === 'coc' ? 45 : 18; this.log('pick', { a: m.i, b: it.k }); if (!this.bot(m)) this.ctx.vibrate(m.id, 25); break }
    })
  }
  private drive(m: Man, dt: number) {
    const s = this.state, q = this.me[m.i], c = this.chain[m.i]; c.t -= dt
    if (m.st) { if (s.bomb) return; q.dead -= dt; q.last = { ...q.inp }; if (q.dead <= 0) this.spawn(m); return }
    if (this.bot(m)) this.brains[m.i]!.think(this, m, q, dt)
    const n = q.inp, o = q.last, g = GUNS[m.w]; if (this.bot(m)) { const run = this.bombs.flee(m.x, m.y, m.z, m.yaw, s.t); if (run) { [n.mx, n.my] = run; n.c = n.use = false } } q.cd -= dt; q.hurt += dt
    if (n.e !== o.e && this.pickable() && !q.paid && this.may(q, q.next)) { m.w = q.main = this.equip(q, q.next); q.mag[m.w] = GUNS[m.w].mag; q.rel = 0; q.bn = 0; q.cd = 0.8; q.hot = 0; this.log('swap', { a: m.i }) }
    q.hot = max(0, q.hot - dt * (g.auto ? 0.09 : 0.14)); if (q.safe > 0) { q.safe -= dt; if (n.f) q.safe = 0 } m.gl = q.safe > 0 ? 1 : 0; if (q.hurt > 4.5 && m.hp < MAXHP) m.hp = min(MAXHP, m.hp + 14 * dt)
    if (q.rel > 0 || q.mag[m.w] <= 0) q.bn = 0; if (n.w !== o.w) { q.bn = 0; const l = [q.main, PISTOL, ...(q.toad ? [TOAD] : [])].filter((v, i, a) => a.indexOf(v) === i), k = l.indexOf(m.w); if (l.length > 1) { m.w = l[(k + 1) % l.length]; q.rel = 0; q.cd = max(0, 0.32); q.hot = 0; this.log('swap', { a: m.i }) } }
    m.ln = round(m.ln + clamp((n.a ? n.ln : 0) - m.ln, -dt * 7, dt * 7), 100); m.ads = n.a && q.rel <= 0 ? 1 : 0; q.lj -= dt; if (n.j !== o.j) q.lj = 0.14; const jump = q.lj > 0 && q.gr && !n.l; if (jump) { q.lj = 0; this.log('jump', { a: m.i }) }
    const air = !q.gr, vy = q.vy; const L = q.legs, down = L.lie, slid = L.sl; stride(this.W, q, L, { mx: n.mx, my: n.my, c: n.c, l: n.l, f: n.f, a: !!m.ads, load: q.rel > 0, calm: this.bot(m) && this.brains[m.i]!.busy }, m.yaw, GUNS[m.w].walk, jump, dt); if (L.lie !== down) q.cd = max(q.cd, 0.3); if (L.sl > slid) this.log('slide', { a: m.i }); if (air && q.gr && vy < -6) this.log('land', { a: m.i }); m.x = q.x; m.y = q.y; m.z = q.z; m.cr = L.lie ? 2 : q.h < 1.5 ? 1 : 0; m.mo = L.sl > 0 ? 2 : L.run ? 1 : 0; m.gr = q.gr ? 1 : 0; m.mv = hypot(q.vx, q.vz); if (m.y < -6) this.kill(m, m, -1, false)
    const w = m.w, G = GUNS[w]
    if (q.rel > 0) { q.rel -= dt; m.rl = clamp(1 - q.rel / G.load, 0.01, 1); if (q.rel <= 0) { q.mag[w] = G.mag; m.rl = 0 } } else m.rl = 0
    if (w !== TOAD && q.rel <= 0 && ((n.r !== o.r && q.mag[w] < G.mag) || q.mag[w] <= 0) && q.cd <= 0.05) { q.rel = G.load; this.log('load', { a: m.i, b: w }) }
    if (n.g !== o.g && q.nade > 0 && q.cd <= 0.1) { q.nade--; q.cd = max(q.cd, 0.45); q.rel = 0; this.toss(m, 'nade', HURL, 0.2); this.log('toss', { a: m.i }) }
    for (const k of [FIRE, SMOKE]) if ((k ? n.s !== o.s : n.b !== o.b) && q.sp[k] > 0 && q.cd <= 0.1) {
      q.sp[k]--; q.cd = max(q.cd, 0.45); q.rel = 0; const y = m.yaw, x = m.x - cos(y) * 0.2 + sin(y) * 0.3, z = m.z + sin(y) * 0.2 + cos(y) * 0.3, clear = !this.W.hit(x, m.y + 1.2, z, 0.2, 0.1), f = this.bot(m) && this.brains[m.i]!.far
      this.bombs.throw(m.i, k, clear ? x : m.x, m.y + eyeOf(m) - 0.05, clear ? z : m.z, y, f ? loft(f, HURL) : m.pitch + 0.2, q.vx, q.vz, f ? HURL : HURL * hand(m.pitch + 0.2)); this.log('toss', { a: m.i })
    }
    q.rev = G.wind && n.f && q.rel <= 0 ? min(G.wind, q.rev + dt) : max(0, q.rev - dt * 2)
    if ((n.f || q.bn > 0) && q.cd <= 0 && q.rel <= 0 && L.ready <= 0 && !(G.wind && q.rev < G.wind)) { if (w === TOAD) { if (q.toad > 0) { q.toad--; q.cd = 1 / G.rate; this.toss(m, 'coc', 27, 0.04); this.log('shot', { a: w, x: m.i, b: [] }); if (!q.toad) { m.w = q.main; q.cd = 0.5 } } } else if (q.mag[w] > 0) this.shoot(m, q) }
    q.last = { ...n }; void s
  }
  /** Máy nhìn: tường và màn khói đều chắn. */
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { return !veiled(this.bombs.fields, this.state.t, ax, ay, az, bx, by, bz) && this.W.sees(ax, ay, az, bx, by, bz) }
  /** Lệch tâm hiện tại, radian. Điện thoại dùng cùng công thức để vẽ hồng tâm. */
  spread(m: Man, q: Self) { const g = GUNS[m.w]; return (m.ads ? g.ads : g.spr) * (m.gr ? 1 : 2.2) * (m.cr === 2 ? 0.5 : m.cr ? 0.7 : 1) * (1 + (min(m.mv, SPEED) / SPEED) * (m.ads ? 0.35 : 0.5)) + q.hot * (m.ads ? 0.55 : 1) }
  private shoot(m: Man, q: Self) {
    const g = GUNS[m.w], s = this.state; q.bn = g.burst ? (q.bn + 1) % g.burst : 0; q.cd = g.burst && !q.bn ? g.rest! : 1 / g.rate; q.mag[m.w]--; const sp = this.spread(m, q), ey = m.y + eyeOf(m), le = this.W.lean(m.x, ey, m.z, m.yaw, m.ln), ex = m.x - cos(m.yaw) * le, ez = m.z + sin(m.yaw) * le, out: number[] = [], hurt = new Map<number, [number, boolean]>(), back = this.bot(m) ? 0 : LAG, R = this.bot(m) ? 0.36 : 0.44
    for (let k = 0; k < g.pel; k++) {
      const a = this.r() * 6.283, e = sqrt(this.r()) * sp, yaw = m.yaw + cos(a) * e, p = m.pitch + sin(a) * e, dx = sin(yaw) * cos(p), dy = sin(p), dz = cos(yaw) * cos(p), hit = this.W.ray(ex, ey, ez, dx, dy, dz, 70); let T = hit.t, who: Man | null = null, head = false
      for (const o of s.m) {
        if (o === m || o.st || (s.mode !== 'ffa' && o.t === m.t)) continue; const h = this.hist[o.i], i = ((this.tick - 1 - back + HIST * 4) % HIST) * 4, old = back && h[i] > -90, ox = old ? h[i] : o.x, oy = old ? h[i + 1] : o.y, oz = old ? h[i + 2] : o.z, cr = old ? h[i + 3] : o.cr
        // Nằm sấp: đầu chúi về trước, thân là hai quả cầu sát đất
        if (cr === 2) {
          for (const [f, h, r] of [[0.5, 0.32, 0.26], [0, 0.26, 0.34], [-0.5, 0.2, 0.3]]) { const px = ox + sin(o.yaw) * f - ex, py = oy + h - ey, pz = oz + cos(o.yaw) * f - ez, al = px * dx + py * dy + pz * dz, d2 = px * px + py * py + pz * pz - al * al; if (al > 0 && d2 < r * r) { const t = max(0.05, al - sqrt(r * r - d2)); if (t < T) { T = t; who = o; head = h > 0.3 } } }
          continue
        }
        // Đầu là quả cầu, thân là ống đứng
        const hy = oy + (cr ? 0.95 : 1.4), lo = o.ln * 0.4, rx = ox - cos(o.yaw) * lo - ex, ry = hy - ey, rz = oz + sin(o.yaw) * lo - ez, along = rx * dx + ry * dy + rz * dz; if (along < 0) continue; const d2 = rx * rx + ry * ry + rz * rz - along * along, hr = R * 0.92; if (d2 < hr * hr) { const t = along - sqrt(hr * hr - d2); if (t < T) { T = max(0.05, t); who = o; head = true } }
        const A = dx * dx + dz * dz, bx = ox - cos(o.yaw) * lo * 0.4 - ex, bz = oz + sin(o.yaw) * lo * 0.4 - ez, B = bx * dx + bz * dz, C = bx * bx + bz * bz - R * R, D = B * B - A * C; if (A > 1e-6 && D > 0) { const t = max(0, (B - sqrt(D)) / A), y = ey + dy * t - oy; if (t < T && y > 0 && y < (cr ? 0.72 : 1.08)) { T = max(0.05, t); who = o; head = false } }
      }
      out.push(round(ex + dx * T, 50), round(ey + dy * T, 50), round(ez + dz * T, 50), who ? 9 : hit.n, round(hit.nx, 1000), round(hit.ny), round(hit.nz, 1000)); if (who) { const v = hurt.get(who.i) ?? [0, false]; v[0] += g.dmg * (head ? g.head : 1) * (T > g.far ? max(0.45, 1 - ((T - g.far) / g.far) * 0.6) : 1); v[1] ||= head; hurt.set(who.i, v) }
    }
    q.hot = min(0.06, q.hot + g.grow); if (this.bot(m)) { const br = this.brains[m.i]!; br.kick(g.kick) } this.log('shot', { a: m.w, x: m.i, b: out }); const w = m.w; for (const [i, [d, h]] of hurt) this.damage(s.m[i], m, d, w, h); if (g.blast) this.blast({ x: out[0] - sin(m.yaw) * 0.15, y: out[1] + 0.05, z: out[2] - cos(m.yaw) * 0.15, o: m.i }, g.blast[0] * 0.75, g.blast[1], w)
  }
  private toss(m: Man, k: Shell['k'], v: number, up: number) { const far = k === 'nade' && this.bot(m) ? this.brains[m.i]!.far : 0, p = far ? loft(far, v) : m.pitch + up; v *= hand(p); const y = m.yaw, q = this.me[m.i], c = cos(p), x = m.x - cos(y) * 0.2 + sin(y) * 0.3, z = m.z + sin(y) * 0.2 + cos(y) * 0.3, clear = !this.W.hit(x, m.y + 1.2, z, 0.2, 0.1); this.fly.push({ id: ++this.ids, k, o: m.i, x: clear ? x : m.x, y: m.y + eyeOf(m) - 0.05, z: clear ? z : m.z, vx: sin(y) * c * v + q.vx * 0.5, vy: sin(p) * v, vz: cos(y) * c * v + q.vz * 0.5, t: 0 }) }
  private shells(dt: number) {
    const s = this.state; this.fly = this.fly.filter((f) => {
      f.t += dt; f.vy -= (f.k === 'coc' ? 6 : 15) * dt; const l = hypot(f.vx, f.vy, f.vz), far = l * dt, h = l > 0.01 ? this.W.ray(f.x, f.y, f.z, f.vx / l, f.vy / l, f.vz / l, far + 0.12) : { n: -1, t: 0, nx: 0, ny: 0, nz: 0 }
      if (f.k === 'coc') { const on = s.m.some((o) => !o.st && o.i !== f.o && (s.mode === 'ffa' || o.t !== s.m[f.o].t) && hypot(o.x - f.x, o.z - f.z) < 0.6 && f.y > o.y && f.y < o.y + 1.8); if (h.n >= 0 || on || f.t > 4) { this.blast(f, 3.4, GUNS[TOAD].dmg, TOAD); return false } }
      else {
        if (h.n >= 0) {
          if (h.ny) f.vy *= abs(f.vy) < 1.5 ? 0 : -0.38
          else {
            const impulse = 1.45 * (f.vx * h.nx + f.vz * h.nz)
            f.vx -= impulse * h.nx; f.vz -= impulse * h.nz
          }
          f.vx *= 0.72; f.vz *= 0.72
          if (l > 3) this.log('bounce', { x: f.x, y: f.y, z: f.z })
          if (h.ny && abs(f.vy) < 0.1) { f.vy = 0; f.y += 0.001 }
        }
        if (f.t > 2) { this.blast(f, 4.4, 110, -2); return false }
      }
      const k = h.n >= 0 ? 0.2 : 1; f.x += f.vx * dt * k; f.y += f.vy * dt * k; f.z += f.vz * dt * k; return f.y > -9
    }); s.sh = this.fly.map(({ id, k, o, x, y, z }) => ({ id, k, o, x, y, z }))
  }
  private blast(f: { x: number; y: number; z: number; o: number }, R: number, dmg: number, w: number) {
    const s = this.state, by = s.m[f.o]; this.log('boom', { x: round(f.x), y: round(f.y), z: round(f.z), a: f.o, b: R })
    for (const o of s.m) { if (o.st || (o !== by && s.mode !== 'ffa' && o.t === by.t)) continue; const l = hypot(o.x - f.x, o.y + 0.8 - f.y, o.z - f.z); if (l > R || !this.W.sees(f.x, f.y + 0.15, f.z, o.x, o.y + 1, o.z)) continue; const q = this.me[o.i]; if (l > 0.1) { q.vx += ((o.x - f.x) / l) * 5; q.vz += ((o.z - f.z) / l) * 5; q.vy = max(q.vy, 3.5); q.gr = false } this.damage(o, by, dmg * (1 - (l / R) * 0.72) * (o === by ? 0.5 : 1), w, false) }
  }
  private damage(o: Man, by: Man, d: number, w: number, head: boolean) {
    const q = this.me[o.i]; if (o.st || q.safe > 0 || this.state.phase !== 'play') return; o.hp -= d; q.hurt = 0; q.from = by.i; this.log('hit', { x: by.i, y: o.i, a: Math.round(d), b: head ? 1 : 0 }); this.brains[o.i]?.hurt(by); if (!this.bot(o)) this.ctx.vibrate(o.id, 40); if (o.hp <= 0) this.kill(o, by, w, head)
  }
  private kill(o: Man, by: Man, w: number, head: boolean) {
    const s = this.state, q = this.me[o.i]; o.hp = 0; o.st = 1; o.d++; o.ads = 0; o.rl = 0; q.rel = 0; q.dead = 3.5; q.vx = q.vz = 0; this.chain[o.i].n = 0; if (by !== o) { by.k++; if (this.pickable() && by.k % KILLS === 0) this.me[by.i].tix = min(3, this.me[by.i].tix + 1); const c = this.chain[by.i]; c.n = c.t > 0 ? c.n + 1 : 1; c.t = 4.5; if (s.mode === 'tdm') s.score[by.t]++; if (c.n > 1) this.log('multi', { a: by.i, b: c.n }) } else if (s.mode === 'tdm') s.score[o.t] = max(0, s.score[o.t] - 1)
    if (s.bomb?.carrier === o.i) {
      const y = this.W.floor(o.x, o.y + 0.1, o.z)
      Object.assign(s.bomb, { carrier: -1, x: o.x, y, z: o.z })
      this.log('drop', { a: o.i })
    }
    this.log('kill', { x: by.i, y: o.i, a: w, b: head ? 1 : 0 }); if (!this.bot(o)) this.ctx.vibrate(o.id, [80, 40, 120])
  }
}
