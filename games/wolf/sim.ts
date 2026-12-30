import { EventLog, msg, tr, packPoints, pick, readPoints, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type ResultRow, type Rng, type Text } from '@arcade/sdk'
import { judge, nominate, prey, speak, suspicion, type Ballot, type Claim, type Know, type Line } from './brain'
import type { Ic } from './icons'
import { ACH, CHATS, deal, EVENTS, hasPower, isWolf, NPC, NPC_COLORS, ROLES, SAYS, type AchId, type Camp, type Happen, type Role, type Say } from './rules'

export type Cause = 'wolf' | 'poison' | 'knife' | 'ghost' | 'heart'
/** guide: hướng dẫn lần đầu; intro: xem bài; dusk: chạng vạng; n1, n2: hai lượt đêm; dawn: trời sáng; words: trăn trối; talk: bàn cãi; name: đề cử; defend: biện hộ; verdict: treo hay tha; sentence: công bố; recap: kể lại; over: xong. */
export type Phase = 'guide' | 'intro' | 'dusk' | 'n1' | 'n2' | 'dawn' | 'words' | 'talk' | 'name' | 'defend' | 'verdict' | 'sentence' | 'recap' | 'over'
export interface Seat { name: string; npc: boolean; bot: boolean; color: string; slot: number; alive: boolean; /** Chỉ có khi đã lật. */ role: Role | null; mayor: boolean; /** Vai lúc chia, chỉ lộ khi hết ván và đã đổi phe. */ was?: Role }
export interface Rec { d: number; night: boolean; text: Text; who: number[] }
export interface WolfState {
  phase: Phase; seq: number; t: number; time: number; dur: number; day: number
  seats: Seat[]; /** Bộ vai trong làng, không cho biết của ai. */ deck: Role[]
  claims: Claim[]; /** Ai đã làm xong lượt này (chỉ ban ngày). */ done: boolean[]
  /** Đề cử hoặc phiếu treo: -1 chưa/bỏ qua. Bỏ phiếu kín thì để trống. */ picks: number[]
  accused: number; tally: [number, number]; spared: boolean
  /** Người vừa chết, đang trăn trối. */ fallen: number[]
  /** Hiệu ứng buổi sáng, cùng thứ tự với fallen. */ causes: Cause[]
  line: Text; sub: Text; event: Happen | null; open: boolean
  /** Đã đủ người xin thêm hoặc bỏ qua chưa. */ skip: number; more: number; need: number; watchers: number
  win: { team: Camp | 'yeu' | 'hoa'; who: number[] } | null
  recap: Rec[] | null; titles: { i: number; text: Text }[]; scores: number[] | null; match: number; matches: number
  /** Bao nhiêu người đã làm xong việc của pha này. Chỉ là con số, không nói ai. */ ready: number; total: number
  ev: GameEvent[]
}
interface Mind { bot: boolean; auto: boolean; think: number; told: Set<number>; claimed: Role | null; lines: Line[]; talkAt: number; said: number; shout: number; spoke: number }
/** Một cách làm trong đêm. need: phải chọn mấy người; go: chữ trên nút xác nhận; left: còn mấy lần; off: vì sao không dùng được. */
export interface Mode { label: Text; note: Text; icon: Ic; need: number; go: Text; left?: number; off?: Text }
/** Việc của một người trong lượt đêm này. act: có phép thật; ban[i]: vì sao không chọn được người đó ('' là được). */
export interface Task { k: 'act' | 'mark' | 'guess' | 'blame'; ask: Text; why: Text; modes: Mode[]; ban: Text[]; /** Người vừa bị sói cắn, chỉ vai được biết mới có. */ victim: number }
/** Tin riêng, bật lên thành thẻ lớn. morn: tin buổi sáng. */
export interface Letter { i: number; d: number; morn: boolean; k: Ic; tone: 'good' | 'bad' | 'info' | 'gold'; big: Text; text: Text; who: number[]; role?: Role }
/** Lựa chọn đêm của một người. */
export interface Pick { p: number[]; m: number; ok: boolean }

const GUIDE = 27, WORDS = 9, DUSK = 4.5, INTRO = 30, CAP = 18
/** Lúc người thứ k ngã xuống trong pha trời sáng. TV và luật dùng chung để điện thoại không báo trước màn hình. */
export const fallAt = (n: number, dur: number, k: number) => {
  const start = Math.min(2.8, dur * 0.35)
  return start + (dur - start) * k / Math.max(1, n)
}
const uniq = <T>(a: T[]) => [...new Set(a)]

export class WolfSim implements GameHost<WolfState> {
  state: WolfState
  /* Mọi thứ kín nằm ở đây, chỉ trả qua hud. */
  roles: Role[]; first: Role[]; lovers: number[] = []; charmed = new Set<number>()
  letters: Letter[][]; /** Vì sao mỗi người chết. */ fate: ({ d: number; night: boolean; why: Text } | null)[]; notes: number[][]; chats: { d: number; by: number; k: number; t: number }[] = []
  picks: Pick[]; victim = -1; cured = false; poisoned = -1; seen: Map<number, boolean>[]
  used = { cure: false, poison: false, infect: false, elder: false }; guard = -1; powersOff = false; frenzy = false
  private frenzyNow = false; private haunt: { by: number; list: number[]; t: number } | null = null; private strike = -1; private ln = 0; private bets: number[]; private hits: number[]; private won: (boolean | null)[]; private shooter = new Map<number, number>(); private shot = new Set<number>()
  private queue: number[] = []; private after: 'day' | 'night' = 'night'; private night: Set<number> = new Set()
  ballots: Ballot[] = []; dead: { i: number; night: boolean }[] = []; log: Rec[] = []
  private m: Mind[]; private noise: number[][]; r: Rng; private ev = new EventLog(); private nc = 0; private ended = false
  private pts: number[]; private feats: Set<AchId>[]; private good: number[]; private bonus: number[]
  private extra = false; private wantSkip = new Set<number>(); private wantMore = new Set<number>(); private carried: Map<string, number>
  private opt: { talk: number; open: boolean; tie: string; reveal: boolean; events: boolean; matches: number }
  private ctx: HostCtx

  constructor(ctx: HostCtx, guide = false) {
    this.ctx = ctx
    const o = ctx.options, r = (this.r = rng(ctx.seed)), humans = ctx.players.length
    const want = Number(o.size) || Math.max(8, humans), n = Math.min(16, Math.max(5, humans, Math.floor(want)))
    this.opt = { talk: Number(o.talk) || 90, open: o.vote !== 'secret', tie: o.tie ?? 'none', reveal: o.reveal !== 'off', events: o.events === 'on', matches: Math.max(1, Number(o.series) || 1) }
    const names = shuffle(r, [...NPC]), seats: Seat[] = ctx.players.map((p) => ({ name: p.name, npc: false, bot: p.bot, color: p.color, slot: p.slot, alive: true, role: null, mayor: false }))
    for (let i = seats.length; i < n; i++) seats.push({ name: names[i % names.length], npc: true, bot: true, color: NPC_COLORS[i % NPC_COLORS.length], slot: (i * 5) % 12, alive: true, role: null, mayor: false })
    this.roles = deal(o, n, r); this.first = [...this.roles]
    this.carried = readPoints(ctx.carry)
    this.m = seats.map((s) => ({ bot: s.bot, auto: false, think: 0, told: new Set<number>(), claimed: null, lines: [], talkAt: 0, said: 0, shout: -9, spoke: 0 }))
    this.noise = seats.map(() => seats.map(() => r()))
    this.letters = seats.map(() => []); this.notes = seats.map(() => seats.map(() => 0)); this.picks = seats.map(() => ({ p: [], m: 0, ok: false })); this.seen = seats.map(() => new Map())
    this.pts = seats.map(() => 0); this.feats = seats.map(() => new Set()); this.good = seats.map(() => 0); this.bonus = seats.map(() => 0); this.bets = seats.map(() => -2); this.hits = seats.map(() => 0); this.won = seats.map(() => null); this.fate = seats.map(() => null)
    this.state = {
      phase: 'intro', seq: 1, t: 0, time: INTRO, dur: INTRO, day: 0, seats, deck: [...this.roles].sort(), claims: [], done: seats.map(() => false), picks: seats.map(() => -1),
      accused: -1, tally: [0, 0], spared: false, fallen: [], causes: [], line: '', sub: '', event: null, open: this.opt.open,
      skip: 0, more: 0, need: 0, watchers: 0, win: null, recap: null, titles: [], scores: null, match: (this.carried.get('M') ?? 0) + 1, matches: this.opt.matches, ready: 0, total: 0, ev: this.ev.list,
    }
    if (guide) this.begin('guide', GUIDE, 'Xem hướng dẫn nhanh.'); else this.toIntro()
  }

