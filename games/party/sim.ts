/** Điều phối hội làng: hội cờ, chơi lẻ, giải đấu, hợp sức và chợ chớp nhoáng. */
import { EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type ResultRow, type Rng, type Save, type Text } from '@arcade/sdk'
import { Arena, blank, clean, edges, newPlayer, teamOf, TEAM, type Obj, type Pad, type Pl, type PoseName, type Theme } from './core'
import { BoardGame, type BoardState, type Request } from './board'
import { MINIS, miniById } from './mini'
import { MICROS, microTime, type Micro } from './micro'

const { max, min, floor } = Math
export const HATS = [{ n: 'Đầu trần', need: 0 }, { n: 'Nón lá', need: 0 }, { n: 'Khăn đóng', need: 3 }, { n: 'Vòng hoa sen', need: 6 }, { n: 'Đầu lân', need: 10 }, { n: 'Mũ trạng', need: 16 }, { n: 'Vương miện', need: 26 }]
export const MEDAL = ['', '🥉', '🥈', '🥇']
export const medalOf = (id: string, score: number) => miniById(id).medals.filter((v) => score >= v).length
const NPC = ['Chú Tễu', 'Cô Mơ', 'Bác Đồ', 'Anh Khoai'], NPC_C = ['#c8b48a', '#a9c48a', '#8ab4c4', '#c4a0b4']
const POINTS = [10, 7, 5, 4, 3, 2, 1, 1]
/** Trò không hợp để cả làng góp điểm chung. */
const NOT_COOP = ['soi', 'phao', 'noithach', 'noibanh']
export interface Actor { id: string; n: string; c: string; slot: number; x: number; y: number; z: number; ry: number; pose: PoseName; score: number; tm: number; out: number; txt: Text; car: string; hat: number }
export interface Row { id: string; rank: number; add: Text }
export interface MicroState { n: number; say: string; icon: string; step: 'say' | 'do' | 'res'; t: number; dur: number; lives: number[]; res: number[]; done: number[]; tv: Text; boss: boolean }
export interface PartyGame {
  mode: string; phase: 'intro' | 'count' | 'play' | 'result' | 'board' | 'micro' | 'over'; t: number; left: number
  mini: string; theme: Theme; who: string[]; p: Actor[]; o: Obj[]; note: Text; big: Text; bars: [Text, number, string][] | null; dark: boolean; rain: boolean; red: boolean
  ready: string[]; table: Row[]; hearts: number; stage: number; stages: number; goal: Text; /** Ống kính riêng của trò: vị trí rồi điểm nhìn. */ view?: number[] | null; board: (BoardState & { look?: [number, number] }) | null; micro: MicroState | null; ev: GameEvent[]
}
export class PartySim implements GameHost<PartyGame> {
  state: PartyGame
  ev = new EventLog()
  r: Rng
  lvl: number
  p: Pl[] = []
  G!: Arena
  board: BoardGame | null = null
  private who: Pl[] = []
  private rd = new Map<string, number>()
  private bets = new Map<string, number>()
  private queue: string[] = []
  private pts = new Map<string, number>()
  private from: 'any' | 'duel' = 'any'
  private save: Save
  private micro: { m: Micro; D: any; s: any[]; plan: number[] } | null = null
  private bag: Micro[] = []

