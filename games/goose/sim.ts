/**
 * Luật chơi. Nguyên tắc giữ kín: `state` (và ảnh chụp) chỉ chứa điều ai trong phòng cũng được biết.
 * Vị trí, vai, cú ra tay nằm trong biến riêng và chỉ trả qua hud(id) cho đúng người đang nhìn thấy.
 */
import { clamp, EventLog, msg, packPoints, readPoints, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Save, type Text } from '@arcade/sdk'
import { Brain } from './bot'
import { AIM_RANGE, ALARM_T, BADGES, BODY_T, CAST_T, deal, EJECT_T, HAT_LV, HATS, HUES, KILL_RANGE, levelOf, MODES, REPORT_RANGE, REVEAL_T, ri, ROLES, SEATS, SEE_DARK, SEE_DUCK, SEE_GOOSE, SPEED, USE_RANGE, type Mode, type Team } from './kit'
import { H, MAPS, mapNo, roomAt, W, type GameMap } from './maps'
import { Grid } from './world'

const { hypot, atan2, min, max, abs } = Math
const dist = (a: { x: number; y: number }, x: number, y: number) => hypot(a.x - x, a.y - y)

/** out: 0 còn (theo như cả làng biết), 1 đã được báo là gục, 2 bị đuổi. */
export interface Who { i: number; id: string; slot: number; name: string; col: string; hat: number; out: number }
/** k: kiểu lời khai, a: con được nhắc, r: phòng hoặc vai. */
export interface Claim { i: number; k: number; a: number; r: number }
export interface Meet { sub: 'alarm' | 'talk' | 'vote' | 'result'; t: number; by: number; body: number; room: string; found: number[]; claims: Claim[]; muted: number[]; voted: number[]; votes: [number, number][] | null; out: number; why: Text; no: number }
export interface Sab { k: 'den' | 'loa' | 'nguy'; t: number; hold: [number, number] }
export interface Recap { dt: number; dur: number; tr: number[][]; kills: [number, number, number, number, number][]; meets: [number, number][] }
export interface GooseGame {
  mode: Mode; map: number; phase: 'reveal' | 'play' | 'meet' | 'eject' | 'recap' | 'over'; t: number; left: number; rd: number; rds: number
  who: Who[]; prog: number; sab: Sab | null; doors: number[]; meet: Meet | null; hunter: number
  /** Cảnh báo hiểm hoạ của bản đồ (1 sắp tới, 2 đang xảy ra), vị trí xe, đếm ngược máy vò. */ haz: number; cart: number; roll: number
  /** Camera làng: chỉ chấm vô danh, trễ vài giây, theo từng phòng có gắn. */ cams: number[][]
  ev: GameEvent[]; end: { win: string; why: Text; roles: number[]; love: number[]; names: number[]; rows: [number, number, number][] } | null
  /** Chỉ có trên máy chính, không bao giờ nằm trong ảnh chụp. */ sec?: { i: number; x: number; y: number; alive: boolean; role: number }[]
  recap?: Recap
}
/** kind 0: một chỗ, 1: hai bước, 2: hai con cùng làm. */
export interface Task { kind: number; s: number; s2: number; step: number; done: boolean }
export interface Inp { mx: number; my: number; h: number; n: number; a: string; v: number; w: number; r: number }
export interface Fx { n: number; k: string; x: number; y: number; a: number; b: number; t: number }
/** Đang dùng tài riêng: phải ở gần mục tiêu tới hết giờ. b: con thật, k: bộ lông đang thấy; body: nhắm vào chỗ nằm của nạn nhân. */
export interface Cast { n: number; b: number; k: number; t: number; dur: number; body: boolean }
/** Thẻ kết quả của tài riêng, chỉ người dùng thấy. role: vai đã dùng, who: con được nhắm. */
export interface Card { n: number; role: number; who: number; good: boolean; text: Text }
/** Màn gục (hoặc vừa hạ được): how 'did' là mình vừa ra tay, còn lại là lý do mình gục. */
export interface Cut { n: number; how: 'did' | 'kill' | 'oan' | 'bomb' | 'roll' | 'love' | 'phan' | 'eject' | 'flu'; who: number }
export interface Bird {
  i: number; x: number; y: number; a: number; mv: number; role: number; team: Team; alive: boolean; inp: Inp; seen: number; first: boolean
  tasks: Task[]; doing: number; doT: number
  cd: number; ab: number; uses: number; calls: number; hidden: boolean; vent: number; shield: number; ward: number; mute: boolean; blind: number; stun: number
  bomb: { t: number; by: number } | null; as: number; asT: number; sample: number; track: number; trackT: number
  cast: Cast | null; card: Card | null; cut: Cut | null
  info: [number, Text, number][]; fx: Fx[]; kills: number; eaten: number; fixed: boolean; right: number; ghostCd: number; bet: number; claims: number; sp: number; pts: number
}
/** Cái một con nhìn thấy lúc này. k là bộ lông đang thấy (vịt hoá trang thì không phải chính nó). */
export interface Sight { birds: { k: number; x: number; y: number; a: number; mv: number; ghost: boolean; busy: boolean }[]; bodies: { v: number; x: number; y: number }[] }

export const HAUNTS = ['Đèn lồng chao', 'Lá bay xoáy', 'Gáo dừa rơi', 'Chuông gió kêu']
const NPC = ['Lúa', 'Mỡ', 'Nghé', 'Ổi', 'Khoai', 'Sen', 'Cốm', 'Đậu']

/** Không mở Tuỳ chỉnh thêm thì mọi mục trong đó trở về mặc định, kể cả khi trước đó có đổi. */
const trim = (o: Record<string, string>) => { if (o.adv !== 'off') return o; const { ducks, tasks, kcd, talk, eject, anon, cam, screen, ...rest } = o; return rest }

export class GooseSim implements GameHost<GooseGame> {
  state: GooseGame
  me: Bird[]; map: GameMap; G: Grid; brains: Brain[]
  bodies: { v: number; x: number; y: number }[] = []
  /** Cặp uyên ương. */ love: number[] = []
  private r: Rng; private ev = new EventLog(); private off = new Set<string>(); private born = new Map<number, number>()
  clock = 0; talk: number; vote: number; kcd: number; reveal: string; anon: boolean; skill: number; sabCd = 20; doorCd = 15; callCd = 20
  private doorT = 0; private roomShut = -1; private pairT = [0, 0, 0, 0]; private screech: { t: number; i: number } | null = null; private rollCd = 10; private rollBy = -1
  private camQ: { t: number; c: number[][] }[] = []; private camT = 0; private recT = 0; private rec: Recap = { dt: 0.5, dur: 0, tr: [], kills: [], meets: [] }; private fxN = 0; private played = 0; private ended = false; private overview: boolean; private cam: boolean
  private carry: Map<string, number>; private opt: Record<string, string>