  /* ---------- Tiện ích ---------- */
  private get s() { return this.state.seats }
  alive = () => this.s.flatMap((q, i) => (q.alive ? [i] : []))
  private bot(i: number) { return this.m[i].bot || this.m[i].auto }
  /** Người thật còn sống và còn cầm máy. */
  private people = () => this.alive().filter((i) => !this.bot(i))
  private name(i: number): Text { const q = this.s[i]; return q ? (q.npc ? msg(q.name) : q.name) : '?' }
  private role(r: Role) { return msg(ROLES[r].name) }
  private tell(i: number, big: Text, text: Text, o: Partial<Letter> = {}) { this.letters[i].push({ i: ++this.ln, d: this.state.day, morn: false, k: 'moon', tone: 'info', big, text, who: [], ...o }); if (this.letters[i].length > 24) this.letters[i].shift() }
  private toIntro() { this.begin('intro', this.dur(INTRO, 7), 'Làng đã chia bài. Cầm điện thoại lên và lật lá bài của bạn.') }
  private rec(night: boolean, text: Text, who: number[] = []) { this.log.push({ d: this.state.day, night, text, who }) }
  private index(id: string) { const i = this.ctx.players.findIndex((p) => p.id === id); return i < this.s.length ? i : -1 }
  private int(v: unknown) { return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < this.s.length ? v : -1 }
  /** Rung giống hệt nhau cho mọi người, không bao giờ theo vai. */
  private buzzAll(p: number | number[]) { this.ctx.players.forEach((q, i) => { if (!this.bot(i)) this.ctx.vibrate(q.id, p) }) }
  private begin(phase: Phase, dur: number, line?: Text, sub: Text = '') {
    const s = this.state; s.phase = phase; s.seq++; s.t = 0; s.dur = s.time = dur; if (line !== undefined) s.line = line; s.sub = sub
    s.done = s.seats.map(() => false); this.wantSkip.clear(); s.skip = 0
    const night = phase === 'n1' || phase === 'n2', ask = night || phase === 'name' || phase === 'verdict'
    for (const [i, m] of this.m.entries()) m.think = ask ? 1.5 + this.r() * Math.min(5, dur * 0.3) : 0.8 + this.r() * 3 + i * 0.01
    if (phase === 'name') this.nom = []; if (phase === 'verdict') this.yes = []
    if (night) this.picks = s.seats.map(() => ({ p: [], m: 0, ok: false }))
    if (phase !== 'verdict' && phase !== 'sentence' && phase !== 'name') { s.picks = s.seats.map(() => -1); s.tally = [0, 0] }
  }
  /** Không còn người thật sống thì làng chạy nhanh cho đỡ chờ. */
  private dur(sec: number, quick: number) { return this.people().length ? sec : quick }

  // Người đã bị loại vẫn xem cảnh công bố và dùng lượt trăn trối.
  private sceneTime(sec: number, quick: number) { return this.state.watchers ? sec : quick }

  /* ---------- Nhịp ---------- */
  step(dt: number) {
    const s = this.state; if (s.phase === 'over' || !(dt > 0)) return
    s.t += dt; s.time = Math.max(0, s.dur - s.t)
    s.watchers = this.ctx.players.filter((_, i) => !this.bot(i)).length
    s.need = Math.floor(this.people().length / 2) + 1
    const p = s.phase, up = s.time <= 0; this.count()
    if (p === 'guide') { if (up || (s.t > 1 && s.skip >= s.need)) this.toIntro() }
    else if (p === 'intro') { const h = this.ctx.players.map((_, i) => i).filter((i) => !this.bot(i)); if (up || (h.length && s.t > 4 && h.every((i) => s.done[i]))) this.toNight() }
    else if (p === 'dusk') { if (up) this.toStep(1) }
    else if (p === 'n1' || p === 'n2') {
      for (let i = 0; i < s.seats.length; i++) if (this.bot(i) && !this.picks[i].ok && s.t >= this.m[i].think) this.botNight(i, p === 'n1' ? 1 : 2)
      // Người còn sống ai cũng bấm Xong thì qua lượt, không chờ riêng ai
      const h = this.people()
      if (up || (s.t > 7 && h.length && h.every((i) => this.picks[i].ok)) || (!h.length && s.t > 4.5)) { if (p === 'n1') this.endStep1(); else this.endNight() }
    } else if (p === 'dawn') { if (up) this.toWords() }
    else if (p === 'words') {
      for (const i of this.queue) if (this.bot(i)) this.botWords(i)
      const h = this.queue.filter((i) => !this.bot(i))
      if (up || (s.t > this.sceneTime(6, 3) && h.length && h.every((i) => s.done[i])) || (!h.length && s.t > this.sceneTime(6.5, 3.5))) this.endWords()
    } else if (p === 'talk') {
      this.chatter()
      const h = this.people()
      if (up || (s.t > 5 && h.length && s.skip >= s.need)) this.toName()
    } else if (p === 'name') {
      for (const i of this.alive()) if (this.bot(i) && !s.done[i] && s.t >= this.m[i].think) this.nominateAct(i, nominate(this.know(i)))
      if (up || (s.t > 3 && this.alive().every((i) => s.done[i]))) this.endName()
    } else if (p === 'defend') {
      this.chatter()
      const a = s.accused
      if (up || (s.t > 5 && !this.bot(a) && s.done[a])) this.toVerdict()
    } else if (p === 'verdict') {
      for (const i of this.alive()) if (i !== s.accused && this.bot(i) && !s.done[i] && s.t >= this.m[i].think) this.judgeAct(i, judge(this.know(i), s.accused))
      if (up || (s.t > 3 && this.alive().every((i) => i === s.accused || s.done[i]))) this.endVerdict()
    } else if (p === 'sentence') { if (up) this.endSentence() }
    else if (p === 'recap') { if (up || (s.watchers && s.t > 5 && s.skip >= Math.floor(s.watchers / 2) + 1)) this.close() }
  }

  private count() {
    const s = this.state, live = this.alive(), n = (l: number[], f: (i: number) => boolean) => { s.ready = l.filter(f).length; s.total = l.length }, done = (i: number) => s.done[i]
    if (s.phase === 'intro') n(this.ctx.players.map((_, i) => i).filter((i) => !this.bot(i)), done)
    else if (s.phase === 'n1' || s.phase === 'n2') n(live, (i) => this.picks[i].ok)
    else if (s.phase === 'name') n(live, done)
    else if (s.phase === 'verdict') n(live.filter((i) => i !== s.accused), done)
    else s.ready = s.total = 0
  }