  constructor(private ctx: HostCtx, save: Save = {}) {
    const o = ctx.options
    this.save = { ...save }; this.r = rng(ctx.seed); this.lvl = ({ easy: 0, mid: 1, hard: 2 } as Record<string, number>)[o.level] ?? 1
    this.p = ctx.players.map((p) => newPlayer(p.id, p.name, p.color, p.slot, p.bot))
    for (const p of this.p) p.hat = p.bot ? [1, 0, 1, 3, 0, 1, 2, 4][p.slot % 8] : 1
    const mode = ['board', 'free', 'tour', 'coop', 'quick'].includes(o.mode) ? o.mode : 'board'
    this.state = { mode, phase: 'intro', t: 0, left: 0, mini: '', theme: 'yard', who: [], p: [], o: [], note: '', big: '', bars: null, dark: false, rain: false, red: false, ready: [], table: [], hearts: 3, stage: 0, stages: 0, goal: '', board: null, micro: null, ev: this.ev.list }
    if (mode === 'board') {
      this.fill(4)
      this.board = new BoardGame(this.p, o.board ?? 'lang', Number(o.turns) || 8, Number(o.goal) || 0, this.r, this.lvl, this.ev, (p, v) => this.buzz(p, v), ({ mid: 1.35, fast: 1.8 } as Record<string, number>)[o.pace] ?? 1)
      this.state.phase = 'board'; this.state.board = this.board.s; this.state.theme = 'field'
    } else if (mode === 'quick') this.startQuick()
    else {
      const n = mode === 'free' ? 1 : mode === 'coop' ? 5 : Math.max(1, Number(o.count) || 5)
      const pool = MINIS.filter((m) => (mode === 'coop' ? (m.kind === 'ffa' || m.kind === 'coop') && !NOT_COOP.includes(m.id) || m.id === 'noibanh' : true))
      if (mode === 'free' && MINIS.some((m) => m.id === o.game)) this.queue = [o.game]
      else for (let i = 0; i < n; i++) this.queue.push(this.pickMini(pool.filter((m) => !this.queue.includes(m.id)).map((m) => m.id)))
      // Hợp sức luôn mở đầu hoặc kết thúc bằng một trò phải chung tay thật
      if (mode === 'coop' && !this.queue.some((id) => miniById(id).kind === 'coop')) this.queue[2] = this.pickMini(['kieu', 'noibanh', 'cua'])
      this.state.stages = this.queue.length; this.startMini(this.queue[0])
    }
    this.sync()
  }
  /** Thiếu người thì dân làng vào cho đủ. */
  private fill(n: number) { while (this.p.length < n) { const i = this.p.filter((p) => p.npc).length; this.p.push(newPlayer('npc' + i, NPC[i], NPC_C[i], 8 + i, true, true)) } }
  private buzz(p: Pl, v: number | number[]) { if (!p.bot && !p.off) this.ctx.vibrate(p.id, v) }
  private put(k: string, v: number, best?: 'max') { if (best && (this.save[k] ?? -1e9) >= v) return; this.save[k] = v; this.ctx.setSave(k, v, best) }
  /** Lâu chưa chơi thì được ưu tiên, khỏi lặp lại trò vừa gặp. */
  private pickMini(pool: string[]) {
    const l = [...pool].map((id) => ({ id, k: (this.save['s_' + id] ?? 0) + this.r() * 0.5 })).sort((a, b) => a.k - b.k)
    const id = l[floor(this.r() * Math.max(1, Math.ceil(l.length / 3)))].id
    const seq = (this.save.seq ?? 0) + 1; this.put('seq', seq); this.put('s_' + id, seq)
    return id
  }