  constructor(private ctx: HostCtx, private save: Save = {}) {
    const o = trim(ctx.options), P = ctx.players.slice(0, SEATS), mode = (MODES as string[]).includes(o.mode) ? (o.mode as Mode) : 'co', map = mapNo(o.map)
    this.r = rng(ctx.seed); this.map = MAPS[map]; this.G = new Grid(this.map); this.carry = readPoints(ctx.carry)
    const who: Who[] = P.map((p, i) => ({ i, id: p.id, slot: p.slot, name: p.name, col: p.color, hat: this.hatOf(p.name, p.bot), out: 0 }))
    for (let i = who.length; i < 4; i++) who.push({ i, id: '', slot: i, name: NPC[i], col: HUES[(i + 4) % 8], hat: 1 + (i % 3), out: 0 })
    const n = who.length, hunt = mode === 'dem', inf = mode === 'lay'
    this.opt = o
    let { roles, love } = deal(n, o, this.r)
    if (hunt || inf) { const bad = hunt || n < 7 ? 1 : 2; roles = shuffle(this.r, Array.from({ length: n }, (_, i) => ri(i < bad ? 'vit' : 'ngong'))); love = [] }
    this.love = love
    this.talk = mode === 'nhanh' ? 22 : clamp(Number(o.talk) || 45, 10, 180); this.vote = mode === 'nhanh' ? 16 : 30
    const two = roles.filter((r) => ROLES[r].team === 'd').length > 1
    this.kcd = clamp(Number(o.kcd) || 0, 0, 90) || (hunt ? 8 : inf ? 38 : (two ? 44 : n <= 7 ? 22 : 26) * (mode === 'nhanh' ? 0.75 : 1))
    this.reveal = ['vai', 'phe', 'an'].includes(o.eject) ? o.eject : 'vai'; this.anon = o.anon === 'on'; this.overview = o.screen === 'all' || o.screen === 'on'; this.cam = o.cam !== 'off'
    this.skill = { de: 0.25, vua: 0.55, kho: 0.85 }[o.sk] ?? 0.55
    this.me = who.map((_, i) => {
      const team = ROLES[roles[i]].team
      return { i, x: 0, y: 0, a: 0, mv: 0, role: roles[i], team, alive: true, inp: { mx: 0, my: 0, h: -1, n: 0, a: '', v: -1, w: -1, r: -1 }, seen: 0, first: true, tasks: [], doing: -1, doT: 0, cd: this.kcd * 0.6, ab: 8, uses: ROLES[roles[i]].uses ?? 99, calls: 1, hidden: false, vent: -1, shield: -1, ward: -1, mute: false, blind: 0, stun: 0, bomb: null, as: -1, asT: 0, sample: -1, track: -1, trackT: 0, cast: null, card: null, cut: null, info: [], fx: [], kills: 0, eaten: 0, fixed: false, right: 0, ghostCd: 5, bet: -1, claims: 0, sp: 0, pts: 0 } as Bird
    })
    this.state = { mode, map, phase: 'reveal', t: 0, left: hunt ? 230 : inf ? 210 : -1, rd: (this.carry.get('#') ?? 0) + 1, rds: clamp(Number(o.rds) || 1, 1, 9), who, prog: 0, sab: null, doors: [], meet: null, hunter: hunt ? this.me.findIndex((b) => b.team === 'd') : -1, haz: 0, cart: -1, roll: 0, cams: [], ev: this.ev.list, end: null }
    this.brains = who.map(() => new Brain(this, clamp(this.skill + (this.r() - 0.5) * 0.2, 0, 1), this.r))
    this.giveTasks(); this.spawn(); this.rec.tr = who.map(() => [])
    // Ai đóng vai gì thì rung như nhau, không ai đoán được qua tiếng
    for (const w of who) this.buzz(w.i, 60)
  }

  // ---- Tiến trình người chơi
  xpOf(name: string) { return this.save['x:' + name] ?? 0 }
  private hatOf(name: string, bot: boolean) { if (bot) return 1 + Math.floor(this.r() * 5); const h = this.save['h:' + name] ?? 1; return HAT_LV[h] <= levelOf(this.xpOf(name)) ? h : 1 }
  private keep(k: string, v: number) { this.save[k] = v; this.ctx.setSave(k, v) }

  bot(i: number) { const w = this.state.who[i]; return !w.id || this.off.has(w.id) || !!this.ctx.players.find((p) => p.id === w.id)?.bot }
  private log(k: string, e: Omit<GameEvent, 'i' | 'k'> = {}) { this.ev.push(k, e); this.born.set(this.ev.list[this.ev.list.length - 1].i, this.clock) }
  private buzz(i: number, v: number | number[]) { if (!this.bot(i)) this.ctx.vibrate(this.state.who[i].id, v) }
  private buzzAll(v: number | number[]) { for (const w of this.state.who) this.buzz(w.i, v) }
  /** quiet: đã có thẻ riêng lo phần hiện lên, chỉ ghi vào sổ tay. */
  tell(i: number, t: Text, quiet = false) { const q = this.me[i]; q.info.push([++this.fxN, t, quiet ? 1 : 0]); if (q.info.length > 6) q.info.shift() }
  private card(q: Bird, who: number, good: boolean, text: Text) { this.tell(q.i, text, true); q.card = { n: ++this.fxN, role: q.role, who, good, text }; this.buzz(q.i, good ? 35 : [40, 40, 40]) }
  private cut(i: number, how: Cut['how'], who = -1) { this.me[i].cut = { n: ++this.fxN, how, who } }
  /** Chỉ những con đang nhìn thấy chỗ đó mới biết chuyện vừa xảy ra. */
  private show(k: string, x: number, y: number, a = -1, b = -1, skip = -1) {
    const n = ++this.fxN
    for (const q of this.me) if (q.i !== skip && this.canSee(q, x, y)) q.fx.push({ n, k, x: round(x), y: round(y), a, b, t: 1.6 })
  }
  look(i: number) { return this.me[i].as >= 0 ? this.me[i].as : i }
  duckish(q: Bird) { return q.team === 'd' || q.role === ri('dieuhau') }
  vision(q: Bird) {
    if (!q.alive) return 99
    if (q.blind > 0) return 1.6
    if (this.state.mode === 'dem') return this.duckish(q) ? 7.4 : this.state.sab?.k === 'den' ? SEE_DARK : 4.4
    return this.duckish(q) ? SEE_DUCK : this.state.sab?.k === 'den' ? SEE_DARK : SEE_GOOSE
  }
  canSee(q: Bird, x: number, y: number) { const d = dist(q, x, y); return !q.alive || (d <= this.vision(q) && this.G.sees(q.x, q.y, x, y)) }
  private visible(q: Bird, o: Bird) {
    if (o === q || o.vent >= 0) return false
    // Cô đồng cảm được hồn ma quanh mình, xuyên cả tường
    if (!o.alive) return !q.alive || (q.role === ri('codong') && dist(q, o.x, o.y) <= this.vision(q))
    if (!q.alive) return true
    return this.canSee(q, o.x, o.y) && (!o.hidden || dist(q, o.x, o.y) < 1.3)
  }
  see(i: number): Sight {
    const q = this.me[i]
    return {
      birds: this.me.filter((o) => this.visible(q, o)).map((o) => ({ k: o.alive ? this.look(o.i) : o.i, x: o.x, y: o.y, a: o.a, mv: o.mv, ghost: !o.alive, busy: o.doing >= 0 || o.inp.h >= 0 })),
      bodies: this.bodies.filter((b) => this.canSee(q, b.x, b.y)),
    }
  }

  // ---- Việc
  private giveTasks() {
    const M = this.map, o = this.opt
    // Hai vịt thì ngỗng gục nhanh, bớt việc để còn kịp xong
    const two = this.me.filter((q) => q.team === 'd').length > 1, per = this.state.mode === 'nhanh' ? 3 : (two ? 4 : this.me.length <= 7 ? 6 : 5) + (o.tasks === 'it' ? -1 : o.tasks === 'nhieu' ? 2 : 0)
    const singles = M.spots.map((s, i) => i).filter((i) => M.spots[i].g !== 'khieng' && !M.chains.some((c) => c.includes(i)))
    // Cả phe cùng chung một việc hai người, để luôn có con làm cùng
    const pair = this.me.length >= 4 ? M.pairs[Math.floor(this.r() * M.pairs.length)] : null, chains = shuffle(this.r, [...M.chains])
    this.me.forEach((q, i) => {
      const pool = shuffle(this.r, [...singles]), ch = chains[i % chains.length]
      q.tasks = [{ kind: 1, s: ch[0], s2: ch[1], step: 0, done: false }]
      if (pair) q.tasks.push(i % 2 ? { kind: 2, s: pair[1], s2: pair[0], step: 0, done: false } : { kind: 2, s: pair[0], s2: pair[1], step: 0, done: false })
      while (q.tasks.length < per) q.tasks.push({ kind: 0, s: pool.pop()!, s2: -1, step: 0, done: false })
      shuffle(this.r, q.tasks)
    })
  }
  private progress() {
    let all = 0, done = 0
    for (const q of this.me) if (q.team === 'g') for (const t of q.tasks) { const n = t.kind === 1 ? 2 : 1; all += n; done += t.done ? n : t.step }
    return all ? done / all : 0
  }
  /** Chỗ đang phải tới của một việc. */
  at(t: Task) { return t.kind === 1 && t.step ? t.s2 : t.s }
  private finishStep(q: Bird, t: Task) {
    if (t.done) return
    if (t.kind === 1 && !t.step) t.step = 1; else t.done = true
    this.buzz(q.i, [25, 40, 25])
    if (q.team !== 'g') return
    q.pts += 0.5
    const s = this.state; if (s.mode === 'dem') s.left -= 12 / (this.me.length - 1)
    s.prog = this.progress()
    if (q.tasks.every((x) => x.done)) this.badge(q.i, 6)
    if (s.prog >= 1) this.over('g', 'Việc làng xong hết, phe ngỗng thắng!')
  }