  /* ---------- Đêm ---------- */
  private toNight() {
    const s = this.state; s.day++; s.accused = -1; s.event = null; s.fallen = []; this.strike = -1; this.frenzyNow = this.frenzy; this.frenzy = false
    if (this.opt.events && s.day > 1 && this.r() < 0.4) s.event = pick(this.r, (Object.keys(EVENTS) as Happen[]).filter((k) => EVENTS[k].night))
    this.ev.push('night'); this.buzzAll(200)
    this.begin('dusk', DUSK, 'Cầm điện thoại lên, lấy tay che lại.', s.event ? msg('{0}: {1}', msg(EVENTS[s.event].name), msg(EVENTS[s.event].desc)) : '')
  }
  private toStep(n: 1 | 2) { this.begin(n === 1 ? 'n1' : 'n2', n === 1 ? this.dur(40, 9) : this.dur(30, 7), n === 1 ? 'Ai cũng có việc trên điện thoại, kể cả người không có phép.' : 'Đọc tin vừa nhận trên điện thoại rồi chọn thêm một lần.'); if (n === 2) this.buzzAll(80) }
  /** Vai của người này còn làm được gì không. */
  private power(i: number): Role { const r = this.roles[i]; return this.powersOff && hasPower(r) ? 'dan' : r }
  private botNight(i: number, step: 1 | 2) {
    const k = this.picks[i], r = this.r, live = this.alive(), others = live.filter((j) => j !== i), dead = this.s.flatMap((q, j) => (q.alive ? [] : [j]))
    k.ok = true; k.m = 0
    const role = this.s[i].alive ? this.power(i) : 'dan', sus = () => suspicion(this.know(i)), top = (list: number[], f: number[]) => [...list].sort((a, b) => f[b] - f[a] + (r() - 0.5) * 0.8)
    const any = () => pick(r, others.length ? others : [i])
    k.p = step === 1 ? [any(), any()] : [any()]
    if (!this.s[i].alive) { if (this.haunt?.by === i) k.p = [pick(r, this.haunt.list)]; return }
    if (step === 1) {
      if (isWolf(role)) {
        const mate = this.picks.findIndex((q, j) => j !== i && q.ok && this.s[j].alive && isWolf(this.roles[j]) && q.p[0] >= 0 && !isWolf(this.roles[q.p[0]]))
        k.p = [mate >= 0 && r() < 0.85 ? this.picks[mate].p[0] : prey(this.know(i)), any()]
        // Có người thật trong bầy thì máy nhắn cho biết ý mình
        if (this.wolvesAlive().some((w) => !this.bot(w))) this.chats.push({ d: this.state.day, by: i, k: mate >= 0 && k.p[0] === this.picks[mate].p[0] ? 6 : 0, t: k.p[0] })
      } else if (role === 'tientri') { const fresh = others.filter((j) => !this.seen[i].has(j)); k.p = [top(fresh.length ? fresh : others, sus())[0], any()] }
      else if (role === 'baove') { const seer = this.state.claims.find((c) => c.k === 'role' && c.r === 'tientri' && this.s[c.by].alive)?.by; const ok = live.filter((j) => j !== this.guard); k.p = [seer !== undefined && seer !== this.guard && r() < 0.7 ? seer : r() < 0.25 && ok.includes(i) ? i : pick(r, ok.length ? ok : live), any()] }
      else if (role === 'cupid' && this.state.day === 1) { const two = shuffle(r, [...live]); k.p = [two[0], two[1]] }
      else if (role === 'codong' && dead.length) { const fresh = dead.filter((j) => !this.seen[i].has(j)); k.p = [pick(r, fresh.length ? fresh : dead), any()] }
      else if (role === 'rinh') k.m = r() < 0.3 ? 1 : 0
      else if (role === 'ongdo') { const l = shuffle(r, [...others]); k.p = [l[0] ?? i, l[1] ?? i] }
      else if (role === 'thoisao') { const l = shuffle(r, others.filter((j) => !this.charmed.has(j))); k.p = [l[0] ?? any(), l[1] ?? l[0] ?? any()] }
      else if (role === 'satnhan') k.p = [top(others.filter((j) => !this.lovers.includes(j) || !this.lovers.includes(i)), sus().map((v) => -v + r() * 5))[0] ?? any(), any()]
      else if (role === 'caotinh') k.p = [pick(r, others.filter((j) => !isWolf(this.roles[j])).concat(others).slice(0, others.length)), any()]
    } else {
      const s = sus()
      // Máy đoán người gặp nạn
      k.p = [top(others, s.map((v) => -v))[0] ?? i]
      if (role === 'phuthuy') {
        const v = this.victim
        if (!this.used.cure && v >= 0 && (v === i || r() < (this.state.day === 1 ? 0.75 : s[v] < 1 ? 0.6 : 0.2))) k.m = 1
        else if (!this.used.poison) { const t = top(others, s)[0]; if (t !== undefined && s[t] > (this.state.day > 3 ? 3 : 4)) { k.m = 2; k.p = [t] } }
      } else if (role === 'soichua' && !this.used.infect && this.victim >= 0 && r() < (this.state.day > 1 ? 0.55 : 0.3)) k.m = 1
      if (isWolf(role)) k.p = [top(others.filter((j) => !isWolf(this.roles[j])), s)[0] ?? i]
      if (isWolf(role) && this.frenzyNow) k.p = [prey({ ...this.know(i), lover: this.victim })]
    }
  }
  /** Con sói được bầy chọn nhiều nhất, hoà thì theo con đầu đàn rồi tới bốc thăm. */
  private packChoice(skip = -1) {
    const votes = new Map<number, number>()
    for (const i of this.alive()) if (isWolf(this.roles[i])) { const t = this.picks[i].p[0] ?? -1; if (t >= 0 && this.s[t].alive && !isWolf(this.roles[t]) && t !== skip) votes.set(t, (votes.get(t) ?? 0) + (this.roles[i] === 'soichua' ? 1.2 : 1) + (this.bot(i) ? 0 : 0.1)) }
    const max = Math.max(0, ...votes.values()), top = [...votes].filter((v) => v[1] === max).map((v) => v[0])
    return top.length ? pick(this.r, top) : -1
  }
  private wolvesAlive = () => this.alive().filter((i) => isWolf(this.roles[i]))
  private jobs: (Task | null)[] = []
  private endStep1() {
    const s = this.state, live = this.alive()
    this.jobs = s.seats.map((q, i) => (q.alive ? this.task(i, 1) : null))
    for (const i of live) if (!this.picks[i].ok) { const k = this.picks[i]; if (!k.p.length) { if (this.bot(i)) this.botNight(i, 1); else k.p = [-1, -1] } }
    this.victim = this.packChoice()
    // Bầy không ai chọn thì cắn đại, không để trận đứng yên
    if (this.victim < 0 && this.wolvesAlive().length) { const l = live.filter((i) => !isWolf(this.roles[i])); if (l.length) this.victim = pick(this.r, l) }
    for (const i of live) {
      const [a = -1, b = -1] = this.picks[i].p, role = this.power(i), A = a >= 0 ? s.seats[a] : null, B = b >= 0 ? s.seats[b] : null
      if (role === 'cupid' && s.day === 1) {
        let two = A?.alive && B?.alive && a !== b ? [a, b] : shuffle(this.r, [...live]).slice(0, 2)
        this.lovers = two
        for (const [x, y] of [two, [two[1], two[0]]]) this.tell(x, 'PHẢI LÒNG NHAU', msg('Bạn và {0} đã được se duyên. Một người chết thì người kia chết theo.', this.name(y)), { k: 'heart', tone: 'gold', who: [y] })
        this.tell(i, 'ĐÃ SE DUYÊN', msg('Bạn đã se duyên cho {0} và {1}.', this.name(two[0]), this.name(two[1])), { k: 'heart', tone: 'gold', who: two }); this.rec(true, msg('Bà Mối {0} se duyên {1} với {2}', this.name(i), this.name(two[0]), this.name(two[1])), two)
      } else if (role === 'tientri' && A?.alive && a !== i) {
        const wolf = isWolf(this.roles[a])
        if (s.event === 'mua') this.tell(i, 'KHÔNG THẤY GÌ', 'Mưa to quá, đêm nay bạn không soi được.', { k: 'eye', who: [a] })
        else {
          this.seen[i].set(a, wolf); if (wolf && [...this.seen[i].values()].filter(Boolean).length >= 2) this.feats[i].add('boi'); if (wolf) this.bonus[i]++
          this.tell(i, wolf ? 'LÀ SÓI!' : 'KHÔNG PHẢI SÓI', s.event === 'trangsang' ? msg('Trăng sáng, bạn thấy rõ: {0} là {1}.', this.name(a), this.role(this.roles[a])) : msg(wolf ? '{0} là sói. Sáng mai hãy tìm cách báo cho làng.' : '{0} không phải sói. Nhưng coi chừng, có thể là vai lạ.', this.name(a)), { k: 'eye', tone: wolf ? 'bad' : 'good', who: [a], ...(s.event === 'trangsang' && { role: this.roles[a] }) })
          this.rec(true, msg(wolf ? 'Thầy Bói {0} soi {1}: là sói' : 'Thầy Bói {0} soi {1}: người lành', this.name(i), this.name(a)), [a])
        }
      } else if (role === 'ongdo' && A?.alive && B?.alive && a !== b) {
        const camp = (j: number) => (ROLES[this.roles[j]].camp === 'rieng' ? this.roles[j] : ROLES[this.roles[j]].camp), same = camp(a) === camp(b)
        this.tell(i, same ? 'CÙNG PHE' : 'KHÁC PHE', msg(same ? '{0} và {1} cùng một phe.' : '{0} và {1} khác phe nhau.', this.name(a), this.name(b)), { k: 'scale', tone: same ? 'good' : 'bad', who: [a, b] }); this.rec(true, msg(same ? 'Ông Đồ {0} so {1} với {2}: cùng phe' : 'Ông Đồ {0} so {1} với {2}: khác phe', this.name(i), this.name(a), this.name(b)), [a, b])
      } else if (role === 'codong' && A && !A.alive) {
        this.seen[i].set(a, isWolf(this.roles[a])); this.tell(i, this.role(this.roles[a]), msg('Hồn {0} kể: lúc sống là {1}.', this.name(a), this.role(this.roles[a])), { k: 'ghost', tone: 'gold', who: [a], role: this.roles[a] }); this.rec(true, msg('Cô Đồng {0} gọi hồn {1}', this.name(i), this.name(a)), [a])
      } else if (role === 'caotinh' && A?.alive && a !== i) {
        const has = hasPower(this.roles[a]) && !this.powersOff; this.tell(i, has ? 'CÓ PHÉP' : 'KHÔNG CÓ PHÉP', msg(has ? '{0} có phép. Hãy tìm cách báo cho bầy sói.' : '{0} không có phép gì.', this.name(a)), { k: 'nose', tone: has ? 'bad' : 'good', who: [a] }); this.rec(true, msg('Cáo Tinh {0} đánh hơi {1}', this.name(i), this.name(a)), [a])
      } else if (role === 'thoisao') {
        const got = uniq([a, b]).filter((j) => j >= 0 && j !== i && s.seats[j].alive && !this.charmed.has(j))
        for (const j of got) { this.charmed.add(j); this.tell(j, 'BỊ THỔI MÊ', 'Bạn vừa nghe tiếng sáo lạ. Nếu cả làng đều bị mê, Người Thổi Sáo sẽ thắng.', { k: 'flute', tone: 'bad' }) }
        if (got.length) this.tell(i, 'ĐÃ THỔI MÊ', msg('Còn {0} người chưa mê.', live.filter((j) => j !== i && !this.charmed.has(j)).length), { k: 'flute', tone: 'gold', who: got })
        if (got.length) this.rec(true, msg('Người Thổi Sáo {0} thổi mê {1} người', this.name(i), got.length), got)
      } else if (role === 'baove') {
        this.guard = A?.alive && a !== this.guard ? a : -1
        if (this.guard >= 0) this.rec(true, msg('Tuần Đinh {0} gác nhà {1}', this.name(i), this.name(a)), [a])
      } else if (role === 'rinh' && this.picks[i].m === 1) {
        const x = this.r(), wolves = this.wolvesAlive()
        if (s.event === 'mua' || !wolves.length) this.tell(i, 'KHÔNG THẤY GÌ', 'Bạn hé cửa nhưng chẳng thấy gì.', { k: 'door' })
        else if (x < 0.45) { const w = pick(this.r, wolves); this.seen[i].set(w, true); this.tell(i, 'THẤY SÓI RỒI!', msg('Bạn hé cửa và thấy {0} đi cùng bầy sói.', this.name(w)), { k: 'door', tone: 'bad', who: [w] }); this.rec(true, msg('Cô Bé {0} rình thấy {1}', this.name(i), this.name(w)), [w]) }
        else if (x < 0.65) { this.victim = i; this.tell(i, 'SÓI THẤY BẠN!', 'Bầy sói nhìn thẳng vào khe cửa và đổi ý: đêm nay chúng cắn bạn.', { k: 'fang', tone: 'bad' }); this.rec(true, msg('Cô Bé {0} rình bị bầy sói phát hiện', this.name(i)), [i]) }
        else this.tell(i, 'KHÔNG THẤY GÌ', 'Tối quá, bạn không thấy gì.', { k: 'door' })
      } else if (role === 'satnhan' && s.day % 2 === 1) this.strike = a
      if (!this.bot(i) && this.jobs[i]?.k === 'mark' && a >= 0 && this.notes[i][a] === 0) this.notes[i][a] = 1
    }
    if (!live.some((i) => this.power(i) === 'baove')) this.guard = -1
    if (this.haunt) this.haunt.t = this.picks[this.haunt.by].p[0] ?? -1
    // Bầy sói và Bà Lang biết ai bị cắn
    if (this.victim >= 0) {
      const v = this.victim
      for (const i of this.wolvesAlive()) if (!this.letters[i].some((l) => l.d === s.day && !l.morn)) this.tell(i, 'BẦY ĐÃ CHỌN', msg('Bầy sói sẽ cắn {0}.', this.name(v)), { k: 'fang', tone: 'bad', who: [v] })
      for (const i of live) if (this.power(i) === 'phuthuy' && !this.used.cure) this.tell(i, 'SÓI VỪA CẮN', msg('{0} bị cắn và sẽ chết vào sáng mai, trừ khi bạn cứu.', v === i ? 'Chính bạn' : this.name(v)), { k: 'fang', tone: 'bad', who: [v] })
    }
    // Ai cũng nhận tin cùng lúc, người không có tin thì nhận một câu vu vơ: nhìn quanh không đoán được ai có phép
    const idle = ['Đêm nay bạn không có tin gì. Chỉ nghe tiếng dế.', 'Đêm nay bạn không có tin gì. Đâu đó có tiếng chó sủa.', 'Đêm nay bạn không có tin gì. Gió lùa qua bụi tre.', 'Đêm nay bạn không có tin gì. Trăng khuất sau mây.']
    for (let i = 0; i < s.seats.length; i++) if (s.seats[i].alive && !this.letters[i].some((l) => l.d === s.day && !l.morn)) this.tell(i, 'ĐÊM YÊN', pick(this.r, idle))
    this.toStep(2)
  }
  private endNight() {
    const s = this.state, live = this.alive(), die = new Map<number, Text>(), fate = new Map<number, Text>(), causes = new Map<number, Cause>(), shield = (i: number) => this.guard === i
    for (const i of live) if (!this.picks[i].ok && !this.picks[i].p.length && this.bot(i)) this.botNight(i, 2)
    const witch = live.find((i) => this.power(i) === 'phuthuy'), alpha = live.find((i) => this.roles[i] === 'soichua'), sk = live.find((i) => this.roles[i] === 'satnhan')
    let cured = false, poison = -1, infect = false
    if (witch !== undefined) {
      const k = this.picks[witch], t = k.p[0] ?? -1
      if (k.m === 1 && !this.used.cure && this.victim >= 0) { cured = true; this.used.cure = true; this.rec(true, msg('Bà Lang {0} cứu {1}', this.name(witch), this.name(this.victim)), [this.victim]); this.feats[witch].add('lang'); this.bonus[witch] += 2 }
      else if (k.m === 2 && !this.used.poison && t >= 0 && t !== witch && s.seats[t].alive) { poison = t; this.used.poison = true; this.rec(true, msg('Bà Lang {0} đầu độc {1}', this.name(witch), this.name(t)), [t]); if (isWolf(this.roles[t])) { this.feats[witch].add('doc'); this.bonus[witch] += 2 } }
    }
    if (alpha !== undefined && this.picks[alpha].m === 1 && !this.used.infect && this.victim >= 0) infect = true
    const jobs = s.seats.map((q, i) => (q.alive ? this.task(i, 2) : null))
    const second = this.frenzyNow && this.wolvesAlive().length ? this.packChoice(this.victim) : -1
    const bite = (v: number, main: boolean) => {
      if (v < 0 || !s.seats[v].alive) return
      this.rec(true, msg('Bầy sói chọn {0}', this.name(v)), [v])
      if (shield(v)) { const g = live.find((i) => this.roles[i] === 'baove'); if (g !== undefined) { this.feats[g].add('gac'); this.bonus[g] += 2 } this.rec(true, msg('{0} được Tuần Đinh che chở', this.name(v)), [v]) }
      else if (main && cured) return
      else if (main && infect) { this.used.infect = true; this.turnWolf(v); this.rec(true, msg('Sói Đầu Đàn lây nhiễm {0}', this.name(v)), [v]) }
      else if (this.roles[v] === 'gialang' && !this.used.elder) { this.used.elder = true; this.tell(v, 'SUÝT CHẾT!', 'Sói cắn bạn nhưng bạn qua khỏi. Lần sau thì không.', { k: 'fang', tone: 'bad', morn: true }); this.rec(true, msg('Già Làng {0} gắng gượng qua khỏi', this.name(v)), [v]) }
      else if (this.roles[v] === 'nguyen') { this.turnWolf(v); this.rec(true, msg('Lời nguyền ứng: {0} hoá sói', this.name(v)), [v]) }
      else { die.set(v, msg('{0} bị sói cắn', this.name(v))); causes.set(v, 'wolf'); fate.set(v, 'Bạn bị sói cắn trong đêm.') }
    }
    bite(this.victim, true); bite(second, false)
    if (poison >= 0) { die.set(poison, msg('{0} chết vì thuốc độc', this.name(poison))); causes.set(poison, 'poison'); fate.set(poison, 'Bà Lang đã đầu độc bạn trong đêm.') }
    if (sk !== undefined && (this.state.day % 2 === 1)) { const t = this.strike; if (t >= 0 && t !== sk && s.seats[t].alive) { if (shield(t)) this.rec(true, msg('Kẻ Sát Nhân mò tới nhà {0} nhưng có người gác', this.name(t)), [t]); else { die.set(t, msg('{0} bị Kẻ Sát Nhân ra tay', this.name(t))); causes.set(t, 'knife'); fate.set(t, 'Kẻ Sát Nhân đã giết bạn trong đêm.') } } }
    if (this.haunt) {
      const k = this.picks[this.haunt.by], list = this.haunt.list.filter((i) => s.seats[i].alive)
      const t = list.includes(k.p[0]) ? k.p[0] : list.includes(this.haunt.t) ? this.haunt.t : list.length ? pick(this.r, list) : -1
      if (t >= 0) { die.set(t, msg('{0} bị hồn Thằng Khùng kéo theo', this.name(t))); causes.set(t, 'ghost'); fate.set(t, 'Bạn đã bỏ phiếu treo Thằng Khùng, nên hồn hắn kéo bạn theo.') }
      this.haunt = null
    }
    // Đoán trúng người gặp nạn được thêm điểm
    for (const i of live) if (jobs[i]?.k === 'guess' && die.has(this.picks[i].p[0])) { this.bonus[i]++; if (!die.has(i)) this.tell(i, 'ĐOÁN TRÚNG!', msg('{0} gặp nạn đúng như bạn đoán. Bạn được 1 điểm.', this.name(this.picks[i].p[0])), { k: 'star', tone: 'gold', who: [this.picks[i].p[0]], morn: true }) }
    this.night = new Set(die.keys())
    for (const [i, why] of die) this.rec(true, why, [i])
    const gone = this.kill([...die.keys()], true, (i) => fate.get(i) ?? '')
    for (const i of this.alive()) if (!this.letters[i].some((l) => l.d === s.day && l.morn)) this.tell(i, 'BÌNH AN', msg('Bạn vẫn sống sau đêm {0}.', s.day), { k: 'sun', tone: 'good', morn: true })
    this.settle(gone)
    this.queue = gone; this.after = 'day'; s.fallen = gone
    s.causes = this.opt.reveal ? gone.map((i) => causes.get(i) ?? 'heart') : []
    if (s.event && EVENTS[s.event].night) s.event = null
    if (this.opt.events && this.r() < 0.35) s.event = pick(this.r, (Object.keys(EVENTS) as Happen[]).filter((k) => !EVENTS[k].night))
    const ev = s.event, note = ev ? msg('{0}: {1}', msg(EVENTS[ev].name), msg(EVENTS[ev].desc, this.wolvesAlive().length)) : ''
    this.ev.push(gone.length ? 'death' : 'calm'); this.buzzAll([80, 60, 80])
    this.begin('dawn', this.sceneTime(gone.length ? 2.8 + 6.4 * gone.length : 6.5, 4 + gone.length * 2), gone.length === 0 ? 'Trời sáng. Đêm qua không ai mất.' : gone.length === 1 ? msg('Trời sáng. Đêm qua {0} đã mất.', this.name(gone[0])) : msg('Trời sáng. Đêm qua mất {0} người.', gone.length), note)
  }
  private turnWolf(i: number) {
    this.roles[i] = 'soi'
    this.tell(i, 'BẠN ĐÃ HOÁ SÓI!', msg('Từ giờ bạn theo phe sói. Bầy của bạn: {0}.', this.wolvesAlive().filter((j) => j !== i).map((j) => this.name(j)).reduce<Text>((a, b) => (a === '' ? b : msg('{0}, {1}', a, b)), '')), { k: 'fang', tone: 'bad', morn: true, role: 'soi' })
    for (const j of this.wolvesAlive()) if (j !== i) this.tell(j, 'THÊM MỘT CON SÓI', msg('{0} đã nhập bầy.', this.name(i)), { k: 'fang', tone: 'gold', who: [i], morn: true })
  }