  private reset(who: Pl[]) {
    for (const p of who) Object.assign(p, { x: 0, y: 0, z: 0, ry: 0, pose: 'idle', vx: 0, vz: 0, score: 0, out: 0, tm: -1, txt: '', st: 0, car: '', v: {}, ai: { t: this.r() * 0.3, tx: 0, ty: 0, n: -1, m: 0 } }), (p.in = { ...blank(), a: p.in.a, b: p.in.b, k: p.in.k, s: p.in.s, p: p.in.p }), (p.seen = { ...p.in })
  }
  private arena(practice: boolean) {
    const m = miniById(this.state.mini)
    this.reset(this.who)
    this.G = new Arena(this.who, rng(floor(this.r() * 1e9)), this.lvl, m.time, this.ev, (id, v) => this.ctx.vibrate(id, v))
    this.G.practice = practice
    m.setup(this.G)
  }
  startMini(id: string, who?: Pl[]) {
    const s = this.state, m = miniById(id)
    if (!who) {
      const need = m.kind === 'duel' || m.id === 'cua' ? this.p.length + (this.p.length % 2) : m.kind === 'coop' ? 1 : 2
      // Dân làng chỉ vào khi trò cần, hội cờ thì ai cũng đã có mặt
      if (!this.board) { this.p = this.p.filter((p) => !p.npc); this.fill(need); who = this.p } else { const extra: Pl[] = []; for (let i = this.p.length; i < need; i++) extra.push(newPlayer('npc9', NPC[3], NPC_C[3], 11, true, true)); who = [...this.p, ...extra] }
    }
    this.who = who; s.mini = id; s.theme = m.look; s.phase = 'intro'; s.t = this.board ? 30 : 40; s.ready = []; s.table = []; this.bets.clear()
    s.goal = s.mode === 'coop' && m.kind !== 'coop' ? msg('Cả làng cần trung bình {0} điểm', m.medals[0]) : ''
    this.arena(true); this.ev.push('intro', { a: id })
  }
  private beginPlay() { const s = this.state; this.arena(false); s.phase = 'count'; s.t = 3.2; this.ev.push('count') }

  input(id: string, d: any) {
    const p = this.p.find((q) => q.id === id); if (!p) return
    const i = clean(d); p.in = i
    const rd = Number(d?.rd) | 0, last = this.rd.get(id) ?? 0
    if (rd !== last) { this.rd.set(id, rd); if (rd > last && this.state.phase === 'intro' && !this.state.ready.includes(id)) this.state.ready.push(id) }
    const hat = Number(d?.hat); if (d?.hat !== undefined && Number.isInteger(hat) && HATS[hat] && this.wins(p) >= HATS[hat].need) p.hat = hat
  }
  private wins(p: Pl) { return this.save['w:' + p.name] ?? 0 }
  setOnline(id: string, on: boolean) {
    const p = this.p.find((q) => q.id === id); if (!p) return
    p.off = !on
    // Vào lại thì bộ đếm trên điện thoại bắt đầu từ đầu
    if (on) { p.in = blank(); p.seen = blank(); this.rd.delete(id) }
  }

  step(dt: number) {
    const s = this.state; s.t -= dt
    if (s.phase === 'board') { for (const p of this.p) edges(p); this.boardStep(dt) }
    else if (s.phase === 'intro') {
      this.play(dt)
      if (this.G.over || this.G.t >= this.G.time) this.arena(true)
      this.spectate()
      const waiting = this.p.filter((p) => !p.bot && !p.off && !s.ready.includes(p.id))
      // Toàn máy thì xem giới thiệu vài giây rồi vào
      if (s.t <= 0 || (!waiting.length && this.G.t > (this.p.some((p) => !p.bot) ? 0.5 : 2.5))) this.beginPlay()
    } else if (s.phase === 'count') { this.spectate(); if (s.t <= 0) { s.phase = 'play'; this.ev.push('go') } }
    else if (s.phase === 'play') { this.spectate(); this.play(dt); if (this.G.over || this.G.t >= this.G.time) this.finish() }
    else if (s.phase === 'result') { for (const p of this.who) { p.y = max(0, p.y - dt * 6) } if (s.t <= 0) this.next() }
    else if (s.phase === 'micro') this.microStep(dt)
    this.sync()
  }
  private play(dt: number) {
    const G = this.G, m = miniById(this.state.mini)
    G.t += dt
    for (const p of this.who) { if (G.isBot(p)) m.bot(G, p, dt); edges(p) }
    m.step(G, dt)
  }
  /** Người ngoài cuộc đấu đặt cửa. */
  private spectate() {
    if (this.from !== 'duel' || !this.board) return
    for (const p of this.p) if (!this.who.includes(p)) {
      edges(p)
      if (this.state.phase !== 'play' && !this.bets.has(p.id)) { if (p.bot || p.off) this.bets.set(p.id, floor(this.r() * 2)); else if (p.pk === 0 || p.pk === 1) this.bets.set(p.id, p.pk) }
    }
  }
  private boardStep(dt: number) {
    const cur = this.board!.s.cur; if (cur >= 0) this.board!.roam(dt, this.p[cur])
    const q: Request = this.board!.step(dt, this.p)
    if (!q) return
    if (q.mini === 'end') return this.end()
    if (q.mini === 'duel') { this.from = 'duel'; this.startMini(this.pickMini(['vat', 'gay']), q.who); return }
    this.from = 'any'
    this.startMini(this.pickMini(MINIS.filter((m) => m.kind !== 'duel').map((m) => m.id)))
  }