  private spawn() {
    const [tx, ty] = this.map.table
    this.me.forEach((q, i) => {
      const a = (i / this.me.length) * 6.283
      let x = tx + Math.cos(a) * 1.8, y = ty + Math.sin(a) * 1.8
      if (this.G.hit(x, y)) { x = tx; y = ty }
      Object.assign(q, { x, y, a: a + 3.14, mv: 0, hidden: false, vent: -1, doing: -1, as: -1, asT: 0, bomb: null, blind: 0, stun: 0, cast: null, sp: q.sp + 1 })
    })
  }

  // ---- Lệnh
  setOnline(id: string, on: boolean) {
    on ? this.off.delete(id) : this.off.add(id)
    const w = this.state.who.find((q) => q.id === id); if (!w) return
    const q = this.me[w.i]; q.first = true; q.inp.mx = q.inp.my = 0; q.inp.h = -1; q.doing = -1; this.brains[w.i].reset()
  }
  input(id: string, d: any) {
    const w = this.state.who.find((q) => q.id === id)
    if (!w || !d || typeof d !== 'object' || this.off.has(id)) return
    const q = this.me[w.i], p = q.inp, ax = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), int = (v: any) => (Number.isSafeInteger(v) ? v : -1)
    p.mx = ax(d.mx); p.my = ax(d.my); p.h = int(d.h)
    if (!Number.isSafeInteger(d.n) || d.n === p.n) { q.first = false; return }
    const first = q.first; q.first = false; p.n = d.n
    // Gói đầu tiên chỉ để biết bộ đếm đang ở đâu
    if (first && d.n !== 1) return
    this.cmd(q, typeof d.a === 'string' ? d.a : '', int(d.v), int(d.w), int(d.r))
  }

  cmd(q: Bird, a: string, v = -1, w = -1, r = -1) {
    const s = this.state, i = q.i
    if (a === 'hat') { const name = s.who[i].name; if (s.phase === 'reveal' && HATS[v] && HAT_LV[v] <= levelOf(this.xpOf(name))) { s.who[i].hat = v; this.keep('h:' + name, v) } return }
    if (a === 'bet') { if (!q.alive && q.bet < 0 && v >= 0 && v < 3) q.bet = v; return }
    if (s.phase === 'meet') return this.meetCmd(q, a, v, w, r)
    if (s.phase !== 'play') return
    const M = this.map, role = ROLES[q.role]
    if (a === 'quit') { q.doing = -1; return }
    if (a === 'use') { if (q.stun > 0 || q.vent >= 0) return; const p = M.spots[v]; if (p && p.g !== 'khieng' && dist(q, p.x, p.y) <= USE_RANGE && q.tasks.some((t) => !t.done && this.at(t) === v)) { q.doing = v; q.doT = 0; q.hidden = false } return }
    if (a === 'done') {
      if (q.doing !== v || q.doT < 1) return
      q.doing = -1
      if (v === 100 || v === 101) return this.fix(q, v === 100 ? 'den' : 'loa')
      const t = q.tasks.find((t) => !t.done && t.kind !== 2 && this.at(t) === v); if (t) this.finishStep(q, t)
      return
    }
    if (a === 'fix') { const k = s.sab?.k, p = k === 'den' ? M.lights : k === 'loa' ? M.comms : null; if (p && q.alive && q.vent < 0 && dist(q, p[0], p[1]) <= USE_RANGE) { q.doing = k === 'den' ? 100 : 101; q.doT = 0 } return }
    if (a === 'haunt') { /* Chưa ai biết có con gục thì hồn ma chưa được nghịch, kẻo TV lộ tin */ if (!q.alive && s.who[i].out && q.ghostCd <= 0) { q.ghostCd = 20; q.pts += 0.2; this.log('haunt', { a: Math.floor(this.r() * M.rooms.length), b: Math.floor(this.r() * HAUNTS.length) }) } return }
    if (a === 'sab') return this.sabotage(q, v, w)
    if (!q.alive) return
    if (a === 'report') { const b = q.vent >= 0 ? undefined : this.bodies.find((b) => dist(q, b.x, b.y) <= REPORT_RANGE && this.canSee(q, b.x, b.y)); if (b) this.meeting(i, b) ; return }
    if (a === 'call') { if (s.mode !== 'dem' && q.calls > 0 && this.callCd <= 0 && s.sab?.k !== 'nguy' && dist(q, ...M.table) <= 2.4) { q.calls--; this.meeting(i, null) } return }
    if (q.stun > 0) return
    if (a === 'vent') return this.vent(q, v)
    if (q.vent >= 0) return
    if (a === 'hide') { const p = M.hides.find((h) => dist(q, h[0], h[1]) <= 1.1); if (q.hidden) q.hidden = false; else if (p && !this.me.some((o) => o !== q && o.alive && o.hidden && dist(o, p[0], p[1]) < 0.5)) { q.x = p[0]; q.y = p[1]; q.hidden = true; q.doing = -1; this.show('hide', p[0], p[1], this.look(i), -1, i) } return }
    if (a === 'lever') { if (M.lever && this.rollCd <= 0 && !s.roll && dist(q, ...M.lever) <= USE_RANGE) { s.roll = 3.5; this.rollBy = i; this.show('lever', M.lever[0], M.lever[1], this.look(i), -1, i); this.log('roll') } return }
    if (a === 'pass') { if (!q.bomb) return; const o = this.near(q, v, (o) => !o.bomb); if (o) { o.bomb = q.bomb; q.bomb = null } return }
    if (a === 'kill') return this.strike(q, v)
    if (a === 'abil') return this.ability(q, v)
  }
  /** Con đang đứng gần và đang nhìn thấy, khớp bộ lông được chọn (k < 0: con gần nhất). */
  private near(q: Bird, k: number, ok: (o: Bird) => boolean = () => true, range = KILL_RANGE) {
    let best: Bird | null = null, bd = range
    for (const o of this.me) if (o.alive && this.visible(q, o) && (k < 0 || this.look(o.i) === k) && ok(o)) { const d = dist(q, o.x, o.y); if (d <= bd && this.G.sees(q.x, q.y, o.x, o.y)) { best = o; bd = d } }
    return best
  }
  canKill(q: Bird) { return !!ROLES[q.role].kill }
  mate(q: Bird, o: Bird) { return q.team === 'd' && o.team === 'd' }
  private strike(q: Bird, k: number) {
    if (!this.canKill(q) || q.cd > 0) return
    let o = this.near(q, k, (o) => !this.mate(q, o))
    if (!o) return
    const s = this.state, i = q.i
    if (o.shield >= 0) { q.cd = 8; this.tell(i, 'Cú ra tay bị lá thuốc chặn mất!'); this.buzz(i, [60, 60, 60]); this.tell(o.shield, msg('Lá thuốc vừa đỡ một cú cho {0}', s.who[o.i].name)); o.shield = -1; return }
    const guard = this.me.find((g) => g.alive && g !== o && g !== q && g.ward === o!.i && ROLES[g.role].id === 'hove' && dist(g, o!.x, o!.y) < 4.2)
    if (guard) { this.tell(o.i, msg('{0} vừa lãnh đòn thay bạn', s.who[guard.i].name)); o = guard }
    q.cd = this.kcd; q.kills++; q.pts += 1; if (q.kills >= 3) this.badge(i, 9)
    q.doing = -1; q.hidden = false; q.cast = null; this.buzz(i, 45)
    this.cut(i, 'did', this.look(o.i))
    if (s.mode === 'lay') {
      o.role = ri('vit'); o.team = 'd'; o.stun = 5; o.doing = -1; o.cd = this.kcd * 0.8; o.cast = null; this.cut(o.i, 'flu', this.look(i)); this.buzz(o.i, [90, 60, 90, 60, 200]); this.tell(o.i, 'Bạn đã nhiễm cúm vịt! Giờ bạn đứng về phe vịt', true)
      // Không tính lại thanh việc ngay: nó mà tụt/nhảy là cả làng biết vừa có con nhiễm
      this.show('kill', o.x, o.y, this.look(i), o.i); this.check(); return
    }
    const wrong = ROLES[q.role].id === 'tuandinh' && o.team === 'g'
    if (!this.G.hit(o.x, o.y)) { q.x = o.x; q.y = o.y }
    this.die(o, i, 'kill')
    if (wrong && q.alive) { this.tell(i, 'Bạn hạ nhầm ngỗng nhà, lương tâm quật ngã bạn'); this.die(q, -1, 'oan') }
  }
  private ability(q: Bird, k: number) {
    const s = this.state, role = ROLES[q.role], i = q.i
    if (q.ab > 0 || q.uses <= 0 || q.cast) return
    if (role.id === 'thoong') { if (s.sab) { const f = s.sab.k; this.spent(q); this.fix(q, f) } return }
    if (role.id === 'donxac' || role.id === 'cuvo') { const b = this.bodyNear(q); if (b) q.cast = { n: ++this.fxN, b: b.v, k: b.v, t: BODY_T, dur: BODY_T, body: true }; return }
    if (role.id === 'hoatrang' && q.sample >= 0 && k < 0) { q.as = q.sample; q.asT = 18; q.sample = -1; this.spent(q); this.show('morph', q.x, q.y, -1, -1, i); this.card(q, q.as, true, msg('Bạn đang giả làm {0} trong mười tám giây', s.who[q.as].name)); return }
    if (!role.aim) return
    const o = this.near(q, k, (o) => !(q.team === 'd' && o.team === 'd'), AIM_RANGE); if (!o) return
    q.cast = { n: ++this.fxN, b: o.i, k: this.look(o.i), t: CAST_T, dur: CAST_T, body: false }
  }
  private spent(q: Bird, cd = ROLES[q.role].cd ?? 10) { q.ab = cd; if (ROLES[q.role].uses) q.uses-- }
  private bodyNear(q: Bird) { return this.bodies.find((b) => dist(q, b.x, b.y) <= KILL_RANGE + 0.3 && this.canSee(q, b.x, b.y)) }
  private casting(q: Bird, dt: number) {
    const c = q.cast; if (!c) return
    const o = this.me[c.b], busy = q.stun > 0 || q.vent >= 0 || q.doing >= 0 || q.hidden
    const ok = c.body ? this.bodies.some((b) => b.v === c.b && dist(q, b.x, b.y) <= KILL_RANGE + 0.9) : o.alive && this.visible(q, o) && this.look(o.i) === c.k && dist(q, o.x, o.y) <= AIM_RANGE + 0.9
    if (busy || !ok) { q.cast = null; q.ab = 1; this.tell(q.i, c.body ? 'Đang làm dở thì bạn đi mất, thử lại nhé' : msg('{0} đi xa mất rồi, bám theo rồi thử lại', this.state.who[c.k].name)); return }
    if ((c.t -= dt) > 0) return
    q.cast = null; this.cast(q, o)
  }
  private cast(q: Bird, o: Bird) {
    const s = this.state, role = ROLES[q.role], i = q.i, k = this.look(o.i), name = s.who[k].name, say = (good: boolean, t: Text) => this.card(q, k, good, t)
    if (role.id === 'donxac' || role.id === 'cuvo') {
      const b = this.bodies.find((b) => b.v === o.i)!
      this.bodies = this.bodies.filter((x) => x !== b); this.spent(q); this.show('eat', b.x, b.y, this.look(i), b.v, i)
      if (role.id === 'donxac') return this.card(q, b.v, true, msg('Đã giấu {0}, không ai báo được nữa', s.who[b.v].name))
      q.eaten++; const need = this.me.length >= 7 ? 3 : 2; this.card(q, b.v, true, msg('Đã tha về tổ {0}/{1}', q.eaten, need)); if (q.eaten >= need) this.over('n', msg('{0} là Cú Vọ, tha đủ mồi về tổ và thắng!', s.who[i].name), [i])
      return
    }
    if (role.id === 'phaotep' && o.bomb) return this.tell(i, msg('{0} có pháo trong túi rồi', name))
    this.spent(q, role.id === 'hoatrang' ? 2 : undefined)
    switch (role.id) {
      case 'thamtu': say(!o.kills, o.kills ? msg('{0} có mùi máu gà: đã từng ra tay!', name) : msg('{0} sạch sẽ, chưa ra tay lần nào', name)); break
      case 'thaylang': for (const x of this.me) if (x.shield === i) x.shield = -1; o.shield = i; say(true, msg('Đã đắp lá cho {0}', name)); break
      case 'hove': q.ward = o.i; say(true, msg('Đang canh cho {0}', name)); break
      case 'landau': q.track = o.i; q.trackT = 20; say(true, msg('Đang lần dấu {0}', name)); break
      case 'khoamo': o.mute = true; say(true, msg('{0} sẽ câm ở buổi họp tới', name)); break
      case 'hoatrang': q.sample = k; say(true, msg('Đã lấy lông của {0}, bấm lần nữa để hoá trang', name)); break
      case 'phaotep': o.bomb = { t: 14, by: i }; this.buzz(o.i, [80, 60, 80]); say(true, msg('Đã nhét pháo vào túi {0}', name)); break
      case 'namvung': say(true, msg('{0} là {1}', name, msg(ROLES[o.role].name))); break
      case 'tatden': o.blind = 10; this.buzz(o.i, 120); say(true, msg('{0} đang mù bùn', name)); break
    }
  }
  private vent(q: Bird, v: number) {
    const M = this.map, ok = q.team === 'd' && this.state.mode !== 'dem' || ROLES[q.role].id === 'thoong'
    if (!ok) return
    if (q.vent < 0) {
      const k = M.vents.findIndex((p) => dist(q, p.x, p.y) <= 1.1); if (k < 0) return
      this.show('vent', M.vents[k].x, M.vents[k].y, this.look(q.i), -1, q.i)
      q.vent = k; q.doing = -1; q.hidden = false; q.x = M.vents[k].x; q.y = M.vents[k].y
    } else if (v < 0) { q.vent = -1; this.show('vent', q.x, q.y, this.look(q.i), -1, q.i) } else if (M.vents[v]?.g === M.vents[q.vent].g) { q.vent = v; q.x = M.vents[v].x; q.y = M.vents[v].y; q.sp++ }
  }
  private sabotage(q: Bird, v: number, w: number) {
    const s = this.state
    if (q.team !== 'd' || s.mode === 'lay' || (s.mode === 'dem' && v !== 0)) return
    if (v === 3) {
      const d = this.map.doors.filter((d) => d.room === w); if (!d.length || this.doorCd > 0) return
      this.roomShut = w; this.doorT = 9; this.doorCd = 24; s.doors = this.map.doors.map((_, k) => k).filter((k) => this.map.doors[k].room === w); this.shut(); this.log('doors', { a: w }); return
    }
    const k = (['den', 'loa', 'nguy'] as const)[v]; if (!k || s.sab || this.sabCd > 0) return
    s.sab = { k, t: k === 'nguy' ? this.map.crisisT : -1, hold: [0, 0] }; this.log('sab', { a: v }); this.buzzAll([70, 50, 70])
  }
  /** Đóng cửa thì đẩy con đang đứng giữa khung ra ngoài, không để kẹt trong tường. */
  private shut() {
    this.G.shut = new Set(this.state.doors.flatMap((d) => this.map.doors[d].cells))
    for (const q of this.me) if (q.alive && this.G.hit(q.x, q.y)) for (let r = 0.3; r < 2.5; r += 0.2) { const a = Array.from({ length: 12 }, (_, i) => i * 0.524).find((a) => !this.G.hit(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r)); if (a !== undefined) { q.x += Math.cos(a) * r; q.y += Math.sin(a) * r; q.sp++; break } }
  }
  private fix(q: Bird, k: 'den' | 'loa' | 'nguy') {
    const s = this.state; if (s.sab?.k !== k) return
    s.sab = null; this.sabCd = 28; q.fixed = true; q.pts += 1; this.badge(q.i, 7); this.log('fixed')
    for (const o of this.me) if (o.doing >= 100) o.doing = -1
  }

  private die(o: Bird, by: number, how: 'kill' | 'oan' | 'bomb' | 'roll' | 'love' | 'phan' | 'eject') {
    if (!o.alive) return
    const s = this.state, i = o.i
    o.alive = false; o.doing = -1; o.hidden = false; o.vent = -1; o.as = -1; o.bomb = null; o.shield = -1; o.cast = null
    this.cut(i, how, how === 'kill' && by >= 0 ? this.look(by) : -1); if (how !== 'eject') this.buzz(i, [180, 70, 120, 70, 260])
    this.rec.kills.push([round(this.played, 10), round(o.x, 10), round(o.y, 10), by, i])
    const quiet = how === 'eject' || how === 'phan'
    if (!quiet) {
      if (s.phase === 'play' && s.mode !== 'dem') this.bodies.push({ v: i, x: round(o.x), y: round(o.y) })
      this.show('kill', o.x, o.y, by >= 0 && how === 'kill' ? this.look(by) : -1, i, i)
      this.tell(i, how === 'kill' && by >= 0 ? msg('Bạn bị {0} hạ!', s.who[this.look(by)].name) : how === 'bomb' ? 'Pháo tép nổ ngay trong túi bạn!' : how === 'roll' ? 'Bạn bị cuốn vào máy vò chè!' : how === 'love' ? 'Người thương gục, bạn cũng gục theo' : 'Bạn đã gục', true)
      if (ROLES[o.role].id === 'yen' && how === 'kill') this.screech = { t: 4, i }
    }
    // Chế độ săn đêm và phiếu đuổi thì cả làng biết ngay
    if (s.mode === 'dem') { s.who[i].out = 1; this.log('fallen', { a: i }) }
    if (this.love.includes(i)) { const p = this.me[this.love[0] === i ? this.love[1] : this.love[0]]; if (p.alive) { this.die(p, -1, 'love'); if (quiet) s.who[p.i].out = 1 } }
    s.prog = this.progress()
    if (how !== 'eject') this.check()
  }

  private check() {
    const s = this.state; if (s.phase === 'recap' || s.phase === 'over') return
    const alive = this.me.filter((q) => q.alive), ducks = alive.filter((q) => q.team === 'd').length, hawk = alive.find((q) => ROLES[q.role].id === 'dieuhau'), others = alive.length - ducks
    if (this.love.length && alive.length <= 3 && this.love.every((i) => this.me[i].alive)) return this.over('n', 'Đôi uyên ương sống sót tới cuối và thắng!', [...this.love])
    if (hawk && alive.length <= 2) return this.over('n', msg('{0} là Diều Hâu, sống sót cuối cùng và thắng!', s.who[hawk.i].name), [hawk.i])
    if (!ducks && !hawk) return this.over('g', 'Vịt gian bị dọn sạch, phe ngỗng thắng!')
    if (s.mode === 'lay' || s.mode === 'dem') { if (!others) this.over('d', 'Không còn con ngỗng nào, phe vịt thắng!') } else if (!hawk && ducks >= others) this.over('d', 'Vịt đã đông bằng ngỗng, phe vịt thắng!')
  }

  // ---- Họp
  private meeting(by: number, body: { v: number; x: number; y: number } | null) {
    const s = this.state, M = this.map
    const found = this.me.filter((q) => !q.alive && !s.who[q.i].out).map((q) => q.i)
    for (const i of found) s.who[i].out = 1
    const room = body ? M.rooms[roomAt(M, body.x, body.y)]?.name ?? 'Lối đi' : ''
    s.meet = { sub: 'alarm', t: ALARM_T, by, body: body?.v ?? -1, room, found, claims: [], muted: this.me.filter((q) => q.alive && q.mute).map((q) => q.i), voted: [], votes: null, out: -1, why: '', no: (s.meet?.no ?? this.rec.meets.length) + 1 }
    s.phase = 'meet'; s.t = 0; s.sab = null; s.roll = 0; s.doors = []; this.G.shut.clear(); this.screech = null; this.bodies = []; this.votesBy.clear()
    this.spawn()
    const dead = this.me.filter((q) => !q.alive)
    for (const q of this.me) { q.claims = 0; q.fx = []; q.inp.h = -1; if (q.alive && ROLES[q.role].id === 'codong' && dead.length) { const d = dead[Math.floor(this.r() * dead.length)]; this.tell(q.i, msg('Hồn {0} mách: lúc sống tôi là {1}', s.who[d.i].name, msg(ROLES[d.role].name))) } }
    for (const b of this.brains) b.meet()
    this.log(body ? 'report' : 'call', { a: by }); this.buzzAll([120, 80, 120])
  }
  private votesBy = new Map<number, number>()
  private meetCmd(q: Bird, a: string, v: number, w: number, r: number) {
    const s = this.state, m = s.meet!, i = q.i
    if (!q.alive || m.sub === 'result' || m.sub === 'alarm') return
    if (a === 'claim') {
      if (q.mute || q.claims >= 4 || v < 0 || v > 6) return
      if ((v >= 1 && v <= 4 && !s.who[w]) || ((v === 0 || v === 1) && !this.map.rooms[r]) || (v === 5 && !ROLES[r])) return
      q.claims++; m.claims.push({ i, k: v, a: v >= 1 && v <= 4 ? w : -1, r: v === 0 || v === 1 || v === 5 ? r : -1 }); if (m.claims.length > 40) m.claims.shift()
      for (const b of this.brains) b.hear(m.claims[m.claims.length - 1])
      this.log('claim', { a: i })
    } else if (a === 'vote') {
      if (m.sub !== 'vote' || this.votesBy.has(i) || (v >= 0 && (!this.me[v]?.alive))) return
      this.votesBy.set(i, v < 0 ? -1 : v); m.voted.push(i); this.log('vote', { a: i })
      for (const o of this.me) if (o.alive && ROLES[o.role].id === 'namvung' && o !== q) this.tell(o.i, v < 0 ? msg('{0} bỏ phiếu trắng', s.who[i].name) : msg('{0} bầu đuổi {1}', s.who[i].name, s.who[v].name))
      if (this.me.every((o) => !o.alive || this.votesBy.has(o.i))) this.tally()
    } else if (a === 'phan') {
      const o = this.me[v]
      if (ROLES[q.role].id !== 'phanbua' || q.uses <= 0 || !o?.alive || o === q || o.team === 'd' || !ROLES[w] || w === ri('ngong')) return
      q.uses--
      const hit = o.role === w || (w === ri('uyen') && this.love.includes(o.i)), t = hit ? o : q
      this.die(t, hit ? i : -1, 'phan'); s.who[t.i].out = 1; if (hit) { q.kills++; q.pts += 1 }
      m.found.push(t.i); this.votesBy.delete(t.i); m.voted = m.voted.filter((x) => x !== t.i)
      this.log('phan', { a: t.i })
      this.check()
    }
  }
  private tally() {
    const s = this.state, m = s.meet!, count = new Map<number, number>()
    for (const [i, v] of this.votesBy) if (this.me[i].alive) count.set(v, (count.get(v) ?? 0) + (ROLES[this.me[i].role].id === 'truong' ? 2 : 1))
    const top = [...count].sort((a, b) => b[1] - a[1])
    const out = top.length && top[0][0] >= 0 && (top.length < 2 || top[0][1] > top[1][1]) && this.me[top[0][0]].alive ? top[0][0] : -1
    m.sub = 'result'; m.t = 6; m.out = out
    m.votes = [...this.votesBy].map(([i, v]) => [this.anon ? -1 : i, v] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
    if (out >= 0) for (const [i, v] of this.votesBy) if (v === out && this.me[out].team === 'd' && this.me[i].team === 'g') { this.me[i].pts += 1; if (++this.me[i].right === 2) this.badge(i, 5) }
    const name = out >= 0 ? s.who[out].name : ''
    m.why = out < 0 ? (top.length > 1 && top[0][1] === top[1][1] && top[0][0] >= 0 ? 'Hoà phiếu, không ai bị đuổi' : 'Cả làng bỏ qua, không ai bị đuổi')
      : this.reveal === 'vai' ? msg('{0} bị đuổi khỏi làng. Vai thật: {1}', name, msg(ROLES[this.me[out].role].name))
        : this.reveal === 'phe' ? msg(this.me[out].team === 'g' ? '{0} bị đuổi khỏi làng. Đó là ngỗng ngay' : this.me[out].team === 'd' ? '{0} bị đuổi khỏi làng. Đó là vịt gian' : '{0} bị đuổi khỏi làng. Đó thuộc phe lẻ', name)
          : msg('{0} bị đuổi khỏi làng', name)
    this.rec.meets.push([round(this.played, 10), out])
  }
  private eject() {
    const s = this.state, out = s.meet!.out
    if (out >= 0) {
      const o = this.me[out]; s.who[out].out = 2
      this.die(o, -1, 'eject')
      if (ROLES[o.role].id === 'nganngo') return this.over('n', msg('{0} là Ngan Ngơ, bị đuổi đúng ý và thắng!', s.who[out].name), [out])
      this.check()
      if ((s.phase as string) === 'recap') return
    }
    this.resume()
  }
  private resume() {
    const s = this.state
    s.phase = 'play'; s.t = 0; this.callCd = 18; this.sabCd = max(this.sabCd, 15); this.doorCd = max(this.doorCd, 12); this.roomShut = -1; this.bodies = []
    for (const q of this.me) { q.cd = this.kcd * 0.65; q.ab = min(q.ab, 10); q.mute = false; q.shield = -1; q.doing = -1 }
    this.spawn(); this.log('resume')
  }

  // ---- Vòng lặp
  step(dt: number) {
    const s = this.state; s.t += dt; this.clock += dt
    if (s.phase === 'over') return
    if (s.phase === 'recap') { if (s.t > clamp(this.rec.dur / 12, 9, 18)) this.finish(); return }
    if (s.phase === 'reveal') { if (s.t >= REVEAL_T) { s.phase = 'play'; s.t = 0 } return }
    this.played += dt
    if (s.phase === 'meet') {
      const m = s.meet!; m.t -= dt
      for (const q of this.me) { if (q.alive && this.bot(q.i)) this.brains[q.i].talk(q, dt); if ((s.phase as string) !== 'meet') return }
      if (m.t <= 0) { if (m.sub === 'alarm') { m.sub = 'talk'; m.t = this.talk } else if (m.sub === 'talk') { m.sub = 'vote'; m.t = this.vote; this.log('ballot'); this.buzzAll(60) } else if (m.sub === 'vote') this.tally(); else if (m.out >= 0) { s.phase = 'eject'; s.t = 0 } else this.resume() }
      return
    }
    if (s.phase === 'eject') { if (s.t >= EJECT_T) this.eject(); return }
    this.sabCd -= dt; this.doorCd -= dt; this.callCd -= dt; this.rollCd -= dt
    if (s.left >= 0) { s.left -= dt; if (s.left <= 0) { s.left = 0; return this.over('g', 'Trời sáng rồi, phe ngỗng sống sót và thắng!') } }
    if (s.doors.length && (this.doorT -= dt) <= 0) { s.doors = []; this.G.shut.clear(); this.roomShut = -1 }
    if (s.sab?.k === 'nguy') {
      s.sab.t -= dt
      const held = [0, 1].map((k) => this.me.find((q) => q.alive && q.inp.h === 100 + k && dist(q, ...this.map.crisis[k]) <= USE_RANGE))
      s.sab.hold = [held[0] ? 1 : 0, held[1] ? 1 : 0]
      if (held[0] && held[1]) { held[1].pts += 1; this.badge(held[1].i, 7); this.fix(held[0], 'nguy') } else if (s.sab.t <= 0) return this.over('d', 'Không ai kịp cứu, phe vịt thắng!')
    }
    for (const q of this.me) { if (this.bot(q.i)) this.brains[q.i].play(q, dt); if (s.phase !== 'play') return; this.move(q, dt); if (s.phase !== 'play') return }
    this.pairs(dt); this.hazards(dt)
    if (this.screech && (this.screech.t -= dt) <= 0) { const b = this.bodies.find((b) => b.v === this.screech!.i), i = this.screech.i; this.screech = null; if (b) { this.log('screech'); this.meeting(i, b); return } }
    if ((this.recT -= dt) <= 0) { this.recT += this.rec.dt; for (const q of this.me) this.rec.tr[q.i].push(q.alive ? round(q.x, 10) : -1, q.alive ? round(q.y, 10) : -1) }
    if ((this.camT -= dt) <= 0) { this.camT += 1; this.cameras() }
    if (this.overview) s.sec = this.me.map((q) => ({ i: q.i, x: round(q.x), y: round(q.y), alive: q.alive, role: q.role }))
  }
  speed(q: Bird) { const s = this.state; return SPEED * (!q.alive ? 1.25 : s.mode === 'nhanh' ? 1.12 : s.mode === 'dem' && this.duckish(q) ? 1.14 : 1) }
  private move(q: Bird, dt: number) {
    const p = q.inp
    q.cd -= dt; q.ab -= dt; q.blind -= dt; q.stun -= dt; q.ghostCd -= dt
    if (q.asT > 0 && (q.asT -= dt) <= 0) q.as = -1
    if (q.trackT > 0 && (q.trackT -= dt) <= 0) q.track = -1
    for (const f of q.fx) f.t -= dt
    if (q.fx.length) q.fx = q.fx.filter((f) => f.t > 0)
    if (q.alive && q.bomb) {
      // Pháo chỉ đếm ngược ngoài giờ họp
      q.bomb.t -= dt; if (q.bomb.t <= 0) { const by = q.bomb.by; this.show('boom', q.x, q.y, -1, q.i); this.me[by].kills++; this.me[by].pts += 1; this.die(q, by, 'bomb'); return }
    }
    this.casting(q, dt); if (this.state.phase !== 'play') return
    const want = hypot(p.mx, p.my) > 0.2
    if (q.doing >= 0) { q.doT += dt; if (want) q.doing = -1 }
    q.mv = 0
    if (q.stun > 0 || q.vent >= 0 || q.doing >= 0 || !want) return
    q.hidden = false; q.a = atan2(p.my, p.mx)
    if (!q.alive) { q.x = clamp(q.x + p.mx * this.speed(q) * dt, 1, W - 1); q.y = clamp(q.y + p.my * this.speed(q) * dt, 1, H - 1); q.mv = 1; return }
    q.mv = this.G.walk(q, p.mx, p.my, this.speed(q), dt) / SPEED
  }
  private pairs(dt: number) {
    this.map.pairs.forEach((pr, k) => {
      const at = pr.map((s) => this.me.find((q) => q.inp.h === s && q.vent < 0 && dist(q, this.map.spots[s].x, this.map.spots[s].y) <= USE_RANGE))
      if (!at[0] || !at[1] || at[0] === at[1]) { this.pairT[k] = 0; return }
      if ((this.pairT[k] += dt) < 2.5) return
      this.pairT[k] = 0
      at.forEach((q) => { const t = q!.tasks.find((t) => !t.done && t.kind === 2 && pr.includes(t.s)); if (t) this.finishStep(q!, t); q!.inp.h = -1 })
    })
  }
  private hazards(dt: number) {
    const s = this.state, M = this.map, stun = (q: Bird, t: number) => { if (q.stun <= 0) { q.stun = t; q.doing = -1; q.hidden = false; this.show('splash', q.x, q.y) } }
    s.haz = 0
    if (M.waves) {
      const c = this.played % 28; s.haz = c > 24 ? 2 : c > 20.5 ? 1 : 0
      if (s.haz === 2) for (const q of this.me) if (q.alive && q.vent < 0 && M.waves.some(([x, y, w, h]) => q.x >= x && q.x < x + w && q.y >= y && q.y < y + h)) stun(q, 1.6)
    }
    if (M.cartY !== undefined) {
      const c = this.played % 34, y = M.cartY + 0.5
      s.cart = c > 28 ? round(1 + (c - 28) * 9) : -1
      s.haz = c > 24.5 && c <= 28 ? 1 : s.cart >= 0 ? 2 : 0
      if (s.cart >= 0) for (const q of this.me) if (q.alive && q.vent < 0 && abs(q.y - y) < 1.1 && abs(q.x - s.cart) < 0.8) { const up = q.y < y ? -1 : 1; if (!this.G.hit(q.x, q.y + up)) q.y += up; q.sp++; stun(q, 2.2) }
    }
    if (M.belt) { const [x, y, w, h] = M.belt; for (const q of this.me) if (q.alive && q.vent < 0 && q.x >= x && q.x < x + w && q.y >= y && q.y < y + h) this.G.walk(q, 1, 0, 1.2, dt) }
    if (M.roller && s.roll > 0) {
      s.haz = 1
      if ((s.roll -= dt) <= 0) {
        s.roll = 0; this.rollCd = 45; this.log('crush'); const [x, y, w, h] = M.roller, by = this.rollBy
        for (const q of this.me) if (q.alive && q.vent < 0 && q.x >= x && q.x < x + w && q.y >= y && q.y < y + h) { if (by >= 0 && by !== q.i) { this.me[by].kills++; this.me[by].pts += 1 } this.die(q, by, 'roll'); if (s.phase !== 'play') return }
      }
    }
  }
  private cameras() {
    const s = this.state, M = this.map
    if (!this.cam || s.mode === 'dem') return
    // Chỉ chấm vô danh, làm tròn nửa ô và xếp theo toạ độ để không lần được con nào
    const now = M.cams.map((c) => this.me.filter((q) => q.alive && q.vent < 0 && !q.hidden && roomAt(M, q.x, q.y) === c).map((q) => [Math.round(q.x * 2) / 2, Math.round(q.y * 2) / 2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).flat())
    this.camQ.push({ t: this.played, c: now })
    while (this.camQ.length > 1 && this.played - this.camQ[1].t >= 6) this.camQ.shift()
    s.cams = s.sab?.k === 'den' || s.sab?.k === 'loa' || this.played - this.camQ[0].t < 6 ? [] : this.camQ[0].c
  }

  private badge(i: number, b: number) {
    if (this.bot(i)) return
    const name = this.state.who[i].name, have = this.save['b:' + name] ?? 0
    if (have & (1 << b)) return
    this.keep('b:' + name, have | (1 << b)); this.tell(i, msg('Huy hiệu mới: {0}', msg(BADGES[b][0])))
  }

  private over(win: string, why: Text, names: number[] = []) {
    const s = this.state; if (s.phase === 'recap' || s.phase === 'over') return
    const team = (q: Bird) => win !== 'n' && q.team === win
    // Phe lẻ chỉ những con được nêu tên mới thắng; đôi uyên ương còn sống cùng hưởng chiến thắng
    const champs = win === 'n' ? names : this.me.filter(team).map((q) => q.i)
    if (win !== 'n' && this.love.length && this.love.every((i) => this.me[i].alive)) for (const i of this.love) if (!champs.includes(i)) champs.push(i)
    for (const q of this.me) {
      const i = q.i, won = champs.includes(i), betWon = q.bet >= 0 && 'gdn'[q.bet] === win
      if (won) q.pts += q.team === 'g' ? 3 : 4
      if (betWon) q.pts += 2
      if (this.bot(i)) continue
      const name = s.who[i].name, gain = 6 + Math.round(q.pts * 2)
      this.keep('x:' + name, this.xpOf(name) + gain)
      this.badge(i, 0); if (won && q.team === 'g') this.badge(i, 1); if (won && q.team === 'd') this.badge(i, 2); if (won && ROLES[q.role].id === 'nganngo') this.badge(i, 3); if (won && q.team === 'n') this.badge(i, 4); if (q.alive) this.badge(i, 8)
    }
    const rows = s.who.map((w) => [w.i, Math.round(this.me[w.i].pts * 2) / 2, (this.carry.get(w.id || '~' + w.i) ?? 0) + Math.round(this.me[w.i].pts * 2) / 2] as [number, number, number]).sort((a, b) => b[2] - a[2] || a[0] - b[0])
    s.end = { win, why, roles: this.me.map((q) => q.role), love: [...this.love], names: champs, rows }
    this.rec.dur = this.played; s.recap = this.rec; s.sec = undefined; s.sab = null; s.meet = null; s.doors = []; this.G.shut.clear(); s.roll = 0; s.phase = 'recap'; s.t = 0
    this.log('win'); this.buzzAll([100, 60, 100, 60, 200])
  }
  private finish() {
    if (this.ended) return
    this.ended = true
    const s = this.state, e = s.end!, last = s.rd >= s.rds, humans = e.rows.filter(([i]) => s.who[i].id)
    s.phase = 'over'
    const carry = new Map(e.rows.map(([i, , sum]) => [s.who[i].id || '~' + i, sum])); carry.set('#', s.rd)
    this.ctx.end({
      title: last && s.rds > 1 ? msg('{0} vô địch làng sau {1} ván!', s.who[e.rows[0][0]].name, s.rds) : e.why,
      rows: humans.map(([i, now, sum]) => ({ id: s.who[i].id, name: s.who[i].name, color: s.who[i].col, rank: 1 + humans.findIndex((r) => r[2] === sum), detail: msg(s.rds > 1 ? '{0}: {1} điểm, cả giải {2}' : '{0}: {1} điểm', msg(ROLES[this.me[i].role].name), now, sum) })),
      ...(!last && { next: {}, nextText: 'Ván tiếp theo', carry: packPoints(carry) }),
    })
  }

  // ---- Gửi đi
  snapshot(): GooseGame {
    const { sec: _, recap: __, ...s } = this.state
    return { ...s, t: round(s.t), left: round(s.left, 10), prog: s.sab?.k === 'loa' ? -1 : round(s.prog, 1000), roll: round(s.roll, 10), sab: s.sab && { ...s.sab, t: round(s.sab.t, 10) }, meet: s.meet && { ...s.meet, t: round(s.meet.t, 10) }, ev: s.ev.filter((e) => this.clock - (this.born.get(e.i) ?? 0) < 0.6) }
  }

  /** Mọi thứ riêng của một người: chỗ đứng, cái đang thấy, việc, nút bấm được. */
  hud(id: string) {
    const s = this.state, w = s.who.find((q) => q.id === id); if (!w) return null
    const q = this.me[w.i], i = q.i, M = this.map, role = ROLES[q.role], play = s.phase === 'play'
    const out: any = { ph: s.phase, i, role: q.role, alive: q.alive, love: this.love.includes(i) ? this.love[this.love[0] === i ? 1 : 0] : -1, info: q.info, sp: q.sp, lv: levelOf(this.xpOf(w.name)), xp: this.xpOf(w.name), badges: this.save['b:' + w.name] ?? 0, hat: w.hat, w: s.who.map((w) => [w.out, w.hat]) }
    if (q.card) out.card = q.card
    if (q.cut) out.cut = q.cut
    if (q.team === 'd' && s.mode !== 'lay') out.mates = this.me.filter((o) => o.team === 'd' && o !== q).map((o) => o.i)
    if (s.phase === 'meet' || s.phase === 'eject') { const m = s.meet!; out.meet = { sub: m.sub, t: Math.max(0, Math.ceil(m.t)), by: m.by, body: m.body, room: m.room, found: m.found, said: m.claims, muted: m.muted, in: m.voted, votes: m.votes, out: m.out, no: m.no, why: m.why, mute: q.mute, claims: 4 - q.claims, voted: this.votesBy.has(i) ? this.votesBy.get(i) : null, uses: role.id === 'phanbua' ? q.uses : 0 }; return out }
    if (s.end) { out.end = { win: s.end.names.includes(i), side: s.end.win, names: s.end.names, roles: s.end.roles, why: s.end.why, pts: Math.round(q.pts * 2) / 2 }; return out }
    if (!play) return out
    // Điều cả làng đều biết: thanh việc, vụ phá hoại, đồng hồ
    out.prog = s.sab?.k === 'loa' ? -1 : round(s.prog); out.left = s.left >= 0 ? Math.ceil(s.left) : -1; out.haz = s.haz
    if (s.sab) out.sb = [s.sab.k, s.sab.t >= 0 ? Math.ceil(s.sab.t) : -1, s.sab.hold[0], s.sab.hold[1]]
    if (q.cast) out.cast = [q.cast.n, q.cast.k, q.cast.dur]
    const sight = this.see(i)
    out.x = round(q.x); out.y = round(q.y); out.spd = q.stun > 0 || q.vent >= 0 || q.doing >= 0 ? 0 : round(this.speed(q)); out.see = q.alive ? this.vision(q) : 99
    out.v = sight.birds.flatMap((b) => [b.k, round(b.x), round(b.y), round(b.a, 10), (b.mv > 0.1 ? 1 : 0) | (b.ghost ? 2 : 0) | (b.busy ? 4 : 0)])
    out.b = sight.bodies.flatMap((b) => [b.v, b.x, b.y])
    out.fx = q.fx.map((f) => [f.n, f.k, f.x, f.y, f.a, f.b])
    out.vis = [q.hidden ? 1 : 0, q.as >= 0 ? q.as : -1, q.blind > 0 ? 1 : 0, q.stun > 0 ? 1 : 0]
    out.doing = q.doing
    out.tk = s.sab?.k === 'loa' ? [] : q.tasks.map((t) => [t.kind, this.at(t), t.step, t.done ? 1 : 0, t.kind === 2 ? t.s2 : -1])
    const at: any = {}
    const spot = q.tasks.find((t) => !t.done && dist(q, M.spots[this.at(t)].x, M.spots[this.at(t)].y) <= USE_RANGE)
    if (spot && s.sab?.k !== 'loa') { at.use = this.at(spot); if (spot.kind === 2) { at.pair = 1; at.wait = this.me.some((o) => o !== q && o.inp.h === spot.s2 && this.pairT.some((t) => t > 0)) ? 1 : 0 } }
    // Phụ một tay cho việc hai người, dù việc đó không phải của mình
    if (at.use === undefined) { const k = M.spots.findIndex((p, k) => p.g === 'khieng' && dist(q, p.x, p.y) <= USE_RANGE && this.me.some((o) => o.inp.h === M.pairs.find((pr) => pr.includes(k))?.find((x) => x !== k))); if (k >= 0) { at.use = k; at.pair = 1 } }
    if (s.sab) {
      if (s.sab.k === 'den' && dist(q, ...M.lights) <= USE_RANGE) at.fix = 100
      if (s.sab.k === 'loa' && dist(q, ...M.comms) <= USE_RANGE) at.fix = 101
      if (s.sab.k === 'nguy') { const k = M.crisis.findIndex((p) => dist(q, p[0], p[1]) <= USE_RANGE); if (k >= 0) at.hold = 100 + k }
    }
    if (q.alive) {
      const body = this.bodies.find((b) => dist(q, b.x, b.y) <= REPORT_RANGE && this.canSee(q, b.x, b.y)); if (body) at.report = body.v
      if (s.mode !== 'dem' && dist(q, ...M.table) <= 2.4) at.call = q.calls > 0 && this.callCd <= 0 && s.sab?.k !== 'nguy' ? 1 : 0
      if (this.canKill(q)) { const o = q.vent < 0 ? this.near(q, -1, (o) => !this.mate(q, o)) : null; at.kill = [o ? this.look(o.i) : -1, Math.ceil(max(0, q.cd)), Math.ceil(this.kcd)] }
      if (role.act && s.mode !== 'lay') {
        let k = -1, ok = true
        if (role.aim) { const o = this.near(q, -1, (o) => !(q.team === 'd' && o.team === 'd'), AIM_RANGE); k = o ? this.look(o.i) : -1; ok = !!o }
        if (role.id === 'donxac' || role.id === 'cuvo') { const b = this.bodyNear(q); ok = !!b; k = b ? b.v : -1 }
        if (role.id === 'thoong') ok = !!s.sab
        const morph = role.id === 'hoatrang' && q.sample >= 0
        at.abil = [ok || morph ? 1 : 0, Math.ceil(max(0, q.ab)), role.uses ? q.uses : -1, morph ? -1 : k, morph ? q.sample : -1, role.cd ?? 10]
      }
      if ((q.team === 'd' && s.mode !== 'dem') || role.id === 'thoong') { if (q.vent >= 0) at.vents = M.vents.map((v, k) => k).filter((k) => k !== q.vent && M.vents[k].g === M.vents[q.vent].g); else if (M.vents.some((p) => dist(q, p.x, p.y) <= 1.1)) at.vent = 1 }
      at.vented = q.vent
      if (M.hides.some((h) => dist(q, h[0], h[1]) <= 1.1)) at.hide = q.hidden ? 2 : 1
      if (M.lever && dist(q, ...M.lever) <= USE_RANGE) at.lever = this.rollCd <= 0 && !s.roll ? 1 : 0
      if (q.bomb) { out.bomb = Math.ceil(q.bomb.t); const o = this.near(q, -1, (o) => !o.bomb); at.pass = o ? this.look(o.i) : -1 }
    } else out.ghost = [Math.ceil(max(0, q.ghostCd)), q.bet]
    if (q.team === 'd' && s.mode !== 'lay') out.sab = [s.sab ? -1 : Math.ceil(max(0, this.sabCd)), Math.ceil(max(0, this.doorCd))]
    if (q.track >= 0) { const o = this.me[q.track]; out.arrow = o.alive && o.vent < 0 ? round(atan2(o.y - q.y, o.x - q.x), 10) : null }
    // Săn đêm: ngỗng chỉ biết thợ săn gần hay xa
    if (s.mode === 'dem' && q.alive && q.team === 'g') { const d = min(...this.me.filter((o) => o.alive && o.team === 'd').map((o) => dist(q, o.x, o.y)), 99); out.near = d < 5 ? 3 : d < 9 ? 2 : d < 14 ? 1 : 0 }
    out.at = at
    return out
  }
}
export type Hud = ReturnType<GooseSim['hud']>