  /* ---------- Chết ---------- */
  /** Giết danh sách người, kéo theo người yêu. Trả đúng những ai vừa chết. */
  private kill(list: number[], night: boolean, why: (i: number) => Text) {
    const out: number[] = [], q = [...list], grief = new Map<number, number>()
    for (let i = q.shift(); i !== undefined; i = q.shift()) {
      const p = this.s[i]; if (!p?.alive) continue
      p.alive = false; out.push(i); const g = grief.get(i); this.fate[i] = { d: this.state.day, night, why: g === undefined ? why(i) : msg('Người yêu của bạn là {0} đã chết. Bạn đau lòng chết theo.', this.name(g)) }; this.bets[i] = -2; this.dead.push({ i, night }); if (this.opt.reveal) p.role = this.roles[i]
      if (this.roles[i] === 'soicon') this.frenzy = true
      if (this.lovers.includes(i)) { const other = this.lovers[0] === i ? this.lovers[1] : this.lovers[0]; if (this.s[other].alive) { q.push(other); if (!list.includes(other)) grief.set(other, i); this.rec(night, msg('{0} đau lòng chết theo {1}', this.name(other), this.name(i)), [other]) } }
    }
    return out
  }
  /** Hồn ma cược xem ai chết tiếp: trúng thì được 1 điểm. */
  private settle(gone: number[]) {
    for (const [i, t] of this.bets.entries()) { this.won[i] = t === -2 ? null : t === -1 ? !gone.length : gone.includes(t); if (this.won[i]) { this.hits[i]++; this.bonus[i]++ } this.bets[i] = -2 }
  }
  private betting(): 'night' | 'day' | null { const p = this.state.phase; return p === 'n1' ? 'night' : p === 'talk' || p === 'name' ? 'day' : null }
  private toWords() {
    if (!this.queue.length) return this.resume()
    this.state.causes = []
    this.begin('words', this.sceneTime(this.queue.some((i) => !this.bot(i)) ? WORDS + 8 : WORDS, 5), this.queue.length === 1 ? msg('{0} trăn trối.', this.name(this.queue[0])) : 'Những người vừa mất trăn trối.')
    this.shooter.clear()
    for (const i of this.queue) if (!this.bot(i)) this.ctx.vibrate(this.ctx.players[i].id, 200)
  }
  private canShoot(i: number) { return this.roles[i] === 'thosan' && !this.powersOff && !this.shot.has(i) }
  private botWords(i: number) {
    const m = this.m[i], s = this.state
    if (s.done[i] || s.t < m.think) return
    s.done[i] = true
    const k = this.know(i), sus = suspicion(k), top = this.alive().sort((a, b) => sus[b] - sus[a])[0]
    if (this.canShoot(i) && top !== undefined) this.shooter.set(i, top)
    const found = [...k.seen].filter(([j, w]) => w && s.seats[j].alive)
    if (this.roles[i] === 'tientri' && found.length) { this.say(i, { k: 'role', r: 'tientri' }, true); this.say(i, { k: 'soi', t: found[0][0] }, true) }
    else if (top !== undefined && this.r() < 0.55) this.say(i, { k: 'nghi', t: top }, true)
  }
  private endWords() {
    const s = this.state, shots: number[] = []
    for (const i of this.queue) if (this.canShoot(i)) {
      this.shot.add(i); const t = this.shooter.get(i) ?? -1
      if (t >= 0 && s.seats[t].alive) {
        s.seats[i].role = 'thosan'; shots.push(t); this.ev.push('shot', { a: i, b: t }); this.rec(this.night.has(i), msg('Thợ Săn {0} bắn theo {1}', this.name(i), this.name(t)), [i, t])
        if (isWolf(this.roles[t])) { this.feats[i].add('san'); this.bonus[i] += 2 }
      }
    }
    this.queue = []
    if (shots.length) {
      const gone = this.kill(shots, false, () => 'Thợ Săn đã bắn bạn trước khi nhắm mắt.'); this.queue = gone; s.fallen = gone
      if (gone.length) { this.toWords(); s.sub = msg('Phát nỏ của Thợ Săn đã bắn trúng {0}.', this.name(gone[0])); return }
    }
    this.resume()
  }
  /** Sau trăn trối: xem ai thắng rồi đi tiếp. */
  private resume() {
    if (this.checkWin()) return
    if (this.after === 'day') this.toTalk(); else this.toNight()
  }
  private checkWin(): boolean {
    const s = this.state, live = this.alive(), wolves = live.filter((i) => isWolf(this.roles[i])), sk = live.find((i) => this.roles[i] === 'satnhan'), piper = live.find((i) => this.roles[i] === 'thoisao')
    const camp = (c: Camp) => this.roles.flatMap((r, i) => (ROLES[r].camp === c ? [i] : []))
    const end = (team: NonNullable<WolfState['win']>['team'], who: number[]) => { this.finish(team, who); return true }
    if (!live.length) return end('hoa', [])
    const [a, b] = this.lovers
    if (this.lovers.length === 2 && s.seats[a].alive && s.seats[b].alive && ROLES[this.roles[a]].camp !== ROLES[this.roles[b]].camp && live.every((i) => this.lovers.includes(i) || this.roles[i] === 'cupid')) return end('yeu', uniq([a, b, ...this.roles.flatMap((r, i) => (r === 'cupid' ? [i] : []))]))
    if (piper !== undefined && live.length > 1 && live.every((i) => i === piper || this.charmed.has(i))) return end('rieng', [piper])
    if (sk !== undefined && live.length <= 2) return end('rieng', [sk])
    if (!wolves.length && sk === undefined) return end('lang', camp('lang'))
    if (wolves.length && sk === undefined && wolves.length >= live.length - wolves.length) return end('soi', camp('soi'))
    if (s.day >= CAP) return end('hoa', [])
    return false
  }