  /** Thứ hạng của từng người trong trò vừa xong. */
  ranks(): number[] {
    const G = this.G, m = miniById(this.state.mini), L = this.who
    let v: number[]
    if (G.d.ts) v = L.map((p) => G.d.ts[p.tm] ?? 0)
    else if (m.kind === 'team') v = L.map((p) => { const t = teamOf(G, p.tm); return t.reduce((n, q) => n + q.score, 0) / t.length })
    else if (m.kind === 'coop') v = L.map(() => 0)
    else v = L.map((p) => Math.round(p.score * 10) + (p.out ? min(0.9, p.out / 1000) : 0.95))
    return v.map((x) => 1 + v.filter((y) => y > x + 1e-9).length)
  }
  private finish() {
    const s = this.state, G = this.G, m = miniById(s.mini), L = this.who
    for (const p of L) p.score = Math.round(p.score)
    const rank = this.ranks(), draw = rank.every((r) => r === 1) && m.kind !== 'coop'
    const coopWin = m.kind === 'coop' ? !!G.d.win : L.reduce((n, p) => n + p.score, 0) / L.length >= m.medals[0]
    s.phase = 'result'; s.t = 6; this.ev.push('end')
    L.forEach((p, i) => {
      p.pose = (s.mode === 'coop' ? coopWin : m.kind === 'coop' ? coopWin : rank[i] === 1 && !draw) ? 'cheer' : rank[i] === 1 ? 'idle' : 'sad'; p.y = 0; p.txt = ''; p.car = ''
      if (p.bot || p.off || p.npc) return
      const med = medalOf(s.mini, p.score)
      this.put('r_' + s.mini, p.score, 'max'); if (med) this.put('m_' + s.mini, med, 'max')
      if (rank[i] === 1 && !draw && (m.kind !== 'coop' || coopWin)) this.put('w:' + p.name, this.wins(p) + 1)
    })
    const add = L.map((p, i): Text => msg('{0} điểm', p.score))
    s.note = m.kind === 'coop' ? (coopWin ? 'Cả làng làm được rồi!' : 'Chưa được, lần sau nhé') : draw ? 'Hoà!' : G.d.ts || m.kind === 'team' ? this.teamNote(rank) : msg('{0} thắng!', L.filter((_, i) => rank[i] === 1).map((p) => p.name).join(', '))
    s.big = ''
    if (s.mode === 'tour') L.forEach((p, i) => { if (p.npc) return; const n = draw ? 4 : POINTS[rank[i] - 1] ?? 1; this.pts.set(p.id, (this.pts.get(p.id) ?? 0) + n); add[i] = msg('+{0}, tổng {1}', n, this.pts.get(p.id)!) })
    else if (s.mode === 'coop') { if (!coopWin) s.hearts--; s.note = coopWin ? 'Cả làng qua ải!' : msg('Trượt ải, còn {0} tim', s.hearts) }
    else if (this.board) {
      if (this.from === 'duel') {
        const a = L[0], b = L[1], w = a.score === b.score ? -1 : a.score > b.score ? this.p.indexOf(a) : this.p.indexOf(b)
        this.board.duelDone(w)
        for (const [id, side] of this.bets) if (w >= 0 && this.p.indexOf(L[side]) === w) this.board.coins(this.p.findIndex((p) => p.id === id), 3)
        L.forEach((p, i) => (add[i] = rank[i] === 1 && !draw ? this.board!.staked ? msg('+1 cúp') : msg('{0} xu', '+14') : ''))
      } else {
        const coins = this.p.map((p) => { const i = L.indexOf(p); if (m.kind === 'coop') return coopWin ? 9 : 3; if (m.kind === 'team') return rank[i] === 1 ? 10 : 4; if (m.kind === 'one') return rank[i] === 1 ? (p.tm ? 14 : 6) : 2; return [12, 9, 7, 6, 5, 4, 3, 3][rank[i] - 1] ?? 3 })
        this.board.reward(this.p.map((p) => rank[L.indexOf(p)] ?? 9), coins)
        L.forEach((p, i) => { const k = this.p.indexOf(p); add[i] = k >= 0 ? msg('+{0} xu', coins[k]) : '' })
      }
    }
    s.table = L.map((p, i) => ({ id: p.id, rank: rank[i], add: add[i] })).sort((a, b) => a.rank - b.rank)
  }
  private teamNote(rank: number[]): Text {
    const w = this.who.find((_, i) => rank[i] === 1)!
    if (miniById(this.state.mini).kind === 'one') return w.tm === 1 ? msg('{0} bắt sạch đàn dê!', w.name) : 'Đàn dê thoát hết!'
    return msg('{0} thắng!', msg(TEAM[w.tm]))
  }
  private next() {
    const s = this.state
    if (this.board) {
      s.phase = 'board'; s.theme = 'field'; s.o = []; s.who = []; this.who = []
      if (this.from === 'duel') { this.from = 'any'; return }
      const q = this.board.afterMini(); if (q?.mini === 'end') this.end()
      return
    }
    s.stage++
    if (s.stage >= this.queue.length || (s.mode === 'coop' && s.hearts <= 0)) return this.end()
    this.startMini(this.queue[s.stage])
  }

