/** Luật của Vẽ Bậy Đoán Bừa. Chữ và tranh kín nằm trong biến riêng, chỉ ra khỏi đây qua hud của đúng người hoặc khi đã mở sổ. */
import { EventLog, msg, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { ARTS, artFor, artName, draw, randomArt, type Art } from './art'
import { CATS, idea, MODS, PROMPTS, WORDS } from './bank'
import { cleanOps, decode, encode, hashOps, inkSize, isOp, MAX_INK, MAX_OPS, replayTime, type Op } from './ink'
import { chainLength, chainPlan, EMOJI, MAX_GUESS, MAX_TEXT, MAX_WORD, MAX_WORDS, modeOf, PACE, SECONDS, TEXT_KINDS, type Kind, type Mode, type ModeId } from './modes'
import { clean, judge } from './text'
import { packWord } from './words'

export type Phase = 'intro' | 'work' | 'show' | 'turns' | 'vote' | 'guess' | 'spy' | 'awards' | 'over'
export interface Seat { id: string; name: string; color: string; bot: boolean; online: boolean; ready: boolean; score: number }
export interface Item { by: number; text?: Text; pic?: string; /** Số nét có sẵn, diễn lại từ sau đó. */ from?: number; auto?: boolean }
export interface Entry { id: number; by: number; pic?: string; text?: Text; votes: number }
export interface Show { a: number; s: number; n: number; owner: number; items: Item[]; dur: number; rep: number; auto: boolean; hearts: number }
export interface Chat { i: number; by: number; kind: 'no' | 'hit' | 'near'; text?: string }
export interface Turn { phase: 'pick' | 'draw' | 'reveal'; drawers: number[]; team: number; no: number; of: number; cat: string; mask: [string, string] | null; word: Text | null; chat: Chat[]; hits: number[] }
export interface Spy { phase: 'look' | 'turns' | 'vote' | 'caught' | 'last' | 'reveal'; turn: number; lap: number; laps: number; round: number; rounds: number; cat: string; word: Text | null; fake: number; votes: number[] | null; guess: Text | null; choices: Text[] | null }
export interface Award { title: Text; seat: number; pic?: string; text?: Text; n: number }
export interface DrawState {
  mode: ModeId; phase: Phase; t: number; left: number; total: number; step: number; steps: number; kind: Kind | ''
  seats: Seat[]; show: Show | null; entries: Entry[]; named: boolean; theme: Text | null; actor: number
  turn: Turn | null; spy: Spy | null; awards: Award[]
  /** Chỉ chứa tranh đã được phép cho cả phòng xem. 'live' là tấm đang vẽ trên TV. */
  pics: Record<string, Op[]>; strokes: Op[]; ev: GameEvent[]
}
interface Work { done: boolean; text: string; ink: Op[]; botAt: number; idea: Text; album: number; rolls: number; wantMine: boolean }
interface Album { owner: number; items: Item[] }

const VIRTUAL = ['Robo', 'Chip', 'Pixel']
const EXTRA_COLORS = ['#ff4b3e', '#2f8cff', '#ffb61e', '#22c36b', '#c25bff', '#ff7fb8', '#19c8d6', '#f4f0e6']
/** Từ thêm trong lần mở máy này, phòng khi chơi lại mà chưa mở lại game. */
const session = new Set<string>(), dropped = new Set<string>()
export const viOf = (t: Text): string => (typeof t === 'string' ? t : t.m.replace(/\{(\d)\}/g, (_, i) => { const v = t.a[Number(i)]; return typeof v === 'object' ? viOf(v) : String(v ?? '') }))
/** Lời của máy khi nó không hiểu tranh vẽ gì. */
const GUESSES: ((n: Text) => Text)[] = [
  (n) => msg('Chắc là {0} đang đòi nợ', n), (n) => msg('{0} sau một đêm mất ngủ', n), (n) => msg('Một {0}, hoặc bản đồ kho báu', n), (n) => msg('Tôi thề đây là {0}', n),
  (n) => msg('{0} bị xe tông', n), (n) => msg('Chân dung {0} do em bé vẽ', n), (n) => msg('{0} đi lạc trong mơ', n), (n) => msg('Nghi là {0}, chín phần trăm', n),
]
const PLOTS: ((n: Text) => Text)[] = [
  (n) => msg('Bỗng nhiên {0} xuất hiện', n), (n) => msg('Không ai ngờ {0} lại biết nói', n), (n) => msg('Và thế là {0} bỏ nhà ra đi', n), (n) => msg('Cả xóm đổ ra xem {0}', n), (n) => msg('Hoá ra thủ phạm chính là {0}', n),
]
const HUE_WORDS: [string, string[]][] = [['#27a857', ['cái cây', 'con ếch', 'con rồng', 'khủng long']], ['#2f7df6', ['con cá', 'đám mây', 'dòng sông', 'cơn mưa']], ['#e8382f', ['quả ớt', 'cái ô', 'bông hoa', 'lì xì']], ['#ffd21f', ['mặt trời', 'quả chuối', 'con vịt', 'ngôi sao']], ['#8a5a32', ['con chó', 'ngôi nhà', 'quả dừa', 'con khỉ']]]

export class DrawSim implements GameHost<DrawState> {
  state: DrawState
  readonly mode: Mode
  r: Rng
  /** Mọi tranh đã vẽ, kể cả chưa mở. */
  pics = new Map<string, Op[]>()
  albums: Album[] = []
  work: Work[] = []
  words: string[]
  word: Text = ''
  private ctx: HostCtx
  private gid: string
  private plan: Kind[] = []
  private pos: number[]
  private off: number[] = []
  private ev = new EventLog()
  private tags = new Map<string, Art>()
  private acked: Set<string>[]
  private want: number[]
  private hearts: Map<string, number>[]
  private reacted: number[]
  private sent: number[]
  private lastReact: number[]
  private fast: number
  private len: string
  private order: number[] = []
  private clock = 0
  private allDone = 0
  private voteBy = new Map<number, number>()
  private voteKey = 0
  private turnKey = 0
  private queue: number[] = []
  private botOps: { by: number; op: Op }[] = []
  private botNext = 0
  private drawn: { by: number; op: Op; turn?: number }[] = []
  private lists: Op[][] = []
  private partial: Map<number, Op> = new Map()
  private choices: { w: Text; level: number; art?: string }[] = []
  private guessAt: number[] = []
  private feedback: ('no' | 'near' | 'hit' | null)[]
  private used = new Set<string>()
  private fakes: number[] = []
  private saved: Entry[] = []
  private snapN = 0
  private slots: string[] = []
  private done = false
  private chatN = 0
  private revealed = 0

  constructor(ctx: HostCtx) {
    this.ctx = ctx
    const o = ctx.options
    this.r = rng(ctx.seed)
    this.gid = (ctx.seed >>> 0).toString(36)
    this.mode = modeOf(o.mode)
    this.len = o.len ?? 'mid'
    this.fast = PACE[o.time] ?? 1
    const seats: Seat[] = ctx.players.map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.online, ready: false, score: 0 }))
    // Ít người thì máy chen vào cho đủ vui (mặc định); trò cần tối thiểu ba người thì luôn chen
    const need = this.mode.id === 'gian' ? (o.fill === 'off' ? 3 : 4) : o.fill === 'off' ? (this.mode.group === 'guess' ? 2 : 1) : this.mode.group === 'guess' ? 2 : this.mode.group === 'chain' ? this.mode.min : 3
    for (let i = 0; seats.length < Math.min(8, need); i++) seats.push({ id: 'may' + i, name: VIRTUAL[i], color: EXTRA_COLORS.find((c) => !seats.some((s) => s.color === c)) ?? '#9aa0ab', bot: true, online: true, ready: false, score: 0 })
    const n = seats.length
    this.work = seats.map(() => ({ done: false, text: '', ink: [], botAt: 0, idea: '', album: 0, rolls: 0, wantMine: false }))
    this.acked = seats.map(() => new Set())
    this.want = seats.map(() => -1)
    this.hearts = seats.map(() => new Map())
    this.reacted = seats.map(() => 0); this.sent = seats.map(() => 0); this.lastReact = seats.map(() => -9)
    this.feedback = seats.map(() => null)
    this.pos = shuffle(this.r, seats.map((_, i) => i))
    const custom = String(o.words ?? '').split('\n').filter(Boolean)
    this.words = [...new Set([...custom, ...session])].filter((w) => !dropped.has(w)).slice(0, MAX_WORDS)
    this.slots = [...custom]
    this.state = { mode: this.mode.id, phase: 'intro', t: 0, left: 20, total: 20, step: 0, steps: 0, kind: '', seats, show: null, entries: [], named: false, theme: null, actor: -1, turn: null, spy: null, awards: [], pics: {}, strokes: [], ev: this.ev.list }
    this.timer(this.humans().length ? 20 : 3)
  }

  /* ---------- Tiện ích ---------- */
  private get seats() { return this.state.seats }
  private humans() { return this.seats.flatMap((s, i) => (!s.bot && s.online ? [i] : [])) }
  /** Trưởng phòng: người đầu tiên còn nối mạng, trùng với trưởng phòng của sảnh. */
  leader() { return this.humans()[0] ?? -1 }
  private away = (i: number) => !this.seats[i].bot && !this.seats[i].online
  private sfx(a: string) { this.ev.push('sfx', { a }) }
  private ping(i: number, v: number | number[] = 40, snd?: string) { const s = this.seats[i]; if (s.bot || !s.online) return; this.ctx.vibrate(s.id, v); if (snd) this.ctx.sound(s.id, snd) }
  private timer(sec: number) { this.state.total = this.state.left = sec; this.state.t = 0; this.allDone = 0 }
  private phase(p: Phase, sec: number) { this.state.phase = p; this.timer(sec) }
  private int = (n: number) => Math.floor(this.r() * n)
  private any = <T,>(a: readonly T[]) => a[this.int(a.length)]
  private cat() { const c = this.ctx.options.cat; return CATS.some((k) => k.id === c) ? c : 'all' }
  private idea(): Text { return this.words.length && this.r() < 0.25 ? this.any(this.words) : idea(this.r, this.cat()) }

  /* ---------- Bắt đầu ---------- */
  private begin() {
    const g = this.mode.group, n = this.seats.length
    this.sfx('go')
    if (g === 'chain') {
      const L = chainLength(this.mode.id, n, this.len)
      this.plan = chainPlan(this.mode.id, L)
      // Độ lệch khác nhau từng chặng: không ai cầm một cuốn hai lần trước khi đi đủ một vòng
      this.off = [0, ...shuffle(this.r, Array.from({ length: n - 1 }, (_, i) => i + 1))]
      this.albums = this.seats.map((_, i) => ({ owner: this.pos.indexOf(i), items: [] }))
      this.state.steps = L
      this.startStep(0)
    } else if (g === 'gallery') {
      this.plan = ['draw']; this.state.steps = 1
      this.state.theme = this.words.length && this.r() < 0.35 ? this.any(this.words) : this.r() < 0.7 ? msg(this.any(PROMPTS)[0]) : idea(this.r, this.cat())
      this.albums = this.seats.map((_, i) => ({ owner: i, items: [] }))
      this.off = [0]
      this.startStep(0)
    } else if (g === 'shared') {
      const laps = this.len === 'short' ? 2 : this.len === 'long' ? 4 : 3
      this.state.theme = this.r() < 0.6 ? msg(this.any(PROMPTS)[0]) : this.idea()
      const one = shuffle(this.r, this.seats.map((_, i) => i))
      this.queue = Array.from({ length: laps }, () => one).flat()
      this.state.steps = this.queue.length
      this.nextTurn()
    } else if (g === 'guess') this.startGuess()
    else this.startSpy()
  }

  /* ---------- Chuyền tay và phòng tranh ---------- */
  /** Cuốn sổ ghế i đang cầm ở chặng s. */
  albumOf(i: number, s: number) { const n = this.seats.length; return (((this.pos[i] - this.off[s % this.off.length]) % n) + n) % n }
  private key(i: number) { return `${this.gid}.${this.state.step}.${i}` }
  private prev(a: number): { text?: Item; pic?: Item } {
    const items = this.albums[a]?.items ?? []
    const back = [...items].reverse()
    return { text: back.find((x) => x.text !== undefined), pic: back.find((x) => x.pic) }
  }
  private startStep(s: number) {
    const st = this.state, kind = this.plan[s]
    st.step = s; st.kind = kind
    let sec = this.mode.group === 'gallery' ? (this.len === 'short' ? 120 : this.len === 'long' ? 300 : 200) * this.fast : SECONDS[kind] * this.fast
    if (this.mode.id === 'toc') sec = Math.max(8, sec * 0.78 ** s * 0.85)
    this.phase('work', Math.round(sec))
    this.seats.forEach((p, i) => {
      const album = this.mode.group === 'gallery' ? i : this.albumOf(i, s)
      this.work[i] = { done: false, text: '', ink: [], botAt: p.bot ? 2.5 + this.r() * Math.min(11, sec * 0.45) : 0, idea: this.idea(), album, rolls: 0, wantMine: false }
      if (kind === 'patch') {
        const src = this.prev(album).pic, base = [...(this.pics.get(src?.pic ?? '') ?? [])]
        const w2 = 230 + this.int(120), h = 230 + this.int(120), x = 40 + this.int(720 - w2), y = 40 + this.int(720 - h)
        base.push(encode('R', '#ffffff', 0, [x, y, x + w2, y + h]))
        this.pics.set(`b.${s}.${album}`, base)
      }
      p.ready = false
      this.ping(i, [30, 40, 60], 'item')
    })
  }
  /** Nét có sẵn trên giấy trước khi người này vẽ. */
  private baseKey(i: number): string | undefined {
    const k = this.state.kind, a = this.work[i].album
    if (k === 'patch') return `b.${this.state.step}.${a}`
    if (k === 'add') return this.prev(a).pic?.pic
    return undefined
  }
  private botFill(i: number) {
    const w = this.work[i], kind = this.state.kind as Kind, a = w.album, prev = this.prev(a), tag = prev.pic?.pic ? this.tags.get(prev.pic.pic) : undefined
    if (TEXT_KINDS.includes(kind)) {
      if (kind === 'write') w.text = '', w.idea = this.r() < 0.55 ? artName(randomArt(this.r)) : this.idea()
      else if (tag && this.r() < 0.72) w.idea = artName(this.r() < 0.7 ? tag : { id: tag.id, mod: this.int(MODS.length) })
      else w.idea = this.any(GUESSES)(this.lookAt(this.pics.get(prev.pic?.pic ?? '') ?? []))
      return
    }
    const wanted = prev.text?.text, theme = this.state.theme
    let art: Art | null = null, box: [number, number, number] | undefined
    if (kind === 'draw') art = artFor(viOf(this.mode.group === 'gallery' ? theme! : wanted ?? w.idea))
    else if (kind === 'redraw') art = tag ?? null
    else if (kind === 'frame') {
      art = tag ?? artFor(viOf(theme ?? this.albums[a].items[0]?.text ?? w.idea))
      // Mỗi khung nhích một chút thành chuyển động
      const s = this.state.step
      box = [40 + ((s * 70) % 360), 180 - (s % 2) * 90, 420]
    } else if (kind === 'add') { art = randomArt(this.r, false); box = [this.int(2) * 520 + 20, this.int(2) * 520 + 20, 250] }
    else if (kind === 'patch') {
      const hole = decode(this.pics.get(`b.${this.state.step}.${a}`)!.at(-1)!).p
      art = randomArt(this.r, false); const side = Math.min(hole[2] - hole[0], hole[3] - hole[1]); box = [hole[0], hole[1], side]
    } else if (kind === 'panel') { art = randomArt(this.r); w.idea = this.any(PLOTS)(msg(ARTS[art.id][0])) }
    art ??= { ...randomArt(this.r), mod: -1 }
    w.ink = draw(art, this.r, box)
    this.tags.set(`${this.state.step}.${a}`, art)
    if (kind === 'draw' && !wanted && this.mode.group === 'chain') w.idea = artName(art)
  }
  /** Máy "nhìn" tranh người vẽ: đoán theo màu trội. */
  private lookAt(ops: Op[]): Text {
    const n = new Map<string, number>()
    for (const o of ops) { const c = '#' + o.slice(1, 7); n.set(c, (n.get(c) ?? 0) + o.length) }
    let best = '', top = 0
    for (const [c, v] of n) if (c !== '#1b1530' && c !== '#ffffff' && v > top) { best = c; top = v }
    const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
    const near = best && HUE_WORDS.find(([c]) => rgb(c).reduce((s, v, k) => s + Math.abs(v - rgb(best)[k]), 0) < 170)
    return msg(near ? this.any(near[1]) : ARTS[this.any(Object.keys(ARTS))][0])
  }
  private collect() {
    const st = this.state, kind = st.kind as Kind, s = st.step
    if (this.mode.group === 'shared') return this.collectTitles()
    this.seats.forEach((p, i) => {
      const w = this.work[i], a = w.album
      const textual = TEXT_KINDS.includes(kind), empty = textual ? !w.text : !w.ink.length
      // Vắng mặt, là máy, hoặc bỏ trống chữ thì máy điền để chuyền không đứt
      const filled = p.bot ? !w.done : empty && (textual || this.away(i))
      if (filled) this.botFill(i)
      const item: Item = { by: i }
      if (textual) { item.text = w.text || w.idea; if (!w.text && !p.bot) item.auto = true }
      else {
        const base = this.baseKey(i), under = (base && this.pics.get(base)) || [], key = `${s}.${a}`
        // Nét nền dài quá thì bỏ bớt phần cũ nhất để tranh chuyền mãi vẫn gọn
        let all = [...under, ...w.ink], cut = 0
        while (inkSize(all) > MAX_INK * 1.5 && cut < under.length) all = all.slice(1), cut++
        this.pics.set(key, all)
        item.pic = key; item.from = under.length - cut
        if (filled && !p.bot) item.auto = true
        if (kind === 'panel') item.text = w.text || (p.bot || filled ? w.idea : msg('…'))
      }
      // Câu đề ban đầu của những trò vẽ trước
      if (!s && !textual && this.mode.group === 'chain') this.albums[a].items.push({ by: i, text: w.idea, auto: true })
      this.albums[a].items.push(item)
    })
    this.sfx('swish')
    if (s + 1 < this.plan.length) return this.startStep(s + 1)
    if (this.mode.group === 'gallery') {
      this.state.entries = shuffle(this.r, this.seats.map((_, i) => i)).map((by, id) => ({ id, by: -1, pic: this.albums[by].items.at(-1)!.pic, votes: 0 }))
      this.saved = this.state.entries.map((e) => ({ ...e, by: this.albums.findIndex((a) => a.items.at(-1)!.pic === e.pic) }))
      for (const e of this.state.entries) this.state.pics[e.pic!] = this.pics.get(e.pic!)!
      return this.startVote(45)
    }
    this.startShow()
  }

  /** Bức tường chung: gom tên mọi người đặt rồi bầu. */
  private collectTitles() {
    this.saved = shuffle(this.r, this.seats.map((_, i) => i)).map((by, id) => {
      if (this.seats[by].bot ? !this.work[by].done : !this.work[by].text) this.botFill(by)
      return { id, by, text: this.work[by].text || this.work[by].idea, votes: 0 }
    })
    this.state.entries = this.saved.map((e) => ({ ...e, by: -1 }))
    this.startVote(40)
  }

  /* ---------- Mở sổ ---------- */
  private startShow() {
    this.order = shuffle(this.r, this.albums.map((_, i) => i))
    this.state.show = { a: 0, s: -1, n: this.albums.length, owner: this.albums[this.order[0]].owner, items: [], dur: 3, rep: 0, auto: this.ctx.options.pace === 'auto', hearts: 0 }
    this.phase('show', 0)
    this.sfx('wave')
  }
  private showAt(a: number, s: number): void {
    const st = this.state, sh = st.show!
    if (a >= this.order.length) return this.startAwards()
    const al = this.albums[this.order[a]]
    if (s >= al.items.length) return this.showAt(a + 1, -1)
    sh.a = a; sh.s = s; sh.owner = al.owner; sh.items = al.items.slice(0, s + 1); sh.rep = 0; st.t = 0
    st.pics = {}
    for (const it of sh.items) if (it.pic) st.pics[it.pic] = this.pics.get(it.pic)!
    const it = al.items[s]
    sh.hearts = it?.pic ? this.heartsOn(a, s) : 0
    sh.dur = s < 0 ? 2.5 : (it.pic ? replayTime(st.pics[it.pic].slice(it.from)) + 1.2 : 0) + (it.text !== undefined ? 1.8 : 0)
    this.sfx(s < 0 ? 'bell' : it.pic ? 'pencil' : 'card')
  }
  private heartsOn(a: number, s: number) { return this.hearts.filter((h) => h.get(String(a)) === s).length }
  private step2(skip: boolean) { const sh = this.state.show!; this.showAt(skip ? sh.a + 1 : sh.a, skip ? -1 : sh.s + 1) }

  /* ---------- Bầu chọn ---------- */
  private startVote(sec: number) {
    this.voteBy.clear(); this.voteKey++
    this.phase('vote', Math.round(sec * Math.max(1, this.fast)))
    this.seats.forEach((p, i) => { p.ready = false; this.work[i].botAt = 2 + this.r() * 5; this.ping(i, 40, 'item') })
    this.sfx('bell')
  }
  private authorOf(id: number) { return this.saved.find((e) => e.id === id)?.by ?? -1 }
  private endVote() {
    const st = this.state
    for (const e of st.entries) e.votes = [...this.voteBy.values()].filter((v) => v === e.id).length
    for (const e of st.entries) { e.by = this.authorOf(e.id); if (e.by >= 0) this.seats[e.by].score += e.votes * 100 }
    st.named = true
    this.startAwards()
  }

  /* ---------- Bảng vàng ---------- */
  private startAwards() {
    const st = this.state, out: Award[] = []
    const top = (v: number[]) => { let k = -1; v.forEach((x, i) => { if (x > 0 && (k < 0 || x > v[k])) k = i }); return k }
    if (this.mode.group === 'chain') {
      let best: { n: number; it: Item } | null = null
      this.order.forEach((al, a) => this.albums[al].items.forEach((it, s) => {
        if (!it.pic) return
        const n = this.heartsOn(a, s)
        this.seats[it.by].score += n * 100
        if (n && (!best || n > best.n)) best = { n, it }
      }))
      const b = best as { n: number; it: Item } | null
      if (b) out.push({ title: msg('Bức được thả tim nhiều nhất'), seat: b.it.by, pic: b.it.pic, n: b.n })
    } else if (st.entries.length) {
      const e = [...st.entries].sort((a, b) => b.votes - a.votes)[0]
      if (e.votes) out.push({ title: this.mode.group === 'shared' ? msg('Cái tên hay nhất') : msg('Kiệt tác của năm'), seat: e.by, pic: this.mode.group === 'shared' ? 'live' : e.pic, text: e.text, n: e.votes })
    }
    if (this.mode.group !== 'guess' && this.mode.group !== 'spy') {
      this.seats.forEach((p, i) => { p.score += this.reacted[i] * 5 })
      const c = top(this.reacted)
      if (c >= 0) out.push({ title: msg('Cây hài của phòng'), seat: c, n: this.reacted[c] })
    } else {
      const w = top(this.seats.map((s) => s.score))
      if (w >= 0) out.push({ title: this.mode.group === 'guess' ? msg('Thánh đoán mò') : msg('Bậc thầy nguỵ trang'), seat: w, n: this.seats[w].score })
    }
    const f = top(this.sent)
    if (f >= 0) out.push({ title: msg('Khán giả nhiệt tình nhất'), seat: f, n: this.sent[f] })
    st.awards = out
    if (!st.entries.length) st.pics = {}
    for (const a of out) if (a.pic) st.pics[a.pic] = a.pic === 'live' ? this.wall() : this.pics.get(a.pic)!
    st.show = null; st.turn = null
    this.phase('awards', this.humans().length ? 120 : 6)
    this.sfx('win'); this.sfx('crowd')
  }
  private finish() {
    if (this.done) return
    this.done = true
    this.state.phase = 'over'
    const real = this.seats.filter((s) => !s.id.startsWith('may')).sort((a, b) => b.score - a.score)
    this.ctx.end({
      title: real[0]?.score ? msg('{0} toả sáng nhất buổi', real[0].name) : msg('Một buổi vẽ bậy thành công'),
      rows: real.map((s) => ({ id: s.id, name: s.name, color: s.color, rank: 1 + real.filter((o) => o.score > s.score).length, detail: msg('{0} điểm', s.score) })),
    })
  }

  /* ---------- Bức tường chung ---------- */
  private wall() { return this.drawn.map((d) => d.op) }
  private sync() {
    this.state.pics.live = this.wall()
    this.state.strokes = [...this.partial.values()]
  }
  private newCanvas() { this.drawn = []; this.lists = this.seats.map(() => []); this.partial.clear(); this.sync() }
  /** Người i gửi: giữ lại `from` nét đầu của mình, thay phần sau bằng nét mới. */
  private setList(i: number, from: number, ops: Op[]) {
    const old = this.lists[i] ?? (this.lists[i] = [])
    if (from > old.length) return
    let keep = from
    this.drawn = this.drawn.filter((d) => !this.mine(d, i) || keep-- > 0)
    this.drawn.push(...ops.map((op) => ({ by: i, op, turn: this.turnKey })))
    this.lists[i] = [...old.slice(0, from), ...ops]
    this.partial.delete(i)
    this.sync()
  }
  private mine = (d: { by: number; turn?: number }, i: number) => d.by === i && d.turn === this.turnKey
  private nextTurn() {
    const st = this.state
    this.flush()
    if (this.queue.length && st.phase === 'turns') { this.queue.shift(); st.step++ }
    if (st.phase !== 'turns') { this.newCanvas(); st.step = 0 }
    if (!this.queue.length) {
      // Vẽ xong thì cả nhà đặt tên
      this.plan = ['title']; st.kind = 'title'; st.step = 0; st.steps = 1; st.actor = -1
      this.pics.set('wall', this.wall())
      this.phase('work', Math.round(SECONDS.title * this.fast))
      this.seats.forEach((p, i) => { this.work[i] = { done: false, text: '', ink: [], botAt: p.bot ? 3 + this.r() * 6 : 0, idea: this.any(GUESSES)(this.lookAt(this.wall())), album: i, rolls: 0, wantMine: false }; p.ready = false })
      return
    }
    const i = this.queue[0]
    st.actor = i; this.turnKey++
    this.lists[i] = []
    this.phase('turns', Math.round((this.seats[i].bot ? 6 : this.away(i) ? 4 : 20) * (this.seats[i].bot ? 1 : this.fast)))
    this.botOps = []
    if (this.seats[i].bot || this.away(i)) {
      const art = randomArt(this.r, false)
      this.botOps = draw(art, this.r, [40 + this.int(440), 40 + this.int(440), 260 + this.int(100)]).map((op) => ({ by: i, op }))
      this.botNext = 0.8
    }
    this.ping(i, [60, 60, 120], 'bell')
    this.sfx('tick')
  }
  private flush() { this.drawn.push(...this.botOps); this.botOps = []; this.partial.clear(); this.sync() }
  private tickBot(dt: number, gap: number) {
    if (!this.botOps.length || (this.botNext -= dt) > 0) return
    const x = this.botOps.shift()!
    this.drawn.push(x)
    this.botNext = gap
    this.sync()
  }

  /* ---------- Đoán nhanh tay ---------- */
  private get teams() { return this.ctx.options.team === 'team' && this.seats.length >= 4 }
  teamOf = (i: number) => (this.teams ? i % 2 : -1)
  private startGuess() {
    const rounds = this.len === 'long' ? 3 : this.len === 'short' ? 1 : this.seats.length <= 3 ? 2 : 1
    const one = shuffle(this.r, this.seats.map((_, i) => i))
    if (this.teams) one.sort((a, b) => a % 2 - b % 2)
    // Hai đội thay phiên nhau
    const mixed = this.teams ? one.map((_, k) => { const a = one.filter((i) => i % 2 === 0), b = one.filter((i) => i % 2 === 1); return (k % 2 ? b : a)[(k >> 1) % Math.max(1, (k % 2 ? b : a).length)] }) : one
    this.queue = Array.from({ length: rounds }, () => mixed).flat()
    this.state.steps = this.queue.length
    this.state.step = -1
    this.pickWords()
  }
  private pickWords() {
    const st = this.state
    st.step++
    if (!this.queue.length) return this.startAwards()
    const first = this.queue.shift()!, drawers = [first]
    if (this.ctx.options.team === 'duo' && this.seats.length >= 4) {
      let k = (first + 1) % this.seats.length
      while (k === first || this.seats[k].bot !== this.seats[first].bot && this.seats[k].bot) k = (k + 1) % this.seats.length
      drawers.push(k)
    }
    const bot = drawers.every((i) => this.seats[i].bot || this.away(i))
    const cat = this.cat(), arts = new Map(Object.keys(ARTS).map((k) => [ARTS[k][0], k]))
    const pool = (level: number) => WORDS.filter((w) => w.level === level && !this.used.has(w.vi) && (cat === 'all' || w.cat === cat) && (!bot || arts.has(w.vi)))
    this.choices = [1, 2, 3].map((level) => {
      let p = pool(level)
      if (!p.length) p = WORDS.filter((w) => !this.used.has(w.vi) && (!bot || arts.has(w.vi)))
      if (!p.length) this.used.clear(), p = WORDS.filter((w) => arts.has(w.vi))
      const w = this.any(p)
      this.used.add(w.vi)
      return { w: msg(w.vi), level, art: arts.get(w.vi) }
    })
    const own = this.words.filter((w) => !this.used.has(w))
    if (!bot && own.length && this.r() < 0.6) { const w = this.any(own); this.used.add(w); this.choices[2] = { w, level: 3 } }
    st.turn = { phase: 'pick', drawers, team: this.teamOf(first), no: st.step + 1, of: st.step + 1 + this.queue.length, cat: '', mask: null, word: null, chat: [], hits: [] }
    st.actor = first; this.turnKey++
    this.feedback = this.seats.map(() => null)
    this.newCanvas()
    this.phase('guess', bot ? 2 : 12)
    for (const i of drawers) this.ping(i, [60, 60, 120], 'bell')
  }
  private startDraw(k: number) {
    const st = this.state, t = st.turn!, c = this.choices[k] ?? this.choices[0]
    this.word = c.w
    t.phase = 'draw'
    const word = WORDS.find((w) => w.vi === viOf(c.w))
    t.cat = word ? CATS.find((x) => x.id === word.cat)!.name : 'Từ của nhóm'
    t.mask = this.mask(0)
    this.revealed = 0
    this.timer(Math.round(75 * this.fast))
    this.guessAt = this.seats.map(() => 6 + this.r() * 9)
    const bot = t.drawers.every((i) => this.seats[i].bot || this.away(i))
    this.botOps = []
    if (bot) {
      const art = c.art ? { id: c.art, mod: -1 } : randomArt(this.r, false)
      this.botOps = draw(art, this.r).map((op) => ({ by: t.drawers[0], op }))
      this.botNext = 1
    }
    this.sfx('go')
  }
  /** Chữ che: hai thứ tiếng, lộ dần n chữ cái. */
  private mask(n: number): [string, string] {
    const vi = viOf(this.word), en = typeof this.word === 'string' ? this.word : WORDS.find((w) => w.vi === vi)?.en ?? vi
    const one = (s: string, salt: number) => {
      const chars = [...s], at = chars.flatMap((c, i) => (c === ' ' ? [] : [i])), r = rng(this.ctx.seed + salt + this.state.step)
      const show = new Set(shuffle(r, at).slice(0, Math.min(n, at.length - 1)))
      return chars.map((c, i) => (c === ' ' ? ' ' : show.has(i) ? c : '_')).join('')
    }
    return [one(vi, 1), one(en, 2)]
  }
  private guess(i: number, raw: string) {
    const t = this.state.turn!
    if (t.drawers.includes(i) || t.hits.includes(i) || (this.teams && this.teamOf(i) !== t.team)) return
    const text = clean(raw, MAX_GUESS)
    if (!text) return
    const vi = viOf(this.word), en = typeof this.word === 'string' ? '' : WORDS.find((w) => w.vi === vi)?.en ?? ''
    const v = judge(text, [vi, en])
    this.feedback[i] = v
    this.work[i].text = text
    t.chat = [...t.chat, { i: ++this.chatN, by: i, kind: v, ...(v === 'no' && { text }) }].slice(-9)
    if (v === 'hit') {
      const st = this.state
      t.hits.push(i)
      this.seats[i].score += 50 + Math.round(100 * Math.max(0, st.left / st.total)) + (t.hits.length === 1 ? 25 : 0)
      for (const d of t.drawers) this.seats[d].score += 40
      this.ping(i, [40, 40, 80], 'ok'); this.sfx('ok')
    } else if (v === 'near') { this.ping(i, 30); this.sfx('tick') }
    else this.sfx('pencil')
  }
  private reveal() {
    const t = this.state.turn!
    t.phase = 'reveal'; t.word = this.word; t.mask = null
    this.flush()
    const key = `g.${this.state.step}`
    this.pics.set(key, this.wall())
    if (this.drawn.length) this.saved.push({ id: this.saved.length, by: t.drawers[0], pic: key, text: this.word, votes: 0 })
    this.timer(6)
    this.sfx(t.hits.length ? 'win' : 'lose')
  }
  private tickGuess(dt: number) {
    const st = this.state, t = st.turn!
    if (t.phase === 'pick') {
      const d = t.drawers[0]
      if (st.left <= 0 || (this.seats[d].bot && st.t > 1.5)) this.startDraw(this.seats[d].bot ? this.int(2) : 0)
      else if (t.drawers.every(this.away) && st.t > 3) this.startDraw(0)
    } else if (t.phase === 'draw') {
      this.tickBot(dt, Math.max(0.5, (st.total * 0.45) / (this.botOps.length + 1)))
      const frac = 1 - st.left / st.total
      const want = frac > 0.72 ? 2 : frac > 0.45 ? 1 : 0
      if (want > this.revealed) { this.revealed = want; t.mask = this.mask(want); this.sfx('item') }
      const eligible = this.seats.map((_, i) => i).filter((i) => !t.drawers.includes(i) && (!this.teams || this.teamOf(i) === t.team))
      for (const i of eligible) {
        if (!this.seats[i].bot || t.hits.includes(i) || (this.guessAt[i] -= dt) > 0) continue
        this.guessAt[i] = 5 + this.r() * 8
        const vi = viOf(this.word), cat = WORDS.find((w) => w.vi === vi)?.cat
        if (this.drawn.length >= 3 && this.r() < frac * 0.45) this.guess(i, vi)
        else this.guess(i, this.any(WORDS.filter((w) => !cat || w.cat === cat).filter((w) => w.vi !== vi)).vi)
      }
      const humansLeft = t.drawers.every(this.away) && !this.botOps.length && st.t > 8
      if (st.left <= 0 || (eligible.length && eligible.every((i) => t.hits.includes(i) || this.away(i))) || humansLeft) this.reveal()
    } else if (st.left <= 0) this.pickWords()
  }

  /* ---------- Hoạ sĩ giả ---------- */
  private startSpy() {
    const rounds = this.len === 'short' ? 1 : this.len === 'long' ? 3 : 2
    this.state.spy = { phase: 'look', turn: -1, lap: 0, laps: 2, round: 0, rounds, cat: '', word: null, fake: -1, votes: null, guess: null, choices: null }
    this.spyRound()
  }
  private spyRound() {
    const st = this.state, sp = st.spy!, cat = this.cat()
    sp.round++
    let p = WORDS.filter((w) => w.level < 3 && !this.used.has(w.vi) && (cat === 'all' || w.cat === cat))
    if (p.length < 6) p = WORDS.filter((w) => w.level < 3)
    const w = this.any(p)
    this.used.add(w.vi)
    const own = this.words.length && this.r() < 0.3 ? this.any(this.words) : null
    this.word = own ?? msg(w.vi)
    const others = shuffle(this.r, WORDS.filter((x) => x.cat === w.cat && x.vi !== w.vi)).slice(0, own ? 0 : 5).map((x) => msg(x.vi) as Text)
    if (own) others.push(...shuffle(this.r, this.words.filter((x) => x !== own)).slice(0, 2), ...shuffle(this.r, [...p]).slice(0, 3).map((x) => msg(x.vi) as Text))
    this.choices = shuffle(this.r, [this.word, ...others]).map((c) => ({ w: c, level: 1 }))
    let fakes = this.seats.map((_, i) => i).filter((i) => !this.fakes.includes(i))
    if (!fakes.length) fakes = this.seats.map((_, i) => i)
    const fake = this.any(fakes)
    this.fakes.push(fake)
    this.order = shuffle(this.r, this.seats.map((_, i) => i))
    // Hoạ sĩ giả không phải vẽ đầu tiên
    if (this.order[0] === fake) this.order.push(this.order.shift()!)
    this.queue = [...this.order, ...this.order]
    Object.assign(sp, { phase: 'look', turn: -1, lap: 0, cat: own ? 'Từ của nhóm' : CATS.find((c) => c.id === w.cat)!.name, word: null, fake: -1, votes: null, guess: null, choices: null })
    this.spyFake = fake
    this.state.actor = -1
    this.newCanvas()
    st.steps = this.queue.length; st.step = 0
    this.phase('spy', 9)
    this.seats.forEach((_, i) => this.ping(i, 60, 'item'))
  }
  private spyFake = -1
  private spyTurn() {
    const st = this.state, sp = st.spy!
    if (!this.queue.length) {
      sp.phase = 'vote'; sp.turn = -1; st.actor = -1; this.voteBy.clear(); this.voteKey++
      this.timer(Math.round(40 * Math.max(1, this.fast)))
      this.seats.forEach((p, i) => { p.ready = false; this.work[i].botAt = 2 + this.r() * 6; this.ping(i, 40, 'bell') })
      return this.sfx('bell')
    }
    const i = this.queue.shift()!
    st.step++
    sp.phase = 'turns'; sp.turn = i; sp.lap = st.step > this.order.length ? 2 : 1
    st.actor = i; this.turnKey++
    this.lists[i] = []
    this.timer(Math.round(this.seats[i].bot ? 2.5 : this.away(i) ? 3 : 22 * this.fast))
    this.botOps = []
    if (this.seats[i].bot || this.away(i)) {
      const vi = viOf(this.word), art = artFor(vi)
      const real = art && i !== this.spyFake ? draw({ id: art.id, mod: -1 }, this.r, [100, 100, 600]).filter((o) => o[0] === 'p') : draw(randomArt(this.r, false), this.r, [100 + this.int(300), 100 + this.int(300), 300]).filter((o) => o[0] === 'p')
      const op = real[(st.step - 1) % real.length]
      this.botOps = [{ by: i, op: this.tint(op, i) }]
      this.botNext = 1.2
    }
    this.ping(i, [60, 60, 120], 'bell')
  }
  /** Mỗi người một màu bút, một cỡ: nhìn là biết nét của ai. */
  private tint(op: Op, i: number) { const c = this.seats[i].color === '#f4f0e6' ? '#8a5a32' : this.seats[i].color; return 'p' + c.slice(1).toLowerCase() + '1' + op.slice(8) }
  private spyEndTurn() {
    const sp = this.state.spy!
    this.flush()
    if (sp.phase === 'turns') this.spyTurn()
  }
  private spyCount() {
    const sp = this.state.spy!, n = this.seats.map(() => 0)
    for (const v of this.voteBy.values()) n[v]++
    sp.votes = n
    const top = Math.max(...n), caught = top > 0 && n[this.spyFake] === top && n.filter((x) => x === top).length === 1
    for (const [who, v] of this.voteBy) if (v === this.spyFake && who !== this.spyFake) this.seats[who].score += 100
    sp.phase = 'caught'; sp.fake = this.spyFake
    this.caught = caught
    this.timer(5)
    this.sfx(caught ? 'win' : 'lose')
  }
  private caught = false
  private spyReveal(pick: number) {
    const sp = this.state.spy!, right = pick >= 0 && viOf(this.choices[pick].w) === viOf(this.word)
    if (!this.caught) this.seats[this.spyFake].score += 300
    else if (right) this.seats[this.spyFake].score += 200
    else this.seats.forEach((s, i) => { if (i !== this.spyFake) s.score += 100 })
    sp.phase = 'reveal'; sp.word = this.word; sp.guess = pick >= 0 ? this.choices[pick].w : null; sp.choices = null
    const key = `s.${sp.round}`
    this.pics.set(key, this.wall())
    this.saved.push({ id: this.saved.length, by: this.spyFake, pic: key, text: this.word, votes: 0 })
    this.timer(8)
    this.sfx(this.caught && !right ? 'win' : 'ooh' )
  }
  private tickSpy(dt: number) {
    const st = this.state, sp = st.spy!
    if (sp.phase === 'look') { if (st.left <= 0) this.spyTurn() }
    else if (sp.phase === 'turns') {
      this.tickBot(dt, 1)
      const i = sp.turn
      if (st.left <= -0.8 || (this.work[i].done && st.t > 0.5) || (this.seats[i].bot && st.t > 2.4)) this.spyEndTurn()
    } else if (sp.phase === 'vote') {
      this.seats.forEach((p, i) => {
        if (!p.bot || this.voteBy.has(i) || st.t < this.work[i].botAt) return
        const opts = this.seats.map((_, k) => k).filter((k) => k !== i)
        this.voteBy.set(i, i !== this.spyFake && this.r() < 0.4 ? this.spyFake : this.any(opts)); p.ready = true
      })
      if (st.left <= 0 || this.seats.every((p, i) => this.voteBy.has(i) || this.away(i))) this.spyCount()
    } else if (sp.phase === 'caught') {
      if (st.left > 0) return
      if (!this.caught) return this.spyReveal(-1)
      sp.phase = 'last'; sp.choices = this.choices.map((c) => c.w)
      this.timer(18)
      this.ping(this.spyFake, [60, 60, 120], 'bell')
    } else if (sp.phase === 'last') {
      const f = this.spyFake
      if ((this.seats[f].bot || this.away(f)) && st.t > 3) this.spyReveal(this.int(this.choices.length))
      else if (st.left <= 0) this.spyReveal(-1)
    } else if (st.left <= 0) {
      if (sp.round < sp.rounds) this.spyRound(); else this.startAwards()
    }
  }

  /* ---------- Từ của nhóm ---------- */
  private addWord(raw: unknown) {
    const w = clean(raw, MAX_WORD)
    if (w.length < 2 || this.words.includes(w) || this.words.length >= MAX_WORDS) return
    this.words = [...this.words, w]
    session.add(w); dropped.delete(w)
    let slot = this.slots.indexOf('')
    if (slot < 0) slot = this.slots.length
    this.slots[slot] = w
    packWord(w).forEach((v, j) => this.ctx.setSave(`w${slot}_${j}`, v))
  }
  private delWord(raw: unknown) {
    const w = String(raw)
    this.words = this.words.filter((x) => x !== w)
    session.delete(w); dropped.add(w)
    const slot = this.slots.indexOf(w)
    if (slot >= 0) { this.slots[slot] = ''; this.ctx.setSave(`w${slot}_0`, 0) }
  }

  /* ---------- Vào ---------- */
  input(id: string, d: any) {
    const st = this.state, i = this.seats.findIndex((s) => s.id === id)
    if (i < 0 || !d || typeof d !== 'object' || this.seats[i].bot) return
    const lead = i === this.leader(), w = this.work[i]
    if (d.a === 'have') { if (typeof d.p === 'string' && d.p.length < 60) { this.acked[i].add(d.p); if (d.p.startsWith('mine:')) w.wantMine = false } return }
    if (d.a === 'need') { if (typeof d.p === 'string') { this.acked[i].delete(d.p); if (d.p.startsWith('mine:')) w.wantMine = true } return }
    if (d.a === 'react') {
      const e = Number(d.v)
      if (!(e >= 0 && e < EMOJI.length) || this.clock - this.lastReact[i] < 0.35) return
      this.lastReact[i] = this.clock
      this.ev.push('rx', { a: e | 0, b: i })
      this.sent[i]++
      const by = st.phase === 'show' && st.show!.s >= 0 ? st.show!.items[st.show!.s].by : st.phase === 'turns' || st.phase === 'guess' ? st.actor : -1
      if (by >= 0 && by !== i) this.reacted[by]++
      return
    }
    if (lead && d.a === 'word') return void (d.del !== undefined ? this.delWord(d.del) : this.addWord(d.add))
    if (st.phase === 'intro') {
      if (lead && d.a === 'go') this.begin()
      if (lead && d.a === 'hold' && st.total < 120) { st.total = 120; st.left = 120 - st.t }
      return
    }
    if (st.phase === 'work') {
      if (d.k !== this.key(i)) return
      if (d.a === 'text') { w.text = clean(d.t, MAX_TEXT); if (typeof d.done === 'boolean') w.done = d.done && (!!w.text || st.kind === 'panel') }
      else if (d.a === 'ink') this.ink(i, d)
      else if (d.a === 'done') w.done = !!d.v
      else if (d.a === 'idea' && w.rolls < 8) { w.rolls++; w.idea = this.idea() }
      return
    }
    if (st.phase === 'show') {
      const sh = st.show!
      if (d.a === 'heart') {
        const it = sh.items.find((_, s) => `${sh.a}.${s}` === d.c)
        if (!it?.pic || it.by === i) return
        const s = sh.items.indexOf(it)
        if (this.hearts[i].get(String(sh.a)) === s) this.hearts[i].delete(String(sh.a)); else this.hearts[i].set(String(sh.a), s)
        sh.hearts = sh.items[sh.s]?.pic ? this.heartsOn(sh.a, sh.s) : 0
        this.sfx('heart')
      } else if (lead && d.c === `${sh.a}.${sh.s}`) {
        if (d.a === 'next' && st.t > 0.4) this.step2(false)
        else if (d.a === 'skip' && st.t > 0.4) this.step2(true)
        else if (d.a === 'replay') { sh.rep++; st.t = 0 }
        else if (d.a === 'auto') sh.auto = !sh.auto
      }
      return
    }
    if (st.phase === 'vote' || (st.phase === 'spy' && st.spy!.phase === 'vote')) {
      if (d.a !== 'vote' || d.k !== this.voteKey) return
      const v = Number(d.v)
      if (st.phase === 'vote') { if (!st.entries.some((e) => e.id === v) || this.authorOf(v) === i) return }
      else if (!(v >= 0 && v < this.seats.length) || v === i) return
      this.voteBy.set(i, v); this.seats[i].ready = true; this.sfx('tick')
      return
    }
    if (st.phase === 'turns') { if (i === st.actor && d.k === `${this.gid}.t${this.turnKey}`) this.canvas(i, d, MAX_OPS); return }
    if (st.phase === 'guess') {
      const t = st.turn!
      if (d.a === 'guess' && t.phase === 'draw') this.guess(i, d.t)
      else if (t.drawers.includes(i) && d.k === `${this.gid}.t${this.turnKey}`) {
        if (d.a === 'pick' && t.phase === 'pick' && i === t.drawers[0]) this.startDraw(Number(d.v) | 0)
        else if (t.phase === 'draw') this.canvas(i, d, MAX_OPS)
      }
      return
    }
    if (st.phase === 'spy') {
      const sp = st.spy!
      if (sp.phase === 'turns' && i === sp.turn && d.k === `${this.gid}.t${this.turnKey}`) this.canvas(i, d, 1)
      else if (sp.phase === 'last' && i === this.spyFake && d.a === 'pick') { const v = Number(d.v); if (v >= 0 && v < this.choices.length) this.spyReveal(v | 0) }
      return
    }
    if (st.phase === 'awards') {
      if (lead && d.a === 'finish' && st.t > 1) this.finish()
      else if (d.a === 'want') { const v = Number(d.v); this.want[i] = v >= 0 && v < this.keep().length ? v | 0 : -1 }
    }
  }
  private ink(i: number, d: any) {
    const w = this.work[i], from = Number(d.from)
    if (!Number.isInteger(from) || from < 0 || from > w.ink.length) return
    const head = w.ink.slice(0, from)
    w.ink = [...head, ...cleanOps(d.ops, MAX_INK - inkSize(head), MAX_OPS - from)]
  }
  /** Vẽ trực tiếp lên TV (tường chung, đoán, hoạ sĩ giả). */
  private canvas(i: number, d: any, max: number) {
    const spy = this.state.phase === 'spy'
    if (d.a === 'live') {
      if (d.op === null) this.partial.delete(i)
      else if (isOp(d.op)) this.partial.set(i, spy ? this.tint(d.op, i) : d.op)
      this.sync()
    } else if (d.a === 'ink') {
      const from = Number(d.from), own = this.lists[i] ?? []
      if (!Number.isInteger(from) || from < 0 || from > own.length || from > max) return
      let ops = cleanOps(d.ops, MAX_INK - inkSize(this.wall()), Math.max(0, max - from))
      if (spy) ops = ops.filter((o) => o[0] === 'p').map((o) => this.tint(o, i))
      this.setList(i, from, ops)
    } else if (d.a === 'done') { this.work[i].done = !!d.v; if (this.state.phase === 'turns' && d.v) this.nextTurn(); else if (spy && d.v) { if (this.lists[i]?.length) this.spyEndTurn(); this.work[i].done = false } }
  }

  setOnline(id: string, on: boolean) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    this.seats[i].online = on
    this.acked[i].clear()
  }

  /* ---------- Nhịp ---------- */
  step(dt: number) {
    const st = this.state
    this.clock += dt
    if (st.phase === 'over') return
    st.t += dt
    st.left = st.total - st.t
    if (st.phase === 'intro') { if (st.left <= 0) this.begin() }
    else if (st.phase === 'work') {
      let all = true
      this.seats.forEach((p, i) => {
        const w = this.work[i]
        if (p.bot && !w.done && st.t >= Math.min(w.botAt, st.total - 0.5)) { this.botFill(i); w.done = true }
        p.ready = w.done
        if (!w.done && !this.away(i)) all = false
      })
      this.allDone = all ? this.allDone + dt : 0
      // Thêm chút giờ sau khi hết để điện thoại kịp gửi nét cuối
      if (st.left <= -1.2 || (this.allDone > 1.2 && st.t > 2)) this.collect()
    } else if (st.phase === 'show') {
      const sh = st.show!, auto = sh.auto || !this.humans().length
      if (st.t >= sh.dur + (auto ? 2.6 : 45)) this.step2(false)
    } else if (st.phase === 'vote') {
      this.seats.forEach((p, i) => {
        if (!p.bot || this.voteBy.has(i) || st.t < this.work[i].botAt) return
        const opts = st.entries.filter((e) => this.authorOf(e.id) !== i)
        if (opts.length) this.voteBy.set(i, this.any(opts).id)
        p.ready = true
      })
      if (st.left <= 0 || (st.t > 3 && this.seats.every((p, i) => p.ready || this.away(i)))) this.endVote()
    } else if (st.phase === 'turns') {
      this.tickBot(dt, Math.max(0.25, 4 / (this.botOps.length + 1)))
      if (st.left <= -0.8 || (this.away(st.actor) && !this.botOps.length && st.t > 4) || (this.seats[st.actor].bot && !this.botOps.length && st.t > 2)) this.nextTurn()
    } else if (st.phase === 'guess') this.tickGuess(dt)
    else if (st.phase === 'spy') this.tickSpy(dt)
    else if (st.phase === 'awards' && st.left <= 0) this.finish()
  }

  /* ---------- Ra ---------- */
  /** Các cuốn có thể lưu lại cuối buổi. */
  private keep(): { owner: number; items: Item[] }[] {
    if (this.mode.group === 'chain') return this.order.map((a) => this.albums[a])
    if (this.mode.group === 'shared') return this.drawn.length ? [{ owner: -1, items: [{ by: -1, text: this.state.theme ?? '', pic: 'wall' }] }] : []
    return this.saved.map((e) => ({ owner: this.authorOf(e.id) >= 0 ? this.authorOf(e.id) : e.by, items: [{ by: e.by, pic: e.pic, ...(e.text !== undefined && { text: e.text }) }] }))
  }

  hud(id: string) {
    const st = this.state, i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return null
    const w = this.work[i], lead = i === this.leader(), pics: Record<string, Op[]> = {}
    const send = (k: string | undefined) => { if (k && !this.acked[i].has(k)) pics[k] = this.pics.get(k) ?? []; return k }
    const h: Record<string, unknown> = { g: this.gid, mode: st.mode, phase: st.phase, lead, me: i, left: Math.max(0, Math.ceil(st.left)), total: st.total, pics }
    if (lead && (st.phase === 'intro' || st.phase === 'awards')) h.words = this.words
    if (st.phase === 'intro') h.team = this.teamOf(i)
    if (st.phase === 'work') {
      const kind = st.kind as Kind, a = w.album, prev = this.prev(a), textual = TEXT_KINDS.includes(kind), key = this.key(i)
      const task: Record<string, unknown> = { k: key, kind, step: st.step, steps: st.steps, done: w.done, blind: this.mode.id === 'mu' }
      if (textual) {
        task.idea = w.idea; task.text = w.text
        if (kind === 'describe' || kind === 'title') task.see = send(kind === 'title' && this.mode.group === 'shared' ? 'wall' : prev.pic?.pic)
      } else {
        task.got = [w.ink.length, hashOps(w.ink)]
        task.base = send(this.baseKey(i))
        if (kind === 'draw') { task.prompt = this.mode.group === 'gallery' ? st.theme : prev.text?.text ?? w.idea; task.roll = this.mode.group === 'chain' && !prev.text }
        if (kind === 'redraw') {
          if (this.mode.id === 'trinho') { const peek = Math.max(0, Math.ceil([10, 8, 7, 6][Math.min(3, st.step - 1)] * Math.max(1, this.fast) - st.t)); task.peek = peek; if (peek) task.see = send(prev.pic?.pic) }
          else task.see = send(prev.pic?.pic)
        }
        if (kind === 'frame') { task.prompt = st.step ? prev.text?.text : w.idea; task.roll = !st.step; task.onion = send(prev.pic?.pic) }
        if (kind === 'add') task.prompt = this.albums[a].items.find((x) => x.text !== undefined)?.text
        if (kind === 'panel') { task.prompt = prev.text?.text; task.text = w.text }
        if (w.wantMine) pics['mine:' + key] = w.ink
      }
      h.task = task
    }
    if (st.phase === 'show') {
      const sh = st.show!, it = sh.items[sh.s]
      h.show = { c: `${sh.a}.${sh.s}`, a: sh.a, n: sh.n, owner: sh.owner, by: it?.by ?? -1, canHeart: !!it?.pic && it.by !== i, hearted: this.hearts[i].get(String(sh.a)) === sh.s, pic: !!it?.pic, auto: sh.auto, ready: st.t > sh.dur, last: sh.a === sh.n - 1 && sh.s === this.albums[this.order[sh.a]].items.length - 1 }
    }
    if (st.phase === 'vote') h.vote = { k: this.voteKey, my: this.voteBy.get(i) ?? -1, list: st.entries.map((e) => ({ id: e.id, text: e.text, mine: this.authorOf(e.id) === i })) }
    if (st.phase === 'turns') {
      h.turns = { actor: st.actor, theme: st.theme, k: `${this.gid}.t${this.turnKey}`, next: this.queue.indexOf(i, 0) }
      if (i === st.actor) Object.assign(h.turns as object, this.turnPad(i, pics))
    }
    if (st.phase === 'guess') {
      const t = st.turn!, drawer = t.drawers.includes(i)
      h.guess = {
        phase: t.phase, drawers: t.drawers, role: drawer ? 'draw' : this.teams && this.teamOf(i) !== t.team ? 'watch' : 'guess', k: `${this.gid}.t${this.turnKey}`,
        ...(drawer && t.phase === 'pick' && { words: this.choices.map((c) => ({ w: c.w, level: c.level })), first: i === t.drawers[0] }),
        ...(drawer && t.phase === 'draw' && { word: this.word, got: [this.lists[i]?.length ?? 0, hashOps(this.lists[i] ?? [])] }),
        mask: t.mask, cat: t.cat, said: t.phase === 'draw' ? w.text : '', result: this.feedback[i], hit: t.hits.includes(i), reveal: t.word, team: t.team,
      }
    }
    if (st.phase === 'spy') {
      const sp = st.spy!, fake = i === this.spyFake, mine = sp.phase === 'turns' && sp.turn === i
      const s: Record<string, unknown> = { phase: sp.phase, turn: sp.turn, lap: sp.lap, round: sp.round, rounds: sp.rounds, cat: sp.cat, fake, word: fake && sp.phase !== 'reveal' ? null : this.word, k: `${this.gid}.t${this.turnKey}`, spy: sp.fake }
      if (mine) Object.assign(s, this.turnPad(i, pics), { color: '#' + this.tint('p000000', i).slice(1, 7) })
      if (sp.phase === 'vote') s.vote = { k: this.voteKey, my: this.voteBy.get(i) ?? -1 }
      if (sp.phase === 'last' && fake) s.choices = this.choices.map((c) => c.w)
      h.spy = s
    }
    if (st.phase === 'awards' || st.phase === 'over') {
      const list = this.keep()
      h.albums = list.map((a) => ({ owner: a.owner }))
      const a = list[this.want[i]]
      if (a) { h.album = { i: this.want[i], owner: a.owner, items: a.items, mode: st.mode, g: this.gid }; for (const it of a.items) send(it.pic) }
    }
    return h
  }

  /** Giấy của người đang tới lượt: nền là nét có từ trước, kèm dấu vân tay phần họ vừa gửi. */
  private turnPad(i: number, pics: Record<string, Op[]>) {
    const key = 'base:' + this.turnKey, own = this.lists[i] ?? []
    if (!this.acked[i].has(key)) pics[key] = this.drawn.filter((d) => !this.mine(d, i)).map((d) => d.op)
    return { base: key, got: [own.length, hashOps(own)] }
  }

  /** Máy xem phụ nhận từng bức theo lượt cho nhẹ đường truyền; màn hình chính đọc thẳng state. */
  snapshot(): DrawState {
    const st = this.state, n = this.snapN++, keys = Object.keys(st.pics).filter((k) => k !== 'live'), pics: Record<string, Op[]> = {}
    if (st.pics.live && (inkSize(st.pics.live) < 12_000 || n % 6 === 0)) pics.live = st.pics.live
    if (keys.length && n % 4 === 0) { const k = keys[(n / 4) % keys.length]; pics[k] = st.pics[k] }
    return { ...st, t: Math.round(st.t * 100) / 100, left: Math.ceil(st.left), pics, ev: this.ev.list.slice(-12) }
  }
}