  /* ---------- Ngày ---------- */
  private toTalk() {
    const s = this.state, sec = this.opt.talk * (s.event === 'quan' ? 0.5 : 1) + (s.event === 'hoi' ? 60 : 0)
    s.open = this.opt.open && s.event !== 'duoc'; this.extra = false; this.wantMore.clear(); s.more = 0
    this.begin('talk', this.dur(sec, 14), msg('Ngày thứ {0}. Cả làng bàn xem ai là sói.', s.day), s.sub)
    for (const i of this.alive()) { const m = this.m[i]; m.lines = []; m.spoke = 0; m.talkAt = 2 + this.r() * Math.min(20, s.dur * 0.6); if (this.bot(i)) this.plan(i) }
  }
  private plan(i: number, accused = false) {
    const m = this.m[i]; m.lines = speak(this.know(i), m.told, m.claimed, accused)
  }
  /** Máy nói dần, không nói chồng lên nhau quá. */
  private chatter() {
    const s = this.state
    for (const i of this.alive()) {
      const m = this.m[i]
      if (!this.bot(i) || s.t < m.talkAt) continue
      const line = m.lines.shift()
      if (line) { this.say(i, line, true); m.talkAt = s.t + 3 + this.r() * 2; m.spoke = s.t }
      // Nói xong một lượt, nghe người khác rồi đáp lại
      else if (s.phase === 'talk' && m.spoke >= 0 && s.t - m.spoke > 14 && s.time > 8) { this.plan(i); m.lines = m.lines.slice(0, 1); m.spoke = -1 } else m.talkAt = s.t + 2
    }
  }
  private say(i: number, line: Line, force = false) {
    const s = this.state, m = this.m[i], def = SAYS[line.k] as { r?: boolean; t?: boolean }
    if (!def) return
    const t = def.t ? this.int(line.t) : -1, r = def.r && line.r && ROLES[line.r] ? line.r : undefined
    if ((def.t && (t < 0 || t === i)) || (def.r && !r)) return
    const now = s.seq * 1000 + s.t
    if (!force && (now - m.shout < 2 || m.said >= 40)) return
    if (s.claims.some((c) => c.d === s.day && c.by === i && c.k === line.k && c.t === (def.t ? t : undefined) && c.r === r)) return
    m.shout = now; m.said++; if (r) m.claimed = r
    s.claims.push({ i: ++this.nc, d: s.day, by: i, k: line.k, ...(def.t && { t }), ...(r && { r }) })
    if (s.claims.length > 60) s.claims.shift()
    this.ev.push('say', { a: i, b: this.nc })
  }
  private toName() {
    const s = this.state; s.picks = s.seats.map(() => -1)
    this.begin('name', this.dur(25, 8), 'Đề cử: chọn một người để đưa ra xử, hoặc bỏ qua.')
    this.buzzAll(120)
  }
  private weight(i: number) { return this.s[i].mayor ? 2 : 1 }
  private nom: number[] = []; private yes: (boolean | null)[] = []
  private nominateAct(i: number, t: number, sure = true) {
    const s = this.state; if (!s.seats[i].alive) return
    s.done[i] = sure; this.nom[i] = t >= 0 && t !== i && s.seats[t]?.alive ? t : -1
    if (s.open) s.picks[i] = sure ? this.nom[i] : -1
  }
  private endName() {
    const s = this.state, count = new Map<number, number>()
    for (const i of this.alive()) { const t = this.nom[i] ?? -1; if (t >= 0) { count.set(t, (count.get(t) ?? 0) + this.weight(i)); if (s.open) this.ballots.push({ d: s.day, by: i, kind: 'nom', to: t }) } }
    const max = Math.max(0, ...count.values()), top = [...count].filter((c) => c[1] === max).map((c) => c[0])
    this.nom = []
    const t = top.length === 1 ? top[0] : top.length && this.opt.tie === 'draw' ? pick(this.r, top) : -1
    if (t < 0) { s.picks = s.seats.map(() => -1); s.accused = -1; s.spared = true; this.rec(false, 'Làng không đưa ai ra xử'); this.begin('sentence', this.dur(5, 4), top.length > 1 ? 'Hoà phiếu đề cử. Hôm nay không ai bị xử.' : 'Không ai bị đề cử. Làng tạm tha cho nhau.'); return }
    s.accused = t; s.picks = s.seats.map(() => -1)
    this.begin('defend', this.dur(20, 6), msg('{0} bị {1} phiếu đề cử, phải ra giữa sân.', this.name(t), max))
    this.m[t].talkAt = 1.2; this.m[t].lines = []; if (this.bot(t)) this.plan(t, true)
    for (const i of this.alive()) if (i !== t) { this.m[i].lines = []; this.m[i].talkAt = 1e9 }
    this.ev.push('trial', { a: t })
  }
  private toVerdict() {
    this.yes = []; this.begin('verdict', this.dur(18, 7), msg('Treo hay tha {0}?', this.name(this.state.accused))); this.buzzAll(120)
  }
  private judgeAct(i: number, yes: boolean, sure = true) {
    const s = this.state; if (!s.seats[i].alive || i === s.accused) return
    s.done[i] = sure; this.yes[i] = yes
    if (s.open) s.picks[i] = sure ? Number(yes) : -1
  }
  private endVerdict() {
    const s = this.state, a = s.accused; let up = 0, down = 0
    for (const i of this.alive()) { const v = this.yes[i]; if (i === a || v === null || v === undefined) continue; if (v) up += this.weight(i); else down += this.weight(i); if (s.open) s.picks[i] = Number(v); if (s.open) this.ballots.push({ d: s.day, by: i, kind: 'judge', to: a, yes: v }) }
    s.tally = [up, down]
    const hang = up > down
    s.spared = !hang
    this.rec(false, msg(hang ? 'Làng treo {0} ({1} treo, {2} tha)' : 'Làng tha {0} ({1} treo, {2} tha)', this.name(a), up, down), [a])
    if (hang) for (const i of this.alive()) if (this.yes[i] && i !== a && isWolf(this.roles[a])) { this.good[i]++; if (this.good[i] >= 3) this.feats[i].add('mat') }
    if (!hang) this.feats[a].add('cai')
    this.ev.push(hang ? 'hang' : 'spare', { a })
    this.begin('sentence', this.sceneTime(hang ? 13 : 10, 7), msg(hang ? '{0} bị treo với {1} phiếu treo, {2} phiếu tha.' : '{0} được tha: {1} phiếu treo, {2} phiếu tha.', this.name(a), up, down))
  }
  private endSentence() {
    const s = this.state, a = s.accused
    this.after = 'night'
    if (a < 0 || s.spared) { this.yes = []; this.settle([]); return this.resume() }
    const role = this.roles[a]; let sub: Text = ''
    if (role === 'khung') {
      const list = this.alive().filter((i) => this.yes[i] && i !== a)
      this.haunt = { by: a, list, t: -1 }; this.jester.add(a); this.feats[a].add('khung'); s.seats[a].role = 'khung'; this.ev.push('fool', { a })
      this.rec(false, msg('{0} là Thằng Khùng và đã toại nguyện', this.name(a)), [a]); sub = msg('{0} là Thằng Khùng! Được treo là thắng, đêm nay sẽ kéo theo một người.', this.name(a))
    } else if (role === 'gialang' && !this.powersOff) { this.powersOff = true; s.seats[a].role = 'gialang'; this.ev.push('elder', { a }); this.rec(false, 'Treo Già Làng, cả làng mất phép'); sub = 'Làng đã treo cổ Già Làng! Từ nay dân làng mất hết phép.' }
    this.night = new Set()
    const gone = this.kill([a], false, () => msg('Làng đã treo bạn: {0} phiếu treo, {1} phiếu tha.', s.tally[0], s.tally[1])); this.settle(gone); this.queue = gone; s.fallen = gone; this.yes = []
    this.toWords(); if (sub) s.sub = sub
  }
  private jester = new Set<number>()