  private end() {
    const s = this.state; s.phase = 'over'
    const humans = this.p.filter((p) => !p.npc)
    const row = (p: Pl, rank: number, detail: Text): ResultRow => ({ id: p.id, name: p.name, color: p.color, rank, detail })
    const rankBy = (v: (p: Pl) => number, detail: (p: Pl) => Text) => humans.map((p) => row(p, 1 + humans.filter((q) => v(q) > v(p)).length, detail(p))).sort((a, b) => a.rank - b.rank)
    const champ = (rows: ResultRow[]) => { const w = rows.filter((r) => r.rank === 1); for (const r of w) { const p = this.p.find((q) => q.id === r.id)!; if (!p.bot && humans.length > 1) this.put('w:' + p.name, this.wins(p) + 1) } return w.length > 1 && w.length === rows.length ? 'Hoà!' : msg('{0} vô địch hội làng!', w.map((r) => r.name).join(', ')) }
    let rows: ResultRow[], title: Text
    if (this.board) {
      const b = this.board; rows = rankBy((p) => b.standing(this.p.indexOf(p)), (p) => { const q = b.s.seats[this.p.indexOf(p)]; return msg('{0} cúp, {1} xu', q.cups, q.coins) }); title = champ(rows)
      this.put('boards', (this.save.boards ?? 0) + 1); this.put('b_' + b.B.id, 1)
    } else if (s.mode === 'tour') { rows = rankBy((p) => this.pts.get(p.id) ?? 0, (p) => msg('{0} điểm', this.pts.get(p.id) ?? 0)); title = champ(rows) }
    else if (s.mode === 'coop') {
      const done = s.stage, ok = s.hearts > 0
      if (ok) this.put('coop', s.hearts, 'max')
      rows = humans.map((p) => row(p, 1, msg('qua {0} ải', done))); title = ok ? msg('Cả làng thắng hội với {0} tim!', s.hearts) : 'Hết tim rồi, hội sau làm lại!'
    } else if (s.mode === 'quick') {
      const lives = s.micro!, v = (p: Pl) => lives.done[this.p.indexOf(p)] * 10 + lives.lives[this.p.indexOf(p)]
      rows = rankBy(v, (p) => msg('qua {0} trò', lives.done[this.p.indexOf(p)]))
      const best = max(0, ...this.p.map((p, i) => (p.bot ? 0 : lives.done[i])))
      this.put('quick', best, 'max')
      title = humans.length === 1 ? msg('Bạn qua được {0} trò!', best) : champ(rows)
    } else {
      const rank = this.ranks(), m = miniById(s.mini)
      rows = humans.map((p) => { const i = this.who.indexOf(p), med = medalOf(s.mini, p.score); return row(p, rank[i], msg('{0} điểm {1}', p.score, MEDAL[med])) }).sort((a, b) => a.rank - b.rank)
      title = m.kind === 'coop' ? (this.G.d.win ? 'Cả làng làm được rồi!' : 'Chưa được, lần sau nhé') : s.note
    }
    this.ev.push('over')
    this.ctx.end({ title, rows, ...(s.mode === 'free' ? { next: { game: 'rand' }, nextText: 'Trò khác' } : {}) })
  }

