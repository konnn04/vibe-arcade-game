import { clamp, damp, EventLog, msg, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { think } from './brain'
import { ARENAS, B, COMBOS, FIGHTERS, moveOf, PET, SKINS, WALL, type Arena, type Move, type MoveId } from './moves'

export type St = 'free' | 'move' | 'dash' | 'stun' | 'air' | 'down' | 'ko' | 'win'
export type Mode = 'versus' | 'tower' | 'team' | 'train'
export interface F {
  id: string; c: number; x: number; y: number; f: 1 | -1; hp: number; max: number; en: number; st: St; mv: MoveId | ''; k: number; wk: number; gd: boolean; cr: boolean; dz: number; co: number; big: number
  /** Thế đỡ 0..100, vỡ thì choáng. */ gm: number; /** Máu còn hồi được khi ngồi ngoài. */ red: number; /** Đang nhiễm điện, giây. */ sk: number; /** Mức gồng 0..1. */ ch: number; /** Chiêu cường hoá. */ ex: boolean; sn: number
}
export interface Bolt { id: number; x: number; y: number; r: number; c: string; f: number; t?: 'trap' | 'pillar' | 'carrot' }
export interface Member { id: string; c: number; hp: number; max: number; red: number; sn: number }
export interface Helper { id: number; side: number; c: number; x: number; y: number; f: 1 | -1; k: number; sn: number }
export interface FightGame {
  layers: number; regen: number; mode: Mode; phase: 'pick' | 'intro' | 'fight' | 'ko' | 'over'; t: number; clock: number; arena: Arena; floor: number; floors: number
  round: number; rounds: [number, number]; need: number; goal: number; f: F[]; bolts: Bolt[]; queue: string[]; wins: Record<string, number>; pick: Record<string, number>; ok: string[]; freeze: number; note: Text; foe: Text; ev: GameEvent[]
  /** Màu lông đã chọn và độ thành thạo từng con. */ skin: Record<string, number>; xp: number[]
  /** Đấu đội: danh sách hai bên, người đang đứng sàn, hồi chiêu đổi người và hỗ trợ. */ team: Member[][] | null; act: number[]; cd: number[]; as: number[]; help: Helper[]; picks: Record<string, number[]>; size: number
  /** Luyện tập: kiểu hình nộm, thử thách đã xong, chuỗi đòn vừa đánh. */ dummy: Dummy; done: number[]; seq: MoveId[]; dmg: number
  /** Đang quay cận cảnh tuyệt chiêu của bên nào. */ cine: number; /** Đoạn cận cảnh này dài mấy giây: lần đầu dài, các lần sau ngắn lại. */ cineD: number
}
export type Dummy = 'stand' | 'crouch' | 'block' | 'attack' | 'jump' | 'bot'
export const DUMMIES: Dummy[] = ['stand', 'crouch', 'block', 'attack', 'jump', 'bot']
export interface In { mx: number; my: number; /** Hướng cần gạt đúng lúc bấm đòn; máy chơi không gửi. */ ax?: number; ay?: number; g: boolean; sh: boolean; l: number; h: number; s: number; t: number; seen: { l: number; h: number; s: number; t: number } }
export interface X {
  vx: number; vy: number; stun: number; hits: number; hitT: number; buf: MoveId | ''; bufT: number; bufEx: boolean; chain: number; think: number; plan: In; juggle: number; taken: number; bot: boolean; lv: number; dmgUp: number
  /** Cửa sổ thoát vật, thời gian đã giữ Đỡ, khựng khi đỡ. */ tech: number; gdT: number; bs: number
  /** Gạt hai lần: hướng đang gạt, hướng và lúc gạt gần nhất. */ dir: number; tap: number; tapT: number; up: boolean; air: number
  broke: boolean; armored: boolean; seq: MoveId[]; dmg: number; koT: number; safeTime: number; dash: number
  /** Mắt của máy. */ eye: string; eyeT: number; lag: number; noticed: boolean; route: number
}
interface BX { vx: number; vy: number; own: number; m: Move; life: number; age: number; arm: number; g: number }
const G = 38, FLOORS = 10, KEYS = ['l', 'h', 's', 't'] as const
const blank = (): In => ({ mx: 0, my: 0, g: false, sh: false, l: 0, h: 0, s: 0, t: 0, seen: { l: 0, h: 0, s: 0, t: 0 } })
/** Mười đối thủ của tháp: con thú, độ khôn, máu, to. Tầng 5 và 10 là trùm. */
export const TOWER = [[2, 0, 0.75, 1], [3, 0.12, 0.85, 1], [0, 0.25, 0.9, 1], [6, 0.35, 0.95, 1], [1, 0.45, 1.5, 1.28], [4, 0.52, 1.05, 1], [5, 0.62, 1.1, 1], [7, 0.72, 1.15, 1], [0, 0.85, 1.2, 1.05], [7, 1, 2, 1.38]] as const
/** Tiến trình vừa lưu trong phiên này, vì tuỳ chọn chỉ được đọc lại khi mở game lần nữa. */
const MEMO: Record<string, number> = {}

export class FightSim implements GameHost<FightGame> {
  state: FightGame
  private supN: number[] = []
  private ev = new EventLog(); r: Rng; private inp = new Map<string, In>(); private off = new Set<string>(); xs: X[] = []; bx = new Map<number, BX>(); private ids = 0; private skill: number; private ended = false; private slow = 0; private saved: Record<string, number> = {}; private kos: Record<string, number> = {}; private cmds = new Map<string, number>(); private lose = -1; private trainC = 0
  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.skill = { easy: 0.15, mid: 0.5, hard: 0.92 }[ctx.options.level ?? 'mid'] ?? 0.5
    try { const o = JSON.parse(ctx.options.sv ?? '{}'); for (const [k, v] of Object.entries(o ?? {})) if (Number.isFinite(v)) this.saved[k] = v as number } catch { /* bản lưu hỏng thì coi như mới */ }
    const om = ctx.options.mode, mode: Mode = om === 'tower' || om === 'team' || om === 'train' ? om : 'versus', P = ctx.players
    for (const p of P) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    const queue = shuffle(this.r, P.map((p) => p.id))
    // Luyện tập thì người thật tập trước, máy đứng chờ
    if (mode === 'train') queue.sort((a, b) => Number(!!P.find((p) => p.id === a)?.bot) - Number(!!P.find((p) => p.id === b)?.bot))
    const layers = mode === 'train' ? 1 : ctx.options.layers === '3' ? 3 : ctx.options.layers === '2' ? 2 : 1
    const regen = mode === 'train' ? 0 : ctx.options.regen === '5' ? 5 : ctx.options.regen === '2' ? 2 : 0
    const s: FightGame = this.state = { layers, regen, mode, phase: 'pick', t: 0, clock: 0, arena: this.arenaOf(0), floor: mode === 'tower' ? clamp(Number(ctx.options.floor) || 1, 1, FLOORS) : 0, floors: FLOORS, round: 1, rounds: [0, 0], need: mode === 'team' ? (ctx.options.sets === '2' ? 2 : 1) : mode === 'versus' && P.length === 2 ? 2 : 1, goal: Number(ctx.options.goal) || 3, f: [], bolts: [], queue, wins: Object.fromEntries(P.map((p) => [p.id, 0])), pick: Object.fromEntries(P.map((p) => [p.id, PET.indexOf(p.slot % 8)])), ok: P.filter((p) => p.bot).map((p) => p.id), freeze: 0, note: 'Chọn võ sĩ', foe: '', ev: this.ev.list, skin: {}, xp: FIGHTERS.map((_, c) => this.val('x' + c)), team: null, act: [0, 0], cd: [0, 0], as: [0, 0], help: [], picks: {}, size: 1, dummy: DUMMIES.includes(ctx.options.dummy as Dummy) ? ctx.options.dummy as Dummy : 'stand', done: [], seq: [], dmg: 0, cine: -1, cineD: 1 }
    for (const p of P) if (p.bot) s.pick[p.id] = Math.floor(this.r() * FIGHTERS.length)
    if (mode === 'team') this.makeTeams()
    // Không có người thật (cảnh nền menu) thì vào đánh luôn
    if (P.every((p) => p.bot)) s.t = 99
  }
  private maxHp(c: number, factor = 1) {
    const scale = this.state.mode === 'train' ? 1 : ({ '125': 1.25, '150': 1.5, '200': 2 }[this.ctx.options.health] ?? 1)
    return Math.round(FIGHTERS[c].hp * factor * scale) * this.state.layers
  }
  private val(k: string) { return Math.max(this.saved[k] ?? 0, MEMO[k] ?? 0) }
  private keep(k: string, v: number) { MEMO[k] = v; this.ctx.setSave(k, v, 'max') }
  private arenaOf(n: number): Arena { const a = this.ctx.options.arena ?? 'mix'; return a === 'mix' ? ARENAS[(n + (this.ctx.seed % 4)) % 4] : (a as Arena) }
  private isBot(id: string) { return id[0] === '#' || this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  private name(id: string): Text { return this.ctx.players.find((p) => p.id === id)?.name ?? '' }

  // ---------- Đội ----------
  /** Chia người thành hai đội; mỗi người giữ một hay vài con, thiếu thì máy lấp vào. */
  private makeTeams() {
    const s = this.state, P = this.ctx.players, sides: string[][] = [[], []]
    ;[...P].sort((a, b) => Number(a.bot) - Number(b.bot)).forEach((p, i) => sides[p.team ?? i % 2].push(p.id))
    const most = Math.max(sides[0].length, sides[1].length, 1), size = clamp(Math.max(this.ctx.options.size === '3' ? 3 : 2, most), 2, 4)
    s.size = size
    s.team = sides.map((own, side) => Array.from({ length: size }, (_, j) => {
      const id = !own.length ? `#s${side}m${j}` : most === 1 || own.length === most ? own[j % own.length] : own[j] ?? `#s${side}m${j}`
      return { id, c: 0, hp: 1, max: 1, red: 1, sn: 0 }
    }))
    for (const m of s.team.flat()) if (m.id[0] === '#') s.pick[m.id] = Math.floor(this.r() * FIGHTERS.length)
    for (const p of P) s.picks[p.id] = p.bot ? this.draft(p.id) : []
  }
  /** Máy chọn đủ số con, cố không trùng nhau. */
  private draft(id: string, have: number[] = []) {
    const n = this.owned(id), out = [...have]
    while (out.length < n) { const free = FIGHTERS.map((_, c) => c).filter((c) => !out.includes(c)); out.push(free[Math.floor(this.r() * free.length)]) }
    return out
  }
  private owned(id: string) { return this.state.team?.flat().filter((m) => m.id === id).length ?? 1 }

  private fighter(id: string, i: number, c: number, lv: number, hpk = 1, big = 1): F {
    const max = this.maxHp(c, hpk)
    this.xs[i] = { vx: 0, vy: 0, stun: 0, hits: 0, hitT: 0, buf: '', bufT: 0, bufEx: false, chain: 0, think: 0.3, plan: blank(), juggle: 0, taken: 0, bot: this.isBot(id), lv, dmgUp: id[0] === '#' && this.state.mode === 'tower' ? 0.72 + lv * 0.4 : 1, tech: 0, gdT: 0, bs: 0, dir: 0, tap: 0, tapT: 9, up: false, air: 0, broke: false, armored: false, seq: [], dmg: 0, koT: 0, safeTime: 0, dash: 0, eye: '', eyeT: 0, lag: 0.3, noticed: false, route: 0 }
    return { id, c, x: i ? 3 : -3, y: 0, f: i ? -1 : 1, hp: max, max, en: 25, st: 'free', mv: '', k: 0, wk: 0, gd: false, cr: false, dz: 0, co: 0, big, gm: 100, red: max, sk: 0, ch: 0, ex: false, sn: this.state.skin[id + ':' + c] ?? 0 }
  }
  /** Vào hiệp mới. keep: giữ máu của người đang đứng. */
  private bout(keep = -1) {
    const s = this.state, q = s.queue, kept = keep >= 0 ? s.f[keep] : null
    // Nút đã bấm từ trước không được tính vào trận mới
    for (const v of this.inp.values()) v.seen = { l: v.l, h: v.h, s: v.s, t: v.t }
    if (s.mode === 'tower') { const [c, lv, hp, big] = TOWER[s.floor - 1]; s.arena = this.arenaOf(s.floor); s.f = [this.fighter(q[0], 0, s.pick[q[0]], 0.7), this.fighter('#' + s.floor, 1, c, clamp(lv * 0.75 + this.skill * 0.35, 0, 1), hp * (1 + (this.ctx.players.length - 1) * 0.16), big)]; if (kept && keep === 1) s.f[1].hp = s.f[1].red = kept.hp; if (kept && keep === 0) s.f[0].hp = Math.min(s.f[0].max, kept.hp + Math.round(s.f[0].max * 0.4)); s.foe = FIGHTERS[c].name; s.note = msg(s.floor % 5 ? 'Tầng {0}' : 'Tầng {0}: Trùm', s.floor) }
    else if (s.mode === 'team') {
      const used: Record<string, number> = {}
      for (const m of s.team!.flat()) { const k = used[m.id] ?? 0; used[m.id] = k + 1; m.c = s.picks[m.id]?.[k] ?? s.pick[m.id]; m.max = m.hp = m.red = this.maxHp(m.c); m.sn = s.skin[m.id + ':' + m.c] ?? 0 }
      s.act = [0, 0]; s.cd = [0, 0]; s.as = [3, 3]; s.arena = this.arenaOf(s.rounds[0] + s.rounds[1])
      s.f = [0, 1].map((i) => this.fighter(s.team![i][0].id, i, s.team![i][0].c, this.skill))
      s.note = s.need > 1 ? msg('Hiệp {0}', s.rounds[0] + s.rounds[1] + 1) : msg('Đấu đội {0} chọi {0}', s.size)
    } else if (s.mode === 'train') {
      const c = s.pick[q[0]], dc = (c + 1 + Math.floor(this.r() * (FIGHTERS.length - 1))) % FIGHTERS.length
      s.f = [this.fighter(q[0], 0, c, this.skill), this.fighter('#dummy', 1, dc, this.skill)]
      s.f[0].en = s.f[1].en = 100; s.f[0].x = -1.6; s.f[1].x = 1.6
      s.done = COMBOS[c].map((_, k) => k).filter((k) => this.val(`k${c}_${k}`)); s.seq = []; s.dmg = 0; s.note = 'Luyện tập'; this.trainC = c
    } else {
      // Chỉ một người và không thêm máy thì vẫn phải có đối thủ
      if (q.length < 2) { s.pick['#cpu'] ??= Math.floor(this.r() * FIGHTERS.length); s.wins['#cpu'] ??= 0; q.push('#cpu') }
      s.f = [q[0], q[1]].map((id, i) => this.fighter(id, i, s.pick[id], this.skill)); s.note = s.need > 1 ? msg('Hiệp {0}', s.rounds[0] + s.rounds[1] + 1) : msg('{0} đấu {1}', this.label(0), this.label(1))
    }
    s.bolts = []; s.help = []; this.bx.clear(); s.phase = 'intro'; s.t = 0; s.clock = s.mode === 'train' ? 99 : (s.team ? 120 : 60) * (1 + (s.layers - 1) * 0.5); s.freeze = 0; s.cine = -1; if (s.round < 2) this.supN = []; this.slow = 0; this.ev.push('bell')
  }
  private label(i: number): Text { const f = this.state.f[i]; return this.name(f.id) || msg(FIGHTERS[f.c].name) }

  input(id: string, d: any) {
    const q = this.inp.get(id), s = this.state
    if (!q || !d) return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)
    q.mx = n(d.mx); q.my = n(d.my); q.ax = Number.isFinite(d.ax) ? n(d.ax) : undefined; q.ay = Number.isFinite(d.ay) ? n(d.ay) : undefined; q.g = !!d.g; q.sh = !!d.sh
    for (const k of KEYS) if (Number.isInteger(d[k])) { if (d[k] < q.seen[k]) q.seen[k] = 0; q[k] = Math.min(d[k], q.seen[k] + 3) }
    if (s.phase === 'pick' && !s.ok.includes(id)) {
      const okC = Number.isInteger(d.c) && d.c >= 0 && d.c < FIGHTERS.length
      if (okC) s.pick[id] = d.c
      if (Number.isInteger(d.sk) && SKINS[d.sk] && s.xp[s.pick[id]] >= SKINS[d.sk][0]) s.skin[id + ':' + s.pick[id]] = d.sk
      // Đội: mỗi lần bấm chọn chốt một con, đủ số thì xong. n là thứ tự lượt chọn, gửi lại không bị chọn lặp
      if (s.mode === 'team') { const l = s.picks[id]; if (d.n === l.length + 1 && okC) { l.push(d.c); if (l.length >= this.owned(id)) s.ok.push(id) } }
      else if (d.ok === true) s.ok.push(id)
    }
    if (s.mode === 'train' && typeof d.cmd === 'string' && Number.isInteger(d.cn) && d.cn !== this.cmds.get(id)) { this.cmds.set(id, d.cn); this.command(id, d.cmd) }
  }
  /** Lệnh ở màn luyện tập: đổi hình nộm, đổi con, nhường lượt, xong. */
  private command(id: string, cmd: string) {
    const s = this.state
    if (s.phase !== 'fight' && s.phase !== 'intro') return
    if (s.f[0]?.id !== id) return
    const [k, v] = cmd.split(':')
    if (k === 'dummy' && DUMMIES.includes(v as Dummy)) { s.dummy = v as Dummy; const x = this.xs[1]; x.plan = blank() }
    else if (k === 'c' && FIGHTERS[Number(v)] && /^\d+$/.test(v)) { s.pick[id] = Number(v); this.bout() }
    else if (k === 'reset') this.bout()
    else if (k === 'pass') { const i = s.queue.findIndex((q, j) => j > 0 && !this.isBot(q)); if (i > 0) { const next = s.queue.splice(i, 1)[0]; s.queue.unshift(next); this.bout() } }
    else if (k === 'end') this.over(true)
  }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()); this.state.f.forEach((f, i) => { if (f.id === id) this.xs[i].bot = this.isBot(id) }) }
  snapshot() { return this.state }
  hud(id: string) {
    const s = this.state
    let i = s.f.findIndex((f) => f.id === id), side = i
    if (s.team) side = s.team.findIndex((t) => t.some((m) => m.id === id))
    const f = s.f[i], mine = s.team?.[side], n = s.picks[id]?.length ?? 0
    const b = mine ? mine.findIndex((m, k) => m.id === id && k !== s.act[side] && m.hp > 0) : -1
    const c = f?.c ?? mine?.[b]?.c ?? s.pick[id]
    return {
      phase: s.phase, mode: s.mode, c: s.phase === 'pick' ? s.pick[id] : c, ok: s.ok.includes(id), t: s.phase === 'pick' ? Math.max(0, Math.ceil(30 - s.t)) : 0, on: i >= 0,
      layers: s.layers, hp: f ? Math.ceil((f.hp / f.max) * 100) : 0, en: f ? Math.floor(f.en / 5) * 5 : s.f[side] ? Math.floor(s.f[side].en / 5) * 5 : 0, gm: f ? Math.ceil(f.gm / 10) * 10 : 100, stun: f?.st === 'stun',
      wins: s.wins[id] ?? 0, goal: s.goal, wait: Math.max(0, s.queue.indexOf(id) - (s.mode === 'tower' || s.mode === 'train' ? 0 : 1)), floor: s.floor, out: s.mode === 'tower' && !s.queue.includes(id),
      sk: s.skin[id + ':' + s.pick[id]] ?? 0, xp: s.xp,
      picked: n, need: s.team ? this.owned(id) : 1, side,
      team: mine ? mine.map((m, k) => ({ c: m.c, hp: Math.ceil((m.hp / m.max) * 20) * 5, mine: m.id === id, on: k === s.act[side] })) : null,
      tag: s.team && side >= 0 ? Math.ceil(s.cd[side]) : 0, as: s.team && side >= 0 ? Math.ceil(s.as[side]) : 0,
      dummy: s.dummy, done: s.mode === 'train' ? s.done : null, seq: s.mode === 'train' ? s.seq : null, dmg: s.mode === 'train' ? Math.round(s.dmg) : 0, others: s.mode === 'train' && this.ctx.players.filter((p) => !p.bot).length > 1,
    }
  }

  step(dt: number) {
    const s = this.state
    if (s.phase === 'over' || !(dt > 0)) return
    if (s.freeze > 0) { s.freeze = Math.max(0, s.freeze - dt); if (!s.freeze) s.cine = -1; return }
    const real = dt
    if (this.slow > 0) { this.slow -= dt; dt *= 0.35 }
    s.t += dt
    if (s.phase === 'pick') {
      if (s.t > 30 || (s.t > 0.8 && this.ctx.players.every((p) => s.ok.includes(p.id) || this.off.has(p.id)))) {
        if (s.team) for (const p of this.ctx.players) s.picks[p.id] = this.draft(p.id, s.picks[p.id])
        this.bout()
      }
      return
    }
    if (s.phase === 'intro') { this.xs.forEach((_, i) => this.phys(i, dt)); if (s.t > (s.mode === 'train' ? 0.6 : 2.2)) { s.phase = 'fight'; s.t = 0; this.ev.push('go') } return }
    if (s.phase === 'fight') {
      if (s.mode !== 'train') s.clock = Math.max(0, s.clock - dt)
      for (const i of [0, 1]) { if (this.xs[i].bot) { if (s.mode === 'train' && i === 1) this.dummyPlan(real); else think(this, i, real) } this.control(i, dt) }
      if (s.team) this.bench()
    }
    for (const i of [0, 1]) this.phys(i, dt)
    this.apart(); this.shots(dt)
    if (s.team) this.teamTick(dt)
    if (s.phase === 'fight') {
      if (s.mode === 'train') return this.training(dt)
      const dead = s.f.map((f, i) => f.hp <= 0 && !s.team?.[i].some((m, k) => k !== s.act[i] && m.hp > 0))
      if (dead[0] || dead[1] || s.clock <= 0) this.finishBout(dead)
    } else if (s.t > 2.6) this.next()
  }

  // ---------- Đổi người, hỗ trợ ----------
  /** Người ngồi ngoài: nút Đổi để tự vào sân, nút Đấm để nhảy ra hỗ trợ. */
  private bench() {
    const s = this.state
    for (const i of [0, 1]) {
      const act = s.f[i].id
      for (const [k, m] of s.team![i].entries()) {
        if (m.id === act || k === s.act[i] || m.hp <= 0 || this.isBot(m.id)) continue
        const q = this.inp.get(m.id)!, t = q.t > q.seen.t, l = q.l > q.seen.l
        q.seen = { l: q.l, h: q.h, s: q.s, t: q.t }
        if (t) this.tag(i, k); else if (l) this.assist(i, k)
      }
    }
  }
  private nextMember(i: number, back: boolean) {
    const s = this.state, t = s.team![i], n = t.length
    for (let d = 1; d < n; d++) { const k = (s.act[i] + (back ? n - d : d)) % n; if (t[k].hp > 0) return k }
    return -1
  }
  /** Đổi người: con mới lao từ sau ra đá một cú. force: thay người vừa gục. */
  private tag(i: number, k: number, force = false) {
    const s = this.state, old = s.f[i], x = this.xs[i], m = s.team![i][k]
    if (!m || m.hp <= 0 || k === s.act[i]) return false
    if (!force) {
      if (s.cd[i] > 0 || old.hp <= 0 || old.y > 0.05) return false
      // Đang đánh trúng thì tốn nộ để đổi nối chiêu
      if (old.st === 'move' && x.hits > 0) { if (old.en < 25) return false; old.en -= 25 } else if (old.st !== 'free') return false
    }
    this.stash(i)
    const o = s.f[1 - i], f = this.fighter(m.id, i, m.c, this.skill), seq = x.seq, dmg = x.dmg
    f.hp = m.hp; f.max = m.max; f.red = m.red; f.sn = m.sn; f.en = old.en; f.gm = 100
    f.f = o.x >= old.x ? 1 : -1; f.x = clamp(old.x - f.f * 1.4, -WALL, WALL); f.y = 1.3; f.dz = 0.3; f.st = 'move'; f.mv = 'in'
    this.xs[i].vy = 4; this.xs[i].seq = seq; this.xs[i].dmg = dmg
    s.f[i] = f; s.act[i] = k; s.cd[i] = 3.5
    this.ev.push('tag', { x: f.x, y: 1.4, a: i, b: FIGHTERS[m.c].name })
    return true
  }
  private stash(i: number) { const s = this.state, f = s.f[i], m = s.team![i][s.act[i]]; m.hp = f.hp; m.red = f.hp > 0 ? Math.max(f.hp, f.red) : 0 }
  /** Gọi đồng đội ra đánh một chiêu rồi về. */
  private assist(i: number, k: number) {
    const s = this.state, m = s.team![i][k], f = s.f[i], o = s.f[1 - i]
    if (s.as[i] > 0 || !m || m.hp <= 0 || f.hp <= 0 || f.st === 'stun' || f.st === 'down') return false
    const dir = o.x >= f.x ? 1 : -1
    s.help.push({ id: ++this.ids, side: i, c: m.c, x: clamp(f.x - dir * 1.2, -WALL, WALL), y: 0, f: dir, k: 0, sn: m.sn })
    s.as[i] = 8
    this.ev.push('assist', { x: f.x - dir * 1.2, y: 1, a: i, b: FIGHTERS[m.c].moves.a.name })
    return true
  }
  private teamTick(dt: number) {
    const s = this.state
    for (const i of [0, 1]) {
      s.cd[i] = Math.max(0, s.cd[i] - dt); s.as[i] = Math.max(0, s.as[i] - dt)
      for (const [k, m] of s.team![i].entries()) if (k !== s.act[i] && m.hp > 0 && m.hp < m.red) m.hp = Math.min(m.red, m.hp + (2.5 + s.regen) * dt)
      const f = s.f[i], m = s.team![i][s.act[i]]
      m.hp = f.hp; m.red = f.hp > 0 ? Math.max(f.hp, f.red) : 0
      // Người vừa gục: nằm một nhịp rồi đồng đội nhảy vào
      if (f.hp <= 0 && f.y <= 0 && s.phase === 'fight') { this.xs[i].koT += dt; const k = this.nextMember(i, false); if (this.xs[i].koT > 1.2 && k >= 0) this.tag(i, k, true) }
    }
    for (const h of s.help) {
      const was = h.k, F = FIGHTERS[h.c], a = F.moves.a, o = s.f[1 - h.side], shoot = a.kind === 'bolt' || a.kind === 'fan'
      h.k += dt / 0.9
      if (shoot) { if (was < 0.35 && h.k >= 0.35) this.spawn(h.side, { ...a, dmg: a.dmg * 0.7, cost: 25 }, h.x, 0.95, h.f) }
      else if (h.k > 0.2 && h.k < 0.6) {
        const before = h.x; h.x = clamp(h.x + h.f * 11 * dt, -WALL, WALL)
        if ((o.x - before) * h.f >= -0.4 && (o.x - h.x) * h.f <= 1.1 && o.y < 1.7 && this.hurt(1 - h.side, h.side, { ...B.in, dmg: 8, stun: 0.6, push: 3, up: 6, col: a.col, cost: 25 }, 'in', h.x, false, true)) h.k = 0.6
      }
    }
    s.help = s.help.filter((h) => h.k < 1)
  }

  // ---------- Luyện tập ----------
  private dummyPlan(dt: number) {
    const s = this.state, p = this.xs[1].plan, x = this.xs[1], f = s.f[1], o = s.f[0]
    if (s.dummy === 'bot') return think(this, 1, dt)
    const d = Math.abs(o.x - f.x), to = o.x > f.x ? 1 : -1
    p.mx = 0; p.g = s.dummy === 'block'; p.my = s.dummy === 'crouch' ? 1 : 0; p.sh = false
    if (s.dummy === 'block') { const m = o.mv ? moveOf(o.c, o.mv) : null; p.my = m?.lv === 'low' ? 1 : 0 }
    if (s.dummy === 'jump' && f.st === 'free' && (x.think -= dt) <= 0) { p.my = -1; x.think = 1.1 }
    if (s.dummy === 'attack') { if (d > 1.4) p.mx = to; else if ((x.think -= dt) <= 0) { x.think = 1; const q = this.r(); if (q < 0.6) p.l++; else { p.h++; if (q > 0.8) p.my = 1 } } }
  }
  /** Máu và nộ tự đầy lại khi hết chuỗi, để tập liên tục. */
  private training(dt: number) {
    const s = this.state
    for (const i of [0, 1]) {
      const f = s.f[i], x = this.xs[i]
      if (f.hp <= 0) f.hp = 1
      if (f.st === 'free') { x.koT += dt; if (x.koT > 0.7) { f.hp = f.red = f.max; f.gm = 100; f.sk = 0 } } else x.koT = 0
      // Người tập lúc nào cũng đầy nộ, trừ đang tung tuyệt chiêu
      if (i === 0) { if (f.mv !== 'sup') f.en = 100 } else f.en = Math.min(100, f.en + 12 * dt)
    }
  }
  private challenge() {
    const s = this.state, seq = this.xs[0].seq, c = this.trainC
    COMBOS[c].forEach((need, k) => {
      if (s.done.includes(k)) return
      let n = 0
      for (const id of seq) if (id === need[n]) n++
      if (n < need.length) return
      s.done = [...s.done, k]
      this.keep(`k${c}_${k}`, 1)
      this.ev.push('chal', { a: k + 1, b: s.done.length })
      this.ctx.vibrate(s.f[0].id, [60, 40, 120])
    })
  }

  // ---------- Kết trận ----------
  private finishBout(dead: boolean[]) {
    const s = this.state, r = s.f.map((f, i) => (s.team ? s.team[i].reduce((a, m) => a + m.hp, 0) / s.team[i].reduce((a, m) => a + m.max, 0) : f.hp / f.max))
    this.lose = dead[0] && dead[1] ? (s.mode === 'tower' ? 1 : this.r() < 0.5 ? 0 : 1) : dead[0] ? 0 : dead[1] ? 1 : r[0] === r[1] ? 1 : r[0] < r[1] ? 0 : 1
    const w = 1 - this.lose, L = s.f[this.lose]
    s.phase = 'ko'; s.t = 0; this.slow = 0.9
    if (!dead[this.lose]) { s.note = 'Hết giờ!'; L.st = 'down'; this.xs[this.lose].stun = 9 } else s.note = s.f[w].hp >= s.f[w].max && !s.team ? 'Toàn thắng!' : 'Hạ gục!'
    s.rounds[w]++
    this.ev.push('ko', { x: L.x, y: L.y + 1, a: w })
    for (const f of s.f) if (f.id[0] !== '#') this.ctx.vibrate(f.id, f === L ? [200, 60, 200] : 120)
    this.mastery(w)
  }
  /** Điểm thành thạo cho con thú người thật vừa cầm: thắng 3, thua 1. */
  private mastery(w: number) {
    const s = this.state, got: Record<number, number> = {}
    const add = (id: string, c: number, win: boolean) => { if (!this.isBot(id)) got[c] = Math.max(got[c] ?? 0, win ? 3 : 1) }
    if (s.team) s.team.forEach((t, i) => t.forEach((m) => add(m.id, m.c, i === w))); else s.f.forEach((f, i) => add(f.id, f.c, i === w))
    for (const [c, n] of Object.entries(got)) { const v = this.val('x' + c) + n; s.xp = s.xp.map((o, i) => (i === Number(c) ? v : o)); this.keep('x' + c, v) }
  }
  private next() {
    const s = this.state, q = s.queue, w = 1 - this.lose, win = s.f[w].id, los = s.f[this.lose].id
    if (s.mode === 'tower') {
      if (w === 0) {
        s.wins[win]++; this.ctx.setSave('floor', s.floor, 'max')
        if (s.floor >= FLOORS) return this.over(true)
        s.floor++; q.push(q.shift()!); return this.bout(q[0] === win ? 0 : -1)
      }
      q.shift(); if (!q.length) return this.over(false)
      return this.bout(1)
    }
    if (s.mode === 'team') {
      if (s.rounds[w] < s.need) return this.bout()
      for (const m of s.team![w]) if (s.wins[m.id] !== undefined) s.wins[m.id] = 1
      return this.over(true, w)
    }
    if (s.rounds[w] < s.need) return this.bout()
    s.rounds = [0, 0]; s.wins[win] = (s.wins[win] ?? 0) + 1
    if (s.wins[win] >= s.goal) return this.over(true)
    // Người thắng giữ sàn, người thua xuống cuối hàng
    s.queue = [win, ...q.filter((x) => x !== win && x !== los), los]
    s.arena = this.arenaOf(Object.values(s.wins).reduce((a, b) => a + b, 0)); this.bout()
  }
  private over(won: boolean, side = -1) {
    if (this.ended) return
    this.ended = true
    const s = this.state, P = this.ctx.players, list = [...P].sort((a, b) => s.wins[b.id] - s.wins[a.id]), tw = s.mode === 'tower', top = Object.entries(s.wins).sort((a, b) => b[1] - a[1])[0]
    s.phase = 'over'
    s.note = tw ? (won ? 'Chinh phục đỉnh tháp!' : msg('Dừng ở tầng {0}', s.floor)) : s.mode === 'train' ? 'Xong buổi tập' : s.mode === 'team' ? msg(side ? 'Đội phải thắng!' : 'Đội trái thắng!') : msg('{0} vô địch võ đài!', this.name(top?.[0] ?? '') || msg('Máy'))
    this.ev.push('win')
    const detail = (id: string): Text => {
      if (s.mode === 'train') return msg('{0} thử thách đã xong', s.f[0]?.id === id ? s.done.length : 0)
      if (s.team) { const i = s.team.findIndex((t) => t.some((m) => m.id === id)); return msg(i === side ? 'đội thắng, hạ {0}' : 'đội thua, hạ {0}', this.kos[id] ?? 0) }
      return msg(tw ? 'thắng {0} tầng, {1}' : '{0} trận thắng, {1}', s.wins[id], msg(FIGHTERS[s.pick[id]].name))
    }
    this.ctx.end({ title: s.note, rows: list.map((p) => ({ id: p.id, name: p.name, color: p.color, rank: 1 + list.filter((o) => s.wins[o.id] > s.wins[p.id]).length, detail: detail(p.id) })), ...(tw && !won ? { next: { floor: String(s.floor) }, nextText: msg('Đấu lại tầng {0}', s.floor) } : {}) })
  }

  // ---------- Điều khiển ----------
  private cur(i: number): In { return this.xs[i].bot ? this.xs[i].plan : this.inp.get(this.state.f[i].id) ?? blank() }
  dashPlan(i: number, dir: number) { this.xs[i].dash = dir }
  private dash(i: number, dir: 1 | -1) {
    const f = this.state.f[i], x = this.xs[i], F = FIGHTERS[f.c], fwd = dir === f.f
    if (f.st === 'air') {
      if (F.trait !== 'airdash' || x.air & 1) return
      x.air |= 1; x.vx = dir * 14; x.vy = 3; this.ev.push('dash', { x: f.x, y: f.y + 0.6, a: '#ffd23f' }); return
    }
    f.st = 'dash'; f.cr = false; f.gd = false; x.stun = fwd ? 0.2 : 0.24; x.vx = dir * F.sp * (fwd ? 2.1 : 1.85)
    if (fwd && F.trait === 'sneak') f.dz = 0.2
    // Lùi nhanh né được đòn trong chốc lát
    if (!fwd) f.dz = F.trait === 'mirage' ? 0.26 : 0.1
    this.ev.push(F.trait === 'mirage' && !fwd ? 'blink' : 'dash', { x: f.x, y: 0.8, a: F.moves.a.col })
  }
  private start(i: number, id: MoveId, ex = false) {
    const f = this.state.f[i], x = this.xs[i], m = moveOf(f.c, id), o = this.state.f[1 - i]
    if (m.ground && f.y > 0.05) return false
    const cost = m.cost ? (ex && id !== 'sup' ? 50 : m.cost) : 0
    if (m.kind === 'trap' && this.state.bolts.some((b) => b.t === 'trap' && this.bx.get(b.id)!.own === i)) return false
    if (cost) { if (f.en < cost) { this.ev.push('dry', { x: f.x, y: 1.6 }); return false } f.en -= cost }
    if (f.y <= 0) f.f = o.x >= f.x ? 1 : -1
    f.st = 'move'; f.mv = id; f.k = 0; f.gd = false; f.ch = 0; f.ex = ex && id !== 'sup'; x.hits = 0; x.hitT = 0; x.armored = false
    if (id === 'l1') x.chain = 1; else if (id === 'l2') x.chain = 2; else x.chain = 9
    if (m.kind === 'blink') { this.ev.push('blink', { x: f.x, y: 1, a: m.col }); f.x = clamp(o.x + f.f * 1.3, -WALL, WALL); f.f = o.x >= f.x ? 1 : -1; this.ev.push('blink', { x: f.x, y: 1, a: m.col }) }
    // Tuyệt chiêu nối từ cú hất: giữ đối thủ lơ lửng thêm cho kịp trúng
    if (id === 'sup' && o.st === 'stun' && o.y > 0) { this.xs[1 - i].vy = Math.max(this.xs[1 - i].vy, 10); this.xs[1 - i].juggle = Math.min(this.xs[1 - i].juggle, 2) }
    if (id === 'sup') { const nth = (this.supN[i] = (this.supN[i] ?? 0) + 1); this.state.cineD = this.state.freeze = nth > 1 ? 1.35 : 2; this.state.cine = i; this.ev.push('super', { x: f.x, y: f.y + 1, a: i, b: m.name }) } else if (m.name) this.ev.push('spec', { x: f.x, y: f.y + 1, a: m.col, b: m.name, z: f.ex ? 1 : 0 }); else this.ev.push('swing', { x: f.x, y: f.y + 1, a: id })
    return true
  }
  private burst(i: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], o = s.f[1 - i], ox = this.xs[1 - i]
    if (f.en < 50 || x.broke || f.hp <= 0) return false
    f.en -= 50; f.st = f.y > 0.05 ? 'air' : 'free'; f.dz = 0.6; f.co = 0; x.stun = 0; x.juggle = 0; x.taken = 0; this.endCombo(1 - i)
    if (Math.abs(o.x - f.x) < 3.4 && o.hp > 0) { const d = Math.sign(o.x - f.x) || 1; o.st = 'stun'; o.mv = ''; ox.stun = 0.45; ox.vx = d * 13 }
    this.ev.push('burst', { x: f.x, y: f.y + 1, a: i })
    return true
  }
  private control(i: number, dt: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], q = this.cur(i), o = s.f[1 - i], F = FIGHTERS[f.c]
    const l = q.l > q.seen.l, h = q.h > q.seen.h, sp = q.s > q.seen.s, tg = q.t > q.seen.t
    q.seen = { l: q.l, h: q.h, s: q.s, t: q.t }
    if (f.hp <= 0) return
    const hit = l || h || sp || tg, X = (hit ? q.ax : undefined) ?? q.mx, Y = (hit ? q.ay : undefined) ?? q.my, fw = X * f.f > 0.45, bk = X * f.f < -0.45, dn = Y > 0.5, upEdge = q.my < -0.55 && !x.up
    x.up = q.my < -0.55
    x.gdT = q.g ? x.gdT + dt : 0
    x.tech -= dt; x.tapT += dt
    // Gạt hai lần cùng một hướng là lướt
    const dir = q.mx > 0.6 ? 1 : q.mx < -0.6 ? -1 : 0
    let want2 = x.dash; x.dash = 0
    if (dir && dir !== x.dir) { if (dir === x.tap && x.tapT < 0.28) { want2 = dir; x.tapT = 9 } else { x.tap = dir; x.tapT = 0 } }
    if (dir || Math.abs(q.mx) < 0.3) x.dir = dir
    // Đang ăn đòn: bấm Chiêu để tốn nửa thanh nộ thoát ra
    if (f.st === 'stun' && sp && this.burst(i)) return
    if (l && q.g && x.tech < -0.3) x.tech = 0.28
    if (s.team && tg) {
      const k = this.nextMember(i, false)
      if (k >= 0) { if (dn) this.assist(i, k); else this.tag(i, k) }
      if (s.f[i] !== f) return
    }
    const want: MoveId | '' = sp ? (dn && f.en >= 100 ? 'sup' : fw ? 'b' : bk ? 'c' : 'a') : l ? (q.g ? 'grab' : 'l1') : h ? (dn ? 'low' : fw ? 'over' : 'heavy') : ''
    if (want) { x.buf = want; x.bufT = 0.22; x.bufEx = sp && q.g && f.en >= 50 } else if ((x.bufT -= dt) <= 0) x.buf = ''
    const ground = f.y <= 0, special = (g: MoveId | '') => g === 'a' || g === 'b' || g === 'c' || g === 'sup'
    if (f.st === 'free') {
      if (x.bs > 0) { f.cr = dn; return }
      f.cr = dn; f.gd = q.g
      f.f = o.x >= f.x ? 1 : -1
      const go = x.buf
      if (go) { x.buf = ''; if (this.start(i, go, x.bufEx)) return }
      if (want2) return this.dash(i, want2 as 1 | -1)
      if (q.my < -0.55 && !f.gd) { f.st = 'air'; x.vy = F.jump; x.vx = q.mx * F.sp * 1.05; f.cr = false; x.air = 0; this.ev.push('jump', { x: f.x, y: 0 }); return }
      x.vx = f.cr || Math.abs(q.mx) < 0.2 ? 0 : q.mx * F.sp * (f.gd ? 0.3 : q.mx * f.f < 0 ? 0.82 : 1)
    } else if (f.st === 'dash') {
      // Lướt một nhịp là ra đòn được
      if (x.buf && x.stun < 0.12) { const g = x.buf; x.buf = ''; this.start(i, g, x.bufEx) }
    } else if (f.st === 'air') {
      x.vx = damp(x.vx, q.mx * F.sp, 2, dt)
      if (want2) this.dash(i, want2 as 1 | -1)
      if (upEdge && F.trait === 'double' && !(x.air & 2)) { x.air |= 2; x.vy = F.jump * 0.8; x.vx = q.mx * F.sp * 1.1; this.ev.push('jump', { x: f.x, y: f.y }) }
      if (upEdge && F.trait === 'wall' && Math.abs(f.x) > WALL - 0.4) { const k = f.x > 0 ? -1 : 1; x.vy = F.jump * 0.85; x.vx = k * 10; this.ev.push('jump', { x: f.x, y: f.y }) }
      if (F.trait === 'glide' && q.my < -0.55 && x.vy < -2.6) x.vy = -2.6
      const g = x.buf; if (g) { x.buf = ''; this.start(i, special(g) ? g : 'air', x.bufEx) }
    } else if (f.st === 'move' && x.hits > 0 && f.mv) {
      // Đòn trúng thì nối được: đấm, đấm, hất, rồi chiêu, rồi tuyệt chiêu
      const g = x.buf, m = moveOf(f.c, f.mv)
      if (!g || f.k * m.dur < m.on + 0.05) return
      if (m.cost) { if (g === 'sup' && f.mv !== 'sup' && f.en >= 100) { x.buf = ''; this.start(i, g) } return }
      if (special(g)) { if (this.start(i, g, x.bufEx)) x.buf = '' }
      else if (f.mv === 'air') { if (ground) { x.buf = ''; this.start(i, g) } }
      else if (ground && g === 'l1') { if (x.chain < 3) { x.buf = ''; this.start(i, x.chain === 1 ? 'l2' : 'l3') } }
      else if (ground && x.chain < 3 && g !== 'grab') { x.buf = ''; this.start(i, g) }
    }
  }
  private endCombo(by: number) {
    const x = this.xs[by]
    if (by === 0 && this.state.mode === 'train' && x.seq.length) { this.state.seq = x.seq.slice(-8); this.state.dmg = x.dmg }
    x.seq = []; x.dmg = 0
  }
  private recover(i: number) {
    const f = this.state.f[i], x = this.xs[i]
    f.co = 0; x.juggle = 0; x.taken = 0; x.broke = false
    this.endCombo(1 - i)
  }
  private phys(i: number, dt: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], m = f.mv ? moveOf(f.c, f.mv) : null
    if (f.dz > 0) f.dz = Math.max(0, f.dz - dt)
    x.bs = Math.max(0, x.bs - dt)
    if (s.regen && s.phase === 'fight' && f.hp > 0) {
      if (f.sk > 0 || f.st === 'stun' || f.st === 'down') x.safeTime = 0
      else if ((x.safeTime += dt) >= 4 && f.hp < f.max) {
        const layer = f.max / s.layers
        f.hp = Math.min(Math.ceil(f.hp / layer) * layer, f.hp + s.regen * dt)
        f.red = Math.max(f.red, f.hp)
      }
    }
    if (!f.gd && f.st !== 'stun' && f.gm < 100) f.gm = Math.min(100, f.gm + 14 * dt)
    if (f.sk > 0 && s.phase === 'fight') { f.sk = Math.max(0, f.sk - dt); f.hp = Math.max(Math.min(f.hp, 1), f.hp - 2 * dt) }
    if (f.st === 'move' && m) {
      // Giữ Chiêu: khựng lại trước khi ra đòn để gồng
      const held = m.hold && f.ch < 1 && s.phase === 'fight' && this.cur(i).sh && f.k * m.dur < m.on && f.k * m.dur + dt >= m.on - 0.04
      if (held) f.ch = Math.min(1, f.ch + dt / 0.7)
      else {
        f.k += dt / m.dur
        const t = f.k * m.dur, on = t >= m.on && t < m.off
        if (t >= m.on && t - dt < m.on) this.fire(i, f.mv as MoveId, m)
        if (on && (m.kind === 'hit' || m.kind === 'dash' || m.kind === 'rise' || m.kind === 'slam' || m.kind === 'spin' || m.kind === 'leap' || m.kind === 'blink')) this.strike(i, m)
        if (!(on && m.vx) && f.y <= 0) x.vx = damp(x.vx, 0, 9, dt)
        if (f.k >= 1) { f.mv = ''; f.k = 0; f.ex = false; f.ch = 0; f.st = f.y > 0 ? 'air' : 'free'; if (f.st === 'free') x.vx = 0 }
      }
    } else if (f.st === 'dash') { x.stun -= dt; if (x.stun <= 0) { f.st = 'free'; x.vx = 0 } }
    else if (f.st === 'stun') { x.vx = damp(x.vx, 0, 6, dt); x.stun -= dt; if (x.stun <= 0 && f.y <= 0 && f.hp > 0) { f.st = 'free'; this.recover(i) } }
    else if (f.st === 'down') {
      x.vx = damp(x.vx, 0, 7, dt); x.stun -= dt
      if (x.stun <= 0 && f.hp > 0) {
        f.st = 'free'; f.dz = 0.7; this.recover(i)
        // Lăn dậy: gạt ngang lúc đứng lên để đổi chỗ, tránh bị đè
        const q = this.cur(i)
        if (s.phase === 'fight' && Math.abs(q.mx) > 0.5) { f.st = 'dash'; x.stun = 0.34; x.vx = Math.sign(q.mx) * 9 }
      }
    }
    if (s.phase === 'ko' && f.hp > 0 && i !== this.lose && f.y <= 0 && s.t > 0.8) { f.st = 'win'; f.mv = ''; x.vx = 0 }
    if (f.y > 0 || x.vy > 0) {
      x.vy -= G * dt; f.y += x.vy * dt
      if (f.y <= 0) {
        f.y = 0; const v = x.vy; x.vy = 0
        if (f.st === 'air') { f.st = 'free'; this.ev.push('land', { x: f.x, y: 0 }) } else if (f.st === 'move' && (f.mv === 'air' || f.mv === 'in')) { if (f.mv === 'air') { f.st = 'free'; f.mv = ''; f.k = 0 } }
        else if (f.st === 'stun' || f.hp <= 0) { if (v < -9 && f.hp > 0 && x.juggle < 3) { x.vy = -v * 0.32; f.y = 0.01 } f.st = 'down'; x.stun = f.hp > 0 ? 0.55 : 99; this.ev.push('thud', { x: f.x, y: 0 }) }
      }
    }
    f.x += x.vx * dt; f.wk = f.st === 'free' || f.st === 'dash' ? x.vx * f.f : 0
    if (Math.abs(f.x) > WALL) { f.x = clamp(f.x, -WALL, WALL); if (f.st === 'stun' && Math.abs(x.vx) > 6) { x.vx *= -0.5; this.ev.push('wall', { x: f.x, y: f.y + 0.8 }) } }
  }
  /** Khoảnh khắc đòn bắt đầu có hiệu lực. */
  private fire(i: number, id: MoveId, m: Move) {
    const f = this.state.f[i], x = this.xs[i]
    if (m.vx) x.vx = m.vx * f.f
    if (m.vy) { x.vy = m.vy; f.y = Math.max(f.y, 0.01) }
    if (m.kind === 'slam') this.ev.push('slam', { x: f.x + f.f * 0.8, y: 0, a: m.col, b: m.range + f.ch * 1.6 })
    if (m.kind === 'bolt' || m.kind === 'fan' || m.kind === 'carrot' || m.kind === 'trap' || m.kind === 'pillar') this.spawn(i, this.power(f, m), f.x, f.y + 0.95, f.f)
    if (f.c === 1 && id === 'c') this.ev.push('roar', { x: f.x + f.f, y: 1, a: m.col })
    if (f.c === 9 && id === 'c') this.ev.push('roar', { x: f.x + f.f, y: 1, a: m.col })
    if (f.c === 3 && id === 'c') this.ev.push('jet', { x: f.x + f.f * 0.8, y: 1.1, a: f.f })
  }
  /** Đòn sau khi tính gồng và cường hoá. */
  private power(f: F, m: Move): Move {
    if (!f.ch && !f.ex) return m
    const k = (1 + f.ch * 0.6) * (f.ex ? 1.3 : 1)
    return { ...m, dmg: m.dmg * k, size: m.size ? m.size * (1 + f.ch * 0.5) * (f.ex ? 1.25 : 1) : m.size, range: m.range + f.ch * 1.6 + (f.ex ? 0.3 : 0), v: m.v ? m.v * (1 + f.ch * 0.3) : m.v, n: m.n && f.ex ? m.n + 2 : m.n, hits: m.hits && f.ex ? m.hits + 1 : m.hits }
  }
  private spawn(own: number, m: Move, x: number, y: number, dir: 1 | -1) {
    const s = this.state, o = s.f[1 - own], add = (b: Omit<Bolt, 'id' | 'c' | 'r' | 'f'>, q: Partial<BX>) => { const id = ++this.ids; s.bolts.push({ id, r: m.size!, c: m.col!, f: dir, ...b }); this.bx.set(id, { vx: 0, vy: 0, own, m, life: 2.4, age: 0, arm: 0, g: 0, ...q }) }
    if (m.kind === 'trap') return add({ x: clamp(x + dir * 1.3, -WALL, WALL), y: 0.22, t: 'trap' }, { life: 6, arm: 0.5 })
    // Cột sét: báo trước ở chỗ đối thủ đang đứng rồi mới giáng xuống
    if (m.kind === 'pillar') return add({ x: clamp(o.x, -WALL, WALL), y: 6.4, t: 'pillar' }, { life: 1.1, arm: 0.5 })
    if (m.kind === 'carrot') return add({ x: x + dir * 0.7, y: y + 0.4, t: 'carrot' }, { vx: (m.v! + 1.5) * dir, vy: 5, g: 17 })
    for (let k = 0, n = m.n ?? 1; k < n; k++) { const a = n > 1 ? (k / (n - 1) - 0.35) * 0.62 : 0; add({ x: x + dir * 0.8, y }, { vx: Math.cos(a) * m.v! * dir, vy: Math.sin(a) * m.v! }) }
  }
  private apart() {
    const [a, b] = this.state.f, w = 0.42 * (a.big + b.big), d = b.x - a.x
    const slip = (f: F) => f.st === 'dash' && f.dz > 0 && FIGHTERS[f.c].trait === 'sneak'
    if (slip(a) || slip(b) || Math.abs(a.y - b.y) > 1.3 || a.st === 'down' || b.st === 'down' || a.hp <= 0 || b.hp <= 0 || Math.abs(d) >= w) return
    const p = (w - Math.abs(d)) / 2 + 0.001, g = d >= 0 ? 1 : -1
    a.x = clamp(a.x - p * g, -WALL, WALL); b.x = clamp(b.x + p * g, -WALL, WALL)
  }
  private strike(i: number, base: Move) {
    const s = this.state, f = s.f[i], x = this.xs[i], o = s.f[1 - i], id = f.mv as MoveId, grappler = id === 'grab' && FIGHTERS[f.c].trait === 'grappler'
    const m = this.power(f, base), n = m.hits ?? 1
    if (x.hits >= n) return
    const t = f.k * m.dur, gap = (m.off - m.on) / n
    if (t < m.on + x.hits * gap) return
    const d = (o.x - f.x) * f.f, reach = m.range * f.big + 0.4 * (o.big - 1) + (grappler ? 0.35 : 0), wide = m.kind === 'spin' || m.kind === 'slam'
    if ((wide ? Math.abs(d) : d) > reach || (!wide && d < -0.5)) return
    const dy = o.y - f.y
    const sup = id === 'sup'
    if (m.kind === 'slam' ? o.y > (sup ? 3 : 0.5) : dy > (sup ? 3.2 : 1.7) * f.big || dy < -1.7) return
    if (m.lv === 'grab' && (o.y > 0.4 || o.st === 'stun')) return
    x.hits++
    this.hurt(1 - i, i, { ...m, dmg: (m.dmg / n) * (grappler ? 1.3 : 1) }, id, f.x, n > 1 && x.hits < n)
  }
  /** by đánh trúng i bằng đòn m. Trả về false nếu trượt. */
  private hurt(i: number, by: number, m: Move, id: MoveId, from: number, soft: boolean, shot = false): boolean {
    const s = this.state, f = s.f[i], x = this.xs[i], a = s.f[by], ax = this.xs[by]
    if (f.st === 'down' || f.st === 'win' || f.dz > 0 || f.hp <= 0 || s.phase !== 'fight') return false
    const dir = Math.sign(f.x - from) || a.f, hx = f.x - dir * 0.35, hy = Math.max(f.y + (m.lv === 'low' ? 0.35 : 1), 0.3)
    const facing = dir === -f.f
    const mine = f.mv ? moveOf(f.c, f.mv) : null
    // Thế phản đòn: ai đánh vào lúc này thì ăn đòn trả
    if (mine?.kind === 'counter' && f.st === 'move' && f.k * mine.dur >= mine.on && f.k * mine.dur < mine.off && m.lv !== 'grab') {
      this.ev.push('counter', { x: f.x, y: f.y + 1, a: mine.col }); s.freeze = 0.2
      f.dz = 0.45; f.k = mine.off / mine.dur
      if (!shot) { f.x = clamp(a.x + a.f * -1.1, -WALL, WALL); f.f = a.x >= f.x ? 1 : -1; this.hurt(by, i, mine, 'c', f.x, false) }
      return true
    }
    const block = f.gd && f.st === 'free' && facing && m.lv !== 'grab' && !(m.lv === 'low' && !f.cr) && !(m.lv === 'high' && f.cr)
    if (block) {
      const just = x.gdT < 0.13
      if (m.cost) x.safeTime = 0
      f.hp = Math.max(Math.min(f.hp, 1), f.hp - m.dmg * (m.cost ? 0.16 : 0))
      f.en = Math.min(100, f.en + (just ? 10 : 4)); x.vx = dir * m.push * (just ? 0.35 : 0.7); ax.vx -= shot ? 0 : dir * 2.5
      x.bs = just ? 0 : 0.14
      if (by === 0 && s.mode === 'train' && ax.seq.length) this.endCombo(0)
      s.freeze = just ? 0.11 : 0.045
      if (just) { this.ev.push('just', { x: hx, y: hy }); this.ctx.vibrate(f.id, [15, 30, 15]); return true }
      f.gm -= (m.dmg * 1.7 + (m.crush ?? 0) / (m.hits ?? 1)) * (s.mode === 'train' ? 0.5 : 1) * (FIGHTERS[f.c].trait === 'belly' ? 0.55 : 1)
      if (f.gm <= 0) {
        f.gm = 100; f.st = 'stun'; f.gd = false; f.cr = false; x.stun = 1.25; x.broke = true; x.vx = dir * 3; s.freeze = 0.16
        this.ev.push('break', { x: f.x, y: f.y + 1.2 }); this.ctx.vibrate(f.id, [120, 40, 120])
      } else { this.ev.push('block', { x: hx, y: hy }); this.ctx.vibrate(f.id, 20) }
      return true
    }
    // Vật bị bấm vật đúng nhịp thì cả hai đẩy nhau ra
    if (m.lv === 'grab' && !m.tough && f.st !== 'stun' && (x.tech > 0 || (x.bot && this.r() < x.lv * 0.35))) {
      x.vx = dir * 8; ax.vx = -dir * 8; a.st = 'free'; a.mv = ''; a.k = 0; f.st = 'free'; f.mv = ''; f.k = 0; f.dz = 0.3; x.tech = -0.3; s.freeze = 0.12
      this.ev.push('tech', { x: (a.x + f.x) / 2, y: 1.2 }); return true
    }
    let armor = !!mine && f.st === 'move' && m.lv !== 'grab' && (!!mine.armor || f.ex)
    if (!armor && FIGHTERS[f.c].trait === 'armor' && f.st === 'move' && (f.mv === 'heavy' || f.mv === 'over' || f.mv === 'low') && !x.armored && m.lv !== 'grab' && mine && f.k * mine.dur < mine.off) { armor = true; x.armored = true }
    const counter = f.st === 'move' && !armor
    // Chuỗi càng dài đòn càng nhẹ và choáng càng ngắn, để không ai bị đánh tới chết một lượt
    const scale = Math.max(m.cost === 100 ? 0.55 : 0.3, 1 - x.taken * 0.1) * (counter ? 1.2 : 1) * FIGHTERS[a.c].pow * ax.dmgUp * (armor ? 0.6 : 1)
    const real = Math.max(1, m.dmg * scale)
    x.safeTime = 0
    const hp0 = f.hp
    f.hp = Math.max(0, f.hp - real); x.taken++; f.co++
    // Đấu đội: một phần máu mất còn hồi lại được khi ngồi ngoài
    f.red = Math.max(f.hp, f.red - (hp0 - f.hp) * 0.55)
    const gain = FIGHTERS[a.c].trait === 'scholar' ? 1.35 : 1
    if (m.cost !== 100) a.en = Math.min(100, a.en + (m.cost ? 2 : real * 1.05) * gain)
    f.en = Math.min(100, f.en + real * 0.7 * (FIGHTERS[f.c].trait === 'scholar' ? 1.35 : 1))
    if (m.shock) { f.sk = 2.5; this.ev.push('shock', { x: f.x, y: f.y + 1 }) }
    if (ax.seq[ax.seq.length - 1] !== id) ax.seq.push(id)
    ax.dmg += real
    if (by === 0 && s.mode === 'train') { s.seq = ax.seq.slice(-8); s.dmg = ax.dmg; this.challenge() }
    if (f.hp <= 0 && a.id[0] !== '#') this.kos[a.id] = (this.kos[a.id] ?? 0) + 1
    const big = !soft && (m.dmg > 9 || !!m.up)
    s.freeze = big ? 0.095 : 0.05
    this.ev.push('hit', { x: hx, y: hy, a: big ? 2 : 1, z: by, b: { c: m.col ?? '#ffe27a', n: round(real, 1), co: f.co, cr: counter } })
    this.ctx.vibrate(f.id, big ? 70 : 30); if (big) this.ctx.vibrate(a.id, 25)
    if (armor && f.hp > 0) return true
    f.st = 'stun'; f.mv = ''; f.k = 0; f.gd = false; f.cr = false; f.ex = false; f.ch = 0; x.broke = false
    x.stun = m.stun * (soft ? 0.7 : 1) * (counter ? 1.2 : 1) * Math.max(0.5, 1 - Math.max(0, x.taken - 3) * 0.08)
    x.vx = dir * (m.push + Math.max(0, x.taken - 4) * 1.2) * (soft ? 0.35 : 1) / f.big
    if ((m.up && !soft) || f.y > 0 || f.hp <= 0) { x.juggle++; x.vy = (f.hp <= 0 ? 10 : (m.up ?? 5) / (1 + x.juggle * 0.22)) / f.big; f.y = Math.max(f.y, 0.02) }
    // Chuỗi quá dài thì tự văng ra, được bất tử một nhịp
    if (x.juggle > 4 || (x.taken >= 11 && !soft)) { f.dz = 0.6; if (f.y <= 0) { x.vy = 7 / f.big; f.y = 0.02 } }
    return true
  }
  private shots(dt: number) {
    const s = this.state
    for (const b of s.bolts) {
      const q = this.bx.get(b.id)!, o = s.f[1 - q.own]
      if (q.life <= 0) continue
      q.life -= dt; q.age += dt
      const still = b.t === 'trap' || (b.t === 'pillar' && q.age < q.arm)
      if (b.t === 'pillar' && !still) { if (q.vy === 0) { q.vy = -34; this.ev.push('bolt', { x: b.x, y: 3, a: b.c }) } }
      if (!still) { b.x += q.vx * dt; b.y += q.vy * dt; q.vy -= q.g * dt }
      // Voi vung vòi đúng lúc thì đánh bật đạn về
      if (!b.t && FIGHTERS[o.c].trait === 'reflect' && o.st === 'move' && (o.mv === 'heavy' || o.mv === 'over' || o.mv === 'low')) {
        const m = moveOf(o.c, o.mv), t = o.k * m.dur, d = (b.x - o.x) * o.f
        if (t >= m.on - 0.08 && t < m.off + 0.04 && d > -0.3 && d < 2 + b.r && b.y < o.y + 2.2) { q.own = 1 - q.own; q.vx = Math.abs(q.vx) * 1.25 * o.f; q.vy = 0; b.f = o.f; q.life = 2.4; this.ev.push('reflect', { x: b.x, y: b.y, a: b.c }); continue }
      }
      const armed = b.t === 'trap' ? q.age > q.arm : !still
      const low = o.st === 'move' && o.mv && moveOf(o.c, o.mv).under
      const near = Math.abs(b.x - o.x) < b.r + 0.42 * o.big && (b.t === 'trap' ? o.y < 0.3 : b.y > o.y - b.r && b.y < o.y + (o.cr ? 1.1 : 1.75) * o.big + b.r)
      if (armed && near && !low && o.st !== 'down' && o.dz <= 0 && o.hp > 0) {
        if (this.hurt(1 - q.own, q.own, q.m, q.m.kind === 'trap' || q.m.kind === 'pillar' || q.m.kind === 'carrot' ? 'c' : q.m.cost === 100 ? 'sup' : 'a', b.x - (q.vx || b.f) * 0.05, false, true)) {
          const own = this.xs[q.own]; if (own && s.f[q.own].st === 'move' && moveOf(s.f[q.own].c, s.f[q.own].mv as MoveId).cost) own.hits++
          q.life = 0; this.ev.push('pop', { x: b.x, y: b.y, a: b.c })
        }
      }
      if (!b.t) for (const c of s.bolts) { const p = this.bx.get(c.id)!; if (c !== b && !c.t && p.own !== q.own && q.life > 0 && p.life > 0 && Math.hypot(b.x - c.x, b.y - c.y) < b.r + c.r) { if (b.r <= c.r * 1.5) q.life = 0; if (c.r <= b.r * 1.5) p.life = 0; this.ev.push('pop', { x: b.x, y: b.y, a: b.c }) } }
      if (Math.abs(b.x) > WALL + 3 || b.y < (b.t === 'pillar' ? 0 : -0.5)) q.life = 0
      if (b.t === 'carrot' && b.y < 0.1) q.life = 0
    }
    s.bolts = s.bolts.filter((b) => (this.bx.get(b.id)!.life > 0 ? true : (this.bx.delete(b.id), false)))
  }
}