  /* ---------- Hết ván ---------- */
  private finish(team: NonNullable<WolfState['win']>['team'], who: number[]) {
    const s = this.state, winners = uniq([...who, ...this.jester])
    s.win = { team, who: winners }
    s.seats.forEach((q, i) => { q.role = this.roles[i]; if (this.first[i] !== this.roles[i]) q.was = this.first[i] })
    for (const i of winners) {
      if (team === 'soi' && s.seats[i].alive && ROLES[this.roles[i]].camp === 'soi') this.feats[i].add('soi')
      if (team === 'yeu' && this.lovers.includes(i)) this.feats[i].add('yeu')
      if (team === 'rieng' && ROLES[this.roles[i]].camp === 'rieng') this.feats[i].add('don')
    }
    s.seats.forEach((q, i) => { if (q.alive && s.day >= 5) this.feats[i].add('lao') })
    s.seats.forEach((_, i) => { this.pts[i] = (winners.includes(i) ? (this.jester.has(i) && !who.includes(i) ? 4 : 4) : 0) + (s.seats[i].alive ? 1 : 0) + this.good[i] + this.bonus[i] })
    const ids = s.seats.map((_, i) => this.ctx.players[i]?.id ?? 'n' + i)
    s.scores = ids.map((id, i) => (this.carried.get(id) ?? 0) + this.pts[i])
    s.titles = s.seats.flatMap((_, i) => [...this.feats[i]].slice(0, 2).map((id) => ({ i, text: msg(ACH.find((a) => a.id === id)!.name) })))
    for (const i of this.ctx.players.keys()) if (!this.ctx.players[i].bot) for (const id of this.feats[i]) this.ctx.setSave('a_' + id, 1, 'max')
    s.recap = this.log.slice(-60)
    const title: Text = { lang: 'Dân làng thắng!', soi: 'Bầy sói thắng!', rieng: msg('{0} thắng một mình!', this.name(who[0] ?? 0)), yeu: 'Đôi tình nhân thắng!', hoa: 'Ván hoà, làng không còn ai.' }[team]
    this.ev.push('win', { a: team })
    this.title = title
    // Kể chừng một giây mỗi việc, người thật bấm thì bỏ qua được
    this.begin('recap', Math.min(75, 9 + s.recap.length * 1.75), title, team === 'hoa' && this.alive().length ? 'Kéo dài quá lâu, đôi bên đành giảng hoà.' : '')
    this.buzzAll([100, 80, 200])
  }
  private title: Text = ''
  private close() {
    if (this.ended) return
    this.ended = true
    const s = this.state; this.begin('over', 0); s.phase = 'over'
    const series = s.matches > 1, last = series && s.match >= s.matches
    const score = series ? s.scores! : this.pts
    const order = s.seats.map((_, i) => i).sort((a, b) => score[b] - score[a])
    const rows: ResultRow[] = order.map((i) => ({ id: this.ctx.players[i]?.id ?? 'n' + i, name: s.seats[i].npc ? tr(s.seats[i].name) : s.seats[i].name, color: s.seats[i].color, rank: 1 + order.filter((j) => score[j] > score[i]).length, detail: msg(s.win!.who.includes(i) ? '{0} · thắng · {1} điểm' : '{0} · {1} điểm', this.role(this.roles[i]), score[i]) }))
    // Bảng điểm: đủ người thật, thêm vài dân máy điểm cao cho đủ tám dòng (làng 16 người không tràn màn hình)
    let spare = 8 - this.ctx.players.length
    const shown = rows.filter((_, k) => order[k] < this.ctx.players.length || spare-- > 0)
    if (series && !last) {
      const carry = new Map(rows.map((r) => [r.id, s.scores![order[rows.indexOf(r)]]])); carry.set('M', s.match)
      return this.ctx.end({ title: msg('Trận {0}/{1}: {2}', s.match, s.matches, this.title), rows: shown, next: { leg: String(s.match) }, nextText: 'Ván tiếp theo', carry: packPoints(carry) })
    }
    this.ctx.end({ title: last ? msg('{0} vô địch làng sau {1} ván!', this.name(order[0]), s.matches) : this.title, rows: shown })
  }