  private startQuick() {
    const s = this.state; s.phase = 'micro'; s.theme = 'night'; s.mini = ''
    this.who = this.p; this.reset(this.p)
    this.p.forEach((p, i) => { p.x = (i - (this.p.length - 1) / 2) * min(2.4, 17 / this.p.length); p.z = 2 })
    s.micro = { n: 0, say: 'Chuẩn bị!', icon: 'eye', step: 'say', t: -2.5, dur: 1, lives: this.p.map(() => 4), res: this.p.map(() => 0), done: this.p.map(() => 0), tv: '', boss: false }
    this.G = new Arena(this.p, this.r, this.lvl, 9999, this.ev, (id, v) => this.ctx.vibrate(id, v))
  }
  private nextMicro() {
    const M = this.state.micro!, boss = M.n > 0 && M.n % 10 === 9
    let m: Micro
    if (boss) m = MICROS.filter((x) => x.boss)[floor(M.n / 10) % 3]
    else { if (!this.bag.length) this.bag = this.G.shuffle(MICROS.filter((x) => !x.boss)); m = this.bag.pop()! }
    const D = m.make(this.G), dur = microTime(m, M.n)
    this.micro = { m, D, s: this.p.map(() => ({})), plan: this.p.map(() => (this.G.r() < [0.74, 0.86, 0.95][this.lvl] - M.n * 0.004 - (boss ? 0.1 : 0) ? 1 : 0)) }
    Object.assign(M, { say: m.say, icon: m.icon, step: 'say', t: 0, dur, boss: !!m.boss, res: this.p.map(() => 0), tv: '' })
    this.p.forEach((p) => { p.in = { ...blank(), a: p.in.a, b: p.in.b, k: p.in.k, s: p.in.s, p: p.in.p }; p.seen = { ...p.in } })
    this.ev.push('micro', { a: m.boss ? 'boss' : '' })
  }
  private microStep(dt: number) {
    const M = this.state.micro!, q = this.micro
    M.t += dt; this.G.t += dt
    const alive = this.p.map((_, i) => M.lives[i] > 0)
    if (M.step === 'say') {
      if (!q) { if (M.t >= 0) this.nextMicro(); return }
      for (const p of this.p) edges(p)
      if (M.t >= (q.m.boss ? 1.8 : max(0.6, 1.1 - M.n * 0.02))) { M.step = 'do'; M.t = 0 }
    } else if (M.step === 'do') {
      this.p.forEach((p, i) => {
        if (!alive[i] || M.res[i]) { edges(p); return }
        if (this.G.isBot(p)) { if (q!.plan[i]) q!.m.solve(q!.D, q!.s[i], p, this.G, M.t - p.slot * 0.03); else if (q!.m.hold && M.t > 0.8) { if (q!.m.id === 'ne') p.in.x = 0; else p.in.a++ } }
        edges(p)
        const win = q!.m.act(q!.D, q!.s[i], p, M.t, dt)
        if (win !== undefined) { M.res[i] = win ? 1 : -1; this.ev.push('s', { a: win ? 'ok' : 'glass' }); this.buzz(p, win ? 30 : [120, 60, 120]) }
      })
      M.tv = q!.m.tv?.(q!.D, M.t) ?? ''
      const all = this.p.every((_, i) => !alive[i] || M.res[i])
      // Chờ thêm một chút cho gói tin trễ
      if (M.t >= M.dur + 0.2 || (all && M.t > 0.8)) {
        this.p.forEach((p, i) => { if (!alive[i]) return; if (!M.res[i]) M.res[i] = q!.m.hold ? 1 : -1; if (M.res[i] > 0) { M.done[i]++; if (q!.m.boss) M.lives[i] = min(4, M.lives[i] + 1) } else { M.lives[i]--; if (!M.lives[i]) this.buzz(p, 400) } p.pose = M.res[i] > 0 ? 'cheer' : 'sad'; p.score = M.done[i] })
        M.step = 'res'; M.t = 0
      }
    } else if (M.t >= 1.3) {
      const left = M.lives.filter((l) => l > 0).length
      if (!left || (this.p.length > 1 && left === 1 && M.n >= 4) || M.n >= 59) return this.end()
      M.n++; this.p.forEach((p, i) => (p.pose = M.lives[i] > 0 ? 'idle' : 'limp')); this.nextMicro()
    }
  }

  private sync() {
    const s = this.state, G = this.G, live = s.phase !== 'board'
    if (this.board) { s.board = this.board.s; s.board.look = [this.board.look.x, this.board.look.z] }
    // TV của chủ phòng vẽ thẳng từ state, nên danh sách người phải luôn nằm sẵn trong đó
    s.p = [...this.p, ...this.who.filter((p) => !this.p.includes(p))].map((p) => this.actor(p))
    s.who = live ? this.who.map((p) => p.id) : []
    if (!G || !live) { s.view = null; s.o = []; s.bars = null; s.big = ''; s.dark = s.rain = s.red = false; s.left = 0; if (s.phase === 'board') s.note = ''; return }
    if (s.phase !== 'result') { s.note = G.note; s.big = G.big }
    s.view = G.d.view ?? null; s.o = G.o; s.left = Math.ceil(G.left); s.bars = G.d.bars ?? null; s.dark = !!G.d.dark && s.phase === 'play'; s.rain = !!G.d.rain; s.red = !!G.d.red
  }

  private actor(p: Pl): Actor { const r = (v: number) => Math.round(v * 100) / 100; return { id: p.id, n: p.name, c: p.color, slot: p.slot, x: r(p.x), y: r(p.y), z: r(p.z), ry: r(p.ry), pose: p.pose, score: r(p.score), tm: p.tm, out: r(p.out), txt: p.txt, car: p.car, hat: p.hat } }
  snapshot(): PartyGame {
    const s = this.state, r = (v: number) => Math.round(v * 100) / 100
    const b = s.board && s.phase === 'board' ? { ...s.board, t: r(s.board.t), clock: r(s.board.clock), seats: s.board.seats.map((q) => ({ ...q, hop: r(q.hop), items: [...q.items] })), aim: s.board.aim ? { ...s.board.aim, a: r(s.board.aim.a), x: r(s.board.aim.x), z: r(s.board.aim.z) } : null, act: s.board.act ? { ...s.board.act, t: r(s.board.act.t) } : null, look: [r(this.board!.look.x), r(this.board!.look.z)] as [number, number] } : null
    return { ...s, t: r(s.t), p: s.p.map((a) => ({ ...a })), o: s.o.map((o) => ({ ...o, x: r(o.x), y: r(o.y), z: r(o.z), r: r(o.r), s: r(o.s), v: o.v === undefined ? undefined : r(o.v) })), bars: s.bars?.map(([a, v, c]) => [a, r(v), c]) ?? null, ready: [...s.ready], table: [...s.table], board: b, micro: s.micro ? { ...s.micro, t: r(s.micro.t), lives: [...s.micro.lives], res: [...s.micro.res], done: [...s.micro.done] } : null, ev: [...s.ev] }
  }