  /* ---------- Những gì máy được biết ---------- */
  know(i: number): Know {
    const s = this.state, role = this.roles[i]
    return {
      me: i, role, day: s.day, alive: s.seats.map((q) => q.alive), claims: s.claims, ballots: this.ballots,
      dead: this.dead.map((d) => ({ ...d, role: s.seats[d.i].role })),
      mates: ROLES[role].camp === 'soi' && role !== 'caotinh' ? s.seats.map((_, j) => j).filter((j) => j !== i && isWolf(this.roles[j])) : role === 'caotinh' ? s.seats.map((_, j) => j).filter((j) => isWolf(this.roles[j])) : [],
      seen: this.seen[i], lover: this.lovers.includes(i) ? this.lovers.find((j) => j !== i)! : -1, noise: this.noise[i], r: this.r,
    }
  }

  /* ---------- Tay cầm ---------- */
  /** Bỏ những người không chọn được, giữ đúng số người mà cách làm này cần. */
  private clean(i: number, step: 1 | 2, p: unknown, m: unknown): { p: number[]; m: number; full: boolean } {
    const t = this.task(i, step), k = typeof m === 'number' && t.modes[m] && !t.modes[m].off ? m : 0, need = t.modes[k].need
    const list = uniq(Array.isArray(p) ? p.slice(0, 4).map((v) => this.int(v)) : []).filter((v) => v >= 0 && t.ban[v] === '').slice(0, need)
    return { p: list, m: k, full: list.length >= need }
  }
  input(id: string, data: any) {
    const i = this.index(id), s = this.state
    if (i < 0 || !data || typeof data !== 'object' || s.phase === 'over' || this.m[i].auto || this.m[i].bot) return
    const q = s.seats[i], a = data.a, now = data.k === s.seq
    if (a === 'note') { const t = this.int(data.t), v = data.v; if (t >= 0 && [0, 1, 2, 3].includes(v)) this.notes[i][t] = v; return }
    if (a === 'chat') {
      if ((s.phase === 'n1' || s.phase === 'n2') && q.alive && isWolf(this.roles[i]) && Number.isInteger(data.v) && CHATS[data.v]) { this.chats.push({ d: s.day, by: i, k: data.v, t: this.int(data.t) }); if (this.chats.length > 40) this.chats.shift() }
      return
    }
    if (a === 'say') {
      const open = s.phase === 'talk' || s.phase === 'defend' || s.phase === 'name' || s.phase === 'verdict' || s.phase === 'dawn'
      if ((q.alive && open) || (s.phase === 'words' && this.queue.includes(i))) this.say(i, { k: data.s, t: data.t, r: data.r })
      return
    }
    if (a === 'mayor') { if (q.alive && !q.mayor && this.power(i) === 'lytruong' && (s.phase === 'talk' || s.phase === 'defend' || s.phase === 'name' || s.phase === 'verdict')) { q.mayor = true; q.role = 'lytruong'; this.ev.push('mayor', { a: i }); this.rec(false, msg('Lý Trưởng {0} đóng triện ra mặt', this.name(i)), [i]) } return }
    if (a === 'boo') { const m = this.m[i], t = s.seq * 1000 + s.t; if (!q.alive && !this.haunt && (s.phase === 'talk' || s.phase === 'name') && (m.shout < 0 || t - m.shout > 12)) { m.shout = t; this.ev.push('boo') } return }
    if (!now) return
    if (a === 'bet') { if (!q.alive && this.betting() && s.phase !== 'words') { const t = this.int(data.v); this.bets[i] = t >= 0 ? (s.seats[t].alive ? t : this.bets[i]) : -1 } return }
    if (a === 'ready') { if (s.phase === 'intro') s.done[i] = true; else if (s.phase === 'words' && this.queue.includes(i)) s.done[i] = true; return }
    if (a === 'night') {
      const jest = !q.alive && this.haunt?.by === i
      if ((s.phase !== 'n1' && s.phase !== 'n2') || (!q.alive && !jest)) return
      const step = s.phase === 'n1' ? 1 : 2, k = this.clean(i, step, data.p, data.m), was = this.picks[i].ok
      this.picks[i] = { p: k.p, m: k.m, ok: data.ok === true && k.full }
      if (!was && this.picks[i].ok && this.task(i, step).k === 'blame') this.chats.push({ d: s.day, by: i, k: 3, t: k.p[0] })
    } else if (a === 'vote') { if (s.phase === 'name' && q.alive) this.nominateAct(i, this.int(data.v), data.ok !== false) }
    else if (a === 'judge') { if (s.phase === 'verdict' && q.alive && i !== s.accused) this.judgeAct(i, data.v === 1, data.ok !== false) }
    else if (a === 'skip') {
      if (s.phase === 'defend' && i === s.accused) s.done[i] = true
      else if ((s.phase === 'talk' && q.alive) || s.phase === 'recap' || s.phase === 'guide') { this.wantSkip.add(i); s.skip = this.wantSkip.size }
    } else if (a === 'more') {
      if (s.phase !== 'talk' || !q.alive || this.extra) return
      this.wantMore.add(i); s.more = this.wantMore.size
      if (s.more >= s.need) { this.extra = true; s.dur += 45; s.time += 45; this.ev.push('more') }
    } else if (a === 'shoot') { const t = this.int(data.v); if (s.phase === 'words' && this.queue.includes(i) && this.canShoot(i) && t >= 0 && s.seats[t].alive) { this.shooter.set(i, t); s.done[i] = data.ok !== false } }
  }