  hud(id: string): Hud {
    const s = this.state, p = this.p.find((q) => q.id === id)
    const base: Hud = { phase: s.phase, pad: { ui: 'wait' }, score: 0, ready: s.ready.includes(id), hat: p?.hat ?? 0, wins: p ? this.wins(p) : 0, key: s.mini + s.phase }
    if (!p) return base
    if (s.phase === 'board') { const i = this.p.indexOf(p); return { ...base, pad: this.board!.pad(i), key: 'b' + this.board!.s.round + this.board!.s.sub + this.board!.s.cur + this.board!.s.map } }
    if (s.phase === 'micro') {
      const M = s.micro!, i = this.p.indexOf(p), q = this.micro
      const out = M.lives[i] <= 0
      const pad: Pad = out ? { ui: 'wait', big: '💤', hint: 'Hết mạng, cổ vũ cho bạn bè nào' } : M.step === 'do' && !M.res[i] && q ? q.m.pad(q.D, q.s[i], M.t) : { ui: 'wait', big: M.step === 'say' ? msg(M.say) : M.res[i] > 0 ? '✔' : M.res[i] < 0 ? '✖' : '...' }
      if (pad.meter !== undefined) pad.meter = Math.round(pad.meter * 40) / 40
      return { ...base, pad: { ...pad, hint: pad.hint ?? (M.step === 'do' && !out ? msg(M.say) : undefined) }, lives: M.lives[i], score: M.done[i], key: 'm' + M.n + M.step }
    }
    if (s.phase === 'over') return { ...base, pad: { ui: 'wait', hint: 'Hội tan, xem bảng vàng trên TV' } }
    const m = miniById(s.mini), inside = this.who.includes(p)
    base.name = m.name
    if (s.phase === 'result') { const row = s.table.find((t) => t.id === id); return { ...base, pad: { ui: 'wait', big: row ? msg('Hạng {0}', row.rank) : '', hint: row?.add || s.note } } }
    if (!inside) {
      const bet = this.bets.get(id)
      return { ...base, rule: m.rule, pad: s.phase === 'play' ? { ui: 'wait', hint: 'Xem hai bên đấu trên TV' } : { ui: 'pick', cols: 2, hint: 'Đoán ai thắng, trúng được 3 xu', items: this.who.map((q, i) => ({ t: q.name, c: q.color, on: bet === i, off: bet !== undefined })) } }
    }
    let pad: Pad = s.phase === 'count' ? { ui: 'wait', big: String(Math.max(1, Math.ceil(s.t))), hint: m.rule } : m.pad(this.G, p)
    if (pad.meter !== undefined) pad = { ...pad, meter: Math.round(pad.meter * 40) / 40 }
    if (pad.draw) pad = { ...pad, draw: pad.draw.map((d) => ({ ...d, x: Math.round(d.x * 200) / 200, y: Math.round(d.y * 200) / 200 })) }
    return { ...base, pad, score: Math.round(p.score), rule: s.phase === 'intro' ? m.rule : undefined, goal: s.goal || undefined, key: s.mini + s.phase + pad.ui }
  }
}
export interface Hud { phase: string; pad: Pad; score: number; ready: boolean; hat: number; wins: number; key: string; name?: string; rule?: string; goal?: Text; lives?: number }