  hud(id: string): unknown {
    const i = this.index(id), s = this.state
    if (i < 0) return null
    const q = s.seats[i], role = this.roles[i], night = s.phase === 'n1' || s.phase === 'n2', wolfish = isWolf(role), jest = !q.alive && this.haunt?.by === i
    const step = s.phase === 'n2' ? 2 : 1, pk = this.picks[i]
    // Đang diễn cảnh trên TV thì điện thoại chưa báo ai chết
    const hidden = (j: number) => {
      if (s.phase !== 'dawn') return false
      const k = s.fallen.indexOf(j)
      return k >= 0 && s.t < fallAt(s.fallen.length, s.dur, k) + 3
    }
    const hush = s.phase === 'dawn' && s.fallen.some(hidden)
    const up = (j: number) => s.seats[j].alive || hidden(j), live = up(i), ghost = !live && !jest && !(s.phase === 'words' && this.queue.includes(i))
    const mates = wolfish || role === 'caotinh' ? s.seats.flatMap((_, j) => (j !== i && isWolf(this.roles[j]) ? [j] : [])) : []
    return {
      ph: s.phase, k: s.seq, time: Math.ceil(s.time), dur: s.dur, day: s.day, me: i, alive: live, role, first: this.first[i] !== role ? this.first[i] : undefined,
      seats: s.seats.map((p, j) => ({ n: p.name, npc: p.npc, c: p.color, p: p.slot, a: up(j), r: up(j) && !p.alive ? null : p.role, mayor: p.mayor })),
      deck: s.deck, mates, lover: this.lovers.includes(i) ? this.lovers.find((j) => j !== i) : -1,
      letters: this.letters[i].filter((l) => !(hush && l.morn && l.d === s.day)).slice(-8), notes: this.notes[i], line: hush ? '' : s.line, sub: s.sub,
      charmed: role === 'thoisao' ? [...this.charmed] : [],
      seen: [...this.seen[i]],
      // Đêm: ai còn sống cũng có cùng một kiểu bảng chọn
      night: night && (q.alive || jest) ? {
        step, p: pk.p, m: pk.m, ok: pk.ok, task: this.task(i, step as 1 | 2),
        // Sói thấy bầy đang chỉ ai
        pals: wolfish ? mates.filter((w) => s.seats[w].alive).map((w) => ({ by: w, t: this.picks[w].p[0] ?? -1, ok: this.picks[w].ok })) : undefined,
      } : undefined,
      chat: night && q.alive && wolfish ? this.chats.filter((c) => c.d === s.day && isWolf(this.roles[c.by])).slice(-4).map((c) => ({ by: c.by, k: c.k, t: c.t })) : undefined,
      done: s.done[i], ready: s.ready, total: s.total, tally: s.tally, spared: s.spared, asked: this.wantSkip.has(i), fallen: hush ? s.fallen.filter((j) => !hidden(j)) : s.fallen, accused: s.accused,
      picks: s.open && s.phase === 'name' ? s.picks : undefined, said: s.seats.map((_, j) => s.claims.filter((c) => c.by === j && c.k === 'role').at(-1)?.r ?? null),
      death: live ? undefined : this.fate[i], bet: ghost ? { t: this.bets[i], on: this.betting(), won: this.won[i], hits: this.hits[i] } : undefined, win: s.win ?? undefined, open: s.open, picked: s.phase === 'name' ? (this.nom[i] ?? -1) : s.phase === 'verdict' ? (this.yes[i] === undefined || this.yes[i] === null ? -1 : Number(this.yes[i])) : -1,
      canMayor: q.alive && !q.mayor && this.power(i) === 'lytruong',
      shoot: s.phase === 'words' && this.queue.includes(i) && this.canShoot(i) ? (this.shooter.get(i) ?? -1) : undefined,
      dying: s.phase === 'words' && this.queue.includes(i),
      more: s.more, skip: s.skip, need: s.need, extra: this.extra,
      // Người đã khuất xem được hết
      all: ghost || s.win ? this.roles : undefined,
      secret: ghost ? this.log.slice(-12) : undefined,
      feats: s.phase === 'recap' || s.phase === 'over' ? [...this.feats[i]] : undefined,
    }
  }
  /** Việc của người này trong lượt đêm. Viết rõ phải làm gì, để làm gì. */
  private task(i: number, step: 1 | 2): Task {
    const s = this.state, ghost = !s.seats[i].alive, role = ghost ? 'khung' : this.power(i), v = this.victim, vic = v >= 0 ? this.name(v) : '?'
    const ban = (self: Text, f: (j: number) => Text = () => '') => s.seats.map((q, j): Text => (!q.alive ? 'Đã chết' : j === i ? self : f(j)))
    const one = (k: Task['k'], ask: Text, why: Text, icon: Ic, go: Text, b = ban('Là bạn'), need = 1): Task => ({ k, ask, why, ban: b, victim: -1, modes: [{ label: '', note: '', icon, go, need: Math.min(need, b.filter((x) => x === '').length) }] })
    if (ghost) { const l = this.haunt?.list ?? []; return one('act', 'Chọn một người để KÉO THEO.', 'Đây là những người đã bỏ phiếu treo bạn. Người bạn chọn sẽ chết vào sáng mai.', 'ghost', 'Kéo {0} theo', s.seats.map((q, j) => (!q.alive ? 'Đã chết' : l.includes(j) ? '' : 'Không treo bạn'))) }
    const mark = (why: Text) => one('mark', 'Chọn người bạn NGHI là sói.', why, 'think', 'Nghi {0}')
    const pack = isWolf(role), rain = s.event === 'mua'
    if (step === 1) {
      if (pack) return one('act', 'Chọn một người để CẮN.', this.wolvesAlive().length > 1 ? 'Cả bầy nên chọn chung một người. Ai bị nhiều sói chọn nhất sẽ chết.' : 'Người này sẽ chết vào sáng mai, trừ khi có ai cứu.', 'fang', 'Cắn {0}', ban('Là bạn', (j) => (isWolf(this.roles[j]) ? 'Cùng bầy' : '')))
      if (role === 'tientri') return one('act', 'Chọn một người để SOI.', rain ? 'Đêm nay mưa to, soi sẽ không thấy gì.' : 'Bạn sẽ biết ngay người đó có phải sói hay không.', 'eye', 'Soi {0}')
      if (role === 'baove') return one('act', 'Chọn một người để BẢO VỆ.', 'Đêm nay sói không cắn được người này. Bạn được tự bảo vệ mình.', 'shield', 'Bảo vệ {0}', ban('', (j) => (j === this.guard ? 'Vừa gác đêm qua' : '')).map((x, j) => (j === i && i === this.guard ? 'Vừa gác đêm qua' : x)))
      if (role === 'satnhan') return s.day % 2 ? one('act', 'Chọn một người để GIẾT.', 'Người này sẽ chết vào sáng mai, trừ khi có ai bảo vệ.', 'knife', 'Giết {0}') : mark('Đêm chẵn bạn không được ra tay. Tên này được ghi vào Sổ của bạn.')
      if (role === 'caotinh') return one('act', 'Chọn một người để ĐÁNH HƠI.', 'Bạn sẽ biết người đó có phép hay không, để chỉ cho bầy sói.', 'nose', 'Đánh hơi {0}', ban('Là bạn', (j) => (isWolf(this.roles[j]) ? 'Cùng phe' : '')))
      if (role === 'codong') return s.seats.some((q) => !q.alive) ? one('act', 'Chọn một người đã chết để GỌI HỒN.', 'Bạn sẽ biết lúc sống họ là vai gì.', 'ghost', 'Gọi hồn {0}', s.seats.map((q, j) => (j === i ? 'Là bạn' : q.alive ? 'Còn sống' : ''))) : mark('Chưa ai chết nên chưa gọi hồn được. Tên này được ghi vào Sổ của bạn.')
      if (role === 'cupid' && s.day === 1) return one('act', 'Chọn HAI người để SE DUYÊN.', 'Một người chết thì người kia chết theo. Bạn được chọn cả chính mình.', 'heart', 'Se duyên {0} và {1}', ban(''), 2)
      if (role === 'ongdo') return one('act', 'Chọn HAI người để SO.', 'Bạn sẽ biết hai người đó cùng phe hay khác phe.', 'scale', 'So {0} với {1}', ban('Là bạn'), 2)
      if (role === 'thoisao') return one('act', 'Chọn HAI người để THỔI MÊ.', 'Khi mọi người còn sống đều bị mê, bạn thắng.', 'flute', 'Thổi mê {0} và {1}', ban('Là bạn', (j) => (this.charmed.has(j) ? 'Đã mê rồi' : '')), 2)
      if (role === 'rinh') return { k: 'act', ask: 'Bạn có muốn hé cửa RÌNH SÓI không?', why: rain ? 'Đêm nay mưa to, rình sẽ không thấy gì.' : 'Rình thì có thể thấy một con sói, nhưng cũng có thể bị sói cắn.', ban: ban('Là bạn'), victim: -1, modes: [{ label: 'Ngủ yên', note: 'An toàn, không biết gì thêm', icon: 'sleep', need: 0, go: 'Ngủ yên đêm nay' }, { label: 'Hé cửa', note: 'Có thể thấy sói, có thể bị cắn', icon: 'door', need: 0, go: 'Hé cửa rình sói' }] }
      return mark(this.powersOff && hasPower(this.roles[i]) ? 'Làng đã treo Già Làng nên bạn mất phép. Tên này được ghi vào Sổ của bạn.' : role === 'phuthuy' && !(this.used.cure && this.used.poison) ? 'Lát nữa bạn mới được dùng thuốc. Tên này được ghi vào Sổ của bạn.' : 'Bạn không có phép ban đêm. Tên này được ghi vào Sổ để sáng mai bàn cho nhanh.')
    }
    if (role === 'phuthuy' && !(this.used.cure && this.used.poison)) {
      const know = !this.used.cure && v >= 0, none: Mode = { label: 'Để dành', note: 'Không dùng thuốc đêm nay', icon: 'sleep', need: 0, go: 'Không dùng thuốc' }
      return { k: 'act', ask: know ? msg('Sói vừa cắn {0}. Bạn làm gì?', v === i ? 'chính bạn' : vic) : 'Bạn có muốn dùng thuốc độc không?', why: 'Mỗi thứ thuốc chỉ dùng được một lần trong cả ván.', ban: ban('Là bạn'), victim: know ? v : -1, modes: [none,
        { label: 'Cứu', note: know ? msg('{0} sẽ sống', v === i ? 'Bạn' : vic) : 'Thuốc cứu', icon: 'heal', need: 0, go: v === i ? 'Tự cứu mình' : msg('Cứu {0}', vic), left: this.used.cure ? 0 : 1, ...(this.used.cure ? { off: 'Đã dùng hết' } : v < 0 && { off: 'Không ai bị cắn' }) },
        { label: 'Đầu độc', note: 'Người bạn chọn sẽ chết', icon: 'poison', need: 1, go: 'Đầu độc {0}', left: this.used.poison ? 0 : 1, ...(this.used.poison && { off: 'Đã dùng hết' }) }] }
    }
    if (pack) {
      const b = ban('Là bạn', (j) => (isWolf(this.roles[j]) ? 'Cùng bầy' : this.frenzyNow && j === v ? 'Đã bị cắn' : '')), mad = this.frenzyNow
      if (role === 'soichua' && !this.used.infect && v >= 0) return { k: 'act', ask: mad ? 'Bầy nổi điên! Chọn thêm một người để CẮN.' : msg('Bạn muốn làm gì với {0}?', vic), why: 'Bạn chỉ được biến người thành sói một lần trong cả ván.', ban: b, victim: v, modes: [{ label: 'Cắn chết', note: msg('{0} chết vào sáng mai', vic), icon: 'fang', need: mad ? 1 : 0, go: mad ? 'Cắn thêm {0}' : msg('Cắn chết {0}', vic) }, { label: 'Biến thành sói', note: msg('{0} sống và nhập bầy', vic), icon: 'moon', need: mad ? 1 : 0, go: mad ? msg('Lây {0}, cắn thêm {1}', vic, '{0}') : msg('Biến {0} thành sói', vic), left: 1 }] }
      if (mad) return { ...one('act', 'Bầy nổi điên! Chọn thêm một người để CẮN.', 'Sói Con đã chết nên đêm nay bầy được cắn hai người.', 'fang', 'Cắn thêm {0}', b), victim: v }
      return { ...one('blame', 'Chọn người để ĐỔ TỘI sáng mai.', msg('Bầy sẽ cắn {0}. Cả bầy cùng đổ tội cho một người thì làng dễ tin hơn.', vic), 'point', 'Đổ tội cho {0}', b.map((x, j) => (j === v ? 'Đã bị cắn' : x))), victim: v }
    }
    return one('guess', 'Đoán xem đêm nay AI GẶP NẠN.', 'Đoán trúng người chết đêm nay thì bạn được 1 điểm.', 'star', 'Đoán là {0}', ban(''))
  }

  snapshot(): WolfState { return this.state }
  setOnline(id: string, online: boolean) {
    const i = this.index(id); if (i < 0) return
    this.m[i].auto = !online
    if (!online && (this.state.phase === 'talk')) { this.plan(i); this.m[i].talkAt = this.state.t + 3 }
  }
}
